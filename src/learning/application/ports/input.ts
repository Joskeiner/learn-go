/**
 * Puertos de entrada (§8.3): operaciones que la interfaz puede invocar.
 * Los casos de uso los implementan; las páginas y controladores los consumen.
 */
import type {
  Attempt,
  Lab,
  Lesson,
  QuizOption,
  Result,
  Topic,
} from "../../domain/model";
import type { SaveStatus } from "./output";

/** Pregunta presentada al estudiante: sin clave ni explicación. */
export interface PresentedQuestion {
  id: string;
  conceptId: string;
  prompt: string;
  code?: string;
  options: readonly QuizOption[];
}

export type DiagnosticStart =
  | {
      kind: "ready";
      quizVersion: string;
      questions: readonly PresentedQuestion[];
      /** true si no había variantes aplicables y se repite la selección previa. */
      reusedSelection: boolean;
    }
  | { kind: "unavailable" };

export type FinishError =
  | {
      kind: "invalid";
      questionId: string;
      reason:
        | "missing-answer"
        | "invalid-option"
        | "unknown-question"
        | "duplicate-question"
        | "selection-mismatch";
    }
  | { kind: "stale-version" };

export type FinishOutcome =
  | FinishError
  | { kind: "completed"; result: Result; persistence: SaveStatus };

export interface CatalogQueries {
  listTopics(): readonly Topic[];
  getLesson(id: string): Lesson | null;
  listLabs(): readonly Lab[];
  getLab(id: string): Lab | null;
  listSpecialLessons(): readonly Lesson[];
}

export interface DiagnosticOperations {
  startDiagnostic(): DiagnosticStart;
  finishDiagnostic(attempt: Attempt): FinishOutcome;
  getLastResult(): Result | null;
}
