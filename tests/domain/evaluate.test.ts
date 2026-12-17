import { describe, expect, it } from "bun:test";
import { evaluate } from "../../src/learning/domain/evaluate";
import type {
  Answer,
  Attempt,
  Question,
} from "../../src/learning/domain/model";
import {
  concepts,
  initialSelection,
  makeAttempt,
  quizBank,
  topics,
  variantQuestion,
} from "../helpers/fixtures";

const context = {
  questions: quizBank.questions,
  concepts,
  topics,
};

function attemptWith(
  answers: Record<string, Answer>,
  questionIds: readonly string[] = initialSelection,
): Attempt {
  return { quizVersion: quizBank.quizVersion, questionIds, answers };
}

function allCorrectExcept(
  wrong: Record<string, Answer>,
  questionIds: readonly string[] = initialSelection,
): Attempt {
  const base = makeAttempt({ questionIds });
  return attemptWith({ ...base.answers, ...wrong }, questionIds);
}

describe("P15 · Evaluación pura de intentos", () => {
  it("cinco aciertos: recuentos por tema y profundización", () => {
    const result = evaluate(makeAttempt(), context);
    expect(result.quizVersion).toBe(quizBank.quizVersion);
    expect(result.questionIds).toEqual(initialSelection);
    expect(result.byTopic).toEqual([
      { topicId: "concurrencia", correct: 3, total: 3 },
      { topicId: "memoria", correct: 1, total: 1 },
      { topicId: "runtime", correct: 1, total: 1 },
    ]);
    expect(result.recommendation).toEqual({
      kind: "profundizacion",
      conceptId: "canales-cierre",
    });
    expect(result.review.every((r) => r.status === "acierto")).toBe(true);
  });

  it("solo falla R04: Memoria 0/1 y refuerzo de capacidad de slices", () => {
    const result = evaluate(
      allCorrectExcept({ "q-r04": { kind: "option", optionId: "b" } }),
      context,
    );
    expect(result.byTopic).toEqual([
      { topicId: "concurrencia", correct: 3, total: 3 },
      { topicId: "memoria", correct: 0, total: 1 },
      { topicId: "runtime", correct: 1, total: 1 },
    ]);
    expect(result.recommendation).toEqual({
      kind: "refuerzo",
      conceptId: "slices-capacidad",
    });
    const review = result.review.find((r) => r.questionId === "q-r04")!;
    expect(review.status).toBe("error");
    expect(review.chosenOptionId).toBe("b");
    expect(review.correctOptionId).toBe("a");
    expect(review.explanation).toBe("Explicación de q-r04.");
  });

  it("«No lo sé» en R05 cuenta como duda dentro del total evaluado", () => {
    const result = evaluate(
      allCorrectExcept({ "q-r05": { kind: "unknown" } }),
      context,
    );
    expect(result.byTopic[0]).toEqual({
      topicId: "concurrencia",
      correct: 2,
      total: 3,
    });
    expect(result.recommendation).toEqual({
      kind: "refuerzo",
      conceptId: "canales-cierre",
    });
    const review = result.review.find((r) => r.questionId === "q-r05")!;
    expect(review.status).toBe("duda");
    expect(review.chosenOptionId).toBeNull();
  });

  it("empate 0/1 entre R05 e I09: gana el primero del catálogo aunque se invierta el orden", () => {
    const wrong: Record<string, Answer> = {
      "q-r05": { kind: "option", optionId: "a" },
      "q-i09": { kind: "option", optionId: "a" },
    };
    const inverted = [...initialSelection].reverse();
    const result = evaluate(allCorrectExcept(wrong, inverted), context);
    expect(result.byTopic[0]).toEqual({
      topicId: "concurrencia",
      correct: 1,
      total: 3,
    });
    expect(result.recommendation).toEqual({
      kind: "refuerzo",
      conceptId: "canales-cierre",
    });
    // La revisión conserva el orden mostrado, no el del catálogo.
    expect(result.review.map((r) => r.questionId)).toEqual(inverted);
  });

  it("prioriza la menor proporción de aciertos, no el menor número de errores", () => {
    // Banco con dos preguntas de canales-cierre (1/2) y una de slices (0/1).
    const extra: Question = {
      id: "q-r05-b",
      conceptId: "canales-cierre",
      prompt: "Segunda pregunta de canales",
      options: [
        { id: "a", text: "A" },
        { id: "b", text: "B" },
      ],
      correctId: "a",
      explanation: "Extra.",
    };
    const ids = ["q-r05", "q-r05-b", "q-r04"];
    const attempt = attemptWith(
      {
        "q-r05": { kind: "option", optionId: "b" }, // fallo
        "q-r05-b": { kind: "option", optionId: "a" }, // acierto
        "q-r04": { kind: "option", optionId: "b" }, // fallo
      },
      ids,
    );
    const result = evaluate(attempt, {
      ...context,
      questions: [...quizBank.questions, extra],
    });
    // canales-cierre 1/2 = 0,5; slices-capacidad 0/1 = 0 → gana slices.
    expect(result.recommendation).toEqual({
      kind: "refuerzo",
      conceptId: "slices-capacidad",
    });
  });

  it("la duda entra en la proporción y el empate real lo resuelve el catálogo", () => {
    const extra: Question = {
      id: "q-r04-b",
      conceptId: "slices-capacidad",
      prompt: "Segunda de slices",
      options: [
        { id: "a", text: "A" },
        { id: "b", text: "B" },
      ],
      correctId: "a",
      explanation: "Extra.",
    };
    const ids = ["q-r04", "q-r04-b", "q-r05", "q-i08"];
    const attempt = attemptWith(
      {
        "q-r04": { kind: "option", optionId: "a" },
        "q-r04-b": { kind: "option", optionId: "b" },
        "q-r05": { kind: "option", optionId: "b" },
        "q-i08": { kind: "unknown" },
      },
      ids,
    );
    const result = evaluate(attempt, {
      ...context,
      questions: [...quizBank.questions, extra],
    });
    // espera-de-tareas 0/1 (duda) gana a slices 1/2.
    expect(result.recommendation).toEqual({
      kind: "refuerzo",
      conceptId: "espera-de-tareas",
    });
    const slices = result.byConcept.find((c) => c.conceptId === "slices-capacidad")!;
    expect(slices).toEqual({
      conceptId: "slices-capacidad",
      topicId: "memoria",
      correct: 1,
      total: 2,
    });
  });

  it("conceptos y temas sin preguntas quedan «Sin evaluar» (total 0)", () => {
    const ids = ["q-r05", "q-i08", "q-i09", "q-a01"]; // sin q-r04
    const attempt = makeAttempt({ questionIds: ids });
    const result = evaluate(
      attemptWith(
        Object.fromEntries(
          ids.map((id) => [id, attempt.answers[id]!]),
        ),
        ids,
      ),
      context,
    );
    const slices = result.byConcept.find((c) => c.conceptId === "slices-capacidad")!;
    expect(slices.total).toBe(0);
    expect(result.byTopic.find((t) => t.topicId === "memoria")).toEqual({
      topicId: "memoria",
      correct: 0,
      total: 0,
    });
    // Con todo correcto, la profundización usa el primer concepto evaluado.
    expect(result.recommendation).toEqual({
      kind: "profundizacion",
      conceptId: "canales-cierre",
    });
  });

  it("la variante se corrige con su propia clave y explicación", () => {
    const ids = ["q-r05", "q-i08", "q-i09", "q-r04-v2", "q-a01"];
    const base = makeAttempt({ questionIds: initialSelection });
    const answers: Record<string, Answer> = {
      "q-r05": base.answers["q-r05"]!,
      "q-i08": base.answers["q-i08"]!,
      "q-i09": base.answers["q-i09"]!,
      "q-r04-v2": { kind: "option", optionId: "a" }, // clave de la variante es "c"
      "q-a01": base.answers["q-a01"]!,
    };
    const result = evaluate(attemptWith(answers, ids), context);
    const review = result.review.find((r) => r.questionId === "q-r04-v2")!;
    expect(review.status).toBe("error");
    expect(review.correctOptionId).toBe(variantQuestion.correctId);
    expect(review.explanation).toBe(variantQuestion.explanation);
    expect(result.recommendation).toEqual({
      kind: "refuerzo",
      conceptId: "slices-capacidad",
    });
  });

  it("empate 1/2 entre canales y slices: gana el primero del temario", () => {
    const extra: Question = {
      id: "q-r04-b",
      conceptId: "slices-capacidad",
      prompt: "Segunda de slices",
      options: [
        { id: "a", text: "A" },
        { id: "b", text: "B" },
      ],
      correctId: "a",
      explanation: "Extra.",
    };
    const extraCanales: Question = {
      id: "q-r05-b",
      conceptId: "canales-cierre",
      prompt: "Segunda de canales",
      options: [
        { id: "a", text: "A" },
        { id: "b", text: "B" },
      ],
      correctId: "a",
      explanation: "Extra.",
    };
    const ids = ["q-r04", "q-r04-b", "q-r05", "q-r05-b"];
    const attempt = attemptWith(
      {
        "q-r04": { kind: "option", optionId: "a" },
        "q-r04-b": { kind: "option", optionId: "b" },
        "q-r05": { kind: "option", optionId: "a" },
        "q-r05-b": { kind: "option", optionId: "b" },
      },
      ids,
    );
    const result = evaluate(attempt, {
      ...context,
      questions: [...quizBank.questions, extra, extraCanales],
    });
    // Ambos 1/2: gana canales-cierre por orden del temario.
    expect(result.recommendation).toEqual({
      kind: "refuerzo",
      conceptId: "canales-cierre",
    });
  });

  it("byConcept y byTopic siguen el orden del catálogo", () => {
    const result = evaluate(makeAttempt(), context);
    expect(result.byConcept.map((c) => c.conceptId)).toEqual(
      concepts.map((c) => c.id),
    );
    expect(result.byTopic.map((t) => t.topicId)).toEqual(topics.map((t) => t.id));
  });

  it("selección vacía: sin evaluables y recomendación nula", () => {
    const result = evaluate(attemptWith({}, []), context);
    expect(result.recommendation).toBeNull();
    expect(result.review).toEqual([]);
    expect(result.byTopic.every((t) => t.total === 0)).toBe(true);
  });

  it("un ID de pregunta desconocido es un error de programación, no un resultado", () => {
    expect(() =>
      evaluate(
        attemptWith({ "q-fantasma": { kind: "unknown" } }, ["q-fantasma"]),
        context,
      ),
    ).toThrow("q-fantasma");
  });

  it("una respuesta ausente identifica la pregunta afectada", () => {
    expect(() => evaluate(attemptWith({}, [initialSelection[0]!]), context))
      .toThrow(`Respuesta ausente al evaluar: ${initialSelection[0]}`);
  });

  it("con proporciones iguales y distintos totales mantiene el orden del catálogo", () => {
    const first = concepts[0]!;
    const second = concepts[1]!;
    const template = quizBank.questions[0]!;
    const questions = Array.from({ length: 6 }, (_, i) => ({
      ...template,
      id: `ratio-${i}`,
      conceptId: i < 2 ? first.id : second.id,
    }));
    const answers = Object.fromEntries(questions.map((q, i) => [q.id,
      { kind: "option" as const, optionId: [0, 2, 3].includes(i) ? q.correctId : "incorrecta" },
    ]));
    const result = evaluate({ quizVersion: "v", questionIds: questions.map((q) => q.id), answers },
      { questions, concepts: [first, second], topics });
    expect(result.recommendation).toEqual({ kind: "refuerzo", conceptId: first.id });
  });

  it("elige la menor proporción para diferentes cantidades de preguntas y aciertos", () => {
    const [first, second] = concepts;
    const template = quizBank.questions[0]!;
    for (let total1 = 1; total1 <= 4; total1++) {
      for (let total2 = 1; total2 <= 4; total2++) {
        for (let correct1 = 0; correct1 < total1; correct1++) {
          for (let correct2 = 0; correct2 < total2; correct2++) {
            const questions = Array.from({ length: total1 + total2 }, (_, i) => ({
              ...template, id: `q-${i}`, conceptId: i < total1 ? first!.id : second!.id,
            }));
            const answers = Object.fromEntries(questions.map((q, i) => [q.id, {
              kind: "option" as const,
              optionId: (i < total1 ? i < correct1 : i - total1 < correct2) ? q.correctId : "incorrecta",
            }]));
            const result = evaluate({ quizVersion: "v", questionIds: questions.map((q) => q.id), answers },
              { questions, concepts: [first!, second!], topics });
            expect(result.recommendation?.conceptId).toBe(correct1 * total2 <= correct2 * total1 ? first!.id : second!.id);
          }
        }
      }
    }
  });

  it("no muta el intento ni el contexto", () => {
    const attempt = makeAttempt();
    const snapshot = JSON.stringify({ attempt, context });
    evaluate(attempt, context);
    expect(JSON.stringify({ attempt, context })).toBe(snapshot);
  });
});
