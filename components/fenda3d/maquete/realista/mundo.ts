import type { Steps } from '../passos';
import { SOLID, type PathPt } from './campo';
import { Scene, paintRoad, stroke } from './cena';
import { arena, barn, bridge, castle, church, crane, fence, fountain, lighthouse, mine, pier, rowboat, ship, silo, stall, turret, warehouse, windmill, type HouseOpt } from './obra';
import { clamp, mix, smooth } from './ruido';

export const TINTS = [0xfaf4e8, 0xf1dcb4, 0xe9c9a2, 0xf3e4cf, 0xe4d3c2, 0xf0cfc0, 0xdfe0d6, 0xf7ead0];
export const CLAYS = [0xffffff, 0xf0dccf, 0xe2c6b8, 0xffe9d6];
export function townHouse(s: Scene, tall = 0.35): Partial<HouseOpt> & { bw: number; bd: number } {
  const r = s.r(), skin = r < 0.62 ? 'plaster' : r < 0.82 ? 'timber' : 'brick';
  return { bw: 2 + Math.floor(s.r() * 2.4), bd: 2, floors: s.r() < tall ? 3 : 2, skin, tint: skin === 'plaster' ? s.pick(TINTS) : 0xfff4e6, roof: s.r() < 0.76 ? 'clay' : 'slate', roofTint: s.pick(CLAYS), shop: s.r() < 0.35, hip: s.r() < 0.22 };
}

/** ponte onde a estrada cruza o rio: mede as duas margens e arma o arco */
export function crossings(s: Scene, road: PathPt[], river: PathPt[], half = 0.085): number {
  let best = 9, at = 0, w: PathPt | null = null, n = 0;
  road.forEach((p, i) => river.forEach((q) => { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < best) { best = d; at = i; w = q; } }));
  if (w && best < 0.08) {
    const q = w as PathPt, p = road[at], a = road[Math.max(0, at - 3)], c = road[Math.min(road.length - 1, at + 3)], l = Math.hypot(c.x - a.x, c.z - a.z), dx = (c.x - a.x) / l, dz = (c.z - a.z) / l, L = q.w * 2 + 0.44;
    const y0 = s.f.at(p.x - (dx * L) / 2, p.z - (dz * L) / 2) + 0.012, y1 = s.f.at(p.x + (dx * L) / 2, p.z + (dz * L) / 2) + 0.012; n++;
    s.b.frame(p.x, 0, p.z, Math.atan2(-dz, dx), () => bridge(s.b, L, half, y0, y1, q.y));
    s.f.near(p.x, p.z, L / 2, (i, x, z) => { const u = (x - p.x) * dx + (z - p.z) * dz, v = -(x - p.x) * dz + (z - p.z) * dx; if (Math.abs(u) < L / 2 && Math.abs(v) < half + 0.05) s.f.occ[i] = SOLID; });
    // quem anda por cima usa a altura do tabuleiro
    const crown = Math.max(0.05, q.y + 0.17 - (y0 + y1) / 2); for (const r of road) { const u = (r.x - p.x) * dx + (r.z - p.z) * dz, v = -(r.x - p.x) * dz + (r.z - p.z) * dx, k = u / L + 0.5; if (k > 0 && k < 1 && Math.abs(v) < 0.15) r.y = Math.max(r.y, mix(y0, y1, k) + Math.sin(k * Math.PI) * crown); }
    for (const e of [-1, 1]) s.lamp(p.x + dx * e * (L / 2 + 0.03) - dz * (half + 0.05), p.z + dz * e * (L / 2 + 0.03) + dx * (half + 0.05), 0.17);
  }
  return n;
}

/** plantação em faixas: pinta o chão e levanta fileiras */
export function plot(s: Scene, x: number, z: number, w: number, d: number, ry: number, soil: string, crop: number | null, h: number) {
  const cell = h >= 0.05 ? 'thatch' : 'crop';
  const c = Math.cos(ry), q = Math.sin(ry), n = Math.round(w / 0.062);
  // lavoura inteira dentro do contorno, com folga: canto para fora ficaria no ar
  if ([-1, 1].some((i) => [-1, 1].some((j) => !s.inside(x + (i * w * c + j * d * q) / 2, z + (j * d * c - i * w * q) / 2, 0.12)))) return false;
  if (s.f.claim(x, z, w, d, ry, { steep: 0.5 }) === null) return false;
  s.paint.push((g) => { g.translate(x, z); g.rotate(-ry); g.fillStyle = soil; g.fillRect(-w / 2, -d / 2, w, d); g.fillStyle = 'rgba(50,34,20,.28)'; for (let i = 0; i < n; i++) g.fillRect(-w / 2 + (i * w) / n, -d / 2, (w / n) * 0.4, d); });
  if (crop !== null) for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
    const u = -w / 2 + ((i + 0.5) * w) / n, y = (v: number) => s.f.at(x + u * c + v * q, z - u * q + v * c), v0 = (j / 4 - 0.5) * d * 0.97, v1 = ((j + 1) / 4 - 0.5) * d * 0.97, e = (w / n) * 0.36;
    s.b.frame(x, 0, z, ry, () => { const a = y(v0), b = y(v1); s.b.quad([u - e, a, v1], [u - e, a, v0], [u, a + h, v0], [u, b + h, v1], cell, crop, [0, 0, 0.5, 0.5]); s.b.quad([u + e, a, v0], [u + e, b, v1], [u, b + h, v1], [u, a + h, v0], cell, crop, [0, 0, 0.5, 0.5]); });
  }
  return true;
}

export function plaza(g: CanvasRenderingContext2D, x: number, z: number, r: number) {
  for (const [q, c] of [[1.08, 'rgba(120,108,90,.6)'], [1.03, '#8f877a'], [1, '#cfc5b2'], [0.86, '#a79d8c'], [0.83, '#d8cfbd'], [0.6, '#a79d8c'], [0.57, '#c9bea9'], [0.4, '#9a9080'], [0.38, '#ded5c4']] as const) { g.fillStyle = c; g.beginPath(); g.arc(x, z, r * q, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(130,120,104,.7)'; g.lineWidth = r * 0.022; for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.4, z + Math.sin(a) * r * 0.4); g.lineTo(x + Math.cos(a) * r, z + Math.sin(a) * r); g.stroke(); }
}

const PEAKS = [[-2.45, -2.3, 2.72, 2.35], [-3.75, -1.75, 1.9, 1.6], [-1.45, -2.85, 2.1, 1.5], [0.5, -2.95, 2.3, 1.6], [-3.3, -2.8, 2.0, 1.5]];
const OUT = [0.722, 0.692] as const, PORT = [2.95, 1.2] as const, CAS = [2.68, -2.28] as const, SQ = [2.27, 0.15] as const;

export function* mundo(seed: number): Steps<Scene> {
  const s = new Scene(seed, 5.05, 4.85, 0.036, 0.035, 2.1), { n, f, r } = s; s.sea = true; s.U = 0.8; s.deep = 0.6; s.fill = 1.145; s.front = 0.5; s.look = { snow: 1.6, rock: 1, dry: 0.75 };
  const inland = (x: number, z: number) => { const o = (x - PORT[0]) * OUT[0] + (z - PORT[1]) * OUT[1], t = (x - PORT[0]) * -OUT[1] + (z - PORT[1]) * OUT[0], port = 1 - smooth(0.9, 1.35, Math.abs(t)); return mix(-o + n.fbm(x * 0.75 + 9, z * 0.75, 3) * 0.75, -o + 0.05, port) + 0.62 * Math.exp(-((x - 4.6) ** 2 + (z + 0.62) ** 2) / 0.28); };
  yield* f.fillSteps((x, z) => {
    const c = inland(x, z), hill = 0.2 + n.fbm(x * 0.5, z * 0.5, 4) * 0.34 + clamp(c * 0.02, 0, 0.12);
    let h = c > 0 ? Math.min(Math.max(hill, 0.13), 0.02 + c * 0.62) : Math.max(-0.6, c * 0.85 + 0.0);
    let e = 0; for (const [px, pz, ph, pr] of PEAKS) { const wx = x + n.n(x * 1.1, z * 1.1) * 0.25, wz = z + n.n(x * 1.1 + 40, z * 1.1) * 0.25, d = Math.hypot(wx - px, wz - pz) / pr; if (d < 1) { const q = ph * (1 - d) ** 1.2 * (1 - 0.14 * Math.exp(-d * d * 30)); e = Math.max(e, q) + Math.min(e, q) * 0.22; } }
    e *= smooth(0.0, 1.25, s.out(Math.atan2(z, x)) - Math.hypot(x, z) + n.n(x * 1.3, z * 1.3) * 0.25);
    if (e > 0) { const k = n.ridge(x * 0.85 + 3, z * 0.85, 5); h += e * (0.62 + 0.62 * k); }
    const kx = x - CAS[0], kz = z - CAS[1], kd = Math.hypot(kx, kz * 1.08); if (kd < 2) h += 1.05 * (1 - smooth(0.85, 1.5, kd + n.fbm(x * 1.5, z * 1.5, 3) * 0.5)) * smooth(0.1, 0.75, s.out(Math.atan2(z, x)) - Math.hypot(x, z));
    const hd = Math.hypot(x - 4.62, z + 0.6); h += 0.3 * (1 - smooth(0.2, 0.55, hd)) * (c > 0 ? 1 : 0);
    return h;
  });
  yield* f.erodeSteps(seed, 7000, -5, -4.2, 1.9, -1.0);
  yield;
  // terrenos nivelados
  f.pad({ x: 0.55, z: 0.1, rx: 0.68, y: 0.24, block: true }); f.pad({ x: 2.55, z: -0.1, rx: 1.5, rz: 1.15, y: 0.24, soft: 0.6, power: 0.93 });
  f.pad({ x: CAS[0], z: CAS[1], rx: 0.9, y: 1.16, soft: 0.26 }); f.pad({ x: -1.15, z: 2.5, rx: 0.98, rz: 0.86, y: 0.2, block: true }); f.pad({ x: -3.45, z: 1.75, rx: 1.35, rz: 1.3, y: 0.24, soft: 0.6, power: 0.8 });
  f.pad({ x: -2.2, z: -1.0, rx: 0.42, rz: 0.36, y: 0.42, soft: 0.22 }); f.pad({ x: 4.6, z: -0.62, rx: 0.2, y: 0.34, soft: 0.2 }); f.pad({ x: 2.78, z: 1.03, rx: 0.9, rz: 0.22, ry: 0.807, y: 0.105, soft: 0.25 });
  yield;
  // estradas
  const main = f.road([[0.55, 0.1], [1.3, -0.1], [2.0, -0.22], [2.6, -0.25], [3.3, -0.28], [3.9, -0.38], [4.5, -0.55]], 0.07);
  yield; const quay = f.road([[2.6, -0.25], [2.64, 0.2], [2.72, 0.6], [2.85, 1.05]], 0.06);
  yield; const north = f.road([[1.42, -0.13], [1.45, -0.7], [1.75, -1.0], [2.4, -1.08], [3.1, -1.04], [3.65, -0.84], [3.9, -0.38]], 0.05);
  yield; const low = f.road([[1.42, -0.13], [1.4, 0.32], [1.75, 0.55], [2.35, 0.58], [2.95, 0.5], [3.5, 0.2], [3.9, -0.38]], 0.05);
  yield; const shore = f.road([[2.72, 0.6], [2.3, 0.98], [1.8, 1.28], [1.3, 1.25], [0.9, 0.95], [0.55, 0.62]], 0.05);
  yield; const lane = f.road([[2.0, -0.22], [1.95, -0.65], [1.98, -1.04]], 0.04), lane2 = f.road([[3.3, -0.28], [3.28, -0.65], [3.25, -1.0]], 0.04);
  yield; const keep = f.road([[2.3, -1.08], [1.85, -1.38], [1.44, -1.72], [1.42, -2.12], [1.74, -2.28], [2.15, -1.96]], 0.055);
  yield; const west = f.road([[0.55, 0.1], [-0.2, -0.05], [-0.98, -0.12], [-1.6, -0.3], [-2.0, -0.6], [-2.2, -1.0]], 0.065);
  yield; const farm = f.road([[-1.6, -0.3], [-2.2, 0.15], [-2.6, 0.7], [-2.95, 1.2], [-3.1, 1.45]], 0.06);
  yield; const south = f.road([[0.55, 0.1], [0.5, 0.65], [0.1, 1.1], [-0.35, 1.5], [-0.75, 1.72], [-1.05, 1.78]], 0.065);
  yield; const cross = f.road([[-0.75, 1.72], [-1.5, 1.5], [-2.2, 1.35], [-2.95, 1.25]], 0.05);
  s.roads = [main, quay, north, low, shore, lane, lane2, keep, west, farm, south, cross]; const town = [north, low, shore, lane, lane2, quay, main];
  yield; const river = f.river([[-0.75, -3.1, 1.42, 0.09], [-0.72, -2.55, 1.36, 0.1], [-0.68, -2.12, 1.3, 0.1], [-0.66, -1.98, 0.42, 0.13], [-0.68, -1.72, 0.36, 0.34], [-0.76, -1.35, 0.34, 0.22], [-0.82, -0.8, 0.27, 0.13], [-1.0, -0.1, 0.2, 0.13], [-0.75, 0.6, 0.15, 0.13], [-0.1, 1.2, 0.11, 0.14], [0.45, 1.95, 0.06, 0.15], [0.8, 2.6, 0.02, 0.18], [1.25, 3.2, 0, 0.26], [1.6, 3.6, 0, 0.36]], 0.13, 0.22);
  yield; s.rivers = [river]; crossings(s, west, river); crossings(s, south, river);
  yield;
  // chão pintado
  s.paint.push((g) => {
    const t = g.createRadialGradient(2.5, -0.2, 0.3, 2.5, -0.2, 1.5); t.addColorStop(0, 'rgba(158,148,130,.95)'); t.addColorStop(0.65, 'rgba(160,148,122,.75)'); t.addColorStop(1, 'rgba(150,140,100,0)'); g.fillStyle = t; g.fillRect(0.9, -1.8, 3.4, 3.4);
    [west, farm, cross].forEach((p) => paintRoad(g, p, false)); paintRoad(g, keep, false); paintRoad(g, south, false); town.forEach((p) => paintRoad(g, p, true));
    plaza(g, 0.55, 0.1, 0.64); g.fillStyle = '#c3b8a3'; g.beginPath(); g.ellipse(SQ[0], SQ[1], 0.33, 0.27, 0, 0, 7); g.fill(); g.fillStyle = '#d3a970'; g.beginPath(); g.ellipse(-1.15, 2.5, 0.5, 0.42, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(196,172,128,.8)'; g.beginPath(); g.ellipse(-1.15, 2.5, 1.04, 0.92, 0, 0, 7); g.fill(); g.fillStyle = '#e0bd85'; g.beginPath(); g.ellipse(-1.15, 2.5, 0.44, 0.37, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(170,160,140,.9)'; g.beginPath(); g.ellipse(CAS[0], CAS[1], 0.72, 0.62, 0.4, 0, 7); g.fill(); g.fillStyle = 'rgba(120,108,92,.75)'; g.beginPath(); g.ellipse(-2.2, -0.98, 0.4, 0.3, 0, 0, 7); g.fill();
    stroke(g, main.slice(0, 8), 0.12, '#978f82');
  });
  yield;
  // marcos
  s.b.frame(0.55, f.at(0.55, 0.1), 0.1, 0, () => fountain(s.b)); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * 0.7854; s.lamp(0.55 + Math.cos(a) * 0.58, 0.1 + Math.sin(a) * 0.58); }
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; s.b.frame(0.55 + Math.cos(a) * 0.45, f.at(0.55, 0.1), 0.1 + Math.sin(a) * 0.45, Math.PI / 2 - a, () => { s.b.box(0, 0.028, 0, 0.12, 0.012, 0.035, 'plank', 0xb8936c); s.b.box(0, 0, 0, 0.1, 0.03, 0.02, 'stone', 0xb9b2a6); }); }
  const cy = f.at(CAS[0], CAS[1]), cc = Math.cos(-1.01), cq = Math.sin(-1.01); s.b.frame(CAS[0], cy, CAS[1], -1.01, () => castle(s.b, (x, z) => f.at(CAS[0] + x * cc + z * cq, CAS[1] - x * cq + z * cc) - cy)); f.pad({ x: CAS[0], z: CAS[1], rx: 0.85, block: true, power: 0 });
  s.b.frame(-1.15, 0.2, 2.5, 0.25, () => arena(s.b)); s.crowd(-1.15, 2.5, 0.3, 4, 0.2); s.crowd(-0.8, 1.55, 0.14, 5);
  s.b.frame(-2.2, f.at(-2.2, -1.1), -1.42, 0.12, () => mine(s.b), 1.12); f.pad({ x: -2.2, z: -1.35, rx: 0.45, block: true, power: 0 });
  s.b.frame(4.62, f.at(4.62, -0.64), -0.64, -0.6, () => lighthouse(s.b)); s.beam = [4.62, f.at(4.62, -0.64) + 0.79, -0.64]; f.pad({ x: 4.62, z: -0.64, rx: 0.22, block: true, power: 0 }); s.lamps.push({ x: 4.62, y: s.beam[1], z: -0.64, r: 0.7, glow: 2.2 });
  yield;
  // cidade: igreja e feira na praça, casas em todas as ruas
  const U = s.U, sized = (fn: () => void) => () => s.b.frame(0, 0, 0, 0, fn, U);
  s.put(2.42, -0.66, Math.PI / 2, 0.38, 0.78, sized(() => church(s.b)), { steep: 0.3 });
  f.pad({ x: SQ[0], z: SQ[1], rx: 0.33, rz: 0.27, block: true, power: 0 }); for (let i = 0; i < 9; i++) { const u = (i % 3) - 1, v = Math.floor(i / 3) - 1; if (u || v) s.b.frame(SQ[0] + u * 0.2, f.at(...SQ), SQ[1] + v * 0.155, v > 0 ? Math.PI : 0, () => stall(s.b, i), U); }
  yield; let houses = 0; const pick = () => townHouse(s), low1 = () => townHouse(s, 0.05);
  houses += s.street(main, 0.78, 3.4, pick, 0.02); yield; houses += s.street(north, 0.1, 99, pick, 0.02); yield; houses += s.street(low, 0.1, 99, pick, 0.02); yield; houses += s.street(quay, 0.1, 1.05, pick, 0.02); yield; houses += s.street(shore, 0.12, 1.9, low1, 0.05); yield; houses += s.street(lane, 0.1, 9, pick, 0.02); yield; houses += s.street(lane2, 0.1, 9, pick, 0.02); yield; houses += s.street(keep, 0.05, 0.6, low1); yield; houses += s.street(main, 3.45, 3.75, low1); yield; houses += s.street(west, 0.72, 1.15, low1, 0.12); yield; houses += s.street(south, 0.68, 0.95, low1, 0.1);
  yield;
  // pontos quentes fora da cidade: à noite cada região continua no mapa
  s.lights(farm, 0.42, 0.3); s.lights(cross, 0.45, 0.3); for (const [x, z] of [[-3.05, 1.62], [-3.5, 1.62], [-2.62, 0.42], [-3.85, 2.35], [-2.62, 2.42], [-2.5, -0.82], [-1.9, -0.8], [-2.36, -0.62]]) s.lamp(x, z);
  for (const u of [-0.9, -0.3, 0.3, 0.9]) s.lamps.push({ x: PORT[0] + u * 0.692 - 0.05, y: 0.3, z: PORT[1] - u * 0.722 - 0.05, r: 0.5 });
  s.lights(main, 0.45, 0.7, 3.9); s.lights(north, 0.5); s.lights(low, 0.5); s.lights(quay, 0.4); s.lights(shore, 0.5); s.lights(west, 0.9, 0.8); s.lights(south, 0.8, 0.7); s.lights(keep, 0.7);
  yield* s.treesSteps(3000, 22, (x, z) => (Math.hypot((x - 2.5) / 1.5, (z + 0.2) / 1.2) < 1 ? 1 : 0), () => 'birch', 0.2, 0.62);
  yield;
  // porto
  s.b.frame(PORT[0], 0, PORT[1], 0.807, () => {
    const b = s.b; b.box(0, -0.4, -0.02, 2.0, 0.52, 0.34, 'stone', 0xc9c0b0, 'cobble', 0xc3b9a7);
    for (const [x, l] of [[-0.72, 0.85], [0, 1.15], [0.74, 0.9]]) b.frame(x, 0, 0.14, -Math.PI / 2, () => pier(b, l, 0.13, 0.085));
    b.frame(-0.36, 0, 0.72, 1.57, () => ship(b)); b.frame(0.36, 0, 0.66, -1.57, () => ship(b), 0.82); b.frame(-0.92, 0, 0.5, 1.4, () => rowboat(b, 0x5f8296)); b.frame(0.92, 0, 0.5, 1.7, () => rowboat(b, 0xa65a48)); b.frame(0.95, 0, 0.86, 1.5, () => rowboat(b, 0xd9cfba)); b.frame(-0.94, 0, 0.84, 1.7, () => rowboat(b, 0x6f8a62));
    b.frame(0.18, 0.12, 0.07, -1.2, () => crane(b)); b.frame(-0.55, 0.12, 0.06, -1.7, () => crane(b)); for (let i = 0; i < 16; i++) { const q = 0.035 + r() * 0.035; b.box(-0.9 + r() * 1.8, 0.12, -0.12 + r() * 0.1, q * 1.3, q, q, 'plank', s.pick([0xd8b48a, 0xb58c66, 0xa7774f])); }
  });
  for (const [x, z] of [[2.32, 1.42], [3.42, 0.5]]) s.put(x - 0.1, z - 0.1, 0.807, 0.58, 0.44, sized(() => warehouse(s.b, r)), { steep: 0.4, road: true });
  for (let i = 0; i < 9; i++) { const u = -0.85 + r() * 1.7, v = -0.05 + r() * 0.1; s.people.push({ x: PORT[0] + u * 0.692 + v * 0.722, y: 0.12, z: PORT[1] - u * 0.722 + v * 0.692, ry: r() * 6, s: U, c: s.cloth() }); }
  s.boats = [{ x: 4.05, z: 1.75, ry: 0.4, s: 1.05, loop: 0.5 }, { x: 3.1, z: 2.75, ry: 2.2, s: 0.95, loop: 0.4 }, { x: 2.0, z: 3.25, ry: 1.1, s: 0.85, loop: 0.18 }, { x: 4.55, z: 0.55, ry: 2.8, s: 0.8, loop: 0.2 }];
  yield;
  // fazenda
  s.put(-3.12, 1.98, -0.25, 0.56, 0.4, sized(() => barn(s.b)), { steep: 0.4 }); s.put(-2.72, 2.14, 0, 0.2, 0.2, sized(() => silo(s.b)), { steep: 0.4 }); s.home(-3.45, 1.32, 0.9, { bw: 3, bd: 2, floors: 1, skin: 'plaster', tint: 0xfaf2e2, roof: 'thatch' });
  if (s.put(-2.85, 0.3, 0.7, 0.32, 0.32, sized(() => windmill(s.b)), { steep: 0.4 })) s.mills.push({ x: -2.85, y: f.at(-2.85, 0.3) + 0.46 * U, z: 0.3, ry: 0.7 });
  const P: [number, number, number, number, number, string, number | null, number][] = [[-4.15, 1.05, 0.72, 0.7, 0.1, '#b59a4e', 0xffe08a, 0.05], [-3.97, 1.9, 0.48, 0.72, 0.06, '#6b5136', 0xbfe08a, 0.035], [-3.46, 2.56, 0.54, 0.56, 0.04, '#b59a4e', 0xf6cf74, 0.055], [-2.85, 2.75, 0.6, 0.6, 0.0, '#5f4731', 0xd6f0a0, 0.03], [-3.42, 0.85, 0.46, 0.46, 0.12, '#75583b', 0xa6d07a, 0.03], [-2.6, 3.32, 0.8, 0.46, 0.02, '#7a5b3c', null, 0], [-4.3, 0.25, 0.62, 0.62, 0.2, '#a98f4a', 0xffe49a, 0.05]];
  P.forEach(([x, z, w, d, ry, soil, crop, h]) => plot(s, x, z, w, d, ry, soil, crop, h)); const g0 = (x: number, z: number) => f.at(x, z);
  [[-3.02, 2.35, -2.35, 2.42], [-2.35, 2.42, -2.3, 1.65], [-3.69, 1.5, -3.66, 2.25]].forEach(([a, b, c, d]) => fence(s.b, a, b, c, d, g0)); for (let i = 0; i < 9; i++) { const x = -2.75 + r() * 0.38, z = 1.55 + r() * 0.32; s.sheep.push({ x, y: g0(x, z), z, ry: r() * 6.28, s: U }); } f.pad({ x: -2.55, z: 1.72, rx: 0.26, block: true, power: 0 });
  for (let i = 0; i < 7; i++) { const x = -2.75 - r() * 0.5, z = 2.36 + r() * 0.06; s.b.tube(x, g0(x, z), z, 0.032, 0.032, 0.055, 8, 'thatch', 0xffe2a0, 1, 'thatch', 0xffe2a0); }
  yield;
  // mina: refugo e cristais de minério; vigia no alto da estrada
  s.b.frame(-1.72, f.at(-1.72, -0.95), -0.95, 0.5, () => { s.b.box(0, -0.05, 0, 0.2, 0.17, 0.16, 'plank', 0xa98a68); s.b.frame(0, 0.12, 0, 0, () => s.b.gable(0.2, 0.16, 0, 0.07, 'slate', 0xcfc6bc, 'plank', 0xa98a68, 0.02)); }); turret(s.b, -4.35, f.at(-4.35, -0.35), -0.35, 0.09, 0.42, 0xb09a86, 10);
  yield;
  // gente
  s.crowd(0.55, 0.1, 0.5, 12); s.crowd(SQ[0], SQ[1], 0.27, 18); s.crowd(-3.2, 1.55, 0.2, 3); s.crowd(-2.15, -0.8, 0.16, 3); s.crowd(2.13, -1.93, 0.1, 3); s.walkers(main, 8); s.walkers(north, 5); s.walkers(low, 5); s.walkers(shore, 4); s.walkers(west, 4); s.walkers(south, 4); s.walkers(keep, 3); s.walkers(farm, 2); s.walkers(quay, 3);
  yield;
  // mata
  const wood = (x: number, z: number) => { const y = f.at(x, z), k = n.fbm(x * 0.9 + 20, z * 0.9, 3); let d = 0; d = Math.max(d, 1 - smooth(0.75, 1.3, Math.hypot((x + 3.5) / 1.35, (z + 0.55) / 0.85) + k * 0.4)); d = Math.max(d, (1 - smooth(0.5, 1.0, Math.hypot((x - 1.1) / 1.15, (z + 2.1) / 1.05) + k * 0.4)) * 0.95); d = Math.max(d, 0.95 * smooth(0.36, 0.5, y) * (1 - smooth(1.15, 1.6, y + k * 0.4))); d = Math.max(d, 0.7 * (1 - smooth(0.3, 0.62, Math.hypot(x - 0.0, (z - 3.5) * 0.9) + k * 0.4))); return d; };
  yield* s.treesSteps(30000, 400, (x, z) => (f.at(x, z) > 1.25 || Math.hypot((x + 2.12) / 0.5, (z + 0.8) / 0.72) < 1 ? 0 : Math.max(wood(x, z), 0.02)), (x, z, y) => (y > 0.55 || (x > -0.4 && z < -1.6) ? 'pine' : r() < 0.32 ? 'pine' : r() < 0.35 ? 'birch' : 'oak'), 0.115, 0.86);
  yield* s.treesSteps(3000, 50, (x, z) => (y1(x, z) && Math.hypot(x + 2.12, z + 0.8) > 0.6 ? 0.16 : 0), () => (r() < 0.6 ? 'oak' : 'birch'), 0.22, 1.05);
  s.scatter(s.bush, 2500, 120, (_x, _z, y) => (y < 0.6 ? 0.25 : 0), 0.12, 0.26, () => s.pick([0x6d8446, 0x7e8c4c, 0x5a7440, 0x94934f]));
  s.scatter(s.rock, 2500, 60, (_x, _z, y) => (y > 1.2 ? 0 : y > 0.45 ? 0.4 : 0.04), 0.05, 0.2, () => s.pick([0x9b9489, 0x857e74, 0xaca598])); for (let i = 0; i < 16; i++) { const a = r() * 6.28, q = 0.3 + r() * 0.3, x = 4.65 + Math.cos(a) * q, z = -0.55 + Math.sin(a) * q; if (f.at(x, z) < 0.14 && s.inside(x, z)) s.rock.push({ x, y: f.at(x, z) + 0.02, z, ry: a, s: 0.12 + r() * 0.14, c: 0x7d776e }); }
  function y1(x: number, z: number) { const y = f.at(x, z); return y > 0.14 && y < 0.5; }
  yield* f.bakeSteps((x, z) => clamp(wood(x, z)));
  s.clouds = [{ x: -0.66, y: 0.5, z: -1.86, ry: 0, s: 0.62 }, { x: -2.9, y: 1.6, z: -1.6, ry: 0, s: 1.7 }, { x: -1.6, y: 1.9, z: -2.7, ry: 0, s: 1.6 }, { x: 0.8, y: 2.1, z: -3.3, ry: 0, s: 1.5 }, { x: -3.5, y: 1.5, z: -1.9, ry: 0, s: 1.2 }];
  s.stats = { houses }; return s;
}
