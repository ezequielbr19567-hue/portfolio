// Escolhas da maquete: tema, tamanho e estilo de cada pacote. As cenas ficam em ./maquete.
export type Kind = "bunker" | "cidade" | "ilha" | "mundo" | "arena";
export type Size = "p" | "m" | "g";
export type Style = "studs" | "lowpoly" | "semi" | "realista";

export function styleFor(feature: string): Style | null {
  if (/stud/i.test(feature)) return "studs";
  if (/semi/i.test(feature)) return "semi";
  if (/low/i.test(feature)) return "lowpoly";
  if (/real/i.test(feature)) return "realista";
  return null;
}

/** Que maquete representa o pacote na posição `index`. */
export function planFor(index: number): { kind: Kind; size: Size; seed: number } {
  const kinds: Kind[] = ["ilha", "cidade", "mundo", "bunker"];
  const sizes: Size[] = ["p", "m", "g", "m"];
  return { kind: kinds[index % 4], size: sizes[index % 4], seed: 11 + index * 7 };
}
