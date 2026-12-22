import * as THREE from 'three';

export type V = [number, number, number];
export type Rnd = () => number;

export function mulberry(seed: number): Rnd {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cache = new Map<number, THREE.Color>();
const lin = (hex: number): THREE.Color => {
  let c = cache.get(hex);
  if (!c) { c = new THREE.Color(hex); cache.set(hex, c); }
  return c;
};

const UP = new THREE.Vector3(0, 1, 0);

/** Acumula triângulos facetados com cor por vértice numa única geometria. */
export class Mesher {
  pos: number[] = [];
  col: number[] = [];
  private m = new THREE.Matrix4();
  private v = new THREE.Vector3();
  constructor(readonly rnd: Rnd, private jitter = 0.1) {}

  at(x: number, y: number, z: number, ry: number, s: number, fn: () => void): void {
    const prev = this.m.clone();
    this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(s, s, s)));
    fn();
    this.m.copy(prev);
  }

  /** Posição do ponto local no espaço do grupo. */
  world(x: number, y: number, z: number): V {
    this.v.set(x, y, z).applyMatrix4(this.m);
    return [this.v.x, this.v.y, this.v.z];
  }

  tri(a: V, b: V, c: V, ca: number, cb = ca, cc = ca): void {
    const k = 1 + (this.rnd() - 0.5) * this.jitter * 2;
    const pts = [a, b, c];
    const cols = [ca, cb, cc];
    for (let i = 0; i < 3; i++) {
      this.v.set(pts[i][0], pts[i][1], pts[i][2]).applyMatrix4(this.m);
      this.pos.push(this.v.x, this.v.y, this.v.z);
      const q = lin(cols[i]);
      this.col.push(q.r * k, q.g * k, q.b * k);
    }
  }

  /** a,b embaixo; c,d em cima (na ordem do contorno). */
  quad(a: V, b: V, c: V, d: V, low: number, high = low): void {
    this.tri(a, b, c, low, low, high);
    this.tri(a, c, d, low, high, high);
  }

  loft(lo: V[], hi: V[], cLo: number, cHi = cLo): void {
    const n = lo.length;
    for (let i = 0; i < n; i++) this.quad(lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i], cLo, cHi);
  }

  fan(ring: V[], tip: V, col: number, tipCol = col): void {
    const n = ring.length;
    for (let i = 0; i < n; i++) this.tri(ring[i], ring[(i + 1) % n], tip, col, col, tipCol);
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, top = col, low = col): void {
    const a = w / 2, b = d / 2;
    const lo: V[] = [[x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b]];
    const hi: V[] = lo.map((p) => [p[0], y + h, p[2]]);
    this.loft(lo, hi, low, col);
    this.quad(hi[0], hi[1], hi[2], hi[3], top);
  }

  /** Barra entre dois pontos (tronco, corda, viga). */
  beam(p: V, q: V, r0: number, r1: number, col: number, n = 4): void {
    const dir = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
    const u = new THREE.Vector3(1, 0, 0);
    if (Math.abs(dir.x) > 0.9) u.set(0, 0, 1);
    u.cross(dir).normalize();
    const w = new THREE.Vector3().crossVectors(dir, u);
    const ring = (o: V, r: number): V[] => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + Math.PI / 4;
      const c = Math.cos(a) * r, s = Math.sin(a) * r;
      return [o[0] + u.x * c + w.x * s, o[1] + u.y * c + w.y * s, o[2] + u.z * c + w.z * s];
    });
    const lo = ring(p, r0), hi = ring(q, r1);
    this.loft(lo, hi, col);
    this.fan(hi, q, col);
  }

  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, n: number, col: number, top = col, low = col): void {
    const lo = ring(x, y, z, r0, r0, n), hi = ring(x, y + h, z, r1, r1, n);
    this.loft(lo, hi, low, col);
    if (r1 > 0) this.fan(hi, [x, y + h, z], top);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

export function ring(x: number, y: number, z: number, rx: number, rz: number, n: number, rot = 0, rnd?: Rnd, j = 0): V[] {
  return Array.from({ length: n }, (_, i) => {
    const a = rot - (i / n) * Math.PI * 2;
    const k = rnd ? 1 + (rnd() - 0.5) * j * 2 : 1;
    return [x + Math.cos(a) * rx * k, y, z + Math.sin(a) * rz * k];
  });
}

/** Piso facetado: anéis concêntricos do contorno até o centro, com leve relevo. */
export function ground(m: Mesher, outline: V[], y: number, cols: number[], bump: number, steps = 4): void {
  const n = outline.length;
  let cx = 0, cz = 0;
  for (const p of outline) { cx += p[0] / n; cz += p[2] / n; }
  let prev: V[] = outline.map((p) => [p[0], y, p[2]]);
  const pick = () => cols[Math.floor(m.rnd() * cols.length)];
  for (let s = 1; s < steps; s++) {
    const k = 1 - s / steps;
    const next: V[] = outline.map((p) => [cx + (p[0] - cx) * k * (0.92 + m.rnd() * 0.16), y + (m.rnd() - 0.3) * bump, cz + (p[2] - cz) * k * (0.92 + m.rnd() * 0.16)]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      m.tri(prev[i], prev[j], next[i], pick());
      m.tri(prev[j], next[j], next[i], pick());
    }
    prev = next;
  }
  m.fan(prev, [cx, y + bump * 0.4, cz], cols[0]);
}
