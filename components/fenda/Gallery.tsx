import type { Language, PortfolioCard } from "@/config/portfolio";
import { text } from "@/lib/i18n";
import { worldId } from "@/lib/orbitItems";
import { cardHighlight, cardTags, cleanDescription, isLeadWorld, worldDate, worldName } from "@/lib/pageContent";
import Maquette3D from "../fenda3d/Maquette3D";
import IsletArt from "./IsletArt";
import WorldMedia from "./WorldMedia";

export default function Gallery({ language, items }: { language: Language; items: PortfolioCard[] }) {
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  if (!items.length) return null;
  return (
    <section id="mundos" className="section section-wide">
      <h2>{t("Mundos que construí", "Worlds I've built")}</h2>
      <ul className="worlds">
        {items.map((item, index) => {
          const title = (text(item.title, language).trim() || text(item.title, language === "pt" ? "en" : "pt")).trim();
          const { name: known } = worldName(title, language);
          const date = worldDate(item.title, language);
          const name = known || t(`Construção ${index + 1}`, `Build ${index + 1}`);
          const description = cleanDescription(item.description, language);
          const highlight = cardHighlight(item.highlight, language);
          const lead = isLeadWorld(item);
          const tags = cardTags(item.tags, language);
          const details = [
            [t("Minha contribuição", "My contribution"), item.role],
            [t("Desafio e solução", "Challenge and solution"), item.challenge],
            [t("Resultado", "Outcome"), item.outcome],
          ].flatMap(([label, value]) => {
            const content = value ? text(value, language) : "";
            return content ? [[label as string, content]] : [];
          });
          return (
            <li className={lead ? "world world-lead" : "world"} id={worldId(index)} key={`${title}-${index}`}>
              <div className="world-media">
                <WorldMedia image={item.image} video={item.video} name={name} language={language} />
                {!item.image && !item.video ? <IsletArt /> : null}
              </div>
              <div>
                {title && <h3>{known}</h3>}
                {highlight && <p className="world-highlight">{highlight}</p>}
                {(description || date) && <p>{date ? [description.replace(/[.\s]+$/, ""), date].filter(Boolean).join(", ") : description}</p>}
                {details.length > 0 && (
                  <details>
                    <summary>{t("Como foi feito", "How it was made")}</summary>
                    <dl>
                      {details.map(([label, content]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{content}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
                {tags.length > 0 && (
                  <ul className="tags">
                    {tags.map((tag, i) => (
                      <li key={`${tag}-${i}`}>{tag}</li>
                    ))}
                  </ul>
                )}
                {lead && (
                  <Maquette3D
                    language={language}
                    kind="bunker"
                    size="g"
                    seed={36}
                    style="studs"
                    label={t("Maquete em blocos inspirada no Build a Bunker", "Block model inspired by Build a Bunker")}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
