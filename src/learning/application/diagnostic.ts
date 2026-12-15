/**
 * Casos de uso del diagnóstico (§7.4 y §8): iniciar, repetir con variantes,
 * validar y finalizar intentos, y consultar el último resultado vigente.
 * Solo depende del dominio y de sus puertos; nada de DOM ni almacenamiento.
 */
import type { Attempt, Question, Result } from "../domain/model";
import { evaluate } from "../domain/evaluate";
import type {
  DiagnosticOperations,
  DiagnosticStart,
  FinishOutcome,
  PresentedQuestion,
} from "./ports/input";
import type {
  CatalogReader,
  ProgressStore,
  QuizBank,
  QuizReader,
} from "./ports/output";

export interface DiagnosticDeps {
  quiz: QuizReader;
  catalog: CatalogReader;
  progress: ProgressStore;
}

function present(question: Question): PresentedQuestion {
  return {
    id: question.id,
    conceptId: question.conceptId,
    prompt: question.prompt,
    ...(question.code !== undefined ? { code: question.code } : {}),
    options: question.options.map((o) => ({ id: o.id, text: o.text })),
  };
}

export function createDiagnostic(deps: DiagnosticDeps): DiagnosticOperations {
  let emitted: { quizVersion: string; questionIds: readonly string[] } | null =
    null;
  /** Último resultado válido en memoria; tiene prioridad sobre el almacén. */
  let memoryResult: Result | null = null;

  function bankQuestions(bank: QuizBank): Map<string, Question> {
    return new Map(bank.questions.map((q) => [q.id, q]));
  }

  function isCompatible(result: Result, bank: QuizBank): boolean {
    const { concepts, topics } = deps.catalog.readCatalog();
    const questionIds = new Set(bank.questions.map((q) => q.id));
    const conceptIds = new Set(concepts.map((c) => c.id));
    const topicIds = new Set(topics.map((t) => t.id));
    if (result.quizVersion !== bank.quizVersion) return false;
    if (!result.questionIds.every((id) => questionIds.has(id))) return false;
    if (!result.byTopic.every((t) => topicIds.has(t.topicId))) return false;
    if (!result.byConcept.every((c) => conceptIds.has(c.conceptId))) return false;
    if (
      result.recommendation &&
      !conceptIds.has(result.recommendation.conceptId)
    ) {
      return false;
    }
    return true;
  }

  function lastResult(): Result | null {
    if (memoryResult) return memoryResult;
    const bank = deps.quiz.readQuiz();
    const stored = deps.progress.load();
    if (stored && isCompatible(stored, bank)) return stored;
    return null;
  }

  /** Variante utilizable para un concepto: existe, es del concepto y es nueva. */
  function findVariant(
    bank: QuizBank,
    byId: Map<string, Question>,
    previousIds: readonly string[],
    conceptId: string,
  ): string | null {
    for (const candidate of bank.variants[conceptId] ?? []) {
      const question = byId.get(candidate);
      if (
        question &&
        question.conceptId === conceptId &&
        !previousIds.includes(candidate)
      ) {
        return candidate;
      }
    }
    return null;
  }

  /** Selección de repetición: sustituye una pregunta por una variante (§7.4.2). */
  function repeatSelection(
    bank: QuizBank,
    previous: Result,
  ): { questionIds: readonly string[]; reusedSelection: boolean } {
    const byId = bankQuestions(bank);
    const previousIds = previous.questionIds;
    const coveredConcepts = new Set(
      previousIds.map((id) => byId.get(id)!.conceptId),
    );
    const order: string[] = [];
    if (previous.recommendation) {
      order.push(previous.recommendation.conceptId);
    }
    for (const conceptId of bank.conceptOrder) {
      if (coveredConcepts.has(conceptId) && !order.includes(conceptId)) {
        order.push(conceptId);
      }
    }
    for (const conceptId of order) {
      const variant = findVariant(bank, byId, previousIds, conceptId);
      if (variant) {
        const questionIds = previousIds.map((id) =>
          byId.get(id)!.conceptId === conceptId ? variant : id,
        );
        return { questionIds, reusedSelection: false };
      }
    }
    return { questionIds: previousIds, reusedSelection: true };
  }

  function startDiagnostic(): DiagnosticStart {
    const bank = deps.quiz.readQuiz();
    if (bank.questions.length === 0 || bank.initialSelection.length === 0) {
      return { kind: "unavailable" };
    }
    const previous = lastResult();
    const selection = previous
      ? repeatSelection(bank, previous)
      : { questionIds: bank.initialSelection, reusedSelection: false };

    emitted = {
      quizVersion: bank.quizVersion,
      questionIds: selection.questionIds,
    };
    const byId = bankQuestions(bank);
    return {
      kind: "ready",
      quizVersion: bank.quizVersion,
      questions: selection.questionIds.map((id) => present(byId.get(id)!)),
      reusedSelection: selection.reusedSelection,
    };
  }

  function validateSelection(
    attempt: Attempt,
    byId: Map<string, Question>,
  ): FinishOutcome | null {
    const ids = attempt.questionIds;
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) {
        return { kind: "invalid", questionId: id, reason: "duplicate-question" };
      }
      seen.add(id);
    }
    for (const id of ids) {
      if (!byId.has(id)) {
        return { kind: "invalid", questionId: id, reason: "unknown-question" };
      }
    }
    const expected = emitted?.questionIds ?? [];
    const length = Math.max(ids.length, expected.length);
    for (let i = 0; i < length; i++) {
      if (ids[i] !== expected[i]) {
        return {
          kind: "invalid",
          questionId: ids[i] ?? expected[i] ?? "",
          reason: "selection-mismatch",
        };
      }
    }
    return null;
  }

  function validateAnswers(
    attempt: Attempt,
    byId: Map<string, Question>,
  ): FinishOutcome | null {
    for (const id of attempt.questionIds) {
      const answer = attempt.answers[id];
      if (!answer) {
        return { kind: "invalid", questionId: id, reason: "missing-answer" };
      }
      if (answer.kind === "option") {
        const question = byId.get(id)!;
        if (!question.options.some((o) => o.id === answer.optionId)) {
          return { kind: "invalid", questionId: id, reason: "invalid-option" };
        }
      }
    }
    return null;
  }

  function finishDiagnostic(attempt: Attempt): FinishOutcome {
    const bank = deps.quiz.readQuiz();
    if (attempt.quizVersion !== bank.quizVersion) {
      return { kind: "stale-version" };
    }
    const byId = bankQuestions(bank);
    const selectionError = validateSelection(attempt, byId);
    if (selectionError) return selectionError;
    const answerError = validateAnswers(attempt, byId);
    if (answerError) return answerError;

    const { concepts, topics } = deps.catalog.readCatalog();
    const result = evaluate(attempt, {
      questions: bank.questions,
      concepts,
      topics,
    });
    const persistence = deps.progress.save(result);
    memoryResult = result;
    return { kind: "completed", result, persistence };
  }

  return {
    startDiagnostic,
    finishDiagnostic,
    getLastResult: lastResult,
  };
}
