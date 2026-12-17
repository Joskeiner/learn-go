import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "../..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

describe("PR #2 · P2 · Encabezado móvil sin JavaScript", () => {
  it("la barra y la reserva siguen en flujo durante la inicialización móvil", () => {
    const header = read("src/components/SiteHeader.astro");
    const block = header.split("B:PR2 inicio")[1]!.split("B:PR2 fin")[0]!;
    expect(block).toContain("@media (max-width: 767px)");
    expect(block).toContain(".site-header {");
    expect(block).toContain("position: sticky");
    expect(header).toContain("header-nav-placeholder");
    expect(block).toContain("env(safe-area-inset-top)");
    expect(header).toContain("overflow-y: auto");
    expect(header).toContain(".menu-disclosure[open] ~ .header-nav");
    expect(header).toContain("flex-wrap: nowrap");
    expect(header).toContain("top: calc(100% + var(--space-2))");
  });

  it("la reserva de espacio se coordina con el estado del menú", () => {
    const global = read("src/styles/global.css");
    expect(global).toContain("--header-reserve: var(--header-scroll-offset)");
    expect(global).toContain("--header-reserve: 0px");
    // El desplazamiento de anclas sigue reservando la barra fija.
    expect(global).toContain("scroll-padding-top: var(--header-scroll-offset)");
  });

  it("todas las páginas reservan con --header-reserve y respaldo", () => {
    const pages = [
      "src/pages/index.astro",
      "src/pages/diagnostico.astro",
      "src/pages/temas/[slug].astro",
      "src/pages/lecciones/[slug].astro",
      "src/pages/laboratorios/index.astro",
      "src/pages/laboratorios/[slug].astro",
    ];
    for (const page of pages) {
      const source = read(page);
      expect(source).toContain(
        "var(--header-reserve, var(--header-scroll-offset))"
      );
    }
  });

  it("sin mejora del menú los tres enlaces siguen en el marcado", () => {
    const header = read("src/components/SiteHeader.astro");
    // El control nativo permite abrir el panel aunque JavaScript no cargue.
    expect(header).toContain("<details");
    expect(header).toContain("<summary");
    expect(header).toContain(".menu-disclosure[open] ~ .header-nav");
    expect(header).toContain("NAV_DESTINATIONS.map");
  });
});
