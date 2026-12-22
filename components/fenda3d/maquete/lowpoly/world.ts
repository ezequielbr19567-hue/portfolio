/**
 * Mundo inteiro: um relevo facetado com oito regiões ligadas por estradas.
 * +z é a frente no primeiro quadro. Gente com 0,11 de altura num mapa de 8 de largura.
 */
import type { Steps } from '../passos';
import { Mesher, ring } from './kit';
import type { V } from './kit';
import { folk, floating, ship } from './actors';
import { WINDOW, crag } from './props';
import type { World } from './themes';

type XZ = [number, number];

const G = -0.86; // chão das planícies
const TAU = Math.PI * 2;

const RIVER: XZ[] = [[0.35, -1.95], [0.14, -1.15], [0.56, -0.35], [0.4, 0.55], [0.86, 1.35], [0.7, 2.2], [0.84, 3.0], [0.95, 4.1]];
const POOL: XZ = [0.36, -1.97];
const PLAZA: XZ = [-0.72, 0.12];
const CITY: XZ = [-1.95, 1.5];
const FOREST: XZ = [-2.75, -0.75];
const CASTLE: XZ = [2.3, -1.62];
const ARENA: XZ = [2.55, 0.32];
const FARM: XZ = [2.12, 1.9];
const PEAKS: [number, number, number, number][] = [[-0.95, -2.95, 2.15, 1.32], [0.18, -3.15, 1.55, 1.05], [-2.05, -2.62, 1.3, 1.0], [1.12, -2.98, 0.95, 0.78]];

const ROADS: XZ[][] = [
  [PLAZA, [-1.25, 0.6], [-1.6, 1.15], CITY, [-2.45, 2.0]],
  [PLAZA, [-0.95, -0.55], [-0.9, -1.1], [-0.95, -1.6]],                                   // mina
  [PLAZA, [-0.3, -0.45], [-0.12, -0.9], [0.62, -0.9], [1.3, -0.82], [1.78, -0.8], [1.98, -1.14]], // castelo
  [PLAZA, [0.1, 0.15], [0.84, 0.15], [1.4, 0.3], [1.95, 0.33]],                            // arena
  [PLAZA, [-0.45, 0.8], [-0.14, 1.6], [0.12, 2.35], [0.14, 2.95]],                         // porto
  [[-0.1, 1.72], [0.42, 1.8], [1.12, 1.8], [1.65, 1.72], [2.15, 1.5], [2.3, 0.95]],        // fazenda e volta à arena
  [PLAZA, [-1.4, -0.05], [-2.05, -0.38], [-2.55, -0.7]],                                   // serraria na floresta
  [[-1.25, 0.6], [-0.9, 1.45], [-1.6, 1.15]],                                              // mercado
];
const BRIDGES: [XZ, XZ][] = [[[-0.08, -0.9], [0.62, -0.9]], [[0.1, 0.15], [0.84, 0.15]], [[0.42, 1.8], [1.12, 1.8]]];

function segDist(x: number, z: number, line: XZ[]): [number, number, number] {
  let best = 1e9, bx = 0, bz = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i], [cx, cz] = line[i + 1];
    const dx = cx - ax, dz = cz - az;
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const px = ax + dx * u, pz = az + dz * u, d = Math.hypot(x - px, z - pz);
    if (d < best) { best = d; bx = px; bz = pz; }
  }
  return [best, bx, bz];
}
const roadDist = (x: number, z: number) => Math.min(...ROADS.map((r) => segDist(x, z, r)[0]));
const dist = (x: number, z: number, p: XZ) => Math.hypot(x - p[0], z - p[1]);
const smooth = (a: number, b: number, v: number) => {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** Raio da costa em cada ângulo, com a baía do porto na frente. */
function shoreR(a: number): number {
  const d = Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2));
  const bay = 1 - smooth(0.16, 0.46, Math.abs(d - 0.02));
  return 3.86 + Math.sin(a * 7 + 1) * 0.05 + Math.sin(a * 13) * 0.035 - bay * 0.78;
}

function height(x: number, z: number): number {
  let h = G + Math.sin(x * 3.1 + z * 1.3) * Math.sin(z * 2.7 - x) * 0.018;
  let mt = 0;
  PEAKS.forEach(([px, pz, H, r], i) => {
    const a = Math.atan2(z - pz, x - px);
    const d = Math.hypot(x - px, z - pz) / (r * (1 + Math.sin(a * 5 + i * 2) * 0.13 + Math.sin(a * 3 - i) * 0.09));
    if (d < 1) mt = Math.max(mt, H * Math.pow(1 - d, 1.12));
  });
  // a serra desce em encosta até o mar, sem paredão
  h += Math.min(mt, 0.1 + Math.max(0, shoreR(Math.atan2(z, x)) - Math.hypot(x, z)) * 1.9);
  h += 0.62 * smooth(1.12, 0.72, dist(x, z, CASTLE));
  const water = Math.min(segDist(x, z, RIVER)[0] - 0.17, dist(x, z, POOL) - 0.34);
  if (water < 0) return -1.12;
  if (water < 0.1) h = Math.min(h, -0.93 + (h + 0.93) * (water / 0.1));
  return h;
}

/** Relevo: malha triangular, presa à costa e com paredão até o mar. */
function* terrain(w: World): Steps<void> {
  const { m, rnd } = w;
  const S = 0.132, rows = Math.ceil(4.1 / (S * 0.866));
  const pts: (V | null)[][] = [];
  const outside: boolean[][] = [];
  for (let j = -rows; j <= rows; j++) {
    const row: (V | null)[] = [], out: boolean[] = [];
    const cols = Math.ceil(4.1 / S);
    for (let i = -cols; i <= cols; i++) {
      let x = (i + (j & 1 ? 0.5 : 0)) * S + (rnd() - 0.5) * S * 0.45;
      let z = j * S * 0.866 + (rnd() - 0.5) * S * 0.45;
      const R = shoreR(Math.atan2(z, x)), r = Math.hypot(x, z);
      if (r > R + S) { row.push(null); out.push(true); continue; }
      out.push(r > R);
      if (r > R - S * 0.35) { x *= R / r; z *= R / r; }
      // alinha as margens do rio
      const [d, bx, bz] = segDist(x, z, RIVER);
      if (Math.abs(d - 0.215) < 0.07 && d > 0.001) { x = bx + ((x - bx) / d) * 0.215; z = bz + ((z - bz) / d) * 0.215; }
      let y = height(x, z);
      if (y > G + 0.1) y += (rnd() - 0.5) * Math.min(0.13, (y - G) * 0.2);
      row.push([x, y, z]);
    }
    if ((j & 7) === 0) yield;
    pts.push(row);
    outside.push(out);
  }

  const edges = new Map<string, [V, V, number]>();
  const edge = (a: V, b: V) => {
    const k = [`${a[0].toFixed(3)},${a[2].toFixed(3)}`, `${b[0].toFixed(3)},${b[2].toFixed(3)}`].sort().join('|');
    const e = edges.get(k);
    if (e) e[2]++; else edges.set(k, [a, b, 1]);
  };
  const pick = (c: number[]) => c[Math.floor(rnd() * c.length)];
  const paint = (a: V, b: V, c: V): number => {
    const x = (a[0] + b[0] + c[0]) / 3, y = (a[1] + b[1] + c[1]) / 3, z = (a[2] + b[2] + c[2]) / 3;
    const steep = Math.max(a[1], b[1], c[1]) - Math.min(a[1], b[1], c[1]);
    const mountain = z < -1.55 && x < 1.9;
    if (y < -0.95) return pick([0xc9b98e, 0xbfae86]);
    if (mountain) {
      if (y > 0.2 + Math.sin(x * 9) * 0.12) return pick([0xf2f6ff, 0xe6edfb, 0xffffff]);
      if (y > -0.3 || steep > 0.15) return pick([0x9a9db0, 0xaaadc0, 0x8d90a4]);
      if (y > -0.72) return pick([0x5b9046, 0x67994c, 0x7c9468]);
    }
    if (steep > 0.11 && dist(x, z, CASTLE) < 1.25) return pick([0x7d889f, 0x6b748a, 0x8c95aa]);
    if (Math.hypot(x, z) > shoreR(Math.atan2(z, x)) - 0.14) return pick([0xdcc7a5, 0xe3d0ae]);
    if (dist(x, z, FOREST) < 1.15 || dist(x, z, [-2.2, -1.65]) < 0.7) return pick([0x3f7a3c, 0x477f3f, 0x396f38]);
    if (dist(x, z, CITY) < 1.05) return pick([0x86a85c, 0x93b064, 0x9fae70]);
    return pick([0x6cae4c, 0x63a447, 0x77b755, 0x6aaa4a]);
  };
  const tri = (j: number, i: number, k: number, l: number, n: number, o: number) => {
    const a = pts[j][i], b = pts[k][l], c = pts[n][o];
    if (!a || !b || !c) return;
    if (outside[j][i] && outside[k][l] && outside[n][o]) return;
    m.tri(a, b, c, paint(a, b, c));
    edge(a, b); edge(b, c); edge(c, a);
  };
  for (let j = 0; j < pts.length - 1; j++) {
    if ((j & 7) === 7) yield;
    for (let i = 0; i < pts[j].length - 1; i++) {
      // linhas pares e ímpares deslocadas meio passo
      if ((j - rows) & 1) { tri(j, i, j, i + 1, j + 1, i + 1); tri(j, i, j + 1, i + 1, j + 1, i); }
      else { tri(j, i, j, i + 1, j + 1, i); tri(j, i + 1, j + 1, i + 1, j + 1, i); }
    }
  }
  yield;
  // paredão da costa e espuma
  for (const [a, b, n] of edges.values()) {
    if (n > 1) continue;
    if (a[1] < -1.02 && b[1] < -1.02) continue;
    const rock = a[1] > -0.6 || b[1] > -0.6;
    m.quad([a[0], -1.14, a[2]], [b[0], -1.14, b[2]], b, a, rock ? 0x4c5670 : 0x8a7a66, rock ? 0x7d889f : 0xcbb58c);
    if (segDist(a[0], a[2], RIVER)[0] < 0.3) continue;
    const out = (p: V, d: number): V => { const r = Math.hypot(p[0], p[2]); return [p[0] * (1 + d / r), -0.975, p[2] * (1 + d / r)]; };
    w.foam.quad(out(a, 0), out(b, 0), out(b, 0.085), out(a, 0.085), 0xf4fbff, 0xa9d8f8);
  }
}

/** Caixa girada em torno de y. */
function block(m: Mesher, x: number, y: number, z: number, ry: number, w: number, h: number, d: number, col: number, top = col): void {
  m.at(x, y, z, ry, 1, () => m.box(0, 0, 0, w, h, d, col, top));
}

/** Casinha do mundo; porta em +z local. */
function hut(w: World, x: number, y: number, z: number, ry: number, wx: number, h: number, d: number, wall: number, roof: number): void {
  const m = w.m, a = wx / 2, b = d / 2, rh = wx * 0.42;
  m.at(x, y - 0.02, z, ry, 1, () => {
    m.box(0, 0, 0, wx, h + 0.02, d, wall);
    for (const s of [b, -b]) m.tri([-a, h, s], [a, h, s], [0, h + rh, s], wall);
    for (const s of [-1, 1]) m.quad([s * (a + 0.025), h - 0.012, b + 0.025], [s * (a + 0.025), h - 0.012, -b - 0.025], [0, h + rh + 0.014, -b - 0.025], [0, h + rh + 0.014, b + 0.025], roof);
    m.box(-a * 0.3, 0.02, b + 0.003, 0.055, 0.115, 0.008, 0x5a3626);
  });
  w.glow.at(x, y, z, ry, 1, () => {
    w.glow.box(a * 0.45, 0.065, b + 0.005, 0.07, 0.065, 0.008, WINDOW);
    for (const s of [-1, 1]) w.glow.box(s * (a + 0.005), 0.065, 0, 0.008, 0.065, 0.085, WINDOW);
  });
}

function lamp(w: World, x: number, z: number): void {
  const y = height(x, z);
  w.m.box(x, y, z, 0.022, 0.17, 0.022, 0x3d3440);
  w.glow.box(x, y + 0.17, z, 0.05, 0.05, 0.05, 0xffc257, 0xffe9a8);
  w.m.box(x, y + 0.22, z, 0.07, 0.014, 0.07, 0x3d3440);
  w.pools.push([x, y + 0.02, z]);
}

function* roads(w: World): Steps<void> {
  const { m } = w;
  for (const [n, line] of ROADS.entries()) {
    yield;
    for (let k = 0; k < line.length - 1; k++) {
      const [ax, az] = line[k], [bx, bz] = line[k + 1];
      const len = Math.hypot(bx - ax, bz - az), steps = Math.ceil(len / 0.09);
      const nx = (-(bz - az) / len) * 0.064, nz = ((bx - ax) / len) * 0.064;
      const at = (u: number, s: number): V => {
        const x = ax + (bx - ax) * u + nx * s, z = az + (bz - az) * u + nz * s;
        return [x, Math.max(G, height(x, z)) + 0.024 + n * 0.0006, z];
      };
      for (let i = 0; i < steps; i++) {
        const u = i / steps, v = (i + 1) / steps;
        if (height(ax + (bx - ax) * ((u + v) / 2), az + (bz - az) * ((u + v) / 2)) < -0.94) continue;
        m.quad(at(u, -1), at(u, 1), at(v, 1), at(v, -1), i % 3 ? 0xe2cfa0 : 0xd8c293);
      }
      m.fan(ring(bx, Math.max(G, height(bx, bz)) + 0.022 + n * 0.0006, bz, 0.07, 0.07, 7), [bx, Math.max(G, height(bx, bz)) + 0.026 + n * 0.0006, bz], 0xe2cfa0);
    }
  }
  for (const [a, b] of BRIDGES) {
    const z = a[1], len = b[0] - a[0];
    for (let i = 0; i < 7; i++) {
      const u = (i + 0.5) / 7, y = G + 0.01 + Math.sin(u * Math.PI) * 0.09;
      m.box(a[0] + len * u, y, z, len / 7 + 0.006, 0.035, 0.22, 0x8d96ad, 0xc9ceda);
      for (const s of [-1, 1]) m.box(a[0] + len * u, y + 0.03, z + s * 0.105, len / 7 + 0.006, 0.055, 0.03, 0x737c93, 0xaab1c2);
    }
    for (const u of [0.06, 0.5, 0.94]) m.box(a[0] + len * u, -1.1, z, 0.08, 0.3, 0.2, 0x646d85, 0x8d96ad);
    lamp(w, a[0] - 0.02, z + 0.18);
    lamp(w, b[0] + 0.02, z - 0.18);
  }
}

/** Praça de nascimento: o círculo colorido onde o jogador aparece. */
function plaza(w: World): void {
  const { m, glow } = w;
  const [x, z] = PLAZA, y = G + 0.03;
  m.cyl(x, G - 0.05, z, 0.56, 0.54, 0.09, 18, 0x9aa3b8, 0xd9d4ca, 0x737c93);
  m.cyl(x, y, z, 0.42, 0.42, 0.018, 18, 0x4b66ad, 0x6f86c8);
  m.cyl(x, y + 0.012, z, 0.3, 0.3, 0.014, 18, 0xf4f1e8, 0xf4f1e8);
  m.cyl(x, y + 0.02, z, 0.2, 0.2, 0.02, 4, 0x2a9d8f, 0x3fc0ae);
  glow.cyl(x, y + 0.035, z, 0.11, 0.11, 0.02, 8, 0x8ff7e4, 0xdffff8);
  // obelisco com cristal
  m.box(x, y, z - 0.33, 0.12, 0.08, 0.12, 0x737c93, 0xaab1c2);
  m.cyl(x, y + 0.08, z - 0.33, 0.05, 0.03, 0.34, 4, 0xc3c8d4);
  glow.cyl(x, y + 0.42, z - 0.33, 0, 0.058, 0.07, 4, 0x7ff0ff);
  glow.cyl(x, y + 0.49, z - 0.33, 0.058, 0, 0.09, 4, 0xc8faff);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2, px = x + Math.cos(a) * 0.48, pz = z + Math.sin(a) * 0.48;
    lamp(w, px, pz);
    w.flags.push({ p: [px + 0.05, y + 0.29, pz], w: 0.07, h: 0.14, col: i % 2 ? 0xd8503f : 0x2f6fd6, ry: 0 });
    m.box(px + 0.05, y, pz - 0.006, 0.012, 0.3, 0.012, 0x5d3a2a);
  }
}

const WALLS = [0xf0d9a8, 0xf4ede0, 0xe8a98a, 0xbfd8cf, 0xf1c9a0];
const ROOFS = [0xd0603c, 0x4b66ad, 0xc4483c, 0x2f8f8c, 0xd99a35];

function city(w: World): void {
  const { m, rnd } = w;
  const [cx, cz] = CITY, ry = -0.55, c = Math.cos(ry), s = Math.sin(ry);
  const at = (u: number, v: number): XZ => [cx + u * c + v * s, cz - u * s + v * c];
  // quadras: ruas calçadas no meio de cada fileira de casas
  for (const v of [-0.2, 0.3, -0.7]) {
    const [x, z] = at(0, v);
    block(m, x, G - 0.015, z, ry, v === -0.7 ? 1.1 : 1.7, 0.042, 0.1, 0xd9cbab);
  }
  for (const u of [-0.42, 0.42]) {
    const [x, z] = at(u, -0.1);
    block(m, x, G - 0.015, z, ry, 0.09, 0.041, 1.3, 0xd9cbab);
  }
  const lots: [number, number][] = [];
  for (const [v, us] of [[-0.9, [-0.4, -0.12, 0.16, 0.44]], [-0.43, [-0.83, -0.64, -0.2, 0.08, 0.66]], [0.06, [-0.85, -0.63, -0.2, 0.64, 0.86]], [0.52, [-0.66, -0.2, 0.08, 0.64]], [0.83, [-0.34, -0.06, 0.24]]] as const) {
    for (const u of us) lots.push([u, v]);
  }
  lots.forEach(([u, v], i) => {
    const [x, z] = at(u, v);
    if (roadDist(x, z) < 0.15) return;
    const big = rnd() < 0.3;
    hut(w, x, G, z, ry + (v === -0.43 || v === 0.52 ? Math.PI : 0), 0.2 + rnd() * 0.04, big ? 0.27 : 0.17 + rnd() * 0.03, 0.2, WALLS[i % 5], ROOFS[(i * 3 + (i >> 2)) % 5]);
    if (i % 6 === 1) w.smoke.push([x, G + 0.42, z]);
  });
  // igreja com torre
  const [tx, tz] = at(0.31, 0.07);
  hut(w, tx + 0.06 * c, G, tz - 0.06 * s, ry, 0.27, 0.26, 0.34, 0xf4ede0, 0x4b66ad);
  block(m, tx - 0.13 * c, G, tz + 0.13 * s, ry, 0.17, 0.62, 0.17, 0xe9e0d0);
  m.at(tx - 0.13 * c, G, tz + 0.13 * s, ry, 1, () => {
    m.cyl(0, 0.62, 0, 0.14, 0, 0.3, 4, 0x4b66ad);
    m.box(0, 0.9, 0, 0.014, 0.1, 0.014, 0xf2bd32);
    m.box(0, 0.95, 0, 0.06, 0.014, 0.014, 0xf2bd32);
  });
  w.glow.at(tx - 0.13 * c, G, tz + 0.13 * s, ry, 1, () => w.glow.box(0, 0.44, 0.09, 0.07, 0.08, 0.008, 0xffe9a8));
  for (const [u, v] of [[-0.42, -0.2], [0.42, -0.2], [-0.42, 0.3], [0.42, 0.3], [0, -0.7]] as const) { const [x, z] = at(u + 0.07, v + 0.07); lamp(w, x, z); }

  // mercado entre a praça e as casas: toldos listrados
  [[-1.28, 0.98, 0xd8503f], [-1.03, 1.08, 0x2f9e62], [-0.8, 0.9, 0x2f6fd6], [-1.2, 1.28, 0xe8a23a], [-0.93, 1.3, 0x8a5ac0], [-0.66, 1.16, 0xd8503f]].forEach(([x, z, col]) => {
    m.at(x, G, z, -0.55, 1, () => {
      m.box(0, 0, 0, 0.15, 0.055, 0.08, 0x9a6440, 0xd3a06a);
      for (const px of [-0.075, 0.075]) for (const pz of [-0.055, 0.055]) m.box(px, 0, pz, 0.012, 0.13, 0.012, 0x54372a);
      for (let i = 0; i < 4; i++) {
        const a = -0.1 + i * 0.05;
        m.quad([a, 0.12, 0.08], [a + 0.05, 0.12, 0.08], [a + 0.05, 0.185, -0.065], [a, 0.185, -0.065], i % 2 ? 0xf6f2e6 : col);
      }
    });
  });
}

/** Árvores instanciadas: pinheiro na floresta, copa redonda nos campos. */
function* woods(w: World): Steps<void> {
  const { rnd } = w;
  const pine = new Mesher(rnd, 0.05);
  pine.cyl(0, -0.05, 0, 0.11, 0.08, 0.3, 4, 0x6e4330);
  for (const [y, r, h, col] of [[0.18, 0.36, 0.42, 0x2a6145], [0.42, 0.29, 0.36, 0x35754d], [0.66, 0.21, 0.36, 0x438a58]] as const) {
    const o = ring(0, y, 0, r, r, 6);
    pine.fan(o, [0, y + h, 0], col, 0x559a62);
  }
  const leaf = new Mesher(rnd, 0.1);
  leaf.cyl(0, -0.05, 0, 0.1, 0.07, 0.42, 4, 0x8a5238);
  const lo = ring(0, 0.36, 0, 0.25, 0.25, 6), mid = ring(0, 0.62, 0, 0.42, 0.42, 6, 0.5), top = ring(0, 0.88, 0, 0.24, 0.24, 6);
  leaf.fan(lo, [0, 0.3, 0], 0x3f8a48);
  leaf.loft(lo, mid, 0x4a9a50, 0x5cae58);
  leaf.loft(mid, top, 0x6cbc60);
  leaf.fan(top, [0, 1.02, 0], 0x82cc6a);

  const put: [number, number, number][][] = [[], []];
  const used: XZ[] = [];
  const free = (x: number, z: number, gap: number): boolean => {
    if (Math.hypot(x, z) > shoreR(Math.atan2(z, x)) - 0.12) return false;
    const y = height(x, z);
    if (y < G - 0.04 || y > -0.42) return false;
    if (segDist(x, z, RIVER)[0] < 0.31 || dist(x, z, POOL) < 0.47 || roadDist(x, z) < 0.14) return false;
    if (dist(x, z, PLAZA) < 0.7 || dist(x, z, CITY) < 1.08 || dist(x, z, CASTLE) < 0.8 || dist(x, z, ARENA) < 0.75) return false;
    if (Math.abs(x - FARM[0]) < 0.95 && Math.abs(z - FARM[1]) < 0.82) return false;
    if (dist(x, z, [-1.05, 1.12]) < 0.5 || dist(x, z, [-2.62, -0.8]) < 0.34 || dist(x, z, [-0.95, -1.68]) < 0.4) return false;
    if (Math.abs(x) < 0.55 && z > 2.45) return false;
    return !used.some(([a, b]) => Math.hypot(a - x, b - z) < gap);
  };
  const scatter = function* (n: number, kind: number, c: XZ, r: number, gap: number, size: number): Steps<void> {
    let done = 0;
    for (let tries = 0; done < n && tries < n * 25; tries++) {
      if (tries % 100 === 99) yield;
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * r;
      const x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d;
      if (!free(x, z, gap)) continue;
      used.push([x, z]);
      put[kind].push([x, z, size * (0.8 + rnd() * 0.45)]);
      done++;
    }
  };
  yield* scatter(230, 0, FOREST, 1.2, 0.125, 0.29);
  yield* scatter(80, 0, [-2.15, -1.65], 0.85, 0.13, 0.29);
  yield* scatter(40, 0, [-1.1, -1.75], 1.0, 0.14, 0.24);
  yield* scatter(40, 0, [1.25, -2.0], 0.8, 0.14, 0.26);
  yield* scatter(22, 0, [3.05, -0.75], 0.65, 0.15, 0.24);
  yield* scatter(30, 1, [1.25, -0.4], 0.8, 0.2, 0.2);
  yield* scatter(16, 1, [-2.95, 0.55], 0.6, 0.2, 0.21);
  yield* scatter(120, 1, [0, 0], 3.75, 0.3, 0.18);

  [pine, leaf].forEach((m, k) => {
    const list = put[k];
    w.inst.push({
      m, n: list.length,
      pose(i, o) {
        const [x, z, s] = list[i];
        o.position.set(x, height(x, z), z);
        o.rotation.set(0, i * 2.4, 0);
        o.scale.setScalar(s);
      },
    });
  });
}

function mountain(w: World): void {
  const { m, glow, rnd, foam } = w;
  // entrada da mina / bunker ao pé do pico mais alto
  const x = -0.95, z = -1.74, y = G + 0.02;
  m.box(x, y, z - 0.2, 0.56, 0.4, 0.34, 0x6b7690, 0x8a93ab);
  m.box(x, y, z - 0.02, 0.36, 0.31, 0.04, 0x1d2130);
  for (const s of [-1, 1]) m.box(x + s * 0.2, y, z + 0.01, 0.07, 0.36, 0.07, 0x8a5a3c, 0xb07a50);
  m.box(x, y + 0.32, z + 0.01, 0.54, 0.075, 0.09, 0x9a6a47, 0xc08a5c);
  for (let i = 0; i < 8; i++) m.box(x - 0.2 + i * 0.057, y + 0.33, z + 0.059, 0.057, 0.05, 0.006, i % 2 ? 0x2c2f3b : 0xf2bd32);
  glow.box(x, y + 0.02, z + 0.004, 0.14, 0.2, 0.006, 0xffb347);
  for (const s of [-1, 1]) {
    glow.box(x + s * 0.28, y + 0.22, z + 0.02, 0.045, 0.06, 0.045, 0xffc257, 0xffe9a8);
    m.box(x + s * 0.022 - 0.0, y + 0.012, z + 0.2, 0.012, 0.012, 0.4, 0x4a4f62);
  }
  for (let i = 0; i < 6; i++) m.box(x, y + 0.004, z + 0.06 + i * 0.065, 0.09, 0.01, 0.022, 0x6b432c);
  m.box(x, y + 0.03, z + 0.27, 0.11, 0.07, 0.14, 0x565e76, 0x3a3f4e);
  for (const [dx, dz] of [[-0.02, 0], [0.025, 0.03], [0, -0.03]]) m.box(x + dx, y + 0.095, z + 0.27 + dz, 0.04, 0.035, 0.04, 0xf2bd32);
  w.pools.push([x, y + 0.02, z + 0.12]);

  // cachoeira: do degrau de pedra até o lago
  const top: V = [0.14, 0.02, -2.6], lip: V = [0.26, -0.14, -2.29], foot: V = [0.34, -0.99, -2.14];
  // degrau de pedra: lajes de alturas diferentes, sem cara de coluna
  for (const [rx, rz, r, h] of [[0.24, -2.5, 0.27, 0.82], [-0.02, -2.42, 0.18, 0.62], [-0.14, -2.3, 0.13, 0.36], [0.54, -2.46, 0.2, 0.72], [0.68, -2.33, 0.14, 0.44], [0.0, -2.64, 0.22, 0.96], [0.5, -2.68, 0.22, 1.02]] as const) crag(m, rx, -1.04, rz, r, h, 7);
  const fall = (a: V, b: V, wa: number, wb: number) => {
    [0xbfe4fb, 0x5fb0ee, 0xf4fbff, 0x6fbcf2, 0xc9e9fd].forEach((c, i) => {
      const u = -0.5 + i * 0.2, v = u + 0.2;
      foam.quad([a[0] + u * wa, a[1], a[2]], [a[0] + v * wa, a[1], a[2]], [b[0] + v * wb, b[1], b[2] + Math.sin(i * 2) * 0.015], [b[0] + u * wb, b[1], b[2] + Math.sin(i * 2) * 0.015], c);
    });
  };
  fall([0.1, 0.2, -2.86], top, 0.07, 0.13);
  fall(top, lip, 0.13, 0.22);
  fall(lip, foot, 0.22, 0.36);
  for (let i = 0; i < 9; i++) foam.box(foot[0] + (i - 4) * 0.055, -1.02, foot[2] + 0.03 + Math.abs(Math.sin(i * 2.7)) * 0.08, 0.07, 0.05 + (i % 3) * 0.025, 0.07, 0xcfe8fc, 0xffffff);
  // pedras ao redor do lago
  for (let i = 0; i < 11; i++) {
    const a = -0.3 + (i / 10) * (Math.PI + 0.6);
    if (i > 3 && i < 7) continue; // saída do rio
    const rx = POOL[0] + Math.cos(a) * 0.43, rz = POOL[1] + Math.sin(a) * 0.4;
    m.cyl(rx, height(rx, rz) - 0.03, rz, 0.06 + rnd() * 0.03, 0.035, 0.08, 5, 0x77829a, 0x9aa3ba);
  }
}

function castle(w: World): void {
  const { m, glow } = w;
  const [x, z] = CASTLE, y = G + 0.6, ry = -0.58;
  const stone = 0xc3c8d8, dark = 0x8d96ad, roof = 0x3f62b8;
  m.at(x, y, z, ry, 1, () => {
    m.box(0, -0.05, 0, 1.0, 0.09, 0.86, dark, 0xaab1c2);
    for (const [px, pz, lx, lz] of [[0, -0.34, 0.84, 0.09], [-0.42, 0, 0.09, 0.68], [0.42, 0, 0.09, 0.68], [-0.27, 0.34, 0.3, 0.09], [0.27, 0.34, 0.3, 0.09]] as const) {
      m.box(px, 0, pz, lx, 0.26, lz, stone, stone);
      const long = lx > lz, n = Math.round((long ? lx : lz) / 0.1);
      for (let i = 0; i < n; i++) {
        const u = -(long ? lx : lz) / 2 + (i + 0.5) * ((long ? lx : lz) / n);
        m.box(px + (long ? u : 0), 0.26, pz + (long ? 0 : u), long ? 0.05 : 0.09, 0.05, long ? 0.09 : 0.05, stone);
      }
    }
    // portão
    m.box(0, 0.23, 0.34, 0.26, 0.1, 0.11, stone);
    m.box(0, 0.03, 0.33, 0.24, 0.2, 0.03, 0x5a3626);
    for (const [px, pz] of [[-0.42, -0.34], [0.42, -0.34], [-0.42, 0.34], [0.42, 0.34]]) {
      m.cyl(px, 0, pz, 0.14, 0.125, 0.5, 8, stone, stone, dark);
      m.cyl(px, 0.5, pz, 0.155, 0.155, 0.05, 8, dark, stone);
      m.cyl(px, 0.55, pz, 0.16, 0, 0.29, 8, roof);
    }
    // torre de menagem
    m.box(-0.02, 0, -0.1, 0.42, 0.58, 0.34, stone, dark);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.box(-0.19 + i * 0.113, 0.58, -0.1 + s * 0.15, 0.06, 0.06, 0.05, stone);
    m.cyl(0.08, 0.5, -0.14, 0.12, 0.11, 0.42, 8, stone);
    m.cyl(0.08, 0.92, -0.14, 0.16, 0, 0.34, 8, 0xc4483c);
    m.box(0.08, 1.24, -0.14, 0.012, 0.14, 0.012, 0x3d3440);
  });
  m.at(x, y, z, ry, 1, () => {
    w.flags.push({ p: m.world(0.13, 1.38, -0.14), w: 0.1, h: 0.2, col: 0xf2bd32, ry: 0 });
    for (const s of [-1, 1]) w.flags.push({ p: m.world(s * 0.24, 0.27, 0.4), w: 0.09, h: 0.19, col: 0xd8503f, ry });
    for (const s of [-1, 1]) w.pools.push(m.world(s * 0.16, 0.05, 0.5));
  });
  glow.at(x, y, z, ry, 1, () => {
    for (const px of [-0.14, 0.08]) glow.box(px, 0.38, 0.072, 0.05, 0.09, 0.008, WINDOW);
    for (const px of [-0.42, 0.42]) glow.box(px, 0.32, 0.482, 0.04, 0.08, 0.008, WINDOW);
    glow.box(0.08, 0.72, -0.02, 0.05, 0.08, 0.008, WINDOW);
    for (const s of [-1, 1]) glow.box(s * 0.16, 0.13, 0.4, 0.035, 0.05, 0.035, 0xffc257, 0xffe9a8);
  });
}

function arena(w: World): void {
  const { m, glow } = w;
  const [x, z] = ARENA, N = 20;
  m.cyl(x, G - 0.03, z, 0.62, 0.6, 0.06, N, 0x8d96ad, 0xaab1c2);
  m.cyl(x, G + 0.02, z, 0.42, 0.42, 0.02, N, 0xd6b983, 0xe8d0a2);
  m.cyl(x, G + 0.035, z, 0.1, 0.1, 0.01, 10, 0xc4543f, 0xc4543f);
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * TAU;
    if (Math.abs(a - Math.PI) < 0.3) continue; // entrada virada para a praça
    const seg = (r: number) => TAU * r / N + 0.012;
    block(m, x + Math.cos(a) * 0.47, G + 0.02, z + Math.sin(a) * 0.47, -a + Math.PI / 2, seg(0.47), 0.1, 0.07, 0xc9a56c, 0xe2c28a);
    block(m, x + Math.cos(a) * 0.54, G + 0.02, z + Math.sin(a) * 0.54, -a + Math.PI / 2, seg(0.54), 0.17, 0.07, 0xd8b47a, 0xefd29c);
    block(m, x + Math.cos(a) * 0.605, G, z + Math.sin(a) * 0.605, -a + Math.PI / 2, seg(0.605), 0.27, 0.06, 0xb89460, 0xe2c28a);
    block(m, x + Math.cos(a) * 0.638, G + 0.04, z + Math.sin(a) * 0.638, -a + Math.PI / 2, 0.065, 0.15, 0.008, 0x6e4f3a);
    if (i % 3 === 0) {
      const px = x + Math.cos(a) * 0.61, pz = z + Math.sin(a) * 0.61;
      m.box(px, G + 0.25, pz, 0.012, 0.2, 0.012, 0x5d3a2a);
      w.flags.push({ p: [px + 0.05, G + 0.45, pz], w: 0.08, h: 0.11, col: i % 2 ? 0xd8503f : 0x8a5ac0, ry: 0 });
      glow.box(x + Math.cos(a) * 0.6, G + 0.28, z + Math.sin(a) * 0.6, 0.04, 0.04, 0.04, 0xffc257, 0xffe9a8);
    }
  }
  for (const s of [-1, 1]) {
    m.box(x - 0.56, G, z + s * 0.19, 0.11, 0.36, 0.08, 0x8d96ad, 0xc9ceda);
    lamp(w, x - 0.72, z + s * 0.19);
  }
  m.box(x - 0.56, G + 0.3, z, 0.09, 0.08, 0.46, 0xaab1c2, 0xc9ceda);
  w.pools.push([x, G + 0.04, z]);
}

function farm(w: World): void {
  const { m, rnd } = w;
  const [x, z] = FARM;
  const field = (fx: number, fz: number, wx: number, wz: number, soil: number, crop: number, h: number) => {
    m.box(fx, G - 0.04, fz, wx, 0.065, wz, 0x7a5238, soil);
    const rows = Math.round(wz / 0.09);
    for (let i = 0; i < rows; i++) m.box(fx, G + 0.02, fz - wz / 2 + (i + 0.5) * (wz / rows), wx - 0.06, h * (0.85 + rnd() * 0.3), 0.045, crop);
  };
  field(x - 0.38, z + 0.22, 0.62, 0.46, 0x9a6a47, 0xf0c94a, 0.07);
  field(x + 0.32, z + 0.22, 0.62, 0.46, 0x8a5a3c, 0x7ccf54, 0.045);
  field(x + 0.38, z - 0.33, 0.5, 0.42, 0x9a6a47, 0xf7dc70, 0.075);
  field(x + 0.32, z + 0.76, 0.6, 0.3, 0x8a5a3c, 0xe8863a, 0.035);
  // cerca
  const fence: XZ[] = [[x - 0.76, z + 0.52], [x + 0.72, z + 0.52], [x + 0.72, z - 0.6]];
  for (let k = 0; k < fence.length - 1; k++) {
    const [ax, az] = fence[k], [bx, bz] = fence[k + 1];
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 0.14);
    for (let i = 0; i <= n; i++) m.box(ax + ((bx - ax) * i) / n, G, az + ((bz - az) * i) / n, 0.022, 0.09, 0.022, 0xf4efe4);
    m.beam([ax, G + 0.065, az], [bx, G + 0.065, bz], 0.008, 0.008, 0xe6ded0);
  }
  // celeiro, silo, casa
  hut(w, x - 0.45, G, z - 0.5, 0.15, 0.34, 0.22, 0.4, 0xc4483c, 0x8a93ab);
  m.at(x - 0.45, G, z - 0.5, 0.15, 1, () => m.box(0.03, 0, 0.204, 0.14, 0.17, 0.006, 0xf4efe4));
  m.cyl(x - 0.72, G, z - 0.45, 0.1, 0.1, 0.46, 8, 0xd9dde8);
  m.cyl(x - 0.72, G + 0.46, z - 0.45, 0.11, 0, 0.13, 8, 0xc4483c);
  for (let i = 0; i < 5; i++) m.cyl(x - 0.18 + (i % 3) * 0.09, G + (i > 2 ? 0.07 : 0), z - 0.6 + (i > 2 ? 0.02 : 0), 0.045, 0.045, 0.07, 7, 0xe8c766, 0xf4dc8a);
  // moinho: torre fixa, pás girando
  const mx = x + 0.05, mz = z - 0.34;
  m.cyl(mx, G, mz, 0.15, 0.1, 0.52, 8, 0xf4ede0, 0xf4ede0, 0xd9cbab);
  m.cyl(mx, G + 0.52, mz, 0.12, 0, 0.18, 8, 0x8a4a35);
  m.box(mx, G, mz + 0.145, 0.06, 0.12, 0.015, 0x5a3626);
  const sails = new Mesher(rnd, 0.03);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
    const p = (r: number, side: number): V => [c * r - s * side, s * r + c * side, 0];
    sails.quad(p(0.07, 0.008), p(0.36, 0.008), p(0.36, 0.09), p(0.09, 0.09), 0xfff6e0);
    sails.beam(p(0, 0), p(0.38, 0), 0.012, 0.01, 0x6b432c);
  }
  sails.box(0, -0.028, 0.012, 0.056, 0.056, 0.03, 0x5d3a2a);
  w.actors.push({ m: sails, pose(o, t) { o.position.set(mx, G + 0.47, mz + 0.16); o.rotation.set(0, 0, t * 0.9 + 0.4); } });
}

function port(w: World): void {
  const { m, rnd } = w;
  // cais de pedra e dois píeres na baía
  const shore = shoreR(Math.atan2(3.0, 0.1)) - 0.02;
  m.box(0, -1.08, shore - 0.12, 1.0, 0.25, 0.3, 0x646d85, 0xc3c8d4);
  const deck = (px: number, z0: number, z1: number, wx: number) => {
    for (let z = z0; z < z1; z += 0.085) m.box(px, -0.89, z, wx, 0.035, 0.07, 0x6b4636, z % 0.17 < 0.085 ? 0xc08a5c : 0xb07a50);
    for (let z = z0 + 0.1; z <= z1; z += 0.22) for (const s of [-1, 1]) m.box(px + (s * wx) / 2, -1.08, z, 0.04, 0.25, 0.04, 0x5a3b2e);
  };
  deck(-0.3, shore, shore + 0.72, 0.17);
  deck(0.3, shore, shore + 0.5, 0.15);
  lamp(w, -0.46, shore - 0.12);
  lamp(w, 0.45, shore - 0.12);
  w.glow.box(-0.3, -0.83, shore + 0.72, 0.045, 0.05, 0.045, 0xffc257, 0xffe9a8);
  w.pools.push([-0.3, -0.84, shore + 0.7]);
  // armazéns e carga
  hut(w, -0.45, G, 2.62, 0.1, 0.34, 0.19, 0.26, 0xd9a86c, 0x8a4a35);
  hut(w, -0.62, G, 2.22, 1.35, 0.3, 0.17, 0.24, 0xbfd8cf, 0x4b66ad);
  hut(w, 0.42, G, 2.62, -0.1, 0.2, 0.16, 0.2, 0xf4ede0, 0xd0603c);
  for (let i = 0; i < 9; i++) {
    const px = -0.18 + (i % 4) * 0.085 + rnd() * 0.02, pz = shore - 0.2 + Math.floor(i / 4) * 0.075;
    if (i % 3) m.box(px, -0.83, pz, 0.065, 0.06, 0.065, 0xb98852, 0xd6a96c);
    else m.cyl(px, -0.83, pz, 0.032, 0.032, 0.075, 7, 0x8a5431, 0x5e3a26);
  }
  // guindaste
  m.box(0.14, -0.83, shore - 0.06, 0.035, 0.42, 0.035, 0x6a432f);
  m.beam([0.14, -0.43, shore - 0.06], [0.14, -0.46, shore + 0.26], 0.016, 0.014, 0x8a5a3c);
  m.beam([0.14, -0.46, shore + 0.25], [0.14, -0.68, shore + 0.25], 0.004, 0.004, 0x2c2f3b);
  m.box(0.14, -0.74, shore + 0.25, 0.07, 0.06, 0.07, 0xb98852, 0xd6a96c);

  // navios na água
  w.actors.push(floating(ship(rnd, 0xf4ede0, 0xd8503f, true), -0.74, shore + 0.56, -Math.PI / 2 - 0.25, 0.45, 0));
  w.actors.push(floating(ship(rnd, 0xf1e6cc, 0x2f8f8c, true), 0.82, 3.66, 0.12, 0.34, 2));
  w.actors.push(floating(ship(rnd, 0xf4ede0, 0x2f6fd6, false), 0.01, shore + 0.36, -Math.PI / 2, 0.3, 4));
  w.actors.push(floating(ship(rnd, 0xf4ede0, 0xe8a23a, false), 0.8, 2.86, -Math.PI / 2 - 0.15, 0.26, 1));
}

/** Serraria na clareira da floresta. */
function sawmill(w: World): void {
  const { m } = w;
  hut(w, -2.72, G, -0.92, 0.9, 0.3, 0.18, 0.24, 0x8a5f47, 0x4a3a4c);
  w.smoke.push([-2.76, G + 0.4, -0.96]);
  for (let i = 0; i < 6; i++) {
    const row = i > 2 ? 1 : 0, px = -2.52 + (i % 3) * 0.06 + row * 0.03;
    m.beam([px, G + 0.035 + row * 0.052, -0.98], [px, G + 0.035 + row * 0.052, -0.68], 0.036, 0.036, i % 2 ? 0x9a6440 : 0x8a5431, 5);
  }
  w.flames.push({ p: [-2.5, G + 0.02, -0.55], s: 0.6 });
  w.pools.push([-2.5, G + 0.03, -0.55], [-2.72, G + 0.03, -0.75]);
}

/** Jogadores minúsculos andando pelas estradas e parados nas regiões. */
function people(w: World): void {
  const { rnd } = w;
  const body = folk(rnd, 0xffffff, 0xffffff);
  // separa o que é camisa/chapéu (branco, recebe cor) do resto
  const shirt = new Mesher(rnd, 0), skin = new Mesher(rnd, 0);
  for (let i = 0; i < body.pos.length; i += 9) {
    const to = body.col[i] > 0.9 && body.col[i + 1] > 0.9 && body.col[i + 2] > 0.9 ? shirt : skin;
    to.pos.push(...body.pos.slice(i, i + 9));
    to.col.push(...body.col.slice(i, i + 9));
  }

  type P = { a: XZ; b: XZ; speed: number; phase: number };
  const list: P[] = [];
  const along = (a: XZ, b: XZ, side = 0.02) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / len) * side, nz = ((b[0] - a[0]) / len) * side;
    list.push({ a: [a[0] + nx, a[1] + nz], b: [b[0] + nx, b[1] + nz], speed: (0.14 + rnd() * 0.08) / len, phase: rnd() * TAU });
  };
  ROADS.forEach((r) => {
    for (let i = 0; i < r.length - 1; i++) {
      const crosses = (height((r[i][0] + r[i + 1][0]) / 2, (r[i][1] + r[i + 1][1]) / 2) < -0.94);
      if (crosses || Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]) < 0.3) continue;
      along(r[i], r[i + 1], rnd() < 0.5 ? 0.025 : -0.025);
    }
  });
  const crowd = (c: XZ, r: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * r;
      const x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d;
      list.push({ a: [x, z], b: [x + (rnd() - 0.5) * 0.14, z + (rnd() - 0.5) * 0.14], speed: 0.6 + rnd(), phase: rnd() * TAU });
    }
  };
  crowd(PLAZA, 0.4, 7);
  crowd([-1.02, 1.1], 0.32, 5);
  crowd([ARENA[0], ARENA[1]], 0.26, 4);
  crowd([2.1, 1.55], 0.22, 2);

  const pose: (i: number, o: import('three').Object3D, t: number) => void = (i, o, t) => {
    const p = list[i], u = t * p.speed + p.phase;
    const k = 0.5 - 0.5 * Math.cos(u), fwd = Math.sin(u) >= 0 ? 1 : -1;
    const x = p.a[0] + (p.b[0] - p.a[0]) * k, z = p.a[1] + (p.b[1] - p.a[1]) * k;
    const onPlaza = dist(x, z, PLAZA) < 0.55, onArena = dist(x, z, ARENA) < 0.45;
    o.position.set(x, Math.max(G, height(x, z)) + (onPlaza ? 0.07 : onArena ? 0.04 : 0.025) + Math.abs(Math.sin(u * 14)) * 0.008, z);
    o.rotation.set(0, Math.atan2((p.b[0] - p.a[0]) * fwd, (p.b[1] - p.a[1]) * fwd), 0);
    o.scale.setScalar(0.24);
  };
  const COLS = [0xe05a3c, 0x2f74c8, 0xf0c03a, 0x8a4fc0, 0x30b08a, 0xf2f2f2, 0xd83c78];
  w.inst.push({ m: shirt, n: list.length, moves: true, pose, color: (i) => COLS[i % COLS.length] });
  w.inst.push({ m: skin, n: list.length, moves: true, pose });
}

export function* mundo(w: World): Steps<void> {
  w.poolR = 0.25;
  w.smokeS = 0.45;
  yield* terrain(w);
  yield;
  yield* roads(w);
  yield;
  plaza(w);
  yield;
  city(w);
  yield;
  mountain(w);
  yield;
  castle(w);
  yield;
  arena(w);
  yield;
  farm(w);
  yield;
  port(w);
  yield;
  sawmill(w);
  yield;
  yield* woods(w);
  yield;
  people(w);
  yield;
  // rochas na base da montanha
  for (const [x, z, r] of [[-1.75, -1.75, 0.12], [-1.5, -1.6, 0.08], [-0.4, -1.72, 0.1], [0.9, -2.15, 0.12], [1.25, -2.45, 0.09], [-2.55, -1.95, 0.13], [-0.2, -2.0, 0.09]]) {
    const y = height(x, z);
    w.m.cyl(x, y - 0.04, z, r, r * 0.55, r * 1.3, 5, 0x77829a, 0x9aa3ba);
  }
}

