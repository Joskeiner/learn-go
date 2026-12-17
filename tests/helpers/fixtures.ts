import type {
  Attempt,
  Concept,
  Lab,
  Lesson,
  Question,
  Result,
  Topic,
} from "../../src/learning/domain/model";
import type {
  CatalogData,
  ProgressStore,
  QuizBank,
  SaveStatus,
} from "../../src/learning/application/ports/output";
import type {
  DiagnosticStart,
  FinishOutcome,
  PresentedQuestion,
} from "../../src/learning/application/ports/input";

/**
 * Banco de prueba con los cinco conceptos de §7.3 (datos de muestra; el
 * material editorial real llega en P21/P23). Orden del temario: Concurrencia,
 * Memoria, Runtime.
 */
export const topics: readonly Topic[] = [
  {
    id: "concurrencia",
    title: "Concurrencia",
    summary: "Goroutines, canales, sincronización y patrones.",
  },
  {
    id: "memoria",
    title: "Memoria",
    summary: "Modelo de memoria, stack, heap y recolección de basura.",
  },
  {
    id: "runtime",
    title: "Runtime",
    summary: "Scheduler, syscalls, red y comportamiento interno.",
  },
];

export const concepts: readonly Concept[] = [
  {
    id: "canales-cierre",
    topicId: "concurrencia",
    title: "Cierre de canales",
    lessonId: "leccion-canales-cierre",
    labId: "lab-canales-cierre",
  },
  {
    id: "espera-de-tareas",
    topicId: "concurrencia",
    title: "Espera de tareas",
    lessonId: "leccion-espera-de-tareas",
    labId: "lab-espera-de-tareas",
  },
  {
    id: "exclusion-mutua",
    topicId: "concurrencia",
    title: "Exclusión mutua",
    lessonId: "leccion-exclusion-mutua",
    labId: "lab-exclusion-mutua",
  },
  {
    id: "slices-capacidad",
    topicId: "memoria",
    title: "Capacidad de slices",
    lessonId: "leccion-slices-capacidad",
    labId: "lab-slices-capacidad",
  },
  {
    id: "planificacion-bloqueo",
    topicId: "runtime",
    title: "Planificación y bloqueo",
    lessonId: "leccion-planificacion-bloqueo",
    labId: "lab-planificacion-bloqueo",
  },
];

export const lessons: readonly Lesson[] = concepts.map((c) => ({
  id: c.lessonId,
  title: c.title,
  level: "intermedio",
  kind: "concepto",
  conceptIds: [c.id],
}));

export const labs: readonly Lab[] = concepts.map((c) => ({
  id: c.labId,
  conceptId: c.id,
  title: `Práctica · ${c.title}`,
}));

function question(
  id: string,
  conceptId: string,
  prompt: string,
  correctId: string,
): Question {
  return {
    id,
    conceptId,
    prompt,
    code: "fmt.Println(42)",
    options: [
      { id: "a", text: "Opción A" },
      { id: "b", text: "Opción B" },
      { id: "c", text: "Opción C" },
    ],
    correctId,
    explanation: `Explicación de ${id}.`,
  };
}

export const questions: readonly Question[] = [
  question("q-r05", "canales-cierre", "¿Qué entrega un canal cerrado?", "b"),
  question("q-i08", "espera-de-tareas", "¿Cuándo termina la espera?", "a"),
  question("q-i09", "exclusion-mutua", "¿Qué protege el mutex?", "c"),
  question("q-r04", "slices-capacidad", "¿Qué slice observa el cambio?", "a"),
  question("q-a01", "planificacion-bloqueo", "¿Qué goroutine se planifica?", "b"),
];

export const variantQuestion: Question = question(
  "q-r04-v2",
  "slices-capacidad",
  "Variante: ¿qué elemento se sobrescribe?",
  "c",
);

export const initialSelection: readonly string[] = [
  "q-r05",
  "q-i08",
  "q-i09",
  "q-r04",
  "q-a01",
];

export const catalogData: CatalogData = { topics, concepts, lessons, labs };

export const quizBank: QuizBank = {
  quizVersion: "banco-prueba-1",
  initialSelection,
  variants: { "slices-capacidad": ["q-r04-v2"] },
  questions: [...questions, variantQuestion],
  topicOrder: topics.map((t) => t.id),
  conceptOrder: concepts.map((c) => c.id),
};

export function correctAnswers(ids: readonly string[]): Record<string, Attempt["answers"][string]> {
  const all = quizBank.questions;
  const answers: Record<string, Attempt["answers"][string]> = {};
  for (const id of ids) {
    const q = all.find((item) => item.id === id);
    if (!q) throw new Error(`Pregunta desconocida en fixture: ${id}`);
    answers[id] = { kind: "option", optionId: q.correctId };
  }
  return answers;
}

export function makeAttempt(overrides?: Partial<Attempt>): Attempt {
  return {
    quizVersion: quizBank.quizVersion,
    questionIds: initialSelection,
    answers: correctAnswers(initialSelection),
    ...overrides,
  };
}

/** Almacén en memoria para pruebas de aplicación. */
export function memoryStore(initial: Result | null = null): ProgressStore & {
  current: Result | null;
  failSaves: boolean;
} {
  const state = {
    current: initial,
    failSaves: false,
    load(): Result | null {
      return state.current;
    },
    save(result: Result): SaveStatus {
      if (state.failSaves) return "memory-only";
      state.current = result;
      return "saved";
    },
  };
  return state;
}

export type { DiagnosticStart, FinishOutcome, PresentedQuestion };
