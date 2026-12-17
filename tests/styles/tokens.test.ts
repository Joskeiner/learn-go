import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "../..");
const TOKENS_PATH = join(ROOT, "src/styles/tokens.css");
const GLOBAL_PATH = join(ROOT, "src/styles/global.css");
const FONTS_DIR = join(ROOT, "public/fonts");

describe("P02 · Tokens, tipografía, espaciado y foco", () => {
  it("define todas las variables de color y estados requeridas en tokens.css", () => {
    const css = readFileSync(TOKENS_PATH, "utf8");

    const requiredTokens: Record<string, string> = {
      "--page": "#EEF0F2",
      "--hero": "#E9ECEF",
      "--ink": "#000000",
      "--body": "#151517",
      "--action": "#014039",
      "--on-action": "#FFFFFF",
      "--sage": "#CBDDCD",
      "--result": "#E6EEE7",
      "--rule": "#CDD3D9",
      "--action-hover": "#00574D",
      "--action-pressed": "#002F2A",
      "--focus": "#00665D",
      "--disabled-bg": "#DDE3E2",
      "--disabled-ink": "#495955",
      "--error": "#8A2924",
      "--error-bg": "#FFF0ED",
      "--success": "#014039",
      "--success-bg": "#E6EEE7",
      "--glass-solid": "#EDF3F3",
    };

    for (const [token, value] of Object.entries(requiredTokens)) {
      expect(css).toContain(`${token}: ${value}`);
    }

    expect(css).toContain("--glass-rest: rgb(245 249 250 / 84%)");
    expect(css).toContain("--glass-scroll: rgb(235 245 245 / 64%)");
    expect(css).toContain("--glass-edge: rgb(255 255 255 / 80%)");
    expect(css).toContain("--glass-shadow: 0 8px 24px rgb(3 27 25 / 18%)");
  });

  it("define la escala de espacios, radios y familias tipográficas", () => {
    const css = readFileSync(TOKENS_PATH, "utf8");

    expect(css).toContain('--font-sans: "Google Sans Flex", system-ui, sans-serif');
    expect(css).toContain("--font-mono: ui-monospace, monospace");

    const spacingValues = ["0.25rem", "0.5rem", "0.75rem", "1rem", "1.25rem", "1.5rem", "2rem", "2.5rem", "3rem", "3.5rem", "4rem"];
    for (const val of spacingValues) {
      expect(css).toContain(val);
    }

    expect(css).toContain("--radius-button: 0.75rem");
    expect(css).toContain("--radius-panel: 1rem");
    expect(css).toContain("--radius-result: 0.75rem");
    expect(css).toContain("--radius-header-desktop: 1.25rem");
    expect(css).toContain("--radius-header-mobile: 0.75rem");
  });

  it("deriva la reserva del encabezado de la altura real de la barra compacta", () => {
    const css = readFileSync(TOKENS_PATH, "utf8");

    expect(css).toContain("--header-height-mobile: 3.375rem");
    expect(css).toContain(
      "--header-scroll-offset: calc(var(--header-top-mobile) + var(--header-height-mobile) + var(--space-4))",
    );
  });

  it("aloja los archivos WOFF2 variables de Google Sans Flex y su licencia", () => {
    expect(existsSync(join(FONTS_DIR, "google-sans-flex-latin.woff2"))).toBe(true);
    expect(existsSync(join(FONTS_DIR, "google-sans-flex-latin-ext.woff2"))).toBe(true);
    expect(existsSync(join(FONTS_DIR, "google-sans-flex-math.woff2"))).toBe(true);
    expect(existsSync(join(FONTS_DIR, "OFL.txt"))).toBe(true);
  });

  it("configura @font-face con swap, optical-sizing, foco accesible y prefers-reduced-motion en global.css", () => {
    const css = readFileSync(GLOBAL_PATH, "utf8");

    expect(css).toContain('font-family: "Google Sans Flex"');
    expect(css).toContain("font-display: swap");
    expect(css).toContain("font-optical-sizing: auto");
    expect(css).toContain("/fonts/google-sans-flex-latin.woff2");
    expect(css).toContain("/fonts/google-sans-flex-latin-ext.woff2");
    expect(css).toContain("/fonts/google-sans-flex-math.woff2");
    expect(css).toContain(":focus-visible");
    expect(css).toContain("var(--focus)");
    expect(css).toContain("scroll-padding-top");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain(".skip-link");
  });
});
