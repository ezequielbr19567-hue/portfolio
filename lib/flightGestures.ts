import { touches, type Box, type Point } from "./flight";

/** Os gestos do Zefim: quem pode começar, quem interrompe quem e o que a pessoa fez com ele. Sem DOM, tempos em ms. */
export type Gesture = "carinho" | "pirueta" | "aceno" | "caco" | "encarada" | "juba" | "fita";

/** 3 é resposta à pessoa; 2, o caco do Risco; o resto ele faz sozinho. */
const RANK: Record<Gesture, number> = { carinho: 3, pirueta: 3, aceno: 3, caco: 2, encarada: 1, juba: 0, fita: 0 };
export const LENGTH: Record<Gesture, number> = { carinho: 1700, pirueta: 1400, aceno: 360, caco: 1300, encarada: 1400, juba: 900, fita: 1500 };
const REST = 6000, STARE_EVERY = 20_000;

/** Um gesto por vez. O da pessoa interrompe os dele; um dele nunca interrompe outro. */
export function createGestures() {
  let name: Gesture | null = null, until = 0, rested = -Infinity, stared = -Infinity;
  const current = (now: number) => {
    if (name && now >= until) name = null;
    return name;
  };
  /** Já passou o descanso entre dois gestos espontâneos. */
  const calm = (now: number) => !current(now) && now - rested >= REST;
  return {
    current,
    calm,
    /** `busy`: a pessoa está lendo, selecionando, escrevendo ou rolando. Devolve se o gesto começou. */
    ask(next: Gesture, now: number, busy = false) {
      const rank = RANK[next], doing = current(now);
      if (rank < 3 && (busy || (doing && RANK[doing] >= rank))) return false;
      if (rank < 2 && !calm(now)) return false;
      if (next === "encarada") {
        if (now - stared < STARE_EVERY) return false;
        stared = now;
      }
      name = next;
      until = now + LENGTH[next];
      if (rank < 3) rested = until;
      return true;
    },
    /** Carinho dura enquanto a mão estiver ali. */
    hold(now: number, ms: number) {
      if (current(now)) until = now + ms;
    },
    stop(which: Gesture) {
      if (name === which) name = null;
    },
  };
}

/* ---------- carinho ---------- */

const SLOW = 350, STROKE = 400, LET_GO = 280, PAUSED = 1200;

type Hand = { inside: boolean; speed: number; /** Tempo com o ponteiro parado. */ idle: number };

/** Mão devagar na cabeça por 0,4 s é carinho; acaba quando ela sai, corre ou para de vez. */
export function createPetting() {
  let on = false, since: number | null = null, good = 0, spent = false;
  return (now: number, { inside, speed, idle }: Hand) => {
    if (on) {
      if (inside && speed < SLOW * 2.5 && idle < PAUSED) good = now;
      if (now - good < LET_GO) return true;
      on = false;
      since = null;
      // Ponteiro esquecido em cima dele não recomeça: é preciso mexer de novo.
      spent = true;
    }
    if (!inside || idle < 60) spent = false;
    if (!inside || speed >= SLOW || spent) {
      since = null;
      return false;
    }
    since ??= now;
    if (now - since < STROKE) return false;
    on = true;
    good = now;
    return true;
  };
}

/* ---------- toque ---------- */

const NEARBY = 190, AGAIN = 3000;

type Tap = {
  interactive: boolean;
  selecting: boolean;
  touch: boolean;
  at: Point;
  body: Point;
  /** O lugar que ele ocupa na tela. */
  wings: Box;
  /** Tempo desde o último toque nele. */
  since: number;
};

/** O que um clique ou toque pede a ele. Link, botão e texto selecionado vêm sempre antes. */
export function tapReaction({ interactive, selecting, touch, at, body, wings, since }: Tap): "nod" | "pet" | "pirouette" | "come" | null {
  if (interactive) return "nod";
  if (selecting) return null;
  if (!touch) return Math.hypot(at.x - body.x, at.y - body.y) <= NEARBY ? "pirouette" : "come";
  if (!touches(wings, { left: at.x - 1, right: at.x + 1, top: at.y - 1, bottom: at.y + 1 })) return "come";
  return since <= AGAIN ? "pirouette" : "pet";
}

/* ---------- voltas com o ponteiro ---------- */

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
