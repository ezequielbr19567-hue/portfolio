import type { Language, LocalizedText } from "@/config/portfolio";
import { PROFILE } from "@/config/profile";
import { text } from "@/lib/i18n";

export default function Experience({ language }: { language: Language }) {
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  const list = (items: LocalizedText[]) => (
    <ul className="plain">
      {items.map((item) => (
        <li key={text(item, "pt")}>{text(item, language)}</li>
      ))}
    </ul>
  );
  return (
    <section id="experiencia" className="section">
      <h2>{t("Experiência e formação", "Experience and education")}</h2>
      <div className="columns">
        {PROFILE.jobs.map((job) => (
          <div className="job" key={job.org}>
            <h3>{t(`${text(job.role, "pt")} na ${job.org}`, `${text(job.role, "en")} at ${job.org}`)}</h3>
            <p className="period">{text(job.period, language)}</p>
            <ul>
              {job.bullets.map((bullet) => {
                const [label, ...rest] = text(bullet, language).split(": ");
                return (
                  <li key={label}>
                    <strong>{label}:</strong> {rest.join(": ")}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <div>
          <h3>{t("Formação", "Education")}</h3>
          {list(PROFILE.education)}
          <h3>{t("Cursos", "Courses")}</h3>
          {list(PROFILE.courses)}
        </div>
      </div>
    </section>
  );
}
