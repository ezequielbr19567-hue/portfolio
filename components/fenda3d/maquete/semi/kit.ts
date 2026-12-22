import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Steps } from '../passos';
import { rng, paintTex, roofTex, woodTex, stoneTex, radialTex, type Rand } from './tex';

export type V3 = [number, number, number];
export type Color = THREE.ColorRepresentation;
export type Bk = 'paint' | 'trim' | 'roof' | 'wood' | 'stone' | 'glass';
export type Place = { p?: V3; r?: V3; s?: V3 | number };

export function matrix(o: Place = {}): THREE.Matrix4 {
  const s = typeof o.s === 'number' ? [o.s, o.s, o.s] as V3 : o.s ?? [1, 1, 1];
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...(o.p ?? [0, 0, 0])),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]), 'YXZ')),
    new THREE.Vector3(...s),
  );
}

// ---------- formas suaves ----------

/** caixa chanfrada: faces planas, arestas com normal interpolada (44 triângulos) */
export function chamfer(w: number, h: number, d: number, c?: number): THREE.BufferGeometry {
  const half = [w / 2, h / 2, d / 2];
  const k = Math.min(c ?? Math.min(w, h, d) * 0.14, Math.min(w, h, d) * 0.45);
  const pos: number[] = [], nor: number[] = [];
  // vértice da face `axis` no canto (sx,sy,sz)
  const v = (axis: number, s: number[]): [number[], number[]] => {
    const p = [0, 1, 2].map((i) => s[i] * (i === axis ? half[i] : half[i] - k));
    const n = [0, 1, 2].map((i) => (i === axis ? s[i] : 0));
    return [p, n];
  };
  const tri = (a: [number[], number[]], b: [number[], number[]], cc: [number[], number[]]) => {
    const e1 = [0, 1, 2].map((i) => b[0][i] - a[0][i]), e2 = [0, 1, 2].map((i) => cc[0][i] - a[0][i]);
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const out = cr[0] * (a[0][0] + b[0][0] + cc[0][0]) + cr[1] * (a[0][1] + b[0][1] + cc[0][1]) + cr[2] * (a[0][2] + b[0][2] + cc[0][2]);
    const list = out > 0 ? [a, b, cc] : [a, cc, b];
    for (const [p, n] of list) { pos.push(...p); nor.push(...n); }
  };
  const quad = (a: [number[], number[]], b: [number[], number[]], cc: [number[], number[]], dd: [number[], number[]]) => { tri(a, b, cc); tri(a, cc, dd); };
  for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) {
    const u = (axis + 1) % 3, t = (axis + 2) % 3;
    const corner = (a: number, b: number) => { const q = [0, 0, 0]; q[axis] = s; q[u] = a; q[t] = b; return v(axis, q); };
    quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1));
  }
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3, t = (axis + 2) % 3;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const q = (e: number) => { const s = [0, 0, 0]; s[axis] = e; s[u] = a; s[t] = b; return s; };
      quad(v(u, q(-1)), v(u, q(1)), v(t, q(1)), v(t, q(-1)));
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(v(0, [x, y, z]), v(1, [x, y, z]), v(2, [x, y, z]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

export const cyl = (rt: number, rb: number, h: number, seg = 10, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
export const cone = (r: number, h: number, seg = 10) => new THREE.ConeGeometry(r, h, seg);

/** bolota orgânica: icosaedro deformado, sombreamento suave */
export function blob(r: number, detail: number, amp: number, rand: Rand): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const off = rand() * 40;
  const n = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), len = Math.hypot(x, y, z);
    const h = Math.sin(x * 7 / r + off) * Math.sin(y * 6 / r + off * 2) * Math.sin(z * 8 / r + off * 3);
    const k = 1 + h * amp;
    p.setXYZ(i, x * k, y * k, z * k);
    n.set([x / len, y / len, z / len], i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return g;
}

/** triângulos soltos com normal de face; uv dado em cada vértice [x,y,z,u,v] */
export function tris(list: number[][][]): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [];
  for (const t of list) for (const v of t) { pos.push(v[0], v[1], v[2]); uv.push(v[3] ?? 0, v[4] ?? 0); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  g.userData.uv = true;
  return g;
}

/** pinta a geometria (cor por vértice) e junta tudo numa só, para os protótipos instanciados */
export function paint(src: THREE.BufferGeometry, color: Color, o: Place = {}, shadeK = 0): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src;
  if (g !== src) src.dispose();
  let lo = 0, hi = 0;
  if (shadeK) { g.computeBoundingBox(); lo = g.boundingBox!.min.y; hi = g.boundingBox!.max.y; }
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < pos.count; i++) {
    const k = shadeK && hi > lo ? 1 - shadeK * (1 - (pos.getY(i) - lo) / (hi - lo)) : 1;
    col.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  g.applyMatrix4(matrix(o));
  g.clearGroups();
  return g;
}

export function join(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(list, false)!;
  list.forEach((p) => p.dispose());
  return g;
}

type Inst = { geo: THREE.BufferGeometry; mat: THREE.Material; list: THREE.Matrix4[]; colors: THREE.Color[]; cast: boolean; receive: boolean; after?: (m: THREE.InstancedMesh) => void };

/** Junta a cena: peças estáticas em poucos meshes, repetidas em InstancedMesh. */
export class Scene {
  readonly root = new THREE.Group();
  readonly rand: Rand;
  readonly anim: ((t: number) => void)[] = [];
  readonly night: ((on: boolean) => void)[] = [];
  private textures: THREE.Texture[] = [];
  private materials: THREE.Material[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private buckets = new Map<Bk, THREE.BufferGeometry[]>();
  private insts = new Map<string, Inst>();
  private stack: THREE.Matrix4 = new THREE.Matrix4();
  private tinted: { m: THREE.MeshStandardMaterial; base: THREE.Color }[] = [];
  private paintMap: THREE.Texture;
  readonly maps: Record<'roof' | 'wood' | 'stone', THREE.Texture>;
  /** poças de luz no chão, acesas só à noite */
  readonly pools: THREE.Matrix4[] = [];
  /** pontos de saída de fumaça */
  readonly chimneys: { x: number; y: number; z: number; s: number }[] = [];

  constructor(seed: number) {
    this.rand = rng(seed);
    const r = rng(seed * 7 + 3);
    this.paintMap = this.keepT(paintTex(r));
    this.maps = { roof: this.keepT(roofTex(r)), wood: this.keepT(woodTex(r)), stone: this.keepT(stoneTex(r)) };
  }

  keepT<T extends THREE.Texture>(t: T): T { this.textures.push(t); return t; }
  keepG<T extends THREE.BufferGeometry>(g: T): T { this.geometries.push(g); return g; }
  keepM<T extends THREE.Material>(m: T, tint = true): T {
    this.materials.push(m);
    const s = m as unknown as THREE.MeshStandardMaterial;
    if (tint && s.color) this.tinted.push({ m: s, base: s.color.clone() });
    return m;
  }

  std(o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
    return this.keepM(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, ...o }));
  }

  /** roda fn num referencial local: origem (x,y,z), giro ry, escala s */
  at(x: number, y: number, z: number, ry: number, s: number, fn: () => void): void {
    const old = this.stack;
    this.stack = old.clone().multiply(matrix({ p: [x, y, z], r: [0, ry, 0], s }));
    fn();
    this.stack = old;
  }

  /** matriz do referencial atual combinada com o posicionamento */
  world(o: Place = {}): THREE.Matrix4 { return this.stack.clone().multiply(matrix(o)); }

  point(x: number, y: number, z: number): THREE.Vector3 { return new THREE.Vector3(x, y, z).applyMatrix4(this.stack); }

  add(b: Bk, src: THREE.BufferGeometry, color: Color, o: Place = {}, shadeK = 0): void {
    const keepUv = !!src.userData.uv;
    const g = paint(src, color, o, shadeK);
    if (!keepUv) {
      // uv em projeção de caixa nas coordenadas locais (unidades de pessoa)
      const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
        const u = ax > ay && ax > az ? p.getZ(i) : p.getX(i);
        const v = ay >= ax && ay >= az ? p.getZ(i) : p.getY(i);
        uv.setXY(i, u * 0.8, v * 0.8);
      }
    }
    g.applyMatrix4(this.stack);
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name);
    let list = this.buckets.get(b);
    if (!list) this.buckets.set(b, (list = []));
    list.push(g);
  }

  box(b: Bk, w: number, h: number, d: number, color: Color, p: V3, r?: V3, c?: number, shadeK = 0): void {
    this.add(b, chamfer(w, h, d, c), color, { p, r }, shadeK);
  }

  /** caixa sem chanfro, para detalhes miúdos (12 triângulos); tinta miúda não projeta sombra */
  slab(b: Bk, w: number, h: number, d: number, color: Color, p: V3, r?: V3): void {
    this.add(b === 'paint' || b === 'wood' ? 'trim' : b, new THREE.BoxGeometry(w, h, d), color, { p, r });
  }

  /** cilindro ligando dois pontos */
  rod(b: Bk, a: V3, z: V3, rad: number, color: Color, seg = 6): void {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...z);
    const dir = vb.clone().sub(va);
    const g = cyl(rad, rad, dir.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    const m = va.add(vb).multiplyScalar(0.5);
    this.add(b, g, color, { p: [m.x, m.y, m.z] });
  }

  /** declara um protótipo instanciado (só a primeira chamada monta a geometria) */
  proto(key: string, make: () => { geo: THREE.BufferGeometry; mat: THREE.Material; cast?: boolean; receive?: boolean; after?: (m: THREE.InstancedMesh) => void }): Inst {
    let it = this.insts.get(key);
    if (!it) {
      const d = make();
      it = { geo: this.keepG(d.geo), mat: d.mat, list: [], colors: [], cast: d.cast ?? true, receive: d.receive ?? true, after: d.after };
      this.insts.set(key, it);
    }
    return it;
  }

  put(it: Inst, o: Place = {}, color: Color = 0xffffff): void {
    it.list.push(this.world(o));
    it.colors.push(new THREE.Color(color));
  }

  *finalize(): Steps<void> {
    const mats: Record<Bk, () => THREE.Material> = {
      paint: () => this.std({ map: this.paintMap }),
      trim: () => this.std({ map: this.paintMap }),
      roof: () => this.std({ map: this.maps.roof, roughness: 0.72, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }),
      wood: () => this.std({ map: this.maps.wood }),
      stone: () => this.std({ map: this.maps.stone, roughness: 0.92 }),
      glass: () => {
        const m = this.std({ roughness: 0.22, metalness: 0.15, emissive: 0xffb95c, emissiveIntensity: 0 });
        this.night.push((on) => { m.emissiveIntensity = on ? 1.5 : 0; });
        return m;
      },
    };
    for (const [b, list] of this.buckets) {
      yield;
      const mesh = new THREE.Mesh(this.keepG(join(list)), mats[b]());
      mesh.castShadow = b !== 'glass' && b !== 'trim' && b !== 'stone';
      mesh.receiveShadow = true;
      this.root.add(mesh);
    }
    this.buckets.clear();
    for (const it of this.insts.values()) {
      if (!it.list.length) continue;
      yield;
      const mesh = new THREE.InstancedMesh(it.geo, it.mat, it.list.length);
      it.list.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, it.colors[i]); });
      mesh.castShadow = it.cast;
      mesh.receiveShadow = it.receive;
      mesh.frustumCulled = false;
      this.root.add(mesh);
      it.after?.(mesh);
    }
    if (this.pools.length) {
      const map = this.keepT(radialTex('rgba(255,190,100,.95)', 'rgba(255,150,60,0)'));
      const mat = this.keepM(new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }), false);
      const geo = this.keepG(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
      const mesh = new THREE.InstancedMesh(geo, mat, this.pools.length);
      this.pools.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.root.add(mesh);
      this.night.push((on) => { mesh.visible = on; });
    }
    const tint = new THREE.Color(0.4, 0.45, 0.72);
    this.night.push((on) => this.tinted.forEach(({ m, base }) => { m.color.copy(base); if (on) m.color.multiply(tint); }));
  }

  dispose(): void {
    this.root.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    this.root.clear();
  }
}
