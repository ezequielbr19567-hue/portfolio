import type { Steps } from "./maquete/passos";

type Built = { dispose(): void };
type Task<T> = { key: string; urgent: boolean; stopped: boolean; done: Promise<T | null> };

/** Tempo de trabalho seguido, em ms: com alguém esperando e adiantando serviço. */
const RUSH = 8;
const CALM = 4;

const breathe = () => new Promise<void>((next) => setTimeout(next));
/** Espera a página ficar ociosa; sem suporte (Safari), só dá uma folga. */
const idle = () =>
  new Promise<void>((next) => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(() => next(), { timeout: 400 });
    else setTimeout(next, 60);
  });

/**
 * Monta maquetes aos poucos, entre um quadro e outro, e guarda as últimas prontas.
 * Uma de cada vez: um pedido novo interrompe a que ainda estava sendo montada.
 */
export function createWorkshop<T extends Built, Job>(options: {
  key(job: Job): string;
  build(job: Job): Steps<T>;
  /** Texturas e materiais na placa de vídeo; roda antes de alguém ver a maquete. */
  prepare(model: T, rest: () => Promise<void>): Promise<void>;
  keep?: number;
}) {
  const ready = new Map<string, T>();
  const keep = options.keep ?? 4;
  let current: Task<T> | null = null;
  let shown = "";
  let closed = false;

  function store(key: string, model: T): T {
    const twin = ready.get(key);
    if (twin && twin !== model) {
      model.dispose();
      model = twin;
    }
    ready.delete(key);
    ready.set(key, model);
    for (const [old, value] of ready) {
      if (ready.size <= keep) break;
      if (old === shown || old === key) continue;
      ready.delete(old);
      value.dispose();
    }
    return model;
  }

  async function run(task: Task<T>, job: Job): Promise<T | null> {
    const rest = () => (task.urgent ? breathe() : idle());
    await rest();
    const steps = options.build(job);
    for (;;) {
      if (task.stopped || closed) return null;
      const until = performance.now() + (task.urgent ? RUSH : CALM);
      do {
        const step = steps.next();
        if (!step.done) continue;
        try {
          await options.prepare(step.value, rest);
        } catch (error) {
          step.value.dispose();
          throw error;
        }
        if (closed) {
          step.value.dispose();
          return null;
        }
        return store(task.key, step.value);
      } while (performance.now() < until);
      await rest();
    }
  }

  function begin(key: string, job: Job, urgent: boolean): Task<T> {
    if (current) current.stopped = true;
    const task: Task<T> = { key, urgent, stopped: false, done: Promise.resolve(null) };
    task.done = run(task, job).finally(() => {
      if (current === task) current = null;
    });
    current = task;
    return task;
  }

  return {
    /** A maquete pedida; null quando outro pedido passou na frente. */
    async get(job: Job): Promise<T | null> {
      const key = options.key(job);
      shown = key;
      const old = ready.get(key);
      if (old) {
        if (current) current.stopped = true;
        return store(key, old);
      }
      const task = current?.key === key && !current.stopped ? current : begin(key, job, true);
      task.urgent = true;
      const model = await task.done;
      return shown === key ? model : null;
    },
    /** Adianta uma maquete que ainda ninguém pediu. */
    warm(job: Job) {
      const key = options.key(job);
      if (closed || current || ready.has(key)) return;
      begin(key, job, false).done.catch(() => {});
    },
    /** Resolve quando nada mais usa a placa de vídeo. */
    async dispose() {
      closed = true;
      await current?.done.catch(() => {});
      ready.forEach((model) => model.dispose());
      ready.clear();
    },
  };
}
