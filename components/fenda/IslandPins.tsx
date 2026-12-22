import type { Language } from "@/config/portfolio";
import { PROFILE } from "@/config/profile";
import { text } from "@/lib/i18n";

/** Atalhos sobre a ilha. As posições iniciais seguem a imagem da cena (960 × 700); o 3D as ajusta. */
export default function IslandPins({ language }: { language: Language }) {
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  const visits = `${text(PROFILE.proofs[0].value, language)} ${t("visitas", "visits")}`;
  const pins = [
    { href: "#projetos", x: 644, y: 299, label: "Build a Bunker", extra: `: ${visits}`, below: true },
    { href: "#experiencia", x: 496, y: 118, label: t("Onde trabalhei", "Where I've worked"), extra: "", below: false },
    { href: "#contato", x: 382, y: 242, label: t("Fale comigo", "Say hello"), extra: "", below: true },
  ];
  return (
    <>
      {pins.map((pin) => (
        <a key={pin.href} className={pin.below ? "pin pin-below" : "pin"} href={pin.href} style={{ left: `${(pin.x / 960) * 100}%`, top: `${(pin.y / 700) * 100}%` }}>
          <span className="pin-mark" aria-hidden="true" />
          <span className="pin-label">
            {pin.label}
            {pin.extra && <span className="pin-extra">{pin.extra}</span>}
          </span>
        </a>
      ))}
    </>
  );
}
