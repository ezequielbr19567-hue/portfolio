import { finish, type Steps } from '../passos';
import { Field, FREE, ROAD, type PathPt } from './campo';
import { Batch, house, lampPost, type HouseOpt } from './obra';
import { canvas } from './atlas';
import type { Inst } from './vida';
import { clamp, makeNoise, rng, type Noise } from './ruido';
import { outline, type Look, type Outline } from './terreno';

export type Walk = { path: PathPt[]; at: number; v: number; side: number; c: number };
export type Boat = { x: number; z: number; ry: number; s: number; loop?: number };

/** tudo que uma receita de lugar preenche; a montagem final vira malhas */
export class Scene {
  readonly r: () => number; readonly n: Noise; readonly f: Field; readonly out: Outline; readonly b = new Batch();
  roads: PathPt[][] = []; rivers: PathPt[][] = []; sea = false; look: Look = { snow: 9, rock: 1, dry: 0.7 }; deep = 0.75; lift = -0.35; /** quanto da largura do quadro a base ocupa: 1 deixa a folga da esfera inteira */ fill = 1; /** giro em que a maquete abre */ front = 0.7; /** escala das construções e pessoas */ U = 1; stats: Record<string, number> = {};
  oak: Inst[] = []; birch: Inst[] = []; pine: Inst[] = []; bush: Inst[] = []; rock: Inst[] = []; people: Inst[] = []; sheep: Inst[] = [];
  walks: Walk[] = []; boats: Boat[] = []; mills: { x: number; y: number; z: number; ry: number }[] = []; clouds: Inst[] = []; smoke: [number, number, number][] = [];
  lamps: { x: number; y: number; z: number; r: number; glow?: number }[] = []; beam?: [number, number, number];
  paint: ((g: CanvasRenderingContext2D) => void)[] = []; shade: { x: number; z: number; w: number; d: number; ry: number }[] = [];
  constructor(readonly seed: number, readonly ax: number, readonly az: number, cell: number, wob = 0.05, round = 2.5) {
    this.r = rng(seed * 13 + 7); this.n = makeNoise(seed); this.out = outline(ax, az, this.n, wob, round); this.f = new Field(ax * 1.05, az * 1.05, cell);
  }
  inside(x: number, z: number, m = 0.08): boolean { return Math.hypot(x, z) < this.out(Math.atan2(z, x)) - m; }
  pick<T>(l: readonly T[]): T { return l[Math.floor(this.r() * l.length)]; }

  put(x: number, z: number, ry: number, w: number, d: number, fn: () => void, o: { road?: boolean; steep?: number; force?: boolean; sink?: number } = {}): boolean {
    if (!this.inside(x, z, Math.hypot(w, d) / 2 + 0.03)) return false;
    let y = this.f.claim(x, z, w, d, ry, o); if (y === null) { if (!o.force) return false; y = this.f.at(x, z); }
    this.b.frame(x, y - (o.sink ?? 0.01), z, ry, fn); this.shade.push({ x, z, w, d, ry }); return true;
  }
  home(x: number, z: number, ry: number, o: Partial<HouseOpt> & { bw: number; bd: number }, chim = true): boolean {
    const U = this.U, w = o.bw * 0.165, d = o.bd * 0.165; let top = 0;
    const ok = this.put(x, z, ry, w * U + 0.05, d * U + 0.05, () => this.b.frame(0, 0, 0, 0, () => { top = U * house(this.b, { floors: 2, skin: 'plaster', tint: 0xffffff, roof: 'clay', ...o, rand: this.r }); }, U), { steep: 0.3 });
    if (ok && chim && this.r() < 0.35) this.smoke.push([x, this.f.at(x, z) + top + 0.05, z]);
    return ok;
  }
  /** casas dos dois lados de uma rua, de frente para ela */
  street(path: PathPt[], from: number, to: number, pickHouse: () => Partial<HouseOpt> & { bw: number; bd: number }, gap = 0.05, max = 99): number {
    let n = 0;
    for (const s of [1, -1]) {
      let next = from;
      for (const p of path) {
        if (p.s < next || p.s > to || n >= max) continue;
        const i = path.indexOf(p), a = path[Math.max(0, i - 2)], q = path[Math.min(path.length - 1, i + 2)], l = Math.hypot(q.x - a.x, q.z - a.z) || 1, nx = (-(q.z - a.z) / l) * s, nz = ((q.x - a.x) / l) * s;
        let done = false;
        for (let k = 0; k < 5 && !done; k++) {
          const o = pickHouse(); if (k > 1) { o.bw = 2; o.floors = Math.min(2, o.floors ?? 2); } const d = p.w + 0.075 + (o.bd * 0.165 * this.U) / 2 + this.r() * 0.02 + (k % 2) * 0.05;
          if (this.home(p.x + nx * d, p.z + nz * d, Math.atan2(-nx, -nz), o)) { next = p.s + o.bw * 0.165 * this.U + gap + this.r() * 0.05; n++; done = true; }
        }
        if (!done) next = p.s + 0.05;
      }
    }
    return n;
  }
  /** postes ao longo da rua */
  lights(path: PathPt[], step: number, from = 0, to = 1e9) {
    let next = from + step / 2, s = 1;
    for (let i = 1; i < path.length; i++) { const p = path[i]; if (p.s < next || p.s > to) continue; next += step; s = -s; const a = path[i - 1], l = Math.hypot(p.x - a.x, p.z - a.z) || 1, x = p.x - ((p.z - a.z) / l) * s * (p.w + 0.025), z = p.z + ((p.x - a.x) / l) * s * (p.w + 0.025); if (this.f.type(x, z) > ROAD) continue; this.lamp(x, z); }
  }
  lamp(x: number, z: number, h = 0.2 * this.U) { const y = this.f.at(x, z); this.b.frame(x, y, z, 0, () => lampPost(this.b, h)); this.lamps.push({ x, y: y + h + 0.018, z, r: 0.42 }); }
  /** espalha mata por densidade 0..1; espécie depende da altitude */
  trees(tries: number, max: number, dens: (x: number, z: number) => number, kind: (x: number, z: number, y: number) => 'oak' | 'birch' | 'pine', gap = 0.12, size = 1) { finish(this.treesSteps(tries, max, dens, kind, gap, size)); }
  *treesSteps(tries: number, max: number, dens: (x: number, z: number) => number, kind: (x: number, z: number, y: number) => 'oak' | 'birch' | 'pine', gap = 0.12, size = 1): Steps<void> {
    const g = new Map<number, [number, number][]>(), cell = 0.3, key = (x: number, z: number) => Math.floor(x / cell) * 4096 + Math.floor(z / cell); let n = 0;
    for (let k = 0; k < tries && n < max; k++) {
      if (k % 1500 === 1499) yield;
      const x = (this.r() * 2 - 1) * this.ax, z = (this.r() * 2 - 1) * this.az, d = dens(x, z); if (this.r() > d || !this.inside(x, z, 0.14)) continue;
      const y = this.f.at(x, z); if (y < 0.1 || this.f.type(x, z) !== FREE || this.f.slope(x, z) > (y > 0.45 ? 1.5 : 0.95)) continue;
      let ok = true; for (let i = -1; i < 2 && ok; i++) for (let j = -1; j < 2 && ok; j++) for (const [a, b] of g.get(key(x + i * cell, z + j * cell)) ?? []) if (Math.hypot(a - x, b - z) < gap * (1.5 - d * 0.6)) { ok = false; break; }
      if (!ok) continue; let clear = true; this.f.near(x, z, 0.075, (i) => { if (this.f.occ[i] !== FREE) clear = false; }); if (!clear) continue;
      const q = key(x, z); (g.get(q) ?? g.set(q, []).get(q)!).push([x, z]);
      const t = kind(x, z, y), v = 0.72 + this.r() * 0.6, tone = 0.8 + this.r() * 0.4, h = this.r();
      const c = t === 'pine' ? rgb(0.30 * tone + h * 0.05, 0.42 * tone, 0.27 * tone) : t === 'birch' ? rgb(0.60 * tone + h * 0.14, 0.66 * tone, 0.28 * tone) : rgb(0.40 * tone + h * 0.1, 0.52 * tone, 0.24 * tone);
      this[t].push({ x, y: y - 0.01, z, ry: h * 6.28, s: (t === 'pine' ? 0.5 : 0.36) * v * size, sy: 0.88 + this.r() * 0.3, c }); n++;
    }
  }
  scatter(list: Inst[], tries: number, max: number, dens: (x: number, z: number, y: number) => number, s0: number, s1: number, color: () => number, low = 0.08, sink = 0.3) {
    for (let k = 0, n = 0; k < tries && n < max; k++) { const x = (this.r() * 2 - 1) * this.ax, z = (this.r() * 2 - 1) * this.az; if (!this.inside(x, z)) continue; const y = this.f.at(x, z); if (y < low || this.f.type(x, z) !== FREE || this.r() > dens(x, z, y)) continue; const s = s0 + (s1 - s0) * this.r() ** 2; list.push({ x, y: y - s * sink * 0.2, z, ry: this.r() * 6.28, s, sy: 0.7 + this.r() * 0.6, c: color() }); n++; }
  }
  crowd(x: number, z: number, rad: number, n: number, y?: number) { for (let i = 0; i < n; i++) { const a = this.r() * 6.28, q = rad * Math.sqrt(0.12 + 0.88 * this.r()), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; this.people.push({ x: px, y: y ?? this.f.at(px, pz), z: pz, ry: this.r() * 6.28, s: this.U * (0.94 + this.r() * 0.14), c: this.cloth() }); } }
  cloth(): number { return this.pick([0xb8503c, 0x3f6286, 0xd9c79a, 0x4f7350, 0xe8e2d4, 0x7d5a86, 0xc78a3a, 0x59616a, 0x9c3f4a]); }
  walkers(path: PathPt[], n: number) { for (let i = 0; i < n; i++) this.walks.push({ path, at: this.r() * path[path.length - 1].s, v: (0.035 + this.r() * 0.02) * (this.r() < 0.5 ? 1 : -1), side: (this.r() - 0.5) * 1.2, c: this.cloth() }); }

  *overlay(W: number): Steps<HTMLCanvasElement> {
    const f = this.f, H = Math.round((W * f.hz) / f.hx), [c, g] = canvas(W, H), k = W / (f.hx * 2); g.setTransform(k, 0, 0, k, W / 2, H / 2); g.lineJoin = g.lineCap = 'round';
    for (const t of [...this.oak, ...this.birch, ...this.pine]) { g.fillStyle = 'rgba(38,46,24,.17)'; for (const q of [0.62, 0.4]) { g.beginPath(); g.arc(t.x, t.z, t.s * q, 0, 7); g.fill(); } }
    yield; for (const fn of this.paint) { g.save(); fn(g); g.restore(); } yield;
    for (const s of this.shade) { g.save(); g.translate(s.x, s.z); g.rotate(-s.ry); for (const [m, a] of [[0.1, 0.1], [0.06, 0.13], [0.025, 0.2]]) { g.fillStyle = `rgba(34,28,20,${a})`; g.fillRect(-s.w / 2 - m, -s.d / 2 - m * 0.6, s.w + 2 * m, s.d + 1.2 * m); g.fillRect(-s.w / 2 - m * 0.6, -s.d / 2 - m, s.w + 1.2 * m, s.d + 2 * m); } g.restore(); }
    return c;
  }
  glow(W: number): HTMLCanvasElement {
    const f = this.f, H = Math.round((W * f.hz) / f.hx), [c, g] = canvas(W, H), k = W / (f.hx * 2); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.setTransform(k, 0, 0, k, W / 2, H / 2); g.globalCompositeOperation = 'lighter';
    for (const l of this.lamps) { const q = g.createRadialGradient(l.x, l.z, 0, l.x, l.z, l.r); q.addColorStop(0, 'rgba(255,170,80,.6)'); q.addColorStop(0.4, 'rgba(200,110,50,.2)'); q.addColorStop(1, 'rgba(120,50,20,0)'); g.fillStyle = q; g.fillRect(l.x - l.r, l.z - l.r, l.r * 2, l.r * 2); }
    return c;
  }
}
const rgb = (r: number, g: number, b: number) => (Math.round(clamp(r) * 255) << 16) | (Math.round(clamp(g) * 255) << 8) | Math.round(clamp(b) * 255);

export function stroke(g: CanvasRenderingContext2D, path: PathPt[], w: number, style: string) { g.strokeStyle = style; g.lineWidth = w; g.beginPath(); path.forEach((p, i) => (i ? g.lineTo(p.x, p.z) : g.moveTo(p.x, p.z))); g.stroke(); }
/** terra batida com sulcos de roda, ou calçamento com guia e calçada */
export function paintRoad(g: CanvasRenderingContext2D, path: PathPt[], paved: boolean) {
  const w = path[0].w;
  if (paved) { stroke(g, path, w * 2 + 0.13, 'rgba(120,110,95,.45)'); stroke(g, path, w * 2 + 0.09, '#b9b1a2'); stroke(g, path, w * 2 + 0.012, '#7d766b'); stroke(g, path, w * 2, '#978f82'); }
  else { stroke(g, path, w * 2 + 0.1, 'rgba(150,128,88,.3)'); stroke(g, path, w * 2 + 0.03, 'rgba(160,136,96,.7)'); stroke(g, path, w * 2 - 0.02, '#c2a878'); stroke(g, path, w * 0.35, 'rgba(140,130,80,.45)'); }
}
