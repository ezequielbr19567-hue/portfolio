import * as THREE from 'three';
import { Scene, chamfer, cyl, cone, blob, paint, join, tris, type V3 } from './kit';
import { rng } from './tex';

// Vegetação e pedras em unidades de pessoa (pessoa = 1). Tudo instanciado.

const leafMat = (s: Scene) => s.std({ roughness: 0.82 });
const GREENS = [0xffffff, 0xe4f0d8, 0xfff2cf, 0xd8e8e0];
const pick = <T>(s: Scene, l: T[]) => l[Math.floor(s.rand() * l.length)];

export function pine(s: Scene, x: number, y: number, z: number, h: number): void {
  const it = s.proto('pine', () => ({
    geo: join([
      paint(cyl(0.035, 0.05, 0.24, 5), 0x6e4a32, { p: [0, 0.12, 0] }),
      paint(cone(0.27, 0.42, 7), 0x2f7a47, { p: [0, 0.37, 0] }, 0.35),
      paint(cone(0.21, 0.36, 7), 0x3b8a4e, { p: [0, 0.6, 0] }, 0.3),
      paint(cone(0.14, 0.3, 7), 0x4d9c56, { p: [0, 0.84, 0] }, 0.25),
    ]),
    mat: leafMat(s),
  }));
  s.put(it, { p: [x, y, z], r: [0, s.rand() * 6, 0], s: h }, pick(s, GREENS));
}

export function leafy(s: Scene, x: number, y: number, z: number, h: number, tint?: number): void {
  const it = s.proto('leafy', () => {
    const r = rng(11);
    return {
      geo: join([
        paint(cyl(0.04, 0.065, 0.45, 6), 0x7a5236, { p: [0, 0.22, 0] }),
        paint(blob(0.27, 1, 0.14, r), 0x5f9e42, { p: [0, 0.66, 0] }, 0.4),
        paint(blob(0.19, 0, 0.06, r), 0x72ae46, { p: [0.17, 0.57, 0.06] }, 0.35),
        paint(blob(0.2, 0, 0.06, r), 0x86bc4c, { p: [-0.11, 0.8, -0.06] }, 0.3),
      ]),
      mat: leafMat(s),
    };
  });
  s.put(it, { p: [x, y, z], r: [0, s.rand() * 6, 0], s: h }, tint ?? pick(s, GREENS));
}

export function palm(s: Scene, x: number, y: number, z: number, h: number, ry: number): void {
  const it = s.proto('palm', () => {
    const parts: THREE.BufferGeometry[] = [];
    let px = 0, py = 0;
    for (let i = 0; i < 7; i++) {
      const lean = i * 0.055;
      parts.push(paint(cyl(0.036 - i * 0.0025, 0.046 - i * 0.0025, 0.14, 7), i % 2 ? 0x9a7048 : 0x87603e, { p: [px, py + 0.068, 0], r: [0, 0, -lean] }));
      px += Math.sin(lean) * 0.135; py += Math.cos(lean) * 0.135;
    }
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const seg = (t: number): number[][] => {
        const r = t * 0.5, yy = Math.sin(t * 2.6) * 0.13 - t * t * 0.2, w = Math.sin(Math.PI * Math.min(0.92, t * 0.85 + 0.1)) * 0.085;
        const c = Math.cos(a), sn = Math.sin(a);
        return [[px + c * r - sn * w, py + yy - 0.02, sn * r + c * w], [px + c * r, py + yy + 0.02, sn * r], [px + c * r + sn * w, py + yy - 0.02, sn * r - c * w]];
      };
      const leaf: number[][][] = [];
      for (let i = 0; i < 4; i++) {
        const A = seg(i / 4), B = seg((i + 1) / 4);
        leaf.push([A[0], B[0], B[1]], [A[0], B[1], A[1]], [A[1], B[1], B[2]], [A[1], B[2], A[2]]);
      }
      parts.push(paint(tris(leaf), k % 2 ? 0x4ea04a : 0x66b352));
    }
    for (let k = 0; k < 3; k++) parts.push(paint(blob(0.038, 0, 0, rng(3)), 0x8a5a30, { p: [px + Math.cos(k * 2.1) * 0.04, py - 0.035, Math.sin(k * 2.1) * 0.04] }));
    return { geo: join(parts), mat: s.std({ side: THREE.DoubleSide, roughness: 0.8 }) };
  });
  s.put(it, { p: [x, y, z], r: [0, ry, 0], s: h });
}

export function bush(s: Scene, x: number, y: number, z: number, r: number, color = 0xffffff): void {
  const it = s.proto('bush', () => ({ geo: paint(blob(1, 1, 0.18, rng(5)), 0x5d9c40, {}, 0.45), mat: leafMat(s), cast: false }));
  s.put(it, { p: [x, y + r * 0.5, z], r: [0, s.rand() * 6, 0], s: [r, r * 0.8, r] }, color);
}

export function rock(s: Scene, x: number, y: number, z: number, r: number, color = 0xffffff): void {
  const it = s.proto('rock', () => {
    const g = blob(1, 1, 0.3, rng(9));
    g.computeVertexNormals();
    return { geo: paint(g, 0x9b958c, {}, 0.3), mat: s.std({ map: s.maps.stone, roughness: 0.95 }), cast: false };
  });
  s.put(it, { p: [x, y + r * 0.2, z], r: [s.rand() * 0.5, s.rand() * 6, s.rand() * 0.5], s: [r, r * 0.66, r * 0.86] }, color);
}

export function tuft(s: Scene, x: number, y: number, z: number, h: number): void {
  const it = s.proto('tuft', () => ({
    geo: join([0, 1, 2].map((k) => paint(cone(0.22, 1, 3), 0x6fae3c, { p: [Math.cos(k * 2.1) * 0.28, 0.4, Math.sin(k * 2.1) * 0.28], r: [Math.sin(k * 2.1) * 0.25, 0, -Math.cos(k * 2.1) * 0.25], s: [1, 0.8 + k * 0.15, 1] }, 0.3))),
    mat: leafMat(s), cast: false,
  }));
  s.put(it, { p: [x, y, z], r: [0, s.rand() * 6, 0], s: h });
}

export function flower(s: Scene, x: number, y: number, z: number, h: number): void {
  const it = s.proto('flower', () => ({
    geo: join([
      paint(tris([[[-0.07, 0, 0], [0.07, 0, 0], [0, 0.9, 0]], [[0.07, 0, 0], [-0.07, 0, 0], [0, 0.9, 0]]]), 0x5f8f3c),
      paint(new THREE.IcosahedronGeometry(0.3, 0), 0xffffff, { p: [0, 0.9, 0] }),
    ]),
    mat: leafMat(s), cast: false,
  }));
  s.put(it, { p: [x, y, z], s: h }, pick(s, [0xff8fb0, 0xffd23e, 0xfff4e0, 0xff7a55, 0xc99cf0]));
}

/** um pé de plantação */
export function crop(s: Scene, x: number, y: number, z: number, h: number, color: number): void {
  const it = s.proto('crop', () => ({
    geo: join([
      paint(cone(0.4, 1, 5), 0xffffff, { p: [0, 0.5, 0] }, 0.4),
      paint(chamfer(0.66, 0.3, 0.66, 0.1), 0xd8d8d8, { p: [0, 0.18, 0] }),
    ]),
    mat: leafMat(s), cast: false,
  }));
  s.put(it, { p: [x, y, z], r: [0, s.rand() * 6, 0], s: h }, color);
}

export const UP: V3 = [0, 1, 0];

/** pinheiro leve, para florestas grandes */
export function miniPine(s: Scene, x: number, y: number, z: number, h: number): void {
  const it = s.proto('miniPine', () => ({
    geo: join([
      paint(cyl(0.05, 0.06, 0.24, 3), 0x6e4a32, { p: [0, 0.12, 0] }),
      paint(cone(0.3, 0.62, 6), 0x2c7044, { p: [0, 0.48, 0] }, 0.35),
      paint(cone(0.21, 0.5, 6), 0x46904f, { p: [0, 0.78, 0] }, 0.3),
    ]),
    mat: leafMat(s),
  }));
  s.put(it, { p: [x, y, z], r: [0, s.rand() * 6, 0], s: h }, pick(s, GREENS));
}

/** árvore redonda leve */
export function miniTree(s: Scene, x: number, y: number, z: number, h: number, tint = 0xffffff): void {
  const it = s.proto('miniTree', () => ({
    geo: join([
      paint(cyl(0.05, 0.07, 0.4, 3), 0x7a5236, { p: [0, 0.2, 0] }),
      paint(blob(0.36, 1, 0.16, rng(21)), 0x6aa944, { p: [0, 0.66, 0] }, 0.45),
    ]),
    mat: leafMat(s),
  }));
  s.put(it, { p: [x, y, z], r: [0, s.rand() * 6, 0], s: h }, tint);
}
