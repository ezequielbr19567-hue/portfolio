import { ring } from './kit';
import type { Mesher, V } from './kit';

export interface Sink {
  m: Mesher;      // estático opaco
  glow: Mesher;   // lâmpadas e janelas
  pools: V[];     // [x, y, z] de cada poça de luz
}

const TAU = Math.PI * 2;
/** Cor noturna das janelas; de dia o motor troca por vidro azul. */
export const WINDOW = 0xffd98b;

/** Rochedo de laje: prisma irregular de topo claro, a marca da ilha. */
export function crag(m: Mesher, x: number, y: number, z: number, r: number, h: number, sides = 5 + Math.floor(m.rnd() * 3)): void {
  const rot = m.rnd() * TAU;
  const lo = ring(x, y, z, r, r, sides, rot, m.rnd, 0.16);
  const tx = (m.rnd() - 0.5) * r * 0.3, tz = (m.rnd() - 0.5) * r * 0.3;
  const k = 0.68 + m.rnd() * 0.24;
  const hi: V[] = lo.map((p) => [x + tx + (p[0] - x) * k, y + h * (0.86 + m.rnd() * 0.24), z + tz + (p[2] - z) * k]);
  const tone = [0x6b7690, 0x77829a, 0x636e88][Math.floor(m.rnd() * 3)];
  m.loft(lo, hi, 0x454e66, tone);
  m.fan(hi, [x + tx, y + h * 1.04, z + tz], 0x99a4ba, 0xa3aec2);
}

export function bush(m: Mesher, x: number, y: number, z: number, r: number): void {
  const col = [0x2e6b45, 0x357a4b, 0x2a6140][Math.floor(m.rnd() * 3)];
  const a = ring(x, y, z, r, r, 6, m.rnd() * TAU, m.rnd, 0.2);
  const b = ring(x, y + r * 0.55, z, r * 0.82, r * 0.82, 6, m.rnd() * TAU, m.rnd, 0.2);
  m.loft(a, b, col);
  m.fan(b, [x, y + r * 0.95, z], col, 0x4f9a5c);
}

/** Pinheiro de lâminas: andares em estrela com pontas caídas. */
export function pine(m: Mesher, x: number, y: number, z: number, h: number): void {
  m.cyl(x, y, z, h * 0.055, h * 0.035, h * 0.3, 5, 0x7a4a34);
  const tiers = 5;
  const spin = m.rnd() * TAU;
  const tones = [[0x23553d, 0x3f8555], [0x295f41, 0x4a935a], [0x2f6a47, 0x57a263]][Math.floor(m.rnd() * 3)];
  for (let i = 0; i < tiers; i++) {
    const base = y + h * (0.2 + i * 0.145);
    const R = h * 0.33 * (1 - i * 0.145);
    const apex: V = [x, base + h * 0.27, z];
    const star: V[] = [];
    for (let j = 0; j < 12; j++) {
      const a = spin + i * 0.55 + (j / 12) * TAU;
      const tip = j % 2 === 0;
      const rr = tip ? R * (0.92 + m.rnd() * 0.22) : R * 0.56;
      star.push([x + Math.cos(a) * rr, base + (tip ? -h * 0.025 : h * 0.045), z + Math.sin(a) * rr]);
    }
    for (let j = 0; j < 12; j++) {
      const p = star[j], q = star[(j + 1) % 12];
      const c = j % 2 === 0 ? tones[1] : tones[0];
      m.tri(p, q, apex, c, c, i === tiers - 1 ? tones[1] : c);
      m.tri(q, p, [x, base + h * 0.07, z], 0x1b4231);
    }
  }
}

/** Árvore de copa cúbica. */
export function cubeTree(m: Mesher, x: number, y: number, z: number, s: number): void {
  const trunk = s * 1.15;
  m.box(x, y, z, s * 0.22, trunk, s * 0.22, 0xa0533a, 0xa0533a, 0x6e3828);
  m.beam([x, y + trunk * 0.55, z], [x + s * 0.4, y + trunk * 1.02, z + s * 0.1], s * 0.07, s * 0.05, 0x8a4832);
  const cube = (ox: number, oy: number, oz: number, w: number, side: number, top: number) => {
    m.at(x + ox, y + oy, z + oz, m.rnd() * 0.9, 1, () => m.box(0, 0, 0, w, w * 0.82, w, side, top, 0x2a7652));
  };
  cube(0, trunk * 0.86, 0, s, 0x3fa06a, 0x66c285);
  cube(s * 0.52, trunk * 0.98, s * 0.12, s * 0.66, 0x379262, 0x58b579);
  cube(-s * 0.4, trunk * 1.22, -s * 0.18, s * 0.6, 0x46aa72, 0x72cc8f);
}

/** Coqueiro de tronco curvo e folhas dobradas em V. */
export function palm(m: Mesher, x: number, y: number, z: number, h: number, dir: number): void {
  let p: V = [x, y, z];
  const lean = 0.2 + m.rnd() * 0.2;
  for (let i = 1; i <= 5; i++) {
    const t = i / 5;
    const q: V = [x + Math.cos(dir) * lean * h * t * t, y + h * t, z + Math.sin(dir) * lean * h * t * t];
    m.beam(p, q, h * (0.052 - i * 0.004), h * (0.042 - i * 0.004), i % 2 ? 0xc9a878 : 0xb5936a, 5);
    p = q;
  }
  const L = h * 0.56, spin = m.rnd() * TAU;
  for (let i = 0; i < 8; i++) {
    const a = spin + (i / 8) * TAU + (m.rnd() - 0.5) * 0.3;
    const cx = Math.cos(a), cz = Math.sin(a);
    const lift = i % 2 ? 0.34 : 0.2;
    const at = (d: number, up: number, side: number): V => [p[0] + cx * d * L - cz * side * L, p[1] + up * L, p[2] + cz * d * L + cx * side * L];
    const mid = [at(0, 0, 0), at(0.36, lift, 0), at(0.72, lift * 0.8, 0), at(1.04, -0.14, 0)];
    const lf = [at(0, 0, 0), at(0.32, lift - 0.1, 0.17), at(0.7, lift * 0.8 - 0.14, 0.14), at(1.04, -0.14, 0)];
    const rt = [at(0, 0, 0), at(0.32, lift - 0.1, -0.17), at(0.7, lift * 0.8 - 0.14, -0.14), at(1.04, -0.14, 0)];
    const c1 = i % 2 ? 0xaec455 : 0x93b044, c2 = i % 2 ? 0x8ea83f : 0x769536;
    for (let k = 0; k < 3; k++) {
      m.quad(mid[k], mid[k + 1], lf[k + 1], lf[k], c1);
      m.quad(mid[k], mid[k + 1], rt[k + 1], rt[k], c2);
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    m.cyl(p[0] + Math.cos(a) * h * 0.04, p[1] - h * 0.075, p[2] + Math.sin(a) * h * 0.04, h * 0.022, h * 0.034, h * 0.05, 5, 0x7b5230);
  }
}

export function barrel(m: Mesher, x: number, y: number, z: number, s = 1): void {
  const r = 0.07 * s, h = 0.18 * s;
  const a = ring(x, y, z, r, r, 8), b = ring(x, y + h * 0.5, z, r * 1.22, r * 1.22, 8), c = ring(x, y + h, z, r, r, 8);
  m.loft(a, b, 0x7d492b, 0xb0713f);
  m.loft(b, c, 0xb0713f, 0x8a5431);
  m.loft(ring(x, y + h * 0.72, z, r * 1.2, r * 1.2, 8), ring(x, y + h * 0.82, z, r * 1.15, r * 1.15, 8), 0x3a3f4e);
  m.fan(c, [x, y + h, z], 0x5e3a26);
}

export function crate(m: Mesher, x: number, y: number, z: number, w: number, col = 0xb98852): void {
  m.box(x, y, z, w, w * 0.85, w, col, 0xd6a96c, 0x7e5a38);
  m.box(x, y + w * 0.34, z, w * 1.05, w * 0.15, w * 1.05, 0x6f4b30);
}

export function lantern(s: Sink, x: number, y: number, z: number, k = 1): void {
  s.glow.box(x, y - 0.1 * k, z, 0.085 * k, 0.1 * k, 0.085 * k, 0xffc257, 0xffe9a8, 0xff9d3a);
  s.m.cyl(x, y, z, 0.075 * k, 0, 0.06 * k, 4, 0x2c2f3b);
  s.m.box(x, y - 0.12 * k, z, 0.1 * k, 0.02 * k, 0.1 * k, 0x2c2f3b);
}

/** Poste de madeira com braço e lanterna pendurada. */
export function lampPost(s: Sink, x: number, y: number, z: number, dir: number, floor = y): void {
  const m = s.m;
  const ex = x + Math.cos(dir) * 0.24, ez = z + Math.sin(dir) * 0.24;
  m.box(x, y, z, 0.085, 0.07, 0.085, 0x4a2f24);
  m.beam([x, y, z], [x, y + 0.6, z], 0.032, 0.024, 0x5d3a2a);
  m.beam([x, y + 0.58, z], [ex, y + 0.56, ez], 0.022, 0.018, 0x6e4632);
  m.beam([x, y + 0.4, z], [(x + ex) / 2, y + 0.56, (z + ez) / 2], 0.014, 0.014, 0x5d3a2a);
  lantern(s, ex, y + 0.51, ez, 1.05);
  s.pools.push(s.m.world(ex, floor + 0.03, ez));
}

/** Barraca de toldo listrado. Frente em +z local. */
export function stall(s: Sink, x: number, y: number, z: number, ry: number, c1: number, c2 = 0xf4f1e8, k = 1): void {
  const m = s.m;
  s.glow.at(x, y, z, ry, k, () => {
    s.glow.box(0.19, 0.25, 0.08, 0.05, 0.07, 0.05, 0xffc257, 0xffe9a8);
  });
  m.at(x, y, z, ry, k, () => {
    m.box(0, 0, 0.06, 0.52, 0.2, 0.18, 0x9a6440, 0xd3a06a, 0x6c452d);
    for (const px of [-0.27, 0.27]) {
      m.box(px, 0, 0.16, 0.035, 0.46, 0.035, 0x54372a);
      m.box(px, 0, -0.14, 0.035, 0.58, 0.035, 0x54372a);
    }
    m.box(0, 0, -0.14, 0.52, 0.34, 0.025, 0x7a5136);
    for (let i = 0; i < 6; i++) {
      const a = -0.34 + i * (0.68 / 6), b = a + 0.68 / 6;
      const c = i % 2 ? c2 : c1;
      m.quad([a, 0.45, 0.27], [b, 0.45, 0.27], [b, 0.63, -0.17], [a, 0.63, -0.17], c);
      m.tri([a, 0.45, 0.272], [b, 0.45, 0.272], [(a + b) / 2, 0.37, 0.28], c);
    }
    for (let i = 0; i < 4; i++) m.box(-0.19 + i * 0.1, 0.2, 0.07, 0.065, 0.055, 0.065, [0xe4643f, 0xf0c03a, 0x5aa85a, 0x8a5ac0][i]);
  });
}

export function signBoard(m: Mesher, x: number, y: number, z: number, ry: number, k = 1, mark = 0): void {
  m.at(x, y, z, ry, k, () => {
    for (const px of [-0.13, 0.13]) m.box(px, 0, 0, 0.035, 0.34, 0.035, 0x6a432f);
    m.box(0, 0.13, 0.01, 0.34, 0.25, 0.04, 0x8a5a3c, 0xb07a50);
    m.box(0, 0.155, 0.028, 0.28, 0.2, 0.012, 0x2d3242);
    const zz = 0.037, w = 0xf2ead8;
    if (mark % 3 === 0) {
      m.tri([-0.07, 0.2, zz], [0.07, 0.2, zz], [0, 0.29, zz], w);
      m.tri([-0.055, 0.25, zz], [0.055, 0.25, zz], [0, 0.335, zz], w);
      m.box(0, 0.17, zz - 0.004, 0.025, 0.04, 0.008, w);
    } else if (mark % 3 === 1) {
      m.box(-0.025, 0.235, zz - 0.004, 0.12, 0.04, 0.008, w);
      m.tri([0.03, 0.2, zz], [0.11, 0.255, zz], [0.03, 0.31, zz], w);
    } else {
      for (let i = 0; i < 3; i++) m.box(-0.01 + (i % 2) * 0.02, 0.2 + i * 0.047, zz - 0.004, 0.18, 0.02, 0.008, w);
    }
  });
}

/** Píer de tábuas ao longo de uma polilinha, com estacas e espuma. */
export function pier(s: Sink, path: [number, number][], w: number, y: number, water: number, foam: Mesher, lamps: number): void {
  const m = s.m;
  let lampsLeft = lamps;
  for (let k = 0; k < path.length - 1; k++) {
    const [ax, az] = path[k], [bx, bz] = path[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const ry = Math.atan2(bx - ax, bz - az);
    m.at(ax, 0, az, ry, 1, () => {
      const n = Math.max(2, Math.round(len / 0.11));
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) / n) * len;
        m.box((m.rnd() - 0.5) * 0.02, y - 0.05, t, w * (0.96 + m.rnd() * 0.06), 0.05, len / n - 0.016, 0x6b4636, [0xa37552, 0x946847, 0xb0815b][i % 3]);
      }
      for (const sx of [-1, 1]) m.box(sx * w * 0.42, y - 0.085, len / 2, 0.05, 0.05, len, 0x4d3128);
    });
    const posts = Math.max(1, Math.round(len / 0.42));
    for (let i = 1; i <= posts; i++) {
      const t = i / posts;
      const px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
      const nx = Math.cos(ry), nz = -Math.sin(ry);
      for (const sx of [-1, 1]) {
        const qx = px + nx * sx * w * 0.5, qz = pz + nz * sx * w * 0.5;
        m.box(qx, water - 0.08, qz, 0.065, y - water + 0.1, 0.065, 0x5a3b2e, 0x8a634a, 0x34241f);
        foam.fan(ring(qx, water + 0.014, qz, 0.09, 0.09, 6), [qx, water + 0.03, qz], 0xdcefff, 0xffffff);
      }
      if (lampsLeft > 0 && (i % 2 === 0 || i === posts)) {
        const side = lampsLeft % 2 ? 1 : -1;
        lampPost(s, px + nx * side * (w * 0.5), y, pz + nz * side * (w * 0.5), Math.atan2(-nz * side, -nx * side), y);
        lampsLeft--;
      }
    }
  }
}

/** Casa facetada de duas águas. Frente em +z local. */
export function house(s: Sink, x: number, y: number, z: number, ry: number, w: number, h: number, d: number, wall: number, roof: number): void {
  const m = s.m, a = w / 2, b = d / 2;
  m.at(x, y, z, ry, 1, () => {
    m.box(0, 0, 0, w * 1.06, 0.07, d * 1.06, 0x5c6478);
    m.box(0, 0.06, 0, w, h - 0.06, d, wall, wall, wall);
    const rh = w * 0.46, o = 0.07;
    for (const sz of [b, -b]) m.tri([-a, h, sz], [a, h, sz], [0, h + rh, sz], wall);
    for (const sx of [-1, 1]) {
      const e: V = [sx * (a + o), h - 0.05, b + o], f: V = [sx * (a + o), h - 0.05, -b - o];
      const g: V = [0, h + rh + 0.035, -b - o], i: V = [0, h + rh + 0.035, b + o];
      m.quad(e, f, g, i, roof);
      m.quad([e[0], e[1] - 0.045, e[2]], e, i, [i[0], i[1] - 0.045, i[2]], 0x3d2b2a);
    }
    m.box(0, h + rh - 0.01, 0, 0.07, 0.07, d + o * 2.4, 0x4a3330);
    m.box(a * 0.55, h + rh * 0.3, -b * 0.45, 0.1, rh * 0.75, 0.1, 0x6b7388, 0x3a3f4e);
    m.box(-a * 0.34, 0.06, b + 0.005, 0.17, 0.27, 0.02, 0x5a3626, 0x7a4c34);
    for (const sx of [-a * 0.34, a * 0.4]) if (sx > 0) m.box(sx, 0.15, b + 0.004, 0.19, 0.18, 0.015, 0xf1e6cf);
    for (const sx of [-1, 1]) m.box(sx * (a + 0.004), h * 0.35, 0, 0.015, 0.18, 0.19, 0xf1e6cf);
  });
  s.glow.at(x, y, z, ry, 1, () => {
    s.glow.box(a * 0.4, 0.17, b + 0.012, 0.15, 0.14, 0.012, WINDOW);
    for (const sx of [-1, 1]) s.glow.box(sx * (a + 0.012), h * 0.35 + 0.02, 0, 0.012, 0.14, 0.15, WINDOW);
    s.glow.box(0, h + w * 0.1, b + 0.008, 0.11, 0.11, 0.012, WINDOW);
  });
  m.at(x, y, z, ry, 1, () => {
    m.box(a * 0.4, 0.17, b + 0.02, 0.018, 0.14, 0.008, 0xf1e6cf);
    m.box(a * 0.4, 0.232, b + 0.02, 0.15, 0.018, 0.008, 0xf1e6cf);
    s.pools.push(m.world(a * 0.2, 0.03, b + 0.22));
  });
}
