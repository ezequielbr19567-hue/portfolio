import * as THREE from 'three';
import type { Stage } from '../semi';
import { STAIR } from '../semi';

/** altura do tablado do ringue */
export const RING_H = 0.36;

// ---------- ilha: farol no alto da escada ----------
export function farol(s: Stage): void {
  const y = s.y0, z = STAIR.end - 0.34;
  const tower = (r0: number, r1: number, h0: number, h1: number, color: number, shade = 0) =>
    s.solid.add(new THREE.CylinderGeometry(r1, r0, h1 - h0, 20), color, { p: [0, y + (h0 + h1) / 2, z], shade });
  tower(0.56, 0.54, 0, 0.2, 0x6f6a63);
  const at = (h: number) => 0.5 - (h - 0.2) * 0.085;
  const bands = [0.2, 0.62, 1.04, 1.46, 1.88];
  for (let i = 0; i < 4; i++) tower(at(bands[i]), at(bands[i + 1]), bands[i], bands[i + 1], i % 2 ? 0xf6efe0 : 0x2c8a90, 0.12);
  // porta voltada para o patamar da escada e janelinhas acesas
  s.solid.box(0.34, 0.46, 0.06, 0x3a2a20, [0, y + STAIR.h + 0.23, z + 0.41]);
  s.lit.box(0.26, 0.38, 0.03, 0xffd08a, [0, y + STAIR.h + 0.2, z + 0.435]);
  for (const [a, h] of [[2.2, 0.8], [4.0, 1.25], [1.3, 1.6]]) {
    const r = at(h) + 0.005, p: [number, number, number] = [Math.sin(a) * r, y + h, z + Math.cos(a) * r];
    s.solid.box(0.17, 0.22, 0.05, 0x3a2a20, p, [0, a, 0]);
    s.lit.box(0.11, 0.16, 0.06, 0xffd08a, p, [0, a, 0]);
  }
  // galeria, vidro e cúpula
  tower(0.42, 0.5, 1.84, 1.91, 0x2a2622);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, b = ((k + 1) / 12) * Math.PI * 2, r = 0.47;
    s.metal.rod([Math.sin(a) * r, y + 1.91, z + Math.cos(a) * r], [Math.sin(a) * r, y + 2.08, z + Math.cos(a) * r], 0.012, 0xe6e6e6, 5);
    s.metal.rod([Math.sin(a) * r, y + 2.08, z + Math.cos(a) * r], [Math.sin(b) * r, y + 2.08, z + Math.cos(b) * r], 0.014, 0xf4f4f4, 5);
  }
  s.lit.cyl(0.2, 0.2, 0.3, 0xffdf94, [0, y + 2.06, z], 10);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    s.solid.box(0.03, 0.32, 0.03, 0x2a2622, [Math.sin(a) * 0.23, y + 2.06, z + Math.cos(a) * 0.23], [0, a, 0]);
  }
  s.solid.cyl(0.04, 0.33, 0.24, 0xd8553a, [0, y + 2.33, z], 14);
  s.metal.add(new THREE.SphereGeometry(0.05, 8, 6), 0xffe08a, { p: [0, y + 2.47, z] });
  s.shadows.push({ x: 0, z, rx: 0.95, rz: 0.9, a: 0.5 });

  // facho girando
  const mat = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, vertexColors: true });
  const len = 2.3, cone = new THREE.ConeGeometry(0.34, len, 12, 1, true).rotateZ(Math.PI / 2).translate(len / 2, 0, 0);
  const p = cone.getAttribute('position'), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) col.fill(Math.max(0, 1 - p.getX(i) / len), i * 3, i * 3 + 3);
  cone.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const beam = new THREE.InstancedMesh(cone, mat, 2);
  beam.setMatrixAt(0, new THREE.Matrix4());
  beam.setMatrixAt(1, new THREE.Matrix4().makeRotationY(Math.PI));
  beam.position.set(0, y + 2.06, z);
  beam.frustumCulled = beam.visible = false;
  s.group.add(beam);
  s.anim.push((t) => { beam.rotation.y = t * 0.8; });
  s.night.push((on) => { beam.visible = on; mat.opacity = on ? 0.5 : 0; });
}

// ---------- cidade: trem parado na plataforma ----------
export function metro(s: Stage): void {
  const { a, y0: y } = s, cx = a - 0.72, half = a * Math.SQRT2 - cx - 0.42 - 0.06, L = half * 2, W = 0.72;
  // via rebaixada, trilhos e faixa tátil
  s.solid.box(W + 0.24, 0.016, L + 0.36, 0x2b2d30, [cx, y + 0.008, 0]);
  for (let k = 0; k < 9; k++) s.solid.box(W + 0.1, 0.02, 0.09, 0x5a4a3c, [cx, y + 0.016, -half + (k + 0.5) * (L / 9)]);
  for (const e of [-1, 1]) s.metal.box(0.04, 0.05, L + 0.34, 0xc4c7cc, [cx + e * 0.25, y + 0.035, 0]);
  for (let k = 0; k < Math.floor(L / 0.17); k++) s.solid.box(0.13, 0.022, 0.14, 0xf0be3c, [cx - W / 2 - 0.24, y + 0.011, -half + 0.085 + k * 0.17]);
  // caixa do trem
  const body = 0xdfe4e8, blue = 0x2468b8, dark = 0x1d2024;
  s.solid.box(W - 0.1, 0.14, L - 0.12, dark, [cx, y + 0.13, 0]);
  s.solid.box(W, 0.26, L, blue, [cx, y + 0.31, 0], undefined, 0.25);
  s.solid.box(W + 0.006, 0.045, L + 0.006, 0xf0be3c, [cx, y + 0.45, 0]);
  s.solid.box(W, 0.44, L, body, [cx, y + 0.68, 0]);
  const roof = new THREE.CylinderGeometry(W / 2, W / 2, L, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.42, 1);
  s.solid.add(roof, 0xb9c1c8, { p: [cx, y + 0.9, 0] });
  for (const z of [-0.3, 0.3]) {
    s.solid.box(0.34, 0.08, 0.5, 0x8c959d, [cx, y + 1.06, z * L]);
    for (let k = 0; k < 4; k++) s.solid.box(0.28, 0.01, 0.04, 0x4c545b, [cx, y + 1.105, z * L - 0.17 + k * 0.11]);
  }
  // portas, janelas e letreiro dos dois lados
  const cell = L / 7;
  for (const e of [-1, 1]) for (let k = 0; k < 7; k++) {
    const z = -half + (k + 0.5) * cell, x = cx + (e * W) / 2;
    if (k % 2) {
      s.solid.box(0.03, 0.72, cell * 0.86, 0xf0be3c, [x, y + 0.53, z]);
      for (const d of [-1, 1]) s.lit.box(0.04, 0.32, cell * 0.28, 0xfff0c4, [x, y + 0.69, z + d * cell * 0.21]);
      s.solid.box(0.045, 0.72, 0.014, dark, [x, y + 0.53, z]);
    } else {
      s.solid.box(0.02, 0.33, cell * 0.88, dark, [x, y + 0.7, z]);
      s.lit.box(0.03, 0.26, cell * 0.76, 0xffe9b0, [x, y + 0.7, z]);
      // passageiros em silhueta
      if ((k + (e > 0 ? 2 : 0)) % 4 === 0) {
        s.solid.box(0.035, 0.1, 0.13, 0x3a4a63, [x, y + 0.62, z]);
        s.solid.add(new THREE.SphereGeometry(0.05, 8, 6), 0x5a3820, { p: [x, y + 0.715, z], s: [0.4, 1, 1] });
      }
    }
  }
  // frente e traseira
  for (const e of [-1, 1]) {
    const z = e * (half + 0.004);
    s.solid.box(W * 0.8, 0.32, 0.02, dark, [cx, y + 0.7, z]);
    s.lit.box(W * 0.6, 0.06, 0.03, 0xffa646, [cx, y + 0.93, z]);
    for (const d of [-1, 1]) s.lit.box(0.12, 0.07, 0.03, e > 0 ? 0xfff6d8 : 0xff5040, [cx + d * 0.23, y + 0.33, z]);
  }
  s.shadows.push({ x: cx, z: 0, rx: 0.85, rz: half * 1.25, a: 0.5 });
  for (const z of [-0.3, 0.3]) s.lamps.push({ x: cx - 0.75, z: z * L, rx: 0.5, rz: 0.6, a: 0.25 });
}

// ---------- arena: ringue octogonal com cordas e coroa de luzes ----------
export function ringue(s: Stage): void {
  const y = s.y0, R = 1.12, C = Math.cos(Math.PI / 8);
  const oct = (r: number, h0: number, h1: number, color: number, r2 = r) =>
    s.solid.add(new THREE.CylinderGeometry(r2, r, h1 - h0, 8, 1, false, Math.PI / 8), color, { p: [0, y + (h0 + h1) / 2, 0], shade: h1 - h0 > 0.1 ? 0.35 : 0 });
  oct(R + 0.1, 0, 0.27, 0x2a2430);
  oct(R + 0.13, 0.27, 0.33, 0xe0b04a);
  oct(R + 0.1, 0.33, RING_H - 0.006, 0xd9d2c2);
  const flat = (r0: number, r1: number, lift: number, color: number, seg = 8) =>
    s.solid.add((r0 ? new THREE.RingGeometry(r0, r1, seg, 1, Math.PI / 8) : new THREE.CircleGeometry(r1, seg, Math.PI / 8)).rotateX(-Math.PI / 2), color, { p: [0, y + RING_H + lift, 0] });
  flat(0, R - 0.04, -0.004, 0xf0e7d4);
  flat(0.42, 0.5, 0.003, 0xb83a34, 28);
  flat(0, 0.16, 0.003, 0xb83a34, 4);
  // saia do tablado com painéis alternados
  for (let i = 0; i < 8; i++) {
    const th = (i * Math.PI) / 4, d = (R + 0.1) * C + 0.006;
    s.solid.box(0.72, 0.17, 0.02, i % 2 ? 0x2458a8 : 0xb8322c, [Math.sin(th) * d, y + 0.14, Math.cos(th) * d], [0, th, 0]);
    s.solid.box(0.13, 0.1, 0.03, 0xf4e6bd, [Math.sin(th) * d, y + 0.14, Math.cos(th) * d], [0, th, 0]);
  }
  // postes, cordas e coroa de luminárias brancas
  const at = (i: number, r: number): [number, number] => [Math.sin((i + 0.5) * Math.PI / 4) * r, Math.cos((i + 0.5) * Math.PI / 4) * r];
  const H = 2.12;
  for (let i = 0; i < 8; i++) {
    const [x, z] = at(i, R), [u, w] = at(i + 1, R);
    const tall = i % 2 === 0;
    s.metal.cyl(0.035, 0.035, tall ? H - RING_H : 0.44, 0xd8dade, [x, y + RING_H + (tall ? H - RING_H : 0.44) / 2, z], 8);
    s.solid.cyl(0.062, 0.062, 0.4, i % 4 < 2 ? 0xd8322a : 0x2f6fd8, [x, y + RING_H + 0.22, z], 8);
    [0xd8322a, 0xf6f0e2, 0x2f6fd8].forEach((c, k) => s.solid.rod([x, y + RING_H + 0.13 + k * 0.125, z], [u, y + RING_H + 0.13 + k * 0.125, w], 0.017, c, 6));
    // trecho da coroa
    const th = ((i + 1) * Math.PI) / 4, d = R * C, len = 2 * R * Math.sin(Math.PI / 8) + 0.09;
    s.solid.box(len, 0.1, 0.2, 0x17130f, [Math.sin(th) * d, y + H, Math.cos(th) * d], [0, th, 0]);
    s.solid.box(len, 0.03, 0.215, 0xb8935c, [Math.sin(th) * d, y + H - 0.04, Math.cos(th) * d], [0, th, 0]);
    for (let k = -1; k <= 1; k++) {
      const o = k * len * 0.29;
      s.lit.box(len * 0.22, 0.02, 0.12, 0xfffaf0, [Math.sin(th) * d + Math.cos(th) * o, y + H + 0.055, Math.cos(th) * d - Math.sin(th) * o], [0, th, 0]);
      s.lit.box(len * 0.22, 0.02, 0.1, 0xfffaf0, [Math.sin(th) * d + Math.cos(th) * o, y + H - 0.055, Math.cos(th) * d - Math.sin(th) * o], [0, th, 0]);
    }
  }
  // degraus de acesso
  for (let k = 0; k < 2; k++) s.solid.box(0.5, 0.12 * (2 - k), 0.13, 0x8c867c, [0, y + 0.06 * (2 - k), (R + 0.1) * C + 0.2 - k * 0.13], undefined, 0.3);
  s.shadows.push({ x: 0, z: 0, rx: 1.75, rz: 1.75, a: 0.6 });

  // luz da coroa sobre o tablado
  const mat = new THREE.MeshBasicMaterial({ color: 0xffedc0, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.98, H - RING_H - 0.08, 8, 1, true, Math.PI / 8), mat);
  cone.position.y = y + (H + RING_H) / 2;
  cone.visible = false;
  s.group.add(cone);
  s.night.push((on) => { cone.visible = on; mat.opacity = on ? 0.12 : 0; });
}
