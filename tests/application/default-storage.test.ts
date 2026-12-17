import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { createHomeProgress } from "../../src/learning/composition/home";
import { createQuizComposition } from "../../src/learning/composition/quiz";
import { createStaticComposition } from "../../src/learning/composition/static";
import { PROGRESS_KEY } from "../../src/learning/adapters/progress/browser-progress";

/**
 * Las composiciones del navegador usan window.localStorage cuando no reciben
 * almacenamiento explícito. Se sustituye window por un espía y se restaura al final.
 */
describe("Almacenamiento por defecto de las composiciones del navegador", () => {
  const globalRecord = globalThis as unknown as Record<string, unknown>;
  let originalWindow: PropertyDescriptor | undefined;
  let reads: string[];

  beforeEach(() => {
    reads = [];
    originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
    globalRecord.window = {
      localStorage: {
        getItem: (key: string): string | null => {
          reads.push(key);
          return null;
        },
        setItem: (): void => {},
      },
    };
  });

  afterEach(() => {
    if (originalWindow) {
      Object.defineProperty(globalThis, "window", originalWindow);
    } else {
      delete globalRecord.window;
    }
  });

  it("la portada lee el último resultado de window.localStorage sin inyección", () => {
    const index = createStaticComposition().homeIndex();

    expect(createHomeProgress(index).getLastResult()).toBeNull();
    expect(reads).toContain(PROGRESS_KEY);
  });

  it("el examen usa window.localStorage por defecto para su progreso", () => {
    const { ops } = createQuizComposition();

    expect(ops.startDiagnostic().kind).toBe("ready");
    expect(reads).toContain(PROGRESS_KEY);
  });
});
