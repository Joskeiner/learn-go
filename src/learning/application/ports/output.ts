/**
 * Puertos de salida (§8.3): contratos que el núcleo necesita del exterior.
 * Los implementan los adaptadores de contenido, progreso y pruebas.
 */
import type { Concept, Lab, Lesson, Question, Result, Topic } from "../../domain/model";

/** Contenido editorial completo para generación estática y consultas. */
export interface CatalogData {
  topics: readonly Topic[];
  concepts: readonly Concept[];
  lessons: readonly Lesson[];
  labs: readonly Lab[];
}

export interface CatalogReader {
  readCatalog(): CatalogData;
}

/**
 * Banco del examen: versión, selección inicial ordenada, variantes por
 * concepto (IDs alternativos), preguntas con sus claves y orden de catálogo.
 */
export interface QuizBank {
  quizVersion: string;
  initialSelection: readonly string[];
  /** conceptId → IDs de preguntas alternativas (sin la de la selección inicial). */
  variants: Readonly<Record<string, readonly string[]>>;
  questions: readonly Question[];
  topicOrder: readonly string[];
  conceptOrder: readonly string[];
}

export interface QuizReader {
  readQuiz(): QuizBank;
}

/** "saved": guardado duradero. "memory-only": solo se conservará en memoria. */
export type SaveStatus = "saved" | "memory-only";

export interface ProgressStore {
  load(): Result | null;
  save(result: Result): SaveStatus;
}
