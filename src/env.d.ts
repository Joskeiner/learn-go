/// <reference types="astro/client" />

// Astro 7 no publica tipos ambientales para imports de .astro fuera de su
// servidor de lenguaje; se declaran para el typecheck estricto de pruebas.
declare module "*.astro" {
  import type { AstroComponentFactory } from "astro/runtime/server/index.js";
  const Component: AstroComponentFactory;
  export default Component;
}
