/**
 * Evaluación pura de un intento validado (§7.3): aciertos, dudas, recuentos
 * por tema y concepto, revisión y recomendación con desempates del catálogo.
 * La validación del intento corresponde a la capa de aplicación (P16).
 */
import type {
  Answer,
  Attempt,
  Concept,
  ConceptScore,
  Question,
  Recommendation,
  Result,
  ReviewItem,
  Topic,
  TopicScore,
} from "./model";

export interface EvaluationContext {
  /** Banco con las claves de las preguntas que puede referir el intento. */
  questions: readonly Question[];
  /** Conceptos en orden del catálogo (temario y orden interno de cada tema). */
  concepts: readonly Concept[];
  /** Temas en orden del temario. */
  topics: readonly Topic[];
}

function statusOf(answer: Answer, question: Question): ReviewItem["status"] {
  if (answer.kind === "unknown") return "duda";
  return answer.optionId === question.correctId ? "acierto" : "error";
}

/** a.correct/a.total < b.correct/b.total sin errores de coma flotante. */
function worseRatio(a: ConceptScore, b: ConceptScore): boolean {
  return a.correct * b.total < b.correct * a.total;
}

export function evaluate(attempt: Attempt, context: EvaluationContext): Result {
  const byId = new Map(context.questions.map((q) => [q.id, q]));

  const review: ReviewItem[] = attempt.questionIds.map((questionId) => {
    const question = byId.get(questionId);
    if (!question) {
      throw new Error(`Pregunta desconocida al evaluar: ${questionId}`);
    }
    const answer = attempt.answers[questionId];
    if (!answer) {
      throw new Error(`Respuesta ausente al evaluar: ${questionId}`);
    }
    return {
      questionId,
      conceptId: question.conceptId,
      status: statusOf(answer, question),
      chosenOptionId: answer.kind === "option" ? answer.optionId : null,
      correctOptionId: question.correctId,
      explanation: question.explanation,
    };
  });

  const byConcept: ConceptScore[] = context.concepts.map((concept) => {
    const items = review.filter((r) => r.conceptId === concept.id);
    return {
      conceptId: concept.id,
      topicId: concept.topicId,
      correct: items.filter((r) => r.status === "acierto").length,
      total: items.length,
    };
  });

  const byTopic: TopicScore[] = context.topics.map((topic) => {
    const scores = byConcept.filter((c) => c.topicId === topic.id);
    return {
      topicId: topic.id,
      correct: scores.reduce((sum, s) => sum + s.correct, 0),
      total: scores.reduce((sum, s) => sum + s.total, 0),
    };
  });

  const evaluated = byConcept.filter((c) => c.total > 0);
  const failing = evaluated.filter((c) => c.correct < c.total);

  let recommendation: Recommendation | null = null;
  if (failing.length > 0) {
    // byConcept ya está en orden del catálogo: el primer mínimo gana empates.
    let worst = failing[0]!;
    for (const candidate of failing) {
      if (worseRatio(candidate, worst)) worst = candidate;
    }
    recommendation = { kind: "refuerzo", conceptId: worst.conceptId };
  } else if (evaluated.length > 0) {
    recommendation = {
      kind: "profundizacion",
      conceptId: evaluated[0]!.conceptId,
    };
  }

  return {
    quizVersion: attempt.quizVersion,
    questionIds: [...attempt.questionIds],
    byTopic,
    byConcept,
    review,
    recommendation,
  };
}
