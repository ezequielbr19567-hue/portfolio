import * as THREE from 'three';
import type { Steps } from '../passos';

/** gerador determinístico (mulberry32) */
export function rng(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export type Noise = { n(x: number, z: number): number; fbm(x: number, z: number, oct: number): number; ridge(x: number, z: number, oct: number): number };

/** ruído de gradiente 2D em -1..1 */
export function makeNoise(seed: number): Noise {
  const r = rng(seed + 991), perm = new Uint8Array(512), gx = new Float32Array(256), gz = new Float32Array(256);
  const base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [base[i], base[j]] = [base[j], base[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255];
  for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; gx[i] = Math.cos(a) * 1.5; gz[i] = Math.sin(a) * 1.5; }
  const n = (x: number, z: number) => {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, X = ix & 255, Z = iz & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const a = perm[X] + Z, b = perm[X + 1] + Z, i0 = perm[a], i1 = perm[b], i2 = perm[a + 1], i3 = perm[b + 1];
    const p = gx[i0] * fx + gz[i0] * fz, q = gx[i1] * (fx - 1) + gz[i1] * fz;
    const s = gx[i2] * fx + gz[i2] * (fz - 1), t = gx[i3] * (fx - 1) + gz[i3] * (fz - 1);
    const lo = p + (q - p) * u;
    return lo + (s + (t - s) * u - lo) * v;
  };
  return {
    n,
    fbm(x, z, oct) { let a = 0.5, s = 0; for (let i = 0; i < oct; i++) { s += a * n(x, z); const t = x * 1.6 + z * 1.2; z = z * 1.6 - x * 1.2; x = t; a *= 0.5; } return s; },
    ridge(x, z, oct) { let a = 0.5, s = 0, w = 1; for (let i = 0; i < oct; i++) { let k = 1 - Math.abs(n(x, z)); k *= k; s += a * k * w; w = clamp(k * 1.4); const t = x * 1.6 + z * 1.2; z = z * 1.6 - x * 1.2; x = t; a *= 0.5; } return s; },
  };
}

/** textura de ruído que se repete: R manchas, G grão, BA inclinação das manchas (serve de relevo fino) */
export function* noiseTexture(seed: number): Steps<THREE.DataTexture> {
  const N = 256, r = rng(seed + 77), f = new Float32Array(N * N), g = new Float32Array(N * N);
  const layer = (cells: number, amp: number, to: Float32Array) => {
    const l = new Float32Array(cells * cells); for (let i = 0; i < l.length; i++) l[i] = r() - 0.5;
    const k = cells / N, tx = new Float32Array(N), ti = new Int32Array(N);
    for (let i = 0; i < N; i++) { const p = i * k; ti[i] = Math.floor(p); const t = p - ti[i]; tx[i] = t * t * (3 - 2 * t); }
    for (let y = 0; y < N; y++) {
      const a = ti[y] * cells, b = ((ti[y] + 1) % cells) * cells, v = tx[y];
      for (let x = 0; x < N; x++) {
        const c = ti[x], d = (c + 1) % cells, u = tx[x];
        to[y * N + x] += amp * ((l[a + c] * (1 - u) + l[a + d] * u) * (1 - v) + (l[b + c] * (1 - u) + l[b + d] * u) * v);
      }
    }
  };
  for (const [c, a] of [[4, 0.7], [8, 0.62], [16, 0.42], [32, 0.3], [64, 0.2], [128, 0.12]]) { layer(c, a, f); yield; }
  for (const [c, a] of [[64, 0.6], [128, 0.7], [256, 0.5]]) { layer(c, a, g); yield; }
  const d = new Uint8Array(N * N * 4), q = (v: number) => clamp(v) * 255;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = f[y * N + ((x + 1) % N)] - f[y * N + ((x + N - 1) % N)], dy = f[((y + 1) % N) * N + x] - f[((y + N - 1) % N) * N + x];
    d[i * 4] = q(f[i] * 0.8 + 0.5); d[i * 4 + 1] = q(g[i] * 0.9 + 0.5); d[i * 4 + 2] = q(dx * 3 + 0.5); d[i * 4 + 3] = q(dy * 3 + 0.5);
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** cor sRGB em literal GLSL linear */
export function glsl(hex: number): string {
  const c = new THREE.Color(hex);
  return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;
}
