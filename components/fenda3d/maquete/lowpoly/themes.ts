import type * as THREE from 'three';
import { Mesher, ground, ring } from './kit';
import type { Rnd, V } from './kit';
import { WINDOW, barrel, bush, crag, crate, cubeTree, house, lampPost, lantern, palm, pier, pine, signBoard, stall } from './props';
import type { Sink } from './props';
import { duelist, floating, folk, gull, ship, walker } from './actors';
import type { Actor } from './actors';

export interface World extends Sink {
  rnd: Rnd;
  Rw: number;
  q: number;
  foam: Mesher;
  flames: { p: V; s: number }[];
  smoke: V[];
  flags: { p: V; w: number; h: number; col: number; ry: number }[];
  actors: Actor[];
  inst: Inst[];
  poolR: number;
  smokeS: number;
  beacon?: V;
}

export interface Inst {
  m: Mesher;
  n: number;
  moves?: boolean;
  color?(i: number): number;
  pose(i: number, o: THREE.Object3D, t: number): void;
}

export const WATER = -1;
const SAND = -0.8;
const GRASS = -0.63;
const TAU = Math.PI * 2;
const SANDS = [0xdcc7a5, 0xd3bd9c, 0xe3d0ae];
const GREENS = [0x63a44f, 0x589748, 0x70b157];

type XZ = [number, number];
const inRange = (rnd: Rnd, a: number, b: number) => a + rnd() * (b - a);

/** Sorteia posições sem sobrepor o que já foi colocado. */
class Spots {
  private used: [number, number, number][] = [];
  constructor(private rnd: Rnd) {}
  take(x: number, z: number, r: number): void { this.used.push([x, z, r]); }
  scatter(n: number, r: number, box: [number, number, number, number], ok: (x: number, z: number) => boolean, put: (x: number, z: number, i: number) => void): void {
    let done = 0;
    for (let tries = 0; done < n && tries < n * 30; tries++) {
      const x = inRange(this.rnd, box[0], box[1]), z = inRange(this.rnd, box[2], box[3]);
      if (!ok(x, z) || this.used.some(([a, b, c]) => Math.hypot(a - x, b - z) < c + r)) continue;
      this.used.push([x, z, r]);
      put(x, z, done++);
    }
  }
}

function coast(w: World, cx: number, cz: number, rx: number, rz: number, n = 24, j = 0.09): V[] {
  return ring(cx, 0, cz, rx, rz, n, 0.3, w.rnd, j);
}

function inside(poly: V[], x: number, z: number, shrink = 1): boolean {
  let cx = 0, cz = 0;
  for (const p of poly) { cx += p[0] / poly.length; cz += p[2] / poly.length; }
  const px = cx + (x - cx) / shrink, pz = cz + (z - cz) / shrink;
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a[2] > pz !== b[2] > pz && px < ((b[0] - a[0]) * (pz - a[2])) / (b[2] - a[2]) + a[0]) hit = !hit;
  }
  return hit;
}

const lift = (poly: V[], y: number): V[] => poly.map((p) => [p[0], y, p[2]]);

function offset(poly: V[], cx: number, cz: number, d: number, y: number, k: number[]): V[] {
  return poly.map((p, i) => {
    const dx = p[0] - cx, dz = p[2] - cz, l = Math.hypot(dx, dz) || 1;
    return [p[0] + (dx / l) * d * k[i], y, p[2] + (dz / l) * d * k[i]];
  });
}

/** Ilha: paredão de rocha, piso facetado e a espuma branca em degraus. */
function island(w: World, poly: V[], cx: number, cz: number, top: number, cols: number[]): void {
  w.m.loft(offset(poly, cx, cz, 0.06, -1.12, poly.map(() => 1)), lift(poly, top), 0x46506a, 0x8690a8);
  ground(w.m, poly, top, cols, 0.035, 5);
  const k = poly.map(() => 0.65 + w.rnd() * 0.75);
  const steps: [number, number, number, number][] = [[0.12, -0.9, 0xfbfdff, 0xe4f2ff], [0.24, -0.945, 0xb4dcfa, 0x93c8f2], [0.36, -0.98, 0x6fafec, 0x579cdf]];
  let prev = 0;
  for (const [d, y, topCol, side] of steps) {
    const out = offset(poly, cx, cz, d, y, k);
    w.foam.loft(offset(poly, cx, cz, d, -1.03, k), out, side);
    w.foam.loft(out, offset(poly, cx, cz, prev, y, k), topCol);
    prev = d;
  }
}

function terrace(w: World, poly: V[], y0: number, y1: number, cols: number[], side = 0x4c5670, sideTop = 0x7d889f): void {
  w.m.loft(lift(poly, y0), lift(poly, y1), side, sideTop);
  ground(w.m, poly, y1, cols, 0.025, 4);
}

/** Mancha de sombra: disco escuro rente ao piso. */
function shade(w: World, x: number, y: number, z: number, r: number, col: number): void {
  w.m.fan(ring(x, y + 0.022, z, r, r, 8, 0, w.rnd, 0.15), [x, y + 0.028, z], col);
}

function pineAt(w: World, x: number, y: number, z: number, h: number): void {
  if (y === GRASS) shade(w, x + 0.05, y, z - 0.03, h * 0.27, 0x437f3c);
  pine(w.m, x, y - 0.01, z, h);
}

function campfire(w: World, x: number, y: number, z: number): void {
  for (let i = 0; i < 7; i++) crag(w.m, x + Math.cos(i * 0.9) * 0.12, y, z + Math.sin(i * 0.9) * 0.12, 0.04, 0.05, 5);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.09;
    w.m.beam([x + Math.cos(a) * 0.11, y + 0.02, z + Math.sin(a) * 0.11], [x - Math.cos(a) * 0.02, y + 0.09, z - Math.sin(a) * 0.02], 0.022, 0.022, 0x6b412a);
  }
  for (const a of [0.4, 2.6]) w.m.beam([x + Math.cos(a) * 0.3 - 0.08, y + 0.04, z + Math.sin(a) * 0.26], [x + Math.cos(a) * 0.3 + 0.08, y + 0.04, z + Math.sin(a) * 0.26], 0.045, 0.045, 0x8a5a38, 5);
  w.flames.push({ p: w.m.world(x, y + 0.05, z), s: 1 });
  w.pools.push(w.m.world(x, y + 0.04, z), w.m.world(x, y + 0.045, z));
}

function steps(w: World, a: V, b: V, width: number, n: number, col = 0xa7aebf): void {
  const ry = Math.atan2(b[0] - a[0], b[2] - a[2]), len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  w.m.at(a[0], 0, a[2], ry, 1, () => {
    for (let i = 0; i < n; i++) {
      const y = a[1] + ((b[1] - a[1]) * (i + 1)) / n;
      w.m.box(0, a[1] - 0.02, (i + 0.5) * (len / n), width, y - a[1] + 0.02, len / n + 0.005, 0x6b748a, col);
    }
  });
}

function shore(w: World, poly: V[], skip: (x: number, z: number) => boolean, chance: number, tall: (z: number) => number): void {
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], n = poly[(i + 1) % poly.length];
    for (const u of [0, 0.5]) {
      const x = p[0] + (n[0] - p[0]) * u, z = p[2] + (n[2] - p[2]) * u;
      if (skip(x, z) || w.rnd() > chance) continue;
      const wide = w.rnd() < 0.2;
      const r = wide ? inRange(w.rnd, 0.24, 0.33) : inRange(w.rnd, 0.1, 0.23);
      crag(w.m, x * 1.01, -1.06, z, r, wide ? inRange(w.rnd, 0.2, 0.27) : inRange(w.rnd, 0.22, 0.38) + tall(z) * w.rnd(), wide ? 7 : undefined);
    }
  }
}

/** Pedras soltas no mar, atrás e dos lados, para quebrar o contorno redondo. */
function stacks(w: World): void {
  for (const [a, h] of [[3.75, 0.62], [4.15, 0.34], [5.5, 0.48], [0.12, 0.3]] as const) {
    const x = Math.cos(a) * w.Rw * 0.86, z = Math.sin(a) * w.Rw * 0.86;
    crag(w.m, x, -1.08, z, 0.17, h, 6);
    crag(w.m, x + 0.2, -1.08, z + 0.08, 0.1, h * 0.55, 5);
    w.foam.fan(ring(x + 0.05, -0.965, z, 0.34, 0.28, 9, a, w.rnd, 0.2), [x, -0.955, z], 0xbfe0fb, 0xf6fbff);
  }
}

function gulls(w: World, n: number): void {
  for (let i = 0; i < n; i++) w.actors.push(gull(w.rnd, w.Rw * (0.6 + i * 0.08), 1.02 + i * 0.12, 0.34 - i * 0.03, [3.45, 5.75, 4.35][i]));
}

/** Casa em escala: o mesmo modelo, ampliado ou reduzido junto com janelas e porta. */
function cottage(w: World, x: number, y: number, z: number, ry: number, k: number, wall: number, roof: number, wide = 0.66, tall = 0.44): void {
  w.m.at(x, y, z, ry, k, () => w.glow.at(x, y, z, ry, k, () => house(w, 0, 0, 0, 0, wide, tall, 0.52, wall, roof)));
}

/** Ilhota: uma casa, um píer com bote, poucas árvores e dois moradores. */
function ilha(w: World): void {
  const { m, rnd, Rw } = w;
  const R = Rw * 0.66, cz = -Rw * 0.1;
  const poly = coast(w, 0, cz, R * 1.1, R * 0.96, 18, 0.07);
  island(w, poly, 0, cz, SAND, SANDS);

  const grass: V[] = poly.map((p) => [p[0] * 0.84, 0, Math.min(cz + (p[2] - cz) * 0.84, cz + R * (0.12 + Math.abs(p[0] / R) * 0.2 + rnd() * 0.08))]);
  terrace(w, grass, SAND - 0.02, GRASS, GREENS, 0x3b663a, 0x5c9a48);

  // a casa, com degraus, caminho e lenha
  const hx = -R * 0.12, hz = cz - R * 0.3;
  cottage(w, hx, GRASS, hz, 0.12, 1.55, 0xf0d9a8, 0xc4483c, 0.72, 0.46);
  w.smoke.push([hx + 0.45, GRASS + 1.32, hz - 0.3]);
  // janela dos fundos, para a casa ter cara de casa em qualquer ângulo
  w.m.at(hx, GRASS, hz, 0.12, 1.55, () => w.m.box(0, 0.14, -0.264, 0.22, 0.2, 0.01, 0xf1e6cf));
  w.glow.at(hx, GRASS, hz, 0.12, 1.55, () => w.glow.box(0, 0.165, -0.272, 0.17, 0.15, 0.01, WINDOW));
  // águas-furtadas nas duas abas do telhado: de lado ele não vira um retângulo liso
  for (const sx of [-1, 1]) {
    w.m.at(hx, GRASS, hz, 0.12, 1.55, () => {
      w.m.box(sx * 0.25, 0.53, 0.02, 0.15, 0.17, 0.18, 0xf0d9a8);
      w.m.box(sx * 0.245, 0.7, 0.02, 0.19, 0.035, 0.22, 0x4a3330);
      w.m.box(sx * 0.329, 0.575, 0.02, 0.01, 0.11, 0.12, 0xf1e6cf);
    });
    w.glow.at(hx, GRASS, hz, 0.12, 1.55, () => w.glow.box(sx * 0.336, 0.59, 0.02, 0.01, 0.08, 0.09, WINDOW));
  }
  steps(w, [hx - 0.2, SAND, cz + R * 0.36], [hx - 0.2, GRASS + 0.01, cz + R * 0.16], 0.34, 3, 0xc9a878);
  for (let i = 0; i < 4; i++) m.box(hx - 0.2 + (i % 2) * 0.05, GRASS + 0.012, cz + R * 0.1 - i * 0.14, 0.26, 0.025, 0.11, 0xc9a878, 0xd8ba8c);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) m.beam([hx + 0.72, GRASS + 0.05 + i * 0.075, hz + 0.02 + j * 0.085 + i * 0.042], [hx + 0.98, GRASS + 0.05 + i * 0.075, hz + 0.02 + j * 0.085 + i * 0.042], 0.052, 0.052, 0x8a5a38, 5);

  // árvores: dois coqueiros, três pinheiros
  palm(m, R * 0.7, GRASS - 0.02, cz - R * 0.04, 1.45, 0.3);
  palm(m, -R * 0.82, SAND, cz + R * 0.22, 1.25, 2.9);
  pineAt(w, -R * 0.68, GRASS, cz - R * 0.34, 1.35);
  pineAt(w, -R * 0.42, GRASS, cz - R * 0.68, 1.05);
  pineAt(w, R * 0.46, GRASS, cz - R * 0.62, 1.5);
  for (const [x, z, r] of [[-0.55, -0.02, 0.15], [0.45, -0.3, 0.13], [0.62, 0.14, 0.11], [-0.2, -0.76, 0.14], [0.14, -0.72, 0.11], [-0.78, -0.1, 0.12], [0.24, 0.1, 0.09]] as const) bush(m, x * R, GRASS, cz + z * R, r);
  crag(m, R * 0.8, -1.04, cz - R * 0.5, 0.3, 0.52, 7);
  crag(m, R * 0.98, -1.04, cz - R * 0.3, 0.18, 0.3, 6);
  crag(m, -R * 0.94, -1.04, cz - R * 0.36, 0.24, 0.36, 6);
  crag(m, R * 0.62, SAND - 0.02, cz + R * 0.6, 0.12, 0.13, 5);
  for (let i = 0; i < 16; i++) crag(m, inRange(rnd, -0.8, 0.8) * R, SAND - 0.01, cz + inRange(rnd, 0.4, 0.82) * R, inRange(rnd, 0.015, 0.035), 0.03, 5);

  // fogueira na areia e o morador ao lado
  const fx = R * 0.38, fz = cz + R * 0.5;
  campfire(w, fx, SAND + 0.02, fz);
  w.actors.push(duelist(folk(rnd, 0xe05a3c, 0xe8c766), [fx + 0.4, SAND + 0.01, fz - 0.08], -1.35, 0, 0.82));
  barrel(m, -R * 0.62, SAND, cz + R * 0.5, 1.25); crate(m, -R * 0.48, SAND, cz + R * 0.56, 0.17);

  // píer com pescador e bote amarrado
  const deckY = SAND + 0.04;
  const zE = cz + R * 0.82, zEnd = Rw * 0.72;
  pier(w, [[-R * 0.18, zE], [-R * 0.18, zEnd]], 0.46, deckY, WATER, w.foam, 1);
  const fisher = folk(rnd, 0x2f74c8, 0xf3f0e6);
  fisher.beam([0.09, 0.17, 0.02], [0.14, 0.5, 0.5], 0.01, 0.007, 0x6b432c);
  fisher.beam([0.14, 0.5, 0.5], [0.15, -0.14, 0.62], 0.003, 0.003, 0xe8edf5);
  w.actors.push(duelist(fisher, [-R * 0.18, deckY, zEnd - 0.18], 0.1, 0, 0.82));
  w.actors.push(floating(ship(rnd, 0xf4ede0, 0xd8503f, false), 0.55, zE + 0.66, 0.08, 0.76, 2));
  m.beam([-0.08, deckY, zE + 0.62], [0.09, -0.85, zE + 0.66], 0.008, 0.008, 0xd9c794);
  w.actors.push(gull(rnd, Rw * 0.62, 1.0, 0.34, 3.6), gull(rnd, Rw * 0.74, 0.75, 0.28, 5.6));
}

function lighthouse(w: World, x: number, y: number, z: number): void {
  const m = w.m;
  let r = 0.24;
  for (let i = 0; i < 5; i++) {
    m.cyl(x, y + i * 0.21, z, r, r - 0.022, 0.21, 9, i % 2 ? 0xd84b3c : 0xf4efe4);
    r -= 0.022;
  }
  const top = y + 1.05;
  m.cyl(x, top, z, 0.21, 0.21, 0.05, 9, 0x39415a, 0x5c6580);
  for (let i = 0; i < 8; i++) m.box(x + Math.cos(i * 0.785) * 0.18, top + 0.05, z + Math.sin(i * 0.785) * 0.18, 0.018, 0.09, 0.018, 0x2c2f3b);
  w.glow.cyl(x, top + 0.05, z, 0.115, 0.115, 0.17, 8, 0xffd36a, 0xffe9a8, 0xffb23d);
  m.cyl(x, top + 0.22, z, 0.19, 0, 0.21, 9, 0xd84b3c);
  w.beacon = [x, top + 0.135, z];
  m.box(x, y, z + 0.235, 0.11, 0.19, 0.04, 0x5a3626);
  for (const h of [0.5, 0.82]) w.glow.box(x, y + h, z + 0.232 - h * 0.11, 0.06, 0.09, 0.02, 0xffd070, 0xffe9a8);
}

function fountain(w: World, x: number, y: number, z: number): void {
  const m = w.m;
  m.cyl(x, y, z, 0.3, 0.32, 0.12, 10, 0x8c95aa, 0xb8bfcf);
  w.foam.cyl(x, y + 0.1, z, 0.25, 0.25, 0.028, 10, 0x6fc0ef);
  m.cyl(x, y + 0.1, z, 0.08, 0.05, 0.25, 6, 0x9aa3b8);
  m.cyl(x, y + 0.33, z, 0.06, 0.13, 0.07, 8, 0x9aa3b8, 0x8fd2f7);
  w.foam.cyl(x, y + 0.4, z, 0.045, 0, 0.15, 6, 0xe6f6ff);
}

/** Capela com torre e relógio: o ponto de chegada da rua principal. */
function chapel(w: World, x: number, y: number, z: number): void {
  const m = w.m;
  cottage(w, x + 0.12, y, z - 0.1, 0, 0.9, 0xf4ede0, 0x4b66ad, 0.62, 0.46);
  m.box(x - 0.3, y, z + 0.06, 0.34, 0.92, 0.34, 0xe9e0d0, 0xe9e0d0, 0xc9bfae);
  m.box(x - 0.3, y + 0.92, z + 0.06, 0.4, 0.05, 0.4, 0x8a93a8);
  m.cyl(x - 0.3, y + 0.97, z + 0.06, 0.27, 0, 0.45, 4, 0x4b66ad);
  m.box(x - 0.3, y + 1.4, z + 0.06, 0.025, 0.16, 0.025, 0xf2bd32);
  m.box(x - 0.3, y + 1.49, z + 0.06, 0.1, 0.025, 0.025, 0xf2bd32);
  m.box(x - 0.3, y, z + 0.235, 0.14, 0.23, 0.015, 0x5a3626);
  w.glow.box(x - 0.3, y + 0.62, z + 0.238, 0.13, 0.13, 0.012, 0xffe9a8);
  m.box(x - 0.3, y + 0.665, z + 0.246, 0.014, 0.055, 0.008, 0x2c2f3b);
}

/** Vila costeira: ruas em cruz, praça com fonte, casas, capela, mercado, porto e farol na ponta. */
function cidade(w: World): void {
  const { m, rnd, Rw } = w;
  const R = Rw * 0.72, cz = -Rw * 0.05;
  const at = (x: number, z: number): XZ => [x * R, cz + z * R];
  const poly = coast(w, 0, cz, R * 1.12, R, 24, 0.05);
  island(w, poly, 0, cz, SAND, [0x8fae5c, 0x86a555, 0x99b866]);

  const PAVE = SAND + 0.035, UPPER = -0.46;
  const paving = [0xc9bfae, 0xbfb5a6, 0xd4cab8];
  const street = (x: number, y: number, z: number, wx: number, wz: number) => {
    m.box(x, y - 0.04, z, wx, 0.04, wz, 0xa79e93, 0xcdc3b2);
    const long = wx > wz, n = Math.floor((long ? wx : wz) / 0.17);
    for (let i = 0; i < n; i++) {
      const u = -((long ? wx : wz) / 2) + (i + 0.5) * ((long ? wx : wz) / n);
      for (const s of [-0.24, 0.24]) m.box(x + (long ? u : s * wx), y + 0.001, z + (long ? s * wz : u), long ? 0.13 : wx * 0.36, 0.003, long ? wz * 0.36 : 0.13, paving[Math.floor(rnd() * 3)]);
    }
  };
  const [, sz] = at(0, 0.2);
  // praça, rua principal (cais → praça → escada → capela) e rua transversal
  ground(m, ring(0, 0, sz, R * 0.34, R * 0.28, 14), PAVE + 0.004, [0xb9b0b0, 0xc7bfbc, 0xaaa3a8], 0.006, 4);
  street(0, PAVE, (sz + cz + R * 0.99) / 2, 0.34, cz + R * 0.99 - sz);
  street(0, PAVE, (sz + cz - R * 0.14) / 2, 0.34, sz - (cz - R * 0.14));
  street(0, PAVE + 0.002, sz, R * 1.84, 0.3);

  // platô de cima com a capela
  const back: V[] = poly.map((p) => [p[0] * 0.9, 0, Math.min(cz + (p[2] - cz) * 0.9, cz - R * (0.34 - rnd() * 0.04))]);
  terrace(w, back, SAND - 0.02, UPPER, GREENS);
  steps(w, [0, PAVE - 0.01, cz - R * 0.12], [0, UPPER, cz - R * 0.36], 0.36, 6);
  street(0, UPPER + 0.02, cz - R * 0.45, 0.34, R * 0.18);
  street(0, UPPER + 0.022, cz - R * 0.5, R * 1.3, 0.22);
  for (const x of [-0.66, -0.48, -0.31, 0.31, 0.48, 0.66]) { const [a, b] = at(x, -0.34); crag(m, a, SAND, b, 0.13, inRange(rnd, 0.3, 0.42)); }
  chapel(w, 0.06, UPPER, cz - R * 0.66);

  type H = [number, number, number, number, number, number];
  const K = 0.78;
  const up: H[] = [[-0.58, -0.62, 0.05, 0xf0d9a8, 0xd0603c, K], [-0.33, -0.66, 0, 0xe8a98a, 0x6d5a8c, K * 0.95], [0.38, -0.66, 0, 0xbfd8cf, 0x2f8f8c, K], [0.63, -0.58, -0.15, 0xf4ede0, 0xc4483c, K]];
  for (const [x, z, ry, wall, roof, k] of up) { const [a, b] = at(x, z); cottage(w, a, UPPER, b, ry, k, wall, roof); }
  // casas de frente para a rua transversal (lado de trás) e para a praça (lados)
  const low: H[] = [
    [-0.73, 0.01, 0, 0xbfd8cf, 0xd99a35, K], [-0.45, -0.04, 0, 0xf4ede0, 0x4b66ad, K * 1.05], [0.45, -0.04, 0, 0xf1c9a0, 0xc4483c, K * 1.05], [0.73, 0.01, 0, 0xe8a98a, 0x2f8f8c, K],
    [-0.74, 0.43, Math.PI, 0xf1c9a0, 0x4b66ad, K * 0.9], [-0.47, 0.52, Math.PI / 2, 0xf4ede0, 0xd0603c, K], [0.47, 0.52, -Math.PI / 2, 0xf0d9a8, 0x6d5a8c, K], [0.74, 0.41, Math.PI, 0xbfd8cf, 0xd99a35, K * 0.9],
  ];
  for (const [x, z, ry, wall, roof, k] of low) { const [a, b] = at(x, z); cottage(w, a, SAND, b, ry, k, wall, roof); }

  fountain(w, 0, PAVE, sz);
  stall(w, ...xyz(at(-0.2, 0.43), PAVE), 0.5, 0x2f6fd6, 0xf6f2e6, 0.72);
  stall(w, ...xyz(at(0.2, 0.43), PAVE), -0.5, 0xd8503f, 0xf6f2e6, 0.72);
  stall(w, ...xyz(at(-0.28, 0.08), PAVE), 0.55, 0x2f9e62, 0xf6f2e6, 0.72);
  stall(w, ...xyz(at(0.28, 0.08), PAVE), -0.55, 0xe8a23a, 0xf6f2e6, 0.72);
  signBoard(m, ...xyz(at(0.13, 0.66), PAVE), -0.2, 0.62, 1);
  for (const [x, z, d] of [[-0.13, 0.64, 0], [0.13, -0.1, 3.14], [-0.6, 0.27, 0], [0.6, 0.27, 3.14]] as const) { const [a, b] = at(x, z); lampPost(w, a, PAVE, b, d); }
  barrel(m, ...xyz(at(0.33, 0.66), SAND), 0.8); barrel(m, ...xyz(at(0.28, 0.7), SAND), 0.7); crate(m, ...xyz(at(-0.3, 0.7), SAND), 0.12);

  // farol numa ponta de pedra, à beira-mar
  const [lx, lz] = [-Rw * 0.74, cz - Rw * 0.36];
  for (const [dx, dz, r, h] of [[0, 0, 0.42, 0.62], [0.34, 0.1, 0.27, 0.4], [0.02, -0.3, 0.2, 0.34], [0.1, 0.36, 0.18, 0.28]] as const) crag(m, lx + dx, -1.08, lz + dz, r, h, 8);
  lighthouse(w, lx, -0.46, lz);
  // espuma em volta da rocha, recortada pela borda da base para não sobrar no ar
  const surf = ring(lx, -0.965, lz, 0.6, 0.6, 24, 0, rnd, 0.15).map(([px, py, pz]): V => { const k = Math.min(1, (Rw * 0.94) / Math.hypot(px, pz)); return [px * k, py, pz * k]; });
  w.foam.fan(surf, [lx, -0.955, lz], 0xbfe0fb, 0xf6fbff);

  const spots = new Spots(rnd);
  for (const [x, z] of [...up, ...low]) { const [a, b] = at(x, z); spots.take(a, b, 0.33); }
  spots.take(0.06, cz - R * 0.66, 0.52);
  spots.take(lx, lz, 0.6);
  for (let i = 0; i < 9; i++) spots.take(-R * 0.66 + i * R * 0.165, cz - R * 0.5, 0.12);
  spots.scatter(22, 0.12, [-R, R, cz - R, cz - R * 0.42], (x, z) => inside(back, x, z, 0.93), (x, z) => pineAt(w, x, UPPER - 0.01, z, inRange(rnd, 0.5, 0.85)));
  for (const [x, z, s] of [[-0.9, 0.16, 0.34], [0.93, 0.15, 0.38]] as const) { const [a, b] = at(x, z); cubeTree(m, a, SAND, b, s); }
  for (const [x, z] of [[-0.93, 0.38], [0.9, 0.4], [0.62, 0.68], [-0.62, 0.68]] as XZ[]) { const [a, b] = at(x, z); palm(m, a, SAND, b, inRange(rnd, 0.8, 1.0), Math.atan2(b - cz, a)); }
  for (const [x, z] of [[-0.6, 0.02], [0.6, 0.02], [-0.3, -0.2], [0.3, -0.2], [-0.6, 0.45], [0.6, 0.45], [-0.3, 0.64], [0.44, 0.72], [-0.87, -0.14], [0.87, -0.14], [0.66, -0.22], [-0.66, -0.22]] as XZ[]) { const [a, b] = at(x, z); bush(m, a, SAND, b, inRange(rnd, 0.06, 0.1)); }
  shore(w, poly, (x, z) => z > cz + R * 0.6 || (x < -R * 0.6 && z < cz - R * 0.3), 0.6, (z) => (z < cz ? 0.2 : 0));

  // porto: cais da rua principal e um píer lateral
  const deckY = PAVE, zE = cz + R * 0.96;
  pier(w, [[0, zE], [0, Rw * 0.8]], 0.36, deckY, WATER, w.foam, 1);
  pier(w, [[-R * 0.62, cz + R * 0.76], [-R * 0.68, Rw * 0.66]], 0.26, deckY, WATER, w.foam, 1);
  w.actors.push(floating(ship(rnd, 0xf4ede0, 0x2f8f8c, true), Rw * 0.4, Rw * 0.74, 0.35, 0.8, 1));
  w.actors.push(floating(ship(rnd, 0xf4ede0, 0xd8503f, false), -Rw * 0.22, Rw * 0.74, 0.2, 0.62, 3));

  // moradores: a porta tem uns 0,21 de altura
  const P = 0.45;
  w.actors.push(walker(folk(rnd, 0x7a4fc0, 0x3a3f52), [-R * 0.7, PAVE, sz + 0.05], [-R * 0.18, PAVE, sz + 0.05], 0.4, 0.7, P));
  w.actors.push(walker(folk(rnd, 0x3f9e6a, 0xe8c766), [R * 0.72, PAVE, sz - 0.05], [R * 0.2, PAVE, sz - 0.05], 0.36, 2.1, P));
  w.actors.push(walker(folk(rnd, 0xe8a23a, 0x8a4a35, 'pack'), [0.04, deckY, zE + 0.3], [0.04, deckY, sz + 0.45], 0.3, 0.9, P));
  w.actors.push(walker(folk(rnd, 0x2f74c8, 0xf3f0e6), [-0.05, PAVE, sz - 0.35], [-0.05, PAVE, cz - R * 0.1], 0.5, 1.4, P));
  w.actors.push(walker(folk(rnd, 0xd8503f, 0x6a432f), [-R * 0.45, UPPER + 0.02, cz - R * 0.49], [R * 0.45, UPPER + 0.02, cz - R * 0.49], 0.25, 0, P));
  w.actors.push(walker(folk(rnd, 0xf0c03a, 0x4a4f62), [-R * 0.22, PAVE, sz + 0.34], [R * 0.2, PAVE, sz + 0.3], 0.45, 3.2, P));
  gulls(w, 3);
}

const xyz = (p: XZ, y: number): [number, number, number] => [p[0], y, p[1]];

function torch(w: World, x: number, y: number, z: number): void {
  w.m.cyl(x, y, z, 0.022, 0.028, 0.14, 5, 0x5d3a2a);
  w.m.cyl(x, y + 0.13, z, 0.035, 0.068, 0.06, 6, 0x343a4c);
  w.flames.push({ p: [x, y + 0.19, z], s: 0.75 });
  w.pools.push([x * 0.85, -0.37, z * 0.85]);
}

function arena(w: World): void {
  const { m, rnd, Rw, q } = w;
  const R = Rw * 0.68, cz = -Rw * 0.08;
  const at = (x: number, z: number): XZ => [x * R, cz + z * R];
  const poly = coast(w, 0, cz, R * 1.12, R, 22, 0.1);
  island(w, poly, 0, cz, SAND, SANDS);
  const grass = poly.map((p): V => [p[0] * 0.9, 0, Math.min(cz + (p[2] - cz) * 0.9, cz + R * (0.42 + rnd() * 0.12))]);
  terrace(w, grass, SAND - 0.02, -0.68, GREENS, 0x3b663a, 0x5c9a48);

  const [ax, az] = at(0, -0.02);
  const AR = R * 0.62, FLOOR = -0.4, sides = 16;
  m.cyl(ax, -0.72, az, AR * 1.14, AR * 1.1, 0.19, sides, 0x8790a6, 0xaab1c2, 0x596178);
  m.cyl(ax, -0.53, az, AR * 1.02, AR, 0.13, sides, 0x9ba3b7, 0xc3c8d4, 0x737c93);
  ground(m, ring(ax, 0, az, AR * 0.86, AR * 0.86, sides), FLOOR + 0.008, [0xe0c592, 0xd6b983, 0xe8d0a2], 0.008, 4);
  for (const [r0, r1, col] of [[0.33, 0.29, 0xc4543f], [0.1, 0.0, 0xc4543f]] as const) {
    const o = ring(ax, FLOOR + 0.022, az, AR * r0, AR * r0, sides), i = ring(ax, FLOOR + 0.022, az, AR * r1, AR * r1, sides);
    m.loft(o, i, col);
  }

  // muralha ao fundo, pilares e tochas
  const N = 11;
  for (let i = 0; i <= N; i++) {
    const a = Math.PI * 0.92 + (i / N) * Math.PI * 1.16;
    const x = ax + Math.cos(a) * AR * 0.99, z = az + Math.sin(a) * AR * 0.99;
    const broken = i === 2 || i === 9;
    const h = broken ? 0.34 : 0.66;
    m.at(x, FLOOR, z, -a + Math.PI / 2, 1, () => {
      m.box(0, 0, 0, 0.19, 0.07, 0.19, 0x6b748c);
      m.box(0, 0.06, 0, 0.14, h, 0.14, 0xaab1c4, 0xc9ceda, 0x737c94);
      if (!broken) m.box(0, h + 0.05, 0, 0.21, 0.09, 0.21, 0x8d96ad, 0xc9ceda);
      else crag(m, 0.02, h + 0.03, 0, 0.07, 0.1, 5);
    });
    if (!broken && i % 2 === 0) torch(w, x, FLOOR + h + 0.13, z);
    if (i < N) {
      const am = a + (Math.PI * 1.16) / N / 2;
      const mx = ax + Math.cos(am) * AR * 0.98, mz = az + Math.sin(am) * AR * 0.98;
      const len = 2 * AR * Math.sin((Math.PI * 1.16) / N / 2) - 0.08;
      m.at(mx, FLOOR, mz, -am + Math.PI / 2, 1, () => {
        const wh = i === 2 || i === 8 ? 0.17 : 0.36;
        m.box(0, 0, 0, len, wh, 0.09, 0x929bb0, 0xbcc2d0, 0x646d85);
        if (wh > 0.2) for (const s of [-1, 1]) m.box(s * len * 0.28, wh, 0, len * 0.28, 0.09, 0.09, 0xa1a9bd, 0xc9ceda);
      });
      if (i === 1 || i === 4 || i === 6 || i === 9) {
        w.flags.push({ p: [ax + Math.cos(am) * AR * 0.91, FLOOR + 0.44, az + Math.sin(am) * AR * 0.91], w: 0.2, h: 0.36, col: i < 5 ? 0x2f6fd6 : 0xd8503f, ry: -am - Math.PI / 2 });
      }
    }
  }
  for (const s of [-1, 1]) {
    const x = ax + s * AR * 0.62, z = az + AR * 0.83;
    m.box(x, -0.7, z, 0.17, 0.62, 0.17, 0xaab1c4, 0xc9ceda, 0x737c94);
    m.box(x, -0.09, z, 0.23, 0.07, 0.23, 0x8d96ad, 0xc9ceda);
    torch(w, x, -0.02, z);
    w.flags.push({ p: [x, -0.12, z + 0.1], w: 0.15, h: 0.3, col: s < 0 ? 0x2f6fd6 : 0xd8503f, ry: 0 });
  }
  steps(w, [ax, SAND, az + AR * 1.5], [ax, FLOOR, az + AR * 0.92], R * 0.34, 7);

  w.actors.push(duelist(folk(rnd, 0x2f6fd6, 0xc9d2e4, 'spear'), [ax - AR * 0.24, FLOOR + 0.02, az + 0.1], Math.PI / 2, 0));
  w.actors.push(duelist(folk(rnd, 0xd8503f, 0x4a4f62, 'spear'), [ax + AR * 0.24, FLOOR + 0.02, az + 0.1], -Math.PI / 2, 2.4));
  [0x8a5ac0, 0xe8a23a, 0x3f9e6a].forEach((c, i) => {
    const a = 0.35 + i * 0.16;
    const fm = folk(rnd, c, 0x6a432f);
    const x = ax - Math.cos(a) * AR * 1.28, z = az + Math.sin(a) * AR * 1.05;
    w.actors.push(walker(fm, [x, -0.66, z], [x + 0.06, -0.66, z + 0.04], 2.2, i * 2));
  });

  const spots = new Spots(rnd);
  spots.take(ax, az, AR * 1.2);
  spots.take(ax, az + AR * 1.3, 0.34);
  for (const [x, z, s] of [[-0.82, -0.36, 0.5], [0.77, -0.55, 0.58]] as const) {
    const [a, b] = at(x, z);
    spots.take(a, b, s * 0.55);
    cubeTree(m, a, -0.69, b, s);
  }
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * 1.08 + (i / 10) * Math.PI * 0.84;
    const x = Math.cos(a) * R * 0.86, z = cz + Math.sin(a) * R * 0.78;
    crag(m, x, -0.75, z, inRange(rnd, 0.18, 0.3), inRange(rnd, 0.45, 0.85));
    spots.take(x, z, 0.14);
  }
  for (const [x, z] of [[-0.93, 0.2], [0.92, 0.24], [-0.7, 0.55]] as XZ[]) {
    const [a, b] = at(x, z);
    spots.take(a, b, 0.2);
    palm(m, a, inside(grass, a, b) ? -0.68 : SAND, b, inRange(rnd, 1.0, 1.25), Math.atan2(b - cz, a));
  }
  spots.scatter(Math.round(22 * q), 0.16, [-R, R, cz - R, cz + R * 0.5], (x, z) => inside(grass, x, z, 0.93), (x, z) => pineAt(w, x, -0.69, z, inRange(rnd, 0.65, 1.15)));
  spots.scatter(Math.round(24 * q), 0.08, [-R, R, cz - R, cz + R * 0.6], (x, z) => inside(grass, x, z, 0.97), (x, z) => bush(m, x, -0.68, z, inRange(rnd, 0.07, 0.13)));
  stall(w, ...xyz(at(0.6, 0.62), SAND), -0.55, 0xd8503f);
  stall(w, ...xyz(at(-0.45, 0.72), SAND), 0.45, 0x2f6fd6);
  signBoard(m, ...xyz(at(0.27, 0.84), SAND), -0.15, 0.95, 2);
  barrel(m, ...xyz(at(0.8, 0.45), SAND), 1); crate(m, ...xyz(at(-0.66, 0.66), SAND), 0.18);
  for (const s of [-1, 1]) lampPost(w, ax + s * R * 0.27, SAND, az + AR * 1.46, s > 0 ? 3.14 : 0);
  shore(w, poly, (x, z) => z > cz + R * 0.6 && Math.abs(x) < R * 0.6, 0.85, (z) => (z < cz ? 0.4 : 0.03));
  stacks(w);

  const deckY = SAND + 0.02;
  pier(w, [[0, cz + R * 0.94], [0, Rw * 0.92]], 0.4, deckY, WATER, w.foam, 1);
  w.actors.push(floating(ship(rnd, 0xf1e6cc, 0x7a4fc0, true), Rw * 0.43, Rw * 0.66, 0.55, 0.85, 2));
  w.actors.push(walker(folk(rnd, 0xe8a23a, 0x8a4a35, 'pack'), [0, deckY, cz + R * 0.99], [0, deckY, Rw * 0.86], 0.4, 0.7));
  gulls(w, 3);
}

function bunker(w: World): void {
  const { m, glow, rnd, Rw, q } = w;
  const R = Rw * 0.68, cz = -Rw * 0.08;
  const at = (x: number, z: number): XZ => [x * R, cz + z * R];
  const poly = coast(w, 0, cz, R * 1.12, R, 22, 0.09);
  island(w, poly, 0, cz, SAND, SANDS);
  const grass = poly.map((p): V => [p[0] * 0.9, 0, Math.min(cz + (p[2] - cz) * 0.9, cz + R * (0.14 + rnd() * 0.12))]);
  terrace(w, grass, SAND - 0.02, -0.69, GREENS, 0x3b663a, 0x5c9a48);

  // sala aberta na rocha
  const W = R * 1.1, D = R * 0.36, F = -0.655, H = 0.82;
  const zf = cz + R * 0.24, zb = zf - D, TOP = F + H + 0.14;
  m.box(0, SAND - 0.02, zf - D / 2 + 0.05, W + 0.16, F - SAND + 0.02, D + 0.16, 0x646c82, 0x8d94a8);
  for (let i = 0; i < 8; i++) m.box(-W / 2 + (i + 0.5) * (W / 8), F, zf - D / 2, W / 8 - 0.015, 0.008, D - 0.03, 0x7d8498, i % 2 ? 0xaeb4c4 : 0x9ea5b7);
  m.box(0, F, zb, W, H, 0.09, 0x66708a, 0x66708a, 0x4a5269);
  for (const s of [-1, 1]) m.box(s * (W / 2), F, zf - D / 2, 0.11, H, D, 0x78829a, 0x9aa2b8, 0x565e76);
  m.box(0, F + H, zf - D / 2 - 0.02, W + 0.24, 0.13, D + 0.14, 0x565e75, 0x98a0b4);
  const roofD = D + R * 0.32;
  m.box(0, F + H, zf - D - R * 0.16, W + 0.2, 0.135, R * 0.32, 0x565e75, 0x589748);
  ground(m, [[-W / 2 - 0.06, 0, zf - 0.07], [0, 0, zf - 0.09], [W / 2 + 0.06, 0, zf - 0.07], [W / 2 + 0.02, 0, zf - roofD + 0.04], [0, 0, zf - roofD - 0.03], [-W / 2 - 0.02, 0, zf - roofD + 0.04]], TOP - 0.004, GREENS, 0.012, 3);
  for (let i = 0; i < 18; i++) {
    const x = -W / 2 - 0.08 + (i + 0.5) * ((W + 0.16) / 18);
    m.box(x, F + H + 0.02, zf + 0.055, (W + 0.16) / 18, 0.1, 0.02, i % 2 ? 0x2c2f3b : 0xf2bd32);
  }
  for (const s of [-1, 1]) m.box(s * (W / 2 + 0.02), SAND, zf + 0.03, 0.15, H + 0.08, 0.1, 0x49516a, 0x8d96ad);

  // porta redonda do cofre
  const disc = (r: number, z: number, col: number, n = 12) => {
    const o: V[] = Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * r, F + H * 0.36 + Math.sin((i / n) * TAU) * r, z]);
    m.fan(o, [0, F + H * 0.36, z + 0.01], col);
  };
  disc(0.25, zb + 0.052, 0xf2bd32);
  disc(0.21, zb + 0.062, 0x3d4459);
  disc(0.07, zb + 0.078, 0xc9d0de, 8);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    m.beam([Math.cos(a) * 0.14, F + H * 0.36 + Math.sin(a) * 0.14, zb + 0.082], [-Math.cos(a) * 0.14, F + H * 0.36 - Math.sin(a) * 0.14, zb + 0.082], 0.012, 0.012, 0xc9d0de);
  }
  // beliche, caixas, mesa
  const lx = -W / 2 + 0.24;
  for (const y of [0.09, 0.34]) {
    m.box(lx, F + y, zb + D * 0.46, 0.3, 0.05, D * 0.66, 0x7a4c34);
    m.box(lx, F + y + 0.05, zb + D * 0.46, 0.27, 0.035, D * 0.62, y > 0.2 ? 0x3f8fd0 : 0xd8603f);
    m.box(lx, F + y + 0.08, zb + D * 0.22, 0.2, 0.035, 0.12, 0xf4efe4);
  }
  for (const x of [-0.15, 0.15]) for (const z of [0.14, 0.78]) m.box(lx + x, F, zb + D * z, 0.03, 0.47, 0.03, 0x4a2f24);
  crate(m, W / 2 - 0.2, F, zb + 0.22, 0.24); crate(m, W / 2 - 0.45, F, zb + 0.18, 0.18, 0x6f9a58); crate(m, W / 2 - 0.22, F + 0.21, zb + 0.22, 0.16);
  barrel(m, W / 2 - 0.2, F, zf - 0.17, 1.2); barrel(m, W / 2 - 0.39, F, zf - 0.11);
  m.box(W * 0.2, F + 0.14, zb + D * 0.52, 0.32, 0.03, 0.22, 0x8a5a38, 0xb07a50);
  m.box(W * 0.2, F + 0.172, zb + D * 0.52, 0.22, 0.004, 0.15, 0xe8dcb8);
  for (const s of [-1, 1]) m.box(W * 0.2 + s * 0.12, F, zb + D * 0.52, 0.03, 0.15, 0.16, 0x54372a);
  for (const x of [-W * 0.23, W * 0.23]) {
    glow.box(x, F + H - 0.045, zf - D * 0.45, 0.19, 0.035, 0.13, 0xffd980, 0xfff0c0);
    w.pools.push([x, F + 0.03, zf - D * 0.4]);
  }
  w.actors.push(walker(folk(rnd, 0x4f8a55, 0x35553c), [-W * 0.18, F + 0.01, zf - D * 0.2], [W * 0.14, F + 0.01, zf - D * 0.24], 0.55, 0.9));

  // loja no telhado
  const sz = zf - R * 0.42;
  house(w, -W * 0.19, TOP, sz, 0, 0.66, 0.4, 0.42, 0xf0d9a8, 0xc4483c);
  stall(w, W * 0.22, TOP, zf - R * 0.22, -0.1, 0x2f6fd6, 0xf6f2e6, 1.05);
  // placa da loja: moeda
  const py = TOP + 0.84, px = W * 0.2, pz = sz - 0.12;
  for (const s of [-0.22, 0.22]) m.box(px + s, TOP, pz, 0.04, py - TOP, 0.04, 0x5d3a2a);
  m.box(px, py - 0.12, pz, 0.58, 0.3, 0.06, 0x8a5a3c, 0xb07a50);
  m.box(px, py - 0.095, pz + 0.025, 0.5, 0.25, 0.02, 0x2d3242);
  for (const [r, col, dz] of [[0.1, 0xf2bd32, 0.04], [0.065, 0xffe08a, 0.043], [0.028, 0xd99a1e, 0.046]] as const) {
    const o: V[] = Array.from({ length: 10 }, (_, i) => [px - 0.11 + Math.cos(i * TAU / 10) * r, py + 0.03 + Math.sin(i * TAU / 10) * r, pz + dz]);
    m.fan(o, [px - 0.11, py + 0.03, pz + dz], col);
  }
  for (let i = 0; i < 3; i++) m.box(px + 0.11, py - 0.04 + i * 0.065, pz + 0.04, 0.19 - (i % 2) * 0.05, 0.028, 0.01, 0xf2ead8);
  lantern(w, px - 0.34, py + 0.1, pz + 0.02); lantern(w, px + 0.34, py + 0.1, pz + 0.02);
  for (let i = 0; i <= 8; i++) {
    const x = -W / 2 + (i / 8) * W;
    m.box(x, TOP, zf + 0.01, 0.028, 0.12, 0.028, 0x6a432f);
  }
  m.box(0, TOP + 0.1, zf + 0.01, W + 0.03, 0.022, 0.024, 0x9a6a47);
  barrel(m, W * 0.44, TOP, zf - 0.12); crate(m, -W * 0.45, TOP, zf - 0.14, 0.15);
  lampPost(w, -W * 0.44, TOP, zf - 0.34, 0);
  w.smoke.push([-W * 0.19 + 0.18, TOP + 0.75, sz - 0.1]);
  // antena
  const tx = W * 0.47, tz = zb + 0.02;
  for (const s of [-1, 1]) m.beam([tx + s * 0.1, TOP, tz], [tx, TOP + 0.82, tz], 0.014, 0.01, 0xc9d0de);
  for (const y of [0.25, 0.5]) m.box(tx, TOP + y, tz, 0.14 - y * 0.12, 0.016, 0.016, 0xd84b3c);
  glow.box(tx, TOP + 0.82, tz, 0.055, 0.055, 0.055, 0xff5a48);

  // rocha em volta
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) crag(m, s * (W / 2 + 0.25 + (i % 2) * 0.1), SAND - 0.05, zf - 0.08 - i * (R * 0.16), inRange(rnd, 0.19, 0.28), i === 0 ? 0.55 : inRange(rnd, 0.82, 1.14));
    crag(m, s * (W / 2 + 0.44), SAND - 0.03, zf + 0.04, 0.17, 0.3);
  }
  for (let i = 0; i < 7; i++) {
    const x = -W / 2 - 0.1 + i * ((W + 0.2) / 6);
    crag(m, x, -0.75, zb - R * 0.34, inRange(rnd, 0.23, 0.32), inRange(rnd, 0.9, 1.2));
    if (i % 2 === 0) pine(m, x, 0.3 + rnd() * 0.1, zb - R * 0.37, inRange(rnd, 0.65, 0.95));
  }
  // escotilha dos fundos
  const hz = zb - R * 0.34 - 0.3;
  m.box(0, -0.69, hz, 0.44, 0.45, 0.14, 0x39415a, 0x5c6580);
  m.box(0, -0.66, hz - 0.08, 0.34, 0.37, 0.03, 0x9aa2b8);
  m.box(0, -0.52, hz - 0.1, 0.28, 0.05, 0.02, 0xf2bd32);
  steps(w, [W / 2 + 0.72, SAND, zf + 0.34], [W / 2 + 0.14, TOP, zf - 0.2], 0.24, 10);

  // sacos de areia e praia
  for (const s of [-1, 1]) for (let row = 0; row < 2; row++) for (let i = 0; i < 4 - row; i++) {
    const x = s * (W * 0.28 + i * 0.13 + row * 0.065);
    m.box(x, SAND + row * 0.075, zf + 0.24, 0.125, 0.075, 0.1, 0xbda877, 0xd9c794, 0x8f7c52);
  }
  signBoard(m, ...xyz(at(0.24, 0.64), SAND), -0.2, 0.95, 2);
  const [fx, fz] = at(-0.62, 0.55);
  campfire(w, fx, SAND + 0.02, fz);
  for (const [x, z, d] of [[-0.23, 0.72, 0], [0.56, 0.62, 3.14]] as const) { const [a, b] = at(x, z); lampPost(w, a, SAND, b, d); }

  const spots = new Spots(rnd);
  spots.take(0, zf - D / 2, W * 0.5);
  spots.take(-W * 0.4, zf - D / 2, D * 0.7); spots.take(W * 0.4, zf - D / 2, D * 0.7);
  spots.take(W / 2 + 0.45, zf, 0.3); spots.take(0, zb - R * 0.34, 0.5); spots.take(-W * 0.35, zb - R * 0.3, 0.4); spots.take(W * 0.35, zb - R * 0.3, 0.4);
  for (const [x, z, s] of [[-0.8, -0.27, 0.48], [0.78, -0.45, 0.55]] as const) {
    const [a, b] = at(x, z);
    spots.take(a, b, s * 0.55);
    cubeTree(m, a, -0.7, b, s);
  }
  for (const [x, z] of [[-0.92, 0.17], [0.93, 0.15], [0.76, 0.48]] as XZ[]) {
    const [a, b] = at(x, z);
    spots.take(a, b, 0.2);
    palm(m, a, inside(grass, a, b) ? -0.69 : SAND, b, inRange(rnd, 1.0, 1.28), Math.atan2(b - cz, a));
  }
  spots.scatter(Math.round(24 * q), 0.16, [-R, R, cz - R, cz + R * 0.2], (x, z) => inside(grass, x, z, 0.93), (x, z) => pineAt(w, x, -0.7, z, inRange(rnd, 0.65, 1.15)));
  spots.scatter(Math.round(20 * q), 0.08, [-R, R, cz - R, cz + R * 0.3], (x, z) => inside(grass, x, z, 0.97), (x, z) => bush(m, x, -0.69, z, inRange(rnd, 0.07, 0.13)));
  shore(w, poly, (x, z) => z > cz + R * 0.55 && Math.abs(x) < R * 0.7, 0.85, (z) => (z < cz ? 0.45 : 0.03));
  stacks(w);

  const deckY = SAND + 0.02;
  pier(w, [[0, cz + R * 0.93], [0, Rw * 0.92]], 0.42, deckY, WATER, w.foam, 1);
  w.actors.push(floating(ship(rnd, 0xf1e6cc, 0x2f9e62, true), Rw * 0.43, Rw * 0.66, 0.55, 0.85, 1));
  w.actors.push(walker(folk(rnd, 0xe8a23a, 0x8a4a35, 'pack'), [0, deckY, cz + R * 0.99], [0, deckY, Rw * 0.86], 0.4, 0.7));
  gulls(w, 3);
}

export const THEMES: Record<'ilha' | 'cidade' | 'arena' | 'bunker', (w: World) => void> = { ilha, cidade, arena, bunker };
