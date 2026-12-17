/**
 * Adaptador de contenido local para generación estática (§8.4.1).
 * Valida IDs únicos y asociaciones; ante un error detiene la compilación
 * con el ID afectado. Ordena conceptos según el temario (desempates §7.3).
 */
import type { Concept, Lab, Lesson, Topic } from "../../domain/model";
import type { CatalogData, CatalogReader } from "../../application/ports/output";

/** Contenido editorial de una lección para su página. */
export interface LessonBody {
  question: string;
  explanation: string;
  code: string;
  output: string;
  outputExplanation: string;
}

export interface LessonRecord extends Lesson {
  body: LessonBody;
}

/** Contenido de una práctica guiada (§7.1). */
export interface LabRecord extends Lab {
  code: string;
  prediction: string;
  answer: string;
  explanation: string;
  variation: string;
}

export interface ContentData {
  topics: readonly Topic[];
  concepts: readonly Concept[];
  lessons: readonly LessonRecord[];
  labs: readonly LabRecord[];
}

export type LocalCatalog = CatalogReader & { readContent(): ContentData };

function assertUnique(ids: readonly string[], what: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) {
      throw new Error(`Catálogo: ${what} con ID duplicado «${id}».`);
    }
    seen.add(id);
  }
}

function validate(data: ContentData): void {
  assertUnique(data.topics.map((t) => t.id), "tema");
  assertUnique(data.concepts.map((c) => c.id), "concepto");
  assertUnique(data.lessons.map((l) => l.id), "lección");
  assertUnique(data.labs.map((l) => l.id), "práctica");

  const topicIds = new Set(data.topics.map((t) => t.id));
  const conceptById = new Map(data.concepts.map((c) => [c.id, c]));
  const lessonById = new Map(data.lessons.map((l) => [l.id, l]));
  const labById = new Map(data.labs.map((l) => [l.id, l]));

  for (const lesson of data.lessons) {
    for (const conceptId of lesson.conceptIds) {
      const concept = conceptById.get(conceptId);
      if (!concept) {
        throw new Error(
          `Catálogo: lección «${lesson.id}» refiere el concepto desconocido «${conceptId}».`,
        );
      }
      if (concept.lessonId !== lesson.id) {
        throw new Error(
          `Catálogo: concepto «${conceptId}» no apunta a la lección «${lesson.id}».`,
        );
      }
    }
    if (lesson.kind === "especial" && !lesson.source) {
      throw new Error(
        `Catálogo: la lección especial «${lesson.id}» necesita su fuente original.`,
      );
    }
  }

  for (const lab of data.labs) {
    const concept = conceptById.get(lab.conceptId);
    if (!concept || concept.labId !== lab.id) {
      throw new Error(
        `Catálogo: práctica «${lab.id}» no corresponde al concepto «${lab.conceptId}».`,
      );
    }
  }

  for (const concept of data.concepts) {
    if (!topicIds.has(concept.topicId)) {
      throw new Error(
        `Catálogo: concepto «${concept.id}» refiere el tema desconocido «${concept.topicId}».`,
      );
    }
    const lesson = lessonById.get(concept.lessonId);
    if (!lesson || !lesson.conceptIds.includes(concept.id)) {
      throw new Error(
        `Catálogo: concepto «${concept.id}» no enlaza con la lección «${concept.lessonId}».`,
      );
    }
    const lab = labById.get(concept.labId);
    if (!lab || lab.conceptId !== concept.id) {
      throw new Error(
        `Catálogo: concepto «${concept.id}» no enlaza con la práctica «${concept.labId}».`,
      );
    }
  }
}

export function createLocalCatalog(data: ContentData): LocalCatalog {
  validate(data);
  const topicIndex = new Map(data.topics.map((t, i) => [t.id, i]));
  const concepts = [...data.concepts].sort(
    (a, b) => topicIndex.get(a.topicId)! - topicIndex.get(b.topicId)!,
  );
  const catalog: CatalogData = {
    topics: data.topics,
    concepts,
    lessons: data.lessons,
    labs: data.labs,
  };
  const content: ContentData = { ...data, concepts };
  return {
    readCatalog: () => catalog,
    readContent: () => content,
  };
}
