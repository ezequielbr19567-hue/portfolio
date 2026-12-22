import * as THREE from 'three';
import { Build, Kit, P3, Reality, Ctx, clamp, hash, hex, mix, place, ramp, smooth, tubeRings } from '../shared-criaturas';

// ---- palette -------------------------------------------------------------
const C = {
  orange: 0xff7a1c, orangeHi: 0xff9a35, orangeLo: 0xe4500f, ember: 0xc22f14, red: 0xb3202a, amber: 0xffb52e, gold: 0xffcf5c,
  violet: 0x6b3fb5, violetLo: 0x43247f, wood: 0xa8683a, woodHi: 0xd79a5c, bone: 0xffe9c4, ink: 0x2a1440, teal: 0x25c3b4, cream: 0xfff6e4,
};

// ---- animated spine: tail tip -> neck top -> frames shared by every skinned part ------------
const RINGS = 36, STRING = 26, LEGS = 4;
const FR = RINGS + STRING + LEGS;
const SPINE: P3[] = [
  [1.75, 0.62, -2.25], [1.4, 0.06, -2.15], [0.8, -0.32, -1.78], [0.2, -0.34, -1.2], [0, -0.14, -0.55],
  [0, 0.1, 0.02], [0, 0.4, 0.5], [0.02, 0.93, 0.78], [-0.1, 1.45, 0.62], [-0.1, 1.9, 0.44], [0, 2.24, 0.74],
];
const radius = (s: number) => {
  // hand-tuned profile: whip tail, haunch, tucked waist, deep chest, swan neck
  const k: [number, number][] = [[0, 0.035], [0.1, 0.075], [0.22, 0.15], [0.33, 0.29], [0.41, 0.375], [0.49, 0.335], [0.57, 0.4], [0.64, 0.37], [0.71, 0.255], [0.79, 0.17], [0.9, 0.135], [1, 0.17]];
  for (let i = 1; i < k.length; i++) if (s <= k[i][0]) { const w = (s - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * w * w * (3 - 2 * w); }
  return 0.19;
};

/** Vertices bound to one frame each: position = c + side*x + up*y + forward*z. */
class Skin {
  build = new Build();
  frame: number[] = [];
  bind(from: number, frame: number | ((i: number) => number)) {
    for (let i = from; i < this.build.pos.length / 3; i++) this.frame[i] = typeof frame === 'number' ? frame : frame(i);
  }
  part(frame: number, fn: (b: Build) => void) { const n = this.build.pos.length / 3; fn(this.build); this.bind(n, frame); }
}

function body(): Skin {
  const sk = new Skin(), b = sk.build, M = 10;
  const ring = (i: number, j: number): P3 => {
    const s = i / (RINGS - 1), r = radius(s), w = Math.PI / 2 + (j / M) * Math.PI * 2;
    const up = Math.sin(w), side = Math.cos(w);
    const wide = 1 + 0.12 * smooth(0.52, 0.6, s) * (1 - smooth(0.62, 0.7, s)) + 0.1 * smooth(0.34, 0.41, s) * (1 - smooth(0.42, 0.5, s));
    return [side * r * wide * (up < -0.2 ? 0.86 : 1), up * r * (up > 0.9 ? 1.12 : 1), 0];
  };
  const push = (j: number, ij: [number, number][], paint: THREE.Color[]) => {
    const n = b.pos.length / 3, k = 1 + (hash(n, 1.3) - 0.5) * 0.09;
    ij.forEach(([i, jj], q) => {
      const p = ring(i, jj), c = paint[q];
      b.pos.push(...p); b.col.push(c.r * k, c.g * k, c.b * k); b.glow.push(Math.min(j, 9 - j) > 3 ? 0.16 : 0.05, 0.12);
      sk.frame[n + q] = i;
    });
  };
  const colour = (i: number, j: number, face: number): THREE.Color => {
    const s = i / (RINGS - 1);
    const lane = Math.min(face, M - 1 - face); // 0 = back, 4 = throat/underside
    const back = ramp([[0, C.violet], [0.12, C.red], [0.3, C.orangeLo], [0.6, C.orangeLo], [1, C.orange]], s).clone();
    const flank = ramp([[0, C.violet], [0.14, C.ember], [0.3, C.orange], [0.7, C.orange], [1, C.orangeHi]], s).clone();
    if (lane === 0) return back;
    if (lane === 1) return back.lerp(flank, 0.65);
    if (lane === 4) return flank.lerp(hex(C.orangeLo), 0.25);
    return lane === 3 ? flank.lerp(hex(C.orangeLo), 0.22) : flank.lerp(hex(C.orangeHi), 0.3 * (j % 2));
  };
  for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < M; j++) {
    const k = (j + 1) % M, even = i % 2 === 0;
    const a: [number, number] = [i, j], q: [number, number] = [i, k], c: [number, number] = [i + 1, k], d: [number, number] = [i + 1, j];
    const cc = (x: [number, number]) => colour(x[0], x[1], j);
    if (j === 4 || j === 5) {
      // belly: a chain of small kite scales, tip to tip along the midline
      const sc = ramp([[0, C.violet], [0.16, C.ember], [0.36, 0xffa432], [1, 0xffb23e]], i / (RINGS - 1)).clone();
      const tri = (v: [number, number][], scale: boolean) => push(j, v, v.map((x) => (scale ? sc : cc(x))));
      if ((j === 4) === even) { tri([a, q, d], j !== 4); tri([q, c, d], j === 4); }
      else { tri([a, q, c], j === 4); tri([a, c, d], j !== 4); }
    } else if ((i + j) % 2) { push(j, [a, q, c], [cc(a), cc(q), cc(c)]); push(j, [a, c, d], [cc(a), cc(c), cc(d)]); }
    else { push(j, [a, q, d], [cc(a), cc(q), cc(d)]); push(j, [q, c, d], [cc(q), cc(c), cc(d)]); }
  }
  // kite-shaped dorsal plates
  for (let i = 5; i < RINGS - 2; i += 2) {
    const s = i / (RINGS - 1), r = radius(s), h = 0.1 + 0.22 * Math.sin(Math.PI * clamp((s - 0.08) / 0.95)) , tone = (i >> 1) % 3;
    const col = [C.red, C.violet, C.amber][tone], lo = [0x7d1522, C.violetLo, C.orangeLo][tone];
    sk.part(i, (g) => {
      const y = r * 1.02, w = 0.045, l = 0.13;
      const top: P3 = [0, y + h, -l * 1.1], f: P3 = [0, y - 0.02, l], bk: P3 = [0, y - 0.02, -l], L: P3 = [-w, y + h * 0.34, -l * 0.25], R: P3 = [w, y + h * 0.34, -l * 0.25];
      const p = (_x: number, yy: number) => mix(lo, col, (yy - y) / h * 1.4);
      g.tri(f, L, top, p, 0, 0.35).tri(top, L, bk, p, 0, 0.35).tri(f, top, R, p, 0, 0.35).tri(top, bk, R, p, 0, 0.35);
    });
  }
  // kite string with bows
  const cord = 0.016;
  for (let i = 0; i < STRING - 1; i++) {
    const A = i === 0 ? 0 : RINGS + i - 1, B = RINGS + i;
    for (let j = 0; j < 3; j++) {
      const w0 = (j / 3) * Math.PI * 2, w1 = ((j + 1) / 3) * Math.PI * 2, n = b.pos.length / 3;
      const p0: P3 = [Math.cos(w0) * cord, Math.sin(w0) * cord, 0], p1: P3 = [Math.cos(w1) * cord, Math.sin(w1) * cord, 0];
      b.tri(p0, p1, p1, C.bone, 0, 0.5).tri(p0, p1, p0, C.bone, 0, 0.5);
      [A, A, B, A, B, B].forEach((f, q) => (sk.frame[n + q] = f));
    }
  }
  const bows: [number, number, number, number][] = [[3, C.amber, 0xe08a10, 1.05], [8, C.red, 0x7d1522, 1], [13, C.violet, C.violetLo, 0.92], [18, C.amber, 0xe08a10, 0.82], [23, C.red, 0x7d1522, 0.72]];
  for (const [i, hi, lo, z] of bows) sk.part(RINGS + i, (g) => {
    for (const d of [-1, 1]) {
      const tip = 0.36 * z * d, a: P3 = [0, 0, 0], u: P3 = [tip, 0.19 * z, 0.03], l: P3 = [tip * 0.92, -0.17 * z, -0.03], m: P3 = [tip * 0.72, 0.01, 0.075 * z], m2: P3 = [tip * 0.72, 0.01, -0.075 * z];
      g.tri(a, u, m, hi, 0, 0.5).tri(a, m, l, lo, 0, 0.5).tri(u, l, m, hi, 0, 0.5).tri(a, u, m2, lo, 0, 0.5).tri(a, m2, l, hi, 0, 0.5).tri(u, l, m2, lo, 0, 0.5);
    }
    g.geo(new THREE.OctahedronGeometry(0.055 * z), C.bone, undefined, 0, 0.5);
  });
  // legs: rounded thigh, slim shin, broad paw with three claws
  for (let q = 0; q < LEGS; q++) {
    const hind = q > 1, d = q % 2 ? 1 : -1;
    sk.part(RINGS + STRING + q, (g) => {
      const path: P3[] = hind
        ? [[d * -0.1, 0.16, 0.02], [d * 0.06, 0.04, 0.06], [d * 0.14, -0.16, 0.1], [d * 0.15, -0.36, 0.02], [d * 0.14, -0.52, -0.1], [d * 0.14, -0.63, -0.1], [d * 0.14, -0.7, -0.02]]
        : [[d * -0.1, 0.12, 0], [d * 0.05, 0.02, 0.0], [d * 0.11, -0.16, -0.02], [d * 0.12, -0.32, 0.03], [d * 0.12, -0.45, 0.12], [d * 0.12, -0.54, 0.16], [d * 0.12, -0.6, 0.24]];
      const r = hind ? [0.16, 0.27, 0.25, 0.165, 0.11, 0.115, 0.1] : [0.12, 0.19, 0.175, 0.125, 0.092, 0.1, 0.09];
      g.loft(tubeRings(path, r, 8), (_x, y) => ramp([[0, C.ember], [0.35, C.orangeLo], [0.75, C.orange], [1, C.orange]], (y + 0.7) / 0.85), { night: 0.1 });
      const e = path[path.length - 1];
      // paw
      const pw = hind ? 0.155 : 0.135, px = e[0], py = e[1], pz = e[2];
      const sec = (z: number, w: number, h: number, y: number): P3[] => [[px - w, y - h * 0.55, z], [px - w * 1.02, y, z], [px - w * 0.55, y + h, z], [px + w * 0.55, y + h, z], [px + w * 1.02, y, z], [px + w, y - h * 0.55, z]];
      g.loft([sec(pz - 0.12, pw * 0.7, 0.08, py), sec(pz, pw, 0.12, py), sec(pz + 0.14, pw * 1.12, 0.1, py - 0.02), sec(pz + 0.24, pw * 0.95, 0.055, py - 0.035)], (_x, _y, z) => mix(C.ember, C.red, (z - pz) * 3), { night: 0.1 });
      for (const o of [-1, 0, 1]) {
        const cx = px + o * pw * 0.68, cz = pz + 0.2 - Math.abs(o) * 0.02, y = py - 0.03, t: P3 = [cx, y - 0.055, cz + 0.15];
        const A: P3 = [cx - 0.04, y - 0.03, cz], B: P3 = [cx, y + 0.045, cz], D: P3 = [cx + 0.04, y - 0.03, cz];
        g.tri(A, B, t, C.bone, 0, 0.3).tri(B, D, t, C.bone, 0, 0.3).tri(D, A, t, C.bone, 0, 0.3);
      }
    });
  }
  return sk;
}

// ---- head ----------------------------------------------------------------
// stations: z, half width, top, bottom, squareness
const ST = [
  [-0.3, 0.17, 0.12, -0.16], [-0.17, 0.31, 0.33, -0.22], [0.04, 0.405, 0.455, -0.25], [0.26, 0.41, 0.45, -0.25], [0.44, 0.345, 0.335, -0.235],
  [0.58, 0.262, 0.21, -0.215], [0.71, 0.208, 0.14, -0.182], [0.83, 0.19, 0.172, -0.14], [0.91, 0.12, 0.125, -0.07],
];
const station = (z: number) => {
  let i = 1; while (i < ST.length - 1 && z > ST[i][0]) i++;
  const a = ST[i - 1], b = ST[i], k = clamp((z - a[0]) / (b[0] - a[0]));
  return a.map((x, q) => x + (b[q] - x) * k);
};
/** Point on the head surface at depth z and angle (0 = side, 90 = top), pushed out by `out`. */
const skull = (z: number, deg: number, out = 1): P3 => {
  const [, w, t, bt] = station(z), a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), mid = (t + bt) / 2 - 0.02, pw = 0.82;
  const x = Math.sign(c) * Math.abs(c) ** pw * w, y = s > 0 ? mid + s ** pw * (t - mid) : mid - Math.abs(s) ** pw * (mid - bt);
  return [x * out, mid + (y - mid) * out, z];
};

function head(): Build {
  const b = new Build(), M = 12;
  const rings = ST.map(([z]) => Array.from({ length: M }, (_, j) => skull(z, 90 + (j / M) * 360)));
  b.loft(rings, C.orange, { night: 0.1, by: (_i, j) => {
    const lane = Math.min(j, M - 1 - j);
    return (_x: number, _y: number, z: number) => lane <= 0 ? mix(C.orangeLo, C.orange, z + 0.2) : lane === 1 ? mix(C.orange, C.orangeHi, z) : lane >= 4 ? mix(C.amber, C.gold, z) : mix(C.orange, C.orangeHi, z * 0.9 + 0.2);
  } });
  for (const d of [-1, 1]) {
    const mir = (p: P3): P3 => [p[0] * d, p[1], p[2]];
    // smile: a tapered dark cut that turns up at the cheek
    const N = 9, up: P3[] = [], lo: P3[] = [];
    for (let i = 0; i <= N; i++) {
      const k = i / N, z = 0.912 - k * 0.582, deg = -14 - 14 * Math.sin(k * Math.PI * 0.9) + 26 * smooth(0.7, 1, k), h = 4 + 5.5 * Math.sin(k * Math.PI) ** 0.8;
      up.push(mir(skull(z, deg + h, 1.022))); lo.push(mir(skull(z, deg - h, 1.022)));
    }
    for (let i = 0; i < N; i++) b.quad(up[i], up[i + 1], lo[i + 1], lo[i], C.ink, 0, 0.1);
    // front half of the join across the snout tip
    const mu: P3 = [0, up[0][1] - 0.012, 0.918], ml: P3 = [0, lo[0][1] - 0.012, 0.918];
    b.quad(mu, up[0], lo[0], ml, C.ink, 0, 0.1);
    // one small fang per side
    const f0 = mir(skull(0.76, -20, 1.03)), f1 = mir(skull(0.69, -21, 1.03)), f2 = mir(skull(0.715, -38, 1.06));
    b.tri(f0, f1, f2, C.cream, 0, 0.5);
    // nostril
    const n = (z: number, a: number) => mir(skull(z, a, 1.02));
    b.tri(n(0.885, 50), n(0.83, 63), n(0.82, 39), C.red);
    // kite freckles on the cheek
    for (const [z, a, s] of [[0.17, -9, 0.042], [0.06, -19, 0.032], [0.2, -27, 0.024]] as const) {
      b.quad(n(z + s, a), n(z, a + s * 170), n(z - s, a), n(z, a - s * 230), C.orangeLo, 0.05);
    }
    // horn: curved, ringed, tapering to violet
    const hp: P3[] = [[0.17, 0.36, 0.0], [0.2, 0.48, -0.05], [0.235, 0.565, -0.14], [0.255, 0.615, -0.255], [0.255, 0.62, -0.375]];
    b.tube(hp.map(mir), [0.08, 0.066, 0.048, 0.03, 0.005], 6, (_x, y, z) => ramp([[0, C.gold], [0.4, C.bone], [0.72, 0xc79ae0], [1, C.violet]], (y - 0.37 - z * 0.5) / 0.42), { night: 0.35 });
    // kite ear, echoing the wings
    b.with(place(0.33 * d, 0.22, -0.16, d * 0.42, 1, 0, d * 0.34), () => {
      const X = (x: number) => x * d, o: P3 = [0, 0, 0], tip: P3 = [X(0.74), 0, -0.05], t: P3 = [X(0.3), 0.21, -0.02], u: P3 = [X(0.3), -0.18, -0.02], c: P3 = [X(0.3), 0.0, 0.045];
      b.tri(o, t, c, C.violet, 0, 0.4).tri(t, tip, c, C.red, 0, 0.4).tri(o, c, u, C.red, 0, 0.4).tri(u, c, tip, C.amber, 0, 0.4);
      b.tube([[X(-0.05), 0, 0.03], [X(0.3), 0, 0.055], [X(0.79), 0, -0.05]], 0.017, 5, C.woodHi).tube([[X(0.3), 0.24, -0.02], [X(0.3), 0, 0.055], [X(0.3), -0.21, -0.02]], 0.014, 5, C.wood);
    });
  }
  // kite mark on the forehead, and a small crest running down the nape
  const f = (z: number, a: number, o = 1.03) => skull(z, a, o);
  const zs = [0.1, 0.15, 0.26, 0.35, 0.44, 0.52, 0.62], half = [0, 9, 23, 17, 11, 6, 0];
  for (let i = 0; i < zs.length - 1; i++) for (const d of [-1, 1]) {
    const e = (q: number) => f(zs[q], 90 + d * half[q], 1.035), m = (q: number) => f(zs[q], 90, 1.05);
    b.quad(m(i), m(i + 1), e(i + 1), e(i), (i < 2) === d > 0 ? C.red : i < 2 ? C.violet : C.amber, 0.05, 0.5);
  }
  for (const [z, h, c] of [[-0.02, 0.2, C.violet], [-0.19, 0.17, C.amber]] as const) {
    const p = f(z, 90, 0.98), T: P3 = [0, p[1] + h, z - 0.2], F = f(z + 0.12, 90, 0.98), K: P3 = [0, p[1] - 0.14, z - 0.13];
    for (const d of [-1, 1]) { const m: P3 = [0.05 * d, p[1] + h * 0.35, z - 0.06]; b.tri(F, m, T, c, 0, 0.35).tri(T, m, K, c, 0, 0.35); }
  }
  return b;
}

/** Eye: cream almond, violet iris lit from below in teal, kite-shaped pupil and glints. */
function eye(d: number): Build {
  const b = new Build(); b.vary = 0.02;
  const N = 12, W = 0.185, H = 0.225;
  const ring = (k: number, z: number, ox = 0, oy = 0): P3[] => Array.from({ length: N }, (_, j) => {
    const a = (j / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    return [ox + c * W * k * (1 - 0.1 * s), oy + s * H * k * (s < 0 ? 0.9 : 1) + c * d * 0.02 * k, z];
  });
  b.loft([ring(1.0, -0.13), ring(1.05, 0.0)], C.orangeLo, { capA: false, capB: false });
  b.loft([ring(1.05, 0.0), ring(0.99, 0.022)], C.ink, { capA: false, capB: false });
  b.loft([ring(0.99, 0.022), ring(0.8, 0.055), ring(0.4, 0.075)], C.cream, { capA: false, night: 0.4, day: 0.15 });
  // soft upper lid
  const lid = (k: number, z: number): P3[] => Array.from({ length: 8 }, (_, j) => {
    const a = ((d > 0 ? 8 : -6) + (j / 7) * 178) * Math.PI / 180, q = k + 0.1 * Math.sin((j / 7) * Math.PI);
    return [Math.cos(a) * W * q, Math.sin(a) * H * q, z];
  });
  b.loft([lid(1.2, -0.16), lid(1.13, 0.045), lid(0.93, 0.07), lid(0.9, 0.03)], (_x, y) => mix(C.orange, C.orangeLo, y / H), { open: true });
  const ox = -d * 0.022, oy = -0.004;
  b.loft([ring(0.74, 0.066, ox, oy), ring(0.56, 0.088, ox, oy), ring(0.3, 0.098, ox, oy)], (_x, y) => ramp([[0, 0x4fe8cf], [0.35, C.teal], [0.62, 0x5a2fa8], [1, 0x2b1257]], (y + 0.15) / 0.3), { capA: false, day: 0.15, night: 0.9 });
  const di = (x: number, y: number, w: number, h: number, z: number, c: number, e: number) => b.quad([x - w, y, z], [x, y - h * 1.25, z], [x + w, y, z], [x, y + h, z], c, e, e);
  di(ox, oy + 0.005, 0.062, 0.088, 0.108, 0x170a2c, 0);
  di(ox + 0.036, oy + 0.058, 0.035, 0.042, 0.11, 0xffffff, 0.9);
  di(ox - d * 0.03, oy - 0.062, 0.018, 0.022, 0.108, 0xffffff, 0.7);
  return b;
}

// ---- kite wing: local +X outwards, +Z towards the top of the kite, billow along Y ---------------
const HINGE = 1.12, TIP = 3.05, TOPZ = 1.12, LOWZ = -1.32;
const KITE = { red: 0xd9262c, redLo: 0x9c1a2a, amber: 0xffc02a, orange: 0xff8a12, day: 0.34 };
function wing(d: number, outer: boolean): Build {
  const b = new Build(); b.vary = 0.035;
  const X = (x: number) => (x - (outer ? HINGE : 0)) * d;
  const O: P3 = [X(HINGE), 0, 0], A: P3 = [X(outer ? TIP : 0), 0, 0];
  const panel = (z: number, bands: [number, number, number][]) => {
    const B: P3 = [X(HINGE), 0, z], N = 5;
    const at = (k: number, w: number): P3 => {
      const x = O[0] + ((A[0] - O[0]) * (1 - w) + (B[0] - O[0]) * w) * k, zz = B[2] * w * k;
      return [x, -0.2 * Math.sin(Math.PI * w) * k * (1.15 - 0.25 * k), zz];
    };
    for (const [k0, k1, c] of bands) for (let i = 0; i < N; i++) {
      const w0 = i / N, w1 = (i + 1) / N, p = (_x: number, _y: number, zz: number) => mix(c, 0xffffff, 0.1 * Math.abs(zz));
      if (k0 === 0) b.tri(O, at(k1, w0), at(k1, w1), p, KITE.day, 0.4); else b.quad(at(k0, w0), at(k1, w0), at(k1, w1), at(k0, w1), p, KITE.day, 0.4);
    }
    // hem
    const hem: P3[] = []; for (let i = 0; i <= N; i++) hem.push(at(1, i / N));
    b.tube(hem, 0.02, 4, C.bone, { night: 0.5 });
  };
  if (outer) {
    panel(TOPZ, [[0, 0.36, KITE.amber], [0.36, 0.44, C.cream], [0.44, 0.88, KITE.red], [0.88, 1, KITE.redLo]]);
    panel(LOWZ, [[0, 0.36, C.violet], [0.36, 0.44, C.cream], [0.44, 0.88, KITE.amber], [0.88, 1, KITE.orange]]);
    b.tube([[X(HINGE), -0.012, 0], [X((HINGE + TIP) / 2), -0.012, 0], [X(TIP + 0.1), 0, 0]], [0.056, 0.05, 0.032], 6, (x) => mix(C.wood, C.woodHi, Math.abs(x) / 2), {});
    b.geo(new THREE.OctahedronGeometry(0.07), C.violet, place(X(TIP + 0.1), 0.02, 0), 0, 0.6);
  } else {
    panel(TOPZ, [[0, 0.36, KITE.red], [0.36, 0.44, C.cream], [0.44, 0.88, C.orangeHi], [0.88, 1, KITE.orange]]);
    panel(LOWZ, [[0, 0.36, C.orangeHi], [0.36, 0.44, C.cream], [0.44, 0.88, C.violet], [0.88, 1, C.violetLo]]);
    b.tube([[X(-0.12), 0.0, 0], [X(0.5), -0.012, 0], [X(HINGE), -0.012, 0]], [0.066, 0.06, 0.056], 6, (x) => mix(C.wood, C.woodHi, Math.abs(x)));
    b.tube([[X(HINGE), 0, LOWZ - 0.1], [X(HINGE), -0.025, 0], [X(HINGE), 0, TOPZ + 0.1]], [0.04, 0.055, 0.04], 6, (_x, _y, z) => mix(C.wood, C.woodHi, Math.abs(z)));
    // red lashing around the crossing
    b.geo(new THREE.TorusGeometry(0.085, 0.022, 4, 8), C.red, place(X(HINGE), -0.018, 0, 0.785)).geo(new THREE.TorusGeometry(0.085, 0.022, 4, 8), C.red, place(X(HINGE), -0.018, 0, -0.785));
    b.geo(new THREE.OctahedronGeometry(0.065), C.amber, place(X(HINGE), 0.02, TOPZ + 0.12), 0, 0.6);
    // tassel with a bow at the lower tip
    const z0 = LOWZ - 0.1;
    b.geo(new THREE.OctahedronGeometry(0.065), C.red, place(X(HINGE), 0.02, z0 - 0.02), 0, 0.6);
    for (const [q, c] of [[-1, C.amber], [1, C.red]] as const) {
      const x = X(HINGE);
      b.quad([x, 0.02, z0], [x + q * 0.1, 0.03, z0 - 0.2], [x + q * 0.07, 0.0, z0 - 0.46], [x + q * 0.015, 0.03, z0 - 0.24], c, 0, 0.5);
    }
  }
  return b;
}

// ---- assembly ------------------------------------------------------------
export function create(opts: { reality: Reality }) {
  const kit = new Kit();
  const group = new THREE.Group(), rig = new THREE.Group();
  group.name = 'zefim';
  group.add(rig);

  const skin = body();
  const skinMesh = kit.mesh(skin.build, { dynamic: true, angle: 14 });
  const pos = skinMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  skinMesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 0.8, -0.6), 4.2); // for raycasts
  pos.setUsage(THREE.DynamicDrawUsage);
  const local = Float32Array.from(skin.build.pos), bind = Uint16Array.from(skin.frame), out = pos.array as Float32Array;
  rig.add(skinMesh);

  const headGroup = new THREE.Group();
  headGroup.rotation.order = 'YXZ';
  headGroup.scale.setScalar(1.3);
  headGroup.add(kit.mesh(head(), { angle: 28 }));
  const eyes = [-1, 1].map((d) => {
    const m = kit.mesh(eye(d), { angle: 30 });
    m.position.set(0.3 * d, 0.13, 0.4);
    m.rotation.set(-0.12, 0.72 * d, 0, 'YXZ');
    headGroup.add(m);
    return m;
  });
  rig.add(headGroup);

  const wings = [-1, 1].map((d) => {
    const root = new THREE.Group(), tip = new THREE.Group();
    root.rotation.order = 'ZYX';
    root.position.set(0.24 * d, 0.62, 0.12);
    root.add(kit.mesh(wing(d, false), { angle: 30 }), tip);
    tip.position.x = HINGE * d;
    tip.add(kit.mesh(wing(d, true), { angle: 30 }));
    rig.add(root);
    return { d, root, tip };
  });

  // preallocated state
  const ctrl = SPINE.map((p) => new THREE.Vector3(...p));
  const c = Array.from({ length: FR }, () => new THREE.Vector3());
  const S = Array.from({ length: FR }, () => new THREE.Vector3()), U = Array.from({ length: FR }, () => new THREE.Vector3()), T = Array.from({ length: FR }, () => new THREE.Vector3());
  const look = { x: 0, y: 0 };
  let last = 0, pokeAt = -10;
  const legAt = [15, 15, 15, 15];
  legAt[0] = legAt[1] = Math.round(0.585 * (RINGS - 1)); legAt[2] = legAt[3] = Math.round(0.4 * (RINGS - 1));

  const curve = (s: number, o: THREE.Vector3) => {
    const f = s * (ctrl.length - 1), i = Math.min(ctrl.length - 2, Math.floor(f)), k = f - i;
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    const k2 = k * k, k3 = k2 * k, a = -0.5 * k3 + k2 - 0.5 * k, b = 1.5 * k3 - 2.5 * k2 + 1, d = -1.5 * k3 + 2 * k2 + 0.5 * k, e = 0.5 * k3 - 0.5 * k2;
    o.set(p0.x * a + p1.x * b + p2.x * d + p3.x * e, p0.y * a + p1.y * b + p2.y * d + p3.y * e, p0.z * a + p1.z * b + p2.z * d + p3.z * e);
  };
  const frames = (from: number, to: number) => {
    for (let i = from; i < to; i++) {
      T[i].subVectors(c[Math.min(to - 1, i + 1)], c[Math.max(from, i - 1)]).normalize();
      S[i].set(1, 0, 0).addScaledVector(T[i], -T[i].x).normalize();
      U[i].crossVectors(T[i], S[i]);
    }
  };

  function update(t: number, ctx: Ctx) {
    const dt = clamp(t - last, 0, 0.1); last = t;
    const still = ctx.still, time = still ? 0.62 : t;
    const ease = still ? 1 : 1 - Math.exp(-dt * 6);
    look.x += (clamp(ctx.pointer.x, -1, 1) - look.x) * ease;
    look.y += (clamp(ctx.pointer.y, -1, 1) - look.y) * ease;
    const beat = time * 2.7, flap = Math.sin(beat);
    const sway = still ? 2.9 : t; // still pose: tail and ribbon swung out, clear of the wing

    // happy loop: a somersault with a small hop and a faster flutter
    const k = still ? 1 : clamp((t - pokeAt) / 1.25), e = k * k * (3 - 2 * k), joy = Math.sin(Math.PI * k);
    rig.rotation.x = k < 1 ? -e * Math.PI * 2 : 0;
    rig.position.set(0, -0.95 + 0.09 * Math.sin(beat - 1.2) + joy * 0.7, 0.25);
    rig.rotation.z = 0.035 * Math.sin(time * 0.9);

    for (let i = 0; i < ctrl.length; i++) {
      const p = SPINE[i], tail = clamp((4 - i) / 4), neck = clamp((i - 6) / 4);
      ctrl[i].set(
        p[0] + tail * tail * 0.42 * Math.sin(sway * 1.5 - (4 - i) * 0.75) + neck * neck * look.x * 0.3,
        p[1] + tail * 0.16 * Math.sin(sway * 1.9 - (4 - i) * 0.8) + neck * (0.035 * Math.sin(beat - 0.6) + look.y * 0.07),
        p[2] + neck * 0.03 * Math.sin(time * 1.3));
    }
    for (let i = 0; i < RINGS; i++) curve(i / (RINGS - 1), c[i]);
    frames(0, RINGS);
    // the string leaves the tail tip and streams in a growing wave
    for (let i = 0; i < STRING; i++) {
      const q = (i + 1) / STRING, w = sway * 2.2 - q * 5.2, o = c[RINGS + i];
      o.set(c[0].x + q * 1.05 + Math.sin(w) * 0.14 * q, c[0].y + 0.95 * Math.sin(q * 2.5) + Math.sin(w * 1.1 + 1) * 0.2 * q - 0.25 * q * q, c[0].z + 0.5 * q - 0.35 * Math.sin(q * 2.2) + Math.cos(w) * 0.12 * q);
    }
    frames(RINGS, RINGS + STRING);
    for (let q = 0; q < LEGS; q++) {
      const i = RINGS + STRING + q, r = legAt[q], hind = q > 1, d = q % 2 ? 1 : -1, R = radius(r / (RINGS - 1));
      c[i].copy(c[r]).addScaledVector(S[r], d * R * 0.8).addScaledVector(U[r], -R * 0.42);
      const a = (hind ? 0.32 : -0.12) + 0.1 * Math.sin(beat - 0.8 + q * 0.7) + joy * 0.5;
      T[i].set(0, Math.sin(a), Math.cos(a)); S[i].set(1, 0, 0); U[i].set(0, Math.cos(a), -Math.sin(a));
    }
    for (let i = 0, j = 0; i < bind.length; i++, j += 3) {
      const f = bind[i], x = local[j], y = local[j + 1], z = local[j + 2], cc = c[f], s = S[f], u = U[f], w = T[f];
      out[j] = cc.x + s.x * x + u.x * y + w.x * z;
      out[j + 1] = cc.y + s.y * x + u.y * y + w.y * z;
      out[j + 2] = cc.z + s.z * x + u.z * y + w.z * z;
    }
    pos.needsUpdate = true;

    const n = c[RINGS - 1];
    headGroup.position.set(n.x, n.y + 0.06, n.z + 0.1);
    headGroup.rotation.set(0.1 - look.y * 0.32, look.x * 0.55, -look.x * 0.12 + 0.05 * Math.sin(time * 0.8));
    // blink: quick, every few seconds, sometimes double
    const cyc = time % 4.3, bl = still ? 0 : Math.max(1 - Math.abs(cyc - 3.4) / 0.09, 1 - Math.abs(cyc - 3.72) / 0.08, joy > 0.5 ? 1 : 0, 0);
    for (let i = 0; i < 2; i++) eyes[i].scale.y = 1 - 0.92 * clamp(bl);

    const lift = still ? 0.5 : 0.36 + 0.36 * flap + joy * 0.25, fold = still ? 0.02 : -0.02 + 0.3 * Math.sin(beat - 1.0);
    for (const w of wings) {
      w.root.rotation.set(-1.3 - 0.1 * Math.cos(beat), w.d * (0.1 - 0.06 * flap), w.d * lift);
      w.tip.rotation.z = w.d * fold;
    }
  }

  update(0, { pointer: { x: 0, y: 0 }, still: true });
  kit.set(opts.reality); // after the first pose: blueprint edges are found on posed vertices
  last = 0;
  return {
    group,
    update,
    setReality: (r: Reality) => kit.set(r),
    dispose: () => kit.dispose(),
    poke() { pokeAt = last; },
  };
}
