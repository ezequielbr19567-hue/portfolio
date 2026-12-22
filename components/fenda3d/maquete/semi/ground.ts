import * as THREE from 'three';
import { Scene } from './kit';
import { canvas, tex, noise, waterTex, type Rand } from './tex';

export type P2 = [number, number];

/** curva suave (Catmull-Rom) passando pelos pontos */
export function smooth(pts: P2[], per = 8): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const f = (j: 0 | 1) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function distTo(line: P2[], x: number, z: number): number {
  let best = 1e9;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2);
  }
  return Math.sqrt(best);
}

export const sstep = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export type Ground = {
  /** raio do contorno no ângulo atan2(x,z) */
  outline(a: number): number;
  height(x: number, z: number): number;
  /** cor base de cada ponto (hex) */
  color(x: number, z: number, h: number): number;
  /** detalhes pintados em coordenadas do mundo */
  paint?(g: CanvasRenderingContext2D): void;
  res: number;
  tex: number;
  bottom: number;
  /** recorte retangular [x0, x1, z0, z1] (poço de escada) */
  hole?: [number, number, number, number];
  water?: { y: number; color: number; opacity: number; scale: number };
};

export function mix(a: number, b: number, t: number): number {
  const f = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
}
export const css = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

export function ground(s: Scene, o: Ground): void {
  let E = 0;
  for (let i = 0; i < 90; i++) E = Math.max(E, o.outline((i / 90) * Math.PI * 2));
  E += 0.05;

  // ---------- textura pintada ----------
  const B = 220;
  const [bc, bg] = canvas(B, B);
  const img = bg.createImageData(B, B);
  for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
    const x = -E + ((i + 0.5) / B) * 2 * E, z = -E + ((j + 0.5) / B) * 2 * E;
    const c = o.color(x, z, o.height(x, z));
    const k = 0.9 + noise(x * 7 / E * 3, z * 7 / E * 3) * 0.16 + (noise(i * 0.9, j * 0.9) - 0.5) * 0.1;
    img.data.set([((c >> 16) & 255) * k, ((c >> 8) & 255) * k, (c & 255) * k, 255], (j * B + i) * 4);
  }
  bg.putImageData(img, 0, 0);
  const S = o.tex;
  const [c, g] = canvas(S, S);
  g.imageSmoothingQuality = 'high';
  g.drawImage(bc, 0, 0, S, S);
  g.setTransform(S / (2 * E), 0, 0, S / (2 * E), S / 2, S / 2);
  g.lineCap = g.lineJoin = 'round';
  o.paint?.(g);
  const map = s.keepT(tex(c, false));

  // ---------- malha ----------
  const n = o.res, pos = new Float32Array((n + 1) ** 2 * 3), uv = new Float32Array((n + 1) ** 2 * 2), out: boolean[] = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    let x = -E + (i / n) * 2 * E, z = -E + (j / n) * 2 * E;
    const r = Math.hypot(x, z), max = o.outline(Math.atan2(x, z)), k = j * (n + 1) + i;
    out[k] = r > max;
    if (r > max) { x *= max / r; z *= max / r; }
    const h = o.hole, cell = E / n;
    if (h && x > h[0] - 2 * cell && x < h[1] + 2 * cell && z > h[2] - 2 * cell && z < h[3] + 2 * cell) {
      for (const v of [h[0], h[1]]) if (Math.abs(x - v) <= cell) x = v;
      for (const v of [h[2], h[3]]) if (Math.abs(z - v) <= cell) z = v;
    }
    pos.set([x, o.height(x, z), z], k * 3);
    uv.set([(x + E) / (2 * E), 1 - (z + E) / (2 * E)], k * 2);
  }
  const idx: number[] = [];
  const inHole = (a: number, b: number, d: number) => {
    if (!o.hole) return false;
    const x = (pos[a * 3] + pos[b * 3] + pos[d * 3]) / 3, z = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[d * 3 + 2]) / 3;
    return x > o.hole[0] && x < o.hole[1] && z > o.hole[2] && z < o.hole[3];
  };
  const face = (a: number, b: number, d: number) => { if (!(out[a] && out[b] && out[d]) && !inHole(a, b, d)) idx.push(a, b, d); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1;
    face(a, d, b); face(b, d, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const top = new THREE.Mesh(s.keepG(geo), s.std({ map, vertexColors: false, roughness: 0.95 }));
  top.receiveShadow = true;
  top.castShadow = false;
  s.root.add(top);

  // ---------- corte lateral: grama, terra, rocha e água ----------
  const M = 120, p: number[] = [], col: number[] = [];
  const quad = (a0: number, a1: number, y00: number, y01: number, y10: number, y11: number, color: number, r = 1) => {
    const r0 = o.outline(a0) * r, r1 = o.outline(a1) * r;
    const x0 = Math.sin(a0) * r0, z0 = Math.cos(a0) * r0, x1 = Math.sin(a1) * r1, z1 = Math.cos(a1) * r1;
    p.push(x0, y00, z0, x0, y10, z0, x1, y11, z1, x0, y00, z0, x1, y11, z1, x1, y01, z1);
    const c3 = new THREE.Color(color).multiplyScalar(0.92 + noise(a0 * 9, color % 13) * 0.16);
    for (let k = 0; k < 6; k++) col.push(c3.r, c3.g, c3.b);
  };
  const hAt = (a: number) => { const r = o.outline(a); return o.height(Math.sin(a) * r, Math.cos(a) * r); };
  const wy = o.water?.y ?? -1e9;
  for (let i = 0; i < M; i++) {
    const a0 = (i / M) * Math.PI * 2, a1 = ((i + 1) / M) * Math.PI * 2;
    const h0 = hAt(a0), h1 = hAt(a1), d = o.bottom;
    const l0 = h0 - 0.07, l1 = h1 - 0.07;
    const m0 = d * 0.55 + Math.sin(a0 * 11) * 0.04, m1 = d * 0.55 + Math.sin(a1 * 11) * 0.04;
    quad(a0, a1, h0, h1, l0, l1, h0 < wy + 0.04 ? 0xd9c189 : h0 > 0.35 ? 0x8d8278 : 0x6ea245);
    quad(a0, a1, l0, l1, Math.min(m0, l0), Math.min(m1, l1), 0xa0744c);
    quad(a0, a1, Math.min(m0, l0), Math.min(m1, l1), d, d, 0x6e5a4e);
    quad(a0, a1, d, d, d - 0.08, d - 0.08, 0x3f342e, 0.965);
    if (o.water && (h0 < wy || h1 < wy)) quad(a0, a1, wy, wy, Math.min(h0, wy), Math.min(h1, wy), 0x2a8fae, 1.001);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  sg.computeVertexNormals();
  const skirt = new THREE.Mesh(s.keepG(sg), s.std({ side: THREE.DoubleSide, roughness: 0.95 }));
  s.root.add(skirt);

  // ---------- água ----------
  if (o.water) {
    const shape = new THREE.Shape();
    for (let i = 0; i < M; i++) {
      const a = (i / M) * Math.PI * 2, r = o.outline(a) * 0.999;
      if (i) shape.lineTo(Math.sin(a) * r, -Math.cos(a) * r); else shape.moveTo(Math.sin(a) * r, -Math.cos(a) * r);
    }
    const wg = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
    const wt = s.keepT(waterTex(s.rand as Rand));
    wt.repeat.set(o.water.scale, o.water.scale);
    const mat = s.keepM(new THREE.MeshStandardMaterial({ map: wt, color: o.water.color, roughness: 0.3, transparent: o.water.opacity < 1, opacity: o.water.opacity, depthWrite: o.water.opacity >= 1 }));
    const water = new THREE.Mesh(s.keepG(wg), mat);
    water.position.y = wy;
    water.receiveShadow = true;
    s.root.add(water);
    s.anim.push((t) => { wt.offset.set(t * 0.035, Math.sin(t * 0.5) * 0.04); });
  }
}

/** faixa pintada seguindo uma linha (rua, caminho, praia) */
export function stroke(g: CanvasRenderingContext2D, line: P2[], w: number, style: string, dash?: number[]): void {
  g.strokeStyle = style;
  g.lineWidth = w;
  g.setLineDash(dash ?? []);
  g.beginPath();
  line.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
  g.stroke();
  g.setLineDash([]);
}

export function disc(g: CanvasRenderingContext2D, x: number, z: number, r: number, style: string): void {
  g.fillStyle = style;
  g.beginPath(); g.arc(x, z, r, 0, Math.PI * 2); g.fill();
}

/** estrada de terra ou de pedra, com borda e pedrinhas */
export function road(g: CanvasRenderingContext2D, line: P2[], w: number, rand: Rand, edge = 0x8f7448, fill = 0xd9be8a): void {
  stroke(g, line, w * 1.28, css(edge, 0.75));
  stroke(g, line, w, css(fill));
  for (let i = 0; i < line.length - 1; i++) for (let k = 0; k < 6; k++) {
    const t = rand(), x = line[i][0] + (line[i + 1][0] - line[i][0]) * t, z = line[i][1] + (line[i + 1][1] - line[i][1]) * t;
    disc(g, x + (rand() - 0.5) * w * 0.85, z + (rand() - 0.5) * w * 0.85, w * (0.03 + rand() * 0.06), rand() < 0.5 ? css(edge, 0.45) : 'rgba(255,246,220,.5)');
  }
}

/** calçamento: anéis de pedras em volta de um centro */
export function paving(g: CanvasRenderingContext2D, x: number, z: number, r: number, rand: Rand, base = 0xcdbfa6): void {
  disc(g, x, z, r * 1.06, css(0x7d6b55));
  disc(g, x, z, r, css(base));
  const step = r / 7;
  for (let ri = step; ri < r; ri += step) {
    const n = Math.floor((ri * Math.PI * 2) / (step * 1.5));
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2 + ri * 5, a1 = a0 + (Math.PI * 2) / n;
      g.fillStyle = rand() < 0.5 ? `rgba(90,70,48,${rand() * 0.3})` : `rgba(255,248,232,${rand() * 0.4})`;
      g.beginPath(); g.arc(x, z, ri + step * 0.42, a0 + 0.02, a1 - 0.02); g.arc(x, z, ri - step * 0.42, a1 - 0.02, a0 + 0.02, true); g.fill();
    }
  }
}

/** manchas de vegetação para quebrar o verde */
export function mottle(g: CanvasRenderingContext2D, rand: Rand, R: number, n: number, size: number, ok: (x: number, z: number) => boolean): void {
  for (let i = 0; i < n; i++) {
    const x = (rand() - 0.5) * 2 * R, z = (rand() - 0.5) * 2 * R;
    if (!ok(x, z)) continue;
    disc(g, x, z, size * (0.4 + rand()), rand() < 0.5 ? 'rgba(40,95,30,.2)' : 'rgba(215,226,110,.22)');
  }
}
