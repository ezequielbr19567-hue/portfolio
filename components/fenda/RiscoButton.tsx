"use client";

import { useRef, useState, type ReactNode } from "react";
import type { Language } from "@/config/portfolio";

export default function RiscoButton({ language, children }: { language: Language; children: ReactNode }) {
  const [laughing, setLaughing] = useState(false);
  const timer = useRef(0);
  return (
    <button
      type="button"
      className={`risco${laughing ? " laughing" : ""}`}
      aria-label={language === "pt" ? "Risco, a fenda que ri" : "Risco, the laughing rift"}
      onClick={() => {
        setLaughing(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setLaughing(false), 1800);
        window.dispatchEvent(new CustomEvent("fenda:risco"));
      }}
    >
      {children}
    </button>
  );
}
