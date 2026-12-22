import { readCookie, writeCookie } from "./cookie";
import { EVENTS, listen, type FlightState } from "./events";
import { parseReality } from "./reality";
import { createSoundEngine, type SoundEngine } from "./sound";

/** Um único motor por aba. Desligado na primeira visita; depois vale a escolha guardada. */
export const SOUND_EVENT = "fenda:sound";
const SOUND_COOKIE = "sound";
/** Abaixo disto o voo não bate asa audível. */
const FAST = 0.45;
/** Só boceja quem dormiu mais que isto, em ms. */
const NAP = 10_000;
let engine: SoundEngine | null = null;
let on = false;
/** Vídeos do site tocando agora. */
const playing = new Set<Element>();
let sweep: ReturnType<typeof setInterval> | undefined;

/** Ligado agora, ou ligado numa visita anterior e à espera do primeiro gesto. */
export const isSoundOn = () => on || readCookie(SOUND_COOKIE) === "on";

/** Chame a partir de um clique: os navegadores só liberam áudio depois de um gesto. */
export function setSound(next: boolean) {
  engine ??= createSoundEngine(() => new AudioContext());
  if (next) {
    engine.setReality(parseReality(document.documentElement.dataset.reality));
    engine.duck(playing.size > 0);
  }
  on = engine.setEnabled(next);
  writeCookie(SOUND_COOKIE, on ? "on" : "off");
  window.dispatchEvent(new CustomEvent(SOUND_EVENT));
  return on;
}

/** Abaixa o ambiente enquanto houver vídeo; um vídeo retirado da página não avisa, então conferimos. */
function refresh() {
  playing.forEach((element) => {
    if (!element.isConnected) playing.delete(element);
  });
  engine?.duck(playing.size > 0);
  if (!playing.size) {
    clearInterval(sweep);
    sweep = undefined;
  } else {
    sweep ??= setInterval(refresh, 1000);
  }
}

/** Liga o som aos acontecimentos da página; devolve a função que desliga a escuta. */
export function listenForSounds() {
  // Quem já ligou o som: ele volta no primeiro clique, toque ou tecla.
  const resume = (event: Event) => {
    if (readCookie(SOUND_COOKIE) !== "on" || (on && engine?.isRunning())) return;
    // O botão de som decide sozinho, e Esc não libera áudio no navegador.
    if ((event.target as Element | null)?.closest?.("[data-sound-toggle]")) return;
    if ((event as KeyboardEvent).key === "Escape") return;
    setSound(true);
  };
  const pop = (event: Event) => {
    if ((event.target as Element | null)?.closest?.(".btn, .pin, .switch button, .toggle")) engine?.play("pop");
  };
  const visibility = () => {
    if (on) engine?.setEnabled(!document.hidden);
  };
  const media = (event: Event) => {
    const video = event.target as HTMLMediaElement;
    if (video.tagName !== "VIDEO") return;
    if (video.paused || video.ended || video.muted) playing.delete(video);
    else playing.add(video);
    refresh();
  };
  // Player de fora (YouTube e afins) não avisa que tocou: contamos o clique dentro dele.
  let looking: ReturnType<typeof setTimeout> | undefined;
  const blur = () => {
    looking = setTimeout(() => {
      const frame = document.activeElement;
      if (frame?.tagName === "IFRAME" && frame.closest(".videoPlayer")) {
        playing.add(frame);
        refresh();
      }
    }, 0);
  };
  const focus = () => {
    playing.forEach((element) => {
      if (element.tagName === "IFRAME") playing.delete(element);
    });
    refresh();
  };

  const events: [EventTarget, string, EventListener, boolean?][] = [
    [document, "click", resume, true],
    [document, "pointerup", resume, true],
    [document, "touchend", resume, true],
    [document, "keydown", resume, true],
    [document, "click", pop],
    [document, "visibilitychange", visibility],
    // Eventos de mídia não sobem: só a captura os enxerga.
    [document, "play", media, true],
    [document, "pause", media, true],
    [document, "ended", media, true],
    [document, "emptied", media, true],
    [document, "volumechange", media, true],
    [window, "blur", blur],
    [window, "focus", focus],
    [window, "fenda:zefim", () => engine?.play("chirp")],
    [window, "fenda:risco", () => engine?.laugh()],
  ];
  events.forEach(([target, name, handler, capture]) => target.addEventListener(name, handler, capture));

  let flight: FlightState = "home", asleepAt = 0;
  const stops = [
    listen(EVENTS.reality, () => {
      if (!on) return;
      engine?.setReality(parseReality(document.documentElement.dataset.reality));
      engine?.play("whoosh");
    }),
    listen(EVENTS.voo, ({ state }) => {
      const before = flight;
      flight = state;
      if (state === before) return;
      const now = performance.now();
      if (state === "sleep") asleepAt = now;
      if (before === "sleep" && now - asleepAt > NAP) engine?.play("bocejo");
      // Na borda do celular ele alterna entre solto e visita: isso não é decolar.
      else if (state === "loose" && (before === "home" || before === "return")) engine?.play("solta");
      else if (state === "return") engine?.play("volta");
      else if (state === "perch" || state === "home") engine?.play("pouso");
      else if (state === "sleep") engine?.play("suspiro");
    }),
    listen(EVENTS.pirueta, () => engine?.play("pirueta")),
    listen(EVENTS.rapido, ({ speed }) => {
      if (speed > FAST) engine?.play("asas", speed);
    }),
    listen(EVENTS.corta, () => engine?.play("corta")),
    listen(EVENTS.tinido, () => engine?.play("tinido")),
    listen(EVENTS.risada, () => engine?.laugh()),
    listen(EVENTS.estrela, ({ index }) => engine?.star(index)),
  ];

  return () => {
    events.forEach(([target, name, handler, capture]) => target.removeEventListener(name, handler, capture));
    stops.forEach((stop) => stop());
    clearTimeout(looking);
    playing.clear();
    refresh();
  };
}
