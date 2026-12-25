/*
 * A viagem espacial entre a área pessoal e a de jogos: o tempo, a forma do rasgo e quais cliques viajam.
 * Só contas, sem tela: quem desenha é components/fenda3d/viagem.ts e quem conduz é components/fenda3d/Viagem.tsx.
 */

/** Duração de cada parte, em ms: a tela rasga, a dobra corre, a página nova aparece. */
export const OPEN = 480;
export const CRUISE = 1400;
export const ARRIVE = 860;
/** Se a página nova não vier até aqui, a navegação comum assume. */
export const LIMIT = 9000;

export type TripState = {
  phase: "abre" | "dobra" | "chega" | "fim";
  /** Quanto da parte atual já passou, de 0 a 1. */
  at: number;
  /** Velocidade, de 0 a 1. */
  speed: number;
};
export type Point = { x: number; y: number };

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => value * value * (3 - 2 * value);

/** Onde a viagem está `now` ms depois do clique. `ready`: quando a página nova ficou pronta; `skip`: quando a pessoa pediu para pular. */
export function tripAt(now: number, ready: number | null, skip: number | null): TripState {
  const arrival = ready === null ? Infinity : Math.max(ready, skip === null ? OPEN + CRUISE : Math.max(skip, OPEN));
  const speedUp = smooth(clamp01(now / (OPEN + CRUISE * 0.5)));
  if (now < OPEN) return { phase: "abre", at: now / OPEN, speed: speedUp };
  if (now < arrival) return { phase: "dobra", at: clamp01((now - OPEN) / CRUISE), speed: speedUp };
  const at = clamp01((now - arrival) / ARRIVE);
  const speed = smooth(clamp01(arrival / (OPEN + CRUISE * 0.5))) * (1 - smooth(at));
  return { phase: at < 1 ? "chega" : "fim", at, speed };
}

export type Click = { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented: boolean };
export type Trip = { to: string; /** 1 vai para os jogos, -1 volta. */ direction: 1 | -1 };

/** O destino, se este clique passa de uma área para a outra; nulo quando a navegação é comum. */
export function tripFor(click: Click, link: { href: string; target: string; download: boolean }, here: string): Trip | null {
  if (click.defaultPrevented || click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return null;
  if (link.download || (link.target && link.target !== "_self")) return null;
  try {
    const from = new URL(here), to = new URL(link.href);
    if (to.origin !== from.origin) return null;
    const route = `${from.pathname} ${to.pathname}`;
    if (route === "/ /servicos") return { to: `/servicos${to.hash}`, direction: 1 };
    if (route === "/servicos /") return { to: `/${to.hash}`, direction: -1 };
  } catch {
    // Endereço que não se lê não viaja.
  }
  return null;
}

/** Recorte dos cacos ao redor do rasgo: curto e comprido se alternam, sem dois iguais em sequência. */
const SHARDS = [1.22, 0.94, 1.12, 0.88, 1.3, 1, 1.16, 0.86, 1.24, 0.96, 1.08, 0.9, 1.28, 0.98, 1.14, 0.87, 1.2, 0.95, 1.1, 0.89, 1.26, 1, 1.18, 0.92];
const SHORTEST = Math.min(...SHARDS);
const px = (value: number) => `${Math.round(value * 10) / 10}px`;

/** Os cacos em volta de `at`: a fresta corre primeiro para os lados e só depois abre. Em 1 passa de todos os cantos da tela. */
function shards(at: Point, amount: number, width: number, height: number) {
  const reach = Math.hypot(Math.max(at.x, width - at.x), Math.max(at.y, height - at.y));
  // A linha reta entre dois cacos passa mais perto do centro que os próprios cacos.
  const full = (reach / SHORTEST / Math.cos(Math.PI / SHARDS.length)) * 1.12;
  const k = clamp01(amount);
  const wide = full * Math.pow(k, 0.8), tall = Math.max(1, full * Math.pow(k, 1.9));
  return SHARDS.map((shard, i) => {
    const angle = (i / SHARDS.length) * Math.PI * 2;
    return `${px(at.x + Math.cos(angle) * wide * shard)} ${px(at.y + Math.sin(angle) * tall * shard)}`;
  });
}

/** O rasgo que abre no lugar do clique, para `clip-path`. */
export function tear(at: Point, amount: number, width: number, height: number) {
  return `polygon(${shards(at, amount, width, height).join(", ")})`;
}

/** A tela inteira com um buraco em `at`, por onde a página nova aparece. */
export function hole(at: Point, amount: number, width: number, height: number) {
  const edge = [[0, 0], [width, 0], [width, height], [0, height], [0, 0]].map(([x, y]) => `${px(x)} ${px(y)}`);
  const mouth = shards(at, amount, width, height);
  // O recorte volta ao primeiro caco: ida e volta até o canto passam pela mesma linha e não deixam lasca.
  return `polygon(evenodd, ${[...edge, ...mouth, mouth[0]].join(", ")})`;
}
