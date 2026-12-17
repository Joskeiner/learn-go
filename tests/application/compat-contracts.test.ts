import { describe, expect, it } from "bun:test";
import { isResultCompatible } from "../../src/learning/application/compat";
import { evaluate } from "../../src/learning/domain/evaluate";
import { concepts, makeAttempt, quizBank, topics } from "../helpers/fixtures";

/** Compatibilidad: un solo ID desconocido en cualquier tema o concepto invalida el resultado. */
const result = evaluate(makeAttempt(), { questions: quizBank.questions, concepts, topics });
const index = {
  quizVersion: quizBank.quizVersion,
  questionIds: quizBank.questions.map((q) => q.id),
  topicIds: topics.map((t) => t.id),
  conceptIds: concepts.map((c) => c.id),
};

describe("Compatibilidad · referencias de temas y conceptos", () => {
  it("un resultado con todos los temas y conceptos conocidos es compatible", () => {
    expect(isResultCompatible(result, index)).toBe(true);
  });

  it("un tema desconocido entre temas válidos invalida el resultado", () => {
    const mixed = {
      ...result,
      byTopic: [...result.byTopic, { topicId: "tema-retirado", correct: 0, total: 1 }],
    };
    expect(isResultCompatible(mixed, index)).toBe(false);
  });

  it("un concepto desconocido entre conceptos válidos invalida el resultado", () => {
    const mixed = {
      ...result,
      byConcept: [
        ...result.byConcept,
        { conceptId: "concepto-retirado", topicId: topics[0]!.id, correct: 0, total: 1 },
      ],
    };
    expect(isResultCompatible(mixed, index)).toBe(false);
  });
});
