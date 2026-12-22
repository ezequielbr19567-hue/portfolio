import * as THREE from 'three';

export type Reality = 'ceu' | 'vazio' | 'planta';
export type Ctx = { pointer: { x: number; y: number }; still: boolean };
export type P3 = [number, number, number];
/** Paint: a hex colour, or a function of the (untransformed) vertex position and face index. */
export type Paint = number | ((x: number, y: number, z: number, face: number) => THREE.Color);

const cache = new Map<number, THREE.Color>();
export const hex = (h: number) => {
  let c = cache.get(h);
  if (!c) cache.set(h, (c = new THREE.Color(h)));
  return c;
};
const scratch = new THREE.Color();
/** Colour between two hexes. The result is a shared scratch: read it at once. */
export const mix = (a: number, b: number, k: number) =>
  scratch.copy(hex(a)).lerp(hex(b), Math.min(1, Math.max(0, k)));
export const ramp = (stops: [number, number][], k: number) => {
  for (let i = 1; i < stops.length; i++) {
    if (k <= stops[i][0]) {
      const [k0, c0] = stops[i - 1], [k1, c1] = stops[i];
      return mix(c0, c1, (k - k0) / (k1 - k0 || 1));
    }
  }
  return mix(stops[stops.length - 1][1], stops[stops.length - 1][1], 0);
};
/** Vertical gradient paint. */
export const gradY = (y0: number, c0: number, y1: number, c1: number): Paint => (_x, y) => mix(c0, c1, (y - y0) / (y1 - y0));

/** Deterministic noise in 0..1. */
export const hash = (a: number, b = 0, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };

const v = new THREE.Vector3();

/** Accumulates flat-shaded, vertex-coloured triangles. `glow` = emissive strength by day / by night. */
export class Build {
  pos: number[] = [];
  col: number[] = [];
  glow: number[] = [];
  /** per-face brightness variation, gives the hand-cut look */
  vary = 0.05;
  m: THREE.Matrix4 | null = null;
  /** how far each vertex flies when the model shatters; one value per piece */
  off: number[] = [];
  burst: P3 = [0, 0, 0];
  spread: ((x: number, y: number, seed: number) => P3) | null = null;
  private faces = 0;

  /** Every triangle from here on belongs to the loose piece centred at x/y. */
  piece(x: number, y: number, seed: number) {
    if (this.spread) this.burst = this.spread(x, y, seed);
    return this;
  }

  tri(a: P3, b: P3, c: P3, paint: Paint, day = 0, night = 0) {
    const f = this.faces++;
    const k = 1 + (hash(f, 3.7) - 0.5) * 2 * this.vary;
    for (const p of [a, b, c]) {
      const col = typeof paint === 'number' ? hex(paint) : paint(p[0], p[1], p[2], f);
      this.col.push(col.r * k, col.g * k, col.b * k);
      this.glow.push(day, night);
      this.off.push(...this.burst);
      if (this.m) { v.set(p[0], p[1], p[2]).applyMatrix4(this.m); this.pos.push(v.x, v.y, v.z); }
      else this.pos.push(p[0], p[1], p[2]);
    }
    return this;
  }
  quad(a: P3, b: P3, c: P3, d: P3, paint: Paint, day = 0, night = 0) {
    return this.tri(a, b, c, paint, day, night).tri(a, c, d, paint, day, night);
  }
  /** Skins consecutive rings of equal length. */
  loft(rings: P3[][], paint: Paint, o: { capA?: boolean; capB?: boolean; /** paint chosen per ring and side */ by?: (ring: number, side: number) => Paint; day?: number; night?: number; open?: boolean } = {}) {
    const n = rings[0].length, at = (i: number, j: number) => (o.by ? o.by(i, j) : paint);
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < (o.open ? n - 1 : n); j++) {
        const k = (j + 1) % n;
        const [a, b, c, d] = [rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]];
        // alternate the diagonal: reads as cut facets, not as a twisted tube
        if ((i + j) % 2) this.tri(a, b, c, at(i, j), o.day, o.night).tri(a, c, d, at(i, j), o.day, o.night);
        else this.tri(a, b, d, at(i, j), o.day, o.night).tri(b, c, d, at(i, j), o.day, o.night);
      }
    }
    const cap = (r: P3[], i: number) => {
      const m: P3 = [0, 0, 0];
      for (const p of r) { m[0] += p[0] / n; m[1] += p[1] / n; m[2] += p[2] / n; }
      for (let j = 0; j < n; j++) this.tri(r[j], r[(j + 1) % n], m, at(i, j), o.day, o.night);
    };
    if (o.capA !== false && !o.open) cap(rings[0], 0);
    if (o.capB !== false && !o.open) cap(rings[rings.length - 1], rings.length - 2);
    return this;
  }
  /** Tube along a path with a radius per point. */
  tube(path: P3[], radius: number | number[], sides: number, paint: Paint, o: { day?: number; night?: number; flat?: number } = {}) {
    return this.loft(tubeRings(path, radius, sides, o.flat ?? 1), paint, { day: o.day, night: o.night });
  }
  /** Box with chamfered edges, centred on x/z with its base at y. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, paint: Paint, c = 0.04, o: { day?: number; night?: number; taper?: number } = {}) {
    if (c <= 0) {
      const t = o.taper ?? 1;
      const r = (yy: number, k: number): P3[] => [[x - w / 2 * k, yy, z - d / 2 * k], [x + w / 2 * k, yy, z - d / 2 * k], [x + w / 2 * k, yy, z + d / 2 * k], [x - w / 2 * k, yy, z + d / 2 * k]];
      const a = r(y, 1), b = r(y + h, t);
      for (let j = 0; j < 4; j++) { const k = (j + 1) % 4; this.quad(a[j], a[k], b[k], b[j], paint, o.day, o.night); }
      return this.quad(a[0], a[1], a[2], a[3], paint, o.day, o.night).quad(b[0], b[1], b[2], b[3], paint, o.day, o.night);
    }
    const oct = (yy: number, inset: number, k: number): P3[] => {
      const X = (w / 2) * k - inset, Z = (d / 2) * k - inset;
      return [[x - X + c, yy, z - Z], [x + X - c, yy, z - Z], [x + X, yy, z - Z + c], [x + X, yy, z + Z - c], [x + X - c, yy, z + Z], [x - X + c, yy, z + Z], [x - X, yy, z + Z - c], [x - X, yy, z - Z + c]];
    };
    const t = o.taper ?? 1;
    return this.loft([oct(y, c * 0.8, 1), oct(y + c, 0, 1), oct(y + h - c, 0, t), oct(y + h, c * 0.8, t)], paint, { day: o.day, night: o.night });
  }
  /** Any three geometry, baked with a paint. */
  geo(g: THREE.BufferGeometry, paint: Paint, m?: THREE.Matrix4, day = 0, night = 0) {
    const s = g.index ? g.toNonIndexed() : g, p = s.getAttribute('position');
    const keep = this.m;
    if (m) this.m = keep ? keep.clone().multiply(m) : m;
    const q = (i: number): P3 => [p.getX(i), p.getY(i), p.getZ(i)];
    for (let i = 0; i < p.count; i += 3) this.tri(q(i), q(i + 1), q(i + 2), paint, day, night);
    this.m = keep;
    if (s !== g) s.dispose();
    g.dispose();
    return this;
  }
  with(m: THREE.Matrix4, fn: () => void) {
    const keep = this.m;
    this.m = keep ? keep.clone().multiply(m) : m;
    fn();
    this.m = keep;
    return this;
  }
  get triangles() { return this.pos.length / 9; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.glow, 2));
    if (this.off.some((k) => k)) g.setAttribute('off', new THREE.Float32BufferAttribute(this.off, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

/** Placement matrix. */
export const place = (x: number, y: number, z: number, ry = 0, s = 1, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));

export function tubeRings(path: P3[], radius: number | number[], sides: number, flat = 1): P3[][] {
  const T = new THREE.Vector3(), S = new THREE.Vector3(1, 0, 0), U = new THREE.Vector3();
  const first = new THREE.Vector3(path[1][0] - path[0][0], path[1][1] - path[0][1], path[1][2] - path[0][2]).normalize();
  if (Math.abs(first.x) > 0.8) S.set(0, 0, 1);
  return path.map((p, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    S.addScaledVector(T, -S.dot(T)).normalize();
    U.crossVectors(T, S);
    const r = Array.isArray(radius) ? radius[i] : radius;
    return Array.from({ length: sides }, (_, j): P3 => {
      const w = (j / sides) * Math.PI * 2, c = Math.cos(w) * r, s = Math.sin(w) * r * flat;
      return [p[0] + S.x * c + U.x * s, p[1] + S.y * c + U.y * s, p[2] + S.z * c + U.z * s];
    });
  });
}

/** Vertex-index pairs of every hard edge of a triangle soup; stays valid while vertices are animated. */
export function edgeIndex(pos: ArrayLike<number>, angle = 24): number[] {
  const key = (i: number) => `${Math.round(pos[i * 3] * 1e3)},${Math.round(pos[i * 3 + 1] * 1e3)},${Math.round(pos[i * 3 + 2] * 1e3)}`;
  const open = new Map<string, { a: number; b: number; n: THREE.Vector3 }>(), out: number[] = [];
  const lim = Math.cos((angle * Math.PI) / 180);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let i = 0; i < pos.length / 3; i += 3) {
    A.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    B.set(pos[i * 3 + 3], pos[i * 3 + 4], pos[i * 3 + 5]).sub(A);
    C.set(pos[i * 3 + 6], pos[i * 3 + 7], pos[i * 3 + 8]).sub(A);
    const n = new THREE.Vector3().crossVectors(B, C).normalize();
    const ks = [key(i), key(i + 1), key(i + 2)];
    if (ks[0] === ks[1] || ks[1] === ks[2] || ks[0] === ks[2]) continue;
    for (let e = 0; e < 3; e++) {
      const k0 = ks[e], k1 = ks[(e + 1) % 3], id = k0 < k1 ? k0 + '|' + k1 : k1 + '|' + k0;
      const hit = open.get(id);
      if (!hit) open.set(id, { a: i + e, b: i + ((e + 1) % 3), n });
      else { if (Math.abs(hit.n.dot(n)) < lim) out.push(hit.a, hit.b); open.delete(id); }
    }
  }
  for (const e of open.values()) out.push(e.a, e.b);
  return out;
}

/** Materials, blueprint lines and disposal for one model. */
export class Kit {
  readonly night = { value: 0 };
  /** shatter: how far the pieces are, how much they tremble and the clock of the tremble */
  readonly apart = { value: 0 };
  readonly jitter = { value: 0 };
  readonly clock = { value: 0 };
  readonly mat: THREE.MeshStandardMaterial;
  readonly plan: THREE.MeshStandardMaterial;
  readonly line: THREE.LineBasicMaterial;
  private items: { mesh: THREE.Mesh; lines: THREE.LineSegments | null; angle: number; dynamic: boolean }[] = [];
  private fx: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; inPlan: boolean }[] = [];
  private trash: { dispose(): void }[] = [];
  reality: Reality = 'ceu';

  constructor(rimDay = 0xffe2b0, rimNight = 0xb45cff) {
    const night = this.night, rd = { value: new THREE.Color(rimDay) }, rn = { value: new THREE.Color(rimNight) };
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.72, metalness: 0, side: THREE.DoubleSide });
    const loose = (s: { uniforms: Record<string, { value: unknown }>; vertexShader: string }) => {
      s.uniforms.uApart = this.apart; s.uniforms.uJitter = this.jitter; s.uniforms.uClock = this.clock;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 off;\nuniform float uApart;\nuniform float uJitter;\nuniform float uClock;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += off * (uApart + uJitter * .07 * sin(uClock * 31. + dot(off, vec3(37., 53., 71.))));');
    };
    this.mat.onBeforeCompile = (s) => {
      loose(s);
      s.uniforms.uNight = night; s.uniforms.uRimDay = rd; s.uniforms.uRimNight = rn;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 glow;\nvarying vec2 vGlow;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vGlow;\nuniform float uNight;\nuniform vec3 uRimDay;\nuniform vec3 uRimNight;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float lum = dot(diffuseColor.rgb, vec3(.3,.55,.15));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * vec3(.7,.55,1.), vec3(.42,.26,1.) * lum, .36), uNight * (1. - vGlow.y * .8));`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * mix(vGlow.x, vGlow.y, uNight);')
        .replace('#include <opaque_fragment>', `float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
          outgoingLight += mix(uRimDay * .16, uRimNight * .5, uNight) * rim;
          #include <opaque_fragment>`);
    };
    this.plan = new THREE.MeshStandardMaterial({ color: 0x1c5596, flatShading: true, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 1.5 });
    this.line = new THREE.LineBasicMaterial({ color: 0xcfe9ff, transparent: true, opacity: 0.85 });
    this.plan.onBeforeCompile = loose;
    this.line.onBeforeCompile = loose;
    this.trash.push(this.mat, this.plan, this.line);
  }
  own<T extends { dispose(): void }>(x: T) { this.trash.push(x); return x; }
  mesh(b: Build, o: { angle?: number; dynamic?: boolean; lines?: boolean } = {}) {
    const mesh = new THREE.Mesh(this.own(b.geometry()), this.mat);
    this.items.push({ mesh, lines: null, angle: o.lines === false ? -1 : o.angle ?? 24, dynamic: !!o.dynamic });
    if (o.dynamic) mesh.frustumCulled = false;
    return mesh;
  }
  /** Second mesh over the same geometry (and the same blueprint lines). */
  clone(src: THREE.Mesh) {
    const from = this.items.find((i) => i.mesh === src)!, mesh = new THREE.Mesh(src.geometry, this.mat);
    this.items.push({ mesh, lines: null, angle: from.angle, dynamic: from.dynamic });
    return mesh;
  }
  /** Unlit, optionally translucent mesh (water, halos, light). */
  glowMesh(g: THREE.BufferGeometry, o: { inPlan?: boolean; additive?: boolean; solid?: boolean } = {}) {
    const mat = this.own(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: !o.solid, depthWrite: !!o.solid, side: THREE.DoubleSide, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false }));
    const mesh = new THREE.Mesh(this.own(g), mat);
    this.fx.push({ mesh, mat, inPlan: !!o.inPlan });
    return mesh;
  }
  set(r: Reality) {
    this.reality = r;
    this.night.value = r === 'vazio' ? 1 : 0;
    const plan = r === 'planta';
    for (const it of this.items) {
      it.mesh.material = plan ? this.plan : this.mat;
      if (plan && !it.lines && it.angle >= 0) {
        let g: THREE.BufferGeometry;
        const p = it.mesh.geometry.getAttribute('position'), off = it.mesh.geometry.getAttribute('off');
        if (it.dynamic || off) {
          // shared attributes: the lines follow the animation and the shatter
          g = new THREE.BufferGeometry().setAttribute('position', p);
          if (off) g.setAttribute('off', off);
          g.setIndex(edgeIndex(p.array, it.angle));
        } else g = new THREE.EdgesGeometry(it.mesh.geometry, it.angle);
        it.lines = new THREE.LineSegments(this.own(g), this.line);
        it.lines.frustumCulled = !it.dynamic;
        it.lines.raycast = () => {};
        it.mesh.add(it.lines);
      }
      if (it.lines) it.lines.visible = plan;
    }
    for (const f of this.fx) f.mesh.visible = !plan || f.inPlan;
  }
  dispose() { for (const t of this.trash) t.dispose(); this.trash.length = 0; }
}
