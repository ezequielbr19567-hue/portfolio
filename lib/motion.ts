/** Sem movimento: escolha "off", ou o sistema pede redução e a pessoa não escolheu "on". */
export function stillFrom(attr: string | undefined, reduce: boolean) {
  return attr === "off" || (attr !== "on" && reduce);
}

const REDUCE = "(prefers-reduced-motion: reduce)";

export function isStill() {
  return stillFrom(document.documentElement.dataset.motion, window.matchMedia(REDUCE).matches);
}

/** Avisa quando a preferência muda (botão ou sistema); devolve a função que desliga. */
export function watchMotion(run: () => void) {
  const attr = new MutationObserver(run);
  attr.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  const media = window.matchMedia(REDUCE);
  media.addEventListener("change", run);
  return () => {
    attr.disconnect();
    media.removeEventListener("change", run);
  };
}
