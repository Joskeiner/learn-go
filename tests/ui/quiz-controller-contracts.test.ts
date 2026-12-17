import { describe, expect, it } from "bun:test";
import { createWindow, happyEvent } from "../helpers/dom";
import { mountQuiz } from "../../src/ui/quiz-controller";
import { createDiagnostic } from "../../src/learning/application/diagnostic";
import type { DiagnosticOperations } from "../../src/learning/application/ports/input";
import type { QuizBank, SaveStatus } from "../../src/learning/application/ports/output";
import type { Result } from "../../src/learning/domain/model";
import { catalogData, memoryStore, quizBank } from "../helpers/fixtures";

/**
 * P18 · Contratos del controlador del examen: atributos y marcado exactos,
 * flujo de error de omisión, registro de «No lo sé», limpieza de escuchas y
 * estado caducado. Los listeners que lanzan se detectan con el evento `error`
 * de window, porque happy-dom no propaga esas excepciones al llamador.
 */
type FinishInput = Parameters<DiagnosticOperations["finishDiagnostic"]>[0];

interface Harness {
  window: Window;
  root: HTMLElement;
  errors: unknown[];
  finishCalls: { count: number };
  completions: { result: Result; persistence: SaveStatus }[];
  cleanup: () => void;
}

function setup(
  options: {
    bank?: () => QuizBank;
    overrides?: Partial<DiagnosticOperations>;
  } = {}
): Harness {
  const window = createWindow();
  const root = window.document.createElement("div");
  window.document.body.appendChild(root);
  const errors: unknown[] = [];
  window.addEventListener("error", (event: unknown) => {
    const e = event as { error?: unknown; message?: string };
    errors.push(e.error ?? e.message);
  });
  const bank = options.bank ?? (() => quizBank);
  const real = createDiagnostic({
    quiz: { readQuiz: () => bank() },
    catalog: { readCatalog: () => catalogData },
    progress: memoryStore(),
  });
  const finishCalls = { count: 0 };
  const ops: DiagnosticOperations = {
    ...real,
    finishDiagnostic: (attempt: FinishInput) => {
      finishCalls.count++;
      return real.finishDiagnostic(attempt);
    },
    ...options.overrides,
  };
  const completions: Harness["completions"] = [];
  const cleanup = mountQuiz(root, ops, {
    onComplete: (result, persistence) => completions.push({ result, persistence }),
  });
  return { window, root, errors, finishCalls, completions, cleanup };
}

function next(root: HTMLElement): void {
  (root.querySelector("[data-quiz-next]") as unknown as HTMLElement).click();
}

function prev(root: HTMLElement): void {
  (root.querySelector("[data-quiz-prev]") as unknown as HTMLElement).click();
}

function choose(harness: Harness, value: string): void {
  const input = harness.root.querySelector<HTMLInputElement>(
    `input[name="quiz-respuesta"][value="${value}"]`
  )!;
  input.checked = true;
  input.dispatchEvent(happyEvent(harness.window, "change"));
}

function attrNames(element: Element): string[] {
  return [...element.attributes].map((attr) => attr.name).sort();
}

function errorElement(root: HTMLElement): HTMLElement {
  return root.querySelector("[data-quiz-error]") as unknown as HTMLElement;
}

function progressText(root: HTMLElement): string | null {
  return root.querySelector("[data-quiz-progress]")!.textContent;
}

/** Texto no vacío que cuelga directamente de fieldset, opciones o navegación. */
function looseText(root: HTMLElement): string[] {
  const containers = root.querySelectorAll("fieldset, .quiz-options, .quiz-nav");
  const found: string[] = [];
  for (const container of containers) {
    for (const node of container.childNodes) {
      if (node.nodeType === 3 && node.textContent!.trim() !== "") {
        found.push(node.textContent!.trim());
      }
    }
  }
  return found;
}

describe("P18 · Contratos de marcado y estado del examen", () => {
  it("cada opción tiene solo sus atributos y únicamente la elegida queda marcada", () => {
    const harness = setup();
    choose(harness, "a");
    next(harness.root);
    prev(harness.root);

    const inputs = harness.root.querySelectorAll<HTMLInputElement>('input[name="quiz-respuesta"]');
    for (const input of inputs) {
      const expected =
        input.value === "a"
          ? ["checked", "name", "type", "value"]
          : ["name", "type", "value"];
      expect(attrNames(input)).toEqual(expected);
      expect(input.checked).toBe(input.value === "a");
    }
    expect(harness.errors).toEqual([]);
    harness.cleanup();
  });

  it("el aviso de omisión empieza oculto y solo cambia su atributo hidden", () => {
    const harness = setup();
    expect(attrNames(errorElement(harness.root))).toEqual([
      "class",
      "data-quiz-error",
      "hidden",
      "role",
    ]);

    next(harness.root);
    expect(attrNames(errorElement(harness.root))).toEqual([
      "class",
      "data-quiz-error",
      "role",
    ]);
    harness.cleanup();
  });

  it("el marcado de cada paso no contiene texto suelto fuera de sus elementos", () => {
    const harness = setup();
    for (let step = 0; step < quizBank.initialSelection.length; step++) {
      expect(looseText(harness.root)).toEqual([]);
      choose(harness, "a");
      next(harness.root);
    }
    expect(harness.errors).toEqual([]);
    harness.cleanup();
  });

  it("omitir la última pregunta muestra el aviso y no envía el intento", () => {
    const harness = setup();
    const last = quizBank.initialSelection.length - 1;
    for (let step = 0; step < last; step++) {
      choose(harness, "a");
      next(harness.root);
    }
    expect(progressText(harness.root)).toBe(`Pregunta ${last + 1} de ${last + 1}`);

    next(harness.root);

    expect(harness.finishCalls.count).toBe(0);
    expect(harness.completions).toEqual([]);
    expect(progressText(harness.root)).toBe(`Pregunta ${last + 1} de ${last + 1}`);
    expect(errorElement(harness.root).hidden).toBe(false);
    harness.cleanup();
  });

  it("elegir una respuesta con el aviso visible lo oculta", () => {
    const harness = setup();
    next(harness.root);
    expect(errorElement(harness.root).hidden).toBe(false);

    choose(harness, "a");

    expect(errorElement(harness.root).hidden).toBe(true);
    harness.cleanup();
  });

  it("«No lo sé» se registra como duda y cada opción con su ID", () => {
    const doubt = setup();
    for (let step = 0; step < quizBank.initialSelection.length; step++) {
      choose(doubt, "__duda__");
      next(doubt.root);
    }
    expect(doubt.completions).toHaveLength(1);
    expect(doubt.completions[0]!.result.review).toHaveLength(quizBank.initialSelection.length);
    expect(doubt.completions[0]!.result.review.every((item) => item.chosenOptionId === null)).toBe(true);
    doubt.cleanup();

    const answered = setup();
    for (const id of quizBank.initialSelection) {
      const question = quizBank.questions.find((q) => q.id === id)!;
      choose(answered, question.correctId);
      next(answered.root);
    }
    const review = answered.completions[0]!.result.review;
    expect(review).toHaveLength(quizBank.initialSelection.length);
    for (const item of review) {
      expect(item.chosenOptionId).toBe(item.correctOptionId);
    }
    answered.cleanup();
  });

  it("un error del núcleo en la primera pregunta devuelve el paso 1 con aviso", () => {
    const firstId = quizBank.initialSelection[0]!;
    const harness = setup({
      overrides: {
        finishDiagnostic: () => ({ kind: "invalid", questionId: firstId, reason: "missing-answer" }),
      },
    });
    const last = quizBank.initialSelection.length;
    for (let step = 0; step < last; step++) {
      choose(harness, "a");
      next(harness.root);
    }

    expect(progressText(harness.root)).toBe(`Pregunta 1 de ${last}`);
    expect(errorElement(harness.root).hidden).toBe(false);
    expect(harness.errors).toEqual([]);
    harness.cleanup();
  });

  it("un error del núcleo con pregunta desconocida no mueve el paso", () => {
    const last = quizBank.initialSelection.length;
    const harness = setup({
      overrides: {
        finishDiagnostic: () => ({ kind: "invalid", questionId: "desconocida", reason: "missing-answer" }),
      },
    });
    for (let step = 0; step < last; step++) {
      choose(harness, "a");
      next(harness.root);
    }

    expect(progressText(harness.root)).toBe(`Pregunta ${last} de ${last}`);
    expect(harness.errors).toEqual([]);
    harness.cleanup();
  });

  it("un clic fuera de los controles no avanza ni retrocede el paso", () => {
    const harness = setup();
    const before = progressText(harness.root);
    (harness.root.querySelector("[data-quiz-progress]") as unknown as HTMLElement).click();

    expect(progressText(harness.root)).toBe(before);
    expect(harness.errors).toEqual([]);
    harness.cleanup();
  });

  it("la limpieza deja de escuchar los cambios de respuesta", () => {
    const harness = setup();
    next(harness.root);
    expect(errorElement(harness.root).hidden).toBe(false);

    harness.cleanup();
    choose(harness, "a");

    expect(errorElement(harness.root).hidden).toBe(false);
  });

  it("tras versión caducada los controles falsos no completan el intento", () => {
    let version = quizBank.quizVersion;
    const harness = setup({ bank: () => ({ ...quizBank, quizVersion: version }) });
    for (let step = 0; step < quizBank.initialSelection.length - 1; step++) {
      choose(harness, "a");
      next(harness.root);
    }
    choose(harness, "a");
    version = "nueva";
    next(harness.root);
    expect(harness.root.querySelector("[data-quiz-restart]")).not.toBeNull();

    // Con la versión de nuevo vigente, un botón inyectado no debe enviar el intento.
    version = quizBank.quizVersion;
    const fakeNext = harness.window.document.createElement("button");
    fakeNext.setAttribute("data-quiz-next", "");
    harness.root.appendChild(fakeNext);
    fakeNext.click();

    expect(harness.completions).toEqual([]);
    expect(harness.errors).toEqual([]);
    harness.cleanup();
  });

  it("tras versión caducada un cambio de respuesta falso no produce errores", () => {
    let version = quizBank.quizVersion;
    const harness = setup({ bank: () => ({ ...quizBank, quizVersion: version }) });
    for (let step = 0; step < quizBank.initialSelection.length - 1; step++) {
      choose(harness, "a");
      next(harness.root);
    }
    choose(harness, "a");
    version = "nueva";
    next(harness.root);

    const fakeInput = harness.window.document.createElement("input");
    fakeInput.name = "quiz-respuesta";
    fakeInput.value = "a";
    harness.root.appendChild(fakeInput);
    fakeInput.dispatchEvent(happyEvent(harness.window, "change"));

    expect(harness.errors).toEqual([]);
    harness.cleanup();
  });

  it("sin estado disponible, los cambios y clics falsos no producen errores", () => {
    const empty: QuizBank = { ...quizBank, questions: [], initialSelection: [] };
    const harness = setup({ bank: () => empty });
    const input = harness.window.document.createElement("input");
    input.name = "quiz-respuesta";
    input.value = "a";
    harness.root.appendChild(input);
    input.dispatchEvent(happyEvent(harness.window, "change"));
    const fakeNext = harness.window.document.createElement("button");
    fakeNext.setAttribute("data-quiz-next", "");
    harness.root.appendChild(fakeNext);
    fakeNext.click();

    expect(harness.errors).toEqual([]);
    expect(harness.finishCalls.count).toBe(0);
    harness.cleanup();
  });
});
