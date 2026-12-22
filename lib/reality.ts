export const REALITIES = ["ceu", "vazio", "planta"] as const;
export type Reality = (typeof REALITIES)[number];

export function parseReality(value: string | null | undefined): Reality {
  return REALITIES.includes(value as Reality) ? (value as Reality) : "ceu";
}

/** Arraste da fenda: passa de 60% e troca entre Céu e Vazio; a Planta não arrasta. */
export function dragResult(current: Reality, fraction: number): Reality {
  if (current === "planta" || fraction <= 0.6) return current;
  return current === "ceu" ? "vazio" : "ceu";
}

/** A noite vai das 19h às 6h, no relógio do aparelho. */
export const NIGHT_START = 19;
export const NIGHT_END = 6;

/** Realidade automática da hora. A Planta só entra por escolha. */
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

/** Escolha da pessoa, com o instante em que ela vence: "planta.1766441940000". */
export const PICK_COOKIE = "reality-pick";

export function pickValue(reality: Reality, until: number) {
  return `${reality}.${until}`;
}

export function parsePick(value: string | undefined, now: number): Reality | null {
  const match = /^(ceu|vazio|planta)\.(\d+)$/.exec(value ?? "");
  return match && Number(match[2]) > now ? (match[1] as Reality) : null;
}
