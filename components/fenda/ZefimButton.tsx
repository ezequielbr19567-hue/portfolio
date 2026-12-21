"use client";

import { useRef, useState, type ReactNode } from "react";
import type { Language } from "@/config/portfolio";

export default function ZefimButton({ language, pose, children }: { language: Language; pose: "flutua" | "pousado"; children: ReactNode }) {
  const [looping, setLooping] = useState(false);
  const timer = useRef(0);
  return (
    <button
      type="button"
      className={`zefim zefim-${pose}${looping ? " looping" : ""}`}
      aria-label={language === "pt" ? "Zefim, o dragão" : "Zefim, the dragon"}
      onClick={() => {
        setLooping(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setLooping(false), 1200);
        window.dispatchEvent(new CustomEvent("fenda:zefim"));
      }}
    >
      {children}
    </button>
  );
}
