/**
 * Composición cliente del examen (§8.2 quiz.ts): conecta el banco local,
 * el catálogo y el progreso del navegador con los casos de uso. Solo se
 * importa desde la ruta del diagnóstico: las preguntas y claves no viajan
 * a la portada (§8.3).
 */
import { createDiagnostic } from "../application/diagnostic";
import type { DiagnosticOperations } from "../application/ports/input";
import type { CatalogData, QuizBank } from "../application/ports/output";
import { createLocalCatalog } from "../adapters/content/local-catalog";
import { createLocalQuiz } from "../adapters/content/local-quiz";
import { sampleContent } from "../adapters/content/data/catalog-data";
import { sampleQuiz } from "../adapters/content/data/quiz-data";
import {
  createBrowserProgress,
  type WebStorage,
} from "../adapters/progress/browser-progress";

export interface QuizComposition {
  ops: DiagnosticOperations;
  catalog: CatalogData;
  bank: QuizBank;
}

export function createQuizComposition(
  getStorage: () => WebStorage = () => window.localStorage
): QuizComposition {
  const catalogReader = createLocalCatalog(sampleContent);
  const quizReader = createLocalQuiz(sampleQuiz, catalogReader);
  const ops = createDiagnostic({
    quiz: quizReader,
    catalog: catalogReader,
    progress: createBrowserProgress(getStorage),
  });
  return {
    ops,
    catalog: catalogReader.readCatalog(),
    bank: quizReader.readQuiz(),
  };
}
