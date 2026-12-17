/**
 * P18 · Máquina de estados pura del examen (§7.1): paso visible, respuestas
 * por ID de la selección emitida, validación visible y construcción del
 * intento. Sin DOM: el controlador la opera y gestiona el foco.
 */
import type { PresentedQuestion } from "../learning/application/ports/input";
import type { Answer, Attempt } from "../learning/domain/model";

export interface QuizFlowState {
  readonly quizVersion: string;
  readonly questions: readonly PresentedQuestion[];
  readonly index: number;
  readonly answers: Readonly<Record<string, Answer>>;
  /** Pregunta que mostró el error de omisión, si lo hay. */
  readonly errorQuestionId: string | null;
}

export function createQuizFlow(
  quizVersion: string,
  questions: readonly PresentedQuestion[]
): QuizFlowState {
  return {
    quizVersion,
    questions,
    index: 0,
    answers: {},
    errorQuestionId: null,
  };
}

export function currentQuestion(state: QuizFlowState): PresentedQuestion {
  return state.questions[state.index]!;
}

export function isLastStep(state: QuizFlowState): boolean {
  return state.index === state.questions.length - 1;
}

export function selectAnswer(state: QuizFlowState, answer: Answer): QuizFlowState {
  const question = currentQuestion(state);
  return {
    ...state,
    answers: { ...state.answers, [question.id]: answer },
    errorQuestionId: null,
  };
}

export function goNext(state: QuizFlowState): QuizFlowState {
  const question = currentQuestion(state);
  if (!state.answers[question.id]) {
    return { ...state, errorQuestionId: question.id };
  }
  if (isLastStep(state)) {
    return { ...state, errorQuestionId: null };
  }
  return { ...state, index: state.index + 1, errorQuestionId: null };
}

export function goPrevious(state: QuizFlowState): QuizFlowState {
  return {
    ...state,
    index: Math.max(0, state.index - 1),
    errorQuestionId: null,
  };
}

/** Intento sobre la selección emitida; las omisiones quedan sin entrada. */
export function buildAttempt(state: QuizFlowState): Attempt {
  return {
    quizVersion: state.quizVersion,
    questionIds: state.questions.map((q) => q.id),
    answers: state.answers,
  };
}
