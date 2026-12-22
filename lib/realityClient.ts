import { emit, EVENTS } from "./events";
import { isStill } from "./motion";
import { nextTurn, realityForHour, type Reality } from "./reality";

type StartViewTransition = (update: () => void) => { finished: Promise<void> };
let latest = 0;

/** Troca a realidade da página inteira. */
function applyReality(next: Reality) {
  const html = document.documentElement;
  if (html.dataset.reality === next) return;
  const swap = () => {
    html.dataset.reality = next;
    emit(EVENTS.reality, next);
  };
  const still = isStill();
  const start = (document as unknown as { startViewTransition?: StartViewTransition }).startViewTransition;
  if (still || !start) {
    swap();
    return;
  }
  const mine = ++latest;
  html.dataset.switching = "";
  start.call(document, swap).finished.finally(() => {
    if (mine === latest) delete html.dataset.switching;
  });
}

const CHECK_EVERY = 15_000;
export const TYPING = "textarea, select, [contenteditable], input:not([type=radio], [type=checkbox], [type=range], [type=button], [type=submit])";

/** Anoitece ou amanhece com a página aberta. Espera a aba voltar à vista e a pessoa sair do campo de texto. */
export function watchClock() {
  let turn = nextTurn(new Date()).getTime();
  const check = () => {
    const now = new Date();
    if (now.getTime() < turn || document.hidden || document.activeElement?.matches(TYPING)) return;
    turn = nextTurn(now).getTime();
    applyReality(realityForHour(now.getHours()));
  };
  const timer = window.setInterval(check, CHECK_EVERY);
  document.addEventListener("visibilitychange", check);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
  };
}
