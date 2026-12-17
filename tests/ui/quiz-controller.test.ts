import { describe, expect, it } from "bun:test";
import { createWindow, happyEvent } from "../helpers/dom";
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
  const window = createWindow();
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
  (el as unknown as HTMLElement).click();
}

function choose(root: HTMLElement, value: string): void {
  const input = root.querySelector<HTMLInputElement>(
    `input[name="quiz-respuesta"][value="${value}"]`
  );
  expect(input).not.toBeNull();
  input!.checked = true;
  input!.dispatchEvent(happyEvent(input!.ownerDocument.defaultView!, "change"));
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
    const error = root.querySelector("[data-quiz-error]") as unknown as HTMLElement;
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
    const window = createWindow();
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

describe("P18 · Controlador DOM · bordes y seguridad", () => {
  it("escapa enunciado, código y opciones con HTML hostil", () => {
    const hostile: QuizBank = {
      ...quizBank,
      questions: quizBank.questions.map((q, i) =>
        i === 0
          ? {
              ...q,
              prompt: '<script>alert("x")</script> & "pregunta"',
              code: '<img src=x onerror="alert(1)">',
              options: q.options.map((o, j) =>
                j === 0 ? { ...o, text: "<b>Opción</b> & más" } : o
              ),
            }
          : q
      ),
    };
    const { root, cleanup } = setup(hostile);
    expect(root.querySelector("script")).toBeNull();
    expect(root.querySelector("img")).toBeNull();
    expect(root.querySelector("[data-quiz-prompt]")!.textContent).toContain(
      '<script>alert("x")</script> & "pregunta"'
    );
    expect(root.querySelector(".quiz-code code")!.textContent).toContain(
      "<img"
    );
    expect(root.querySelector(".quiz-option span")!.textContent).toBe(
      "<b>Opción</b> & más"
    );
    cleanup();
  });

  it("pregunta sin código no renderiza bloque de código", () => {
    const noCode: QuizBank = {
      ...quizBank,
      questions: quizBank.questions.map((q) => {
        const { code: _code, ...rest } = q;
        return rest;
      }),
    };
    const { root, cleanup } = setup(noCode);
    expect(root.querySelector(".quiz-code")).toBeNull();
    cleanup();
  });

  it("error de validación del núcleo salta a la pregunta afectada", () => {
    const window = createWindow();
    const root = window.document.createElement("div");
    window.document.body.appendChild(root);
    const ops = {
      startDiagnostic: () => ({
        kind: "ready" as const,
        quizVersion: quizBank.quizVersion,
        questions: quizBank.initialSelection.map((id) => {
          const q = quizBank.questions.find((item) => item.id === id)!;
          return {
            id: q.id,
            conceptId: q.conceptId,
            prompt: q.prompt,
            options: q.options,
          };
        }),
        reusedSelection: false,
      }),
      finishDiagnostic: () => ({
        kind: "invalid" as const,
        questionId: "q-i09",
        reason: "missing-answer" as const,
      }),
      getLastResult: () => null,
    };
    const cleanup = mountQuiz(root, ops, { onComplete: () => {} });
    // Avanzar hasta el final con respuestas y pedir resultados.
    for (let i = 0; i < 5; i++) {
      const input = root.querySelector<HTMLInputElement>(
        'input[name="quiz-respuesta"]'
      )!;
      input.checked = true;
      input.dispatchEvent(
        happyEvent(window, "change")
      );
      click(root.querySelector("[data-quiz-next]"));
    }
    // El núcleo señaló q-i09 (índice 2): el controlador vuelve ahí con error.
    expect(root.querySelector("[data-quiz-progress]")!.textContent).toBe(
      "Pregunta 3 de 5"
    );
    expect(
      (root.querySelector("[data-quiz-error]") as unknown as HTMLElement).hidden
    ).toBe(false);
    cleanup();
  });

  it("error del núcleo con pregunta fuera de la selección no rompe el paso", () => {
    const window = createWindow();
    const root = window.document.createElement("div");
    window.document.body.appendChild(root);
    const ops = {
      startDiagnostic: () => ({
        kind: "ready" as const,
        quizVersion: quizBank.quizVersion,
        questions: quizBank.initialSelection.map((id) => {
          const q = quizBank.questions.find((item) => item.id === id)!;
          return {
            id: q.id,
            conceptId: q.conceptId,
            prompt: q.prompt,
            options: q.options,
          };
        }),
        reusedSelection: false,
      }),
      finishDiagnostic: () => ({
        kind: "invalid" as const,
        questionId: "q-fuera",
        reason: "unknown-question" as const,
      }),
      getLastResult: () => null,
    };
    const cleanup = mountQuiz(root, ops, { onComplete: () => {} });
    for (let i = 0; i < 5; i++) {
      const input = root.querySelector<HTMLInputElement>(
        'input[name="quiz-respuesta"]'
      )!;
      input.checked = true;
      input.dispatchEvent(
        happyEvent(window, "change")
      );
      click(root.querySelector("[data-quiz-next]"));
    }
    expect(root.querySelector("[data-quiz-progress]")!.textContent).toBe(
      "Pregunta 5 de 5"
    );
    cleanup();
  });

  it("el aviso de versión caducada enfoca el botón de reinicio", () => {
    const window = createWindow();
    const root = window.document.createElement("div");
    window.document.body.appendChild(root);
    let version = quizBank.quizVersion;
    const ops = createDiagnostic({
      quiz: {
        readQuiz: () => ({ ...quizBank, quizVersion: version }),
      },
      catalog: { readCatalog: () => catalogData },
      progress: memoryStore(),
    });
    const cleanup = mountQuiz(root, ops, { onComplete: () => {} });
    for (let i = 0; i < 4; i++) {
      choose(root, "a");
      click(root.querySelector("[data-quiz-next]"));
    }
    choose(root, "a");
    version = "otra-version";
    click(root.querySelector("[data-quiz-next]"));
    expect(window.document.activeElement).toBe(
      root.querySelector("[data-quiz-restart]")
    );
    cleanup();
  });

  it("retroceder también mueve el foco al enunciado", () => {
    const { root, document, cleanup } = setup();
    choose(root, "a");
    click(root.querySelector("[data-quiz-next]"));
    click(root.querySelector("[data-quiz-prev]"));
    expect(document.activeElement).toBe(
      root.querySelector("[data-quiz-prompt]")
    );
    cleanup();
  });

  it("un change sobre otro control no altera la respuesta", () => {
    const { root, cleanup } = setup();
    const stray = root.ownerDocument.createElement("input");
    stray.name = "otro-campo";
    stray.value = "z";
    root.appendChild(stray);
    stray.dispatchEvent(
      happyEvent(root.ownerDocument.defaultView!, "change")
    );
    click(root.querySelector("[data-quiz-next]"));
    // Sigue sin respuesta: aparece el error de omisión.
    expect(
      (root.querySelector("[data-quiz-error]") as unknown as HTMLElement).hidden
    ).toBe(false);
    cleanup();
  });
});

describe("P18 · Controlador DOM · presentación fina", () => {
  it("conserva la duda elegida al avanzar y regresar", () => {
    const { root, cleanup } = setup();
    choose(root, "__duda__");
    click(root.querySelector("[data-quiz-next]"));
    click(root.querySelector("[data-quiz-prev]"));
    const checked = root.querySelector<HTMLInputElement>('input[name="quiz-respuesta"]:checked');
    expect(checked?.value).toBe("__duda__");
    expect(root.querySelectorAll("input:checked")).toHaveLength(1);
    cleanup();
  });

  it("al responder después de una omisión oculta el error", () => {
    const { root, cleanup } = setup();
    click(root.querySelector("[data-quiz-next]"));
    choose(root, "a");
    expect(root.querySelector<HTMLElement>("[data-quiz-error]")!.hidden).toBe(true);
    cleanup();
  });
  it("el montaje inicial no roba el foco ni muestra error o aviso", () => {
    const { root, document, cleanup } = setup();
    expect(document.activeElement).not.toBe(
      root.querySelector("[data-quiz-prompt]")
    );
    expect(
      (root.querySelector("[data-quiz-error]") as unknown as HTMLElement).hidden
    ).toBe(true);
    expect(root.querySelector("[data-quiz-notice]")).toBeNull();
    expect(root.querySelectorAll("input:checked")).toHaveLength(0);
    expect(root.innerHTML).not.toContain("Stryker");
    cleanup();
  });

  it("solo la opción elegida queda marcada (una a la vez)", () => {
    const { root, cleanup } = setup();
    choose(root, "b");
    click(root.querySelector("[data-quiz-next]"));
    click(root.querySelector("[data-quiz-prev]"));
    expect(root.querySelectorAll("input:checked")).toHaveLength(1);
    choose(root, "__duda__");
    expect(root.querySelectorAll("input:checked")).toHaveLength(1);
    expect(root.innerHTML).not.toContain("Stryker");
    cleanup();
  });

  it("las opciones se renderizan contiguas sin texto intercalado", () => {
    const { root, cleanup } = setup();
    const labels = root.querySelectorAll(".quiz-option");
    expect(labels).toHaveLength(4);
    expect(root.innerHTML).toMatch(/<\/label>\s*<label class="quiz-option/);
    expect(root.textContent).not.toContain("Stryker");
    cleanup();
  });

  it("con aviso de repetición el texto es exactamente el esperado", () => {
    const bank: QuizBank = { ...quizBank, variants: {} };
    const { root, ops, cleanup } = setup(bank);
    answerAllCorrect(root, bank);
    cleanup();
    const cleanup2 = mountQuiz(root, ops, { onComplete: () => {} });
    const notice = root.querySelector("[data-quiz-notice]")!;
    expect(notice.textContent).toBe(
      "No hay fragmentos nuevos disponibles: se repetirá la misma selección de preguntas."
    );
    expect(root.textContent).not.toContain("Stryker");
    cleanup2();
  });

  it("tras versión caducada los controles del paso ya no operan", () => {
    const window = createWindow();
    const root = window.document.createElement("div");
    window.document.body.appendChild(root);
    let version = quizBank.quizVersion;
    const ops = createDiagnostic({
      quiz: { readQuiz: () => ({ ...quizBank, quizVersion: version }) },
      catalog: { readCatalog: () => catalogData },
      progress: memoryStore(),
    });
    const cleanup = mountQuiz(root, ops, { onComplete: () => {} });
    for (let i = 0; i < 4; i++) {
      choose(root, "a");
      click(root.querySelector("[data-quiz-next]"));
    }
    choose(root, "a");
    version = "nueva";
    click(root.querySelector("[data-quiz-next]"));
    // Inyectar controles falsos: el controlador debe ignorarlos en estado caducado.
    const fakeNext = window.document.createElement("button");
    fakeNext.setAttribute("data-quiz-next", "");
    root.appendChild(fakeNext);
    fakeNext.click();
    expect(root.querySelector("[data-quiz-restart]")).not.toBeNull();
    expect(root.textContent).not.toContain("Stryker");
    // Reiniciar: el nuevo intento no roba el foco al enunciado.
    click(root.querySelector("[data-quiz-restart]"));
    expect(window.document.activeElement).not.toBe(
      root.querySelector("[data-quiz-prompt]")
    );
    cleanup();
  });

  it("en estado no disponible los eventos no producen fallos", () => {
    const empty: QuizBank = { ...quizBank, questions: [], initialSelection: [] };
    const { root, window, cleanup } = setup(empty);
    const input = window.document.createElement("input");
    input.name = "quiz-respuesta";
    input.value = "a";
    root.appendChild(input);
    input.dispatchEvent(
      happyEvent(window, "change")
    );
    const fakeNext = window.document.createElement("button");
    fakeNext.setAttribute("data-quiz-next", "");
    root.appendChild(fakeNext);
    fakeNext.click();
    expect(root.textContent).toContain("Diagnóstico no disponible");
    expect(root.textContent).not.toContain("Stryker");
    cleanup();
  });
});


describe("Repetición del diagnóstico", () => {
  it("conserva el resultado al abandonar una repetición incompleta", () => {
    const bank: QuizBank = { ...quizBank, variants: {} };
    const { root, ops, store, completions } = setup(bank);
    answerAllCorrect(root, bank);
    const previous = store.current;
    expect(previous).not.toBeNull();
    expect(completions).toHaveLength(1);

    const cleanup = mountQuiz(root, ops, { onComplete: () => {} });
    const question = bank.questions.find((q) => q.id === bank.initialSelection[0])!;
    const wrong = question.options.find((option) => option.id !== question.correctId)!;
    choose(root, wrong.id);
    click(root.querySelector("[data-quiz-next]"));

    expect(root.querySelector("[data-quiz-progress]")!.textContent).toBe("Pregunta 2 de 5");
    expect(store.current).toEqual(previous);
    expect(completions).toHaveLength(1);
    cleanup();
  });
});
