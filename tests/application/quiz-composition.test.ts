import { describe, expect, it } from "bun:test";
import { createQuizComposition } from "../../src/learning/composition/quiz";
import { createHomeProgress } from "../../src/learning/composition/home";
import { createStaticComposition } from "../../src/learning/composition/static";
import { PROGRESS_KEY } from "../../src/learning/adapters/progress/browser-progress";
import { sampleQuiz } from "../../src/learning/adapters/content/data/quiz-data";
import type { WebStorage } from "../../src/learning/adapters/progress/browser-progress";

function memoryStorage(): WebStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe("Composición cliente del examen", () => {
  it("conecta banco, catálogo y progreso: intento completo y persistencia", () => {
    const storage = memoryStorage();
    const { ops, catalog, bank } = createQuizComposition(() => storage);
    expect(bank.quizVersion).toBe(sampleQuiz.quizVersion);
    expect(catalog.topics).toHaveLength(3);

    const start = ops.startDiagnostic();
    if (start.kind !== "ready") throw new Error("inicio no listo");
    const answers: Record<string, { kind: "option"; optionId: string }> = {};
    for (const q of start.questions) {
      const full = bank.questions.find((item) => item.id === q.id)!;
      answers[q.id] = { kind: "option", optionId: full.correctId };
    }
    const outcome = ops.finishDiagnostic({
      quizVersion: start.quizVersion,
      questionIds: start.questions.map((q) => q.id),
      answers,
    });
    expect(outcome.kind).toBe("completed");
    if (outcome.kind === "completed") {
      expect(outcome.persistence).toBe("saved");
      expect(outcome.result.recommendation?.kind).toBe("profundizacion");
    }
    expect(storage.data.has(PROGRESS_KEY)).toBe(true);
    expect(ops.getLastResult()).not.toBeNull();
  });

  it("el resultado guardado por el examen es legible desde la portada", () => {
    const storage = memoryStorage();
    const { ops, bank } = createQuizComposition(() => storage);
    const start = ops.startDiagnostic();
    if (start.kind !== "ready") throw new Error("inicio no listo");
    const answers: Record<string, { kind: "option"; optionId: string }> = {};
    for (const q of start.questions) {
      const full = bank.questions.find((item) => item.id === q.id)!;
      // Falla slices para obtener recomendación de refuerzo.
      answers[q.id] = {
        kind: "option",
        optionId:
          q.conceptId === "slices-capacidad"
            ? full.options.find((o) => o.id !== full.correctId)!.id
            : full.correctId,
      };
    }
    const outcome = ops.finishDiagnostic({
      quizVersion: start.quizVersion,
      questionIds: start.questions.map((q) => q.id),
      answers,
    });
    expect(outcome.kind).toBe("completed");

    const index = createStaticComposition().homeIndex();
    const home = createHomeProgress(index, () => storage);
    const last = home.getLastResult();
    expect(last).not.toBeNull();
    expect(last!.recommendation).toEqual({
      kind: "refuerzo",
      conceptId: "slices-capacidad",
    });
  });

  it("almacenamiento bloqueado: el examen completa con aviso temporal", () => {
    const blocked: WebStorage = {
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {
        throw new Error("bloqueado");
      },
    };
    const { ops, bank } = createQuizComposition(() => blocked);
    const start = ops.startDiagnostic();
    if (start.kind !== "ready") throw new Error("inicio no listo");
    const answers: Record<string, { kind: "option"; optionId: string }> = {};
    for (const q of start.questions) {
      const full = bank.questions.find((item) => item.id === q.id)!;
      answers[q.id] = { kind: "option", optionId: full.correctId };
    }
    const outcome = ops.finishDiagnostic({
      quizVersion: start.quizVersion,
      questionIds: start.questions.map((q) => q.id),
      answers,
    });
    expect(outcome.kind).toBe("completed");
    if (outcome.kind === "completed") {
      expect(outcome.persistence).toBe("memory-only");
      expect(ops.getLastResult()).toEqual(outcome.result);
    }
  });
});
