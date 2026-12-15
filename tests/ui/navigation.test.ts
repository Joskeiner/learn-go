import { describe, expect, it } from "bun:test";
import {
  BRAND_LINK,
  NAV_ACCESSIBLE_LABEL,
  NAV_DESTINATIONS,
  isNavDestinationCurrent,
  normalizePathname,
} from "../../src/ui/navigation";

describe("P05 · Navegación del encabezado (navigation.ts)", () => {
  it("define la marca, el nombre accesible de nav y los tres destinos aprobados", () => {
    expect(BRAND_LINK).toEqual({
      label: "Go por dentro",
      href: "/",
    });
    expect(NAV_ACCESSIBLE_LABEL).toBe("Navegación principal");
    expect(NAV_DESTINATIONS).toEqual([
      { label: "Temario", href: "/#temario" },
      { label: "Laboratorios", href: "/laboratorios/" },
      { label: "Diagnóstico", href: "/diagnostico/" },
    ]);
  });

  it("normaliza rutas eliminando barra final, consulta y fragmento", () => {
    expect(normalizePathname("/")).toBe("/");
    expect(normalizePathname("")).toBe("/");
    expect(normalizePathname("   ")).toBe("/");
    expect(normalizePathname("/laboratorios/")).toBe("/laboratorios");
    expect(normalizePathname("/laboratorios")).toBe("/laboratorios");
    expect(normalizePathname("diagnostico/")).toBe("/diagnostico");
    expect(normalizePathname("/temas/memoria/?ref=1#stack")).toBe("/temas/memoria");
    expect(normalizePathname("//laboratorios///")).toBe("/laboratorios");
  });

  it("identifica el destino activo solo para páginas y no para anclas de portada", () => {
    expect(isNavDestinationCurrent("/", "/#temario")).toBe(false);
    expect(isNavDestinationCurrent("/laboratorios", "/laboratorios/")).toBe(true);
    expect(isNavDestinationCurrent("/laboratorios/", "/laboratorios/")).toBe(true);
    expect(isNavDestinationCurrent("/laboratorios/slices/", "/laboratorios/")).toBe(false);
    expect(isNavDestinationCurrent("/diagnostico/", "/diagnostico/")).toBe(true);
    expect(isNavDestinationCurrent("/", "/diagnostico/")).toBe(false);
  });
});
