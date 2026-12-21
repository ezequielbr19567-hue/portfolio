import type { Language } from "@/config/portfolio";
import { PROFILE } from "@/config/profile";
import { text } from "@/lib/i18n";

export default function Skills({ language }: { language: Language }) {
  return (
    <section id="habilidades" className="section">
      <h2>{language === "pt" ? "Habilidades" : "Skills"}</h2>
      <ul className="skills">
        {PROFILE.skills.map((skill) => (
          <li key={text(skill, "pt")}>{text(skill, language)}</li>
        ))}
      </ul>
    </section>
  );
}
