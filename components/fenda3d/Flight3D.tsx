"use client";

import { useEffect, useRef } from "react";
import { onHome, type ZefimHome } from "./home";
import "./flight.css";

type Connection = { saveData?: boolean };

/** A camada do voo: vazia até a casa do Zefim estar desenhada, e nunca clicável. */
export default function Flight3D() {
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = layer.current;
    if (!element || (navigator as { connection?: Connection }).connection?.saveData) return;
    let land = () => {}, timer = 0;
    const prepare = async (home: ZefimHome) => {
      const { mountFlight } = await import("./flight");
      if (latest === home) land = mountFlight(element, home) ?? land;
    };
    let latest: ZefimHome | null = null;
    const stop = onHome((home) => {
      latest = home;
      window.clearTimeout(timer);
      land();
      land = () => {};
      // Folga para a ilha e a tela de carregamento terminarem primeiro.
      if (home) timer = window.setTimeout(() => prepare(home).catch(console.error), 400);
    });
    return () => {
      latest = null;
      window.clearTimeout(timer);
      stop();
      land();
    };
  }, []);

  return (
    <div className="voo" ref={layer} aria-hidden="true">
      <canvas />
    </div>
  );
}
