// Ilha: diorama flutuante partido por um sorriso. Esquerda = a pessoa; direita = os jogos.
import * as THREE from 'three';
import { BEYOND, Rig, Reality, V3, at, along, clamp01, ell, fuse, lathe, rng, sculpt, skin, smin, smooth, softBox, tube, v3 } from '../shared-ilha';

type P2 = [number, number];
type Fx4 = [number, number, number, number];
const TAU = Math.PI * 2, NOFX: Fx4 = [0, 0, 0, 0];
const C = {
  grassL: '#86d14b', grassL2: '#4fae48', grassR: '#5fd08a', grassR2: '#2f9f7a', lip: '#c5ee74', soil: '#b8744a', soil2: '#94594a', rock: '#b7a5c4', rock2: '#8370a8', rockTip: '#5b4590',
  cream: '#fff1da', coral: '#ff7b5a', teal: '#27b3a6', amber: '#ffb42e', violet: '#7b4ad0', red: '#d9364a', navy: '#2f3f7a', glass: '#6fd0ee', wood: '#b9753c', wood2: '#8a5230', white: '#fffaf0', concrete: '#cfd0dc', concrete2: '#9a9bb4', dark: '#2b2148', leaf: '#4fb653', leaf2: '#a5dc58', pink: '#ff8fb0',
};

// ---------- planta baixa ----------
const outline = (a: number): P2 => { const r = 1 + 0.05 * Math.sin(3 * a + 1) + 0.035 * Math.sin(5 * a + 0.4); return [3.15 * r * Math.cos(a), 2.3 * r * Math.sin(a)]; };
const A_FRONT = 1.86, A_BACK = -1.28; // pontas do sorriso
const CRACK: P2[] = (() => {
  const a = outline(A_BACK), b = outline(A_FRONT), n = 15, out: P2[] = [], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l, r = rng(9), s0 = nx > 0 ? 1 : -1;
  for (let i = 0; i <= n; i++) { const s = i / n, e = i === 0 || i === n ? 0 : 1, off = s0 * (0.8 * 4 * s * (1 - s)) + e * (i % 2 ? 0.17 : -0.17) * (0.65 + r() * 0.6); out.push([a[0] + dx * s + nx * off, a[1] + dz * s + nz * off]); }
  return out;
})();
const MID: P2 = [0.45, 0.05];
/** Rebaixo do lábio direito perto da rachadura, na frente: deixa a curva do sorriso aparecer na vista principal. */
function dip(x: number, z: number) {
  let bd = 9, side = 0;
  for (let i = 0; i < CRACK.length - 1; i++) { const [ax, az] = CRACK[i], dx = CRACK[i + 1][0] - ax, dz = CRACK[i + 1][1] - az, t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < bd) { bd = d; side = dx * (z - az) - dz * (x - ax); } }
  return side < 0 ? 0.17 * smooth(-0.3, 0.9, z) * (1 - smooth(0.12, 0.8, bd)) : 0;
}
const hill = (x: number, z: number) => 0.06 * Math.sin(x * 1.25 + 0.8) * Math.cos(z * 1.5 - 0.3) + 0.035 * Math.sin(x * 2.7 + z * 2.1) - dip(x, z);

interface Half { side: -1 | 1; pts: P2[]; crack: boolean[]; core: P2[]; soft: number[] }
function half(side: -1 | 1): Half {
  const pts: P2[] = [], crack: boolean[] = [], n = 26, from = side < 0 ? A_FRONT : A_BACK, to = side < 0 ? A_BACK + TAU : A_FRONT;
  for (let i = 1; i < n; i++) { pts.push(outline(from + ((to - from) * i) / n)); crack.push(false); }
  const line = side < 0 ? CRACK : CRACK.slice().reverse();
  line.forEach((p) => { pts.push([p[0], p[1]]); crack.push(true); });
  const N = pts.length, soft = pts.map((_, i) => { let d = 9; for (let k = 0; k < N; k++) if (crack[k] !== crack[(k + 1) % N]) for (const e of [k, k + 1]) { const g = Math.abs(i - e); d = Math.min(d, g, N - g); } return Math.min(1, 0.1 + d * 0.2); });
  return { side, pts, crack, soft, core: side < 0 ? [[-0.35, -1.3], [-0.95, -0.2], [-1.35, 0.8]] : [[1.75, -1.5], [1.8, -0.3], [1.35, 0.85], [0.3, 1.72]] };
}
const inset = (h: Half, i: number, d: number): P2 => {
  d *= h.soft[i]; // nas pontas do sorriso a borda afina
  const n = h.pts.length, a = h.pts[(i + n - 1) % n], b = h.pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, p = h.pts[i];
  return [p[0] - ((b[1] - a[1]) / l) * d, p[1] + ((b[0] - a[0]) / l) * d];
};
const geom = (P: number[], I: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };

function grassColor(side: number) {
  const a = new THREE.Color(side < 0 ? C.grassL : C.grassR), b = new THREE.Color(side < 0 ? C.grassL2 : C.grassR2), lip = new THREE.Color(C.lip);
  return (p: THREE.Vector3, _n: THREE.Vector3, o: THREE.Color) => { const k = 0.5 + 0.5 * Math.sin(p.x * 2.3 + Math.sin(p.z * 2.9) * 1.3); o.copy(a).lerp(b, k * 0.42 + smooth(-0.05, -0.3, p.y) * 0.5); if (p.y < 0.4) o.lerp(lip, 0); };
}

/** Ponto mais próximo da espinha do gramado: evita dobras onde a borda é côncava. */
function spine(c: P2[], p: P2): P2 {
  let best: P2 = c[0], bd = 99;
  for (let i = 0; i < c.length - 1; i++) { const [ax, az] = c[i], dx = c[i + 1][0] - ax, dz = c[i + 1][1] - az, t = clamp01(((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz)), q: P2 = [ax + dx * t, az + dz * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; best = q; } }
  return best;
}

function buildGround(h: Half, parts: THREE.BufferGeometry[]) {
  const n = h.pts.length, P: number[] = [], I: number[] = [], push = (x: number, y: number, z: number) => { P.push(x, y, z); return P.length / 3 - 1; };
  // tampo + borda de glacê
  const prof: [number, number][] = [[0.2, 0], [0.09, -0.02], [0.015, -0.08], [0, -0.17], [0.05, -0.3], [0.16, -0.3]];
  const rings = [0.32, 0.55, 0.8];
  const rows: number[][] = [];
  for (const k of rings) rows.push(h.pts.map((_, i) => { const p = inset(h, i, h.crack[i] ? 0.22 : 0.2), c = spine(h.core, p), x = c[0] + (p[0] - c[0]) * k, z = c[1] + (p[1] - c[1]) * k; return push(x, hill(x, z), z); }));
  const crackIn = [0.21, 0.19, 0.07, 0.05, 0.07, 0.13]; // faixa larga para o lábio magenta
  prof.forEach(([d, y], r) => rows.push(h.pts.map((_, i) => {
    const p = inset(h, i, h.crack[i] ? crackIn[r] : d), drip = r === 4 || r === 5 ? -0.09 * Math.abs(Math.sin(i * 1.9 + h.side)) - 0.02 : 0; return push(p[0], hill(p[0], p[1]) + y + drip, p[1]);
  })));
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = rows[r][i], b = rows[r][j], d = rows[r + 1][i], e = rows[r + 1][j]; I.push(a, b, d, b, e, d); }
  const ring = rows[0].map((k) => new THREE.Vector2(P[k * 3], P[k * 3 + 2])), flat = THREE.ShapeUtils.triangulateShape(ring, []);
  for (const [a, b, c] of flat) { const A = ring[a], B = ring[b], D = ring[c], w = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x); if (w > 0) I.push(rows[0][a], rows[0][c], rows[0][b]); else I.push(rows[0][a], rows[0][b], rows[0][c]); }
  // topo liso, borda facetada (sem índice: mesmos triângulos)
  const paint = grassColor(h.side), lip = new THREE.Color(C.lip), magenta = new THREE.Color('#ff2fb4'), prox = [0, 0.1, 0.5, 0.85, 1, 1, 1, 0.6, 0.3];
  const cols: THREE.Color[] = [], fxs: Fx4[] = [], p0 = v3(0, 0, 0), up = v3(0, 1, 0);
  for (let k = 0; k < P.length / 3; k++) {
    const r = Math.floor(k / n), i = k % n, o = new THREE.Color(), edge = h.crack[i] && h.crack[(i + n - 1) % n] && h.crack[(i + 1) % n] && r >= 4 && r <= 5;
    p0.fromArray(P, k * 3); p0.y += dip(p0.x, p0.z); paint(p0, up, o);
    if (r === 4 || r === 5) o.lerp(lip, 0.55);
    if (edge) o.copy(magenta);
    cols.push(o); fxs.push([edge ? 0.6 : 0, 1, h.crack[i] ? prox[r] : 0, h.side < 0 ? -1 : -2]);
  }
  const T0: number[] = [], N0: number[] = [], A = v3(0, 0, 0), B = v3(0, 0, 0), D = v3(0, 0, 0);
  for (let t = 0; t < I.length; t += 3) {
    A.fromArray(P, I[t] * 3); B.fromArray(P, I[t + 1] * 3); D.fromArray(P, I[t + 2] * 3); T0.push(A.x, A.y, A.z, B.x, B.y, B.z, D.x, D.y, D.z);
    const face = B.sub(A).cross(D.sub(A)).normalize(); if (Math.max(I[t], I[t + 1], I[t + 2]) < n * 3) face.copy(up);
    for (let c = 0; c < 3; c++) N0.push(face.x, face.y, face.z);
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(T0, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N0, 3));
  let ci = 0, fi = 0; parts.push(skin(G, (_p, _n, o) => { o.copy(cols[I[ci++]]); }, (_p, o) => { o.set(...fxs[I[fi++]]); }));

  // rocha facetada
  const R = rng(h.side < 0 ? 31 : 57), lay: [number, number, number][] = [[-0.2, 0.965, 0], [-0.5, 0.95, 0.03], [-0.85, 0.9, 0.06], [-1.2, 0.73, 0.08], [-1.7, 0.56, 0.1], [-2.2, 0.27, 0.12], [-2.8, 0, 0]];
  const V = lay.map(([y, s, j]) => h.pts.map((_, i) => {
    const p = inset(h, i, 0.035), cr = h.crack[i], an = Math.atan2(p[1], p[0]), lobe = Math.sin(an * 5 + h.side) * h.soft[i], k = cr ? s : s * (1 + (R() - 0.5) * 2 * j + lobe * j * 1.1); return v3(MID[0] + (p[0] - MID[0]) * k, y - (y > -0.3 ? dip(p[0], p[1]) : 0) + (cr ? 0 : (R() - 0.5) * j * 2.4 - (lobe + 0.4) * j * 2.4), MID[1] + (p[1] - MID[1]) * k);
  }));
  const pal = [C.soil, C.soil2, C.rock, C.rock, C.rock2, C.rockTip].map((x) => new THREE.Color(x)), hot = new THREE.Color('#ff4fc0'), ink = new THREE.Color('#5a1fb8');
  const T: number[] = [], col: THREE.Color[] = [], gl: number[] = [], q = v3(0, 0, 0), e1 = v3(0, 0, 0);
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, k: number, cr: boolean) => {
    T.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z); const up = q.copy(b).sub(a).cross(e1.copy(d).sub(a)).normalize().y;
    const c2 = cr ? hot.clone().lerp(ink, clamp01((k + 0.3 + R() * 0.9) / 4.6)).multiplyScalar(0.82 + R() * 0.25) : pal[k].clone().lerp(pal[Math.min(5, k + 1)], R() * 0.45).multiplyScalar(0.93 + R() * 0.16 + up * 0.12);
    for (let i = 0; i < 3; i++) { col.push(c2); gl.push(cr ? 1.6 - k * 0.22 : 0); }
  };
  for (let k = 0; k < lay.length - 1; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, cr = h.crack[i] && h.crack[j], a = V[k][i], b = V[k][j], d = V[k + 1][i], e = V[k + 1][j];
    if (i % 2) { tri(a, b, d, k, cr); tri(b, e, d, k, cr); } else { tri(a, b, e, k, cr); tri(a, e, d, k, cr); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); g.computeVertexNormals(); let x = 0, w = 0;
  parts.push(skin(g, (_p, _n, o) => { o.copy(col[x++]); }, (_p, o) => { o.x = gl[w++]; }));
}

// ---------- marcenaria ----------
class Kit {
  parts: THREE.BufferGeometry[] = [];
  constructor(public base = new THREE.Matrix4()) {}
  add(g: THREE.BufferGeometry, c: Parameters<typeof skin>[1], m = new THREE.Matrix4(), fx: Parameters<typeof skin>[2] = NOFX) { this.parts.push(skin(g, c, fx, this.base.clone().multiply(m))); return this; }
  box(w: number, h: number, d: number, r: number, x: number, y: number, z: number, c: string, glow = 0, rx = 0, ry = 0, rz = 0) { return this.add(softBox(w, h, d, r), c, at(x, y, z, rx, ry, rz), [glow, 0, 0, 0]); }
  ball(r: number, x: number, y: number, z: number, c: string, glow = 0, sx = 1, sy = 1, sz = 1, a = 8, b = 6) { return this.add(new THREE.SphereGeometry(r, a, b), c, at(x, y, z, 0, 0, 0, sx, sy, sz), [glow, 0, 0, 0]); }
  pipe(p: V3[], r: number, c: string, seg = 4, sides = 6, glow = 0) { return this.add(tube(p.map((q) => v3(...q)), () => r, seg, sides), c, undefined, [glow, 0, 0, 0]); }
  /** Janela: duas folhas planas, sem custo. */
  pane(w: number, h: number, x: number, y: number, z: number, ry: number, c: string, glow: number) { return this.add(new THREE.PlaneGeometry(w, h), c, at(x, y, z, 0, ry, 0), [glow, 0, 0, 0]); }
  fuse() { return fuse(this.parts); }
}
const stand = (x: number, z: number, ry = 0, s = 1, y = 0) => at(x, hill(x, z) + y, z, 0, ry, 0, s);

function tower(): THREE.BufferGeometry {
  const k = new Kit(stand(-0.72, -1.05, 0.12)), r = rng(4), lit = ['#ffe08a', '#ffd06a', '#8fdcf2', '#6fbfe8', '#fff0b8'];
  k.box(1.14, 0.12, 1.04, 0.05, 0, 0.03, 0, C.concrete);
  let y = 0.09;
  const floors: [number, number, string][] = [[1.0, 0.9, C.coral], [0.94, 0.84, C.cream], [0.94, 0.84, C.cream], [0.86, 0.76, C.cream], [0.86, 0.76, C.cream], [0.76, 0.68, C.teal]];
  floors.forEach(([w, d, c], f) => {
    const H = f ? 0.31 : 0.4, gh = H - 0.13, yy = y;
    k.box(w - 0.07, H, d - 0.07, 0.05, 0, yy + H / 2, 0, C.navy);
    if (f) for (let s = 0; s < 4; s++) { const L = s % 2 ? d : w, n = 3, ry = (s * Math.PI) / 2, off = (s % 2 ? w : d) / 2 - 0.032; for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * (L - 0.16); k.pane((L - 0.16) / n - 0.035, gh - 0.03, Math.cos(ry) * u + Math.sin(ry) * off, yy + gh / 2 + 0.02, -Math.sin(ry) * u + Math.cos(ry) * off, ry, lit[Math.floor(r() * 5)], 0.9); } }
    k.box(w, 0.13, d, 0.055, 0, yy + H - 0.045, 0, c); y += H;
  });
  // pilares, porta, toldo, relógio, terraço
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.1, 0.42, 0.1, 0.04, sx * 0.43, 0.28, sz * 0.38, C.coral);
  k.pane(0.17, 0.26, -0.095, 0.24, 0.42, 0, '#ffe08a', 1); k.pane(0.17, 0.26, 0.095, 0.24, 0.42, 0, '#ffe08a', 1); k.pane(0.2, 0.2, 0.468, 0.26, 0, Math.PI / 2, '#8fdcf2', 0.8);
  for (let i = 0; i < 5; i++) k.box(0.105, 0.035, 0.24, 0.016, (i - 2) * 0.1, 0.41, 0.52, i % 2 ? C.white : C.red, 0, 0.35);
  k.add(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 18).rotateX(Math.PI / 2), C.amber, at(0, y + 0.1, 0.24), [0.4, 0, 0, 0]);
  k.add(new THREE.CircleGeometry(0.12, 18), C.white, at(0, y + 0.1, 0.267), [0.5, 0, 0, 0]);
  k.pane(0.018, 0.085, 0, y + 0.135, 0.274, 0, C.dark, 0); k.pane(0.062, 0.018, 0.026, y + 0.1, 0.274, 0, C.dark, 0);
  k.box(0.36, 0.26, 0.4, 0.06, 0, y + 0.08, 0.03, C.cream);
  for (const [x, z, s] of [[-0.27, 0.2, 0.09], [0.28, -0.14, 0.1], [-0.26, -0.16, 0.075], [0.27, 0.18, 0.07]]) k.ball(s, x, y + 0.06, z, C.leaf, 0, 1, 1.1, 1, 8, 5);
  k.pipe([[0.1, y + 0.2, -0.08], [0.1, y + 0.55, -0.08]], 0.014, C.concrete2, 1, 5); k.ball(0.035, 0.1, y + 0.57, -0.08, C.red, 1.2, 1, 1, 1, 6, 5);
  return k.fuse();
}

function house(): THREE.BufferGeometry {
  const k = new Kit(stand(-2.12, -0.38, 0.42, 1.08));
  k.box(1.12, 0.1, 0.96, 0.04, 0, 0.02, 0, C.concrete2);
  k.box(1.0, 0.62, 0.8, 0.05, 0, 0.36, 0, C.cream);
  // empena (triângulo) dos dois lados
  const tri = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 0.5)]);
  k.add(new THREE.ExtrudeGeometry(tri, { depth: 0.78, bevelEnabled: false }).translate(0, 0, -0.39), C.cream, at(0, 0.64, 0));
  // telhado em três fiadas sobrepostas
  const slope = 0.80;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const u = 0.115 + i * 0.235, x = s * Math.cos(slope) * u, y = 1.2 - Math.sin(slope) * u; k.box(0.3, 0.075, 1.02 + i * 0.03, 0.035, x, y, 0, ['#ff8f6a', C.coral, '#ea5f4c'][i], 0, 0, 0, -s * (slope - 0.1)); }
  k.add(tube([v3(0, 1.225, -0.53), v3(0, 1.225, 0.53)], () => 0.055, 1, 8), C.red);
  k.box(0.17, 0.42, 0.17, 0.03, 0.27, 1.2, -0.2, '#c9694f'); k.box(0.22, 0.07, 0.22, 0.03, 0.27, 1.42, -0.2, C.cream);
  for (const [x, y, s] of [[0.29, 1.58, 0.075], [0.36, 1.74, 0.1], [0.33, 1.94, 0.13]]) k.add(new THREE.SphereGeometry(s, 8, 6), C.white, at(x, y, -0.2, 0, 0, 0, 1.1, 0.9, 1), [0.15, 0, 0.25 + y * 0.25, 0]);
  // porta redonda, janelas, floreiras
  k.add(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 16).rotateX(Math.PI / 2), C.wood2, at(-0.2, 0.42, 0.4)); k.box(0.34, 0.34, 0.05, 0.015, -0.2, 0.26, 0.4, C.wood2);
  k.add(new THREE.CylinderGeometry(0.135, 0.135, 0.06, 16).rotateX(Math.PI / 2), C.teal, at(-0.2, 0.42, 0.41)); k.box(0.27, 0.34, 0.06, 0.015, -0.2, 0.25, 0.41, C.teal);
  k.ball(0.022, -0.12, 0.31, 0.45, C.amber, 0.5, 1, 1, 1, 6, 4); k.add(new THREE.CircleGeometry(0.06, 12), '#ffe08a', at(-0.2, 0.45, 0.443), [1, 0, 0, 0]);
  k.box(0.42, 0.06, 0.2, 0.025, -0.2, 0.09, 0.52, C.concrete);
  const win = (x: number, y: number, z: number, ry: number, w: number, h: number) => {
    const c = Math.cos(ry), s = Math.sin(ry), P = (u: number, o: number): [number, number] => [x + c * u + s * o, z - s * u + c * o];
    let p = P(0, 0); k.box(w + 0.08, h + 0.08, 0.05, 0.02, p[0], y, p[1], C.white, 0, 0, ry); p = P(0, 0.027); k.pane(w, h, p[0], y, p[1], ry, '#ffdf86', 1);
    p = P(0, 0.028); p = P(0, 0.034); k.pane(0.022, h, p[0], y, p[1], ry, C.white, 0); k.pane(w, 0.022, p[0], y, p[1], ry, C.white, 0);
    p = P(0, 0.06); k.box(w + 0.1, 0.07, 0.1, 0.025, p[0], y - h / 2 - 0.06, p[1], C.wood, 0, 0, ry);
    for (let i = -1; i <= 1; i++) { p = P(i * w * 0.36, 0.07); k.ball(0.042, p[0], y - h / 2 - 0.005, p[1], [C.pink, C.amber, C.red][i + 1], 0.2, 1, 1, 1, 5, 4); }
  };
  // costas: uma janela e uma trepadeira
  k.box(0.3, 0.28, 0.05, 0.02, 0.19, 0.42, -0.4, C.white); k.pane(0.23, 0.21, 0.19, 0.42, -0.427, Math.PI, '#ffdf86', 1); k.pane(0.022, 0.21, 0.19, 0.42, -0.43, Math.PI, C.white, 0); k.pane(0.23, 0.022, 0.19, 0.42, -0.43, Math.PI, C.white, 0);
  k.box(0.36, 0.05, 0.09, 0.02, 0.19, 0.25, -0.43, C.wood);
  k.pipe([[-0.36, 0.04, -0.41], [-0.22, 0.34, -0.41], [-0.3, 0.62, -0.41], [-0.08, 0.86, -0.405]], 0.014, C.wood2, 5, 4);
  [[-0.37, 0.14], [-0.24, 0.2], [-0.19, 0.33], [-0.3, 0.38], [-0.33, 0.52], [-0.21, 0.55], [-0.32, 0.67], [-0.23, 0.73], [-0.13, 0.76], [-0.16, 0.89], [-0.05, 0.86], [-0.4, 0.27], [-0.11, 0.3]].forEach(([x, y], i) => k.add(new THREE.OctahedronGeometry(1, 0), i % 3 ? C.leaf : C.leaf2, at(x, y, -0.415, 0, 0, i * 1.7, 0.085, 0.06, 0.04)));
  win(0.22, 0.42, 0.4, 0, 0.25, 0.24); win(0.5, 0.42, 0.02, Math.PI / 2, 0.3, 0.24);
  k.add(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 16).rotateX(Math.PI / 2), C.white, at(0, 0.87, 0.385)); k.add(new THREE.CircleGeometry(0.085, 14), '#ffdf86', at(0, 0.87, 0.414), [1, 0, 0, 0]);
  return k.fuse();
}

function tree(k: Kit, blob: THREE.BufferGeometry, x: number, z: number, s: number, a: string, b: string, side = 1) {
  const y = hill(x, z), A = new THREE.Color(a), B = new THREE.Color(b);
  k.add(tube([v3(0, -0.05, 0), v3(0.02, 0.16, 0.01), v3(0, 0.36, 0)], (u) => 0.06 - u * 0.022, 3, 6), C.wood2, at(x, y, z, 0, x * 3, 0, s));
  k.add(blob.clone(), (_p, n, o) => { o.copy(A).lerp(B, smooth(-0.5, 0.95, n.y + n.x * 0.25)); }, at(x, y + 0.55 * s, z, 0, x * 5, 0, s), [0, 0, 0, side]);
}

function leftProps(k: Kit, blob: THREE.BufferGeometry) {
  tree(k, blob, -1.72, -1.5, 1.12, C.leaf, C.leaf2); tree(k, blob, -2.78, 0.55, 0.78, C.leaf, C.leaf2); tree(k, blob, 0.42, -1.75, 0.72, '#3fa65a', '#8fd65a');
  // caixa de correio
  k.base = stand(-1.32, 0.72, 0.35);
  k.pipe([[0, -0.05, 0], [0, 0.36, 0]], 0.032, C.wood, 1, 6);
  k.box(0.2, 0.1, 0.32, 0.03, 0, 0.41, 0, C.red); k.add(new THREE.CylinderGeometry(0.1, 0.1, 0.32, 12).rotateX(Math.PI / 2), C.red, at(0, 0.45, 0)); k.add(new THREE.CircleGeometry(0.082, 12), '#8f1f38', at(0, 0.45, 0.162));
  k.box(0.13, 0.085, 0.03, 0.01, 0.0, 0.45, 0.175, C.white, 0.2, -0.2); k.box(0.02, 0.16, 0.03, 0.008, 0.115, 0.55, -0.04, C.amber, 0.4); k.box(0.02, 0.06, 0.09, 0.008, 0.115, 0.61, 0.0, C.amber, 0.4);
  // livros
  const book = (y: number, ry: number, w: number, d: number, h: number, c: string, x = 0, z = 0, rz = 0) => {
    const b0 = k.base; k.base = b0.clone().multiply(at(x, y, z, 0, ry, rz)); k.box(w, 0.026, d, 0.012, 0, h - 0.013, 0, c).box(w, 0.026, d, 0.012, 0, 0.013, 0, c).box(0.03, h, d, 0.014, -w / 2 + 0.012, h / 2, 0, c);
    k.add(new THREE.BoxGeometry(w - 0.05, h - 0.04, d - 0.05), C.white, at(0, h / 2, 0)); k.add(new THREE.BoxGeometry(0.036, h * 0.96, 0.04), C.amber, at(-w / 2 + 0.013, h / 2, d * 0.28)); k.base = b0;
  };
  k.base = stand(-1.95, 1.18, 0.3); book(-0.02, 0.0, 0.62, 0.46, 0.14, C.violet); book(0.12, 0.28, 0.54, 0.4, 0.11, C.teal); book(0.23, -0.12, 0.46, 0.34, 0.12, C.amber); book(0.35, 0.45, 0.36, 0.27, 0.075, C.red);
  k.add(new THREE.BoxGeometry(0.05, 0.004, 0.2), C.red, at(0.16, 0.352, 0.22)); // marcador
  // quadro de gráfico
  k.base = stand(-0.12, 0.42, 0.3, 1.05);
  for (const [a, b] of [[[-0.26, -0.03, 0.08], [-0.07, 0.86, -0.02]], [[0.26, -0.03, 0.08], [0.07, 0.86, -0.02]], [[0, -0.03, -0.26], [0, 0.82, -0.04]]] as [V3, V3][]) k.pipe([a, b], 0.02, C.wood, 1, 6);
  k.box(0.74, 0.5, 0.045, 0.022, 0, 0.5, 0.05, C.wood, 0, -0.1); k.box(0.66, 0.42, 0.03, 0.012, 0, 0.5, 0.066, C.white, 0.12, -0.1); k.box(0.5, 0.03, 0.09, 0.012, 0, 0.235, 0.12, C.wood);
  const bars: [number, string][] = [[0.09, C.teal], [0.15, C.amber], [0.12, C.coral], [0.22, C.violet], [0.29, C.red]];
  bars.forEach(([h, c], i) => k.box(0.075, h, 0.03, 0.014, -0.23 + i * 0.112, 0.325 + h / 2, 0.1 - h * 0.05, c, 0.4, -0.1));
  k.pipe([[-0.25, 0.47, 0.105], [-0.12, 0.54, 0.1], [0.0, 0.51, 0.1], [0.12, 0.61, 0.095], [0.24, 0.67, 0.09]], 0.011, C.navy, 8, 4); k.ball(0.026, 0.245, 0.672, 0.09, C.red, 0.8, 1, 1, 1, 7, 5);
  // caminho de pedras, cerca, arbustos e flores
  k.base = new THREE.Matrix4();
  for (const [x, z, s] of [[-1.93, 0.28, 0.13], [-1.72, 0.52, 0.12], [-1.62, 0.8, 0.14], [-1.4, 1.03, 0.12], [-1.28, 1.32, 0.14], [-1.08, 1.6, 0.13]]) k.ball(s, x, hill(x, z) + 0.005, z, '#e9dcc4', 0, 1.15, 0.28, 0.9, 9, 4);
  for (let i = 0; i < 5; i++) { const p = outline(2.62 + i * 0.13), x = p[0] * 0.915, z = p[1] * 0.915, q = outline(2.62 + (i + 1) * 0.13), X = q[0] * 0.915, Z = q[1] * 0.915; k.box(0.055, 0.3, 0.055, 0.02, x, hill(x, z) + 0.12, z, C.white); if (i < 4) for (const y of [0.11, 0.2]) k.pipe([[x, hill(x, z) + y, z], [X, hill(X, Z) + y, Z]], 0.017, C.white, 1, 5); }
  for (const [x, z, s] of [[-2.85, -0.75, 0.2], [-1.2, -1.85, 0.17], [-0.15, -0.35, 0.13], [-2.6, -1.0, 0.15], [-0.95, 1.95, 0.12]]) k.ball(s, x, hill(x, z) + s * 0.45, z, x < -2 ? C.leaf : '#6cc552', 0, 1.15, 0.9, 1, 8, 5);
  flowers(k, [[-2.45, 0.75], [-1.62, 1.75], [-0.35, 1.25], [-1.0, 0.25], [-0.2, 0.15], [-0.8, 1.45], [-2.2, 0.3]]);
}
function flowers(k: Kit, list: P2[]) {
  list.forEach(([x, z], i) => { const y = hill(x, z), c = [C.pink, C.amber, C.white, C.violet][i % 4]; for (let j = 0; j < 2; j++) { const X = x + j * 0.09, Z = z + (j ? 0.06 : 0), h = 0.09 + j * 0.03; k.pipe([[X, y - 0.02, Z], [X, y + h, Z]], 0.008, C.leaf, 1, 3); k.ball(0.034, X, y + h, Z, c, 0.4, 1, 0.75, 1, 5, 3); } });
}

function voxels(k: Kit) {
  const S = 0.27, r = 0.035, ox = 1.32, oz = -1.36, map = [ // altura por coluna (x) e linha (z)
    [6, 5, 0, 5, 6], [3, 0, 0, 0, 2], [2, 0, 0, 0, 2]];
  const pal = [C.teal, '#37c5cf', '#5a92f2', C.violet, '#d45fc4', '#ff6f91', C.coral], R = rng(12), y0 = hill(ox + 0.5, oz + 0.4) - 0.05;
  const put = (i: number, y: number, j: number, c: string, g = 0.12) => k.box(S * 0.985, S * 0.985, S * 0.985, r, ox + i * S, y0 + (y + 0.5) * S, oz + j * S, c, g);
  map.forEach((row, j) => row.forEach((h, i) => { for (let y = 0; y < h; y++) { if (j === 0 && (i === 1 || i === 3) && y < 2) continue; put(i, y, j, pal[Math.min(6, y + (R() > 0.8 ? 1 : 0))]); } }));
  for (let i = 1; i < 4; i++) put(i, i === 2 ? 5 : 4.98, 0, i === 2 ? C.amber : C.coral, i === 2 ? 0.9 : 0.12);
  put(5, 0, 1, C.amber); put(5, 0, 0, C.teal); put(5, 1, 0, '#37c5cf');
  // porta recuada no vão do arco: verga, degradê e pixels que escapam
  put(2, 3, 0, pal[3]); put(2, 4, 0, pal[4]);
  const dx = ox + 2 * S, pink = new THREE.Color('#ff66c8'), hot = new THREE.Color('#fff0ff');
  k.add(new THREE.PlaneGeometry(S * 3, S * 3, 6, 6), (p, _n, o) => { const g = (1 - smooth(0.05, 1.05, Math.abs(p.x - dx) / (S * 1.5))) * (1 - 0.6 * clamp01((p.y - y0) / (S * 3))); o.set('#2c0f66').lerp(pink, smooth(0, 0.65, g)).lerp(hot, smooth(0.6, 1, g)); }, at(dx, y0 + S * 1.5, oz - S * 0.3), [0.9, 0, 0, 0]);
  [[-0.14, 0.22, 0.1, 0.065], [0.13, 0.4, 0.24, 0.05], [-0.2, 0.46, 0.02, 0.04], [0.02, 0.66, 0.14, 0.055], [0.22, 0.17, 0.38, 0.045], [-0.06, 0.34, 0.34, 0.035]].forEach(([x, y, z, s], i) => k.add(new THREE.BoxGeometry(s, s, s), ['#ffe3fb', '#ff7fd0', '#c79bff'][i % 3], at(dx + x, y0 + y + 0.05, oz + z, 0, i * 0.7, i * 0.4), [1.2, 0, 0, 0]));
  // bandeira
  const fx = ox + 4 * S, fz = oz, fy = y0 + 6 * S; k.pipe([[fx, fy - 0.05, fz], [fx, fy + 0.95, fz]], 0.024, C.white, 1, 7); k.ball(0.05, fx, fy + 0.98, fz, C.amber, 0.9);
  const cloth = (s: number) => { const g = new THREE.PlaneGeometry(0.66, 0.42, 8, 3); if (s < 0) g.rotateY(Math.PI); return g.translate(0.35, 0, s * 0.004); };
  for (const s of [1, -1]) k.add(cloth(s), C.coral, at(fx, fy + 0.7, fz), (p, o) => { o.x = 0.6; o.z = clamp01((p.x - fx) / 0.68); });
  for (const s of [1, -1]) { const d = new THREE.CircleGeometry(0.14, 4).scale(0.72, 1, 1); if (s < 0) d.rotateY(Math.PI); k.add(d, C.amber, at(fx + 0.33, fy + 0.7, fz + s * 0.014), [1, 0, 0.485, 0]); }
}

function bunker() {
  const k = new Kit(), cx = 1.55, cz = 0.95, R0 = 0.95, G = grassColor(1), seg = 28, rad = 10, P: number[] = [cx, 0, cz], I: number[] = [];
  const mound = (x: number, z: number) => { const d = Math.hypot((x - cx) / 0.98, z - cz) / R0, a = Math.atan2(z - cz, x - cx); return hill(x, z) + 0.74 * (1 - smooth(0.12, 1, d + 0.03 * Math.sin(a * 3 + 1))) - 0.03 - 0.07 * smooth(0.85, 1, d); };
  const dir = v3(0.1, 0.72, 0.7).normalize(), pos = v3(cx + 0.02, 0.47, cz + 0.42), M = along(pos, dir), Mi = M.clone().invert(), q0 = v3(0, 0, 0);
  P[1] = mound(cx, cz);
  for (let r = 1; r <= rad; r++) for (let s = 0; s < seg; s++) { const a = (s / seg) * TAU, q = (r / rad) * R0 * 1.02, x = cx + Math.cos(a) * q * 0.98, z = cz + Math.sin(a) * q; q0.set(x, mound(x, z), z).applyMatrix4(Mi); if (Math.hypot(q0.x, q0.z) < 0.47) { q0.y = Math.min(q0.y, -0.36); } q0.applyMatrix4(M); P.push(q0.x, q0.y, q0.z); }
  for (let s = 0; s < seg; s++) I.push(0, 1 + ((s + 1) % seg), 1 + s);
  for (let r = 0; r < rad - 1; r++) for (let s = 0; s < seg; s++) { const a = 1 + r * seg + s, b = 1 + r * seg + ((s + 1) % seg); I.push(a, b, a + seg, b, b + seg, a + seg); }
  const top = new THREE.Color(C.lip);
  k.add(geom(P, I), (p, n, o) => { G(p, n, o); o.lerp(top, smooth(0.35, 0.8, p.y) * 0.4); }, undefined, [0, 1, 0, -2]);
  // gola de concreto inclinada para quem olha
  k.base = M;
  k.add(lathe([[0.3, -0.35], [0.5, -0.35], [0.5, 0.05], [0.47, 0.1], [0.42, 0.12], [0.36, 0.1], [0.335, 0.05], [0.33, -0.3]], 22), C.concrete);
  k.add(lathe([[0.322, 0.04], [0.312, -0.27], [0.0, -0.29]], 20).toNonIndexed(), (p, _n, o) => { const h = p.clone().applyMatrix4(Mi).y; o.set('#ffb648').lerp(new THREE.Color('#ff5a3c'), smooth(-0.32, 0.04, h)).lerp(new THREE.Color(C.dark), smooth(-0.15, 0.05, h) * 0.8); }, undefined, [2.2, 0, 0, 0]);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; k.ball(0.028, Math.cos(a) * 0.42, 0.115, Math.sin(a) * 0.42, C.amber, 0.7, 1, 0.7, 1, 6, 4); }
  for (const x of [-0.11, 0.11]) k.pipe([[x, -0.3, -0.2], [x, 0.13, -0.24]], 0.02, C.amber, 1, 5, 0.4); for (const y of [-0.16, 0.0, 0.11]) k.pipe([[-0.11, y, -0.225], [0.11, y, -0.225]], 0.018, C.amber, 1, 5, 0.4);
  // degraus, periscópio, respiro
  k.base = new THREE.Matrix4();
  [[0.05, 1.98, 0.1], [0.04, 1.82, 0.19]].forEach(([dx, z, y], i) => k.box(0.62 - i * 0.06, 0.11, 0.24, 0.035, cx + dx, hill(cx, z) + y - 0.04, z, i ? C.concrete : C.concrete2));
  k.pipe([[cx - 0.5, 0.3, cz - 0.2], [cx - 0.5, 0.92, cz - 0.2], [cx - 0.5, 1.02, cz - 0.14], [cx - 0.5, 1.03, cz + 0.02]], 0.055, C.teal, 9, 9); k.add(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 12).rotateX(Math.PI / 2), C.navy, at(cx - 0.5, 1.03, cz + 0.04)); k.add(new THREE.CircleGeometry(0.055, 12), '#9ff0ff', at(cx - 0.5, 1.03, cz + 0.077), [1.3, 0, 0, 0]);
  k.add(lathe([[0.06, -0.1], [0.06, 0.16], [0.15, 0.17], [0.15, 0.2], [0.09, 0.27], [0, 0.285]], 12), C.concrete2, at(cx + 0.42, 0.52, cz - 0.3));
  flowers(k, []); for (const [x, z, c] of [[cx - 0.62, cz + 0.35, C.pink], [cx + 0.68, cz + 0.12, C.amber], [cx - 0.15, cz - 0.35, C.white]] as [number, number, string][]) { const y = mound(x, z); k.pipe([[x, y - 0.02, z], [x, y + 0.1, z]], 0.008, C.leaf, 1, 3); k.ball(0.036, x, y + 0.1, z, c, 0.4, 1, 0.75, 1, 6, 4); }
  // tampa (dobradiça na origem)
  const l = new Kit(at(0, 0, 0.43));
  l.add(lathe([[0, -0.05], [0.3, -0.05], [0.39, -0.03], [0.41, 0.01], [0.39, 0.05], [0.3, 0.08], [0, 0.095]], 20), C.teal);
  l.add(new THREE.TorusGeometry(0.335, 0.022, 4, 18).rotateX(Math.PI / 2), C.concrete2, at(0, -0.045, 0));
  l.add(new THREE.TorusGeometry(0.15, 0.024, 5, 14).rotateX(Math.PI / 2), C.amber, at(0, -0.13, 0), [0.5, 0, 0, 0]); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; l.pipe([[Math.cos(a) * 0.15, -0.13, Math.sin(a) * 0.15], [-Math.cos(a) * 0.15, -0.13, -Math.sin(a) * 0.15]], 0.016, C.amber, 1, 5, 0.5); } l.pipe([[0, -0.03, 0], [0, -0.14, 0]], 0.035, C.concrete, 1, 8);
  l.base = new THREE.Matrix4(); l.pipe([[-0.16, 0, 0], [0.16, 0, 0]], 0.045, C.concrete2, 1, 8); l.box(0.14, 0.05, 0.16, 0.02, 0, 0.02, 0.07, C.concrete2);
  return { body: k.fuse(), lid: l.fuse(), hinge: M.clone().multiply(at(0, 0.12, -0.43)) };
}

function water(k: Kit) {
  const px = 2.42, pz = -0.18, y = hill(px, pz) + 0.012, P: number[] = [px, y, pz], I: number[] = [], n = 20;
  const shore = (a: number, s: number): P2 => [px + Math.cos(a) * 0.34 * s * (1 + 0.1 * Math.sin(3 * a)), pz + Math.sin(a) * 0.27 * s];
  for (let i = 0; i < n; i++) { const p = shore((i / n) * TAU, 1); P.push(p[0], y, p[1]); I.push(0, 1 + ((i + 1) % n), 1 + i); }
  k.add(geom(P, I), '#3fb4ee', undefined, (p, o) => { o.set(0.35, 2, 0, Math.hypot(p.x - px, p.z - pz) * 1.6); });
  for (let i = 0; i < 11; i++) { const a = 0.75 + (i / 11) * TAU * 0.88, p = shore(a, 1.08); k.ball(0.06 + (i % 3) * 0.012, p[0], y + 0.0, p[1], i % 2 ? '#e6dfe8' : '#c3b6cf', 0, 1.1, 0.8, 1, 6, 4); }
  // riacho e queda
  const e = outline(0.5), ex = e[0], ez = e[1], ox = 0.62, oz = 0.785, out = (d: number, h: number) => v3(ex + ox * d, h, ez + oz * d);
  const path = [v3(px + 0.08, y + 0.004, pz + 0.18), v3(px + 0.2, hill(px + 0.2, pz + 0.5) + 0.024, pz + 0.5), out(-0.3, hill(ex - 0.2, ez - 0.24) + 0.024), out(-0.08, hill(ex, ez) + 0.012), out(0.075, hill(ex, ez) - 0.14), out(0.11, -0.6), out(0.12, -1.2), out(0.12, -1.95)];
  const curve = new THREE.CatmullRomCurve3(path, false, 'centripetal'), S = 22, W = 4, Q: number[] = [], J: number[] = [], q = v3(0, 0, 0), al: number[] = [], ac: number[] = [];
  for (const side of [1, -1]) { const b = Q.length / 3; for (let i = 0; i <= S; i++) { const u = i / S; curve.getPointAt(u, q); const w = 0.055 + 0.135 * smooth(0.02, 0.6, u) - 0.045 * smooth(0.8, 1, u), fall = smooth(0.3, 0.45, u); for (let j = 0; j <= W; j++) { const c = (j / W) * 2 - 1, bulge = (1 - c * c) * (0.02 + 0.035 * fall) * side; Q.push(q.x + bulge * fall * ox - oz * c * w, q.y + bulge * (1 - fall), q.z + bulge * fall * oz + ox * c * w); al.push(u * 3.4); ac.push(c); } } for (let i = 0; i < S; i++) for (let j = 0; j < W; j++) { const a = b + i * (W + 1) + j, d = a + W + 1; side < 0 ? J.push(a, a + 1, d, a + 1, d + 1, d) : J.push(a, d, a + 1, a + 1, d, d + 1); } }
  let m = 0; k.add(geom(Q, J), '#3fb4ee', undefined, (_p, o) => { o.set(0.35, 3, ac[m], al[m]); m++; });
  for (const [dx, dy, dz, s] of [[0, -1.95, 0, 0.17], [0.1, -1.9, 0.16, 0.12], [-0.05, -1.92, -0.17, 0.13], [0.14, -2.0, -0.06, 0.1], [-0.08, -2.02, 0.1, 0.12]]) k.ball(s, ex + 0.08 + dx, dy, ez + 0.1 + dz, C.white, 0.35, 1.1, 0.85, 1, 7, 5);
}

function rightProps(k: Kit, blob: THREE.BufferGeometry) {
  voxels(k); k.base = new THREE.Matrix4(); water(k);
  tree(k, blob, 2.86, -0.66, 0.62, '#2fa57e', '#9be27a', 2);
  k.base = new THREE.Matrix4();
  // blocos soltos: brinquedo no chão
  for (const [x, z, s, c, ry] of [[0.62, 1.55, 0.2, C.violet, 0.5], [0.4, 1.78, 0.15, C.amber, 1.1], [1.2, -0.32, 0.18, C.coral, 0.3], [2.12, 1.62, 0.17, C.teal, 0.8]] as [number, number, number, string, number][]) k.box(s, s, s, 0.028, x, hill(x, z) + s / 2 - 0.01, z, c, 0.2, 0, ry);
  for (const [x, z, s] of [[3.0, 0.2, 0.13], [0.15, 1.35, 0.1]]) k.ball(s, x, hill(x, z) + s * 0.4, z, '#3fbf83', 0, 1.15, 0.9, 1, 8, 5);
  flowers(k, [[0.75, 0.25], [0.8, 1.98], [1.9, -0.25], [-0.15, 1.75], [2.98, 0.5]]);
}

/** Pedrinhas que ficaram para trás, com um tufo de grama. */
function crumbs(k: Kit, list: [number, number, number, number][], seed: number) {
  const r = rng(seed);
  for (const [x, y, z, s] of list) {
    const g = new THREE.IcosahedronGeometry(s, 1), p = g.attributes.position; const f = new Map<string, number>();
    for (let i = 0; i < p.count; i++) { const key = `${p.getX(i).toFixed(3)}${p.getY(i).toFixed(3)}${p.getZ(i).toFixed(3)}`; if (!f.has(key)) f.set(key, 0.82 + r() * 0.36); const w = f.get(key)!; const Y = p.getY(i) * w; p.setXYZ(i, p.getX(i) * w, Y > s * 0.35 ? s * 0.35 : Y * 1.35, p.getZ(i) * w); }
    g.computeVertexNormals(); k.add(g, (q, _n, o) => o.set(C.rock).lerp(new THREE.Color(C.rock2), smooth(y + s * 0.2, y - s, q.y)), at(x, y, z)); k.ball(s * 0.92, x, y + s * 0.34, z, z > 0 ? C.grassR : C.grassL, 0, 1, 0.32, 1, 9, 5);
  }
}

export function create(opts: { reality: Reality }) {
  const blobs = [[-0.8, -1.12, 0.85, 0.78], [-2.2, -0.45, 0.88, 0.8], [-1.78, -1.55, 0.42, 0.4], [-2.82, 0.5, 0.3, 0.28], [0.38, -1.8, 0.28, 0.26], [-1.36, 0.69, 0.2, 0.22], [-1.98, 1.15, 0.45, 0.38], [-0.16, 0.36, 0.42, 0.3], [1.85, -1.12, 1.0, 0.6], [1.52, 0.9, 1.2, 1.08], [2.12, 1.6, 0.17, 0.17], [2.82, -0.7, 0.28, 0.26], [0.52, 1.62, 0.26, 0.26], [1.18, -0.35, 0.17, 0.17]].map((b) => new THREE.Vector4(...(b as [number, number, number, number])));
  const rig = new Rig(opts.reality, { uBlob: { value: blobs }, uFlow: { value: 0 } });
  const mat = rig.material({
    rough: 0.62, night: '#8f86ea', rim: 0.7, vertexHead: 'uniform float uFlow;',
    vertex: 'if (aFx.z > 0. && aFx.y < .5) { float w = aFx.z; transformed.z += sin(uTime*3.2 - w*5.5)*.085*w; transformed.y += sin(uTime*2.3 - w*4.)*.03*w; }',
    fragHead: 'uniform vec4 uBlob[14]; uniform float uFlow;',
    frag: `if (vFx.y > .5 && vFx.y < 1.5) { float s = 1.; for (int i=0;i<14;i++) { vec2 d=(vObj.xz-uBlob[i].xy)/uBlob[i].zw; s *= 1.-.62*smoothstep(1.12,.45,length(d))*(1.-smoothstep(.1,.3,vObj.y)); } diffuseColor.rgb *= mix(vec3(.55,.62,.85), vec3(1.), s); }
      else if (vFx.y > 2.5) { float u = vFx.z*2.3 + sin(vFx.w*3.7)*.22 + sin(vFx.w*9.1+1.)*.07; float h = fract(sin((floor(u)+4.)*91.7)*437.5); float ln = smoothstep(.15,.04,abs(fract(u)-.5-(h-.5)*.55)); float s = fract(vFx.w*(.55+h*.6) - uFlow*(.8+h*.7) + h*7.); float foam = ln*smoothstep(0.,.1,s)*smoothstep(.3+h*.35,.12,s)*smoothstep(.15,.9,vFx.w);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.80,.98), smoothstep(.35,1.,abs(vFx.z))*.8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.90,.98,1.), max(foam*.9, smoothstep(2.85,3.4,vFx.w)*.75)); }
      else if (vFx.y > 1.5) { float k = sin(vFx.w*34.-uFlow*2.2); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.97,1.), smoothstep(.55,.8,k)*.75); }`,
    // noite: metade pessoal puxa para o verde-azulado, a dos jogos para o violeta; a rachadura banha a grama
    emissive: `if (uMode > .5 && uMode < 1.5) { bool grass = vFx.y > .5 && vFx.y < 1.5; float side = 0.; if (grass) side = vFx.w < -1.5 ? 1. : -1.; else if (vFx.y < .5 && abs(vFx.z) < .01 && vFx.w > .5) side = vFx.w > 1.5 ? 1. : -1.;
      if (side < -.5) diffuseColor.rgb *= vec3(.8,1.85,.95); else if (side > .5) diffuseColor.rgb *= vec3(1.55,.68,1.2);
      if (grass) totalEmissiveRadiance += vec3(.55,.02,.36) * vFx.z * vFx.z * .3; }`,
  });
  const core = rig.material({ side: THREE.DoubleSide, rim: 0, fragHead: BEYOND, frag: 'diffuseColor.rgb = vec3(.02,0.,.05);', emissive: `{ vec2 v = normalize(vViewPosition).xy; vec2 p = vec2(vObj.z*.9, vObj.y + vObj.x*.7); float e = vFx.y; if (uMode > 1.5) totalEmissiveRadiance = vec3(.05,.20,.42)*(.4+.6*e); else totalEmissiveRadiance = beyond(p, v)*1.05 + vec3(1.,.35,.75)*pow(e,3.)*1.1; }` });

  const group = new THREE.Group(), isle = new THREE.Group(), L = new THREE.Group(), R = new THREE.Group(); group.name = 'ilha'; group.add(isle); isle.add(L, R); isle.position.y = 0.25;
  // copa de árvore e nuvem saem do mesmo barro
  const f1 = [ell(0, 0, 0, 0.3, 0.28, 0.3), ell(0.17, -0.09, 0.08, 0.2, 0.18, 0.2), ell(-0.17, -0.06, 0.05, 0.21, 0.19, 0.2), ell(0.02, -0.08, -0.17, 0.2, 0.18, 0.19), ell(0.03, 0.17, 0.02, 0.2, 0.19, 0.2)];
  const faceted = (g: THREE.BufferGeometry) => { const f = g.toNonIndexed(); g.dispose(); f.computeVertexNormals(); return f; };
  const blob = faceted(sculpt((x, y, z) => { let d = 9; for (const f of f1) d = smin(d, f(x, y, z), 0.05); return d; }, [-0.6, -0.5, -0.55], [0.54, 0.54, 0.5], 0.142));
  const f2 = [ell(0, 0, 0, 0.5, 0.36, 0.38), ell(0.5, -0.08, 0.05, 0.36, 0.26, 0.3), ell(-0.5, -0.1, 0, 0.38, 0.24, 0.3), ell(0.22, 0.2, -0.02, 0.32, 0.28, 0.3), ell(-0.88, -0.1, 0.02, 0.29, 0.23, 0.26), ell(0.86, -0.1, 0, 0.29, 0.22, 0.25)];
  const cloudGeo = skin(faceted(sculpt((x, y, z) => { let d = 9; for (const f of f2) d = smin(d, f(x, y, z), 0.09); const p = -0.29 - y, k = 0.14; return -smin(-d, -p, k); }, [-1.42, -0.6, -0.68], [1.38, 0.72, 0.6], 0.21)), (_p, n, o) => { o.set('#cfdcff').lerp(new THREE.Color('#ffffff'), smooth(-0.6, 0.5, n.y)); }, [0.2, 0, 0, -1]);

  const left = new Kit(), right = new Kit();
  buildGround(half(-1), left.parts); buildGround(half(1), right.parts);
  leftProps(left, blob); rightProps(right, blob); blob.dispose();
  left.base = new THREE.Matrix4(); right.base = new THREE.Matrix4();
  crumbs(left, [[-2.95, -1.0, 0.9, 0.2], [-2.2, -1.9, -0.6, 0.15]], 3); crumbs(right, [[1.25, -2.0, 2.0, 0.2], [2.0, -2.55, 1.5, 0.12]], 8);
  rig.mesh(left.fuse(), mat, L, 22); rig.mesh(right.fuse(), mat, R, 22);

  const spot = (name: string, parent: THREE.Object3D) => { const g = new THREE.Group(); g.name = name; parent.add(g); return g; };
  const gTower = spot('tower', L), gHouse = spot('house', L), gBunker = spot('bunker', R), bk = bunker();
  rig.mesh(tower(), mat, gTower, 28); rig.mesh(house(), mat, gHouse, 28); rig.mesh(bk.body, mat, gBunker, 28);
  const hinge = new THREE.Group(); bk.hinge.decompose(hinge.position, hinge.quaternion, hinge.scale); gBunker.add(hinge);
  const lid = rig.mesh(bk.lid, mat, hinge, 28);

  // alvos de toque maiores, invisíveis (o raycast ignora material.visible); usar intersectObjects(..., true) e subir até o grupo
  const ghost = new THREE.MeshBasicMaterial({ visible: false }); rig.own(ghost);
  for (const [g, w, h, d, x, y, z] of [[gTower, 1.45, 2.7, 1.35, -0.72, 1.35, -1.05], [gHouse, 1.55, 1.9, 1.4, -2.12, 0.9, -0.38], [gBunker, 2.1, 1.35, 2.1, 1.55, 0.6, 1.05]] as [THREE.Group, number, number, number, number, number, number][]) {
    const box = new THREE.BoxGeometry(w, h, d), hit = new THREE.Mesh(box, ghost); rig.own(box); hit.name = 'hit'; hit.position.set(x, y, z); g.add(hit);
  }

  // blocos que levitam, prestes a encaixar
  const fl = new Kit(); fl.box(0.266, 0.266, 0.266, 0.035, 0, 0, 0, C.amber, 0.9); fl.box(0.2, 0.2, 0.2, 0.03, 0.42, 0.24, 0.12, '#ff6f91', 0.7, 0.3, 0.5, 0.2);
  const lift = rig.mesh(fl.fuse(), mat, R, 28);

  // miolo da rachadura: véu do outro universo, fechado (chão, pontas e fundo) e preso às duas metades + cristais
  const cn = CRACK.length, lv: [number, number, number][] = [[0, 0.95, 0.72], [-0.9, 0.82, 0.3], [-1.5, 0.59, 0], [-2.2, 0.3, 0], [-2.75, 0.08, 0]];
  const nv = lv.length * cn * 2 + cn, mid0 = lv.length * cn * 2, I: number[] = [], E: number[] = [];
  for (const [, , glow] of lv) for (let i = 0; i < cn * 2; i++) E.push(glow);
  for (let i = 0; i < cn; i++) E.push(0.15);
  const vid = (r: number, i: number, s: number) => r * cn * 2 + i * 2 + s, quad = (a: number, b: number, c: number, d: number) => I.push(a, b, c, b, d, c);
  for (let i = 0; i < cn - 1; i++) { quad(vid(0, i, 0), mid0 + i, vid(0, i + 1, 0), mid0 + i + 1); quad(mid0 + i, vid(0, i, 1), mid0 + i + 1, vid(0, i + 1, 1)); quad(vid(4, i, 0), vid(4, i, 1), vid(4, i + 1, 0), vid(4, i + 1, 1)); }
  for (const i of [0, cn - 1]) for (let r = 0; r < lv.length - 1; r++) quad(vid(r, i, 0), vid(r, i, 1), vid(r + 1, i, 0), vid(r + 1, i, 1));
  let m = 0; const veil = rig.mesh(skin(geom(new Array(nv * 3).fill(0), I), '#ff4fc0', (_p, o) => { o.set(1, E[m++], 0, 0); }), core, isle, 200);
  const cr = new Kit(), rr = rng(44); for (let i = 1; i < cn - 1; i++) { const p = CRACK[i], s = 0.045 + rr() * 0.06, g = new THREE.OctahedronGeometry(1, 0); cr.add(g, ['#ff7fd0', '#c79bff', '#ffe3fb'][i % 3], at(p[0], 0.02 + rr() * 0.42, p[1], rr() * 3, rr() * 3, rr() * 3, s, s * 1.8, s), [1.4, 0, 0, 0]); }
  const shards = rig.mesh(cr.fuse(), mat, isle, 20);

  const clouds: THREE.Mesh[] = [], spots: [number, number, number, number, number][] = [[-2.75, -1.75, 1.35, 0.92, 0.3], [2.85, -2.3, 1.15, 0.8, -0.35], [-1.5, -2.35, -1.75, 0.85, 0.2], [2.9, 1.7, -1.6, 0.5, 0.1]];
  // a nuvem da queda d'água (índice 1) anda junto com a metade direita
  spots.forEach(([x, y, z, s, ry], i) => { const c = rig.mesh(cloudGeo, mat, i === 1 ? R : group, 200); c.position.set(x, y - (i === 1 ? 0.15 : 0), z); c.rotation.y = ry; c.scale.setScalar(s); clouds.push(c); });

  const chord = new THREE.Vector2(CRACK[cn - 1][0] - CRACK[0][0], CRACK[cn - 1][1] - CRACK[0][1]).normalize(), nx = chord.y, nz = -chord.x;
  let open = 0;
  const q = v3(0, 0, 0), vp = veil.geometry.attributes.position as THREE.BufferAttribute;
  function fitVeil() {
    L.updateMatrix(); R.updateMatrix();
    lv.forEach(([y, s], r) => CRACK.forEach((p, i) => {
      const x = MID[0] + (p[0] - MID[0]) * s, z = MID[1] + (p[1] - MID[1]) * s;
      for (const k of [0, 1]) { const g = k ? 0.06 : -0.06; q.set(x + nx * g, r ? y : -0.09 - open * 0.45 - (k ? dip(x, z) : 0), z + nz * g).applyMatrix4(k ? R.matrix : L.matrix); vp.setXYZ(vid(r, i, k), q.x, q.y, q.z); }
    }));
    for (let i = 0; i < cn; i++) { const a = vid(0, i, 0), b = a + 1; vp.setXYZ(mid0 + i, (vp.getX(a) + vp.getX(b)) / 2, (vp.getY(a) + vp.getY(b)) / 2, (vp.getZ(a) + vp.getZ(b)) / 2); }
    vp.needsUpdate = true; veil.geometry.computeVertexNormals(); veil.geometry.computeBoundingSphere();
  }
  function setOpen(v: number) {
    open = clamp01(v); const d = 0.11 + open * 0.89, a = open * 0.2, py = -1.1; // gira em torno de um eixo fundo, para o casco também se afastar
    const dy = open * 0.05 + py * (1 - Math.cos(a)), sx = py * Math.sin(a);
    L.position.set(-nx * d + sx, dy, -nz * d); R.position.set(nx * d - sx, dy, nz * d); L.rotation.set(0, 0, a); R.rotation.set(0, 0, -a);
    shards.scale.y = 0.35 + open * 0.9; shards.position.y = -0.42 + open * 0.42; shards.visible = open > 0.02;
    fitVeil();
  }
  function update(t: number, ctx: { pointer: { x: number; y: number }; still: boolean }) {
    const T = ctx.still ? 1.4 : t; rig.uniforms.uTime.value = T; (rig.uniforms.uFlow as { value: number }).value = T;
    isle.position.y = 0.25 + Math.sin(T * 0.7) * 0.05; isle.rotation.z = Math.sin(T * 0.5) * 0.008;
    lid.rotation.x = -1.28 + Math.sin(T * 1.1) * 0.05;
    lift.position.set(1.32 + 0.27 * 2, 1.95 + Math.sin(T * 1.5) * 0.07, -1.36 + 0.27); lift.rotation.y = Math.sin(T * 0.6) * 0.35;
    shards.position.y = -0.42 + open * 0.42 + Math.sin(T * 1.3) * 0.03;
    for (let i = 0; i < clouds.length; i++) { const s = spots[i]; if (i !== 1) clouds[i].position.set(s[0] + Math.sin(T * 0.17 + i * 2) * 0.22, s[1] + Math.sin(T * 0.4 + i) * 0.05, s[2]); }
  }
  rig.set(opts.reality); setOpen(0); update(1.4, { pointer: { x: 0, y: 0 }, still: true });
  return {
    group, update, setOpen, setReality: (r: Reality) => rig.set(r), dispose: () => { rig.dispose(); group.removeFromParent(); },
    hotspots: [{ id: 'bunker' as const, object: gBunker as THREE.Object3D }, { id: 'tower' as const, object: gTower as THREE.Object3D }, { id: 'house' as const, object: gHouse as THREE.Object3D }],
  };
}
