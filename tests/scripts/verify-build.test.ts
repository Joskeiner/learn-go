import { describe, expect, it } from "bun:test";
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { verifyBuild } from "../../scripts/verify-build";

function fixture(): string {
  const dist = mkdtempSync(join(tmpdir(), "verify-build-"));
  mkdirSync(join(dist, "_astro"), { recursive: true });
  mkdirSync(join(dist, "diagnostico"), { recursive: true });
  writeFileSync(
    join(dist, "index.html"),
    `<html><body><a class="skip-link" href="#contenido">Saltar</a>
     <main id="contenido"></main><script type="application/json" id="home-index">{}</script>
     <script src="/_astro/home.js"></script></body></html>`
  );
  writeFileSync(join(dist, "_astro/home.js"), `import"./chunk.js";console.log("hola");`);
  writeFileSync(join(dist, "_astro/chunk.js"), `console.log("limpio");`);
  writeFileSync(
    join(dist, "diagnostico/index.html"),
    `<html><body><script src="/_astro/quiz.js"></script></body></html>`
  );
  writeFileSync(join(dist, "_astro/quiz.js"), `import"./banco.js";`);
  writeFileSync(join(dist, "_astro/banco.js"), `const q={correctId:"a"};`);
  return dist;
}

describe("PR #2 · P3 · Verificador de build", () => {
  it.each([
    ['<main id="contenido"></main>', true],
    ["<main id='contenido'></main>", true],
    ['<main data-id="contenido"></main>', false],
    ["<main></main>", false],
    ['<!-- <main id="contenido"></main> --><main></main>', false],
  ])("valida el atributo id real en %s", (target, valid) => {
    const dist = fixture();
    writeFileSync(
      join(dist, "index.html"),
      `<html><body><a href="#contenido">Saltar</a>${target}
       <script type="application/json" id="home-index">{}</script></body></html>`
    );
    const errors = verifyBuild(dist);
    expect(errors.some((e) => e.includes("ancla local inexistente #contenido"))).toBe(!valid);
    rmSync(dist, { recursive: true, force: true });
  });

  it("un ancla local con ID presente pasa; sin el ID falla", () => {
    const dist = fixture();
    const ok = verifyBuild(dist);
    expect(ok.filter((e) => e.includes("ancla local"))).toEqual([]);

    writeFileSync(
      join(dist, "index.html"),
      `<html><body><a href="#contenido">Saltar</a><main></main>
       <script type="application/json" id="home-index">{}</script></body></html>`
    );
    const broken = verifyBuild(dist);
    expect(broken).toContain("/index.html: ancla local inexistente #contenido");
    rmSync(dist, { recursive: true, force: true });
  });

  it("detecta el banco en un módulo importado por la portada", () => {
    const dist = fixture();
    // El chunk compartido ahora contiene el banco.
    writeFileSync(join(dist, "_astro/chunk.js"), `const q={correctId:"a"};`);
    const errors = verifyBuild(dist);
    expect(
      errors.some((e) => e.includes("bundle de portada") && e.includes("contiene el banco"))
    ).toBe(true);
    rmSync(dist, { recursive: true, force: true });
  });

  it("con el chunk limpio la portada pasa y el banco del examen se detecta vía import", () => {
    const dist = fixture();
    const errors = verifyBuild(dist);
    expect(errors.filter((e) => e.includes("bundle de portada"))).toEqual([]);
    expect(errors.filter((e) => e.includes("no incluye el banco"))).toEqual([]);
    rmSync(dist, { recursive: true, force: true });
  });

  it("el dist real compilado pasa completo", () => {
    const dist = join(import.meta.dir, "../../dist");
    if (!existsSync(join(dist, "index.html"))) {
      console.warn("dist no existe; ejecuta bun run build antes (se omite)");
      return;
    }
    expect(verifyBuild(dist)).toEqual([]);
  });
});
