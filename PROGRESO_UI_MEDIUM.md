# Progreso de UI · agente B (`ui-medium`)

Rama de trabajo: `feature/ui-medium-core` (worktree `learn-go-medium/`),
fusionada en **`feature/ui-medium`**. Alcance asignado de
[`../PLAN_UI.md`](../PLAN_UI.md): **P06, P08, P09, P11–P23**.
Coordinación con el agente A (`ui-low`, P01/P02/P04/P05): ver
`COORDINACION.md` en el árbol principal.

## Estado general

| ID | Tarea | Estado | Evidencia |
| --- | --- | --- | --- |
| P06 | Vidrio y transición por desplazamiento | Completado | `src/ui/header-scroll.ts` (histéresis 16/4 px, pasiva, `pageshow`), bloques `B:P06` en `SiteHeader.astro`; 10 pruebas. |
| P08 | Filas del temario por propiedades | Completado | `src/components/TopicList.astro`; una parada de teclado por fila, texto largo, flecha decorativa; render de prueba con AstroContainer. |
| P09 | Panel con recomendación opcional | Completado | `src/components/DiagnosticPanel.astro`; primera visita y recomendación de ejemplo por props. |
| P11 | Tipos y contratos del núcleo | Completado | `src/learning/domain/model.ts`, `application/ports/{input,output}.ts`; `bunx tsc -p tsconfig.core.json` (lib ES2022, sin DOM/Bun/Astro). |
| P12 | Contenido local, consultas y composición estática | Completado | `adapters/content/{local-catalog,local-quiz}.ts` + `data/`, `application/catalog.ts`, `composition/static.ts`, `ui/routes.ts`; build genera 16 rutas y detecta referencias rotas con el ID afectado. Portada integrada (bloque `B:P12`). |
| P13 | Tema y lección con catálogo | Completado | `pages/temas/[slug].astro`, `pages/lecciones/[slug].astro` (ruta añadida, ver notas); regreso al temario y a cada tema. |
| P14 | Laboratorios y práctica guiada | Completado | `pages/laboratorios/{index,[slug]}.astro`; predecir → comprobar → variación → volver a la lección. |
| P15 | Puntuación y recomendaciones puras | Completado | `domain/evaluate.ts`; aciertos, dudas, proporciones, empates por catálogo, «Sin evaluar»; 13 pruebas. |
| P16 | Casos de uso del diagnóstico | Completado | `application/diagnostic.ts`; selección emitida, variantes con concepto conservado, intento incompleto conserva resultado, guardado fallido devuelve recomendación; 17 pruebas. |
| P17 | Adaptador de progreso del navegador | Completado | `adapters/progress/{browser,memory}-progress.ts`; clave `go-por-dentro:resultado`, `schemaVersion`, JSON dañado, lectura/escritura bloqueadas; 17 pruebas. |
| P18 | Formulario del examen conectado | Completado | `ui/quiz-flow.ts` (pura), `ui/quiz-controller.ts`, `composition/quiz.ts`, `pages/diagnostico.astro`; foco al enunciado, error junto al grupo, respuestas conservadas, «No lo sé» ≠ omisión; 24 pruebas. |
| P19 | Resultados, portada y persistencia cliente | Completado | `ui/results-view.ts`, `ui/home-controller.ts`, `composition/home.ts`, índice mínimo en portada (bloque `B:P19`); último resultado vigente al volver, destinos reales, repetir. |
| P20 | Validación de límites y recorridos compilados | Completado (automatizado) | `bun test` 200 ✓, `tsc` núcleo y proyecto ✓, build 16 páginas ✓, `scripts/verify-build.ts`: 163 enlaces/anclas ✓, banco solo en `/diagnostico/` ✓, preview 200 en 6 rutas ✓. Pendiente manual (ver abajo). |
| P21 | Material editorial al catálogo | **Bloqueado** | Falta la entrega D03 del plan de contenido. Solo existen borradores `lecciones/slices-len-cap.md` (ya usado en el catálogo de muestra) y `lecciones/planificador-y-bloqueo.md`. Faltan lecciones/prácticas editoriales de `canales-cierre`, `espera-de-tareas` y `exclusion-mutua`. |
| P22 | Índice y fichas de lecciones especiales | **Bloqueado** | Falta la revisión editorial E01–E03. Borradores disponibles: `lecciones-especiales/{cloudflare-conexiones-http,google-uber-pgo,uber-carreras-de-datos}.md`. Las páginas `lecciones-especiales/` se crearán al publicar los casos revisados. |
| P23 | Banco D01 + variante D02 integrados | **Bloqueado** | Faltan D01 (banco de cinco preguntas), D02 (seis intentos de control documentados) y D03 (revisión). El motor ya resuelve los seis casos con el banco de muestra (pruebas P15/P16); al llegar el banco real se sustituye `data/quiz-data.ts` y se actualiza `quizVersion`. |

## Verificación registrada

- Integración de `main` (PR #3) en `feature/ui-medium`: se preservaron la portada ilustrada y la reserva del encabezado; `bun test --coverage`: 253 pruebas correctas, cobertura global 99,68 % líneas y 97,59 % funciones (pendiente 98 % de funciones); `bun run typecheck`, `bun run typecheck:core`, `bun run build` y `bun scripts/verify-build.ts` correctos (16 páginas, 180 enlaces). `bun run test:mutate -- --reporters json`: 96,22 % (1.626 eliminados, 64 supervivientes y 2 timeouts), inferior al 98 % requerido.

- Medición posterior sobre `c8d6204` con pruebas adicionales, `bun run test:mutate -- --reporters json` y configuración general `stryker.config.mjs`: **96,22 %**, inferior al 98 % exigido. La medición anterior de 90,23 % usa otra configuración; no son directamente comparables. Siguen pendientes mutantes en controladores, diagnóstico y validaciones.

- `bun test`: **200 pruebas, 0 fallos** (incluye las 25 de A tras fusionar `888f441`).
- `bun run typecheck` (tsconfig de A, estricto): **0 errores**.
- `bunx tsc -p tsconfig.core.json`: núcleo solo con lib ES2022, `types: []` ✓.
- `bun run build`: 16 páginas (portada, diagnóstico, 3 temas, 5 lecciones,
  índice + 5 laboratorios).
- `bun scripts/verify-build.ts`: 163 enlaces internos y anclas resueltos;
  ningún bundle de portada contiene `correctId`; el banco viaja solo en el
  bundle de `/diagnostico/`.
- `bun run preview` + curl: 200 en `/`, `/diagnostico/`, `/temas/memoria/`,
  `/lecciones/leccion-slices-capacidad/`, `/laboratorios/`,
  `/laboratorios/lab-slices-capacidad/`.
- Mutation testing (`bunx stryker run stryker.medium.config.mjs`):
  **90,23 %** (umbral 80, objetivo 90). Datos de muestra excluidos del
  mutado: son literales validados por los adaptadores y el build.

## Pendientes manuales (P20, §9)

Comprobaciones que requieren navegador real y no pudieron ejecutarse en
este entorno (sin navegador disponible):

- Recorrido con teclado y táctil de las tres vistas de §7.5 en 390 px
  (Safari móvil y Chromium de escritorio). La lógica de foco, Escape y
  validación está cubierta con happy-dom.
- Capturas comparativas con los PNG de D y anchos 320–1440 px: corresponde
  a P10/P24 (no asignadas a B).
- Zoom 200 %, fuente lenta, imagen fallida y movimiento reducido en
  navegador real (las reglas CSS están implementadas).

## Notas y decisiones

- **Ruta de lecciones**: §8.2 no listaba `pages/lecciones/[slug].astro`;
  se añadió porque §7.1 y el wireframe de §7.5 exigen página de lección
  con regreso al tema. `routes.lesson(id)` → `/lecciones/{id}/`.
- **Resultados en cliente**: se implementaron como constructor puro de
  HTML (`ui/results-view.ts`) en lugar de `Results.astro`, porque el
  resultado se calcula en el navegador y Astro no renderiza componentes
  en cliente sin framework. El marcado replica el wireframe de §7.5.
- **Datos de muestra**: los cinco conceptos usan los IDs de §7.3; el
  ejemplo de slices es el verificado del borrador editorial. El resto del
  contenido es de muestra hasta P21/P23.
- **Pruebas de componentes**: `tests/helpers/astro-preload.ts` compila
  `.astro` con `@astrojs/compiler-binding` para `bun test`; incluye un
  shim de `createMetadata` (export ausente en el runtime instalado que el
  build real tolera). `src/env.d.ts` declara los módulos `*.astro` para
  el typecheck.
- **Archivo de A ajustado**: `tests/pages/semantic-structure.test.ts`
  (el encabezado del diagnóstico pasó a `DiagnosticPanel.astro` con la
  integración P12). Registrado en `COORDINACION.md`.
