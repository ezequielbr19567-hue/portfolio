// Zefim: o dragão-pipa do desenho 2D em 3D. Espaço do modelo = o desenho de perfil (cabeça em +X, lado visível em +Z).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sculpt, ell, smin, limb, snap, v3, clamp01, smooth, type Sdf, type Reality } from './shared';

type G = THREE.BufferGeometry;
type Paint = string | ((p: THREE.Vector3, out: THREE.Color) => void);
type Pointer = { x: number; y: number };
/** Jeito de estar no voo. Sem pose, é o Zefim da ilha. */
export type Pose = {
  /** 1 virado para a direita, -1 para a esquerda; 0 é de frente, no meio da virada. */
  side: number;
  /** Quanto a cabeça alcança o ponteiro além do giro discreto da ilha, de 0 a 1. */
  gaze: number;
  /** Pousado: asas baixas e corpo quieto. */
  rest: number;
  asleep: number;
  yawn: number;
  nod: number;
  /** Ritmo das asas; 1 é o da ilha. */
  flap: number;
  /** Cabeça inclinada para o ombro, de -1 a 1, como filhote curioso. */
  tilt: number;
  /** Juba estufada. */
  puff: number;
  /** Pálpebras: 1 fecha os olhos. */
  blink: number;
  /** Carinho: olhos fechados e cabeça empurrando a mão. */
  bliss: number;
  /** Abano da fita da cauda. */
  wag: number;
  /** Amassado do pouso: 1 abaixa 10%; negativo estica. */
  squash: number;
  /** Enrolado para dormir no ar: cauda por baixo do corpo e asas fechadas. */
  curl: number;
};
const ISLAND_POSE: Pose = { side: 1, gaze: 0, rest: 0, asleep: 0, yawn: 0, nod: 0, flap: 1, tilt: 0, puff: 0, blink: 0, bliss: 0, wag: 0, squash: 0, curl: 0 };

const C = {
  orange: '#f8841d', deep: '#d8620c', light: '#ffb75a', red: '#ea4330', yellow: '#ffc62b', peach: '#ffa64d',
  purple: '#7d3a94', ivory: '#fff1d6', white: '#fffaf3', lilac: '#e4d9f3', line: '#5c220c', blush: '#ff4f55', teal: '#17897f',
};
const col = (s: string) => new THREE.Color(s);
const WHITE_UV: [number, number] = [0.5, 0.975];

/** Deixa a geometria pronta para fundir: position, normal, color, uv, aGlow. */
function dress(geo: G, paint: Paint, glow = 0, uv: [number, number] | null = WHITE_UV): G {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position, n = pos.count;
  const c = new Float32Array(n * 3), p = v3(0, 0, 0), k = typeof paint === 'string' ? col(paint) : new THREE.Color();
  for (let i = 0; i < n; i++) {
    if (typeof paint !== 'string') paint(p.fromBufferAttribute(pos, i), k);
    k.toArray(c, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  geo.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
  if (uv) { const a = new Float32Array(n * 2); for (let i = 0; i < n; i++) a.set(uv, i * 2); geo.setAttribute('uv', new THREE.BufferAttribute(a, 2)); }
  if (!geo.index) geo.setIndex(Array.from({ length: n }, (_, i) => i));
  return geo;
}
function fuse(list: G[]): G {
  const g = mergeGeometries(list, false);
  if (!g) throw new Error('fusão falhou');
  list.forEach((x) => x.dispose());
  return g;
}
const ball = (r: number, x: number, y: number, z: number, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h).translate(x, y, z);
const oval = (rx: number, ry: number, rz: number, m: THREE.Matrix4, w = 14, h = 10) => new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz).applyMatrix4(m);

/** Tubo de raio variável sobre uma curva, com pontas redondas. */
function pipe(pts: THREE.Vector3[], r: (u: number) => number, seg: number, sides: number, paint: Paint, glow = 0): G {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), fr = curve.computeFrenetFrames(seg, false);
  const P: number[] = [], N: number[] = [], I: number[] = [], q = v3(0, 0, 0), n = v3(0, 0, 0);
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, q);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      n.copy(fr.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
      P.push(q.x + n.x * r(i / seg), q.y + n.y * r(i / seg), q.z + n.z * r(i / seg)); N.push(n.x, n.y, n.z);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + ((j + 1) % sides);
    I.push(a, b, a + sides, b, b + sides, a + sides);
  }
  for (const e of [0, 1]) {
    const k = P.length / 3, T = fr.tangents[e * seg], s = e ? 1 : -1, rr = r(e);
    curve.getPointAt(e, q);
    P.push(q.x + T.x * s * rr, q.y + T.y * s * rr, q.z + T.z * s * rr); N.push(T.x * s, T.y * s, T.z * s);
    for (let j = 0; j < sides; j++) { const a = e * seg * sides + j, b = e * seg * sides + ((j + 1) % sides); if (e) I.push(a, b, k); else I.push(b, a, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return dress(g, paint, glow);
}

// ---------- material de pelúcia: dia e noite ----------
function material(uMode: { value: number }, map: THREE.Texture | null, rough: number, rim: number, side: THREE.Side = THREE.FrontSide) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map, roughness: rough, metalness: 0, side });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMode = uMode;
    s.uniforms.uRim = { value: rim };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow; varying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; vObj = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec3 vObj; uniform float uMode, uRim;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 paint = diffuseColor.rgb;
        if (uMode > .5) diffuseColor.rgb = paint * vec3(.66,.52,.72);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float f = 1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), fres = f * f * sqrt(f);
          if (uMode > .5) totalEmissiveRadiance += paint * (.20 + vGlow) + vec3(.50,.32,1.) * fres * .7 * uRim;
          else totalEmissiveRadiance += paint * (.09 + min(vGlow, .5) * .8) + (paint * .6 + vec3(.20,.14,.10)) * fres * .5 * uRim;
        }`);
  };
  m.customProgramCacheKey = () => 'zefim-plush';
  return m;
}

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  // Na viagem espacial ele nasce fora da página, onde não há `document`.
  const el = typeof document === 'undefined' ? new OffscreenCanvas(w, h) : document.createElement('canvas');
  el.width = w; el.height = h;
  const ctx = el.getContext('2d') as CanvasRenderingContext2D | null;
  if (!ctx) throw new Error('sem canvas 2d');
  draw(ctx);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------- corpo em S ----------
const SPINE = ([[1.34, 1.02, 0], [1.02, 0.6, 0], [0.86, 0.04, 0], [0.4, -0.34, 0], [-0.2, -0.21, 0], [-0.78, 0.22, 0.03],
  [-1.3, 0.3, 0.17], [-1.62, -0.14, 0.35], [-1.76, -0.66, 0.52], [-2.1, -0.88, 0.68], [-2.42, -0.64, 0.78]] as const).map((p) => v3(p[0], p[1], p[2]));
const RAD = [0.26, 0.28, 0.37, 0.43, 0.37, 0.29, 0.235, 0.19, 0.145, 0.1, 0.05];
const RINGS = 48, SIDES = 18;
/** Dobras da cauda de quem dorme enrolado, da ponta para o corpo: início e fim ao longo dela, eixo e ângulo. */
const COILS = [[0.6, 0.9, -1.62, -0.14, 1.5], [0.34, 0.64, -0.5, 0.1, 2]] as const;

function spine() {
  const curve = new THREE.CatmullRomCurve3(SPINE, false, 'centripetal');
  const radius = (t: number) => { const f = t * (RAD.length - 1), i = Math.min(RAD.length - 2, Math.floor(f)); return THREE.MathUtils.lerp(RAD[i], RAD[i + 1], f - i); };
  const at = (t: number) => {
    const c = curve.getPoint(t), T = curve.getTangent(t).normalize();
    const S = v3(0, 0, 1).addScaledVector(T, -T.z).normalize(), U = v3(0, 0, 0).crossVectors(T, S);
    return { c, T, S, U, r: radius(t) };
  };
  const len: number[] = [0];
  for (let i = 1; i <= RINGS; i++) len.push(len[i - 1] + curve.getPoint(i / RINGS).distanceTo(curve.getPoint((i - 1) / RINGS)));
  return { at, radius, len, total: len[RINGS] };
}
type Spine = ReturnType<typeof spine>;

function bodyTexture(sp: Spine) {
  return canvas(1024, 256, (c) => {
    const H = 256, span = 230.4, y = (frac: number) => H - frac * span;
    const g = c.createLinearGradient(0, y(0), 0, y(1));
    g.addColorStop(0, C.deep); g.addColorStop(0.2, '#ee7614'); g.addColorStop(0.38, C.orange); g.addColorStop(0.62, C.orange); g.addColorStop(0.8, '#ee7614'); g.addColorStop(1, C.deep);
    c.fillStyle = g; c.fillRect(0, 0, 1024, H);
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 1024, 16);
    // losangos nas costas, menores conforme o corpo afina
    c.fillStyle = C.light; c.strokeStyle = C.light; c.lineJoin = 'round'; c.lineWidth = 5;
    for (let s = 0.55; s < sp.total - 0.12;) {
      let i = 1; while (i < RINGS && sp.len[i] < s) i++;
      const t = (i - 1 + (s - sp.len[i - 1]) / (sp.len[i] - sp.len[i - 1])) / RINGS, r = sp.radius(t);
      const x = (s / sp.total) * 1024, w = (r * 0.36 / sp.total) * 1024;
      for (const side of [0.66, 0.34]) {
        c.beginPath(); c.moveTo(x - w, y(side)); c.lineTo(x, y(side + 0.048)); c.lineTo(x + w, y(side)); c.lineTo(x, y(side - 0.048)); c.closePath(); c.fill(); c.stroke();
      }
      s += r * 0.9 + 0.02;
    }
  });
}

/** Corpo, patinhas e espinhos numa malha só; aS = posição ao longo da cauda, para a ondulação. */
function bodyGeometry(sp: Spine): { geo: G; aS: Float32Array } {
  const P: number[] = [], N: number[] = [], UV: number[] = [], I: number[] = [], S: number[] = [];
  const rings: { c: THREE.Vector3; T: THREE.Vector3; S: THREE.Vector3; U: THREE.Vector3; r: number; s: number; tilt: number }[] = [];
  for (let i = 0; i <= RINGS; i++) rings.push({ ...sp.at(i / RINGS), s: sp.len[i] / sp.total, tilt: 0 });
  const end = rings[RINGS];
  for (const a of [0.45, 0.95, 1.4]) rings.push({ ...end, c: end.c.clone().addScaledVector(end.T, Math.sin(a) * end.r), r: end.r * Math.cos(a), tilt: a });
  const n = v3(0, 0, 0);
  for (const g of rings) for (let j = 0; j <= SIDES; j++) {
    const a = (j / SIDES) * Math.PI * 2 - Math.PI;
    n.copy(g.U).multiplyScalar(Math.cos(a)).addScaledVector(g.S, Math.sin(a));
    P.push(g.c.x + n.x * g.r, g.c.y + n.y * g.r, g.c.z + n.z * g.r);
    n.multiplyScalar(Math.cos(g.tilt)).addScaledVector(g.T, Math.sin(g.tilt));
    N.push(n.x, n.y, n.z);
    UV.push(g.s, (j / SIDES) * 0.9); S.push(g.s);
  }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < SIDES; j++) {
    const a = i * (SIDES + 1) + j, b = a + 1, c = a + SIDES + 1, d = c + 1;
    I.push(a, c, b, b, c, d);
  }
  const tube = new THREE.BufferGeometry();
  tube.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  tube.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  tube.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  tube.setIndex(I);
  dress(tube, '#ffffff', 0, null);

  const parts: G[] = [tube];
  const add = (g: G, s: number) => { parts.push(g); for (let i = 0; i < g.attributes.position.count; i++) S.push(s); };

  // espinhos vermelhos arredondados, inclinados para trás
  const prof = [[0.001, -0.3], [0.5, -0.05], [0.47, 0.25], [0.3, 0.62], [0.13, 0.92], [0.001, 1]].map(([x, y]) => new THREE.Vector2(x, y));
  for (let k = 0; k < 10; k++) {
    const t = 0.43 + k * 0.057, f = sp.at(t), h = 0.12 + f.r * 0.72;
    const dir = f.U.clone().addScaledVector(f.T, 0.4).normalize(), x = v3(0, 0, 0).crossVectors(dir, f.S).normalize();
    const m = new THREE.Matrix4().makeBasis(x, dir, v3(0, 0, 0).crossVectors(x, dir)).setPosition(f.c.clone().addScaledVector(f.U, f.r * 0.9));
    const g = new THREE.LatheGeometry(prof, 6).scale(h * 0.85, h, h * 0.42), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const y = Math.max(0, a.getY(i)); a.setX(i, a.getX(i) - (y * y * 0.3) / h); }
    g.computeVertexNormals(); g.applyMatrix4(m);
    let i = 1; while (i < RINGS && i / RINGS < t) i++;
    add(dress(g, C.red, 0.08), sp.len[i] / sp.total);
  }

  // patinhas curtas
  const paw: Sdf = (() => { const a = limb([-0.02, 0.14, 0], [0.04, -0.17, 0], 0.17, 0.12), b = ell(0.09, -0.22, 0, 0.19, 0.12, 0.155); return (x, y, z) => smin(a(x, y, z), b(x, y, z), 0.09); })();
  const base = dress(sculpt(paw, [-0.3, -0.46, -0.28], [0.42, 0.42, 0.28], 0.07), C.orange);
  const toes = [-0.075, 0, 0.075].map((z) => dress(ball(0.047, 0.25 - Math.abs(z) * 0.35, -0.245, z, 6, 4), C.ivory, 0.05));
  const whole = fuse([base, ...toes]);
  for (const [x, y, z, s, rz] of [[0.78, -0.4, 0.27, 1.02, 0.75], [0.86, -0.36, -0.25, 1, 0.95], [-0.42, -0.3, 0.27, 1.08, -0.95], [-0.32, -0.32, -0.25, 1, -0.8]]) {
    add(whole.clone().applyMatrix4(new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-z * 0.5, 0, rz)), v3(s, s, s))), 0.2);
  }
  whole.dispose();
  return { geo: fuse(parts), aS: Float32Array.from(S) };
}

// ---------- cabeça ----------
const EYE_Y = 0.13;
function headSdf(): Sdf {
  const skull = ell(-0.02, 0.07, 0, 0.55, 0.52, 0.57), muzzle = ell(0.4, -0.15, 0, 0.36, 0.23, 0.3), nose = ell(0.64, -0.09, 0, 0.2, 0.17, 0.235);
  const cl = ell(0.16, -0.14, 0.25, 0.25, 0.22, 0.24), cr = ell(0.16, -0.14, -0.25, 0.25, 0.22, 0.24);
  return (x, y, z) => smin(smin(smin(skull(x, y, z), muzzle(x, y, z), 0.16), nose(x, y, z), 0.1), Math.min(cl(x, y, z), cr(x, y, z)), 0.12);
}
function eyeFrame(f: Sdf, side: number) {
  const n = v3(0.9, 0.08, 0.45 * side).normalize(), p = snap(f, v3(0.47, EYE_Y, 0.262 * side), -0.012);
  const x = v3(0, 1, 0).cross(n).normalize(), y = v3(0, 0, 0).crossVectors(n, x);
  return { m: new THREE.Matrix4().makeBasis(x, y, n).setPosition(p) };
}
const arc = (m: THREE.Matrix4, rx: number, ry: number, z: number, a0: number, a1: number, dy = 0) =>
  Array.from({ length: 7 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 6; return v3(Math.cos(a) * rx, Math.sin(a) * ry + dy, z).applyMatrix4(m); });

function headGeometry(f: Sdf): G {
  const skinG = sculpt(f, [-0.66, -0.56, -0.68], [0.94, 0.68, 0.68], 0.08);
  const orange = col(C.orange), deep = col('#e66a10'), light = col('#ff9a2e'), blush = col(C.blush);
  const cheeks = [1, -1].map((s) => snap(f, v3(0.36, -0.13, 0.43 * s)));
  const parts: G[] = [dress(skinG, (p, o) => {
    o.copy(orange).lerp(deep, smooth(-0.22, -0.42, p.y)).lerp(light, smooth(0.45, 0.75, p.x) * smooth(-0.04, 0.09, p.y));
    const d = Math.min(p.distanceTo(cheeks[0]), p.distanceTo(cheeks[1]));
    o.lerp(blush, (1 - smooth(0.06, 0.16, d)) * 0.85);
  })];
  // sorriso
  const mouth = ([[0.45, -0.15, 0.37], [0.54, -0.23, 0.32], [0.66, -0.265, 0.25], [0.77, -0.25, 0.15], [0.84, -0.235, 0]] as const).map((p) => v3(p[0], p[1], p[2]));
  const full = [...mouth, ...mouth.slice(0, -1).reverse().map((p) => v3(p.x, p.y, -p.z))].map((p) => snap(f, p, 0.012));
  const curve = new THREE.CatmullRomCurve3(full, false, 'centripetal');
  const smile = curve.getPoints(28).map((p) => snap(f, p, 0.012));
  parts.push(pipe(smile, (u) => 0.009 + 0.008 * Math.sin(Math.PI * u), 24, 5, C.line));
  for (const s of [1, -1]) {
    // narinas
    parts.push(dress(oval(0.028, 0.036, 0.028, new THREE.Matrix4().setPosition(snap(f, v3(0.87, 0.0, 0.09 * s), -0.004)), 8, 6), '#a03c08'));
    // sobrancelha
    const e = eyeFrame(f, s);
    const brow = arc(e.m, 0.13, 0.08, 0, 0.5, Math.PI - 0.5, 0.245).map((p) => snap(f, p, 0.015));
    parts.push(pipe(brow, (u) => 0.012 + 0.016 * Math.sin(Math.PI * u), 10, 5, '#c4520a'));
    // orelha em folha, miolo vermelho
    const dir = v3(-0.5, 0.34, 0.8 * s).normalize(), front = v3(1, 0.1, 0.25 * s);
    front.addScaledVector(dir, -front.dot(dir)).normalize();
    const side = v3(0, 0, 0).crossVectors(dir, front);
    const ear = (w: number, len: number, th: number, push: number, paint: string) => {
      const g = new THREE.SphereGeometry(1, 8, 7);
      const a = g.attributes.position;
      for (let i = 0; i < a.count; i++) { const k = 1 - Math.max(0, a.getY(i)) * 0.7; a.setXYZ(i, a.getX(i) * w * k, a.getY(i) * len, a.getZ(i) * th * k); }
      g.computeVertexNormals();
      g.applyMatrix4(new THREE.Matrix4().makeBasis(side, dir, front).setPosition(v3(-0.19, 0.08, 0.46 * s).addScaledVector(dir, 0.2).addScaledVector(front, push)));
      parts.push(dress(g, paint));
    };
    ear(0.175, 0.33, 0.075, 0, C.orange);
    ear(0.115, 0.25, 0.05, 0.045, C.red);
    // chifre de marfim curvado para trás
    const horn = ([[0.0, 0.42, 0.2], [-0.05, 0.68, 0.27], [-0.18, 0.9, 0.33], [-0.4, 1.07, 0.37], [-0.66, 1.14, 0.38]] as const).map(([x, y, z]) => v3(x, y, z * s));
    const ivory = col(C.ivory), amber = col('#f7a04a');
    parts.push(pipe(horn, (u) => 0.125 * Math.pow(1 - u, 0.8) + 0.01, 14, 9, (p, o) => o.copy(amber).lerp(ivory, smooth(0.52, 0.76, p.y)), 0.04));
  }
  return fuse(parts);
}

/** Olho inteiro pintado numa textura: nada salta da silhueta e a íris pode acompanhar o ponteiro. */
function eyeTexture() {
  return canvas(256, 256, (c) => {
    const blob = (x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 256);
    const iris = c.createLinearGradient(0, 30, 0, 236);
    iris.addColorStop(0, '#3a1003'); iris.addColorStop(0.45, '#7a2c08'); iris.addColorStop(0.75, '#d8701a'); iris.addColorStop(1, '#ffb545');
    blob(128, 132, 108, 112, '#3a1204'); blob(128, 132, 101, 105, iris);
    blob(128, 126, 64, 72, '#150502');
    blob(164, 82, 35, 38, '#ffffff'); blob(88, 184, 17, 18, '#ffffff');
  });
}
const EYE = { rx: 0.172, ry: 0.212, rz: 0.075 };
function eyesGeometry(f: Sdf): G {
  const lashes = [1, -1].map((s) => pipe(arc(eyeFrame(f, s).m, 0.178, 0.218, 0.012, 0.1, Math.PI - 0.1), (u) => 0.008 + 0.016 * Math.sin(Math.PI * u), 14, 5, C.line));
  return fuse([...lashes, ...[1, -1].map((s) => {
    const g = new THREE.SphereGeometry(1, 22, 7, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), a = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < a.count; i++) uv.setXY(i, 0.5 + a.getX(i) * 0.6 - 0.045 * s, 0.5 + a.getY(i) * 0.6);
    return dress(g.scale(EYE.rx, EYE.ry, EYE.rz).applyMatrix4(eyeFrame(f, s).m), '#ffffff', 0.25, null);
  })]).translate(0, -EYE_Y, 0);
}
function lidGeometry(f: Sdf): G {
  return fuse([1, -1].map((s) => pipe(arc(eyeFrame(f, s).m, 0.135, 0.1, 0.035, 0.15, Math.PI - 0.15, -0.04), (u) => 0.012 + 0.02 * Math.sin(Math.PI * u), 14, 6, C.line)));
}

// ---------- juba de nuvem ----------
const MANE = v3(1.04, 0.74, 0);
function maneGeometry(): G {
  const e1 = v3(-0.8, 0.6, 0), e2 = v3(0, 0, 1), axis = v3(0.6, 0.8, 0);
  const puffs: [THREE.Vector3, number][] = [];
  const ring = (count: number, R: number, push: number, r: number, phase: number) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + phase) / count) * Math.PI * 2, low = (1 - Math.cos(a)) / 2;
      const c = e1.clone().multiplyScalar(Math.cos(a) * R).addScaledVector(e2, Math.sin(a) * R).addScaledVector(axis, push);
      puffs.push([c, r * (0.86 + 0.3 * low + (i % 2) * 0.09)]);
    }
  };
  ring(10, 0.53, 0.0, 0.215, 0);
  ring(8, 0.37, -0.19, 0.21, 0.5);
  for (const [x, y, z, r] of [[-0.56, 0.42, 0.2, 0.25], [-0.58, 0.4, -0.22, 0.24], [-0.36, 0.0, 0.42, 0.22], [0.36, -0.42, 0.16, 0.24], [0.1, -0.52, -0.02, 0.22], [0.4, -0.38, -0.2, 0.22]]) puffs.push([v3(x, y, z), r]);
  const balls = puffs.map(([c, r]) => ell(c.x, c.y, c.z, r, r, r));
  const f: Sdf = (x, y, z) => { let d = balls[0](x, y, z); for (let i = 1; i < balls.length; i++) d = smin(d, balls[i](x, y, z), 0.028); return d; };
  const white = col(C.white), lilac = col(C.lilac);
  return dress(sculpt(f, [-0.88, -0.92, -0.92], [0.8, 0.8, 0.92], 0.09), (p, o) => o.copy(lilac).lerp(white, smooth(-0.55, 0.05, p.y)), 0.07);
}

// ---------- asas de pipa (coordenadas do próprio desenho 2D) ----------
const BOX = { x: 20, y: 40, w: 580, h: 370 };
const wx = (px: number) => (px - 566) / 232, wy = (py: number) => (372 - py) / 232;
const wuv = (px: number, py: number): [number, number] => [(px - BOX.x) / BOX.w, 1 - (py - BOX.y) / BOX.h];
type P2 = [number, number];
// bordo de ataque e recortes: [ponto de controle, fim]
const LEAD: [P2, P2][] = [[[565, 270], [515, 200]], [[440, 95], [330, 70]], [[200, 48], [46, 108]]];
const TRAIL: [P2, P2][] = [[[14, 180], [52, 242]], [[78, 278], [118, 262]], [[82, 322], [140, 356]], [[196, 382], [240, 326]], [[268, 380], [346, 352]], [[372, 410], [430, 372]], [[505, 398], [566, 372]]];
const HOLES: P2[][] = [[[224, 141], [318, 116], [446, 208]], [[283, 255], [346, 228], [456, 284]]];
const FRAMES: P2[][] = [[[180, 144], [320, 98], [484, 233]], [[246, 263], [346, 211], [501, 298]]];

function wingTexture() {
  return canvas(BOX.w, BOX.h, (c) => {
    c.translate(-BOX.x, -BOX.y);
    const fill = (color: string, path: () => void) => { c.fillStyle = color; c.beginPath(); path(); c.closePath(); c.fill(); };
    const all = () => c.rect(BOX.x, BOX.y, BOX.w, BOX.h);
    fill(C.yellow, all);
    const lower = () => { c.moveTo(0, 248); c.bezierCurveTo(230, 168, 420, 225, 580, 372); c.lineTo(600, 430); c.lineTo(0, 430); };
    fill(C.peach, lower);
    // faixas da ponta: roxo por fora, vermelho por dentro
    fill(C.red, () => { c.moveTo(0, 0); c.lineTo(175, 0); c.quadraticCurveTo(125, 130, 190, 222); c.quadraticCurveTo(205, 300, 268, 350); c.lineTo(260, 430); c.lineTo(0, 430); });
    fill(C.purple, () => { c.moveTo(0, 0); c.lineTo(100, 0); c.quadraticCurveTo(45, 140, 100, 232); c.quadraticCurveTo(105, 320, 190, 372); c.lineTo(190, 430); c.lineTo(0, 430); });
    c.strokeStyle = C.purple; c.lineWidth = 30; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(190, 372);
    for (const [q, e] of TRAIL.slice(3)) c.quadraticCurveTo(q[0], q[1], e[0], e[1]);
    c.stroke();
    c.strokeStyle = '#8a3b10'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(0, 248); c.bezierCurveTo(230, 168, 420, 225, 580, 372); c.stroke();
    c.beginPath(); c.moveTo(64, 172); c.bezierCurveTo(240, 108, 440, 180, 540, 300); c.stroke();
    for (const t of FRAMES) fill(C.purple, () => { c.moveTo(t[0][0], t[0][1]); c.lineTo(t[1][0], t[1][1]); c.lineTo(t[2][0], t[2][1]); });
    c.fillStyle = '#ffffff'; c.fillRect(BOX.x, BOX.y + BOX.h - 24, 24, 24);
  });
}

const billow = (x: number, y: number) => 0.17 * Math.sin(Math.PI * clamp01(-x / 2.45)) - 0.05 * y * y;
const w3 = (p: P2, lift = 0) => v3(wx(p[0]), wy(p[1]), billow(wx(p[0]), wy(p[1])) + lift);

function wingGeometry(): G {
  const sample = (from: P2, list: [P2, P2][], n: number) => {
    const out: THREE.Vector2[] = [];
    let a = from;
    for (const [q, e] of list) {
      for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; out.push(new THREE.Vector2(u * u * a[0] + 2 * u * t * q[0] + t * t * e[0], u * u * a[1] + 2 * u * t * q[1] + t * t * e[1])); }
      a = e;
    }
    return out;
  };
  const root: P2 = [566, 372];
  const lead = sample(root, LEAD, 7), trail = sample([46, 108], TRAIL, 6);
  const outline = [...lead, ...trail];
  const holes = HOLES.map((h) => h.map((p) => new THREE.Vector2(...p)));
  if (THREE.ShapeUtils.isClockWise(outline)) holes.forEach((h) => { if (THREE.ShapeUtils.isClockWise(h)) h.reverse(); });
  else { outline.reverse(); holes.forEach((h) => { if (!THREE.ShapeUtils.isClockWise(h)) h.reverse(); }); }
  let tris = THREE.ShapeUtils.triangulateShape(outline, holes);
  const pts = [outline, ...holes].flat();
  for (let level = 0; level < 2; level++) {
    const mids = new Map<string, number>(), next: number[][] = [];
    const mid = (a: number, b: number) => {
      const k = a < b ? `${a},${b}` : `${b},${a}`;
      let m = mids.get(k);
      if (m === undefined) { m = pts.length; pts.push(pts[a].clone().add(pts[b]).multiplyScalar(0.5)); mids.set(k, m); }
      return m;
    };
    for (const [a, b, c] of tris) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]); }
    tris = next;
  }
  const P: number[] = [], UV: number[] = [];
  for (const p of pts) { P.push(...w3([p.x, p.y]).toArray()); UV.push(...wuv(p.x, p.y)); }
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  sheet.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  sheet.setIndex(tris.flat());
  sheet.computeVertexNormals();
  dress(sheet, '#ffffff', 0.5, null);

  const patch: P2 = [BOX.x + 10, BOX.y + BOX.h - 10], white = wuv(...patch);
  const tube = (g: G) => { const a = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) a.setXY(i, white[0], white[1]); return g; };
  const parts: G[] = [sheet];
  const line = (list: THREE.Vector2[]) => list.map((p) => w3([p.x, p.y]));
  // costura grossa no bordo de ataque, com o cachinho na ponta
  const curl = ([[46, 108], [28, 116], [18, 134], [24, 154], [42, 160], [54, 148], [46, 136]] as P2[]).map((p) => w3(p));
  parts.push(tube(pipe([w3(root), ...line(lead)], (u) => 0.05 * (1 - u) + 0.02, 22, 5, '#b04a0a')));
  parts.push(tube(pipe(curl, () => 0.02, 14, 5, '#b04a0a')));
  parts.push(tube(pipe([w3([46, 108]), ...line(trail)], () => 0.022, 38, 4, C.purple, 0.3)));
  for (const h of HOLES) h.forEach((a, i) => parts.push(tube(pipe([w3(a), w3([(a[0] + h[(i + 1) % 3][0]) / 2, (a[1] + h[(i + 1) % 3][1]) / 2]), w3(h[(i + 1) % 3])], () => 0.019, 3, 4, C.purple, 0.3))));
  // braço acolchoado, com a garrinha
  parts.push(tube(pipe(([[584, 414], [564, 325], [549, 262], [517, 205], [470, 150]] as P2[]).map((p) => w3(p, 0.01)), (u) => 0.105 * (1 - u) + 0.024, 14, 8, C.orange)));
  return fuse(parts);
}

// ---------- fita, linha e pipinhas ----------
const RIB = 18, STR = 8;
function streamers() {
  const P: number[] = [], Cc: number[] = [], I: number[] = [], N: number[] = [];
  const vert = (c: THREE.Color) => { P.push(0, 0, 0); N.push(0, 0, 1); Cc.push(c.r, c.g, c.b); return P.length / 3 - 1; };
  const strip = (n: number, color: string) => {
    const first = P.length / 3, c = col(color);
    for (let i = 0; i <= n; i++) { vert(c); vert(c); }
    for (let i = 0; i < n; i++) { const a = first + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    return first;
  };
  const rib = strip(RIB, C.red), str = strip(STR, C.line);
  const kite = (a: string, b: string) => {
    const first = P.length / 3;
    for (const h of [col(a), col(b)]) for (let i = 0; i < 4; i++) vert(h); // cima, lado, baixo, centro
    for (const [o, flip] of [[0, false], [4, true]] as const) {
      const [t, s, d, m] = [0, 1, 2, 3].map((i) => first + o + i);
      if (flip) I.push(t, s, m, m, s, d); else I.push(t, m, s, m, d, s);
    }
    return first;
  };
  const kites = [kite(C.yellow, C.peach), kite(C.ivory, C.teal)];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((P.length / 3) * 2).fill(0.975), 2));
  geo.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(P.length / 3).fill(0.62), 1));
  geo.setIndex(I);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  pos.setUsage(THREE.DynamicDrawUsage);
  const p = v3(0, 0, 0), q = v3(0, 0, 0);
  const update = (tip: THREE.Vector3, t: number, side: number, wag: number, beat: number) => {
    const wide = 1 + wag * 1.3, ribbon = (u: number, o: THREE.Vector3) => o.set(tip.x - u * 0.72, tip.y - u * 0.36 + Math.sin(u * 8.5 - beat * 5) * 0.12 * u * wide, tip.z + u * 0.12 * side + Math.cos(u * 7 - beat * 4) * 0.07 * u * wide);
    for (let i = 0; i <= RIB; i++) {
      const u = i / RIB, w = 0.1 - 0.02 * u;
      ribbon(u, p); ribbon(u + 0.02, q).sub(p).normalize();
      const nx = -q.y * w, ny = q.x * w, cut = i === RIB ? 0.07 : 0;
      pos.setXYZ(rib + i * 2, p.x - nx, p.y - ny, p.z); pos.setXYZ(rib + i * 2 + 1, p.x + nx - cut, p.y + ny, p.z);
    }
    const cord = (u: number, o: THREE.Vector3) => o.set(tip.x - u * 0.68, tip.y + u * 0.74 - u * u * 0.18 + Math.sin(u * 5 - t * 3) * 0.06 * u, tip.z + Math.sin(u * 3 - t * 2) * 0.08 * u);
    for (let i = 0; i <= STR; i++) { cord(i / STR, p); pos.setXYZ(str + i * 2, p.x - 0.007, p.y - 0.007, p.z); pos.setXYZ(str + i * 2 + 1, p.x + 0.007, p.y + 0.007, p.z); }
    [[0.55, 0.23], [1.05, 0.26]].forEach(([u, s], k) => {
      cord(u, p);
      const a = 0.65 + Math.sin(t * 2.4 + k * 2) * 0.2, sx = Math.sin(a) * s, cy = Math.cos(a) * s;
      for (const [o, side] of [[0, -1], [4, 1]]) {
        const i = kites[k] + o;
        pos.setXYZ(i, p.x + sx, p.y + cy, p.z);
        pos.setXYZ(i + 1, p.x + side * cy * 0.72, p.y - side * sx * 0.72, p.z);
        pos.setXYZ(i + 2, p.x - sx, p.y - cy, p.z);
        pos.setXYZ(i + 3, p.x, p.y, p.z + 0.035 * side);
      }
    });
    pos.needsUpdate = true;
  };
  return { geo, update };
}

export function create({ reality }: { reality: Reality }) {
  const modeOf = (r: Reality) => (r === 'vazio' ? 1 : 0);
  const uMode = { value: modeOf(reality) };
  const sp = spine(), skinMap = bodyTexture(sp), wingMap = wingTexture();
  const matte = material(uMode, null, 0.93, 1);
  const bodyMat = material(uMode, skinMap, 0.93, 0.85);
  const eyeMap = eyeTexture(), gloss = material(uMode, eyeMap, 0.6, 0.1);
  const wingMat = material(uMode, wingMap, 0.82, 0.3, THREE.DoubleSide);
  const flag = material(uMode, null, 0.9, 0.3, THREE.DoubleSide);

  const geos: G[] = [];
  const mesh = (g: G, m: THREE.Material, parent: THREE.Object3D) => {
    geos.push(g);
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    parent.add(o);
    return o;
  };

  const group = new THREE.Group(), yaw = new THREE.Group(), bob = new THREE.Group(), spin = new THREE.Group(), model = new THREE.Group();
  group.name = 'zefim';
  group.add(yaw); yaw.add(bob); bob.add(spin); spin.add(model);
  yaw.rotation.y = -0.16;
  const PIVOT = v3(-0.45, 0.25, 0.1);
  spin.position.set(0, 0, 0); model.position.copy(PIVOT).negate();

  const body = bodyGeometry(sp);
  mesh(body.geo, bodyMat, model);
  const bodyPos = body.geo.attributes.position as THREE.BufferAttribute;
  bodyPos.setUsage(THREE.DynamicDrawUsage);
  const bind = Float32Array.from(bodyPos.array as Float32Array);
  // A cauda sai do plano do corpo, para o lado visível: ao virar, ela passa para o outro lado.
  const lean = Float32Array.from(body.aS, (s) => { let i = 1; while (i < RINGS && sp.len[i] / sp.total < s) i++; return sp.at(i / RINGS).c.z; });

  const f = headSdf();
  const head = new THREE.Group();
  head.rotation.order = 'YZX';
  head.position.set(1.44, 1.2, 0);
  head.scale.setScalar(1.23);
  model.add(head);
  mesh(headGeometry(f), matte, head);
  const eyes = mesh(eyesGeometry(f), gloss, head);
  eyes.position.y = EYE_Y;
  const lids = mesh(lidGeometry(f), matte, head);

  const mane = new THREE.Group();
  mane.rotation.order = 'YZX';
  mane.position.copy(MANE);
  model.add(mane);
  mesh(maneGeometry(), matte, mane);

  const wingGeo = wingGeometry();
  const wingBind = Float32Array.from(wingGeo.attributes.position.array as Float32Array);
  const farGeo = wingGeo.clone();
  const wings = [1, -1].map((s) => {
    const g = s > 0 ? wingGeo : farGeo;
    const pivot = new THREE.Group();
    pivot.rotation.order = 'YXZ';
    model.add(pivot);
    mesh(g, wingMat, pivot);
    (g.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    return { s, pivot, pos: g.attributes.position as THREE.BufferAttribute };
  });

  const tails = streamers();
  mesh(tails.geo, flag, model);

  const look = { x: 0, y: 0 };
  const tip = v3(0, 0, 0), off = v3(0, 0, 0);
  // Relógio do próprio modelo: ilha e voo contam o tempo cada um do seu jeito, e ele não pode saltar na troca.
  let now = 0, clock = 0, beat = 0, wagged = 0, pokeAt = -100, wantPoke = false;

  function wave(s: number, t: number, amp: number, o: THREE.Vector3) {
    const w = smooth(0.42, 1, s) * amp;
    return o.set(0, Math.sin(t * 2.3 - s * 7.5) * 0.13 * w, Math.sin(t * 1.7 - s * 6) * 0.2 * w);
  }

  /** Dobra a cauda em dois pontos, para baixo e para a frente. */
  function coil(s: number, amount: number, p: THREE.Vector3) {
    for (const [at, end, x, y, angle] of COILS) {
      const turn = smooth(at, end, s) * amount * angle, sin = Math.sin(turn), cos = Math.cos(turn), dx = p.x - x, dy = p.y - y;
      p.x = x + dx * cos - dy * sin;
      p.y = y + dx * sin + dy * cos;
    }
    return p;
  }

  function update(clockNow: number, { pointer, still, pose = ISLAND_POSE }: { pointer: Pointer; still: boolean; pose?: Pose }) {
    const passed = clockNow - now, dt = passed < 0 || passed > 0.06 ? 0.016 : passed;
    now = clockNow;
    clock += dt;
    const t = clock, { side, gaze, rest, asleep, yawn, nod: bow, tilt, puff, blink: shut, bliss, wag, squash, curl } = pose;
    if (wantPoke) { pokeAt = t; wantPoke = false; }
    wagged += dt * wag * 1.7;
    const time = still ? 0 : t, amp = still ? 0 : 1;
    const ease = still ? 1 : 1 - Math.exp(-dt * 6);
    look.x += ((still ? 0 : THREE.MathUtils.clamp(pointer.x, -1, 1)) - look.x) * ease;
    look.y += ((still ? 0 : THREE.MathUtils.clamp(pointer.y, -1, 1)) - look.y) * ease;
    beat = still ? 0 : beat + dt * 3.1 * pose.flap;
    const flap = Math.sin(beat) * amp * (1 - rest * 0.72);
    yaw.rotation.y = -0.16 * side;

    // acrobacia: uma volta completa com pulinho
    const k = still ? 1 : clamp01((t - pokeAt) / 1.4), joy = k < 1 ? Math.sin(Math.PI * k) : 0;
    spin.rotation.z = k < 1 ? k * k * (3 - 2 * k) * Math.PI * 2 : 0;
    spin.rotation.x = joy * 0.25;
    bob.position.set(PIVOT.x, PIVOT.y + Math.sin(beat - 1.3) * 0.07 * amp * (1 - rest * 0.7) + joy * 0.75 + curl * 0.3, PIVOT.z);
    bob.rotation.z = Math.sin(time * 0.9) * 0.035 * amp;
    bob.scale.y = 1 + yawn * 0.07 + Math.sin(time * 1.6) * 0.012 * rest * amp - squash * 0.1;
    bob.scale.x = bob.scale.z = 1 + squash * 0.05;

    const a = bodyPos.array as Float32Array;
    for (let i = 0; i < body.aS.length; i++) {
      wave(body.aS[i], time, amp, off);
      a[i * 3] = bind[i * 3]; a[i * 3 + 1] = bind[i * 3 + 1] + off.y; a[i * 3 + 2] = bind[i * 3 + 2] + off.z * side + lean[i] * (side - 1);
    }
    tip.copy(SPINE[SPINE.length - 1]).add(wave(1, time, amp, off));
    tip.z *= side;
    if (curl > 0.001) {
      for (let i = 0; i < body.aS.length; i++) {
        coil(body.aS[i], curl, off.fromArray(a, i * 3)).toArray(a, i * 3);
      }
      coil(1, curl, tip);
    }
    bodyPos.needsUpdate = true;
    tails.update(tip, still ? 0.35 : t, side, wag, still ? 0.35 : t + wagged);

    eyeMap.offset.set(-look.x * 0.05, -look.y * 0.04);
    const nod = Math.sin(beat - 0.5) * 0.03 * amp;
    head.position.set(1.44 + bliss * 0.1 - curl * 0.06, 1.2 + nod - bliss * 0.04 - curl * 0.34, 0);
    head.rotation.set(-0.05 * side + tilt * 0.42, -0.82 * side + look.x * (0.42 + gaze * 0.4), 0.02 + look.y * (0.24 + gaze * 0.26) + yawn * 0.42 - bow * 0.4 - asleep * 0.26 - curl * 0.12);
    mane.position.y = MANE.y + nod * 0.6 - curl * 0.24;
    mane.rotation.set(tilt * 0.2, look.x * 0.14, look.y * 0.08);
    mane.scale.setScalar(1 + puff * 0.16);

    const c = time % 3.7;
    const blink = still ? 1 : joy > 0.25 ? 0 : c > 3.5 ? Math.abs(c - 3.6) / 0.1 : 1;
    const open = Math.min(blink, 1 - asleep, 1 - yawn * 1.3, 1 - shut, 1 - bliss);
    eyes.visible = open > 0.25;
    eyes.scale.y = Math.max(0.25, open);
    lids.visible = !eyes.visible;

    for (const w of wings) {
      // A asa de cá e a de lá têm encaixes diferentes; na virada elas trocam de papel aos poucos.
      const near = (w.s * side + 1) / 2, mix = THREE.MathUtils.lerp;
      w.pivot.position.set(mix(0.42, 0.16, near), mix(0.2, 0.08, near), 0.14 * w.s);
      w.pivot.scale.setScalar(mix(1.08, 1.14, near) - curl * 0.14);
      w.pivot.rotation.set(w.s * (0.4 + flap * 0.3 - rest * 0.2 - curl * 0.12), w.s * mix(0.08, 0.4, near), mix(-0.5, -0.42, near) - flap * 0.17 - joy * 0.2 * Math.sin(t * 16) + rest * 0.34 + asleep * 0.12 + curl * 0.2 - yawn * 0.4);
      const arr = w.pos.array as Float32Array;
      for (let i = 0; i < w.pos.count; i++) {
        const x = wingBind[i * 3], y = wingBind[i * 3 + 1], d = clamp01(Math.hypot(x, y) / 2.4);
        arr[i * 3 + 2] = (wingBind[i * 3 + 2] + Math.sin(beat - d * 2.4) * 0.17 * d * d * amp) * w.s;
      }
      w.pos.needsUpdate = true;
    }
  }

  update(0, { pointer: { x: 0, y: 0 }, still: true });

  return {
    group,
    update,
    setReality(r: Reality) { uMode.value = modeOf(r); },
    poke() { wantPoke = true; },
    dispose() {
      geos.forEach((g) => g.dispose());
      [matte, bodyMat, gloss, wingMat, flag].forEach((m) => m.dispose());
      skinMap.dispose(); wingMap.dispose(); eyeMap.dispose();
      group.removeFromParent();
    },
  };
}
