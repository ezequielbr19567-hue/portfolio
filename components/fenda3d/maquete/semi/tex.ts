import * as THREE from 'three';

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}

export function tex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** grão de concreto/reboco, multiplicado pela cor de vértice */
export function grain(rand: () => number): THREE.DataTexture {
  const N = 128, coarse: number[] = [];
  for (let i = 0; i < 256; i++) coarse.push(rand());
  const at = (x: number, y: number) => coarse[(y & 15) * 16 + (x & 15)];
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = x / 8, fy = y / 8, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const v = (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
    const k = Math.min(255, 214 + v * 40 + (rand() - 0.5) * 22);
    data.set([k, k, k, 255], (y * N + x) * 4);
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** ambiente falso para o metal do corrimão refletir */
export function envMap(): THREE.CanvasTexture {
  const [c, g] = canvas(128, 64);
  const gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, '#15130f'); gr.addColorStop(0.45, '#8c8a86'); gr.addColorStop(0.55, '#d9cdb8'); gr.addColorStop(1, '#6a5a48');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) g.fillRect(6 + i * 21, 14, 11, 7);
  const t = tex(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

export function radial(inner: string, outer: string): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return tex(c);
}

export type Rect = [number, number, number, number]; // px no atlas 512

export const ATLAS = {
  sala: [0, 0, 256, 256] as Rect,
  mar: [256, 0, 256, 160] as Rect,
  cidade: [256, 160, 256, 160] as Rect,
  placaA: [0, 256, 256, 64] as Rect,
  placaB: [0, 320, 256, 64] as Rect,
  placaC: [0, 384, 256, 64] as Rect,
  placaD: [0, 448, 256, 64] as Rect,
  vermelho: [256, 320, 128, 192] as Rect,
  azul: [384, 320, 128, 192] as Rect,
};

export function atlas(rand: () => number, label: string): THREE.CanvasTexture {
  const [c, g] = canvas(512, 512);
  // sala além da porta octogonal, em perspectiva
  g.fillStyle = '#cdbb98'; g.fillRect(0, 0, 256, 256);
  const poly = (color: string, pts: number[]) => {
    g.fillStyle = color; g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.fill();
  };
  poly('#3a352e', [0, 0, 256, 0, 200, 44, 56, 44]);
  poly('#a9987a', [0, 0, 56, 44, 56, 186, 0, 256]);
  poly('#b5a486', [256, 0, 200, 44, 200, 186, 256, 256]);
  poly('#b7a88f', [0, 256, 56, 186, 200, 186, 256, 256]);
  g.fillStyle = '#fff4d2'; g.fillRect(96, 16, 64, 14);
  g.fillStyle = '#4b463e'; g.fillRect(56, 160, 144, 26);
  // mar
  const sea = g.createLinearGradient(0, 0, 0, 160);
  sea.addColorStop(0, '#6fb7ea'); sea.addColorStop(0.55, '#d6f0fb'); sea.addColorStop(0.56, '#1f86a8'); sea.addColorStop(1, '#63d0c9');
  g.fillStyle = sea; g.fillRect(256, 0, 256, 160);
  g.fillStyle = '#fff3c0'; g.beginPath(); g.arc(440, 38, 18, 0, 7); g.fill();
  poly('#3f7d55', [282, 90, 330, 62, 370, 90]);
  g.strokeStyle = '#e9fbff'; g.lineWidth = 2;
  for (let i = 0; i < 40; i++) { const x = 260 + rand() * 230, y = 98 + rand() * 56; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 + rand() * 14, y); g.stroke(); }
  // cidade à noite
  const sky = g.createLinearGradient(0, 160, 0, 320);
  sky.addColorStop(0, '#1b2445'); sky.addColorStop(1, '#e59a62');
  g.fillStyle = sky; g.fillRect(256, 160, 256, 160);
  for (let x = 258; x < 508; x += 26) {
    const h = 50 + rand() * 80;
    g.fillStyle = '#161a28'; g.fillRect(x, 320 - h, 23, h);
    g.fillStyle = '#ffd27a';
    for (let y = 326 - h; y < 312; y += 11) for (let k = 0; k < 2; k++) if (rand() < 0.45) g.fillRect(x + 4 + k * 10, y, 6, 5);
  }
  // placas
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const sign = (r: Rect, label: string, color: string) => {
    g.fillStyle = '#0e0d0c'; g.fillRect(...r);
    g.strokeStyle = '#8b8172'; g.lineWidth = 4; g.strokeRect(r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6);
    g.fillStyle = color; g.font = '700 36px system-ui, sans-serif';
    g.fillText(label, r[0] + r[2] / 2, r[1] + r[3] / 2 + 2);
  };
  sign(ATLAS.placaA, 'ARQUIVO', '#f3eee3');
  sign(ATLAS.placaB, 'LACRADO', '#ffb25a');
  sign(ATLAS.placaC, label, '#f3eee3');
  sign(ATLAS.placaD, 'LOJA', '#ffd58a');
  // flâmulas
  const flag = (r: Rect, color: string) => {
    const [x, y, w, h] = r;
    g.fillStyle = color; g.fillRect(x, y, w, h);
    g.fillStyle = '#e7c46a'; g.fillRect(x, y, w, 12); g.fillRect(x + 10, y + 12, 6, h); g.fillRect(x + w - 16, y + 12, 6, h);
    poly('#f6e7b8', [x + 64, y + 46, x + 94, y + 90, x + 64, y + 134, x + 34, y + 90]);
    poly(color, [x + 64, y + 66, x + 80, y + 90, x + 64, y + 114, x + 48, y + 90]);
  };
  flag(ATLAS.vermelho, '#a8322c');
  flag(ATLAS.azul, '#24508f');
  return tex(c);
}

export type Spot = { x: number; z: number; rx: number; rz: number; a: number };
export type Grid = { x: number; z: number; ang: number; big?: number };

/** juntas do piso: tábuas do deque, placas da estação ou tacos da arena */
function joints(g: CanvasRenderingContext2D, S: number, k: number, base: string, rand: () => number): void {
  const tone = (a: number) => (rand() < 0.5 ? `rgba(60,32,10,${rand() * a})` : `rgba(255,240,210,${rand() * a})`);
  if (base === 'deck') {
    const h = 0.2 * k;
    for (let y = 0; y < S; y += h) for (let x = -rand() * 300; x < S;) {
      const w = (1.1 + rand()) * k;
      g.fillStyle = tone(0.24); g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(58,32,14,.62)'; g.fillRect(x, y, w, 4); g.fillRect(x, y, 4, h);
      x += w;
    }
  } else if (base === 'placas') {
    const e = 0.42 * k;
    for (let y = 0; y < S; y += e) for (let x = 0; x < S; x += e) {
      g.fillStyle = tone(0.13); g.fillRect(x, y, e, e);
      g.fillStyle = 'rgba(48,56,64,.5)'; g.fillRect(x, y, e, 3); g.fillRect(x, y, 3, e);
    }
  } else if (base === 'taco') {
    const e = 0.42 * k, n = 4;
    for (let j = 0; j * e < S; j++) for (let i = 0; i * e < S; i++) for (let t = 0; t < n; t++) {
      const v = (i + j) % 2, x = i * e + (v ? (t * e) / n : 0), y = j * e + (v ? 0 : (t * e) / n), w = v ? e / n : e, h = v ? e : e / n;
      g.fillStyle = tone(0.3); g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(70,36,14,.4)'; g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h);
    }
  }
}

/** piso em carpete claro + tapete listrado, com sombras de contato e a luz das grades pintadas */
export function floorTextures(o: {
  half: number; rand: () => number; rug: { w: number; l: number; cx: number; cz: number }; rugColor: string; stripe: string;
  shadows: Spot[]; lamps: Spot[]; grids: Grid[]; lane?: boolean; floor: string; base: 'carpete' | 'deck' | 'placas' | 'taco';
}): { map: THREE.CanvasTexture; glow: THREE.CanvasTexture } {
  const S = 1024, k = S / (o.half * 2);
  const [c, g] = canvas(S, S);
  const px = (x: number) => (x + o.half) * k, pz = (z: number) => (z + o.half) * k;
  g.fillStyle = o.floor; g.fillRect(0, 0, S, S);
  joints(g, S, k, o.base, o.rand);
  for (let i = 0; i < (o.base === 'carpete' ? 9000 : 2500); i++) {
    g.fillStyle = o.rand() < 0.5 ? 'rgba(90,76,58,.17)' : 'rgba(255,248,232,.22)';
    g.fillRect(o.rand() * S, o.rand() * S, 4, 4);
  }
  // tapete
  const x0 = px(o.rug.cx - o.rug.w / 2), x1 = px(o.rug.cx + o.rug.w / 2), z0 = pz(o.rug.cz - o.rug.l / 2), z1 = pz(o.rug.cz + o.rug.l / 2);
  g.fillStyle = o.rugColor; g.fillRect(x0, z0, x1 - x0, z1 - z0);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = o.rand() < 0.5 ? 'rgba(70,30,10,.14)' : 'rgba(255,215,170,.18)';
    g.fillRect(x0 + o.rand() * (x1 - x0 - 4), z0 + o.rand() * (z1 - z0 - 4), 4, 4);
  }
  g.fillStyle = o.stripe;
  const W = 0.075 * k;
  for (const d of [0.09, 0.27, 0.45]) {
    const e = d * k;
    g.fillRect(x0 + e, z0, W, z1 - z0); g.fillRect(x1 - e - W, z0, W, z1 - z0);
    g.fillRect(x0, z0 + e, x1 - x0, W); g.fillRect(x0, z1 - e - W, x1 - x0, W);
  }
  g.strokeStyle = '#6a3d28'; g.lineWidth = 5; g.strokeRect(x0, z0, x1 - x0, z1 - z0);
  if (o.lane) {
    g.strokeStyle = '#e6b52e'; g.lineWidth = 0.13 * k; g.setLineDash([22, 6]);
    g.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i + 0.5) * Math.PI / 4, r = (o.half - 0.42) / Math.cos(Math.PI / 8);
      g.lineTo(px(Math.sin(a) * r), pz(Math.cos(a) * r));
    }
    g.stroke(); g.setLineDash([]);
  }
  // oclusão junto às paredes
  for (let i = 0; i < 8; i++) {
    g.save(); g.translate(S / 2, S / 2); g.rotate(-i * Math.PI / 4);
    const gr = g.createLinearGradient(0, S / 2, 0, S / 2 - 0.5 * k);
    gr.addColorStop(0, 'rgba(25,18,12,.5)'); gr.addColorStop(1, 'rgba(25,18,12,0)');
    g.fillStyle = gr;
    const s = o.half * Math.tan(Math.PI / 8) * k;
    g.fillRect(-s, S / 2 - 0.5 * k, s * 2, 0.5 * k);
    g.restore();
  }
  const blot = (ctx: CanvasRenderingContext2D, s: Spot, rgb: string) => {
    ctx.save(); ctx.translate(px(s.x), pz(s.z)); ctx.scale(s.rx * k, s.rz * k);
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, `rgba(${rgb},${s.a})`); gr.addColorStop(0.55, `rgba(${rgb},${s.a * 0.65})`); gr.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 7); ctx.fill(); ctx.restore();
  };
  o.shadows.forEach((s) => blot(g, s, '28,18,10'));
  o.lamps.forEach((s) => blot(g, s, '255,246,222'));
  // quadriculado de luz que a grade laranja joga no chão
  const lattice = (ctx: CanvasRenderingContext2D, gd: Grid, alpha: number, mode: GlobalCompositeOperation, scale = 1) => {
    ctx.save(); ctx.translate(px(gd.x), pz(gd.z)); ctx.rotate(-gd.ang); ctx.globalCompositeOperation = mode;
    ctx.filter = `blur(${5 * scale}px)`;
    const big = gd.big ?? 1;
    for (let row = 0; row < 4; row++) {
      const depth = -(0.14 + row * 0.26 * big) * k, w = (0.11 + row * 0.022) * big * k, h = 0.19 * big * k;
      ctx.fillStyle = `rgba(255,118,10,${alpha * (1 - row * 0.19)})`;
      for (let col = -3; col < 3; col++) ctx.fillRect((col + 0.12) * w * 1.3, depth - h, w, h);
    }
    ctx.restore();
  };
  o.grids.forEach((gd) => lattice(g, gd, 0.1, 'source-over'));

  const [e, q] = canvas(256, 256);
  q.fillStyle = '#000'; q.fillRect(0, 0, 256, 256);
  q.scale(0.25, 0.25);
  q.globalCompositeOperation = 'lighter';
  o.lamps.forEach((s) => blot(q, { ...s, a: 0.55, rx: s.rx * 1.15, rz: s.rz * 1.15 }, '255,205,140'));
  o.grids.forEach((gd) => lattice(q, gd, 0.7, 'lighter', 0.4));
  return { map: tex(c), glow: tex(e) };
}
