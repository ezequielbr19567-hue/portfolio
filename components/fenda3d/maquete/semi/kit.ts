import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];
export type Wall = [number, number, number] | null;

export function rng(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Junta peças num único mesh: cor por vértice, UV planar e, se for parede, o atributo do recorte. */
export class Bucket {
  private parts: THREE.BufferGeometry[] = [];
  /** matriz e parede correntes, aplicadas a tudo que entra */
  m: THREE.Matrix4 = new THREE.Matrix4();
  wall: Wall = null;
  constructor(private isWall = false, private uvScale = 0.55, private keepUv = false) {}

  add(src: THREE.BufferGeometry, color: THREE.ColorRepresentation, o: { p?: V3; r?: V3; s?: V3; shade?: number } = {}): void {
    let g = src.index ? src.toNonIndexed() : src.clone();
    src.dispose();
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(...(o.p ?? [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]))),
      new THREE.Vector3(...(o.s ?? [1, 1, 1])),
    );
    // degradê vertical (falsa oclusão): base da peça mais escura
    let lo = 0, hi = 0;
    if (o.shade) { g.computeBoundingBox(); lo = g.boundingBox!.min.y; hi = g.boundingBox!.max.y; }
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color(color);
    for (let i = 0; i < pos.count; i++) {
      const k = o.shade && hi > lo ? 1 - o.shade * (1 - (pos.getY(i) - lo) / (hi - lo)) : 1;
      col.set([c.r * k, c.g * k, c.b * k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(local);
    g.applyMatrix4(this.m);
    if (!this.keepUv || !g.getAttribute('uv')) {
      const p = g.getAttribute('position') as THREE.BufferAttribute;
      const n = g.getAttribute('normal') as THREE.BufferAttribute;
      const uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) {
        const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
        const u = ax > ay && ax > az ? p.getZ(i) : p.getX(i);
        const v = ay >= ax && ay >= az ? p.getZ(i) : p.getY(i);
        uv.set([u * this.uvScale, v * this.uvScale], i * 2);
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    if (this.isWall) {
      const w = this.wall ?? [0, 0, 0];
      const a = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) a.set(w, i * 3);
      g.setAttribute('aWall', new THREE.BufferAttribute(a, 3));
    }
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'aWall'].includes(name)) g.deleteAttribute(name);
    g.clearGroups();
    this.parts.push(g);
  }

  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, p: V3, r?: V3, shade?: number): void {
    this.add(new THREE.BoxGeometry(w, h, d), color, { p, r, shade });
  }

  cyl(rt: number, rb: number, h: number, color: THREE.ColorRepresentation, p: V3, seg = 10, r?: V3): void {
    this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, { p, r });
  }

  /** cilindro ligando dois pontos */
  rod(a: V3, b: V3, rad: number, color: THREE.ColorRepresentation, seg = 8): void {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const dir = vb.clone().sub(va);
    const len = dir.length();
    const g = new THREE.CylinderGeometry(rad, rad, len, seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    const mid = va.add(vb).multiplyScalar(0.5);
    this.add(g, color, { p: [mid.x, mid.y, mid.z] });
  }

  mesh(material: THREE.Material): THREE.Mesh | null {
    if (!this.parts.length) return null;
    const g = mergeGeometries(this.parts, false)!;
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    const mesh = new THREE.Mesh(g, material);
    mesh.frustumCulled = false;
    return mesh;
  }
}

/** Recorte de casa de bonecas: a parede que fica entre a câmera e o salão baixa suavemente. */
export function cutaway<T extends THREE.Material>(mat: T, floor: number, cut: number, top: number, thick: number): T {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec3 aWall;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        vec3 wn = vec3(aWall.x, 0.0, aWall.y);
        vec3 nv = normalize(normalMatrix * (wn + vec3(0.0, 1e-5, 0.0)));
        vec3 wc = (modelViewMatrix * vec4(wn * aWall.z + vec3(0.0, ${(floor + 0.6).toFixed(3)}, 0.0), 1.0)).xyz;
        float k = smoothstep(-0.06, 0.12, dot(nv, normalize(-wc)));
        float h = ${(floor + cut).toFixed(3)} + ${(top - cut).toFixed(3)} * k;
        if (dot(aWall.xy, aWall.xy) > 0.5) {
          float d = dot(transformed.xz, wn.xz) - aWall.z;
          // o que avança para dentro do salão recolhe para a parede antes de ser cortado
          float out1 = max(d, 0.0) * clamp((h - transformed.y) / 0.25, 0.0, 1.0);
          float dn = min(d, out1);
          if (transformed.y > h) {
            dn = clamp(dn, ${(-thick).toFixed(3)}, 0.0);
            transformed.y = h + (transformed.y - h) * 0.006;
          }
          transformed.xz -= wn.xz * (d - dn);
        }
      }`);
  };
  mat.customProgramCacheKey = () => `recorte${floor}${cut}${top}`;
  return mat;
}

/** prisma com planta trapezoidal: largura wi na face z=z1 e wo na face z=z0 (z0<z1) */
export function trapezoid(wi: number, wo: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, y1 - y0, z1 - z0);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (p.getZ(i) > 0 ? wi : wo));
  g.translate(0, (y0 + y1) / 2, (z0 + z1) / 2);
  g.computeVertexNormals();
  return g;
}

export function octagonShape(w: number, h: number, c: number, cy = 0): THREE.Vector2[] {
  const x = w / 2, y = h / 2;
  return [[-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c]].map(([a, b]) => new THREE.Vector2(a, b + cy));
}
