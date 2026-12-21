import type { Metadata } from "next";
import Contact from "@/components/fenda/Contact";
import Experience from "@/components/fenda/Experience";
import Footer from "@/components/fenda/Footer";
import Gallery from "@/components/fenda/Gallery";
import GalleryRetry from "@/components/fenda/GalleryRetry";
import Intro from "@/components/fenda/Intro";
import Games from "@/components/fenda/Games";
import MoreMedia from "@/components/fenda/MoreMedia";
import Projects from "@/components/fenda/Projects";
import Proofs from "@/components/fenda/Proofs";
import Scene from "@/components/fenda/Scene";
import Skills from "@/components/fenda/Skills";
import TopBar from "@/components/fenda/TopBar";
import Zefim from "@/components/fenda/Zefim";
import { PROFILE } from "@/config/profile";
import { text } from "@/lib/i18n";
import { INTRO_SCRIPT } from "@/lib/intro";
import { extraMedia, galleryItems, loadPageContent, visibleGames } from "@/lib/pageContent";
import { pageFetcher } from "@/lib/pageFetcher";
import { requestLanguage } from "@/lib/requestLanguage";

export const dynamic = "force-dynamic";

const TITLE = "Ezequiel Brasil Pothin Filho: mapas, sistemas e automações";
const DESCRIPTION = "Mapas no Roblox, automações e planilhas: projetos, resultados e contato.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { type: "website", title: TITLE, description: DESCRIPTION },
};

export default async function Home() {
  const [language, page] = await Promise.all([requestLanguage(), loadPageContent(pageFetcher())]);
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  const content = page.status === "ok" ? page.content : null;
  const games = content ? visibleGames(content) : [];
  return (
    <>
      <a className="skip-link" href="/#projetos">{t("Ir para os projetos", "Skip to projects")}</a>
      <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      <Intro language={language}>
        <Zefim language={language} decorative />
      </Intro>
      <TopBar language={language} />
      <main>
        <section className="hero">
          <div className="hero-text">
            <h1 id="titulo" tabIndex={-1}>{PROFILE.name}</h1>
            <p className="tagline">{text(PROFILE.tagline, language)}</p>
            <p className="hero-actions">
              <a className="btn btn-primary" href="#projetos">{t("Ver projetos", "See projects")}</a>
              <a className="btn" href="#contato">{t("Falar comigo", "Get in touch")}</a>
            </p>
          </div>
          <Scene language={language} />
        </section>
        <Proofs language={language} />
        <Projects language={language} page={page} />
        {content ? (
          <>
            <Gallery language={language} items={galleryItems(content)} />
            <MoreMedia language={language} media={extraMedia(content)} />
            {games.length > 0 && <Games language={language} games={games} />}
          </>
        ) : (
          <GalleryRetry language={language} />
        )}
        <Experience language={language} />
        <Skills language={language} />
        <Contact language={language} page={page} />
      </main>
      <Footer language={language} />
      <noscript>
        <div className="noScriptNotice">
          {t("Algumas animações precisam de JavaScript. Contato: ", "Some animations need JavaScript. Contact: ")}
          <a href={`mailto:${PROFILE.email}`}>{PROFILE.email}</a>
        </div>
      </noscript>
      <svg className="edge-crack" viewBox="0 0 16 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points="10,0 5,14 12,27 3,43 11,58 6,73 12,86 8,100" />
      </svg>
    </>
  );
}
