import * as THREE from 'three';
import { Kit } from './kit';
import { barrel, bird, bush, campfire, crate, flag, folk, house, lampPost, lantern, place, shopSign, tree, wall } from './pecas';

export type Kind = 'ilha' | 'cidade' | 'arena' | 'bunker';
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
  const R = n - 4;
  const wob = k.rand() * 6;
  const dist = (x: number, z: number): number => {
    const a = Math.atan2(z + 0.5, x + 0.5);
    return Math.hypot(x + 0.5, (z + 0.5) * 1.04) / (R * (1 + 0.07 * Math.sin(a * 3 + wob) + 0.04 * Math.sin(a * 5 - wob)));
  };
  const hx = -7, hz = -Math.round(n * 0.55), w = 12, d = 7, front = hz + d;
  const sx = -Math.round(n * 0.6), sz = front + 3;
  const dockX = 3, dockZ0 = Math.round(R * 0.5);
  const rects = [[hx, hz, hx + w, front], [sx - 4, sz, sx + 4, sz + 1]];
  ground(c, 6, (x, z) => {
    const r = dist(x, z);
    if (r > 1) {
      // mar: pecinhas soltas que sobem e descem
      const foam = dist(x - Math.sign(x + 0.5) * 1.6, z - Math.sign(z + 0.5) * 1.6) <= 1;
      const deep = r > 1.18;
      const hex = foam ? 0xeafaff : deep ? ((x * 3 + z) % 5 === 0 ? 0x1f8fd8 : 0x1c82cc) : 0x35bde6;
      const base = foam ? -0.75 : -1.1;
      k.mover(hex, (t, m) => { m.makeScale(1, 1, 1).setPosition(x + 0.5, base - 0.5 + Math.sin(t * 2 + x * 0.55 + z * 0.4) * 0.22, z + 0.5); });
      return { c: 0x17649c, y: -2, stud: false };
    }
    const shade = shadows(x, z, rects);
    if (r > 0.74) return { c: k.pick([0xf2d58e, 0xeccb80, 0xf7dd9c]), shade };
    if (x >= hx + 3 && x < hx + 8 && z >= front) return { c: k.pick(PATH), stud: (x + z) % 2 === 0, shade };
    return { c: k.pick(GRASS), shade };
  }, undefined, [0x2a86c4, 0x1f6aa6, 0x4d5570]);
  house(k, { x: hx, z: hz, w, d, h: 7, walls: [0x8b5e3a, 0x7b5031, 0x9a6a42], roof: [0x2f7f8c, 0x286e7b, 0xc99a55], awning: [0xe8412c, 0xfdf3e0] });
  shopSign(k, sx, sz, 6, 0.34);
  // píer
  for (let z = dockZ0; z < n - 1; z++) k.brick(dockX, 0, z, 4, 0.5, 1, z % 2 ? 0xa8743f : 0x97683a);
  for (let z = dockZ0 + 2; z < n; z += 3) for (const x of [dockX - 0.4, dockX + 3.6]) k.brick(x, -2.5, z, 0.8, 3.8, 0.8, 0x5a3b2c);
  lampPost(k, dockX + 0.2, n - 2, 5);
  crate(k, dockX + 2, 0.5, n - 6, 2);
  // morro com bandeira
  const mx = Math.round(R * 0.74), mz = -Math.round(R * 0.34);
  [[6, 6], [4, 4], [2, 2]].forEach(([a, b], i) => k.brick(mx - a! / 2, i * 2, mz - Math.floor(b! / 2), a!, 2, b!, [0x8d929e, 0x7c818f, 0x5fb53c][i]!));
  flag(k, mx, 6, mz, 0xe8412c);
  palm(k, -R * 0.8, -R * 0.28, 0, -1);
  palm(k, R * 0.66, R * 0.22, 0, 1);
  if (lvl > 0) palm(k, -R * 0.1, -R * 0.76, 0, 0.6);
  if (lvl > 1) { palm(k, -R * 0.42, -R * 0.82, 0, -0.7); tree(k, 1, -n + 5, false); }
  campfire(k, Math.round(R * 0.35), Math.round(R * 0.2));
  barrel(k, hx + w + 1.2, front - 1.5);
  flowers(c, 4 + lvl * 3, (x, z) => dist(x, z) < 0.68 && z > front && x > hx + 9);
  // barco
  const bm = new THREE.Matrix4(), tilt = new THREE.Matrix4();
  const bx = -Math.round(n * 0.35), bz = n - 2.5;
  k.rig((t) => bm.makeTranslation(bx, -0.4 + Math.sin(t * 1.7) * 0.25, bz).multiply(tilt.makeRotationZ(Math.sin(t * 1.3) * 0.05)), [
    { o: [0, 0, 0], s: [6, 1.4, 3], c: 0x8a3f2c },
    { o: [3.6, 0.2, 0], s: [1.4, 1.2, 1.8], c: 0x8a3f2c },
    { o: [-3.4, 0.5, 0], s: [1.2, 1.8, 2.6], c: 0x74301f },
    { o: [0, 0.85, 0], s: [6.2, 0.35, 3.2], c: 0xd9a35c },
    { o: [0, 3.6, 0], s: [0.4, 5.4, 0.4], c: 0x5a3b2c },
    { o: [1.7, 4.1, 0], s: [3, 3.2, 0.25], c: 0xfdf6e6 },
    { o: [1.7, 4.1, 0], s: [3.05, 1, 0.3], c: 0xe8412c },
    { o: [0.7, 6.1, 0], s: [1.2, 0.7, 0.15], c: 0xffc21f },
  ]);
  const m = new THREE.Matrix4();
  folk(k, (t) => {
    const f = (t * 0.14) % 2, go = f < 1, u = go ? f : 2 - f;
    return m.makeRotationY(go ? 0 : Math.PI).setPosition(dockX + 2, 0.5 + Math.abs(Math.sin(t * 6)) * 0.15, dockZ0 + u * (n - dockZ0 - 8));
  }, 0xffa21f, [], 1);
  bird(k, n * 0.55, n * 0.92);
}

/** Prédio de blocos com grade de janelas. */
function tower(k: Kit, x: number, z: number, w: number, d: number, floors: number, colors: readonly number[], trim: number): void {
  for (let f = 0; f < floors; f++) {
    const y = f * 4;
    wall(k, 'x', z + d - 1, x, x + w, y, 3, colors);
    wall(k, 'x', z, x, x + w, y, 3, colors);
    wall(k, 'z', x, z + 1, z + d - 1, y, 3, colors);
    wall(k, 'z', x + w - 1, z + 1, z + d - 1, y, 3, colors);
    k.brick(x, y + 3, z, w, 1, d, trim);
    const win = (px: number, pz: number, ww: number, dd: number, ox: number, oz: number): void => {
      const lit = k.rand() < 0.68;
      k.brick(px, y + 0.7, pz, ww, 2, dd, 0x1f1b26);
      k.brick(px + ox + (ww > dd ? 0.2 : 0), y + 0.9, pz + oz + (dd > ww ? 0.2 : 0), ww > dd ? ww - 0.4 : ww, 1.6, dd > ww ? dd - 0.4 : dd, lit ? 0xffd36a : 0x6fb6e8, { glow: 'win' });
    };
    for (let i = x + 1; i + 2 <= x + w - 1; i += 3) {
      if (!(f === 0 && i === x + 1)) win(i, z + d, 2, 0.15, 0, 0.05);
      win(i, z - 0.15, 2, 0.15, 0, -0.05);
    }
    for (let i = z + 1; i + 2 <= z + d - 1; i += 3) { win(x - 0.15, i, 0.15, 2, -0.05, 0); win(x + w, i, 0.15, 2, 0.05, 0); }
  }
  k.brick(x + 1.5, 0, z + d, 1.8, 2.8, 0.25, 0x3d2c27);
  lantern(k, x + 4, 1.6, z + d + 0.6);
  const top = floors * 4;
  wall(k, 'x', z, x, x + w, top, 1, [trim]); wall(k, 'x', z + d - 1, x, x + w, top, 1, [trim]);
  wall(k, 'z', x, z + 1, z + d - 1, top, 1, [trim]); wall(k, 'z', x + w - 1, z + 1, z + d - 1, top, 1, [trim]);
  k.brick(x + 2, top, z + 2, 3, 2, 3, 0x9aa0ab);
  k.brick(x + w - 2.5, top, z + 2, 0.3, 2.4, 0.3, 0x2a282e);
  k.brick(x + w - 2.75, top + 2.4, z + 1.75, 0.8, 0.8, 0.8, 0xff4a3a, { glow: 'lamp' });
}

function cidade(c: Ctx): void {
  const { k, n, lvl } = c;
  const road = 3, hx = -n + 3, w = 12, hz = -8, d = 7;
  const front = hz + d;
  const rects = [[hx, hz, hx + w, front], [road + 6, -n + 3, road + 6 + 9, -n + 11]];
  ground(c, 4, (x, z) => {
    const inV = x >= road - 2 && x < road + 4, inH = z >= road && z < road + 6;
    if (inV || inH) {
      const dash = (inV && !inH && x === road + 1 && (((z % 4) + 4) % 4) < 2) || (inH && !inV && z === road + 3 && (((x % 4) + 4) % 4) < 2);
      const zebra = inV && (z === road - 2 || z === road - 1) && x % 2 === 0;
      return { c: dash ? 0xffc928 : zebra ? 0xf2f2f2 : 0x4a4d58, stud: dash || zebra || (x + z) % 2 === 0 };
    }
    const walkV = x >= road - 4 && x < road + 6, walkH = z >= road - 2 && z < road + 8;
    const shade = shadows(x, z, rects);
    if (walkV || walkH) return { c: (x + z) % 2 ? 0xc9cbd4 : 0xbabdc8, shade };
    if (x > hx && x < hx + w - 1 && z > hz && z < front - 1) return { c: 0x7a5434, stud: false };
    return { c: k.pick(GRASS), shade };
  }, undefined, [0x8a8590, 0x6f6b78, 0x55525e]);
  house(k, { x: hx, z: hz, w, d, h: 7, walls: [0x6b4637, 0x5a3a2f, 0x7a5140], roof: [0x3f6fb0, 0x35609a, 0xdcb070], chimney: true, awning: [0xe8412c, 0xfdf3e0] });
  shopSign(k, n - 7, n - 5, 5, 0.34);
  tower(k, road + 6, -n + 3, 9, 8, lvl > 1 ? 4 : 3, [0xc4533f, 0xb04736, 0xd05f48], 0xeadfc8);
  tower(k, -n + 7, -n + 1, 8, 6, 2 + (lvl > 1 ? 1 : 0), [0x5e7fae, 0x52709c, 0x6b8dbc], 0x2e3448);
  if (lvl > 0) {
    tower(k, road + 7, -3, 7, 5, 1, [0xe0a53a, 0xcd9230, 0xeab34a], 0x5a3b2c);
  }
  tree(k, -3, -n + 4, false);
  tree(k, -n + 2, -n + 10, false);
  if (lvl > 0) tree(k, -5, n - 3, false);
  bush(k, road + 7, road + 9); bush(k, -n + 6, n - 5);
  k.brick(-n + 9, 0.8, n - 6, 4, 0.4, 1.4, 0xa8743f); k.brick(-n + 9, 1.2, n - 6, 4, 1.2, 0.4, 0xa8743f);
  k.brick(-n + 9.2, 0, n - 5.9, 0.4, 0.8, 1.1, 0x26242a); k.brick(-n + 12.4, 0, n - 5.9, 0.4, 0.8, 1.1, 0x26242a);
  lampPost(k, road - 3, road - 1.5); lampPost(k, road - 3, road + 7); lampPost(k, road + 5, road - 1.5);
  if (lvl > 0) { lampPost(k, road - 3, n - 2.5); lampPost(k, n - 2, road - 1.5); }
  barrel(k, hx + w + 1, front - 2); crate(k, road + 7, 0, n - 4);
  flowers(c, 3 + lvl * 3, (x, z) => z > road + 8 && x < road - 5);
  const car = (color: number, axis: 'x' | 'z', lane: number, phase: number, dir: number): void => {
    const m = new THREE.Matrix4();
    const span = 2 * n - 9;
    const wheel: [number, number, number][] = [[-1.4, 0.55, 1.15], [1.4, 0.55, 1.15], [-1.4, 0.55, -1.15], [1.4, 0.55, -1.15]];
    k.rig((t) => {
      const u = (((t * 0.11 + phase) % 1) + 1) % 1;
      const p = (u - 0.5) * span * dir;
      // some e reaparece nas pontas
      const s = Math.min(1, Math.min(u, 1 - u) * 14);
      return m.makeRotationY(axis === 'x' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? -Math.PI / 2 : Math.PI / 2)).scale(new THREE.Vector3(s, s, s)).setPosition(axis === 'x' ? p : lane, 0.1, axis === 'x' ? lane : p);
    }, [
      { o: [0, 1.15, 0], s: [4.4, 1.1, 2.3], c: color },
      { o: [-0.4, 2.2, 0], s: [2.3, 1.1, 2.1], c: color },
      { o: [-0.4, 2.2, 0], s: [1.9, 0.8, 2.18], c: 0xbfe6ff },
      { o: [0.8, 2.2, 0], s: [0.15, 0.8, 1.8], c: 0xbfe6ff },
      { o: [2.22, 1.25, 0.7], s: [0.15, 0.4, 0.5], c: 0xfff3a0, glow: true },
      { o: [2.22, 1.25, -0.7], s: [0.15, 0.4, 0.5], c: 0xfff3a0, glow: true },
      { o: [-2.22, 1.25, 0], s: [0.15, 0.35, 1.8], c: 0xff3b30, glow: true },
      ...wheel.map((o) => ({ o, s: [1.1, 1.1, 0.45] as [number, number, number], c: 0x1d1b22 })),
    ]);
  };
  car(0xffc21f, 'x', road + 1.6, 0.62, 1);
  car(0x2fb45a, 'z', road - 0.4, 0.3, 1);
  if (lvl > 0) car(0xe8412c, 'x', road + 4.4, 0.15, -1);
  const m = new THREE.Matrix4();
  folk(k, (t) => {
    const f = (t * 0.1) % 2, go = f < 1, u = go ? f : 2 - f;
    return m.makeRotationY(go ? Math.PI / 2 : -Math.PI / 2).setPosition(-n + 6 + u * (n - 8), Math.abs(Math.sin(t * 6)) * 0.15, road - 1);
  }, 0x9b5de5, [], 1);
  bird(k, n * 0.5, n * 0.92, -2.9);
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

export const SCENES: Record<Kind, (c: Ctx) => void> = { bunker, ilha, cidade, arena };
