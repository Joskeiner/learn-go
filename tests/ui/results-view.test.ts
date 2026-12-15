import { describe, expect, it } from "bun:test";
import { Window } from "happy-dom";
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
  it("refuerzo: concepto prioritario con aciertos sobre total y destinos", () => {
    const result = resultWith({ "q-r04": { kind: "option", optionId: "b" } });
    const view = buildResultView(result, catalogData, quizBank, "saved");
    expect(view.headline).toContain("Capacidad de slices");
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
    const window = new Window();
    const root = window.document.createElement("div");
    window.document.body.appendChild(root);
    let repeats = 0;
    const view = buildResultView(resultWith({}), catalogData, quizBank, "saved");
    const cleanup = mountResults(root, view, { onRepeat: () => repeats++ });
    expect(window.document.activeElement).toBe(
      root.querySelector("[data-result-heading]")
    );
    (root.querySelector("[data-quiz-repeat]") as HTMLElement).click();
    expect(repeats).toBe(1);
    cleanup();
    (root.querySelector("[data-quiz-repeat]") as HTMLElement).click();
    expect(repeats).toBe(1);
  });
});
