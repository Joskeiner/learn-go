import { describe, expect, it } from "bun:test";
import { evaluate } from "../../src/learning/domain/evaluate";
import type { Attempt, Concept, Question, Topic } from "../../src/learning/domain/model";

/**
 * Contratos de evaluación: el refuerzo recae en el concepto con la menor
 * proporción de aciertos (comparada sin división), sin importar el orden de
 * llegada, y una respuesta ausente se rechaza en lugar de puntuarse.
 */
const topic: Topic = { id: "tema", title: "Tema", summary: "Resumen" };

function concept(id: string): Concept {
  return { id, topicId: topic.id, title: id, lessonId: `${id}-lec`, labId: `${id}-lab` };
}

function question(id: string, conceptId: string): Question {
  return {
    id,
    conceptId,
    prompt: id,
    options: [
      { id: "a", text: "A" },
      { id: "b", text: "B" },
    ],
    correctId: "a",
    explanation: "Explicación",
  };
}

/** Concepto «dos de tres» (2/3) y concepto «uno de cuatro» (1/4). */
const twoOfThree = concept("dos-de-tres");
const oneOfFour = concept("uno-de-cuatro");
const questions: Question[] = [
  question("t1", twoOfThree.id),
  question("t2", twoOfThree.id),
  question("t3", twoOfThree.id),
  question("f1", oneOfFour.id),
  question("f2", oneOfFour.id),
  question("f3", oneOfFour.id),
  question("f4", oneOfFour.id),
];
const attempt: Attempt = {
  quizVersion: "v1",
  questionIds: questions.map((q) => q.id),
  answers: {
    t1: { kind: "option", optionId: "a" },
    t2: { kind: "option", optionId: "a" },
    t3: { kind: "option", optionId: "b" },
    f1: { kind: "option", optionId: "a" },
    f2: { kind: "option", optionId: "b" },
    f3: { kind: "option", optionId: "b" },
    f4: { kind: "option", optionId: "b" },
  },
};

describe("Evaluación · refuerzo por proporción de aciertos", () => {
  it("el peor concepto gana con independencia del orden del catálogo", () => {
    for (const order of [[twoOfThree, oneOfFour], [oneOfFour, twoOfThree]]) {
      const result = evaluate(attempt, { questions, concepts: order, topics: [topic] });
      expect(result.recommendation).toEqual({ kind: "refuerzo", conceptId: oneOfFour.id });
    }
  });

  it("una respuesta ausente se rechaza al evaluar", () => {
    const missing: Attempt = { ...attempt, answers: { t1: { kind: "option", optionId: "a" } } };
    expect(() =>
      evaluate(missing, { questions, concepts: [twoOfThree], topics: [topic] }),
    ).toThrow("Respuesta ausente al evaluar: t2");
  });
});
