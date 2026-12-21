import { parseReality } from "./reality";
import { createSoundEngine, type SoundEngine } from "./sound";

/** Um único motor por aba. Começa desligado a cada visita. */
export const SOUND_EVENT = "fenda:sound";
let engine: SoundEngine | null = null;
let on = false;

export const isSoundOn = () => on;

/** Chame a partir de um clique: os navegadores só liberam áudio depois de um gesto. */
export function setSound(next: boolean) {
  engine ??= createSoundEngine(() => new AudioContext());
  if (next) engine.setReality(parseReality(document.documentElement.dataset.reality));
  on = engine.setEnabled(next);
  window.dispatchEvent(new CustomEvent(SOUND_EVENT));
  return on;
}

/** Liga o som aos acontecimentos da página; devolve a função que desliga a escuta. */
export function listenForSounds() {
  const reality = () => {
    if (!on) return;
    engine?.setReality(parseReality(document.documentElement.dataset.reality));
    engine?.play("whoosh");
  };
  const laugh = () => engine?.laugh();
  const chirp = () => engine?.play("chirp");
  const pop = (event: Event) => {
    if ((event.target as Element | null)?.closest?.(".btn, .pin, .switch button, .toggle")) engine?.play("pop");
  };
  const visibility = () => {
    if (on) engine?.setEnabled(!document.hidden);
  };
  const events: [EventTarget, string, EventListener][] = [
    [window, "fenda:reality", reality],
    [window, "fenda:risco", laugh],
    [window, "fenda:zefim", chirp],
    [document, "click", pop],
    [document, "visibilitychange", visibility],
  ];
  events.forEach(([target, name, handler]) => target.addEventListener(name, handler));
  return () => events.forEach(([target, name, handler]) => target.removeEventListener(name, handler));
}
