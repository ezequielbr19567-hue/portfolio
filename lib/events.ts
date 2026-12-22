import type { Reality } from "./reality";

/** Conversa entre Zefim (voo), Risco e som, em `window`. Quem dispara e quem ouve está no plano do refinamento. */
export const EVENTS = {
  reality: "fenda:reality",
  voo: "fenda:voo",
  pirueta: "fenda:pirueta",
  /** No máximo 4 por segundo. */
  rapido: "fenda:rapido",
  /** No máximo 1 a cada 30 s. */
  corta: "fenda:corta",
  tinido: "fenda:tinido",
  risada: "fenda:risada",
  estrela: "fenda:estrela",
} as const;

export type FlightState = "home" | "loose" | "follow" | "perch" | "sleep" | "return";

export type EventDetails = {
  "fenda:reality": Reality;
  "fenda:voo": { state: FlightState };
  "fenda:pirueta": undefined;
  /** speed de 0 a 1. */
  "fenda:rapido": { speed: number };
  "fenda:corta": undefined;
  "fenda:tinido": undefined;
  "fenda:risada": undefined;
  "fenda:estrela": { index: number };
};
export type EventName = keyof EventDetails;

export function emit<K extends EventName>(name: K, ...[detail]: EventDetails[K] extends undefined ? [] : [detail: EventDetails[K]]) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

/** Escuta com o tipo certo; devolve a função que desliga. */
export function listen<K extends EventName>(name: K, run: (detail: EventDetails[K]) => void): () => void {
  const handler = (event: Event) => run((event as CustomEvent<EventDetails[K]>).detail);
  window.addEventListener(name, handler);
  return () => window.removeEventListener(name, handler);
}
