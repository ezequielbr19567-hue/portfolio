import { Kit, type BrickOpts } from './kit';

export type Face = 's' | 'n' | 'e' | 'w';
export type CasaOpts = {
  x: number; z: number; w: number; d: number; face: Face; h: number;
  wall: number; roof: number; door?: number; chimney?: boolean; awning?: number;
};

/** Casa fechada, com porta, janelas e telhado em degraus. w e d são a pegada no mundo. */
export function casa(k: Kit, o: CasaOpts): void {
  const turned = o.face === 'e' || o.face === 'w';
  const lw = turned ? o.d : o.w, ld = turned ? o.w : o.d, h = o.h;
  // local: u ao longo da fachada, v para a frente (v = ld é a porta)
  const put = (u: number, y: number, v: number, du: number, dy: number, dv: number, hex: number, opts: BrickOpts = {}): void => {
    if (o.face === 's') k.brick(o.x + u, y, o.z + v, du, dy, dv, hex, opts);
    else if (o.face === 'n') k.brick(o.x + lw - u - du, y, o.z + ld - v - dv, du, dy, dv, hex, opts);
    else if (o.face === 'e') k.brick(o.x + v, y, o.z + lw - u - du, dv, dy, du, hex, opts);
    else k.brick(o.x + ld - v - dv, y, o.z + u, dv, dy, du, hex, opts);
  };
  const FRAME = 0xf4ead8, DARK = 0x2e2320;
  put(0, 0, 0, lw, h, ld, o.wall, { studs: false });
  put(-0.15, 0, -0.15, lw + 0.3, 0.5, ld + 0.3, 0x8d8a96, { studs: false });
  const floors = Math.max(1, Math.floor(h / 4));
  const du = Math.floor(lw / 2) - 1;
  put(du - 0.2, 0, ld, 2.4, 3.5, 0.15, FRAME, { studs: false });
  put(du, 0, ld + 0.1, 2, 3.3, 0.15, o.door ?? 0x6b4126, { studs: false });
  put(du + 1.45, 1.5, ld + 0.2, 0.3, 0.3, 0.12, 0xffc21f, { studs: false });
  const pane = (u: number, y: number, side: 'f' | 'b'): void => {
    const v = side === 'f' ? ld : -0.15, out = side === 'f' ? 0.1 : -0.08;
    put(u - 0.2, y - 0.2, v, 1.8, 1.8, 0.15, DARK, { studs: false });
    put(u, y, v + out, 1.4, 1.4, 0.15, 0xffd36a, { glow: 'win' });
  };
  for (let f = 0; f < floors; f++) {
    const y = f * 4 + 1.4;
    const us = f === 0 ? [0.6, lw - 2] : lw >= 8 ? [0.6, lw / 2 - 0.7, lw - 2] : [0.6, lw - 2];
    for (const u of us) { if (f === 0 && u + 1.4 > du - 0.3 && u < du + 2.3) continue; pane(u, y, 'f'); }
    for (const u of [0.8, lw - 2.2]) pane(u, y, 'b');
    for (const u of [-0.15, lw]) {
      put(u, y - 0.2, ld / 2 - 0.9, 0.15, 1.8, 1.8, DARK, { studs: false });
      put(u < 0 ? u - 0.08 : u + 0.08, y, ld / 2 - 0.7, 0.15, 1.4, 1.4, 0xffd36a, { glow: 'win' });
    }
    if (f > 0) put(-0.15, f * 4 - 0.15, -0.15, lw + 0.3, 0.35, ld + 0.3, FRAME, { studs: false });
  }
  if (o.awning !== undefined) {
    for (let i = 0; i < lw; i++) put(i, 3.6, ld, 1, 0.5, 1.4, i % 2 ? 0xfdf3e0 : o.awning, { studs: false });
  }
  let top = h;
  for (let i = 0; ld + 2 - i * 2 > 0; i++, top++) put(-1, h + i, -1 + i, lw + 2, 1, ld + 2 - i * 2, i % 2 ? shade(o.roof, 0.86) : o.roof);
  if (o.chimney) {
    put(lw - 2, h, 1, 1, top - h + 0.6, 1, 0x9f4a3a, { studs: false });
    put(lw - 2.15, h + (top - h) + 0.6, 0.85, 1.3, 0.35, 1.3, 0x26242a, { studs: false });
  }
}

function shade(hex: number, f: number): number {
  const r = Math.round(((hex >> 16) & 255) * f), g = Math.round(((hex >> 8) & 255) * f), b = Math.round((hex & 255) * f);
  return (r << 16) | (g << 8) | b;
}

/** Árvore pequena de vila: tronco e copa em três blocos. */
export function arvore(k: Kit, x: number, z: number, hex = 0x2f8a34): void {
  k.brick(x - 0.5, 0, z - 0.5, 1, 2.6, 1, 0x7b5236, { studs: false });
  k.brick(x - 2, 2.4, z - 2, 4, 2, 4, hex);
  k.brick(x - 1, 4.4, z - 1, 2, 1.4, 2, 0x3ba03c);
}
