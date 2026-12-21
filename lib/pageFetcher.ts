import { readFile } from "node:fs/promises";
import { getPublicPortfolioContent } from "./contentStore";
import { isPortfolioContent } from "./contentValidation";
import type { Fetcher } from "./pageContent";
import { getAdminClient } from "./supabaseAdmin";

/** Sem banco configurado, testes e prévia local podem ler o conteúdo de um arquivo. */
export function pageFetcher(): Fetcher {
  const fixture = process.env.PORTFOLIO_FIXTURE_FILE;
  if (fixture && !getAdminClient()) {
    return async () => {
      const content: unknown = JSON.parse(await readFile(fixture, "utf8"));
      if (!isPortfolioContent(content)) throw new Error("Invalid fixture content");
      return { content, source: "saved" as const };
    };
  }
  return getPublicPortfolioContent;
}
