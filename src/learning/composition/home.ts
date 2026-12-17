/**
 * Composición cliente de la portada (§8.2 home.ts): lee el último resultado
 * con el adaptador del navegador y lo valida contra el índice mínimo
 * inyectado en build. No importa el banco del examen (§8.3).
 */
import { isResultCompatible } from "../application/compat";
import type { Result } from "../domain/model";
import {
  createBrowserProgress,
  type WebStorage,
} from "../adapters/progress/browser-progress";

/** Índice mínimo compartido: versión, IDs válidos y datos para enlaces. */
export interface HomeIndex {
  quizVersion: string;
  questionIds: readonly string[];
  topics: readonly { id: string; title: string }[];
  concepts: readonly {
    id: string;
    title: string;
    topicId: string;
    lessonId: string;
    lessonKind: "concepto" | "especial";
    labId: string;
  }[];
}

export interface HomeProgress {
  getLastResult(): Result | null;
}

export function createHomeProgress(
  index: HomeIndex,
  getStorage: () => WebStorage = () => window.localStorage
): HomeProgress {
  const store = createBrowserProgress(getStorage);
  return {
    getLastResult(): Result | null {
      const stored = store.load();
      if (!stored) return null;
      const compatible = isResultCompatible(stored, {
        quizVersion: index.quizVersion,
        questionIds: index.questionIds,
        topicIds: index.topics.map((t) => t.id),
        conceptIds: index.concepts.map((c) => c.id),
      });
      return compatible ? stored : null;
    },
  };
}
