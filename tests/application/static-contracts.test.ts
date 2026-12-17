import { describe, expect, it } from "bun:test";
import { createCatalogQueries } from "../../src/learning/application/catalog";
import { createStaticComposition } from "../../src/learning/composition/static";
import { sampleContent } from "../../src/learning/adapters/content/data/catalog-data";
import { sampleQuiz } from "../../src/learning/adapters/content/data/quiz-data";
import type { ContentData, LessonRecord } from "../../src/learning/adapters/content/local-catalog";
import { routes } from "../../src/ui/routes";
import { catalogData } from "../helpers/fixtures";

/**
 * Contratos de consulta y composición estática con datos que los de muestra no
 * ejercitan: lecciones especiales, lecciones sin conceptos y el tipo real de la
 * lección de cada concepto. El catálogo valida las referencias al construirse.
 */
const exclusion = sampleContent.concepts.find((c) => c.id === "exclusion-mutua")!;

/** Lección especial que sustituye a la de exclusión mutua; va al final del catálogo. */
function contentWithSpecialLesson(): ContentData {
  const oldLesson = sampleContent.lessons.find((l) => l.id === exclusion.lessonId)!;
  const special: LessonRecord = {
    ...oldLesson,
    id: "ficha-exclusion",
    kind: "especial",
    source: { title: "Fuente de referencia", url: "https://go.dev/doc/" },
    conceptIds: [exclusion.id],
  };
  const lessons = sampleContent.lessons.map((l) =>
    l.id === oldLesson.id
      ? { ...l, conceptIds: l.conceptIds.filter((id) => id !== exclusion.id) }
      : l,
  );
  return {
    ...sampleContent,
    lessons: [...lessons, special],
    concepts: sampleContent.concepts.map((c) =>
      c.id === exclusion.id ? { ...c, lessonId: special.id } : c,
    ),
  };
}

describe("Consultas de catálogo · lecciones especiales", () => {
  it("listSpecialLessons devuelve solo las lecciones de tipo especial", () => {
    const special = { ...catalogData.lessons[0]!, id: "ficha-especial", kind: "especial" as const };
    const queries = createCatalogQueries({
      readCatalog: () => ({ ...catalogData, lessons: [...catalogData.lessons, special] }),
    });
    expect(queries.listSpecialLessons().map((l) => l.id)).toEqual(["ficha-especial"]);
  });
});

describe("Composición estática · lecciones y tipos", () => {
  it("una lección sin conceptos no tiene tema, regresa al temario y no enlaza práctica", () => {
    const lesson: LessonRecord = {
      ...sampleContent.lessons[0]!,
      id: "leccion-sin-conceptos",
      conceptIds: [],
    };
    const view = createStaticComposition(
      { ...sampleContent, lessons: [...sampleContent.lessons, lesson] },
      sampleQuiz,
    ).lessonView("leccion-sin-conceptos")!;

    expect(view.topic).toBeNull();
    expect(view.backHref).toBe(routes.temario);
    expect(view.labHref).toBeNull();
  });

  it("una lección con conceptos usa el tema del primero", () => {
    const view = createStaticComposition(sampleContent, sampleQuiz).lessonView(exclusion.lessonId)!;
    expect(view.topic?.id).toBe(exclusion.topicId);
    expect(view.backHref).toBe(routes.topic(exclusion.topicId));
  });

  it("el índice de portada refleja el tipo real de la lección de cada concepto", () => {
    const index = createStaticComposition(contentWithSpecialLesson(), sampleQuiz).homeIndex();

    expect(index.concepts.find((c) => c.id === exclusion.id)!.lessonKind).toBe("especial");
    const canales = index.concepts.find((c) => c.id === "canales-cierre")!;
    expect(canales.lessonKind).toBe("concepto");
  });
});
