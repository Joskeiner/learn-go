/**
 * P19 · Controlador del panel de portada (§8.4.2): al cargar y al recuperar
 * la página del historial, muestra el último resultado vigente con los
 * destinos reales de su lección y práctica, o la invitación inicial.
 */
import type { HomeIndex, HomeProgress } from "../learning/composition/home";
import type { Result } from "../learning/domain/model";
import { routes } from "./routes";

export interface RecommendationView {
  label: string;
  lessonHref: string;
  labHref: string;
}

/** Traduce el ID recomendado a texto y enlaces con el índice mínimo. */
export function recommendationView(
  result: Result,
  index: HomeIndex
): RecommendationView | null {
  if (!result.recommendation) return null;
  const concept = index.concepts.find(
    (c) => c.id === result.recommendation!.conceptId
  );
  if (!concept) return null;
  const topic = index.topics.find((t) => t.id === concept.topicId);
  const verb =
    result.recommendation.kind === "refuerzo" ? "Repasar" : "Profundizar";
  return {
    label: `${topic?.title ?? ""} · ${verb} ${concept.title}`,
    lessonHref: routes.lessonFor({ id: concept.lessonId, kind: concept.lessonKind }),
    labHref: routes.lab(concept.labId),
  };
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function stripHtml(view: RecommendationView): string {
  return `
    <div class="recommendation" data-recommendation>
      <p class="recommendation-label">${escapeHtml(view.label)}</p>
      <p class="recommendation-links">
        <a class="recommendation-link" href="${escapeHtml(view.lessonHref)}">Repasar lección</a>
        <a class="recommendation-link" href="${escapeHtml(view.labHref)}">Practicar</a>
      </p>
    </div>`;
}

export interface HomePanelEnvironment {
  addEventListener(type: "pageshow", listener: () => void): void;
  removeEventListener(type: "pageshow", listener: () => void): void;
}

export function mountHomePanel(
  root: HTMLElement,
  progress: HomeProgress,
  index: HomeIndex,
  env: HomePanelEnvironment = window
): () => void {
  const action = root.querySelector<HTMLAnchorElement>("[data-panel-action]");
  const actionText = root.querySelector<HTMLElement>("[data-panel-action-text]");

  const sync = (): void => {
    const result = progress.getLastResult();
    const view = result ? recommendationView(result, index) : null;
    root.querySelector("[data-recommendation]")?.remove();
    if (view && action) {
      action.insertAdjacentHTML("beforebegin", stripHtml(view));
      if (actionText) actionText.textContent = "Repetir diagnóstico";
    } else if (actionText) {
      actionText.textContent = "Empezar diagnóstico";
    }
  };

  const onPageShow = (): void => {
    sync();
  };

  sync();
  env.addEventListener("pageshow", onPageShow);
  return () => {
    env.removeEventListener("pageshow", onPageShow);
  };
}
