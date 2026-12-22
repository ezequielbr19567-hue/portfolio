import type { Language, LocalizedText, MediaItem, PortfolioCard, PortfolioContent, RobloxGame } from "@/config/portfolio";
import { text } from "./i18n";
import { safeMediaUrl } from "./urls";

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

/** Imagem da construção cujo título contém `match`. */
export function featuredImage(content: PortfolioContent, match: string): string | undefined {
  const card = [...content.builderProjects, ...content.programmerProjects].find(
    (item) => text(item.title, "pt").includes(match) || text(item.title, "en").includes(match),
  );
  return safeMediaUrl(card?.image) || undefined;
}

/** Textos que o painel preenche sozinho em um item novo. */
const PLACEHOLDERS = new Set(["Descreva este projeto.", "Describe this project.", "Descreva sua contribuição.", "Describe your contribution.", "Descreva este pacote.", "Describe this package.", "Descrição", "Description", "Item incluso", "Included item"]);

/** Construções da mais recente para a mais antiga; depois, os sistemas que têm título. */
export function galleryItems(content: PortfolioContent): PortfolioCard[] {
  const systems = content.programmerProjects.filter((item) => (text(item.title, "pt") || text(item.title, "en")).trim());
  return [...[...content.builderProjects].reverse(), ...systems];
}

/** Vazio ou texto de preenchimento num idioma não esconde o que está escrito no outro. */
export function cleanDescription(value: LocalizedText, language: Language): string {
  const clean = (code: Language) => {
    const result = text(value, code).trim();
    return PLACEHOLDERS.has(result) ? "" : result;
  };
  return clean(language) || clean(language === "pt" ? "en" : "pt");
}

/** Item de pacote: a lista já desenha o marcador, então o digitado no painel sai. */
export function featureLabel(value: LocalizedText, language: Language): string {
  return cleanDescription(value, language).replace(/^[•◦▪‣·]+\s*/, "");
}

export function extraMedia(content: PortfolioContent): MediaItem[] {
  return content.media.filter((item) => Boolean(item.url?.trim()));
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
