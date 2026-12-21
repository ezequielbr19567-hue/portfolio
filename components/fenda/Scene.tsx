import { cookies } from "next/headers";
import type { Language } from "@/config/portfolio";
import { parseReality } from "@/lib/reality";
import { SCENE_SVG } from "./art";
import IslandPins from "./IslandPins";
import Risco from "./Risco";
import SceneStage from "./SceneStage";
import Zefim from "./Zefim";

export default async function Scene({ language }: { language: Language }) {
  const reality = parseReality((await cookies()).get("reality")?.value);
  // Arte própria, gerada no projeto: é seguro inserir como HTML.
  const art = <span className="scene-art" dangerouslySetInnerHTML={{ __html: SCENE_SVG }} />;
  return (
    <SceneStage language={language} initial={reality} art={art}>
      <Zefim language={language} />
      <Risco language={language} />
      <IslandPins language={language} />
    </SceneStage>
  );
}
