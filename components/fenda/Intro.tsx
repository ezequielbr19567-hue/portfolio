"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Language } from "@/config/portfolio";

/** A costura da fenda: um sorriso torto que atravessa a tela. */
const SEAM = "0,44 9,52 14,50 24,60 31,57 42,65 50,61 61,64 68,57 79,58 86,48 93,49 100,38";
/** Etapas reais: cada brasa acende quando uma delas termina. */
const STAGES = ["page", "fonts", "scene", "images"] as const;
type Stage = (typeof STAGES)[number];
const MIN = 1400;
const MAX = 3400;

export default function Intro({ language, children }: { language: Language; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const limit = useRef(0);
  const [lit, setLit] = useState<Stage[]>([]);
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  const percent = Math.round((lit.length / STAGES.length) * 100);

  /** Com a abertura à vista, o teclado e o leitor de tela só alcançam o que está nela. */
  function lock(on: boolean) {
    for (const other of root.current?.parentElement?.children ?? []) if (other !== root.current) other.toggleAttribute("inert", on);
  }

  function reveal() {
    delete document.documentElement.dataset.intro;
    lock(false);
  }

  function close() {
    const html = document.documentElement;
    if (closing.current || !html.dataset.intro) return;
    // O CSS já a escondeu (aparelho lento): só limpa, sem tirar o foco de quem está navegando.
    if (root.current && getComputedStyle(root.current).visibility === "hidden") {
      reveal();
      return;
    }
    closing.current = true;
    const finish = () => {
      reveal();
      document.getElementById("titulo")?.focus({ preventScroll: true });
    };
    root.current?.classList.add("leaving");
    window.setTimeout(finish, 450);
  }

  /** Fecha sozinha, menos enquanto o foco do teclado está no botão. */
  function auto() {
    const focused = document.activeElement;
    if (focused && root.current?.contains(focused)) limit.current = window.setTimeout(auto, 500);
    else close();
  }

  useEffect(() => {
    const html = document.documentElement;
    if (!html.dataset.intro) return;
    // Página muito lenta: o CSS já escondeu a abertura, então ela não volta.
    if (root.current && getComputedStyle(root.current).visibility === "hidden") {
      reveal();
      return;
    }
    root.current?.setAttribute("data-ready", "");
    lock(true);
    const started = performance.now();
    const done = new Set<Stage>();
    let soon = 0;
    let gone = false;
    const light = (stage: Stage) => {
      if (gone) return;
      done.add(stage);
      setLit([...done]);
      if (done.size === STAGES.length && !soon) soon = window.setTimeout(auto, Math.max(350, MIN - (performance.now() - started)));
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
      lock(false);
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
          <button
            type="button"
            className="btn btn-primary"
            onClick={(event) => {
              event.stopPropagation();
              // O clique já ligou o som: o Risco recebe a pessoa com uma risada.
              window.dispatchEvent(new CustomEvent("fenda:risco"));
              close();
            }}
          >
            {t("Entrar", "Enter")}
          </button>
        </div>
      </div>
    </div>
  );
}
