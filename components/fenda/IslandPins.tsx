import type { Language } from "@/config/portfolio";
import { PROFILE } from "@/config/profile";
import { text } from "@/lib/i18n";

/** Atalhos sobre a ilha. As posições seguem o desenho (viewBox 960 × 640). */
export default function IslandPins({ language }: { language: Language }) {
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  const visits = `${text(PROFILE.proofs[0].value, language)} ${t("visitas", "visits")}`;
  const pins = [
    { href: "#projetos", x: 514, y: 372, label: `Build a Bunker: ${visits}` },
    { href: "#experiencia", x: 680, y: 290, label: t("Onde trabalhei", "Where I've worked") },
    { href: "#contato", x: 800, y: 344, label: t("Fale comigo", "Say hello") },
  ];
  return (
    <>
      {pins.map((pin) => (
        <a key={pin.href} className="pin" href={pin.href} style={{ left: `${(pin.x / 960) * 100}%`, top: `${(pin.y / 640) * 100}%` }}>
          <span className="pin-mark" aria-hidden="true" />
          <span className="pin-label">{pin.label}</span>
        </a>
      ))}
    </>
  );
}
