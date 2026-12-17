import { describe, expect, it } from "bun:test";
import { createDiagnostic } from "../../src/learning/application/diagnostic";
import type {
  CatalogReader,
  QuizBank,
  QuizReader,
} from "../../src/learning/application/ports/output";
import type { Answer, Attempt, Result } from "../../src/learning/domain/model";
import {
  catalogData,
  initialSelection,
  makeAttempt,
  memoryStore,
  quizBank,
} from "../helpers/fixtures";

const catalog: CatalogReader = { readCatalog: () => catalogData };

function reader(bank: QuizBank): QuizReader {
  return { readQuiz: () => bank };
}

function setup(bank: QuizBank = quizBank, store = memoryStore()) {
  const diagnostic = createDiagnostic({
    quiz: reader(bank),
    catalog,
    progress: store,
  });
  return { diagnostic, store };
}

function startSelection(diagnostic: ReturnType<typeof createDiagnostic>) {
  const start = diagnostic.startDiagnostic();
  if (start.kind !== "ready") throw new Error("Se esperaba inicio listo");
  return start;
}

/** Completa un intento con todas correctas salvo las indicadas. */
function finishWith(
  diagnostic: ReturnType<typeof createDiagnostic>,
  overrides: Record<string, Attempt["answers"][string]> = {},
): Result {
  const start = startSelection(diagnostic);
  const ids = start.questions.map((q) => q.id);
  const base = makeAttempt({ questionIds: ids });
  const answers: Record<string, Answer> = { ...base.answers, ...overrides };
  // makeAttempt solo conoce la selección inicial; completa las variantes.
  for (const q of start.questions) {
    if (!(q.id in answers)) {
      const bankQ = quizBank.questions.find((item) => item.id === q.id)!;
      answers[q.id] = { kind: "option", optionId: bankQ.correctId };
    }
  }
  const outcome = diagnostic.finishDiagnostic({
    quizVersion: start.quizVersion,
    questionIds: ids,
    answers,
  });
  if (outcome.kind !== "completed") {
    throw new Error(`Se esperaba resultado, llegó ${JSON.stringify(outcome)}`);
  }
  return outcome.result;
}

describe("P16 · Casos de uso del diagnóstico", () => {
  it("inicio: emite versión y selección ordenada sin claves ni explicaciones", () => {
    const { diagnostic } = setup();
    const start = startSelection(diagnostic);
    expect(start.quizVersion).toBe(quizBank.quizVersion);
    expect(start.questions.map((q) => q.id)).toEqual([...initialSelection]);
    expect(start.reusedSelection).toBe(false);
    for (const q of start.questions) {
      expect(q).not.toHaveProperty("correctId");
      expect(q).not.toHaveProperty("explanation");
      expect(q.options.length).toBeGreaterThan(0);
    }
  });

  it("banco vacío: diagnóstico no disponible", () => {
    const empty: QuizBank = { ...quizBank, questions: [], initialSelection: [] };
    const { diagnostic } = setup(empty);
    expect(diagnostic.startDiagnostic()).toEqual({ kind: "unavailable" });
  });

  it("sin selección inicial no inicia aunque existan preguntas", () => {
    expect(setup({ ...quizBank, initialSelection: [] }).diagnostic.startDiagnostic())
      .toEqual({ kind: "unavailable" });
  });

  it("sin preguntas no inicia aunque exista una selección inicial", () => {
    expect(setup({ ...quizBank, questions: [] }).diagnostic.startDiagnostic())
      .toEqual({ kind: "unavailable" });
  });

  it("presenta los datos de cada pregunta y sus opciones sin alterarlos", () => {
    const start = startSelection(setup().diagnostic);
    for (const shown of start.questions) {
      const original = quizBank.questions.find((question) => question.id === shown.id)!;
      expect(shown).toEqual({
        id: original.id,
        conceptId: original.conceptId,
        prompt: original.prompt,
        ...(original.code !== undefined ? { code: original.code } : {}),
        options: original.options.map(({ id, text }) => ({ id, text })),
      });
    }
  });

  it("intento válido: corrige, guarda y devuelve la recomendación", () => {
    const { diagnostic, store } = setup();
    const result = finishWith(diagnostic, {
      "q-r04": { kind: "option", optionId: "b" },
    });
    expect(result.recommendation).toEqual({
      kind: "refuerzo",
      conceptId: "slices-capacidad",
    });
    expect(store.current).toEqual(result);
    expect(diagnostic.getLastResult()).toEqual(result);
  });

  it("omisión: error con la pregunta afectada, sin guardar y conservando el resultado previo", () => {
    const { diagnostic, store } = setup();
    const previous = finishWith(diagnostic);
    const start = startSelection(diagnostic);
    const ids = start.questions.map((q) => q.id);
    const answers = { ...makeAttempt({ questionIds: ids }).answers };
    delete answers["q-i08"];
    const outcome = diagnostic.finishDiagnostic({
      quizVersion: start.quizVersion,
      questionIds: ids,
      answers,
    });
    expect(outcome).toEqual({
      kind: "invalid",
      questionId: "q-i08",
      reason: "missing-answer",
    });
    expect(store.current).toEqual(previous);
    expect(diagnostic.getLastResult()).toEqual(previous);
  });

  it("repetición: cambia el fragmento del concepto recomendado y conserva cobertura y versión", () => {
    const { diagnostic } = setup();
    finishWith(diagnostic, { "q-r04": { kind: "option", optionId: "b" } });
    const start = startSelection(diagnostic);
    const ids = start.questions.map((q) => q.id);
    expect(ids).toHaveLength(5);
    expect(ids).toContain("q-r04-v2");
    expect(ids).not.toContain("q-r04");
    expect(start.quizVersion).toBe(quizBank.quizVersion);
    expect(start.reusedSelection).toBe(false);
    // El resto de la selección se conserva.
    expect(ids.filter((id) => id !== "q-r04-v2")).toEqual(
      initialSelection.filter((id) => id !== "q-r04"),
    );
    const variant = start.questions.find((q) => q.id === "q-r04-v2")!;
    expect(variant.conceptId).toBe("slices-capacidad");
    expect(variant.prompt).toContain("Variante");
  });

  it("la variante se corrige con su propia clave al finalizar la repetición", () => {
    const { diagnostic } = setup();
    finishWith(diagnostic, { "q-r04": { kind: "option", optionId: "b" } });
    // Responder la variante con la clave de la pregunta original ("a") falla.
    const result = finishWith(diagnostic, {
      "q-r04-v2": { kind: "option", optionId: "a" },
    });
    const review = result.review.find((r) => r.questionId === "q-r04-v2")!;
    expect(review.status).toBe("error");
    expect(review.correctOptionId).toBe("c");
    // Y con su clave real ("c") acierta y sustituye el resultado anterior.
    const next = finishWith(diagnostic);
    expect(next.review.find((r) => r.questionId === "q-r04-v2")!.status).toBe(
      "acierto",
    );
    expect(diagnostic.getLastResult()).toEqual(next);
  });

  it("sin variante del concepto recomendado: usa la primera disponible en orden del catálogo", () => {
    const canalesVariant = {
      ...quizBank.questions[0]!,
      id: "q-r05-v2",
      prompt: "Variante de canales",
    };
    const custom: QuizBank = {
      ...quizBank,
      variants: { "canales-cierre": ["q-r05-v2"] },
      questions: [...quizBank.questions, canalesVariant],
    };
    const { diagnostic } = setup(custom);
    finishWith(diagnostic, { "q-r04": { kind: "option", optionId: "b" } });
    const start = startSelection(diagnostic);
    const ids = start.questions.map((q) => q.id);
    // slices-capacidad no tiene variante → canales-cierre (primero del catálogo).
    expect(ids).toContain("q-r05-v2");
    expect(ids).toContain("q-r04");
    expect(ids).toHaveLength(5);
  });

  it("sin variantes aplicables: repite la misma selección y lo indica", () => {
    const bank: QuizBank = { ...quizBank, variants: {} };
    const { diagnostic } = setup(bank);
    finishWith(diagnostic);
    const start = startSelection(diagnostic);
    expect(start.reusedSelection).toBe(true);
    expect(start.questions.map((q) => q.id)).toEqual([...initialSelection]);
  });

  it("ignora variantes inexistentes, de otro concepto o ya utilizadas", () => {
    const custom: QuizBank = {
      ...quizBank,
      variants: { "slices-capacidad": ["no-existe", "q-r05", "q-r04", "q-r04-v2"] },
    };
    const { diagnostic } = setup(custom);
    finishWith(diagnostic, { "q-r04": { kind: "option", optionId: "b" } });
    const start = startSelection(diagnostic);
    expect(start.questions.map((q) => q.id)).toContain("q-r04-v2");
    expect(start.reusedSelection).toBe(false);
  });

  it("indica la pregunta esperada al finalizar con una selección truncada", () => {
    const { diagnostic } = setup();
    startSelection(diagnostic);
    expect(diagnostic.finishDiagnostic({ ...makeAttempt(), questionIds: initialSelection.slice(0, -1) }))
      .toEqual({ kind: "invalid", questionId: initialSelection.at(-1)!, reason: "selection-mismatch" });
  });

  it("versión caducada al finalizar: ofrece reiniciar y no guarda", () => {
    const { diagnostic, store } = setup();
    const previous = finishWith(diagnostic);
    const start = startSelection(diagnostic);
    const outcome = diagnostic.finishDiagnostic({
      ...makeAttempt(),
      quizVersion: "version-antigua",
      questionIds: start.questions.map((q) => q.id),
    });
    expect(outcome).toEqual({ kind: "stale-version" });
    expect(store.current).toEqual(previous);
  });

  it("selección distinta de la emitida: error de coincidencia", () => {
    const { diagnostic } = setup();
    startSelection(diagnostic);
    const outcome = diagnostic.finishDiagnostic({
      ...makeAttempt(),
      questionIds: [...initialSelection].reverse(),
    });
    expect(outcome.kind).toBe("invalid");
    if (outcome.kind === "invalid") {
      expect(outcome.reason).toBe("selection-mismatch");
    }
  });

  it("finalizar sin haber iniciado: error de selección", () => {
    const { diagnostic } = setup();
    const outcome = diagnostic.finishDiagnostic(makeAttempt());
    expect(outcome.kind).toBe("invalid");
    if (outcome.kind === "invalid") {
      expect(outcome.reason).toBe("selection-mismatch");
    }
  });

  it("IDs duplicados o desconocidos: errores explícitos", () => {
    const { diagnostic } = setup();
    startSelection(diagnostic);
    const duplicated = diagnostic.finishDiagnostic({
      ...makeAttempt(),
      questionIds: ["q-r05", "q-r05", "q-i08", "q-i09", "q-r04"],
    });
    expect(duplicated).toEqual({
      kind: "invalid",
      questionId: "q-r05",
      reason: "duplicate-question",
    });
    const unknown = diagnostic.finishDiagnostic({
      ...makeAttempt(),
      questionIds: ["q-r05", "q-i08", "q-i09", "q-r04", "q-fantasma"],
    });
    expect(unknown).toEqual({
      kind: "invalid",
      questionId: "q-fantasma",
      reason: "unknown-question",
    });
  });

  it("opción inexistente en la pregunta: error de opción", () => {
    const { diagnostic } = setup();
    startSelection(diagnostic);
    const outcome = diagnostic.finishDiagnostic({
      ...makeAttempt(),
      answers: {
        ...makeAttempt().answers,
        "q-r05": { kind: "option", optionId: "z" },
      },
    });
    expect(outcome).toEqual({
      kind: "invalid",
      questionId: "q-r05",
      reason: "invalid-option",
    });
  });

  it("«No lo sé» es válido y produce recomendación con duda", () => {
    const { diagnostic } = setup();
    const result = finishWith(diagnostic, { "q-r05": { kind: "unknown" } });
    expect(result.recommendation).toEqual({
      kind: "refuerzo",
      conceptId: "canales-cierre",
    });
    expect(result.byTopic[0]).toEqual({
      topicId: "concurrencia",
      correct: 2,
      total: 3,
    });
  });

  it("guardado fallido: devuelve el resultado y avisa que es solo en memoria", () => {
    const store = memoryStore();
    const { diagnostic } = setup(quizBank, store);
    const previous = finishWith(diagnostic);
    store.failSaves = true;
    const start = startSelection(diagnostic);
    const ids = start.questions.map((q) => q.id);
    const answers: Record<string, Answer> = {};
    for (const q of start.questions) {
      const bankQ = quizBank.questions.find((item) => item.id === q.id)!;
      answers[q.id] = { kind: "option", optionId: bankQ.correctId };
    }
    const outcome = diagnostic.finishDiagnostic({
      quizVersion: start.quizVersion,
      questionIds: ids,
      answers,
    });
    expect(outcome.kind).toBe("completed");
    if (outcome.kind === "completed") {
      expect(outcome.persistence).toBe("memory-only");
      // El resultado en memoria tiene prioridad sobre el persistido anterior.
      expect(diagnostic.getLastResult()).toEqual(outcome.result);
      expect(store.current).toEqual(previous);
    }
  });

  it("resultado persistido incompatible con el banco o el catálogo se descarta", () => {
    const previous = finishWith(setup().diagnostic);
    const incompatible: Result = {
      ...previous,
      questionIds: ["q-inexistente"],
    };
    const store = memoryStore(incompatible);
    const { diagnostic } = setup(quizBank, store);
    expect(diagnostic.getLastResult()).toBeNull();

    const staleVersion = memoryStore({ ...previous, quizVersion: "otra" });
    const { diagnostic: d2 } = setup(quizBank, staleVersion);
    expect(d2.getLastResult()).toBeNull();

    const badRecommendation = memoryStore({
      ...previous,
      recommendation: { kind: "refuerzo", conceptId: "concepto-eliminado" },
    });
    const { diagnostic: d3 } = setup(quizBank, badRecommendation);
    expect(d3.getLastResult()).toBeNull();
  });

  it("resultado persistido válido se lee al iniciar sin memoria previa", () => {
    const previous = finishWith(setup().diagnostic);
    const store = memoryStore(previous);
    const { diagnostic } = setup(quizBank, store);
    expect(diagnostic.getLastResult()).toEqual(previous);
  });

  it("IDs previos fuera del banco: la repetición vuelve a la selección inicial", () => {
    const previous = finishWith(setup().diagnostic);
    const store = memoryStore({
      ...previous,
      questionIds: previous.questionIds.map((id) =>
        id === "q-r04" ? "q-eliminada" : id,
      ),
    });
    const { diagnostic } = setup(quizBank, store);
    // El resultado incompatible se descarta y el inicio usa la selección base.
    const start = startSelection(diagnostic);
    expect(start.questions.map((q) => q.id)).toEqual([...initialSelection]);
  });
});
