"use client";

import { useEffect, useState } from "react";
import type { Language, RobloxGame } from "@/config/portfolio";
import { text } from "@/lib/i18n";
import { cleanDescription } from "@/lib/pageContent";
import { safeExternalUrl, safeMediaUrl } from "@/lib/urls";

type LiveGame = { id: number; name?: string; visits?: number; playing?: number };

export default function Games({ language, games }: { language: Language; games: RobloxGame[] }) {
  const [live, setLive] = useState<LiveGame[]>([]);
  const ids = games.map((game) => game.universeId?.trim()).filter(Boolean).join(",");
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);

  useEffect(() => {
    if (!ids) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    fetch(`/api/games?ids=${encodeURIComponent(ids)}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("games"))))
      .then((body) => setLive(Array.isArray(body.data) ? body.data : []))
      .catch(() => undefined)
      .finally(() => window.clearTimeout(timer));
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [ids]);

  const format = (value: number | undefined) =>
    value === undefined ? "—" : new Intl.NumberFormat(language === "pt" ? "pt-BR" : "en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);

  return (
    <section id="jogos" className="section section-wide">
      <h2>{t("Jogos em que trabalhei", "Games I worked on")}</h2>
      <ul className="games">
        {games.map((game, index) => {
          const stats = live.find((item) => String(item.id) === game.universeId?.trim());
          const name = stats?.name || text(game.label, language);
          const href = safeExternalUrl(game.url);
          const image = safeMediaUrl(game.image);
          return (
            <li key={`${name}-${index}`}>
              {image && <img className="world-image" src={image} alt="" loading="lazy" decoding="async" />}
              <h3>{href ? <a href={href} target="_blank" rel="noopener noreferrer">{name}</a> : name}</h3>
              <p>{text(game.role, language)}</p>
              {cleanDescription(game.contribution, language) && <p>{cleanDescription(game.contribution, language)}</p>}
              <p className="game-numbers">
                <span>{format(stats?.visits ?? game.manualVisits)} {t("visitas", "visits")}</span>
                <span>{format(stats?.playing)} {t("jogando agora", "playing now")}</span>
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
