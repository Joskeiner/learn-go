import { describe, expect, it } from "bun:test";
import {
  isConceptScore,
  isCount,
  isRecommendation,
  isRecord,
  isResult,
  isReviewItem,
  isScore,
  isStringArray,
  isTopicScore,
} from "../../src/learning/adapters/progress/result-schema";
import { evaluate } from "../../src/learning/domain/evaluate";
import { concepts, makeAttempt, quizBank, topics } from "../helpers/fixtures";

/** Predicados de validación del resultado persistido, probados uno a uno. */
const validResult = evaluate(makeAttempt(), {
  questions: quizBank.questions,
  concepts,
  topics,
});
const validReview = validResult.review[0]!;

describe("P17 · Predicados del esquema de resultado", () => {
  it("isRecord acepta solo objetos planos no nulos", () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord({ a: 1 })).toBe(true);
    for (const value of [null, undefined, [], [1], "texto", 7, true]) {
      expect(isRecord(value)).toBe(false);
    }
  });

  it("isStringArray exige que todos los elementos sean cadenas", () => {
    expect(isStringArray([])).toBe(true);
    expect(isStringArray(["a", "b"])).toBe(true);
    expect(isStringArray(["a", 1])).toBe(false);
    expect(isStringArray([null])).toBe(false);
    expect(isStringArray("a")).toBe(false);
  });

  it("isCount acepta enteros no negativos", () => {
    expect(isCount(0)).toBe(true);
    expect(isCount(3)).toBe(true);
    for (const value of [-1, 1.5, "1", null, NaN, Infinity]) {
      expect(isCount(value)).toBe(false);
    }
  });

  it("isScore exige recuentos válidos con aciertos no mayores que el total", () => {
    expect(isScore({ correct: 0, total: 0 })).toBe(true);
    expect(isScore({ correct: 1, total: 2 })).toBe(true);
    expect(isScore({ correct: 3, total: 2 })).toBe(false);
    expect(isScore({ correct: 1 })).toBe(false);
    expect(isScore(null)).toBe(false);
  });

  it("isTopicScore exige topicId cadena y recuento válido", () => {
    expect(isTopicScore({ topicId: "memoria", correct: 0, total: 1 })).toBe(true);
    expect(isTopicScore({ correct: 0, total: 1 })).toBe(false);
    expect(isTopicScore({ topicId: 4, correct: 0, total: 1 })).toBe(false);
    expect(isTopicScore(null)).toBe(false);
  });

  it("isConceptScore exige conceptId y topicId cadenas y recuento válido", () => {
    expect(isConceptScore({ conceptId: "c", topicId: "t", correct: 0, total: 1 })).toBe(true);
    expect(isConceptScore({ topicId: "t", correct: 0, total: 1 })).toBe(false);
    expect(isConceptScore({ conceptId: "c", correct: 0, total: 1 })).toBe(false);
    expect(isConceptScore({ conceptId: "c", topicId: "t", correct: 2, total: 1 })).toBe(false);
    expect(isConceptScore(null)).toBe(false);
  });

  it("isReviewItem acepta los tres estados y «No lo sé» con chosenOptionId null", () => {
    expect(isReviewItem(validReview)).toBe(true);
    for (const status of ["acierto", "error", "duda"]) {
      expect(isReviewItem({ ...validReview, status })).toBe(true);
    }
    expect(isReviewItem({ ...validReview, chosenOptionId: null })).toBe(true);
  });

  it("isReviewItem rechaza cada campo con tipo o valor incorrecto", () => {
    const broken = [
      { questionId: 3 },
      { conceptId: null },
      { status: "otro" },
      { chosenOptionId: 7 },
      { correctOptionId: false },
      { explanation: {} },
    ];
    for (const patch of broken) {
      expect(isReviewItem({ ...validReview, ...patch })).toBe(false);
    }
    expect(isReviewItem(null)).toBe(false);
  });

  it("isRecommendation acepta null y los dos tipos con conceptId", () => {
    expect(isRecommendation(null)).toBe(true);
    expect(isRecommendation({ kind: "refuerzo", conceptId: "c" })).toBe(true);
    expect(isRecommendation({ kind: "profundizacion", conceptId: "c" })).toBe(true);
    expect(isRecommendation({ kind: "otro", conceptId: "c" })).toBe(false);
    expect(isRecommendation({ kind: "refuerzo", conceptId: 9 })).toBe(false);
    expect(isRecommendation([])).toBe(false);
    expect(isRecommendation("refuerzo")).toBe(false);
  });

  it("isResult acepta un resultado válido y rechaza cada raíz incorrecta", () => {
    expect(isResult(validResult)).toBe(true);
    const broken = [
      { quizVersion: null },
      { questionIds: [1] },
      { byTopic: "no-array" },
      { byConcept: [42] },
      { review: "no-array" },
      { recommendation: "refuerzo" },
    ];
    for (const patch of broken) {
      expect(isResult({ ...validResult, ...patch })).toBe(false);
    }
    expect(isResult([validResult])).toBe(false);
    expect(isResult(null)).toBe(false);
  });
});
