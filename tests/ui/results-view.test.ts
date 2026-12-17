import { describe, expect, it } from "bun:test";
import { createWindow, happyEvent } from "../helpers/dom";
import {
  buildResultView,
  mountResults,
  renderResultHtml,
} from "../../src/ui/results-view";
import { evaluate } from "../../src/learning/domain/evaluate";
import type { Result } from "../../src/learning/domain/model";
import {
  catalogData,
  concepts,
  makeAttempt,
  quizBank,
  topics,
} from "../helpers/fixtures";

function resultWith(overrides: Record<string, { kind: "option"; optionId: string } | { kind: "unknown" }>): Result {
  const base = makeAttempt();
  return evaluate(
    { ...base, answers: { ...base.answers, ...overrides } },
    { questions: quizBank.questions, concepts, topics }
  );
}

describe("P19 · Vista de resultados", () => {
  it("ignora clics ajenos y clics sobre nodos de texto", () => {
    const window = createWindow();
    const root = window.document.createElement("div");
    window.document.body.appendChild(root);
    let count = 0;
    const cleanup = mountResults(root, buildResultView(resultWith({}), catalogData, quizBank, "saved"), { onRepeat: () => count++ });
    const unrelated = root.querySelector("[data-result-heading]")!;
    (unrelated as unknown as HTMLElement).click();
    unrelated.firstChild!.dispatchEvent(happyEvent(window, "click"));
    expect(count).toBe(0);
    cleanup();
  });

  it("usa el identificador de la respuesta correcta cuando falta su opción", () => {
    const base = resultWith({});
    const review = [{ ...base.review[0]!, correctOptionId: "opción-eliminada" }];
    const view = buildResultView({ ...base, review }, catalogData, quizBank, "saved");
    expect(view.review[0]!.correctLabel).toBe("opción-eliminada");
  });

  it("indica sin evaluar cuando falta el marcador del concepto recomendado", () => {
    const result = resultWith({});
    const view = buildResultView({ ...result, byConcept: [] }, catalogData, quizBank, "saved");
    expect(view.recommendation?.scoreLabel).toBe("Concurrencia · Sin evaluar");
  });
  it("refuerzo: concepto prioritario con aciertos sobre total y destinos", () => {
    const result = resultWith({ "q-r04": { kind: "option", optionId: "b" } });
    const view = buildResultView(result, catalogData, quizBank, "saved");
    expect(view.headline).toBe("Repasa Capacidad de slices");
    expect(view.recommendation!.label).toBe(
      "Memoria · Capacidad de slices"
    );
    expect(view.recommendation!.scoreLabel).toBe("Memoria · 0 de 1");
    expect(view.recommendation!.lessonHref).toBe(
      "/lecciones/leccion-slices-capacidad/"
    );
    expect(view.recommendation!.labHref).toBe(
      "/laboratorios/lab-slices-capacidad/"
    );
    expect(view.topics.map((t) => t.label)).toEqual([
      "Concurrencia · 3 de 3",
      "Memoria · 0 de 1",
      "Runtime · 1 de 1",
    ]);
    expect(view.persistenceWarning).toBe(false);
  });

  it("la revisión muestra respuesta elegida, correcta y explicación", () => {
    const result = resultWith({ "q-r05": { kind: "unknown" } });
    const view = buildResultView(result, catalogData, quizBank, "saved");
    const item = view.review.find((r) => r.prompt === quizBank.questions[0]!.prompt)!;
    expect(item.statusLabel).toBe("Duda");
    expect(item.chosenLabel).toBe("No lo sé");
    expect(item.correctLabel).toBe("Opción B");
    expect(item.explanation).toContain("q-r05");
  });

  it("cinco aciertos: encabezado de profundización y práctica enlazada", () => {
    const result = resultWith({});
    const view = buildResultView(result, catalogData, quizBank, "saved");
    expect(view.headline).toContain("Profundiza");
    expect(view.recommendation!.labHref).toBe(
      "/laboratorios/lab-canales-cierre/"
    );
  });

  it("temas sin evaluar se indican explícitamente", () => {
    const ids = ["q-r05", "q-i08", "q-i09", "q-a01"];
    const base = makeAttempt({ questionIds: ids });
    const answers = Object.fromEntries(
      ids.map((id) => [id, base.answers[id]!])
    );
    const result = evaluate(
      { quizVersion: quizBank.quizVersion, questionIds: ids, answers },
      { questions: quizBank.questions, concepts, topics }
    );
    const view = buildResultView(result, catalogData, quizBank, "saved");
    expect(view.topics.map((t) => t.label)).toContain("Memoria · Sin evaluar");
  });

  it("guardado temporal: aviso visible junto al resultado", () => {
    const view = buildResultView(resultWith({}), catalogData, quizBank, "memory-only");
    expect(view.persistenceWarning).toBe(true);
    const html = renderResultHtml(view);
    expect(html).toContain("solo mientras esta página esté abierta");
    expect(html).toContain('role="alert"');
  });

  it("el HTML escapa el contenido y ofrece repetir y revisar", () => {
    const view = buildResultView(resultWith({}), catalogData, quizBank, "saved");
    const html = renderResultHtml(view);
    expect(html).toContain("data-quiz-repeat");
    expect(html).toContain("Revisar respuestas");
    expect(html).toContain("Repasar lección");
    expect(html).toContain("Practicar");
    const hostile = {
      ...view,
      headline: '<script>alert("x")</script>',
    };
    const escaped = renderResultHtml(hostile);
    expect(escaped).not.toContain("<script>");
    expect(escaped).toContain("&lt;script&gt;");
  });

  it("mountResults enfoca el encabezado y conecta la repetición", () => {
    const window = createWindow();
    const root = window.document.createElement("div");
    window.document.body.appendChild(root);
    let repeats = 0;
    const view = buildResultView(resultWith({}), catalogData, quizBank, "saved");
    const cleanup = mountResults(root, view, { onRepeat: () => repeats++ });
    expect(window.document.activeElement).toBe(
      root.querySelector("[data-result-heading]")
    );
    (root.querySelector("[data-quiz-repeat]") as unknown as HTMLElement).click();
    expect(repeats).toBe(1);
    cleanup();
    (root.querySelector("[data-quiz-repeat]") as unknown as HTMLElement).click();
    expect(repeats).toBe(1);
  });
});

describe("P19 · Vista de resultados · bordes y escape", () => {
  it("escapeHtml neutraliza &, <, > y comillas", () => {
    const view = buildResultView(resultWith({}), catalogData, quizBank, "saved");
    const html = renderResultHtml({
      ...view,
      headline: `A & B < C > D " E`,
    });
    expect(html).toContain("A &amp; B &lt; C &gt; D &quot; E");
  });

  it("recomendación con concepto eliminado: sin franja y encabezado genérico", () => {
    const result = {
      ...resultWith({}),
      recommendation: { kind: "refuerzo" as const, conceptId: "eliminado" },
    };
    const view = buildResultView(result, catalogData, quizBank, "saved");
    expect(view.recommendation).toBeNull();
    expect(view.headline).toBe("Tu plan de refuerzo");
    expect(renderResultHtml(view)).not.toContain("data-result-recommendation");
  });

  it("revisión con pregunta fuera del banco usa los IDs como respaldo", () => {
    const base = resultWith({});
    const result = {
      ...base,
      review: [
        {
          questionId: "q-desconocida",
          conceptId: "slices-capacidad",
          status: "error" as const,
          chosenOptionId: "x",
          correctOptionId: "y",
          explanation: "Explicación.",
        },
      ],
    };
    const view = buildResultView(result, catalogData, quizBank, "saved");
    expect(view.review[0]!.prompt).toBe("q-desconocida");
    expect(view.review[0]!.chosenLabel).toBe("x");
    expect(view.review[0]!.correctLabel).toBe("y");
  });

  it("concepto recomendado sin evaluar muestra «Sin evaluar» en el marcador", () => {
    const base = resultWith({});
    const result = {
      ...base,
      byConcept: base.byConcept.map((c) =>
        c.conceptId === "canales-cierre" ? { ...c, correct: 0, total: 0 } : c
      ),
    };
    const view = buildResultView(result, catalogData, quizBank, "saved");
    expect(view.recommendation!.scoreLabel).toBe("Concurrencia · Sin evaluar");
  });

  it("tema desconocido en el marcador usa el ID como respaldo", () => {
    const base = resultWith({});
    const result = {
      ...base,
      byTopic: [{ topicId: "tema-eliminado", correct: 0, total: 1 }],
    };
    const view = buildResultView(result, catalogData, quizBank, "saved");
    expect(view.topics[0]!.label).toBe("tema-eliminado · 0 de 1");
  });

  it("lección especial recomendada enlaza a la ficha especial", () => {
    const specialCatalog = {
      ...catalogData,
      lessons: catalogData.lessons.map((l) =>
        l.id === "leccion-slices-capacidad"
          ? {
              ...l,
              kind: "especial" as const,
              source: { title: "Fuente", url: "https://example.com" },
            }
          : l
      ),
    };
    const result = resultWith({ "q-r04": { kind: "option", optionId: "b" } });
    const view = buildResultView(result, specialCatalog, quizBank, "saved");
    expect(view.recommendation!.lessonHref).toBe(
      "/lecciones-especiales/leccion-slices-capacidad/"
    );
  });

  it("lección eliminada del catálogo conserva la ruta de lección estándar", () => {
    const noLesson = {
      ...catalogData,
      lessons: catalogData.lessons.filter(
        (l) => l.id !== "leccion-slices-capacidad"
      ),
    };
    const result = resultWith({ "q-r04": { kind: "option", optionId: "b" } });
    const view = buildResultView(result, noLesson, quizBank, "saved");
    expect(view.recommendation!.lessonHref).toBe(
      "/lecciones/leccion-slices-capacidad/"
    );
  });

  it("opción elegida inexistente en la pregunta usa el ID como respaldo", () => {
    const base = resultWith({});
    const result = {
      ...base,
      review: base.review.map((r, i) =>
        i === 0 ? { ...r, chosenOptionId: "opcion-fantasma" } : r
      ),
    };
    const view = buildResultView(result, catalogData, quizBank, "saved");
    expect(view.review[0]!.chosenLabel).toBe("opcion-fantasma");
  });
});

describe("P19 · HTML de resultados · contenido exacto", () => {
  it("estados mixtos: etiquetas, clases y respuestas correctas en el HTML", () => {
    const result = resultWith({
      "q-r05": { kind: "unknown" },
      "q-r04": { kind: "option", optionId: "b" },
    });
    const view = buildResultView(result, catalogData, quizBank, "saved");
    const html = renderResultHtml(view);
    expect(html).toContain(">Acierto</p>");
    expect(html).toContain(">Error</p>");
    expect(html).toContain(">Duda</p>");
    expect(html).toContain("review-item--acierto");
    expect(html).toContain("review-item--error");
    expect(html).toContain("review-item--duda");
    expect(html).toContain("Tu respuesta: No lo sé");
    expect(html).toContain("Correcta: Opción B");
    expect(html).toContain("Tu respuesta: Opción B");
    expect(html).toContain("Correcta: Opción A");
    // Elementos contiguos, sin texto intercalado.
    expect(html).toMatch(/<\/li>\s*<li class="result-topic">/);
    expect(html).toMatch(/<\/li>\s*<li class="review-item/);
    expect(html).not.toContain("Stryker");
    expect(html).toContain("Concurrencia · 2 de 3");
    expect(html).toContain("Memoria · 0 de 1");
  });

  it("sin recomendación el HTML no contiene texto residual", () => {
    const result = { ...resultWith({}), recommendation: null };
    const view = buildResultView(result, catalogData, quizBank, "saved");
    const html = renderResultHtml(view);
    expect(html).not.toContain("Stryker");
    expect(html).not.toContain("result-recommendation");
    expect(html).toContain("Tu plan de refuerzo");
  });

  it("sin aviso de guardado el HTML no contiene el bloque de alerta", () => {
    const view = buildResultView(resultWith({}), catalogData, quizBank, "saved");
    const html = renderResultHtml(view);
    expect(html).not.toContain("result-warning");
    expect(html).not.toContain("Stryker");
  });

  it("concepto recomendado con tema eliminado usa respaldo vacío", () => {
    const brokenCatalog = {
      ...catalogData,
      topics: catalogData.topics.filter((t) => t.id !== "memoria"),
      concepts: catalogData.concepts.map((c) =>
        c.id === "slices-capacidad" ? { ...c, topicId: "memoria" } : c
      ),
    };
    const result = resultWith({ "q-r04": { kind: "option", optionId: "b" } });
    const view = buildResultView(result, brokenCatalog, quizBank, "saved");
    expect(view.recommendation!.label).toBe(" · Capacidad de slices");
    expect(view.recommendation!.scoreLabel).toBe(" · 0 de 1");
    const withoutScore = buildResultView({ ...result, byConcept: [] }, brokenCatalog, quizBank, "saved");
    expect(withoutScore.recommendation!.scoreLabel).toBe(" · Sin evaluar");
  });
});
