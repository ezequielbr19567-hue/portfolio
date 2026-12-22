import type { Reality } from "./reality";

/** [segundos, valor] */
export type Point = [number, number];

/** Uma voz: um oscilador ou um ruído filtrado, com a automação de altura e volume. */
export type Voice = {
  wave: OscillatorType | "noise";
  /** Começo, em segundos, dentro da frase ou do efeito. */
  at: number;
  /** Altura do oscilador; no ruído, a frequência do filtro. */
  freq: Point[];
  /** Volume: começa e termina em zero, e o último ponto marca o fim. */
  env: Point[];
  filter?: { type: BiquadFilterType; q: number; frequency?: number };
  pan?: number;
};

export type Phrase = { timbre: string; voices: Voice[]; length: number; pause: number };

type Random = () => number;

/** Sorteio repetível (mulberry32): a mesma semente dá a mesma noite. */
export function seeded(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** O dia em que a noite começou: de madrugada ainda é a noite de ontem. */
export function nightSeed(date: Date) {
  const day = new Date(date);
  if (day.getHours() < 6) day.setDate(day.getDate() - 1);
  return day.getFullYear() * 10000 + (day.getMonth() + 1) * 100 + day.getDate();
}

const between = (random: Random, min: number, max: number) => min + random() * (max - min);
const whole = (random: Random, min: number, max: number) => Math.floor(between(random, min, max + 1));

/** Escala pentatônica: qualquer sorteio soa bem junto. */
export const PENTATONIC = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2];
const ROOTS = [440, 493.88, 523.25, 587.33];
export const rootFor = (seed: number) => ROOTS[Math.floor(seeded(seed)() * ROOTS.length)];

/** Envelope de pulsos iguais ou irregulares: [começo, duração, volume]. */
export function pulses(list: [number, number, number][]): Point[] {
  return list.flatMap(([start, length, level]): Point[] => [[start, 0], [start + length * 0.3, level], [start + length, 0]]);
}

/** Sobe depressa e cai devagar, como algo que foi tocado. */
export function pluck(length: number, level: number, attack = 0.008): Point[] {
  return [[0, 0], [attack, level], [attack + (length - attack) * 0.3, level * 0.35], [length, 0]];
}

/** Caco de vidro que soa: a nota e um parcial desafinado, mais curto. */
export function bell(frequency: number, at: number, level: number, pan = 0, length = 1.2): Voice[] {
  return [
    { wave: "sine", at, freq: [[0, frequency]], env: pluck(length, level), pan },
    { wave: "sine", at, freq: [[0, Math.min(8000, frequency * 2.76)]], env: pluck(length * 0.45, level * 0.28), pan },
  ];
}

/** O que cada noite (ou dia) tem de seu. */
type Mood = { root: number; cricket: number; owl: number; air: number };
type Maker = (random: Random, mood: Mood) => Voice[];

function bells(random: Random, mood: Mood): Voice[] {
  const count = whole(random, 2, 4);
  const voices: Voice[] = [];
  let at = 0;
  for (let i = 0; i < count; i++) {
    voices.push(...bell(mood.root * PENTATONIC[whole(random, 0, 5)], at, between(random, 0.09, 0.15), between(random, -0.7, 0.7)));
    at += between(random, 0.6, 0.9);
  }
  return voices;
}

function gust(random: Random, low: number, high: number, level: number): Voice[] {
  const length = between(random, 2.6, 4.2);
  return [{
    wave: "noise", at: 0, filter: { type: "bandpass", q: 1.6 },
    freq: [[0, low], [length * 0.55, high], [length, low * 0.85]],
    env: [[0, 0], [length * 0.45, level], [length * 0.7, level * 0.6], [length, 0]],
    pan: between(random, -0.5, 0.5),
  }];
}

const MAKERS: Record<Reality, Record<string, Maker>> = {
  vazio: {
    grilo: (random, mood) => {
      const chirps = whole(random, 2, 4);
      const list: [number, number, number][] = [];
      for (let c = 0; c < chirps; c++) for (let i = 0; i < 3; i++) list.push([c * 0.44 + i * 0.036, 0.024, 0.11]);
      return [{ wave: "sine", at: 0, freq: [[0, mood.cricket]], env: pulses(list), pan: between(random, -0.8, 0.8) }];
    },
    sino: bells,
    vento: (random, mood) => gust(random, mood.air, mood.air * 2.2, 0.22),
    // Estalo de madeira: pulsos secos que se apressam, como um galho cedendo.
    madeira: (random) => {
      const list: [number, number, number][] = [];
      let at = 0;
      const count = whole(random, 5, 8);
      for (let i = 0; i < count; i++) {
        const gap = 0.14 - i * 0.012 + random() * 0.02;
        list.push([at, Math.min(gap, 0.035), between(random, 0.15, 0.3)]);
        at += gap;
      }
      const pitch = between(random, 90, 120);
      return [{ wave: "sawtooth", at: 0, freq: [[0, pitch], [at, pitch * 1.25]], env: pulses(list),
        filter: { type: "bandpass", q: 5, frequency: between(random, 600, 900) }, pan: between(random, -0.8, 0.8) }];
    },
    // "Huu... hu-huu", longe.
    coruja: (random, mood) => {
      const f = mood.owl;
      return [{
        wave: "sine", at: 0, pan: between(random, -0.6, 0.6),
        freq: [[0, f], [0.4, f * 0.94], [0.85, f * 0.98], [1.02, f * 0.96], [1.12, f], [1.7, f * 0.9]],
        env: [[0, 0], [0.1, 0.18], [0.3, 0.15], [0.45, 0], [0.85, 0], [0.9, 0.13], [1.02, 0], [1.12, 0], [1.22, 0.18], [1.5, 0.13], [1.75, 0]],
      }];
    },
  },
  ceu: {
    passaro: (random) => {
      const count = whole(random, 2, 5);
      const base = between(random, 2200, 3400);
      const list: [number, number, number][] = [];
      const freq: Point[] = [];
      let start = 0;
      for (let i = 0; i < count; i++, start += between(random, 0.13, 0.18)) {
        const from = base * between(random, 0.9, 1.15);
        freq.push([start, from], [start + 0.09, from * (random() < 0.7 ? 1.35 : 0.75)]);
        list.push([start, 0.1, between(random, 0.05, 0.09)]);
      }
      return [{ wave: "sine", at: 0, freq, env: pulses(list), pan: between(random, -0.8, 0.8) }];
    },
    rajada: (random, mood) => gust(random, mood.air * 1.6, mood.air * 3.8, 0.26),
    sino: bells,
    folhas: (random) => {
      const list: [number, number, number][] = [];
      let at = 0;
      const count = whole(random, 8, 14);
      for (let i = 0; i < count; i++) {
        list.push([at, 0.04, between(random, 0.03, 0.12)]);
        at += between(random, 0.04, 0.12);
      }
      return [{ wave: "noise", at: 0, freq: [[0, between(random, 3000, 4500)]], env: pulses(list),
        filter: { type: "highpass", q: 0.7 }, pan: between(random, -0.6, 0.6) }];
    },
    gota: (random, mood) => {
      const count = whole(random, 1, 3);
      return Array.from({ length: count }, (_, i): Voice => {
        const pitch = mood.root * PENTATONIC[whole(random, 0, 5)];
        return { wave: "sine", at: i * between(random, 0.3, 0.5), freq: [[0, pitch], [0.09, pitch * 2.1]],
          env: pluck(0.16, 0.1), pan: between(random, -0.6, 0.6) };
      });
    },
  },
  planta: {
    // Traços de lápis no papel.
    lapis: (random) => {
      const list: [number, number, number][] = [];
      let at = 0;
      const count = whole(random, 3, 6);
      for (let i = 0; i < count; i++) {
        const length = between(random, 0.11, 0.24);
        list.push([at, length, between(random, 0.08, 0.14)]);
        at += length + between(random, 0.03, 0.1);
      }
      return [{ wave: "noise", at: 0, freq: [[0, between(random, 2600, 3600)], [at, between(random, 2600, 3600)]],
        env: pulses(list), filter: { type: "bandpass", q: 1.4 }, pan: between(random, -0.4, 0.4) }];
    },
    // A régua desliza e encosta.
    regua: (random) => {
      const slide = between(random, 0.3, 0.55);
      return [
        { wave: "noise", at: 0, freq: [[0, 1400], [slide, 2600]], env: [[0, 0], [slide * 0.6, 0.07], [slide, 0]], filter: { type: "bandpass", q: 2.5 } },
        { wave: "triangle", at: slide + 0.04, freq: [[0, 950], [0.05, 700]], env: pluck(0.07, 0.16, 0.004) },
      ];
    },
    carimbo: (random) => [
      { wave: "sine", at: 0, freq: [[0, between(random, 190, 230)], [0.13, 90]], env: pluck(0.16, 0.32) },
      { wave: "noise", at: 0, freq: [[0, between(random, 1200, 1800)]], env: pluck(0.07, 0.18, 0.004), filter: { type: "bandpass", q: 1 } },
    ],
    papel: (random) => {
      const length = between(random, 0.4, 0.8);
      return [{ wave: "noise", at: 0, freq: [[0, 1500], [length, between(random, 4000, 5500)]],
        env: [[0, 0], [length * 0.4, 0.09], [length * 0.55, 0.03], [length * 0.75, 0.07], [length, 0]],
        filter: { type: "highpass", q: 0.6 }, pan: between(random, -0.5, 0.5) }];
    },
    compasso: (random) => {
      const count = whole(random, 2, 3);
      return Array.from({ length: count }, (_, i): Voice => ({
        wave: "sine", at: i * 0.22, freq: [[0, random() < 0.5 ? 1760 : 2093]], env: pluck(0.07, 0.07, 0.004),
      }));
    },
  },
};

export const TIMBRES: Record<Reality, string[]> = {
  ceu: Object.keys(MAKERS.ceu),
  vazio: Object.keys(MAKERS.vazio),
  planta: Object.keys(MAKERS.planta),
};

/** Peso de cada passagem, na ordem de TIMBRES: depois do timbre da linha vem o da coluna. Nunca ele mesmo. */
export const TRANSITIONS: Record<Reality, number[][]> = {
  ceu: [
    // passaro, rajada, sino, folhas, gota
    [0, 4, 2, 3, 2],
    [4, 0, 2, 4, 1],
    [5, 3, 0, 2, 1],
    [5, 2, 2, 0, 2],
    [5, 3, 2, 2, 0],
  ],
  vazio: [
    // grilo, sino, vento, madeira, coruja
    [0, 5, 4, 2, 0.8],
    [6, 0, 3, 1, 0.6],
    [5, 4, 0, 3, 0.8],
    [6, 2, 4, 0, 0.6],
    [6, 3, 3, 1, 0],
  ],
  planta: [
    // lapis, regua, carimbo, papel, compasso
    [0, 4, 2, 3, 2],
    [6, 0, 1, 1, 3],
    [4, 1, 0, 5, 1],
    [6, 2, 2, 0, 1],
    [6, 3, 1, 2, 0],
  ],
};

const PAUSES: Record<Reality, Point> = { ceu: [1.6, 5], vazio: [1.8, 5.5], planta: [1.2, 3.8] };
/** A coruja só volta depois de tantas frases. */
const OWL_EVERY = 12;

/** Sorteia as frases de um dia ou de uma noite, uma por chamada. */
export function createComposer(reality: Reality, seed: number): () => Phrase {
  const random = seeded(seed * 3 + ["ceu", "vazio", "planta"].indexOf(reality));
  const mood: Mood = {
    root: rootFor(seed),
    cricket: between(random, 3800, 4800),
    owl: between(random, 340, 430),
    air: between(random, 300, 440),
  };
  const names = TIMBRES[reality];
  let current = whole(random, 0, names.length - 2);
  let sinceOwl = OWL_EVERY / 2;
  return () => {
    const owl = names.indexOf("coruja");
    const weights = TRANSITIONS[reality][current].map((w, i) => (i === owl && sinceOwl < OWL_EVERY ? 0 : w));
    let left = random() * weights.reduce((sum, w) => sum + w, 0);
    const found = weights.findIndex((w) => (left -= w) < 0);
    current = found < 0 ? (current + 1) % names.length : found;
    sinceOwl = current === owl ? 1 : sinceOwl + 1;
    const timbre = names[current];
    const voices = MAKERS[reality][timbre](random, mood);
    const length = Math.max(...voices.map((v) => v.at + v.env[v.env.length - 1][0]));
    return { timbre, voices, length, pause: between(random, ...PAUSES[reality]) };
  };
}
