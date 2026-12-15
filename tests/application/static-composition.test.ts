import { describe, expect, it } from "bun:test";
import { createStaticComposition } from "../../src/learning/composition/static";
import { sampleContent } from "../../src/learning/adapters/content/data/catalog-data";
import { sampleQuiz } from "../../src/learning/adapters/content/data/quiz-data";
import type { ContentData } from "../../src/learning/adapters/content/local-catalog";

const composition = createStaticComposition();

describe("Composición estática · modelos de presentación", () => {
  it("topicRows traduce el catálogo a filas con ruta de tema", () => {
    const rows = composition.topicRows();
    expect(rows).toEqual([
      {
        id: "concurrencia",
        title: "Concurrencia",
        summary: "Goroutines, canales, sincronización y patrones.",
        href: "/temas/concurrencia/",
      },
      {
        id: "memoria",
        title: "Memoria",
        summary: "Modelo de memoria, stack, heap y recolección de basura.",
        href: "/temas/memoria/",
      },
      {
        id: "runtime",
        title: "Runtime",
        summary: "Scheduler, syscalls, red y comportamiento interno.",
        href: "/temas/runtime/",
      },
    ]);
  });

  it("topicView lista los conceptos del tema con lección y práctica", () => {
    const view = composition.topicView("concurrencia")!;
    expect(view.topic.title).toBe("Concurrencia");
    expect(view.concepts.map((c) => c.concept.id)).toEqual([
      "canales-cierre",
      "espera-de-tareas",
      "exclusion-mutua",
    ]);
    expect(view.concepts[0]!.lessonHref).toBe(
      "/lecciones/leccion-canales-cierre/"
    );
    expect(view.concepts[0]!.labHref).toBe("/laboratorios/lab-canales-cierre/");
    expect(composition.topicView("inexistente")).toBeNull();
  });

  it("lessonView resuelve tema, regreso y práctica del concepto", () => {
    const view = composition.lessonView("leccion-slices-capacidad")!;
    expect(view.lesson.title).toBe("Capacidad de slices");
    expect(view.topic!.id).toBe("memoria");
    expect(view.backHref).toBe("/temas/memoria/");
    expect(view.labHref).toBe("/laboratorios/lab-slices-capacidad/");
    expect(composition.lessonView("inexistente")).toBeNull();
  });

  it("lessonView sin concepto asociado regresa al temario y sin práctica", () => {
    const special: ContentData = {
      ...sampleContent,
      lessons: [
        ...sampleContent.lessons,
        {
          id: "leccion-huerfana",
          title: "Sin concepto",
          level: "repaso",
          kind: "concepto",
          conceptIds: [],
          body: {
            question: "¿?",
            explanation: "x",
            code: "x",
            output: "x",
            outputExplanation: "x",
          },
        },
      ],
    };
    const custom = createStaticComposition(special);
    const view = custom.lessonView("leccion-huerfana")!;
    expect(view.topic).toBeNull();
    expect(view.backHref).toBe("/#temario");
    expect(view.labHref).toBeNull();
  });

  it("labView enlaza la lección y el tema correspondientes", () => {
    const view = composition.labView("lab-slices-capacidad")!;
    expect(view.lab.conceptId).toBe("slices-capacidad");
    expect(view.lessonHref).toBe("/lecciones/leccion-slices-capacidad/");
    expect(view.topicTitle).toBe("Memoria");
    expect(view.topicHref).toBe("/temas/memoria/");
    expect(composition.labView("inexistente")).toBeNull();
  });

  it("labIndex agrupa por tema en orden del temario", () => {
    const groups = composition.labIndex();
    expect(groups.map((g) => g.topic.id)).toEqual([
      "concurrencia",
      "memoria",
      "runtime",
    ]);
    expect(groups[0]!.labs.map((l) => l.lab.id)).toEqual([
      "lab-canales-cierre",
      "lab-espera-de-tareas",
      "lab-exclusion-mutua",
    ]);
    expect(groups[1]!.labs[0]!.href).toBe(
      "/laboratorios/lab-slices-capacidad/"
    );
  });

  it("specialLessons devuelve solo las fichas especiales con fuente", () => {
    expect(composition.specialLessons()).toEqual([]);
    const withSpecial: ContentData = {
      ...sampleContent,
      lessons: [
        ...sampleContent.lessons,
        {
          id: "e01-caso",
          title: "Caso de empresa",
          level: "avanzado",
          kind: "especial",
          conceptIds: [],
          source: { title: "Artículo", url: "https://example.com/articulo" },
          body: {
            question: "¿?",
            explanation: "x",
            code: "x",
            output: "x",
            outputExplanation: "x",
          },
        },
      ],
    };
    const custom = createStaticComposition(withSpecial);
    const specials = custom.specialLessons();
    expect(specials).toHaveLength(1);
    expect(specials[0]!.source!.url).toBe("https://example.com/articulo");
  });

  it("homeIndex deriva versión, IDs y datos de enlace del catálogo y banco", () => {
    const index = composition.homeIndex();
    expect(index.quizVersion).toBe(sampleQuiz.quizVersion);
    expect(index.questionIds).toEqual(sampleQuiz.questions.map((q) => q.id));
    expect(index.topics).toEqual([
      { id: "concurrencia", title: "Concurrencia" },
      { id: "memoria", title: "Memoria" },
      { id: "runtime", title: "Runtime" },
    ]);
    const slices = index.concepts.find((c) => c.id === "slices-capacidad")!;
    expect(slices).toEqual({
      id: "slices-capacidad",
      title: "Capacidad de slices",
      topicId: "memoria",
      lessonId: "leccion-slices-capacidad",
      lessonKind: "concepto",
      labId: "lab-slices-capacidad",
    });
  });

  it("quizBank expone la selección y las variantes del banco", () => {
    expect(composition.quizBank.initialSelection).toEqual(sampleQuiz.selection);
    expect(composition.quizBank.variants["slices-capacidad"]).toEqual([
      "q-r04-v2",
    ]);
  });
});
