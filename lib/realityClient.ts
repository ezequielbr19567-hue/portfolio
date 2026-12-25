import { emit, EVENTS } from "./events";
import { isStill } from "./motion";
import { realityFor, type Reality } from "./reality";

type StartViewTransition = (update: () => void) => { finished: Promise<void> };
let latest = 0;

/** A realidade que vale agora: a da área aberta e, na pessoal, a da hora. */
const current = () => realityFor(new Date().getHours(), document.documentElement.dataset.area === "jogos" ? "jogos" : "pessoal");

/** Troca a realidade da página inteira; `quiet` troca sem o rasgo, para quem está passando de uma área a outra. */
function applyReality(next: Reality, quiet = false) {
  const html = document.documentElement;
  if (html.dataset.reality === next) return;
  const swap = () => {
    html.dataset.reality = next;
    emit(EVENTS.reality, next);
  };
  const still = isStill();
  const start = (document as unknown as { startViewTransition?: StartViewTransition }).startViewTransition;
  if (quiet || still || !start) {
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
  const check = () => {
    if (document.hidden || document.activeElement?.matches(TYPING)) return;
    applyReality(current());
  };
  // A hora pode ter virado entre o script da página e a montagem.
  check();
  const timer = window.setInterval(check, CHECK_EVERY);
  document.addEventListener("visibilitychange", check);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
  };
}

/** A página é dos jogos enquanto estiver montada; ao sair, volta a valer a hora. */
export function enterGames() {
  const html = document.documentElement;
  html.dataset.area = "jogos";
  applyReality(current(), true);
  return () => {
    delete html.dataset.area;
    applyReality(current(), true);
  };
}
