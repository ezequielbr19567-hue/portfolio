import { useEffect, useState } from "react";
import { writeCookie } from "./cookie";
import { parseReality, type Reality } from "./reality";

type StartViewTransition = (update: () => void) => { finished: Promise<void> };
let latest = 0;

/** Troca a realidade da página inteira. `also` roda junto, dentro da mesma transição. */
export function applyReality(next: Reality, also?: () => void) {
  const html = document.documentElement;
  if (html.dataset.reality === next) {
    also?.();
    return;
  }
  const swap = () => {
    also?.();
    html.dataset.reality = next;
    writeCookie("reality", next);
    window.dispatchEvent(new CustomEvent("fenda:reality", { detail: next }));
  };
  const still = html.dataset.motion === "off" || (html.dataset.motion !== "on" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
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

/** Realidade atual, sincronizada com o atributo do <html>. */
export function useReality(initial: Reality) {
  const [reality, setReality] = useState(initial);
  useEffect(() => {
    const read = () => setReality(parseReality(document.documentElement.dataset.reality));
    read();
    window.addEventListener("fenda:reality", read);
    return () => window.removeEventListener("fenda:reality", read);
  }, []);
  return [reality, setReality] as const;
}
