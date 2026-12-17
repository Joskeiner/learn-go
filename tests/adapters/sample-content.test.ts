import { describe, expect, it } from "bun:test";
import { sampleContent } from "../../src/learning/adapters/content/data/catalog-data";
import { sampleQuiz } from "../../src/learning/adapters/content/data/quiz-data";

describe("Contenido de muestra publicable", () => {
  it("ofrece texto y ejemplos completos en el catálogo", () => {
    const present = (value: string) => expect(value?.trim().length).toBeGreaterThan(0);
    for (const topic of sampleContent.topics) {
      present(topic.title);
      present(topic.summary);
    }
    for (const concept of sampleContent.concepts) present(concept.title);
    for (const lesson of sampleContent.lessons) {
      present(lesson.title);
      expect(["repaso", "intermedio", "avanzado"]).toContain(lesson.level);
      expect(["concepto", "especial"]).toContain(lesson.kind);
      for (const value of [lesson.body?.question, lesson.body?.explanation, lesson.body?.code, lesson.body?.output, lesson.body?.outputExplanation]) present(value);
    }
    for (const lab of sampleContent.labs) {
      for (const value of [lab.title, lab.code, lab.prediction, lab.answer, lab.explanation, lab.variation]) present(value);
    }
  });

  it("presenta preguntas y opciones comprensibles con una clave válida", () => {
    for (const question of sampleQuiz.questions) {
      expect(question.prompt.trim().length).toBeGreaterThan(0);
      expect(question.explanation.trim().length).toBeGreaterThan(0);
      if (question.code !== undefined) expect(question.code.trim().length).toBeGreaterThan(0);
      expect(question.options.length).toBeGreaterThanOrEqual(2);
      expect(question.options.some((option) => option.id === question.correctId)).toBe(true);
      for (const option of question.options) {
        expect(option.id.trim().length).toBeGreaterThan(0);
        expect(option.text.trim().length).toBeGreaterThan(0);
      }
      expect(new Set(question.options.map((option) => option.id)).size).toBe(question.options.length);
    }
  });
});
