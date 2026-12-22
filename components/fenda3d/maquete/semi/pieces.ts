import * as THREE from 'three';
import { Scene, chamfer, cyl, cone, blob, tris, paint, join, type Color, type V3 } from './kit';
import { rng } from './tex';

// Construções e objetos em unidades de pessoa (pessoa = 1, porta = 1,2). Origem no chão, frente em +z.

const TRIM = 0xfff3dc, WOOD = 0x8a5a36, DARK = 0x4a3426, STONE = 0xc2b6a4;
const GLASS = 0x4f7ea3;

export function windowAt(s: Scene, x: number, y: number, z: number, ry: number, w = 0.5, h = 0.55, shutters?: Color): void {
  const c = Math.cos(ry), n = Math.sin(ry);
  const at = (dx: number, dy: number, dz: number): V3 => [x + c * dx + n * dz, y + dy, z - n * dx + c * dz];
  s.slab('paint', w + 0.14, h + 0.14, 0.08, TRIM, at(0, 0, 0.02), [0, ry, 0]);
  s.slab('glass', w, h, 0.04, GLASS, at(0, 0, 0.06), [0, ry, 0]);
  s.add('trim', new THREE.PlaneGeometry(0.05, h), TRIM, { p: at(0, 0, 0.082), r: [0, ry, 0] });
  s.add('trim', new THREE.PlaneGeometry(w, 0.05), TRIM, { p: at(0, 0.03, 0.084), r: [0, ry, 0] });
  s.slab('wood', w + 0.24, 0.07, 0.15, WOOD, at(0, -h / 2 - 0.1, 0.06), [0, ry, 0]);
  if (shutters !== undefined) for (const e of [-1, 1]) s.slab('wood', 0.17, h + 0.08, 0.05, shutters, at(e * (w / 2 + 0.18), 0, 0.04), [0, ry, 0]);
}

export function door(s: Scene, x: number, z: number, color: Color = WOOD, w = 0.66, h = 1.2): void {
  s.box('paint', w + 0.2, h + 0.1, 0.1, TRIM, [x, (h + 0.1) / 2 + 0.12, z + 0.02], undefined, 0.03);
  s.slab('wood', w, h, 0.06, color, [x, h / 2 + 0.12, z + 0.06]);
  s.slab('glass', 0.22, 0.2, 0.03, GLASS, [x, h * 0.78 + 0.12, z + 0.095]);
  s.slab('paint', 0.07, 0.07, 0.06, 0xffd45c, [x + w * 0.3, h * 0.48 + 0.12, z + 0.1]);
  s.box('stone', w + 0.36, 0.13, 0.34, STONE, [x, 0.065, z + 0.2], undefined, 0.04);
}

/** telhado de duas águas com cumeeira ao longo de x: base em y, meia-largura hw, meia-profundidade hd */
export function gable(s: Scene, w: number, d: number, y: number, h: number, roof: Color, wall: Color, over = 0.24): void {
  const hw = w / 2, hd = d / 2, t = 0.11;
  s.add('paint', tris([
    [[hw, y, hd], [hw, y, -hd], [hw, y + h, 0]],
    [[-hw, y, -hd], [-hw, y, hd], [-hw, y + h, 0]],
  ]), wall);
  const run = hd + over, drop = (over * h) / hd, len = Math.hypot(run, h + drop), ang = Math.atan2(h + drop, run);
  const W = w + over * 1.4;
  for (const e of [-1, 1]) {
    const g = new THREE.BoxGeometry(W, t, len).toNonIndexed();
    const p = g.getAttribute('position'), uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 0.9, p.getZ(i) * -e * 0.9);
    g.userData.uv = true;
    s.add('roof', g, roof, { p: [0, y + (h - drop) / 2 + t / 2, (e * run) / 2], r: [e * ang, 0, 0] });
  }
  s.box('paint', W + 0.04, 0.13, 0.2, DARK, [0, y + h + t * 0.75, 0], undefined, 0.04);
}

export function chimney(s: Scene, x: number, y: number, z: number, smokes = true): void {
  s.box('stone', 0.34, 0.9, 0.34, 0xb0654a, [x, y, z], undefined, 0.03);
  s.box('stone', 0.44, 0.13, 0.44, STONE, [x, y + 0.5, z], undefined, 0.03);
  if (smokes) {
    const p = s.point(x, y + 0.65, z), q = s.point(x, y + 1.65, z);
    s.chimneys.push({ x: p.x, y: p.y, z: p.z, s: q.y - p.y });
  }
}

export type House = { w?: number; d?: number; floors?: number; roofH?: number; wall?: Color; roof?: Color; doorColor?: Color; shutters?: Color; smoke?: boolean; awning?: Color; flat?: boolean };

export function house(s: Scene, o: House = {}): void {
  const { w = 3, d = 2.4, floors = 1, roofH = 1.25, wall = 0xfbe7c6, roof = 0xc8553d, doorColor = WOOD, shutters, smoke = true, awning, flat = false } = o;
  const fh = 1.5, H = floors * fh + 0.2, hw = w / 2, hd = d / 2;
  s.box('stone', w + 0.14, 0.32, d + 0.14, STONE, [0, 0.16, 0], undefined, 0.07);
  s.box('paint', w, H, d, wall, [0, H / 2 + 0.14, 0], undefined, 0.09, 0.2);
  for (const x of [-1, 1]) for (const z of [-1, 1]) s.slab('wood', 0.13, H, 0.13, DARK, [x * (hw - 0.04), H / 2 + 0.14, z * (hd - 0.04)]);
  for (let f = 1; f <= floors; f++) s.slab('wood', w + 0.08, 0.1, d + 0.08, DARK, [0, f * fh + 0.2, 0]);
  const dx = w > 2.6 ? 0 : -w * 0.2;
  door(s, dx, hd, doorColor);
  for (let f = 0; f < floors; f++) {
    const y = 0.98 + f * fh;
    const front = f === 0 ? (w > 2.6 ? [-w * 0.31, w * 0.31] : [w * 0.24]) : [-w * 0.28, w * 0.28];
    for (const x of front) windowAt(s, x, y, hd, 0, 0.5, 0.55, shutters);
    windowAt(s, 0, y, -hd, Math.PI, 0.7);
    windowAt(s, hw, y, 0, Math.PI / 2);
    windowAt(s, -hw, y, 0, -Math.PI / 2);
  }
  if (awning !== undefined) {
    const n = Math.max(3, Math.round(w / 0.42)), seg = w / n;
    for (let k = 0; k < n; k++) s.slab('paint', seg * 0.98, 0.08, 0.72, k % 2 ? TRIM : awning, [-hw + (k + 0.5) * seg, 1.6, hd + 0.3], [0.42, 0, 0]);
  }
  if (flat) {
    s.box('paint', w + 0.2, 0.22, d + 0.2, roof, [0, H + 0.22, 0], undefined, 0.07);
    s.box('paint', w - 0.2, 0.08, d - 0.2, 0x8d877e, [0, H + 0.34, 0], undefined, 0.02);
    s.box('wood', 0.7, 0.45, 0.6, WOOD, [-w * 0.18, H + 0.55, 0]);
  } else {
    gable(s, w, d, H + 0.14, roofH, roof, wall);
    chimney(s, w * 0.27, H + roofH * 0.62, -d * 0.18, smoke);
  }
}

export function lamp(s: Scene, x: number, z: number, y = 0): void {
  s.add('paint', cyl(0.045, 0.07, 1.7, 6), 0x34404a, { p: [x, y + 0.85, z] });
  s.slab('glass', 0.24, 0.26, 0.24, 0xffe9b0, [x, y + 1.82, z]);
  s.add('paint', cone(0.24, 0.17, 4), 0x2c363e, { p: [x, y + 2.04, z], r: [0, Math.PI / 4, 0] });
  s.pools.push(s.world({ p: [x, y + 0.06, z], s: 1.5 }));
}

export function bench(s: Scene, x: number, z: number, ry: number): void {
  s.at(x, 0, z, ry, 1, () => {
    s.box('wood', 1.1, 0.1, 0.4, WOOD, [0, 0.42, 0], undefined, 0.03);
    s.box('wood', 1.1, 0.34, 0.08, WOOD, [0, 0.72, -0.2], [-0.15, 0, 0], 0.03);
    for (const e of [-1, 1]) s.slab('paint', 0.09, 0.42, 0.36, 0x3a3f45, [e * 0.46, 0.21, 0]);
  });
}

export function crate(s: Scene, x: number, y: number, z: number, k = 0.45, ry = 0.3): void {
  s.box('wood', k, k, k, 0xc79358, [x, y + k / 2, z], [0, ry, 0], k * 0.1);
  s.slab('wood', k * 1.03, k * 0.12, k * 1.03, WOOD, [x, y + k / 2, z], [0, ry, 0]);
}

export function barrel(s: Scene, x: number, y: number, z: number): void {
  s.add('wood', cyl(0.2, 0.2, 0.55, 10), 0xa9703f, { p: [x, y + 0.275, z] });
  for (const h of [0.12, 0.43]) s.add('paint', cyl(0.212, 0.212, 0.05, 10, true), 0x55504a, { p: [x, y + h, z] });
}

export function fence(s: Scene, a: [number, number], b: [number, number], color: Color = TRIM): void {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), n = Math.max(1, Math.round(len / 0.55)), ry = -Math.atan2(dz, dx);
  for (let i = 0; i <= n; i++) s.slab('wood', 0.11, 0.6, 0.11, color, [a[0] + (dx * i) / n, 0.3, a[1] + (dz * i) / n], [0, ry, 0]);
  for (const h of [0.24, 0.46]) s.slab('wood', len, 0.08, 0.05, color, [a[0] + dx / 2, h, a[1] + dz / 2], [0, ry, 0]);
}

export function stall(s: Scene, x: number, z: number, ry: number, color: Color): void {
  s.at(x, 0, z, ry, 1, () => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) s.slab('wood', 0.09, 1.5 - (b > 0 ? 0.16 : 0), 0.09, WOOD, [a * 0.75, (1.5 - (b > 0 ? 0.16 : 0)) / 2, b * 0.45]);
    s.box('wood', 1.6, 0.55, 0.62, 0xb9844e, [0, 0.3, 0.14], undefined, 0.05);
    for (let k = 0; k < 6; k++) s.slab('paint', 0.3, 0.07, 1.2, k % 2 ? TRIM : color, [-0.75 + k * 0.3, 1.5, 0], [0.16, 0, 0]);
    const fruit = [0xf29a2e, 0xd8402f, 0x8cc043, 0xf2cf3c];
    for (let k = 0; k < 4; k++) {
      s.slab('wood', 0.34, 0.12, 0.42, WOOD, [-0.57 + k * 0.38, 0.63, 0.16]);
      for (let j = 0; j < 3; j++) s.add('paint', new THREE.IcosahedronGeometry(0.1, 0), fruit[k], { p: [-0.57 + k * 0.38 + (j - 1) * 0.08, 0.73, 0.16 + (j % 2) * 0.1 - 0.05] });
    }
  });
}

export function fountain(s: Scene, x: number, z: number): void {
  s.at(x, 0, z, 0, 1, () => {
    s.add('stone', cyl(1.3, 1.42, 0.42, 16), STONE, { p: [0, 0.21, 0] });
    s.add('paint', cyl(1.12, 1.12, 0.05, 16), 0x55c3d8, { p: [0, 0.43, 0] });
    s.add('stone', cyl(0.2, 0.3, 1.1, 10), STONE, { p: [0, 0.9, 0] });
    s.add('stone', cyl(0.62, 0.3, 0.24, 14), STONE, { p: [0, 1.5, 0] });
    s.add('paint', cyl(0.5, 0.5, 0.05, 14), 0x7fd6e6, { p: [0, 1.63, 0] });
    s.add('paint', cone(0.14, 0.62, 8), 0xd9f6fc, { p: [0, 1.95, 0] });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      s.rod('paint', [Math.cos(a) * 0.55, 1.58, Math.sin(a) * 0.55], [Math.cos(a) * 0.82, 0.46, Math.sin(a) * 0.82], 0.035, 0xbdebf4, 4);
    }
  });
}

export function well(s: Scene, x: number, z: number): void {
  s.at(x, 0, z, 0.3, 1, () => {
    s.add('stone', cyl(0.55, 0.6, 0.6, 10), STONE, { p: [0, 0.3, 0] });
    s.add('paint', cyl(0.4, 0.4, 0.05, 10), 0x2a5566, { p: [0, 0.6, 0] });
    for (const e of [-1, 1]) s.slab('wood', 0.1, 1.5, 0.1, WOOD, [e * 0.5, 0.75, 0]);
    s.add('roof', cone(0.9, 0.55, 4), 0xc8553d, { p: [0, 1.72, 0], r: [0, Math.PI / 4, 0] });
  });
}

export function flag(s: Scene, x: number, y: number, z: number, color: Color, h = 1.4): void {
  s.add('paint', cyl(0.04, 0.04, h, 5), 0x4a4038, { p: [x, y + h / 2, z] });
  const a = [x, y + h, z], b = [x + 0.75, y + h - 0.2, z + 0.06], c = [x, y + h - 0.45, z];
  s.add('paint', tris([[a, b, c], [a, c, b]]), color);
}

// ---------- pessoas ----------
export type Pose = { x: number; y: number; z: number; yaw: number; walk: number; fight?: number; sit?: boolean };
export type Actor = (t: number) => Pose;

const SHIRTS = [0x2f7fd1, 0xd0463b, 0xf2b736, 0x3fa06a, 0x8a5cc4, 0xf4f1e8, 0x1f9e9a, 0xef7a3a];
const PANTS = [0x2c3242, 0x4a3a2e, 0x3d4f6b, 0x55565c];
const SKINS = [0xf2c6a0, 0xc88c64, 0x8d5c3d, 0xe6b088];
const HAIRS = [0x2a1d15, 0x63401f, 0x17161a, 0xcf9d48, 0xa2442a];

/** caminho de ida e volta por uma linha */
export function walk(line: [number, number][], height: (x: number, z: number) => number, speed: number, phase: number): Actor {
  const len: number[] = [0];
  for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const L = len[len.length - 1];
  return (t) => {
    let u = (t * speed + phase * L) % (2 * L);
    const back = u > L;
    if (back) u = 2 * L - u;
    let i = 1;
    while (i < line.length - 1 && len[i] < u) i++;
    const a = line[i - 1], b = line[i], k = (u - len[i - 1]) / (len[i] - len[i - 1] || 1);
    const x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k;
    return { x, y: height(x, z), z, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) + (back ? Math.PI : 0), walk: 1 };
  };
}

export const stand = (x: number, y: number, z: number, yaw: number, sit = false): Actor => (t) => ({ x, y, z, yaw: yaw + Math.sin(t * 0.6 + x * 9) * 0.2, walk: 0, sit });

export function people(s: Scene, size: number, actors: Actor[], cast: boolean, shirts: number[] = [], lite = false): void {
  const n = actors.length;
  const mat = s.std({ roughness: 0.75 });
  const mesh = (geo: THREE.BufferGeometry, count: number) => {
    const m = new THREE.InstancedMesh(s.keepG(geo), mat, count);
    m.frustumCulled = false;
    m.castShadow = cast && (geo.userData.cast as boolean);
    s.root.add(m);
    return m;
  };
  const casts = (g: THREE.BufferGeometry) => { g.userData.cast = true; return g; };
  const torso = mesh(lite ? paint(chamfer(0.46, 0.46, 0.3, 0.08), 0xffffff, { p: [0, 0.6, 0] }) : casts(join([
    paint(chamfer(0.36, 0.36, 0.22, 0.06), 0xffffff, { p: [0, 0.59, 0] }),
    paint(chamfer(0.1, 0.34, 0.12, 0.03), 0xe6e6e6, { p: [-0.235, 0.58, 0], r: [0, 0, -0.14] }),
    paint(chamfer(0.1, 0.34, 0.12, 0.03), 0xe6e6e6, { p: [0.235, 0.58, 0], r: [0, 0, 0.14] }),
  ])), n);
  const head = mesh(paint(blob(lite ? 0.2 : 0.16, lite ? 0 : 1, 0, rng(1)), 0xffffff, { p: [0, 0.91, 0] }), n);
  const hair = mesh(paint(new THREE.SphereGeometry(lite ? 0.215 : 0.175, lite ? 5 : 7, lite ? 2 : 3, 0, Math.PI * 2, 0, Math.PI * 0.55), 0xffffff, { p: [0, 0.93, -0.015], r: [-0.3, 0, 0] }), n);
  const leg = mesh(lite ? paint(new THREE.BoxGeometry(0.16, 0.43, 0.18), 0xffffff, { p: [0, -0.215, 0] }) : casts(paint(chamfer(0.13, 0.43, 0.15, 0.03), 0xffffff, { p: [0, -0.215, 0] })), n * 2);
  const pick = <T>(l: T[]) => l[Math.floor(s.rand() * l.length)];
  const color = new THREE.Color();
  for (let i = 0; i < n; i++) {
    torso.setColorAt(i, color.set(shirts[i] ?? pick(SHIRTS)));
    head.setColorAt(i, color.set(pick(SKINS)));
    hair.setColorAt(i, color.set(pick(HAIRS)));
    const p = pick(PANTS);
    leg.setColorAt(i * 2, color.set(p));
    leg.setColorAt(i * 2 + 1, color.set(p));
  }
  const root = new THREE.Matrix4(), m = new THREE.Matrix4(), l = new THREE.Matrix4(), r = new THREE.Matrix4(), v = new THREE.Vector3();
  s.anim.push((t) => {
    actors.forEach((a, i) => {
      const p = a(t);
      const sw = p.walk ? Math.sin(t * 7 + i) * 0.6 : 0;
      const hop = p.walk ? Math.abs(Math.cos(t * 7 + i)) * 0.04 : p.fight ? Math.abs(Math.sin(t * 5 + p.fight)) * 0.08 : 0;
      root.makeRotationY(p.yaw).setPosition(p.x, p.y + (hop - (p.sit ? 0.34 : 0)) * size, p.z);
      root.scale(v.set(size, size, size));
      m.copy(root);
      if (p.fight) m.multiply(r.makeRotationX(0.18 + Math.max(0, Math.sin(t * 5 + p.fight * 2)) * 0.25));
      torso.setMatrixAt(i, m);
      head.setMatrixAt(i, m);
      hair.setMatrixAt(i, m);
      for (const e of [0, 1]) {
        l.copy(root).multiply(m.makeTranslation(e ? 0.09 : -0.09, 0.43, 0)).multiply(r.makeRotationX(p.sit ? -1.45 : e ? sw : -sw));
        leg.setMatrixAt(i * 2 + e, l);
      }
    });
    for (const x of [torso, head, hair, leg]) x.instanceMatrix.needsUpdate = true;
  });
}

// ---------- barcos ----------
function hull(): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.moveTo(-0.45, -1.0); sh.lineTo(0.45, -1.0); sh.quadraticCurveTo(0.68, 0.35, 0, 1.3); sh.quadraticCurveTo(-0.68, 0.35, -0.45, -1.0);
  return new THREE.ExtrudeGeometry(sh, { depth: 0.38, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 1, curveSegments: 4 }).rotateX(Math.PI / 2).translate(0, 0.3, 0);
}

export type Boat = { x: number; y: number; z: number; ry: number; s: number; sail?: number; color: Color };

/** barcos balançando na água (um InstancedMesh para os veleiros, outro para os botes) */
export function boats(s: Scene, list: Boat[]): void {
  const mat = s.std({ map: s.maps.wood, side: THREE.DoubleSide });
  const cloth = s.std({ side: THREE.DoubleSide });
  const make = (geo: THREE.BufferGeometry, m: THREE.Material, items: Boat[], colors: Color[]) => {
    if (!items.length) return;
    const mesh = new THREE.InstancedMesh(s.keepG(geo), m, items.length);
    const c = new THREE.Color();
    items.forEach((_, i) => mesh.setColorAt(i, c.set(colors[i])));
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    s.root.add(mesh);
    const o = new THREE.Object3D();
    s.anim.push((t) => {
      items.forEach((b, i) => {
        o.position.set(b.x, b.y + Math.sin(t * 1.6 + b.x * 3) * 0.04 * b.s, b.z);
        o.rotation.set(Math.sin(t * 1.3 + i) * 0.03, b.ry, Math.sin(t * 1.7 + b.z * 2) * 0.05, 'YXZ');
        o.scale.setScalar(b.s);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  };
  const body = join([
    paint(hull(), 0xffffff),
    paint(chamfer(0.82, 0.08, 1.5, 0.02), 0x6b4a32, { p: [0, 0.31, -0.1] }),
    paint(chamfer(0.9, 0.1, 0.24, 0.03), 0xe8d3a8, { p: [0, 0.38, -0.45] }),
  ]);
  make(body, mat, list, list.map((b) => b.color));
  const sails = list.filter((b) => b.sail !== undefined);
  const rig = join([
    paint(cyl(0.05, 0.06, 2.5, 6), 0xb88a5a, { p: [0, 1.5, 0.1] }),
    paint(tris([[[0, 2.7, 0.14], [0.06, 0.65, 0.16], [0.05, 0.65, 1.15]], [[0, 2.5, 0.04], [-0.04, 0.7, 0.02], [0.18, 0.72, -0.95]]]), 0xffffff),
  ]);
  make(rig, cloth, sails, sails.map((b) => b.sail!));
}

/** píer de tábuas do ponto a ao b, com o piso na altura y */
export function pier(s: Scene, a: [number, number], b: [number, number], y: number, w: number, depth: number): void {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), ry = Math.atan2(dx, dz);
  s.at(a[0], y, a[1], ry, 1, () => {
    const n = Math.round(len / 0.34);
    for (let i = 0; i < n; i++) s.slab('wood', w, 0.11, (len / n) * 0.9, i % 2 ? 0xc99860 : 0xb8854f, [0, -0.055, (len / n) * (i + 0.5)]);
    const m = Math.max(2, Math.round(len / 1.3));
    for (let i = 0; i <= m; i++) for (const e of [-1, 1]) {
      s.add('wood', cyl(0.06, 0.06, depth + 0.1, 6), 0x7a5234, { p: [e * (w / 2), 0.07 - (depth + 0.1) / 2, (len * i) / m] });
    }
  });
}

/** ponte de madeira e pedra em arco, ao longo de x, centrada na origem */
export function bridge(s: Scene, len: number, w: number, rise: number): void {
  const n = 9;
  const yAt = (x: number) => 0.06 + rise * Math.max(0, 1 - ((2 * x) / len) ** 2);
  for (let i = 0; i < n; i++) {
    const x0 = -len / 2 + (i * len) / n, x1 = x0 + len / n, y0 = yAt(x0), y1 = yAt(x1);
    const ang = Math.atan2(y1 - y0, len / n), l = Math.hypot(y1 - y0, len / n) * 1.04, c: V3 = [(x0 + x1) / 2, (y0 + y1) / 2 - 0.09, 0];
    s.slab('wood', l, 0.18, w, i % 2 ? 0xc69258 : 0xb4804a, c, [0, 0, ang]);
    for (const e of [-1, 1]) {
      s.slab('stone', l, 0.3, 0.2, STONE, [c[0], c[1] + 0.02, (e * w) / 2], [0, 0, ang]);
      s.slab('wood', l, 0.09, 0.11, DARK, [c[0], c[1] + 0.72, (e * w) / 2], [0, 0, ang]);
      s.slab('wood', 0.11, 0.62, 0.11, DARK, [x0, y0 + 0.34, (e * w) / 2]);
    }
  }
  for (const e of [-1, 1]) {
    s.slab('wood', 0.11, 0.62, 0.11, DARK, [len / 2, yAt(len / 2) + 0.34, (e * w) / 2]);
    s.box('stone', 0.45, 0.85, w + 0.3, STONE, [e * len * 0.2, -0.22, 0], undefined, 0.08);
  }
}

// ---------- fumaça ----------
export function smoke(s: Scene, size: number): void {
  const list = s.chimneys.filter((_, i) => i % 3 === 0);
  if (!list.length) return;
  const N = 3;
  const mat = s.keepM(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.28, depthWrite: false, emissive: 0x555555 }));
  const geo = s.keepG(blob(1, 0, 0.05, rng(4)));
  const mesh = new THREE.InstancedMesh(geo, mat, list.length * N);
  mesh.frustumCulled = false;
  s.root.add(mesh);
  const o = new THREE.Object3D();
  s.anim.push((t) => {
    list.forEach((c, j) => {
      for (let i = 0; i < N; i++) {
        const u = (t * 0.22 + i / N + j * 0.37) % 1;
        o.position.set(c.x + u * u * 1.2 * c.s + Math.sin(u * 6 + j) * 0.08 * c.s, c.y + u * 1.9 * c.s, c.z + u * 0.3 * c.s);
        o.scale.setScalar(size * (0.08 + u * 0.19) * (u > 0.75 ? (1 - u) * 4 : 1));
        o.updateMatrix();
        mesh.setMatrixAt(j * N + i, o.matrix);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
}

export { chamfer, cyl, cone, blob };
