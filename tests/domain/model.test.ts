import { describe, expect, it } from "bun:test";
import {
  catalogData,
  correctAnswers,
  initialSelection,
  makeAttempt,
  quizBank,
} from "../helpers/fixtures";
import type {
  Answer,
  Attempt,
  Recommendation,
  Result,
} from "../../src/learning/domain/model";
import type {
  CatalogQueries,
  DiagnosticOperations,
  DiagnosticStart,
  FinishOutcome,
} from "../../src/learning/application/ports/input";

describe("P11 · Modelo de dominio y contratos", () => {
  it("los datos de muestra satisfacen el contrato de catálogo", () => {
    expect(catalogData.topics.map((t) => t.id)).toEqual([
      "concurrencia",
      "memoria",
      "runtime",
    ]);
    for (const concept of catalogData.concepts) {
      expect(catalogData.topics.some((t) => t.id === concept.topicId)).toBe(true);
      expect(catalogData.lessons.some((l) => l.id === concept.lessonId)).toBe(true);
      expect(catalogData.labs.some((l) => l.id === concept.labId)).toBe(true);
    }
  });

  it("el banco declara versión, selección inicial, variantes y claves", () => {
    expect(quizBank.quizVersion).toBeString();
    expect(quizBank.initialSelection).toHaveLength(5);
    expect(quizBank.variants["slices-capacidad"]).toEqual(["q-r04-v2"]);
    for (const id of quizBank.initialSelection) {
      const q = quizBank.questions.find((item) => item.id === id);
      expect(q).toBeDefined();
      expect(q!.options.some((o) => o.id === q!.correctId)).toBe(true);
    }
  });

  it("un intento registra opción, duda explícita o ausencia por ID", () => {
    const answers: Record<string, Answer> = {
      "q-r05": { kind: "option", optionId: "b" },
      "q-i08": { kind: "unknown" },
      // q-i09 ausente: respuesta aún no registrada
    };
    const attempt: Attempt = {
      quizVersion: quizBank.quizVersion,
      questionIds: initialSelection,
      answers,
    };
    expect(attempt.answers["q-i09"]).toBeUndefined();
    expect(attempt.answers["q-i08"]).toEqual({ kind: "unknown" });
  });

  it("un resultado conserva IDs, recuentos, revisión y recomendación tipada", () => {
    const recommendation: Recommendation = {
      kind: "refuerzo",
      conceptId: "slices-capacidad",
    };
    const result: Result = {
      quizVersion: quizBank.quizVersion,
      questionIds: initialSelection,
      byTopic: [{ topicId: "memoria", correct: 0, total: 1 }],
      byConcept: [
        { conceptId: "slices-capacidad", topicId: "memoria", correct: 0, total: 1 },
      ],
      review: [
        {
          questionId: "q-r04",
          conceptId: "slices-capacidad",
          status: "error",
          chosenOptionId: "b",
          correctOptionId: "a",
          explanation: "El arreglo compartido se sobrescribe.",
        },
      ],
      recommendation,
    };
    expect(result.recommendation?.conceptId).toBe("slices-capacidad");
    expect(result.review[0]!.status).toBe("error");
  });

  it("los puertos de entrada describen inicio, finalización y progreso", () => {
    const start: DiagnosticStart = { kind: "unavailable" };
    const outcome: FinishOutcome = {
      kind: "invalid",
      questionId: "q-i08",
      reason: "missing-answer",
    };
    const ops: Pick<
      DiagnosticOperations,
      "startDiagnostic" | "finishDiagnostic" | "getLastResult"
    > = {
      startDiagnostic: () => start,
      finishDiagnostic: () => outcome,
      getLastResult: () => null,
    };
    expect(ops.startDiagnostic().kind).toBe("unavailable");
    expect(ops.finishDiagnostic(makeAttempt()).kind).toBe("invalid");
    expect(ops.getLastResult()).toBeNull();
  });

  it("las consultas de catálogo devuelven detalle o ausencia explícita", () => {
    const queries: CatalogQueries = {
      listTopics: () => catalogData.topics,
      getLesson: (id) => catalogData.lessons.find((l) => l.id === id) ?? null,
      listLabs: () => catalogData.labs,
      getLab: (id) => catalogData.labs.find((l) => l.id === id) ?? null,
      listSpecialLessons: () =>
        catalogData.lessons.filter((l) => l.kind === "especial"),
    };
    expect(queries.listTopics()).toHaveLength(3);
    expect(queries.getLesson("inexistente")).toBeNull();
    expect(queries.getLab("lab-slices-capacidad")?.conceptId).toBe(
      "slices-capacidad",
    );
    expect(queries.listSpecialLessons()).toEqual([]);
  });

  it("las respuestas correctas de muestra usan claves del banco", () => {
    const answers = correctAnswers(initialSelection);
    expect(answers["q-r04"]).toEqual({ kind: "option", optionId: "a" });
    expect(answers["q-r05"]).toEqual({ kind: "option", optionId: "b" });
  });
});
