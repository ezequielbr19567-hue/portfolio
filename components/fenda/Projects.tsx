import type { Language } from "@/config/portfolio";
import { PROFILE } from "@/config/profile";
import { text } from "@/lib/i18n";
import ProjectArt from "./ProjectArt";

export default function Projects({ language }: { language: Language }) {
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  return (
    <section id="projetos" className="section">
      <h2>{t("Projetos", "Projects")}</h2>
      {PROFILE.featured.map((project) => (
        <article className="featured" key={project.id}>
          <div className="featured-visual">
            <ProjectArt id={project.id} />
          </div>
          <div>
            <h3>{text(project.title, language)}</h3>
            <p>{text(project.about, language)}</p>
            <p className="featured-result">{text(project.result, language)}</p>
            {project.link && (
              <p className="featured-link">
                <a href={project.link.url} target="_blank" rel="noopener noreferrer">{text(project.link.label, language)}</a>
              </p>
            )}
          </div>
        </article>
      ))}
    </section>
  );
}
