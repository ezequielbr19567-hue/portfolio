"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { Language } from "@/config/portfolio";
import { setSound } from "@/lib/soundClient";

/** A costura da fenda: um sorriso torto que atravessa a tela. */
const SEAM = "0,44 9,52 14,50 24,60 31,57 42,65 50,61 61,64 68,57 79,58 86,48 93,49 100,38";
const DURATION = 3400;

export default function Intro({ language, children }: { language: Language; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);

  function close(withSound = false) {
    const html = document.documentElement;
    if (closing.current || html.dataset.intro !== "play") return;
    // O CSS já a escondeu (aparelho lento): só limpa, sem tirar o foco de quem está navegando.
    if (root.current && getComputedStyle(root.current).visibility === "hidden") {
      delete html.dataset.intro;
      return;
    }
    closing.current = true;
    if (withSound && setSound(true)) window.dispatchEvent(new CustomEvent("fenda:risco"));
    root.current?.classList.add("leaving");
    window.setTimeout(() => {
      delete html.dataset.intro;
      document.getElementById("titulo")?.focus({ preventScroll: true });
    }, 450);
  }

  useEffect(() => {
    const html = document.documentElement;
    if (html.dataset.intro !== "play") return;
    root.current?.setAttribute("data-ready", "");
    const skip = () => close();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", skip, { passive: true });
    window.addEventListener("touchmove", skip, { passive: true });
    const timer = window.setTimeout(() => {
      if (!closing.current) delete html.dataset.intro;
    }, DURATION);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", skip);
      window.removeEventListener("touchmove", skip);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div id="intro" ref={root} data-reality="vazio" role="region" aria-label={t("Abertura", "Opening")} onClick={() => close()}>
      <div className="intro-half intro-top" />
      <div className="intro-half intro-bottom" />
      <div className="intro-shards" aria-hidden="true">
        <i /><i /><i /><i /><i /><i />
      </div>
      <p className="intro-name">{t("Portfólio de Ezequiel", "Ezequiel's portfolio")}</p>
      <svg className="intro-crack" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline className="crack-glow" points={SEAM} />
        <polyline className="crack-core" points={SEAM} />
      </svg>
      <div className="intro-flyer" aria-hidden="true">{children}</div>
      <p className="intro-info">
        <span className="intro-count" aria-hidden="true" />
        <span>{t("Abrindo a fenda…", "Opening the rift…")}</span>
      </p>
      <div className="intro-actions">
        <button type="button" className="btn btn-primary" onClick={(event) => { event.stopPropagation(); close(true); }}>
          {t("Entrar com som", "Enter with sound")}
        </button>
        <button type="button" className="btn" onClick={(event) => { event.stopPropagation(); close(); }}>
          {t("Pular", "Skip")}
        </button>
      </div>
    </div>
  );
}
