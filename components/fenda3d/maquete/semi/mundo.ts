import type { Steps } from '../passos';
import { Scene, cyl, cone } from './kit';
import { ground, stroke, disc, mottle, mix, road, paving, smooth, distTo, sstep, css, type P2 } from './ground';
import { noise } from './tex';
import { miniPine, miniTree, rock, bush, crop } from './nature';
import { stall, fountain, lamp, bench, crate, barrel, fence, well, pier, boats, bridge, people, smoke, walk, stand, type Actor } from './pieces';
import { cottage, castle, arena, mine, barn, windmill, lighthouse, waterfall } from './reino';
import { sign } from './landmarks';

// Mapa grande: um mundo inteiro. Praça de nascimento no centro; cidade a oeste, castelo no morro
// a noroeste, cordilheira com mina e cachoeira ao norte, arena a nordeste, floresta a leste,
// fazenda a sudeste, porto e farol na baía ao sul. Estradas ligam tudo à praça.

const U = 0.17;
const PL: P2 = [0.35, 0.2];
const HILL: P2 = [-2.72, -2.4], HILL_H = 0.62;
const ARENA: P2 = [3.2, -1.3];
const RIVER: P2[] = smooth([[-0.1, -2.02], [-0.55, -1.5], [-1.08, -0.78], [-1.06, 0.2], [-0.78, 1.1], [-0.22, 1.95], [0.1, 2.7], [0.18, 3.5], [0.2, 4.4]], 7);
const RW = 0.42;
const SHELF: P2 = [-0.12, -3.02];
const B1: P2 = [-1.07, 0.38], B2: P2 = [0.1, 2.68];
const BLEN = 0.92, RISE = 0.13;

const ROADS: P2[][] = ([
  // praça → cidade (ponte 1) → borda oeste
  [[PL[0], PL[1]], [-0.6, 0.38], [-1.55, 0.38], [-2.9, 0.42], [-4.25, 0.4]],
  // rua da cidade, até o castelo (norte) e até o porto (sul)
  [[-2.9, 0.42], [-2.9, -0.55], [-2.8, -0.95], [-2.35, -1.2], [-2.38, -1.6], [-2.7, -1.86]],
  [[-2.9, 0.42], [-2.9, 1.75], [-2.7, 2.7], [-2.0, 3.25], [-1.35, 3.45]],
  // praça → mina
  [[PL[0], PL[1]], [0.48, -0.68], [0.9, -1.15], [1.1, -1.45]],
  // praça → arena
  [[PL[0], PL[1]], [1.3, -0.15], [2.0, -0.62], [2.55, -0.98]],
  // praça → floresta
  [[PL[0], PL[1]], [1.4, 0.45], [2.35, 0.7], [3.3, 0.55]],
  // praça → fazenda
  [[PL[0], PL[1]], [0.9, 0.95], [1.45, 1.6], [2.2, 2.02], [3.05, 2.18]],
  // fazenda → ponte 2 → porto
  [[1.45, 1.6], [0.95, 2.4], [0.55, 2.68], [-0.35, 2.68], [-0.8, 2.95], [-1.35, 3.45]],
] as P2[][]).map((l) => smooth(l, 6));

const PIERS: [P2, P2][] = [[[-0.98, 3.62], [-0.55, 4.55]], [[-1.62, 3.8], [-1.38, 4.68]]];
const FIELDS: [number, number, number, number, number, number][] = [
  // x0, z0, x1, z1, terra, cultivo
  [1.55, 2.38, 2.4, 3.15, 0x9a6b42, 0x6fb83c],
  [2.5, 2.38, 3.35, 3.1, 0xd9b25a, 0xf4cf4a],
  [1.55, 3.27, 2.38, 3.98, 0x8a5c3a, 0xef8a36],
  [2.48, 3.22, 3.1, 3.82, 0x9a6b42, 0x4f9e52],
];

const d2 = (x: number, z: number, p: P2) => Math.hypot(x - p[0], z - p[1]);
const peak = (x: number, z: number, cx: number, cz: number, R: number, H: number) => {
  const d = d2(x, z, [cx, cz]) / R;
  if (d >= 1) return 0;
  const a = Math.atan2(x - cx, z - cz);
  const ridge = 1 + Math.sin(a * 5 + cx * 3) * 0.2 * d + Math.sin(a * 11 + d * 6) * 0.1 * d;
  return H * Math.pow(1 - d, 1.25) * ridge + (noise(x * 5, z * 5) - 0.5) * 0.3 * (1 - d) * d * H;
};
const bay = (x: number, z: number) => Math.hypot(x / 2.3, (z - 5.25) / 1.7);

const outline = (a: number) => 5.08 + Math.sin(a * 3 + 1.2) * 0.12 + Math.sin(a * 5 + 0.3) * 0.09 + Math.sin(a * 11) * 0.03;

function height(x: number, z: number): number {
  let h = Math.max(peak(x, z, 0.95, -3.45, 1.75, 2.5), peak(x, z, 2.3, -3.1, 1.35, 1.65), peak(x, z, -0.85, -3.8, 1.3, 1.6));
  // a serra termina antes da borda: o corte da base fica fechado e plano
  if (h > 0) h *= sstep(0.08, 0.55, outline(Math.atan2(x, z)) - Math.hypot(x, z));
  // patamar de rocha de onde cai a cachoeira
  h = Math.max(h, sstep(0.8, 0.62, d2(x, z, SHELF)) * (0.98 + noise(x * 6, z * 6) * 0.06));
  h = Math.max(h, HILL_H * sstep(1.3, 0.78, d2(x, z, HILL)));
  if (z > -2.4) {
    const d = distTo(RIVER, x, z);
    if (d < 0.5) h = -0.22 + (h + 0.22) * sstep(RW / 2 - 0.06, RW / 2 + 0.12, d);
    const pool = d2(x, z, [-0.1, -2.02]);
    if (pool < 0.6) h = -0.22 + (h + 0.22) * sstep(0.28, 0.42, pool);
  }
  const b = bay(x, z);
  if (b < 1.15) h = -0.34 + (h + 0.34) * sstep(0.86, 1.08, b);
  return h;
}

const onBridge = (x: number, z: number): number | null => {
  for (const [bx, bz] of [B1, B2]) {
    if (Math.abs(x - bx) < BLEN / 2 && Math.abs(z - bz) < 0.25) return U * 0.06 + RISE * (1 - ((2 * (x - bx)) / BLEN) ** 2);
  }
  return null;
};
const floorAt = (x: number, z: number) => onBridge(x, z) ?? Math.max(0, height(x, z));

export function* mundo(s: Scene): Steps<number> {
  yield* ground(s, {
    outline, height, res: 112, tex: 1536, bottom: -0.66,
    color: (x, z, h) => {
      const slope = Math.hypot(height(x + 0.06, z) - h, height(x, z + 0.06) - h) / 0.06;
      if (h < -0.02) return mix(0xe4d093, 0x5f8f80, sstep(-0.04, -0.24, h));
      if (h > 1.28 + noise(x * 4, z * 4) * 0.4) return slope > 2.4 ? 0xd4dae2 : 0xfbfdff;
      const forest = Math.hypot((x - 3.4) / 1.8, (z - 0.55) / 1.5);
      const grass = mix(mix(0x8cc04c, 0xa9d35a, noise(x * 1.3, z * 1.3)), 0x578f3c, sstep(1.15, 0.8, forest));
      if (h > 0.12 && slope > 0.75) {
        // estrias de rocha descendo a encosta e capim nas partes baixas
        const strata = mix(mix(0xa8998a, 0x6f655f, noise(x * 6 + h * 3, z * 6)), 0xc0b19c, sstep(0.55, 0.85, noise(h * 9 + noise(x * 2, z * 2) * 2, 3.3)));
        return h < 0.45 ? mix(0x6f9a46, strata, sstep(0.14, 0.45, h)) : strata;
      }
      if (h > 0.55 && d2(x, z, HILL) > 1.3) return mix(grass, 0x93877a, sstep(0.55, 1.0, h));
      const coast = bay(x, z);
      if (coast < 1.2 && h < 0.06) return 0xf0d995;
      if (z > -2.2 && distTo(RIVER, x, z) < RW / 2 + 0.14) return 0xd8c98a;
      return grass;
    },
    *paint(g) {
      for (let k = 0; k < 3; k++) { yield; mottle(g, s.rand, 5, 300, 0.16, (x, z) => [-0.17, 0, 0.17].every((dx) => [-0.17, 0, 0.17].every((dz) => height(x + dx, z + dz) === 0))); }
      yield;
      // chão da cidade, do porto, da fazenda
      disc(g, -2.9, 0.45, 1.55, 'rgba(216,203,176,.55)');
      disc(g, -1.45, 3.4, 0.55, css(0xcbb995));
      for (const [x0, z0, x1, z1, earth] of FIELDS) {
        g.fillStyle = css(earth);
        g.fillRect(x0, z0, x1 - x0, z1 - z0);
        g.strokeStyle = 'rgba(60,36,16,.4)';
        g.lineWidth = 0.035;
        for (let z = z0 + 0.07; z < z1; z += 0.13) { g.beginPath(); g.moveTo(x0, z); g.lineTo(x1, z); g.stroke(); }
      }
      yield;
      // riacho no alto do patamar
      stroke(g, smooth([[-0.55, -3.65], [-0.25, -3.1], [-0.12, -2.4]]), 0.24, css(0x3fb4cc));
      for (const l of ROADS) road(g, l, 0.2, s.rand);
      for (const l of [ROADS[0], ROADS[1], ROADS[2]]) stroke(g, l, 0.13, css(0xd8cdb6, 0.8));
      paving(g, PL[0], PL[1], 0.78, s.rand, 0xd9ccb2);
      paving(g, -2.9, 0.42, 0.34, s.rand);
      disc(g, ARENA[0], ARENA[1], 1.0, css(0xd5bd8c));
      disc(g, 3.45, 0.55, 0.42, css(0xb8a46a));
      disc(g, 1.11, -1.52, 0.4, css(0x9d8c74));
      yield;
      // espuma nas margens da baía
      const ring: P2[] = [];
      for (let i = 0; i <= 60; i++) {
        const a = Math.PI * (0.5 + i / 60);
        ring.push([Math.sin(a) * 2.3 * 0.955, 5.25 + Math.cos(a) * 1.7 * 0.955]);
      }
      stroke(g, ring.filter(([x]) => Math.abs(x - 0.2) > 0.3), 0.06, 'rgba(255,255,255,.85)');
    },
    water: { y: -0.06, color: 0x35b4d2, opacity: 1, scale: 1.3 },
  });

  const put = (x: number, z: number, ry: number, fn: () => void, k = 1) => s.at(x, Math.max(0, height(x, z)), z, ry, U * k, fn);
  const P = Math.PI;

  yield;
  // ---------- praça de nascimento ----------
  put(PL[0], PL[1], 0, () => {
    fountain(s, 0, 0);
    // plataforma de nascimento com anéis acesos
    s.add('stone', cyl(0.95, 1.05, 0.14, 16), 0xe8e0d0, { p: [0.2, 0.07, 2.75] });
    s.add('glass', cyl(0.72, 0.72, 0.05, 16), 0x55e0f0, { p: [0.2, 0.16, 2.75] });
    s.add('stone', cyl(0.5, 0.5, 0.06, 16), 0xe8e0d0, { p: [0.2, 0.17, 2.75] });
    s.add('glass', cyl(0.26, 0.26, 0.07, 10), 0x55e0f0, { p: [0.2, 0.18, 2.75] });
    s.pools.push(s.world({ p: [0.2, 0.22, 2.75], s: 1.6 }));
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * P * 2 + 0.5;
      lamp(s, Math.sin(a) * 3.9, Math.cos(a) * 3.9);
      if (k % 2 === 0) bench(s, Math.sin(a + 0.5) * 3.3, Math.cos(a + 0.5) * 3.3, a + 0.5 + P);
    }
    stall(s, -2.9, 1.2, 1.1, 0x2f6fd8);
  });

  yield;
  // ---------- cidade ----------
  const roofs = [0xc8553d, 0x3f7a9e, 0xb8503a, 0x8a4f7a, 0x3f8a6a, 0xd9772f, 0xa8433a];
  const walls = [0xfbe4bd, 0xcfe3ea, 0xf7cdb4, 0xfdf0d0, 0xd8ebc4, 0xf4d0da, 0xffe2a0];
  // [x, z, giro, andares altos]
  const town: [number, number, number, number?][] = [
    [-4.15, 0.02, 0], [-3.65, 0.02, 0, 1], [-3.22, -0.02, 0], [-2.5, -0.02, 0], [-2.03, 0.0, 0, 1], [-1.6, -0.08, 0],
    [-4.15, 0.82, P], [-3.68, 0.82, P], [-3.24, 0.82, P, 1], [-1.62, 0.82, P],
    [-4.0, -0.55, 0], [-3.42, -0.55, P / 2, 1], [-2.45, -0.58, -P / 2], [-1.9, -0.55, 0],
    [-4.0, 1.42, P / 2], [-3.4, 1.38, P / 2, 1], [-2.46, 1.5, -P / 2], [-1.95, 1.4, -P / 2, 1], [-3.45, 2.0, P / 2], [-2.35, 2.15, P],
    [-3.55, -1.05, 0], [-2.0, -0.98, -0.5], [-3.6, 2.6, 0.6],
  ];
  for (const [i, [x, z, ry, tall]] of town.entries()) { if (i % 3 === 2) yield; put(x, z, ry, () => cottage(s, {
    w: i % 3 === 0 ? 3.3 : 2.7, d: 2.3, h: tall ? 3.1 : 1.8, roofH: tall ? 1.3 : 1.55,
    wall: walls[i % 7], roof: roofs[(i * 3) % 7], smoke: i % 4 === 1,
  })); }
  // torre da prefeitura com relógio
  put(-4.45, 0.44, P / 2, () => {
    s.box('paint', 2.0, 5.2, 2.0, 0xf6ead2, [0, 2.6, 0], undefined, 0.15, 0.2);
    s.add('roof', cone(1.7, 2.6, 4), 0x3f6f8f, { p: [0, 6.5, 0], r: [0, P / 4, 0] });
    for (const [dx, dz] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
      s.add('glass', cyl(0.62, 0.62, 0.1, 10), 0xfff6dc, { p: [dx * 1.02, 4.1, dz * 1.02], r: [P / 2, Math.atan2(dx, dz), 0] });
    }
  });
  // mercado
  put(-2.28, 0.92, 0, () => stall(s, 0, 0, 0, 0xd0463b));
  put(-1.98, 0.9, 0, () => stall(s, 0, 0, 0, 0x2f9a6a));
  put(-2.55, 0.92, 0, () => stall(s, 0, 0, 0, 0xf2a62a), 0.9);
  put(-2.0, 0.66, 0, () => { crate(s, 0, 0, 0, 0.7); barrel(s, 0.9, 0, 0.2); });
  put(-2.9, 0.42, 0, () => well(s, 0, 0), 0.9);
  put(-2.55, 0.62, 0, () => lamp(s, 0, 0));
  put(-3.55, 0.22, 0, () => lamp(s, 0, 0));
  put(-1.7, 0.6, 0, () => lamp(s, 0, 0));

  yield;
  // ---------- castelo ----------
  s.at(HILL[0], HILL_H - 0.01, HILL[1], 0.42, U * 1.02, () => castle(s));

  yield;
  // ---------- mina, cachoeira ----------
  s.at(1.16, 0.03, -1.9, -0.18, U * 1.45, () => mine(s));
  waterfall(s, [[-0.12, 1.02, -2.46], [-0.11, 0.97, -2.3], [-0.1, 0.55, -2.2], [-0.1, -0.05, -2.14]], 0.34);
  for (const [x, y, z, r] of [[-0.45, 0.05, -2.2, 0.22], [-0.52, 0.5, -2.36, 0.24], [-0.42, 0.95, -2.44, 0.14], [0.27, 0.05, -2.22, 0.24], [0.33, 0.52, -2.36, 0.22], [0.22, 0.95, -2.44, 0.13], [-0.72, 0, -2.0, 0.14], [0.55, 0, -2.0, 0.16], [0.3, 0, -1.72, 0.09], [-0.55, 0, -1.78, 0.08]]) rock(s, x, y, z, r);

  yield;
  // ---------- arena ----------
  const gate = Math.atan2(2.55 - ARENA[0], -0.98 - ARENA[1]);
  put(ARENA[0], ARENA[1], 0, () => arena(s, gate));

  yield;
  // ---------- floresta: cabana na clareira ----------
  put(3.62, 0.42, -P / 2, () => cottage(s, { w: 3, roof: 0x6f4a35, wall: 0xc99a62, smoke: true }));
  put(3.38, 0.82, 0, () => {
    s.add('glass', cone(0.34, 0.8, 5), 0xff8a1e, { p: [0, 0.4, 0] });
    for (let k = 0; k < 3; k++) s.add('wood', cyl(0.12, 0.12, 1.1, 5), 0x6b4428, { p: [0, 0.12, 0], r: [P / 2, k * 2.1, 0] });
    s.pools.push(s.world({ p: [0, 0.1, 0], s: 2.2 }));
  });

  yield;
  // ---------- fazenda ----------
  put(2.72, 1.72, 0, () => barn(s));
  put(1.98, 1.45, 0.3, () => cottage(s, { wall: 0xfff0d2, roof: 0x3f8a6a, smoke: true }));
  put(3.72, 2.55, -0.7, () => windmill(s));
  for (const [x0, z0, x1, z1, , plant] of FIELDS) {
    yield;
    for (let x = x0 + 0.08; x < x1 - 0.03; x += 0.14) for (let z = z0 + 0.07; z < z1 - 0.03; z += 0.13) crop(s, x, 0, z + (s.rand() - 0.5) * 0.02, 0.07 + s.rand() * 0.025, plant);
  }
  s.at(0, 0, 0, 0, U, () => {
    const u = (x: number, z: number): P2 => [x / U, z / U];
    fence(s, u(1.45, 2.27), u(3.45, 2.27), 0xd8b98a);
    fence(s, u(3.45, 2.27), u(3.45, 3.15), 0xd8b98a);
    fence(s, u(1.45, 4.08), u(2.45, 4.08), 0xd8b98a);
  });
  put(3.12, 3.42, 0.4, () => {
    for (const [x, z] of [[0, 0], [1.2, 0.4], [0.4, 1.3]]) s.add('paint', cyl(0.55, 0.55, 0.8, 9), 0xecc75a, { p: [x, 0.42, z], r: [P / 2, x, 0] });
  });

  yield;
  // ---------- porto e farol ----------
  for (const [a, b] of PIERS) {
    const x = a[0] / U, z = a[1] / U;
    s.at(0, 0, 0, 0, U, () => pier(s, [x, z], [b[0] / U, b[1] / U], 0.012 / U, 1.15, 2.2));
  }
  put(-1.92, 3.28, 0.45, () => cottage(s, { w: 4.2, d: 2.6, h: 2.1, roof: 0x55708a, wall: 0xd9a066 }));
  put(-1.22, 3.02, 0.2, () => cottage(s, { w: 3, roof: 0xb8503a, wall: 0xcfe3ea }));
  put(-2.28, 3.78, 0.8, () => cottage(s, { w: 3.2, roof: 0x8a4f7a, wall: 0xfbe4bd }));
  put(-1.42, 3.56, 0, () => {
    crate(s, 0, 0, 0, 0.8); crate(s, 0.9, 0, 0.3, 0.7, 0.7); crate(s, 0.2, 0.8, 0.1, 0.6, 0.2); barrel(s, -0.9, 0, 0.2); barrel(s, -1.3, 0, 0.7);
    lamp(s, 1.9, 0.5); lamp(s, -2.0, 0.6);
    sign(s, 'PORTO', 0.2, 2.1, -0.4, 2.6, 0.8);
    for (const e of [-1, 1]) s.slab('wood', 0.16, 1.9, 0.16, 0x6b4428, [0.2 + e * 1.2, 0.95, -0.47]);
  });
  put(1.78, 4.2, -0.3, () => lighthouse(s));
  for (const [x, z, r] of [[1.55, 4.42, 0.16], [2.02, 4.4, 0.13], [1.98, 3.98, 0.1]]) rock(s, x, Math.max(-0.08, height(x, z)), z, r);
  boats(s, [
    { x: -0.32, y: -0.1, z: 4.18, ry: 0.42, s: 0.2, color: 0xc9433a, sail: 0xfff8ea },
    { x: 0.55, y: -0.1, z: 4.68, ry: -1.2, s: 0.23, color: 0x2f6fa8, sail: 0xf6e2b0 },
    { x: -1.02, y: -0.1, z: 4.42, ry: 0.25, s: 0.18, color: 0x3f8a6a },
    { x: 0.85, y: -0.1, z: 3.98, ry: 2.3, s: 0.16, color: 0xf2b736, sail: 0xfff8ea },
    { x: -0.55, y: -0.1, z: -1.45, ry: 2.4, s: 0.085, color: 0x8a5a36 },
  ]);

  yield;
  // ---------- pontes ----------
  for (const [x, z] of [B1, B2]) s.at(x, 0, z, 0, U, () => bridge(s, BLEN / U, 0.36 / U, RISE / U));

  yield;
  // ---------- florestas e árvores ----------
  const built: [number, number, number][] = [
    ...town.map(([x, z]) => [x, z, 0.34] as [number, number, number]),
    [PL[0], PL[1], 0.95], [ARENA[0], ARENA[1], 1.1], [3.55, 0.5, 0.48], [HILL[0], HILL[1], 0.95], [2.85, 1.75, 0.55], [1.98, 1.45, 0.4], [3.72, 2.55, 0.45],
    [-1.6, 3.35, 0.95], [-2.28, 3.78, 0.4], [1.78, 4.2, 0.4], [1.14, -1.7, 0.62], [-4.45, 0.44, 0.4], [3.6, 3.3, 0.35], [-2.2, 0.9, 0.5], [-0.1, -2.1, 0.6],
  ];
  const free = (x: number, z: number, pad: number) => {
    if (Math.hypot(x, z) > outline(Math.atan2(x, z)) - 0.14) return false;
    const h = height(x, z);
    if (h < 0 || h > 1.0 || bay(x, z) < 1.16 || distTo(RIVER, x, z) < RW / 2 + 0.14) return false;
    if (built.some(([bx, bz, r]) => Math.hypot(x - bx, z - bz) < r)) return false;
    if (FIELDS.some(([x0, z0, x1, z1]) => x > x0 - 0.15 && x < x1 + 0.15 && z > z0 - 0.15 && z < z1 + 0.15)) return false;
    return ROADS.every((l) => distTo(l, x, z) > pad);
  };
  /** espalha árvores numa elipse, numa grade sorteada */
  const grove = function* (cx: number, cz: number, rx: number, rz: number, step: number, keep: number, leaf = 0.12): Steps<void> {
    for (let x = cx - rx; x <= cx + rx; x += step) { yield; for (let z = cz - rz; z <= cz + rz; z += step) {
      const px = x + (s.rand() - 0.5) * step * 0.8, pz = z + (s.rand() - 0.5) * step * 0.8;
      if (((px - cx) / rx) ** 2 + ((pz - cz) / rz) ** 2 > 1 || s.rand() > keep || !free(px, pz, 0.19)) continue;
      const y = height(px, pz) - 0.01;
      if (s.rand() < leaf) miniTree(s, px, y, pz, 0.27 + s.rand() * 0.1);
      else miniPine(s, px, y, pz, 0.3 + s.rand() * 0.17);
    } }
  };
  yield* grove(3.45, 0.55, 1.65, 1.35, 0.205, 0.97); // floresta densa
  yield* grove(4.3, -0.5, 0.8, 0.9, 0.22, 0.9);
  yield* grove(4.35, 1.8, 0.7, 0.8, 0.23, 0.85);
  yield* grove(2.1, -0.05, 0.6, 0.45, 0.24, 0.8);
  yield* grove(1.9, -2.15, 0.7, 0.5, 0.22, 0.8, 0);
  yield* grove(-1.5, -2.9, 0.8, 0.9, 0.23, 0.75, 0);
  yield* grove(-4.1, -1.35, 0.75, 0.95, 0.26, 0.8, 0.3);
  yield* grove(3.5, -2.7, 0.9, 0.7, 0.24, 0.8, 0);
  yield* grove(-3.7, 2.9, 0.9, 0.9, 0.3, 0.75, 0.6);
  yield* grove(-0.1, 1.05, 0.7, 0.6, 0.3, 0.6, 1);
  yield* grove(-1.55, 2.3, 0.65, 0.65, 0.3, 0.7, 0.8);
  yield* grove(1.0, 3.3, 0.45, 0.6, 0.27, 0.6, 1);
  yield;
  for (let i = 0; i < 90; i++) {
    const x = (s.rand() - 0.5) * 9.6, z = (s.rand() - 0.5) * 9.6;
    if (free(x, z, 0.2)) miniTree(s, x, height(x, z) - 0.01, z, 0.2 + s.rand() * 0.12);
  }
  yield;
  // pinheiros subindo a montanha e pedras nas encostas
  for (let i = 0; i < 160; i++) {
    const x = -1.9 + s.rand() * 5.3, z = -4.7 + s.rand() * 2.8;
    if (Math.hypot(x, z) > outline(Math.atan2(x, z)) - 0.14) continue;
    const h = height(x, z);
    if (h < 0.12 || d2(x, z, SHELF) < 0.85 || d2(x, z, HILL) < 1.35 || d2(x, z, [1.16, -1.9]) < 0.55) continue;
    if (h < 0.75) miniPine(s, x, h - 0.05, z, 0.22 + s.rand() * 0.12);
    else if (h < 1.3 && i % 3 === 0) rock(s, x, h - 0.05, z, 0.07 + s.rand() * 0.07);
  }
  yield;
  for (let i = 0; i < 50; i++) {
    const x = (s.rand() - 0.5) * 9.6, z = (s.rand() - 0.5) * 9.6;
    if (!free(x, z, 0.16)) continue;
    bush(s, x, height(x, z), z, 0.05 + s.rand() * 0.04);
  }

  yield;
  // ---------- moradores ----------
  const route = (i: number, speed: number, phase: number) => walk(ROADS[i], floorAt, speed, phase);
  const actors: Actor[] = [
    route(0, 0.1, 0.05), route(0, 0.12, 0.45), route(0, 0.09, 0.8), route(0, 0.08, 1.4),
    route(1, 0.09, 0.2), route(1, 0.08, 0.7), route(2, 0.1, 0.1), route(2, 0.09, 0.6),
    route(3, 0.09, 0.3), route(3, 0.1, 0.75), route(4, 0.11, 0.15), route(4, 0.09, 0.65),
    route(5, 0.1, 0.4), route(5, 0.09, 0.9), route(6, 0.1, 0.25), route(6, 0.09, 0.7),
    route(7, 0.1, 0.35), route(7, 0.09, 0.85),
  ];
  const at = (x: number, z: number, yaw: number, sit = false, lift = 0) => actors.push(stand(x, floorAt(x, z) + lift, z, yaw, sit));
  for (const [dx, dz] of [[0.5, 0.15], [-0.45, 0.3], [-0.3, -0.42], [0.35, -0.45], [0.1, 0.55], [-0.55, -0.1]]) at(PL[0] + dx, PL[1] + dz, Math.atan2(-dx, -dz));
  for (const [x, z] of [[-2.3, 1.1], [-2.0, 1.08], [-2.55, 1.08], [-2.85, 0.75]]) at(x, z, P);
  at(-1.1, 3.55, 0.6); at(-0.62, 4.42, 1.9, true); at(2.3, 2.3, 0.2); at(3.05, 2.3, -1.0);
  // lutadores e plateia na arena
  const fight = actors.length;
  for (const e of [0, 1]) actors.push((t) => {
    const u = t * 0.5 + e * P, r = 0.16;
    return { x: ARENA[0] + Math.cos(u) * r, y: 0.025, z: ARENA[1] + Math.sin(u) * r, yaw: Math.atan2(-Math.cos(u), -Math.sin(u)), walk: 0.4, fight: e + 1 };
  });
  for (let k = 0; k < 10; k++) {
    const a = gate + 0.9 + k * 0.5, r = (k % 2 ? 4.05 : 4.65) * U;
    actors.push(stand(ARENA[0] + Math.sin(a) * r, U * (k % 2 ? 1.35 : 1.95), ARENA[1] + Math.cos(a) * r, a + P));
  }
  const shirts: number[] = [];
  shirts[fight] = 0xd8322a;
  shirts[fight + 1] = 0x2f6fd8;
  people(s, U * 1.02, actors, false, shirts, true);

  smoke(s, U);
  return 4.62;
}
