import { describe, expect, it, beforeAll } from "bun:test";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import TopicList from "../../src/components/TopicList.astro";
import DiagnosticPanel from "../../src/components/DiagnosticPanel.astro";

let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

const rows = [
  {
    id: "concurrencia",
    title: "Concurrencia",
    summary: "Goroutines, canales, sincronización y patrones.",
    href: "/temas/concurrencia/",
  },
  {
    id: "memoria",
    title: "Memoria",
    summary:
      "Modelo de memoria, stack, heap y recolección de basura con una descripción deliberadamente larga para comprobar que la fila crece en altura sin romper la composición ni ocultar el texto.",
    href: "/temas/memoria/",
  },
];

describe("P08 · TopicList", () => {
  it("cada fila es un único enlace con título, descripción y flecha decorativa", async () => {
    const html = await container.renderToString(TopicList, {
      props: { rows },
    });
    const anchors = html.match(/<a\b/g) ?? [];
    expect(anchors).toHaveLength(2); // una sola parada de teclado por fila
    expect(html).toContain('href="/temas/concurrencia/"');
    expect(html).toContain('href="/temas/memoria/"');
    expect(html).toContain("Concurrencia");
    expect(html).toContain("Goroutines, canales, sincronización y patrones.");
    expect(html).toContain("descripción deliberadamente larga");
    const arrows = html.match(/aria-hidden="true"/g) ?? [];
    expect(arrows.length).toBeGreaterThanOrEqual(2);
  });

  it("lista vacía no produce filas", async () => {
    const html = await container.renderToString(TopicList, {
      props: { rows: [] },
    });
    expect(html).not.toContain("<a");
  });
});

describe("P09 · DiagnosticPanel", () => {
  it("primera visita: invitación sin franja de resultado", async () => {
    const html = (await container.renderToString(DiagnosticPanel, {
      props: {},
    })).replace(/\s+/g, " ");
    expect(html).toContain("¿Qué necesitas reforzar?");
    expect(html).toContain(
      "Realiza un diagnóstico breve y obtén una recomendación personalizada de estudio.",
    );
    expect(html).toContain("Empezar diagnóstico");
    expect(html).toContain('href="/diagnostico/"');
    expect(html).not.toContain("Repasar lección");
    expect(html).not.toContain("Repetir diagnóstico");
  });

  it("con recomendación: franja con destinos de lección y práctica y repetir", async () => {
    const html = await container.renderToString(DiagnosticPanel, {
      props: {
        recommendation: {
          label: "Memoria · Repasar stack y heap",
          lessonHref: "/lecciones/leccion-slices-capacidad/",
          labHref: "/laboratorios/lab-slices-capacidad/",
        },
      },
    });
    expect(html).toContain("Memoria · Repasar stack y heap");
    expect(html).toContain('href="/lecciones/leccion-slices-capacidad/"');
    expect(html).toContain('href="/laboratorios/lab-slices-capacidad/"');
    expect(html).toContain("Repasar lección");
    expect(html).toContain("Practicar");
    expect(html).toContain("Repetir diagnóstico");
    expect(html).toContain('href="/diagnostico/"');
  });
});
