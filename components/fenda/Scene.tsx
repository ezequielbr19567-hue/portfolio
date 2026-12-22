import type { Language } from "@/config/portfolio";
import { REALITIES } from "@/lib/reality";
import Island3D from "../fenda3d/Island3D";
import IslandPins from "./IslandPins";

export default function Scene({ language }: { language: Language }) {
  // Fotos da própria cena 3D: seguram o lugar até ela carregar e servem quando não há WebGL.
  // As das outras realidades ficam escondidas e, por isso, não são baixadas.
  const art = REALITIES.map((reality) => (
    <img key={reality} className={`poster poster-${reality}`} src={`/art/ilha-${reality}.webp`} alt="" loading="lazy" width={960} height={700} />
  ));
  return (
    <Island3D language={language} art={art}>
      <IslandPins language={language} />
    </Island3D>
  );
}
