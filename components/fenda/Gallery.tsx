import { ImageViewer, VideoPlayer } from "@/components/PortfolioMedia";
import type { Language, PortfolioCard } from "@/config/portfolio";
import { text } from "@/lib/i18n";
import { cleanDescription } from "@/lib/pageContent";
import IsletArt from "./IsletArt";

export default function Gallery({ language, items }: { language: Language; items: PortfolioCard[] }) {
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  if (!items.length) return null;
  return (
    <section id="mundos" className="section section-wide">
      <h2>{t("Mundos que construí", "Worlds I've built")}</h2>
      <ul className="worlds">
        {items.map((item, index) => {
          const title = (text(item.title, language).trim() || text(item.title, language === "pt" ? "en" : "pt")).trim();
          const name = title || t(`Construção ${index + 1}`, `Build ${index + 1}`);
          const description = cleanDescription(item.description, language);
          const highlight = item.highlight ? text(item.highlight, language) : "";
          const details = [
            [t("Minha contribuição", "My contribution"), item.role],
            [t("Desafio e solução", "Challenge and solution"), item.challenge],
            [t("Resultado", "Outcome"), item.outcome],
          ].flatMap(([label, value]) => {
            const content = value ? text(value, language) : "";
            return content ? [[label as string, content]] : [];
          });
          return (
            <li className="world" key={`${title}-${index}`}>
              <div className="world-media">
                {item.image ? <ImageViewer src={item.image} alt={name} className="world-image" language={language} /> : null}
                {item.video ? <VideoPlayer url={item.video} title={name} language={language} /> : null}
                {!item.image && !item.video ? <IsletArt /> : null}
              </div>
              {title && <h3>{title}</h3>}
              {highlight && <p className="world-highlight">{highlight}</p>}
              {description && <p>{description}</p>}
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
              {item.tags?.length > 0 && (
                <ul className="tags">
                  {item.tags.map((tag, i) => (
                    <li key={`${text(tag, language)}-${i}`}>{text(tag, language)}</li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
