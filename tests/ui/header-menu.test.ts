import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { Window } from "happy-dom";
import { DESKTOP_MEDIA_QUERY, mountHeaderMenu } from "../../src/ui/header-menu";

/**
 * P05 · El menú usa un <details> nativo que arranca cerrado: sin JavaScript
 * sigue siendo operable. El controlador solo añade Escape, clic fuera, cierre
 * al elegir un enlace y cierre al pasar a escritorio. No cambia la geometría.
 */
describe("P05 · Controlador DOM del menú adaptable (mountHeaderMenu)", () => {
  let happyWindow: Window;
  let cleanup: (() => void) | undefined;

  function buildHeaderDOM(): HTMLElement {
    happyWindow.document.body.innerHTML = `
      <header class="site-header" data-site-header>
        <a href="/">Go por dentro</a>
        <details class="menu-disclosure" data-menu-disclosure>
          <summary data-menu-toggle>Menú</summary>
        </details>
        <nav id="menu-principal" aria-label="Navegación principal" class="header-nav" data-menu-panel>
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

  function disclosureOf(header: HTMLElement): HTMLDetailsElement {
    return header.querySelector("[data-menu-disclosure]") as unknown as HTMLDetailsElement;
  }

  function summaryOf(header: HTMLElement): HTMLElement {
    return header.querySelector("[data-menu-toggle]") as unknown as HTMLElement;
  }

  function outsideButton(): HTMLButtonElement {
    return happyWindow.document.getElementById("outside-btn") as unknown as HTMLButtonElement;
  }

  function activeElement(): unknown {
    return happyWindow.document.activeElement;
  }

  function pressKey(key: string): void {
    happyWindow.document.dispatchEvent(
      new happyWindow.KeyboardEvent("keydown", { key, bubbles: true })
    );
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

  function mount(header: HTMLElement, mq = createFakeMediaQuery(false)): ReturnType<typeof createFakeMediaQuery> {
    cleanup = mountHeaderMenu(header, {
      document: happyWindow.document as unknown as Document,
      matchMedia: () => mq,
    });
    return mq;
  }

  beforeEach(() => {
    happyWindow = new Window();
  });

  afterEach(() => {
    cleanup?.();
    cleanup = undefined;
    happyWindow.close();
  });

  it("sin disclosure, resumen o panel no registra escuchas y la limpieza es segura", () => {
    const incomplete = [
        `<header data-site-header><details data-menu-disclosure><summary data-menu-toggle>Menú</summary></details></header>`,
        `<header data-site-header><details data-menu-disclosure></details><nav data-menu-panel></nav></header>`,
        `<header data-site-header><nav data-menu-panel></nav></header>`,
    ];
    for (const markup of incomplete) {
      happyWindow.document.body.innerHTML = markup;
      const header = happyWindow.document.querySelector("[data-site-header]") as unknown as HTMLElement;
      const mq = createFakeMediaQuery(false);
      const stop = mountHeaderMenu(header, {
        document: happyWindow.document as unknown as Document,
        matchMedia: () => mq,
      });
      expect(mq.listenerCount()).toBe(0);
      expect(() => stop()).not.toThrow();
    }
  });

  it("consulta la media query de escritorio y no abre el menú al montar", () => {
    const header = buildHeaderDOM();
    let queried = "";

    cleanup = mountHeaderMenu(header, {
      document: happyWindow.document as unknown as Document,
      matchMedia: (query) => {
        queried = query;
        return createFakeMediaQuery(false);
      },
    });

    expect(queried).toBe("(min-width: 768px)");
    expect(disclosureOf(header).open).toBe(false);
  });

  it("cierra con Escape y devuelve el foco al resumen solo cuando estaba abierto", () => {
    const header = buildHeaderDOM();
    const disclosure = disclosureOf(header);
    const summary = summaryOf(header);
    const outside = outsideButton();
    mount(header);

    // Escape con menú cerrado no mueve el foco ni abre nada
    outside.focus();
    pressKey("Escape");
    expect(activeElement()).toBe(outside);
    expect(disclosure.open).toBe(false);

    // Otra tecla con el menú abierto no cierra
    disclosure.open = true;
    outside.focus();
    pressKey("Enter");
    expect(disclosure.open).toBe(true);

    // Escape con el menú abierto cierra y devuelve el foco al resumen
    pressKey("Escape");
    expect(disclosure.open).toBe(false);
    expect(activeElement()).toBe(summary);
  });

  it("cierra al seleccionar un enlace sin devolver foco al resumen e ignora clics que no son enlaces", () => {
    const header = buildHeaderDOM();
    const disclosure = disclosureOf(header);
    const summary = summaryOf(header);
    const panel = header.querySelector("[data-menu-panel]") as unknown as HTMLElement;
    const link = header.querySelector('a[href="/laboratorios/"]') as unknown as HTMLAnchorElement;
    const outside = outsideButton();
    mount(header);

    disclosure.open = true;

    // Clic dentro del panel fuera de un enlace no cierra
    panel.click();
    expect(disclosure.open).toBe(true);

    // Clic en enlace cierra y no mueve el foco al resumen
    outside.focus();
    link.click();
    expect(disclosure.open).toBe(false);
    expect(activeElement()).not.toBe(summary);
  });

  it("cierra al pulsar fuera sin devolver foco e ignora eventos internos o sin nodo", () => {
    const header = buildHeaderDOM();
    const disclosure = disclosureOf(header);
    const panel = header.querySelector("[data-menu-panel]") as unknown as HTMLElement;
    const outside = outsideButton();
    mount(header);

    disclosure.open = true;

    // Evento dentro del header no cierra
    panel.dispatchEvent(new happyWindow.Event("pointerdown", { bubbles: true }) as unknown as Event);
    expect(disclosure.open).toBe(true);

    // Clic fuera cierra sin mover el foco al resumen
    outside.focus();
    outside.dispatchEvent(new happyWindow.Event("pointerdown", { bubbles: true }) as unknown as Event);
    expect(disclosure.open).toBe(false);
    expect(activeElement()).toBe(outside);
  });

  it("cierra al pasar a escritorio, no cierra al volver a móvil y libera las escuchas al desmontar", () => {
    const header = buildHeaderDOM();
    const disclosure = disclosureOf(header);
    const link = header.querySelector('a[href="/laboratorios/"]') as unknown as HTMLAnchorElement;
    const outside = outsideButton();
    const mq = mount(header);

    expect(mq.listenerCount()).toBe(1);

    disclosure.open = true;

    // En móvil no cierra por cambio de media
    mq.trigger(false);
    expect(disclosure.open).toBe(true);

    // En escritorio cierra el menú móvil sin devolver el foco al resumen
    outside.focus();
    mq.trigger(true);
    expect(disclosure.open).toBe(false);
    expect(activeElement()).toBe(outside);

    // Al volver a móvil permanece cerrado
    mq.trigger(false);
    expect(disclosure.open).toBe(false);

    // Desmontar elimina todas las escuchas
    disclosure.open = true;
    cleanup?.();
    cleanup = undefined;
    expect(mq.listenerCount()).toBe(0);

    outside.focus();
    pressKey("Escape");
    expect(disclosure.open).toBe(true);
    expect(activeElement()).toBe(outside);

    outside.dispatchEvent(new happyWindow.Event("pointerdown", { bubbles: true }) as unknown as Event);
    expect(disclosure.open).toBe(true);

    link.click();
    expect(disclosure.open).toBe(true);
  });
});
