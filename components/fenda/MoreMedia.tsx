import { ImageViewer, VideoPlayer } from "@/components/PortfolioMedia";
import type { Language, MediaItem } from "@/config/portfolio";
import { text } from "@/lib/i18n";
import { cleanDescription } from "@/lib/pageContent";

export default function MoreMedia({ language, media }: { language: Language; media: MediaItem[] }) {
  if (!media.length) return null;
  const heading = language === "pt" ? "Mais imagens" : "More images";
  return (
    <section id="mais" className="section section-wide">
      <h2>{heading}</h2>
      <ul className="more">
        {media.map((item, index) => {
          const title = text(item.title, language).trim();
          const description = item.description ? cleanDescription(item.description, language) : "";
          const name = title || `${heading} ${index + 1}`;
          return (
            <li key={`${item.url}-${index}`}>
              {item.type === "image" ? (
                <ImageViewer src={item.url} alt={name} className="world-image" language={language} />
              ) : (
                <VideoPlayer url={item.url} title={name} language={language} />
              )}
              {title && <h3>{title}</h3>}
              {description && <p>{description}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
