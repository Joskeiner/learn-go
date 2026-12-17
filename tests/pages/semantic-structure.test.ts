import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "../..");

describe("P04 & P05 · Estructura semántica y accesibilidad en Astro", () => {
  it("BaseLayout define idioma, título, enlace de salto y orden de regiones", () => {
    const layout = readFileSync(join(ROOT, "src/layouts/BaseLayout.astro"), "utf8");

    expect(layout).toContain("<html lang={SITE_LANG}>");
    expect(layout).toContain("<title>{resolvedTitle}</title>");
    expect(layout).toContain('<a class="skip-link" href={SKIP_LINK_TARGET}>');
    expect(layout).toContain('<main id="contenido" tabindex="-1">');
    expect(layout).toContain("<SiteHeader");

    const skipPos = layout.indexOf('class="skip-link"');
    const headerSlotPos = layout.indexOf('<slot name="header">');
    const mainPos = layout.indexOf('<main id="contenido"');

    expect(skipPos).toBeGreaterThan(-1);
    expect(headerSlotPos).toBeGreaterThan(skipPos);
    expect(mainPos).toBeGreaterThan(headerSlotPos);
  });

  it("index.astro incluye un H1 único y las regiones semánticas con id=temario", () => {
    const index = readFileSync(join(ROOT, "src/pages/index.astro"), "utf8");

    expect(index).toContain("<BaseLayout>");
    expect(index).toContain("<h1");
    expect(index).toContain('id="temario"');
    expect(index).toContain("Temas avanzados");
    // B:P12 — el encabezado del diagnóstico vive ahora en DiagnosticPanel.astro
    expect(index).toContain("<DiagnosticPanel");
    const panel = readFileSync(
      join(ROOT, "src/components/DiagnosticPanel.astro"),
      "utf8",
    );
    expect(panel).toContain("¿Qué necesitas reforzar?");
  });

  it("SiteHeader e Icon implementan barra accesible, 3 destinos e iconos decorativos", () => {
    const header = readFileSync(join(ROOT, "src/components/SiteHeader.astro"), "utf8");
    const icon = readFileSync(join(ROOT, "src/components/Icon.astro"), "utf8");

    expect(header).toContain("<details");
    expect(header).toContain("<summary");
    expect(header).toContain('id="menu-principal"');
    expect(header).toContain('aria-controls="menu-principal"');
    expect(header).not.toContain('aria-expanded="false"');
    expect(header).toContain(".menu-disclosure[open] ~ .header-nav");
    expect(header).toContain("aria-label={NAV_ACCESSIBLE_LABEL}");
    expect(header.match(/isNavDestinationCurrent\(currentPath, destination\.href\)/g)).toHaveLength(2);
    expect(header).toContain("mountHeaderMenu");
    expect(header).toContain("@media (min-width: 768px)");
    expect(header.indexOf("</div>\n  <div class=\"header-nav header-nav-placeholder\""))
      .toBeGreaterThan(header.indexOf("<div class=\"header-bar\">"));
    expect(header).toContain("overflow-y: auto;");

    expect(icon).toContain('viewBox="0 0 24 24"');
    expect(icon).toContain('stroke-width="2"');
    expect(icon).toContain('aria-hidden="true"');
  });
});
