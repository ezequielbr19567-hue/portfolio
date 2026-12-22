"use client";

import { useEffect } from "react";
import type { Language } from "@/config/portfolio";
import { REALITIES, type Reality } from "@/lib/reality";
import { applyReality, useReality, watchClock } from "@/lib/realityClient";
import { REALITY_NAMES } from "@/lib/realityNames";

export default function RealityPicker({ language, initial }: { language: Language; initial: Reality }) {
  const [reality, setReality] = useReality(initial);
  useEffect(watchClock, []);
  return (
    <fieldset className="realities">
      <legend className="sr-only">{language === "pt" ? "Realidade" : "Reality"}</legend>
      {REALITIES.map((item) => (
        <label key={item} className={`reality-option reality-${item}`}>
          <input
            type="radio"
            name="reality"
            value={item}
            checked={reality === item}
            onChange={() => {
              setReality(item);
              applyReality(item);
            }}
          />
          <span className="reality-dot" aria-hidden="true" />
          {REALITY_NAMES[item][language]}
        </label>
      ))}
    </fieldset>
  );
}
