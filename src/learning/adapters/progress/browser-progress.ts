/**
 * Adaptador de progreso del navegador (§8.4.4): una sola clave con
 * `schemaVersion`, validación de JSON y estructura, y acceso protegido.
 * Recibe el almacenamiento por parámetro; no toca globals por su cuenta.
 */
import type { Result } from "../../domain/model";
import type { ProgressStore, SaveStatus } from "../../application/ports/output";
import { isRecord, isResult } from "./result-schema";

export const PROGRESS_KEY = "go-por-dentro:resultado";
export const SCHEMA_VERSION = 1;

/** Subconjunto de Storage que necesita el adaptador (sin tipos globales DOM). */
export interface WebStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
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
