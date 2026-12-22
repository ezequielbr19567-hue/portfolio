import { Scene, type Color } from './kit';
import { ground, stroke, disc, mottle, mix, paving, css, type P2 } from './ground';
import { leafy, pine, bush, rock, tuft, flower } from './nature';
import { house, lamp, bench, stall, fountain, crate, barrel, fence, people, smoke, walk, stand, type Actor } from './pieces';
import { church, school, metro, METRO, gazebo, sign } from './landmarks';
import { car } from './vehicle';

// Mapa médio: um bairro. Quatro ruas saem da praça e cada uma chega a um destino:
// norte a igreja, oeste a escola, leste o metrô, sul o parque com coreto.

const U = 0.26;
const STREET = 0.46;

export function cidade(s: Scene): number {
  const outline = (a: number) => 3.3 + Math.sin(a * 3 + 0.5) * 0.07 + Math.sin(a * 5 + 2) * 0.04;
  const MX = 2.62;
  // o poço do metrô olha para -x: o eixo z local aponta para a praça
  const hole: [number, number, number, number] = [MX - METRO.z1 * U, MX - METRO.z0 * U, (-METRO.w / 2) * U, (METRO.w / 2) * U];
  const streets: P2[][] = [[[0, 0], [0, -1.9]], [[0, 0], [-1.95, 0]], [[0, 0], [1.95, 0]], [[0, 0], [0, 1.85]]];

  ground(s, {
    outline, res: 58, tex: 1280, bottom: -0.62, hole,
    height: () => 0,
    color: (x, z) => mix(0x86bb4c, 0x9ecb55, 0.5 + 0.5 * Math.sin(x * 2.3) * Math.sin(z * 2.7)),
    paint: (g) => {
      mottle(g, s.rand, 3.3, 500, 0.13, () => true);
      // calçadas, ruas e faixas
      for (const l of streets) stroke(g, l, STREET + 0.4, css(0x8f887c));
      for (const l of streets) stroke(g, l, STREET + 0.36, css(0xd8cfbc));
      // pátios dos destinos
      g.fillStyle = css(0xd8cfbc);
      g.fillRect(1.65, -0.62, 1.3, 1.24);
      g.fillRect(-2.2, -0.75, 0.7, 1.5);
      disc(g, 0, -1.95, 0.55, css(0xd8cfbc));
      // caminho em volta do parque
      disc(g, 0, 2.3, 0.72, css(0x6fae42));
      stroke(g, [[0, 1.3], [0, 2.3]], 0.3, css(0xe4cb94));
      disc(g, 0, 2.3, 0.5, css(0xe4cb94));
      for (const l of streets) stroke(g, l, STREET, css(0x6f7178));
      for (const l of streets) stroke(g, l, 0.022, css(0xf4e3a0), [0.11, 0.09]);
      // juntas da calçada
      g.strokeStyle = 'rgba(80,66,48,.3)'; g.lineWidth = 0.012;
      for (let d = 0.95; d < 1.95; d += 0.14) for (const e of [-1, 1]) {
        const a = STREET / 2, b = STREET / 2 + 0.18;
        for (const q of [-1, 1]) {
          g.beginPath(); g.moveTo(e * d, q * a); g.lineTo(e * d, q * b); g.stroke();
          g.beginPath(); g.moveTo(q * a, e * d); g.lineTo(q * b, e * d); g.stroke();
        }
      }
      paving(g, 0, 0, 0.95, s.rand);
      // faixas de pedestres
      g.fillStyle = css(0xf6f1e4);
      for (let k = 0; k < 5; k++) {
        const o = -0.18 + k * 0.09;
        for (const e of [-1, 1]) { g.fillRect(e * 1.1 - 0.09, o - 0.022, 0.18, 0.044); g.fillRect(o - 0.022, e * 1.1 - 0.09, 0.044, 0.18); }
      }
      // sombra suave na boca do metrô
      g.fillStyle = 'rgba(40,30,20,.35)';
      g.fillRect(hole[0] - 0.05, hole[2] - 0.1, hole[1] - hole[0] + 0.1, hole[3] - hole[2] + 0.2);
    },
  });

  s.at(MX, 0, 0, -Math.PI / 2, U, () => metro(s));
  s.at(0, 0, -2.42, 0, U, () => church(s));
  s.at(-2.52, 0, 0, Math.PI / 2, U * 0.98, () => school(s, 'ESCOLA'));
  s.at(0, 0, 2.3, 0, U, () => gazebo(s, 0, 0));

  // casas e lojas: [x, z, giro, parede, telhado, extras]
  const P = Math.PI, Q = Math.PI / 4;
  const homes: [number, number, number, Color, Color, number?, Color?][] = [
    [1.05, -1.05, -Q, 0xfbe4bd, 0xc8553d, 2, 0x2f8f7a],
    [2.05, -0.95, 0, 0xbfe0e6, 0x8a4a5e],
    [0.9, -2.05, -P / 2, 0xf7cdb4, 0x3f7a8f],
    [-1.05, -1.05, Q, 0xcfe4b8, 0x9a5638, 2],
    [-2.05, -0.98, 0, 0xfdeac0, 0x4f6f9e],
    [-0.9, -2.05, P / 2, 0xf2d0d4, 0xc0633a],
    [1.05, 1.05, -3 * Q, 0xfff0d2, 0x4d8f6a, 1, 0xd0463b],
    [2.05, 0.98, P, 0xf6c9a0, 0xa83f36],
    [0.98, 2.02, -P / 2, 0xd6dcf4, 0xb4553c],
    [-1.05, 1.05, 3 * Q, 0xfbe0a8, 0xb8503a, 1, 0x2468b8],
    [-2.05, 0.98, P, 0xd4ead8, 0x6a4f8a],
    [-0.98, 2.02, P / 2, 0xffe9c8, 0xc8553d],
  ];
  homes.forEach(([x, z, ry, wall, roof, floors = 1, awning], i) => {
    s.at(x, 0, z, ry, U, () => {
      house(s, { w: i % 3 === 1 ? 2.7 : 3.1, d: 2.3, floors, roofH: floors > 1 ? 1.1 : 1.3, wall, roof, awning, shutters: i % 2 ? 0x3d7f6a : undefined, doorColor: [0x8a5a36, 0x2f6a78, 0x9c3b30][i % 3] });
      for (let k = 0; k < 3; k++) flower(s, 0.75 + k * 0.22, 0, 1.55, 0.26);
      if (i % 3 === 0) barrel(s, -1.85, 0, 0.6);
      if (i % 4 === 2) crate(s, 1.85, 0, 0.4);
    });
  });
  s.at(-1.05, 0, 1.05, 3 * Q, U, () => sign(s, 'PADARIA', 0, 2.0, 1.34, 1.7, 0.42));
  s.at(1.05, 0, 1.05, -3 * Q, U, () => sign(s, 'CAFÉ', 0, 2.0, 1.34, 1.3, 0.42));

  // praça
  s.at(0, 0, 0, 0, U, () => {
    fountain(s, 0, 0);
    for (let k = 0; k < 4; k++) {
      const a = k * (P / 2) + Q;
      lamp(s, Math.sin(a) * 3.0, Math.cos(a) * 3.0);
      if (k !== 3) bench(s, Math.sin(a) * 2.25, Math.cos(a) * 2.25, a + P);
    }
    stall(s, -2.4, 1.35, 3 * Q - 0.2, 0xd0463b);
    // postes ao longo das ruas
    for (const d of [5.9]) for (const e of [-1, 1]) { lamp(s, 1.55, e * d); lamp(s, e * d, -1.55); }
  });

  // carros estacionados junto à calçada
  s.at(-1.42, 0, 0.12, P / 2, U, () => car(s, 0xd0463b));
  s.at(0.12, 0, -1.45, P, U, () => car(s, 0x2f7fd1));
  s.at(1.4, 0, -0.12, -P / 2, U, () => car(s, 0xf2b736));

  // árvores, cercas e canteiros
  const trees: [number, number, number][] = [
    [0.48, -1.35, 0.55], [-0.48, -1.35, 0.55], [1.55, -0.45, 0.5], [-1.55, 0.46, 0.55], [-1.5, -0.46, 0.5], [1.5, 0.46, 0.5], [0.46, 1.45, 0.55], [-0.46, 1.45, 0.6],
    [1.55, -1.75, 0.85], [2.1, -1.7, 0.7], [1.6, -2.4, 0.65], [-1.55, -1.75, 0.8], [-2.15, -1.65, 0.7], [-1.55, -2.45, 0.7],
    [1.6, 1.75, 0.8], [2.15, 1.65, 0.65], [-1.6, 1.72, 0.85], [-2.15, 1.7, 0.7], [0.6, 2.75, 0.7], [-0.62, 2.72, 0.75], [-1.5, 2.45, 0.65], [1.55, 2.45, 0.6],
    [2.85, -0.95, 0.65], [-2.9, 0.98, 0.6], [-2.9, -0.95, 0.65], 
  ];
  trees.forEach(([x, z, h], i) => (i % 7 === 3 ? pine(s, x, 0, z, h * 1.15) : leafy(s, x, 0, z, h)));
  for (const [a, b] of [[[1.3, -1.45], [2.45, -1.35]], [[-2.45, -1.35], [-1.3, -1.45]], [[1.3, 1.45], [2.45, 1.35]], [[-2.45, 1.35], [-1.3, 1.45]]] as [P2, P2][]) {
    s.at(0, 0, 0, 0, U * 0.85, () => fence(s, [a[0] / (U * 0.85), a[1] / (U * 0.85)], [b[0] / (U * 0.85), b[1] / (U * 0.85)]));
  }
  // vegetação miúda só no gramado
  const free = (x: number, z: number) => Math.min(Math.abs(x), Math.abs(z)) > 0.45 && Math.hypot(x, z) > 1.45 && Math.hypot(x, z) < 3.1
    && homes.every(([hx, hz]) => Math.hypot(x - hx, z - hz) > 0.52) && !(Math.abs(z) < 0.7 && Math.abs(x) > 1.55);
  for (let i = 0; i < 300; i++) {
    const x = (s.rand() - 0.5) * 6.4, z = (s.rand() - 0.5) * 6.4;
    if (!free(x, z)) continue;
    if (i % 11 === 0) bush(s, x, 0, z, 0.07 + s.rand() * 0.06);
    else if (i % 17 === 1) rock(s, x, 0, z, 0.06);
    else if (i % 5 === 0) flower(s, x, 0, z, 0.06);
    else tuft(s, x, 0, z, 0.05 + s.rand() * 0.03);
  }
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    if (Math.abs(Math.sin(a)) < 0.2 && Math.cos(a) < 0) continue;
    flower(s, Math.sin(a) * 0.62, 0, 2.3 + Math.cos(a) * 0.62, 0.09);
  }

  // moradores
  const h = () => 0;
  const side = STREET / 2 + 0.1;
  const actors: Actor[] = [
    walk([[side, -1.8], [side, -0.6], [0.6, -side], [1.9, -side]], h, 0.14, 0.1),
    walk([[-side, -1.6], [-side, -0.6], [-0.6, -side], [-1.8, -side]], h, 0.12, 0.6),
    walk([[-1.8, side], [-0.6, side], [-side, 0.6], [-side, 1.8]], h, 0.15, 0.35),
    walk([[side, 2.0], [side, 0.6], [0.6, side], [1.75, side]], h, 0.13, 0.8),
    walk([[0.62, 0], [0, 0.62], [-0.62, 0], [0, -0.62]], h, 0.1, 0.2),
    walk([[0, 2.0], [0, 1.2], [0.35, 0.55]], h, 0.11, 0.5),
    stand(-0.5, 0, 0.45, 2.4), stand(-0.66, 0, 0.28, -0.7),
    stand(0.34, 0, -0.55, 0.2), stand(1.75, 0, 0.32, -1.6),
    stand(-2.0, 0, 0.3, 1.2),
    stand(0.2, 0.08, 2.3, -2.6),
  ];
  people(s, U, actors, true);

  smoke(s, U);
  return 3.16;
}
