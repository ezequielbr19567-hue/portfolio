import type { Steps } from '../passos';
import type { Scene } from './kit';
import { ground, road, disc, mottle, mix, css, sstep, type P2 } from './ground';
import { miniPine, miniTree, rock, tuft } from './nature';
import { people, walk, stand, type Actor } from './pieces';
import { arena, mine } from './reino';

// Tipos que o site não mostra neste estilo, mas que o contrato prevê: cada um é um lugar ao ar livre.

const outline = (a: number) => 2.3 + Math.sin(a * 3 + 1) * 0.06;

function* base(s: Scene, height: (x: number, z: number) => number, path: P2[]): Steps<void> {
  yield* ground(s, {
    outline, height, res: 56, tex: 768, bottom: -0.6,
    color: (_x, _z, h) => (h > 0.45 ? mix(0x86bb4c, 0x93877a, sstep(0.45, 0.8, h)) : 0x8fc04e),
    *paint(g) {
      mottle(g, s.rand, 2.2, 200, 0.12, (x, z) => height(x, z) === 0);
      road(g, path, 0.36, s.rand);
      disc(g, path[0][0], path[0][1], 0.3, css(0xd9be8a));
    },
  });
}

function woods(s: Scene, height: (x: number, z: number) => number, ok: (x: number, z: number) => boolean): void {
  for (let i = 0; i < 150; i++) {
    const x = (s.rand() - 0.5) * 4.4, z = (s.rand() - 0.5) * 4.4;
    if (Math.hypot(x, z) > 2.1 || !ok(x, z)) continue;
    const y = height(x, z);
    if (i % 9 === 0) rock(s, x, y, z, 0.1);
    else if (i % 4 === 0) miniTree(s, x, y - 0.02, z, 0.45 + s.rand() * 0.2);
    else if (i % 4 === 1) miniPine(s, x, y - 0.02, z, 0.55 + s.rand() * 0.25);
    else tuft(s, x, y, z, 0.08);
  }
}

export function* ringue(s: Scene): Steps<number> {
  const flat = () => 0, path: P2[] = [[0, 2.1], [0, 1.2]];
  yield* base(s, flat, path);
  s.at(0, 0, 0, 0, 0.26, () => arena(s, 0));
  woods(s, flat, (x, z) => Math.hypot(x, z) > 1.6 && !(Math.abs(x) < 0.5 && z > 0));
  const U = 0.28;
  const actors: Actor[] = [0, 1].map((e) => (t: number) => {
    const u = t * 0.5 + e * Math.PI;
    return { x: Math.cos(u) * 0.24, y: 0.03, z: Math.sin(u) * 0.24, yaw: Math.atan2(-Math.cos(u), -Math.sin(u)), walk: 0.4, fight: e + 1 };
  });
  actors.push(walk(path, flat, 0.14, 0.2), stand(0.35, 0, 1.5, Math.PI));
  people(s, U, actors, true, [0xd8322a, 0x2f6fd8]);
  return 2.2;
}

export function* refugio(s: Scene): Steps<number> {
  const height = (x: number, z: number) => 1.3 * Math.pow(Math.max(0, 1 - Math.hypot(x, z + 1.0) / 1.45), 0.9);
  const path: P2[] = [[0.05, 1.9], [0, 0.9], [0, 0.35]];
  yield* base(s, height, path);
  s.at(0, 0, 0.2, 0, 0.3, () => mine(s));
  woods(s, height, (x, z) => !(Math.abs(x) < 0.65 && z > -0.5));
  const flat = () => 0;
  people(s, 0.36, [walk(path, flat, 0.14, 0.3), stand(0.5, 0, 0.75, -0.8)], true, [0xf2b736, 0x2f7fd1]);
  return 2.2;
}
