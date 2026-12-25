import { readFile } from "node:fs/promises";
import { getPublicPortfolioContent } from "./contentStore";
import { isPortfolioContent } from "./contentValidation";
import type { Fetcher } from "./pageContent";
import { bridgedContent } from "./ponte";
import { getAdminClient } from "./supabaseAdmin";

/** Sem banco configurado, testes e prévia local podem ler o conteúdo de um arquivo, e o endereço dos mapas lê o do site principal. */
export function pageFetcher(host: string | null = null): Fetcher {
  const fixture = process.env.PORTFOLIO_FIXTURE_FILE;
  if (fixture && !getAdminClient()) {
    return async () => {
      const content: unknown = JSON.parse(await readFile(fixture, "utf8"));
      if (!isPortfolioContent(content)) throw new Error("Invalid fixture content");
      return { content, source: "saved" as const };
    };
  }
  return bridgedContent(host) ?? getPublicPortfolioContent;
}
