import { describe, expect, it } from "bun:test";
import { createCatalogQueries } from "../../src/learning/application/catalog";
import { createLocalCatalog } from "../../src/learning/adapters/content/local-catalog";
import { sampleContent } from "../../src/learning/adapters/content/data/catalog-data";

const queries = createCatalogQueries(createLocalCatalog(sampleContent));

describe("P12 · Consultas de catálogo", () => {
  it("listTopics devuelve los temas en orden con título y resumen", () => {
    const topics = queries.listTopics();
    expect(topics.map((t) => t.title)).toEqual([
      "Concurrencia",
      "Memoria",
      "Runtime",
    ]);
    expect(topics[0]!.summary).toBe(
      "Goroutines, canales, sincronización y patrones.",
    );
  });

  it("getLesson devuelve detalle o ausencia explícita", () => {
    expect(queries.getLesson("leccion-slices-capacidad")?.title).toBe(
      "Capacidad de slices",
    );
    expect(queries.getLesson("no-existe")).toBeNull();
  });

  it("listLabs y getLab resuelven prácticas por ID", () => {
    expect(queries.listLabs()).toHaveLength(5);
    expect(queries.getLab("lab-canales-cierre")?.conceptId).toBe(
      "canales-cierre",
    );
    expect(queries.getLab("no-existe")).toBeNull();
  });

  it("listSpecialLessons filtra por tipo especial", () => {
    expect(queries.listSpecialLessons()).toEqual([]);
  });

  it("incluye solo las lecciones especiales cuando el catálogo las contiene", () => {
    const catalog = createLocalCatalog(sampleContent).readCatalog();
    const special = { ...catalog.lessons[0]!, id: "especial", kind: "especial" as const };
    const mixed = createCatalogQueries({ readCatalog: () => ({ ...catalog, lessons: [...catalog.lessons, special] }) });
    expect(mixed.listSpecialLessons()).toEqual([special]);
  });
});
