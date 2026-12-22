import * as THREE from 'three';
import { Kit } from './kit';
import { barrel, bird, bush, campfire, crate, flag, folk, house, lampPost, lantern, place, shopSign, smoke, tree, wall } from './pecas';
import { arvore, casa, type Face } from './casas';

export type Kind = 'ilha' | 'cidade' | 'mundo' | 'arena' | 'bunker';
export type Ctx = { k: Kit; n: number; lvl: number };
type Tile = { c: number; y?: number; stud?: boolean; shade?: number } | null;

const GRASS = [0x6cc243, 0x63b73c, 0x74c94a] as const;
const PATH = [0xd9b27c, 0xcfa56f, 0xe2bd89] as const;

/** Chão em células, com borda chanfrada e laterais em camadas de terra. */
function ground(c: Ctx, depth: number, at: (x: number, z: number) => Tile, hole?: (nx: number, nz: number, x: number, z: number) => boolean, soil: readonly [number, number, number] = [0x9a633a, 0x7c4d2e, 0x6a6470]): void {
  const { k, n } = c;
  const inside = (x: number, z: number): boolean => x >= -n && x < n && z >= -n && z < n && Math.abs(x + 0.5) + Math.abs(z + 0.5) <= 2 * n - Math.round(n * 0.4);
  const tmp = new THREE.Color();
  const tiles = new Map<string, Tile>();
  for (let x = -n; x < n; x++) for (let z = -n; z < n; z++) if (inside(x, z)) tiles.set(`${x},${z}`, at(x, z));
  for (let x = -n; x < n; x++) for (let z = -n; z < n; z++) {
    if (!inside(x, z)) continue;
    const t = tiles.get(`${x},${z}`) ?? null;
    if (t) {
      const h = t.y ?? 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nb = tiles.get(`${x + dx},${z + dz}`);
        const low = nb ? nb.y ?? 0 : h;
        if (low >= h) continue;
        if (dz) k.brick(x, low, dz > 0 ? z + 0.8 : z, 1, h - low - 0.02, 0.2, t.c, { studs: false, shade: 0.8 });
        else k.brick(dx > 0 ? x + 0.8 : x, low, z, 0.2, h - low - 0.02, 1, t.c, { studs: false, shade: 0.8 });
      }
    }
    if (t) k.cell(x, z, t.y ?? 0, tmp.set(t.c).multiplyScalar(t.shade ?? 1).clone(), t.stud !== false);
    const top = t?.y ?? 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      if (inside(x + dx, z + dz) || hole?.(dx, dz, x, z)) continue;
      const lip = t ? t.c : GRASS[0];
      // na água, a lateral fixa recua para não brigar com as pecinhas que sobem e descem
      const water = top < -1;
      const face = (y0: number, y1: number, hex: number, inset = 0): void => {
        if (dz) k.brick(x - inset, y0, dz > 0 ? z + 0.7 - inset : z + inset, 1 + inset * 2, y1 - y0, 0.3, hex, { studs: false });
        else k.brick(dx > 0 ? x + 0.7 - inset : x + inset, y0, z - inset, 0.3, y1 - y0, 1 + inset * 2, hex, { studs: false });
      };
      if (!water) face(-1, top - 0.02, lip);
      const mid = -1 - Math.ceil((depth - 1) / 2);
      const side = soil[(x + z) & 2 ? 0 : 1];
      face(mid, water ? -2.35 : -1, side);
      if (water) face(-2.35, -1.9, side, 0.04);
      face(-depth, mid, soil[2]);
    }
  }
}

/** Sombra falsa: escurece em volta de um retângulo. */
const shadow = (x: number, z: number, x0: number, z0: number, x1: number, z1: number): number => {
  const dx = Math.max(x0 - x - 1, 0, x - x1), dz = Math.max(z0 - z - 1, 0, z - z1);
  const d = Math.max(dx, dz);
  return d === 0 ? 0.62 : d === 1 ? 0.8 : d === 2 ? 0.92 : 1;
};
const shadows = (x: number, z: number, rects: number[][]): number => rects.reduce((s, r) => Math.min(s, shadow(x, z, r[0]!, r[1]!, r[2]!, r[3]!)), 1);

function flowers(c: Ctx, count: number, free: (x: number, z: number) => boolean): void {
  const { k, n } = c;
  for (let i = 0, done = 0; i < count * 8 && done < count; i++) {
    const x = Math.floor(k.rand() * 2 * n) - n, z = Math.floor(k.rand() * 2 * n) - n;
    if (!free(x, z) || Math.abs(x) + Math.abs(z) > 1.45 * n) continue;
    const hex = k.pick([0xffe033, 0xff5b8a, 0xffffff, 0x8f7bff]);
    k.brick(x + 0.38, 0, z + 0.38, 0.24, 0.6, 0.24, 0x2f8a34);
    k.brick(x + 0.15, 0.6, z + 0.15, 0.7, 0.3, 0.7, hex);
    k.stud(x + 0.5, 0.9, z + 0.5, 0xffc21f);
    done++;
  }
}

function fence(k: Kit, axis: 'x' | 'z', at: number, from: number, to: number): void {
  for (let i = from; i <= to; i += 2) {
    if (axis === 'x') k.brick(i + 0.2, 0, at + 0.2, 0.6, 1.9, 0.6, 0x8a5a36); else k.brick(at + 0.2, 0, i + 0.2, 0.6, 1.9, 0.6, 0x8a5a36);
  }
  for (const y of [0.7, 1.4]) {
    if (axis === 'x') k.brick(from + 0.2, y, at + 0.35, to - from + 0.6, 0.3, 0.3, 0xb07c4c); else k.brick(at + 0.35, y, from + 0.2, 0.3, 0.3, to - from + 0.6, 0xb07c4c);
  }
}

function bunker(c: Ctx): void {
  const { k, n, lvl } = c;
  const depth = 7;
  const hx = -3, hz = -n + 6, w = 14, d = 9;
  const front = hz + d;
  const sz = front + 2, sx = -n + 5;
  // janela em corte na frente da base, mostrando o abrigo
  const bx0 = -n + 7, bx1 = bx0 + 9;
  const cut = (dx: number, dz: number, x: number): boolean => dx === 0 && dz === 1 && x >= bx0 && x < bx1;
  const rects = [[hx, hz, hx + w, front], [sx - 5, sz, sx + 5, sz + 1]];
  ground(c, depth, (x, z) => {
    const pathX = x >= hx + 4 && x < hx + 10 && z >= front;
    const cross = z >= front + 3 && z < front + 6 && x >= -n && x < hx + 4;
    const shade = shadows(x, z, rects);
    if (x > hx && x < hx + w - 1 && z > hz && z < front - 1) return { c: 0x7a5434, stud: false };
    if (pathX || cross) return { c: k.pick(PATH), stud: (x + z) % 2 === 0, shade };
    return { c: k.pick(GRASS), shade };
  }, cut);
  // abrigo subterrâneo
  const zf = n - 0.02, back = n - 4;
  k.brick(bx0, -depth, back, 9, depth - 1, 0.3, 0x6d7482, { studs: false });
  k.brick(bx0, -depth, back + 0.3, 9, 0.5, 3.7, 0x9aa0ab, { studs: false });
  for (const x of [bx0 - 0.4, bx1 - 0.4]) k.brick(x, -depth, back + 0.3, 0.8, depth - 1, 3.7, 0x4c505c, { studs: false });
  k.brick(bx0 - 0.4, -1.4, back + 0.3, 9.8, 0.5, 3.7, 0x3c3f49, { studs: false });
  for (let i = 0; i < 9; i++) k.brick(bx0 + i, -1.45, zf - 0.2, 1, 0.6, 0.25, i % 2 ? 0xffc21f : 0x24222a, { studs: false });
  k.brick(bx0 + 0.8, -depth + 0.5, back + 0.5, 1.9, 1.9, 1.9, 0xb5813f);
  k.brick(bx0 + 1.1, -depth + 2.4, back + 0.8, 1.3, 1.3, 1.3, 0xc99a55);
  barrel(k, bx0 + 4, back + 1.4, -depth + 0.5);
  for (let y = -depth + 0.8; y < -1.6; y += 0.8) k.brick(bx1 - 2.3, y, back + 0.35, 1.3, 0.2, 0.2, 0xffc21f);
  for (const x of [bx1 - 2.4, bx1 - 1.1]) k.brick(x, -depth + 0.5, back + 0.35, 0.2, depth - 1.6, 0.2, 0xffc21f);
  k.brick(bx0 + 3.2, -2.1, back + 1, 2.6, 0.4, 1, 0x2a282e);
  k.brick(bx0 + 3.5, -2.5, back + 1.15, 2, 0.4, 0.7, 0xfff0a8, { glow: 'lamp' });
  k.brick(bx0 + 5.5, -depth + 2.5, back + 0.3, 1.8, 1.4, 0.2, 0x57e3b0, { glow: 'win' });
  k.halo(bx0 + 4.5, -2.8, back + 2.6);
  folk(k, ((m) => () => m)(place(bx0 + 5.6, -depth + 0.5, back + 2.3, -0.3)), 0x6fbf3a, [], 0, 2);
  // alçapão
  const tx = bx0 + 1, tz = n - 4;
  k.brick(tx, 0, tz, 3, 0.5, 3, 0x6f7480);
  k.brick(tx + 0.8, 0.75, tz + 1.2, 1.4, 0.3, 0.6, 0xffc21f);

  house(k, { x: hx, z: hz, w, d, h: 7, walls: [0x6b4637, 0x5a3a2f, 0x7a5140], roof: [0x55474d, 0x4a3d44, 0x8a5a3c], chimney: true });
  shopSign(k, sx, sz, 7, 0.42);
  tree(k, -n + 4, -n + 9, true);
  tree(k, Math.round(-n / 3), -n + 3, true);
  tree(k, n - 3, -n + 8, true);
  tree(k, n - 3, 4, false);
  if (lvl > 0) { tree(k, -n + 3, -2, false); bush(k, hx - 3, hz + 4); }
  if (lvl > 1) { tree(k, 3, -n + 2, false); tree(k, n - 8, -n + 3, true); bush(k, n - 4, 10); }
  barrel(k, hx + w + 1.3, front - 2); barrel(k, hx + w + 1.6, front - 4.2); crate(k, hx + w + 1, 0, front - 7.6);
  crate(k, hx - 2.8, 0, hz + 6); crate(k, hx - 2.5, 2, hz + 6.3, 1);
  campfire(k, n - 7, n - 6);
  lampPost(k, hx + 2.5, n - 2.5);
  fence(k, 'x', -n, -n + 7, n - 8); fence(k, 'z', -n, -n + 7, n - 9);
  flowers(c, 6 + lvl * 4, (x, z) => z > front && (x < hx + 3 || x > hx + 11) && !(z >= front + 2 && z < front + 7 && x < hx + 4));
  // freguês indo e voltando pelo caminho
  const m = new THREE.Matrix4();
  folk(k, (t) => {
    const f = (t * 0.16) % 2, go = f < 1, u = go ? f : 2 - f;
    return m.makeRotationY(go ? Math.PI : 0).setPosition(hx + 7, Math.abs(Math.sin(t * 6)) * 0.15, front + 2.5 + (1 - u) * (n - front - 4.5));
  }, 0xe8412c, [], 1);
  bird(k, n * 0.55, n * 0.92, -2.7);
}

function palm(k: Kit, x: number, z: number, y: number, lean: number): void {
  let px = x;
  for (let i = 0; i < 8; i++) { px = x + lean * (i * i) / 22; k.brick(px - 0.6, y + i, z - 0.6, 1.2, 1, 1.2, i % 2 ? 0x8a5a36 : 0xa06c40); }
  const top = y + 8;
  k.brick(px - 1, top, z - 1, 2, 0.8, 2, 0x2f8a34);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    for (let i = 1; i <= 3; i++) {
      const c = i === 2 ? 0x46b442 : 0x34993a;
      const cx = px + dx * (i * 1.25 + 0.2), cz = z + dz * (i * 1.25 + 0.2), cy = top + 0.4 - (i - 1) * 0.55;
      const wide = i === 3 ? 1.2 : 2;
      k.brick(cx - (dx ? 0.75 : wide / 2), cy, cz - (dz ? 0.75 : wide / 2), dx ? 1.5 : wide, 0.7, dz ? 1.5 : wide, c);
    }
  }
  for (const [dx, dz] of [[0.9, 0.6], [-0.8, 0.7]] as const) k.brick(px + dx - 0.45, top - 0.8, z + dz - 0.45, 0.9, 0.9, 0.9, 0x6b4126);
}

function ilha(c: Ctx): void {
  const { k, n, lvl } = c;
  const R = n - 5;
  const wob = k.rand() * 6;
  const dist = (x: number, z: number): number => {
    const a = Math.atan2(z + 0.5, x + 0.5);
    return Math.hypot(x + 0.5, (z + 0.5) * 1.04) / (R * (1 + 0.07 * Math.sin(a * 3 + wob) + 0.04 * Math.sin(a * 5 - wob)));
  };
  // uma casa só, um píer, um barco: um lugar pequeno
  const hx = -5, hz = -6, w = 8, d = 5, front = hz + d;
  const door = hx + Math.floor(w / 2) - 1;
  const dockX = door, dockZ0 = R - 2;
  const rects = [[hx, hz, hx + w, front]];
  k.onFloor = true;
  ground(c, 5, (x, z) => {
    const r = dist(x, z);
    if (r > 1) {
      // mar: pecinhas soltas que sobem e descem
      const foam = dist(x - Math.sign(x + 0.5) * 1.3, z - Math.sign(z + 0.5) * 1.3) <= 1;
      const hex = foam ? 0xeafaff : r > 1.22 ? ((x * 3 + z) % 5 === 0 ? 0x1f8fd8 : 0x1c82cc) : 0x35bde6;
      const base = foam ? -0.75 : -1.1;
      k.mover(hex, (t, m) => { m.makeScale(1, 1, 1).setPosition(x + 0.5, base - 0.5 + Math.sin(t * 2 + x * 0.55 + z * 0.4) * 0.22, z + 0.5); });
      return { c: 0x17649c, y: -2, stud: false };
    }
    const shade = shadows(x, z, rects);
    if (r > 0.73) return { c: k.pick([0xf2d58e, 0xeccb80, 0xf7dd9c]), shade };
    if (x >= door && x < door + 2 && z >= front) return { c: k.pick(PATH), stud: (x + z) % 2 === 0, shade };
    return { c: k.pick(GRASS), shade };
  }, undefined, [0x2a86c4, 0x1f6aa6, 0x4d5570]);
  k.onFloor = false;
  casa(k, { x: hx, z: hz, w, d, face: 's', h: 5, wall: 0xf0d9a8, roof: 0xd9482f, door: 0x2d6c8f, chimney: true });
  smoke(k, hx + w - 1.5, 10, hz + 1.5);
  lantern(k, door + 3.3, 2, front + 0.6);
  // píer de tábuas sobre estacas, da praia até o mar
  for (let z = dockZ0; z < n - 1; z++) k.brick(dockX, 0, z, 2, 0.5, 1, z % 2 ? 0xa8743f : 0x97683a);
  for (let z = dockZ0 + 2; z < n; z += 3) for (const x of [dockX - 0.35, dockX + 1.75]) k.brick(x, -2.5, z - 0.6, 0.6, 3.6, 0.6, 0x5a3b2c);
  lampPost(k, dockX + 0.3, n - 1.6, 4);
  palm(k, -R * 0.74, -R * 0.12, 0, -0.9);
  palm(k, R * 0.66, -R * 0.3, 0, 0.9);
  palm(k, R * 0.5, -R * 0.66, 0, 0.3);
  if (lvl > 0) palm(k, -R * 0.1, -R * 0.86, 0, 0.6);
  if (lvl > 1) { palm(k, -R * 0.55, R * 0.4, 0, -0.7); palm(k, R * 0.7, R * 0.3, 0, 0.7); }
  bush(k, -8, 1); bush(k, 4, -3);
  campfire(k, 4.5, 2.5);
  crate(k, hx - 2.3, 0, front - 2);
  flowers(c, 6 + lvl * 3, (x, z) => dist(x, z) < 0.68 && z > front - 1 && x < door - 2);
  // barquinho amarrado ao lado do píer, na água
  const bm = new THREE.Matrix4(), tilt = new THREE.Matrix4(), turn = new THREE.Matrix4();
  const bx = dockX - 3.8, bz = n - 3.6;
  k.rig((t) => bm.makeTranslation(bx, -0.35 + Math.sin(t * 1.7) * 0.2, bz).multiply(turn.makeRotationY(-Math.PI / 2 + 0.65)).multiply(tilt.makeRotationX(Math.sin(t * 1.3) * 0.05)), [
    { o: [0, 0, 0], s: [4.4, 1.3, 2.4], c: 0xd9482f },
    { o: [2.6, 0.15, 0], s: [1, 1.1, 1.4], c: 0xd9482f },
    { o: [0, 0.75, 0], s: [4.6, 0.3, 2.6], c: 0xfdf6e6 },
    { o: [0, 0.95, 0], s: [3.6, 0.15, 1.7], c: 0x97683a },
    { o: [0.2, 3, 0], s: [0.3, 4.2, 0.3], c: 0x5a3b2c },
    { o: [0.45, 3.5, 0], s: [0.22, 2.6, 2.3], c: 0xfdf6e6 },
    { o: [0.45, 3.5, 0], s: [0.26, 0.7, 2.34], c: 0xffc21f },
  ]);
  // duas pessoas: uma na porta, outra no píer
  folk(k, ((m) => () => m)(place(door - 1.6, 0, front + 1.8, 0.4, 0.9)), 0x35a7e0, [], 0, 1.3);
  const m = new THREE.Matrix4(), sm = new THREE.Vector3(0.9, 0.9, 0.9);
  folk(k, (t) => {
    const f = (t * 0.14) % 2, go = f < 1, u = go ? f : 2 - f;
    return m.makeRotationY(go ? 0 : Math.PI).scale(sm).setPosition(dockX + 1, 0.5 + Math.abs(Math.sin(t * 6)) * 0.15, dockZ0 + u * (n - dockZ0 - 5));
  }, 0xffa21f, [], 1);
  bird(k, n * 0.55, n * 0.88, -1, 0.6);
}

/** Vila: praça no meio, rua em volta, três ruas que saem até a borda e catorze construções com caminho até a porta. */
function cidade(c: Ctx): void {
  const { k, n } = c;
  const px0 = -8, px1 = 8, pz0 = -6, pz1 = 8;
  const inRect = (x: number, z: number, g: number): boolean => x >= px0 - g && x < px1 + g && z >= pz0 - g && z < pz1 + g;
  // casas: x, z, largura, fundo, frente, altura, parede, telhado
  const lots: [number, number, number, number, Face, number, number, number][] = [
    [-19, -19, 7, 5, 's', 5, 0xf0d9a8, 0xd9482f], [-11, -20, 6, 5, 's', 8, 0x7fa9d9, 0x3f4a66],
    [6, -20, 6, 5, 's', 8, 0xe58f6a, 0x7a3b32], [13, -19, 7, 5, 's', 5, 0xf4f0e6, 0x2f7f8c],
    [-22, -11, 6, 6, 'e', 8, 0xc4533f, 0x4a3d44], [-22, 1, 6, 6, 'e', 5, 0x9fd08a, 0x8a5a3c], [-22, 9, 6, 6, 'e', 5, 0xf3c65a, 0x3f6fb0],
    [16, -11, 6, 6, 'w', 5, 0xd7c4f0, 0x6b4ca0], [16, 1, 6, 6, 'w', 8, 0xf0d9a8, 0x2f8a5a], [16, 9, 6, 6, 'w', 5, 0x8fd0d8, 0xd9482f],
    [-15, 16, 7, 5, 'n', 4, 0xf4f0e6, 0xe0782f], [-5, 16, 6, 5, 'n', 4, 0xe9a0a8, 0x3f4a66], [8, 16, 7, 5, 'n', 4, 0xc99a55, 0x8f3d5a],
  ];
  const rects = [...lots.map((l) => [l[0], l[1], l[0] + l[2], l[1] + l[3]]), [-4, -21, 4, -15]];
  // caminho de cada porta até a calçada da praça; o das casas de canto dobra para alcançá-la
  const paths: number[][] = [[-1, -15, 1, -11]];
  for (const [x, z, w, d, face] of lots) {
    const du = Math.floor((face === 'e' || face === 'w' ? d : w) / 2) - 1;
    if (face === 'e') paths.push([x + w, z + d - du - 2, px0 - 5, z + d - du]);
    else if (face === 'w') paths.push([px1 + 5, z + du, x, z + du + 2]);
    else if (face === 'n') paths.push([x + w - du - 2, pz1 + 5, x + w - du, z]);
    else {
      paths.push([x + du, z + d, x + du + 2, pz0 - 5]);
      if (x + du < px0 - 5) paths.push([x + du, pz0 - 7, px0 - 4, pz0 - 5]);
      if (x + du + 2 > px1 + 5) paths.push([px1 + 4, pz0 - 7, x + du + 2, pz0 - 5]);
    }
  }
  const onPath = (x: number, z: number): boolean => paths.some((p) => x >= p[0]! && x < p[2]! && z >= p[1]! && z < p[3]!);
  // ruas até a borda: leste e oeste (z de -4 a 0) e sul (x de 3 a 7); `across` atravessa a rua, `out` conta para fora da praça
  const exit = (x: number, z: number): { across: number; out: number } | null => {
    if (inRect(x, z, 4)) return null;
    if (z >= -5 && z < 1 && (x < px0 || x >= px1)) return { across: z + 4, out: x < 0 ? px0 - 5 - x : x - px1 - 4 };
    return x >= 2 && x < 8 && z >= pz1 ? { across: x - 3, out: z - pz1 - 4 } : null;
  };
  k.onFloor = true;
  ground(c, 4, (x, z) => {
    const street = exit(x, z);
    if (street) {
      const { across, out } = street;
      if (across < 0 || across > 3) return { c: (x + z) % 2 ? 0xc9cbd4 : 0xbabdc8, stud: (x + z) % 2 === 0 };
      const zebra = out < 2 && across % 2 === 0, dash = out > 2 && across === 1 && (out & 3) < 2;
      return { c: zebra ? 0xf4f1e8 : dash ? 0xffc928 : 0x4a4d58, stud: dash };
    }
    if (inRect(x, z, 0)) return { c: (Math.floor(x / 2) + Math.floor(z / 2)) & 1 ? 0xe6d3b0 : 0xd8c098, stud: (x + z) % 2 === 0 };
    if (inRect(x, z, 4)) {
      const dash = inRect(x, z, 2) && !inRect(x, z, 1) && ((x + z) & 3) < 2;
      return { c: dash ? 0xffc928 : 0x4a4d58, stud: dash };
    }
    if (inRect(x, z, 5)) return { c: (x + z) % 2 ? 0xc9cbd4 : 0xbabdc8, stud: (x + z) % 2 === 0 };
    if (onPath(x, z)) return { c: k.pick(PATH), stud: (x + z) % 2 === 0 };
    return { c: k.pick(GRASS), shade: shadows(x, z, rects), stud: (x + z) % 2 === 0 };
  }, undefined, [0x9a633a, 0x7c4d2e, 0x6a6470]);
  k.onFloor = false;
  for (const [x, z, w, d, face, h, wallHex, roof] of lots) casa(k, { x, z, w, d, face, h, wall: wallHex, roof, chimney: h === 5, awning: x === -5 ? 0x35a7e0 : x === 8 ? 0xe8412c : undefined });
  // prefeitura com torre do relógio, fechando a praça ao fundo
  casa(k, { x: -4, z: -21, w: 8, d: 6, face: 's', h: 7, wall: 0xe9e2d2, roof: 0x35609a, door: 0x5a3b2c });
  k.brick(-2, 7, -19, 4, 9, 4, 0xe9e2d2, { studs: false });
  k.brick(-1.3, 12.2, -15, 2.6, 2.6, 0.2, 0x2e2320, { studs: false });
  k.brick(-1.05, 12.45, -14.9, 2.1, 2.1, 0.2, 0xfff1c4, { glow: 'lamp' });
  k.brick(-0.12, 13.3, -14.65, 0.24, 1, 0.1, 0x2e2320, { studs: false });
  k.brick(-0.12, 13.3, -14.65, 0.8, 0.24, 0.1, 0x2e2320, { studs: false });
  k.brick(-3, 16, -20, 6, 1, 6, 0x35609a); k.brick(-2, 17, -19, 4, 1, 4, 0x2d5284); k.brick(-1, 18, -18, 2, 1, 2, 0x35609a);
  flag(k, 0, 19, -17, 0xe8412c, 3);
  // chafariz
  const cz = 1;
  k.brick(-3, 0, cz - 3, 6, 0.9, 1, 0x9aa0ab); k.brick(-3, 0, cz + 2, 6, 0.9, 1, 0x9aa0ab);
  k.brick(-3, 0, cz - 2, 1, 0.9, 4, 0x9aa0ab); k.brick(2, 0, cz - 2, 1, 0.9, 4, 0x9aa0ab);
  k.brick(-2, 0, cz - 2, 4, 0.55, 4, 0x35bde6);
  k.brick(-0.5, 0.5, cz - 0.5, 1, 2.6, 1, 0xc9cbd4, { studs: false });
  k.brick(-1.2, 3, cz - 1.2, 2.4, 0.5, 2.4, 0xc9cbd4, { studs: false });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.mover(i % 2 ? 0xbfeaff : 0x6fd0f5, (t, m) => {
      const f = (t * 0.7 + i * 0.29) % 1;
      m.makeScale(0.4, 0.4, 0.4).setPosition(Math.cos(a) * f * 1.9, 3.6 + Math.sin(f * Math.PI) * 1.1 - f * 2.6, cz + Math.sin(a) * f * 1.9);
    });
  }
  // praça: árvores, bancos, postes e barracas
  for (const [x, z] of [[-6, -4], [6, -4], [-6, 6], [6, 6]] as const) arvore(k, x, z);
  for (const x of [-6.5, 4.5]) { k.brick(x, 0.7, 0.4, 2, 0.35, 1.2, 0xa8743f); k.brick(x, 1, 0.4, 2, 1, 0.3, 0xa8743f); k.brick(x + 0.1, 0, 0.6, 0.3, 0.7, 0.8, 0x26242a); k.brick(x + 1.6, 0, 0.6, 0.3, 0.7, 0.8, 0x26242a); }
  for (const x of [-3.5, 1.5]) {
    k.brick(x, 0, -5, 2, 1.3, 1, 0x8b5e3a);
    for (const u of [x, x + 1.7]) k.brick(u, 1.3, -4.9, 0.3, 2.2, 0.3, 0x5a3b2c);
    for (let i = 0; i < 4; i++) k.brick(x - 0.2 + i * 0.6, 3.5, -5.2, 0.6, 0.45, 1.6, i % 2 ? 0xfdf3e0 : x < 0 ? 0xe8412c : 0x2fb45a);
    for (let i = 0; i < 3; i++) k.brick(x + 0.15 + i * 0.6, 1.3, -4.7, 0.45, 0.5, 0.45, [0xffc21f, 0xe8412c, 0x6fd34a][i]!);
  }
  for (const [x, z] of [[-9, -7], [9, -7], [-9, 9], [9, 9]] as const) lampPost(k, x, z, 5);
  // fundos e cantos verdes
  for (const [x, z] of [[-16, -22], [14, -22], [-22, -16], [22, -16], [-22, 18], [22, 18], [-7, 23], [12, 23], [-23, 7], [23, 7], [-23, -12], [23, -12]] as const) arvore(k, x, z, (x + z) & 1 ? 0x2f8a34 : 0x247029);
  bush(k, -8, 19); bush(k, -2, 22); bush(k, 9, -24); bush(k, -11, -24);
  // carros: um dá a volta na praça; o outro chega pela rua oeste, contorna metade dela e sai pela rua sul
  const x0 = px0 - 2, x1 = px1 + 2, z0 = pz0 - 2, z1 = pz1 + 2, LAP = 2 * (x1 - x0 + z1 - z0);
  const car = (color: number, route: readonly (readonly [number, number])[], phase: number, visits: boolean): void => {
    const m = new THREE.Matrix4(), size = new THREE.Vector3();
    const legs = route.slice(1).map(([bx, bz], i) => { const [ax, az] = route[i]!; return { ax, az, dx: Math.sign(bx - ax), dz: Math.sign(bz - az), len: Math.abs(bx - ax) + Math.abs(bz - az) }; });
    const total = legs.reduce((sum, leg) => sum + leg.len, 0);
    k.rig((t) => {
      const s = (((t * 0.05 + phase) % 1) + 1) % 1 * LAP;
      let u = Math.min(s, total), i = 0;
      while (i < legs.length - 1 && u > legs[i]!.len) u -= legs[i++]!.len;
      const leg = legs[i]!, show = visits ? Math.min(1, s / 1.5, Math.max(0, (total - s) / 1.5)) : 1;
      return m.makeRotationY(Math.atan2(-leg.dz, leg.dx)).scale(size.setScalar(Math.max(0.001, 0.75 * show))).setPosition(leg.ax + leg.dx * u, 0.05, leg.az + leg.dz * u);
    }, [
      { o: [0, 1.15, 0], s: [4, 1.1, 2.2], c: color },
      { o: [-0.4, 2.2, 0], s: [2.2, 1.1, 2], c: color },
      { o: [-0.4, 2.2, 0], s: [1.8, 0.8, 2.08], c: 0xbfe6ff },
      { o: [2.02, 1.25, 0.65], s: [0.15, 0.4, 0.5], c: 0xfff3a0, glow: true },
      { o: [2.02, 1.25, -0.65], s: [0.15, 0.4, 0.5], c: 0xfff3a0, glow: true },
      ...[[-1.3, 1.1], [1.3, 1.1], [-1.3, -1.1], [1.3, -1.1]].map(([x, z]) => ({ o: [x!, 0.55, z!] as [number, number, number], s: [1.1, 1.1, 0.45] as [number, number, number], c: 0x1d1b22 })),
    ]);
  };
  // as fases deixam sempre meia volta entre os dois
  car(0xffc21f, [[x0, z1], [x1, z1], [x1, z0], [x0, z0], [x0, z1]], 0.158, false);
  car(0xe8412c, [[-n + 2, -2], [x0, -2], [x0, z1], [5, z1], [5, n - 2]], 0, true);
  const walker = (shirt: number, x0: number, x1: number, z: number, speed: number, phase: number): void => {
    const m = new THREE.Matrix4(), small = new THREE.Vector3(0.78, 0.78, 0.78);
    folk(k, (t) => {
      const f = (((t * speed + phase) % 2) + 2) % 2, go = f < 1, u = go ? f : 2 - f;
      return m.makeRotationY(go ? Math.PI / 2 : -Math.PI / 2).scale(small).setPosition(x0 + u * (x1 - x0), Math.abs(Math.sin(t * 6 + phase)) * 0.12, z);
    }, shirt, [], 1, phase);
  };
  walker(0x9b5de5, -6, 6, 5, 0.1, 0); walker(0xe8412c, -5, 5, -2.5, 0.08, 0.8);
  for (const [x, z, ry, shirt] of [[-4.5, 2.5, 1.6, 0x35a7e0], [2.5, -3.4, 3.1, 0x2fb45a], [-12.5, 5, 1.6, 0xffa21f], [4.5, 4.5, -2, 0xf06aa0]] as const) {
    folk(k, ((m) => () => m)(place(x, 0, z, ry, 0.78)), shirt, [], 0, x);
  }
  bird(k, n * 0.5, 20, -2.9, 0.4);
}

function arena(c: Ctx): void {
  const { k, n, lvl } = c;
  const R = n - 5;
  ground(c, 5, (x, z) => {
    const r = Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5), (Math.abs(x + 0.5) + Math.abs(z + 0.5)) * 0.72);
    if (r < R - 3) {
      const ring = Math.hypot(x + 0.5, z + 0.5);
      if (Math.abs(ring - (R - 5)) < 0.75) return { c: 0xf4e3b0, y: 1 };
      if (ring < 2) return { c: 0xe8412c, y: 1 };
      return { c: (Math.floor(x / 2) + Math.floor(z / 2)) & 1 ? 0xd9b47a : 0xc59a62, y: 1 };
    }
    if (r < R - 2) return { c: 0x6a6572, y: 1 };
    if (r < R + 1) return { c: (x + z) % 2 ? 0x9b97a4 : 0x8b8795, shade: r < R - 1 ? 0.75 : 1 };
    return { c: k.pick(GRASS) };
  }, undefined, [0x77727f, 0x625e6c, 0x4c4956]);
  const stone = [0x5d5866, 0x514d5a, 0x69636f] as const;
  const e = R - 1;
  // muralhas: altas atrás, baixas na frente
  const half = Math.round(e * 0.55);
  wall(k, 'x', -e - 1, -half, half, 0, 5, stone);
  wall(k, 'z', -e - 1, -half, half, 0, 5, stone);
  wall(k, 'z', e, -half, half, 0, 3, stone);
  wall(k, 'x', e, -half, -3, 0, 2, stone);
  wall(k, 'x', e, 3, half, 0, 2, stone);
  for (let i = -half; i < half; i += 3) {
    k.brick(i, 5, -e - 1, 2, 1, 1, 0x77717f); k.brick(-e - 1, 5, i, 1, 1, 2, 0x77717f); k.brick(e, 3, i, 1, 1, 2, 0x77717f);
  }
  // torres
  const t0 = Math.round(e * 0.72);
  const spots: [number, number, number, number][] = [[-t0 - 1, -t0 - 1, 9, 0x2d6cdf], [t0 - 2, -t0 - 1, 8, 0xe8412c], [-t0 - 1, t0 - 2, 3, 0xe8412c], [t0 - 2, t0 - 2, 3, 0x2d6cdf]];
  for (const [x, z, h, color] of spots) {
    for (let y = 0; y < h; y++) k.brick(x, y, z, 3, 1, 3, stone[y % 3]!);
    k.brick(x - 0.3, h, z - 0.3, 3.6, 0.5, 3.6, 0x3a3642);
    for (const [a, b] of [[0, 0], [2, 0], [0, 2], [2, 2]] as const) k.brick(x + a, h + 0.5, z + b, 1, 1, 1, 0x77717f);
    if (h > 5) {
      flag(k, x + 1.5, h + 0.5, z + 1.5, color, 4);
      lantern(k, x + 1.5, h - 2.5, z + 3.5, h < 8);
      k.brick(x + 0.5, 2, z + 3, 2, h - 5, 0.15, color);
    } else {
      lantern(k, x + 1.5, h + 0.8, z + 1.5);
      k.brick(x + 0.5, 0.8, z + 3, 2, 1.8, 0.15, color);
    }
  }
  // portão ao fundo
  k.brick(-3, 0, -e - 2, 2, 9, 2, 0x3f3b48); k.brick(2, 0, -e - 2, 2, 9, 2, 0x3f3b48);
  k.brick(-4, 9, -e - 2, 9, 2, 2, 0x8a3f2c);
  k.brick(-1, 0, -e - 1.4, 3, 7, 0.6, 0x1c1922);
  k.brick(-0.7, 0, -e - 0.85, 2.4, 6.4, 0.1, 0xb0561c, { glow: 'win' });
  for (let i = -0.6; i < 1.8; i += 0.7) k.brick(i, 0, -e - 0.7, 0.2, 7, 0.2, 0x26242a);
  k.brick(-0.5, 9.3, -e, 2, 1.4, 0.3, 0xffc247, { glow: 'lamp' });
  k.brick(-0.5, 9.3, -e - 2.3, 2, 1.4, 0.3, 0xffc247, { glow: 'lamp' });
  k.brick(-0.7, 0, -e - 1.55, 2.4, 6.4, 0.1, 0xb0561c, { glow: 'win' });
  for (let i = -0.6; i < 1.8; i += 0.7) k.brick(i, 0, -e - 1.9, 0.2, 7, 0.2, 0x26242a);
  for (const x of [-half + 1, half - 3]) { k.brick(x, 1, -e - 1.2, 2, 3.5, 0.2, 0xe8412c); k.brick(x + 0.5, 2.3, -e - 1.3, 1, 1, 0.2, 0xffc247); }
  // banca do mercador
  const bx = n - 8, bz = n - 4;
  k.brick(bx, 0, bz, 5, 2, 2, 0x8b5e3a);
  for (const x of [bx, bx + 4]) k.brick(x, 2, bz, 1, 3, 1, 0x5a3b2c);
  for (let i = 0; i < 5; i++) { k.brick(bx + i, 5, bz, 1, 0.5, 2, i % 2 ? 0xfdf3e0 : 0x8f4fd6); k.brick(bx + i, 4.6, bz + 2, 1, 0.4, 1, i % 2 ? 0xfdf3e0 : 0x8f4fd6); }
  for (let i = 0; i < 3; i++) k.brick(bx + 1 + i * 1.2, 2, bz + 0.8, 0.7, 0.9, 0.7, [0xe8412c, 0x35a7e0, 0x6fd34a][i]!);
  shopSign(k, bx + 2, bz - 1, 7, 0.34, 'Arena');
  barrel(k, n - 2.5, n - 8); crate(k, -n + 3, 0, -3); barrel(k, -n + 4, 2);
  if (lvl > 0) { tree(k, -n + 3, -n + 9, false); tree(k, n - 4, -n + 8, false); bush(k, -n + 2, 6); }
  if (lvl > 1) { tree(k, -n + 10, -n + 3, true); tree(k, n - 10, -n + 3, true); crate(k, n - 4, 0, 3); }
  campfire(k, -R * 0.1, n - 3);
  // lutadores originais em duelo
  const fighter = (side: number, color: number): void => {
    const m = new THREE.Matrix4();
    folk(k, (t) => {
      const lunge = Math.max(0, Math.sin(t * 2.6 + side)) * 0.9;
      return m.makeRotationY(side < 0 ? Math.PI / 2 : -Math.PI / 2).scale(new THREE.Vector3(1.7, 1.7, 1.7)).setPosition(side * (4 - lunge), 1 + Math.abs(Math.sin(t * 5 + side)) * 0.3, side * 0.6);
    }, color, [
      { o: [0.95, 2.7, 0.75], s: [0.22, 2.4, 0.4], c: 0xf2f5ff, pivot: [0.9, 1.5, 0.3], rot: (t) => [0.5 + Math.sin(t * 5 + side * 2) * 0.55, 0, 0] },
      { o: [0.95, 1.5, 0.55], s: [0.7, 0.25, 0.45], c: 0xffc21f, pivot: [0.9, 1.5, 0.3], rot: (t) => [0.5 + Math.sin(t * 5 + side * 2) * 0.55, 0, 0] },
      { o: [-1.05, 1.8, 0.5], s: [1.1, 1.4, 0.22], c: 0xffc21f },
    ], 0, side);
  };
  fighter(-1, 0x2d6cdf);
  fighter(1, 0xe8412c);
  // moeda girando
  const coin: [number, number, number, number][] = [[0, 0, 1.6, 2.6], [0, 0, 2.6, 1.6], [0, 0, 2.2, 2.2]];
  const cm = new THREE.Matrix4();
  k.rig((t) => cm.makeRotationY(t * 2.4).setPosition(0, 10 + Math.sin(t * 2) * 0.5, 0), [
    ...coin.map(([x, y, w, h], i) => ({ o: [x, y, 0] as [number, number, number], s: [w, h, 0.45 - i * 0.01] as [number, number, number], c: 0xffc21f, glow: true })),
    { o: [0, 0, 0], s: [0.7, 1.5, 0.6], c: 0xfff1a8, glow: true },
  ]);
  k.halo(0, 10, 0); k.pool(0, 1, 0, R * 0.8);
  bird(k, n * 0.55, n * 0.92);
}

export const SCENES: Record<Exclude<Kind, 'mundo'>, (c: Ctx) => void> = { bunker, ilha, cidade, arena };
