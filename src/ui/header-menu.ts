/**
 * P05 · Menú adaptable del encabezado.
 *
 * El estado abierto/cerrado vive en el <details> nativo: sin JavaScript el
 * menú arranca cerrado y se abre con el resumen. Este controlador solo añade
 * Escape, clic fuera, cierre al elegir un enlace y cierre al pasar a escritorio.
 * No modifica la geometría de la barra, así que la reserva de la portada no
 * se mueve al inicializarse.
 */
export const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";

export interface MediaQueryListLike {
  readonly matches: boolean;
  addEventListener(
    type: "change",
    listener: (event: { matches: boolean }) => void
  ): void;
  removeEventListener(
    type: "change",
    listener: (event: { matches: boolean }) => void
  ): void;
}

export interface HeaderEnvironment {
  readonly document: Document;
  readonly matchMedia: (query: string) => MediaQueryListLike;
}

export function mountHeaderMenu(
  root: HTMLElement,
  env: HeaderEnvironment = window
): () => void {
  const disclosure = root.querySelector<HTMLDetailsElement>("[data-menu-disclosure]");
  const toggle = root.querySelector<HTMLElement>("[data-menu-toggle]");
  const panel = root.querySelector<HTMLElement>("[data-menu-panel]");
  if (!disclosure || !toggle || !panel) {
    return () => {};
  }

  const mediaQuery = env.matchMedia(DESKTOP_MEDIA_QUERY);

  const close = (returnFocus: boolean): void => {
    if (!disclosure.open) {
      return;
    }
    disclosure.open = false;
    if (returnFocus) {
      toggle.focus();
    }
  };

  const onDocumentKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      close(true);
    }
  };

  // Los eventos de puntero en el documento siempre tienen un nodo como destino.
  const onDocumentPointerDown = (event: Event): void => {
    if (!root.contains(event.target as Node)) {
      close(false);
    }
  };

  const onPanelClick = (event: Event): void => {
    if ((event.target as Element).closest("a[href]")) {
      close(false);
    }
  };

  const onMediaChange = (event: { matches: boolean }): void => {
    if (event.matches) {
      close(false);
    }
  };

  env.document.addEventListener("keydown", onDocumentKeyDown);
  env.document.addEventListener("pointerdown", onDocumentPointerDown);
  panel.addEventListener("click", onPanelClick);
  mediaQuery.addEventListener("change", onMediaChange);

  return () => {
    env.document.removeEventListener("keydown", onDocumentKeyDown);
    env.document.removeEventListener("pointerdown", onDocumentPointerDown);
    panel.removeEventListener("click", onPanelClick);
    mediaQuery.removeEventListener("change", onMediaChange);
  };
}
