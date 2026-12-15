/**
 * Rutas de la interfaz (§8.2 ui/routes.ts): traduce IDs del catálogo a
 * rutas y anclas. Utilidad pura de presentación, sin DOM.
 */
import type { LessonKind } from "../learning/domain/model";

export const routes = {
  home: "/",
  temario: "/#temario",
  labs: "/laboratorios/",
  diagnostic: "/diagnostico/",
  specialLessons: "/lecciones-especiales/",
  topic: (id: string): string => `/temas/${id}/`,
  lesson: (id: string): string => `/lecciones/${id}/`,
  lab: (id: string): string => `/laboratorios/${id}/`,
  specialLesson: (id: string): string => `/lecciones-especiales/${id}/`,
  lessonFor: (lesson: { id: string; kind: LessonKind }): string =>
    lesson.kind === "especial"
      ? `/lecciones-especiales/${lesson.id}/`
      : `/lecciones/${lesson.id}/`,
} as const;
