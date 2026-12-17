/**
 * P06 · Estado de vidrio de la barra por desplazamiento (§6).
 * Histéresis: activar por encima de 16 px, recuperar en 4 px o menos;
 * entre ambos umbrales se conserva el estado previo para evitar parpadeo.
 * La máquina de estados es pura; el montaje DOM recibe el entorno.
 */
export const SCROLL_ENTER_PX = 16;
export const SCROLL_EXIT_PX = 4;

export interface HeaderScrollState {
  readonly scrolled: boolean;
}

export function createHeaderScrollState(initialScrolled = false): HeaderScrollState {
  return { scrolled: initialScrolled };
}

export function nextHeaderScrollState(
  state: HeaderScrollState,
  scrollY: number
): HeaderScrollState {
  if (scrollY > SCROLL_ENTER_PX) {
    return state.scrolled ? state : createHeaderScrollState(true);
  }
  if (scrollY <= SCROLL_EXIT_PX) {
    return state.scrolled ? createHeaderScrollState(false) : state;
  }
  return state;
}

export interface ScrollEnvironment {
  readonly scrollY: number;
  addEventListener(
    type: "scroll" | "pageshow",
    listener: (event?: unknown) => void,
    options?: { passive?: boolean }
  ): void;
  removeEventListener(
    type: "scroll" | "pageshow",
    listener: (event?: unknown) => void
  ): void;
}

export function mountHeaderScroll(
  root: HTMLElement,
  env: ScrollEnvironment = window
): () => void {
  let state = createHeaderScrollState(env.scrollY > SCROLL_ENTER_PX);

  const sync = (): void => {
    const next = nextHeaderScrollState(state, env.scrollY);
    if (next === state && root.dataset.scrolled !== undefined) {
      return;
    }
    state = next;
    root.dataset.scrolled = String(state.scrolled);
  };

  const onScroll = (): void => {
    sync();
  };

  const onPageShow = (): void => {
    sync();
  };

  root.dataset.scrolled = String(state.scrolled);
  env.addEventListener("scroll", onScroll, { passive: true });
  env.addEventListener("pageshow", onPageShow);

  return () => {
    env.removeEventListener("scroll", onScroll);
    env.removeEventListener("pageshow", onPageShow);
  };
}
