"use client";

import { useState } from "react";
import { ImageViewer, VideoPlayer } from "@/components/PortfolioMedia";
import type { Language } from "@/config/portfolio";

type Props = { image?: string; video?: string; name: string; language: Language; eager?: boolean };

/** Foto do mapa com o vídeo no mesmo quadro: quem tem os dois começa pela foto. */
export default function WorldMedia({ image, video, name, language, eager }: Props) {
  const [playing, setPlaying] = useState(false);
  if (!image) return video ? <VideoPlayer url={video} title={name} language={language} /> : null;
  if (playing && video) return <VideoPlayer url={video} title={name} language={language} poster={image} start />;
  return (
    <div className="world-frame">
      <ImageViewer src={image} alt={name} className="world-image" language={language} eager={eager} />
      {video && (
        <button type="button" className="world-play" aria-label={language === "pt" ? `Ver o vídeo: ${name}` : `Watch the video: ${name}`} onClick={() => setPlaying(true)}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1.5v13l11-6.5z" /></svg>
          {language === "pt" ? "Vídeo" : "Video"}
        </button>
      )}
    </div>
  );
}
