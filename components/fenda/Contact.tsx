import type { Language } from "@/config/portfolio";
import { PROFILE } from "@/config/profile";
import type { PageContent } from "@/lib/pageContent";
import { safeExternalUrl } from "@/lib/urls";
import CopyEmail from "./CopyEmail";
import Zefim from "./Zefim";

export default function Contact({ language, page }: { language: Language; page: PageContent }) {
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  const roblox = page.status === "ok" ? safeExternalUrl(page.content.links.roblox) : "";
  const links = [
    ["LinkedIn", PROFILE.links.linkedin],
    ["GitHub", PROFILE.links.github],
    ...(roblox ? [["Roblox", roblox]] : []),
  ];
  // A empresa e a vaga vêm no pedido: é o que decide qual currículo mandar.
  const ask = `mailto:${PROFILE.email}?subject=${encodeURIComponent(t("Currículo para estágio", "Resume for an internship"))}&body=${encodeURIComponent(
    t("Olá, Ezequiel. Pode me enviar o seu currículo em PDF?\r\n\r\nEmpresa:\r\nVaga:\r\n", "Hi Ezequiel, could you send me your resume as a PDF?\r\n\r\nCompany:\r\nPosition:\r\n"),
  )}`;
  return (
    <section id="contato" className="section contact">
      <Zefim language={language} pose="pousado" />
      <h2>{t("Vamos conversar?", "Shall we talk?")}</h2>
      <p className="contact-email">
        <a href={`mailto:${PROFILE.email}`}>{PROFILE.email}</a>
      </p>
      <p className="hero-actions">
        <a className="btn btn-primary" href={ask}>{t("Pedir currículo em PDF", "Ask for my resume (PDF)")}</a>
        <CopyEmail email={PROFILE.email} language={language} />
      </p>
      <ul className="contact-links">
        {links.map(([label, url]) => (
          <li key={label}>
            <a href={url} target="_blank" rel="noopener noreferrer">{label}</a>
          </li>
        ))}
        <li>
          <a href="/servicos">{t("Serviços de mapas para Roblox", "Roblox map services")}</a>
        </li>
      </ul>
    </section>
  );
}
