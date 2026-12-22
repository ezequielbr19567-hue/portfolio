import { cookies } from "next/headers";
import type { Language } from "@/config/portfolio";
import { parsePick, PICK_COOKIE } from "@/lib/reality";
import LanguageSwitch from "./LanguageSwitch";
import RealityPicker from "./RealityPicker";
import SoundToggle from "./SoundToggle";

/** Idioma, realidade e som: iguais em todas as páginas. */
export default async function Controls({ language }: { language: Language }) {
  const store = await cookies();
  return (
    <div className="topbar-controls">
      <LanguageSwitch language={language} />
      <RealityPicker language={language} initial={parsePick(store.get(PICK_COOKIE)?.value, Date.now()) ?? "ceu"} />
      <div className="switch">
        <SoundToggle language={language} />
      </div>
    </div>
  );
}
