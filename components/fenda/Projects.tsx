import { ImageViewer } from "@/components/PortfolioMedia";
import type { Language, LocalizedText } from "@/config/portfolio";
import { PROFILE } from "@/config/profile";
import { text } from "@/lib/i18n";
import { featuredImage, type PageContent } from "@/lib/pageContent";
import Maquette3D from "../fenda3d/Maquette3D";
import ProjectArt from "./ProjectArt";

export default function Projects({ language, page }: { language: Language; page: PageContent }) {
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  return (
    <section id="projetos" className="section">
      <h2>{t("Projetos", "Projects")}</h2>
      {PROFILE.featured.map((project) => {
        const image = page.status === "ok" && project.imageTitleMatch ? featuredImage(page.content, project.imageTitleMatch) : undefined;
        const title = text(project.title, language);
        const rows: [string, LocalizedText][] = [
          [t("Problema", "Problem"), project.problem],
          [t("O que fiz", "What I did"), project.action],
          [t("Resultado", "Result"), project.result],
        ];
        return (
          <article className="featured" key={project.id}>
            <div className="featured-visual">
              {image ? <ImageViewer src={image} alt={title} className="featured-image" language={language} /> : <ProjectArt id={project.id} />}
              {project.id === "bunker" && (
                <Maquette3D
                  language={language}
                  kind="bunker"
                  size="g"
                  seed={36}
                  style="studs"
                  label={t("Maquete em blocos inspirada no Build a Bunker", "Block model inspired by Build a Bunker")}
                  caption={image ? t("Maquete estilizada, feita para este site. A foto é o mapa real.", "Stylised model made for this site. The photo is the real map.") : t("Maquete estilizada, feita para este site.", "Stylised model made for this site.")}
                />
              )}
            </div>
            <div>
              <h3>{title}</h3>
              <dl>
                {rows.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{text(value, language)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </article>
        );
      })}
    </section>
  );
}
