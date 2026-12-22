import * as THREE from 'three';
import { Scene } from './semi/kit';
import { ilha } from './semi/ilha';
import { cidade } from './semi/cidade';
import { mundo } from './semi/mundo';
import { ringue, refugio } from './semi/extras';

export type Kind = 'ilha' | 'cidade' | 'mundo' | 'arena' | 'bunker';

export function build(o: { kind: Kind; size: 'p' | 'm' | 'g'; seed: number }) {
  const s = new Scene(o.seed * 31 + o.kind.length * 977 + o.kind.charCodeAt(0));
  const builders: Record<Kind, (s: Scene) => number> = { ilha, cidade, mundo, arena: ringue, bunker: refugio };
  const radius = builders[o.kind](s);
  s.finalize();
  s.root.position.y = -0.5;
  const group = new THREE.Group();
  group.add(s.root);
  return {
    group, radius,
    update(t: number, still: boolean) { const tt = still ? 2.6 : t; s.anim.forEach((f) => f(tt)); },
    setReality(r: 'ceu' | 'vazio') { s.night.forEach((f) => f(r === 'vazio')); },
    dispose() { s.dispose(); group.clear(); },
  };
}
