import { describe, expect, it } from "bun:test";
import { createWindow, closeWindow } from "../helpers/dom";
import {
  createBrowserProgress,
  PROGRESS_KEY,
  type WebStorage,
} from "../../src/learning/adapters/progress/browser-progress";
import { createMemoryProgress } from "../../src/learning/adapters/progress/memory-progress";
import type { Result } from "../../src/learning/domain/model";
import { makeAttempt, quizBank } from "../helpers/fixtures";
import { evaluate } from "../../src/learning/domain/evaluate";
import { concepts, topics } from "../helpers/fixtures";

const validResult: Result = evaluate(makeAttempt(), {
  questions: quizBank.questions,
  concepts,
  topics,
});

function fakeStorage(initial: string | null = null): WebStorage & {
  data: Map<string, string>;
  blockReads: boolean;
  blockWrites: boolean;
} {
  const state = {
    data: new Map<string, string>(initial === null ? [] : [[PROGRESS_KEY, initial]]),
    blockReads: false,
    blockWrites: false,
    getItem(key: string): string | null {
      if (state.blockReads) throw new Error("lectura bloqueada");
      return state.data.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      if (state.blockWrites) throw new Error("cuota agotada");
      state.data.set(key, value);
    },
  };
  return state;
}

describe("P17 · Adaptador de progreso del navegador", () => {
  it("rechaza datos corruptos mezclados con entradas válidas", () => {
    const cases = [
      { ...validResult, questionIds: [...validResult.questionIds, 1] },
      { ...validResult, byTopic: [...validResult.byTopic, { topicId: 1, correct: 0, total: 1 }] },
      { ...validResult, byConcept: [...validResult.byConcept, { conceptId: 1, topicId: "m", correct: 0, total: 1 }] },
      { ...validResult, review: [...validResult.review, { ...validResult.review[0], status: "inválido" }] },
    ];
    for (const result of cases) {
      const raw = JSON.stringify({ schemaVersion: 1, result });
      expect(createBrowserProgress(() => fakeStorage(raw)).load()).toBeNull();
    }
  });

  it("descarta objetos malformados incluso si conservan propiedades plausibles", () => {
    const brokenResults: unknown[] = [
      [],
      { ...validResult, byTopic: [null] },
      { ...validResult, byTopic: [[]] },
      { ...validResult, byConcept: [null] },
      { ...validResult, review: [null] },
      { ...validResult, byTopic: [{ topicId: "memoria", correct: "1", total: 1 }] },
    ];
    for (const result of brokenResults) {
      expect(createBrowserProgress(() => fakeStorage(JSON.stringify({ schemaVersion: 1, result }))).load()).toBeNull();
    }
    for (const envelope of [null, [], "texto", 0]) {
      expect(createBrowserProgress(() => fakeStorage(JSON.stringify(envelope))).load()).toBeNull();
    }
  });
  it("guarda y lee un resultado válido en la clave acordada", () => {
    const storage = fakeStorage();
    const progress = createBrowserProgress(() => storage);
    expect(progress.save(validResult)).toBe("saved");
    expect(storage.data.has("go-por-dentro:resultado")).toBe(true);
    expect(progress.load()).toEqual(validResult);
  });

  it("sin dato previo devuelve null", () => {
    const progress = createBrowserProgress(() => fakeStorage());
    expect(progress.load()).toBeNull();
  });

  it("JSON corrupto devuelve null sin lanzar", () => {
    const progress = createBrowserProgress(() => fakeStorage("{no json"));
    expect(progress.load()).toBeNull();
  });

  it("esquema de otra versión devuelve null", () => {
    const raw = JSON.stringify({ schemaVersion: 99, result: validResult });
    const progress = createBrowserProgress(() => fakeStorage(raw));
    expect(progress.load()).toBeNull();
  });

  it("estructura dañada devuelve null", () => {
    const damaged: unknown[] = [
      { schemaVersion: 1 }, // sin result
      { schemaVersion: 1, result: null },
      { schemaVersion: 1, result: { ...validResult, quizVersion: 7 } },
      { schemaVersion: 1, result: { ...validResult, questionIds: "q-r04" } },
      { schemaVersion: 1, result: { ...validResult, questionIds: [1, 2] } },
      {
        schemaVersion: 1,
        result: { ...validResult, byTopic: [{ topicId: "memoria" }] },
      },
      {
        schemaVersion: 1,
        result: {
          ...validResult,
          byConcept: [
            { conceptId: "x", topicId: "memoria", correct: -1, total: 1 },
          ],
        },
      },
      {
        schemaVersion: 1,
        result: {
          ...validResult,
          review: [{ ...validResult.review[0], status: "raro" }],
        },
      },
      {
        schemaVersion: 1,
        result: {
          ...validResult,
          recommendation: { kind: "otra", conceptId: "x" },
        },
      },
      {
        schemaVersion: 1,
        result: { ...validResult, recommendation: { kind: "refuerzo" } },
      },
    ];
    for (const envelope of damaged) {
      const progress = createBrowserProgress(() =>
        fakeStorage(JSON.stringify(envelope)),
      );
      expect(progress.load()).toBeNull();
    }
  });

  it("lectura bloqueada devuelve null", () => {
    const storage = fakeStorage(JSON.stringify({ schemaVersion: 1, result: validResult }));
    storage.blockReads = true;
    const progress = createBrowserProgress(() => storage);
    expect(progress.load()).toBeNull();
  });

  it("escritura bloqueada informa guardado solo en memoria", () => {
    const storage = fakeStorage();
    storage.blockWrites = true;
    const progress = createBrowserProgress(() => storage);
    expect(progress.save(validResult)).toBe("memory-only");
  });

  it("el acceso al almacenamiento ocurre dentro de la operación protegida", () => {
    const progress = createBrowserProgress(() => {
      throw new Error("almacenamiento no disponible");
    });
    expect(progress.load()).toBeNull();
    expect(progress.save(validResult)).toBe("memory-only");
  });

  it("guardar sustituye el resultado anterior", () => {
    const storage = fakeStorage();
    const progress = createBrowserProgress(() => storage);
    progress.save(validResult);
    const next: Result = { ...validResult, quizVersion: "otra-version" };
    expect(progress.save(next)).toBe("saved");
    expect(progress.load()).toEqual(next);
  });

  it("funciona con el localStorage real de happy-dom", () => {
    const window = createWindow();
    const progress = createBrowserProgress(() => window.localStorage);
    expect(progress.save(validResult)).toBe("saved");
    expect(progress.load()).toEqual(validResult);
    closeWindow(window);
  });
});

describe("P17 · Adaptador de progreso en memoria", () => {
  it("carga el valor inicial y sustituye al guardar", () => {
    const progress = createMemoryProgress();
    expect(progress.load()).toBeNull();
    expect(progress.save(validResult)).toBe("saved");
    expect(progress.load()).toEqual(validResult);
    const next: Result = { ...validResult, quizVersion: "v2" };
    progress.save(next);
    expect(progress.load()).toEqual(next);
  });

  it("acepta un resultado previo como semilla", () => {
    const progress = createMemoryProgress(validResult);
    expect(progress.load()).toEqual(validResult);
  });
});

describe("P17 · Validación estructural fina", () => {
  const envelope = (result: unknown) =>
    JSON.stringify({ schemaVersion: 1, result });

  it("rechaza recuentos no enteros, negativos o con aciertos > total", () => {
    const cases = [
      { ...validResult, byTopic: [{ topicId: "memoria", correct: 0.5, total: 1 }] },
      { ...validResult, byTopic: [{ topicId: "memoria", correct: -1, total: 1 }] },
      { ...validResult, byTopic: [{ topicId: "memoria", correct: 2, total: 1 }] },
      { ...validResult, byTopic: [{ topicId: "memoria", correct: "0", total: 1 }] },
      { ...validResult, byConcept: [{ conceptId: "x", topicId: "m", correct: 1, total: 0 }] },
      { ...validResult, byConcept: [{ conceptId: "x", correct: 0, total: 1 }] },
      { ...validResult, byTopic: [null] },
      { ...validResult, byTopic: "no-array" },
      { ...validResult, byConcept: [42] },
    ];
    for (const result of cases) {
      const progress = createBrowserProgress(() => fakeStorage(envelope(result)));
      expect(progress.load()).toBeNull();
    }
  });

  it("rechaza revisión con tipos incorrectos", () => {
    const item = validResult.review[0]!;
    const cases = [
      { ...validResult, review: [{ ...item, questionId: 3 }] },
      { ...validResult, review: [{ ...item, conceptId: null }] },
      { ...validResult, review: [{ ...item, chosenOptionId: 7 }] },
      { ...validResult, review: [{ ...item, correctOptionId: false }] },
      { ...validResult, review: [{ ...item, explanation: {} }] },
      { ...validResult, review: [null] },
      { ...validResult, review: "no-array" },
    ];
    for (const result of cases) {
      const progress = createBrowserProgress(() => fakeStorage(envelope(result)));
      expect(progress.load()).toBeNull();
    }
  });

  it("rechaza recomendación y campos raíz con tipos incorrectos", () => {
    const cases = [
      { ...validResult, recommendation: { kind: "refuerzo", conceptId: 9 } },
      { ...validResult, recommendation: "refuerzo" },
      { ...validResult, recommendation: [] },
      { ...validResult, questionIds: [1] },
      { ...validResult, quizVersion: null },
      [validResult],
      null,
      "resultado",
    ];
    for (const result of cases) {
      const progress = createBrowserProgress(() => fakeStorage(envelope(result)));
      expect(progress.load()).toBeNull();
    }
  });

  it("rechaza envolvente que no es objeto", () => {
    for (const raw of ["[]", '"texto"', "7", "null"]) {
      const progress = createBrowserProgress(() => fakeStorage(raw));
      expect(progress.load()).toBeNull();
    }
  });

  it("acepta revisión con duda (chosenOptionId null) y recomendación null", () => {
    const result: Result = {
      ...validResult,
      review: validResult.review.map((r) => ({
        ...r,
        status: "duda" as const,
        chosenOptionId: null,
      })),
      recommendation: null,
    };
    const progress = createBrowserProgress(() => fakeStorage(envelope(result)));
    expect(progress.load()).toEqual(result);
  });
});
