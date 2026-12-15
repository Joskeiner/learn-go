import { describe, expect, it } from "bun:test";
import { Window } from "happy-dom";
import { mountQuiz } from "../../src/ui/quiz-controller";
import { createDiagnostic } from "../../src/learning/application/diagnostic";
import type { QuizBank } from "../../src/learning/application/ports/output";
import type { Result } from "../../src/learning/domain/model";
import type { SaveStatus } from "../../src/learning/application/ports/output";
import {
  catalogData,
  memoryStore,
  quizBank,
} from "../helpers/fixtures";

function setup(bank: QuizBank = quizBank) {
  const window = new Window();
  const document = window.document;
  const root = document.createElement("div");
  document.body.appendChild(root);
  const store = memoryStore();
  const ops = createDiagnostic({
    quiz: { readQuiz: () => bank },
    catalog: { readCatalog: () => catalogData },
    progress: store,
  });
  const completions: { result: Result; persistence: SaveStatus }[] = [];
  const cleanup = mountQuiz(root, ops, {
    onComplete: (result, persistence) => completions.push({ result, persistence }),
  });
  return { window, document, root, ops, store, completions, cleanup };
}

function click(el: Element | null): void {
  expect(el).not.toBeNull();
  (el as HTMLElement).click();
}

function choose(root: HTMLElement, value: string): void {
  const input = root.querySelector<HTMLInputElement>(
    `input[name="quiz-respuesta"][value="${value}"]`
  );
  expect(input).not.toBeNull();
  input!.checked = true;
  input!.dispatchEvent(new (input!.ownerDocument.defaultView as Window).Event("change", { bubbles: true }));
}

function answerAllCorrect(root: HTMLElement, bank: QuizBank = quizBank): void {
  for (let step = 0; step < bank.initialSelection.length; step++) {
    const prompt = root.querySelector("[data-quiz-prompt]")!.textContent!;
    const question = bank.questions.find((q) => q.prompt === prompt)!;
    choose(root, question.correctId);
    click(root.querySelector("[data-quiz-next]"));
  }
}

describe("P18 · Controlador DOM del examen", () => {
  it("presenta el primer paso con fieldset, legend, opciones y «No lo sé»", () => {
    const { root, cleanup } = setup();
    expect(root.querySelector("[data-quiz-progress]")!.textContent).toBe(
      "Pregunta 1 de 5"
    );
    expect(root.querySelector("fieldset")).not.toBeNull();
    expect(root.querySelector("legend")).not.toBeNull();
    const options = root.querySelectorAll('input[name="quiz-respuesta"]');
    expect(options.length).toBe(4); // 3 opciones + No lo sé
    expect(root.textContent).toContain("No lo sé");
    expect(root.querySelector("[data-quiz-prev]")).toBeNull();
    expect(root.querySelector("[data-quiz-next]")!.textContent).toBe("Siguiente");
    cleanup();
  });

  it("avanzar sin respuesta muestra el error junto al grupo y enfoca la pregunta", () => {
    const { root, document, cleanup } = setup();
    click(root.querySelector("[data-quiz-next]"));
    const error = root.querySelector("[data-quiz-error]") as HTMLElement;
    expect(error.hidden).toBe(false);
    expect(error.textContent!.length).toBeGreaterThan(0);
    expect(root.querySelector("[data-quiz-progress]")!.textContent).toBe(
      "Pregunta 1 de 5"
    );
    expect(document.activeElement).toBe(root.querySelector("[data-quiz-prompt]"));
    cleanup();
  });

  it("avanzar con respuesta cambia de paso y mueve el foco al enunciado", () => {
    const { root, document, cleanup } = setup();
    choose(root, "a");
    click(root.querySelector("[data-quiz-next]"));
    expect(root.querySelector("[data-quiz-progress]")!.textContent).toBe(
      "Pregunta 2 de 5"
    );
    expect(document.activeElement).toBe(root.querySelector("[data-quiz-prompt]"));
    expect(root.querySelector("[data-quiz-prev]")).not.toBeNull();
    cleanup();
  });

  it("retroceder conserva la selección previa", () => {
    const { root, cleanup } = setup();
    choose(root, "b");
    click(root.querySelector("[data-quiz-next]"));
    click(root.querySelector("[data-quiz-prev]"));
    const checked = root.querySelector<HTMLInputElement>(
      'input[name="quiz-respuesta"]:checked'
    );
    expect(checked?.value).toBe("b");
    cleanup();
  });

  it("«No lo sé» permite avanzar y se distingue de la omisión", () => {
    const { root, cleanup } = setup();
    choose(root, "__duda__");
    click(root.querySelector("[data-quiz-next]"));
    expect(root.querySelector("[data-quiz-progress]")!.textContent).toBe(
      "Pregunta 2 de 5"
    );
    click(root.querySelector("[data-quiz-prev]"));
    const checked = root.querySelector<HTMLInputElement>(
      'input[name="quiz-respuesta"]:checked'
    );
    expect(checked?.value).toBe("__duda__");
    cleanup();
  });

  it("el último paso ofrece «Ver resultados» y completa con el total del intento", () => {
    const { root, completions, cleanup } = setup();
    answerAllCorrect(root);
    // answerAllCorrect hizo clic en «Ver resultados» en el último paso.
    expect(completions).toHaveLength(1);
    expect(completions[0]!.result.questionIds).toHaveLength(5);
    expect(completions[0]!.result.recommendation?.kind).toBe("profundizacion");
    expect(completions[0]!.persistence).toBe("saved");
    cleanup();
  });

  it("el botón final cambia de etiqueta en el último paso", () => {
    const { root, cleanup } = setup();
    for (let i = 0; i < 4; i++) {
      choose(root, "a");
      click(root.querySelector("[data-quiz-next]"));
    }
    expect(root.querySelector("[data-quiz-progress]")!.textContent).toBe(
      "Pregunta 5 de 5"
    );
    expect(root.querySelector("[data-quiz-next]")!.textContent).toBe(
      "Ver resultados"
    );
    cleanup();
  });

  it("banco vacío: «Diagnóstico no disponible» con enlace al temario", () => {
    const empty: QuizBank = { ...quizBank, questions: [], initialSelection: [] };
    const { root, cleanup } = setup(empty);
    expect(root.textContent).toContain("Diagnóstico no disponible");
    const link = root.querySelector<HTMLAnchorElement>("a[href='/#temario']");
    expect(link).not.toBeNull();
    cleanup();
  });

  it("sin variantes aplicables avisa que se repite la selección", () => {
    const bank: QuizBank = { ...quizBank, variants: {} };
    const { root, ops, cleanup } = setup(bank);
    answerAllCorrect(root, bank);
    cleanup();
    // Segundo montaje con los mismos casos de uso: hay resultado previo.
    const cleanup2 = mountQuiz(root, ops, { onComplete: () => {} });
    expect(root.textContent).toContain("misma selección");
    expect(root.querySelector("[data-quiz-progress]")!.textContent).toBe(
      "Pregunta 1 de 5"
    );
    cleanup2();
  });

  it("versión caducada al finalizar ofrece iniciar un intento actual", () => {
    const window = new Window();
    const root = window.document.createElement("div");
    window.document.body.appendChild(root);
    let bank: QuizBank = quizBank;
    const store = memoryStore();
    const ops = createDiagnostic({
      quiz: { readQuiz: () => bank },
      catalog: { readCatalog: () => catalogData },
      progress: store,
    });
    const completions: Result[] = [];
    const cleanup = mountQuiz(root, ops, {
      onComplete: (result) => completions.push(result),
    });
    // Responder todo el intento; el banco cambia de versión antes de finalizar.
    for (let i = 0; i < 4; i++) {
      choose(root, "a");
      click(root.querySelector("[data-quiz-next]"));
    }
    choose(root, "a");
    bank = { ...quizBank, quizVersion: "version-nueva" };
    click(root.querySelector("[data-quiz-next]"));
    expect(completions).toHaveLength(0);
    expect(root.textContent).toContain("versión");
    const restart = root.querySelector("[data-quiz-restart]");
    expect(restart).not.toBeNull();
    click(restart);
    expect(root.querySelector("[data-quiz-progress]")!.textContent).toBe(
      "Pregunta 1 de 5"
    );
    cleanup();
  });

  it("la limpieza retira los escuchadores del controlador", () => {
    const { root, cleanup } = setup();
    cleanup();
    choose(root, "a");
    click(root.querySelector("[data-quiz-next]"));
    // Sin controlador activo el paso no avanza.
    expect(root.querySelector("[data-quiz-progress]")!.textContent).toBe(
      "Pregunta 1 de 5"
    );
  });
});
