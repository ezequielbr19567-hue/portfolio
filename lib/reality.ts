export const REALITIES = ["ceu", "vazio", "planta"] as const;
export type Reality = (typeof REALITIES)[number];

export function parseReality(value: string | null | undefined): Reality {
  return REALITIES.includes(value as Reality) ? (value as Reality) : "ceu";
}
