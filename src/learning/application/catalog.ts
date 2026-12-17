/**
 * Consultas de catálogo (§8.3): temas ordenados, lecciones, prácticas y
 * casos especiales. Funciones puras sobre el puerto CatalogReader.
 */
import type { Lab, Lesson, Topic } from "../domain/model";
import type { CatalogQueries } from "./ports/input";
import type { CatalogReader } from "./ports/output";

export function createCatalogQueries(reader: CatalogReader): CatalogQueries {
  return {
    listTopics(): readonly Topic[] {
      return reader.readCatalog().topics;
    },
    getLesson(id: string): Lesson | null {
      return reader.readCatalog().lessons.find((l) => l.id === id) ?? null;
    },
    listLabs(): readonly Lab[] {
      return reader.readCatalog().labs;
    },
    getLab(id: string): Lab | null {
      return reader.readCatalog().labs.find((l) => l.id === id) ?? null;
    },
    listSpecialLessons(): readonly Lesson[] {
      return reader.readCatalog().lessons.filter((l) => l.kind === "especial");
    },
  };
}
