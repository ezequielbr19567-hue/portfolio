import * as THREE from 'three';
import { rng } from './ruido';

export type Inst = { x: number; y: number; z: number; ry: number; s: number; sy?: number; c?: number };
type Geo = { p: number[]; n: number[]; t: number[]; c: number[]; i: number[] };
const geo = (): Geo => ({ p: [], n: [], t: [], c: [], i: [] });
const finish = (g: Geo) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(g.t, 2)); b.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); b.setIndex(g.i); return b; };

function trunk(g: Geo, h: number, r: number, uv: [number, number]) {
  const o = g.p.length / 3; for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283, q = r * (k ? 0.6 : 1); g.p.push(Math.cos(a) * q, k * h - (k ? 0 : 0.06), Math.sin(a) * q); g.n.push(Math.cos(a), 0, Math.sin(a)); g.t.push(...uv); g.c.push(0.32, 0.22, 0.17); }
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.i.push(o + i, o + 4 + i, o + j, o + j, o + 4 + i, o + 4 + j); }
}
/** copa feita de placas de folhas em volta de lóbulos, com normais esféricas: parece volume, não papel */
export function broadleaf(seed: number, cards: number, wide: number, tall: number): THREE.BufferGeometry {
  const r = rng(seed), g = geo(); trunk(g, 0.42, 0.035, [0.5, 0.5]);
  const lobes = [[0, 0.62, 0, 0.3], [0.17, 0.5, 0.08, 0.22], [-0.15, 0.52, 0.12, 0.22], [0.02, 0.5, -0.18, 0.23], [0.05, 0.78, 0.02, 0.2]];
  for (let k = 0; k < cards; k++) {
    const l = lobes[k % lobes.length], a = k * 2.4 + r() * 0.6, v = 1 - 1.55 * ((k + 0.5) / cards), q = Math.sqrt(Math.max(0, 1 - v * v)), d = new THREE.Vector3(Math.cos(a) * q, v, Math.sin(a) * q);
    const c = new THREE.Vector3(l[0], l[1], l[2]).addScaledVector(d, l[3] * 0.62), s = l[3] * (0.95 + r() * 0.3), tip = d.clone().add(new THREE.Vector3((r() - 0.5) * 0.7, 0.25, (r() - 0.5) * 0.7)).normalize();
    const u = new THREE.Vector3(0.3, 1, 0.2).cross(tip).normalize(), w = tip.clone().cross(u), o = g.p.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = c.clone().addScaledVector(u, x * s).addScaledVector(w, y * s), n = p.clone().sub(new THREE.Vector3(0, 0.46, 0)).normalize(), sh = 0.5 + 0.62 * Math.min(1, Math.max(0, (p.y - 0.25) / 0.65));
      g.p.push(p.x * wide, p.y * tall, p.z * wide); g.n.push(n.x, n.y * 0.8 + 0.35, n.z); g.t.push(x * 0.5 + 0.5, y * 0.5 + 0.5); g.c.push(sh, sh, sh);
    }
    g.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  return finish(g);
}
/** pinheiro: saias de galhos sobrepostas, com borda recortada */
export function conifer(tiers: number, wide: number): THREE.BufferGeometry {
  const g = geo(), SEG = 6; trunk(g, 0.3, 0.03, [0.5, 0.9]);
  for (let k = 0; k < tiers; k++) {
    const f = k / tiers, y0 = 0.1 + f * 0.72, r = (1 - f * 0.86) * 0.25 * wide, h = 0.34 - f * 0.08, o = g.p.length / 3, tw = k * 0.7;
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * 6.2832 + tw, x = Math.cos(a), z = Math.sin(a), u = (i / SEG) + k * 0.3, q = r * (1 + 0.13 * Math.sin(i * 2.1 + k)), lo = 0.56 + f * 0.4;
      const uu = (i === SEG ? u : u); g.p.push(x * q, y0 - 0.03, z * q, x * 0.012, y0 + h, z * 0.012); g.n.push(x * 0.82, 0.55, z * 0.82, x * 0.5, 0.85, z * 0.5); g.t.push(uu, 0.02, uu, 1); g.c.push(lo + 0.18, lo + 0.18, lo + 0.18, lo * 0.72, lo * 0.72, lo * 0.72);
      if (i < SEG) { const b = o + i * 2; g.i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
  }
  return finish(g);
}
export function bush(seed: number): THREE.BufferGeometry {
  const r = rng(seed), g = geo();
  for (let k = 0; k < 6; k++) { const a = k * 1.05, t = 0.5 + r() * 0.5, u = [Math.cos(a), 0, Math.sin(a)], w = [-Math.sin(a) * t * 0.5, 0.8, Math.cos(a) * t * 0.5], o = g.p.length / 3, cx = -Math.sin(a) * 0.12, cz = Math.cos(a) * 0.12; for (const [x, y] of [[-1, -0.3], [1, -0.3], [1, 1.2], [-1, 1.2]]) { const p = [cx + u[0] * x * 0.3 + w[0] * y * 0.3, 0.05 + w[1] * y * 0.27, cz + u[2] * x * 0.3 + w[2] * y * 0.3], l = Math.hypot(p[0], p[1] + 0.1, p[2]) || 1, sh = 0.6 + p[1] * 1.2; g.p.push(...p); g.n.push(p[0] / l, p[1] / l + 0.5, p[2] / l); g.t.push(x * 0.5 + 0.5, (y + 0.3) / 1.5); g.c.push(sh, sh, sh); } g.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  return finish(g);
}
export function rock(seed: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(0.5, 0), p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.35 * Math.abs(Math.sin(p.getX(i) * 9.1 + p.getY(i) * 5.3 + p.getZ(i) * 7.7 + seed)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.72, p.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}

/** pessoa de 0,13: roupa branca recebe a cor da instância, pele e calça são fixas */
export function person(fine: boolean): THREE.BufferGeometry {
  const g = geo(), H = 0.13;
  const part = (x: number, y0: number, y1: number, z: number, r0: number, r1: number, seg: number, c: [number, number, number], flat = 0.7) => { const o = g.p.length / 3; for (let k = 0; k < 2; k++) for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.283 + 0.4, q = k ? r1 : r0; g.p.push((x + Math.cos(a) * q) * H, (k ? y1 : y0) * H, (z + Math.sin(a) * q * flat) * H); g.n.push(Math.cos(a), k ? 0.4 : -0.1, Math.sin(a)); g.t.push(0, 0); g.c.push(...c); } for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; g.i.push(o + i, o + seg + i, o + j, o + j, o + seg + i, o + seg + j); } for (let i = 1; i < seg - 1; i++) g.i.push(o + seg, o + seg + i + 1, o + seg + i); };
  const leg: [number, number, number] = [0.05, 0.055, 0.08], skin: [number, number, number] = [0.58, 0.33, 0.21], hair: [number, number, number] = [0.07, 0.045, 0.03], top: [number, number, number] = [1, 1, 1];
  if (!fine) { part(0, 0, 0.46, 0, 0.1, 0.13, 4, leg); part(0, 0.44, 0.84, 0, 0.2, 0.17, 4, top, 0.6); part(0, 0.82, 1.02, 0, 0.1, 0.09, 4, hair, 1); part(0.012, 0.83, 0.95, 0.02, 0.09, 0.09, 4, skin, 1); return finish(g); }
  part(-0.07, 0, 0.48, 0.04, 0.06, 0.075, 4, leg, 1); part(0.07, 0, 0.48, -0.04, 0.06, 0.075, 4, leg, 1); part(0, 0.44, 0.82, 0, 0.13, 0.16, 6, top); part(-0.19, 0.42, 0.8, 0.03, 0.035, 0.05, 4, top, 1); part(0.19, 0.42, 0.8, -0.03, 0.035, 0.05, 4, top, 1); part(0, 0.82, 0.95, 0, 0.07, 0.085, 6, skin, 1); part(0, 0.93, 1.02, 0, 0.09, 0.05, 6, hair, 1);
  return finish(g);
}
export function sheep(): THREE.BufferGeometry {
  const a = new THREE.BoxGeometry(0.075, 0.042, 0.042), b = new THREE.BoxGeometry(0.026, 0.026, 0.024), p: number[] = [], n: number[] = [], c: number[] = [], i: number[] = [];
  const add = (g: THREE.BufferGeometry, x: number, y: number, l: number) => { const o = p.length / 3, q = g.getAttribute('position'), m = g.getAttribute('normal'); for (let k = 0; k < q.count; k++) { p.push(q.getX(k) + x, q.getY(k) + y, q.getZ(k)); n.push(m.getX(k), m.getY(k), m.getZ(k)); c.push(l, l * 0.97, l * 0.9); } for (let k = 0; k < g.index!.count; k++) i.push(o + g.index!.getX(k)); g.dispose(); };
  add(a, 0, 0.045, 0.85); add(b, 0.045, 0.062, 0.12); for (const x of [-0.025, 0.025]) add(new THREE.BoxGeometry(0.01, 0.03, 0.03), x, 0.012, 0.1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i); return g;
}

const D = new THREE.Object3D(), C = new THREE.Color();
export function place(mesh: THREE.InstancedMesh, i: number, q: Inst) { D.position.set(q.x, q.y, q.z); D.rotation.set(0, q.ry, 0); D.scale.set(q.s, q.s * (q.sy ?? 1), q.s); D.updateMatrix(); mesh.setMatrixAt(i, D.matrix); if (q.c !== undefined) mesh.setColorAt(i, C.set(q.c)); }
export function instanced(g: THREE.BufferGeometry, m: THREE.Material, list: Inst[], cast = true, receive = true): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(g, m, Math.max(1, list.length)); mesh.count = list.length; list.forEach((q, i) => place(mesh, i, q)); mesh.castShadow = cast; mesh.receiveShadow = receive; mesh.frustumCulled = false; return mesh;
}
