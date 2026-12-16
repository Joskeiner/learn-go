import { describe, expect, it } from "bun:test";
import { createWindow, happyEvent } from "../helpers/dom";
import { mountDiagnosticPage } from "../../src/ui/diagnostic-page";
import { createQuizComposition } from "../../src/learning/composition/quiz";
import { PROGRESS_KEY } from "../../src/learning/adapters/progress/browser-progress";
import type { WebStorage } from "../../src/learning/adapters/progress/browser-progress";
import type { QuizBank } from "../../src/learning/application/ports/output";
import { sampleQuiz } from "../../src/learning/adapters/content/data/quiz-data";

function countingStorage() {
  const data = new Map<string, string>();
  let saves = 0;
  const storage: WebStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      if (key === PROGRESS_KEY) saves++;
      data.set(key, value);
    },
  };
  return { storage, data, saves: () => saves };
}

function setup() {
  const window = createWindow();
  const root = window.document.createElement("div");
  window.document.body.appendChild(root);
  const store = countingStorage();
  const composition = createQuizComposition(() => store.storage);
  const cleanup = mountDiagnosticPage(root, composition);
  return { window, root, store, bank: composition.bank, cleanup };
}

function choose(root: HTMLElement, window: Window, value: string): void {
  const input = root.querySelector<HTMLInputElement>(
    `input[name="quiz-respuesta"][value="${value}"]`
  )!;
  input.checked = true;
  input.dispatchEvent(happyEvent(window, "change"));
}

function currentQuestion(root: HTMLElement, bank: QuizBank) {
  const prompt = root.querySelector("[data-quiz-prompt]")!.textContent!;
  return bank.questions.find((q) => q.prompt === prompt)!;
}

function completeAttempt(root: HTMLElement, window: Window, bank: QuizBank): void {
  const total = bank.initialSelection.length;
  for (let i = 0; i < total; i++) {
    const question = currentQuestion(root, bank);
    choose(root, window, question.correctId);
    (root.querySelector("[data-quiz-next]") as HTMLElement).click();
  }
}

function savedResult(store: ReturnType<typeof countingStorage>) {
  const raw = store.data.get(PROGRESS_KEY);
  return raw ? JSON.parse(raw).result : null;
}

describe("PR #2 · P1 · Flujo completo de la página de diagnóstico", () => {
  it("dos intentos completos y un tercero abandonado conservan el resultado del segundo", () => {
    const { window, root, store, bank, cleanup } = setup();

    // Intento 1: todo correcto → resultados y guardado.
    completeAttempt(root, window, bank);
    expect(root.querySelector("[data-result-heading]")).not.toBeNull();
    expect(store.saves()).toBe(1);
    const first = savedResult(store);

    // Repetir → intento 2 con la variante de slices.
    (root.querySelector("[data-quiz-repeat]") as HTMLElement).click();
    expect(root.querySelector("[data-quiz-progress]")!.textContent).toBe(
      "Pregunta 1 de 5"
    );
    completeAttempt(root, window, bank);
    expect(store.saves()).toBe(2);
    const second = savedResult(store);
    expect(second.questionIds).toContain("q-r04-v2");
    expect(second.questionIds).not.toEqual(first.questionIds);

    // Repetir → intento 3: responder una pregunta, avanzar y abandonar.
    (root.querySelector("[data-quiz-repeat]") as HTMLElement).click();
    const q1 = currentQuestion(root, bank);
    choose(root, window, q1.correctId);
    (root.querySelector("[data-quiz-next]") as HTMLElement).click();
    expect(root.querySelector("[data-quiz-progress]")!.textContent).toBe(
      "Pregunta 2 de 5"
    );
    // El controlador del intento 2 no debe seguir activo ni guardar nada.
    expect(store.saves()).toBe(2);
    expect(savedResult(store)).toEqual(second);

    // Completar el tercero: exactamente un guardado más.
    for (let i = 1; i < bank.initialSelection.length; i++) {
      const question = currentQuestion(root, bank);
      choose(root, window, question.correctId);
      (root.querySelector("[data-quiz-next]") as HTMLElement).click();
    }
    expect(store.saves()).toBe(3);
    expect(root.querySelector("[data-result-heading]")).not.toBeNull();
    cleanup();
  });

  it("al repetir, el foco va al enunciado del primer paso", () => {
    const { window, root, bank, cleanup } = setup();
    completeAttempt(root, window, bank);
    (root.querySelector("[data-quiz-repeat]") as HTMLElement).click();
    expect(window.document.activeElement).toBe(
      root.querySelector("[data-quiz-prompt]")
    );
    cleanup();
  });

  it("el montaje inicial no roba el foco", () => {
    const { window, root, cleanup } = setup();
    expect(window.document.activeElement).not.toBe(
      root.querySelector("[data-quiz-prompt]")
    );
    cleanup();
  });

  it("tras completar, los listeners del formulario ya no operan sobre los resultados", () => {
    const { window, root, store, bank, cleanup } = setup();
    completeAttempt(root, window, bank);
    expect(store.saves()).toBe(1);
    // Inyectar un botón «Siguiente» falso: el formulario desmontado no guarda.
    const fake = window.document.createElement("button");
    fake.setAttribute("data-quiz-next", "");
    root.appendChild(fake);
    fake.click();
    expect(store.saves()).toBe(1);
    cleanup();
  });

  it("la limpieza final retira formulario y resultados", () => {
    const { window, root, store, bank, cleanup } = setup();
    completeAttempt(root, window, bank);
    cleanup();
    (root.querySelector("[data-quiz-repeat]") as HTMLElement).click();
    // Sin cableado activo, repetir no monta un formulario nuevo.
    expect(root.querySelector("[data-quiz-progress]")).toBeNull();
    expect(store.saves()).toBe(1);
  });

  it("la variante del segundo intento se corrige con su propia clave", () => {
    const { window, root, store, bank, cleanup } = setup();
    completeAttempt(root, window, bank);
    (root.querySelector("[data-quiz-repeat]") as HTMLElement).click();
    // Responder la variante con la clave de la pregunta original.
    const variant = sampleQuiz.questions.find((q) => q.id === "q-r04-v2")!;
    const original = sampleQuiz.questions.find((q) => q.id === "q-r04")!;
    for (let i = 0; i < bank.initialSelection.length; i++) {
      const question = currentQuestion(root, bank);
      const answer =
        question.id === "q-r04-v2" ? original.correctId : question.correctId;
      choose(root, window, answer);
      (root.querySelector("[data-quiz-next]") as HTMLElement).click();
    }
    const result = savedResult(store);
    const review = result.review.find(
      (r: { questionId: string }) => r.questionId === "q-r04-v2"
    );
    expect(review.status).toBe("error");
    expect(review.correctOptionId).toBe(variant.correctId);
    expect(result.recommendation.conceptId).toBe("slices-capacidad");
    cleanup();
  });
});
