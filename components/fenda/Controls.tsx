import { cookies } from "next/headers";
import type { Language } from "@/config/portfolio";
import { parseReality } from "@/lib/reality";
import LanguageSwitch from "./LanguageSwitch";
import MotionToggle from "./MotionToggle";
import RealityPicker from "./RealityPicker";
import SoundToggle from "./SoundToggle";

/** Idioma, realidade, som e movimento: iguais em todas as páginas. */
export default async function Controls({ language }: { language: Language }) {
  const store = await cookies();
  return (
    <div className="topbar-controls">
      <LanguageSwitch language={language} />
      <RealityPicker language={language} initial={parseReality(store.get("reality")?.value)} />
      <div className="switch">
        <SoundToggle language={language} />
        <MotionToggle language={language} saved={store.get("motion")?.value ?? null} />
      </div>
    </div>
  );
}
