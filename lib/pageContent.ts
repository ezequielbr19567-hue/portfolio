import type { Language, LocalizedText, MediaItem, PortfolioCard, PortfolioContent, RobloxGame } from "@/config/portfolio";
import { ENGLISH, ENGLISH_NAMES, LEAD_WORLD, NEUTRAL, REPEATED_PHOTOS, STYLE_NAMES, STYLE_SPELLINGS } from "@/config/games";
import { text } from "./i18n";

export type PageContent = { status: "ok"; content: PortfolioContent } | { status: "unavailable" };
export type Fetcher = () => Promise<{ content: PortfolioContent; source: "saved" | "default" }>;

/** Conteúdo para a página pública: nunca devolve o exemplo e não espera o banco além do limite. */
export async function loadPageContent(fetcher: Fetcher, timeoutMs = 2000): Promise<PageContent> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      fetcher(),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
    return result && result.source === "saved" ? { status: "ok", content: result.content } : { status: "unavailable" };
  } catch (error) {
    console.error(error);
    return { status: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}

/** Textos que o painel preenche sozinho em um item novo. */
const PLACEHOLDERS = new Set(["Descreva este projeto.", "Describe this project.", "Descreva sua contribuição.", "Describe your contribution.", "Descreva este pacote.", "Describe this package.", "Descrição", "Description", "Item incluso", "Included item"]);

/** O mapa com mais visitas abre a galeria. */
export const isLeadWorld = (item: Pick<PortfolioCard, "title">): boolean =>
  [text(item.title, "pt"), text(item.title, "en")].some((title) => title.includes(LEAD_WORLD));

const ROLES = new Set(["build", "builder", "script", "programação", "programming"]);
const LEVELS = new Set(["básico", "intermediário", "avançado"]);
/** Marcador que o painel guarda no começo do texto. */
const BULLET = /^[•◦▪‣·]+\s*/;

/** O destaque do mapa; a função dele, igual em todos, não é destaque. */
export function cardHighlight(value: LocalizedText | undefined, language: Language): string {
  if (!value || (["pt", "en"] as const).some((code) => ROLES.has(text(value, code).trim().toLowerCase()))) return "";
  return text(value, language).trim();
}

/** O mapa com mais visitas, as outras construções da mais recente para a mais antiga e, no fim, os sistemas que têm título. */
export function galleryItems(content: PortfolioContent): PortfolioCard[] {
  const systems = content.programmerProjects.filter((item) => (text(item.title, "pt") || text(item.title, "en")).trim());
  const worlds = [...content.builderProjects].reverse();
  return [...worlds.filter(isLeadWorld), ...worlds.filter((item) => !isLeadWorld(item)), ...systems];
}

/** "Stud Style" e "Semi-Realism" saem com o nome que a lista de preços usa. */
function styleName(label: string, language: Language): string | undefined {
  const style = STYLE_SPELLINGS[label.toLowerCase().replace(/[\s-]+/g, "")];
  return style && STYLE_NAMES[style][language];
}

/** Vazio ou texto de preenchimento num idioma não esconde o que está escrito no outro. */
export function cleanDescription(value: LocalizedText, language: Language): string {
  const clean = (code: Language) => {
    const result = text(value, code).trim();
    const bare = result.replace(BULLET, "");
    return PLACEHOLDERS.has(result) ? "" : (NEUTRAL[bare] ?? styleName(bare, language) ?? result);
  };
  if (language === "pt") return clean("pt") || clean("en");
  const pt = clean("pt");
  return clean("en") || ENGLISH[pt] || pt;
}

/** As etiquetas do cartão, menos o nível: quem procura um mapa escolhe pela foto. */
export function cardTags(tags: LocalizedText[] | undefined, language: Language): string[] {
  return (tags ?? [])
    .filter((tag) => !LEVELS.has(text(tag, "pt").trim().toLowerCase()))
    .map((tag) => text(tag, language).trim())
    .filter(Boolean);
}

/** Título e preço sem o ponto final digitado no painel. */
export const plainTitle = (value: string): string => value.trim().replace(/[.\s]+$/, "");

/** O preço que a pessoa lê, que é também o que entra na estimativa: "10000 Robux" sai como "10.000 Robux". */
export const priceLabel = (value: LocalizedText, language: Language): string =>
  plainTitle(cleanDescription(value, language)).replace(/\d{4,}/g, (digits) => Number(digits).toLocaleString(language === "pt" ? "pt-BR" : "en-US"));

/** Item de pacote: a lista já desenha o marcador, então o digitado no painel sai. */
export function featureLabel(value: LocalizedText, language: Language): string {
  return cleanDescription(value, language).replace(BULLET, "");
}

export function extraMedia(content: PortfolioContent): MediaItem[] {
  return content.media.filter((item) => item.url?.trim() && !REPEATED_PHOTOS.some((name) => item.url.endsWith(name)));
}

export function visibleGames(content: PortfolioContent): RobloxGame[] {
  return content.games.filter((game) =>
    Boolean(
      game.universeId?.trim() ||
        (game.url && game.url !== "#") ||
        game.image?.trim() ||
        (typeof game.manualVisits === "number" && game.manualVisits > 0),
    ),
  );
}

/** O painel guarda "Nome — 31/07/2025" num campo só: aqui o nome e a data se separam. */
export function worldName(title: string, language: Language): { name: string; date: string } {
  const year = /^\s*(20\d{2})\s*$/.exec(title);
  if (year) return { name: language === "pt" ? `Construção de ${year[1]}` : `${year[1]} build`, date: "" };
  const known = (name: string) => (language === "en" && ENGLISH_NAMES[name]) || name;
  const [, name, day, month, full] = /^(.*?)\s*[—–]\s*(\d{2})\/(\d{2})\/(\d{4})\s*$/.exec(title) ?? [];
  const date = new Date(Date.UTC(Number(full), Number(month) - 1, Number(day)));
  if (!name || date.getUTCMonth() !== Number(month) - 1) return { name: known(title), date: "" };
  return { name: known(name), date: new Intl.DateTimeFormat(language === "pt" ? "pt-BR" : "en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(date) };
}

/** A data costuma estar só no título em português; vale para as duas línguas. */
export const worldDate = (title: LocalizedText, language: Language): string =>
  worldName(text(title, language), language).date || worldName(text(title, language === "pt" ? "en" : "pt"), language).date;
