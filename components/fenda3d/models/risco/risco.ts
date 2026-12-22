import * as THREE from 'three';
import { Build, Ctx, Kit, P3, Paint, Reality, clamp, hash, hex, mix, ramp, smooth } from '../shared-criaturas';
import { emit, EVENTS } from '../../../../lib/events';
import { createShatter } from './shatter';

const C = {
  slab: 0x3b1f6e, slabHi: 0x7a48c9, slabLo: 0x1d0e3d, hot: 0xff3fb4, pink: 0xff8ad6, violet: 0x8a3ffc, deep: 0x220a4a, pale: 0xfff0fb, lilac: 0xc9a5ff,
};
type P2 = [number, number];

/** An opening in reality: broken slabs around two jagged edges, and a glowing void behind them. */
function rift(b: Build, top: P2[], bot: P2[], o: { seed: number; rim: number; depth: number; core: number; span: number; mid?: number; lowRim?: number; /** long splinters: teeth spanned by each slab of the upper edge (lower edge mirrors it) */ splinters?: number[] }) {
  const n = top.length;
  // void: hot at the lips, deep in the middle
  const zv = -o.depth;
  const grow = (p: P2, q: P2, k: number): P2 => [p[0] + (p[0] - q[0]) * k, p[1] + (p[1] - q[1]) * k];
  b.vary = 0.03;
  for (let i = 0; i < n - 1; i++) {
    const T0 = grow(top[i], bot[i], 0.16), T1 = grow(top[i + 1], bot[i + 1], 0.16), B0 = grow(bot[i], top[i], 0.16), B1 = grow(bot[i + 1], top[i + 1], 0.16);
    const lv = [0, 0.2, 0.5, 0.8, 1], cl = [C.hot, o.mid ?? 0xa11fb8, o.core, o.mid ?? 0xa11fb8, C.hot], dz = [0.02, -0.06, -0.14, -0.06, 0.02];
    const at = (A: P2, B: P2, k: number): P3 => [A[0] + (B[0] - A[0]) * lv[k], A[1] + (B[1] - A[1]) * lv[k], zv + dz[k]];
    b.piece((top[i][0] + top[i + 1][0]) / 2, (top[i][1] + bot[i][1]) / 2, o.seed + i);
    for (let k = 0; k < 4; k++) {
      const a = at(T0, B0, k), c = at(T1, B1, k + 1), p: Paint = (_x, y) => mix(cl[k], cl[k + 1], Math.abs(y - a[1]) / (Math.abs(at(T0, B0, k + 1)[1] - a[1]) + 1e-4));
      b.quad(a, at(T1, B1, k), c, at(T0, B0, k + 1), p, 0.75, 1);
    }
  }
  // the far side is plain dark rock
  for (let i = 0; i < n - 1; i++) {
    const q = (p: P2, r: P2): P3 => { const g = grow(p, r, 0.2); return [g[0], g[1], zv - 0.04]; }, m = (k: number): P3 => [(top[k][0] + bot[k][0]) / 2, (top[k][1] + bot[k][1]) / 2, zv - 0.24];
    b.piece((top[i][0] + top[i + 1][0]) / 2, (top[i][1] + bot[i][1]) / 2, o.seed + i);
    b.quad(q(top[i], bot[i]), q(top[i + 1], bot[i + 1]), m(i + 1), m(i), C.slabHi, 0, 0.1).quad(m(i), m(i + 1), q(bot[i + 1], top[i + 1]), q(bot[i], top[i]), C.slab, 0, 0.1);
  }
  // slabs: uneven pieces of broken glass, each spanning one to three teeth of the edge
  b.vary = 0.07;
  for (const side of [1, -1]) {
    const e = side > 0 ? top : bot;
    for (let i = 0, g = 0; i < n - 1; g++) {
      const cut = o.splinters && (side > 0 ? o.splinters[g] : o.splinters[o.splinters.length - 1 - g]);
      const s = o.seed + g * 3.7 + side * 17, span = Math.min(n - 1 - i, cut ?? 1 + Math.floor(hash(s, 6) * o.span)), A = e[i], B = e[i + span];
      const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, tx = dx / L, ty = dy / L, nx = -ty * side, ny = tx * side;
      const u = Math.abs((i + span / 2) / (n - 1) * 2 - 1), rim = side < 0 && o.lowRim ? o.lowRim + (o.rim - o.lowRim) * u ** 2 : o.rim, R = rim * (0.55 + 0.95 * hash(s)) * (1 - 0.45 * u ** 2), z = 0.02 + 0.13 * hash(s, 5), gap = 0.022;
      const pt = (along: number, r: number): P2 => [A[0] + tx * along + nx * r, A[1] + ty * along + ny * r];
      const f: P2[] = [];
      for (let q = 0; q <= span; q++) { const p = e[i + q], k = q === 0 ? gap : q === span ? -gap : 0; f.push([p[0] + tx * k, p[1] + ty * k]); }
      if (o.splinters) {
        // a long sliver lying along the slit, pointed past one end
        f.push(pt(L * (1.12 + 0.14 * hash(s, 11)), R * 0.3), pt(L * (0.25 + 0.4 * hash(s, 9)), R * 1.05));
      } else {
        const a = 0.12 + 0.6 * hash(s, 9), over = (hash(s, 3) - 0.3) * 0.25;
        f.push(pt(L * (1 + 0.12 * hash(s, 11)) - gap, R * (0.3 + 0.5 * hash(s, 12))));
        f.push(pt(L * a + L * over * 0.5, R * 1.15));
        if (hash(s, 13) > 0.35) f.push(pt(L * a * 0.45 - L * 0.08, R * (0.5 + 0.35 * hash(s, 14))));
        else f.push(pt(-L * 0.04 + gap, R * 0.35));
      }
      const m = f.length, c: P2 = [0, 0];
      for (const p of f) { c[0] += p[0] / m; c[1] += p[1] / m; }
      b.piece(c[0], c[1], s);
      const tilt = (hash(s, 15) - 0.5) * 0.28, tiltY = (hash(s, 16) - 0.6) * 0.3;
      const zz = (p: P2) => z + (p[0] - c[0]) * tilt + (p[1] - c[1]) * tiltY;
      const ins = (p: P2): P3 => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1, k = Math.max(0.3, 1 - 0.055 / d); return [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k, zz(p) + 0.045]; };
      const back = (p: P2): P3 => [c[0] + (p[0] - c[0]) * 0.86, c[1] + (p[1] - c[1]) * 0.86, zv + 0.03 + 0.1 * hash(s, 17)];
      const tone = hash(s, 18), lo = tone > 0.75 ? 0x55209a : C.slab, hi = tone > 0.75 ? 0xa06cf0 : tone < 0.25 ? 0x5733a0 : C.slabHi;
      const face: Paint = (x, y) => mix(lo, hi, 0.35 + ((x - c[0]) * 0.5 + (y - c[1])) / R * 0.7);
      const mid: P3 = [c[0], c[1], z + 0.045];
      for (let q = 0; q < m; q++) {
        const r = (q + 1) % m, P = f[q], Q = f[r], p0: P3 = [P[0], P[1], zz(P)], q0: P3 = [Q[0], Q[1], zz(Q)], lip = q < span;
        b.tri(ins(P), ins(Q), mid, face, 0, 0.12);
        b.quad(p0, q0, ins(Q), ins(P), lip ? C.pink : hi, lip ? 0.45 : 0.08, lip ? 1 : 0.35);
        b.quad(p0, q0, back(Q), back(P), lip ? (_x, _y, w) => mix(C.hot, C.violet, (w - zv) / (z - zv)) : C.slabLo, lip ? 0.6 : 0, lip ? 1.1 : 0.12);
      }
      i += span;
    }
  }
}

/** A tapered, zig-zag glowing crack. */
function crack(b: Build, x: number, y: number, ang: number, len: number, w: number, seed: number, z = 0, forks = 2) {
  const N = 5, pts: P2[] = [[x, y]];
  let a = ang;
  for (let i = 1; i <= N; i++) {
    a = ang + (i % 2 ? 0.42 : -0.42) * (0.6 + hash(seed, i));
    const l = (len / N) * (0.7 + 0.6 * hash(seed, i, 2)), p = pts[i - 1];
    pts.push([p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l]);
  }
  const nx = -Math.sin(ang), ny = Math.cos(ang);
  const col: Paint = (px, py) => ramp([[0, C.pink], [0.25, C.pink], [0.7, C.hot], [1, C.violet]], Math.hypot(px - x, py - y) / len);
  for (let i = 0; i < N; i++) {
    const w0 = w * (1 - i / N), w1 = w * (1 - (i + 1) / N), [p, q] = [pts[i], pts[i + 1]];
    b.piece((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, seed * 7 + i);
    const c0: P3 = [p[0], p[1], z + 0.05 * (1 - i / N)], c1: P3 = [q[0], q[1], z + 0.05 * (1 - (i + 1) / N)];
    for (const s of [1, -1]) {
      const e0: P3 = [p[0] + nx * w0 * s, p[1] + ny * w0 * s, z], e1: P3 = [q[0] + nx * w1 * s, q[1] + ny * w1 * s, z];
      if (i < N - 1) b.quad(c0, e0, e1, c1, col, 0.55, 1.2); else b.tri(c0, e0, c1, col, 0.55, 1.2);
    }
  }
  for (let f = 0; f < forks; f++) {
    const p = pts[1 + f * 2];
    crack(b, p[0], p[1], ang + (f % 2 ? -0.95 : 0.9), len * 0.42, w * 0.5, seed + 5 + f, z - 0.01, 0);
  }
}

/** Shard tooth: a faceted blade growing from a lip towards the other one. */
function tooth(b: Build, A: P2, B: P2, tip: P2, seed: number) {
  const z = -0.02, m: P2 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], k = 0.35 + 0.3 * hash(seed);
  const ridge: P3 = [m[0] + (tip[0] - m[0]) * 0.32 + (B[0] - A[0]) * (k - 0.5) * 0.5, m[1] + (tip[1] - m[1]) * 0.32, z + 0.17];
  const s1: P3 = [A[0] + (tip[0] - A[0]) * 0.5 - (B[0] - A[0]) * 0.1, A[1] + (tip[1] - A[1]) * 0.5, z + 0.015], s2: P3 = [B[0] + (tip[0] - B[0]) * 0.42 + (B[0] - A[0]) * 0.07, B[1] + (tip[1] - B[1]) * 0.42, z + 0.015];
  b.piece((m[0] + tip[0]) / 2, (m[1] + tip[1]) / 2, seed * 13);
  const a: P3 = [A[0], A[1], z], c: P3 = [B[0], B[1], z], t: P3 = [tip[0], tip[1], z + 0.05];
  const L = Math.hypot(tip[0] - m[0], tip[1] - m[1]) || 1;
  const k0 = (x: number, y: number) => Math.hypot(x - m[0], y - m[1]) / L;
  const lit: Paint = (x, y) => mix(C.pale, 0xffffff, k0(x, y) * 1.6);
  const shade: Paint = (x, y) => ramp([[0, C.violet], [0.35, C.lilac], [1, C.pale]], k0(x, y));
  b.tri(a, ridge, c, lit, 0.45, 0.45).tri(a, s1, ridge, lit, 0.45, 0.45).tri(s1, t, ridge, lit, 0.45, 0.45).tri(ridge, t, s2, shade, 0.14, 0.25).tri(ridge, s2, c, shade, 0.14, 0.25);
}

function mouth(): Build {
  const b = new Build(), N = 17, top: P2[] = [], bot: P2[] = [];
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * 2 - 1, au = Math.abs(u);
    // lopsided: the right corner climbs higher
    const y = -0.72 + (u > 0 ? 1.72 : 1.3) * au ** 2.1, h = 0.52 * (1 - au ** 2.6) ** 0.75, jag = (i % 2 ? 1 : -1) * 0.055 * (1 - au ** 3), ends = i === 0 || i === N;
    const x = 2.05 * Math.sin(u * 1.35) / Math.sin(1.35) + 0.05;
    top.push([x, y + h * 0.72 + (ends ? 0.02 : 0.04 + jag + 0.05 * (hash(i, 9) - 0.5))]);
    bot.push([x + (ends ? 0 : 0.04 * (hash(i, 4) - 0.5) - u * 0.02), y - h - (ends ? 0.02 : 0.04 - jag * 0.6)]);
  }
  b.spread = (x, y, s) => [(x - 0.05) * 0.3 + (hash(s, 51) - 0.5) * 0.6, (y + 0.4) * 0.45 + (hash(s, 52) - 0.5) * 0.8, (hash(s, 53) - 0.35) * 0.8];
  rift(b, top, bot, { seed: 3, rim: 0.42, lowRim: 0.28, depth: 0.34, core: 0x0f0328, mid: 0x3c0c6e, span: 3 });
  // interlocking teeth, uneven on purpose
  b.vary = 0.04;
  const lerp2 = (e: P2[], f: number): P2 => { const i = clamp(Math.floor(f), 0, N - 1), k = f - i; return [e[i][0] + (e[i + 1][0] - e[i][0]) * k, e[i][1] + (e[i + 1][1] - e[i][1]) * k]; };
  const up = [1.3, 2.7, 4.2, 5.9, 7.7, 9.6, 11.3, 12.9, 14.3, 15.6], lo = [2.1, 3.5, 5.1, 6.8, 8.7, 10.4, 12.1, 13.6, 14.9];
  const row = (e: P2[], g: P2[], cuts: number[], reach: number, sd: number) => {
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i] + 0.05, c = cuts[i + 1] - 0.05, m = (a + c) / 2 + (hash(i, sd) - 0.5) * 0.35, k = reach * (0.82 + 0.36 * hash(i, sd, 3));
      const E = lerp2(e, m), G = lerp2(g, m);
      tooth(b, lerp2(e, a), lerp2(e, c), [E[0] + (G[0] - E[0]) * k, E[1] + (G[1] - E[1]) * k], i + sd);
    }
  };
  row(top, bot, up, 0.64, 1); row(bot, top, lo, 0.5, 2);
  // the smile keeps cracking past its corners
  const l = top[0], r = top[N];
  // roots tucked inside the corners, behind the slabs
  crack(b, l[0] + 0.08, l[1] - 0.14, 1.95, 0.92, 0.08, 1, -0.07);
  crack(b, r[0] - 0.08, r[1] - 0.18, 1.0, 1.2, 0.095, 2, -0.07);
  crack(b, bot[5][0], bot[5][1] - 0.04, -2.0, 0.62, 0.055, 3, -0.07, 1);
  crack(b, bot[11][0], bot[11][1] - 0.04, -0.95, 0.76, 0.06, 4, -0.07, 1);
  // far stars of the other universe
  b.vary = 0;
  for (let i = 0; i < 9; i++) {
    const p = 2 + hash(i, 21) * (N - 4), A = lerp2(top, p), B = lerp2(bot, p), k = 0.3 + 0.4 * hash(i, 22), x = A[0], y = A[1] + (B[1] - A[1]) * k, s = 0.014 + 0.018 * hash(i, 23), z = -0.3;
    b.piece(x, y, i + 61).quad([x - s, y, z], [x, y - s * 1.6, z], [x + s, y, z], [x, y + s * 1.6, z], i % 3 ? C.pale : 0x7df3ff, 1, 1.4);
  }
  return b;
}

function eye(w: number, h: number, tilt: number, seed: number): Build {
  const b = new Build(), N = 6, top: P2[] = [], bot: P2[] = [], c = Math.cos(tilt), s = Math.sin(tilt);
  const rot = (x: number, y: number): P2 => [x * c - y * s, x * s + y * c];
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * 2 - 1, k = (1 - Math.abs(u) ** 1.7), j = i === 0 || i === N ? 0.01 : 0.05 * h * (i % 2 ? 1 : -1) + 0.01;
    top.push(rot(u * w, h * 0.42 * k + j)); bot.push(rot(u * w + 0.03 * (hash(i, seed) - 0.5), -h * k - j));
  }
  b.spread = (x, y, s) => [x * 0.55 + (hash(s, 54) - 0.5) * 0.35, y * 1.2 + (hash(s, 55) - 0.5) * 0.45, (hash(s, 56) - 0.35) * 0.4];
  rift(b, top, bot, { seed, rim: 0.12, depth: 0.24, core: 0x5a16a0, span: 2.6, splinters: [4, 2] });
  b.vary = 0.02;
  // pupil: a standing splinter of light
  const y0 = -h * 0.24, ph = h * 0.85, pw = Math.min(0.1, h * 0.38), z = -0.05;
  const L = rot(-pw, y0), R = rot(pw, y0), T = rot(0.02, y0 + ph * 0.95), D = rot(-0.01, y0 - ph);
  const v = (p: P2, zz: number): P3 => [p[0], p[1], zz], M = v(rot(0.01, y0), z + 0.09);
  b.piece(0, 0, seed + 9);
  b.tri(v(L, z), M, v(T, z), C.pale, 0.8, 1.2).tri(M, v(R, z), v(T, z), C.pink, 0.7, 1.1).tri(v(L, z), v(D, z), M, C.pink, 0.7, 1.1).tri(M, v(D, z), v(R, z), C.hot, 0.6, 1);
  const a = top[0], e = top[N];
  crack(b, a[0], a[1], Math.PI + tilt + (tilt < 0 ? -0.35 : 0.3), 0.36, 0.045, seed + 1, 0.03, 1);
  crack(b, e[0], e[1], tilt + (tilt < 0 ? -0.3 : 0.35), 0.36, 0.045, seed + 2, 0.03, 1);
  return b;
}

const SHARDS = 17;
function shards(): { b: Build; of: number[] } {
  const b = new Build(), of: number[] = [];
  b.vary = 0.1;
  for (let i = 0; i < SHARDS; i++) {
    const s = 0.07 + 0.13 * hash(i, 31) ** 1.6, n = 4, r: P3[] = [], hot = i % 4 === 0;
    for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2 + hash(i, j) * 0.7; r.push([Math.cos(a) * s * (0.7 + 0.6 * hash(i, j, 1)), (hash(i, j, 2) - 0.5) * s * 0.6, Math.sin(a) * s * 0.5]); }
    const T: P3 = [s * 0.2, s * (1.5 + hash(i, 7)), 0], D: P3 = [-s * 0.2, -s * (1.1 + hash(i, 8)), 0];
    const p: Paint = (_x, y) => hot ? mix(C.hot, C.pale, y / s * 0.5 + 0.4) : ramp([[0, C.hot], [0.3, C.slab], [1, C.slabHi]], y / s * 0.35 + 0.45);
    for (let j = 0; j < n; j++) { const k = (j + 1) % n; b.tri(r[j], r[k], T, p, hot ? 0.5 : 0, hot ? 1 : 0.3).tri(r[k], r[j], D, p, hot ? 0.5 : 0, hot ? 1 : 0.3); }
    while (of.length < b.pos.length / 3) of.push(i);
  }
  return { b, of };
}

/** Soft violet light all around the grin: a wide oval, its ends lifted like the smile. */
function halo(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], N = 24, v = hex(C.violet);
  const R = [0, 0.5, 0.76, 1], A = [0.34, 0.5, 0.3, 0];
  const P = (i: number, k: number): number[] => {
    const w = (i / N) * Math.PI * 2, x = Math.cos(w) * R[k];
    return [0.05 + x * 3.1, -0.4 + Math.sin(w) * R[k] * 1.85 + 0.6 * x * x, -0.5];
  };
  const put = (i: number, k: number) => {
    pos.push(...P(i, k)); col.push(v.r, v.g, v.b, A[k]);
  };
  for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) {
    put(i, k); put(i, k + 1); put(i + 1, k + 1);
    if (k) { put(i, k); put(i + 1, k + 1); put(i + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  return g;
}

export function create(opts: { reality: Reality }) {
  const kit = new Kit(0xffb3ec, 0xff5ad0);
  const group = new THREE.Group(), rig = new THREE.Group();
  group.name = 'risco';
  group.add(rig);
  const grin = kit.mesh(mouth());
  const eyes = [kit.mesh(eye(0.66, 0.26, -0.3, 11)), kit.mesh(eye(0.5, 0.17, 0.42, 23))];
  const base = [new THREE.Vector3(-0.86, 1.02, 0.02), new THREE.Vector3(0.84, 1.2, 0.02)];
  const { b, of } = shards();
  const cloud = kit.mesh(b);
  const pos = cloud.geometry.getAttribute('position') as THREE.BufferAttribute, out = pos.array as Float32Array, local = Float32Array.from(b.pos), bind = Uint8Array.from(of);
  cloud.frustumCulled = false;
  pos.setUsage(THREE.DynamicDrawUsage);
  cloud.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3.4);
  const glow = kit.glowMesh(halo());
  glow.renderOrder = -1;
  rig.add(glow, grin, eyes[0], eyes[1], cloud);

  const mats = Array.from({ length: SHARDS }, () => new THREE.Matrix4());
  const axes = Array.from({ length: SHARDS }, (_, i) => new THREE.Vector3(hash(i, 1) - 0.5, hash(i, 2) - 0.5, hash(i, 3) - 0.5).normalize());
  const look = { x: 0, y: 0 };
  const shatter = createShatter();
  let last = 0, pokeAt = -10, winkAt = -10;

  function update(t: number, ctx: Ctx) {
    const dt = clamp(t - last, 0, 0.1); last = t;
    const time = ctx.still ? 1.1 : t, ease = ctx.still ? 1 : 1 - Math.exp(-dt * 5);
    look.x += (clamp(ctx.pointer.x, -1, 1) - look.x) * ease;
    look.y += (clamp(ctx.pointer.y, -1, 1) - look.y) * ease;
    const broken = ctx.still ? { apart: 0, jitter: 0, remounted: false } : shatter.step(dt), apart = broken.apart, loose = clamp(apart);
    if (broken.remounted) { winkAt = t; emit(EVENTS.tinido); }
    kit.apart.value = apart; kit.jitter.value = broken.jitter; kit.clock.value = time;
    // one eye closes and opens again
    const winking = ctx.still ? 0 : smooth(0, 0.6, 1 - Math.abs(t - winkAt - 0.24) / 0.24);
    const k = ctx.still ? 1 : clamp((t - pokeAt) / 1.5), amp = k < 1 ? (1 - k) ** 1.4 : 0, ha = amp * Math.sin((t - pokeAt) * 26), open = amp * (0.5 + 0.5 * Math.sin((t - pokeAt) * 26 + 1));
    rig.position.set(ha * 0.05, 0.08 * Math.sin(time * 1.1) + Math.abs(ha) * 0.12 - 0.1, 0);
    rig.rotation.set(-look.y * 0.22 - amp * 0.16, look.x * 0.42, 0.045 * Math.sin(time * 0.7) + ha * 0.07 + winking * 0.05);
    grin.scale.set(1 + 0.012 * Math.sin(time * 1.6) + open * 0.05, 1 + 0.035 * Math.sin(time * 1.6) + open * 0.3, 1);
    for (let i = 0; i < 2; i++) {
      const e = eyes[i], cyc = (time + i * 0.05) % 5.2, bl = ctx.still ? 0 : clamp(1 - Math.abs(cyc - 4.6) / 0.11);
      const shut = Math.max(bl, i ? winking : 0);
      e.position.set(base[i].x * (1 + 0.3 * apart) + look.x * 0.07, base[i].y * (1 + 0.3 * apart) + look.y * 0.05 + 0.03 * Math.sin(time * 1.3 + i * 2) + open * 0.08, base[i].z);
      e.scale.set(1 + 0.12 * shut, Math.max(0.1, 1 - 0.9 * shut - open * 0.5), 1);
      e.rotation.z = (i ? 1 : -1) * open * 0.14;
    }
    const m = kit.reality === 'vazio' ? 0.75 + 0.2 * Math.sin(time * 2.1) : 1;
    (glow.material as THREE.MeshBasicMaterial).opacity = clamp((m + open * 0.3) * (1 - 0.65 * loose));
    for (let i = 0; i < SHARDS; i++) {
      const a = (i / SHARDS) * Math.PI * 2 + time * (0.16 + 0.1 * hash(i, 41)) , R = 2.15 + 0.6 * hash(i, 42) + open * 0.25 + apart * (0.5 + 0.9 * hash(i, 47)), M = mats[i];
      M.makeRotationAxis(axes[i], time * (0.4 + hash(i, 43)) + i + apart * (2 + 3 * hash(i, 48)));
      const buzz = broken.jitter * 0.05 * Math.sin(time * 29 + i * 2.3);
      const x = Math.cos(a) * R, z = Math.sin(a) * R * 0.62, y = 0.15 + x * 0.34 + (hash(i, 44) - 0.5) * 1.1 + 0.08 * Math.sin(time * 1.4 + i * 1.9);
      // in front of the face the orbit dips below the grin, so nothing crosses teeth or eyes
      const near = smooth(-0.15, 0.2, Math.sin(a)), low = -1.95 + 0.14 * x * x + 0.75 * (hash(i, 46) - 0.5);
      M.setPosition(x + buzz, y + (Math.min(y, low) - y) * near + apart * (hash(i, 49) - 0.5) * 1.4 - buzz, z);
    }
    for (let i = 0, j = 0; i < bind.length; i++, j += 3) {
      const e = mats[bind[i]].elements, x = local[j], y = local[j + 1], z = local[j + 2];
      out[j] = e[0] * x + e[4] * y + e[8] * z + e[12];
      out[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      out[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }
    pos.needsUpdate = true;
  }

  update(0, { pointer: { x: 0, y: 0 }, still: true });
  last = 0;
  kit.set(opts.reality);
  return { group, update, setReality: (r: Reality) => kit.set(r), dispose: () => kit.dispose(),
    /** Tocado, ele ri, estoura em cacos e se remonta com uma piscada. */
    poke() { pokeAt = last; shatter.set(1); },
    /** 0..1, how hard the page is being scrolled: slow trembles, fast breaks him apart. He puts himself back. */
    setShatter(v: number) { shatter.set(v); },
    wink() { winkAt = last; } };
}
