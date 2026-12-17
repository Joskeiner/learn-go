# Progreso de UI · `learn-go` (`feature/ui-low`)

Alcance asignado de [`../PLAN_UI.md`](../PLAN_UI.md): **P01, P02, P04, P05**.

## Estado general

| ID | Tarea | Orden | Estado | Criterio clave |
| --- | --- | --- | --- | --- |
| P01 | Preparar Astro y Bun en la raíz (§8) | 1 | Completado | Proyecto mínimo compila con Bun y conserva `.gitignore` y `LICENSE`. |
| P02 | Definir variables, tipografía, espaciado y foco (§3–4) | 2 | Completado | `tokens.css`, `global.css` y Google Sans Flex WOFF2 local. |
| P04 | Construir `BaseLayout.astro` y `index.astro` (§4, §8) | 3 | Completado | `lang="es"`, título, enlace de salto y regiones semánticas. |
| P05 | Construir la barra y su menú adaptable (§6) | 4 | Completado | Tres destinos en escritorio/móvil y cierre accesible con `Escape`. |

## Versiones registradas (P01)

- **Bun**: `1.3.14`
- **Astro**: `7.5.1`
- **TypeScript**: `5.9.3`
- **@stryker-mutator/core**: `9.6.1`
- **happy-dom**: `17.6.3`
- **@types/bun**: `1.4.5`

## Bitácora por tarea

### P01 · Preparar Astro y Bun en la raíz
- Plantilla mínima generada con `bun create astro@latest --template minimal` e integrada en `learn-go/`.
- Scripts definidos en `package.json`: `dev`, `build`, `preview`, `astro` con `bunx --bun astro ...`, además de `typecheck`, `test` y `test:mutate`.
- Conservados `LICENSE` y entradas Go de `.gitignore`, añadiendo exclusiones de Astro, Bun y Stryker.
- Generado `AGENTS.md` con los requisitos técnicos (Bun, TypeScript estricto, Astro, TDD, mutation testing y arquitectura §8).

### P02 · Variables, tipografía, espaciado y foco
- Creado `src/styles/tokens.css` con la paleta completa de Diseño D (`--page`, `--hero`, `--ink`, `--body`, `--action`, `--on-action`, `--sage`, `--result`, `--rule`), estados (`--action-hover`, `--action-pressed`, `--focus`, `--disabled-*`, `--error*`, `--success*`, `--glass-*`), escala fluida tipográfica (390 px → 1672 px), escala de espacios (4–64 px) y radios.
- Descargados y autoalojados en `public/fonts/` los subconjuntos WOFF2 variables de **Google Sans Flex** (`latin`, `latin-ext`, `math` con `U+2192` para `→`) junto con `OFL.txt`.
- Creado `src/styles/global.css` con `@font-face` (`font-display: swap`), `font-optical-sizing: auto`, anillo de foco accesible (`--focus` 3 px + separación blanca 2 px), `.skip-link`, `scroll-padding-top` y `@media (prefers-reduced-motion: reduce)`.
- Prueba unitaria en `tests/styles/tokens.test.ts`.

### P04 · `BaseLayout.astro` e `index.astro`
- Implementado `src/ui/site.ts` mediante ciclo TDD (Red → Green → Refactor) para constantes y formateo de título/descripción.
- Creado `src/layouts/BaseLayout.astro` con `lang="es"`, `<title>`, `viewport-fit=cover`, precarga de fuente principal, `.skip-link` hacia `#contenido`, región `<header>` y `<main id="contenido" tabindex="-1">`.
- Actualizado `src/pages/index.astro` con `<h1>` único («Cómo funciona Go por dentro»), introducción y secciones semánticas (`#temario` y diagnóstico).
- Pruebas en `tests/ui/site.test.ts` y `tests/pages/semantic-structure.test.ts`.

### P05 · Barra y menú adaptable
- Implementados `src/ui/navigation.ts` y `src/ui/header-menu.ts` mediante TDD estricto.
- Creados `src/components/Icon.astro` (retícula `24 × 24`, trazo `2`, `aria-hidden="true"`) y `src/components/SiteHeader.astro` con la marca **Go por dentro** (`/`) y los tres destinos (**Temario** `/#temario`, **Laboratorios** `/laboratorios/`, **Diagnóstico** `/diagnostico/`).
- Comportamiento móvil verificado: botón «Menú»/«Cerrar» con `aria-expanded` y `aria-controls`, apertura/cierre, cierre con `Escape` devolviendo foco al botón, cierre al elegir enlace, clic fuera o cambio de viewport a escritorio (`>= 768px`), y degradación progresiva si el script no carga.
- Pruebas unitarias y DOM en `tests/ui/navigation.test.ts` y `tests/ui/header-menu.test.ts`.

## Verificación final (TDD, Mutation Testing y Build)

- `bun test`: **25 tests pasaron, 0 fallaron** (182 aserciones en 5 archivos).
- `bun run typecheck` (`tsc --noEmit`): **0 errores**.
- `bun run build` (`bunx --bun astro build`): `/index.html` compilado sin errores en 165 ms.
- `bun run test:mutate` (Stryker + `bun test`): **98.40 % mutation score** (184/187 mutantes eliminados, 0 timeouts, 3 sobrevivientes defensivos; `site.ts` 100 %, `navigation.ts` 100 %, `header-menu.ts` 97.37 %).
- `impeccable detect --json`: **0 hallazgos**.

### Correcciones de la revisión del PR

- El encabezado permanece en el flujo de la página hasta que se inicializa el menú, reservando su altura completa incluso cuando JavaScript no se ejecuta.
- Retirado `typecheck:core`: dependía de `tsconfig.core.json`, correspondiente a una etapa posterior y ausente en esta rama.
- Verificación posterior: `bun test --coverage` pasó (25 pruebas; 100 % de líneas y funciones), `bun run typecheck` y `bun run build` finalizaron sin errores. No se modificaron módulos TypeScript; el resultado de mutation testing indicado arriba corresponde a la ejecución anterior.
- Los enlaces a Laboratorios y Diagnóstico se mantienen pendientes por decisión del usuario.
- Revisión posterior: el encabezado ahora permanece en el flujo al iniciar el menú y reserva en móvil el espacio de la navegación sin JavaScript, para evitar que el título salte. Se volvieron a ejecutar `bun test --coverage` (25 pruebas; 100 % de líneas y funciones), `bun run typecheck` y `bun run build` sin errores. Queda pendiente comprobar el desplazamiento visual en un navegador real.
- En pantallas bajas, el menú móvil limita su altura al espacio disponible bajo la barra y permite desplazamiento interno. Pasaron `bun test --coverage` (25 pruebas; 100 % de líneas y funciones), `bun run typecheck` y `bun run build`; la prueba de desplazamiento táctil, Tab y estabilidad del título en navegador queda pendiente porque el acceso al navegador no estaba disponible.

## Siguiente paso disponible en `PLAN_UI.md`

- **P03** (obtener las dos imágenes limpias de canales) o **P06** (añadir vidrio y transición por desplazamiento al encabezado, dependiente de P05).

## Avance de `feature/ui-higth` · P03, P07, P10 y P24

- **P03, en revisión:** se conserva `src/assets/canales-mobile.png` existente; se añadió `canales-desktop-reparado.png`, reconstruido con generación de imágenes a partir del arte existente. El original `canales-desktop.png` y `tmp-p03/` preexistentes no se modificaron. Falta aprobación visual frente a ambos PNG de referencia.
- **P07, en curso:** portada con acción `/#temario`, `<picture>` decorativo, variantes AVIF/WebP, encuadre móvil y diagonal desde 960 px; espacio reservado con proporción en móvil y región posicionada en escritorio. Falta comprobación visual; los candidatos de resolución con `srcset`/`sizes` se incorporaron tras la revisión del PR #3.
- **P10, pendiente:** compilación correcta, pero no se pudo abrir el navegador (servicio de acceso no disponible); faltan capturas comparables en escritorio, móvil y anchos intermedios, y comprobar el ancla y destinos en navegador. La imagen de escritorio es una reconstrucción y puede diferir del diseño.
- **P24, bloqueado:** `catalog-data.ts` y `quiz-data.ts` declaran contenido de muestra; faltan P21 y P23 y la entrega editorial real D03/D02 para ejecutar los seis casos y verificar enlaces y repetición.
- Verificación: `bun run build` y `bun run typecheck` correctos; `bun test --coverage`: 200 pruebas correctas, líneas 99,94 %, funciones 97,41 % (inferior al mínimo de 98 %). `bun run test:mutate` no ejecutado: no se modificaron módulos TypeScript.

### Revisión del PR #3

- Corregido el ancho de la introducción en escritorio y añadidos cuatro candidatos AVIF y WebP por encuadre con `sizes` adaptado. Sigue pendiente la comparación visual en navegador.
- El controlador del diagnóstico retira sus eventos antes de mostrar resultados; una prueba reproduce la repetición incompleta y verifica que el resultado anterior se conserva.
- `bun test --coverage`: 201 pruebas correctas; cobertura global 99,94 % líneas y 97,41 % funciones. `bun run typecheck`, `bun run build` y `bun scripts/verify-build.ts`: correctos (16 páginas y 164 enlaces internos).
- `bun run test:mutate`: 84,99 % global (1.406 eliminados, 10 tiempos agotados, 250 supervivientes); la configuración de la rama acepta 80 %, pero el resultado está por debajo del 98 % exigido por las instrucciones de la tarea. Incluye datos de muestra; el controlador del diagnóstico obtuvo 82,56 %. Se requiere ampliar la cobertura de mutaciones.

### Segunda revisión del PR #3

- La imagen de escritorio usa el mismo ancho máximo y centrado que el texto; `sizes` refleja el límite del contenedor. Queda pendiente confirmar visualmente en Chromium a 2560 y 3840 px: el servicio de acceso al navegador no estaba disponible.
- Incorporada la corrección del PR #2 para descartar resultados con selecciones vacías o duplicadas; las pruebas se ejecutaron antes del cambio (cinco fallos reproducidos) y después (siete pruebas correctas).
- `bun test --coverage`: 208 pruebas correctas, 99,94 % de líneas y 97,41 % de funciones. `bun run typecheck`, `bun run build` y `bun scripts/verify-build.ts` correctos (16 páginas, 164 enlaces).
- `bun run test:mutate`: 85,07 % global (1.413 eliminados, 11 tiempos agotados y 250 supervivientes); inferior al 98 % exigido. Permanece pendiente el trabajo de cobertura y mutation testing global.
