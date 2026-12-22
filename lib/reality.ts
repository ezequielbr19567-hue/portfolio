export const REALITIES = ["ceu", "vazio"] as const;
export type Reality = (typeof REALITIES)[number];

export function parseReality(value: string | null | undefined): Reality {
  return REALITIES.includes(value as Reality) ? (value as Reality) : "ceu";
}

/** A noite vai das 19h às 6h, no relógio do aparelho. */
export const NIGHT_START = 19;
export const NIGHT_END = 6;

/** A hora do aparelho decide a realidade; nada mais a troca. */
export function realityForHour(hour: number): Reality {
  return hour >= NIGHT_START || hour < NIGHT_END ? "vazio" : "ceu";
}

/** Próxima virada: 6h ou 19h, o que vier primeiro. */
export function nextTurn(now: Date): Date {
  const turn = new Date(now);
  const hour = now.getHours();
  if (hour >= NIGHT_START) turn.setDate(turn.getDate() + 1);
  turn.setHours(hour >= NIGHT_END && hour < NIGHT_START ? NIGHT_START : NIGHT_END, 0, 0, 0);
  return turn;
}
