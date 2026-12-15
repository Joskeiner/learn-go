/**
 * P19 · Vista de resultados (§7.1 y wireframe §7.5): concepto prioritario,
 * aciertos sobre total por tema, revisión de cada respuesta y acciones.
 * Construcción pura del modelo y del HTML; el montaje gestiona el foco.
 */
import type { CatalogData, QuizBank } from "../learning/application/ports/output";
import type { Result } from "../learning/domain/model";
import { routes } from "./routes";

export interface ResultView {
  headline: string;
  recommendation: {
    label: string;
    scoreLabel: string;
    lessonHref: string;
    labHref: string;
  } | null;
  topics: { label: string }[];
  review: {
    statusLabel: string;
    prompt: string;
    chosenLabel: string;
    correctLabel: string;
    explanation: string;
  }[];
  persistenceWarning: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function buildResultView(
  result: Result,
  catalog: CatalogData,
  bank: QuizBank,
  persistence: "saved" | "memory-only"
): ResultView {
  const conceptById = new Map(catalog.concepts.map((c) => [c.id, c]));
  const topicById = new Map(catalog.topics.map((t) => [t.id, t]));
  const questionById = new Map(bank.questions.map((q) => [q.id, q]));
  const lessonById = new Map(catalog.lessons.map((l) => [l.id, l]));

  let headline = "Tu plan de refuerzo";
  let recommendation: ResultView["recommendation"] = null;
  if (result.recommendation) {
    const concept = conceptById.get(result.recommendation.conceptId);
    if (concept) {
      const topic = topicById.get(concept.topicId);
      const score = result.byConcept.find(
        (c) => c.conceptId === concept.id
      );
      const lesson = lessonById.get(concept.lessonId);
      const isReview = result.recommendation.kind === "refuerzo";
      headline = isReview
        ? `Repasa ${concept.title}`
        : `Profundiza: ${concept.title}`;
      recommendation = {
        label: `${topic?.title ?? ""} · ${concept.title}`,
        scoreLabel:
          score && score.total > 0
            ? `${topic?.title ?? ""} · ${score.correct} de ${score.total}`
            : `${topic?.title ?? ""} · Sin evaluar`,
        lessonHref: lesson ? routes.lessonFor(lesson) : routes.lesson(concept.lessonId),
        labHref: routes.lab(concept.labId),
      };
    }
  }

  const topics = result.byTopic.map((score) => {
    const title = topicById.get(score.topicId)?.title ?? score.topicId;
    return {
      label:
        score.total > 0
          ? `${title} · ${score.correct} de ${score.total}`
          : `${title} · Sin evaluar`,
    };
  });

  const review = result.review.map((item) => {
    const question = questionById.get(item.questionId);
    const chosen =
      item.chosenOptionId === null
        ? "No lo sé"
        : (question?.options.find((o) => o.id === item.chosenOptionId)?.text ??
          item.chosenOptionId);
    const correct =
      question?.options.find((o) => o.id === item.correctOptionId)?.text ??
      item.correctOptionId;
    return {
      statusLabel:
        item.status === "acierto"
          ? "Acierto"
          : item.status === "error"
            ? "Error"
            : "Duda",
      prompt: question?.prompt ?? item.questionId,
      chosenLabel: chosen,
      correctLabel: correct,
      explanation: item.explanation,
    };
  });

  return {
    headline,
    recommendation,
    topics,
    review,
    persistenceWarning: persistence === "memory-only",
  };
}

export function renderResultHtml(view: ResultView): string {
  const recommendationHtml = view.recommendation
    ? `
    <div class="result-recommendation" data-result-recommendation>
      <p class="result-score">${escapeHtml(view.recommendation.scoreLabel)}</p>
      <p class="result-actions">
        <a class="result-primary" href="${escapeHtml(view.recommendation.lessonHref)}">Repasar lección</a>
        <a class="result-secondary" href="${escapeHtml(view.recommendation.labHref)}">Practicar</a>
      </p>
    </div>`
    : "";
  const topicsHtml = view.topics
    .map((t) => `<li class="result-topic">${escapeHtml(t.label)}</li>`)
    .join("");
  const reviewHtml = view.review
    .map(
      (item) => `
      <li class="review-item review-item--${item.statusLabel.toLowerCase()}">
        <p class="review-status">${escapeHtml(item.statusLabel)}</p>
        <p class="review-prompt">${escapeHtml(item.prompt)}</p>
        <p class="review-answer">Tu respuesta: ${escapeHtml(item.chosenLabel)}</p>
        <p class="review-answer">Correcta: ${escapeHtml(item.correctLabel)}</p>
        <p class="review-explanation">${escapeHtml(item.explanation)}</p>
      </li>`
    )
    .join("");
  return `
  <section class="results" aria-labelledby="resultado-titulo">
    <h1 id="resultado-titulo" class="results-title" data-result-heading tabindex="-1">Tu plan de refuerzo</h1>
    <p class="result-headline">${escapeHtml(view.headline)}</p>
    ${
      view.persistenceWarning
        ? `<p class="result-warning" role="alert" data-result-warning>El guardado falló: el resultado se conservará solo mientras esta página esté abierta.</p>`
        : ""
    }
    ${recommendationHtml}
    <h2 class="result-section-title">Resultados por tema</h2>
    <ul class="result-topics">${topicsHtml}</ul>
    <details class="result-review">
      <summary>Revisar respuestas</summary>
      <ul class="review-list">${reviewHtml}</ul>
    </details>
    <p class="result-repeat">
      <button type="button" class="result-secondary" data-quiz-repeat>Repetir diagnóstico</button>
    </p>
  </section>`;
}

export interface ResultsMountOptions {
  onRepeat(): void;
}

/** Pinta el resultado, lleva el foco al encabezado y conecta la repetición. */
export function mountResults(
  root: HTMLElement,
  view: ResultView,
  options: ResultsMountOptions
): () => void {
  root.innerHTML = renderResultHtml(view);
  root.querySelector<HTMLElement>("[data-result-heading]")?.focus();
  const onClick = (event: Event): void => {
    const target = event.target as HTMLElement | null;
    if (target && typeof target.closest === "function" && target.closest("[data-quiz-repeat]")) {
      options.onRepeat();
    }
  };
  root.addEventListener("click", onClick);
  return () => {
    root.removeEventListener("click", onClick);
  };
}
