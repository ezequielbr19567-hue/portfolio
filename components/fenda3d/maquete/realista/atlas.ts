import * as THREE from 'three';
import type { Steps } from '../passos';
import { clamp, rng } from './ruido';

/** atlas 8x8 de fachadas, telhados e materiais; a cor de vértice tinge */
export const CELL = {
  win: 0, winB: 1, wall: 2, door: 3, shop: 4, arch: 5, bWin: 6, bWinB: 7, brick: 8, bDoor: 9, tWin: 10, tWinB: 11, timber: 12, tDoor: 13,
  stone: 14, slit: 15, gate: 16, arcade: 17, clay: 18, slate: 19, plank: 20, barn: 21, dark: 22, plain: 23, lamp: 24, seats: 25, cobble: 26,
  thatch: 27, sail: 28, clock: 29, iron: 30, awning: 31, crop: 32, rust: 33, tWinS: 34,
} as const;
export type Cell = keyof typeof CELL;

type G = CanvasRenderingContext2D;
export function canvas(w: number, h: number): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}
const S = 128;

export function* buildAtlas(seed: number): Steps<{ map: THREE.CanvasTexture; glow: THREE.CanvasTexture }> {
  const r = rng(seed + 404), [c, g] = canvas(1024, 1024), [e, k] = canvas(512, 512);
  g.fillStyle = '#b9b4aa'; g.fillRect(0, 0, 1024, 1024); k.fillStyle = '#000'; k.fillRect(0, 0, 512, 512);
  const cell = (n: Cell, fn: () => void) => { const i = CELL[n], x = (i % 8) * S, y = (i >> 3) * S; g.save(); g.beginPath(); g.rect(x, y, S, S); g.clip(); g.translate(x, y); k.save(); k.translate(x / 2, y / 2); k.scale(0.5, 0.5); fn(); g.restore(); k.restore(); };
  const box = (s: string, x: number, y: number, w: number, h: number) => { g.fillStyle = s; g.fillRect(x, y, w, h); };
  const lit = (x: number, y: number, w: number, h: number, s = '#ffc878') => { k.fillStyle = s; k.fillRect(x, y, w, h); };
  const v = (n: number, a = 1) => { const q = Math.round(clamp(n, 0, 255)); return `rgba(${q},${q},${q},${a})`; };
  const plaster = () => { box('#e9e5dc', 0, 0, S, S); for (let i = 0; i < 130; i++) box(v(r() < 0.5 ? 150 : 255, 0.09), r() * S, r() * S, 4 + r() * 26, 2 + r() * 12); const h = g.createLinearGradient(0, 0, 0, S); h.addColorStop(0, 'rgba(60,50,40,.22)'); h.addColorStop(0.14, 'rgba(0,0,0,0)'); h.addColorStop(0.86, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(70,60,45,.2)'); g.fillStyle = h; g.fillRect(0, 0, S, S); };
  const bricks = (w: number, h: number, tone: () => string, gap = '#8d8272') => { box(gap, 0, 0, S, S); for (let y = 0, q = 0; y < S; y += h, q++) for (let x = q % 2 ? -w / 2 : 0; x < S; x += w) box(tone(), x + 1, y + 1, w - 2, h - 2); };
  const brick = () => bricks(18, 8, () => { const t = r() * 34; return `rgb(${168 + t},${104 + t * 0.8},${82 + t * 0.7})`; });
  const stone = () => bricks(26, 16, () => v(158 + r() * 46), '#77736b');
  const window = (on: boolean, x = 38, y = 26, w = 52, h = 70, shut = true) => {
    if (shut) { const q = ['#5f7a6a', '#5b6b7d', '#7c5a44'][Math.floor(r() * 3)]; box(q, x - 23, y, 18, h); box(q, x + w + 5, y, 18, h); g.fillStyle = 'rgba(0,0,0,.22)'; for (let i = 4; i < h; i += 6) { g.fillRect(x - 21, y + i, 14, 2); g.fillRect(x + w + 7, y + i, 14, 2); } }
    box('#f4f0e6', x - 5, y - 5, w + 10, h + 10); const q = g.createLinearGradient(x, y, x + w, y + h); q.addColorStop(0, '#8fa9b8'); q.addColorStop(0.4, '#3d5261'); q.addColorStop(1, '#1f2c36'); g.fillStyle = q; g.fillRect(x, y, w, h);
    box('#efe9dc', x + w / 2 - 2, y, 4, h); box('#efe9dc', x, y + h * 0.45, w, 4); box('#bdb5a5', x - 8, y + h + 5, w + 16, 6); box('rgba(0,0,0,.25)', x - 8, y + h + 11, w + 16, 4);
    if (on) { lit(x, y, w, h); k.fillStyle = '#2a1708'; k.fillRect(x + w / 2 - 2, y, 4, h); k.fillRect(x, y + h * 0.45, w, 4); }
  };
  const door = (s: string, x = 38, w = 52) => { box('#d8d0c0', x - 7, 22, w + 14, 106); box(s, x, 29, w, 99); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.strokeRect(x + 7, 38, w - 14, 34); g.strokeRect(x + 7, 80, w - 14, 38); box('#c9a75a', x + w - 11, 76, 5, 5); };
  const beams = () => { box('#e6dcc6', 0, 0, S, S); for (let i = 0; i < 60; i++) box(v(120, 0.07), r() * S, r() * S, 24, 8); const b = '#5a4130'; box(b, 0, 0, S, 11); box(b, 0, 117, S, 11); box(b, 0, 0, 9, S); box(b, 119, 0, 9, S); };
  yield; cell('win', () => { plaster(); window(true); }); cell('winB', () => { plaster(); window(false); }); cell('wall', plaster);
  yield; cell('door', () => { plaster(); door('#5d4331'); });
  yield; cell('shop', () => { plaster(); box('#4a3a2c', 6, 36, 116, 92); const q = g.createLinearGradient(0, 40, 0, 110); q.addColorStop(0, '#c9b184'); q.addColorStop(1, '#4c4436'); g.fillStyle = q; g.fillRect(12, 42, 104, 66); for (let i = 0; i < 9; i++) box(['#a8513f', '#d0a04c', '#5f7b52', '#cfc6b2'][i % 4], 16 + i * 11, 84 - (i % 3) * 6, 9, 22); box('#4a3a2c', 62, 42, 5, 66); lit(12, 42, 104, 60, '#ffd08a'); });
  yield; cell('arch', () => { plaster(); g.fillStyle = '#f2ede2'; g.beginPath(); g.moveTo(34, 122); g.lineTo(34, 48); g.arc(64, 48, 30, Math.PI, 0); g.lineTo(94, 122); g.fill(); g.fillStyle = '#33485a'; g.beginPath(); g.moveTo(41, 116); g.lineTo(41, 48); g.arc(64, 48, 23, Math.PI, 0); g.lineTo(87, 116); g.fill(); box('#e8e0d0', 62, 25, 4, 91); box('#e8e0d0', 41, 66, 46, 4); k.fillStyle = '#ffc070'; k.beginPath(); k.moveTo(41, 116); k.lineTo(41, 48); k.arc(64, 48, 23, Math.PI, 0); k.lineTo(87, 116); k.fill(); });
  yield; cell('bWin', () => { brick(); window(true, 36, 26, 56, 72, false); }); cell('bWinB', () => { brick(); window(false, 36, 26, 56, 72, false); }); cell('brick', brick); cell('bDoor', () => { brick(); door('#39503f'); });
  yield; cell('tWin', () => { beams(); window(true, 34, 30, 60, 56, false); }); cell('tWinB', () => { beams(); window(false, 34, 30, 60, 56, false); });
  yield; cell('timber', () => { beams(); g.strokeStyle = '#5a4130'; g.lineWidth = 9; g.beginPath(); g.moveTo(4, 124); g.lineTo(124, 4); g.stroke(); }); cell('tDoor', () => { beams(); door('#4a3426'); });
  yield; cell('stone', stone); cell('slit', () => { stone(); box('#6c675f', 53, 34, 22, 60); box('#15161a', 58, 38, 12, 52); lit(58, 38, 12, 52, '#ff9d4a'); });
  yield; cell('gate', () => { stone(); g.fillStyle = '#5c564d'; g.beginPath(); g.moveTo(14, 128); g.lineTo(14, 62); g.arc(64, 62, 50, Math.PI, 0); g.lineTo(114, 128); g.fill(); g.fillStyle = '#2c2019'; g.beginPath(); g.moveTo(24, 128); g.lineTo(24, 62); g.arc(64, 62, 40, Math.PI, 0); g.lineTo(104, 128); g.fill(); g.strokeStyle = '#6b5a44'; g.lineWidth = 3; for (let i = 34; i < 104; i += 12) { g.beginPath(); g.moveTo(i, 128); g.lineTo(i, 34); g.stroke(); } k.fillStyle = '#7a3a12'; k.fillRect(28, 66, 72, 62); });
  yield; cell('arcade', () => { box('#cbbd9f', 0, 0, S, S); for (let i = 0; i < 70; i++) box(v(r() < 0.6 ? 90 : 240, 0.09), r() * S, r() * S, 20, 9); box('#e2d6ba', 0, 0, S, 13); box('rgba(60,45,30,.45)', 0, 13, S, 4); box('#b7a888', 0, 118, S, 10); g.fillStyle = '#2b231c'; g.beginPath(); g.moveTo(30, 118); g.lineTo(30, 62); g.arc(64, 62, 34, Math.PI, 0); g.lineTo(98, 118); g.fill(); g.strokeStyle = '#e4d8bd'; g.lineWidth = 6; g.beginPath(); g.moveTo(27, 118); g.lineTo(27, 62); g.arc(64, 62, 37, Math.PI, 0); g.lineTo(101, 118); g.stroke(); box('#dccfb2', 3, 17, 13, 101); box('rgba(60,45,30,.35)', 16, 17, 3, 101); k.fillStyle = '#c86a20'; k.beginPath(); k.moveTo(34, 118); k.lineTo(34, 62); k.arc(64, 62, 30, Math.PI, 0); k.lineTo(94, 118); k.fill(); });
  const tiles = (w: number, h: number, tone: () => string) => { for (let y = 0, q = 0; y < S; y += h, q++) for (let x = q % 2 ? -w / 2 : 0; x < S; x += w) { box(tone(), x, y, w, h); box('rgba(0,0,0,.34)', x, y + h - 2.4, w, 2.4); box('rgba(0,0,0,.2)', x, y, 1.6, h); box('rgba(255,255,255,.13)', x + 2, y, w - 4, 2); } };
  yield; cell('clay', () => tiles(11, 11, () => { const t = (r() - 0.5) * 52; return `rgb(${182 + t},${98 + t * 0.7},${66 + t * 0.55})`; })); cell('slate', () => tiles(13, 10, () => { const t = (r() - 0.5) * 44; return `rgb(${104 + t},${113 + t},${126 + t})`; }));
  yield; cell('plank', () => { for (let y = 0; y < S; y += 16) { const t = r() * 34; box(`rgb(${150 + t},${120 + t},${90 + t})`, 0, y, S, 16); box('rgba(0,0,0,.35)', 0, y + 14, S, 2); for (let i = 0; i < 5; i++) box('rgba(60,40,20,.16)', r() * S, y + r() * 12, 30 + r() * 40, 1.5); } });
  yield; cell('barn', () => { box('#8e3d30', 0, 0, S, S); for (let x = 0; x < S; x += 12) { box(v(r() * 60, 0.16), x, 0, 12, S); box('rgba(0,0,0,.3)', x, 0, 2, S); } g.strokeStyle = '#ece4d3'; g.lineWidth = 7; g.strokeRect(10, 16, 108, 116); g.beginPath(); g.moveTo(10, 16); g.lineTo(118, 128); g.moveTo(118, 16); g.lineTo(10, 128); g.stroke(); });
  yield; cell('dark', () => box('#14120f', 0, 0, S, S)); cell('plain', () => { box('#f4f2ee', 0, 0, S, S); for (let i = 0; i < 40; i++) box(v(190, 0.1), r() * S, r() * S, 30, 8); }); cell('lamp', () => { box('#ffe9bd', 0, 0, S, S); lit(0, 0, S, S, '#ffe0a0'); });
  yield; cell('seats', () => { for (let y = 0; y < S; y += 21.4) { box('#d6c8aa', 0, y, S, 12); box('#8d7f66', 0, y + 12, S, 9.4); } for (let i = 0; i < 70; i++) box(['#8c4a3e', '#44566e', '#d8cdb6', '#6d6a42', '#3c3a3a'][Math.floor(r() * 5)], r() * S, Math.floor(r() * 6) * 21.4 + 2, 5, 10); });
  yield; cell('cobble', () => bricks(12, 9, () => v(140 + r() * 60), '#6b675f')); cell('thatch', () => { box('#a98e58', 0, 0, S, S); for (let i = 0; i < 500; i++) box(r() < 0.5 ? 'rgba(90,66,30,.3)' : 'rgba(225,200,140,.3)', r() * S, r() * S, 2, 14); });
  yield; cell('sail', () => { box('#ece4d0', 0, 0, S, S); for (let x = 0; x < S; x += 21) box('rgba(120,100,70,.25)', x, 0, 2, S); for (let i = 0; i < 20; i++) box('rgba(130,110,80,.09)', r() * S, r() * S, 40, 30); });
  yield; cell('clock', () => { stone(); g.fillStyle = '#f5efdf'; g.beginPath(); g.arc(64, 64, 44, 0, 7); g.fill(); g.strokeStyle = '#4a3b2a'; g.lineWidth = 7; g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 30); g.moveTo(64, 64); g.lineTo(88, 76); g.stroke(); k.fillStyle = '#ffdf9a'; k.beginPath(); k.arc(64, 64, 41, 0, 7); k.fill(); });
  yield; cell('iron', () => { box('#6f757b', 0, 0, S, S); for (let x = 0; x < S; x += 16) { box('rgba(0,0,0,.3)', x, 0, 3, S); box('rgba(255,255,255,.12)', x + 3, 0, 3, S); } }); cell('awning', () => { for (let x = 0; x < S; x += 32) { box('#efe8d8', x, 0, 16, S); box('#a4503f', x + 16, 0, 16, S); } });
  yield; cell('crop', () => { box('#7d8f3f', 0, 0, S, S); for (let i = 0; i < 500; i++) box(r() < 0.5 ? 'rgba(60,84,30,.5)' : 'rgba(190,190,90,.4)', r() * S, r() * S, 4, 9); }); cell('rust', () => { box('#8a5a41', 0, 0, S, S); for (let i = 0; i < 120; i++) box(r() < 0.5 ? 'rgba(60,34,22,.3)' : 'rgba(190,130,90,.22)', r() * S, r() * S, 16, 8); });
  yield; cell('tWinS', () => { beams(); window(true, 34, 30, 60, 56, true); });
  const make = (q: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  return { map: make(c), glow: make(e) };
}

/** copa: aglomerado de folhas com recorte; pinho: saia de galhos */
export function leafTextures(seed: number): { leaf: THREE.CanvasTexture; pine: THREE.CanvasTexture } {
  const r = rng(seed + 31), [a, g] = canvas(128, 128), [b, p] = canvas(256, 128);
  for (let i = 0; i < 230; i++) { const t = r() * 6.28, q = Math.sqrt(r()) * 52, l = 105 + r() * 130; g.fillStyle = `rgb(${l * 0.93},${l},${l * 0.72})`; g.save(); g.translate(64 + Math.cos(t) * q, 64 + Math.sin(t) * q); g.rotate(r() * 6.28); g.beginPath(); g.ellipse(0, 0, 7.5, 4, 0, 0, 7); g.fill(); g.restore(); }
  for (let i = 0; i < 300; i++) { const x = r() * 256, y = r() * 92, l = 90 + y * 0.75 + r() * 70, w = 7 + r() * 7, h = 22 + r() * 20; p.fillStyle = `rgb(${l * 0.86},${l},${l * 0.84})`; for (const o of [-256, 0, 256]) { p.beginPath(); p.moveTo(x + o - w / 2, y - 6); p.lineTo(x + o + w / 2, y - 6); p.lineTo(x + o + (r() - 0.5) * 6, y + h); p.fill(); } }
  p.fillStyle = 'rgb(96,112,92)'; p.globalCompositeOperation = 'destination-over'; p.fillRect(0, 0, 256, 84);
  const make = (q: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const pine = make(b); pine.wrapS = THREE.RepeatWrapping;
  return { leaf: make(a), pine };
}

export function softDot(): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64), q = g.createRadialGradient(32, 32, 1, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
export function cloudTexture(seed: number): THREE.CanvasTexture {
  const r = rng(seed + 8), [c, g] = canvas(256, 128);
  for (let i = 0; i < 60; i++) { const x = 45 + r() * 166, y = 46 + r() * 36, s = 12 + r() * 30 * (1 - Math.abs(x - 128) / 130), q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, 'rgba(255,255,255,.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
