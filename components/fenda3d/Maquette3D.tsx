"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Language } from "@/config/portfolio";
import type { Reality } from "@/lib/reality";
import type { Kind, Size, Style } from "./maquetteData";

type Props = { language: Language; kind: Kind; size: Size; seed: number; style: Style; label: string; caption?: string; onFallback?: () => void };
type Control = { show(kind: Kind, size: Size, seed: number, style: Style): void; turn(delta: number): void; dispose(): void };

/** Maquete que gira: arraste, setas do teclado ou os botões. O three.js só é baixado quando ela aparece. */
export default function Maquette3D({ language, kind, size, seed, style, label, caption, onFallback }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<Control | null>(null);
  const wanted = useRef({ kind, size, seed, style });
  const drag = useRef<number | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "lost" | "fallback">("loading");
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  wanted.current = { kind, size, seed, style };

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let gone = false;
    const start = async () => {
      const [{ createViewer, restWhenIdle }, { buildMaquette }] = await Promise.all([import("./engine"), import("./maquete")]);
      if (gone) return;
      const viewer = createViewer(element, 26, { shadows: true });
      if (!viewer) {
        setState("fallback");
        onFallback?.();
        return;
      }
      viewer.onContext((lost) => setState(lost ? "lost" : "ready"));
      let model: ReturnType<typeof buildMaquette> | null = null;
      let yaw = 0.7;
      let reality: Reality = "ceu";
      viewer.onReality((next) => {
        reality = next;
        model?.setReality?.(next);
      });
      const show: Control["show"] = (k, s, n, st) => {
        if (model) {
          viewer.scene.remove(model.group);
          model.dispose();
        }
        model = buildMaquette(k, n, s, st);
        model.setReality?.(reality);
        viewer.scene.add(model.group);
        viewer.shade(model.radius);
        viewer.invalidate();
      };
      viewer.onFrame((time, still) => {
        if (!model) return;
        const fit = model.radius / Math.sin((viewer.camera.fov * Math.PI) / 360) / Math.min(1.1, Math.max(0.8, viewer.camera.aspect));
        viewer.camera.position.set(0, fit * 0.52, fit * 0.85);
        viewer.camera.lookAt(0, -0.5, 0);
        model.group.rotation.y = yaw + (still ? 0 : time * 0.18);
        model.update(time, still);
      });
      show(wanted.current.kind, wanted.current.size, wanted.current.seed, wanted.current.style);
      const stopResting = restWhenIdle(viewer);
      control.current = {
        show,
        turn(delta) {
          yaw += delta;
          viewer.invalidate();
        },
        dispose() {
          stopResting();
          model?.dispose();
          viewer.dispose();
        },
      };
      setState("ready");
    };
    const near = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      near.disconnect();
      start().catch(() => {
        setState("fallback");
        onFallback?.();
      });
    }, { rootMargin: "300px" });
    near.observe(element);
    return () => {
      gone = true;
      near.disconnect();
      control.current?.dispose();
      control.current = null;
    };
  }, []);

  useEffect(() => {
    control.current?.show(kind, size, seed, style);
  }, [kind, size, seed, style]);

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (drag.current === null) return;
    control.current?.turn((event.clientX - drag.current) / 120);
    drag.current = event.clientX;
  }

  if (state === "fallback") return <p className="maquette-off">{t("A maquete 3D não abre neste aparelho.", "The 3D model can't open on this device.")}</p>;
  return (
    <div className="maquette" data-state={state}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        onPointerDown={(event) => {
          drag.current = event.clientX;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={move}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      />
      <p className="maquette-turn">
        <button type="button" className="toggle" onClick={() => control.current?.turn(-Math.PI / 6)} aria-label={t("Girar para a esquerda", "Turn left")}>‹</button>
        <span>{t("Arraste para girar", "Drag to turn")}</span>
        <button type="button" className="toggle" onClick={() => control.current?.turn(Math.PI / 6)} aria-label={t("Girar para a direita", "Turn right")}>›</button>
      </p>
      {caption && <p className="builder-caption">{caption}</p>}
    </div>
  );
}
