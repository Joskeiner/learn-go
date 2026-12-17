/**
 * Cableado de la página de diagnóstico (revisión PR #2, P1): monta el
 * formulario y los resultados desmontando siempre el controlador anterior,
 * para que un intento repetido no herede listeners del intento previo.
 * Al repetir, el foco va al enunciado del primer paso.
 */
import type { DiagnosticOperations } from "../learning/application/ports/input";
import type { CatalogData, QuizBank } from "../learning/application/ports/output";
import { mountQuiz } from "./quiz-controller";
import { buildResultView, mountResults } from "./results-view";

export interface DiagnosticPageDeps {
  ops: DiagnosticOperations;
  catalog: CatalogData;
  bank: QuizBank;
}

export function mountDiagnosticPage(
  root: HTMLElement,
  deps: DiagnosticPageDeps
): () => void {
  let unmountQuiz: (() => void) | null = null;
  let unmountResults: (() => void) | null = null;

  const startQuiz = (focusFirstStep: boolean): void => {
    unmountResults?.();
    unmountResults = null;
    unmountQuiz?.();
    unmountQuiz = mountQuiz(root, deps.ops, {
      focusFirstStep,
      onComplete: (result, persistence) => {
        unmountQuiz?.();
        unmountQuiz = null;
        const view = buildResultView(result, deps.catalog, deps.bank, persistence);
        unmountResults = mountResults(root, view, {
          onRepeat: () => startQuiz(true),
        });
      },
    });
  };

  startQuiz(false);

  return () => {
    unmountQuiz?.();
    unmountQuiz = null;
    unmountResults?.();
    unmountResults = null;
  };
}
