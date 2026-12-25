import type { LocalizedText } from "./portfolio";

/** Textos fixos da área de jogos. Quem abre só os jogos não pode ver nada do currículo: nunca importar `./profile` aqui. */

/** O mapa que abre a galeria, reconhecido pelo título dado no painel. */
export const LEAD_WORLD = "Build a Bunker";

/** A prova logo na abertura: o mapa é dele, o jogo é do cliente. */
export const LEAD_PROOF: LocalizedText = {
  pt: "Fiz o mapa do Build a Bunker para um cliente americano. O jogo chegou depois a 3,6 milhões de visitas.",
  en: "I built the map of Build a Bunker for an American client. The game later reached 3.6 million visits.",
};

/** Os estilos de mapa, com um nome só em cada idioma. */
export const STYLE_NAMES = {
  studs: { pt: "Stud-Style", en: "Stud-Style" },
  semi: { pt: "Semi-Realismo", en: "Semi-Realism" },
  lowpoly: { pt: "Low Poly", en: "Low Poly" },
  realista: { pt: "Realismo", en: "Realism" },
};

/** As grafias de cada estilo no painel, sem espaço nem hífen. */
export const STYLE_SPELLINGS: Record<string, keyof typeof STYLE_NAMES | undefined> = {
  studstyle: "studs",
  semirealismo: "semi",
  semirealism: "semi",
  lowpoly: "lowpoly",
  lowpolystylized: "lowpoly",
  realismo: "realista",
  realism: "realista",
};

/** Nomes de mapa que o painel tem com a ordem das palavras trocada em inglês. */
export const ENGLISH_NAMES: Record<string, string> = { "Map practice": "Practice Map", "Lobby Hospital": "Hospital Lobby" };

/** Frases do painel que diminuem o trabalho ficam neutras ou somem, e as com erro de escrita saem certas. Se mudarem lá, vale o que estiver escrito no painel. */
export const NEUTRAL: Record<string, string | undefined> = {
  "Uma construção antiga minha que ficou aceitável...": "",
  "An old build of mine that turned out okay...": "",
  "Menu e tela de carregamento decentes.": "Menu e tela de carregamento.",
  "Decent menu and loading screen.": "Menu and loading screen.",
  "Organização básica de código": "",
  "Basic code organization": "",
  "Estruturação de sistemas simples": "",
  "Simple system structuring": "",
  "Boas práticas de legibilidade": "",
  "Readability and good practices": "",
  "Ex: Lobby.": "Ex.: lobby.",
  "Ex: Lobby + Fases.": "Ex.: lobby + fases.",
  "Ex: Cidades, lobby + muitas fases, etc.": "Ex.: cidades, lobby + muitas fases.",
  System: "Systems",
};

/** Fotos soltas do painel que repetem um mapa da galeria ou estão sem nome. Foto nova aparece normalmente. */
export const REPEATED_PHOTOS = [
  "1790030592034-3d76043d-d8de-4f69-87f1-f137a03dc961.png",
  "1790030647676-6526371e-f5df-41d1-8e62-5a64ef616d46.png",
  "1790030661508-80a603a2-b0cf-49b0-9a54-14ddbb8eefd2.webp",
  "1790030671242-1094d30b-2ae6-4043-8bd0-ff2d7cdfa5e0.png",
  "1790030682663-cc579ddc-9e8a-43ae-a669-a4b23935d3d0.webp",
];

/** O que o painel tem só em português. Se o texto mudar lá, vale o que estiver escrito no painel. */
export const ENGLISH: Record<string, string> = {
  "Ex.: lobby.": "E.g. a lobby.",
  "Ex.: lobby + fases.": "E.g. a lobby plus stages.",
  "Ex.: cidades, lobby + muitas fases.": "E.g. cities, or a lobby plus many stages.",
};
