/**
 * Preload de Bun: compila componentes .astro al vuelo para poder
 * renderizarlos con AstroContainer en `bun test` (sin servidor Vite).
 */
import { plugin } from "bun";
import { compileAstroSync } from "@astrojs/compiler-binding";
import { readFileSync } from "node:fs";

plugin({
  name: "astro-loader",
  setup(build) {
    build.onLoad({ filter: /\.astro$/ }, (args) => {
      const source = readFileSync(args.path, "utf8");
      const result = compileAstroSync(source, {
        filename: args.path,
        normalizedFilename: args.path.replace(process.cwd(), ""),
        internalURL: "astro/compiler-runtime",
      });
      // El runtime instalado no exporta createMetadata; el build real lo
      // tolera (rolldown), pero el loader ESM de Bun no. Se sustituye por
      // un shim local con la misma forma; solo afecta a las pruebas.
      const code =
        "const $$createMetadata = (file, meta) => ({ file, ...meta });\n" +
        result.code.replace(/,\s*createMetadata as \$\$createMetadata/, "");
      return { contents: code, loader: "ts" };
    });
  },
});
