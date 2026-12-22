import type { FlightState } from "./events";

/** Regras do voo do Zefim, sem DOM nem three.js. Medidas em px da tela, tempos em ms (dt em segundos). */
export type Point = { x: number; y: number };
export type View = { width: number; height: number };
/** "text" pede transparência; "solid" (cartão, foto, botão) esconde o Zefim, que voa por trás. */
export type Box = { left: number; top: number; right: number; bottom: number; kind: "text" | "solid" };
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
export const SLEEP_AFTER = 3500;
export const SLEEP_AFTER_TOUCH = 2500;

export type FlightInput = {
  home: HomeView | null;
  /** Sem ponteiro para seguir (toque ou só teclado): ele mora na borda. */
  edge: boolean;
  /** Tempo desde o último gesto. */
  idle: number;
  typing: boolean;
  /** O Zefim pousado do contato está à vista. */
  nest: boolean;
  /** Terminou o trajeto de saída, volta ou pouso. */
  arrived: boolean;
  /** Visita curta ao ponto tocado. */
  visiting: boolean;
};

export function nextState(state: FlightState, now: FlightInput): FlightState {
  if (state === "home") return leavesHome(now.home) ? "loose" : "home";
  if (state === "return") return leavesHome(now.home) ? "loose" : now.arrived ? "home" : "return";
  if (entersHome(now.home)) return "return";
  if (state === "loose" && !now.arrived) return "loose";
  // Quem preenche um campo não quer companhia se mexendo: ele pousa na borda e dorme até a pessoa terminar.
  if (now.typing) return state === "sleep" || (state === "perch" && now.arrived) ? "sleep" : "perch";
  // Só dorme pousado: quem volta para a aba depois de muito tempo o vê pousar antes.
  const settled = state === "sleep" || (now.arrived && state === (now.edge && !now.nest ? "loose" : "perch"));
  if (settled && now.idle >= (now.edge ? SLEEP_AFTER_TOUCH : SLEEP_AFTER)) return "sleep";
  if (now.nest) return "perch";
  if (now.edge) return now.visiting ? "follow" : "loose";
  return now.idle >= SLACK_AFTER ? "perch" : "follow";
}

/* ---------- mola ---------- */

export type Body = Point & { vx: number; vy: number };
export type Spring = { pull: number; damp: number; max: number };
export const CHASE: Spring = { pull: 26, damp: 8.4, max: 1500 };
export const LAND: Spring = { pull: 22, damp: 9.4, max: 1100 };
export const DIVE: Spring = { pull: 60, damp: 12, max: 2200 };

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

/* ---------- onde voar ---------- */

/** Distância até o ponteiro. */
export const REACH = 150;
/** Do centro do Zefim até as patas, em larguras dele. */
export const FEET = 0.23;

/** A parte do Zefim que importa cobrir ou não: corpo e cabeça, sem as pontas das asas. */
export function bodyBox({ x, y }: Point, size: number): Box {
  return { left: x - size * 0.36, right: x + size * 0.4, top: y - size * 0.3, bottom: y + size * FEET, kind: "solid" };
}

/** Ele inteiro, para os dois lados, com chifres, focinho e asas: é o que não pode encostar em texto. */
export function wingBox({ x, y }: Point, size: number): Box {
  return { left: x - size * 0.46, right: x + size * 0.46, top: y - size * 0.4, bottom: y + size * 0.26, kind: "solid" };
}

/** Cabeça e chifres, para o lado que ele olha: sem ela à vista, o resto parece um recorte. */
export function headBox({ x, y }: Point, size: number, side: 1 | -1): Box {
  const near = x + side * size * 0.1, far = x + side * size * 0.46;
  return { left: Math.min(near, far), right: Math.max(near, far), top: y - size * 0.32, bottom: y + size * 0.06, kind: "solid" };
}

/** Quanto do retângulo está tapado por todas as caixas sólidas juntas, de 0 a 1. */
export function hiddenPart(rect: Box, boxes: Box[]) {
  return Math.min(1, boxes.reduce((sum, box) => (box.kind === "solid" ? sum + covered(rect, [box]) : sum), 0));
}

/** Quanto do retângulo está tapado, de 0 a 1 (pela caixa que mais tapa). */
export function covered(rect: Box, boxes: Box[]) {
  const area = (rect.right - rect.left) * (rect.bottom - rect.top);
  let most = 0;
  for (const box of boxes) {
    const w = Math.min(rect.right, box.right) - Math.max(rect.left, box.left);
    const h = Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top);
    if (w > 0 && h > 0) most = Math.max(most, (w * h) / area);
  }
  return most;
}

const TURNS = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.6, -2.6, Math.PI];

/** Quanto a linha pode esticar para ele não sumir atrás de um cartão grande. */
const REACHES = [1, 1.55, 2.2];

type Follow = { pointer: Point; heading: Point; boxes: Box[]; view: View; size: number; angle: number | null };

/** Lugar atrás do ponteiro, contra o movimento. Se ali ele ficaria escondido, em cima de texto ou fora da tela, gira em volta. */
export function followTarget({ pointer, heading, boxes, view, size, angle }: Follow): Point & { angle: number; reach: number } {
  const back = Math.atan2(-heading.y, -heading.x);
  const solids = boxes.filter((box) => box.kind === "solid"), texts = boxes.filter((box) => box.kind === "text");
  let best = { x: pointer.x, y: pointer.y, angle: back, reach: REACH }, least = Infinity;
  for (const stretch of REACHES) for (const turn of TURNS) {
    const a = back + turn, reach = REACH * stretch;
    const spot = { x: pointer.x + Math.cos(a) * reach, y: pointer.y + Math.sin(a) * reach };
    const inside = { x: clamp(spot.x, size * 0.45, view.width - size * 0.45), y: clamp(spot.y, size * 0.4, view.height - size * 0.35) };
    const body = bodyBox(inside, size);
    // Fica onde já estava, a não ser que outro lado seja bem melhor.
    const stay = angle === null ? 0 : (1 - Math.cos(a - angle)) * 0.12;
    const cost = Math.abs(turn) * 0.16 + (stretch - 1) * 0.45 + covered(body, solids) * 1.8 + covered(body, texts) + Math.hypot(spot.x - inside.x, spot.y - inside.y) / REACH + stay;
    if (cost < least) {
      least = cost;
      best = { ...inside, angle: a, reach };
    }
  }
  return best;
}

/** Lado para onde ele olha (1 direita, -1 esquerda). Perto do meio, mantém o que estava. */
export function facing(side: 1 | -1, dx: number): 1 | -1 {
  return dx * side < -46 ? (side === 1 ? -1 : 1) : side;
}

export type Perch = Point & { kind: "ledge" | "gap" | "edge" };

/** Pouso perto dali: na beirada de um cartão, numa vaga livre ou, sem nenhuma das duas, espiando pela borda da tela. */
export function findPerch({ from, size, boxes, view }: { from: Point; size: number; boxes: Box[]; view: View }): Perch {
  const fits = (spot: Point) => {
    const body = bodyBox(spot, size);
    return body.left > 4 && body.right < view.width - 4 && body.top > 4 && body.bottom < view.height - 4;
  };
  const texts = boxes.filter((box) => box.kind === "text");
  let best: Perch | null = null, least = Infinity;
  const offer = (spot: Perch, extra: number) => {
    const cost = Math.hypot(spot.x - from.x, spot.y - from.y) + extra;
    if (cost < least && fits(spot) && covered({ ...bodyBox(spot, size), bottom: spot.y + size * FEET - 6 }, boxes) === 0 && covered(wingBox(spot, size), texts) === 0) {
      least = cost;
      best = spot;
    }
  };
  for (const box of boxes) {
    if (box.kind !== "solid" || box.right - box.left < size * 0.6) continue;
    const half = Math.min(size * 0.4, (box.right - box.left) / 2);
    for (const x of [clamp(from.x, box.left + half, box.right - half), box.left + half, box.right - half]) {
      offer({ x, y: box.top - size * FEET, kind: "ledge" }, -260);
    }
  }
  for (let radius = 0; radius <= 560; radius += 40) {
    const count = radius ? 12 : 1;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      offer({ x: from.x + Math.cos(a) * radius, y: from.y + Math.sin(a) * radius, kind: "gap" }, 0);
    }
  }
  return best ?? edgePerch(from, view, size, boxes);
}

/** A parte do retângulo que está dentro da tela. */
export function visible(box: Box, view: View): Box {
  return { ...box, left: Math.max(0, box.left), top: Math.max(0, box.top), right: Math.min(view.width, box.right), bottom: Math.min(view.height, box.bottom) };
}

/** Cabeça mais tapada que isto não conta como estar à vista. */
const PEEK = 0.25;
/** Do centro dele até a borda da tela quando não há vaga: nem a ponta do focinho aparece. */
export const AWAY = 0.7;

/** Altura perto de `y` em que quem espia da borda não fica em cima de nada; nula se em nenhuma a cabeça aparece. */
export function edgeHeight({ x, y, size, view, boxes }: Point & { size: number; view: View; boxes: Box[] }): number | null {
  const texts = boxes.filter((box) => box.kind === "text"), side = x > view.width / 2 ? -1 : 1;
  let best: number | null = null, least = Infinity;
  for (let step = 0; step * 22 <= view.height; step++) for (const way of step ? [1, -1] : [1]) {
    const at = { x, y: clamp(y + way * step * 22, size * 0.6, view.height - size * 0.6) };
    const head = hiddenPart(visible(headBox(at, size, side), view), boxes);
    if (head > PEEK) continue;
    const cost = head * 2 + covered(visible(bodyBox(at, size), view), boxes) + covered(visible(wingBox(at, size), view), texts) + step * 0.012;
    if (cost < least) {
      least = cost;
      best = at.y;
    }
  }
  return best;
}

/** Meio corpo para fora, na borda mais próxima; sem vaga para a cabeça, espera fora da tela. */
export function edgePerch(from: Point, view: View, size: number, boxes: Box[]): Perch {
  const right = from.x > view.width / 2, out = (far: number) => (right ? view.width + size * far : -size * far);
  const start = clamp(from.y, size * 0.6, view.height - size * 0.6), y = edgeHeight({ x: out(0.04), y: start, size, view, boxes });
  return { x: out(y === null ? AWAY : 0.04), y: y ?? start, kind: "edge" };
}

/* ---------- camada ---------- */

export type LayerInput = {
  /** Está na frente do conteúdo agora. */
  raised: boolean;
  /** A casa tem desenho próprio (a ilha), que ele não pode atravessar de repente. O quadro de /servicos é vazio. */
  painted: boolean;
  returning: boolean;
  /** Andamento da saída e da volta, de 0 a 1. */
  launch: number;
  back: number;
  /** Quanto dele está sobre um cartão. */
  hidden: number;
  overHome: boolean;
};

/** Troca entre a frente e o fundo: já ("now"), apagando e acendendo ("fade") ou ainda não. */
export function layerMove({ raised, painted, returning, launch, back, hidden, overHome }: LayerInput): "stay" | "now" | "fade" {
  if (!painted) return raised ? "now" : "stay";
  if (returning) {
    if (raised) return "stay";
    if (hidden < 0.1) return overHome ? "fade" : "now";
    return back > 0.55 ? "fade" : "stay";
  }
  if (!raised) return "stay";
  if (!overHome) return hidden < 0.04 ? "now" : "fade";
  return launch >= 1 ? "fade" : "stay";
}

/* ---------- gestos ---------- */

/** Devolve true quando o ponteiro completa uma volta e pouco em até 1,6 s. */
export function watchCircles() {
  let trail: { x: number; y: number; at: number; turn: number }[] = [];
  let heading: number | null = null;
  return ({ x, y }: Point, at: number) => {
    const last = trail[trail.length - 1];
    if (!last) {
      trail.push({ x, y, at, turn: 0 });
      return false;
    }
    const dx = x - last.x, dy = y - last.y;
    if (Math.hypot(dx, dy) < 5) return false;
    const next = Math.atan2(dy, dx);
    let turn = heading === null ? 0 : Math.atan2(Math.sin(next - heading), Math.cos(next - heading));
    heading = next;
    // Meia-volta é zigue-zague, não curva.
    if (Math.abs(turn) > 1.9) {
      trail = [];
      turn = 0;
    }
    trail.push({ x, y, at, turn });
    trail = trail.filter((mark) => at - mark.at < 1600);
    const total = trail.reduce((sum, mark) => sum + mark.turn, 0);
    const xs = trail.map((mark) => mark.x), ys = trail.map((mark) => mark.y);
    const wide = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    if (Math.abs(total) < Math.PI * 2.3 || wide < 50) return false;
    trail = [];
    heading = null;
    return true;
  };
}

export const NEARBY = 190;

export function tapReaction({ interactive, selecting, distance }: { interactive: boolean; selecting: boolean; distance: number }): "nod" | "pirouette" | "dive" | null {
  if (interactive) return "nod";
  if (selecting) return null;
  return distance <= NEARBY ? "pirouette" : "dive";
}

/* ---------- linha de luz ---------- */

const KNOTS = 10;
export type Rope = { points: Point[]; before: Point[] };

export function makeRope(from: Point, to: Point): Rope {
  const points = Array.from({ length: KNOTS }, (_, i) => ({ x: from.x + ((to.x - from.x) * i) / (KNOTS - 1), y: from.y + ((to.y - from.y) * i) / (KNOTS - 1) }));
  return { points, before: points.map((point) => ({ ...point })) };
}

/** Verlet com passo fixo; `to` nulo solta a ponta, que cai. */
export function stepRope({ points, before }: Rope, from: Point, to: Point | null, length: number, dt: number) {
  const steps = clamp(Math.round(dt * 60), 1, 3), rest = length / (KNOTS - 1);
  for (let step = 0; step < steps; step++) {
    points.forEach((point, i) => {
      const old = before[i], vx = (point.x - old.x) * 0.93, vy = (point.y - old.y) * 0.93;
      old.x = point.x;
      old.y = point.y;
      point.x += vx;
      point.y += vy + 0.42;
    });
    for (let pass = 0; pass < 24; pass++) {
      Object.assign(points[0], { x: from.x, y: from.y });
      if (to) Object.assign(points[KNOTS - 1], { x: to.x, y: to.y });
      for (let i = 1; i < KNOTS; i++) {
        const a = points[i - 1], b = points[i], dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy) || 0.001;
        // Linha só puxa, não empurra.
        if (far <= rest) continue;
        const fix = (far - rest) / far / 2;
        a.x += dx * fix;
        a.y += dy * fix;
        b.x -= dx * fix;
        b.y -= dy * fix;
      }
    }
    Object.assign(points[0], { x: from.x, y: from.y });
    if (to) Object.assign(points[KNOTS - 1], { x: to.x, y: to.y });
  }
}

export function ropePath(points: Point[]) {
  const n = (value: number) => value.toFixed(1);
  let path = `M${n(points[0].x)} ${n(points[0].y)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i], q = points[i + 1], last = i === points.length - 2;
    path += `Q${n(p.x)} ${n(p.y)} ${n(last ? q.x : (p.x + q.x) / 2)} ${n(last ? q.y : (p.y + q.y) / 2)}`;
  }
  return path;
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
