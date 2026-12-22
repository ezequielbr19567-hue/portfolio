import type { Steps } from '../passos';
import { Scene, cyl, cone } from './kit';
import { ground, stroke, disc, mottle, mix, road, smooth, sstep, css, type P2 } from './ground';
import { palm, leafy, bush, rock, tuft, flower } from './nature';
import { house, pier, boats, bench, barrel, crate, fence, lamp, people, smoke, walk, stand } from './pieces';

// Mapa pequeno: uma ilhota com uma casa, um píer e poucas árvores.

/** tamanho de uma pessoa */
const U = 0.4;

export function* ilha(s: Scene): Steps<number> {
  const outline = (a: number) => 2.25 + Math.sin(a * 3 + 1) * 0.04;
  // contorno da ilha
  const coast = (a: number) => 1.5 + Math.sin(a * 2 + 0.6) * 0.14 + Math.sin(a * 5) * 0.07;
  const C: P2 = [-0.12, -0.14];
  const rel = (x: number, z: number) => Math.hypot(x - C[0], z - C[1]) / coast(Math.atan2(x - C[0], z - C[1]));
  const height = (x: number, z: number) => {
    const d = rel(x, z);
    if (d < 0.7) return 0.2;
    if (d < 0.84) return 0.2 - sstep(0.7, 0.84, d) * 0.13;
    return 0.07 - sstep(0.84, 1.28, d) * 0.45;
  };

  const path: P2[] = smooth([[-0.16, 0.2], [0.02, 0.55], [0.1, 0.85], [0.14, 1.1]]);
  yield* ground(s, {
    outline, height, res: 72, tex: 768, bottom: -0.62,
    color: (x, z) => {
      const d = rel(x, z);
      if (d < 0.76) return mix(0x86bd4a, 0x9aca55, Math.max(0, 1 - d * 1.6));
      if (d < 0.8) return 0xc9c272;
      if (d < 1.04) return 0xf0d89c;
      return mix(0xd9c486, 0x4f8d8a, sstep(1.04, 1.34, d));
    },
    *paint(g) {
      mottle(g, s.rand, 1.4, 260, 0.08, (x, z) => rel(x, z) < 0.68);
      road(g, path, 0.2, s.rand, 0xb9975c, 0xe9cf94);
      disc(g, -0.16, 0.14, 0.22, css(0xdcc08a));
      for (let i = 0; i < 700; i++) {
        const a = s.rand() * 7, r = (0.8 + s.rand() * 0.22) * coast(a);
        disc(g, C[0] + Math.sin(a) * r, C[1] + Math.cos(a) * r, 0.008 + s.rand() * 0.014, s.rand() < 0.5 ? 'rgba(160,120,70,.4)' : 'rgba(255,250,230,.6)');
      }
      // espuma na linha da praia
      for (const [r, w, alpha] of [[0.985, 0.075, 0.9], [1.11, 0.03, 0.55]]) {
        const ring: P2[] = [];
        for (let i = 0; i <= 120; i++) {
          const a = (i / 120) * Math.PI * 2, k = coast(a) * r;
          ring.push([C[0] + Math.sin(a) * k, C[1] + Math.cos(a) * k]);
        }
        stroke(g, ring, w, `rgba(255,255,255,${alpha})`);
      }
    },
    water: { y: -0.03, color: 0x45c6d4, opacity: 0.58, scale: 0.75 },
  });

  // a casa
  s.at(-0.3, 0.19, -0.4, -0.42, U, () => {
    house(s, { w: 3, d: 2.4, roofH: 1.4, wall: 0xfdebc4, roof: 0xd2573a, doorColor: 0x2f7f8c, shutters: 0x2f8f9a });
    // varanda, canteiros e lanterna
    for (const e of [-1, 1]) {
      s.box('wood', 0.72, 0.2, 0.26, 0x9a6a40, [e * 0.93, 0.33, 1.4], undefined, 0.04);
      for (let i = 0; i < 5; i++) flower(s, e * 0.93 - 0.26 + i * 0.13, 0.4, 1.42, 0.2);
    }
    barrel(s, 1.8, 0, 0.7);
    crate(s, 1.9, 0, -0.1, 0.5);
  });
  s.at(0, 0.2, 0, 0, U, () => {
    // cerca do quintal e banco olhando o mar
    fence(s, [-3.0, 0.9], [-2.3, 2.0]);
    fence(s, [-2.3, 2.0], [-1.35, 2.35]);
    bench(s, 1.9, 0.6, 1.15);
    lamp(s, 0.75, 1.55);
  });

  // fogueira na praia
  s.at(0.92, 0.075, 0.05, 0, U, () => {
    for (let k = 0; k < 7; k++) s.box('stone', 0.2, 0.16, 0.2, 0x8d877e, [Math.cos(k * 0.9) * 0.34, 0.06, Math.sin(k * 0.9) * 0.34], [0, k, 0]);
    for (let k = 0; k < 3; k++) s.add('wood', cyl(0.07, 0.07, 0.55, 6), 0x6b4428, { p: [0, 0.14, 0], r: [Math.PI / 2 - 0.35, k * 2.1, 0] });
    s.add('glass', cone(0.17, 0.42, 6), 0xff8a1e, { p: [0, 0.33, 0] });
    s.add('glass', cone(0.09, 0.3, 5), 0xffd23a, { p: [0.04, 0.3, 0.05] });
    s.pools.push(s.world({ p: [0, 0.08, 0], s: 1.6 }));
    for (const [x, z, r] of [[0.1, -0.95, 1.7], [0.9, 0.35, 0.4]]) s.add('wood', cyl(0.16, 0.16, 0.85, 8), 0x8a5a36, { p: [x, 0.14, z], r: [Math.PI / 2, r, 0] });
  });

  // píer e barco
  const a: P2 = [0.13, 1.06], b: P2 = [0.55, 2.02];
  pier(s, a, b, 0.11, 0.36, 0.45);
  s.at(b[0], 0.11, b[1], 0.41, U, () => {
    crate(s, -0.2, 0, -0.55, 0.36);
    lamp(s, 0.36, -0.1);
  });
  boats(s, [{ x: 1.02, y: -0.05, z: 1.34, ry: 0.55, s: 0.3, color: 0xd8543e }]);

  // vegetação
  palm(s, -1.42, 0.06, 0.2, 1.12, 2.9);
  palm(s, 0.98, 0.1, -0.62, 1.42, 0.5);
  palm(s, 0.74, 0.13, -0.95, 1.02, 1.4);
  leafy(s, -1.15, 0.19, -0.42, 1.0);
  leafy(s, -0.5, 0.19, -1.14, 1.15);
  leafy(s, 0.28, 0.19, -1.08, 0.8, 0xffe7a0);
  for (const [x, z, r] of [[-0.95, -0.92, 0.17], [-1.25, 0.15, 0.13], [0.55, -0.55, 0.13], [-0.82, 0.55, 0.1], [0.62, 0.55, 0.09], [-0.1, -1.3, 0.14]]) bush(s, x, height(x, z) - 0.02, z, r);
  for (const [x, z, r] of [[-1.45, -0.6, 0.17], [-1.34, -0.82, 0.1], [1.22, 0.5, 0.14], [1.1, 0.68, 0.08], [-0.75, 1.22, 0.12], [1.6, -0.9, 0.2], [-1.82, 0.62, 0.13], [0.2, -1.75, 0.14]]) rock(s, x, height(x, z), z, r);
  for (let i = 0; i < 130; i++) {
    const x = C[0] + (s.rand() - 0.5) * 2.3, z = C[1] + (s.rand() - 0.5) * 2.3;
    if (rel(x, z) > 0.72 || Math.hypot(x + 0.3, z + 0.35) < 0.75 || Math.abs(x - 0.02) < 0.2) continue;
    if (i % 4 === 0) flower(s, x, height(x, z), z, 0.085); else tuft(s, x, height(x, z) - 0.01, z, 0.07 + s.rand() * 0.04);
  }

  // duas pessoas: uma entre a porta e o píer, outra pescando na ponta
  const h = (x: number, z: number) => (Math.hypot(x - C[0], z - C[1]) > 1.2 ? Math.max(0.11, height(x, z)) : height(x, z));
  people(s, U, [
    walk([...path, [0.3, 1.45]], h, 0.16, 0.22),
    stand(0.62, 0.11, 1.9, 1.15, true),
  ], true, [0xf2b736, 0x2f6fc8]);
  s.rod('wood', [0.66, 0.34, 1.91], [1.12, 0.58, 2.02], 0.008, 0x5a3c24);
  s.rod('paint', [1.12, 0.58, 2.02], [1.17, -0.03, 2.03], 0.003, 0xf4f4f4, 3);

  smoke(s, U);
  return 2.46;
}
