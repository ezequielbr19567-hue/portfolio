import { Scene, paintRoad } from './cena';
import { crossings, plaza, plot, townHouse } from './mundo';
import { arena, church, fence, fountain, mine, pier, rowboat, sailboat, stall } from './obra';
import { clamp, smooth } from './ruido';

/** mapa pequeno: uma ilhota com uma casa, píer, barco a remo e poucas árvores */
export function ilha(seed: number): Scene {
  const s = new Scene(seed, 1.42, 1.22, 0.013, 0.05), { n, f, r } = s; s.sea = true; s.deep = 0.42; s.lift = 0.03; s.look = { snow: 9, rock: 1, dry: 0.5 };
  f.fill((x, z) => { const d = Math.hypot((x + 0.08) / 1.08, (z + 0.08) / 0.92) + n.fbm(x * 1.4 + 3, z * 1.4, 4) * 0.3, c = 0.84 - d; const bluff = 0.24 * Math.exp(-((x + 0.52) ** 2 + (z + 0.48) ** 2) / 0.09); return c > 0 ? Math.min(0.02 + c * 0.42, 0.13 + n.fbm(x * 1.5, z * 1.5, 3) * 0.05) + bluff * smooth(0, 0.2, c) : Math.max(-0.34, c * 0.75); });
  f.pad({ x: -0.12, z: -0.12, rx: 0.42, rz: 0.36, y: 0.135, soft: 0.16 });
  const path = f.road([[-0.1, 0.13], [-0.04, 0.26], [0.14, 0.4], [0.34, 0.52]], 0.035, 4); s.roads = [path];
  s.paint.push((g) => paintRoad(g, path, false));
  s.home(-0.12, -0.16, 0.12, { bw: 3, bd: 2, floors: 2, skin: 'plaster', tint: 0xfaf4e8, roof: 'clay' }, false); s.smoke.push([-0.12, 0.72, -0.2]);
  s.b.frame(0.32, 0, 0.49, -0.78, () => { pier(s.b, 0.66, 0.13, 0.075); s.b.frame(0.42, 0, 0.15, 0.1, () => rowboat(s.b, 0x5f8296)); s.b.box(0.6, 0.093, -0.03, 0.05, 0.045, 0.045, 'plank', 0xd8b48a); });
  s.lamp(0.27, 0.36, 0.2); s.b.frame(0, 0, 0, 0, () => fence(s.b, -0.52, 0.2, -0.24, 0.27, (x, z) => f.at(x, z), 0.09));
  plot(s, -0.44, 0.06, 0.2, 0.17, 0.12, '#5f4731', 0xbfe08a, 0.022);
  s.trees(4000, 9, (x, z) => (Math.hypot(x + 0.5, z + 0.42) < 0.42 ? 1 : 0), () => (r() < 0.45 ? 'pine' : 'oak'), 0.13, 1.25); s.trees(3000, 4, (x, z) => (x > 0.2 && z < 0.15 ? 1 : 0), () => (r() < 0.5 ? 'birch' : 'oak'), 0.2, 1.2);
  s.scatter(s.bush, 900, 14, () => 0.5, 0.1, 0.2, () => s.pick([0x6d8446, 0x7e8c4c, 0x5a7440])); s.scatter(s.rock, 900, 10, (_x, _z, y) => (y < 0.09 ? 0.6 : 0.05), 0.04, 0.12, () => 0x9b9489, 0.03);
  for (let i = 0; i < 9; i++) { const a = 3.4 + r() * 1.5, q = 0.82 + r() * 0.3, x = Math.cos(a) * q, z = Math.sin(a) * q; if (f.at(x, z) < 0.05 && f.at(x, z) > -0.2) s.rock.push({ x, y: f.at(x, z) + 0.03, z, ry: a * 5, s: 0.1 + r() * 0.13, c: 0x7d776e }); }
  s.people.push({ x: 0.58, y: 0.093, z: 0.75, ry: 0.8, s: 1, c: 0xb8503c }, { x: -0.3, y: f.at(-0.3, 0.13), z: 0.13, ry: 2.6, s: 1, c: 0x3f6286 });
  s.boats = [{ x: -0.78, z: 0.78, ry: 0.5, s: 0.95, loop: 0.12 }]; void sailboat; f.bake(() => 0); return s;
}

/** mapa médio: vila com praça, igreja, ruas que saem para fora e riacho com ponte */
export function cidade(seed: number): Scene {
  const s = new Scene(seed, 2.75, 2.3, 0.022, 0.05), { n, f, r } = s; s.deep = 0.5; s.lift = -0.12; s.U = 0.88;
  f.fill((x, z) => 0.3 + n.fbm(x * 0.55, z * 0.55, 4) * 0.4 + 0.5 * smooth(1.1, 2.5, -z + x * 0.25)); f.pad({ x: 0.1, z: 0.05, rx: 1.75, rz: 1.4, y: 0.3, soft: 0.8, power: 0.9 }); f.pad({ x: 0.1, z: 0.1, rx: 0.44, y: 0.3, block: true });
  const main = f.road([[-2.75, 0.32], [-1.9, 0.2], [-1.0, 0.12], [0.1, 0.1], [1.0, 0.0], [1.9, -0.15], [2.75, -0.2]], 0.075), north = f.road([[0.1, 0.1], [0.06, -0.5], [-0.1, -1.05], [0.15, -1.6], [0.1, -2.3]], 0.06), south = f.road([[0.1, 0.1], [0.16, 0.75], [0.45, 1.3], [0.4, 2.3]], 0.06), side = f.road([[-1.05, 0.12], [-0.98, -0.5], [-0.1, -1.05], [0.9, -1.12], [1.38, -0.65], [1.36, -0.05]], 0.05), low = f.road([[1.36, -0.05], [1.25, 0.65], [0.35, 1.05], [-0.6, 0.95], [-1.1, 0.6], [-1.05, 0.12]], 0.05);
  s.roads = [main, north, south, side, low];
  const river = f.river([[-1.55, -2.3, 0.32, 0.1], [-1.75, -1.4, 0.26, 0.11], [-1.62, -0.6, 0.21, 0.11], [-1.72, 0.25, 0.18, 0.12], [-1.45, 1.0, 0.15, 0.12], [-1.55, 1.7, 0.12, 0.13], [-1.4, 2.3, 0.1, 0.14]], 0.12, 0.2); s.rivers = [river]; crossings(s, main, river);
  const town = [side, low, north, south, main];
  s.paint.push((g) => { const t = g.createRadialGradient(0.1, 0.1, 0.3, 0.1, 0.1, 1.3); t.addColorStop(0, 'rgba(160,150,130,.9)'); t.addColorStop(1, 'rgba(150,140,100,0)'); g.fillStyle = t; g.fillRect(-1.4, -1.4, 3, 3); town.forEach((p) => paintRoad(g, p, true)); plaza(g, 0.1, 0.1, 0.42); });
  s.b.frame(0.1, 0.3, 0.1, 0, () => fountain(s.b), 0.8); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.5; s.lamp(0.1 + Math.cos(a) * 0.4, 0.1 + Math.sin(a) * 0.4); }
  s.put(0.66, -0.5, 0, 0.4, 0.8, () => s.b.frame(0, 0, 0, 0, () => church(s.b), s.U), { steep: 0.4, road: true, force: true }); f.pad({ x: 0.66, z: -0.5, rx: 0.24, rz: 0.44, block: true, power: 0 }); let houses = 0; const pick = () => townHouse(s, 0.2);
  for (const p of [main, side, low, north, south]) houses += s.street(p, p === main ? 1.4 : 0.35, p === main ? 4.6 : 9, pick, 0.14, p === north || p === south ? 2 : 3);
  for (let i = 0; i < 4; i++) s.b.frame(0.42 - (i % 2) * 0.66, 0.3, 0.27 - Math.floor(i / 2) * 0.02 + (i > 1 ? 0.12 : 0) - (i > 1 ? 0.45 : 0), i % 2 ? 1.57 : -1.57, () => stall(s.b, i), 0.9);
  s.lights(main, 0.6, 1.4, 4.6); s.lights(side, 0.6); s.lights(low, 0.6); s.lights(south, 0.7, 0.5); s.lights(north, 0.7, 0.5);
  plot(s, -2.15, 0.85, 0.5, 0.5, 0.1, '#b59a4e', 0xffe08a, 0.05); plot(s, -2.1, -0.4, 0.45, 0.5, 0.05, '#5f4731', 0xbfe08a, 0.035);
  s.crowd(0.1, 0.1, 0.34, 9); s.walkers(main, 5); s.walkers(side, 4); s.walkers(low, 4); s.walkers(south, 2);
  const wood = (x: number, z: number) => { const d = Math.hypot(x / 2.3, z / 1.9) + n.fbm(x + 9, z, 3) * 0.3; return Math.max(smooth(0.72, 0.95, d) * 0.6, 0.04); };
  s.trees(9000, 95, wood, (_x, _z, y) => (y > 0.5 || r() < 0.2 ? 'pine' : r() < 0.35 ? 'birch' : 'oak'), 0.17, 0.95); s.scatter(s.bush, 1500, 40, () => 0.4, 0.12, 0.24, () => s.pick([0x6d8446, 0x7e8c4c, 0x5a7440])); s.scatter(s.rock, 900, 14, () => 0.3, 0.05, 0.14, () => 0x9b9489);
  f.bake((x, z) => clamp(wood(x, z) - 0.05)); s.stats = { houses }; return s;
}

export function arenaScene(seed: number): Scene {
  const s = new Scene(seed, 1.9, 1.65, 0.018, 0.05), { n, f, r } = s; s.deep = 0.4; s.lift = -0.1; f.fill((x, z) => 0.22 + n.fbm(x * 0.7, z * 0.7, 4) * 0.35); f.pad({ x: 0, z: 0, rx: 1.15, rz: 1.0, y: 0.22, soft: 0.4, block: true });
  const a = f.road([[0, 0.8], [0.05, 1.2], [-0.1, 1.7]], 0.09), b = f.road([[0, -0.8], [0.1, -1.2], [0, -1.7]], 0.09); s.roads = [a, b];
  s.paint.push((g) => { g.fillStyle = 'rgba(196,172,128,.9)'; g.beginPath(); g.ellipse(0, 0, 1.2, 1.04, 0, 0, 7); g.fill(); paintRoad(g, a, false); paintRoad(g, b, false); g.fillStyle = '#e0bd85'; g.beginPath(); g.ellipse(0, 0, 0.52, 0.44, 0, 0, 7); g.fill(); });
  s.b.frame(0, 0.22, 0, 0, () => arena(s.b, 1.02)); s.crowd(0, 0, 0.3, 4, 0.22); s.walkers(a, 5); s.walkers(b, 4); s.lights(a, 0.3); s.lights(b, 0.3); for (let i = 0; i < 6; i++) { const q = i * 1.047 + 0.52; s.lamp(Math.cos(q) * 1.13, Math.sin(q) * 0.97, 0.24); }
  s.trees(6000, 60, (x, z) => (Math.hypot(x / 1.25, z / 1.08) > 1 ? 0.9 : 0), () => (r() < 0.3 ? 'pine' : r() < 0.4 ? 'birch' : 'oak'), 0.17, 1.1); s.scatter(s.bush, 900, 24, () => 0.5, 0.12, 0.22, () => 0x6d8446); f.bake(() => 0.2); return s;
}

/** abrigo na montanha: portão de aço na encosta, estrada, mata e neve no alto */
export function bunker(seed: number): Scene {
  const s = new Scene(seed, 2.1, 1.8, 0.018, 0.05), { n, f, r } = s; s.deep = 0.4; s.lift = -0.22; s.look = { snow: 1.0, rock: 1, dry: 0.5 };
  f.fill((x, z) => { const h = 0.22 + n.fbm(x * 0.7, z * 0.7, 4) * 0.25, d = Math.hypot((x + 0.1 + n.n(x * 1.4, z * 1.4) * 0.2) / 1.6, (z + 0.95) / 1.05), e = d < 1 ? 1.5 * (1 - d) ** 1.1 : 0; return h + e * (0.6 + 0.6 * n.ridge(x * 1.2 + 5, z * 1.2, 5)) * smooth(0, 0.7, s.out(Math.atan2(z, x)) - Math.hypot(x, z)); });
  f.erode(seed, 5000, -1.9, -1.7, 1.9, 0.2); f.pad({ x: 0, z: 0.35, rx: 0.62, rz: 0.52, y: 0.3, soft: 0.2 }); const a = f.road([[0, 0.3], [0.05, 0.8], [0.4, 1.2], [0.5, 1.9]], 0.08); s.roads = [a];
  s.paint.push((g) => { paintRoad(g, a, false); g.fillStyle = 'rgba(140,130,114,.85)'; g.beginPath(); g.ellipse(0, 0.4, 0.52, 0.36, 0, 0, 7); g.fill(); });
  s.b.frame(0, 0.3, -0.02, 0, () => mine(s.b), 1.25); f.pad({ x: 0, z: 0.1, rx: 0.5, rz: 0.55, block: true, power: 0 }); for (const x of [-0.42, 0.42]) { s.lamp(x, 0.6, 0.24); s.b.frame(x * 1.1, 0.3, 0.3, 0.3, () => { s.b.box(0, -0.02, 0, 0.12, 0.12, 0.12, 'plank', 0xb58c66); s.b.box(0.02, 0.1, 0.01, 0.08, 0.08, 0.08, 'plank', 0xd8b48a); }); }
  fence(s.b, -0.6, 0.78, -0.12, 0.86, (x, z) => f.at(x, z), 0.12); s.crowd(-0.3, 0.6, 0.12, 3); s.walkers(a, 3);
  s.trees(9000, 110, (x, z) => (f.at(x, z) > 0.95 || Math.hypot(x / 0.62, (z - 0.65) / 0.75) < 1 ? 0 : 0.8), (_x, _z, y) => (y > 0.4 || r() < 0.5 ? 'pine' : 'oak'), 0.15, 1.05); s.scatter(s.rock, 900, 30, () => 0.5, 0.05, 0.2, () => 0x9b9489); f.bake(() => 0.4); s.clouds = [{ x: -0.6, y: 1.0, z: -0.6, ry: 0, s: 1 }]; return s;
}
