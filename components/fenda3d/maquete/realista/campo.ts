import { finish, type Steps } from '../passos';
import { clamp, mix, rng, smooth } from './ruido';

export type P2 = [number, number];
/** ponto de caminho: x, z, altura da linha d'água ou da pista, meia largura */
export type PathPt = { x: number; z: number; y: number; w: number; s: number };
export type Pad = { x: number; z: number; rx: number; rz?: number; ry?: number; y?: number; soft?: number; power?: number; block?: boolean };

export const FREE = 0, ROAD = 1, WATER = 2, SOLID = 3, KEEP = 4;

/** curva suave por pontos de controle; valores extras (altura, largura) são interpolados junto */
export function curve(pts: number[][], step = 0.045): number[][] {
  const out: number[][] = [], at = (i: number) => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push(b.map((_, j) => j < 2 ? 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3) : mix(b[j], c[j], t)));
    }
  }
  out.push([...pts[pts.length - 1]]);
  return out;
}

/** mapa de alturas em grade fina: é dele que saem malha, normais, água e o chão de cada objeto */
export class Field {
  readonly nx: number; readonly nz: number; readonly h: Float32Array; readonly occ: Uint8Array;
  readonly normals: Uint8Array;
  constructor(readonly hx: number, readonly hz: number, readonly cell: number) {
    this.nx = Math.round((hx * 2) / cell) + 1; this.nz = Math.round((hz * 2) / cell) + 1;
    this.h = new Float32Array(this.nx * this.nz); this.occ = new Uint8Array(this.nx * this.nz); this.normals = new Uint8Array(this.nx * this.nz * 4);
  }
  *fillSteps(fn: (x: number, z: number) => number): Steps<void> {
    for (let j = 0, i = 0; j < this.nz; j++) { for (let k = 0; k < this.nx; k++, i++) this.h[i] = fn(k * this.cell - this.hx, j * this.cell - this.hz); if (j % 16 === 15) yield; }
  }
  fill(fn: (x: number, z: number) => number) { finish(this.fillSteps(fn)); }
  at(x: number, z: number): number {
    const u = clamp((x + this.hx) / this.cell, 0, this.nx - 1.001), v = clamp((z + this.hz) / this.cell, 0, this.nz - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * this.nx + i, h = this.h;
    return (h[o] * (1 - a) + h[o + 1] * a) * (1 - b) + (h[o + this.nx] * (1 - a) + h[o + this.nx + 1] * a) * b;
  }
  slope(x: number, z: number, e = 0.06): number { return Math.hypot(this.at(x + e, z) - this.at(x - e, z), this.at(x, z + e) - this.at(x, z - e)) / (2 * e); }
  near(x: number, z: number, r: number, fn: (i: number, x: number, z: number) => void) {
    const c = this.cell, i0 = Math.max(0, Math.ceil((x - r + this.hx) / c)), i1 = Math.min(this.nx - 1, Math.floor((x + r + this.hx) / c)), j0 = Math.max(0, Math.ceil((z - r + this.hz) / c)), j1 = Math.min(this.nz - 1, Math.floor((z + r + this.hz) / c));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * this.nx + i, i * c - this.hx, j * c - this.hz);
  }
  type(x: number, z: number): number {
    const i = Math.round((x + this.hx) / this.cell), j = Math.round((z + this.hz) / this.cell);
    return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? SOLID : this.occ[j * this.nx + i];
  }
  /** nivela um terreno (elipse girada); a borda se funde ao relevo */
  pad(p: Pad): number {
    const rz = p.rz ?? p.rx, soft = p.soft ?? 0.35, c = Math.cos(p.ry ?? 0), s = Math.sin(p.ry ?? 0), y = p.y ?? this.at(p.x, p.z), pow = p.power ?? 1;
    this.near(p.x, p.z, Math.max(p.rx, rz) + soft, (i, x, z) => {
      const dx = x - p.x, dz = z - p.z, u = (dx * c - dz * s) / p.rx, v = (dx * s + dz * c) / rz, d = (Math.hypot(u, v) - 1) * Math.min(p.rx, rz);
      const t = (1 - smooth(0, soft, d)) * pow;
      if (t > 0) this.h[i] = mix(this.h[i], y, t);
      if (p.block && d < 0) this.occ[i] = SOLID;
    });
    return y;
  }
  /** estrada: suaviza o perfil e corta/aterra o terreno em volta */
  road(pts: number[][], w: number, blur = 9): PathPt[] {
    const c = curve(pts), ys = c.map((p) => this.at(p[0], p[1]));
    for (let k = 0; k < 3; k++) { const src = ys.slice(); for (let i = 0; i < ys.length; i++) { let a = 0, n = 0; for (let j = -blur; j <= blur; j++) { const q = i + j; if (q < 0 || q >= ys.length) continue; a += src[q]; n++; } ys[i] = i < 2 || i > ys.length - 3 ? src[i] : a / n; } }
    let s = 0;
    const path = c.map((p, i) => { if (i) s += Math.hypot(p[0] - c[i - 1][0], p[1] - c[i - 1][1]); return { x: p[0], z: p[1], y: Math.max(0.08, ys[i]), w, s }; });
    this.along(path, w + 0.28, (i, d, y) => { this.h[i] = mix(this.h[i], y, 1 - smooth(w, w + 0.28, d)); if (d < w + 0.02 && this.occ[i] !== SOLID) this.occ[i] = ROAD; });
    return path;
  }
  /** rio: cava o leito abaixo da linha d'água e levanta as margens */
  river(pts: number[][], depth = 0.13, bank = 0.3): PathPt[] {
    let s = 0; const c = curve(pts, 0.035);
    const path = c.map((p, i) => { if (i) s += Math.hypot(p[0] - c[i - 1][0], p[1] - c[i - 1][1]); return { x: p[0], z: p[1], y: p[2], w: p[3], s }; });
    this.along(path, bank + 0.45, (i, d, y, w) => {
      if (d < w) { this.h[i] = Math.min(this.h[i], y - depth * Math.sqrt(1 - (d / w) ** 2) + 0.015); this.occ[i] = WATER; }
      else {
        const t = 1 - smooth(w, w + bank, d), lip = y + 0.02 + (d - w) * 0.35;
        this.h[i] = this.h[i] < lip ? Math.max(this.h[i], mix(this.h[i], lip, y < 0.03 ? 0 : t)) : mix(this.h[i], lip, t * 0.85);
        if (d < w + 0.05) this.occ[i] = WATER;
      }
    });
    return path;
  }
  private along(path: PathPt[], reach: number, fn: (i: number, d: number, y: number, w: number) => void) {
    const best = new Map<number, number>(), to = new Map<number, number>();
    path.forEach((p, k) => this.near(p.x, p.z, reach, (i, x, z) => { const d = Math.hypot(x - p.x, z - p.z); const b = best.get(i); if (b === undefined || d < b) { best.set(i, d); to.set(i, k); } }));
    best.forEach((d, i) => { const p = path[to.get(i)!]; fn(i, d, p.y, p.w); });
  }
  /** gotas de chuva que levam terra morro abaixo: abrem sulcos e cristas de montanha de verdade */
  erode(seed: number, drops: number, x0: number, z0: number, x1: number, z1: number) { finish(this.erodeSteps(seed, drops, x0, z0, x1, z1)); }
  *erodeSteps(seed: number, drops: number, x0: number, z0: number, x1: number, z1: number, min = 0.35): Steps<void> {
    const r = rng(seed + 5), h = this.h, W = this.nx, c = this.cell;
    for (let n = 0; n < drops; n++) {
      if (n % 1000 === 999) yield;
      let x = (mix(x0, x1, r()) + this.hx) / c, z = (mix(z0, z1, r()) + this.hz) / c, dx = 0, dz = 0, v = 1, water = 1, sed = 0;
      for (let k = 0; k < 34; k++) {
        const i = x | 0, j = z | 0; if (i < 2 || j < 2 || i > W - 4 || j > this.nz - 4) break;
        const o = j * W + i, a = x - i, b = z - j, p = h[o], q = h[o + 1], s = h[o + W], t = h[o + W + 1], y = (p * (1 - a) + q * a) * (1 - b) + (s * (1 - a) + t * a) * b;
        if (y < min) break;
        dx = dx * 0.25 - ((q - p) * (1 - b) + (t - s) * b) * 0.75; dz = dz * 0.25 - ((s - p) * (1 - a) + (t - q) * a) * 0.75;
        const l = Math.hypot(dx, dz); if (l < 1e-5) break; dx /= l; dz /= l; x += dx; z += dz;
        const down = this.at(x * c - this.hx, z * c - this.hz) - y, cap = Math.max(-down, 0.002) * v * water * 3.2;
        const put = (m: number) => { h[o] += m * (1 - a) * (1 - b); h[o + 1] += m * a * (1 - b); h[o + W] += m * (1 - a) * b; h[o + W + 1] += m * a * b; };
        if (sed > cap || down > 0) { const m = down > 0 ? Math.min(down, sed) : (sed - cap) * 0.3; sed -= m; put(m); }
        else { const m = Math.min((cap - sed) * 0.3, -down); sed += m; put(-m); }
        v = Math.sqrt(Math.max(0.01, v * v - down * 4)); water *= 0.97;
      }
    }
  }
  /** normais finas (RG), reentrância (B) para sombrear vales, e mata (A) */
  bake(wood: (x: number, z: number) => number) { finish(this.bakeSteps(wood)); }
  *bakeSteps(wood: (x: number, z: number) => number): Steps<void> {
    const { nx, nz, h, cell, normals } = this, tmp = new Float32Array(h.length), blur = new Float32Array(h.length), R = 7, inv = 1 / (2 * cell);
    for (let j = 0; j < nz; j++) { let s = 0; const o = j * nx; for (let i = -R; i <= R; i++) s += h[o + clamp(i, 0, nx - 1)]; for (let i = 0; i < nx; i++) { tmp[o + i] = s / (2 * R + 1); s += h[o + Math.min(nx - 1, i + R + 1)] - h[o + Math.max(0, i - R)]; } }
    yield;
    for (let i = 0; i < nx; i++) { let s = 0; for (let j = -R; j <= R; j++) s += tmp[clamp(j, 0, nz - 1) * nx + i]; for (let j = 0; j < nz; j++) { blur[j * nx + i] = s / (2 * R + 1); s += tmp[Math.min(nz - 1, j + R + 1) * nx + i] - tmp[Math.max(0, j - R) * nx + i]; } }
    for (let j = 0, o = 0; j < nz; j++) { if (j % 24 === 0) yield; for (let i = 0; i < nx; i++, o++) {
      const dx = (h[i < nx - 1 ? o + 1 : o] - h[i ? o - 1 : o]) * inv, dz = (h[j < nz - 1 ? o + nx : o] - h[j ? o - nx : o]) * inv, l = 1 / Math.sqrt(dx * dx + dz * dz + 1);
      normals[o * 4] = (-dx * l * 0.5 + 0.5) * 255; normals[o * 4 + 1] = (-dz * l * 0.5 + 0.5) * 255;
      normals[o * 4 + 2] = clamp(0.5 + (h[o] - blur[o]) * 2.6) * 255; normals[o * 4 + 3] = clamp(wood(i * cell - this.hx, j * cell - this.hz)) * 255;
    } }
  }
  /** retângulo girado livre? devolve a altura mais alta do chão embaixo dele, ou null */
  claim(x: number, z: number, w: number, d: number, ry: number, opt: { mark?: boolean; road?: boolean; steep?: number } = {}): number | null {
    const c = Math.cos(ry), s = Math.sin(ry), n = Math.ceil(w / (this.cell * 0.7)), m = Math.ceil(d / (this.cell * 0.7)), hit: number[] = []; let hi = -9, lo = 9;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const u = (i / n - 0.5) * w, v = (j / m - 0.5) * d, px = x + u * c + v * s, pz = z - u * s + v * c, k = Math.round((px + this.hx) / this.cell), q = Math.round((pz + this.hz) / this.cell);
      if (k < 2 || q < 2 || k > this.nx - 3 || q > this.nz - 3) return null;
      const o = q * this.nx + k, t = this.occ[o]; if (t !== FREE && !(opt.road && t === ROAD)) return null;
      if (this.h[o] < 0.07) return null;
      hi = Math.max(hi, this.h[o]); lo = Math.min(lo, this.h[o]); hit.push(o);
    }
    if (hi - lo > (opt.steep ?? 0.12)) return null;
    if (opt.mark !== false) for (const o of hit) this.occ[o] = SOLID;
    return hi;
  }
}
