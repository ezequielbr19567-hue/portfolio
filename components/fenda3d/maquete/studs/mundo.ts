import * as THREE from 'three';
import type { Steps } from '../passos';
import { Kit, type Part } from './kit';

/** Meia largura do mundo, em studs miúdos. Uma pessoa mede 1,75: 1/50 do mapa. */
export const N = 44;
const DEPTH = 3.8, WATER = -0.7;

const GRASS = [0x6cc243, 0x66bb3e, 0x72c848] as const;
const WOODS = [0x479a34, 0x3f8f30] as const;
const ROCK = [0x8d929e, 0x80858f, 0x999fab] as const;

type Cell = { h: number; c: number; side: number; water?: boolean; stud: boolean; free: boolean };
type Pt = readonly [number, number];

const hash = (x: number, z: number): number => {
  let a = (Math.imul(x + 101, 374761393) + Math.imul(z + 211, 668265263)) | 0;
  a = Math.imul(a ^ (a >>> 13), 1274126177);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
};

function toSegment(x: number, z: number, line: readonly Pt[]): number {
  let best = 1e9;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1]!, [bx, bz] = line[i]!;
    const dx = bx - ax, dz = bz - az;
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * u, z - az - dz * u));
  }
  return best;
}

const RIVER: readonly Pt[] = [[-9, -21], [-8, -15], [-1, -9], [7, -4], [10, 4], [13, 13], [18, 19], [23, 26]];
const ROADS: readonly (readonly Pt[])[] = [
  [[-5, 3], [-12, 5], [-41, 5]],
  [[-7, 8], [-13, 19], [-13, 34]],
  [[-13, 21], [-23, 21]],
  [[-3, 8], [3, 16], [4, 25], [5, 30]],
  [[1, 2.5], [16, 2.5]],
  [[-3, -2], [2.5, -2], [2.5, -13], [15, -11], [22, -8]],
  [[-10, 0], [-13, -11], [-23, -14], [-24, -19]],
  [[22, 9], [19, 15.5], [5, 15.5], [3, 16]],
  [[30, 2], [39, -1]],
];

const sea = (x: number, z: number): number => x * 0.55 + z * 0.83 + Math.sin(x * 0.3) * 1.2 - 27;
const inside = (x: number, z: number): boolean => {
  const px = x + 0.5, pz = z + 0.5, a = Math.atan2(pz, px);
  return Math.hypot(px, pz) <= N * (1.01 + 0.016 * Math.sin(a * 5 + 1) + 0.012 * Math.sin(a * 8));
};

/** Córrego da serra: nasce na neve e desce até a queda, no fim da linha. */
const BROOK: readonly Pt[] = [[-15.5, -31], [-12, -29.5], [-8.5, -26.5], [-8.5, -23]];
/** Distância ao córrego e altura da água ali (cai em degraus de 2). */
function brook(x: number, z: number): { d: number; h: number; half: number } {
  let d = 1e9, at = 0, len = 0;
  for (let i = 1; i < BROOK.length; i++) {
    const [ax, az] = BROOK[i - 1]!, [bx, bz] = BROOK[i]!, dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l))), q = Math.hypot(x - ax - dx * u, z - az - dz * u);
    if (q < d) { d = q; at = len + l * u; }
    len += l;
  }
  const left = len - at;
  return { d, h: left < 3.6 ? 12 : left < 7.4 ? 14 : 16, half: left < 2 ? 1.6 : 1 };
}

/** Relevo, água, estradas e cor de cada célula. */
export function land(x: number, z: number): Cell {
  const px = x + 0.5, pz = z + 0.5, r = hash(x, z);
  let h = 0;
  for (const [mx, mz, R, H] of [[-18, -32, 17, 21], [-29, -23, 13, 14], [-3, -34, 12, 14], [-37, -13, 9, 8], [8, -38, 9, 8]] as const) {
    const d = Math.hypot(px - mx, pz - mz) / R;
    if (d < 1) h = Math.max(h, H * (1 - d ** 0.9) + hash(x >> 1, z >> 1) * 2.4);
  }
  // a serra desce perto da borda: de costas, encosta em degraus e não um paredão
  h = Math.min(h, Math.max(0, N - Math.hypot(px, pz)) * 2.2 + 2);
  // encosta de pedra que segura o córrego e desce em degraus para os lados
  const br = brook(px, pz), stream = br.d < br.half && pz < -23;
  if (br.d < 9) h = Math.max(h, br.h + 2.9 - Math.max(0, br.d - br.half - 1) * 2.2 - hash(x >> 1, z) * 0.8 * (br.d > br.half + 1.2 ? 1 : 0));
  h = Math.floor(h / 2) * 2;
  // patamares planos para a mina e a cachoeira
  if (px > -29 && px < -19) { if (pz > -20) h = 0; else if (pz > -25) h = Math.max(h, 8); }
  if (pz > -23 && (Math.hypot(px + 9, pz + 20) < 5 || pz > -17)) h = 0;
  if (stream) return { h: br.h, c: r < 0.2 ? 0x9fe2fa : 0x4cc4ee, side: 0xc4eefb, water: true, stud: false, free: false };
  // morro do castelo e sua rampa
  const hill = px > 13 && px < 31 && pz > -33 && pz < -15 && Math.hypot(Math.max(0, Math.abs(px - 22) - 6), Math.max(0, Math.abs(pz + 24) - 6)) < 3.2;
  if (hill) h = 7;
  const ramp = x >= 20 && x < 24 && z >= -15 && z < -8;
  if (ramp) h = -8 - z;
  if (ramp) return { h, c: z & 1 ? 0xd9b27c : 0xcfa56f, side: 0x8a6a4a, stud: false, free: false };
  // caminho do alto da escada até o portão
  if (hill && x >= 21 && x < 23 && z >= -18 && z < -15) return { h, c: 0xd9b27c, side: ROCK[1], stud: false, free: false };

  if (h > 0) {
    const c = hill ? GRASS[x + z & 1]! : h >= 16 ? 0xf2f6ff : h >= 4 ? ROCK[Math.floor(r * 3)]! : GRASS[Math.floor(r * 3)]!;
    return { h, c, side: h >= 16 ? 0xcdd6e6 : ROCK[(h >> 1) % 3]!, stud: true, free: !hill && h < 8 };
  }
  const pool = Math.hypot(px + 9, pz + 20) < 4;
  const river = pool || toSegment(px, pz, RIVER) < 2.9;
  const s = sea(px, pz);
  let road = 9;
  for (const line of ROADS) road = Math.min(road, toSegment(px, pz, line));
  if (s > 0) return { h: WATER, c: s > 4 ? (r < 0.15 ? 0x2492da : 0x1f86d0) : 0x35bde6, side: 0x1f6aa6, water: true, stud: false, free: false };
  if (river) return { h: WATER, c: r < 0.12 ? 0x5fd0f0 : 0x35bde6, side: 0x8a6a4a, water: true, stud: false, free: false };
  // praça central
  const pd = Math.max(Math.abs(px + 5), Math.abs(pz - 3), (Math.abs(px + 5) + Math.abs(pz - 3)) * 0.72);
  if (pd < 8) return { h: 0, c: pd > 6.8 ? 0x8b8795 : (x + z) & 1 ? 0xe4e6ee : 0xcdd0da, side: 0x9a633a, stud: false, free: false };
  if (road < 1.3) return { h: 0, c: r < 0.5 ? 0xd9b27c : 0xcfa56f, side: 0x9a633a, stud: (x + z) % 3 === 0, free: false };
  if (s > -2.6) return { h: 0, c: r < 0.5 ? 0xf2d58e : 0xeccb80, side: 0xd2b070, stud: true, free: false };
  const woods = (px > 26 && pz < 16 && pz > -20) || (px < -31 && pz > -20 && pz < -8) || (px < -9 && px > -21 && pz < -11 && pz > -24) || (px > -3 && px < 13 && pz < -18);
  return { h: 0, c: woods ? WOODS[x + z & 1]! : GRASS[Math.floor(r * 3)]!, side: 0x9a633a, stud: true, free: road > 2.2 && s < -3.5 && toSegment(px, pz, RIVER) > 4 };
}

export function* mundo(k: Kit): Steps<void> {
  const cells = new Map<number, Cell>();
  const key = (x: number, z: number): number => (x + 100) * 1000 + z + 100;
  for (let x = -N - 4; x < N + 4; x++) { if (x % 12 === 0) yield; for (let z = -N - 4; z < N + 4; z++) if (inside(x, z)) cells.set(key(x, z), land(x, z)); }

  // ---------------- terreno ----------------
  const col = new THREE.Color();
  const tint = (hex: number, f = 1): THREE.Color => new THREE.Color(hex).multiplyScalar(f);
  const studs: [number, number, number, number][] = [];
  let done = 0;
  for (const [id, cell] of cells) {
    if (++done % 1200 === 0) yield;
    const x = Math.floor(id / 1000) - 100, z = (id % 1000) - 100;
    k.onFloor = cell.h <= 0;
    const top = tint(cell.c);
    k.face([[x, cell.h, z + 1], [x + 1, cell.h, z + 1], [x + 1, cell.h, z], [x, cell.h, z]], [0, 1, 0], [[x, -z - 1], [x + 1, -z - 1], [x + 1, -z], [x, -z]], [top, top, top, top]);
    if (cell.stud) studs.push([x + 0.5, cell.h, z + 0.5, cell.c]);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nb = cells.get(key(x + dx, z + dz));
      const low = nb ? nb.h : -DEPTH;
      if (low >= cell.h) continue;
      const wall = (y0: number, y1: number, hex: number): void => {
        const a: Pt = dx > 0 ? [x + 1, z + 1] : dx < 0 ? [x, z] : dz > 0 ? [x, z + 1] : [x + 1, z];
        const b: Pt = dx > 0 ? [x + 1, z] : dx < 0 ? [x, z + 1] : dz > 0 ? [x + 1, z + 1] : [x, z];
        const u = dx ? z : x;
        const lo = tint(hex, 0.62), hi = tint(hex, 0.92);
        k.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [dx, 0, dz], [[u, y0], [u + 1, y0], [u + 1, y1], [u, y1]], [lo, lo, hi, hi]);
      };
      if (nb) { wall(low, cell.h, cell.side); continue; }
      // borda do mapa: camadas de grama ou água, terra e rocha
      if (cell.water) wall(-2.4, cell.h, cell.c);
      else { wall(cell.h - 0.8, cell.h, cell.c); wall(-2.4, cell.h - 0.8, cell.h > 0 ? cell.side : (x + z) & 2 ? 0x9a633a : 0x87552f); }
      wall(-DEPTH, -2.4, (x + z) & 2 ? 0x6a6470 : 0x5b5662);
    }
  }
  k.onFloor = false;

  const B = (x: number, y: number, z: number, w: number, h: number, d: number, hex: number, studded = false): void => k.brick(x, y, z, w, h, d, hex, { studs: studded });
  const glow = (x: number, y: number, z: number, w: number, h: number, d: number, hex = 0xffd36a): void => k.brick(x, y, z, w, h, d, hex, { glow: 'win' });
  const rect = (x0: number, z0: number, x1: number, z1: number): void => {
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) { const c = cells.get(key(x, z)); if (c) c.free = false; }
  };

  yield;
  // ---------------- pontes ----------------
  /** Ponte reta em arco sobre o rio: acha as duas margens e passa de uma à outra. */
  const bridge = (axis: 'x' | 'z', at: number, from: number, to: number): Pt => {
    let a = 1e9, b = -1e9;
    for (let i = from; i < to; i++) for (let j = at; j < at + 3; j++) {
      if (!(axis === 'x' ? cells.get(key(i, j)) : cells.get(key(j, i)))?.water) continue;
      a = Math.min(a, i); b = Math.max(b, i + 1);
    }
    if (a > b) return [from, to];
    a -= 1; b += 1;
    const piece = (u: number, y: number, v: number, du: number, dy: number, dv: number, hex: number): void => {
      if (axis === 'x') B(u, y, at + v, du, dy, dv, hex); else B(at + v, y, u, dv, dy, du, hex);
    };
    for (let i = a; i < b; i++) {
      const rise = Math.min(i - a, b - 1 - i, 2) * 0.55;
      piece(i, rise, 0, 1, 0.5, 3, i & 1 ? 0xf0dfb4 : 0xdfca9a);
      for (const v of [-0.3, 2.9]) {
        piece(i, rise + 0.5, v, 1, 0.7, 0.4, 0xb8432f);
        if (i === a || i === b - 1) piece(i + 0.15, rise + 0.5, v - 0.15, 0.7, 1.6, 0.7, 0x6a6470);
      }
    }
    const mid = Math.floor((a + b) / 2);
    piece(mid - 0.5, WATER, 0.4, 1, 1.1 - WATER, 2.2, 0x8a8794);
    return [a, b];
  };
  const [ba, bb] = bridge('x', 1, 4, 16);
  bridge('z', 1, -12, -3);
  bridge('x', 14, 7, 20);

  yield;
  // ---------------- casas ----------------
  /** Casa miúda: corpo, telhado em degraus, porta e janelas. */
  const hut = (x: number, z: number, w: number, d: number, h: number, wall: number, roof: number, face: 1 | -1 = 1): void => {
    rect(x - 1, z - 1, x + w + 1, z + d + 1);
    B(x, 0, z, w, h, d, wall);
    B(x - 0.4, h, z - 0.4, w + 0.8, 0.7, d + 0.8, roof);
    for (let i = 0; d - 1 - i * 2 > 0; i++) k.brick(x, h + 0.7 + i, z + 0.5 + i, w, 1, d - 1 - i * 2, roof);
    const fz = face > 0 ? z + d : z - 0.15;
    B(x + w / 2 - 0.55, 0, fz, 1.1, 1.9, 0.15, 0x3d2a22);
    for (let y = 1; y < h; y += 2) {
      glow(x + 0.35, y, fz, 0.8, 0.9, 0.15); glow(x + w - 1.15, y, fz, 0.8, 0.9, 0.15);
      glow(x - 0.15, y, z + d / 2 - 0.45, 0.15, 0.9, 0.9); glow(x + w, y, z + d / 2 - 0.45, 0.15, 0.9, 0.9);
    }
  };
  // cidade: quatro fileiras de casas viradas para as ruas
  const walls = [0xf0d9a8, 0xf4f0e6, 0x9fc4e8, 0xe9a0a8, 0xbfe0a0, 0xf3c65a, 0xd7c4f0, 0xe58f6a];
  const roofs = [0xd9482f, 0x3f6fb0, 0x8a4a35, 0x2f8a7a, 0x6b4ca0, 0xe0782f];
  let q = 0;
  for (const [z, face] of [[-7, 1], [-1, 1], [8, -1], [15, -1]] as const) {
    for (const x of [-38, -31, -24, -18]) {
      if ((z === -7 && x === -18) || (z === 15 && x === -18)) continue;
      const tall = z < 0 && (x === -31 || x === -24);
      const c = cells.get(key(x, z));
      if (!c || c.h > 0) continue;
      hut(x + (q % 2), z, x === -18 ? 4 : 5, 4, tall ? 5 : q % 3 === 0 ? 4 : 3, walls[(q * 3 + 1) % walls.length]!, roofs[(q * 5 + 2) % roofs.length]!, face);
      q++;
    }
  }
  // igreja da cidade
  hut(-18, -8, 4, 5, 4, 0xe9e2d2, 0x35609a);
  B(-17, 4, -7, 2, 6, 2, 0xe9e2d2); B(-17.4, 10, -7.4, 2.8, 0.8, 2.8, 0x35609a); B(-16.8, 10.8, -6.8, 1.6, 1.2, 1.6, 0x35609a); B(-16.2, 12, -6.2, 0.4, 1.4, 0.4, 0xffc21f);
  glow(-16.5, 7.5, -5, 1, 1.2, 0.15, 0xfff1c4);
  // mercado: barracas listradas
  rect(-20, 14, -14, 20);
  [[-19, 15, 0xe8412c], [-16, 16, 0x2d6cdf], [-19, 18, 0x2fb45a], [-12, 9, 0xffa21f], [-9.5, 11, 0x9b5de5]].forEach(([x, z, c]) => {
    B(x!, 0, z!, 2, 0.8, 1, 0x8b5e3a);
    B(x!, 0.8, z!, 0.2, 1.4, 0.2, 0x5a3b2c); B(x! + 1.8, 0.8, z!, 0.2, 1.4, 0.2, 0x5a3b2c);
    for (let i = 0; i < 4; i++) B(x! - 0.2 + i * 0.6, 2.2, z! - 0.3, 0.6, 0.45, 1.7, i % 2 ? 0xfdf3e0 : c!);
  });

  yield;
  // ---------------- praça ----------------
  const cx = -5, cz = 3;
  for (const [dx, dz, w, d] of [[-3, -3, 6, 1], [-3, 2, 6, 1], [-3, -2, 1, 4], [2, -2, 1, 4]] as const) B(cx + dx, 0, cz + dz, w, 0.9, d, 0x9aa0ab);
  B(cx - 2, 0, cz - 2, 4, 0.55, 4, 0x35bde6);
  B(cx - 0.6, 0.5, cz - 0.6, 1.2, 2.6, 1.2, 0xc9cbd4);
  k.brick(cx - 0.5, 3.1, cz - 0.5, 1, 1, 1, 0x7ff0ff, { glow: 'lamp' });
  k.halo(cx, 3.6, cz); k.pool(cx, 0, cz, 7);
  for (const [x, z, c] of [[-10, -1, 0xe8412c], [-1, -1, 0x2d6cdf], [-10, 6, 0xffc21f], [-1, 6, 0x2fb45a]] as const) B(x, 0, z, 2, 0.35, 2, c, true);
  const post = (x: number, z: number): void => {
    B(x - 0.15, 0, z - 0.15, 0.3, 2.6, 0.3, 0x26242a);
    k.brick(x - 0.35, 2.6, z - 0.35, 0.7, 0.7, 0.7, 0xffc247, { glow: 'lamp' });
    k.halo(x, 3, z); k.pool(x, 0, z, 3);
  };
  for (const [x, z] of [[-11.5, -2.5], [1.5, -2.5], [-11.5, 8.5], [1.5, 8.5], [-22, 3], [-31, 3], [-39, 7], [7, 0], [5, 21], [-15.5, 27], [-20, -12], [10, -9], [20, -6], [16, 16], [34, -2]] as const) post(x, z);

  yield;
  // ---------------- cachoeira ----------------
  rect(-14, -23, -4, -15);
  for (let x = -10; x < -7; x++) {
    B(x, WATER, -23, 1, 12 - WATER + 0.05, 0.35, x & 1 ? 0x6fd0f5 : 0x49bdee);
    for (let i = 0; i < 5; i++) {
      k.mover(0xeafaff, (t, m) => {
        const f = (t * 0.6 + i / 5 + hash(x, i)) % 1;
        m.makeScale(0.5, 1.5, 0.3).setPosition(x + 0.3 + hash(i, x) * 0.4, 12 - f * f * 12.2, -22.55);
      });
    }
  }
  for (let i = 0; i < 10; i++) {
    k.mover(0xffffff, (t, m) => {
      const f = (t * 0.8 + i * 0.31) % 1, s = 1.1 * (1 - f * 0.6);
      m.makeScale(s, s * 0.7, s).setPosition(-10.7 + (i % 5) * 0.9 + Math.sin(i * 7) * 0.4, WATER + f * 1.2, -22 + f * 1.6 + (i > 4 ? 0.8 : 0));
    });
  }

  yield;
  // ---------------- entrada da mina ----------------
  rect(-29, -20, -19, -15);
  B(-26.5, 0, -20.05, 5, 4.6, 0.2, 0x14111a);
  for (const x of [-27.3, -21.7]) B(x, 0, -20, 1, 5, 1, 0x8a5a36);
  for (let i = 0; i < 9; i++) B(-27.3 + i * 0.73, 5, -20, 0.74, 0.9, 1.1, i % 2 ? 0xffc21f : 0x24222a);
  glow(-25.5, 0.3, -19.85, 3, 2.8, 0.1, 0xb0561c);
  for (const x of [-25.2, -23.2]) B(x, 0, -19.5, 0.3, 0.2, 5, 0x55525c);
  B(-25.3, 0.5, -17.5, 2.6, 1.3, 1.8, 0x55525c); B(-24.9, 1.6, -17.2, 1.8, 0.7, 1.2, 0xffc21f);
  post(-28, -18.5); post(-20, -18.5);

  yield;
  // ---------------- castelo ----------------
  const stone = 0xc9c3b4, stone2 = 0xb4ad9e, y0 = 7;
  rect(13, -33, 31, -8);
  const crown = (x: number, z: number, w: number, d: number, y: number): void => {
    for (let i = 0; i < w; i += 2) { B(x + i, y, z, 1, 0.9, 0.8, stone); B(x + i, y, z + d - 0.8, 1, 0.9, 0.8, stone); }
    for (let i = 2; i < d - 1; i += 2) { B(x, y, z + i, 0.8, 0.9, 1, stone); B(x + w - 0.8, y, z + i, 0.8, 0.9, 1, stone); }
  };
  B(15, y0, -30, 15, 4, 1, stone2); B(15, y0, -30, 1, 4, 13, stone); B(29, y0, -30, 1, 4, 13, stone);
  B(15, y0, -18, 6, 4, 1, stone2); B(23, y0, -18, 7, 4, 1, stone2); B(21, y0 + 3, -18, 2, 1, 1, stone2);
  crown(15, -30, 15, 13, y0 + 4);
  B(21, y0, -17.95, 2, 3, 0.2, 0x4a2f22);
  for (const [x, z] of [[14, -31], [28, -31], [14, -19], [28, -19]] as const) {
    B(x, y0, z, 3, 8, 3, stone);
    for (let i = 0; i < 4; i++) B(x - 0.4 + i * 0.5, y0 + 8 + i * 1.1, z - 0.4 + i * 0.5, 3.8 - i, 1.1, 3.8 - i, i % 2 ? 0xb83a28 : 0xd9482f);
    glow(x + 1.1, y0 + 4.5, z + 3, 0.8, 1.4, 0.15); glow(x + 1.1, y0 + 4.5, z - 0.15, 0.8, 1.4, 0.15);
  }
  B(18, y0, -28, 8, 8, 6, stone);
  crown(18, -28, 8, 6, y0 + 8);
  B(20, y0 + 8, -27, 4, 3, 4, stone2);
  for (let i = 0; i < 5; i++) B(19.4 + i * 0.55, y0 + 11 + i, -27.6 + i * 0.55, 5.2 - i * 1.1, 1, 5.2 - i * 1.1, i % 2 ? 0x2d5284 : 0x3f6fb0);
  for (const x of [19, 21.6, 24.2]) for (const y of [y0 + 3, y0 + 6]) glow(x, y, -22, 0.9, 1.5, 0.15);
  glow(21.5, y0 + 9, -23, 1, 1.5, 0.15);
  const flag = (x: number, y: number, z: number, hex: number): void => {
    B(x - 0.12, y, z - 0.12, 0.24, 2.4, 0.24, 0xe6e0d2);
    for (let i = 0; i < 3; i++) k.mover(hex, (t, m) => { const w = Math.sin(t * 4 - i) * 0.12 * (i + 1); m.makeScale(0.7, 1.3 - i * 0.2, 0.2).setPosition(x + 0.45 + i * 0.7, y + 1.7 + w * 0.3, z + w); });
  };
  flag(22, y0 + 16, -25, 0xffc21f);
  flag(15.5, y0 + 12.4, -29.5, 0xe8412c); flag(29.5, y0 + 12.4, -29.5, 0xe8412c);

  yield;
  // ---------------- arena ----------------
  const ax = 23, az = 2;
  rect(14, -7, 33, 11);
  for (let x = ax - 9; x < ax + 9; x++) for (let z = az - 9; z < az + 9; z++) {
    const dx = x + 0.5 - ax, dz = z + 0.5 - az, r = Math.hypot(dx, dz);
    if (r > 8.4) continue;
    const gate = Math.abs(dz) < 1.6;
    if (r > 7.2) {
      if (gate) continue;
      const front = dz > 3;
      B(x, 0, z, 1, front ? 2 : 4, 1, (x + z) & 1 ? 0xe2d3b4 : 0xd2c19c, true);
      if (!front && (x + z) % 4 === 0) B(x + 0.2, 4, z + 0.2, 0.6, 1.4, 0.6, (x & 2) ? 0xe8412c : 0x2d6cdf);
    } else if (r > 5.6) { if (!gate) B(x, 0, z, 1, dz > 3 ? 1 : 2, 1, (x + z) % 3 === 0 ? 0xc8553f : 0xa89a80, true); }
    else B(x, 0, z, 1, 0.25, 1, r < 1.2 ? 0xe8412c : (x + z) & 1 ? 0xe6c084 : 0xd9b074);
  }
  for (const dz of [-2.4, 1.6]) { B(ax - 8.8, 0, az + dz, 1.2, 5.5, 0.9, 0x8a3f2c); B(ax + 7.6, 0, az + dz, 1.2, 5.5, 0.9, 0x8a3f2c); }
  B(ax - 8.8, 5.5, az - 2.4, 1.2, 0.9, 4.9, 0xffc21f);

  yield;
  // ---------------- fazenda ----------------
  rect(-31, 18, -2, 36);
  const fields: [number, number, number, number, number, number][] = [
    [-24, 23, 9, 6, 0xf2c94a, 1.1], [-24, 30, 9, 5, 0x3ba03c, 0.7], [-11, 23, 8, 5, 0xe8702f, 0.6], [-11, 29, 8, 5, 0xf2c94a, 1.1],
  ];
  for (const [x, z, w, d, hex, h] of fields) {
    for (let j = 0; j < d; j++) {
      for (let i = 0; i < w; i++) if (cells.get(key(x + i, z + j))?.h === 0) {
        B(x + i, 0, z + j, 1, 0.12, 1, 0x8a5a36);
        if (j % 2 === 0) B(x + i + 0.12, 0.12, z + j + 0.15, 0.76, h, 0.7, hex);
      }
    }
    for (let i = 0; i <= w; i += 3) { B(x + i - 0.15, 0, z - 0.8, 0.3, 1, 0.3, 0xb07c4c); }
    B(x, 0.55, z - 0.75, w, 0.2, 0.2, 0xb07c4c);
  }
  hut(-11, 17, 6, 4, 3, 0xc4392b, 0x5a4a50);
  // moinho
  const wx = -28, wz = 24;
  B(wx - 2, 0, wz - 2, 4, 3, 4, 0xe9e2d2); B(wx - 1.6, 3, wz - 1.6, 3.2, 3, 3.2, 0xe9e2d2); B(wx - 1.2, 6, wz - 1.2, 2.4, 2, 2.4, 0xe9e2d2);
  B(wx - 1.6, 8, wz - 1.6, 3.2, 0.8, 3.2, 0xb83a28); B(wx - 0.9, 8.8, wz - 0.9, 1.8, 0.8, 1.8, 0xb83a28);
  glow(wx - 0.4, 3.8, wz + 1.6, 0.8, 1, 0.15);
  for (let b = 0; b < 4; b++) {
    const m4 = new THREE.Matrix4(), a4 = new THREE.Matrix4(), v = new THREE.Vector3();
    for (const [dist, sx, sy, hex] of [[2.6, 0.3, 5, 0x6d4830], [3.3, 1.3, 3.4, 0xfdf3e0]] as const) {
      k.mover(hex, (t, m) => {
        m4.makeRotationZ(t * 0.9 + (b * Math.PI) / 2);
        m.makeTranslation(wx, 7, wz + 2 + dist * 0.02).multiply(m4).multiply(a4.makeTranslation(sx > 1 ? 0.6 : 0, dist, 0)).scale(v.set(sx, sy, 0.2));
      });
    }
  }
  B(wx - 0.4, 6.6, wz + 1, 0.8, 0.8, 1, 0x26242a);
  for (const [x, z] of [[-13, 34], [-27, 29], [-26, 30.4]] as const) B(x, 0, z, 1.3, 1.1, 1.3, 0xf2c94a, true);

  yield;
  // ---------------- porto ----------------
  rect(-2, 20, 16, 38);
  const pier = (x: number, z0: number, z1: number): void => {
    for (let z = z0; z < z1; z++) {
      if (!cells.has(key(x, z)) || !cells.has(key(x + 2, z))) break;
      B(x, 0, z, 3, 0.45, 1, z & 1 ? 0xb5813f : 0xa06c38);
      if (z % 3 === 0) { B(x - 0.25, WATER, z + 0.2, 0.5, 1.9, 0.5, 0x5a3b2c); B(x + 2.75, WATER, z + 0.2, 0.5, 1.9, 0.5, 0x5a3b2c); }
    }
  };
  pier(3, 29, 40); pier(12, 25, 37);
  hut(-2, 24, 5, 4, 3, 0x9fc4e8, 0x3f4a66);
  hut(7, 22, 4, 4, 3, 0xc99a55, 0x8a4a35);
  for (const [x, z] of [[2, 29], [6, 27.5], [6.8, 28.4], [11, 24]] as const) B(x, 0, z, 1.1, 1.1, 1.1, 0xb5813f, true);
  // guindaste do porto
  B(9, 0, 27.5, 0.8, 7, 0.8, 0xffc21f); B(9.2, 6.2, 27.7, 0.5, 0.5, 5, 0xffc21f); B(9.35, 3.6, 32.2, 0.15, 2.6, 0.15, 0x26242a); B(8.8, 2.6, 31.7, 1.2, 1.1, 1.2, 0xb5813f);
  post(4.5, 39);
  const boat = (pose: (t: number) => THREE.Matrix4, hull: number): void => {
    const parts: Part[] = [
      { o: [0, 0, 0], s: [4.6, 1.2, 2.2], c: hull },
      { o: [2.7, 0.1, 0], s: [1, 1, 1.2], c: hull },
      { o: [0, 0.7, 0], s: [4.8, 0.3, 2.4], c: 0xfdf6e6 },
      { o: [0.2, 3, 0], s: [0.3, 4.4, 0.3], c: 0x5a3b2c },
      { o: [0.2, 3.5, 0], s: [0.2, 3, 3], c: 0xfdf6e6 },
      { o: [0.2, 3.5, 0], s: [0.24, 0.8, 3.02], c: hull },
      { o: [-1.6, 1.3, 0], s: [1.2, 1, 1.6], c: 0x97683a },
    ];
    k.rig(pose, parts);
  };
  const moored = (x: number, z: number, hull: number): void => {
    const m = new THREE.Matrix4();
    boat((t) => m.makeRotationY(-Math.PI / 2).setPosition(x, -0.3 + Math.sin(t * 1.6 + x) * 0.15, z), hull);
  };
  moored(8.3, 34, 0xd9482f); moored(-4, 39.5, 0x2d6cdf);
  const sail = new THREE.Matrix4();
  boat((t) => {
    const a = t * 0.22 + 1;
    return sail.makeRotationY(-a - Math.PI / 2).setPosition(23 + Math.cos(a) * 4.5, -0.3 + Math.sin(t * 2) * 0.15, 31 + Math.sin(a) * 4.5);
  }, 0x2fb45a);
  // ondas
  for (let i = 0, done = 0; i < 900 && done < 70; i++) {
    const x = Math.floor(hash(i, 3) * 2 * N) - N, z = Math.floor(hash(i, 7) * 2 * N) - N;
    const c = cells.get(key(x, z));
    if (!c?.water || c.h > 0 || sea(x, z) < 1) continue;
    done++;
    k.mover(done % 4 ? 0x6fd0f5 : 0xeafaff, (t, m) => { const s = Math.max(0.01, Math.sin(t * 1.4 + i)); m.makeScale(1.6 * s, 0.2, 0.45).setPosition(x + 0.5, WATER + 0.06, z + 0.5); });
  }

  yield;
  // ---------------- floresta e bosques ----------------
  const tree = (x: number, z: number, y: number, s: number, kind: number): void => {
    const leaf = [0x2f8a34, 0x247029, 0x3ba03c, 0x1f6b3a][kind]!;
    B(x - 0.25 * s, y, z - 0.25 * s, 0.5 * s, 1.2 * s, 0.5 * s, 0x7b5236);
    if (kind % 2) {
      // pinheiro
      B(x - 1.2 * s, y + 1 * s, z - 1.2 * s, 2.4 * s, 1.1 * s, 2.4 * s, leaf);
      B(x - 0.85 * s, y + 2.1 * s, z - 0.85 * s, 1.7 * s, 1.1 * s, 1.7 * s, leaf);
      B(x - 0.45 * s, y + 3.2 * s, z - 0.45 * s, 0.9 * s, 1.1 * s, 0.9 * s, leaf);
      k.stud(x, y + 4.3 * s, z, leaf);
    } else {
      B(x - 1.15 * s, y + 1.1 * s, z - 1.15 * s, 2.3 * s, 1.8 * s, 2.3 * s, leaf);
      B(x - 0.7 * s, y + 2.9 * s, z - 0.7 * s, 1.4 * s, 0.8 * s, 1.4 * s, leaf);
      for (const [dx, dz] of [[-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5]] as const) k.stud(x + dx * s, y + 3.7 * s, z + dz * s, leaf);
    }
  };
  let count = 0;
  for (let gx = -N; gx < N; gx += 2.25) for (let gz = -N; gz < N; gz += 2.25) {
    const h = hash(Math.round(gx * 10), Math.round(gz * 10));
    const x = gx + h * 1.2, z = gz + hash(Math.round(gz * 10), Math.round(gx * 10)) * 1.2;
    const c = cells.get(key(Math.floor(x), Math.floor(z)));
    if (!c?.free) continue;
    const dense = c.c === WOODS[0] || c.c === WOODS[1];
    if (!dense && h > (c.h > 0 ? 0.55 : 0.16)) continue;
    // não encosta a copa em estrada nem água
    if ([[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]].some(([dx, dz]) => { const nb = cells.get(key(Math.floor(x + dx!), Math.floor(z + dz!))); return !nb || nb.water; })) continue;
    tree(x, z, c.h, 0.85 + hash(count, 5) * 0.4, Math.floor(hash(count, 9) * 4));
    count++;
  }

  yield;
  // ---------------- gente miúda ----------------
  const figure = (pose: (t: number) => THREE.Matrix4, shirt: number): void => k.rig(pose, [
    { o: [0, 0.27, 0], s: [0.6, 0.55, 0.35], c: 0x2f3b5c },
    { o: [0, 0.9, 0], s: [0.85, 0.7, 0.45], c: shirt },
    { o: [0, 1.5, 0], s: [0.55, 0.5, 0.55], c: 0xffcf8a },
    { o: [0, 1.82, 0], s: [0.62, 0.18, 0.62], c: 0x4a2f22 },
  ]);
  const walk = (ax0: number, az0: number, bx: number, bz: number, y: (x: number) => number, shirt: number, phase: number): void => {
    const m = new THREE.Matrix4(), len = Math.hypot(bx - ax0, bz - az0), dir = Math.atan2(bx - ax0, bz - az0);
    figure((t) => {
      const f = (((t * 1.6) / len + phase) % 2 + 2) % 2, go = f < 1, u = go ? f : 2 - f;
      return m.makeRotationY(go ? dir : dir + Math.PI).setPosition(ax0 + (bx - ax0) * u, y(ax0 + (bx - ax0) * u) + Math.abs(Math.sin(t * 7 + phase * 9)) * 0.15, az0 + (bz - az0) * u);
    }, shirt);
  };
  const shirts = [0xe8412c, 0x2d6cdf, 0xffc21f, 0x9b5de5, 0x2fb45a, 0xf06aa0, 0xff8c1a, 0x35bde6];
  const ground = (): number => 0;
  ([[-10, -2, 0, -2], [-10.5, 0, -10.5, 7], [-9, 8, 0, 7.5], [-12, 5, -28, 5], [-27, 5, -38, 5], [-13, 12, -13, 27], [4, 20, 4, 29], [-12, -10, -22, -14], [21.5, -7, 8, -11], [-22, 21, -14, 21], [32, 2, 38, -1]] as const)
    .forEach(([x, z, bx, bz], i) => walk(x, z, bx, bz, ground, shirts[i % 8]!, i * 0.37));
  // um deles atravessa a ponte, subindo e descendo com o arco
  walk(ba - 2, 2.5, bb + 2, 2.5, (x) => (x < ba || x > bb ? 0 : 0.5 + Math.max(0, Math.min(x - ba - 0.5, bb - x - 0.5, 2)) * 0.55), 0xffc21f, 0.3);
  [[-9, 1], [-1, 6.8], [-9, 4], [-18, 17], [-15, 18], [13, 30], [4, 34]].forEach(([x, z], i) => {
    const m = new THREE.Matrix4().makeRotationY(i * 1.9).setPosition(x!, i > 4 ? 0.45 : 0, z!);
    figure(() => m, shirts[(i + 3) % 8]!);
  });
  // duelo na arena
  for (const side of [-1, 1]) {
    const m = new THREE.Matrix4(), v = new THREE.Vector3(1.4, 1.4, 1.4);
    figure((t) => m.makeRotationY(-side * Math.PI / 2).scale(v).setPosition(ax + side * (1.6 - Math.max(0, Math.sin(t * 2.6 + side)) * 0.6), 0.25 + Math.abs(Math.sin(t * 5 + side)) * 0.25, az), side < 0 ? 0x2d6cdf : 0xe8412c);
  }
  // fumaça e pássaros
  for (const [x, y, z] of [[-30, 8, -6], [-20, 6, 17], [0, 6.5, 25]] as const) {
    B(x - 0.4, y - 2.5, z - 0.4, 0.8, 2.5, 0.8, 0x9f4a3a);
    for (let i = 0; i < 4; i++) k.mover(0xeef2f6, (t, m) => { const f = (t * 0.25 + i / 4) % 1, s = 0.4 + Math.sin(f * Math.PI) * 0.8; m.makeScale(s, s, s).setPosition(x + f * f * 2, y + f * 3.5, z - f); });
  }
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Matrix4();
    const pose = (t: number): THREE.Matrix4 => { const a = t * 0.3 + i * 0.22; return m.makeRotationY(-a - Math.PI / 2).setPosition(14 + Math.cos(a) * (8 + i), 10 + Math.sin(t * 2 + i) * 0.5 - i * 0.6, 28 + Math.sin(a) * (8 + i)); };
    k.rig(pose, [
      { o: [0, 0, 0], s: [1.1, 0.35, 0.4], c: 0xffffff },
      { o: [0.7, 0, 0], s: [0.3, 0.2, 0.2], c: 0xffa21f },
      { o: [0, 0.05, 0.7], s: [0.5, 0.15, 1.1], c: 0xffffff, pivot: [0, 0, 0.2], rot: (t) => [-Math.sin(t * 7 + i) * 0.6, 0, 0] },
      { o: [0, 0.05, -0.7], s: [0.5, 0.15, 1.1], c: 0xffffff, pivot: [0, 0, -0.2], rot: (t) => [Math.sin(t * 7 + i) * 0.6, 0, 0] },
    ]);
  }

  // encaixes do terreno por último e embaralhados: se faltar orçamento, o corte fica espalhado
  yield;
  studs.sort((a, b) => (b[1] > 0 ? 1 : 0) - (a[1] > 0 ? 1 : 0) || hash(a[0] | 0, a[2] | 0) - hash(b[0] | 0, b[2] | 0));
  for (const [x, y, z, hex] of studs) if (cells.get(key(Math.floor(x), Math.floor(z)))?.free !== false || y > 0 || hash(Math.floor(x) + 7, Math.floor(z)) < 0.6) k.stud(x, y, z, col.set(hex).getHex());
}
