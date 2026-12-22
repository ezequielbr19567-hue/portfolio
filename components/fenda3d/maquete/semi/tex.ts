import * as THREE from 'three';

export type Rand = () => number;

export function rng(seed: number): Rand {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** ruído de valor 2D, determinístico (0..1) */
export function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), tx = x - ix, ty = y - iy;
  const h = (a: number, b: number) => {
    let n = Math.imul(a, 374761393) ^ Math.imul(b, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  return (h(ix, iy) * (1 - sx) + h(ix + 1, iy) * sx) * (1 - sy) + (h(ix, iy + 1) * (1 - sx) + h(ix + 1, iy + 1) * sx) * sy;
}

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}

export function tex(c: HTMLCanvasElement, repeat = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const shade = (v: number) => `rgb(${v},${v},${v})`;

function speckle(g: CanvasRenderingContext2D, rand: Rand, n: number, size: number, amp: number): void {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rand() < 0.5 ? `rgba(60,40,20,${rand() * amp})` : `rgba(255,252,240,${rand() * amp})`;
    g.fillRect(rand() * 128, rand() * 128, size * (0.5 + rand()), size * (0.5 + rand()));
  }
}

/** reboco / tinta: grão suave */
export function paintTex(rand: Rand): THREE.CanvasTexture {
  const [c, g] = canvas(128, 128);
  g.fillStyle = shade(240); g.fillRect(0, 0, 128, 128);
  speckle(g, rand, 700, 4, 0.14);
  return tex(c);
}

/** telhas em fileiras, com a borda de baixo sombreada */
export function roofTex(rand: Rand): THREE.CanvasTexture {
  const [c, g] = canvas(128, 128);
  g.fillStyle = shade(226); g.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 4; r++) for (let k = -1; k < 6; k++) {
    const x = k * 25.6 + (r % 2) * 12.8, y = r * 32, v = 214 + Math.floor(rand() * 41);
    g.fillStyle = shade(v); g.beginPath();
    g.moveTo(x, y); g.lineTo(x + 25.6, y); g.lineTo(x + 25.6, y + 22); g.quadraticCurveTo(x + 12.8, y + 36, x, y + 22); g.fill();
    g.strokeStyle = 'rgba(40,16,8,.55)'; g.lineWidth = 3; g.stroke();
  }
  return tex(c);
}

/** tábuas */
export function woodTex(rand: Rand): THREE.CanvasTexture {
  const [c, g] = canvas(128, 128);
  for (let k = 0; k < 4; k++) {
    g.fillStyle = shade(212 + Math.floor(rand() * 40)); g.fillRect(k * 32, 0, 32, 128);
    g.fillStyle = 'rgba(50,24,8,.55)'; g.fillRect(k * 32, 0, 3, 128);
    g.fillRect(k * 32, Math.floor(rand() * 120), 32, 2);
  }
  speckle(g, rand, 300, 3, 0.2);
  return tex(c);
}

/** blocos de pedra */
export function stoneTex(rand: Rand): THREE.CanvasTexture {
  const [c, g] = canvas(128, 128);
  g.fillStyle = shade(166); g.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 4; r++) for (let x = -(r % 2) * 20; x < 128;) {
    const w = 30 + Math.floor(rand() * 18);
    g.fillStyle = shade(212 + Math.floor(rand() * 42));
    g.beginPath(); g.roundRect(x + 2, r * 32 + 2, w - 3, 29, 6); g.fill();
    x += w;
  }
  speckle(g, rand, 400, 3, 0.2);
  return tex(c);
}

/** riscos claros sobre a água (multiplica a cor) */
export function waterTex(rand: Rand): THREE.CanvasTexture {
  const [c, g] = canvas(128, 128);
  g.fillStyle = shade(222); g.fillRect(0, 0, 128, 128);
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = rand() * 128, y = rand() * 128, w = 8 + rand() * 18;
    g.strokeStyle = rand() < 0.6 ? 'rgba(255,255,255,.8)' : 'rgba(30,80,110,.22)';
    g.lineWidth = 1.5 + rand() * 2;
    for (const dx of [-128, 0, 128]) { g.beginPath(); g.moveTo(x + dx, y); g.quadraticCurveTo(x + dx + w / 2, y - 3, x + dx + w, y); g.stroke(); }
  }
  return tex(c);
}

/** fios verticais da cachoeira */
export function fallTex(rand: Rand): THREE.CanvasTexture {
  const [c, g] = canvas(64, 128);
  g.fillStyle = '#9fdcec'; g.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 46; i++) {
    const x = rand() * 64, y = rand() * 128, h = 18 + rand() * 40;
    g.fillStyle = `rgba(255,255,255,${0.45 + rand() * 0.5})`;
    for (const dy of [-128, 0]) g.fillRect(x, y + dy, 2 + rand() * 3, h);
  }
  return tex(c);
}

export function radialTex(inner: string, outer: string): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return tex(c, false);
}
