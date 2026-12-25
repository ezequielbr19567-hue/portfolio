/*
 * O site tem duas áreas: a pessoal (currículo) e a de jogos (clientes de mapas).
 * Quem vê a pessoal pode passar para os jogos; quem chega pelos jogos não encontra caminho para a pessoal.
 * Com a variável GAMES_HOST, os jogos ganham um endereço próprio, em que a área pessoal não existe.
 */
export type Area = "pessoal" | "jogos";

const DEFAULT_ORIGIN = "https://ezequielbr-portfolio.vercel.app";
const GAMES = "/servicos";
/** Cai na página "não encontrada" dos jogos. */
const LOST = `${GAMES}/nao-existe`;

const listOf = (value: string | undefined) =>
  (value ?? "").split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);

export function isGamesHost(host: string | null, gamesHost: string | undefined): boolean {
  // "mapas.exemplo.app.", com ponto no fim, e "mapas.exemplo.app:443" são o mesmo endereço.
  const plain = (host ?? "").toLowerCase().replace(/:443$/, "").replace(/\.$/, "");
  return Boolean(plain) && listOf(gamesHost).includes(plain);
}

export type Visit = {
  path: string;
  host: string | null;
  /** Valor de GAMES_HOST: um ou mais endereços, separados por vírgula. */
  gamesHost: string | undefined;
  /** Cabeçalhos Sec-Fetch-Site e Referer: dizem se a pessoa veio de dentro do site. */
  fetchSite: string | null;
  referer: string | null;
};
export type Route = { type: "next" } | { type: "rewrite"; path: string } | { type: "redirect"; url: string };

const NEXT: Route = { type: "next" };
const isUnder = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

function cameFromInside({ host, fetchSite, referer }: Visit) {
  if (fetchSite) return fetchSite === "same-origin";
  try {
    return Boolean(referer) && new URL(referer!).host === host;
  } catch {
    return false;
  }
}

/** O que fazer com a visita a uma página: seguir, mostrar outra sem trocar o endereço, ou mandar para outro endereço. */
export function routeVisit(visit: Visit): Route {
  const { path, host, gamesHost } = visit;
  if (isGamesHost(host, gamesHost)) {
    if (path === "/") return { type: "rewrite", path: GAMES };
    if (path === GAMES) return { type: "redirect", url: "/" };
    const allowed = path.startsWith(`${GAMES}/`) || (isUnder(path, "/api") && !isUnder(path, "/api/admin"));
    return allowed ? NEXT : { type: "rewrite", path: LOST };
  }
  const [home] = listOf(gamesHost);
  // Link direto para os jogos: a pessoa segue para o endereço em que só eles existem.
  if (home && path === GAMES && !cameFromInside(visit)) return { type: "redirect", url: `https://${home}/` };
  return NEXT;
}

/** Endereço base das prévias de compartilhamento: o mesmo por onde a pessoa entrou. */
export function originFor(host: string | null): string {
  if (!host || !/^[a-z0-9-]+(\.[a-z0-9-]+)*(:\d{1,5})?$/i.test(host)) return DEFAULT_ORIGIN;
  return `${/^((.+\.)?localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https"}://${host}`;
}
