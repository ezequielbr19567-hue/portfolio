import { useEffect, useState } from "react";
import { readCookie, writeCookie } from "./cookie";
import { emit, EVENTS, listen } from "./events";
import { isStill } from "./motion";
import { nextTurn, parsePick, parseReality, PICK_COOKIE, pickValue, realityForHour, type Reality } from "./reality";

type StartViewTransition = (update: () => void) => { finished: Promise<void> };
let latest = 0;

/** Troca a realidade da página inteira. A escolha da pessoa ("manual") vale até a próxima virada, às 6h ou às 19h. */
export function applyReality(next: Reality, origin: "manual" | "auto" = "manual") {
  if (origin === "manual") {
    const now = new Date();
    const until = nextTurn(now).getTime();
    writeCookie(PICK_COOKIE, pickValue(next, until), Math.ceil((until - now.getTime()) / 1000));
  }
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
    // Uma escolha feita em outra aba depois da virada continua valendo.
    applyReality(parsePick(readCookie(PICK_COOKIE), now.getTime()) ?? realityForHour(now.getHours()), "auto");
  };
  const timer = window.setInterval(check, CHECK_EVERY);
  document.addEventListener("visibilitychange", check);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
  };
}

/** Realidade atual, sincronizada com o atributo do <html>. */
export function useReality(initial: Reality) {
  const [reality, setReality] = useState(initial);
  useEffect(() => {
    const read = () => setReality(parseReality(document.documentElement.dataset.reality));
    read();
    return listen(EVENTS.reality, read);
  }, []);
  return [reality, setReality] as const;
}
