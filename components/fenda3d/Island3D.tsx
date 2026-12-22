"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { Language } from "@/config/portfolio";
import { parseReality, REALITIES } from "@/lib/reality";
import { applyReality } from "@/lib/realityClient";

type Props = { language: Language; art: ReactNode; children: ReactNode };
type Control = { open(amount: number): void; poke(who: "zefim" | "risco"): void };

/** Zefim, Risco e a ilha num só canvas. O desenho fica por baixo até o 3D estar pronto (ou se não houver WebGL). */
export default function Island3D({ language, art, children }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<Control | null>(null);
  const press = useRef<{ x: number; open: number; moved: boolean } | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "fallback">("loading");
  const [open, setOpen] = useState(20);
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);

  function changeOpen(value: number) {
    const next = Math.round(Math.min(100, Math.max(0, value)));
    setOpen(next);
    control.current?.open(next / 100);
  }

  useEffect(() => {
    const element = canvas.current;
    const holder = stage.current;
    if (!element || !holder) return;
    let gone = false;
    let cleanup = () => {};
    const announce = () => {
      document.documentElement.dataset.scene = "ready";
      window.dispatchEvent(new CustomEvent("fenda:scene"));
    };
    const start = async () => {
      const [{ mountIsland }] = await Promise.all([import("./island")]);
      if (gone) return;
      const island = mountIsland(element, holder, {
        ready: () => {
          setState("ready");
          announce();
        },
        opened: setOpen,
        context: (lost) => setState(lost ? "fallback" : "ready"),
      });
      if (!island) {
        setState("fallback");
        announce();
        return;
      }
      control.current = island;
      cleanup = island.dispose;
    };
    start().catch((error) => {
      console.error(error);
      setState("fallback");
      announce();
    });
    return () => {
      gone = true;
      control.current = null;
      cleanup();
    };
  }, []);

  function down(event: PointerEvent<HTMLCanvasElement>) {
    press.current = { x: event.clientX, open, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const current = press.current;
    if (!current) return;
    const delta = event.clientX - current.x;
    if (Math.abs(delta) > 6) current.moved = true;
    if (current.moved) changeOpen(current.open + (delta / event.currentTarget.clientWidth) * 160);
  }

  function nextReality() {
    const now = parseReality(document.documentElement.dataset.reality);
    control.current?.poke("risco");
    window.dispatchEvent(new CustomEvent("fenda:risco"));
    applyReality(REALITIES[(REALITIES.indexOf(now) + 1) % REALITIES.length]);
  }

  return (
    <div className="island3d" data-state={state}>
      <div className="island-stage" ref={stage}>
        <div className="island-art" aria-hidden={state === "ready"}>{art}</div>
        <canvas
          ref={canvas}
          aria-hidden="true"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={() => (press.current = null)}
          onPointerCancel={() => (press.current = null)}
        />
        {children}
      </div>
      <div className="island-controls">
        <label className="island-open">
          <span>{t("Abrir a fenda", "Open the rift")}</span>
          <input type="range" min={0} max={100} value={open} disabled={state !== "ready"} onChange={(event) => changeOpen(Number(event.target.value))} />
        </label>
        <button type="button" className="toggle" onClick={nextReality}>{t("Cutucar o Risco", "Poke Risco")}</button>
        <button
          type="button"
          className="toggle"
          onClick={() => {
            control.current?.poke("zefim");
            window.dispatchEvent(new CustomEvent("fenda:zefim"));
          }}
        >
          {t("Chamar o Zefim", "Call Zefim")}
        </button>
      </div>
    </div>
  );
}
