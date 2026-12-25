/*
 * O site tem duas áreas: a pessoal (currículo) e a de jogos (clientes de mapas).
 * Quem vê a pessoal pode passar para os jogos; quem chega pelos jogos não encontra caminho para a pessoal.
 * Os jogos têm um endereço próprio, em que a área pessoal não existe. A variável GAMES_HOST troca esse endereço.
 */
export type Area = "pessoal" | "jogos";

/** Os dois endereços publicados. O dos mapas é outro projeto na Vercel, sem banco e sem senhas. */
const HOME_HOST = "ezequielbr-portfolio.vercel.app";
const MAPS_HOST = "port-ezequiel.vercel.app";
const DEFAULT_ORIGIN = `https://${HOME_HOST}`;
const GAMES = "/servicos";
/** Cai na página "não encontrada" dos jogos. */
const LOST = `${GAMES}/nao-existe`;

const listOf = (value: string | undefined) =>
  (value ?? "").split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);

// "mapas.exemplo.app.", com ponto no fim, e "mapas.exemplo.app:443" são o mesmo endereço.
const plainHost = (host: string | null) => (host ?? "").toLowerCase().replace(/:443$/, "").replace(/\.$/, "");

export function isGamesHost(host: string | null, gamesHost: string | undefined): boolean {
  const plain = plainHost(host);
  return Boolean(plain) && listOf(gamesHost).includes(plain);
}

/**
 * O endereço dos jogos que vale nesta visita: o da variável ou, nos dois endereços publicados, o de sempre.
 * `project` é o endereço principal do projeto na Vercel: no dos mapas, os endereços extras de cada versão também são só dos mapas.
 */
export function gamesHostFor(host: string | null, configured: string | undefined, project?: string): string | undefined {
  if (configured?.trim()) return configured.trim();
  if (project === MAPS_HOST) return plainHost(host) || MAPS_HOST;
  return [HOME_HOST, MAPS_HOST].includes(plainHost(host)) ? MAPS_HOST : undefined;
}

/** De onde um endereço sem banco busca o que é público (HOME_ORIGIN); nunca dele mesmo. */
export function sourceOrigin(host: string | null, configured: string | undefined, project?: string): string | null {
  const plain = plainHost(host);
  if (!configured?.trim()) return plain === MAPS_HOST || project === MAPS_HOST ? DEFAULT_ORIGIN : null;
  try {
    const { protocol, host: source, origin } = new URL(configured);
    return ["http:", "https:"].includes(protocol) && source !== plain ? origin : null;
  } catch {
    return null;
  }
}

export type Visit = {
  path: string;
  host: string | null;
  /** O que `gamesHostFor` devolve: um ou mais endereços, separados por vírgula. */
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
