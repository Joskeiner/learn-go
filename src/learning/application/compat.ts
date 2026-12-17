/**
 * Compatibilidad de un resultado persistido con el índice vigente (§8.4.4).
 * Compartida por el diagnóstico y la portada para descartar versiones de
 * examen o IDs de tema, concepto o recomendación incompatibles.
 */
import type { Result } from "../domain/model";

export interface CompatibilityIndex {
  quizVersion: string;
  questionIds: readonly string[];
  topicIds: readonly string[];
  conceptIds: readonly string[];
}

export function isResultCompatible(
  result: Result,
  index: CompatibilityIndex
): boolean {
  const questionIds = new Set(index.questionIds);
  const conceptIds = new Set(index.conceptIds);
  const topicIds = new Set(index.topicIds);
  if (result.quizVersion !== index.quizVersion) return false;
  // Una selección vacía o con IDs duplicados no es un intento recuperable
  // (revisión PR #2): every() sobre [] pasaría de forma vacua.
  if (result.questionIds.length === 0) return false;
  if (new Set(result.questionIds).size !== result.questionIds.length) {
    return false;
  }
  if (!result.questionIds.every((id) => questionIds.has(id))) return false;
  if (!result.byTopic.every((t) => topicIds.has(t.topicId))) return false;
  if (!result.byConcept.every((c) => conceptIds.has(c.conceptId))) return false;
  if (result.recommendation && !conceptIds.has(result.recommendation.conceptId)) {
    return false;
  }
  return true;
}
