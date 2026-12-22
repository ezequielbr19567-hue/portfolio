import type { PortfolioCard } from "./portfolio";

/** Construções fixas no código: abrem a galeria de /servicos, antes das que o painel salva. */
export const FIXED_WORLDS: PortfolioCard[] = [
  {
    title: { pt: "Ilha para um cliente (2024)", en: "Island for a client (2024)" },
    description: { pt: "Feita em dois dias.", en: "Built in two days." },
    image: "/art/projetos/ilha-2024.webp",
    tags: [],
  },
  {
    title: { pt: "Salão com escadaria", en: "Hall with a staircase" },
    description: { pt: "Parte do meu jogo.", en: "Part of my own game." },
    image: "/art/projetos/salao.webp",
    tags: [],
  },
];
