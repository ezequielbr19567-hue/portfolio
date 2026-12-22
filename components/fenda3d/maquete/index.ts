import type * as THREE from 'three';
import { build as studs } from './studs';
import { build as semi } from './semi';
import { build as lowpoly } from './lowpoly';
import { build as realista } from './realista';

export type MaquetteKind = 'ilha' | 'cidade' | 'mundo' | 'arena' | 'bunker';
export type MaquetteSize = 'p' | 'm' | 'g';
export type MaquetteStyle = 'studs' | 'semi' | 'lowpoly' | 'realista';
export type MaquetteReality = 'ceu' | 'vazio';
export type Maquette = {
  group: THREE.Group;
  /** A câmera e a sombra enquadram a cena por este raio. */
  radius: number;
  update(t: number, still: boolean): void;
  setReality?(r: MaquetteReality): void;
  dispose(): void;
};

const BUILDERS: Record<MaquetteStyle, (o: { kind: MaquetteKind; size: MaquetteSize; seed: number }) => Maquette> = { studs, semi, lowpoly, realista };

export function buildMaquette(kind: MaquetteKind, seed: number, size: MaquetteSize, style: MaquetteStyle): Maquette {
  return BUILDERS[style]({ kind, seed, size });
}
