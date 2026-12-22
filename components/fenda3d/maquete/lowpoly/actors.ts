import * as THREE from 'three';
import { Mesher, ring } from './kit';
import type { Rnd, V } from './kit';

export interface Actor { m: Mesher; glow?: Mesher; pose(o: THREE.Object3D, t: number): void }


/** Boneco de blocos facetados, de frente para +z. */
export function folk(rnd: Rnd, shirt: number, hat: number, extra: 'none' | 'spear' | 'pack' = 'none'): Mesher {
  const m = new Mesher(rnd, 0.06);
  for (const x of [-0.04, 0.04]) m.box(x, 0, 0, 0.055, 0.12, 0.065, 0x343a50);
  m.box(0, 0.11, 0, 0.16, 0.16, 0.11, shirt);
  for (const x of [-0.105, 0.105]) m.box(x, 0.13, 0, 0.045, 0.14, 0.06, shirt);
  m.box(0, 0.27, 0, 0.13, 0.115, 0.12, 0xf0bd91);
  for (const x of [-0.028, 0.028]) m.box(x, 0.32, 0.061, 0.018, 0.028, 0.004, 0x2a2230);
  m.cyl(0, 0.375, 0, 0.11, 0.1, 0.022, 7, hat);
  m.cyl(0, 0.395, 0, 0.07, 0.035, 0.07, 6, hat);
  if (extra === 'pack') m.box(0, 0.13, -0.09, 0.11, 0.13, 0.075, 0x8a5a36);
  if (extra === 'spear') {
    m.beam([0.13, 0.06, -0.06], [0.13, 0.3, 0.26], 0.012, 0.012, 0x6b432c);
    m.cyl(0.13, 0.29, 0.26, 0.035, 0, 0.09, 4, 0xe8edf5);
    m.box(-0.14, 0.11, 0.07, 0.04, 0.17, 0.14, shirt, 0xf2d27a);
  }
  return m;
}

export function walker(m: Mesher, a: V, b: V, speed: number, phase: number, size = 1.1): Actor {
  return {
    m,
    pose(o, t) {
      const u = t * speed + phase;
      const k = 0.5 - 0.5 * Math.cos(u);
      const fwd = Math.sin(u) >= 0 ? 1 : -1;
      o.position.set(a[0] + (b[0] - a[0]) * k, a[1] + Math.abs(Math.sin(u * 9)) * 0.025, a[2] + (b[2] - a[2]) * k);
      o.rotation.set(0, Math.atan2((b[0] - a[0]) * fwd, (b[2] - a[2]) * fwd), Math.sin(u * 9) * 0.06);
      o.scale.setScalar(size);
    },
  };
}

export function duelist(m: Mesher, at: V, ry: number, phase: number, size = 1.45): Actor {
  return {
    m,
    pose(o, t) {
      const lunge = size < 1 ? Math.max(0, Math.sin(t * 1.3 + phase)) * 0.02 : Math.max(0, Math.sin(t * 2.4 + phase)) ** 3 * 0.17;
      o.position.set(at[0] + Math.sin(ry) * lunge, at[1] + Math.abs(Math.sin(t * 4.8 + phase)) * 0.025, at[2] + Math.cos(ry) * lunge);
      o.rotation.set(lunge * 0.9, ry, 0, 'YXZ');
      o.scale.setScalar(size);
    },
  };
}

/** Navio de madeira; proa em +x, linha d'água em y=0. */
export function ship(rnd: Rnd, sail: number, stripe: number, big: boolean): { m: Mesher; glow: Mesher } {
  const m = new Mesher(rnd, 0.09), glow = new Mesher(rnd, 0);
  const deck: [number, number][] = [[-0.72, -0.25], [-0.3, -0.31], [0.3, -0.28], [0.62, -0.15], [0.86, 0], [0.62, 0.15], [0.3, 0.28], [-0.3, 0.31], [-0.72, 0.25]];
  const lvl = (y: number, sx: number, sz: number): V[] => deck.map(([x, z]) => [x * sx, y, z * sz]);
  const keel = lvl(-0.08, 0.8, 0.55), mid = lvl(0.09, 0.94, 0.96), top = lvl(0.22, 1, 1), rail = lvl(0.31, 1.02, 1.05);
  m.loft(keel, mid, 0x3f2620, 0x7a432d);
  m.loft(mid, top, 0x8d5036, 0x9c5c3d);
  m.loft(lvl(0.205, 1.02, 1.04), lvl(0.245, 1.025, 1.05), 0xd08a55);
  m.loft(top, rail, 0x74412e, 0x8a5036);
  m.loft(lvl(0.31, 0.95, 0.9), rail, 0xd89a62);
  m.fan(lvl(0.22, 0.97, 0.94), [0, 0.22, 0], 0xa9754e);
  const foam: V[] = lvl(0.012, 1.04, 1.16), inner = lvl(0.02, 0.85, 0.7);
  for (let i = 0; i < foam.length; i++) { const j = (i + 1) % foam.length; m.quad(inner[i], inner[j], foam[j], foam[i], 0x9fd0f5); }
  if (!big) {
    for (const x of [-0.3, 0.15]) m.box(x, 0.22, 0, 0.1, 0.05, 0.46, 0x6b4330);
    m.beam([0, 0.22, 0], [0, 0.95, 0], 0.025, 0.018, 0x5d3a2a);
    m.tri([0.02, 0.92, 0], [0.02, 0.38, 0], [0.5, 0.38, 0.05], sail);
    m.tri([0.02, 0.92, 0], [0.5, 0.38, 0.05], [0.24, 0.62, 0.11], stripe);
    crate(m, -0.45, 0.22, 0.05, 0.14);
    return { m, glow };
  }
  m.box(-0.56, 0.22, 0, 0.3, 0.22, 0.42, 0x8a5036, 0xb47a50);
  m.box(-0.56, 0.43, 0, 0.35, 0.04, 0.47, 0x4a2f2a);
  for (const z of [-0.11, 0.11]) glow.box(-0.405, 0.28, z, 0.012, 0.09, 0.09, 0xffc257, 0xffe9a8);
  for (const [x, z] of [[0.36, 0.13], [0.45, -0.05], [-0.22, -0.18]] as const) barrel(m, x, 0.22, z, 0.9);
  crate(m, -0.2, 0.22, 0.14, 0.14);
  m.beam([0.8, 0.26, 0], [1.12, 0.42, 0], 0.025, 0.014, 0x6b432c);
  for (const [x, h, w] of [[0.13, 1.42, 0.41], [-0.29, 1.18, 0.32]] as const) {
    m.beam([x, 0.22, 0], [x, h, 0], 0.033, 0.02, 0x6e4330, 5);
    // vergas braceadas, para a vela aparecer de quase qualquer ângulo
    m.at(x, 0, 0, 0.75, 1, () => {
      for (const y of [h - 0.14, h * 0.42]) m.beam([0, y, -w - 0.03], [0, y, w + 0.03], 0.016, 0.016, 0x5d3a2a);
      const y0 = h * 0.42, y1 = h - 0.15, n = 5;
      for (let i = 0; i < n; i++) {
        const u = i / n, v = (i + 1) / n;
        const bx = (q: number) => 0.03 + Math.sin(q * Math.PI) * 0.15;
        const wd = (q: number) => w * (1 - q * 0.14);
        m.quad([bx(u), y0 + (y1 - y0) * u, -wd(u)], [bx(u), y0 + (y1 - y0) * u, wd(u)], [bx(v), y0 + (y1 - y0) * v, wd(v)], [bx(v), y0 + (y1 - y0) * v, -wd(v)], i === 2 ? stripe : sail);
      }
    });
    m.tri([x, h + 0.14, 0], [x, h, 0], [x - 0.24, h + 0.07, 0], stripe);
  }
  return { m, glow };
}

function crate(m: Mesher, x: number, y: number, z: number, w: number): void {
  m.box(x, y, z, w, w * 0.85, w, 0xb98852, 0xd6a96c, 0x7e5a38);
}
function barrel(m: Mesher, x: number, y: number, z: number, s: number): void {
  const r = 0.065 * s;
  const a = ring(x, y, z, r, r, 7), b = ring(x, y + 0.085 * s, z, r * 1.22, r * 1.22, 7), c = ring(x, y + 0.17 * s, z, r, r, 7);
  m.loft(a, b, 0x6b3e27, 0xb0713f);
  m.loft(b, c, 0xb0713f, 0x6b3e27);
  m.fan(c, [x, y + 0.17 * s, z], 0x4d2f20);
}

export function floating(s: { m: Mesher; glow?: Mesher }, x: number, z: number, ry: number, scale: number, phase: number): Actor {
  return {
    m: s.m,
    glow: s.glow,
    pose(o, t) {
      o.position.set(x, -0.99 + Math.sin(t * 1.4 + phase) * 0.018, z);
      o.rotation.set(Math.sin(t * 1.1 + phase) * 0.035, ry, Math.sin(t * 0.9 + phase) * 0.025);
      o.scale.setScalar(scale);
    },
  };
}

/** Gaivota: duas asas em V; bate asas variando a escala em y. */
export function gull(rnd: Rnd, radius: number, y: number, speed: number, phase: number): Actor {
  const m = new Mesher(rnd, 0.02);
  // corpo em losango e asas largas dobradas, legíveis mesmo pequenas
  const nose: V = [0, 0, 0.12], tail: V = [0, 0.01, -0.13];
  const belt: V[] = [[0.035, 0, 0.02], [0, 0.035, 0.02], [-0.035, 0, 0.02], [0, -0.035, 0.02]];
  belt.forEach((p, i) => { const q = belt[(i + 1) % 4]!, c = i < 2 ? 0xf4f7fc : 0xc9d3e4; m.tri(p, q, nose, c); m.tri(p, q, tail, c); });
  m.tri([-0.05, 0.012, -0.17], [0.05, 0.012, -0.17], [0, 0.01, -0.09], 0x5a6684);
  for (const s of [-1, 1]) {
    m.quad([0, 0.02, 0.06], [s * 0.14, 0.075, 0.045], [s * 0.14, 0.075, -0.045], [0, 0.02, -0.06], 0x9fb2cf);
    m.tri([s * 0.14, 0.075, 0.045], [s * 0.3, 0.03, -0.055], [s * 0.14, 0.075, -0.045], 0x4c5874);
  }
  m.tri([0, 0, 0.17], [0.018, 0, 0.11], [-0.018, 0, 0.11], 0xf0a83a);
  return {
    m,
    pose(o, t) {
      const a = t * speed + phase;
      o.position.set(Math.cos(a) * radius, y + Math.sin(a * 3) * 0.08, Math.sin(a) * radius);
      o.rotation.set(0, Math.atan2(-Math.sin(a) * speed, Math.cos(a) * speed), -0.3, 'YXZ');
      o.scale.set(1.15, 1.3 + Math.sin(t * 8 + phase * 5) * 1.3, 1.15);
    },
  };
}

