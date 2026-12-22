import * as THREE from 'three';
import { Bucket, rng, cutaway, trapezoid, octagonShape, type V3, type Wall } from './semi/kit';
import { grain, envMap, radial, atlas, floorTextures, ATLAS, type Rect, type Spot, type Grid } from './semi/tex';
import { cast } from './semi/people';
import { kindProps } from './semi/kinds';

export type Kind = 'ilha' | 'cidade' | 'arena' | 'bunker';
export type Stage = {
  kind: Kind; level: number; a: number; y0: number; rand: () => number;
  solid: Bucket; metal: Bucket; lit: Bucket; walls: Bucket; wallLit: Bucket; wallDecal: Bucket; decal: Bucket; wallGlow: Bucket;
  shadows: Spot[]; lamps: Spot[]; grids: Grid[];
  /** posiciona os baldes de parede na parede i (x ao longo dela, y do piso, z para dentro) */
  onWall(i: number, fn: (m: THREE.Matrix4) => void): void;
  quad(b: Bucket, r: Rect, w: number, h: number, p: V3, ry?: number): void;
  group: THREE.Group; textures: THREE.Texture[];
  anim: ((t: number) => void)[];
  night: ((on: boolean) => void)[];
};

/** acabamento de cada tema: a mesma família do salão, com materiais e cores próprias */
type Theme = { wall: number; dado: number; frieze: number; rug: string; stripe: string; floor: string; base: 'carpete' | 'deck' | 'placas' | 'taco'; side: number; sideLow: number; sign: string };
export const THEME: Record<Kind, Theme> = {
  bunker: { wall: 0xa3a4a6, dado: 0x55524e, frieze: 0xd9bd7c, rug: '#cd9566', stripe: '#5a3222', floor: '#beb29d', base: 'carpete', side: 0xe0c491, sideLow: 0x5d4e3f, sign: 'SALÃO 2' },
  ilha: { wall: 0xf0e9da, dado: 0x2c8a90, frieze: 0xe2c37c, rug: '#2a8f98', stripe: '#f6ead0', floor: '#c39a68', base: 'deck', side: 0xf3ecdd, sideLow: 0x2c8a90, sign: 'FAROL' },
  cidade: { wall: 0xc3cdd3, dado: 0x34506e, frieze: 0xf0be3c, rug: '#5d6a77', stripe: '#f0be3c', floor: '#a7abad', base: 'placas', side: 0xaeb8c0, sideLow: 0x34506e, sign: 'METRÔ' },
  arena: { wall: 0x9b9298, dado: 0x7a2429, frieze: 0xe0b04a, rug: '#96302f', stripe: '#e8bd62', floor: '#b98650', base: 'taco', side: 0xe0c491, sideLow: 0x5d4e3f, sign: 'RINGUE' },
};

export const WALL_T = 0.2;
const Y0 = -1.22, WALL_H = 1.76, CUT = 0.2;
const T8 = Math.tan(Math.PI / 8), C8 = Math.cos(Math.PI / 8);
const TOP = 0.3;
export const STAIR = { zb: 1.12, tread: 0.17, steps: 12, h: 1.08, w: 0.9, end: -1.42 };

export function build(opts: { kind: Kind; size: 'p' | 'm' | 'g'; seed: number }) {
  const level = opts.size === 'p' ? 0 : opts.size === 'm' ? 1 : 2;
  const a = [2.6, 2.95, 3.4][level];
  const rand = rng(opts.seed * 31 + opts.kind.length * 977 + opts.kind.charCodeAt(0));
  const outer = new THREE.Group();
  const group = new THREE.Group();
  group.position.y = TOP;
  outer.add(group);
  const theme = THEME[opts.kind];
  const textures: THREE.Texture[] = [];
  const keep = <T extends THREE.Texture>(t: T): T => { textures.push(t); return t; };

  const stage: Stage = {
    kind: opts.kind, level, a, y0: Y0, rand, group, textures,
    solid: new Bucket(), metal: new Bucket(), lit: new Bucket(),
    walls: new Bucket(true), wallLit: new Bucket(true), wallDecal: new Bucket(true, 1, true), decal: new Bucket(false, 1, true), wallGlow: new Bucket(true, 1, true),
    shadows: [], lamps: [], grids: [], anim: [], night: [],
    onWall(i, fn) {
      const th = i * Math.PI / 4;
      const m = new THREE.Matrix4().makeRotationY(th + Math.PI).setPosition(Math.sin(th) * a, Y0, Math.cos(th) * a);
      const wall: Wall = [-Math.sin(th), -Math.cos(th), -a];
      const list = [this.walls, this.wallLit, this.wallDecal, this.wallGlow];
      list.forEach((b) => { b.m = m; b.wall = wall; });
      fn(m);
      list.forEach((b) => { b.m = new THREE.Matrix4(); b.wall = null; });
    },
    quad(b, r, w, h, p, ry = 0) {
      const g = new THREE.PlaneGeometry(w, h);
      const uv = g.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (r[0] + uv.getX(i) * r[2]) / 512, 1 - (r[1] + (1 - uv.getY(i)) * r[3]) / 512);
      b.add(g, 0xffffff, { p, r: [0, ry, 0] });
    },
  };

  room(stage);
  if (opts.kind !== 'arena') stair(stage);
  kindProps(stage);
  cast(stage);

  // ---------- piso ----------
  const floor = floorTextures({
    half: a, rand, rug: opts.kind === 'arena' ? { w: Math.min(3.5, a * 2 - 1.9), l: Math.min(3.5, a * 2 - 1.9), cx: 0, cz: 0 } : { w: 2.55, l: Math.min(4.3, a * 2 - 1.15), cx: 0, cz: 0.1 },
    rugColor: theme.rug, stripe: theme.stripe, floor: theme.floor, base: theme.base,
    shadows: stage.shadows, lamps: stage.lamps, grids: stage.grids, lane: opts.kind === 'cidade',
  });
  keep(floor.map); keep(floor.glow);
  const shape = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const th = (i + 0.5) * Math.PI / 4, x = Math.sin(th) * a / C8, z = Math.cos(th) * a / C8;
    if (i === 0) shape.moveTo(x, -z); else shape.lineTo(x, -z);
  }
  const fg = new THREE.ShapeGeometry(shape);
  fg.rotateX(-Math.PI / 2);
  const fp = fg.getAttribute('position'), fuv = fg.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < fp.count; i++) fuv.setXY(i, (fp.getX(i) + a) / (2 * a), 1 - (fp.getZ(i) + a) / (2 * a));
  const floorMat = new THREE.MeshStandardMaterial({ map: floor.map, emissiveMap: floor.glow, emissive: 0xffffff, emissiveIntensity: 0.16, roughness: 0.95 });
  const floorMesh = new THREE.Mesh(fg, floorMat);
  floorMesh.position.y = Y0;
  group.add(floorMesh);

  // ---------- materiais ----------
  const noise = keep(grain(rand));
  const atl = keep(atlas(rand, theme.sign));
  const env = keep(envMap());
  const halo = keep(radial('rgba(255,255,255,1)', 'rgba(255,255,255,0)'));
  const rec = <T extends THREE.Material>(m: T) => cutaway(m, Y0, CUT, WALL_H + 0.3, WALL_T);
  const mSolid = new THREE.MeshStandardMaterial({ vertexColors: true, map: noise, roughness: 0.85 });
  const mWall = rec(new THREE.MeshStandardMaterial({ vertexColors: true, map: noise, roughness: 0.9 }));
  const mMetal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.28, envMap: env, envMapIntensity: 1.3 });
  const mLit = new THREE.MeshBasicMaterial({ vertexColors: true });
  const mWallLit = rec(new THREE.MeshBasicMaterial({ vertexColors: true }));
  const mDecal = new THREE.MeshStandardMaterial({ map: atl, emissiveMap: atl, emissive: 0xffffff, emissiveIntensity: 0.22, roughness: 0.9 });
  const mWallDecal = rec(mDecal.clone());
  const glowOpt = { map: halo, vertexColors: true, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false } as const;
  const mGlow = rec(new THREE.MeshBasicMaterial(glowOpt));
  const pairs: [Bucket, THREE.Material][] = [
    [stage.solid, mSolid], [stage.walls, mWall], [stage.metal, mMetal], [stage.lit, mLit], [stage.wallLit, mWallLit],
    [stage.decal, mDecal], [stage.wallDecal, mWallDecal], [stage.wallGlow, mGlow],
  ];
  for (const [b, m] of pairs) { const mesh = b.mesh(m); if (mesh) group.add(mesh); }
  const materials = [floorMat, ...pairs.map((p) => p[1])];

  stage.night.push((on) => {
    floorMat.emissiveIntensity = on ? 0.95 : 0.16;
    mDecal.emissiveIntensity = mWallDecal.emissiveIntensity = on ? 0.65 : 0.22;
    mGlow.opacity = on ? 0.75 : 0.22;
  });

  const radius = (a + WALL_T + (opts.kind === 'ilha' ? 0.5 : 0.14)) / C8;
  return {
    group: outer, radius,
    update(t: number, still: boolean) { const tt = still ? 2.6 : t; stage.anim.forEach((f) => f(tt)); },
    setReality(r: 'ceu' | 'vazio' | 'planta') { stage.night.forEach((f) => f(r === 'vazio')); },
    dispose() {
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
        if ((m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose();
      });
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      group.clear();
      outer.clear();
    },
  };
}

// ---------- paredes, portas, grades e luminárias ----------
const ORANGE = 0xffa646, WHITE = 0xfffaf0;

export function grille(s: Stage, x: number, y: number, cols: number): void {
  const cw = 0.085;
  s.walls.box(cols * cw + 0.08, 0.24, 0.06, 0x3a1f14, [x, y, 0.03]);
  for (let c = 0; c < cols; c++) for (let r = 0; r < 2; r++)
    s.wallLit.box(cw * 0.66, 0.07, 0.02, (c + r) % 5 === 2 ? 0xffd089 : ORANGE, [x + (c - (cols - 1) / 2) * cw, y - 0.048 + r * 0.096, 0.068]);
  s.wallGlow.add(new THREE.PlaneGeometry(cols * cw + 0.55, 0.62), 0xff8a2a, { p: [x, y, 0.085] });
}

export function ceilingLamp(s: Stage, x: number, y: number, cols: number): void {
  const cw = 0.17;
  for (let c = 0; c < cols; c++) {
    const off = (c % 3 === 1 ? 0.022 : 0);
    const cx = x + (c - (cols - 1) / 2) * cw;
    for (let r = 0; r < 2; r++) s.wallLit.box(cw * 0.74, 0.11, 0.02, WHITE, [cx, y - 0.07 + r * 0.14 + off, 0.075]);
    s.walls.box(cw, 0.34, 0.04, 0x2a2723, [cx, y + off, 0.04]);
  }
  s.wallGlow.add(new THREE.PlaneGeometry(cols * cw + 0.5, 0.75), 0xfff0d0, { p: [x, y, 0.095] });
}

/** aba do teto preto avançando sobre o salão, com a luminária geométrica vista de cima */
function soffitLamp(s: Stage, cols: number): void {
  const y = 1.66, w = cols * 0.19 + 0.16;
  s.walls.box(w, 0.06, 0.52, 0x17130f, [0, y, 0.24]);
  s.walls.box(w, 0.022, 0.025, 0x97774f, [0, y + 0.02, 0.505]);
  for (let c = 0; c < cols; c++) {
    const x = (c - (cols - 1) / 2) * 0.19, off = c % 3 === 1 ? 0.035 : 0;
    for (let r = 0; r < 2; r++) s.wallLit.box(0.14, 0.016, 0.16, WHITE, [x, y + 0.038, 0.16 + r * 0.19 + off]);
  }
  s.wallGlow.add(new THREE.PlaneGeometry(w + 0.5, 0.95).rotateX(-Math.PI / 2), 0xfff0d0, { p: [0, y + 0.07, 0.26] });
}

function sign(s: Stage, r: Rect, x: number, y: number): void {
  s.walls.box(0.66, 0.19, 0.04, 0x0c0b0a, [x, y, 0.035]);
  s.quad(s.wallDecal, r, 0.62, 0.155, [x, y, 0.058]);
}

function doorSurround(s: Stage): void {
  s.walls.box(1.34, 1.22, 0.05, 0x1b1917, [0, 0.61, 0.025]);
}

function openDoor(s: Stage, label: Rect): void {
  doorSurround(s);
  const outer = new THREE.Shape(octagonShape(1.14, 1.12, 0.24, 0.57));
  const hole = new THREE.Path(octagonShape(0.96, 1.02, 0.2, 0.54));
  outer.holes.push(hole);
  s.walls.add(new THREE.ExtrudeGeometry(outer, { depth: 0.09, bevelEnabled: false }), 0xc08562, { p: [0, 0, 0.03] });
  const inner = new THREE.ShapeGeometry(new THREE.Shape(octagonShape(0.96, 1.02, 0.2, 0.54)));
  const p = inner.getAttribute('position'), uv = inner.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, ((p.getX(i) + 0.48) / 0.96) * 0.5, 0.5 + ((p.getY(i) - 0.03) / 1.02) * 0.5);
  s.wallDecal.add(inner, 0xffffff, { p: [0, 0, 0.055] });
  for (let i = 0; i < 4; i++) {
    const x = -0.255 + i * 0.17;
    s.walls.box(0.155, 0.62, 0.05, 0xd6d3c8, [x, 0.41, 0.08], undefined, 0.35);
    s.walls.box(0.09, 0.09, 0.01, 0x34332f, [x, 0.61, 0.108]);
    s.walls.box(0.018, 0.09, 0.012, 0x55534d, [x + 0.045, 0.4, 0.108]);
  }
  sign(s, label, 0, 1.36);
  grille(s, 0, 1.6, 10);
}

function sealedDoor(s: Stage): void {
  doorSurround(s);
  s.walls.box(1.06, 1.08, 0.02, 0x2b2620, [0, 0.54, 0.06]);
  const tones = [0xe4dac0, 0xd3c7a6, 0x14120f, 0x8c8474, 0xece4cf];
  for (let i = 0; i < 15; i++) {
    const w = 0.36 + s.rand() * 0.4, ang = (s.rand() - 0.5) * 0.9;
    const x = (s.rand() - 0.5) * (1.0 - w), y = 0.16 + (i / 15) * 0.76 + (s.rand() - 0.5) * 0.1;
    s.walls.box(w, 0.07 + s.rand() * 0.07, 0.022, tones[i % 5], [x, y, 0.075 + i * 0.0022], [0, 0, ang]);
  }
  for (let i = 0; i < 9; i++) s.walls.box(0.13, 0.085, 0.02, i % 2 ? 0x15130f : 0xf0b429, [-0.52 + i * 0.13, 0.62, 0.12]);
  sign(s, ATLAS.placaB, 0, 1.36);
  grille(s, 0, 1.6, 8);
}

export function cone(s: Stage, x: number, z: number, fallen = 0): void {
  const y = s.y0;
  if (fallen) {
    s.solid.add(new THREE.ConeGeometry(0.1, 0.34, 10), 0xf26b1d, { p: [x, y + 0.085, z], r: [0, fallen, Math.PI / 2 - 0.22] });
    return;
  }
  s.solid.box(0.24, 0.035, 0.24, 0x2a2622, [x, y + 0.018, z], [0, 0.3, 0]);
  s.solid.cyl(0.018, 0.095, 0.34, 0xff7420, [x, y + 0.2, z], 10);
  s.solid.cyl(0.047, 0.064, 0.07, 0xfff3e0, [x, y + 0.21, z], 10);
  s.shadows.push({ x, z, rx: 0.22, rz: 0.22, a: 0.5 });
}

function room(s: Stage): void {
  const { a, level } = s, theme = THEME[s.kind];
  const side = 2 * a * T8;
  for (let i = 0; i < 8; i++) s.onWall(i, () => {
    const layer = (y0: number, y1: number, color: number, out: number, shade = 0) =>
      s.walls.add(trapezoid(side - out * T8 * 2, side + WALL_T * T8 * 2, y0, y1, -WALL_T, out), color, { shade });
    layer(0, 0.3, theme.dado, 0.028, 0.3);
    layer(0.3, 1.13, theme.wall, 0, 0.22);
    layer(1.13, 1.27, theme.frieze, 0.024);
    layer(1.27, WALL_H, 0x14110f, 0.004);
    layer(WALL_H, WALL_H + 0.04, 0x2c2620, 0.02);
    s.walls.box(side - 0.02, 0.03, 0.05, 0xb8935c, [0, WALL_H + 0.05, 0.012]);
    // juntas do reboco e pilaretes nos cantos
    const n = Math.max(2, Math.round(side / 0.62));
    for (let k = 1; k < n; k++) s.walls.box(0.014, 0.82, 0.006, 0x77787b, [-side / 2 + (k * side) / n, 0.715, 0.001]);
    // estação: azulejo branco em fiadas
    if (s.kind === 'cidade') for (let k = 1; k < 6; k++) s.walls.box(side - 0.1, 0.01, 0.006, 0x8b98a2, [0, 0.3 + k * 0.138, 0.001]);
    for (const e of [-1, 1]) {
      s.walls.box(0.09, 1.13, 0.07, 0x3d3a36, [e * (side / 2 - 0.06), 0.565, 0.02], undefined, 0.3);
      s.walls.box(0.06, 0.04, 0.02, 0xd9bd7c, [e * (side / 2 - 0.06), 1.0, 0.06]);
    }
  });

  s.onWall(4, () => openDoor(s, ATLAS.placaA));
  s.grids.push({ x: 0, z: -a, ang: Math.PI, big: 1.3 });
  if (s.kind === 'cidade') s.onWall(2, () => { sign(s, ATLAS.placaC, 0, 1.36); grille(s, 0, 1.6, 10); });
  else s.onWall(2, () => sealedDoor(s));
  if (s.kind !== 'cidade') s.grids.push({ x: a, z: 0, ang: Math.PI / 2, big: 1.55 });
  s.onWall(6, () => openDoor(s, ATLAS.placaC));
  s.grids.push({ x: -a, z: 0, ang: -Math.PI / 2, big: 1.55 });
  if (s.kind !== 'cidade') { cone(s, a - 0.36, -0.38); cone(s, a - 0.42, 0.42); cone(s, a - 0.7, 0.12, 0.8); }

  // lados sem porta: luminárias brancas no teto preto
  for (const i of [1, 3, 5, 7]) s.onWall(i, () => {
    if (i === 3 || i === 7) ceilingLamp(s, 0, 1.52, Math.min(8, Math.floor((side - 0.45) / 0.17)));
    else soffitLamp(s, Math.min(8, Math.floor((side - 0.4) / 0.2)));
    if ((i === 1 || i === 5) && s.kind !== 'ilha') grille(s, 0, 0.93, level > 0 ? 9 : 7);
    const th = i * Math.PI / 4;
    s.lamps.push({ x: Math.sin(th) * (a - 0.55), z: Math.cos(th) * (a - 0.55), rx: 0.95, rz: 0.95, a: 0.32 });
    if ((i === 1 || i === 5) && s.kind !== 'ilha') s.grids.push({ x: Math.sin(th) * a, z: Math.cos(th) * a, ang: th });
  });
  // parede 0: elevador de duas folhas
  s.onWall(0, () => {
    doorSurround(s);
    for (const e of [-1, 1]) {
      s.walls.box(0.46, 1.04, 0.03, 0xb9b6ae, [e * 0.235, 0.52, 0.065], undefined, 0.3);
      s.walls.box(0.03, 0.4, 0.015, 0x4c4a45, [e * 0.05, 0.55, 0.086]);
    }
    s.wallLit.box(0.3, 0.05, 0.02, ORANGE, [0, 1.13, 0.065]);
    grille(s, 0, 1.6, 10);
    sign(s, ATLAS.placaC, 0, 1.36);
  });

  // base octogonal da maquete
  const ro = (a + WALL_T + 0.1) / C8;
  const slab = (r0: number, r1: number, y0: number, y1: number, color: number) =>
    s.solid.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, 8, 1, false, Math.PI / 8), color, { p: [0, s.y0 + (y0 + y1) / 2, 0] });
  slab(ro, ro, -0.2, -0.012, 0x6b655d);
  slab(ro + 0.02, ro + 0.02, -0.235, -0.2, 0xb08d5c);
  if (s.kind === 'bunker') {
    slab(ro - 0.04, ro - 0.02, -0.36, -0.235, 0x8a6342);
    slab(ro - 0.1, ro - 0.05, -0.5, -0.36, 0x6b4a33);
    slab(ro - 0.22, ro - 0.11, -0.64, -0.5, 0x4a352a);
  } else {
    slab(ro - 0.07, ro - 0.02, -0.42, -0.235, 0x3d3935);
    slab(ro - 0.2, ro - 0.12, -0.5, -0.42, 0x25221f);
  }
}

// ---------- escada central ----------
function stair(s: Stage): void {
  const { zb, tread, steps, h, w, end } = STAIR, theme = THEME[s.kind];
  const y = s.y0, rise = h / steps, zt = zb - steps * tread;
  for (let i = 0; i < steps; i++) {
    const z = zb - i * tread, top = (i + 1) * rise;
    s.solid.box(w, top, tread, 0xa9a398, [0, y + top / 2, z - tread / 2], undefined, 0.35);
    s.solid.box(w, 0.022, 0.045, 0xe9e4d8, [0, y + top - 0.009, z - 0.018]);
    s.solid.box(w, 0.02, 0.012, 0x6d675f, [0, y + top - 0.033, z + 0.001]);
  }
  s.solid.box(w, h, zt - end, 0xa9a398, [0, y + h / 2, (zt + end) / 2], undefined, 0.35);

  const front = zb + 0.1, lip = 0.13;
  const slopeY = (z: number) => lip + ((front - z) * h) / (front - zt);
  const prism = (pts: [number, number][], thick: number, x: number, color: number, shade = 0) => {
    const sh = new THREE.Shape(pts.map(([z, yy]) => new THREE.Vector2(-z, yy)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    s.solid.add(g, color, { p: [x - thick / 2, y, 0], shade });
  };
  for (const e of [-1, 1]) {
    const x = e * (w / 2 + 0.065);
    prism([[front, 0], [front, lip], [zt, lip + h], [end, lip + h], [end, 0]], 0.13, x, theme.side, 0.14);
    const cutZ = front - ((0.44 - 0.02) * (front - zt)) / h;
    prism([[front + 0.004, 0], [front + 0.004, 0.04], [cutZ, 0.46], [end - 0.004, 0.46], [end - 0.004, 0]], 0.142, x, theme.sideLow, 0.2);
    // filete claro na diagonal
    s.solid.rod([x + e * 0.068, y + 0.05, front - 0.3], [x + e * 0.068, y + slopeY(zt) - 0.2, zt - 0.02], 0.011, 0xeadbb4, 5);
    // corrimão de metal: longarina, balaústres e tubo
    s.metal.rod([x, y + lip + 0.02, front], [x, y + slopeY(zt) + 0.02, zt], 0.048, 0xd8d8d8, 6);
    s.metal.rod([x, y + slopeY(zt) + 0.02, zt], [x, y + slopeY(zt) + 0.02, end], 0.045, 0xd8d8d8, 6);
    const N = 7;
    for (let i = 0; i <= N; i++) {
      const z = front - 0.04 - (i / N) * (front - 0.04 - zt);
      const yy = y + slopeY(z);
      s.metal.rod([x, yy, z], [x, yy + 0.22, z], 0.015, 0xc9cbce, 6);
    }
    s.metal.rod([x, y + slopeY(front - 0.02) + 0.23, front], [x, y + slopeY(zt) + 0.23, zt], 0.028, 0xf4f4f4, 10);
    s.metal.rod([x, y + slopeY(zt) + 0.23, zt], [x, y + slopeY(zt) + 0.23, end + 0.03], 0.028, 0xf4f4f4, 10);
    s.metal.rod([x, y + slopeY(zt), end + 0.03], [x, y + slopeY(zt) + 0.26, end + 0.03], 0.03, 0xc9cbce, 8);
    s.metal.cyl(0.042, 0.048, 0.38, 0xe6e6e6, [x, y + 0.19, front + 0.02], 10);
    s.metal.add(new THREE.SphereGeometry(0.05, 10, 6), 0xffffff, { p: [x, y + 0.39, front + 0.02] });
  }
  // fundo da escada: mesmo acabamento em dois tons, porta de serviço e grade laranja
  s.solid.box(w + 0.26, 0.6, 0.025, theme.side, [0, y + h - 0.28, end - 0.008], undefined, 0.14);
  s.solid.box(w + 0.27, 0.48, 0.035, theme.sideLow, [0, y + 0.24, end - 0.012], undefined, 0.2);
  s.solid.box(0.46, 0.7, 0.03, 0x1b1917, [0, y + 0.35, end - 0.028]);
  s.solid.box(0.36, 0.64, 0.03, 0xa7a39a, [0, y + 0.32, end - 0.038], undefined, 0.3);
  s.solid.box(0.04, 0.12, 0.02, 0x45433e, [-0.11, y + 0.34, end - 0.06]);
  s.solid.box(0.54, 0.17, 0.03, 0x3a1f14, [0, y + 0.86, end - 0.022]);
  for (let c = 0; c < 6; c++) s.lit.box(0.055, 0.09, 0.02, ORANGE, [(c - 2.5) * 0.08, y + 0.86, end - 0.04]);
  s.shadows.push({ x: 0, z: -0.25, rx: 1.05, rz: 1.75, a: 0.55 }, { x: 0, z: zb + 0.05, rx: 0.75, rz: 0.3, a: 0.35 });

  if (s.kind === 'cidade') {
    // boca do teto preto no alto da escada, com luminária geométrica
    const top = h + 0.72, cz = (zt + end) / 2 - 0.02;
    for (const e of [-1, 1]) s.solid.box(0.11, top - h - 0.1, 0.11, 0x1a1714, [e * (w / 2 + 0.065), y + (top + h) / 2 + 0.05, end + 0.06]);
    s.solid.add(new THREE.CylinderGeometry(0.55, 0.5, 0.12, 8, 1, false, Math.PI / 8), 0x17130f, { p: [0, y + top + 0.05, cz + 0.02] });
    s.solid.add(new THREE.CylinderGeometry(0.575, 0.575, 0.025, 8, 1, true, Math.PI / 8), 0x97774f, { p: [0, y + top + 0.1, cz + 0.02] });
    for (let c = 0; c < 4; c++) for (let r = 0; r < 2; r++)
      s.lit.box(0.14, 0.016, 0.12, WHITE, [(c - 1.5) * 0.17 + (r ? 0.03 : -0.03), y + top + 0.122, cz - 0.06 + r * 0.16]);
  }
}
