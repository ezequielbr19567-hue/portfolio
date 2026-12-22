import * as THREE from 'three';
import { build as studs } from './studs';
import { build as semi } from './semi';
import { build as lowpoly } from './lowpoly';

export type MaquetteKind = 'ilha' | 'cidade' | 'arena' | 'bunker';
export type MaquetteSize = 'p' | 'm' | 'g';
export type MaquetteStyle = 'studs' | 'semi' | 'lowpoly' | 'realista';
export type MaquetteReality = 'ceu' | 'vazio' | 'planta';
export type Maquette = {
  group: THREE.Group;
  radius: number;
  update(t: number, still: boolean): void;
  setReality?(r: MaquetteReality): void;
  dispose(): void;
};

/** Acabamento final no shader: tom sóbrio (menos saturação, luz mais fria) e planta (cianotipia em azul e branco). */
function finish(scene: Maquette, sober: boolean): Maquette {
  const plan = { value: 0 };
  const done = new Set<THREE.Material>();
  scene.group.traverse((o) => {
    const own = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!own) return;
    for (const mat of Array.isArray(own) ? own : [own]) {
      if (done.has(mat)) continue;
      done.add(mat);
      // brilho aditivo só some na planta; mexer no contraste dele viraria mancha
      const additive = mat.blending === THREE.AdditiveBlending;
      const compile = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey.call(mat);
      mat.onBeforeCompile = (shader, renderer) => {
        compile(shader, renderer);
        shader.uniforms.uPlan = plan;
        shader.fragmentShader = `uniform float uPlan;\n${shader.fragmentShader}`.replace('#include <opaque_fragment>', `#include <opaque_fragment>
          {
            float luma = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
            ${additive ? 'gl_FragColor.rgb *= 1.0 - uPlan;' : `
            ${sober ? 'gl_FragColor.rgb = pow(max(mix(vec3(luma), gl_FragColor.rgb, 0.5), 0.0), vec3(1.12)) * vec3(0.95, 0.985, 1.03);' : ''}
            vec3 blueprint = mix(vec3(0.008, 0.052, 0.19), vec3(0.6, 0.82, 1.0), smoothstep(0.01, 0.85, pow(luma, 0.8)));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, blueprint, uPlan);`}
          }`);
      };
      mat.customProgramCacheKey = () => `${key}|acabamento${sober ? 1 : 0}${additive ? 1 : 0}`;
      mat.needsUpdate = true;
    }
  });
  return { ...scene, setReality(r) { plan.value = r === 'planta' ? 1 : 0; scene.setReality?.(r); } };
}

export function buildMaquette(kind: MaquetteKind, seed: number, size: MaquetteSize, style: MaquetteStyle): Maquette {
  const opts = { kind, seed, size };
  if (style === 'lowpoly') return lowpoly(opts);
  return finish(style === 'studs' ? studs(opts) : semi(opts), style === 'realista');
}
