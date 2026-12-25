/** Lugar de um caco na órbita: `x` e `y` vão de -1 a 1, do centro à borda. */
export type Spot = {
  x: number;
  y: number;
  /** 0 no fundo, 1 na frente. */
  depth: number;
  scale: number;
  /** Ordem de pintura: negativo passa atrás do centro, positivo na frente. Nunca se repete. */
  layer: number;
};

/** A órbita é vista um pouco de cima e torta, como um anel de planeta. */
const TILT = -0.16;

export function orbitAt(index: number, count: number, turn: number): Spot {
  const angle = turn + (index / count) * Math.PI * 2;
  const across = Math.cos(angle), toward = Math.sin(angle), depth = (toward + 1) / 2;
  const place = Math.round(toward * 40);
  return {
    x: across * 0.98,
    y: Math.max(-1, Math.min(1, toward * 0.8 + across * TILT)),
    depth,
    scale: 0.56 + depth * 0.46,
    layer: (toward < 0 ? place - 1 : place + 1) * 10 + (toward < 0 ? -index : index),
  };
}
