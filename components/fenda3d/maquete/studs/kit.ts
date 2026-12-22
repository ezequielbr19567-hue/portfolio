import * as THREE from 'three';
import type { Steps } from '../passos';

/** Tudo aqui é medido em studs; o grupo final é escalado por S. */
export const S = 0.25;

type Buf = { p: number[]; n: number[]; u: number[]; c: number[] };
const buf = (): Buf => ({ p: [], n: [], u: [], c: [] });
export type Pose = (t: number) => THREE.Matrix4;
export type Part = { o: [number, number, number]; s: [number, number, number]; c: number; glow?: boolean; pivot?: [number, number, number]; rot?: (t: number) => [number, number, number] };
type Mover = { c: number; glow: boolean; set: (t: number, m: THREE.Matrix4) => void };
export type BrickOpts = { studs?: boolean; glow?: 'lamp' | 'win'; shade?: number };

export function rng(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let v = Math.imul(a ^ (a >>> 15), 1 | a);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

const col = new THREE.Color();
const PLAIN = 0.04;

export class Kit {
  private solid = buf();
  private lamp = buf();
  private win = buf();
  private floor = buf();
  /** Enquanto verdadeiro, blocos e células são chão: recebem sombra, mas não projetam. */
  onFloor = false;
  private occ = new Set<string>();
  private tops: { x: number; z: number; y: number; c: THREE.Color }[] = [];
  private movers: Mover[] = [];
  private halos: number[] = [];
  private pools: { x: number; y: number; z: number; r: number }[] = [];
  constructor(readonly rand: () => number) {}

  pick<T>(a: readonly T[]): T { return a[Math.floor(this.rand() * a.length)] as T; }

  /** Quadrado avulso (terreno feito à mão). */
  face(v: number[][], n: number[], uv: number[][], cols: THREE.Color[]): void {
    this.quad(this.onFloor ? this.floor : this.solid, v, n, uv, cols);
  }

  private quad(b: Buf, v: number[][], n: number[], uv: number[][], cols: THREE.Color[]): void {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const q = v[i] as number[], w = uv[i] as number[], c = cols[i] as THREE.Color;
      b.p.push(q[0]!, q[1]!, q[2]!); b.n.push(n[0]!, n[1]!, n[2]!); b.u.push(w[0]!, w[1]!); b.c.push(c.r, c.g, c.b);
    }
  }

  /** Bloco com canto mínimo (x,y,z) e medidas (w,h,d). Sem face de baixo. */
  brick(x: number, y: number, z: number, w: number, h: number, d: number, hex: number, o: BrickOpts = {}): void {
    const b = o.glow === 'lamp' ? this.lamp : o.glow === 'win' ? this.win : this.onFloor ? this.floor : this.solid;
    const top = new THREE.Color(hex).multiplyScalar(o.shade ?? 1);
    const low = top.clone().multiplyScalar(o.glow ? 0.9 : 0.55);
    const x1 = x + w, y1 = y + h, z1 = z + d;
    const rows = h >= 0.9 ? Math.round(h) : 0;
    const uvTop = (px: number, pz: number): number[] => (w >= 0.9 && d >= 0.9 ? [px, -pz] : [PLAIN, PLAIN]);
    const side = (pu: number, len: number, up: boolean): number[] => (rows && len >= 0.9 ? [pu, up ? rows : 0] : [PLAIN, PLAIN]);
    const cs = [low, low, top, top];
    this.quad(b, [[x, y1, z1], [x1, y1, z1], [x1, y1, z], [x, y1, z]], [0, 1, 0], [uvTop(x, z1), uvTop(x1, z1), uvTop(x1, z), uvTop(x, z)], [top, top, top, top]);
    this.quad(b, [[x, y, z1], [x1, y, z1], [x1, y1, z1], [x, y1, z1]], [0, 0, 1], [side(x, w, false), side(x1, w, false), side(x1, w, true), side(x, w, true)], cs);
    this.quad(b, [[x1, y, z], [x, y, z], [x, y1, z], [x1, y1, z]], [0, 0, -1], [side(-x1, w, false), side(-x, w, false), side(-x, w, true), side(-x1, w, true)], cs);
    this.quad(b, [[x1, y, z1], [x1, y, z], [x1, y1, z], [x1, y1, z1]], [1, 0, 0], [side(-z1, d, false), side(-z, d, false), side(-z, d, true), side(-z1, d, true)], cs);
    this.quad(b, [[x, y, z], [x, y, z1], [x, y1, z1], [x, y1, z]], [-1, 0, 0], [side(z, d, false), side(z1, d, false), side(z1, d, true), side(z, d, true)], cs);
    if (o.glow) return;
    if (Number.isInteger(x) && Number.isInteger(z) && Number.isInteger(w) && Number.isInteger(d)) {
      for (let i = x; i < x1; i++) for (let k = z; k < z1; k++) {
        for (let hy = Math.round(y * 2); hy < Math.round(y1 * 2); hy++) this.occ.add(`${i},${k},${hy}`);
        if (o.studs !== false) this.tops.push({ x: i + 0.5, z: k + 0.5, y: y1, c: top });
      }
    }
  }

  /** Célula de chão: um quadrado no topo, com pino opcional. */
  cell(x: number, z: number, y: number, c: THREE.Color, stud: boolean): void {
    this.quad(this.onFloor ? this.floor : this.solid, [[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y, z], [x, y, z]], [0, 1, 0], [[x, -z - 1], [x + 1, -z - 1], [x + 1, -z], [x, -z]], [c, c, c, c]);
    if (stud) this.tops.push({ x: x + 0.5, z: z + 0.5, y, c });
  }

  stud(x: number, y: number, z: number, hex: number): void {
    this.tops.push({ x, z, y, c: new THREE.Color(hex) });
  }

  halo(x: number, y: number, z: number): void { this.halos.push(x, y, z); }
  pool(x: number, y: number, z: number, r: number): void { this.pools.push({ x, y, z, r }); }

  mover(c: number, set: (t: number, m: THREE.Matrix4) => void, glow = false): void { this.movers.push({ c, set, glow }); }

  /** Boneco ou objeto articulado: peças (centro, tamanho) presas a uma pose. */
  rig(pose: Pose, parts: Part[]): void {
    const a = new THREE.Matrix4(), r = new THREE.Matrix4(), e = new THREE.Euler(), v = new THREE.Vector3();
    for (const p of parts) {
      this.mover(p.c, (t, m) => {
        m.copy(pose(t));
        const pv = p.pivot ?? p.o;
        m.multiply(a.makeTranslation(pv[0], pv[1], pv[2]));
        if (p.rot) { const q = p.rot(t); m.multiply(r.makeRotationFromEuler(e.set(q[0], q[1], q[2]))); }
        m.multiply(a.makeTranslation(p.o[0] - pv[0], p.o[1] - pv[1], p.o[2] - pv[2]));
        m.scale(v.set(p.s[0], p.s[1], p.s[2]));
      }, p.glow);
    }
  }

  *finish(content: THREE.Group, fx: { shadows?: boolean; cap?: number; halo?: number } = {}): Steps<{ update(t: number): void; night(on: boolean): void; dispose(): void }> {
    const trash: { dispose(): void }[] = [];
    const keep = <T extends { dispose(): void }>(v: T): T => { trash.push(v); return v; };
    const studMap = keep(studTexture());
    const glowMap = keep(radial());
    const solidMat = keep(new THREE.MeshLambertMaterial({ map: studMap, vertexColors: true }));
    const moverMat = keep(new THREE.MeshLambertMaterial({ map: studMap }));
    // repete um encaixe por stud mesmo nas peças esticadas
    moverMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec2 fs = abs(normal.x) > 0.5 ? sc.zy : abs(normal.y) > 0.5 ? sc.xz : sc.xy;
        vMapUv = min(fs.x, fs.y) < 0.8 ? vec2(${PLAIN}) : uv * floor(fs + 0.5);`);
    };
    const lampMat = keep(new THREE.MeshBasicMaterial({ vertexColors: true }));
    const winMat = keep(new THREE.MeshBasicMaterial({ map: studMap, vertexColors: true }));
    const flameMat = keep(new THREE.MeshBasicMaterial());

    const shadows = fx.shadows === true, cap = fx.cap ?? 39000, halo = fx.halo ?? 1;
    const mesh = (b: Buf, mat: THREE.Material, cast = false, receive = false): void => {
      if (!b.p.length) return;
      const g = keep(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      const out = new THREE.Mesh(g, mat);
      out.castShadow = shadows && cast; out.receiveShadow = shadows && receive;
      content.add(out);
    };
    mesh(this.floor, solidMat, false, true); yield; mesh(this.solid, solidMat, true, true); yield; mesh(this.lamp, lampMat); mesh(this.win, winMat);

    // pinos de verdade só onde nada cobre o topo
    const seen = new Set<string>();
    const studs = this.tops.filter((s) => {
      const k = `${Math.floor(s.x)},${Math.floor(s.z)},${Math.round(s.y * 2)}`;
      if (this.occ.has(k) || seen.has(k)) return false;
      seen.add(k); return true;
    });
    yield;
    // o passe de sombra conta de novo quem projeta
    const used = (this.floor.p.length + this.solid.p.length * (shadows ? 2 : 1) + this.lamp.p.length + this.win.p.length) / 9 + this.movers.length * 12 + this.pools.length * 2 + 4;
    const seg = [8, 6, 5, 4].find((n) => used + studs.length * (3 * n - 2) < cap) ?? 4;
    const count = Math.max(0, Math.min(studs.length, Math.floor((cap - used) / (3 * seg - 2))));
    const sg = keep(studGeometry(seg));
    const studMat = keep(new THREE.MeshLambertMaterial());
    const sm = keep(new THREE.InstancedMesh(sg, studMat, count));
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const s = studs[i]!;
      sm.setMatrixAt(i, m.makeTranslation(s.x, s.y, s.z));
      sm.setColorAt(i, col.copy(s.c).multiplyScalar(1.12));
    }
    sm.receiveShadow = shadows;
    content.add(sm);

    yield;
    const box = keep(new THREE.BoxGeometry(1, 1, 1));
    const sets = [false, true].map((glow) => {
      const list = this.movers.filter((v) => v.glow === glow);
      if (!list.length) return null;
      const im = keep(new THREE.InstancedMesh(box, glow ? flameMat : moverMat, list.length));
      list.forEach((v, i) => im.setColorAt(i, col.set(v.c)));
      im.frustumCulled = false;
      im.receiveShadow = shadows && !glow;
      content.add(im);
      return { im, list };
    });

    const hg = keep(new THREE.BufferGeometry());
    hg.setAttribute('position', new THREE.Float32BufferAttribute(this.halos, 3));
    const haloMat = keep(new THREE.PointsMaterial({ map: glowMap, color: 0xff9a2a, size: 3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    if (this.halos.length) content.add(new THREE.Points(hg, haloMat));

    const poolMat = keep(new THREE.MeshBasicMaterial({ map: glowMap, color: 0xff8c1a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.28 }));
    let pools: THREE.InstancedMesh | null = null;
    if (this.pools.length) {
      const pg = keep(new THREE.PlaneGeometry(2, 2)); pg.rotateX(-Math.PI / 2);
      pools = keep(new THREE.InstancedMesh(pg, poolMat, this.pools.length));
      this.pools.forEach((p, i) => pools!.setMatrixAt(i, m.makeScale(p.r, 1, p.r).setPosition(p.x, p.y + 0.25, p.z)));
      content.add(pools);
    }

    return {
      update: (t) => {
        for (const s of sets) {
          if (!s) continue;
          s.list.forEach((v, i) => { v.set(t, m); s.im.setMatrixAt(i, m); });
          s.im.instanceMatrix.needsUpdate = true;
        }
        haloMat.opacity = haloMat.userData['base'] as number * (0.93 + 0.07 * Math.sin(t * 9) * Math.sin(t * 5.3));
      },
      night: (on) => {
        // à noite o plástico escurece e esfria para as luzes saltarem
        for (const mat of [solidMat, studMat, moverMat]) mat.color.setRGB(on ? 0.5 : 1, on ? 0.54 : 1, on ? 0.78 : 1);
        haloMat.userData['base'] = on ? 0.7 : 0;
        haloMat.opacity = haloMat.userData['base'] as number;
        haloMat.size = (on ? 4.6 : 2.6) * halo;
        winMat.color.setScalar(on ? 1.25 : 0.62);
        lampMat.color.setScalar(on ? 1.2 : 1);
        if (pools) pools.visible = on;
      },
      dispose: () => { for (const v of trash) v.dispose(); content.clear(); },
    };
  }
}

function studGeometry(n: number): THREE.BufferGeometry {
  const r = 0.31, h = 0.22, p: number[] = [], nr: number[] = [];
  const at = (i: number): [number, number] => [Math.cos((i / n) * Math.PI * 2 + 0.4), -Math.sin((i / n) * Math.PI * 2 + 0.4)];
  const v = (c: [number, number], y: number, up: boolean): void => {
    p.push(c[0] * r, y, c[1] * r);
    if (up) nr.push(0, 1, 0); else nr.push(c[0], 0.15, c[1]);
  };
  for (let i = 0; i < n; i++) {
    const a = at(i), b = at(i + 1);
    v(a, 0, false); v(b, 0, false); v(b, h, false);
    v(a, 0, false); v(b, h, false); v(a, h, false);
  }
  for (let i = 1; i < n - 1; i++) { v(at(0), h, true); v(at(i), h, true); v(at(i + 1), h, true); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3));
  return g;
}

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

/** Um encaixe por célula, desenhado com sombra e brilho. */
function studTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(64);
  g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, 64, 64);
  const disc = (x: number, y: number, r: number, style: string): void => { g.fillStyle = style; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  disc(35, 37, 20, 'rgba(0,0,0,0.42)');
  disc(32, 32, 19, '#ffffff');
  disc(33.5, 33.5, 17, '#dddddd');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function radial(): THREE.CanvasTexture {
  const [c, g] = canvas(64);
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
