import type { Language } from "@/config/portfolio";
import LanguageSwitch from "./LanguageSwitch";

export default function TopBar({ language }: { language: Language }) {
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
      </div>
    </header>
  );
}
