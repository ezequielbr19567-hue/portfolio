import * as THREE from 'three';
import { Scene, cyl, cone } from './kit';
import { canvas, tex } from './tex';
import { windowAt, door, gable, flag } from './pieces';

const STONE = 0xc2b6a4, DARK = 0x4a3426, TRIM = 0xfff3dc;

/** placa com letras, voltada para +z, nas coordenadas locais */
export function sign(s: Scene, text: string, x: number, y: number, z: number, w: number, h: number, fg = '#ffe6ad', bg = '#14110f'): void {
  const [c, g] = canvas(256, Math.round((256 * h) / w));
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#b89a62'; g.lineWidth = 8; g.strokeRect(4, 4, c.width - 8, c.height - 8);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 ${Math.round(c.height * 0.66)}px system-ui, sans-serif`;
  g.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 24);
  const map = s.keepT(tex(c, false));
  const mat = s.std({ map, vertexColors: false, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.15 });
  s.night.push((on) => { mat.emissiveIntensity = on ? 0.9 : 0.15; });
  const mesh = new THREE.Mesh(s.keepG(new THREE.PlaneGeometry(w, h)), mat);
  mesh.applyMatrix4(s.world({ p: [x, y, z] }));
  s.root.add(mesh);
}

/** igreja com torre do relógio; frente em +z */
export function church(s: Scene): void {
  const wall = 0xf6ead2, roof = 0x3f6f8f;
  s.box('stone', 3.1, 0.3, 3.9, STONE, [0, 0.15, -0.6], undefined, 0.07);
  s.box('paint', 2.8, 2.5, 3.6, wall, [0, 1.4, -0.6], undefined, 0.1, 0.18);
  s.at(0, 0, -0.6, Math.PI / 2, 1, () => gable(s, 3.6, 2.8, 2.65, 1.5, roof, wall, 0.2));
  for (const z of [-1.8, -0.9, 0]) for (const e of [-1, 1]) windowAt(s, e * 1.4, 1.5, z, (e * Math.PI) / 2, 0.36, 1.0);
  // torre
  s.box('paint', 1.6, 5.0, 1.5, wall, [0, 2.6, 1.15], undefined, 0.1, 0.12);
  for (const y of [3.0, 5.15]) s.box('stone', 1.84, 0.2, 1.74, STONE, [0, y, 1.15], undefined, 0.05);
  door(s, 0, 1.9, 0x7a3f2a, 0.8, 1.5);
  windowAt(s, 0, 2.4, 1.9, 0, 0.4, 0.6);
  for (const [dx, dz, ry] of [[0, 0.76, 0], [0.81, 0, Math.PI / 2], [-0.81, 0, -Math.PI / 2]]) {
    s.at(dx, 4.2, 1.15 + dz, ry, 1, () => {
      s.add('paint', cyl(0.56, 0.56, 0.08, 16), DARK, { r: [Math.PI / 2, 0, 0] });
      s.add('glass', cyl(0.46, 0.46, 0.1, 16), 0xfff6dc, { r: [Math.PI / 2, 0, 0] });
      s.slab('paint', 0.07, 0.34, 0.04, DARK, [0, 0.14, 0.08]);
      s.slab('paint', 0.26, 0.07, 0.04, DARK, [0.1, 0, 0.08]);
    });
  }
  s.add('roof', cone(1.28, 2.0, 4), roof, { p: [0, 6.22, 1.15], r: [0, Math.PI / 4, 0] });
  flag(s, 0, 7.1, 1.15, 0xf2b736, 0.9);
}

/** escola / mercado: dois andares, relógio no frontão */
export function school(s: Scene, label: string): void {
  const wall = 0xf4c95d;
  s.box('stone', 4.8, 0.3, 2.6, STONE, [0, 0.15, 0], undefined, 0.07);
  s.box('paint', 4.5, 3.0, 2.3, wall, [0, 1.65, 0], undefined, 0.1, 0.18);
  s.box('paint', 4.62, 0.14, 2.42, TRIM, [0, 1.72, 0], undefined, 0.04);
  gable(s, 4.5, 2.3, 3.15, 1.2, 0xb8503a, wall);
  door(s, 0, 1.15, 0x2f6a78, 0.9, 1.3);
  for (const x of [-1.65, -0.85, 0.85, 1.65]) { windowAt(s, x, 0.95, 1.15, 0, 0.5, 0.65); windowAt(s, x, 2.45, 1.15, 0, 0.5, 0.65); }
  for (const x of [-1.3, 0, 1.3]) windowAt(s, x, 2.45, -1.15, Math.PI, 0.5, 0.65);
  for (const e of [-1, 1]) windowAt(s, e * 2.25, 1.0, 0, (e * Math.PI) / 2);
  sign(s, label, 0, 2.3, 1.22, 1.5, 0.45, '#fff6dc', '#24508f');
  flag(s, -1.9, 3.9, 0, 0xd0463b, 1.2);
}

/** portal da vila sobre a rua: dois pilares de pedra, viga de madeira e telhadinho. A rua passa em z. */
export function gateway(s: Scene, half: number): void {
  for (const e of [-1, 1]) {
    s.box('stone', 0.62, 2.7, 0.62, STONE, [e * half, 1.35, 0], undefined, 0.07);
    s.box('stone', 0.78, 0.3, 0.78, 0xa89c8a, [e * half, 0.15, 0], undefined, 0.06);
    s.box('stone', 0.78, 0.2, 0.78, 0xa89c8a, [e * half, 2.75, 0], undefined, 0.05);
    s.slab('wood', 0.12, 1.1, 0.12, DARK, [e * (half - 0.5), 2.6, 0], [0, 0, e * 0.8]);
    for (const q of [-1, 1]) {
      s.slab('glass', 0.2, 0.28, 0.1, 0xffdf9c, [e * half, 2.05, q * 0.36]);
      s.pools.push(s.world({ p: [e * half, 0.08, q * 0.8], s: 1.2 }));
    }
  }
  s.box('wood', half * 2 + 0.9, 0.26, 0.4, 0x7a4f30, [0, 2.98, 0], undefined, 0.04);
  gable(s, half * 2 + 0.5, 0.7, 3.1, 0.75, 0xb8503a, 0xf6ead2, 0.16);
}

/** ponto de ônibus: abrigo de madeira com banco e placa; frente em +z */
export function busStop(s: Scene): void {
  s.box('stone', 2.1, 0.1, 0.95, 0xcfc4b0, [0, 0.05, 0], undefined, 0.03);
  for (const x of [-0.85, 0.85]) for (const z of [-0.32, 0.3]) s.slab('wood', 0.1, 1.6, 0.1, DARK, [x, 0.85, z]);
  s.slab('wood', 1.7, 1.0, 0.06, 0xb98552, [0, 0.95, -0.34]);
  s.box('roof', 2.1, 0.14, 1.05, 0x3f8a7a, [0, 1.72, 0], [0.12, 0, 0], 0.04);
  s.slab('wood', 1.4, 0.08, 0.3, 0x9c6b40, [0, 0.45, -0.14]);
  for (const x of [-0.6, 0.6]) s.slab('wood', 0.08, 0.4, 0.26, DARK, [x, 0.23, -0.14]);
  s.add('paint', cyl(0.05, 0.05, 1.9, 6), 0x34404a, { p: [1.25, 0.95, 0.3] });
  s.add('paint', cyl(0.3, 0.3, 0.07, 14), 0x2468b8, { p: [1.25, 1.95, 0.3], r: [Math.PI / 2, 0, 0] });
  s.slab('glass', 0.3, 0.18, 0.1, 0xffffff, [1.25, 1.96, 0.3]);
}

/** coreto do parque */
export function gazebo(s: Scene, x: number, z: number): void {
  s.at(x, 0, z, 0, 1, () => {
    s.add('stone', cyl(1.35, 1.45, 0.3, 8), STONE, { p: [0, 0.15, 0] });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      s.slab('paint', 0.12, 1.6, 0.12, TRIM, [Math.sin(a) * 1.15, 1.1, Math.cos(a) * 1.15]);
    }
    s.add('paint', cyl(1.4, 1.4, 0.14, 8), 0x3a7d6e, { p: [0, 1.95, 0] });
    s.add('roof', cone(1.55, 0.95, 8), 0x3f8a7a, { p: [0, 2.48, 0] });
    s.add('paint', new THREE.IcosahedronGeometry(0.14, 1), 0xffd45c, { p: [0, 3.05, 0] });
  });
}
