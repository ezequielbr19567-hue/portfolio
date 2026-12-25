import type { LocalizedText } from "./portfolio";

/** Textos fixos da área de jogos. Quem abre só os jogos não pode ver nada do currículo: nunca importar `./profile` aqui. */

/** O mapa que abre a galeria, reconhecido pelo título dado no painel. */
export const LEAD_WORLD = "Build a Bunker";

/** A prova logo na abertura: o mapa é dele, o jogo é do cliente. */
export const LEAD_PROOF: LocalizedText = {
  pt: "Fiz o mapa do Build a Bunker para um cliente americano. O jogo chegou depois a 3,6 milhões de visitas.",
  en: "I built the map of Build a Bunker for an American client. The game later reached 3.6 million visits.",
};

/** Níveis dos mapas em inglês, pelo nome em português: o painel deixa alguns em branco e outros com palavras diferentes. */
export const LEVELS: Record<string, string> = { Básico: "Basic", Intermediário: "Intermediate", Avançado: "Advanced" };

/** O que o painel tem só em português. Se o texto mudar lá, vale o que estiver escrito no painel. */
export const ENGLISH: Record<string, string> = {
  "Ex: Lobby.": "E.g. a lobby.",
  "Ex: Lobby + Fases.": "E.g. a lobby plus stages.",
  "Ex: Cidades, lobby + muitas fases, etc.": "E.g. cities, or a lobby plus many stages.",
};
