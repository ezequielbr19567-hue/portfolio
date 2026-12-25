import type { Reality } from "./reality";
import { bell, createComposer, nightSeed, PENTATONIC, pluck, pulses, rootFor, type Point, type Voice } from "./soundBeds";

export const MASTER_GAIN = 0.16;
/** Fontes audíveis ao mesmo tempo, contando as camadas contínuas do ambiente. */
export const MAX_VOICES = 8;
/** Quanto sobra do ambiente enquanto um vídeo toca. */
export const DUCK_GAIN = 0.2;
/** O ambiente deixa sempre uma vaga para os acontecimentos. */
const BED_VOICES = MAX_VOICES - 1;
const FADE = 0.6;
const CROSSFADE = 1.6;

export type Effect =
  | "chirp" | "pop" | "whoosh" | "tinido" | "pirueta" | "asas" | "corta"
  | "solta" | "volta" | "pouso" | "suspiro" | "bocejo" | "viagem";

export type SoundEngine = {
  setEnabled(on: boolean): boolean;
  /** O navegador já liberou o áudio. */
  isRunning(): boolean;
  setReality(reality: Reality): void;
  laugh(): void;
  play(effect: Effect, amount?: number): void;
  /** Uma estrela acendeu: cada índice é uma nota. */
  star(index: number): void;
  duck(on: boolean): void;
  dispose(): void;
};

export type SoundOptions = { random?: () => number; today?: () => Date };

/** Intervalo mínimo entre dois iguais, em segundos: rajadas viram um som só, e o vaivém de quem lê (parar, pousar, cochilar) não vira tique. */
const GAPS: Partial<Record<Effect | "laugh", number>> = {
  chirp: 0.12, tinido: 0.5, pirueta: 0.8, asas: 2, corta: 1, solta: 0.4, volta: 0.4, pouso: 10, suspiro: 45, bocejo: 45, laugh: 0.6,
};

/** Sílabas com altura própria, num único oscilador: [começo, duração, de, até, volume]. */
function syllables(wave: OscillatorType, list: [number, number, number, number, number][], filter?: Voice["filter"]): Voice {
  return {
    wave, at: 0, filter,
    freq: list.flatMap(([start, length, from, to]): Point[] => [[start, from], [start + length, to]]),
    env: pulses(list.map(([start, length, , , level]) => [start, length, level])),
  };
}

const times = (count: number, run: (i: number) => [number, number, number, number, number]) => Array.from({ length: count }, (_, i) => run(i));

/** Quatro chilros do Zefim: sobe em dois, trinado, pergunta e desce-sobe. `k` afina de leve. */
const CHIRPS: ((k: number) => Voice)[] = [
  (k) => syllables("triangle", [[0, 0.16, 700 * k, 1500 * k, 0.3], [0.16, 0.16, 1100 * k, 1800 * k, 0.26]]),
  (k) => syllables("triangle", times(3, (i) => [i * 0.09, 0.08, (900 + i * 90) * k, (1350 + i * 120) * k, 0.28])),
  (k) => syllables("sine", [[0, 0.12, 820 * k, 1150 * k, 0.32], [0.14, 0.08, 1150 * k, 1150 * k, 0.22], [0.23, 0.18, 1200 * k, 2100 * k, 0.3]]),
  (k) => syllables("triangle", [[0, 0.13, 1600 * k, 900 * k, 0.3], [0.14, 0.2, 900 * k, 1500 * k, 0.28]]),
];

/** Quatro risadas do Risco: "haha", "hihi", "hoho" e o risinho corrido. */
const LAUGHS: ((k: number) => Voice)[] = [
  (k) => syllables("sawtooth", times(5, (i) => [i * 0.13, 0.1, (440 - i * 24) * k, (320 - i * 20) * k, 0.5]), { type: "bandpass", q: 2.5, frequency: 950 }),
  (k) => syllables("sawtooth", times(6, (i) => [i * 0.095, 0.07, (610 + (i % 3) * 45) * k, (540 + (i % 3) * 30) * k, 0.4]), { type: "bandpass", q: 3, frequency: 1700 }),
  (k) => syllables("sawtooth", times(3, (i) => [i * 0.24, 0.18, (300 - i * 25) * k, (215 - i * 20) * k, 0.5]), { type: "bandpass", q: 2, frequency: 620 }),
  (k) => syllables("sawtooth", times(8, (i) => [i * 0.072, 0.055, (i % 2 ? 560 : 470) * k - i * 9, (i % 2 ? 500 : 420) * k - i * 9, 0.38]), { type: "bandpass", q: 2.5, frequency: 1250 }),
];

const noise = (at: number, freq: Point[], env: Point[], type: BiquadFilterType, q: number): Voice => ({ wave: "noise", at, freq, env, filter: { type, q } });

/** Os demais acontecimentos. `amount` (0 a 1) é a força do voo. */
const EFFECTS: Record<Exclude<Effect, "chirp">, (k: number, amount: number) => Voice[]> = {
  pop: (k) => [{ wave: "sine", at: 0, freq: [[0, 420 * k], [0.09, 880 * k]], env: pluck(0.1, 0.3) }],
  whoosh: () => [noise(0, [[0, 300], [0.45, 2400]], [[0, 0], [0.2, 0.45], [0.55, 0]], "bandpass", 1.4)],
  // Os cacos voltam ao lugar.
  tinido: (k) => [0, 1, 2].map((i): Voice => ({ wave: "sine", at: i * 0.055, freq: [[0, [2093, 2637, 3136][i] * k]], env: pluck(0.5 - i * 0.08, 0.11, 0.004) })),
  pirueta: (k) => [
    { wave: "sine", at: 0, freq: [[0, 500 * k], [0.14, 1300 * k], [0.26, 700 * k], [0.4, 1600 * k], [0.52, 900 * k], [0.68, 2000 * k]], env: [[0, 0], [0.05, 0.18], [0.55, 0.14], [0.7, 0]] },
    noise(0, [[0, 500], [0.35, 1800], [0.7, 700]], [[0, 0], [0.25, 0.14], [0.7, 0]], "bandpass", 2),
  ],
  // Só em voo rápido: três batidas de asa, mais fortes quanto mais depressa.
  asas: (_, amount) => [noise(0, [[0, 520 + amount * 380]], pulses([0, 1, 2].map((i) => [i * 0.075, 0.065, 0.1 + amount * 0.18])), "lowpass", 0.8)],
  // Cabeçada no caco: a pancada surda e o vidro que soa depois.
  corta: (k) => [
    { wave: "sine", at: 0, freq: [[0, 240 * k], [0.12, 90 * k]], env: pluck(0.16, 0.42, 0.003) },
    noise(0, [[0, 1400]], pulses([[0, 0.04, 0.26]]), "bandpass", 1.1),
    { wave: "sine", at: 0.02, freq: [[0, 2349 * k]], env: pluck(0.42, 0.12, 0.004) },
  ],
  solta: () => [noise(0, [[0, 380], [0.4, 1700]], [[0, 0], [0.18, 0.24], [0.45, 0]], "bandpass", 1.8)],
  volta: () => [noise(0, [[0, 1600], [0.55, 420]], [[0, 0], [0.22, 0.2], [0.6, 0]], "bandpass", 1.8)],
  // Entre as áreas: o rasgo, o vento que sobe com a velocidade e o acorde da chegada. Dura o mesmo que a viagem.
  viagem: (k) => [
    noise(0, [[0, 260], [0.18, 1900], [0.42, 700]], [[0, 0], [0.08, 0.34], [0.42, 0]], "bandpass", 1.2),
    noise(0.25, [[0, 240], [1.4, 1500], [2.35, 380]], [[0, 0], [1.3, 0.4], [1.75, 0.3], [2.4, 0]], "bandpass", 1.1),
    { wave: "sine", at: 0.2, freq: [[0, 70], [1.4, 165], [2.3, 98]], env: [[0, 0], [1.2, 0.26], [2.3, 0]] },
    ...[0, 1, 2].map((i): Voice => ({ wave: "sine", at: 1.85 + i * 0.09, freq: [[0, [1047, 1319, 1568][i] * k]], env: pluck(0.9, 0.1, 0.006) })),
  ],
  // Duas patinhas no chão.
  pouso: (k) => [{ wave: "sine", at: 0, freq: [[0, 260 * k], [0.07, 150 * k], [0.11, 300 * k], [0.18, 170 * k]], env: pulses([[0, 0.09, 0.28], [0.11, 0.09, 0.2]]) }],
  suspiro: (k) => [{ wave: "sine", at: 0, freq: [[0, 620 * k], [0.8, 300 * k]], env: [[0, 0], [0.25, 0.09], [0.85, 0]] }],
  bocejo: (k) => [{ wave: "triangle", at: 0, freq: [[0, 420 * k], [0.28, 780 * k], [0.65, 360 * k]], env: [[0, 0], [0.12, 0.14], [0.4, 0.18], [0.7, 0]], filter: { type: "lowpass", q: 1, frequency: 1600 } }],
};

/** Camadas contínuas de cada realidade. Os graves são só apoio: alto-falante de celular quase não os toca. */
type Layer = { drone: [OscillatorType, number, number] } | { air: [number, number, number, number] };
const LAYERS: Record<Reality, Layer[]> = {
  // air: [centro do filtro, Q, volume, quanto o centro balança]
  ceu: [{ air: [480, 0.7, 0.3, 220] }],
  vazio: [{ air: [520, 0.7, 0.34, 210] }, { drone: ["sine", 55, 0.18] }, { drone: ["triangle", 82.4, 0.05] }],
};

/** Todo o som é sintetizado aqui: nenhum arquivo de áudio para baixar. */
export function createSoundEngine(createContext: () => AudioContext, options: SoundOptions = {}): SoundEngine {
  const random = options.random ?? Math.random;
  const today = options.today ?? (() => new Date());
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  /** Ambiente e estrelas passam por aqui, para abaixar juntos. */
  let ambient: GainNode | null = null;
  let hiss: AudioBuffer | null = null;
  let reality: Reality = "ceu";
  let enabled = false;
  let ducked = false;
  let layers = 0;
  let stopBed: (() => void) | null = null;
  const composers = new Map<string, ReturnType<typeof createComposer>>();
  /** [começo, fim] das vozes curtas marcadas, para contar quantas se sobrepõem. */
  let booked: [number, number][] = [];
  const last: Record<string, number> = {};
  let nextStar = 0;
  let lastEcho = -Infinity;
  const variant: Record<"chirp" | "laugh", number> = { chirp: -1, laugh: -1 };

  function makeNoise(audio: AudioContext) {
    const length = Math.floor(audio.sampleRate * 2);
    const buffer = audio.createBuffer(1, Math.max(1, length), audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function ramp(gain: GainNode, target: number, seconds = FADE) {
    const now = context!.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(target, now + seconds);
  }

  function noiseSource() {
    const source = context!.createBufferSource();
    source.buffer = hiss;
    source.loop = true;
    return source;
  }

  /** Há vaga entre `start` e `end` sem passar do limite de vozes? Se houver, reserva. */
  function book(start: number, end: number, limit: number) {
    const now = context!.currentTime;
    booked = booked.filter((voice) => voice[1] > now);
    const free = limit - layers;
    const moments = [start, ...booked.map((voice) => voice[0]).filter((t) => t > start && t < end)];
    if (moments.some((t) => booked.filter(([from, to]) => from <= t && to > t).length >= free)) return false;
    booked.push([start, end]);
    return true;
  }

  function voice(spec: Voice, to: AudioNode, start: number, limit = MAX_VOICES) {
    const audio = context!;
    const begin = start + spec.at;
    const end = begin + spec.env[spec.env.length - 1][0];
    if (!book(begin, end + 0.05, limit)) return;

    let source: AudioScheduledSourceNode;
    /** O que a automação de altura move: o oscilador, ou o filtro do ruído. */
    let pitch: AudioParam | undefined;
    if (spec.wave === "noise") source = noiseSource();
    else {
      const osc = audio.createOscillator();
      osc.type = spec.wave;
      pitch = osc.frequency;
      source = osc;
    }
    let tail: AudioNode = source;
    if (spec.filter) {
      const filter = audio.createBiquadFilter();
      filter.type = spec.filter.type;
      filter.Q.value = spec.filter.q;
      if (spec.filter.frequency) filter.frequency.value = spec.filter.frequency;
      else pitch = filter.frequency;
      tail.connect(filter);
      tail = filter;
    }
    spec.freq.forEach(([at, value], i) => {
      if (i === 0) pitch!.setValueAtTime(value, begin + at);
      else pitch!.exponentialRampToValueAtTime(value, begin + at);
    });
    const gain = audio.createGain();
    spec.env.forEach(([at, value], i) => {
      if (i === 0) gain.gain.setValueAtTime(value, begin + at);
      else gain.gain.linearRampToValueAtTime(value, begin + at);
    });
    tail.connect(gain);
    let out: AudioNode = gain;
    if (spec.pan && typeof audio.createStereoPanner === "function") {
      const panner = audio.createStereoPanner();
      panner.pan.value = spec.pan;
      gain.connect(panner);
      out = panner;
    }
    out.connect(to);
    source.start(begin);
    source.stop(end + 0.05);
  }

  /** Som de fundo da realidade: camadas contínuas e frases com pausas, sorteadas pela data. */
  function startBed(which: Reality) {
    const audio = context!;
    const gain = audio.createGain();
    gain.gain.value = 0;
    gain.connect(ambient!);
    ramp(gain, 1, CROSSFADE);
    const sources: AudioScheduledSourceNode[] = [];
    const add = (source: AudioScheduledSourceNode) => {
      source.start();
      sources.push(source);
    };

    for (const layer of LAYERS[which]) {
      const volume = audio.createGain();
      volume.connect(gain);
      if ("drone" in layer) {
        const [type, frequency, level] = layer.drone;
        const osc = audio.createOscillator();
        osc.type = type;
        osc.frequency.value = frequency;
        volume.gain.value = level;
        osc.connect(volume);
        add(osc);
      } else {
        const [frequency, q, level, depth] = layer.air;
        const source = noiseSource();
        const filter = audio.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = frequency;
        filter.Q.value = q;
        volume.gain.value = level;
        source.connect(filter);
        filter.connect(volume);
        // O vento sobe e desce devagar; este oscilador não se ouve, só move o filtro.
        const swell = audio.createOscillator();
        const amount = audio.createGain();
        swell.frequency.value = 0.09;
        amount.gain.value = depth;
        swell.connect(amount);
        amount.connect(filter.frequency);
        add(source);
        add(swell);
      }
    }
    layers = LAYERS[which].length;

    const seed = nightSeed(today());
    const key = `${which}:${seed}`;
    const compose = composers.get(key) ?? createComposer(which, seed);
    composers.set(key, compose);
    let phraseTimer: ReturnType<typeof setTimeout>;
    const phrase = (wait: number) => {
      phraseTimer = setTimeout(() => {
        const next = compose();
        const start = audio.currentTime + 0.05;
        next.voices.forEach((spec) => voice(spec, gain, start, BED_VOICES));
        phrase(next.length + next.pause);
      }, wait * 1000);
    };
    phrase(CROSSFADE);

    // No Vazio o Risco ri sozinho de vez em quando.
    let laughTimer: ReturnType<typeof setTimeout>;
    const later = () => {
      laughTimer = setTimeout(() => {
        laugh();
        later();
      }, 40000 + random() * 30000);
    };
    if (which === "vazio") later();

    return () => {
      clearTimeout(phraseTimer);
      clearTimeout(laughTimer);
      ramp(gain, 0, CROSSFADE);
      setTimeout(() => {
        sources.forEach((source) => source.stop());
        gain.disconnect();
      }, CROSSFADE * 1000 + 100);
    };
  }

  /** Passou tempo suficiente desde o último igual? */
  function due(name: Effect | "laugh") {
    const now = context!.currentTime;
    if (name in last && now - last[name] < (GAPS[name] ?? 0)) return false;
    last[name] = now;
    return true;
  }

  /** Sorteia uma das versões, nunca a que acabou de tocar. */
  function other(name: "chirp" | "laugh", count: number) {
    const before = variant[name];
    let next = Math.floor(random() * (before < 0 ? count : count - 1));
    if (before >= 0 && next >= before) next++;
    return (variant[name] = next);
  }

  const detune = () => 0.95 + random() * 0.1;

  function laugh() {
    if (!enabled || !context || !due("laugh")) return;
    voice(LAUGHS[other("laugh", LAUGHS.length)](detune()), master!, context.currentTime);
  }

  function play(effect: Effect, amount = 0.5) {
    if (!enabled || !context || !due(effect)) return;
    const now = context.currentTime;
    const specs = effect === "chirp"
      ? [CHIRPS[other("chirp", CHIRPS.length)](detune())]
      : EFFECTS[effect](detune(), Math.min(1, Math.max(0, amount)));
    specs.forEach((spec) => voice(spec, master!, now));
  }

  function star(index: number) {
    if (!enabled || !context) return;
    const now = context.currentTime;
    // Várias de uma vez tocam em fila, como um arpejo; a fila não passa de um segundo.
    const at = Math.max(now, nextStar);
    if (at - now > 1) return;
    nextStar = at + 0.14;
    const root = rootFor(nightSeed(today()));
    const step = Math.abs(Math.trunc(index)) % 10;
    const note = root * PENTATONIC[step % 5] * (step < 5 ? 2 : 4);
    bell(note, 0, 0.09, ((step % 5) - 2) / 3, 0.9).forEach((spec) => voice(spec, ambient!, at));
    // Às vezes o Risco devolve o som, como um eco de vidro.
    if (random() < 0.2 && now - lastEcho > 6) {
      lastEcho = now;
      [0, 0.22].forEach((delay, i) =>
        voice({ wave: "triangle", at: 0.5 + delay, freq: [[0, note * 1.5], [0.4, note * 1.47]], env: pluck(0.45, 0.05 - i * 0.025), pan: i ? 0.7 : -0.7 }, ambient!, at));
    }
  }

  return {
    setEnabled(on) {
      if (on) {
        if (!context) {
          try {
            context = createContext();
            master = context.createGain();
            master.gain.value = 0;
            master.connect(context.destination);
            ambient = context.createGain();
            ambient.gain.value = ducked ? DUCK_GAIN : 1;
            ambient.connect(master);
            hiss = makeNoise(context);
          } catch {
            context = null;
            return false;
          }
        }
        void context.resume();
        ramp(master!, MASTER_GAIN);
        if (!enabled) stopBed = startBed(reality);
        enabled = true;
      } else if (context && enabled) {
        enabled = false;
        ramp(master!, 0);
        stopBed?.();
        stopBed = null;
      }
      return enabled;
    },
    isRunning: () => context?.state === "running",
    setReality(next) {
      if (next === reality) return;
      reality = next;
      if (enabled) {
        stopBed?.();
        stopBed = startBed(next);
      }
    },
    laugh,
    play,
    star,
    duck(on) {
      if (on === ducked) return;
      ducked = on;
      if (context) ramp(ambient!, on ? DUCK_GAIN : 1, 0.4);
    },
    dispose() {
      enabled = false;
      stopBed?.();
      stopBed = null;
      void context?.close();
      context = null;
      booked = [];
    },
  };
}
