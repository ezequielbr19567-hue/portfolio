import * as THREE from 'three';
import { Scene, chamfer, cyl, cone, tris, type Color } from './kit';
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

/** placa azul com um M branco em relevo, legível dos dois lados */
function emBlock(s: Scene, x: number, y: number, z: number, k: number): void {
  s.at(x, y, z, 0, k, () => {
    s.add('paint', chamfer(1, 1, 0.22, 0.07), 0x2468b8);
    for (const [ry, dz] of [[0, 0.12], [Math.PI, -0.12]]) s.at(0, 0, dz, ry, 1, () => {
      for (const e of [-1, 1]) {
        s.slab('glass', 0.13, 0.66, 0.03, 0xffffff, [e * 0.3, 0, 0]);
        s.slab('glass', 0.13, 0.46, 0.03, 0xffffff, [e * 0.13, 0.13, 0], [0, 0, -e * 0.72]);
      }
    });
  });
}

/** metrô: poço de escada na calçada e pavilhão com o acabamento do salão. Origem na boca da escada. */
export const METRO = { w: 1.7, z0: -0.5, z1: 2.1, depth: 1.6 };

export function metro(s: Scene): void {
  const { w, z0, z1, depth } = METRO, hw = w / 2;
  const WALL = 0xa3a4a6, DADO = 0x55524e, FRIEZE = 0xd9bd7c, BLACK = 0x17130f, COPPER = 0xc08562;
  const N = 7, tread = (z1 - z0 - 0.5) / N;
  // degraus descendo até o patamar da porta
  for (let i = 0; i < N; i++) {
    const top = -((i + 1) * depth) / N, z = z1 - (i + 0.5) * tread;
    s.slab('paint', w, depth + 0.1 + top, tread, 0xb5afa3, [0, (top - depth - 0.1) / 2, z]);
    s.slab('paint', w, 0.05, 0.08, 0xf3efe2, [0, top, z + tread / 2 - 0.04]);
  }
  s.slab('paint', w, 0.1, 0.5, 0xd8c7a4, [0, -depth - 0.05, z0 + 0.25]);
  // paredes do poço e muretas em dois tons, com corrimão
  for (const e of [-1, 1]) {
    s.slab('paint', 0.1, depth, z1 - z0, 0xe0c491, [e * (hw + 0.04), -depth / 2, (z0 + z1) / 2]);
    s.box('paint', 0.26, 0.55, z1 - z0, 0xe0c491, [e * (hw + 0.13), 0.27, (z0 + z1) / 2], undefined, 0.04);
    s.box('paint', 0.3, 0.24, z1 - z0 + 0.02, 0x5d4e3f, [e * (hw + 0.13), 0.12, (z0 + z1) / 2], undefined, 0.03);
    s.rod('paint', [e * (hw + 0.13), 0.82, z0], [e * (hw + 0.13), 0.82, z1], 0.05, 0xf4f4f4);
    for (let i = 0; i < 4; i++) s.slab('paint', 0.07, 0.3, 0.07, 0xc9cbce, [e * (hw + 0.13), 0.68, z0 + 0.15 + (i * (z1 - z0 - 0.3)) / 3]);
  }
  // pavilhão do fundo
  const W = 3.0, zf = z0 - 0.05;
  s.slab('paint', w, depth, 0.1, DADO, [0, -depth / 2, zf - 0.03]);
  s.box('paint', W, 2.5, 0.9, WALL, [0, 1.25, zf - 0.5], undefined, 0.07, 0.2);
  s.box('paint', W + 0.06, 0.42, 0.96, DADO, [0, 0.22, zf - 0.5], undefined, 0.04);
  s.box('paint', W + 0.08, 0.16, 0.98, FRIEZE, [0, 2.3, zf - 0.5], undefined, 0.03);
  s.box('paint', W + 0.3, 0.3, 1.5, BLACK, [0, 2.65, zf - 0.3], undefined, 0.08);
  // porta octogonal acesa no fim da escada (desce abaixo da rua)
  const oct = (hx: number, yb: number, yt: number, c: number, z: number, color: Color, b: 'paint' | 'glass') => {
    const p = [[-hx + c, yb], [hx - c, yb], [hx, yb + c], [hx, yt - c], [hx - c, yt], [-hx + c, yt], [-hx, yt - c], [-hx, yb + c]];
    const list = p.map((a, i) => { const n = p[(i + 1) % p.length]; return [[0, (yb + yt) / 2, z], [a[0], a[1], z], [n[0], n[1], z]]; });
    s.add(b, tris(list), color);
  };
  oct(0.68, -depth, 0.3, 0.3, zf + 0.04, COPPER, 'paint');
  oct(0.55, -depth, 0.18, 0.24, zf + 0.055, 0xffdf9c, 'glass');
  for (const x of [-0.27, 0, 0.27]) s.slab('paint', 0.22, 0.9, 0.05, 0x8d8a80, [x, -depth + 0.45, zf + 0.08]);
  // placa, grade laranja e luminárias geométricas
  sign(s, 'METRÔ', 0, 1.32, zf + 0.01, 1.9, 0.5, '#fff6e2');
  for (let c = 0; c < 8; c++) for (let r = 0; r < 2; r++) s.slab('glass', 0.14, 0.11, 0.06, (c + r) % 5 === 2 ? 0xffd089 : 0xff9a32, [(c - 3.5) * 0.18, 1.82 + r * 0.14, zf]);
  for (let c = 0; c < 6; c++) for (let r = 0; r < 2; r++) s.slab('glass', 0.3, 0.07, 0.32, 0xfffaf0, [(c - 2.5) * 0.38 + (r ? 0.07 : -0.07), 2.83, zf - 0.52 + r * 0.44]);
  s.slab('paint', 0.16, 0.6, 0.16, 0x34404a, [0, 3.0, zf - 0.85]);
  emBlock(s, 0, 3.75, zf - 0.85, 1.25);
  for (let c = 0; c < 8; c++) s.slab('glass', 0.14, 0.11, 0.06, 0xff9a32, [(c - 3.5) * 0.18, 1.85, zf - 0.97]);
  for (const x of [-0.95, 0, 0.95]) windowAt(s, x, 1.2, zf - 0.96, Math.PI, 0.45, 0.6);
  for (const e of [-1, 1]) {
    windowAt(s, e * 1.15, 1.2, zf + 0.01, 0, 0.32, 0.6);
    // totem com o M
    s.add('paint', cyl(0.07, 0.07, 1.9, 8), 0x34404a, { p: [e * 1.45, 0.95, z1 - 0.1] });
    emBlock(s, e * 1.45, 2.15, z1 - 0.1, 0.75);
    s.pools.push(s.world({ p: [e * 0.9, 0.08, z1], s: 1.3 }));
  }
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
