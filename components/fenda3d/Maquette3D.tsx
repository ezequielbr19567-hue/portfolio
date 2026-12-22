"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Language } from "@/config/portfolio";
import type { Reality } from "@/lib/reality";
import type { Maquette } from "./maquete";
import type { Kind, Size, Style } from "./maquetteData";

type Scene = { kind: Kind; size: Size; seed: number; style: Style };
type Props = Scene & { language: Language; /** Estilo a adiantar quando a página estiver ociosa. */ next?: Style; label: string; caption?: string; onFallback?: () => void };
type Control = { show(scene: Scene, next?: Style): void; turn(delta: number): void; dispose(): void };

/** Maquete que gira: arraste, setas do teclado ou os botões. O three.js só é baixado quando ela aparece. */
export default function Maquette3D({ language, kind, size, seed, style, next, label, caption, onFallback }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<Control | null>(null);
  const wanted = useRef<{ scene: Scene; next?: Style }>({ scene: { kind, size, seed, style }, next });
  const drag = useRef<number | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "lost" | "fallback">("loading");
  const [busy, setBusy] = useState(true);
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  wanted.current = { scene: { kind, size, seed, style }, next };

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let gone = false;
    const giveUp = () => {
      setState("fallback");
      onFallback?.();
    };
    const start = async () => {
      const [{ createViewer, restWhenIdle }, { maquetteSteps }, { createWorkshop }] = await Promise.all([import("./engine"), import("./maquete"), import("./oficina")]);
      if (gone) return;
      const viewer = createViewer(element, 26, { shadows: true });
      if (!viewer) return giveUp();
      viewer.onContext((lost) => setState(lost ? "lost" : model ? "ready" : "loading"));
      const workshop = createWorkshop({
        key: (scene: Scene) => Object.values(scene).join(),
        build: (scene: Scene) => maquetteSteps(scene.kind, scene.seed, scene.size, scene.style),
        prepare(made, rest) {
          made.setReality?.(reality);
          return viewer.prepare(made.group, rest);
        },
      });
      let model: Maquette | null = null;
      // Giro da pessoa e a hora em que a cena abriu: cada uma começa pelo lado que a explica.
      let yaw = 0, opened: number | null = null;
      let reality: Reality = "ceu";
      viewer.onReality((next) => {
        reality = next;
        model?.setReality?.(next);
      });
      const show: Control["show"] = async (scene, next) => {
        setBusy(true);
        try {
          // A maquete anterior continua girando até a nova estar pronta.
          const made = await workshop.get(scene);
          if (!made || gone) return;
          if (model !== made) {
            if (model) viewer.scene.remove(model.group);
            model = made;
            made.setReality?.(reality);
            viewer.scene.add(made.group);
            viewer.shade(made.radius);
          }
          yaw = 0;
          opened = null;
          element.dataset.shown = scene.style;
          viewer.invalidate();
          setState((now) => (now === "loading" ? "ready" : now));
          setBusy(false);
          if (next) workshop.warm({ ...scene, style: next });
        } catch (error) {
          console.error(error);
          if (!gone) giveUp();
        }
      };
      viewer.onFrame((time, still) => {
        if (!model) return;
        const fit = model.radius / Math.sin((viewer.camera.fov * Math.PI) / 360) / Math.min(1.1, Math.max(0.8, viewer.camera.aspect));
        viewer.camera.position.set(0, fit * 0.52, fit * 0.85);
        viewer.camera.lookAt(0, -0.5, 0);
        opened ??= time;
        model.group.rotation.y = model.front + yaw + (still ? 0 : (time - opened) * 0.18);
        element.dataset.turn = model.group.rotation.y.toFixed(2);
        model.update(time, still);
      });
      const stopResting = restWhenIdle(viewer);
      control.current = {
        show,
        turn(delta) {
          yaw += delta;
          viewer.invalidate();
        },
        dispose() {
          stopResting();
          void workshop.dispose().then(() => viewer.dispose());
        },
      };
      control.current.show(wanted.current.scene, wanted.current.next);
    };
    const near = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      near.disconnect();
      start().catch(giveUp);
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
    control.current?.show({ kind, size, seed, style }, next);
  }, [kind, size, seed, style, next]);

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (drag.current === null) return;
    control.current?.turn((event.clientX - drag.current) / 120);
    drag.current = event.clientX;
  }

  if (state === "fallback") return <p className="maquette-off">{t("A maquete 3D não abre neste aparelho.", "The 3D model can't open on this device.")}</p>;
  return (
    <div className="maquette" data-state={state} data-busy={busy || undefined}>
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
      <p className="maquette-wait" role="status">{busy && t("Carregando…", "Loading…")}</p>
      <p className="maquette-turn">
        <button type="button" className="toggle" onClick={() => control.current?.turn(-Math.PI / 6)} aria-label={t("Girar para a esquerda", "Turn left")}>‹</button>
        <span>{t("Arraste para girar", "Drag to turn")}</span>
        <button type="button" className="toggle" onClick={() => control.current?.turn(Math.PI / 6)} aria-label={t("Girar para a direita", "Turn right")}>›</button>
      </p>
      {caption && <p className="builder-caption">{caption}</p>}
    </div>
  );
}
