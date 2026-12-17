/**
 * Adaptador de progreso en memoria (§8.2): implementación temporal para
 * pruebas y composition sin navegador. Simula guardado duradero ("saved").
 */
import type { Result } from "../../domain/model";
import type { ProgressStore, SaveStatus } from "../../application/ports/output";

export function createMemoryProgress(
  initial: Result | null = null,
): ProgressStore {
  let current: Result | null = initial;
  return {
    load(): Result | null {
      return current;
    },
    save(result: Result): SaveStatus {
      current = result;
      return "saved";
    },
  };
}
