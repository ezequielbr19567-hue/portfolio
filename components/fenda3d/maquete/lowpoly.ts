import * as THREE from 'three';
import { finish, type Steps } from './passos';
import { Mesher, mulberry, ring } from './lowpoly/kit';
import type { V } from './lowpoly/kit';
import { WINDOW } from './lowpoly/props';
import { THEMES, WATER } from './lowpoly/themes';
import type { World } from './lowpoly/themes';
import { mundo } from './lowpoly/world';

type Kind = 'ilha' | 'cidade' | 'mundo' | 'arena' | 'bunker';
type Size = 'p' | 'm' | 'g';
type Reality = 'ceu' | 'vazio';

const SIZES: Record<Size, { Rw: number; q: number }> = { p: { Rw: 2.95, q: 0.7 }, m: { Rw: 3.4, q: 1 }, g: { Rw: 4.0, q: 1.4 } };
const TAU = Math.PI * 2;

/** Mar facetado em prisma de 14 lados, com as camadas escuras do corte na borda. */
function makeSea(rnd: () => number, Rw: number, slab: Mesher) {
  const sides = 14, seg = sides * 3, rings = 9;
  const edge = (a: number, k: number): [number, number] => {
    const step = TAU / sides;
    const local = (((a % step) + step) % step) - step / 2;
    const r = (Rw * k * Math.cos(step / 2)) / Math.cos(local);
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  const grid: [number, number, number][] = [];
  for (let i = 0; i <= rings; i++) {
    for (let j = 0; j < seg; j++) {
      const inner = i > 0 && i < rings;
      const a = (j / seg) * TAU + (inner ? (rnd() - 0.5) * 0.09 : 0);
      const k = i / rings + (inner ? (rnd() - 0.5) * 0.06 : 0);
      const [x, z] = edge(a, k);
      grid.push([x, z, i === rings ? 0 : 1]);
    }
  }
  const idx: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * seg + j, b = i * seg + ((j + 1) % seg), d = a + seg, e = b + seg;
      for (const t of [[a, b, d], [b, e, d]]) {
        if (i === 0 && t[0] === a && t[1] === b) continue;
        idx.push(...t);
        c.set(i > 6 ? 0x2a63b8 : [0x2f6fc6, 0x2c69bf, 0x3376cc][Math.floor(rnd() * 3)]);
        c.multiplyScalar(0.95 + rnd() * 0.1);
        for (let n = 0; n < 3; n++) col.push(c.r, c.g, c.b);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(idx.length * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const move = (t: number) => {
    for (let n = 0; n < idx.length; n++) {
      const [x, z, free] = grid[idx[n]];
      pos[n * 3] = x;
      pos[n * 3 + 1] = WATER + free * 0.014 * (Math.sin(x * 3.3 + t * 1.6) + Math.sin(z * 2.7 - t * 1.25 + x));
      pos[n * 3 + 2] = z;
    }
    geo.attributes.position.needsUpdate = true;
  };
  move(0);
  geo.computeVertexNormals();
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, WATER, 0), Rw * 1.05);

  const loop = (k: number, y: number): V[] => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * TAU;
    const [x, z] = edge(a, k);
    return [x, y, z];
  });
  slab.loft(loop(0.965, WATER + 0.006), loop(1, WATER + 0.006), 0xc9e6fb);
  slab.loft(loop(1, WATER - 0.05), loop(1, WATER + 0.006), 0xaed8f8);
  slab.loft(loop(1, WATER - 0.21), loop(1, WATER - 0.05), 0x2a62b4, 0x4a8ad4);
  slab.loft(loop(0.93, WATER - 0.21), loop(1, WATER - 0.21), 0x3f7fcc);
  slab.loft(loop(0.93, WATER - 0.37), loop(0.93, WATER - 0.21), 0x1d467f, 0x265899);
  slab.loft(loop(0.84, WATER - 0.37), loop(0.93, WATER - 0.37), 0x2a5a9c);
  slab.loft(loop(0.84, WATER - 0.5), loop(0.84, WATER - 0.37), 0x132f58, 0x1a3c6c);
  return { geo, move };
}

/** Luz somada: a borda some pela transparência; cor preta opaca viraria mancha fora da base (o fundo da tela é transparente). */
const GLOW = [0.22, 0.11, 0.024, 1], BEAM = [1, 0.73, 0.26, 0.63], BEAM_LEN = 1.08;
const faded = (c: number[]) => [c[0], c[1], c[2], 0];

function makePools(pools: V[], r: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  for (const [x, y, z] of pools) {
    const o = ring(x, y, z, r, r, 12);
    for (let i = 0; i < 12; i++) {
      const a = o[i], b = o[(i + 1) % 12];
      pos.push(x, y + 0.012, z, ...a, ...b);
      col.push(...GLOW, ...faded(GLOW), ...faded(GLOW));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  return g;
}

/** Guarda as duas versões das cores do que acende: dia (vidro apagado) e noite. */
function twoTone(geo: THREE.BufferGeometry): (night: boolean) => void {
  const attr = geo.getAttribute('color') as THREE.BufferAttribute;
  const lit = (attr.array as Float32Array).slice(), off = lit.slice();
  const win = new THREE.Color(WINDOW), pane = new THREE.Color(0x6fa9cf);
  for (let i = 0; i < off.length; i += 3) {
    const isWindow = Math.abs(lit[i] - win.r) < 0.002 && Math.abs(lit[i + 1] - win.g) < 0.002;
    off.set(isWindow ? [pane.r, pane.g, pane.b] : [lit[i] * 0.55, lit[i + 1] * 0.55, lit[i + 2] * 0.6], i);
  }
  const paint = (night: boolean) => {
    (attr.array as Float32Array).set(night ? lit : off);
    attr.needsUpdate = true;
  };
  paint(false);
  return paint;
}

type Opts = { kind: Kind; size: Size; seed: number };
type Maquete = { group: THREE.Group; radius: number; front: number; update(t: number, still: boolean): void; setReality(r: Reality): void; dispose(): void };

export const build = (opts: Opts) => finish(steps(opts));

export function* steps(opts: Opts): Steps<Maquete> {
  const { q } = SIZES[opts.size];
  // o mundo e a ilhota têm base própria; os demais seguem o tamanho do pacote
  const Rw = opts.kind === 'mundo' ? 4.2 : opts.kind === 'ilha' ? 2.45 : SIZES[opts.size].Rw;
  const shadows = opts.kind === 'ilha' || opts.kind === 'cidade' || opts.kind === 'mundo';
  const rnd = mulberry(opts.seed * 7 + opts.kind.length * 131 + opts.kind.charCodeAt(0));
  const w: World = {
    rnd, Rw, q,
    m: new Mesher(rnd, 0.085), glow: new Mesher(rnd, 0), foam: new Mesher(rnd, 0.035),
    pools: [], flames: [], smoke: [], flags: [], actors: [], inst: [], poolR: 0.4, smokeS: 1,
  };
  if (opts.kind === 'mundo') yield* mundo(w); else THEMES[opts.kind](w);
  yield;
  const sea = makeSea(rnd, Rw, w.m);

  const group = new THREE.Group();
  const scene = new THREE.Group();
  if (opts.kind === 'mundo') scene.position.y = 0.42; // centra serra e mar no quadro
  scene.rotation.y = -0.7; // com o grupo em 0.7 (`front`) a praia fica de frente
  group.add(scene);

  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T): T => { owned.push(x); return x; };
  const solid = own(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
  const water = own(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55, metalness: 0.05 }));
  water.side = THREE.DoubleSide;
  const glass = own(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const surf = own(solid.clone());
  const switches: ((night: boolean) => void)[] = [];
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = scene): THREE.Mesh => {
    const mesh = new THREE.Mesh(own(geo), mat);
    if (shadows && mat !== glass) { mesh.castShadow = mat === solid; mesh.receiveShadow = true; }
    parent.add(mesh);
    return mesh;
  };

  add(w.m.geometry(), solid);
  yield;

  // árvores e gente do mundo: uma malha instanciada por forma
  const moving: ((t: number) => void)[] = [];
  const obj = new THREE.Object3D(), tint = new THREE.Color();
  for (const it of w.inst) {
    yield;
    const mesh = new THREE.InstancedMesh(own(it.m.geometry()), solid, it.n);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    mesh.frustumCulled = false;
    owned.push(mesh);
    const place = (t: number) => {
      for (let i = 0; i < it.n; i++) {
        it.pose(i, obj, t);
        obj.updateMatrix();
        mesh.setMatrixAt(i, obj.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    place(0);
    if (it.color) for (let i = 0; i < it.n; i++) mesh.setColorAt(i, tint.set(it.color(i)));
    if (it.moves) moving.push(place);
    scene.add(mesh);
  }
  add(sea.geo, water);
  const foam = add(w.foam.geometry(), surf);
  switches.push(twoTone(add(w.glow.geometry(), glass).geometry));

  const actors = w.actors.map((a) => {
    const holder = new THREE.Group();
    scene.add(holder);
    add(a.m.geometry(), solid, holder);
    if (a.glow && a.glow.pos.length) switches.push(twoTone(add(a.glow.geometry(), glass, holder).geometry));
    return { holder, a };
  });

  yield;
  // bandeiras
  const SEG = 5;
  const flagPos = new Float32Array(w.flags.length * SEG * 18);
  const flagGeo = w.flags.length ? new THREE.BufferGeometry() : null;
  if (flagGeo) {
    const col: number[] = [];
    const c = new THREE.Color();
    for (const f of w.flags) {
      for (let i = 0; i < SEG; i++) {
        c.set(f.col).multiplyScalar(i === 1 ? 1.5 : i % 2 ? 1.08 : 0.92);
        for (let n = 0; n < 6; n++) col.push(c.r, c.g, c.b);
      }
    }
    flagGeo.setAttribute('position', new THREE.BufferAttribute(flagPos, 3).setUsage(THREE.DynamicDrawUsage));
    flagGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
  const wave = (t: number) => {
    let o = 0;
    w.flags.forEach((f, k) => {
      const rx = Math.cos(f.ry), rz = -Math.sin(f.ry), nx = Math.sin(f.ry), nz = Math.cos(f.ry);
      const pt = (u: number, side: number): V => {
        const bend = Math.sin(u * 4.5 - t * 4 + k) * 0.035 * u;
        const half = (f.w / 2) * side * (u > 0.99 ? 0.25 : 1);
        return [f.p[0] + rx * half + nx * bend, f.p[1] - u * f.h, f.p[2] + rz * half + nz * bend];
      };
      for (let i = 0; i < SEG; i++) {
        const u = i / SEG, v = (i + 1) / SEG;
        const a = pt(u, -1), b = pt(u, 1), c = pt(v, 1), d = pt(v, -1);
        for (const p of [a, b, c, a, c, d]) { flagPos[o++] = p[0]; flagPos[o++] = p[1]; flagPos[o++] = p[2]; }
      }
    });
    if (flagGeo) flagGeo.attributes.position.needsUpdate = true;
  };
  if (flagGeo) {
    wave(0);
    flagGeo.computeVertexNormals();
    flagGeo.computeBoundingSphere();
    add(flagGeo, solid);
  }

  // chamas e fumaça (instâncias)
  const dummy = new THREE.Object3D();
  let flames: THREE.InstancedMesh | null = null;
  if (w.flames.length) {
    const fm = new Mesher(rnd, 0);
    const lo = ring(0, 0.02, 0, 0.06, 0.06, 5), mid = ring(0, 0.07, 0, 0.075, 0.075, 5);
    fm.fan(lo, [0, 0, 0], 0xff6a1e);
    fm.loft(lo, mid, 0xff6a1e, 0xff9a26);
    fm.fan(mid, [0.02, 0.24, 0], 0xff9a26, 0xffe36a);
    const flameMat = own(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    flames = new THREE.InstancedMesh(own(fm.geometry()), flameMat, w.flames.length);
    flames.frustumCulled = false;
    owned.push(flames);
    scene.add(flames);
  }
  let smoke: THREE.InstancedMesh | null = null;
  const PUFFS = 5;
  if (w.smoke.length) {
    const mat = own(new THREE.MeshLambertMaterial({ color: 0xdfe3ee, flatShading: true }));
    smoke = new THREE.InstancedMesh(own(new THREE.IcosahedronGeometry(0.09 * w.smokeS, 0)), mat, w.smoke.length * PUFFS);
    smoke.frustumCulled = false;
    owned.push(smoke);
    scene.add(smoke);
  }
  const burn = (t: number) => {
    if (flames) {
      w.flames.forEach((f, i) => {
        dummy.position.set(...f.p);
        dummy.rotation.set(0, t * 3 + i, 0);
        const k = 1 + Math.sin(t * 11 + i * 2) * 0.14 + Math.sin(t * 17 + i) * 0.08;
        dummy.scale.set(f.s, f.s * k, f.s);
        dummy.updateMatrix();
        flames!.setMatrixAt(i, dummy.matrix);
      });
      flames.instanceMatrix.needsUpdate = true;
    }
    if (smoke) {
      w.smoke.forEach((p, i) => {
        for (let n = 0; n < PUFFS; n++) {
          const u = (t * 0.16 + n / PUFFS) % 1;
          dummy.position.set(p[0] + u * 0.3 * w.smokeS, p[1] + u * 0.7 * w.smokeS, p[2] - u * 0.12 * w.smokeS);
          dummy.rotation.set(u * 2, n, u);
          dummy.scale.setScalar(Math.sin(Math.min(1, u * 1.15) * Math.PI) * 0.85 + 0.12);
          dummy.updateMatrix();
          smoke!.setMatrixAt(i * PUFFS + n, dummy.matrix);
        }
      });
      smoke.instanceMatrix.needsUpdate = true;
    }
  };

  // luzes da noite
  const poolMat = own(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const pools = new THREE.Mesh(own(makePools(w.pools, w.poolR)), poolMat);
  pools.visible = false;
  scene.add(pools);
  let beam: THREE.Mesh | null = null;
  if (w.beacon) {
    const pos: number[] = [], col: number[] = [];
    for (const s of [-1, 1]) {
      const x = s * BEAM_LEN;
      pos.push(0, 0, 0, x, 0.19, 0, x, -0.19, 0, 0, 0, 0, x, 0, 0.26, x, 0, -0.26);
      for (let i = 0; i < 2; i++) col.push(...BEAM, ...faded(BEAM), ...faded(BEAM));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    beam = new THREE.Mesh(own(g), poolMat);
    beam.position.set(...w.beacon);
    beam.visible = false;
    scene.add(beam);
  }

  let night = false;

  const update = (t: number, still: boolean) => {
    const s = still ? 0 : t;
    sea.move(s);
    const k = 1 + Math.sin(s * 1.7) * 0.004;
    foam.scale.set(k, 1, k);
    for (const { holder, a } of actors) a.pose(holder, s);
    if (flagGeo) wave(s);
    burn(s);
    for (const f of moving) f(s);
    if (beam) beam.rotation.y = s * 0.9 + 0.9;
    if (night) glass.color.setScalar(1.15 + Math.sin(s * 7) * 0.04);
  };
  update(0, true);

  return {
    group,
    front: 0.7,
    radius: opts.kind === 'mundo' ? Rw / 1.19 : opts.kind === 'ilha' ? Rw * 1.05 : Rw * 1.02,
    update,
    setReality(r) {
      night = r === 'vazio';
      for (const flip of switches) flip(night);
      glass.color.setScalar(night ? 1.15 : 1);
      water.color.set(night ? 0x9a98cc : 0xffffff);
      // à noite o cenário escurece e só janelas e lâmpadas ficam acesas
      solid.color.set(night ? 0xa09ccc : 0xffffff);
      surf.color.set(night ? 0xc4c4e4 : 0xffffff);
      pools.visible = night;
      if (beam) beam.visible = night;
    },
    dispose() {
      for (const x of owned) x.dispose();
      owned.length = 0;
      group.clear();
    },
  };
}
