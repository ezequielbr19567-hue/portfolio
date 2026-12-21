import type { Language } from "@/config/portfolio";
import { PROFILE } from "@/config/profile";
import { text } from "@/lib/i18n";

export default function Proofs({ language }: { language: Language }) {
  return (
    <section className="proofs-band" aria-label={language === "pt" ? "Destaques" : "Highlights"}>
      <ul className="proofs">
        {PROFILE.proofs.map((proof) => (
          <li className="proof" key={text(proof.value, "pt")}>
            <strong>{text(proof.value, language)}</strong>
            <span>{text(proof.label, language)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
