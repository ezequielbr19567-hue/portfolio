import type { PortfolioContent } from "@/config/portfolio";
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
