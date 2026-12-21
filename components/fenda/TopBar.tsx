import { cookies } from "next/headers";
import type { Language } from "@/config/portfolio";
import { parseReality } from "@/lib/reality";
import LanguageSwitch from "./LanguageSwitch";
import MotionToggle from "./MotionToggle";
import SoundToggle from "./SoundToggle";
import RealityPicker from "./RealityPicker";

export default async function TopBar({ language }: { language: Language }) {
  const store = await cookies();
  const reality = parseReality(store.get("reality")?.value);
  const motion = store.get("motion")?.value ?? null;
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  return (
    <header className="topbar">
      <a className="topbar-name" href="/">Ezequiel Brasil</a>
      <nav className="topbar-nav" aria-label={t("Seções", "Sections")}>
        <a href="/#projetos">{t("Projetos", "Projects")}</a>
        <a href="/#experiencia">{t("Experiência", "Experience")}</a>
        <a href="/#contato">{t("Contato", "Contact")}</a>
      </nav>
      <div className="topbar-controls">
        <LanguageSwitch language={language} />
        <RealityPicker language={language} initial={reality} />
        <div className="switch">
          <SoundToggle language={language} />
          <MotionToggle language={language} saved={motion} />
        </div>
      </div>
    </header>
  );
}
