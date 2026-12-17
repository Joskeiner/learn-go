/**
 * Composición estática (§8.4.1): conecta el contenido local con las
 * consultas y construye los modelos de presentación que consumen las
 * páginas de Astro. Única zona que elige adaptadores concretos en build.
 */
import { createCatalogQueries } from "../application/catalog";
import type { CatalogQueries } from "../application/ports/input";
import type { QuizBank } from "../application/ports/output";
import type { Concept, Topic } from "../domain/model";
import {
  createLocalCatalog,
  type ContentData,
  type LabRecord,
  type LessonRecord,
} from "../adapters/content/local-catalog";
import { createLocalQuiz, type QuizData } from "../adapters/content/local-quiz";
import { sampleContent } from "../adapters/content/data/catalog-data";
import { sampleQuiz } from "../adapters/content/data/quiz-data";
import { routes } from "../../ui/routes";
import type { HomeIndex } from "./home";

export type HomeIndexData = HomeIndex;

export interface TopicRow {
  id: string;
  title: string;
  summary: string;
  href: string;
}

export interface TopicView {
  topic: Topic;
  concepts: {
    concept: Concept;
    lessonHref: string;
    labHref: string;
  }[];
}

export interface LessonView {
  lesson: LessonRecord;
  topic: Topic | null;
  backHref: string;
  labHref: string | null;
}

export interface LabView {
  lab: LabRecord;
  lessonHref: string | null;
  topicTitle: string | null;
  topicHref: string | null;
}

export interface StaticComposition {
  queries: CatalogQueries;
  quizBank: QuizBank;
  homeIndex(): HomeIndexData;
  topicRows(): TopicRow[];
  topicView(id: string): TopicView | null;
  lessonView(id: string): LessonView | null;
  labView(id: string): LabView | null;
  labIndex(): { topic: Topic; labs: { lab: LabRecord; href: string }[] }[];
  specialLessons(): LessonRecord[];
}

export function createStaticComposition(
  contentData: ContentData = sampleContent,
  quizData: QuizData = sampleQuiz,
): StaticComposition {
  const catalogReader = createLocalCatalog(contentData);
  const quizReader = createLocalQuiz(quizData, catalogReader);
  const queries = createCatalogQueries(catalogReader);
  const content = catalogReader.readContent();

  // El catálogo validado garantiza que todo concepto referido existe y tiene tema.
  function topicOfConcept(conceptId: string): Topic {
    const concept = content.concepts.find((c) => c.id === conceptId)!;
    return content.topics.find((t) => t.id === concept.topicId)!;
  }

  return {
    queries,
    quizBank: quizReader.readQuiz(),
    homeIndex(): HomeIndexData {
      const bank = quizReader.readQuiz();
      return {
        quizVersion: bank.quizVersion,
        questionIds: bank.questions.map((q) => q.id),
        topics: content.topics.map((t) => ({ id: t.id, title: t.title })),
        concepts: content.concepts.map((c) => {
          const lesson = content.lessons.find((l) => l.id === c.lessonId)!;
          return {
            id: c.id,
            title: c.title,
            topicId: c.topicId,
            lessonId: c.lessonId,
            lessonKind: lesson.kind,
            labId: c.labId,
          };
        }),
      };
    },
    topicRows(): TopicRow[] {
      return queries.listTopics().map((t) => ({
        id: t.id,
        title: t.title,
        summary: t.summary,
        href: routes.topic(t.id),
      }));
    },
    topicView(id: string): TopicView | null {
      const topic = content.topics.find((t) => t.id === id);
      if (!topic) return null;
      return {
        topic,
        concepts: content.concepts
          .filter((c) => c.topicId === id)
          .map((concept) => ({
            concept,
            lessonHref: routes.lesson(concept.lessonId),
            labHref: routes.lab(concept.labId),
          })),
      };
    },
    lessonView(id: string): LessonView | null {
      const lesson = content.lessons.find((l) => l.id === id);
      if (!lesson) return null;
      const firstConceptId = lesson.conceptIds[0];
      const topic = firstConceptId === undefined ? null : topicOfConcept(firstConceptId);
      const concept = content.concepts.find((c) => c.lessonId === id);
      return {
        lesson,
        topic,
        backHref: topic ? routes.topic(topic.id) : routes.temario,
        labHref: concept ? routes.lab(concept.labId) : null,
      };
    },
    labView(id: string): LabView | null {
      const lab = content.labs.find((l) => l.id === id);
      if (!lab) return null;
      const concept = content.concepts.find((c) => c.id === lab.conceptId)!;
      const topic = topicOfConcept(lab.conceptId);
      return {
        lab,
        lessonHref: routes.lesson(concept.lessonId),
        topicTitle: topic.title,
        topicHref: routes.topic(topic.id),
      };
    },
    labIndex() {
      return content.topics.map((topic) => ({
        topic,
        labs: content.labs
          .filter((lab) => topicOfConcept(lab.conceptId).id === topic.id)
          .map((lab) => ({ lab, href: routes.lab(lab.id) })),
      }));
    },
    specialLessons(): LessonRecord[] {
      return content.lessons.filter((l) => l.kind === "especial");
    },
  };
}
