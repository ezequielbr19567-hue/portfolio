/* Maquetes em blocos geradas a partir de uma semente: nenhum arquivo para baixar. Só dados, sem three.js. */
export type Kind = "bunker" | "cidade" | "ilha" | "arena";
export type Size = "p" | "m" | "g";
export type Style = "studs" | "lowpoly" | "semi" | "realista";
export type Voxel = { x: number; y: number; z: number; color: number };

export const MAX_VOXELS = 1400;
const RADIUS: Record<Size, number> = { p: 5, m: 7, g: 9 };
const C = {
  grass: 0x6cc04a, grass2: 0x86d35a, dirt: 0x9a6b45, rock: 0x6f5d86, water: 0x4aa8e0, trunk: 0x7a4a2a, leaf: 0x2f9e57,
  wall: 0xf4e3c3, roof: 0xe0523c, road: 0x4b4a5c, glass: 0x8fd3ff, stone: 0xb9b4c7, accent: 0xffb020, metal: 0x5b6270, dark: 0x2a2340,
};

/** Sorteio repetível (mulberry32). */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function styleFor(feature: string): Style | null {
  if (/stud/i.test(feature)) return "studs";
  if (/semi/i.test(feature)) return "semi";
  if (/low/i.test(feature)) return "lowpoly";
  if (/real/i.test(feature)) return "realista";
  return null;
}

/** Que maquete representa o pacote na posição `index`. */
export function planFor(index: number): { kind: Kind; size: Size; seed: number } {
  const kinds: Kind[] = ["ilha", "cidade", "arena", "bunker"];
  const sizes: Size[] = ["p", "m", "g", "m"];
  return { kind: kinds[index % 4], size: sizes[index % 4], seed: 11 + index * 7 };
}

export function maquetteVoxels(kind: Kind, seed: number, size: Size): Voxel[] {
  const r = RADIUS[size];
  const next = random(seed * 97 + r);
  const pick = (n: number) => Math.floor(next() * n);
  const cells = new Map<string, Voxel>();
  const put = (x: number, y: number, z: number, color: number) => cells.set(`${x},${y},${z}`, { x, y, z, color });
  const taken = (x: number, z: number) => cells.has(`${x},1,${z}`);
  const each = (radius: number, run: (x: number, z: number) => void) => {
    for (let x = -radius; x <= radius; x++) for (let z = -radius; z <= radius; z++) run(x, z);
  };
  const tree = (x: number, z: number, base = 1) => {
    const height = 2 + pick(2);
    for (let y = 0; y < height; y++) put(x, base + y, z, C.trunk);
    for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) put(x + dx, base + height + dy, z + dz, C.leaf);
  };

  if (kind === "ilha") {
    each(r, (x, z) => {
      const d = Math.hypot(x, z);
      if (d > r + 0.3) return;
      put(x, 0, z, next() < 0.25 ? C.grass2 : C.grass);
      if (d <= r - 1.4) put(x, -1, z, C.dirt);
      if (d <= r - 3) put(x, -2, z, C.rock);
      if (d <= r - 4.6) put(x, -3, z, C.rock);
    });
    for (let x = -2; x <= 1; x++) for (let z = -2; z <= 0; z++) { put(x, 1, z, C.wall); put(x, 2, z, x === -1 && z === 0 ? C.glass : C.wall); put(x, 3, z, C.roof); }
    put(-1, 4, -1, C.roof); put(0, 4, -1, C.roof);
    for (let z = 2; z <= r - 1; z++) put(0, 0, z, C.road);
    for (let i = 0; i < r; i++) {
      const x = pick(r * 2) - r, z = pick(r * 2) - r;
      if (Math.hypot(x, z) < r - 1.5 && (Math.abs(x) > 3 || Math.abs(z) > 3) && !taken(x, z)) tree(x, z);
    }
  } else if (kind === "cidade") {
    each(r, (x, z) => put(x, 0, z, x === 0 || z === 0 ? C.road : C.stone));
    const walls = [C.wall, C.accent, C.glass, C.roof, C.metal];
    for (let x = -r + 1; x <= r - 2; x += 4) for (let z = -r + 1; z <= r - 2; z += 4) {
      if ([x, x + 1].includes(0) || [z, z + 1].includes(0)) continue;
      const height = 2 + pick(size === "g" ? 6 : size === "m" ? 4 : 3), color = walls[pick(walls.length)];
      for (let dx = 0; dx < 2; dx++) for (let dz = 0; dz < 2; dz++) {
        for (let y = 1; y <= height; y++) put(x + dx, y, z + dz, y % 2 === 0 ? C.glass : color);
        put(x + dx, height + 1, z + dz, C.dark);
      }
    }
    for (const [x, z] of [[1, 1], [-1, -1], [1, -r + 1], [-r + 1, 1]]) if (!taken(x, z)) tree(x, z);
  } else if (kind === "arena") {
    each(r, (x, z) => {
      const d = Math.hypot(x, z);
      if (d > r + 0.3) return;
      put(x, 0, z, d < 2.5 ? C.accent : (Math.floor(d) % 3 === 0 ? C.metal : C.stone));
      if (d > r - 0.7) { put(x, 1, z, C.rock); if ((x + z) % 2 === 0) put(x, 2, z, C.rock); }
    });
    const p = Math.max(2, Math.round(r * 0.55));
    for (const [x, z] of [[p, p], [-p, p], [p, -p], [-p, -p]]) {
      for (let y = 1; y <= 4; y++) put(x, y, z, C.stone);
      put(x, 5, z, C.roof);
    }
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) put(x, 1, z, C.dark);
    put(0, 2, 0, C.glass);
  } else {
    each(r, (x, z) => put(x, 0, z, next() < 0.2 ? C.grass2 : C.grass));
    const h = Math.max(3, Math.round(r * 0.55));
    for (let y = 1; y <= h; y++) {
      const ring = h + 1.6 - y;
      each(Math.ceil(ring), (x, z) => { if (Math.hypot(x, z) <= ring) put(x, y, z, y === h ? C.grass2 : C.grass); });
    }
    for (let x = -1; x <= 1; x++) for (let y = 1; y <= 2; y++) { put(x, y, h + 1, x === 0 && y === 1 ? C.dark : C.metal); put(x, y, h, C.metal); }
    for (let y = 1; y <= 3; y++) put(0, h + y, 0, C.metal);
    put(0, h + 4, 0, C.accent);
    for (const [x, z] of [[r - 1, r - 2], [r - 2, r - 2], [-r + 1, r - 1]]) { put(x, 1, z, C.trunk); }
    for (const [x, z] of [[-r + 1, -r + 2], [r - 2, -r + 1], [-r + 2, 2]]) if (!taken(x, z)) tree(x, z);
    for (let x = r - 3; x <= r; x++) for (let z = -1; z <= 2; z++) put(x, 0, z, C.water);
  }
  return [...cells.values()];
}
