import * as THREE from 'three';
import { CELL, type Cell } from './atlas';

export type V = [number, number, number];
const col = new THREE.Color();

/** junta tudo que usa o atlas numa malha só; frame() empilha posição + giro */
export class Batch {
  private p: number[] = []; private n: number[] = []; private t: number[] = []; private c: number[] = []; private i: number[] = [];
  private x = 0; private y = 0; private z = 0; private cs = 1; private sn = 0; private k = 1;
  frame(x: number, y: number, z: number, ry: number, fn: () => void, s = 1) {
    const o = [this.x, this.y, this.z, this.cs, this.sn, this.k], [wx, wy, wz] = this.pt(x, y, z), a = Math.cos(ry), b = Math.sin(ry);
    this.x = wx; this.y = wy; this.z = wz; this.cs = o[3] * a - o[4] * b; this.sn = o[4] * a + o[3] * b; this.k = o[5] * s;
    fn();
    [this.x, this.y, this.z, this.cs, this.sn, this.k] = o;
  }
  pt(x: number, y: number, z: number): V { const k = this.k; return [this.x + (x * this.cs + z * this.sn) * k, this.y + y * k, this.z + (z * this.cs - x * this.sn) * k]; }
  /** cantos em ordem anti-horária vistos de fora, começando embaixo à esquerda */
  quad(a: V, b: V, c: V, d: V, cell: Cell, tint = 0xffffff, uv: [number, number, number, number] = [0, 0, 1, 1], smoothN?: [V, V, V, V]) {
    const q = [a, b, c, d].map((v) => this.pt(...v)), o = this.p.length / 3, e = 0.035;
    const ux = q[1][0] - q[0][0], uy = q[1][1] - q[0][1], uz = q[1][2] - q[0][2], vx = q[3][0] - q[0][0], vy = q[3][1] - q[0][1], vz = q[3][2] - q[0][2];
    const ex = q[2][0] - q[0][0], ey = q[2][1] - q[0][1], ez = q[2][2] - q[0][2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (Math.abs(nx) + Math.abs(ny) + Math.abs(nz) < 1e-9) { nx = uy * ez - uz * ey; ny = uz * ex - ux * ez; nz = ux * ey - uy * ex; }
    const l = 1 / (Math.hypot(nx, ny, nz) || 1), id = CELL[cell], cx = id % 8, cy = id >> 3; col.set(tint);
    const us = [uv[0], uv[2], uv[2], uv[0]], vs = [uv[1], uv[1], uv[3], uv[3]];
    for (let j = 0; j < 4; j++) {
      this.p.push(...q[j]); this.c.push(col.r, col.g, col.b);
      if (smoothN) { const m = smoothN[j]; this.n.push(m[0] * this.cs + m[2] * this.sn, m[1], m[2] * this.cs - m[0] * this.sn); } else this.n.push(nx * l, ny * l, nz * l);
      this.t.push((cx + e + us[j] * (1 - 2 * e)) / 8, 1 - (cy + e + (1 - vs[j]) * (1 - 2 * e)) / 8);
    }
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  /** caixa apoiada em y0 */
  box(x: number, y0: number, z: number, w: number, h: number, d: number, cell: Cell, tint = 0xffffff, top: Cell = cell, topTint = tint) {
    const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, t = y0 + h, u = (l: number): [number, number, number, number] => [0, 0, Math.min(1, Math.max(0.15, l / Math.max(w, h, d))), Math.min(1, Math.max(0.15, h / Math.max(w, h, d)))];
    this.quad([a, y0, e], [b, y0, e], [b, t, e], [a, t, e], cell, tint, u(w)); this.quad([b, y0, c], [a, y0, c], [a, t, c], [b, t, c], cell, tint, u(w));
    this.quad([b, y0, e], [b, y0, c], [b, t, c], [b, t, e], cell, tint, u(d)); this.quad([a, y0, c], [a, y0, e], [a, t, e], [a, t, c], cell, tint, u(d));
    this.quad([a, t, e], [b, t, e], [b, t, c], [a, t, c], top, topTint);
  }
  /** cilindro/cone; rTop 0 fecha em ponta */
  tube(x: number, y0: number, z: number, r: number, rTop: number, h: number, seg: number, cell: Cell, tint = 0xffffff, rep = 1, cap?: Cell, capTint = tint) {
    const sl = (r - rTop) / h;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), u = (i % rep) / rep, l = 1 / Math.hypot(1, sl);
      const na: V = [sa * l, sl * l, ca * l], nb: V = [sb * l, sl * l, cb * l];
      this.quad([x + sa * r, y0, z + ca * r], [x + sb * r, y0, z + cb * r], [x + sb * rTop, y0 + h, z + cb * rTop], [x + sa * rTop, y0 + h, z + ca * rTop], cell, tint, [u, 0, u + 1 / rep, 1], [na, nb, nb, na]);
      if (cap && rTop > 0 && i % 2 === 0) { const c = ((i + 2) / seg) * Math.PI * 2; this.quad([x, y0 + h, z], [x + sa * rTop, y0 + h, z + ca * rTop], [x + sb * rTop, y0 + h, z + cb * rTop], [x + Math.sin(c) * rTop, y0 + h, z + Math.cos(c) * rTop], cap, capTint); }
    }
  }
  /** telhado de duas águas com cumeeira em x; devolve a altura da cumeeira */
  gable(w: number, d: number, y: number, rise: number, roof: Cell, tint: number, end: Cell, endTint: number, over = 0.035) {
    const a = w / 2, b = d / 2, k = rise / b, yo = y - over * k, t = 0.018, n = Math.max(1, Math.round(w / 0.45)), top = y + rise + t;
    for (let i = 0; i < n; i++) {
      const x0 = -a - over + ((w + 2 * over) * i) / n, x1 = -a - over + ((w + 2 * over) * (i + 1)) / n;
      this.quad([x0, yo + t, b + over], [x1, yo + t, b + over], [x1, top, 0], [x0, top, 0], roof, tint); this.quad([x1, yo + t, -b - over], [x0, yo + t, -b - over], [x0, top, 0], [x1, top, 0], roof, tint);
    }
    const e = a + over, dk = 0x6b5a4a;
    for (const s of [1, -1]) {
      this.quad([s * a, y, s * b], [s * a, y, -s * b], [s * a, y + rise, 0], [s * a, y + rise, 0], end, endTint, [0, 0, 1, 0.8]);
      this.quad([s * e, yo - t, s * (b + over)], [s * e, y + rise - t, 0], [s * e, top, 0], [s * e, yo + t, s * (b + over)], 'plank', dk, [0, 0, 1, 0.2]); this.quad([s * e, y + rise - t, 0], [s * e, yo - t, -s * (b + over)], [s * e, yo + t, -s * (b + over)], [s * e, top, 0], 'plank', dk, [0, 0, 1, 0.2]);
      this.quad([-s * e, yo - t, s * (b + over)], [s * e, yo - t, s * (b + over)], [s * e, yo + t, s * (b + over)], [-s * e, yo + t, s * (b + over)], 'plank', dk, [0, 0, 1, 0.2]);
    }
    return top;
  }
  /** telhado de quatro águas */
  hip(w: number, d: number, y: number, rise: number, roof: Cell, tint: number, over = 0.035) {
    const a = w / 2 + over, b = d / 2 + over, r = Math.max(0, a - b), yy = y - 0.012;
    this.quad([-a, yy, b], [a, yy, b], [r, y + rise, 0], [-r, y + rise, 0], roof, tint); this.quad([a, yy, -b], [-a, yy, -b], [-r, y + rise, 0], [r, y + rise, 0], roof, tint);
    this.quad([a, yy, b], [a, yy, -b], [r, y + rise, 0], [r, y + rise, 0], roof, tint); this.quad([-a, yy, -b], [-a, yy, b], [-r, y + rise, 0], [-r, y + rise, 0], roof, tint);
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); return g;
  }
}

export const FLOOR = 0.18, BAY = 0.165;
export type HouseOpt = { bw: number; bd: number; floors: number; skin: 'plaster' | 'brick' | 'timber'; tint: number; roof: 'clay' | 'slate' | 'thatch'; roofTint?: number; shop?: boolean; hip?: boolean; rand: () => number };

/** casa com fachada de verdade: porta, janelas por andar, embasamento, beiral, chaminé */
export function house(b: Batch, o: HouseOpt): number {
  const w = o.bw * BAY, d = o.bd * BAY, r = o.rand, H = o.floors * FLOOR, S = { plaster: ['win', 'winB', 'wall', 'door'], brick: ['bWin', 'bWinB', 'brick', 'bDoor'], timber: ['tWin', 'tWinB', 'timber', 'tDoor'] }[o.skin] as Cell[];
  b.box(0, -0.42, 0, w + 0.025, 0.445, d + 0.025, 'stone', 0xb9b2a6);
  const doorAt = Math.floor(o.bw / 2);
  const side = (n: number, half: number, front: boolean, back: boolean) => {
    for (let f = 0; f < o.floors; f++) for (let i = 0; i < n; i++) {
      const x0 = -n * BAY / 2 + i * BAY, y0 = f * FLOOR; let c: Cell = r() < 0.62 ? S[0] : S[1];
      const lower = o.skin === 'timber' && f === 0 && o.floors > 1; if (lower) c = r() < 0.6 ? 'win' : 'winB';
      if (front && f === 0) c = i === doorAt ? (lower ? 'door' : S[3]) : o.shop ? 'shop' : c;
      else if (!front && r() < (back ? 0.25 : 0.42)) c = lower ? 'wall' : S[2];
      b.quad([x0, y0, half], [x0 + BAY, y0, half], [x0 + BAY, y0 + FLOOR, half], [x0, y0 + FLOOR, half], c, lower ? 0xe6dcc8 : o.tint);
    }
  };
  b.frame(0, 0, 0, 0, () => side(o.bw, d / 2, true, false)); b.frame(0, 0, 0, Math.PI, () => side(o.bw, d / 2, false, true));
  b.frame(0, 0, 0, Math.PI / 2, () => side(o.bd, w / 2, false, false)); b.frame(0, 0, 0, -Math.PI / 2, () => side(o.bd, w / 2, false, false));
  const rise = d * (o.roof === 'clay' ? 0.4 : 0.55), rt = o.roofTint ?? 0xffffff;
  if (o.hip) b.hip(w, d, H, rise, o.roof, rt); else b.gable(w, d, H, rise, o.roof, rt, S[2], o.tint);
  const cx = (r() < 0.5 ? -1 : 1) * w * 0.27, cz = -d * 0.16;
  b.box(cx, H + rise * 0.3, cz, 0.055, rise * 0.7 + 0.09, 0.055, 'brick', 0xd8c8bc); b.box(cx, H + rise + 0.09, cz, 0.07, 0.014, 0.07, 'plain', 0x8d867c);
  if (o.shop) { const n = o.bw; b.quad([-n * BAY / 2, FLOOR * 0.72, d / 2 + 0.085], [n * BAY / 2, FLOOR * 0.72, d / 2 + 0.085], [n * BAY / 2, FLOOR * 0.95, d / 2 + 0.002], [-n * BAY / 2, FLOOR * 0.95, d / 2 + 0.002], 'awning', [0xffffff, 0xd9e2d0, 0xe9d9b8][Math.floor(r() * 3)]); }
  if (!o.hip && o.bw >= 3 && r() < 0.55) { const q = 0.11, y = H + rise * 0.18; b.frame((r() - 0.5) * w * 0.3, y, d * 0.3, 0, () => { b.box(0, 0, -0.03, q, 0.1, 0.1, 'plain', o.tint); b.quad([-q / 2, 0, 0.021], [q / 2, 0, 0.021], [q / 2, 0.1, 0.021], [-q / 2, 0.1, 0.021], 'winB', 0xffffff, [0.25, 0.15, 0.75, 0.85]); b.frame(0, 0, -0.03, Math.PI / 2, () => b.gable(0.11, q, 0.1, 0.055, o.roof, rt, 'plain', o.tint, 0.012)); }); }
  return H + rise + 0.1;
}

export function church(b: Batch) {
  const w = 0.42, l = 0.8, h = 0.34;
  b.box(0, -0.16, 0, w + 0.03, 0.19, l + 0.03, 'stone', 0xb9b2a6);
  for (const s of [1, -1]) b.frame(0, 0, 0, (s * Math.PI) / 2, () => { for (let i = 0; i < 4; i++) b.quad([-l / 2 + i * 0.2, 0, w / 2], [-l / 2 + (i + 1) * 0.2, 0, w / 2], [-l / 2 + (i + 1) * 0.2, h, w / 2], [-l / 2 + i * 0.2, h, w / 2], 'arch', 0xf3ead6); });
  b.frame(0, 0, 0, Math.PI, () => b.quad([-w / 2, 0, l / 2], [w / 2, 0, l / 2], [w / 2, h, l / 2], [-w / 2, h, l / 2], 'arch', 0xf3ead6)); b.frame(0, 0, 0, 0, () => b.quad([-w / 2, 0, l / 2], [w / 2, 0, l / 2], [w / 2, h, l / 2], [-w / 2, h, l / 2], 'wall', 0xf3ead6));
  b.frame(0, 0, 0, Math.PI / 2, () => b.gable(l, w, h, 0.26, 'slate', 0xdfe6ee, 'wall', 0xf3ead6));
  const t = 0.25;
  b.frame(0, 0, l / 2 + 0.06, 0, () => {
    b.box(0, -0.16, 0, t, 0.72, t, 'stone', 0xe2d8c4); b.quad([-0.075, 0, t / 2 + 0.004], [0.075, 0, t / 2 + 0.004], [0.075, 0.2, t / 2 + 0.004], [-0.075, 0.2, t / 2 + 0.004], 'gate', 0xffffff, [0.08, 0, 0.92, 0.92]);
    b.box(0, 0.56, 0, t + 0.03, 0.025, t + 0.03, 'plain', 0xd8cdb6);
    for (let i = 0; i < 4; i++) b.frame(0, 0.585, 0, (i * Math.PI) / 2, () => { b.quad([-t / 2, 0, t / 2], [t / 2, 0, t / 2], [t / 2, 0.24, t / 2], [-t / 2, 0.24, t / 2], 'clock', 0xf3ead6); b.quad([-t / 2, 0.24, t / 2], [t / 2, 0.24, t / 2], [t / 2, 0.42, t / 2], [-t / 2, 0.42, t / 2], 'arch', 0xf3ead6); });
    b.hip(t, t, 1.005, 0.52, 'slate', 0xcfd8e4, 0.03); b.box(0, 1.5, 0, 0.012, 0.12, 0.012, 'iron', 0xc9a75a); b.box(0, 1.57, 0, 0.06, 0.012, 0.012, 'iron', 0xc9a75a);
  });
}

/** muro com ameias entre dois pontos, em alturas próprias */
export function rampart(b: Batch, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, h: number, t: number) {
  const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(l / 0.22)), ry = Math.atan2(-(z1 - z0), x1 - x0);
  for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, y = y0 + (y1 - y0) * k; b.frame(x0 + (x1 - x0) * k, y, z0 + (z1 - z0) * k, ry, () => { b.box(0, -0.3, 0, l / n + 0.004, h + 0.3, t, 'stone', 0xd9cfbd); for (const s of [1, -1]) b.box(-l / n / 4, h, s * (t / 2 - 0.012), l / n / 2, 0.045, 0.024, 'stone', 0xd9cfbd); }); }
}
export function turret(b: Batch, x: number, y: number, z: number, r: number, h: number, roof: number | null, seg = 14) {
  b.tube(x, y - 0.35, z, r * 1.08, r, h + 0.35, seg, 'stone', 0xd9cfbd, 1); b.tube(x, y + h, z, r, r * 1.18, 0.04, seg, 'stone', 0xcabfab); b.tube(x, y + h + 0.04, z, r * 1.18, r * 1.18, 0.07, seg, 'stone', 0xd9cfbd, 1, 'plain', 0x8d867c);
  for (let i = 0; i < 4; i++) b.frame(x, y + h * 0.55, z, i * 1.57 + 0.4, () => b.quad([-0.045, 0, r * 1.03], [0.045, 0, r * 1.03], [0.045, 0.13, r * 1.01], [-0.045, 0.13, r * 1.01], 'slit', 0xffffff, [0.3, 0.1, 0.7, 0.9]));
  if (roof === null) for (let i = 0; i < seg; i += 2) { const a = (i / seg) * 6.283; b.box(x + Math.sin(a) * r * 1.12, y + h + 0.11, z + Math.cos(a) * r * 1.12, 0.045, 0.045, 0.045, 'stone', 0xd9cfbd); }
  else { b.tube(x, y + h + 0.1, z, r * 1.32, 0, r * 2.5, seg, 'slate', roof); b.box(x, y + h + 0.05 + r * 2.5, z, 0.01, 0.17, 0.01, 'iron'); b.quad([x, y + h + r * 2.5 + 0.13, z], [x + 0.14, y + h + r * 2.5 + 0.145, z + 0.02], [x + 0.14, y + h + r * 2.5 + 0.195, z + 0.02], [x, y + h + r * 2.5 + 0.21, z], 'plain', 0xa33a30); }
}

/** castelo em volta de um pátio; portão para +z */
export function castle(b: Batch, ground: (x: number, z: number) => number) {
  const c: [number, number][] = [[-0.68, 0.55], [0.68, 0.55], [0.78, -0.42], [0, -0.72], [-0.78, -0.42]], y = c.map(([x, z]) => Math.min(0.05, ground(x, z)));
  for (let i = 0; i < c.length; i++) { const j = (i + 1) % c.length; if (i === 0) { rampart(b, c[0][0], c[0][1], -0.2, 0.58, y[0], 0, 0.34, 0.09); rampart(b, 0.2, 0.58, c[1][0], c[1][1], 0, y[1], 0.34, 0.09); } else rampart(b, c[i][0], c[i][1], c[j][0], c[j][1], y[i], y[j], 0.34, 0.09); }
  c.forEach(([x, z], i) => turret(b, x, y[i], z, i === 3 ? 0.17 : 0.145, i === 3 ? 0.75 : 0.5, i === 3 ? 0x9fb2cc : [0xb7c4d8, 0xb7c4d8, null, 0, null][i] || null));
  for (const s of [-1, 1]) turret(b, s * 0.17, 0, 0.6, 0.095, 0.44, 0xb7c4d8, 10);
  b.box(0, -0.2, 0.6, 0.26, 0.6, 0.13, 'stone', 0xd9cfbd); b.quad([-0.11, 0, 0.668], [0.11, 0, 0.668], [0.11, 0.3, 0.668], [-0.11, 0.3, 0.668], 'gate');
  // torre de menagem
  b.frame(0.05, 0, -0.2, 0, () => {
    b.box(0, -0.2, 0, 0.6, 0.24, 0.48, 'stone', 0xb9b2a6);
    for (let i = 0; i < 4; i++) b.frame(0, 0, 0, (i * Math.PI) / 2, () => { const w = i % 2 ? 0.44 : 0.56, dd = i % 2 ? 0.28 : 0.22, n = i % 2 ? 2 : 3; for (let f = 0; f < 4; f++) for (let q = 0; q < n; q++) { const u = -w / 2 + (q * w) / n; b.quad([u, f * 0.21, dd], [u + w / n, f * 0.21, dd], [u + w / n, f * 0.21 + 0.21, dd], [u, f * 0.21 + 0.21, dd], f && (q + f) % 2 ? 'slit' : 'stone', 0xe6dcc9); } });
    b.box(0, 0.84, 0, 0.6, 0.05, 0.48, 'stone', 0xcabfab); b.hip(0.5, 0.38, 0.89, 0.34, 'slate', 0x9fb2cc, 0.02);
    turret(b, -0.28, 0.1, 0.22, 0.085, 1.0, 0x9fb2cc, 10); turret(b, 0.28, 0.1, -0.22, 0.085, 0.86, 0x9fb2cc, 10);
  });
  b.frame(-0.42, 0, 0.02, 1.57, () => { b.box(0, -0.1, 0, 0.42, 0.26, 0.2, 'stone', 0xe0d6c2); b.gable(0.42, 0.2, 0.16, 0.12, 'clay', 0xd9c9c0, 'stone', 0xe0d6c2, 0.02); });
}

/** coliseu: anel de arcadas, arquibancada em degraus, areia no meio */
export function arena(b: Batch, r = 0.86) {
  const N = 30, sq = 0.84, inn = 0.5, hs = [0, 0.17, 0.34, 0.49];
  const at = (a: number, q: number, y: number): V => [Math.sin(a) * q, y, Math.cos(a) * q * sq];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, c = ((i + 1) / N) * Math.PI * 2, low = i >= 9 && i <= 15 ? 2 : 3, gate = i === 0 || i === N / 2;
    for (let f = 0; f < low; f++) {
      const o = r - f * 0.018; b.quad(at(a, o, f ? hs[f] : -0.12), at(c, o, f ? hs[f] : -0.12), at(c, o, hs[f + 1]), at(a, o, hs[f + 1]), gate && !f ? 'gate' : 'arcade', 0xf6ead2);
      b.quad(at(a, o + 0.014, hs[f + 1] - 0.012), at(c, o + 0.014, hs[f + 1] - 0.012), at(c, o + 0.014, hs[f + 1] + 0.012), at(a, o + 0.014, hs[f + 1] + 0.012), 'plain', 0xd9ccb0); b.quad(at(a, o + 0.014, hs[f + 1] + 0.012), at(c, o + 0.014, hs[f + 1] + 0.012), at(c, o - 0.05, hs[f + 1] + 0.012), at(a, o - 0.05, hs[f + 1] + 0.012), 'plain', 0xcbbd9f);
    }
    const top = hs[low], ri = r - 0.09; b.quad(at(c, ri, top - 0.12), at(a, ri, top - 0.12), at(a, ri, top + 0.012), at(c, ri, top + 0.012), 'stone', 0xdccfb2);
    for (let s = 0; s < 2; s++) { const q0 = mixr(inn * r, ri, s / 2), q1 = mixr(inn * r, ri, (s + 1) / 2), y0 = 0.1 + (top - 0.22) * (s / 2), y1 = 0.1 + (top - 0.22) * ((s + 1) / 2); b.quad(at(a, q0, y0), at(c, q0, y0), at(c, q1, y1), at(a, q1, y1), 'seats', 0xffffff, [0, 0, 1, 1]); }
    b.quad(at(a, inn * r, -0.02), at(c, inn * r, -0.02), at(c, inn * r, 0.1), at(a, inn * r, 0.1), 'plank', 0xb58c66);
  }
}
const mixr = (a: number, b: number, t: number) => a + (b - a) * t;

export function lighthouse(b: Batch) {
  b.tube(0, -0.25, 0, 0.17, 0.16, 0.29, 12, 'stone', 0xcfc6b6, 1, 'plain', 0xb9b2a6);
  const R = [0.115, 0.104, 0.093, 0.082, 0.072], T = [0xf6f2ea, 0xb2473a, 0xf6f2ea, 0xb2473a]; for (let i = 0; i < 4; i++) b.tube(0, 0.04 + i * 0.17, 0, R[i], R[i + 1], 0.17, 12, 'plain', T[i]);
  b.quad([-0.032, 0.04, 0.122], [0.032, 0.04, 0.122], [0.032, 0.16, 0.114], [-0.032, 0.16, 0.114], 'door', 0xffffff, [0.28, 0, 0.72, 0.82]);
  b.tube(0, 0.72, 0, 0.115, 0.115, 0.018, 12, 'iron', 0x50565c, 1, 'iron', 0x6b7076); b.tube(0, 0.78, 0, 0.112, 0.112, 0.006, 12, 'iron', 0x50565c);
  b.tube(0, 0.738, 0, 0.055, 0.055, 0.1, 10, 'lamp'); b.tube(0, 0.838, 0, 0.08, 0, 0.075, 12, 'plain', 0x9c3b30);
}

export function windmill(b: Batch) {
  b.tube(0, -0.15, 0, 0.2, 0.19, 0.21, 12, 'stone', 0xb9b2a6); b.tube(0, 0.06, 0, 0.175, 0.115, 0.46, 12, 'plain', 0xf1ebdf); b.tube(0, 0.52, 0, 0.145, 0, 0.17, 12, 'thatch', 0xb79a78);
  b.quad([-0.045, 0.05, 0.18], [0.045, 0.05, 0.18], [0.045, 0.2, 0.158], [-0.045, 0.2, 0.158], 'door', 0xffffff, [0.28, 0, 0.72, 0.82]); b.quad([-0.035, 0.32, 0.147], [0.035, 0.32, 0.147], [0.035, 0.41, 0.135], [-0.035, 0.41, 0.135], 'win', 0xffffff, [0.28, 0.2, 0.72, 0.82]);
}
/** pás do moinho, centradas no eixo, girando em z */
export function blades(b: Batch) {
  b.box(0, -0.02, -0.03, 0.04, 0.04, 0.09, 'plank', 0x7a6048);
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a), q = (x: number, y: number, z = 0): V => [x * c - y * s, x * s + y * c, z]; b.quad(q(-0.008, 0, 0.012), q(0.008, 0, 0.012), q(0.008, 0.42, 0.012), q(-0.008, 0.42, 0.012), 'plank', 0x7a6048); b.quad(q(0.008, 0.08), q(0.085, 0.08, -0.02), q(0.085, 0.41, -0.02), q(0.008, 0.41), 'sail', 0xf4eee0); }
}

export function barn(b: Batch) {
  const w = 0.62, d = 0.42, h = 0.24;
  b.box(0, -0.15, 0, w + 0.02, 0.17, d + 0.02, 'stone', 0xa9a297);
  for (let i = 0; i < 4; i++) b.frame(0, 0, 0, (i * Math.PI) / 2, () => { const l = i % 2 ? d : w, e = (i % 2 ? w : d) / 2, n = i % 2 ? 1 : 3; for (let q = 0; q < n; q++) b.quad([-l / 2 + (q * l) / n, 0, e], [-l / 2 + ((q + 1) * l) / n, 0, e], [-l / 2 + ((q + 1) * l) / n, h, e], [-l / 2 + (q * l) / n, h, e], q === 1 || n === 1 ? 'barn' : 'plank', q === 1 || n === 1 ? 0xffffff : 0xb5604e); });
  b.gable(w, d, h, 0.22, 'slate', 0xb9b3ad, 'plank', 0xb5604e, 0.04);
}
export function silo(b: Batch) { for (let i = 0; i < 4; i++) b.tube(0, -0.12 + i * 0.155, 0, 0.1, 0.1, 0.15, 14, 'plain', 0xc3c9cc); b.tube(0, 0.5, 0, 0.108, 0.06, 0.05, 14, 'plain', 0x9aa3a9); b.tube(0, 0.55, 0, 0.06, 0, 0.03, 14, 'plain', 0x9aa3a9); }

export function stall(b: Batch, tint: number) {
  for (const x of [-0.085, 0.085]) for (const z of [-0.055, 0.055]) b.box(x, -0.05, z, 0.01, 0.2, 0.01, 'plank', 0x8a6b4e);
  b.box(0, -0.05, 0.03, 0.17, 0.12, 0.05, 'plank', 0xb8936c, 'crop', [0xd98b4a, 0xb9543f, 0xcfd06a][tint % 3]);
  const c = [0xffffff, 0xcfe0e6, 0xe6dcae][tint % 3]; b.quad([-0.11, 0.13, 0.085], [0.11, 0.13, 0.085], [0.11, 0.19, 0], [-0.11, 0.19, 0], 'awning', c); b.quad([0.11, 0.13, -0.085], [-0.11, 0.13, -0.085], [-0.11, 0.19, 0], [0.11, 0.19, 0], 'awning', c);
}
export function fountain(b: Batch) {
  b.tube(0, -0.06, 0, 0.25, 0.25, 0.115, 18, 'stone', 0xe3dac8); b.tube(0, 0.055, 0, 0.25, 0.215, 0.004, 18, 'plain', 0xe6ddca); b.tube(0, 0.03, 0, 0.215, 0.214, 0.004, 18, 'plain', 0x5fa3a6, 1, 'plain', 0x6fb0b3);
  b.tube(0, 0.03, 0, 0.045, 0.03, 0.13, 10, 'stone', 0xe3dac8); b.tube(0, 0.15, 0, 0.03, 0.12, 0.035, 14, 'plain', 0xe3dac8, 1, 'plain', 0x7fbcbf); b.tube(0, 0.18, 0, 0.026, 0.014, 0.12, 8, 'plain', 0xe3dac8); b.tube(0, 0.29, 0, 0.014, 0.05, 0.02, 10, 'plain', 0xe3dac8, 1, 'plain', 0x9ad0d2);
}
export function lampPost(b: Batch, h = 0.2) { b.box(0, -0.05, 0, 0.012, h + 0.05, 0.012, 'iron', 0x3c4247); b.box(0, h, 0, 0.032, 0.036, 0.032, 'lamp'); b.box(0, h + 0.036, 0, 0.042, 0.01, 0.042, 'iron', 0x3c4247); }
export function fence(b: Batch, x0: number, z0: number, x1: number, z1: number, g: (x: number, z: number) => number, step = 0.16) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step)), ry = Math.atan2(-(z1 - z0), x1 - x0), l = Math.hypot(x1 - x0, z1 - z0) / n;
  for (let i = 0; i < n; i++) { const a = (i + 0.5) / n, x = x0 + (x1 - x0) * a, z = z0 + (z1 - z0) * a; b.frame(x, g(x, z), z, ry, () => { b.quad([-l / 2, 0.045, 0], [l / 2, 0.045, 0], [l / 2, 0.062, 0], [-l / 2, 0.062, 0], 'plank', 0xa68c6e, [0, 0, 1, 0.12]); b.box(-l / 2, -0.03, 0, 0.012, 0.105, 0.012, 'plank', 0x8f765a); }); }
}

/** ponte de pedra em arco sobre o rio, com guarda-corpo; ao longo de x, vão l */
export function bridge(b: Batch, l: number, w: number, y0: number, y1: number, water: number) {
  const N = 10, crown = Math.max(0.05, water + 0.17 - (y0 + y1) / 2), at = (k: number) => y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * crown;
  for (let i = 0; i < N; i++) {
    const a = i / N, c = (i + 1) / N, xa = (a - 0.5) * l, xb = (c - 0.5) * l, ya = at(a), yb = at(c), arch = (k: number) => { const q = Math.abs(k - 0.5) / 0.34; return q < 1 ? water - 0.03 + Math.sqrt(1 - q * q) * (at(0.5) - water - 0.02) : water - 0.2; };
    b.quad([xa, ya, w], [xb, yb, w], [xb, yb, -w], [xa, ya, -w], 'cobble', 0xc9bda6, [a, 0, c, 1]);
    for (const s of [1, -1]) {
      const p = (x: number, y: number, z = w): V => [x, y, s * z], q = (A: V, B: V, C: V, D: V, cl: Cell, t: number) => s > 0 ? b.quad(A, B, C, D, cl, t, [0, 0, 0.5, 0.5]) : b.quad(B, A, D, C, cl, t, [0, 0, 0.5, 0.5]);
      q(p(xa, Math.min(arch(a), ya - 0.03), w + 0.02), p(xb, Math.min(arch(c), yb - 0.03), w + 0.02), p(xb, yb + 0.05, w + 0.02), p(xa, ya + 0.05, w + 0.02), 'stone', 0xd8cebc);
      q(p(xb, yb, w - 0.008), p(xa, ya, w - 0.008), p(xa, ya + 0.05, w - 0.008), p(xb, yb + 0.05, w - 0.008), 'stone', 0xc9bfad); q(p(xa, ya + 0.05, w + 0.02), p(xb, yb + 0.05, w + 0.02), p(xb, yb + 0.05, w - 0.008), p(xa, ya + 0.05, w - 0.008), 'plain', 0xe0d7c6);
    }
  }
}

/** casco com proa e popa, proa em +x */
function hull(b: Batch, l: number, w: number, h: number, tint: number, deck: number) {
  const N = 8, prof = (k: number) => Math.pow(Math.sin(Math.min(1, (1 - k) * 1.35 + 0.02) * Math.PI / 2), 0.8) * (0.72 + 0.28 * Math.min(1, k * 4)), sheer = (k: number) => h * (0.78 + 0.5 * (k - 0.42) ** 2 * 2.6);
  for (let i = 0; i < N; i++) {
    const a = i / N, c = (i + 1) / N, xa = (a - 0.5) * l, xb = (c - 0.5) * l, wa = prof(a) * w / 2, wb = prof(c) * w / 2, ya = sheer(a), yb = sheer(c);
    b.quad([xa, -0.05, wa * 0.55], [xb, -0.05, wb * 0.5], [xb, yb, wb], [xa, ya, wa], 'plank', tint, [0, 0, 0.5, 0.6]); b.quad([xb, -0.05, -wb * 0.5], [xa, -0.05, -wa * 0.55], [xa, ya, -wa], [xb, yb, -wb], 'plank', tint, [0, 0, 0.5, 0.6]);
    b.quad([xa, ya * 0.8, wa * 0.97], [xb, yb * 0.8, wb * 0.97], [xb, yb * 0.8, -wb * 0.97], [xa, ya * 0.8, -wa * 0.97], 'plank', deck);
  }
  const q = prof(0) * w / 2; b.quad([-l / 2, -0.05, -q * 0.55], [-l / 2, -0.05, q * 0.55], [-l / 2, sheer(0), q], [-l / 2, sheer(0), -q], 'plank', tint, [0, 0, 0.5, 0.6]);
}
function sail(b: Batch, x: number, y: number, w: number, h: number, belly: number, tint = 0xffffff) { for (let i = 0; i < 3; i++) { const f = (k: number) => Math.sin(k * Math.PI) * belly, a = i / 3, c = (i + 1) / 3; b.quad([x + f(a), y + h * a, w / 2 * (1 - a * 0.18)], [x + f(a), y + h * a, -w / 2 * (1 - a * 0.18)], [x + f(c), y + h * c, -w / 2 * (1 - c * 0.18)], [x + f(c), y + h * c, w / 2 * (1 - c * 0.18)], 'sail', tint, [0, a, 1, c]); } }
export function ship(b: Batch) {
  hull(b, 0.95, 0.27, 0.16, 0x9a7354, 0xcaa67d); b.box(-0.37, 0.12, 0, 0.17, 0.11, 0.2, 'plank', 0x8d6547, 'plank', 0xcaa67d); b.quad([-0.457, 0.13, -0.08], [-0.457, 0.13, 0.08], [-0.457, 0.21, 0.08], [-0.457, 0.21, -0.08], 'bWin', 0xd9b98f, [0.2, 0.2, 0.8, 0.8]);
  for (const [x, h] of [[-0.2, 0.62], [0.12, 0.74], [0.34, 0.5]] as const) { b.box(x, 0.1, 0, 0.016, h, 0.016, 'plank', 0x7d6148); const s = h / 0.74; b.box(x, 0.1 + h * 0.93, 0, 0.01, 0.01, 0.28 * s, 'plank', 0x7d6148); sail(b, x + 0.012, 0.23, 0.42 * s, h * 0.42, 0.06); sail(b, x + 0.012, 0.25 + h * 0.42, 0.33 * s, h * 0.32, 0.045); }
  b.quad([0.45, 0.17, 0.006], [0.62, 0.25, 0.006], [0.62, 0.262, 0], [0.45, 0.19, 0], 'plank', 0x7d6148); b.quad([-0.2, 0.7, 0], [-0.3, 0.71, 0.02], [-0.3, 0.76, 0.02], [-0.2, 0.76, 0], 'plain', 0xa33a30);
}
export function sailboat(b: Batch, tint = 0xe8e2d6) { hull(b, 0.36, 0.12, 0.065, tint, 0xcaa67d); b.box(0.02, 0.03, 0, 0.01, 0.4, 0.01, 'plank', 0x7d6148); b.quad([0.01, 0.08, 0], [-0.15, 0.08, 0.03], [0.01, 0.42, 0], [0.01, 0.42, 0], 'sail'); b.quad([0.16, 0.08, 0.015], [0.03, 0.08, 0.02], [0.025, 0.38, 0], [0.025, 0.38, 0], 'sail', 0xf2e6cf); }
export function rowboat(b: Batch, tint = 0xb7a07f) { hull(b, 0.26, 0.095, 0.05, tint, 0x8f7354); b.box(-0.03, 0.03, 0, 0.02, 0.012, 0.08, 'plank', 0xd1b08a); b.box(0.04, 0.03, 0, 0.02, 0.012, 0.075, 'plank', 0xd1b08a); }

/** píer de madeira ao longo de +x a partir da margem */
export function pier(b: Batch, l: number, w: number, y: number) {
  const n = Math.ceil(l / 0.2); for (let i = 0; i < n; i++) b.box((i + 0.5) * l / n, y, 0, l / n - 0.004, 0.018, w, 'plank', 0xc3a47f);
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) b.box((i * l) / n, y - 0.42, s * (w / 2), 0.022, 0.47, 0.022, 'plank', 0x7a6048);
}
export function crane(b: Batch) { b.box(0, -0.05, 0, 0.09, 0.1, 0.09, 'plank', 0x8a6b4e); b.box(0, 0.05, 0, 0.026, 0.42, 0.026, 'plank', 0x7a5c42); b.quad([-0.08, 0.34, 0.01], [0.3, 0.5, 0.01], [0.3, 0.525, 0.01], [-0.08, 0.37, 0.01], 'plank', 0x7a5c42, [0, 0, 1, 0.12]); b.quad([-0.08, 0.37, -0.01], [0.3, 0.525, 0.0], [0.3, 0.525, 0.02], [-0.08, 0.37, 0.02], 'plank', 0x7a5c42, [0, 0, 1, 0.12]); b.box(0.29, 0.3, 0, 0.006, 0.21, 0.006, 'iron', 0x3c4247); b.box(0.29, 0.23, 0, 0.07, 0.07, 0.07, 'plank', 0xb8936c); }
export function warehouse(b: Batch, r: () => number) { house(b, { bw: 4, bd: 3, floors: 2, skin: 'brick', tint: 0xf1ded2, roof: 'slate', roofTint: 0xd0cbc6, rand: r }); }

/** boca de mina: pórtico de concreto e aço cravado na encosta, trilho e vagonete; abre para +z */
export function mine(b: Batch) {
  b.box(0, -0.1, -0.24, 0.66, 0.62, 0.42, 'stone', 0xb4aea4, 'plain', 0x8d877d);
  b.box(-0.27, -0.1, 0.04, 0.13, 0.66, 0.22, 'stone', 0xc4bdb2); b.box(0.27, -0.1, 0.04, 0.13, 0.66, 0.22, 'stone', 0xc4bdb2); b.box(0, 0.38, 0.04, 0.7, 0.13, 0.24, 'stone', 0xcfc8bb, 'plain', 0xa9a297);
  b.quad([-0.205, 0, -0.02], [0.205, 0, -0.02], [0.205, 0.38, -0.02], [-0.205, 0.38, -0.02], 'dark'); b.quad([-0.205, 0, 0.03], [-0.13, 0, 0.09], [-0.13, 0.36, 0.09], [-0.205, 0.36, 0.03], 'rust', 0xc9b8a8); b.quad([0.13, 0, 0.09], [0.205, 0, 0.03], [0.205, 0.36, 0.03], [0.13, 0.36, 0.09], 'rust', 0xc9b8a8);
  for (const x of [-0.18, 0.18]) b.box(x, 0.3, 0.16, 0.03, 0.04, 0.02, 'lamp'); b.box(0, 0.41, 0.161, 0.26, 0.06, 0.012, 'plain', 0xd2a23c);
  for (let i = 0; i < 9; i++) b.box(0, 0.0, 0.02 + i * 0.075, 0.15, 0.012, 0.026, 'plank', 0x6b523c); for (const x of [-0.05, 0.05]) b.box(x, 0.01, 0.32, 0.01, 0.014, 0.66, 'iron', 0x8b9096);
  b.box(0, 0.035, 0.44, 0.12, 0.075, 0.17, 'rust', 0xb5a89c, 'dark', 0x6b6258); for (const x of [-0.055, 0.055]) for (const z of [0.39, 0.49]) b.box(x, 0.018, z, 0.014, 0.03, 0.035, 'iron', 0x3c4247);
}
