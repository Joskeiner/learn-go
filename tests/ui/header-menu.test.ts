import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { Window } from "happy-dom";
import {
  DESKTOP_MEDIA_QUERY,
  closeHeaderMenu,
  createHeaderMenuState,
  getMenuTogglePresentation,
  mountHeaderMenu,
  openHeaderMenu,
  toggleHeaderMenu,
} from "../../src/ui/header-menu";

describe("P05 · Estado puro del menú adaptable", () => {
  it("crea, abre, cierra y alterna el estado sin mutar el objeto previo", () => {
    const initial = createHeaderMenuState();
    expect(initial).toEqual({ isOpen: false });

    const opened = openHeaderMenu(initial);
    expect(opened).toEqual({ isOpen: true });
    expect(initial.isOpen).toBe(false);

    const stillOpen = openHeaderMenu(opened);
    expect(stillOpen).toEqual({ isOpen: true });

    const closed = closeHeaderMenu(opened);
    expect(closed).toEqual({ isOpen: false });

    const toggledOn = toggleHeaderMenu(closed);
    expect(toggledOn).toEqual({ isOpen: true });

    const toggledOff = toggleHeaderMenu(toggledOn);
    expect(toggledOff).toEqual({ isOpen: false });
  });

  it("permite iniciar abierto explícitamente", () => {
    expect(createHeaderMenuState(true)).toEqual({ isOpen: true });
  });

  it("calcula atributos accesibles y etiquetas del botón según estado", () => {
    expect(getMenuTogglePresentation(false)).toEqual({
      expanded: "false",
      text: "Menú",
      ariaLabel: "Abrir menú",
      icon: "menu",
    });

    expect(getMenuTogglePresentation(true)).toEqual({
      expanded: "true",
      text: "Cerrar",
      ariaLabel: "Cerrar menú",
      icon: "close",
    });
  });
});

describe("P05 · Controlador DOM del menú adaptable (mountHeaderMenu)", () => {
  let happyWindow: Window;
  let cleanup: (() => void) | undefined;

  function buildHeaderDOM(): HTMLElement {
    happyWindow.document.body.innerHTML = `
      <header class="site-header" data-site-header>
        <a href="/">Go por dentro</a>
        <button
          type="button"
          data-menu-toggle
          aria-expanded="false"
          aria-controls="menu-principal"
          aria-label="Abrir menú"
        >
          <span data-menu-icon="menu"></span>
          <span data-menu-icon="close" hidden></span>
          <span data-menu-label>Menú</span>
        </button>
        <nav id="menu-principal" aria-label="Navegación principal" data-menu-panel>
          <a href="/#temario">Temario</a>
          <a href="/laboratorios/">Laboratorios</a>
          <a href="/diagnostico/">Diagnóstico</a>
        </nav>
      </header>
      <main id="contenido">
        <button type="button" id="outside-btn">Fuera</button>
      </main>
    `;
    return happyWindow.document.querySelector("[data-site-header]") as unknown as HTMLElement;
  }

  function createFakeMediaQuery(initialMatches = false) {
    const listeners = new Set<(event: { matches: boolean }) => void>();
    return {
      media: DESKTOP_MEDIA_QUERY,
      matches: initialMatches,
      addEventListener(type: string, listener: (event: { matches: boolean }) => void) {
        if (type === "change") listeners.add(listener);
      },
      removeEventListener(type: string, listener: (event: { matches: boolean }) => void) {
        if (type === "change") listeners.delete(listener);
      },
      trigger(matches: boolean) {
        this.matches = matches;
        for (const listener of listeners) {
          listener({ matches });
        }
      },
      listenerCount() {
        return listeners.size;
      },
    };
  }

  beforeEach(() => {
    happyWindow = new Window();
  });

  afterEach(() => {
    cleanup?.();
    cleanup = undefined;
    happyWindow.close();
  });

  it("retorna una limpieza segura si falta el botón o el panel", () => {
    happyWindow.document.body.innerHTML = `<header data-site-header><button data-menu-toggle></button></header>`;
    const headerMissingPanel = happyWindow.document.querySelector("[data-site-header]") as unknown as HTMLElement;
    const stop1 = mountHeaderMenu(headerMissingPanel, {
      document: happyWindow.document as unknown as Document,
      matchMedia: () => createFakeMediaQuery(false),
    });
    expect(headerMissingPanel.dataset.menuEnhanced).toBeUndefined();
    expect(() => stop1()).not.toThrow();

    happyWindow.document.body.innerHTML = `<header data-site-header><nav data-menu-panel></nav></header>`;
    const headerMissingToggle = happyWindow.document.querySelector("[data-site-header]") as unknown as HTMLElement;
    const stop2 = mountHeaderMenu(headerMissingToggle, {
      document: happyWindow.document as unknown as Document,
      matchMedia: () => createFakeMediaQuery(false),
    });
    expect(headerMissingToggle.dataset.menuEnhanced).toBeUndefined();
    expect(() => stop2()).not.toThrow();
  });

  it("funciona sin etiqueta o iconos opcionales y consulta la media query de escritorio", () => {
    happyWindow.document.body.innerHTML = `
      <header data-site-header>
        <button type="button" data-menu-toggle>Menú</button>
        <nav data-menu-panel><a href="/#temario">Temario</a></nav>
      </header>
    `;
    const header = happyWindow.document.querySelector("[data-site-header]") as unknown as HTMLElement;
    const toggle = header.querySelector("[data-menu-toggle]") as unknown as HTMLButtonElement;
    let queried = "";

    cleanup = mountHeaderMenu(header, {
      document: happyWindow.document as unknown as Document,
      matchMedia: (query) => {
        queried = query;
        return createFakeMediaQuery(false);
      },
    });

    expect(queried).toBe("(min-width: 768px)");
    expect(header.dataset.menuEnhanced).toBe("true");
    toggle.click();
    expect(header.dataset.menuOpen).toBe("true");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
  });

  it("inicializa cerrado y alterna apertura y cierre al pulsar el botón", () => {
    const header = buildHeaderDOM();
    const toggle = header.querySelector("[data-menu-toggle]") as unknown as HTMLButtonElement;
    const panel = header.querySelector("[data-menu-panel]") as unknown as HTMLElement;
    const label = header.querySelector("[data-menu-label]") as unknown as HTMLElement;
    const menuIcon = header.querySelector('[data-menu-icon="menu"]') as unknown as HTMLElement;
    const closeIcon = header.querySelector('[data-menu-icon="close"]') as unknown as HTMLElement;

    const mq = createFakeMediaQuery(false);
    cleanup = mountHeaderMenu(header, {
      document: happyWindow.document as unknown as Document,
      matchMedia: () => mq,
    });

    expect(header.dataset.menuEnhanced).toBe("true");
    expect(header.dataset.menuOpen).toBe("false");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("aria-label")).toBe("Abrir menú");
    expect(label.textContent).toBe("Menú");
    expect(panel.hidden).toBe(true);
    expect(menuIcon.hidden).toBe(false);
    expect(closeIcon.hidden).toBe(true);

    toggle.click();

    expect(header.dataset.menuOpen).toBe("true");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(toggle.getAttribute("aria-label")).toBe("Cerrar menú");
    expect(label.textContent).toBe("Cerrar");
    expect(panel.hidden).toBe(false);
    expect(menuIcon.hidden).toBe(true);
    expect(closeIcon.hidden).toBe(false);

    toggle.click();

    expect(header.dataset.menuOpen).toBe("false");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(label.textContent).toBe("Menú");
    expect(panel.hidden).toBe(true);
  });

  it("cierra el menú con Escape y devuelve el foco al botón cuando estaba abierto", () => {
    const header = buildHeaderDOM();
    const toggle = header.querySelector("[data-menu-toggle]") as unknown as HTMLButtonElement;
    const outsideBtn = happyWindow.document.getElementById("outside-btn") as unknown as HTMLButtonElement;
    const mq = createFakeMediaQuery(false);

    cleanup = mountHeaderMenu(header, {
      document: happyWindow.document as unknown as Document,
      matchMedia: () => mq,
    });

    // Escape con menú cerrado no debe mover foco ni abrir nada
    outsideBtn.focus();
    happyWindow.document.dispatchEvent(
      new happyWindow.KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    );
    expect(happyWindow.document.activeElement).toBe(outsideBtn as unknown as typeof happyWindow.document.activeElement);
    expect(header.dataset.menuOpen).toBe("false");

    // Abrir y pulsar otra tecla no cierra
    toggle.click();
    outsideBtn.focus();
    happyWindow.document.dispatchEvent(
      new happyWindow.KeyboardEvent("keydown", { key: "Enter", bubbles: true })
    );
    expect(header.dataset.menuOpen).toBe("true");

    // Escape con menú abierto cierra y devuelve el foco al botón
    happyWindow.document.dispatchEvent(
      new happyWindow.KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    );
    expect(header.dataset.menuOpen).toBe("false");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(happyWindow.document.activeElement).toBe(toggle as unknown as typeof happyWindow.document.activeElement);
  });

  it("cierra al seleccionar un enlace del menú sin devolver foco al botón, e ignora clics sin enlace", () => {
    const header = buildHeaderDOM();
    const toggle = header.querySelector("[data-menu-toggle]") as unknown as HTMLButtonElement;
    const panel = header.querySelector("[data-menu-panel]") as unknown as HTMLElement;
    const link = header.querySelector('a[href="/laboratorios/"]') as unknown as HTMLAnchorElement;
    const outsideBtn = happyWindow.document.getElementById("outside-btn") as unknown as HTMLButtonElement;
    const mq = createFakeMediaQuery(false);

    cleanup = mountHeaderMenu(header, {
      document: happyWindow.document as unknown as Document,
      matchMedia: () => mq,
    });

    toggle.click();
    expect(header.dataset.menuOpen).toBe("true");

    // Clic dentro del panel fuera de un enlace no cierra
    panel.click();
    expect(header.dataset.menuOpen).toBe("true");

    // Evento sin target o sin closest tampoco lanza ni cierra
    panel.dispatchEvent(new happyWindow.Event("click") as unknown as Event);
    const nonElementClick = new happyWindow.Event("click");
    Object.defineProperty(nonElementClick, "target", { value: {} });
    panel.dispatchEvent(nonElementClick as unknown as Event);
    expect(header.dataset.menuOpen).toBe("true");

    // Clic en enlace cierra y no mueve el foco al botón
    outsideBtn.focus();
    link.click();
    expect(header.dataset.menuOpen).toBe("false");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(happyWindow.document.activeElement).not.toBe(toggle as unknown as typeof happyWindow.document.activeElement);
  });

  it("cierra al pulsar fuera sin devolver foco al botón e ignora eventos internos o no-nodo", () => {
    const header = buildHeaderDOM();
    const toggle = header.querySelector("[data-menu-toggle]") as unknown as HTMLButtonElement;
    const panel = header.querySelector("[data-menu-panel]") as unknown as HTMLElement;
    const outsideBtn = happyWindow.document.getElementById("outside-btn") as unknown as HTMLButtonElement;
    const mq = createFakeMediaQuery(false);

    cleanup = mountHeaderMenu(header, {
      document: happyWindow.document as unknown as Document,
      matchMedia: () => mq,
    });

    toggle.click();
    expect(header.dataset.menuOpen).toBe("true");

    // Evento dentro del header no cierra
    panel.dispatchEvent(new happyWindow.Event("pointerdown", { bubbles: true }) as unknown as Event);
    expect(header.dataset.menuOpen).toBe("true");

    // Evento con target sin nodeType no cierra
    const fakeEvent = new happyWindow.Event("pointerdown");
    Object.defineProperty(fakeEvent, "target", { value: { nodeType: "not-a-number" } });
    happyWindow.document.dispatchEvent(fakeEvent);
    expect(header.dataset.menuOpen).toBe("true");

    // Clic fuera cierra sin mover el foco al botón
    outsideBtn.focus();
    outsideBtn.dispatchEvent(new happyWindow.Event("pointerdown", { bubbles: true }) as unknown as Event);
    expect(header.dataset.menuOpen).toBe("false");
    expect(happyWindow.document.activeElement).toBe(outsideBtn as unknown as typeof happyWindow.document.activeElement);
  });

  it("cierra al ampliar la ventana a escritorio, mantiene el panel visible en escritorio y libera todas las escuchas al desmontar", () => {
    const header = buildHeaderDOM();
    const toggle = header.querySelector("[data-menu-toggle]") as unknown as HTMLButtonElement;
    const panel = header.querySelector("[data-menu-panel]") as unknown as HTMLElement;
    const link = header.querySelector('a[href="/laboratorios/"]') as unknown as HTMLAnchorElement;
    const outsideBtn = happyWindow.document.getElementById("outside-btn") as unknown as HTMLButtonElement;
    const mq = createFakeMediaQuery(false);

    cleanup = mountHeaderMenu(header, {
      document: happyWindow.document as unknown as Document,
      matchMedia: () => mq,
    });

    expect(mq.listenerCount()).toBe(1);
    expect(panel.hidden).toBe(true);

    toggle.click();
    expect(header.dataset.menuOpen).toBe("true");
    expect(panel.hidden).toBe(false);

    // No cierra si sigue en móvil
    mq.trigger(false);
    expect(header.dataset.menuOpen).toBe("true");

    // Cierra el menú móvil al pasar a escritorio, pero mantiene la barra visible
    mq.trigger(true);
    expect(header.dataset.menuOpen).toBe("false");
    expect(panel.hidden).toBe(false);

    // Al volver a móvil cerrado, oculta el cajón móvil nuevamente
    mq.trigger(false);
    expect(header.dataset.menuOpen).toBe("false");
    expect(panel.hidden).toBe(true);

    // Dejar abierto y desmontar para comprobar que ninguna escucha sigue activa
    toggle.click();
    expect(header.dataset.menuOpen).toBe("true");
    cleanup();
    cleanup = undefined;

    expect(mq.listenerCount()).toBe(0);

    outsideBtn.focus();
    happyWindow.document.dispatchEvent(
      new happyWindow.KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    );
    expect(header.dataset.menuOpen).toBe("true");
    expect(happyWindow.document.activeElement).toBe(outsideBtn as unknown as typeof happyWindow.document.activeElement);

    outsideBtn.dispatchEvent(new happyWindow.Event("pointerdown", { bubbles: true }) as unknown as Event);
    expect(header.dataset.menuOpen).toBe("true");

    link.click();
    expect(header.dataset.menuOpen).toBe("true");

    toggle.click();
    expect(header.dataset.menuOpen).toBe("true");
  });

  it("mantiene el panel visible inicialmente cuando se monta en escritorio", () => {
    const header = buildHeaderDOM();
    const panel = header.querySelector("[data-menu-panel]") as unknown as HTMLElement;
    const mq = createFakeMediaQuery(true);

    cleanup = mountHeaderMenu(header, {
      document: happyWindow.document as unknown as Document,
      matchMedia: () => mq,
    });

    expect(header.dataset.menuOpen).toBe("false");
    expect(panel.hidden).toBe(false);
  });
});
