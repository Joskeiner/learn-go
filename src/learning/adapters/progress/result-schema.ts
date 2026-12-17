/**
 * Validación estructural del resultado persistido (§8.4.4). Función pura: no
 * toca almacenamiento ni globals. Cada predicado es exportado para probarlo
 * de forma directa; el adaptador ya recoge cualquier excepción de acceso.
 */
import type { Result } from "../../domain/model";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

export function isCount(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0;
}

export function isScore(value: unknown): boolean {
  return (
    isRecord(value) &&
    isCount(value["correct"]) &&
    isCount(value["total"]) &&
    (value["correct"] as number) <= (value["total"] as number)
  );
}

export function isTopicScore(value: unknown): boolean {
  return isRecord(value) && typeof value["topicId"] === "string" && isScore(value);
}

export function isConceptScore(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value["conceptId"] === "string" &&
    typeof value["topicId"] === "string" &&
    isScore(value)
  );
}

export function isReviewItem(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const status = value["status"];
  const chosen = value["chosenOptionId"];
  return (
    typeof value["questionId"] === "string" &&
    typeof value["conceptId"] === "string" &&
    (status === "acierto" || status === "error" || status === "duda") &&
    (chosen === null || typeof chosen === "string") &&
    typeof value["correctOptionId"] === "string" &&
    typeof value["explanation"] === "string"
  );
}

export function isRecommendation(value: unknown): boolean {
  if (value === null) return true;
  return (
    isRecord(value) &&
    (value["kind"] === "refuerzo" || value["kind"] === "profundizacion") &&
    typeof value["conceptId"] === "string"
  );
}

export function isResult(value: unknown): value is Result {
  return (
    isRecord(value) &&
    typeof value["quizVersion"] === "string" &&
    isStringArray(value["questionIds"]) &&
    Array.isArray(value["byTopic"]) &&
    value["byTopic"].every(isTopicScore) &&
    Array.isArray(value["byConcept"]) &&
    value["byConcept"].every(isConceptScore) &&
    Array.isArray(value["review"]) &&
    value["review"].every(isReviewItem) &&
    isRecommendation(value["recommendation"])
  );
}
