# AGENTS.md — Requisitos Técnicos de UI (`learn-go`)

Este documento define las reglas técnicas, de arquitectura, estilo y verificación para el desarrollo de la interfaz de **Go por dentro** en el repositorio `learn-go` (rama `feature/ui-low`).

## 1. Alcance Actual (Plan `PLAN_UI.md`)

En esta etapa el desarrollo está acotado estrictamente a las siguientes tareas de `../PLAN_UI.md`:
- **P01**: Preparar Astro y Bun en la raíz (§8).
- **P02**: Definir variables, tipografía, espaciado y foco (§3–4).
- **P04**: Construir `BaseLayout.astro` y `index.astro` (§4, §8).
- **P05**: Construir la barra (`SiteHeader.astro`) y su menú adaptable (§6).

No implementar tareas fuera de este alcance (como P03, P06–P24) salvo que se solicite explícitamente.

## 2. Stack Tecnológico

- **Runtime y gestor de paquetes**: **Bun** (`1.3.x`), lockfile `bun.lock`.
- **Framework web**: **Astro** (`7.x`, salida estática) ejecutado sobre Bun mediante `bunx --bun astro ...`.
- **Lenguaje**: **TypeScript** en modo estricto (`astro/tsconfigs/strict`).
- **Idioma de la interfaz**: Español (`lang="es"`), verificando acentos, `ñ`, `¿` y flecha `→`.
- **Pruebas unitarias**: `bun test` (`bun:test`) + `happy-dom` únicamente en pruebas de adaptadores DOM.
- **Mutation testing**: `@stryker-mutator/core` (`stryker.config.mjs`) usando `command` runner con `bun test`.

## 3. Comandos Estándar

```bash
bun install            # Instalar dependencias y mantener bun.lock
bun run dev            # Servidor de desarrollo (bunx --bun astro dev)
bun run build          # Compilación estática (bunx --bun astro build)
bun run preview        # Previsualización de build (bunx --bun astro preview)
bun run typecheck      # Verificación estricta de TypeScript (tsc --noEmit)
bun test --coverage      # Suite de pruebas unitarias y reporte de cobertura
bun run test:mutate    # Análisis de mutation testing con Stryker (ejecuta bun test)
```

> Nota técnica: `test:mutate` invoca el CLI de Stryker priorizando Node (`/opt/homebrew/bin` en macOS) para la instrumentación Babel AST, mientras Stryker ejecuta la suite de pruebas con `bun test` (`commandRunner`).

## 4. Arquitectura y Fronteras (§8 de `PLAN_UI.md`)

Seguir separación hexagonal entre lógica pura y periferia web:
- **Lógica pura en TypeScript (`src/ui/*.ts`, y futuro `src/learning/domain` y `application`)**:
  - Sin dependencias de `astro`, APIs de `Bun` ni globals de navegador cuando sea lógica de estado, navegación o reglas.
  - Los controladores que interactúan con el DOM deben recibir sus dependencias/elementos explícitamente o separar la máquina de estados pura del adaptador de eventos del DOM para facilitar pruebas unitarias y mutation testing.
- **Presentación en Astro (`src/layouts/`, `src/components/`, `src/pages/`)**:
  - `BaseLayout.astro`: `<html lang="es">`, metadatos, enlace de salto (`#contenido`), región `<header>` / `<main id="contenido">`.
  - `SiteHeader.astro` + `Icon.astro`: navegación semántica (`<nav aria-label="...">`), tres destinos (`Temario`, `Laboratorios`, `Diagnóstico`) disponibles en escritorio y móvil, menú móvil accesible (`aria-expanded`, `aria-controls`, cierre con `Escape`, clic fuera, selección de enlace o cambio a escritorio).
- **Estilos y Tipografía (`src/styles/`, `public/fonts/`)**:
  - Centralizar colores, estados, radios, espaciados y tipografía en `src/styles/tokens.css`.
  - Estilos base, `@font-face` de **Google Sans Flex** autoalojada (`font-display: swap`, `font-optical-sizing: auto`), anillo de foco visible (`--focus`, 3 px con separación de 2 px) y `scroll-padding-top` en `src/styles/global.css`.

## 5. Flujo Obligatorio de Pruebas: TDD + Mutation Testing

Toda lógica escrita en TypeScript (`src/**/*.ts`) debe desarrollarse bajo **TDD estricto**:

1. **Red**: Escribir primero la prueba unitaria en `tests/` verificando el comportamiento esperado (casos normales, bordes, teclado/accesibilidad). Confirmar que falla.
2. **Green**: Implementar el código mínimo necesario en TypeScript para hacer pasar la prueba.
3. **Refactor**: Limpiar duplicación, mejorar nombres y tipado manteniendo todas las pruebas en verde.
4. **Cobertura mínima (Coverage)**: Ejecutar `bun test --coverage`:
   - Todo desarrollo debe cumplir un mínimo obligatorio de **98 %** de cobertura en líneas y funciones sobre los módulos TypeScript (`src/**/*.ts`).
5. **Mutation Testing**: Ejecutar `bun run test:mutate` después de implementar o modificar módulos `.ts`:
   - Umbral mínimo obligatorio: **≥ 98 %** (objetivo **100 %**).
   - Revisar cada mutante sobreviviente o sin cobertura; agregar aserciones o casos de prueba que maten mutantes reales (evitar código muerto o ramas redundantes).
   - Mantener los archivos de configuración y reporte fuera de los artefactos finales (`.stryker-tmp/` y `reports/` en `.gitignore`).

## 6. Accesibilidad y Criterios de Calidad UI

- Respetar contraste mínimo WCAG AA (4,5:1 texto normal, 3:1 texto grande).
- Áreas táctiles mínimas de `44 × 44 px` en controles interactivos móviles.
- Foco visible en todos los enlaces y botones; al cerrar el menú móvil con `Escape`, devolver el foco al botón disparador.
- Respetar `@media (prefers-reduced-motion: reduce)` eliminando transiciones innecesarias.
- Iconos decorativos con `aria-hidden="true"`.

## 7. Registro de Progreso

Mantener actualizado `PROGRESO_UI.md` con:
- Estado de cada tarea (`P01`, `P02`, `P04`, `P05`).
- Versiones exactas de herramientas y paquetes.
- Resultados de `bun test`, `bun run test:mutate`, `bun run typecheck` y `bun run build`.
- Diferencias o pendientes observados.
