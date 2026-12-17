/**
 * Modelo de dominio de aprendizaje (§7.2 de PLAN_UI.md).
 * Solo tipos y funciones puras: sin Astro, DOM, Bun ni almacenamiento.
 */

/** Tema del temario. El catálogo define el orden. */
export interface Topic {
  id: string;
  title: string;
  summary: string;
}

/** Concepto evaluable con referencias estables a lección y práctica. */
export interface Concept {
  id: string;
  topicId: string;
  title: string;
  lessonId: string;
  labId: string;
}

export type LessonLevel = "repaso" | "intermedio" | "avanzado";
export type LessonKind = "concepto" | "especial";

export interface LessonSource {
  title: string;
  url: string;
}

/** Lección editorial. Los casos de empresa usan kind "especial" y source. */
export interface Lesson {
  id: string;
  title: string;
  level: LessonLevel;
  kind: LessonKind;
  conceptIds: readonly string[];
  minGoVersion?: string;
  source?: LessonSource;
}

/** Práctica guiada asociada a un concepto. */
export interface Lab {
  id: string;
  conceptId: string;
  title: string;
}

export interface QuizOption {
  id: string;
  text: string;
}

/** Pregunta con clave estable, independiente del orden de opciones. */
export interface Question {
  id: string;
  conceptId: string;
  prompt: string;
  code?: string;
  options: readonly QuizOption[];
  correctId: string;
  explanation: string;
}

/**
 * Respuesta registrada: una opción elegida o una duda explícita («No lo sé»).
 * Una respuesta aún ausente se representa por la ausencia de entrada.
 */
export type Answer = { kind: "option"; optionId: string } | { kind: "unknown" };

/** Intento en curso o finalizado, sobre la selección emitida al iniciar. */
export interface Attempt {
  quizVersion: string;
  questionIds: readonly string[];
  answers: Readonly<Record<string, Answer>>;
}

export type AnswerStatus = "acierto" | "error" | "duda";

/** Corrección de una pregunta concreta del intento, con su explicación. */
export interface ReviewItem {
  questionId: string;
  conceptId: string;
  status: AnswerStatus;
  chosenOptionId: string | null;
  correctOptionId: string;
  explanation: string;
}

export interface TopicScore {
  topicId: string;
  correct: number;
  total: number;
}

/** total 0 significa «Sin evaluar» (concepto sin preguntas en la selección). */
export interface ConceptScore {
  conceptId: string;
  topicId: string;
  correct: number;
  total: number;
}

export type Recommendation =
  | { kind: "refuerzo"; conceptId: string }
  | { kind: "profundizacion"; conceptId: string };

/** Resultado completo de un intento válido. */
export interface Result {
  quizVersion: string;
  questionIds: readonly string[];
  byTopic: readonly TopicScore[];
  byConcept: readonly ConceptScore[];
  review: readonly ReviewItem[];
  recommendation: Recommendation | null;
}
