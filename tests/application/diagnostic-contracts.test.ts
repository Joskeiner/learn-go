import { describe, expect, it } from "bun:test";
import { createDiagnostic } from "../../src/learning/application/diagnostic";
import type { DiagnosticOperations } from "../../src/learning/application/ports/input";
import type { QuizBank } from "../../src/learning/application/ports/output";
import type { Answer, Question, Result } from "../../src/learning/domain/model";
import { catalogData, initialSelection, memoryStore, quizBank } from "../helpers/fixtures";

/**
 * Contratos de los casos de uso del diagnóstico que las pruebas de flujo no
 * fijan: presentación sin clave de código, banco no disponible, selección de
 * variantes (ausentes, de otro concepto, repetidas, de concepto no cubierto),
 * prioridad del concepto recomendado y validación exacta de la selección.
 */
type Diagnostic = DiagnosticOperations;

function build(bank: QuizBank, store = memoryStore()): Diagnostic {
  return createDiagnostic({
    quiz: { readQuiz: () => bank },
    catalog: { readCatalog: () => catalogData },
    progress: store,
  });
}

function readyStart(diagnostic: Diagnostic) {
  const start = diagnostic.startDiagnostic();
  if (start.kind !== "ready") throw new Error("Se esperaba inicio listo");
  return start;
}

/** Completa la selección emitida con la clave del banco, salvo las respuestas indicadas. */
function complete(
  diagnostic: Diagnostic,
  bank: QuizBank,
  wrong: Record<string, string> = {},
): Result {
  const start = readyStart(diagnostic);
  const answers: Record<string, Answer> = {};
  for (const q of start.questions) {
    const bankQuestion = bank.questions.find((item) => item.id === q.id)!;
    answers[q.id] = { kind: "option", optionId: wrong[q.id] ?? bankQuestion.correctId };
  }
  const outcome = diagnostic.finishDiagnostic({
    quizVersion: start.quizVersion,
    questionIds: start.questions.map((q) => q.id),
    answers,
  });
  if (outcome.kind !== "completed") throw new Error(JSON.stringify(outcome));
  return outcome.result;
}

function idsOf(diagnostic: Diagnostic): string[] {
  return readyStart(diagnostic).questions.map((q) => q.id);
}

/** Pregunta nueva del mismo concepto que una existente, con otro ID. */
function variantOf(base: string, id: string, conceptId: string): Question {
  const source = quizBank.questions.find((q) => q.id === base)!;
  return { ...source, id, conceptId, prompt: `Variante ${id}` };
}

describe("Diagnóstico · presentación de preguntas", () => {
  it("una pregunta sin código no incluye la clave code; con código sí", () => {
    const bank: QuizBank = {
      ...quizBank,
      questions: quizBank.questions.map((q) =>
        q.id === "q-a01" ? { ...q, code: undefined } : q,
      ),
    };
    const start = readyStart(build(bank));
    const withoutCode = start.questions.find((q) => q.id === "q-a01")!;
    const withCode = start.questions.find((q) => q.id === "q-r05")!;

    expect(Object.keys(withoutCode)).not.toContain("code");
    expect(Object.keys(withCode)).toContain("code");
    expect(withCode.code).toBe("fmt.Println(42)");
  });
});

describe("Diagnóstico · banco no disponible", () => {
  it("sin preguntas aunque haya selección inicial: no disponible", () => {
    const bank: QuizBank = { ...quizBank, questions: [] };
    expect(build(bank).startDiagnostic()).toEqual({ kind: "unavailable" });
  });

  it("con preguntas pero sin selección inicial: no disponible", () => {
    const bank: QuizBank = { ...quizBank, initialSelection: [] };
    expect(build(bank).startDiagnostic()).toEqual({ kind: "unavailable" });
  });
});

describe("Diagnóstico · selección de variantes en la repetición", () => {
  const wrongR04 = { "q-r04": "b" };

  it("ignora variantes inexistentes y usa la primera que sí existe", () => {
    const bank: QuizBank = {
      ...quizBank,
      variants: { "slices-capacidad": ["q-fantasma", "q-r04-v2"] },
    };
    const diagnostic = build(bank);
    complete(diagnostic, bank, wrongR04);

    const start = readyStart(diagnostic);
    expect(start.questions.map((q) => q.id)).toContain("q-r04-v2");
    expect(start.reusedSelection).toBe(false);
  });

  it("no sustituye por una variante que pertenece a otro concepto", () => {
    const bank: QuizBank = {
      ...quizBank,
      variants: { "slices-capacidad": ["q-r05-v2"] },
      questions: [...quizBank.questions, variantOf("q-r05", "q-r05-v2", "canales-cierre")],
    };
    const diagnostic = build(bank);
    complete(diagnostic, bank, wrongR04);

    const start = readyStart(diagnostic);
    expect(start.questions.map((q) => q.id)).not.toContain("q-r05-v2");
    expect(start.reusedSelection).toBe(true);
  });

  it("no vuelve a elegir una variante que ya está en la selección anterior", () => {
    const bank: QuizBank = { ...quizBank, variants: { "slices-capacidad": ["q-r04"] } };
    const diagnostic = build(bank);
    complete(diagnostic, bank, wrongR04);

    const start = readyStart(diagnostic);
    expect(start.reusedSelection).toBe(true);
    expect(start.questions.map((q) => q.id)).toEqual([...initialSelection]);
  });

  it("no repite conceptos que la selección anterior no cubría", () => {
    const selection = initialSelection.filter((id) => id !== "q-a01");
    const bank: QuizBank = {
      ...quizBank,
      initialSelection: selection,
      variants: { "planificacion-bloqueo": ["q-a01-v2"] },
      questions: [
        ...quizBank.questions,
        variantOf("q-a01", "q-a01-v2", "planificacion-bloqueo"),
      ],
    };
    const diagnostic = build(bank);
    complete(diagnostic, bank, wrongR04);

    const start = readyStart(diagnostic);
    expect(start.reusedSelection).toBe(true);
    expect(start.questions.map((q) => q.id)).toEqual(selection);
  });

  it("prioriza el concepto recomendado frente al orden del catálogo", () => {
    const bank: QuizBank = {
      ...quizBank,
      variants: {
        "canales-cierre": ["q-r05-v2"],
        "slices-capacidad": ["q-r04-v2"],
      },
      questions: [...quizBank.questions, variantOf("q-r05", "q-r05-v2", "canales-cierre")],
    };
    const diagnostic = build(bank);
    const previous = complete(diagnostic, bank, wrongR04);
    expect(previous.recommendation?.conceptId).toBe("slices-capacidad");

    const ids = idsOf(diagnostic);
    expect(ids).toContain("q-r04-v2");
    expect(ids).toContain("q-r05");
    expect(ids).not.toContain("q-r05-v2");
  });

  it("sin recomendación en el resultado previo recorre el catálogo en orden", () => {
    const store = memoryStore();
    const diagnostic = build(quizBank, store);
    const previous = complete(diagnostic, quizBank, wrongR04);
    const withoutRecommendation: Result = { ...previous, recommendation: null };
    const restored = build(quizBank, memoryStore(withoutRecommendation));

    const start = readyStart(restored);
    expect(start.questions.map((q) => q.id)).toContain("q-r04-v2");
    expect(start.reusedSelection).toBe(false);
  });
});

describe("Diagnóstico · validación exacta de la selección", () => {
  function emitAndAttempt(diagnostic: Diagnostic, ids: readonly string[]) {
    return diagnostic.finishDiagnostic({
      quizVersion: quizBank.quizVersion,
      questionIds: [...ids],
      answers: {},
    });
  }

  it("un intento vacío sin inicio previo es un desajuste sin pregunta concreta", () => {
    const outcome = emitAndAttempt(build(quizBank), []);
    expect(outcome).toEqual({ kind: "invalid", questionId: "", reason: "selection-mismatch" });
  });

  it("un intento sin inicio previo señala su primera pregunta", () => {
    const outcome = emitAndAttempt(build(quizBank), initialSelection);
    expect(outcome).toEqual({
      kind: "invalid",
      questionId: initialSelection[0],
      reason: "selection-mismatch",
    });
  });

  it("una selección invertida señala la primera posición que no coincide", () => {
    const diagnostic = build(quizBank);
    readyStart(diagnostic);
    const reversed = [...initialSelection].reverse();
    expect(emitAndAttempt(diagnostic, reversed)).toEqual({
      kind: "invalid",
      questionId: reversed[0],
      reason: "selection-mismatch",
    });
  });

  it("una selección incompleta señala la primera pregunta que falta", () => {
    const diagnostic = build(quizBank);
    readyStart(diagnostic);
    const prefix = initialSelection.slice(0, 4);
    expect(emitAndAttempt(diagnostic, prefix)).toEqual({
      kind: "invalid",
      questionId: initialSelection[4],
      reason: "selection-mismatch",
    });
  });

  it("una selección ampliada señala la pregunta sobrante", () => {
    const diagnostic = build(quizBank);
    readyStart(diagnostic);
    const extra = [...initialSelection, "q-r04-v2"];
    expect(emitAndAttempt(diagnostic, extra)).toEqual({
      kind: "invalid",
      questionId: "q-r04-v2",
      reason: "selection-mismatch",
    });
  });
});
