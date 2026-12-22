import type { Metadata } from "next";
import Controls from "@/components/fenda/Controls";
import Gallery from "@/components/fenda/Gallery";
import GalleryRetry from "@/components/fenda/GalleryRetry";
import Games from "@/components/fenda/Games";
import MoreMedia from "@/components/fenda/MoreMedia";
import Prices from "@/components/fenda/Prices";
import Reviews from "@/components/fenda/Reviews";
import RiscoStars from "@/components/fenda/RiscoStars";
import VisitCounter from "@/components/fenda/VisitCounter";
import Character3D from "@/components/fenda3d/Character3D";
import { FIXED_WORLDS } from "@/config/worlds";
import { extraMedia, galleryItems, loadPageContent, visibleGames } from "@/lib/pageContent";
import { pageFetcher } from "@/lib/pageFetcher";
import { requestLanguage } from "@/lib/requestLanguage";
import { safeExternalUrl } from "@/lib/urls";

/*
 * Página para clientes de mapas. Separada do currículo de propósito:
 * só "Ezequiel", sem config/profile.ts e sem link de volta para a página inicial.
 */
export const dynamic = "force-dynamic";

const DESCRIPTION = "Mapas e sistemas para jogos no Roblox: valores, contato e avaliações.";

export const metadata: Metadata = {
  title: "Mapas para Roblox | Ezequiel",
  description: DESCRIPTION,
  openGraph: { type: "website", title: "Mapas para Roblox | Ezequiel", description: DESCRIPTION },
};

export default async function Services() {
  const [language, page] = await Promise.all([requestLanguage(), loadPageContent(pageFetcher())]);
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  const content = page.status === "ok" ? page.content : null;
  const discord = safeExternalUrl(content?.links.discord);
  const roblox = safeExternalUrl(content?.links.roblox);
  const games = content ? visibleGames(content) : [];
  return (
    <>
      <header className="topbar">
        <span className="topbar-name">Ezequiel</span>
        <Controls language={language} />
      </header>
      <main className="games-area">
        <section className="section services-hero">
          <div>
            <h1>{t("Mapas para Roblox", "Roblox maps")}</h1>
            <p className="tagline">{t("Construo mapas e sistemas em Luau para o seu jogo.", "I build maps and Luau systems for your game.")}</p>
            <p className="hero-actions">
              {discord && <a className="btn btn-primary" href={discord} target="_blank" rel="noopener noreferrer">{t("Chamar no Discord", "Message me on Discord")}</a>}
              {roblox && <a className="btn" href={roblox} target="_blank" rel="noopener noreferrer">{t("Perfil no Roblox", "Roblox profile")}</a>}
            </p>
          </div>
          <Character3D label={t("Zefim, o dragão. Toque para chamar.", "Zefim the dragon. Tap to call it.")}>
            <img src="/art/zefim.webp" alt="" width={555} height={363} />
          </Character3D>
        </section>
        <Gallery language={language} items={[...FIXED_WORLDS, ...(content ? galleryItems(content) : [])]} />
        {content ? (
          <>
            <MoreMedia language={language} media={extraMedia(content)} />
            {games.length > 0 && <Games language={language} games={games} />}
            <Prices language={language} prices={content.prices} />
          </>
        ) : (
          <GalleryRetry language={language} message={t("Os mundos e os valores não carregaram agora.", "The worlds and prices didn't load just now.")} />
        )}
        <Reviews language={language} />
      </main>
      <footer className="footer">
        <span>Ezequiel</span>
        <VisitCounter language={language} />
      </footer>
      <RiscoStars />
    </>
  );
}
