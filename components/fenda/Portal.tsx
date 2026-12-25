import type { Language } from "@/config/portfolio";
import { orbitItems } from "@/lib/orbitItems";
import { galleryItems, type PageContent } from "@/lib/pageContent";
import GalleryRetry from "./GalleryRetry";
import Orbit from "./Orbit";

/** O pedaço de espaço no meio do currículo: os mapas giram em volta da fenda que leva à área de jogos. */
export default function Portal({ language, page }: { language: Language; page: PageContent }) {
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  const items = page.status === "ok" ? orbitItems(galleryItems(page.content), language, "/servicos") : [];
  return (
    <section className="portal" id="mapas" data-reality="vazio" aria-labelledby="mapas-titulo">
      <div className="portal-space">
        <div className="portal-inner">
          <div className="portal-text">
            <h2 id="mapas-titulo">{t("Também construo mundos no Roblox", "I also build worlds on Roblox")}</h2>
            <p>
              {t(
                "Fiz o mapa do Build a Bunker para um cliente americano, e o jogo chegou depois a 3,6 milhões de visitas. Ele e os outros mapas ficam numa área só de jogos, separada do currículo.",
                "I built the map of Build a Bunker for an American client, and the game later reached 3.6 million visits. It lives with my other maps in a games-only area, kept apart from this resume.",
              )}
            </p>
            <a className="btn btn-primary" href="/servicos">{t("Entrar na área de jogos", "Enter the games area")}</a>
            {page.status !== "ok" && <GalleryRetry language={language} message={t("As fotos dos mapas não carregaram agora.", "The map photos didn't load just now.")} />}
          </div>
          <Orbit items={items} label={t("Mapas", "Maps")}>
            <a className="rift" href="/servicos" tabIndex={-1} aria-hidden="true">
              <span className="rift-view" data-fenda="" />
            </a>
          </Orbit>
        </div>
      </div>
    </section>
  );
}
