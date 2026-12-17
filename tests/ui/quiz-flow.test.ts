import { describe, expect, it } from "bun:test";
import {
  buildAttempt,
  createQuizFlow,
  currentQuestion,
  goNext,
  goPrevious,
  isLastStep,
  selectAnswer,
  type QuizFlowState,
} from "../../src/ui/quiz-flow";
import type { PresentedQuestion } from "../../src/learning/application/ports/input";
import { quizBank } from "../helpers/fixtures";

const questions: PresentedQuestion[] = quizBank.initialSelection.map((id) => {
  const q = quizBank.questions.find((item) => item.id === id)!;
  return {
    id: q.id,
    conceptId: q.conceptId,
    prompt: q.prompt,
    options: q.options,
  };
});

function start(): QuizFlowState {
  return createQuizFlow(quizBank.quizVersion, questions);
}

function answerCurrent(state: QuizFlowState): QuizFlowState {
  return selectAnswer(state, { kind: "option", optionId: "a" });
}

describe("P18 · Máquina de estados del examen", () => {
  it("inicia en el primer paso sin respuestas ni error", () => {
    const state = start();
    expect(state.index).toBe(0);
    expect(state.answers).toEqual({});
    expect(state.errorQuestionId).toBeNull();
    expect(currentQuestion(state).id).toBe(questions[0]!.id);
    expect(isLastStep(state)).toBe(false);
  });

  it("seleccionar registra la respuesta por ID de pregunta", () => {
    const state = answerCurrent(start());
    expect(state.answers["q-r05"]).toEqual({ kind: "option", optionId: "a" });
  });

  it("«No lo sé» se registra como duda explícita, distinta de la omisión", () => {
    const state = selectAnswer(start(), { kind: "unknown" });
    expect(state.answers["q-r05"]).toEqual({ kind: "unknown" });
    const next = goNext(state);
    expect(next.index).toBe(1);
    expect(next.errorQuestionId).toBeNull();
  });

  it("avanzar sin responder marca la pregunta afectada y no avanza", () => {
    const state = goNext(start());
    expect(state.index).toBe(0);
    expect(state.errorQuestionId).toBe("q-r05");
  });

  it("responder tras el error lo limpia al avanzar", () => {
    const withError = goNext(start());
    const answered = answerCurrent(withError);
    const next = goNext(answered);
    expect(next.index).toBe(1);
    expect(next.errorQuestionId).toBeNull();
  });

  it("retroceder conserva las respuestas y no baja de cero", () => {
    let state = answerCurrent(start());
    state = goNext(state);
    state = selectAnswer(state, { kind: "unknown" });
    state = goPrevious(state);
    expect(state.index).toBe(0);
    expect(state.answers["q-r05"]).toEqual({ kind: "option", optionId: "a" });
    expect(state.answers["q-i08"]).toEqual({ kind: "unknown" });
    state = goPrevious(state);
    expect(state.index).toBe(0);
  });

  it("cambiar la respuesta de un paso previo la sustituye", () => {
    let state = answerCurrent(start());
    state = goNext(state);
    state = goPrevious(state);
    state = selectAnswer(state, { kind: "option", optionId: "b" });
    expect(state.answers["q-r05"]).toEqual({ kind: "option", optionId: "b" });
  });

  it("el último paso se reconoce y no avanza más allá", () => {
    let state = start();
    for (let i = 0; i < questions.length; i++) {
      state = answerCurrent(state);
      if (i === questions.length - 1) {
        expect(isLastStep(state)).toBe(true);
        const stayed = goNext(state);
        expect(stayed.index).toBe(questions.length - 1);
      } else {
        state = goNext(state);
      }
    }
  });

  it("buildAttempt usa la selección emitida y el total del intento", () => {
    let state = start();
    for (let i = 0; i < questions.length; i++) {
      state = answerCurrent(state);
      if (i < questions.length - 1) state = goNext(state);
    }
    const attempt = buildAttempt(state);
    expect(attempt.quizVersion).toBe(quizBank.quizVersion);
    expect(attempt.questionIds).toEqual(questions.map((q) => q.id));
    expect(Object.keys(attempt.answers)).toHaveLength(questions.length);
  });

  it("buildAttempt con omisiones deja los IDs sin entrada", () => {
    const state = answerCurrent(start());
    const attempt = buildAttempt(state);
    expect(attempt.answers["q-i08"]).toBeUndefined();
    expect(attempt.questionIds).toHaveLength(questions.length);
  });
});
