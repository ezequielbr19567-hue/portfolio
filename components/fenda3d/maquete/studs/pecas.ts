import * as THREE from 'three';
import { Kit, type Part, type Pose } from './kit';

const WOOD = 0x9c6b40, DARK = 0x2e2320, IRON = 0x26242a, LIGHT = 0xffbe3d;
export const LEAVES = [0x2f8a34, 0x3ba03c, 0x247029] as const;

export function place(x: number, y: number, z: number, ry = 0, s = 1): THREE.Matrix4 {
  return new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z);
}

/** Parede em aparelho: fiadas com juntas desencontradas. */
export function wall(k: Kit, axis: 'x' | 'z', at: number, from: number, to: number, y: number, courses: number, colors: readonly number[]): void {
  for (let c = 0; c < courses; c++) {
    let a = from;
    let len = c % 2 ? 2 : 4;
    while (a < to) {
      const l = Math.min(len, to - a);
      const hex = k.pick(colors);
      if (axis === 'x') k.brick(a, y + c, at, l, 1, 1, hex); else k.brick(at, y + c, a, 1, 1, l, hex);
      a += l; len = 3 + Math.floor(k.rand() * 2);
    }
  }
}

export function lantern(k: Kit, x: number, y: number, z: number, pool = true): void {
  k.brick(x - 0.6, y + 1.5, z - 0.6, 1.2, 0.35, 1.2, IRON);
  k.brick(x - 0.45, y, z - 0.45, 0.9, 1.5, 0.9, LIGHT, { glow: 'lamp' });
  k.brick(x - 0.6, y - 0.3, z - 0.6, 1.2, 0.3, 1.2, IRON);
  k.halo(x, y + 0.75, z + 0.5);
  if (pool) k.pool(x, 0, z + 1, 4);
}

export function lampPost(k: Kit, x: number, z: number, h = 7): void {
  k.brick(x - 0.45, 0, z - 0.45, 0.9, 0.7, 0.9, 0x55525c);
  k.brick(x - 0.25, 0.7, z - 0.25, 0.5, h - 0.7, 0.5, IRON);
  lantern(k, x, h + 0.3, z);
}

const PIX: Record<string, string[]> = {
  S: ['.###', '#...', '#...', '.##.', '...#', '...#', '###.'],
  h: ['#...', '#...', '###.', '#..#', '#..#', '#..#', '#..#'],
  o: ['....', '....', '.##.', '#..#', '#..#', '#..#', '.##.'],
  p: ['....', '....', '###.', '#..#', '#..#', '#..#', '###.', '#...', '#...'],
  A: ['.##.', '#..#', '#..#', '####', '#..#', '#..#', '#..#'],
  r: ['....', '....', '#.##', '##..', '#...', '#...', '#...'],
  e: ['....', '....', '.##.', '#..#', '####', '#...', '.###'],
  n: ['....', '....', '###.', '#..#', '#..#', '#..#', '#..#'],
  a: ['....', '....', '.##.', '...#', '.###', '#..#', '.###'],
};

/** Placa ("Shop" ou "Arena") com letras de pecinhas acesas, dos dois lados. */
export function shopSign(k: Kit, cx: number, z: number, post: number, px: number, text: 'Shop' | 'Arena' = 'Shop'): void {
  const cols = text.length * 5 - 1;
  const bw = Math.ceil(cols * px + 1.4), bh = Math.ceil(8.6 * px + 0.8), x0 = Math.round(cx - bw / 2);
  for (const x of [x0 + 1, x0 + bw - 2]) for (let y = 0; y < post; y++) k.brick(x, y, z, 1, 1, 1, y % 2 ? 0x4a3026 : 0x5a3b2c);
  k.brick(x0, post, z, bw, bh, 1, 0x241f22);
  k.brick(x0, post + bh, z, bw, 0.5, 1, WOOD);
  k.brick(x0, post - 0.5, z, bw, 0.5, 1, WOOD, { studs: false });
  const left = x0 + (bw - cols * px) / 2, topY = post + bh - (bh - 7.6 * px) / 2;
  const put = (mirror: boolean): void => {
    [...text].forEach((ch, i) => {
      PIX[ch]!.forEach((row, r) => {
        for (let c = 0; c < 4; c++) {
          if (row[c] !== '#') continue;
          const off = (i * 5 + c) * px;
          const x = mirror ? left + cols * px - off - px : left + off;
          k.brick(x - 0.02, topY - (r + 1) * px, mirror ? z - 0.25 : z + 1, px + 0.04, px + 0.02, 0.25, 0xffc247, { glow: 'lamp' });
        }
      });
    });
  };
  put(false); put(true);
  k.pool(cx, 0, z + 2.5, 5);
}

/** Árvore alta de copa em blocos. */
export function tree(k: Kit, x: number, z: number, big: boolean): void {
  const trunk = big ? 5 : 3;
  for (let y = 0; y < trunk; y++) k.brick(x - 1, y, z - 1, 2, 1, 2, y % 2 ? 0x6d4830 : 0x7b5236);
  const widths = big ? [4, 6, 6, 6, 4] : [4, 4, 4, 2];
  widths.forEach((w, i) => {
    const c = LEAVES[(i + (x & 1)) % 3]!, y = trunk + i * 1.5, h = w / 2;
    if (w > 2) {
      k.brick(x - h + 1, y, z - h, w - 2, 1.5, w, c);
      k.brick(x - h, y, z - h + 1, 1, 1.5, w - 2, c);
      k.brick(x + h - 1, y, z - h + 1, 1, 1.5, w - 2, c);
    } else k.brick(x - h, y, z - h, w, 1.5, w, c);
  });
}

export function bush(k: Kit, x: number, z: number): void {
  k.brick(x, 0, z, 2, 1, 2, 0x2f8a34);
  k.brick(x + (k.rand() < 0.5 ? 0 : 1), 1, z + (k.rand() < 0.5 ? 0 : 1), 1, 1, 1, 0x3ba03c);
}

export function barrel(k: Kit, x: number, z: number, y = 0): void {
  for (const [w, d] of [[1.8, 1.2], [1.2, 1.8]] as const) {
    k.brick(x - w / 2, y, z - d / 2, w, 2.2, d, 0x8a5730);
    k.brick(x - w / 2 - 0.08, y + 0.35, z - d / 2 - 0.08, w + 0.16, 0.3, d + 0.16, IRON);
    k.brick(x - w / 2 - 0.08, y + 1.55, z - d / 2 - 0.08, w + 0.16, 0.3, d + 0.16, IRON);
  }
}

export function crate(k: Kit, x: number, y: number, z: number, s = 2): void {
  k.brick(x, y, z, s, s, s, 0xb5813f);
  k.brick(x - 0.06, y + s - 0.3, z - 0.06, s + 0.12, 0.25, s + 0.12, 0x6e4a2a);
  k.brick(x - 0.06, y, z - 0.06, s + 0.12, 0.3, s + 0.12, 0x6e4a2a);
}

export function campfire(k: Kit, x: number, z: number): void {
  k.brick(x - 1.4, 0, z - 0.35, 2.8, 0.6, 0.7, 0x5a3b2c);
  k.brick(x - 0.35, 0.1, z - 1.4, 0.7, 0.6, 2.8, 0x4a3026);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.brick(x + Math.cos(a) * 1.8 - 0.4, 0, z + Math.sin(a) * 1.8 - 0.4, 0.8, 0.55, 0.8, 0x8f8c96); }
  // línguas de fogo: cubinhos que sobem e encolhem
  for (let i = 0; i < 9; i++) {
    k.mover([0xff5a12, 0xff9a1c, 0xffe25a][i % 3]!, (t, m) => {
      const f = (t * (0.7 + (i % 4) * 0.13) + i * 0.37) % 1;
      const core = i % 3 === 2;
      const s = (core ? 0.75 : 1.05) * (1 - f * 0.75);
      const a = i * 2.4;
      const r = (core ? 0.15 : 0.55) * (1 - f);
      m.makeRotationY(t * 2 + i).scale(new THREE.Vector3(s, s * 1.3, s)).setPosition(x + Math.cos(a) * r, 0.8 + f * (core ? 1.5 : 2.4), z + Math.sin(a) * r);
    }, true);
  }
  k.halo(x, 1.8, z); k.pool(x, 0, z, 5.5);
}

export function smoke(k: Kit, x: number, y: number, z: number): void {
  for (let i = 0; i < 4; i++) {
    k.mover(0xe9eef4, (t, m) => {
      const f = (t * 0.22 + i / 4) % 1;
      const s = 0.55 + Math.sin(f * Math.PI) * 0.9;
      m.makeRotationY(f * 3 + i).scale(new THREE.Vector3(s, s * 0.8, s)).setPosition(x + f * f * 2.5, y - 0.5 + f * 3.4, z - f);
    });
  }
}

export function flag(k: Kit, x: number, y: number, z: number, color: number, h = 5): void {
  k.brick(x - 0.2, y, z - 0.2, 0.4, h, 0.4, 0xd8d3c8);
  k.brick(x - 0.35, y + h, z - 0.35, 0.7, 0.6, 0.7, 0xffc247);
  for (let i = 0; i < 4; i++) {
    k.mover(color, (t, m) => {
      const w = Math.sin(t * 4 - i * 1.1) * 0.18 * (i + 1);
      m.makeScale(0.85, 2 - i * 0.22, 0.25).setPosition(x + 0.6 + i * 0.82, y + h - 1.1 - i * 0.04 + w * 0.25, z + w);
    });
  }
}

/** Boneco original: pernas, tronco, braços e cabeça quadrada. */
export function folk(k: Kit, pose: Pose, shirt: number, extra: Part[] = [], walk = 0, phase = 0): void {
  const sw = (s: number) => (t: number): [number, number, number] => [walk ? Math.sin(t * 6 + phase) * 0.6 * s : Math.sin(t * 2 + phase) * 0.12 * s, 0, 0];
  k.rig(pose, [
    { o: [-0.32, 0.55, 0], s: [0.55, 1.1, 0.65], c: 0x2f3b5c, pivot: [-0.32, 1.1, 0], rot: sw(walk) },
    { o: [0.32, 0.55, 0], s: [0.55, 1.1, 0.65], c: 0x2f3b5c, pivot: [0.32, 1.1, 0], rot: sw(-walk) },
    { o: [0, 1.75, 0], s: [1.35, 1.3, 0.8], c: shirt },
    { o: [-0.9, 1.75, 0], s: [0.42, 1.2, 0.5], c: 0xffcf8a, pivot: [-0.9, 2.3, 0], rot: sw(-1) },
    { o: [0.9, 1.75, 0], s: [0.42, 1.2, 0.5], c: 0xffcf8a, pivot: [0.9, 2.3, 0], rot: sw(1) },
    { o: [0, 2.95, 0], s: [1.05, 1.05, 1], c: 0xffcf8a },
    { o: [0, 3.55, -0.08], s: [1.15, 0.35, 1.15], c: shirt },
    { o: [-0.24, 3.05, 0.5], s: [0.16, 0.24, 0.06], c: 0x1b1512 },
    { o: [0.24, 3.05, 0.5], s: [0.16, 0.24, 0.06], c: 0x1b1512 },
    ...extra,
  ]);
}

/** Pássaro de blocos que dá voltas sobre a cena. */
export function bird(k: Kit, r: number, y: number, phase = -1, size = 1): void {
  const m = new THREE.Matrix4(), s = new THREE.Vector3(size, size, size);
  const pose: Pose = (t) => {
    const a = t * 0.55 + phase;
    return m.makeRotationY(-a - Math.PI / 2).scale(s).setPosition(Math.cos(a) * r, y + Math.sin(t * 2.2) * 0.6, Math.sin(a) * r);
  };
  const flap = (s: number) => (t: number): [number, number, number] => [s * (Math.sin(t * 7) * 0.6 - 0.15), 0, 0];
  k.rig(pose, [
    { o: [0, 0, 0], s: [2.2, 1.1, 1.2], c: 0xe8412c },
    { o: [1.45, 0.55, 0], s: [1.1, 1.1, 1.1], c: 0xe8412c },
    { o: [2.25, 0.4, 0], s: [0.7, 0.45, 0.6], c: 0xffc21f },
    { o: [1.7, 0.75, 0.58], s: [0.25, 0.25, 0.08], c: 0x16121a },
    { o: [1.7, 0.75, -0.58], s: [0.25, 0.25, 0.08], c: 0x16121a },
    { o: [-1.75, 0.15, 0], s: [1.5, 0.25, 0.9], c: 0x2464d6 },
    { o: [0, 0.3, 1.45], s: [1.4, 0.25, 1.8], c: 0x2464d6, pivot: [0, 0.3, 0.55], rot: flap(-1) },
    { o: [0, 0.3, -1.45], s: [1.4, 0.25, 1.8], c: 0x2464d6, pivot: [0, 0.3, -0.55], rot: flap(1) },
    { o: [-0.1, 0.34, 2.75], s: [1.0, 0.24, 0.9], c: 0xffc21f, pivot: [0, 0.3, 0.55], rot: flap(-1) },
    { o: [-0.1, 0.34, -2.75], s: [1.0, 0.24, 0.9], c: 0xffc21f, pivot: [0, 0.3, -0.55], rot: flap(1) },
  ]);
}

export type HouseOpts = { x: number; z: number; w: number; d: number; h: number; walls: readonly number[]; roof: readonly number[]; chimney?: boolean; awning?: readonly [number, number] };

/** Loja aberta de frente: balcão, prateleiras acesas, lanternas e telhado em degraus. */
export function house(k: Kit, o: HouseOpts): void {
  const { x, z, w, d, h, walls, roof } = o;
  const front = z + d - 1;
  k.brick(x + 1, 0, z + 1, w - 2, 0.5, d - 2, 0x7a5434, { studs: false });
  wall(k, 'x', z, x, x + w, 0, h, walls);
  wall(k, 'z', x, z + 1, z + d, 0, h, walls);
  wall(k, 'z', x + w - 1, z + 1, z + d, 0, h, walls);
  // frente: pilares, balcão e verga
  for (let y = 0; y < h; y++) {
    k.brick(x + 1, y, front, 1, 1, 1, y % 2 ? DARK : 0x3d2c27);
    k.brick(x + w - 2, y, front, 1, 1, 1, y % 2 ? DARK : 0x3d2c27);
  }
  wall(k, 'x', front, x + 2, x + w - 2, 0, 2, [0x8b5e3a, 0x7b5031]);
  k.brick(x + 2, 2, front, w - 4, 0.5, 2, 0xc08c55);
  k.brick(x + 1, h - 1, front, w - 2, 1, 1, DARK);
  // fundo aceso com prateleiras
  k.brick(x + 1, 0.5, z + 1, w - 2, h - 1.5, 0.08, 0xc9772a, { glow: 'win' });
  for (const y of [2.4, 4]) {
    if (y > h - 2) continue;
    k.brick(x + 1.5, y, z + 1.1, w - 3, 0.3, 0.8, 0x5a3b2c);
    for (let i = x + 2; i < x + w - 2.5; i += 1.4) k.brick(i, y + 0.3, z + 1.2, 0.8, 0.6 + k.rand() * 0.6, 0.6, k.pick([0xe8412c, 0x35a7e0, 0x6fd34a, 0xf4f0e6, 0xffc21f]));
  }
  // mercadorias no balcão
  for (let i = x + 2.6; i < x + w - 3; i += 2.1) {
    if (Math.abs(i + 0.4 - (x + w / 2)) < 1.6) continue;
    k.brick(i, 2.5, front + 0.8, 0.9, 0.6 + k.rand() * 0.5, 0.8, k.pick([0x35a7e0, 0x6fd34a, 0xe8412c, 0xffc21f]));
  }
  // oitões e telhado
  const steps = Math.floor((d + 2) / 2);
  for (let i = 0; i < steps - 1; i++) {
    for (const sx of [x, x + w - 1]) if (d - 2 * i - 2 > 0) k.brick(sx, h + i, z + i + 1, 1, 1, d - 2 * i - 2, k.pick(walls), { studs: false });
  }
  for (let i = 0; i < steps; i++) {
    const fz = z + d - i, bz = z - 1 + i;
    // fiadas com duas células de fundo, para não sobrar fresta vista de lado
    const rows: [number, number][] = fz - bz <= 2 ? [[bz, fz + 1 - bz]] : [[fz - 1, 2], [bz, 2]];
    for (const [rz, deep] of rows) {
      let a = x - 1, len = i % 2 ? 2 : 4;
      while (a < x + w + 1) {
        const l = Math.min(len, x + w + 1 - a);
        k.brick(a, h + i, rz, l, 1, deep, i === 0 ? roof[roof.length - 1]! : roof[(i + (a & 1)) % Math.max(1, roof.length - 1)]!);
        a += l; len = 3 + Math.floor(k.rand() * 2);
      }
    }
  }
  const ridge = z - 1 + steps - (d % 2 ? 1 : 0);
  k.brick(x - 1, h + steps - (d % 2 ? 1 : 0), ridge - (d % 2 ? 0 : 1), w + 2, 0.5, d % 2 ? 1 : 2, roof[roof.length - 1]!);
  if (o.awning) {
    // franja listrada: não tampa o interior visto de cima
    for (let i = x; i < x + w; i++) k.brick(i, h - 0.9, front + 1, 1, 0.9, 0.5, o.awning[(i - x) % 2]!);
  }
  // janela lateral
  for (const [sx, dir] of [[x, -1], [x + w - 1, 1]] as const) {
    const fx = dir < 0 ? sx - 0.2 : sx + 1;
    const wz = z + Math.floor(d / 2) - 1.5;
    k.brick(fx, 1.6, wz, 0.2, 3, 3, 0x241a17);
    k.brick(fx + dir * 0.08, 1.95, wz + 0.35, 0.2, 2.3, 2.3, 0xffcb62, { glow: 'win' });
    k.brick(fx + dir * 0.14, 1.95, wz + 1.35, 0.2, 2.3, 0.3, 0x241a17);
    k.brick(fx + dir * 0.14, 2.95, wz + 0.35, 0.2, 0.3, 2.3, 0x241a17);
  }
  for (const bx of [x + 2, x + w - 5]) {
    k.brick(bx, 2, z - 0.2, 3, 3, 0.2, 0x241a17);
    k.brick(bx + 0.35, 2.35, z - 0.28, 2.3, 2.3, 0.2, 0xffcb62, { glow: 'win' });
    k.brick(bx + 1.35, 2.35, z - 0.34, 0.3, 2.3, 0.2, 0x241a17);
    k.brick(bx - 0.2, 1.4, z - 0.7, 3.4, 0.6, 0.7, 0x8a5a36);
    for (let i = 0; i < 3; i++) k.brick(bx + 0.1 + i * 1.1, 2, z - 0.6, 0.6, 0.55, 0.5, k.pick([0xff5b8a, 0xffe033, 0x8f7bff]));
  }
  if (o.chimney) {
    const cx = x + w - 3;
    for (let y = h; y < h + steps + 2; y++) k.brick(cx, y, z + 1, 2, 1, 2, y % 2 ? 0x8d3f34 : 0x9f4a3a, { studs: false });
    k.brick(cx - 0.2, h + steps + 2, z + 0.8, 2.4, 0.5, 2.4, IRON);
    smoke(k, cx + 1, h + steps + 3, z + 2);
  }
  // lanternas na frente dos pilares e sobre o balcão
  lantern(k, x + 1.5, 2.6, front + 1.55);
  lantern(k, x + w - 1.5, 2.6, front + 1.55);
  for (const lx of [x + w / 2 - 2.5, x + w / 2 + 2.5]) {
    k.brick(lx - 0.1, h - 2.2, front + 0.4, 0.2, 1.2, 0.2, IRON);
    k.brick(lx - 0.5, h - 2.5, front + 0.1, 1, 0.5, 1, IRON);
    k.brick(lx - 0.35, h - 3, front + 0.25, 0.7, 0.5, 0.7, 0xffe08a, { glow: 'lamp' });
    k.halo(lx, h - 2.8, front + 1.2);
  }
  k.pool(x + w / 2, 0, front + 3, w * 0.6);
  folk(k, ((m) => () => m)(place(x + w / 2, 0.5, front - 1)), 0x35a7e0, [], 0, 1.3);
}
