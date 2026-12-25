import type { Metadata } from "next";
import { headers } from "next/headers";
import GamesArea from "@/components/fenda/GamesArea";
import Gallery from "@/components/fenda/Gallery";
import GalleryRetry from "@/components/fenda/GalleryRetry";
import Games from "@/components/fenda/Games";
import LanguageSwitch from "@/components/fenda/LanguageSwitch";
import MoreMedia from "@/components/fenda/MoreMedia";
import Prices from "@/components/fenda/Prices";
import Reviews from "@/components/fenda/Reviews";
import RiscoStars from "@/components/fenda/RiscoStars";
import VisitCounter from "@/components/fenda/VisitCounter";
import BackHome from "@/components/fenda/BackHome";
import Orbit from "@/components/fenda/Orbit";
import Character3D from "@/components/fenda3d/Character3D";
import { LEAD_PROOF } from "@/config/games";
import { text } from "@/lib/i18n";
import { orbitItems } from "@/lib/orbitItems";
import { extraMedia, galleryItems, loadPageContent, visibleGames } from "@/lib/pageContent";
import { pageFetcher } from "@/lib/pageFetcher";
import { GAMES_SCRIPT } from "@/lib/realityScript";
import { requestLanguage } from "@/lib/requestLanguage";
import { safeExternalUrl } from "@/lib/urls";

/*
 * Página para clientes de mapas. Separada do currículo de propósito:
 * só "Ezequiel", sem config/profile.ts e sem link para a página inicial, a não ser para quem veio dela.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const pt = (await requestLanguage()) === "pt";
  const title = pt ? "Mapas para Roblox | Ezequiel" : "Roblox maps | Ezequiel";
  const description = pt ? "Mapas e sistemas para jogos no Roblox: valores, contato e avaliações." : "Maps and systems for Roblox games: prices, contact and reviews.";
  return { title, description, openGraph: { type: "website", title, description } };
}

export default async function Services() {
  const host = (await headers()).get("host");
  // No endereço só dos mapas o conteúdo vem do site principal, que pode estar acordando: espera um pouco mais.
  const [language, page] = await Promise.all([requestLanguage(), loadPageContent(pageFetcher(host), 4000)]);
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  const content = page.status === "ok" ? page.content : null;
  const discord = safeExternalUrl(content?.links.discord);
  const roblox = safeExternalUrl(content?.links.roblox);
  const games = content ? visibleGames(content) : [];
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: GAMES_SCRIPT }} />
      <GamesArea />
      <header className="topbar">
        <span className="topbar-name">Ezequiel</span>
        <BackHome language={language} />
        <LanguageSwitch language={language} />
      </header>
      <main className="games-area">
        <section className="section services-hero">
          <div>
            <h1>{t("Mapas para Roblox", "Roblox maps")}</h1>
            <p className="tagline">{t("Construo mapas e sistemas em Luau para o seu jogo.", "I build maps and Luau systems for your game.")}</p>
            <p className="world-proof">{text(LEAD_PROOF, language)}</p>
            <p className="hero-actions">
              {discord && <a className="btn btn-primary" href={discord} target="_blank" rel="noopener noreferrer">{t("Chamar no Discord", "Message me on Discord")}</a>}
              {roblox && <a className="btn" href={roblox} target="_blank" rel="noopener noreferrer">{t("Perfil no Roblox", "Roblox profile")}</a>}
            </p>
          </div>
          <Orbit items={content ? orbitItems(galleryItems(content), language) : []} label={t("Mapas", "Maps")}>
            <Character3D label={t("Zefim, o dragão. Toque para chamar.", "Zefim the dragon. Tap to call it.")}>
              <img src="/art/zefim.webp" alt="" width={555} height={363} />
            </Character3D>
          </Orbit>
        </section>
        {content ? (
          <>
            <Gallery language={language} items={galleryItems(content)} />
            <MoreMedia language={language} media={extraMedia(content)} />
            {games.length > 0 && <Games language={language} games={games} />}
            <Prices language={language} prices={content.prices} discord={discord} />
          </>
        ) : (
          <GalleryRetry language={language} message={t("Os mundos e os valores não carregaram agora.", "The worlds and prices didn't load just now.")} />
        )}
        <Reviews language={language} />
        {discord && (
          <section className="section section-wide">
            <h2>{t("Quer um mapa para o seu jogo?", "Want a map for your game?")}</h2>
            <p className="hero-actions">
              <a className="btn btn-primary" href={discord} target="_blank" rel="noopener noreferrer">{t("Pedir orçamento no Discord", "Ask for a quote on Discord")}</a>
            </p>
          </section>
        )}
      </main>
      <footer className="footer">
        <span>Ezequiel</span>
        <VisitCounter language={language} />
      </footer>
      <RiscoStars />
    </>
  );
}
