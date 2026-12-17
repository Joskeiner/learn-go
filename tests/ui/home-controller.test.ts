import { describe, expect, it } from "bun:test";
import { createWindow, happyEvent } from "../helpers/dom";
import {
  mountHomePanel,
  recommendationView,
} from "../../src/ui/home-controller";
import {
  createHomeProgress,
  type HomeIndex,
} from "../../src/learning/composition/home";
import { createStaticComposition } from "../../src/learning/composition/static";
import { evaluate } from "../../src/learning/domain/evaluate";
import { PROGRESS_KEY } from "../../src/learning/adapters/progress/browser-progress";
import {
  concepts,
  makeAttempt,
  quizBank,
  topics,
} from "../helpers/fixtures";

const index: HomeIndex = {
  quizVersion: quizBank.quizVersion,
  questionIds: quizBank.questions.map((q) => q.id),
  topics: topics.map((t) => ({ id: t.id, title: t.title })),
  concepts: concepts.map((c) => ({
    id: c.id,
    title: c.title,
    topicId: c.topicId,
    lessonId: c.lessonId,
    lessonKind: "concepto" as const,
    labId: c.labId,
  })),
};

function resultRecommendingSlices() {
  const base = makeAttempt();
  return evaluate(
    {
      ...base,
      answers: {
        ...base.answers,
        "q-r04": { kind: "option", optionId: "b" },
      },
    },
    { questions: quizBank.questions, concepts, topics }
  );
}

function storageWith(result: unknown): Storage {
  const window = createWindow();
  if (result !== null) {
    window.localStorage.setItem(
      PROGRESS_KEY,
      JSON.stringify({ schemaVersion: 1, result })
    );
  }
  return window.localStorage;
}

function buildPanel(): { window: Window; root: HTMLElement } {
  const window = createWindow();
  const root = window.document.createElement("section");
  root.innerHTML = `
    <h2>¿Qué necesitas reforzar?</h2>
    <p>Realiza un diagnóstico breve…</p>
    <a class="panel-action" href="/diagnostico/" data-panel-action>
      <span data-panel-action-text>Empezar diagnóstico</span>
      <span aria-hidden="true">→</span>
    </a>`;
  window.document.body.appendChild(root);
  return { window, root };
}

describe("P19 · Panel de portada con el último resultado", () => {
  it("escucha pageshow y retira exactamente esa escucha al desmontar", () => {
    const { root } = buildPanel();
    const registered: Array<{ type: string; handler: () => void }> = [];
    const removed: Array<{ type: string; handler: () => void }> = [];
    const cleanup = mountHomePanel(root, createHomeProgress(index, () => storageWith(null)), index, {
      addEventListener: (type, handler) => registered.push({ type, handler }),
      removeEventListener: (type, handler) => removed.push({ type, handler }),
    });
    expect(registered).toHaveLength(1);
    expect(registered[0]!.type).toBe("pageshow");
    cleanup();
    expect(removed).toEqual(registered);
  });
  it("usa un título vacío si falta el tema del concepto", () => {
    expect(recommendationView(resultRecommendingSlices(), { ...index, topics: [] })?.label)
      .toBe(" · Repasar Capacidad de slices");
  });

  it("mantiene literalmente caracteres especiales del título recomendado", () => {
    const title = 'A & B > C " D';
    const hostileIndex = { ...index, concepts: index.concepts.map((c) => c.id === "slices-capacidad" ? { ...c, title } : c) };
    const { root } = buildPanel();
    const cleanup = mountHomePanel(root, createHomeProgress(hostileIndex, () => storageWith(resultRecommendingSlices())), hostileIndex, {
      addEventListener: () => {}, removeEventListener: () => {},
    });
    expect(root.querySelector("[data-recommendation]")?.textContent).toContain(title);
    cleanup();
  });

  it("sin texto de acción aún muestra la recomendación", () => {
    const { root } = buildPanel();
    root.querySelector("[data-panel-action-text]")!.remove();
    const cleanup = mountHomePanel(root, createHomeProgress(index, () => storageWith(resultRecommendingSlices())), index, {
      addEventListener: () => {}, removeEventListener: () => {},
    });
    expect(root.querySelector("[data-recommendation]")).not.toBeNull();
    cleanup();
  });
  it("traduce la recomendación a texto y destinos reales", () => {
    const view = recommendationView(resultRecommendingSlices(), index)!;
    expect(view.label).toBe("Memoria · Repasar Capacidad de slices");
    expect(view.lessonHref).toBe("/lecciones/leccion-slices-capacidad/");
    expect(view.labHref).toBe("/laboratorios/lab-slices-capacidad/");
  });

  it("primera visita: invitación intacta y sin franja", () => {
    const { root } = buildPanel();
    const progress = createHomeProgress(index, () => storageWith(null));
    const cleanup = mountHomePanel(root, progress, index, {
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    expect(root.querySelector("[data-recommendation]")).toBeNull();
    expect(root.querySelector("[data-panel-action-text]")!.textContent).toBe(
      "Empezar diagnóstico"
    );
    cleanup();
  });

  it("con resultado vigente: franja con lección y práctica y acción de repetir", () => {
    const { root } = buildPanel();
    const progress = createHomeProgress(index, () =>
      storageWith(resultRecommendingSlices())
    );
    const cleanup = mountHomePanel(root, progress, index, {
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    const strip = root.querySelector("[data-recommendation]")!;
    expect(strip.textContent).toContain("Memoria · Repasar Capacidad de slices");
    expect(
      root.querySelector('a[href="/lecciones/leccion-slices-capacidad/"]')
    ).not.toBeNull();
    expect(
      root.querySelector('a[href="/laboratorios/lab-slices-capacidad/"]')
    ).not.toBeNull();
    expect(root.querySelector("[data-panel-action-text]")!.textContent).toBe(
      "Repetir diagnóstico"
    );
    cleanup();
  });

  it("resultado incompatible con el índice se descarta (versión caducada)", () => {
    const { root } = buildPanel();
    const stale = { ...resultRecommendingSlices(), quizVersion: "vieja" };
    const progress = createHomeProgress(index, () => storageWith(stale));
    const cleanup = mountHomePanel(root, progress, index, {
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    expect(root.querySelector("[data-recommendation]")).toBeNull();
    expect(root.querySelector("[data-panel-action-text]")!.textContent).toBe(
      "Empezar diagnóstico"
    );
    cleanup();
  });

  it("pageshow vuelve a sincronizar (regreso desde el historial)", () => {
    const { root } = buildPanel();
    const storage = storageWith(null);
    const listeners: (() => void)[] = [];
    const env = {
      addEventListener: (_type: "pageshow", listener: () => void) => {
        listeners.push(listener);
      },
      removeEventListener: (_type: "pageshow", listener: () => void) => {
        const i = listeners.indexOf(listener);
        if (i >= 0) listeners.splice(i, 1);
      },
    };
    const progress = createHomeProgress(index, () => storage);
    const cleanup = mountHomePanel(root, progress, index, env);
    expect(root.querySelector("[data-recommendation]")).toBeNull();

    storage.setItem(
      PROGRESS_KEY,
      JSON.stringify({ schemaVersion: 1, result: resultRecommendingSlices() })
    );
    for (const listener of listeners) listener();
    expect(root.querySelector("[data-recommendation]")).not.toBeNull();

    // Al vaciar el almacén, el panel vuelve a la invitación.
    storage.removeItem(PROGRESS_KEY);
    for (const listener of listeners) listener();
    expect(root.querySelector("[data-recommendation]")).toBeNull();
    expect(root.querySelector("[data-panel-action-text]")!.textContent).toBe(
      "Empezar diagnóstico"
    );
    cleanup();
    expect(listeners).toHaveLength(0);
  });

  it("el índice mínimo no contiene preguntas ni claves", () => {
    const serialized = JSON.stringify(index);
    expect(serialized).not.toContain("correctId");
    expect(serialized).not.toContain("explanation");
    expect(serialized).not.toContain("options");
    expect(index.quizVersion).toBe(quizBank.quizVersion);
    expect(index.questionIds.length).toBe(6);
    // El índice real de build tampoco incluye el banco.
    const buildIndex = JSON.stringify(createStaticComposition().homeIndex());
    expect(buildIndex).not.toContain("correctId");
    expect(buildIndex).not.toContain("explanation");
    expect(buildIndex).not.toContain("options");
  });
});

describe("P19 · Panel de portada · bordes", () => {
  it("profundización usa el verbo Profundizar", () => {
    const base = makeAttempt();
    const result = evaluate(
      base,
      { questions: quizBank.questions, concepts, topics }
    );
    const view = recommendationView(result, index)!;
    expect(view.label).toBe("Concurrencia · Profundizar Cierre de canales");
  });

  it("lección especial enlaza a la ficha especial", () => {
    const specialIndex: HomeIndex = {
      ...index,
      concepts: index.concepts.map((c) =>
        c.id === "slices-capacidad"
          ? { ...c, lessonKind: "especial" as const }
          : c
      ),
    };
    const view = recommendationView(resultRecommendingSlices(), specialIndex)!;
    expect(view.lessonHref).toBe(
      "/lecciones-especiales/leccion-slices-capacidad/"
    );
  });

  it("recomendación con concepto eliminado devuelve null", () => {
    const result = {
      ...resultRecommendingSlices(),
      recommendation: { kind: "refuerzo" as const, conceptId: "eliminado" },
    };
    expect(recommendationView(result, index)).toBeNull();
  });

  it("resultado sin recomendación devuelve null", () => {
    const result = { ...resultRecommendingSlices(), recommendation: null };
    expect(recommendationView(result, index)).toBeNull();
  });

  it("la franja escapa el texto del concepto", () => {
    const hostileIndex: HomeIndex = {
      ...index,
      concepts: index.concepts.map((c) =>
        c.id === "slices-capacidad"
          ? { ...c, title: '<img src=x onerror="alert(1)">' }
          : c
      ),
    };
    const { root } = buildPanel();
    const progress = createHomeProgress(hostileIndex, () =>
      storageWith(resultRecommendingSlices())
    );
    const cleanup = mountHomePanel(root, progress, hostileIndex, {
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    expect(root.querySelector("img")).toBeNull();
    expect(root.querySelector("[data-recommendation]")!.textContent).toContain(
      "<img"
    );
    cleanup();
  });

  it("panel sin enlace de acción no falla al sincronizar", () => {
    const window = createWindow();
    const root = window.document.createElement("section");
    window.document.body.appendChild(root);
    const progress = createHomeProgress(index, () =>
      storageWith(resultRecommendingSlices())
    );
    const cleanup = mountHomePanel(root, progress, index, {
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    expect(root.querySelector("[data-recommendation]")).toBeNull();
    cleanup();
  });
});
