import { clamp, smooth } from '../shared-criaturas';

/** Quanto o Risco está partido. Devagar os cacos só tremem; rápido eles se soltam; parou, voltam sozinhos. */
export function createShatter() {
  let input = 0, age = 0, apart = 0, speed = 0, armed = false;
  return {
    /** 0..1, a força da rolagem agora. Sem novas chamadas ela morre sozinha. */
    set(v: number) { input = Number.isFinite(v) ? clamp(v) : 0; age = 0; },
    step(dt: number) {
      const h = clamp(dt, 0, 0.1);
      age += h;
      if (age > 0.15) input *= Math.exp(-h * 7);
      const target = smooth(0.3, 0.9, input);
      // estoura depressa; volta numa mola, com um aperto miúdo no fim do encaixe
      if (target > 0.02 && target > apart) { apart += (target - apart) * (1 - Math.exp(-h * 14)); speed = 0; }
      else {
        for (let i = 0; i < 3; i++) { speed += ((target - apart) * 60 - speed * 11) * (h / 3); apart += speed * (h / 3); }
        apart = Math.max(-0.07, apart);
        if (target < 0.002 && Math.abs(apart) < 0.003 && Math.abs(speed) < 0.03) apart = speed = 0;
      }
      if (apart > 0.2) armed = true;
      const remounted = armed && target < 0.02 && apart < 0.02;
      if (remounted) armed = false;
      const jitter = clamp(input / 0.25) * (1 - clamp(apart * 2));
      return { apart, jitter: jitter < 0.01 ? 0 : jitter, remounted };
    },
  };
}
