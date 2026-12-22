import type * as THREE from 'three';
import { steps as studs } from './studs';
import { steps as semi } from './semi';
import { steps as lowpoly } from './lowpoly';
import { steps as realista } from './realista';
import type { Steps } from './passos';

export type MaquetteKind = 'ilha' | 'cidade' | 'mundo' | 'arena' | 'bunker';
export type MaquetteSize = 'p' | 'm' | 'g';
export type MaquetteStyle = 'studs' | 'semi' | 'lowpoly' | 'realista';
export type MaquetteReality = 'ceu' | 'vazio';
export type Maquette = {
  group: THREE.Group;
  /** A câmera e a sombra enquadram a cena por este raio. */
  radius: number;
  /** Giro em que a cena abre: o lado que explica o lugar fica de frente. */
  front: number;
  update(t: number, still: boolean): void;
  setReality?(r: MaquetteReality): void;
  dispose(): void;
};

const BUILDERS: Record<MaquetteStyle, (o: { kind: MaquetteKind; size: MaquetteSize; seed: number }) => Steps<Maquette>> = { studs, semi, lowpoly, realista };

/** Monta em etapas: quem chama decide quanto fazer em cada quadro. */
export function maquetteSteps(kind: MaquetteKind, seed: number, size: MaquetteSize, style: MaquetteStyle): Steps<Maquette> {
  return BUILDERS[style]({ kind, seed, size });
}
