import * as THREE from 'three';
import { Scene, cyl, cone, blob, paint, join, tris, type Color } from './kit';
import { fallTex, rng } from './tex';
import { gable, chimney, flag, lamp, crate, barrel } from './pieces';

// Construções do mapa grande, simplificadas (são vistas de longe). Unidades de pessoa.

const STONE = 0xd2c8b6, DARK = 0x4a3426, WOOD = 0x8a5a36;

function quad(s: Scene, x: number, y: number, z: number, w: number, h: number, ry: number, color: Color, b: 'glass' | 'trim'): void {
  s.add(b, new THREE.PlaneGeometry(w, h), color, { p: [x, y, z], r: [0, ry, 0] });
}

export type Cot = { w?: number; d?: number; h?: number; roofH?: number; wall?: Color; roof?: Color; smoke?: boolean };

export function cottage(s: Scene, o: Cot = {}): void {
  const { w = 3, d = 2.4, h = 1.8, roofH = 1.5, wall = 0xfbe7c6, roof = 0xc8553d, smoke = false } = o;
  s.box('paint', w, h, d, wall, [0, h / 2, 0], undefined, 0.12, 0.25);
  gable(s, w, d, h, roofH, roof, wall, 0.3);
  quad(s, 0, 0.62, d / 2 + 0.02, 0.7, 1.24, 0, 0x6b4128, 'trim');
  const floors = h > 2.4 ? [1.0, 2.4] : [1.05];
  for (const y of floors) for (const e of [-1, 1]) {
    quad(s, e * w * 0.3, y, d / 2 + 0.02, 0.56, 0.62, 0, 0x55809f, 'glass');
    quad(s, e * w * 0.24, y, -d / 2 - 0.02, 0.56, 0.62, Math.PI, 0x55809f, 'glass');
    quad(s, e * (w / 2 + 0.02), y, 0, 0.56, 0.62, (e * Math.PI) / 2, 0x55809f, 'glass');
  }
  if (smoke) chimney(s, w * 0.25, h + roofH * 0.65, -d * 0.18);
}

function tower(s: Scene, x: number, z: number, r: number, h: number, roof: Color): void {
  s.add('stone', cyl(r, r * 1.12, h, 10, true), STONE, { p: [x, h / 2, z] }, 0.3);
  s.add('stone', cyl(r * 1.22, r * 1.22, 0.34, 10), STONE, { p: [x, h, z] });
  s.add('roof', cone(r * 1.38, r * 2.3, 10), roof, { p: [x, h + 0.17 + r * 1.15, z] });
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + 0.4;
    quad(s, x + Math.sin(a) * (r * 1.02), h * 0.66, z + Math.cos(a) * (r * 1.02), 0.26, 0.55, a, 0x2f4a66, 'glass');
  }
}

/** castelo com muralha, quatro torres, portão em +z e torre de menagem */
export function castle(s: Scene): void {
  const X = 3.0, Z = 2.4, H = 2.0;
  const wall = (w: number, d: number, x: number, z: number) => {
    s.box('stone', w, H, d, STONE, [x, H / 2, z], undefined, 0.06, 0.3);
    const along = w > d, n = Math.floor((along ? w : d) / 0.8);
    for (let i = 0; i < n; i++) {
      const u = -((n - 1) * 0.8) / 2 + i * 0.8;
      s.slab('stone', along ? 0.4 : w, 0.4, along ? d : 0.4, STONE, [x + (along ? u : 0), H + 0.18, z + (along ? 0 : u)]);
    }
  };
  wall(2 * X, 0.5, 0, -Z);
  wall(0.5, 2 * Z, -X, 0);
  wall(0.5, 2 * Z, X, 0);
  wall(X - 0.8, 0.5, -(X + 0.8) / 2, Z);
  wall(X - 0.8, 0.5, (X + 0.8) / 2, Z);
  // portão
  s.box('stone', 1.9, 0.9, 0.8, STONE, [0, 2.3, Z], undefined, 0.08);
  s.slab('wood', 1.6, 1.8, 0.14, 0x6b4128, [0, 0.9, Z - 0.1]);
  for (let k = -2; k <= 2; k++) s.slab('trim', 0.07, 1.8, 0.05, 0x3b3a3c, [k * 0.3, 0.9, Z - 0.01]);
  for (const x of [-X, X]) for (const z of [-Z, Z]) tower(s, x, z, 0.8, 3.4, 0x3d67a8);
  // torre de menagem
  s.box('stone', 2.8, 4.4, 2.4, STONE, [-0.3, 2.2, -0.6], undefined, 0.12, 0.2);
  s.at(-0.3, 0, -0.6, 0, 1, () => gable(s, 2.8, 2.4, 4.4, 1.7, 0xb6453a, STONE, 0.3));
  for (const x of [-1.0, 0.4]) for (const y of [2.6, 3.6]) quad(s, x, y, 0.62, 0.4, 0.6, 0, 0x55809f, 'glass');
  tower(s, 1.4, -1.2, 0.72, 6.0, 0xb6453a);
  flag(s, -0.3, 6.1, -0.6, 0xf2b736, 1.6);
  flag(s, 1.4, 7.6, -1.2, 0xd0463b, 1.4);
  for (const x of [-X, X]) flag(s, x, 5.4, Z, 0xd0463b, 1.0);
  for (const e of [-1, 1]) {
    s.slab('paint', 0.6, 1.3, 0.06, 0xb83a34, [e * 1.7, 1.25, Z + 0.28]);
    s.slab('paint', 0.24, 0.24, 0.08, 0xf2c94c, [e * 1.7, 1.4, Z + 0.29], [0, 0, Math.PI / 4]);
    lamp(s, e * 1.25, Z + 1.0);
  }
}

/** arena oval de arquibancadas, entrada na direção `gate` (ângulo atan2(x,z)) */
export function arena(s: Scene, gate: number): void {
  const N = 22;
  s.add('stone', cyl(3.2, 3.2, 0.12, 22), 0xecca8a, { p: [0, 0.06, 0] });
  s.add('paint', new THREE.RingGeometry(1.5, 1.72, 22).rotateX(-Math.PI / 2), 0xb8503a, { p: [0, 0.135, 0] });
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const diff = Math.atan2(Math.sin(a - gate), Math.cos(a - gate));
    if (Math.abs(diff) < 0.34) continue;
    const at = (r: number, y: number, h: number, color: Color, dr: number) => {
      const w = (Math.PI * 2 * (r + dr / 2)) / N;
      s.slab('stone', w, h, dr, color, [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0]);
    };
    at(3.45, 0.35, 0.7, STONE, 0.6);
    at(4.05, 0.65, 1.3, 0xc4b8a4, 0.6);
    at(4.65, 0.95, 1.9, STONE, 0.6);
    at(5.1, 1.35, 2.7, 0xb8694a, 0.32);
    s.slab('paint', 0.7, 0.16, 0.5, i % 2 ? 0xd0463b : 0x2f6fd8, [Math.sin(a) * 3.45, 0.75, Math.cos(a) * 3.45], [0, a, 0]);
    if (i % 3 === 0) flag(s, Math.sin(a) * 5.1, 2.7, Math.cos(a) * 5.1, i % 2 ? 0xf2b736 : 0xd0463b, 1.3);
  }
  for (const e of [-1, 1]) {
    const a = gate + e * 0.42;
    s.box('stone', 0.9, 3.4, 0.9, STONE, [Math.sin(a) * 4.7, 1.7, Math.cos(a) * 4.7], [0, a, 0], 0.1, 0.25);
    s.add('roof', cone(0.75, 0.9, 4), 0xb6453a, { p: [Math.sin(a) * 4.7, 3.85, Math.cos(a) * 4.7], r: [0, a + Math.PI / 4, 0] });
  }
}

/** boca da mina/bunker: rocha, escora de madeira, trilhos e vagonete; frente em +z */
export function mine(s: Scene): void {
  const r = rng(31);
  const rock = (x: number, y: number, z: number, k: number) => s.add('stone', blob(k, 0, 0.3, r), 0x948a80, { p: [x, y, z] });
  s.box('stone', 3.4, 2.5, 1.4, 0x8d8379, [0, 1.1, -0.9], undefined, 0.5, 0.3);
  for (const [x, y, z, k] of [[-1.7, 0.5, -0.4, 0.8], [1.75, 0.45, -0.45, 0.75], [-1.2, 2.2, -0.8, 0.75], [1.0, 2.4, -0.9, 0.85], [0, 2.7, -1.1, 0.8]]) rock(x, y, z, k);
  s.slab('paint', 1.7, 1.7, 0.1, 0x17120e, [0, 0.85, -0.17]);
  for (const e of [-1, 1]) s.box('wood', 0.28, 1.9, 0.34, WOOD, [e * 0.98, 0.95, -0.05], undefined, 0.05);
  s.box('wood', 2.5, 0.3, 0.4, WOOD, [0, 2.0, -0.05], undefined, 0.06);
  s.slab('paint', 1.4, 0.36, 0.06, 0x1d1b18, [0, 2.36, 0]);
  for (let c = 0; c < 6; c++) s.slab('glass', 0.14, 0.17, 0.05, 0xff9a32, [(c - 2.5) * 0.2, 2.36, 0.04]);
  for (const e of [-1, 1]) {
    s.slab('glass', 0.2, 0.28, 0.2, 0xffd27a, [e * 1.3, 1.45, 0.1]);
    s.pools.push(s.world({ p: [e * 1.0, 0.1, 0.5], s: 1.5 }));
    s.slab('trim', 0.09, 0.07, 3.2, 0x6f7378, [e * 0.36, 0.05, 1.4]);
  }
  for (let k = 0; k < 8; k++) s.slab('wood', 1.1, 0.05, 0.18, 0x6b4a32, [0, 0.02, 0.1 + k * 0.4]);
  s.box('paint', 0.9, 0.55, 1.1, 0x6d737a, [0, 0.55, 2.2], undefined, 0.08, 0.3);
  for (let k = 0; k < 4; k++) s.add('paint', blob(0.25, 0, 0.3, r), k % 2 ? 0xf2c24a : 0x5fd0e0, { p: [(k - 1.5) * 0.16, 0.9, 2.2 + (k % 2) * 0.3 - 0.15] });
  crate(s, 1.7, 0, 0.8, 0.6);
  barrel(s, -1.7, 0, 0.7);
}

/** celeiro vermelho com silo ao lado */
export function barn(s: Scene): void {
  cottage(s, { w: 4, d: 3, h: 2.2, roofH: 1.7, wall: 0xc04a3a, roof: 0x6f5a52 });
  s.slab('paint', 1.4, 1.6, 0.06, 0xfff0d8, [0, 0.8, 1.52]);
  for (const e of [-1, 1]) s.slab('paint', 0.12, 2.0, 0.05, 0xc04a3a, [0, 0.8, 1.57], [0, 0, e * 0.72]);
  s.add('stone', cyl(0.85, 0.85, 3.8, 12, true), 0xe2dbcd, { p: [3.1, 1.9, -0.2] }, 0.25);
  s.add('paint', new THREE.SphereGeometry(0.88, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0xc04a3a, { p: [3.1, 3.8, -0.2] });
}

/** moinho: torre no grupo estático, pás girando num mesh próprio */
export function windmill(s: Scene): void {
  s.add('paint', cyl(0.85, 1.35, 4.2, 10), 0xfbf0da, { p: [0, 2.1, 0] }, 0.3);
  s.add('roof', cone(1.12, 1.3, 10), 0x9a4a3a, { p: [0, 4.85, 0] });
  quad(s, 0, 0.7, 1.35, 0.7, 1.2, 0, 0x6b4128, 'trim');
  quad(s, 0, 2.4, 1.2, 0.45, 0.55, 0, 0x55809f, 'glass');
  const blades: THREE.BufferGeometry[] = [paint(cyl(0.22, 0.22, 0.5, 8).rotateX(Math.PI / 2), 0x5a4030)];
  for (let k = 0; k < 4; k++) {
    const rz = (k * Math.PI) / 2;
    const spar = new THREE.BoxGeometry(0.14, 3.2, 0.1).translate(0, 1.6, 0.1).rotateZ(rz);
    const sail = new THREE.BoxGeometry(0.66, 2.3, 0.05).translate(0.36, 2.0, 0.08).rotateZ(rz);
    blades.push(paint(spar, 0x6b4a32), paint(sail, 0xfff6e2));
  }
  const mesh = new THREE.Mesh(s.keepG(join(blades)), s.std());
  const hub = new THREE.Group();
  const m = s.world({ p: [0, 3.9, 1.25] });
  m.decompose(hub.position, hub.quaternion, hub.scale);
  hub.add(mesh);
  mesh.castShadow = true;
  s.root.add(hub);
  s.anim.push((t) => { mesh.rotation.z = -t * 0.9; });
}

/** farol no ponto da baía */
export function lighthouse(s: Scene): void {
  for (let i = 0; i < 4; i++) {
    const r0 = 0.95 - i * 0.11, r1 = r0 - 0.11;
    s.add('paint', cyl(r1, r0, 1.2, 12, true), i % 2 ? 0xfbf3e2 : 0xc9433a, { p: [0, 0.6 + i * 1.2, 0] });
  }
  s.add('stone', cyl(0.78, 0.7, 0.22, 12), STONE, { p: [0, 4.9, 0] });
  s.add('glass', cyl(0.42, 0.42, 0.62, 8), 0xffe7a0, { p: [0, 5.3, 0] });
  s.add('paint', cone(0.62, 0.6, 8), DARK, { p: [0, 5.9, 0] });
  quad(s, 0, 0.6, 0.93, 0.6, 1.1, 0, 0x6b4128, 'trim');
  s.pools.push(s.world({ p: [0, 0.15, 0], s: 3 }));
}

/** cachoeira: fita de água com textura correndo, do alto da rocha até o poço, e espuma */
export function waterfall(s: Scene, pts: [number, number, number][], width: number): void {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const N = 18, list: number[][][] = [];
  const row = (i: number) => {
    const u = i / N, p = curve.getPoint(u), w = (width * (1 + u * 0.35)) / 2;
    return [[p.x - w, p.y, p.z, 0, -u * 2], [p.x + w, p.y, p.z, 1, -u * 2]];
  };
  for (let i = 0; i < N; i++) {
    const a = row(i), b = row(i + 1);
    list.push([a[0], b[0], b[1]], [a[0], b[1], a[1]]);
  }
  const map = s.keepT(fallTex(rng(8)));
  const mat = s.std({ map, vertexColors: false, emissive: 0x8fd0e8, emissiveIntensity: 0.22, side: THREE.DoubleSide, roughness: 0.4 });
  s.root.add(new THREE.Mesh(s.keepG(tris(list)), mat));

  const end = pts[pts.length - 1], K = 9;
  const foam = new THREE.InstancedMesh(s.keepG(blob(1, 0, 0.1, rng(2))), s.keepM(new THREE.MeshStandardMaterial({ color: 0xf4fdff, emissive: 0x6a7a80, roughness: 1 })), K);
  foam.frustumCulled = false;
  s.root.add(foam);
  const o = new THREE.Object3D();
  s.anim.push((t) => {
    map.offset.y = t * 0.9;
    for (let i = 0; i < K; i++) {
      const k = 0.5 + 0.5 * Math.sin(t * 4 + i * 2.1);
      o.position.set(end[0] + (i / (K - 1) - 0.5) * width * 1.5, end[1] + 0.02 + k * 0.025, end[2] + 0.03 + (i % 2) * 0.06);
      o.scale.setScalar(width * (0.13 + k * 0.09));
      o.updateMatrix();
      foam.setMatrixAt(i, o.matrix);
    }
    foam.instanceMatrix.needsUpdate = true;
  });
}
