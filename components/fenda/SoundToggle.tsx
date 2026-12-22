"use client";

import { useEffect, useState } from "react";
import type { Language } from "@/config/portfolio";
import { isSoundOn, listenForSounds, setSound, SOUND_EVENT } from "@/lib/soundClient";

export default function SoundToggle({ language }: { language: Language }) {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const sync = () => setOn(isSoundOn());
    sync();
    window.addEventListener(SOUND_EVENT, sync);
    const stop = listenForSounds();
    return () => {
      window.removeEventListener(SOUND_EVENT, sync);
      stop();
    };
  }, []);

  return (
    <button type="button" className="toggle" data-sound-toggle aria-pressed={on} onClick={() => setSound(!on)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9h4l5-4v14l-5-4H4z" />
        <path className="toggle-line" d={on ? "M16.5 8.5a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12" : "M16 9l6 6M22 9l-6 6"} />
      </svg>
      {language === "pt" ? "Som" : "Sound"}
    </button>
  );
}
