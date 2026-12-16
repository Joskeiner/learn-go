export const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";

export interface HeaderMenuState {
  readonly isOpen: boolean;
}

export interface MenuTogglePresentation {
  readonly expanded: "true" | "false";
  readonly text: "Menú" | "Cerrar";
  readonly ariaLabel: "Abrir menú" | "Cerrar menú";
  readonly icon: "menu" | "close";
}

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

export function createHeaderMenuState(initialOpen = false): HeaderMenuState {
  return { isOpen: initialOpen };
}

export function openHeaderMenu(_state: HeaderMenuState): HeaderMenuState {
  return { isOpen: true };
}

export function closeHeaderMenu(_state: HeaderMenuState): HeaderMenuState {
  return { isOpen: false };
}

export function toggleHeaderMenu(state: HeaderMenuState): HeaderMenuState {
  return { isOpen: !state.isOpen };
}

export function getMenuTogglePresentation(isOpen: boolean): MenuTogglePresentation {
  if (isOpen) {
    return {
      expanded: "true",
      text: "Cerrar",
      ariaLabel: "Cerrar menú",
      icon: "close",
    };
  }
  return {
    expanded: "false",
    text: "Menú",
    ariaLabel: "Abrir menú",
    icon: "menu",
  };
}

export function mountHeaderMenu(
  root: HTMLElement,
  env: HeaderEnvironment = window
): () => void {
  const toggle = root.querySelector<HTMLButtonElement>("[data-menu-toggle]");
  const panel = root.querySelector<HTMLElement>("[data-menu-panel]");
  if (!toggle || !panel) {
    return () => {};
  }

  const label = root.querySelector<HTMLElement>("[data-menu-label]");
  const menuIcon = root.querySelector<HTMLElement>('[data-menu-icon="menu"]');
  const closeIcon = root.querySelector<HTMLElement>('[data-menu-icon="close"]');
  const mediaQuery = env.matchMedia(DESKTOP_MEDIA_QUERY);

  let state = createHeaderMenuState(false);

  const sync = (): void => {
    const presentation = getMenuTogglePresentation(state.isOpen);
    root.dataset.menuEnhanced = "true";
    root.dataset.menuOpen = String(state.isOpen);
    toggle.setAttribute("aria-expanded", presentation.expanded);
    toggle.setAttribute("aria-label", presentation.ariaLabel);
    if (label) {
      label.textContent = presentation.text;
    }
    if (menuIcon) {
      menuIcon.hidden = state.isOpen;
    }
    if (closeIcon) {
      closeIcon.hidden = !state.isOpen;
    }
    panel.hidden = !mediaQuery.matches && !state.isOpen;
  };

  const close = (returnFocus: boolean): void => {
    if (!state.isOpen) {
      return;
    }
    state = closeHeaderMenu(state);
    sync();
    if (returnFocus) {
      toggle.focus();
    }
  };

  const onToggleClick = (): void => {
    state = toggleHeaderMenu(state);
    sync();
  };

  const onDocumentKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      close(true);
    }
  };

  const onDocumentPointerDown = (event: Event): void => {
    const target = event.target as { nodeType?: unknown } | null;
    if (target && typeof target.nodeType === "number" && !root.contains(target as Node)) {
      close(false);
    }
  };

  const onPanelClick = (event: Event): void => {
    const target = event.target as { closest?: (selector: string) => unknown } | null;
    if (target && typeof target.closest === "function" && target.closest("a[href]")) {
      close(false);
    }
  };

  const onMediaChange = (event: { matches: boolean }): void => {
    if (event.matches) {
      state = closeHeaderMenu(state);
    }
    sync();
  };

  sync();

  toggle.addEventListener("click", onToggleClick);
  env.document.addEventListener("keydown", onDocumentKeyDown);
  env.document.addEventListener("pointerdown", onDocumentPointerDown);
  panel.addEventListener("click", onPanelClick);
  mediaQuery.addEventListener("change", onMediaChange);

  return () => {
    toggle.removeEventListener("click", onToggleClick);
    env.document.removeEventListener("keydown", onDocumentKeyDown);
    env.document.removeEventListener("pointerdown", onDocumentPointerDown);
    panel.removeEventListener("click", onPanelClick);
    mediaQuery.removeEventListener("change", onMediaChange);
  };
}
