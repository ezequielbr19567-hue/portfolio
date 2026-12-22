// Caixa de ferramentas do diorama: escultura (SDF), chanfros macios, um único material com três realidades.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Reality = 'ceu' | 'vazio' | 'planta';
export type V3 = [number, number, number];
type Paint = THREE.ColorRepresentation | ((p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color) => void);
type Fx = [number, number, number, number] | ((p: THREE.Vector3, out: THREE.Vector4) => void);

const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color(), _f = new THREE.Vector4();

export const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (a: number, b: number, x: number) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let r = Math.imul(s ^ (s >>> 15), 1 | s); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}

/** Pinta uma geometria e a deixa pronta para fusão: índice + position, normal, color, aFx (x = brilho, yzw = livre por modelo). */
export function skin(geo: THREE.BufferGeometry, color: Paint, fx: Fx = [0, 0, 0, 0], m?: THREE.Matrix4): THREE.BufferGeometry {
  if (m) { geo.applyMatrix4(m); if (m.determinant() < 0) flip(geo); }
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position, nor = geo.attributes.normal, n = pos.count;
  const col = new Float32Array(n * 3), f = new Float32Array(n * 4);
  const flat = typeof color === 'function' ? null : new THREE.Color(color);
  for (let i = 0; i < n; i++) {
    _p.fromBufferAttribute(pos, i); _n.fromBufferAttribute(nor, i);
    if (flat) _c.copy(flat); else (color as (p: THREE.Vector3, n: THREE.Vector3, o: THREE.Color) => void)(_p, _n, _c);
    col.set([_c.r, _c.g, _c.b], i * 3);
    if (typeof fx === 'function') { _f.set(0, 0, 0, 0); fx(_p, _f); f.set([_f.x, _f.y, _f.z, _f.w], i * 4); } else f.set(fx, i * 4);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(pos.array), 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(nor.array), 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('aFx', new THREE.BufferAttribute(f, 4));
  const idx = geo.index ? Array.from(geo.index.array) : Array.from({ length: n }, (_, i) => i);
  out.setIndex(idx);
  geo.dispose();
  return out;
}

function flip(g: THREE.BufferGeometry) {
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  const a = g.index!.array;
  for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; }
}

export function fuse(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(list, false); if (!g) throw new Error('fusão falhou');
  list.forEach((x) => x.dispose()); return g;
}

/** Matriz a partir de posição, rotação (rad) e escala. */
export function at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), v3(sx, sy, sz));
}
/** Matriz que leva o eixo +Y à direção dada. */
export function along(p: THREE.Vector3, dir: THREE.Vector3, s = 1) {
  return new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir.clone().normalize()), v3(s, s, s));
}

/** Caixa de cantos macios com 44 triângulos: as normais das faces se interpolam sobre o chanfro. */
export function softBox(w: number, h: number, d: number, r = 0.04): THREE.BufferGeometry {
  const H = [w / 2, h / 2, d / 2]; r = Math.min(r, H[0] * 0.98, H[1] * 0.98, H[2] * 0.98);
  const P: number[] = [], N: number[] = [], I: number[] = [];
  const id = (c: number, a: number) => c * 3 + a;
  for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) {
    const s = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1];
    for (let k = 0; k < 3; k++) { P.push(s[k] * (k === a ? H[k] : H[k] - r)); N.push(k === a ? s[k] : 0); }
  }
  const A = v3(0, 0, 0), B = v3(0, 0, 0), C = v3(0, 0, 0), M = v3(0, 0, 0);
  const tri = (a: number, b: number, c: number) => {
    A.fromArray(P, a * 3); B.fromArray(P, b * 3); C.fromArray(P, c * 3); M.copy(A).add(B).add(C);
    B.sub(A); C.sub(A); if (B.cross(C).dot(M) > 0) I.push(a, b, c); else I.push(a, c, b);
  };
  const quad = (a: number, b: number, c: number, d2: number) => { tri(a, b, c); tri(a, c, d2); };
  for (let a = 0; a < 3; a++) {
    const u = 1 << ((a + 1) % 3), v = 1 << ((a + 2) % 3), w2 = 1 << a;
    for (const s of [0, w2]) quad(id(s, a), id(s | u, a), id(s | u | v, a), id(s | v, a));
    const a1 = (a + 1) % 3, a2 = (a + 2) % 3; // arestas paralelas ao eixo a
    for (const s of [0, u]) for (const q of [0, v]) quad(id(s | q, a1), id(s | q | w2, a1), id(s | q | w2, a2), id(s | q, a2));
  }
  for (let c = 0; c < 8; c++) tri(id(c, 0), id(c, 1), id(c, 2));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
  return g;
}

/** Perfil girado (lathe) com cantos já arredondados pelo próprio perfil. */
export const lathe = (pts: [number, number][], seg = 16) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y)), seg);

/** Tubo com raio variável. */
export function tube(pts: THREE.Vector3[], radius: (u: number) => number, seg: number, sides: number, closedEnds = true): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), fr = curve.computeFrenetFrames(seg, false);
  const P: number[] = [], N: number[] = [], I: number[] = [], q = v3(0, 0, 0), n = v3(0, 0, 0);
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, r = radius(u); curve.getPointAt(u, q);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      n.copy(fr.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
      P.push(q.x + n.x * r, q.y + n.y * r, q.z + n.z * r); N.push(n.x, n.y, n.z);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = a + sides, d = b + sides;
    I.push(a, b, c, b, d, c);
  }
  if (closedEnds) for (const e of [0, seg]) {
    const k = P.length / 3, T = fr.tangents[e], s = e ? 1 : -1; curve.getPointAt(e / seg, q); const r = radius(e / seg);
    P.push(q.x + T.x * s * r * 0.7, q.y + T.y * s * r * 0.7, q.z + T.z * s * r * 0.7); N.push(T.x * s, T.y * s, T.z * s);
    for (let j = 0; j < sides; j++) { const a = e * sides + j, b = e * sides + ((j + 1) % sides); e ? I.push(a, b, k) : I.push(b, a, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
  return g;
}

// ---------- escultura por campo de distância ----------
export type Sdf = (x: number, y: number, z: number) => number;
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const ell = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): Sdf => (x, y, z) => {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / rx, b / ry, c / rz);
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
export const limb = (a: V3, b: V3, ra: number, rb: number): Sdf => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp01((px * bx + py * by + pz * bz) / bb);
    return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h);
  };
};

const _g = v3(0, 0, 0);
export function gradient(f: Sdf, x: number, y: number, z: number, out = _g) {
  const e = 0.004;
  return out.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).multiplyScalar(0.5 / e);
}
/** Leva um ponto até a superfície. */
export function snap(f: Sdf, p: THREE.Vector3, lift = 0, steps = 5) {
  for (let i = 0; i < steps; i++) { const d = f(p.x, p.y, p.z), g = gradient(f, p.x, p.y, p.z), l = Math.max(g.lengthSq(), 0.05); p.addScaledVector(g, -d / l); }
  if (lift) p.addScaledVector(gradient(f, p.x, p.y, p.z).normalize(), lift);
  return p;
}

/** Surface nets: malha fluida, com normais tiradas do próprio campo. */
export function sculpt(f: Sdf, min: V3, max: V3, h: number): THREE.BufferGeometry {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1, ny = Math.ceil((max[1] - min[1]) / h) + 1, nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const V = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), I = (x: number, y: number, z: number) => x + nx * (y + ny * z);
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) V[I(x, y, z)] = f(min[0] + x * h, min[1] + y * h, min[2] + z * h);
  const P: number[] = [], N: number[] = [], T: number[] = [], q = v3(0, 0, 0);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let sx = 0, sy = 0, sz = 0, k = 0;
    for (let a = 0; a < 3; a++) for (let e = 0; e < 4; e++) {
      const o = [0, 0, 0]; o[(a + 1) % 3] = e & 1; o[(a + 2) % 3] = e >> 1;
      const o2 = [o[0], o[1], o[2]]; o2[a] = 1;
      const d0 = V[I(x + o[0], y + o[1], z + o[2])], d1 = V[I(x + o2[0], y + o2[1], z + o2[2])];
      if (d0 < 0 === d1 < 0) continue;
      const t = d0 / (d0 - d1); o[a] = t; sx += o[0]; sy += o[1]; sz += o[2]; k++;
    }
    if (!k) continue;
    q.set(min[0] + (x + sx / k) * h, min[1] + (y + sy / k) * h, min[2] + (z + sz / k) * h);
    snap(f, q, 0, 2); id[I(x, y, z)] = P.length / 3; P.push(q.x, q.y, q.z);
    const g = gradient(f, q.x, q.y, q.z).normalize(); N.push(g.x, g.y, g.z);
  }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const d0 = V[I(x, y, z)] < 0;
    if (d0 !== V[I(x + 1, y, z)] < 0) quad(I(x, y - 1, z - 1), I(x, y, z - 1), I(x, y, z), I(x, y - 1, z), d0);
    if (d0 !== V[I(x, y + 1, z)] < 0) quad(I(x - 1, y, z - 1), I(x - 1, y, z), I(x, y, z), I(x, y, z - 1), d0);
    if (d0 !== V[I(x, y, z + 1)] < 0) quad(I(x - 1, y - 1, z), I(x, y - 1, z), I(x, y, z), I(x - 1, y, z), d0);
  }
  function quad(a: number, b: number, c: number, d: number, fwd: boolean) {
    const A = id[a], B = id[b], C = id[c], D = id[d]; if (A < 0 || B < 0 || C < 0 || D < 0) return;
    fwd ? T.push(A, B, C, A, C, D) : T.push(A, C, B, A, D, C);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(T);
  return g;
}

// ---------- material único: dia, noite e planta ----------
export type Uniforms = Record<string, { value: unknown }>;
export interface MatOpts { vertexHead?: string; vertex?: string; normal?: string; fragHead?: string; frag?: string; emissive?: string; rough?: number; transparent?: boolean; night?: THREE.ColorRepresentation; rim?: number; side?: THREE.Side }
const MODE: Record<Reality, number> = { ceu: 0, vazio: 1, planta: 2 };

export class Rig {
  uniforms: Uniforms = { uMode: { value: 0 }, uTime: { value: 0 } };
  reality: Reality;
  private geos = new Set<THREE.BufferGeometry>(); private mats = new Set<THREE.Material>();
  private solids: { mesh: THREE.Mesh; mat: THREE.Material; angle: number; line?: THREE.LineSegments; vertex: MatOpts }[] = [];
  private extras: (() => void)[] = [];
  private specs = new Map<THREE.Material, MatOpts>();
  private lines = new Map<THREE.Material, THREE.LineBasicMaterial>();
  constructor(reality: Reality, uniforms: Uniforms = {}) { this.reality = reality; Object.assign(this.uniforms, uniforms); }

  material(o: MatOpts = {}): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? 0.52, metalness: 0, transparent: !!o.transparent, side: o.side ?? THREE.FrontSide, depthWrite: !o.transparent });
    const night = new THREE.Color(o.night ?? 0x6a5bd0);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms, { uNight: { value: night }, uRim: { value: o.rim ?? 1 } });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec4 aFx; varying vec4 vFx; varying vec3 vObj; uniform float uTime;\n${o.vertexHead ?? ''}`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.normal ?? ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFx = aFx; vObj = position;\n${o.vertex ?? ''}`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec4 vFx; varying vec3 vObj; uniform float uTime, uMode, uRim; uniform vec3 uNight;\n${o.fragHead ?? ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          ${o.frag ?? ''}
          vec3 paint = diffuseColor.rgb; float lum = dot(paint, vec3(.3,.59,.11));
          if (uMode > 1.5) diffuseColor.rgb = mix(vec3(.010,.050,.150), vec3(.026,.120,.310), sqrt(lum));
          else if (uMode > .5) paint.b += paint.g * .6 * (1. - paint.r), diffuseColor.rgb = mix(paint, vec3(lum), .22) * uNight * .72 + vec3(.022,.0,.055);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { float fres = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.);
            if (uMode > 1.5) { totalEmissiveRadiance += vec3(.42,.78,1.) * (smoothstep(.3,.95,fres) * .6 * uRim + vFx.x * .16);
              if (vFx.w < -.5) { float c = vObj.z * 4.; float g = abs(fract(c) - .5) / max(fwidth(c), 1e-4); totalEmissiveRadiance += vec3(.30,.62,.9) * (1. - smoothstep(.4, 1.3, g)) * .25; } }
            else if (uMode > .5) { totalEmissiveRadiance += paint * vFx.x * 1.25 + vec3(.52,.24,1.) * fres * .55 * uRim; }
            else { totalEmissiveRadiance += paint * vFx.x * .3 + (paint * .5 + vec3(.5,.42,.32) * .3) * fres * .5 * uRim; }
            ${o.emissive ?? ''} }`);
    };
    m.customProgramCacheKey = () => 'toy' + (o.vertexHead ?? '') + (o.vertex ?? '') + (o.normal ?? '') + (o.fragHead ?? '') + (o.frag ?? '') + (o.emissive ?? '');
    this.mats.add(m); this.specs.set(m, o); return m;
  }

  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, angle = 32): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat); parent.add(mesh); this.geos.add(geo);
    this.solids.push({ mesh, mat, angle, vertex: this.specs.get(mat) ?? {} }); return mesh;
  }
  own(x: { dispose(): void }) { this.extras.push(() => x.dispose()); return x; }

  set(r: Reality) {
    this.reality = r; this.uniforms.uMode.value = MODE[r];
    for (const s of this.solids) {
      if (r === 'planta' && !s.line && s.angle < 180) s.line = this.trace(s.mesh, s.mat, s.angle, s.vertex);
      if (s.line) s.line.visible = r === 'planta';
    }
  }
  /** Linhas de planta: EdgesGeometry, com aFx copiado para acompanhar a mesma deformação da malha. */
  private trace(mesh: THREE.Mesh, mat: THREE.Material, angle: number, o: MatOpts) {
    const src = mesh.geometry, eg = new THREE.EdgesGeometry(src, angle), pos = src.attributes.position, fx = src.attributes.aFx, map = new Map<string, number>();
    const key = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) => `${Math.round(a.getX(i) * 1e4)},${Math.round(a.getY(i) * 1e4)},${Math.round(a.getZ(i) * 1e4)}`;
    if (fx) {
      for (let i = 0; i < pos.count; i++) map.set(key(pos, i), i);
      const ep = eg.attributes.position, f = new Float32Array(ep.count * 4);
      for (let i = 0; i < ep.count; i++) { const k = map.get(key(ep, i)); if (k !== undefined) f.set([fx.getX(k), fx.getY(k), fx.getZ(k), fx.getW(k)], i * 4); }
      // peças esculpidas (w = -1) ficam só com contorno e curvas de nível, sem arestas soltas
      const keepP: number[] = [], keepF: number[] = [];
      for (let i = 0; i < ep.count; i += 2) if (!(f[i * 4 + 3] < -0.5 && f[i * 4 + 7] < -0.5)) for (const j of [i, i + 1]) { keepP.push(ep.getX(j), ep.getY(j), ep.getZ(j)); keepF.push(f[j * 4], f[j * 4 + 1], f[j * 4 + 2], f[j * 4 + 3]); }
      eg.setAttribute('position', new THREE.Float32BufferAttribute(keepP, 3)); eg.setAttribute('aFx', new THREE.Float32BufferAttribute(keepF, 4));
    }
    let lm = this.lines.get(mat);
    if (!lm) {
      lm = new THREE.LineBasicMaterial({ color: 0xbfe4ff, transparent: true, opacity: 0.8 });
      lm.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, this.uniforms);
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aFx; uniform float uTime;\n${o.vertexHead ?? ''}`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vertex ?? ''}`);
      };
      lm.customProgramCacheKey = () => 'toyline' + (o.vertexHead ?? '') + (o.vertex ?? '');
      this.lines.set(mat, lm); this.mats.add(lm);
    }
    const line = new THREE.LineSegments(eg, lm); line.raycast = () => {}; line.frustumCulled = mesh.frustumCulled; mesh.add(line); this.geos.add(eg); return line;
  }
  dispose() { this.geos.forEach((g) => g.dispose()); this.mats.forEach((m) => m.dispose()); this.extras.forEach((f) => f()); this.geos.clear(); this.mats.clear(); this.extras.length = 0; }
}

/** GLSL do outro universo, visto pelas frestas do Risco e da ilha. */
export const BEYOND = `float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float stars(vec2 p, float k){ vec2 g=floor(p), f=fract(p)-.5; float r=h21(g); vec2 o=vec2(fract(r*17.),fract(r*53.))-.5; return step(k,r)*smoothstep(.16,.0,length(f-o*.6)); }
      vec3 beyond(vec2 p, vec2 v){ vec2 q=p-v*.35; float a=sin(q.x*3.1+uTime*.35+sin(q.y*4.+uTime*.2))*.5+.5, b=sin(q.y*6.-q.x*2.+uTime*.27+a*2.)*.5+.5;
        vec3 c=mix(vec3(.10,.01,.30),vec3(.95,.06,.50),a*a*.85); c=mix(c,vec3(.30,.12,1.),b*.45); c+=vec3(1.,.45,.75)*pow(a*b,4.)*.9;
        c+=vec3(1.,.9,1.)*(stars((p-v*.55)*11.,.80)+stars((p-v*1.0)*17.,.84)*.7); return c; }`;
