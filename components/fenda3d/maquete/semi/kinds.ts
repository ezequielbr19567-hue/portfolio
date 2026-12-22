import * as THREE from 'three';
import type { Stage } from '../semi';
import { WALL_T, STAIR, grille } from '../semi';
import { ATLAS, canvas, tex, type Rect } from './tex';
import type { V3 } from './kit';
import { farol, metro, ringue } from './centro';

const C8 = Math.cos(Math.PI / 8);

/** coloca peças de chão no referencial da parede i (x ao longo, z para dentro do salão) */
function at(s: Stage, i: number, fn: (p: (x: number, z: number) => [number, number]) => void): void {
  const th = i * Math.PI / 4;
  const m = new THREE.Matrix4().makeRotationY(th + Math.PI).setPosition(Math.sin(th) * s.a, s.y0, Math.cos(th) * s.a);
  const list = [s.solid, s.metal, s.lit, s.decal];
  list.forEach((b) => (b.m = m));
  fn((x, z) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(m); return [v.x, v.z]; });
  list.forEach((b) => (b.m = new THREE.Matrix4()));
}

function shade(s: Stage, q: [number, number], rx: number, rz = rx, a = 0.45): void {
  s.shadows.push({ x: q[0], z: q[1], rx, rz, a });
}

function windowOn(s: Stage, i: number, r: Rect): void {
  s.onWall(i, () => {
    s.walls.box(1.34, 0.72, 0.05, 0x26221e, [0, 0.72, 0.025]);
    s.quad(s.wallDecal, r, 1.22, 0.62, [0, 0.72, 0.056]);
    for (const x of [-0.2, 0.2]) s.walls.box(0.03, 0.62, 0.02, 0x2e2a25, [x, 0.72, 0.066]);
    s.walls.box(1.42, 0.05, 0.11, 0xcdb27c, [0, 0.34, 0.05]);
  });
}

function bench(s: Stage, i: number, x: number, z: number, color = 0x9a6a3f): void {
  at(s, i, (p) => {
    for (let k = 0; k < 3; k++) s.solid.box(0.92, 0.035, 0.075, color, [x, 0.21, z - 0.09 + k * 0.09]);
    for (let k = 0; k < 2; k++) s.solid.box(0.92, 0.075, 0.03, color, [x, 0.31 + k * 0.1, z - 0.15]);
    for (const e of [-1, 1]) {
      s.metal.box(0.04, 0.2, 0.26, 0x8f9296, [x + e * 0.4, 0.1, z]);
      s.metal.box(0.04, 0.26, 0.03, 0x8f9296, [x + e * 0.4, 0.33, z - 0.16]);
    }
    shade(s, p(x, z), 0.55, 0.55, 0.3);
  });
}

/** vaso de planta, em coordenadas locais da parede; q é o mesmo ponto no mundo, para a sombra */
function plant(s: Stage, x: number, z: number, q: [number, number]): void {
  const y = 0;
  s.solid.cyl(0.14, 0.1, 0.22, 0x8d5a3b, [x, y + 0.11, z], 8);
  s.solid.cyl(0.15, 0.15, 0.035, 0xb8935c, [x, y + 0.22, z], 8);
  for (let k = 0; k < 4; k++) s.solid.add(new THREE.IcosahedronGeometry(0.13 - k * 0.012, 0), k % 2 ? 0x3f8a46 : 0x2f6e3a, {
    p: [x + (s.rand() - 0.5) * 0.14, y + 0.3 + k * 0.085, z + (s.rand() - 0.5) * 0.14], r: [s.rand(), s.rand(), 0],
  });
  shade(s, q, 0.24);
}

// ---------- ilha: água em volta, coqueiros e janelas para o mar ----------
function ilha(s: Stage): void {
  for (const i of [1, 3, 5, 7]) windowOn(s, i, ATLAS.mar);
  farol(s);
  const { a, y0, level } = s;
  const r0 = (a + WALL_T + 0.08) / C8, r1 = (a + WALL_T + 0.46) / C8;
  const ring = (ri: number, ro: number, y: number) => {
    const g = new THREE.RingGeometry(ri, ro, 8, 1, Math.PI / 8);
    g.rotateX(-Math.PI / 2);
    g.translate(0, y, 0);
    return g;
  };
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#2c93a6'; g.fillRect(0, 0, 256, 256);
  // manchas de fundo e reflexos curvos, repetindo sem emenda
  const wrap = (x: number, y: number, fn: (x: number, y: number) => void) => {
    for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) fn(x + dx, y + dy);
  };
  for (let i = 0; i < 40; i++) {
    const r = 14 + s.rand() * 30, color = s.rand() < 0.5 ? '12,70,104' : '96,200,196';
    wrap(s.rand() * 256, s.rand() * 256, (x, y) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${color},.5)`); gr.addColorStop(1, `rgba(${color},0)`);
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
  g.lineWidth = 2.5; g.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const r = 8 + s.rand() * 16, a0 = 0.9 + s.rand() * 0.5;
    g.strokeStyle = `rgba(215,250,246,${0.2 + s.rand() * 0.45})`;
    wrap(s.rand() * 256, s.rand() * 256, (x, y) => { g.beginPath(); g.arc(x, y - r, r, a0, Math.PI - a0); g.stroke(); });
  }
  const water = tex(c);
  water.wrapS = water.wrapT = THREE.RepeatWrapping;
  water.repeat.set(2.4, 2.4);
  s.textures.push(water);
  const sea = new THREE.Mesh(ring(r0 - 0.06, r1, y0 - 0.17), new THREE.MeshStandardMaterial({ map: water, emissiveMap: water, emissive: 0xffffff, emissiveIntensity: 0.08, roughness: 0.3 }));
  s.group.add(sea);
  s.solid.add(ring(r1 - 0.015, r1 + 0.05, y0 - 0.165), 0xf4ffff);
  s.solid.add(new THREE.CylinderGeometry(r1 + 0.05, r1 - 0.03, 0.17, 8, 1, true, Math.PI / 8), 0x1d7f96, { p: [0, y0 - 0.25, 0] });
  s.solid.add(new THREE.CylinderGeometry(r1 - 0.03, r1 - 0.22, 0.17, 8, 1, true, Math.PI / 8), 0x6d6a66, { p: [0, y0 - 0.42, 0] });

  // boias
  const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.05, 8, 14).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xff5a36, roughness: 0.6 }));
  s.group.add(buoy);
  const rm = (r0 + r1) / 2 * C8;
  s.anim.push((t) => {
    water.offset.set((t * 0.018) % 1, (t * 0.031) % 1);
    const u = t * 0.09 + 0.2;
    buoy.position.set(Math.sin(u) * rm, y0 - 0.14 + Math.sin(t * 2.2) * 0.02, Math.cos(u) * rm);
    buoy.rotation.z = Math.sin(t * 1.7) * 0.15;
  });
  s.night.push((on) => { (sea.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 0.3 : 0.08; });

  // coqueiros em vaso
  const palms: V3[] = [];
  const spots: [number, number, number][] = [[1, 0.62, 0.34], [5, -0.6, 0.34], [7, 0.62, 0.34], [1, -0.66, 0.34], [3, 0.7, 0.3]];
  for (let k = 0; k < 3 + level; k++) {
    const [i, x, z] = spots[k];
    at(s, i, (p) => {
      const [px, pz] = p(x, z);
      let top: V3 = [x, 0.18, z];
      s.solid.cyl(0.17, 0.12, 0.2, 0xe8e2d2, [x, 0.1, z], 8);
      const lean = x > 0 ? -1 : 1;
      for (let j = 0; j < 5; j++) {
        const n: V3 = [top[0] + lean * j * 0.012, top[1] + 0.17, top[2] + j * 0.008];
        s.solid.rod(top, n, 0.042 - j * 0.004, j % 2 ? 0x8a6136 : 0xa87b48, 6);
        top = n;
      }
      const [tx, tz] = p(top[0], top[2]);
      palms.push([tx, y0 + top[1], tz]);
      s.solid.add(new THREE.IcosahedronGeometry(0.065, 0), 0x6b4a22, { p: [top[0], top[1] - 0.02, top[2]] });
      shade(s, [px, pz], 0.34);
    });
  }
  const leaf = new THREE.ConeGeometry(0.1, 0.55, 4, 3).rotateZ(-Math.PI / 2).translate(0.27, 0, 0);
  const lp = leaf.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < lp.count; i++) lp.setY(i, lp.getY(i) * 0.18 - lp.getX(i) ** 2 * 0.62 + lp.getX(i) * 0.12);
  leaf.computeVertexNormals();
  const fronds = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ color: 0x3f9e48, roughness: 0.75, side: THREE.DoubleSide, flatShading: true }), palms.length * 7);
  fronds.frustumCulled = false;
  s.group.add(fronds);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  s.anim.push((t) => {
    palms.forEach((p, i) => {
      for (let k = 0; k < 7; k++) {
        e.set(0, (k / 7) * Math.PI * 2 + i, 0.22 + (k % 2) * 0.18 + Math.sin(t * 1.4 + i + k) * 0.05);
        fronds.setMatrixAt(i * 7 + k, m.compose(v.set(...p), q.setFromEuler(e), one));
      }
    });
    fronds.instanceMatrix.needsUpdate = true;
  });
  // prancha encostada
  at(s, 3, (p) => {
    s.solid.add(new THREE.SphereGeometry(0.5, 12, 8), 0xf7c948, { p: [-0.88, 0.45, 0.14], s: [0.3, 0.95, 0.07], r: [-0.12, 0, 0.06] });
    s.solid.box(0.035, 0.82, 0.02, 0xd0463b, [-0.88, 0.45, 0.176], [-0.12, 0, 0.06]);
    shade(s, p(-0.88, 0.18), 0.2);
  });
}

// ---------- cidade: estação com catracas, máquina e vista noturna ----------
function cidade(s: Stage): void {
  windowOn(s, 3, ATLAS.cidade);
  windowOn(s, 7, ATLAS.cidade);
  metro(s);
  const green = new THREE.MeshBasicMaterial({ color: 0x58ff8a });
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.025, 0.075), green, 4);
  at(s, 6, (p) => {
    for (let k = 0; k < 4; k++) {
      const x = -0.69 + k * 0.46;
      s.metal.box(0.11, 0.34, 0.34, 0xc4c7cc, [x, 0.17, 0.72]);
      s.solid.box(0.115, 0.04, 0.345, 0x24211e, [x, 0.36, 0.72]);
      if (k < 3) s.metal.rod([x, 0.27, 0.72], [x + 0.26, 0.27, 0.72], 0.022, 0xe23f34, 6);
      const [lx, lz] = p(x, 0.82);
      lamps.setMatrixAt(k, new THREE.Matrix4().makeTranslation(lx, s.y0 + 0.39, lz));
      shade(s, p(x, 0.72), 0.16, 0.16, 0.4);
    }
  });
  lamps.frustumCulled = false;
  s.group.add(lamps);
  const c = new THREE.Color();
  s.anim.push((t) => {
    for (let k = 0; k < 4; k++) lamps.setColorAt(k, c.set(Math.floor(t * 1.6 + k * 0.7) % 4 === 0 ? 0xff5040 : 0x58ff8a));
    lamps.instanceColor!.needsUpdate = true;
  });
  // máquina de bebidas
  at(s, 5, (p) => {
    s.solid.box(0.56, 0.98, 0.36, 0xc8372f, [-0.62, 0.49, 0.24], undefined, 0.3);
    s.lit.box(0.38, 0.6, 0.02, 0xdff4ff, [-0.66, 0.59, 0.425]);
    const cans = [0x2f7fd1, 0xf2b736, 0x3fa06a, 0xd0463b, 0x8a5cc4];
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) s.lit.box(0.055, 0.09, 0.02, cans[(r * 2 + k) % 5], [-0.79 + k * 0.086, 0.37 + r * 0.14, 0.44]);
    s.solid.box(0.32, 0.08, 0.02, 0x1d1a17, [-0.66, 0.18, 0.43]);
    s.lit.box(0.05, 0.09, 0.02, 0xffd089, [-0.41, 0.6, 0.43]);
    shade(s, p(-0.62, 0.3), 0.48);
    plant(s, 0.72, 0.28, p(0.72, 0.28));
  });
  bench(s, 7, 0, 0.34);
  at(s, 3, (p) => {
    s.metal.cyl(0.1, 0.09, 0.3, 0x9fa3a8, [0.8, 0.15, 0.3], 10);
    shade(s, p(0.8, 0.3), 0.18);
    plant(s, -0.8, 0.28, p(-0.8, 0.28));
  });
}

// ---------- arena: flâmulas, cordas, taça e arquibancada ----------
function arena(s: Stage): void {
  const { a, y0 } = s;
  for (const i of [3, 7]) s.onWall(i, () => {
    for (const [x, r] of [[-0.42, ATLAS.vermelho], [0.42, ATLAS.azul]] as const) {
      s.walls.rod([x - 0.25, 1.17, 0.07], [x + 0.25, 1.17, 0.07], 0.022, 0xd9b45a, 6);
      s.quad(s.wallDecal, r, 0.44, 0.76, [x, 0.76, 0.062]);
    }
  });
  ringue(s);
  // arquibancadas com torcida
  const stands: [number, number][] = [[1, 0xd0463b], [5, 0x2f7fd1]];
  const skins = [0xf0c49c, 0xc68a62, 0x8a5a3c];
  for (const [i, team] of stands) at(s, i, (p) => {
    s.solid.box(1.5, 0.17, 0.52, 0x6f6a63, [0, 0.085, 0.27], undefined, 0.3);
    s.solid.box(1.5, 0.17, 0.26, 0x7d776f, [0, 0.255, 0.14]);
    for (const [y, z] of [[0.17, 0.4], [0.34, 0.14]]) for (let k = 0; k < 5; k++) {
      if (s.rand() < 0.2) continue;
      const x = -0.58 + k * 0.29 + (s.rand() - 0.5) * 0.05;
      s.solid.box(0.16, 0.17, 0.11, s.rand() < 0.75 ? team : 0xf0f0ea, [x, y + 0.085, z]);
      s.solid.add(new THREE.IcosahedronGeometry(0.072, 1), skins[Math.floor(s.rand() * 3)], { p: [x, y + 0.245, z] });
      s.solid.add(new THREE.IcosahedronGeometry(0.076, 0), 0x3a2416, { p: [x, y + 0.29, z - 0.022], s: [1, 0.6, 1] });
    }
    shade(s, p(0, 0.3), 0.95, 0.95, 0.3);
  });
  // taça dourada girando num pedestal, com moedas em órbita
  const tx = -a * 0.6, tz = a * 0.46;
  s.solid.cyl(0.24, 0.28, 0.12, 0x2b2723, [tx, y0 + 0.06, tz], 8);
  s.solid.cyl(0.17, 0.2, 0.3, 0xded8ca, [tx, y0 + 0.27, tz], 8);
  s.shadows.push({ x: tx, z: tz, rx: 0.45, rz: 0.45, a: 0.45 });
  const pts = [[0, 0], [0.11, 0], [0.1, 0.035], [0.03, 0.055], [0.028, 0.14], [0.08, 0.17], [0.14, 0.24], [0.16, 0.36], [0.14, 0.36], [0, 0.22]].map(([x, y]) => new THREE.Vector2(x, y));
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.55, roughness: 0.28, emissive: 0x6a4500, emissiveIntensity: 0.6 });
  const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), gold);
  cup.position.set(tx, y0 + 0.42, tz);
  cup.scale.setScalar(1.15);
  const coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 12).rotateX(Math.PI / 2), gold, 4);
  coins.frustumCulled = false;
  s.group.add(cup, coins);
  const m = new THREE.Matrix4();
  s.anim.push((t) => {
    cup.rotation.y = t * 0.9;
    for (let k = 0; k < 4; k++) {
      const u = t * 0.8 + (k * Math.PI) / 2;
      m.makeRotationY(t * 3 + k).setPosition(tx + Math.cos(u) * 0.34, y0 + 0.68 + Math.sin(t * 2 + k * 1.7) * 0.07, tz + Math.sin(u) * 0.34);
      coins.setMatrixAt(k, m);
    }
    coins.instanceMatrix.needsUpdate = true;
  });
}

// ---------- bunker: loja em cima da escada, caixotes, canos e sirene ----------
function bunker(s: Stage): void {
  const { a, y0, level } = s;
  const top = y0 + STAIR.h, zt = STAIR.zb - STAIR.steps * STAIR.tread;
  const back = zt - 1.08, cz = back + 0.43;
  // laje da loja sobre pilares
  s.solid.box(1.62, 0.09, zt - back, 0x6b655d, [0, top - 0.043, (zt + back) / 2]);
  s.solid.box(1.66, 0.025, zt - back + 0.04, 0xb8935c, [0, top - 0.09, (zt + back) / 2]);
  for (const e of [-1, 1]) s.solid.box(0.11, STAIR.h - 0.1, 0.11, 0x3d3a36, [e * 0.72, y0 + (STAIR.h - 0.1) / 2, back + 0.08], undefined, 0.35);
  // casa
  const w = 1.16, d = 0.6, h = 0.56, front = cz + d / 2;
  s.solid.box(w, h, d, 0xe2d3b4, [0, top + h / 2, cz], undefined, 0.3);
  const roof = new THREE.Shape([new THREE.Vector2(-d / 2 - 0.09, 0), new THREE.Vector2(d / 2 + 0.09, 0), new THREE.Vector2(0, 0.3)]);
  s.solid.add(new THREE.ExtrudeGeometry(roof, { depth: w + 0.14, bevelEnabled: false }).rotateY(Math.PI / 2), 0xa9443a, { p: [-(w + 0.14) / 2, top + h, cz] });
  s.solid.box(w + 0.16, 0.035, 0.05, 0x6e2a24, [0, top + h + 0.3, cz]);
  s.solid.box(0.11, 0.26, 0.11, 0x6b655d, [0.36, top + h + 0.24, cz - 0.12]);
  s.solid.box(0.24, 0.37, 0.03, 0x5a3a26, [-0.34, top + 0.185, front + 0.006]);
  s.lit.box(0.03, 0.03, 0.02, 0xffd089, [-0.27, top + 0.18, front + 0.028]);
  s.lit.box(0.5, 0.24, 0.02, 0xffd27a, [0.2, top + 0.22, front + 0.005]);
  for (const x of [-0.05, 0.12, 0.28, 0.45]) s.solid.box(0.022, 0.25, 0.015, 0x4a3324, [x, top + 0.22, front + 0.018]);
  s.solid.box(0.56, 0.045, 0.09, 0x6b4a33, [0.2, top + 0.09, front + 0.035]);
  for (let k = 0; k < 6; k++) s.solid.box(0.1, 0.028, 0.22, k % 2 ? 0xf2ead8 : 0x2f7a6a, [-0.05 + k * 0.1, top + 0.415, front + 0.09], [0.38, 0, 0]);
  s.solid.box(0.66, 0.19, 0.035, 0x0e0d0c, [0, top + h + 0.11, front + 0.085]);
  s.quad(s.decal, ATLAS.placaD, 0.62, 0.155, [0, top + h + 0.11, front + 0.107]);
  s.lamps.push({ x: 0, z: cz + 0.6, rx: 0.8, rz: 0.8, a: 0.3 });
  s.shadows.push({ x: 0, z: cz, rx: 1.05, rz: 0.75, a: 0.5 });
  // caixotes e barris
  const crate = (x: number, y: number, z: number, e: number) => {
    s.solid.box(e, e, e, 0xa97b45, [x, y + e / 2, z], undefined, 0.3);
    for (const k of [0.04, e - 0.04]) s.solid.box(e + 0.015, 0.04, e + 0.015, 0x7a532c, [x, y + k, z]);
    s.solid.box(0.035, e * 1.2, e + 0.012, 0x8a6034, [x, y + e / 2, z], [0, 0, 0.78]);
  };
  at(s, 1, (p) => {
    crate(-0.55, 0, 0.3, 0.38); crate(-0.14, 0, 0.26, 0.3); crate(-0.48, 0.38, 0.3, 0.26);
    shade(s, p(-0.36, 0.3), 0.58, 0.58);
  });
  at(s, 5, (p) => {
    for (const [x, z] of [[0.45, 0.24], [0.75, 0.3], [0.56, 0.52]].slice(0, 2 + Math.min(1, level))) {
      s.solid.cyl(0.14, 0.14, 0.42, 0x3f6e58, [x, 0.21, z], 12);
      for (const y of [0.1, 0.32]) s.metal.cyl(0.148, 0.148, 0.03, 0xb9bcc0, [x, y, z], 12);
      s.solid.cyl(0.12, 0.12, 0.012, 0x24453a, [x, 0.425, z], 12);
      shade(s, p(x, z), 0.24);
    }
    crate(-0.58, 0, 0.28, 0.32);
    shade(s, p(-0.58, 0.28), 0.34);
  });
  // tubulação nas paredes livres
  for (const i of [3, 7]) s.onWall(i, () => {
    const side = a * 0.8;
    s.walls.rod([-side / 2 + 0.08, 0.96, 0.09], [side / 2 - 0.08, 0.96, 0.09], 0.055, 0xb06a3c, 8);
    s.walls.rod([-side / 2 + 0.08, 0.77, 0.075], [side / 2 - 0.08, 0.77, 0.075], 0.038, 0x6f8a92, 8);
    for (const x of [-0.6, 0.1, 0.7]) s.walls.box(0.07, 0.36, 0.11, 0x2f2b27, [x, 0.87, 0.04]);
    s.walls.rod([0.35, 0.96, 0.09], [0.35, 0.02, 0.09], 0.055, 0xb06a3c, 8);
    s.walls.add(new THREE.TorusGeometry(0.11, 0.022, 6, 14), 0xd0463b, { p: [0.35, 0.52, 0.17] });
    grille(s, -0.55, 0.45, 5);
  });
  // sirene giratória sobre o salão lacrado
  const bx = a - 0.3, bz = -0.82;
  s.solid.cyl(0.07, 0.09, 0.62, 0x2b2723, [bx, y0 + 0.31, bz], 8);
  const red = new THREE.MeshBasicMaterial({ color: 0xff4030 });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.13, 10), red);
  beacon.position.set(bx, y0 + 0.69, bz);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 10, 1, true).rotateZ(Math.PI / 2).translate(0.35, 0, 0), beamMat);
  beam.position.copy(beacon.position);
  s.group.add(beacon, beam);
  s.anim.push((t) => { beam.rotation.y = t * 3; red.color.setScalar(1).multiply(new THREE.Color(0xff4030)).multiplyScalar(0.75 + 0.25 * Math.sin(t * 6)); });
  s.night.push((on) => { beamMat.opacity = on ? 0.4 : 0.1; });
}

export function kindProps(s: Stage): void {
  ({ ilha, cidade, arena, bunker })[s.kind](s);
  if (s.level > 1) {
    // salão grande: vasos extras nos cantos das portas
    for (const i of [2, 4, 6]) at(s, i, (p) => { plant(s, -0.92, 0.3, p(-0.92, 0.3)); });
  }
}
