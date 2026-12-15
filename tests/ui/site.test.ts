import { describe, expect, it } from "bun:test";
import {
  DEFAULT_DESCRIPTION,
  SITE_BRAND,
  SITE_LANG,
  SKIP_LINK_LABEL,
  SKIP_LINK_TARGET,
  formatPageTitle,
  resolveDescription,
} from "../../src/ui/site";

describe("P04 · Configuración base del sitio (site.ts)", () => {
  it("expone idioma, marca y destino del enlace de salto", () => {
    expect(SITE_LANG).toBe("es");
    expect(SITE_BRAND).toBe("Go por dentro");
    expect(SKIP_LINK_TARGET).toBe("#contenido");
    expect(SKIP_LINK_LABEL).toBe("Saltar al contenido principal");
    expect(DEFAULT_DESCRIPTION).toBe(
      "Explora la concurrencia, la memoria y el runtime con ejemplos de Go."
    );
  });

  it("formatea el título de portada sin duplicar la marca", () => {
    expect(formatPageTitle()).toBe("Go por dentro");
    expect(formatPageTitle("")).toBe("Go por dentro");
    expect(formatPageTitle("   ")).toBe("Go por dentro");
    expect(formatPageTitle("Go por dentro")).toBe("Go por dentro");
    expect(formatPageTitle("  Go por dentro  ")).toBe("Go por dentro");
  });

  it("añade la marca al título de páginas interiores", () => {
    expect(formatPageTitle("Diagnóstico")).toBe("Diagnóstico · Go por dentro");
    expect(formatPageTitle("  Concurrencia  ")).toBe("Concurrencia · Go por dentro");
  });

  it("resuelve la descripción por defecto cuando falta o está vacía", () => {
    expect(resolveDescription()).toBe(DEFAULT_DESCRIPTION);
    expect(resolveDescription("")).toBe(DEFAULT_DESCRIPTION);
    expect(resolveDescription("   ")).toBe(DEFAULT_DESCRIPTION);
    expect(resolveDescription("  Práctica guiada de canales  ")).toBe(
      "Práctica guiada de canales"
    );
  });
});
