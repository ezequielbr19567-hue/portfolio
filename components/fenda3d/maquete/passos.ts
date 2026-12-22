/** Montagem em etapas: cada `yield` é um ponto em que o navegador pode responder ao toque. */
export type Steps<T> = Generator<void, T, void>;

/** Roda todas as etapas de uma vez. */
export function finish<T>(steps: Steps<T>): T {
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}
