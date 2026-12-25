import type { Reality } from "./reality";

/** Conversa entre Zefim (voo), Risco e som, em `window`. Quem dispara e quem ouve está no plano do refinamento. */
export const EVENTS = {
  reality: "fenda:reality",
  voo: "fenda:voo",
  pirueta: "fenda:pirueta",
  /** No máximo 4 por segundo. */
  rapido: "fenda:rapido",
  /** O Risco atirou um caco no Zefim, que tem `ms` para se preparar. */
  caco: "fenda:caco",
  /** O Zefim largou a cena antes de o caco chegar. */
  desiste: "fenda:desiste",
  /** O instante da cabeçada no caco. No máximo 1 a cada 30 s. */
  corta: "fenda:corta",
  tinido: "fenda:tinido",
  risada: "fenda:risada",
  estrela: "fenda:estrela",
  /** Começou a viagem entre as áreas: 1 vai para os jogos, -1 volta. */
  viagem: "fenda:viagem",
} as const;

export type FlightState = "home" | "loose" | "follow" | "perch" | "sleep" | "return";

export type EventDetails = {
  "fenda:reality": Reality;
  "fenda:voo": { state: FlightState };
  "fenda:pirueta": undefined;
  /** speed de 0 a 1. */
  "fenda:rapido": { speed: number };
  /** Onde e em quanto tempo o caco chega, em px da tela. */
  "fenda:caco": { x: number; y: number; ms: number };
  "fenda:desiste": undefined;
  "fenda:corta": undefined;
  "fenda:tinido": undefined;
  "fenda:risada": undefined;
  "fenda:estrela": { index: number };
  "fenda:viagem": { direction: 1 | -1 };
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

/** Onde o Zefim está parado, em px da tela, para quem quer brincar com ele. */
export type ZefimSpot = { x: number; y: number; size: number; /** Descansado: aceita brincadeira que ninguém pediu. */ calm: boolean };

let zefim: () => ZefimSpot | null = () => null;
/** Nulo quando ele dorme, viaja, está em casa ou a pessoa está ocupada. */
export const zefimSpot = () => zefim();
/** O voo publica a posição dele; devolve a função que a retira. */
export function shareZefim(read: () => ZefimSpot | null) {
  zefim = read;
  return () => {
    if (zefim === read) zefim = () => null;
  };
}
