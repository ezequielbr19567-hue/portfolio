"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { Language } from "@/config/portfolio";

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
      const { mountIsland } = await import("./island");
      if (gone) return;
      const island = await mountIsland(element, holder, {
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
      if (gone) return island.dispose();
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

  function poke(who: "zefim" | "risco") {
    control.current?.poke(who);
    window.dispatchEvent(new CustomEvent(`fenda:${who}`));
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
      {/* No ponteiro é tocar e arrastar. No teclado, com o foco, aparecem só os ícones; os nomes são para o leitor de tela. */}
      <div className="island-controls focus-only">
        <label className="island-open">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 8 9l5 3-4 4 3 6" /></svg>
          <input type="range" aria-label={t("Fenda", "Rift")} min={0} max={100} value={open} disabled={state !== "ready"} onChange={(event) => changeOpen(Number(event.target.value))} />
        </label>
        <button type="button" className="toggle" aria-label="Risco" onClick={() => poke("risco")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8c5 5 15 5 20 0-1 7-5 11-10 11S3 15 2 8Zm4 2.6 1.6 4L10 11.7l2 4 2-4 2.4 2.9 1.6-4" /></svg>
        </button>
        <button type="button" className="toggle" aria-label="Zefim" onClick={() => poke("zefim")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2 21 9l-9 6-5-8ZM14 2l-2 13M7 7l14 2M12 15c-1 4-4 1-5 4s-3 2-4 2" /></svg>
        </button>
      </div>
    </div>
  );
}
