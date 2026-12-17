/**
 * Adaptador de progreso del navegador (§8.4.4): una sola clave con
 * `schemaVersion`, validación de JSON y estructura, y acceso protegido.
 * Recibe el almacenamiento por parámetro; no toca globals por su cuenta.
 */
import type { Result } from "../../domain/model";
import type { ProgressStore, SaveStatus } from "../../application/ports/output";

export const PROGRESS_KEY = "go-por-dentro:resultado";
export const SCHEMA_VERSION = 1;

/** Subconjunto de Storage que necesita el adaptador (sin tipos globales DOM). */
export interface WebStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isScore(value: unknown): boolean {
  return (
    isRecord(value) &&
    isCount(value["correct"]) &&
    isCount(value["total"]) &&
    (value["correct"] as number) <= (value["total"] as number)
  );
}

function isTopicScore(value: unknown): boolean {
  return isRecord(value) && typeof value["topicId"] === "string" && isScore(value);
}

function isConceptScore(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value["conceptId"] === "string" &&
    typeof value["topicId"] === "string" &&
    isScore(value)
  );
}

function isReviewItem(value: unknown): boolean {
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

function isRecommendation(value: unknown): boolean {
  if (value === null) return true;
  return (
    isRecord(value) &&
    (value["kind"] === "refuerzo" || value["kind"] === "profundizacion") &&
    typeof value["conceptId"] === "string"
  );
}

function isResult(value: unknown): value is Result {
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

export function createBrowserProgress(
  getStorage: () => WebStorage,
): ProgressStore {
  return {
    load(): Result | null {
      try {
        const raw = getStorage().getItem(PROGRESS_KEY);
        if (raw === null) return null;
        const envelope: unknown = JSON.parse(raw);
        if (
          !isRecord(envelope) ||
          envelope["schemaVersion"] !== SCHEMA_VERSION ||
          !isResult(envelope["result"])
        ) {
          return null;
        }
        return envelope["result"];
      } catch {
        return null;
      }
    },
    save(result: Result): SaveStatus {
      try {
        getStorage().setItem(
          PROGRESS_KEY,
          JSON.stringify({ schemaVersion: SCHEMA_VERSION, result }),
        );
        return "saved";
      } catch {
        return "memory-only";
      }
    },
  };
}
