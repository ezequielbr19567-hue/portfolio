import type { Language, PriceItem } from "@/config/portfolio";
import { text } from "@/lib/i18n";
import { cleanDescription, featureLabel } from "@/lib/pageContent";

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
              {cleanDescription(item.description, language) && <p>{cleanDescription(item.description, language)}</p>}
              <ul>
                {item.features.map((feature) => featureLabel(feature, language)).filter(Boolean).map((feature, i) => (
                  <li key={`${feature}-${i}`}>{feature}</li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
