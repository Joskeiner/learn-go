import { describe, expect, it } from "bun:test";
import { createWindow, happyEvent } from "../helpers/dom";
import {
  SCROLL_ENTER_PX,
  SCROLL_EXIT_PX,
  createHeaderScrollState,
  mountHeaderScroll,
  nextHeaderScrollState,
  type ScrollEnvironment,
} from "../../src/ui/header-scroll";

describe("P06 · Estado puro del vidrio por desplazamiento", () => {
  it("los umbrales son 16 px de entrada y 4 px de salida", () => {
    expect(SCROLL_ENTER_PX).toBe(16);
    expect(SCROLL_EXIT_PX).toBe(4);
  });

  it("bajar más de 16 px activa el estado desplazado", () => {
    const rest = createHeaderScrollState();
    expect(rest.scrolled).toBe(false);
    expect(nextHeaderScrollState(rest, 17).scrolled).toBe(true);
    expect(nextHeaderScrollState(rest, 16).scrolled).toBe(false);
  });

  it("volver a 4 px o menos recupera el estado inicial", () => {
    const scrolled = createHeaderScrollState(true);
    expect(nextHeaderScrollState(scrolled, 4).scrolled).toBe(false);
    expect(nextHeaderScrollState(scrolled, 0).scrolled).toBe(false);
    expect(nextHeaderScrollState(scrolled, 5).scrolled).toBe(true);
  });

  it("entre umbrales conserva el estado previo (histéresis sin parpadeo)", () => {
    const rest = createHeaderScrollState(false);
    const scrolled = createHeaderScrollState(true);
    for (const y of [5, 8, 12, 16]) {
      expect(nextHeaderScrollState(rest, y)).toBe(rest);
      expect(nextHeaderScrollState(scrolled, y)).toBe(scrolled);
    }
  });

  it("permite iniciar desplazado (recarga con scroll)", () => {
    expect(createHeaderScrollState(true).scrolled).toBe(true);
  });
});

interface FakeWindow {
  scrollY: number;
  listeners: Map<string, Set<(event?: unknown) => void>>;
  addEventListener(
    type: string,
    listener: (event?: unknown) => void,
    options?: { passive?: boolean }
  ): void;
  removeEventListener(type: string, listener: (event?: unknown) => void): void;
  emit(type: string, event?: unknown): void;
  passiveFlags: (boolean | undefined)[];
}

function fakeWindow(initialY = 0): FakeWindow {
  const win: FakeWindow = {
    scrollY: initialY,
    listeners: new Map(),
    passiveFlags: [],
    addEventListener(type, listener, options) {
      if (type === "scroll") win.passiveFlags.push(options?.passive);
      if (!win.listeners.has(type)) win.listeners.set(type, new Set());
      win.listeners.get(type)!.add(listener);
    },
    removeEventListener(type, listener) {
      win.listeners.get(type)?.delete(listener);
    },
    emit(type, event) {
      for (const listener of win.listeners.get(type) ?? []) listener(event);
    },
  };
  return win;
}

function buildHeader(): { window: Window; root: HTMLElement } {
  const window = createWindow();
  const root = window.document.createElement("header");
  window.document.body.appendChild(root);
  return { window, root };
}

describe("P06 · Controlador DOM del desplazamiento (mountHeaderScroll)", () => {
  it("al montar exactamente a 16 px conserva el estado sin desplazar", () => {
    const { root } = buildHeader();
    const env = fakeWindow(16);
    const cleanup = mountHeaderScroll(root, env as unknown as ScrollEnvironment);
    expect(root.getAttribute("data-scrolled")).toBe("false");
    cleanup();
  });

  it("restaura el atributo si se elimina aunque no cambie el desplazamiento", () => {
    const { root } = buildHeader();
    const env = fakeWindow(0);
    const cleanup = mountHeaderScroll(root, env as unknown as ScrollEnvironment);
    delete root.dataset.scrolled;
    env.emit("scroll");
    expect(root.getAttribute("data-scrolled")).toBe("false");
    cleanup();
  });
  it("sincroniza el estado inicial al montar (recarga desplazada)", () => {
    const { root } = buildHeader();
    const env = fakeWindow(40);
    const cleanup = mountHeaderScroll(root, env as unknown as ScrollEnvironment);
    expect(root.dataset.scrolled).toBe("true");
    cleanup();
  });

  it("en exactamente 16 px al montar el estado sigue sin desplazar", () => {
    const { root } = buildHeader();
    const env = fakeWindow(16);
    const cleanup = mountHeaderScroll(root, env as unknown as ScrollEnvironment);
    expect(root.dataset.scrolled).toBe("false");
    cleanup();
  });

  it("al bajar más de 16 px marca data-scrolled y al volver a 4 lo quita", () => {
    const { root } = buildHeader();
    const env = fakeWindow(0);
    const cleanup = mountHeaderScroll(root, env as unknown as ScrollEnvironment);
    expect(root.dataset.scrolled).toBe("false");

    env.scrollY = 30;
    env.emit("scroll");
    expect(root.dataset.scrolled).toBe("true");

    env.scrollY = 10; // zona intermedia: conserva
    env.emit("scroll");
    expect(root.dataset.scrolled).toBe("true");

    env.scrollY = 3;
    env.emit("scroll");
    expect(root.dataset.scrolled).toBe("false");
    cleanup();
  });

  it("usa escucha pasiva y pageshow para recuperar desde el historial", () => {
    const { root } = buildHeader();
    const env = fakeWindow(0);
    const cleanup = mountHeaderScroll(root, env as unknown as ScrollEnvironment);
    expect(env.passiveFlags).toEqual([true]);
    expect(env.listeners.has("pageshow")).toBe(true);

    // Simular restauración bfcache con la página ya desplazada.
    env.scrollY = 200;
    env.emit("pageshow", { persisted: true });
    expect(root.dataset.scrolled).toBe("true");
    cleanup();
  });

  it("no reescribe el atributo si el estado no cambia", () => {
    const { root } = buildHeader();
    const env = fakeWindow(0);
    const cleanup = mountHeaderScroll(root, env as unknown as ScrollEnvironment);
    let writes = 0;
    const originalSetAttribute = root.setAttribute.bind(root);
    root.setAttribute = (name: string, value: string) => {
      if (name === "data-scrolled") writes++;
      originalSetAttribute(name, value);
    };
    env.scrollY = 10;
    env.emit("scroll");
    env.scrollY = 12;
    env.emit("scroll");
    expect(writes).toBe(0);
    env.scrollY = 20;
    env.emit("scroll");
    expect(writes).toBe(1);
    env.scrollY = 30;
    env.emit("scroll");
    expect(writes).toBe(1);
    cleanup();
  });

  it("la limpieza retira las escuchas", () => {
    const { root } = buildHeader();
    const env = fakeWindow(0);
    const cleanup = mountHeaderScroll(root, env as unknown as ScrollEnvironment);
    cleanup();
    expect(env.listeners.get("scroll")?.size ?? 0).toBe(0);
    expect(env.listeners.get("pageshow")?.size ?? 0).toBe(0);
    env.scrollY = 100;
    env.emit("scroll");
    expect(root.dataset.scrolled).toBe("false");
  });
});
