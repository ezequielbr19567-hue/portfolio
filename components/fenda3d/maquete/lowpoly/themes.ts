import { Mesher, ground, ring } from './kit';
import type { Rnd, V } from './kit';
import { barrel, bush, crag, crate, cubeTree, house, lampPost, lantern, palm, pier, pine, signBoard, stall } from './props';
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
  beacon?: V;
}

export const WATER = -1;
const SAND = -0.8;
const GRASS = -0.63;
const TAU = Math.PI * 2;
const TOPO = 0.06;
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

/** Cachoeira em degraus: desce do alto do morro até o mar. */
function falls(w: World, path: V[], width: number): void {
  const d = [path[path.length - 1][0] - path[0][0], path[path.length - 1][2] - path[0][2]];
  const l = Math.hypot(d[0], d[1]) || 1, nx = -d[1] / l, nz = d[0] / l;
  const side = (p: V, s: number, k: number): V => [p[0] + nx * s * width * k, p[1], p[2] + nz * s * width * k];
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1], ka = 0.8 + i * 0.12, kb = 0.8 + (i + 1) * 0.12;
    const drop = Math.abs(a[1] - b[1]) > 0.1;
    [0xa9dcf8, 0xf4fbff, 0x86c9f3, 0xdcf1ff, 0x97d2f5].forEach((c, j) => {
      const u = -1 + j * 0.4, v = u + 0.4;
      w.foam.quad(side(a, u, ka), side(a, v, ka), side(b, v, kb), side(b, u, kb), drop ? c : 0x6fb6ee);
    });
  }
  const end = path[path.length - 1];
  for (let i = 0; i < 6; i++) w.foam.box(end[0] + nx * (i - 2.5) * 0.11, -1.02, end[2] + nz * (i - 2.5) * 0.11 + Math.sin(i * 2.3) * 0.05, 0.13, 0.1 + (i % 3) * 0.035, 0.13, 0xcfe8fc, 0xffffff);
}

function gulls(w: World, n: number): void {
  for (let i = 0; i < n; i++) w.actors.push(gull(w.rnd, w.Rw * (0.6 + i * 0.08), 1.02 + i * 0.12, 0.34 - i * 0.03, [3.45, 5.75, 4.35][i]));
}

function ilha(w: World): void {
  const { m, rnd, Rw, q } = w;
  const R = Rw * 0.67, cz = -Rw * 0.09;
  const at = (x: number, z: number): XZ => [x * R, cz + z * R];
  const poly = coast(w, 0, cz, R * 1.13, R, 26);
  island(w, poly, 0, cz, SAND, SANDS);

  const grass: V[] = poly.map((p) => {
    const x = p[0] * 0.87;
    let z = cz + (p[2] - cz) * 0.87;
    const limit = cz + R * (0.14 + Math.abs(x / R) * 0.12 + rnd() * 0.1);
    if (z > limit) z = limit;
    return [x, 0, z];
  });
  terrace(w, grass, SAND - 0.02, GRASS, GREENS, 0x3b663a, 0x5c9a48);

  // morro de lajes
  const [hx, hz] = at(-0.08, -0.37);
  const summit = ring(hx, 0, hz, R * 0.5, R * 0.37, 12, 0, rnd, 0.1);
  terrace(w, summit, GRASS, TOPO, [0x559247, 0x4c8741, 0x609c4c]);
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * TAU;
    const front = Math.sin(a) > 0.2;
    crag(m, hx + Math.cos(a) * R * 0.5, GRASS - 0.05, hz + Math.sin(a) * R * 0.37, R * inRange(rnd, 0.1, 0.17), i === 13 || i === 14 ? 0.5 : front ? inRange(rnd, 0.5, 0.78) : inRange(rnd, 0.7, 1.08));
  }
  const [ux, uz] = at(-0.43, -0.5);
  for (let i = 0; i < 6; i++) crag(m, ux + Math.cos(i * 1.05) * R * 0.19, GRASS, uz + Math.sin(i * 1.05) * R * 0.15, R * 0.14, inRange(rnd, 0.9, 1.18));
  crag(m, ux, GRASS, uz, R * 0.27, 1.14, 8);
  const hut = GRASS + 1.16;
  house(w, ux, hut, uz, 0.35, 0.66, 0.34, 0.48, 0x8a5f47, 0x4a3a4c);
  for (let i = 0; i < 5; i++) m.box(ux - 0.3 + i * 0.15, hut, uz + 0.31, 0.025, 0.13, 0.025, 0x5d3a2a);
  m.box(ux, hut + 0.11, uz + 0.31, 0.64, 0.022, 0.022, 0x7a4f36);
  steps(w, [hx + R * 0.34, GRASS, hz + R * 0.6], [hx + R * 0.26, TOPO, hz + R * 0.28], R * 0.17, 7);
  const blocos: [number, number, number, number][] = [[-0.7, -0.3, 0.27, 0.78], [-0.86, -0.12, 0.18, 0.5], [0.42, -0.05, 0.19, 0.62], [0.56, -0.62, 0.26, 0.82], [0.25, 0.08, 0.14, 0.36]];
  for (const [x, z, r, h] of blocos) { const [a, b] = at(x, z); crag(m, a, GRASS - 0.06, b, R * r, h, 6); }

  // praia
  const [s1x, s1z] = at(-0.34, 0.43), [s2x, s2z] = at(0.36, 0.5);
  stall(w, s1x, SAND + 0.02, s1z, 0.25, 0x2f9e62, 0xf6f2e6, 1.12);
  stall(w, s2x, SAND + 0.02, s2z, -0.35, 0x2f6fd6, 0xf6f2e6, 1.12);
  for (let i = 0; i < 3; i++) {
    const [x, z] = at(-0.08 + i * 0.13, i === 1 ? 0.39 : 0.45);
    signBoard(m, x, SAND + 0.015, z, (1 - i) * 0.4, 0.92, i);
  }
  const [fx, fz] = at(0.71, 0.36);
  campfire(w, fx, SAND + 0.02, fz);
  const [bx, bz] = at(-0.68, 0.4);
  barrel(m, bx, SAND, bz, 1.1); barrel(m, bx + 0.17, SAND, bz + 0.07); crate(m, bx + 0.05, SAND, bz + 0.22, 0.17);
  for (let i = 0; i < 26 * q; i++) {
    const [x, z] = at(inRange(rnd, -0.8, 0.8), inRange(rnd, 0.3, 0.85));
    if (inside(poly, x, z, 0.93)) crag(m, x, SAND - 0.01, z, inRange(rnd, 0.015, 0.04), 0.035, 5);
  }

  // vegetação
  const spots = new Spots(rnd);
  spots.take(ux, uz, R * 0.33);
  for (let i = 0; i < 6; i++) spots.take(R * 0.04, hz - R * 0.16 - i * R * 0.16, 0.14);
  spots.take(hx + R * 0.3, hz + R * 0.44, R * 0.13);
  for (const [x, z, r] of blocos) { const [a, b] = at(x, z); spots.take(a, b, R * r * 0.7); }
  const ct: [number, number, number, number][] = [[0.62, -0.28, GRASS, 0.62], [0.14, -0.46, TOPO, 0.58], [0.76, 0.02, GRASS, 0.4], [-0.73, -0.06, GRASS, 0.44]];
  for (const [x, z, y, s] of ct) {
    const [px, pz] = at(x, z);
    spots.take(px, pz, s * 0.58);
    shade(w, px + 0.1, y, pz, s * 0.55, y === GRASS ? 0x437f3c : 0x3d7238);
    cubeTree(m, px, y, pz, s);
  }
  const palms: XZ[] = [[-0.9, 0.2], [-0.62, 0.17], [0.9, 0.18], [0.57, 0.2], [0.72, -0.62], [-0.42, -0.7]];
  palms.forEach(([x, z], i) => {
    const [px, pz] = at(x, z);
    spots.take(px, pz, 0.16);
    palm(m, px, inside(grass, px, pz) ? GRASS : SAND, pz, inRange(rnd, 1.0, 1.32) * (i === 5 ? 1.15 : 1), Math.atan2(pz - cz, px) + (rnd() - 0.5) * 0.7);
  });
  const box: [number, number, number, number] = [-R, R, cz - R, cz + R * 0.3];
  for (const [x, z, h] of [[-0.55, 0.04, 1.05], [-0.8, -0.3, 1.2], [0.4, 0.14, 0.82], [-0.66, -0.62, 1.3], [0.36, -0.78, 1.25], [-0.26, -0.8, 1.1]] as const) {
    const [px, pz] = at(x, z);
    spots.take(px, pz, 0.14);
    pineAt(w, px, GRASS, pz, h);
  }
  spots.scatter(Math.round(8 * q), 0.19, box, (x, z) => inside(summit, x, z, 0.86), (x, z) => pineAt(w, x, TOPO, z, inRange(rnd, 0.85, 1.38)));
  spots.scatter(Math.round(17 * q), 0.19, box, (x, z) => inside(grass, x, z, 0.92) && !inside(summit, x, z, 1.28), (x, z) => pineAt(w, x, GRASS, z, inRange(rnd, 0.68, 1.2)));
  for (let i = 0; i < grass.length; i++) {
    const a = grass[i], b = grass[(i + 1) % grass.length];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.2);
    for (let j = 0; j < n; j++) {
      const x = a[0] + ((b[0] - a[0]) * j) / n, z = a[2] + ((b[2] - a[2]) * j) / n;
      if (z > cz && rnd() < 0.75) bush(m, x, SAND, z, inRange(rnd, 0.09, 0.15));
    }
  }
  spots.scatter(Math.round(22 * q), 0.08, box, (x, z) => inside(grass, x, z, 0.96) && !inside(summit, x, z, 1.15), (x, z) => bush(m, x, GRASS, z, inRange(rnd, 0.06, 0.12)));
  shore(w, poly, (x, z) => (z > cz + R * 0.45 && Math.abs(x) < R * 0.82) || (z < cz - R * 0.6 && Math.abs(x - R * 0.04) < 0.34), 0.82, (z) => (z < cz ? 0.36 : 0.02));

  // cachoeira nos fundos
  const fx0 = hx + R * 0.12;
  falls(w, [[fx0, TOPO + 0.04, hz - R * 0.16], [fx0, TOPO + 0.02, hz - R * 0.53], [fx0, -0.56, hz - R * 0.6], [fx0, -0.57, cz - R * 1.04], [fx0, -0.99, cz - R * 1.13]], 0.21);
  stacks(w);

  // píer, navio e gente
  const deckY = SAND + 0.02;
  const zEdge = cz + R * 0.99;
  pier(w, [[-R * 0.66, zEdge], [R * 0.14, zEdge + 0.02]], 0.36, deckY, WATER, w.foam, 3);
  pier(w, [[-R * 0.34, zEdge + 0.18], [-R * 0.46, Rw * 0.91]], 0.3, deckY, WATER, w.foam, 2);
  for (const [x, z] of [[-R * 0.55, zEdge], [R * 0.05, zEdge + 0.02]] as XZ[]) barrel(m, x, deckY, z, 0.8);
  w.actors.push(floating(ship(rnd, 0xf1e6cc, 0xd8503f, true), Rw * 0.36, Rw * 0.7, 0.3, 1.02, 0));
  w.actors.push(walker(folk(rnd, 0x2f74c8, 0xf3f0e6), [-R * 0.56, deckY, zEdge], [R * 0.02, deckY, zEdge], 0.45, 0.8));
  w.actors.push(walker(folk(rnd, 0xe05a3c, 0xe8c766, 'pack'), [R * 0.02, SAND + 0.02, cz + R * 0.66], [R * 0.6, SAND + 0.02, cz + R * 0.56], 0.33, 2.2));
  gulls(w, 3);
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

function cidade(w: World): void {
  const { m, rnd, Rw, q } = w;
  const R = Rw * 0.69, cz = -Rw * 0.07;
  const at = (x: number, z: number): XZ => [x * R, cz + z * R];
  const poly = coast(w, 0, cz, R * 1.12, R, 22, 0.06);
  island(w, poly, 0, cz, SAND, [0xc7b7a4, 0xbcad9d, 0xd2c2ac]);
  const PAVE = SAND + 0.02;
  const [px, pz] = at(0, 0.22);
  ground(m, ring(px, 0, pz, R * 0.46, R * 0.36, 12), PAVE, [0xa9a3a8, 0xbab3b4, 0x9d98a2, 0xc7bfbc], 0.012, 4);

  const back: V[] = poly.map((p) => {
    const x = p[0] * 0.9;
    let z = cz + (p[2] - cz) * 0.9;
    if (z > cz - R * 0.2) z = cz - R * (0.2 - rnd() * 0.07);
    return [x, 0, z];
  });
  terrace(w, back, SAND - 0.02, -0.3, GREENS);
  for (const p of back) if (p[2] < cz - R * 0.3) crag(m, p[0], -0.9, p[2], inRange(rnd, 0.16, 0.27), inRange(rnd, 0.55, 0.9));
  steps(w, [0, SAND, cz + R * 0.1], [0, -0.3, cz - R * 0.19], R * 0.24, 7);
  for (const x of [-0.62, -0.43, -0.25, 0.25, 0.43, 0.62]) { const [a, b] = at(x, -0.19); crag(m, a, SAND, b, 0.15, inRange(rnd, 0.4, 0.56)); }

  const up: [number, number, number, number, number, number][] = [[-0.34, -0.45, 0.25, 0xf0d9a8, 0xd0603c, 1.05], [0.17, -0.55, -0.05, 0xf4ede0, 0x2f8f8c, 1.15], [0.58, -0.37, -0.35, 0xe8a98a, 0x4b66ad, 0.95]];
  for (const [x, z, ry, wall, roof, k] of up) { const [a, b] = at(x, z); house(w, a, -0.3, b, ry, 0.66 * k, 0.46 * k, 0.52 * k, wall, roof); }
  const low: [number, number, number, number, number, number][] = [[-0.7, 0.1, 0.62, 0xbfd8cf, 0xd99a35, 1], [0.71, 0.12, -0.7, 0xf1c9a0, 0xc4483c, 1], [-0.6, 0.52, 0.35, 0xf4ede0, 0x4b66ad, 0.85]];
  for (const [x, z, ry, wall, roof, k] of low) { const [a, b] = at(x, z); house(w, a, SAND, b, ry, 0.62 * k, 0.42 * k, 0.48 * k, wall, roof); }

  const [lx, lz] = at(-0.68, -0.4);
  crag(m, lx, -0.6, lz, 0.4, 0.66, 9);
  lighthouse(w, lx, 0.06, lz);

  fountain(w, px, PAVE, pz - 0.02);
  stall(w, ...xyz(at(0.42, 0.45), PAVE), -0.55, 0xd8503f);
  stall(w, ...xyz(at(-0.24, 0.57), PAVE), 0.3, 0x2f6fd6);
  stall(w, ...xyz(at(0.45, 0.04), PAVE), -0.9, 0x2f9e62, 0xf6f2e6, 0.9);
  signBoard(m, ...xyz(at(0.16, 0.62), PAVE), -0.2, 0.9, 1);
  for (const [x, z, d] of [[-0.42, 0.17, 0], [0.24, 0.0, 3.1], [-0.3, -0.02, 0.2], [0.68, 0.42, 2.6]] as const) {
    const [a, b] = at(x, z);
    lampPost(w, a, PAVE, b, d);
  }
  barrel(m, ...xyz(at(0.66, 0.3), PAVE), 1); barrel(m, ...xyz(at(0.6, 0.34), PAVE), 0.85); crate(m, ...xyz(at(-0.42, 0.66), PAVE), 0.17);

  for (const [x, z] of [[-0.12, 0.3], [0.2, 0.4], [-0.45, 0.34], [0.54, 0.26]] as XZ[]) {
    const [a, b] = at(x, z);
    m.box(a, PAVE, b, 0.22, 0.045, 0.07, 0x8a5a38, 0xc08a5c);
    crate(m, a + 0.18, PAVE, b + 0.05, 0.08, 0xc99a5e);
    bush(m, a - 0.19, PAVE, b, 0.07);
  }
  w.actors.push(walker(folk(rnd, 0x3f9e6a, 0xe8c766), [px - R * 0.3, PAVE, pz - 0.3], [px - R * 0.1, PAVE, pz + 0.12], 0.5, 1.4));

  const spots = new Spots(rnd);
  for (const [x, z] of [...up, ...low]) { const [a, b] = at(x, z); spots.take(a, b, 0.4); }
  spots.take(lx, lz, 0.4);
  spots.take(0, cz - R * 0.25, 0.3);
  const [c1x, c1z] = at(0.86, -0.12), [c2x, c2z] = at(-0.11, -0.8);
  cubeTree(m, c1x, SAND, c1z, 0.45); cubeTree(m, c2x, -0.3, c2z, 0.55);
  spots.take(c1x, c1z, 0.3); spots.take(c2x, c2z, 0.3);
  spots.scatter(Math.round(18 * q), 0.16, [-R, R, cz - R, cz - R * 0.25], (x, z) => inside(back, x, z, 0.93), (x, z) => pineAt(w, x, -0.31, z, inRange(rnd, 0.6, 1.05)));
  for (const [x, z] of [[-0.87, 0.34], [0.88, 0.36], [0.69, 0.57]] as XZ[]) { const [a, b] = at(x, z); palm(m, a, SAND, b, inRange(rnd, 0.95, 1.2), Math.atan2(b - cz, a)); }
  for (let i = 0; i < 20 * q; i++) {
    const [x, z] = at(inRange(rnd, -0.9, 0.9), inRange(rnd, -0.15, 0.3));
    if (Math.abs(x) > R * 0.5 && inside(poly, x, z, 0.93)) bush(m, x, SAND, z, inRange(rnd, 0.07, 0.13));
  }
  shore(w, poly, (_x, z) => z > cz + R * 0.55, 0.7, (z) => (z < cz ? 0.35 : 0));
  stacks(w);

  const deckY = SAND + 0.02, zE = cz + R * 0.96;
  pier(w, [[R * 0.04, zE - 0.06], [R * 0.04, Rw * 0.91]], 0.4, deckY, WATER, w.foam, 1);
  pier(w, [[-R * 0.68, cz + R * 0.73], [-R * 0.86, cz + R * 1.1]], 0.28, deckY, WATER, w.foam, 1);
  w.actors.push(floating(ship(rnd, 0xf4ede0, 0x2f8f8c, true), Rw * 0.43, Rw * 0.65, 0.55, 0.9, 1));
  w.actors.push(floating(ship(rnd, 0xf4ede0, 0xd8503f, false), -Rw * 0.33, Rw * 0.71, 2.5, 0.85, 3));
  w.actors.push(walker(folk(rnd, 0x7a4fc0, 0x3a3f52), [-R * 0.32, PAVE, pz + 0.35], [R * 0.24, PAVE, pz + 0.42], 0.4, 0.7));
  w.actors.push(walker(folk(rnd, 0xe8a23a, 0x8a4a35, 'pack'), [R * 0.04, deckY, zE + 0.1], [R * 0.04, deckY, Rw * 0.84], 0.36, 0.7));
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
