/** Contas do Risco fora da ilha (rachadura que lê junto e estrelas), sem DOM para dar para testar. */

/** Seções lidas guardadas na aba; ignora o que não for desta página. */
export function restoreRead(saved: string | null, keys: string[]) {
  try {
    const list: unknown = JSON.parse(saved ?? "[]");
    return new Set(Array.isArray(list) ? keys.filter((key) => list.includes(key)) : []);
  } catch {
    return new Set<string>();
  }
}

/** Acende o caco de uma seção; `completed` só na vez em que o último acende. */
export function addRead(read: Set<string>, key: string, keys: string[]) {
  const added = keys.includes(key) && !read.has(key);
  const next = added ? new Set(read).add(key) : read;
  return { read: next, added, completed: added && keys.every((k) => next.has(k)) };
}

/** Rolagem de mais de uma tela e meia por segundo: ele se encolhe. */
export const readingFast = (pxPerSecond: number, viewport: number) => Math.abs(pxPerSecond) > viewport * 1.5;

const CUT_SPEED = 0.9;
const CUT_EVERY = 30_000, CUTS = 3;
const AWAKE = ["loose", "follow", "perch"];

/** Diz quando o Risco atira um caco no Zefim: puxão muito rápido com ele acordado, no máximo 1 a cada 30 s e 3 por visita. */
export function createCutter() {
  let last = -Infinity, thrown = 0;
  return (now: number, speed: number, state: string) => {
    if (speed < CUT_SPEED || !AWAKE.includes(state) || thrown === CUTS || now - last < CUT_EVERY) return false;
    last = now;
    thrown++;
    return true;
  };
}

export type Star = { x: number; y: number; r: number };
export type Box = { left: number; top: number; right: number; bottom: number };

/** Folga entre uma estrela e o texto. */
const GAP = 2;
/** Quanto ela cresce ao acender, como em risco.css: a folga conta com ela acesa. */
const LIT = 1.8;

export const daySeed = (date: Date) => date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();

/** 24 estrelas do dia: a maioria nas margens, o resto no alto. Coordenadas da janela. */
export function starField(seed: number, width: number, height: number): Star[] {
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const margin = Math.min(56, Math.max(16, width * 0.04));
  return Array.from({ length: 24 }, (_, i) => {
    const r = 2.5 + random() * 1.5;
    const u = random(), v = random();
    if (i >= 17) return { x: r + u * (width - 2 * r), y: r + v * (height * 0.25 - 2 * r), r };
    // Cabe na margem com a folga que `covered` exige.
    const inMargin = r + u * Math.max(0, margin - r - r * LIT - GAP);
    // Uma faixa de altura para cada estrela: não se amontoam.
    const y = r + ((i + v) / 17) * (height - 2 * r);
    return { x: i % 2 ? width - inMargin : inMargin, y, r };
  });
}

/** A estrela cairia em cima de alguma caixa (em coordenadas da página)? */
export function covered(star: Star, scrollY: number, boxes: Box[], gap = GAP) {
  const reach = star.r * LIT + gap, y = star.y + scrollY;
  return boxes.some((b) => star.x + reach > b.left && star.x - reach < b.right && y + reach > b.top && y - reach < b.bottom);
}

/** Brilho extra de 0 a 1 para quem está perto do ponteiro ou do toque. */
export const glowAt = (star: { x: number; y: number }, x: number, y: number, radius = 140) =>
  Math.max(0, 1 - Math.hypot(star.x - x, star.y - y) / radius);

/** Três estrelas que tilintam em sequência, andando pela lista a cada volta. */
export function chimeRun(visible: number[], turn: number) {
  return Array.from({ length: Math.min(3, visible.length) }, (_, k) => visible[(turn * 3 + k) % visible.length]);
}
