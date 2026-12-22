"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Language } from "@/config/portfolio";
import { writeCookie } from "@/lib/cookie";
import { setSound } from "@/lib/soundClient";

/** A costura da fenda: um sorriso torto que atravessa a tela. */
const SEAM = "0,44 9,52 14,50 24,60 31,57 42,65 50,61 61,64 68,57 79,58 86,48 93,49 100,38";
/** Etapas reais: cada brasa acende quando uma delas termina. */
const STAGES = ["page", "fonts", "scene", "images"] as const;
type Stage = (typeof STAGES)[number];
const MIN = 1400;
/** Parada, fica mais tempo: dá para achar e usar "Ativar movimento". */
const MIN_STILL = 3000;
const MAX = 3400;

export default function Intro({ language, children }: { language: Language; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const limit = useRef(0);
  const [lit, setLit] = useState<Stage[]>([]);
  const [still, setStill] = useState(false);
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  const percent = Math.round((lit.length / STAGES.length) * 100);

  function close(withSound = false) {
    const html = document.documentElement;
    if (closing.current || !html.dataset.intro) return;
    // O CSS já a escondeu (aparelho lento): só limpa, sem tirar o foco de quem está navegando.
    if (root.current && getComputedStyle(root.current).visibility === "hidden") {
      delete html.dataset.intro;
      return;
    }
    closing.current = true;
    if (withSound && setSound(true)) window.dispatchEvent(new CustomEvent("fenda:risco"));
    const finish = () => {
      delete html.dataset.intro;
      document.getElementById("titulo")?.focus({ preventScroll: true });
    };
    if (html.dataset.intro === "still") finish();
    else {
      root.current?.classList.add("leaving");
      window.setTimeout(finish, 450);
    }
  }

  /** Fecha sozinha, menos enquanto alguém está escolhendo um botão pelo teclado. */
  function auto() {
    const focused = document.activeElement;
    if (focused && root.current?.contains(focused)) limit.current = window.setTimeout(auto, 500);
    else close();
  }

  /** Quem está com as animações do sistema desligadas vê a tela parada e pode ligar aqui. */
  function enableMotion() {
    const html = document.documentElement;
    html.dataset.motion = "on";
    html.dataset.intro = "play";
    writeCookie("motion", "on");
    setStill(false);
    window.clearTimeout(limit.current);
    limit.current = window.setTimeout(auto, MAX);
  }

  useEffect(() => {
    const html = document.documentElement;
    if (!html.dataset.intro) return;
    // Página muito lenta: o CSS já escondeu a abertura, então ela não volta.
    if (root.current && getComputedStyle(root.current).visibility === "hidden") {
      delete html.dataset.intro;
      return;
    }
    const least = html.dataset.intro === "still" ? MIN_STILL : MIN;
    setStill(html.dataset.intro === "still");
    root.current?.setAttribute("data-ready", "");
    const started = performance.now();
    const done = new Set<Stage>();
    let soon = 0;
    let gone = false;
    const light = (stage: Stage) => {
      if (gone) return;
      done.add(stage);
      setLit([...done]);
      if (done.size === STAGES.length && !soon) soon = window.setTimeout(auto, Math.max(350, least - (performance.now() - started)));
    };
    const scene = () => light("scene");
    const images = () => light("images");
    light("page");
    void document.fonts.ready.then(() => light("fonts"));
    if (html.dataset.scene) scene();
    else window.addEventListener("fenda:scene", scene);
    if (document.readyState === "complete") images();
    else window.addEventListener("load", images);
    limit.current = window.setTimeout(auto, MAX);

    const skip = () => close();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", skip, { passive: true });
    window.addEventListener("touchmove", skip, { passive: true });
    return () => {
      gone = true;
      window.clearTimeout(soon);
      window.clearTimeout(limit.current);
      window.removeEventListener("fenda:scene", scene);
      window.removeEventListener("load", images);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", skip);
      window.removeEventListener("touchmove", skip);
    };
  }, []);

  return (
    <div id="intro" ref={root} data-reality="vazio" role="region" aria-label={t("Abertura", "Opening")} onClick={() => close()}>
      <div className="intro-half intro-top" />
      <div className="intro-half intro-bottom" />
      <svg className="intro-crack" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}>
        <polyline className="crack-glow" points={SEAM} />
        <polyline className="crack-core" points={SEAM} />
      </svg>
      <div className="intro-stage">
        <p className="intro-name">{t("Portfólio de Ezequiel", "Ezequiel's portfolio")}</p>
        <div className="intro-flyer" aria-hidden="true">{children}</div>
        <div className="intro-embers" aria-hidden="true">
          {STAGES.map((stage, index) => <i key={stage} className={index < lit.length ? "lit" : ""} />)}
        </div>
        <p className="intro-count" aria-hidden="true">{percent}%</p>
        <p className="intro-info">{t("Zefim está acendendo as brasas…", "Zefim is lighting the embers…")}</p>
        <div className="intro-actions">
          <button type="button" className="btn btn-primary" onClick={(event) => { event.stopPropagation(); close(true); }}>
            {t("Entrar com som", "Enter with sound")}
          </button>
          {still && (
            <button type="button" className="btn" onClick={(event) => { event.stopPropagation(); enableMotion(); }}>
              {t("Ativar movimento", "Turn motion on")}
            </button>
          )}
          <button type="button" className="btn" onClick={(event) => { event.stopPropagation(); close(); }}>
            {t("Pular", "Skip")}
          </button>
        </div>
      </div>
    </div>
  );
}
