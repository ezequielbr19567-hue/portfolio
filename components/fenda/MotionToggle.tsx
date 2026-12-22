"use client";

import { useEffect, useState } from "react";
import type { Language } from "@/config/portfolio";
import { writeCookie } from "@/lib/cookie";
import { isStill, watchMotion } from "@/lib/motion";
import { initialMotion } from "@/lib/reality";

export default function MotionToggle({ language, saved }: { language: Language; saved: string | null }) {
  const [motion, setMotion] = useState(() => initialMotion(saved, false));

  useEffect(() => {
    const current = initialMotion(saved, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const html = document.documentElement;
    // "on" só quando a pessoa escolheu: sem isso, o ajuste do sistema continua valendo com a página aberta.
    if (saved === "on" || current === "off") html.dataset.motion = current;
    else delete html.dataset.motion;
    setMotion(current);
    // Outros botões (a tela de carregamento) também mudam a preferência.
    return watchMotion(() => setMotion(isStill() ? "off" : "on"));
  }, [saved]);

  function toggle() {
    const next = motion === "on" ? "off" : "on";
    document.documentElement.dataset.motion = next;
    writeCookie("motion", next);
    setMotion(next);
  }

  return (
    <button type="button" className="toggle" onClick={toggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {motion === "on" ? <path d="M8 5h3v14H8zM14 5h3v14h-3z" /> : <path d="M8 5l11 7-11 7z" />}
      </svg>
      {motion === "on" ? (language === "pt" ? "Reduzir movimento" : "Reduce motion") : language === "pt" ? "Ativar movimento" : "Turn motion on"}
    </button>
  );
}
