const GESTURES = ["pointermove", "pointerdown", "touchstart", "touchmove", "wheel", "scroll", "keydown"] as const;

/** Avisa depois de `ms` sem nenhum gesto e de novo no gesto que acorda; devolve a função que desliga. */
export function watchIdle(ms: number, onIdle: () => void, onWake: () => void): () => void {
  let idle = false;
  let timer: ReturnType<typeof setTimeout>;
  const wait = () => {
    timer = setTimeout(() => {
      idle = true;
      onIdle();
    }, ms);
  };
  const gesture = () => {
    clearTimeout(timer);
    wait();
    if (!idle) return;
    idle = false;
    onWake();
  };
  // Em captura: a rolagem de uma caixa interna também conta.
  const options = { passive: true, capture: true };
  GESTURES.forEach((name) => window.addEventListener(name, gesture, options));
  wait();
  return () => {
    clearTimeout(timer);
    GESTURES.forEach((name) => window.removeEventListener(name, gesture, options));
  };
}
