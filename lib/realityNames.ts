import type { Reality } from "./reality";

export const REALITY_NAMES: Record<Reality, { pt: string; en: string }> = {
  ceu: { pt: "Céu", en: "Sky" },
  vazio: { pt: "Vazio", en: "Void" },
  planta: { pt: "Planta", en: "Blueprint" },
};

export const SCENE_DESCRIPTIONS: Record<Reality, { pt: string; en: string }> = {
  ceu: { pt: "Ilha flutuante com construções, sob um céu claro", en: "Floating island with buildings under a bright sky" },
  vazio: { pt: "A mesma ilha, rachada, no escuro do Vazio", en: "The same island, cracked, in the dark Void" },
  planta: { pt: "Planta técnica da ilha, em linhas e cotas", en: "Blueprint of the island, in lines and dimensions" },
};
