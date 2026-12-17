/**
 * Utilidades de pruebas DOM: happy-dom expuesto con los tipos DOM globales
 * para que el typecheck estricto del proyecto no mezcle dos jerarquías.
 */
import { Window as HappyWindow } from "happy-dom";

export function createWindow(): Window {
  return new HappyWindow() as unknown as Window;
}

export function happyEvent(view: Window, type: string): Event {
  const HappyEvent = (view as unknown as HappyWindow).Event;
  return new HappyEvent(type, { bubbles: true }) as unknown as Event;
}

export function closeWindow(view: Window): void {
  void (view as unknown as HappyWindow).happyDOM.close();
}
