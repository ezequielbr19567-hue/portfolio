import type { FlightState } from "./events";

/** Regras do voo do Zefim, sem DOM nem three.js. Medidas em px da tela, tempos em ms (dt em segundos). */
export type Point = { x: number; y: number };
export type View = { width: number; height: number };
/** O que ele não pode tapar: texto, foto, campo, botão. */
export type Box = { left: number; top: number; right: number; bottom: number };
/** Beirada de cima de um cartão, onde ele pousa. As duas pontas podem ter alturas diferentes: há cartões tortos. */
export type Ledge = { left: number; right: number; leftY: number; rightY: number };
/** Como a casa (a ilha ou o quadro de /servicos) aparece agora; y e size são os do Zefim na órbita. */
export type HomeView = { ratio: number; top: number; y: number; size: number };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/* ---------- casa ---------- */

/** Solta-se quando mais da metade da casa saiu por cima, ou antes de ele próprio sumir pelo alto. */
export function leavesHome(home: HomeView | null) {
  return !!home && home.top < 0 && (home.ratio < 0.5 || home.y < home.size * 0.3);
}

export function entersHome(home: HomeView | null) {
  return !!home && home.ratio >= 0.6 && home.y > home.size * 0.48;
}

/* ---------- estados ---------- */

export const SLACK_AFTER = 800;
export const SLEEP_AFTER = 7000;
export const SLEEP_AFTER_TOUCH = 5000;

export type FlightInput = {
  home: HomeView | null;
  /** Toque: sem ponteiro para acompanhar. */
  edge: boolean;
  /** Tempo desde o último gesto. */
  idle: number;
  typing: boolean;
  /** O Zefim pousado do contato está à vista. */
  nest: boolean;
  /** Terminou o trajeto de saída, volta ou pouso. */
  arrived: boolean;
  /** No toque, a página ainda corre. */
  running: boolean;
  /** O ponteiro está por perto: mexê-lo não tira ninguém do pouso. */
  near: boolean;
  /** A vaga onde ele pousou foi embora com a rolagem ou foi invadida. */
  pushed: boolean;
};

export function nextState(state: FlightState, now: FlightInput): FlightState {
  if (state === "home") return leavesHome(now.home) ? "loose" : "home";
  if (state === "return") return leavesHome(now.home) ? "loose" : now.arrived ? "home" : "return";
  if (entersHome(now.home)) return "return";
  if (state === "loose" && !now.arrived) return "loose";
  const down = state === "perch" || state === "sleep";
  const lifted: FlightState = now.edge ? "loose" : "follow";
  if (down && now.pushed && !now.nest) return lifted;
  // Só dorme pousado: quem volta para a aba depois de muito tempo o vê pousar antes.
  const settled = state === "sleep" || (state === "perch" && now.arrived);
  // Quem preenche um campo não quer companhia se mexendo: ele pousa e dorme até a pessoa terminar.
  if (now.typing) return settled ? "sleep" : "perch";
  if (settled && now.idle >= (now.edge ? SLEEP_AFTER_TOUCH : SLEEP_AFTER)) return "sleep";
  if (now.nest) return "perch";
  if (now.edge) return now.running ? "loose" : "perch";
  if (down && now.near) return "perch";
  return now.idle >= SLACK_AFTER ? "perch" : "follow";
}

/* ---------- mola ---------- */

export type Body = Point & { vx: number; vy: number };
export type Spring = { pull: number; damp: number; max: number };
/** De vaga em vaga: chega em menos de 0,7 s, de qualquer canto da tela. */
export const GLIDE: Spring = { pull: 74, damp: 16.4, max: 2800 };
export const DIVE: Spring = { pull: 190, damp: 25, max: 3400 };


export function spring(body: Body, target: Point, dt: number, { pull, damp, max }: Spring) {
  const steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps;
  for (let i = 0; i < steps; i++) {
    body.vx += ((target.x - body.x) * pull - body.vx * damp) * h;
    body.vy += ((target.y - body.y) * pull - body.vy * damp) * h;
    const speed = Math.hypot(body.vx, body.vy);
    if (speed > max) {
      body.vx *= max / speed;
      body.vy *= max / speed;
    }
    body.x += body.vx * h;
    body.y += body.vy * h;
  }
}

/* ---------- vagas ---------- */

/** Larguras dele, da vaga grande à apertada. */
export const SIZES = { wide: [300, 240, 190], small: [170, 140, 120, 100] } as const;
/** Largura de quem só espia: com a cabeça inteira à mostra, cabe em margem estreita. */
const PEEPER = 100;
/** Do centro do Zefim até as patas, em larguras dele. */
export const FEET = 0.23;
/** Ponteiro mais longe que isto: hora de procurar uma vaga mais perto dele. */
export const FAR = 420;
/** Altura de onde ele desce freando até a beirada. */
export const LIFT = 26;
/** Só volta a crescer depois deste tempo quieto. */
export const GROW_AFTER = 1500;
/** Respiro entre ele e o que está escrito. */
const GAP = 6;

/** Ele inteiro, para os dois lados, com chifres, focinho e asas: é o que não pode encostar em nada. */
export function wingBox({ x, y }: Point, size: number): Box {
  return { left: x - size * 0.46, right: x + size * 0.46, top: y - size * 0.4, bottom: y + size * 0.26 };
}

/** Cabeça e chifres, para o lado que ele olha. */
export function headBox({ x, y }: Point, size: number, side: 1 | -1): Box {
  const near = x + side * size * 0.1, far = x + side * size * 0.46;
  return { left: Math.min(near, far), right: Math.max(near, far), top: y - size * 0.32, bottom: y + size * 0.06 };
}

export const touches = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** Altura da beirada em `x`. */
export function ledgeY({ left, right, leftY, rightY }: Ledge, x: number) {
  return leftY + (rightY - leftY) * clamp((x - left) / Math.max(1, right - left), 0, 1);
}

/**
 * "gap": no ar, numa vaga livre. "ledge": patas na beirada de um cartão.
 * "edge": espia pela borda da tela. "away": sem lugar nem para a cabeça, espera do lado de fora.
 */
export type Spot = Point & { size: number; kind: "gap" | "ledge" | "edge" | "away" };

/** A mesma vaga com ele de outro tamanho: na beirada, quem não sai do lugar são as patas. */
export function resized(spot: Spot, size: number): Spot {
  return { ...spot, size, y: spot.kind === "ledge" ? spot.y + (spot.size - size) * FEET : spot.y };
}

/** Nada escrito, clicável ou fotografado embaixo dele. */
export function isClear(spot: Spot, boxes: Box[], gap = 0) {
  const ledge = spot.kind === "ledge", { left, right, top, bottom } = wingBox(spot, spot.size);
  const room = { left: left - gap, right: right + gap, top: top - gap - (ledge ? LIFT : 0), bottom: bottom + (ledge ? 0 : gap) };
  return !boxes.some((box) => touches(room, box));
}

/** Fica onde está enquanto ninguém invadir a vaga e o ponteiro não se afastar demais. */
export function keepsSpot(spot: Spot, { boxes, pointer }: { boxes: Box[]; pointer: Point | null }) {
  return spot.kind !== "away" && isClear(spot, boxes) && (!pointer || Math.hypot(pointer.x - spot.x, pointer.y - spot.y) <= FAR);
}

type Search = {
  /** Onde ele está. */
  from: Point;
  /** De quem ele quer ficar perto; nulo quando não há ponteiro. */
  pointer: Point | null;
  boxes: Box[];
  ledges: Ledge[];
  view: View;
  sizes: readonly number[];
  current?: Spot | null;
};

/** Quanto vale, em px de distância: um tamanho a mais, uma beirada, espiar pela borda, não se mexer à toa. */
const SMALLER = 130, PERCH = 260, PEEK = 340, STAY = 160;
/** Quanto o centro dele passa da borda da tela ao espiar. A partir de 0,1 o rosto sairia cortado (veja headBox). */
const PEEKS = [0, 0.04, 0.08];
/** Abaixo de 120 px ele vira enfeite: na tela pequena, só quando não há vaga maior em altura nenhuma. */
const TINY = 120, SHRUNK = 420;
/** Na tela pequena quase tudo é margem estreita: espiar é o último recurso, depois de qualquer vaga de corpo inteiro. */
const LAST = 1400;

/** A melhor vaga: nunca sobre texto, foto, campo ou botão; perto do ponteiro, sem colar nele; a maior que houver. */
export function findSpot({ from, pointer, boxes, ledges, view, sizes, current }: Search): Spot {
  const narrow = view.width < 700, peek = narrow ? LAST : PEEK;
  const costOf = ({ x, y, size, kind }: Spot, extra: number) => {
    const away = pointer ? Math.hypot(x - pointer.x, y - pointer.y) : 0, close = size * 0.5 + 40;
    const company = pointer ? Math.max(0, away - 260) + Math.max(0, close - away) * 3 : 0;
    return company + Math.hypot(x - from.x, y - from.y) * (pointer ? 0.35 : 0.8) + sizes.filter((one) => one > size).length * SMALLER - (kind === "ledge" ? PERCH : 0) + (narrow && size < TINY ? SHRUNK : 0) + extra;
  };
  let best: Spot | null = null, least = Infinity;
  const offer = (spot: Spot, extra = 0) => {
    const cost = costOf(spot, extra);
    // A conta das caixas é a cara: só para quem já ganharia.
    if (cost < least && isClear(spot, boxes, GAP)) {
      least = cost;
      best = spot;
    }
  };
  if (current && current.kind !== "away" && isClear(current, boxes)) {
    best = current;
    least = costOf(current, (current.kind === "edge" ? peek : 0) - STAY);
  }
  const step = narrow ? 10 : 20;
  for (const size of [...new Set([...sizes, PEEPER])]) {
    const half = size * 0.46 + GAP, top = size * 0.4 + GAP, bottom = view.height - size * 0.26 - GAP;
    const whole = sizes.includes(size);
    for (const ledge of whole ? ledges : []) {
      // No celular o cartão vai de um lado a outro: valem as pontas que ainda cabem na tela.
      const inset = size * 0.28, first = Math.max(ledge.left + inset, half + 0.01), last = Math.min(ledge.right - inset, view.width - half - 0.01);
      if (ledge.right - ledge.left < size * 0.6 || first > last) continue;
      for (const near of [from.x, pointer?.x ?? from.x, ledge.left, ledge.right]) {
        const x = clamp(near, first, last), y = ledgeY(ledge, x) - size * FEET;
        if (y - LIFT > top && y < bottom) offer({ x, y, size, kind: "ledge" });
      }
    }
    const rows = Array.from({ length: Math.max(0, Math.floor((bottom - top) / step) + 1) }, (_, i) => top + i * step);
    // Entre um texto e outro sobra pouca altura: na tela pequena tenta também rente por baixo de cada um, para não pular a vaga justa.
    if (narrow) for (const box of boxes) rows.push(box.bottom + top + 0.01);
    for (const y of rows) {
      if (y < top || y > bottom) continue;
      for (let x = half; whole && x <= view.width - half; x += step) offer({ x, y, size, kind: "gap" });
      // A coluna da direita, rente à borda, não cai na grade.
      if (whole) offer({ x: view.width - half, y, size, kind: "gap" });
      for (const out of PEEKS) for (const x of [view.width + size * out, -size * out]) offer({ x, y, size, kind: "edge" }, peek + out * 400);
    }
  }
  if (best) return best;
  const size = sizes[sizes.length - 1], right = from.x > view.width / 2;
  return { x: right ? view.width + size * 0.7 : -size * 0.7, y: clamp(from.y, size, view.height - size), size, kind: "away" };
}

/**
 * No toque, com a página correndo: quanto o centro dele passa da borda, em larguras.
 * `flow` é a velocidade da rolagem em px/s; devagar é leitura, e sobram à vista só os olhos e os chifres.
 */
export function peekOut(flow: number) {
  return 0.24 - 0.16 * clamp((flow - 300) / 400, 0, 1);
}

/** O maior tamanho que cabe naquela vaga, sem sair dela. */
export function roomiest(spot: Spot, { boxes, view, sizes }: { boxes: Box[]; view: View; sizes: readonly number[] }) {
  if (spot.kind === "edge" || spot.kind === "away") return spot.size;
  return sizes.find((size) => {
    const next = resized(spot, size), wings = wingBox(next, size);
    return size <= spot.size || (wings.left > 0 && wings.top > 0 && wings.right < view.width && wings.bottom < view.height && isClear(next, boxes, GAP));
  }) ?? spot.size;
}

/** Encolhe na hora; só cresce com a vaga estável, para não ficar pulsando. */
export function nextSize(size: number, fits: number, stable: number) {
  return fits < size || stable >= GROW_AFTER ? fits : size;
}

/** Lado para onde ele olha (1 direita, -1 esquerda). Perto do meio, mantém o que estava. */
export function facing(side: 1 | -1, dx: number): 1 | -1 {
  return dx * side < -46 ? (side === 1 ? -1 : 1) : side;
}

/** Aumento de quem vem na direção da pessoa na primeira saída: nenhum em aparelho que já perdeu nitidez. */
export function closeUp(launch: number, small: boolean, level: number) {
  return level ? 0 : (small ? 0.3 : 0.45) * Math.sin(Math.PI * clamp(launch, 0, 1));
}

/* ---------- qualidade ---------- */

/** Nitidez do canvas do voo em cada nível; no nível 3 ele fica só na ilha. */
export const DENSITY = [1.5, 1, 0.75] as const;
export const GROUNDED = 3;

/** Média de 60 quadros acima de 24 ms tira nitidez. Só desiste abaixo de 25 quadros por segundo: 30 fixos é economia de energia, não sofrimento. */
export function nextQuality(level: number, average: number) {
  if (level >= DENSITY.length - 1) return average > 40 ? GROUNDED : level;
  return average > 24 ? level + 1 : level;
}
