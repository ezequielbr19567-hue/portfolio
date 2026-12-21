"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { Language } from "@/config/portfolio";
import { dragResult, parseReality, type Reality } from "@/lib/reality";
import { applyReality, useReality } from "@/lib/realityClient";
import { REALITY_NAMES, SCENE_DESCRIPTIONS } from "@/lib/realityNames";

type Props = { language: Language; initial: Reality; art: ReactNode; children: ReactNode };

export default function SceneStage({ language, initial, art, children }: Props) {
  const [reality] = useReality(initial);
  const other: Reality = reality === "ceu" ? "vazio" : "ceu";
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; fraction: number } | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const setReveal = (fraction: number) => stage.current?.style.setProperty("--reveal", `${(fraction * 100).toFixed(1)}%`);

  function finish(commit: boolean) {
    const active = drag.current;
    if (!active) return;
    drag.current = null;
    stage.current?.classList.remove("dragging");
    const next = commit ? dragResult(reality, active.fraction) : reality;
    if (next === reality) setReveal(0);
    else applyReality(next, () => setReveal(0));
  }

  useEffect(() => {
    const announce = () => {
      const current = parseReality(document.documentElement.dataset.reality);
      setAnnouncement(`${language === "pt" ? "Realidade" : "Reality"}: ${REALITY_NAMES[current][language]}`);
    };
    window.addEventListener("fenda:reality", announce);
    return () => window.removeEventListener("fenda:reality", announce);
  }, [language]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /** A ilha, o dragão e o risco acompanham o cursor de leve, em profundidades diferentes. */
  function follow(event: PointerEvent<HTMLDivElement>) {
    const element = stage.current;
    if (!element || event.pointerType === "touch" || drag.current) return;
    if (document.documentElement.dataset.motion === "off") return;
    const box = element.getBoundingClientRect();
    element.style.setProperty("--px", (((event.clientX - box.left) / box.width) * 2 - 1).toFixed(3));
    element.style.setProperty("--py", (((event.clientY - box.top) / box.height) * 2 - 1).toFixed(3));
  }

  function rest() {
    stage.current?.style.setProperty("--px", "0");
    stage.current?.style.setProperty("--py", "0");
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, fraction: 0 };
    stage.current?.classList.add("dragging");
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (!drag.current || !stage.current) return;
    const fraction = Math.min(1, Math.max(0, (drag.current.x - event.clientX) / stage.current.clientWidth));
    drag.current.fraction = fraction;
    setReveal(fraction);
  }

  return (
    <div className="scene-stage" ref={stage} onPointerMove={follow} onPointerLeave={rest}>
      <div className="scene-layer" role="img" aria-label={SCENE_DESCRIPTIONS[reality][language]}>
        {art}
      </div>
      {reality !== "planta" && (
        <>
          <div className="scene-layer scene-other" data-reality={other} aria-hidden="true">
            {art}
          </div>
          <svg className="tear-line" viewBox="0 0 28 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline points="14,0 23,12 7,27 25,41 5,55 20,70 4,84 14,100" />
          </svg>
        </>
      )}
      {children}
      {reality !== "planta" && (
        <button
          type="button"
          className="tear-handle"
          aria-label={language === "pt" ? "Arrastar a fenda" : "Drag the rift"}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => finish(true)}
          onPointerCancel={() => finish(false)}
          onClick={(event) => {
            // Toque ou clique curto não troca; teclado e leitor de tela (detail 0) trocam.
            if (event.detail === 0) applyReality(other);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 6 3 12l6 6M15 6l6 6-6 6" />
          </svg>
        </button>
      )}
      <p className="sr-only" aria-live="polite">{announcement}</p>
    </div>
  );
}
