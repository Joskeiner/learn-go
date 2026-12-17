/**
 * P18 · Controlador DOM del examen (§7.1, §7.5 y §8.4.3). Opera la máquina
 * pura quiz-flow, presenta la selección emitida por startDiagnostic y
 * registra las elecciones por ID en memoria. El foco vuelve al enunciado
 * en cada cambio de paso y el error de omisión aparece junto al grupo.
 */
import type {
  DiagnosticOperations,
  PresentedQuestion,
} from "../learning/application/ports/input";
import type { SaveStatus } from "../learning/application/ports/output";
import type { Result } from "../learning/domain/model";
import {
  buildAttempt,
  createQuizFlow,
  currentQuestion,
  goNext,
  goPrevious,
  isLastStep,
  selectAnswer,
  type QuizFlowState,
} from "./quiz-flow";
import { routes } from "./routes";

const UNKNOWN_VALUE = "__duda__";
const MISSING_ANSWER_MESSAGE =
  "Elige una respuesta o marca «No lo sé» para continuar.";
const REUSED_NOTICE =
  "No hay fragmentos nuevos disponibles: se repetirá la misma selección de preguntas.";
const STALE_NOTICE =
  "El banco de preguntas cambió de versión. Inicia un intento de la versión actual.";

export interface QuizMountOptions {
  onComplete(result: Result, persistence: SaveStatus): void;
  /** true al repetir: lleva el foco al enunciado del primer paso. */
  focusFirstStep?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function optionHtml(
  question: PresentedQuestion,
  selected: string | null
): string {
  const options = question.options
    .map(
      (option) => `
      <label class="quiz-option">
        <input type="radio" name="quiz-respuesta" value="${escapeHtml(option.id)}"${
          selected === option.id ? " checked" : ""
        } />
        <span>${escapeHtml(option.text)}</span>
      </label>`
    )
    .join("");
  return `${options}
      <label class="quiz-option quiz-option--unknown">
        <input type="radio" name="quiz-respuesta" value="${UNKNOWN_VALUE}"${
          selected === UNKNOWN_VALUE ? " checked" : ""
        } />
        <span>No lo sé</span>
      </label>`;
}

function stepHtml(state: QuizFlowState, notice: string | null): string {
  const question = currentQuestion(state);
  const answer = state.answers[question.id];
  const selected =
    answer === undefined
      ? null
      : answer.kind === "unknown"
        ? UNKNOWN_VALUE
        : answer.optionId;
  const showError = state.errorQuestionId === question.id;
  return `
    <p class="quiz-progress" data-quiz-progress>Pregunta ${state.index + 1} de ${
      state.questions.length
    }</p>
    ${notice ? `<p class="quiz-notice" data-quiz-notice>${escapeHtml(notice)}</p>` : ""}
    <fieldset class="quiz-group">
      <legend class="quiz-legend">
        <span class="quiz-prompt" data-quiz-prompt tabindex="-1">${escapeHtml(
          question.prompt
        )}</span>
      </legend>
      ${
        question.code
          ? `<pre class="quiz-code" tabindex="0"><code>${escapeHtml(question.code)}</code></pre>`
          : ""
      }
      <div class="quiz-options">${optionHtml(question, selected)}</div>
      <p class="quiz-error" data-quiz-error role="alert"${showError ? "" : " hidden"}>${
        MISSING_ANSWER_MESSAGE
      }</p>
    </fieldset>
    <div class="quiz-nav">
      ${
        state.index > 0
          ? `<button type="button" class="quiz-secondary" data-quiz-prev>Anterior</button>`
          : ""
      }
      <button type="button" class="quiz-primary" data-quiz-next>${
        isLastStep(state) ? "Ver resultados" : "Siguiente"
      }</button>
    </div>`;
}

export function mountQuiz(
  root: HTMLElement,
  ops: DiagnosticOperations,
  options: QuizMountOptions
): () => void {
  let state: QuizFlowState | null = null;
  let notice: string | null = null;
  let stale: boolean;
  let firstRender = true;

  const focusPrompt = (): void => {
    root.querySelector<HTMLElement>("[data-quiz-prompt]")?.focus();
  };

  const render = (): void => {
    if (!state) return;
    root.innerHTML = stepHtml(state, notice);
    if (!firstRender) {
      focusPrompt();
    }
    firstRender = false;
  };

  const renderStale = (): void => {
    root.innerHTML = `
      <p class="quiz-notice" data-quiz-notice role="alert">${STALE_NOTICE}</p>
      <button type="button" class="quiz-primary" data-quiz-restart>Iniciar nuevo intento</button>`;
    root.querySelector<HTMLElement>("[data-quiz-restart]")?.focus();
  };

  const start = (): void => {
    stale = false;
    notice = null;
    firstRender = options.focusFirstStep !== true;
    const startResult = ops.startDiagnostic();
    if (startResult.kind === "unavailable") {
      state = null;
      root.innerHTML = `
        <p class="quiz-unavailable">Diagnóstico no disponible.</p>
        <p><a class="quiz-link" href="${routes.temario}">Ir al temario</a></p>`;
      return;
    }
    state = createQuizFlow(startResult.quizVersion, startResult.questions);
    if (startResult.reusedSelection) {
      notice = REUSED_NOTICE;
    }
    render();
  };

  const finish = (): void => {
    if (!state) return;
    const outcome = ops.finishDiagnostic(buildAttempt(state));
    if (outcome.kind === "completed") {
      unmount();
      options.onComplete(outcome.result, outcome.persistence);
      return;
    }
    if (outcome.kind === "stale-version") {
      stale = true;
      renderStale();
      return;
    }
    // Error de validación del núcleo: volver a la pregunta afectada.
    const index = state.questions.findIndex((q) => q.id === outcome.questionId);
    if (index >= 0) {
      state = { ...state, index, errorQuestionId: outcome.questionId };
      render();
    }
  };

  const onChange = (event: Event): void => {
    if (!state || stale) return;
    const target = event.target as HTMLInputElement | null;
    if (!target || target.name !== "quiz-respuesta") return;
    state = selectAnswer(
      state,
      target.value === UNKNOWN_VALUE
        ? { kind: "unknown" }
        : { kind: "option", optionId: target.value }
    );
    const error = root.querySelector<HTMLElement>("[data-quiz-error]");
    if (error) error.hidden = true;
  };

  const onClick = (event: Event): void => {
    const target = event.target as HTMLElement | null;
    if (!target || typeof target.closest !== "function") return;
    if (target.closest("[data-quiz-restart]")) {
      start();
      return;
    }
    if (!state || stale) return;
    if (target.closest("[data-quiz-prev]")) {
      state = goPrevious(state);
      render();
      return;
    }
    if (target.closest("[data-quiz-next]")) {
      const before = state;
      const next = goNext(state);
      if (next.errorQuestionId) {
        state = next;
        const error = root.querySelector<HTMLElement>("[data-quiz-error]");
        if (error) error.hidden = false;
        focusPrompt();
        return;
      }
      if (isLastStep(before)) {
        state = next;
        finish();
        return;
      }
      state = next;
      render();
    }
  };

  root.addEventListener("change", onChange);
  root.addEventListener("click", onClick);
  start();

  function unmount(): void {
    root.removeEventListener("change", onChange);
    root.removeEventListener("click", onClick);
  }

  return unmount;
}
