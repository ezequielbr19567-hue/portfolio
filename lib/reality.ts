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

/** Preferência de movimento: a escolha salva vale mais que a do sistema. */
export function initialMotion(saved: string | null, reducedMotion: boolean): "on" | "off" {
  if (saved === "on" || saved === "off") return saved;
  return reducedMotion ? "off" : "on";
}
