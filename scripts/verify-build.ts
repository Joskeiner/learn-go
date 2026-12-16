/**
 * P20 · Verificación del sitio compilado con datos de prueba (§9).
 * Se ejecuta tras `bun run build`: comprueba que todos los enlaces internos
 * —incluidas las anclas a la propia página (revisión PR #2, P3)— resuelven,
 * que la portada no incluye el banco del examen ni en sus módulos
 * importados, y que las rutas del catálogo se generaron.
 *
 * Uso: bun scripts/verify-build.ts
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { parse } from "angular-html-parser";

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
  if (!href.startsWith("/")) return null; // externo, mailto o ancla local
  const [pathPart, anchor = null] = href.split("#") as [string, string | null];
  if (pathPart === "") return { file: "index.html", anchor };
  if (!pathPart.endsWith("/")) return { file: pathPart, anchor: null };
  return { file: join(pathPart, "index.html"), anchor };
}

function collectAnchorIds(html: string): Set<string> {
  const ids = new Set<string>();
  type HtmlNode = {
    kind?: string;
    attrs?: readonly { name: string; value?: string }[];
    children?: readonly HtmlNode[];
  };
  const visit = (nodes: readonly HtmlNode[]): void => {
    for (const node of nodes) {
      if (node.kind === "element") {
        for (const attr of node.attrs ?? []) {
          if (attr.name.toLowerCase() === "id" && attr.value) ids.add(attr.value);
        }
      }
      visit(node.children ?? []);
    }
  };
  visit(parse(html).rootNodes as HtmlNode[]);
  return ids;
}

/** Módulos JS alcanzados desde un archivo: imports estáticos y dinámicos. */
function importedModules(js: string): string[] {
  const specs = [
    ...js.matchAll(/(?:from|import)\s*"(\.[^"]+\.js)"/g),
    ...js.matchAll(/import\("(\.[^"]+\.js)"\)/g),
  ].map((m) => m[1]!);
  return [...new Set(specs)];
}

export function verifyBuild(dist: string): string[] {
  const errors: string[] = [];
  const pages = walk(dist);
  let links = 0;

  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    const anchorIds = collectAnchorIds(html);
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]!);
    for (const href of hrefs) {
      if (href.startsWith("http") || href.startsWith("mailto:")) continue;
      // Ancla a la propia página (p. ej. el enlace de salto #contenido).
      if (href.startsWith("#")) {
        const anchor = href.slice(1);
        if (anchor.length === 0) continue;
        links++;
        if (!anchorIds.has(anchor)) {
          errors.push(`${page.replace(dist, "")}: ancla local inexistente ${href}`);
        }
        continue;
      }
      const target = resolveHref(href);
      if (!target) continue;
      links++;
      const file = join(dist, target.file);
      if (!existsSync(file)) {
        errors.push(`${page.replace(dist, "")}: enlace roto ${href}`);
        continue;
      }
      if (target.anchor && file.endsWith(".html")) {
        const targetIds = file === page ? anchorIds : collectAnchorIds(readFileSync(file, "utf8"));
        if (!targetIds.has(target.anchor)) {
          errors.push(`${page.replace(dist, "")}: ancla inexistente ${href}`);
        }
      }
    }
  }

  /** Revisa un bundle y todos sus módulos importados (recursivo). */
  function checkBundle(absPath: string, label: string, visited: Set<string>): boolean {
    if (visited.has(absPath)) return false;
    visited.add(absPath);
    if (!existsSync(absPath)) {
      errors.push(`bundle ausente: ${label}`);
      return false;
    }
    const js = readFileSync(absPath, "utf8");
    let found = js.includes("correctId");
    for (const spec of importedModules(js)) {
      const resolved = join(absPath, "..", spec);
      if (checkBundle(resolved, spec, visited)) found = true;
    }
    return found;
  }

  // La portada no debe incluir preguntas ni claves, ni siquiera en módulos
  // compartidos importados por sus scripts.
  const home = readFileSync(join(dist, "index.html"), "utf8");
  if (home.includes("correctId")) errors.push("index.html contiene claves del examen");
  const homeScripts = [...home.matchAll(/src="(\/_astro\/[^"]+\.js)"/g)].map((m) => m[1]!);
  const homeVisited = new Set<string>();
  for (const src of homeScripts) {
    if (checkBundle(join(dist, src), src, homeVisited)) {
      errors.push(`bundle de portada ${src} (o sus imports) contiene el banco`);
    }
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
    if (!existsSync(join(dist, route))) errors.push(`falta la ruta ${route}`);
  }

  // El examen carga su banco solo en su ruta.
  const quizPagePath = join(dist, "diagnostico/index.html");
  if (existsSync(quizPagePath)) {
    const quizPage = readFileSync(quizPagePath, "utf8");
    const quizScripts = [...quizPage.matchAll(/src="(\/_astro\/[^"]+\.js)"/g)].map((m) => m[1]!);
    const quizVisited = new Set<string>();
    const quizHasBank = quizScripts.some((src) =>
      checkBundle(join(dist, src), src, quizVisited)
    );
    if (!quizHasBank) errors.push("el bundle del diagnóstico no incluye el banco");
  }

  if (errors.length === 0) {
    console.log(`✓ ${pages.length} páginas, ${links} enlaces internos verificados; banco solo en /diagnostico/.`);
  }
  return errors;
}

if (import.meta.main) {
  const dist = join(import.meta.dir, "..", "dist");
  const errors = verifyBuild(dist);
  if (errors.length > 0) {
    console.error(`✗ ${errors.length} problemas:`);
    for (const error of errors) console.error("  - " + error);
    process.exit(1);
  }
}
