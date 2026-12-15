import { describe, expect, it } from "bun:test";
import { routes } from "../../src/ui/routes";

describe("P12 · Rutas de la interfaz", () => {
  it("traduce IDs del catálogo a rutas estables", () => {
    expect(routes.home).toBe("/");
    expect(routes.temario).toBe("/#temario");
    expect(routes.topic("memoria")).toBe("/temas/memoria/");
    expect(routes.lesson("leccion-slices-capacidad")).toBe(
      "/lecciones/leccion-slices-capacidad/",
    );
    expect(routes.labs).toBe("/laboratorios/");
    expect(routes.lab("lab-slices-capacidad")).toBe(
      "/laboratorios/lab-slices-capacidad/",
    );
    expect(routes.diagnostic).toBe("/diagnostico/");
    expect(routes.specialLessons).toBe("/lecciones-especiales/");
    expect(routes.specialLesson("e01")).toBe("/lecciones-especiales/e01/");
  });

  it("lessonFor elige la ruta según el tipo de lección", () => {
    expect(routes.lessonFor({ id: "l1", kind: "concepto" })).toBe(
      "/lecciones/l1/",
    );
    expect(routes.lessonFor({ id: "e01", kind: "especial" })).toBe(
      "/lecciones-especiales/e01/",
    );
  });
});
