import type { Reality } from "./reality";

export const MASTER_GAIN = 0.16;
const FADE = 0.6;

export type Effect = "chirp" | "pop" | "whoosh";
export type SoundEngine = {
  setEnabled(on: boolean): boolean;
  setReality(reality: Reality): void;
  laugh(): void;
  play(effect: Effect): void;
  dispose(): void;
};

/** Repete `run` em intervalos sorteados; devolve a função que para. */
function every(min: number, max: number, run: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const next = () => {
    timer = setTimeout(() => {
      run();
      next();
    }, min + Math.random() * (max - min));
  };
  next();
  return () => clearTimeout(timer);
}

/** Todo o som é sintetizado aqui: nenhum arquivo de áudio para baixar. */
export function createSoundEngine(createContext: () => AudioContext): SoundEngine {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  let reality: Reality = "ceu";
  let enabled = false;
  let stopBed: (() => void) | null = null;

  function makeNoise(audio: AudioContext) {
    const length = Math.floor(audio.sampleRate * 2);
    const buffer = audio.createBuffer(1, Math.max(1, length), audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function ramp(gain: GainNode, target: number) {
    const now = context!.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(target, now + FADE);
  }

  /** Uma nota curta que sobe de volume e desaparece. */
  function note(to: AudioNode, type: OscillatorType, from: number, until: number, start: number, duration: number, level: number) {
    const osc = context!.createOscillator();
    const gain = context!.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(until, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(to);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  /** Som de fundo de cada realidade: vento com sinos, zumbido grave ou bancada de projeto. */
  function startBed(which: Reality) {
    const audio = context!;
    const gain = audio.createGain();
    gain.gain.value = 0;
    gain.connect(master!);
    ramp(gain, 1);
    const sources: AudioScheduledSourceNode[] = [];
    const timers: (() => void)[] = [];
    const drone = (type: OscillatorType, frequency: number, level: number) => {
      const osc = audio.createOscillator();
      const volume = audio.createGain();
      osc.type = type;
      osc.frequency.value = frequency;
      volume.gain.value = level;
      osc.connect(volume);
      volume.connect(gain);
      osc.start();
      sources.push(osc);
    };

    if (which === "ceu") {
      const wind = audio.createBufferSource();
      wind.buffer = noise;
      wind.loop = true;
      const filter = audio.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 480;
      filter.Q.value = 0.7;
      const volume = audio.createGain();
      volume.gain.value = 0.35;
      wind.connect(filter);
      filter.connect(volume);
      volume.connect(gain);
      const swell = audio.createOscillator();
      const depth = audio.createGain();
      swell.frequency.value = 0.09;
      depth.gain.value = 220;
      swell.connect(depth);
      depth.connect(filter.frequency);
      wind.start();
      swell.start();
      sources.push(wind, swell);
      const bells = [523.25, 587.33, 659.25, 783.99, 880];
      timers.push(every(3500, 8000, () => {
        const pitch = bells[Math.floor(Math.random() * bells.length)];
        note(gain, "sine", pitch, pitch, audio.currentTime, 1.6, 0.14);
      }));
    } else if (which === "vazio") {
      drone("sine", 55, 0.5);
      drone("sine", 55.7, 0.4);
      drone("triangle", 82.4, 0.12);
      timers.push(every(25000, 40000, laugh));
    } else {
      drone("sine", 110, 0.14);
      timers.push(every(700, 1500, () => {
        const pitch = Math.random() < 0.5 ? 1760 : 2093;
        note(gain, "sine", pitch, pitch, audio.currentTime, 0.06, 0.09);
      }));
    }

    return () => {
      timers.forEach((stop) => stop());
      ramp(gain, 0);
      setTimeout(() => {
        sources.forEach((source) => source.stop());
        gain.disconnect();
      }, FADE * 1000 + 100);
    };
  }

  /** Risada de desenho animado: cinco sílabas que descem. */
  function laugh() {
    if (!enabled || !context) return;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 950;
    filter.Q.value = 2.5;
    filter.connect(master!);
    for (let i = 0; i < 5; i++) {
      note(filter, "sawtooth", 440 - i * 24, 320 - i * 20, context.currentTime + i * 0.13, 0.1, 0.55);
    }
  }

  function play(effect: Effect) {
    if (!enabled || !context) return;
    const now = context.currentTime;
    if (effect === "pop") {
      note(master!, "sine", 420, 880, now, 0.09, 0.4);
    } else if (effect === "chirp") {
      note(master!, "triangle", 700, 1500, now, 0.18, 0.35);
      note(master!, "triangle", 1100, 1800, now + 0.16, 0.16, 0.3);
    } else {
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = noise;
      filter.type = "bandpass";
      filter.Q.value = 1.4;
      filter.frequency.setValueAtTime(300, now);
      filter.frequency.exponentialRampToValueAtTime(2400, now + 0.45);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.5, now + 0.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master!);
      source.start(now);
      source.stop(now + 0.6);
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
            noise = makeNoise(context);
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
    dispose() {
      enabled = false;
      stopBed?.();
      stopBed = null;
      void context?.close();
      context = null;
    },
  };
}
