import * as THREE from 'three';
import { Kit, S, rng } from './studs/kit';
import { SCENES, type Kind } from './studs/cenas';

const HALF = { p: 14, m: 16, g: 18 } as const;

export function build(opts: { kind: Kind; size: 'p' | 'm' | 'g'; seed: number }): { group: THREE.Group; radius: number; update(t: number, still: boolean): void; setReality(r: 'ceu' | 'vazio' | 'planta'): void; dispose(): void } {
  const n = HALF[opts.size];
  const group = new THREE.Group();
  const content = new THREE.Group();
  content.scale.setScalar(S);
  // cenas altas descem um pouco para o topo não encostar no quadro
  const tall = opts.kind === 'cidade' ? 1 : opts.kind === 'bunker' ? (opts.size === 'p' ? 0.8 : 0.35) : 0;
  content.position.y = -0.8 - tall * 0.26;
  content.rotation.y = -0.38;
  group.add(content);
  const kit = new Kit(rng(opts.seed + opts.kind.length * 101));
  SCENES[opts.kind]({ k: kit, n, lvl: opts.size === 'p' ? 0 : opts.size === 'm' ? 1 : 2 });
  const live = kit.finish(content);
  live.night(false);
  live.update(1.2);
  return {
    group,
    radius: n * S * (1.34 + tall * (opts.size === 'p' ? 0.13 : 0.05)),
    update: (t, still) => live.update(still ? 1.2 : t),
    setReality: (r) => live.night(r === 'vazio'),
    dispose: () => { live.dispose(); group.clear(); },
  };
}
