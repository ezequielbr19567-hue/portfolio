import type { Language, PriceItem } from "@/config/portfolio";
import { text } from "@/lib/i18n";

export default function Prices({ language, prices }: { language: Language; prices: PriceItem[] }) {
  if (!prices.length) return null;
  return (
    <section id="precos" className="section section-wide">
      <h2>{language === "pt" ? "Valores" : "Pricing"}</h2>
      <ul className="prices">
        {prices.map((item, index) => {
          const highlight = item.highlight ? text(item.highlight, language) : "";
          return (
            <li key={`${text(item.title, "pt")}-${index}`} className={highlight ? "price highlighted" : "price"}>
              <h3>{text(item.title, language)}</h3>
              {highlight && <p className="price-tag">{highlight}</p>}
              <p className="price-value">{text(item.price, language)}</p>
              <p>{text(item.description, language)}</p>
              <ul>
                {item.features.map((feature, i) => (
                  <li key={`${text(feature, language)}-${i}`}>{text(feature, language)}</li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
