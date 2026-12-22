import { Scene, cyl, type Color } from './kit';

/** carrinho (2,4 pessoas de comprimento), frente em +z */
export function car(s: Scene, color: Color): void {
  s.box('paint', 1.25, 0.46, 2.4, color, [0, 0.45, 0], undefined, 0.16, 0.2);
  s.box('paint', 1.12, 0.42, 1.3, color, [0, 0.86, -0.18], undefined, 0.18);
  s.slab('glass', 1.14, 0.24, 0.5, 0x8fc4dc, [0, 0.88, 0.12]);
  s.slab('glass', 1.14, 0.24, 0.46, 0x8fc4dc, [0, 0.88, -0.48]);
  s.slab('glass', 0.92, 0.24, 1.34, 0x8fc4dc, [0, 0.88, -0.18]);
  for (const x of [-1, 1]) {
    for (const z of [-0.74, 0.74]) {
      s.add('paint', cyl(0.27, 0.27, 0.2, 10), 0x23262b, { p: [x * 0.6, 0.27, z], r: [0, 0, Math.PI / 2] });
      s.add('paint', cyl(0.11, 0.11, 0.22, 8), 0xd8dde0, { p: [x * 0.61, 0.27, z], r: [0, 0, Math.PI / 2] });
    }
    s.slab('glass', 0.22, 0.14, 0.06, 0xfff2b8, [x * 0.38, 0.5, 1.2]);
    s.slab('glass', 0.2, 0.12, 0.06, 0xd8503a, [x * 0.4, 0.5, -1.2]);
  }
}
