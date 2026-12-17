import { describe, expect, it } from "bun:test";
import { isResultCompatible } from "../../src/learning/application/compat";
import { createDiagnostic } from "../../src/learning/application/diagnostic";
import { createHomeProgress } from "../../src/learning/composition/home";
import { PROGRESS_KEY } from "../../src/learning/adapters/progress/browser-progress";
import { evaluate } from "../../src/learning/domain/evaluate";
import type { Result } from "../../src/learning/domain/model";
import {
  catalogData,
  concepts,
  initialSelection,
  makeAttempt,
  memoryStore,
  quizBank,
  topics,
} from "../helpers/fixtures";
import { createWindow } from "../helpers/dom";
import type { HomeIndex } from "../../src/learning/composition/home";

const index = {
  quizVersion: quizBank.quizVersion,
  questionIds: quizBank.questions.map((q) => q.id),
  topicIds: topics.map((t) => t.id),
  conceptIds: concepts.map((c) => c.id),
};

const validResult: Result = evaluate(makeAttempt(), {
  questions: quizBank.questions,
  concepts,
  topics,
});

const homeIndex: HomeIndex = {
  quizVersion: quizBank.quizVersion,
  questionIds: quizBank.questions.map((q) => q.id),
  topics: topics.map((t) => ({ id: t.id, title: t.title })),
  concepts: concepts.map((c) => ({
    id: c.id,
    title: c.title,
    topicId: c.topicId,
    lessonId: c.lessonId,
    lessonKind: "concepto" as const,
    labId: c.labId,
  })),
};

function storageWith(result: Result) {
  const window = createWindow();
  window.localStorage.setItem(
    PROGRESS_KEY,
    JSON.stringify({ schemaVersion: 1, result })
  );
  return window.localStorage;
}

describe("PR #2 · P2 · Selección inválida en el resultado guardado", () => {
  it("rechaza selecciones vacías aunque el formato sea válido", () => {
    const empty: Result = {
      ...validResult,
      questionIds: [],
      byTopic: [],
      byConcept: [],
      review: [],
      recommendation: null,
    };
    expect(isResultCompatible(empty, index)).toBe(false);
  });

  it("rechaza selecciones con IDs duplicados", () => {
    const duplicated: Result = {
      ...validResult,
      questionIds: ["q-r05", "q-r05", "q-i08", "q-i09", "q-r04"],
    };
    expect(isResultCompatible(duplicated, index)).toBe(false);
  });

  it("sigue aceptando una selección válida completa", () => {
    expect(isResultCompatible(validResult, index)).toBe(true);
  });

  it("rechaza un tema desconocido aunque los demás sean válidos", () => {
    const byTopic = [...validResult.byTopic];
    byTopic[0] = { ...byTopic[0]!, topicId: "tema-desconocido" };
    expect(isResultCompatible({ ...validResult, byTopic }, index)).toBe(false);
  });

  it("rechaza un concepto desconocido aunque los demás sean válidos", () => {
    const byConcept = [...validResult.byConcept];
    byConcept[0] = { ...byConcept[0]!, conceptId: "concepto-desconocido" };
    expect(isResultCompatible({ ...validResult, byConcept }, index)).toBe(false);
  });

  it("el diagnóstico descarta el resultado vacío y emite la selección inicial", () => {
    const empty: Result = {
      ...validResult,
      questionIds: [],
      byTopic: [],
      byConcept: [],
      review: [],
      recommendation: null,
    };
    const ops = createDiagnostic({
      quiz: { readQuiz: () => quizBank },
      catalog: { readCatalog: () => catalogData },
      progress: memoryStore(empty),
    });
    expect(ops.getLastResult()).toBeNull();
    const start = ops.startDiagnostic();
    expect(start.kind).toBe("ready");
    if (start.kind === "ready") {
      expect(start.questions.map((q) => q.id)).toEqual([...initialSelection]);
    }
  });

  it("el diagnóstico descarta el resultado con duplicados y emite la inicial", () => {
    const duplicated: Result = {
      ...validResult,
      questionIds: ["q-r05", "q-r05", "q-i08", "q-i09", "q-r04"],
    };
    const ops = createDiagnostic({
      quiz: { readQuiz: () => quizBank },
      catalog: { readCatalog: () => catalogData },
      progress: memoryStore(duplicated),
    });
    expect(ops.getLastResult()).toBeNull();
    const start = ops.startDiagnostic();
    if (start.kind === "ready") {
      expect(start.questions.map((q) => q.id)).toEqual([...initialSelection]);
    } else {
      throw new Error("se esperaba inicio listo");
    }
  });

  it("la portada muestra la invitación con un resultado vacío guardado", () => {
    const empty: Result = {
      ...validResult,
      questionIds: [],
      byTopic: [],
      byConcept: [],
      review: [],
      recommendation: null,
    };
    const home = createHomeProgress(homeIndex, () => storageWith(empty));
    expect(home.getLastResult()).toBeNull();
  });

  it("un resultado válido sigue habilitando la repetición con variantes", () => {
    const withFailure = evaluate(
      {
        ...makeAttempt(),
        answers: {
          ...makeAttempt().answers,
          "q-r04": { kind: "option", optionId: "b" },
        },
      },
      { questions: quizBank.questions, concepts, topics }
    );
    const ops = createDiagnostic({
      quiz: { readQuiz: () => quizBank },
      catalog: { readCatalog: () => catalogData },
      progress: memoryStore(withFailure),
    });
    expect(ops.getLastResult()).toEqual(withFailure);
    const start = ops.startDiagnostic();
    if (start.kind === "ready") {
      expect(start.questions.map((q) => q.id)).toContain("q-r04-v2");
      expect(start.reusedSelection).toBe(false);
    } else {
      throw new Error("se esperaba inicio listo");
    }
  });
});
