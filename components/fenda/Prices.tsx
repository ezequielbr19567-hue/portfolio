"use client";

import { useEffect, useRef, useState } from "react";
import { STYLE_NAMES } from "@/config/games";
import type { Language, PriceItem } from "@/config/portfolio";
import { orderText, sumPrices, totalText } from "@/lib/estimate";
import { text } from "@/lib/i18n";
import { isStill } from "@/lib/motion";
import { cardHighlight, cleanDescription, featureLabel, plainTitle, priceLabel } from "@/lib/pageContent";
import Maquette3D from "../fenda3d/Maquette3D";
import { planFor, styleFor, type Style } from "../fenda3d/maquetteData";

const STORE = "pedido";

/** Estilos de mapa do pacote; sem nenhum (ex.: "Sistemas"), ele não tem maquete. */
function stylesOf(item: PriceItem) {
  return [...new Set(item.features.map((feature) => styleFor(text(feature, "pt"))).filter((style): style is Style => style !== null))];
}

/** Valores que viram pedido: marque os pacotes, veja a maquete no estilo escolhido e copie a mensagem. */
export default function Prices({ language, prices, discord }: { language: Language; prices: PriceItem[]; discord?: string }) {
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  const titleOf = (item: PriceItem) => plainTitle(cleanDescription(item.title, language));
  const keys = prices.map((item, index) => `${text(item.title, "pt")}-${index}`);
  const [picked, setPicked] = useState<string[]>([]);
  const [shown, setShown] = useState(() => prices.findIndex((item) => stylesOf(item).length > 0));
  const [wanted, setWanted] = useState<Style>("studs");
  const [notice, setNotice] = useState("");
  const [no3d, setNo3d] = useState(false);
  const view = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(STORE) ?? "[]");
      if (Array.isArray(saved)) setPicked(keys.filter((key) => saved.includes(key)));
    } catch {
      /* sem armazenamento: o pedido só não é lembrado */
    }
    // Só na montagem: depois disso quem manda é a escolha na tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!prices.length) return null;

  function toggle(key: string, index: number) {
    const next = picked.includes(key) ? picked.filter((item) => item !== key) : [...picked, key];
    setPicked(next);
    if (stylesOf(prices[index]).length) setShown(index);
    setNotice("");
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
    } catch {
      /* navegação privada */
    }
  }

  /** No celular a maquete fica acima da lista: leva a pessoa até ela. */
  function see(index: number) {
    setShown(index);
    const box = view.current?.getBoundingClientRect();
    if (box && (box.top < 0 || box.bottom > window.innerHeight)) view.current?.scrollIntoView({ block: "start", behavior: isStill() ? "auto" : "smooth" });
  }

  const chosen = prices.filter((_, index) => picked.includes(keys[index]));
  const total = sumPrices(chosen.map((item) => priceLabel(item.price, language)));
  const message = chosen.length ? orderText(language, chosen.map(titleOf), total) : "";
  const current = prices[shown];
  const styles = current ? stylesOf(current) : [];
  const style = styles.includes(wanted) ? wanted : styles[0];
  const currentName = current ? titleOf(current) : "";

  return (
    <section id="precos" className="section section-wide">
      <h2>{t("Preços", "Pricing")}</h2>
      <div className="builder">
        <ul className="prices">
          {prices.map((item, index) => {
            const highlight = cardHighlight(item.highlight, language);
            const chosenNow = picked.includes(keys[index]);
            return (
              <li key={keys[index]} className={["price", highlight ? "highlighted" : "", chosenNow ? "chosen" : ""].join(" ").trim()}>
                <h3>{titleOf(item)}</h3>
                {highlight && <p className="price-tag">{highlight}</p>}
                <p className="price-value">{priceLabel(item.price, language)}</p>
                {cleanDescription(item.description, language) && <p>{cleanDescription(item.description, language)}</p>}
                <ul>
                  {item.features.map((feature) => featureLabel(feature, language)).filter(Boolean).map((feature, i) => (
                    <li key={`${feature}-${i}`}>{feature}</li>
                  ))}
                </ul>
                <div className="price-actions">
                  <label className="price-pick">
                    <input type="checkbox" checked={chosenNow} onChange={() => toggle(keys[index], index)} />
                    {t("Adicionar", "Add")}
                  </label>
                  {!no3d && stylesOf(item).length > 0 && (
                    <button type="button" className="btn" aria-pressed={shown === index} onClick={() => see(index)}>
                      {t("Ver exemplo 3D", "See 3D example")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="builder-panel">
          {style && (
            <div className="builder-view" ref={view}>
              <Maquette3D
                language={language}
                {...planFor(shown)}
                style={style}
                next={styles[(styles.indexOf(style) + 1) % styles.length]}
                label={`${t("Maquete 3D ilustrativa", "Illustrative 3D model")}: ${currentName}, ${STYLE_NAMES[style][language]}`}
                onFallback={() => setNo3d(true)}
              />
              {!no3d && (
                <div className="builder-styles" role="group" aria-label={t("Estilo do mapa", "Map style")}>
                  {styles.map((option) => (
                    <button key={option} type="button" className="toggle" aria-pressed={style === option} onClick={() => setWanted(option)}>
                      {STYLE_NAMES[option][language]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="builder-summary" data-empty={chosen.length ? undefined : ""}>
            <p className="builder-total" aria-live="polite">
              {chosen.length > 0 && <>{t("Estimativa:", "Estimate:")} <strong>{totalText(language, total)}</strong></>}
            </p>
            {message && (
              <>
                <div className="builder-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() =>
                      navigator.clipboard.writeText(message).then(
                        () => setNotice(t("Pedido copiado. Cole no Discord.", "Order copied. Paste it on Discord.")),
                        () => setNotice(message),
                      )
                    }
                  >
                    {t("Copiar pedido", "Copy order")}
                  </button>
                  {notice && discord && <a className="btn" href={discord} target="_blank" rel="noopener noreferrer">{t("Abrir o Discord", "Open Discord")}</a>}
                </div>
                <p role="status" className="builder-notice">{notice}</p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
