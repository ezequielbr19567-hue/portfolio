import * as THREE from 'three';
import { finish, type Steps } from './passos';
import { Kit, S, rng } from './studs/kit';
import { SCENES, type Kind } from './studs/cenas';
import { mundo, N } from './studs/mundo';

const HALF = { p: 14, m: 16, g: 18 } as const;
// a vila precisa de mais chão que as outras cenas para caber praça e casas
const VILA = { p: 26, m: 26, g: 28 } as const;
// um stud do mundo em unidades da cena: bem menor, para o mapa parecer enorme
const MIUDO = 0.13;

type Opts = { kind: Kind; size: 'p' | 'm' | 'g'; seed: number };
type Maquete = { group: THREE.Group; radius: number; front: number; update(t: number, still: boolean): void; setReality(r: 'ceu' | 'vazio'): void; dispose(): void };
/** giro em que cada lugar abre: porta e píer, rua sul com a prefeitura ao fundo, porto com a serra ao fundo */
const FRONT: Record<Kind, number> = { ilha: 0.45, cidade: 0.5, mundo: 0.4, arena: 0.7, bunker: 0.7 };

export const build = (opts: Opts) => finish(steps(opts));

export function* steps(opts: Opts): Steps<Maquete> {
  const n = opts.kind === 'cidade' ? VILA[opts.size] : HALF[opts.size];
  const world = opts.kind === 'mundo';
  const group = new THREE.Group();
  const content = new THREE.Group();
  content.scale.setScalar(world ? MIUDO : S);
  content.rotation.y = -0.38;
  group.add(content);
  const kit = new Kit(rng(opts.seed + opts.kind.length * 101));
  const radius = world ? N * MIUDO * 0.92 : n * S * (opts.kind === 'bunker' ? 1.34 + (opts.size === 'p' ? 0.8 * 0.13 : 0.35 * 0.05) : opts.kind === 'cidade' ? 1.2 : 1.34);
  if (opts.kind === 'mundo') {
    content.position.y = -0.5 + radius * 0.02;
    yield* mundo(kit);
  } else {
    // cenas altas descem um pouco para o topo não encostar no quadro
    content.position.y = opts.kind === 'bunker' ? -0.8 - (opts.size === 'p' ? 0.8 : 0.35) * 0.26 : opts.kind === 'cidade' ? -1.3 : -0.8;
    SCENES[opts.kind]({ k: kit, n, lvl: opts.size === 'p' ? 0 : opts.size === 'm' ? 1 : 2 });
  }
  const fx = world ? { shadows: true, cap: 106000, halo: 0.42 } : opts.kind === 'ilha' ? { shadows: true, cap: 44000 } : opts.kind === 'cidade' ? { shadows: true, cap: 44000, halo: 0.7 } : {};
  yield;
  const live = yield* kit.finish(content, fx);
  live.night(false);
  live.update(1.2);
  return {
    group,
    radius,
    front: FRONT[opts.kind],
    update: (t, still) => live.update(still ? 1.2 : t),
    setReality: (r) => live.night(r === 'vazio'),
    dispose: () => { live.dispose(); group.clear(); },
  };
}
