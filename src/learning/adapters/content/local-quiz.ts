/**
 * Adaptador del banco del examen (§8.3): versión, selección inicial,
 * variantes por concepto y preguntas con sus claves. Valida contra el
 * catálogo y detiene la compilación con el ID afectado ante un error.
 */
import type { Question } from "../../domain/model";
import type { CatalogReader, QuizBank, QuizReader } from "../../application/ports/output";

export interface QuizData {
  quizVersion: string;
  /** Selección inicial ordenada; a lo sumo una pregunta por concepto. */
  selection: readonly string[];
  /** conceptId → IDs de preguntas alternativas fuera de la selección. */
  variants: Readonly<Record<string, readonly string[]>>;
  questions: readonly Question[];
}

export function createLocalQuiz(
  data: QuizData,
  catalog: CatalogReader,
): QuizReader {
  if (data.quizVersion.length === 0) {
    throw new Error("Banco: la versión del examen no puede estar vacía.");
  }
  const conceptIds = new Set(catalog.readCatalog().concepts.map((c) => c.id));
  const byId = new Map<string, Question>();
  for (const question of data.questions) {
    if (byId.has(question.id)) {
      throw new Error(`Banco: pregunta con ID duplicado «${question.id}».`);
    }
    byId.set(question.id, question);
    if (!conceptIds.has(question.conceptId)) {
      throw new Error(
        `Banco: pregunta «${question.id}» refiere el concepto desconocido «${question.conceptId}».`,
      );
    }
    const optionIds = new Set<string>();
    for (const option of question.options) {
      if (optionIds.has(option.id)) {
        throw new Error(
          `Banco: pregunta «${question.id}» con opción duplicada «${option.id}».`,
        );
      }
      optionIds.add(option.id);
    }
    if (!optionIds.has(question.correctId)) {
      throw new Error(
        `Banco: la clave de «${question.id}» no es una de sus opciones.`,
      );
    }
  }

  const selectionConcepts = new Set<string>();
  for (const id of data.selection) {
    const question = byId.get(id);
    if (!question) {
      throw new Error(`Banco: la selección refiere la pregunta desconocida «${id}».`);
    }
    if (selectionConcepts.has(question.conceptId)) {
      throw new Error(
        `Banco: la selección repite el concepto de la pregunta «${id}».`,
      );
    }
    selectionConcepts.add(question.conceptId);
  }
  const selection = new Set(data.selection);

  for (const [conceptId, variantIds] of Object.entries(data.variants)) {
    if (!conceptIds.has(conceptId)) {
      throw new Error(
        `Banco: variantes del concepto desconocido «${conceptId}».`,
      );
    }
    for (const id of variantIds) {
      const question = byId.get(id);
      if (!question) {
        throw new Error(`Banco: variante con pregunta desconocida «${id}».`);
      }
      if (question.conceptId !== conceptId) {
        throw new Error(
          `Banco: la variante «${id}» no evalúa el concepto «${conceptId}».`,
        );
      }
      if (selection.has(id)) {
        throw new Error(
          `Banco: la variante «${id}» ya forma parte de la selección inicial.`,
        );
      }
    }
  }

  return {
    readQuiz: (): QuizBank => {
      const { topics, concepts } = catalog.readCatalog();
      return {
        quizVersion: data.quizVersion,
        initialSelection: data.selection,
        variants: data.variants,
        questions: data.questions,
        topicOrder: topics.map((t) => t.id),
        conceptOrder: concepts.map((c) => c.id),
      };
    },
  };
}
