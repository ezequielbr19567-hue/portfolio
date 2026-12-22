"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Zefim em 3D sozinho: olha para o cursor e reage ao toque. O desenho fica até ele carregar. */
export default function Character3D({ label, children }: { label: string; children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const poke = useRef<() => void>(() => {});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let gone = false;
    let cleanup = () => {};
    import("./character")
      .then(({ mountZefim }) => {
        if (gone) return;
        const mounted = mountZefim(element, () => setReady(true));
        if (!mounted) return;
        poke.current = mounted.poke;
        cleanup = mounted.dispose;
      })
      .catch((error) => console.error(error));
    return () => {
      gone = true;
      cleanup();
    };
  }, []);

  return (
    <div className="character3d" data-ready={ready || undefined}>
      <div className="character-art">{children}</div>
      <button
        type="button"
        aria-label={label}
        onClick={() => {
          poke.current();
          window.dispatchEvent(new CustomEvent("fenda:zefim"));
        }}
      >
        <canvas ref={canvas} aria-hidden="true" />
      </button>
    </div>
  );
}
