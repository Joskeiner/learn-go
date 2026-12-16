/**
 * P20 · Verificación del sitio compilado con datos de prueba (§9).
 * Se ejecuta tras `bun run build`: comprueba que todos los enlaces internos
 * resuelven a páginas o anclas existentes, que la portada no incluye el
 * banco del examen y que las rutas del catálogo se generaron.
 *
 * Uso: bun scripts/verify-build.ts
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const DIST = join(import.meta.dir, "..", "dist");

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (entry.endsWith(".html")) out.push(full);
  }
  return out;
}

function resolveHref(href: string): { file: string; anchor: string | null } | null {
  if (!href.startsWith("/")) return null; // externo o mailto
  const [pathPart, anchor = null] = href.split("#") as [string, string | null];
  if (pathPart === "") return { file: join(DIST, "index.html"), anchor };
  if (!pathPart.endsWith("/")) {
    // recurso (fuente, js, css, imagen)
    const file = join(DIST, pathPart);
    return { file, anchor: null };
  }
  return { file: join(DIST, pathPart, "index.html"), anchor };
}

const pages = walk(DIST);
const errors: string[] = [];
let links = 0;

for (const page of pages) {
  const html = readFileSync(page, "utf8");
  const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]!);
  for (const href of hrefs) {
    if (href.startsWith("http") || href.startsWith("mailto:")) continue;
    const target = resolveHref(href);
    if (!target) continue;
    links++;
    if (!existsSync(target.file)) {
      errors.push(`${page.replace(DIST, "")}: enlace roto ${href}`);
      continue;
    }
    if (target.anchor && target.file.endsWith(".html")) {
      const targetHtml = readFileSync(target.file, "utf8");
      if (!targetHtml.includes(`id="${target.anchor}"`)) {
        errors.push(`${page.replace(DIST, "")}: ancla inexistente ${href}`);
      }
    }
  }
}

// La portada no debe incluir preguntas ni claves del examen.
const home = readFileSync(join(DIST, "index.html"), "utf8");
if (home.includes("correctId")) errors.push("index.html contiene claves del examen");
const homeScripts = [...home.matchAll(/src="(\/_astro\/[^"]+\.js)"/g)].map((m) => m[1]!);
for (const src of homeScripts) {
  const js = readFileSync(join(DIST, src), "utf8");
  if (js.includes("correctId")) errors.push(`bundle de portada ${src} contiene el banco`);
}
if (!home.includes('id="home-index"')) errors.push("index.html no inyecta el índice mínimo");

// Rutas esperadas con el catálogo de prueba.
const expected = [
  "index.html",
  "diagnostico/index.html",
  "temas/concurrencia/index.html",
  "temas/memoria/index.html",
  "temas/runtime/index.html",
  "laboratorios/index.html",
  "lecciones/leccion-slices-capacidad/index.html",
  "laboratorios/lab-slices-capacidad/index.html",
];
for (const route of expected) {
  if (!existsSync(join(DIST, route))) errors.push(`falta la ruta ${route}`);
}

// El examen carga su banco solo en su ruta.
const quizPage = readFileSync(join(DIST, "diagnostico/index.html"), "utf8");
const quizScripts = [...quizPage.matchAll(/src="(\/_astro\/[^"]+\.js)"/g)].map((m) => m[1]!);
const quizHasBank = quizScripts.some((src) =>
  readFileSync(join(DIST, src), "utf8").includes("correctId")
);
if (!quizHasBank) errors.push("el bundle del diagnóstico no incluye el banco");

if (errors.length > 0) {
  console.error(`✗ ${errors.length} problemas:`);
  for (const error of errors) console.error("  - " + error);
  process.exit(1);
}
console.log(`✓ ${pages.length} páginas, ${links} enlaces internos verificados; banco solo en /diagnostico/.`);
