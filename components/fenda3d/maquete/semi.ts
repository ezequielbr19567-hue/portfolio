import * as THREE from 'three';
import { finish, type Steps } from './passos';
import { Scene } from './semi/kit';
import { ilha } from './semi/ilha';
import { cidade } from './semi/cidade';
import { mundo } from './semi/mundo';
import { ringue, refugio } from './semi/extras';

export type Kind = 'ilha' | 'cidade' | 'mundo' | 'arena' | 'bunker';

type Opts = { kind: Kind; size: 'p' | 'm' | 'g'; seed: number };
type Maquete = { group: THREE.Group; radius: number; front: number; update(t: number, still: boolean): void; setReality(r: 'ceu' | 'vazio'): void; dispose(): void };
/** giro em que cada lugar abre: porta e píer, rua de entrada, baía com a cidade e a serra ao fundo */
const FRONT: Record<Kind, number> = { ilha: 0, cidade: -1.35, mundo: -0.3, arena: 0.7, bunker: 0.7 };

export const build = (o: Opts) => finish(steps(o));

export function* steps(o: Opts): Steps<Maquete> {
  const s = new Scene(o.seed * 31 + o.kind.length * 977 + o.kind.charCodeAt(0));
  const builders: Record<Kind, (s: Scene) => Steps<number>> = { ilha, cidade, mundo, arena: ringue, bunker: refugio };
  yield;
  const radius = yield* builders[o.kind](s);
  yield* s.finalize();
  s.root.position.y = o.kind === 'mundo' ? -0.32 : o.kind === 'cidade' ? -0.44 : -0.5;
  const group = new THREE.Group();
  group.add(s.root);
  return {
    group, radius, front: FRONT[o.kind],
    update(t: number, still: boolean) { const tt = still ? 2.6 : t; s.anim.forEach((f) => f(tt)); },
    setReality(r: 'ceu' | 'vazio') { s.night.forEach((f) => f(r === 'vazio')); },
    dispose() { s.dispose(); group.clear(); },
  };
}
