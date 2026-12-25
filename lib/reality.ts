import type { Area } from "./areas";

export const REALITIES = ["ceu", "vazio"] as const;
export type Reality = (typeof REALITIES)[number];

export function parseReality(value: string | null | undefined): Reality {
  return REALITIES.includes(value as Reality) ? (value as Reality) : "ceu";
}

/** A noite vai das 19h às 6h, no relógio do aparelho. */
export const NIGHT_START = 19;
export const NIGHT_END = 6;

/** A hora do aparelho decide a realidade da página pessoal; nada mais a troca. */
export function realityForHour(hour: number): Reality {
  return hour >= NIGHT_START || hour < NIGHT_END ? "vazio" : "ceu";
}

/** A área de jogos fica no espaço: lá é sempre noite. */
export function realityFor(hour: number, area: Area): Reality {
  return area === "jogos" ? "vazio" : realityForHour(hour);
}
