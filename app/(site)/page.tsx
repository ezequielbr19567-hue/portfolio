import Contact from "@/components/fenda/Contact";
import Experience from "@/components/fenda/Experience";
import Footer from "@/components/fenda/Footer";
import Projects from "@/components/fenda/Projects";
import Proofs from "@/components/fenda/Proofs";
import Scene from "@/components/fenda/Scene";
import Skills from "@/components/fenda/Skills";
import TopBar from "@/components/fenda/TopBar";
import { PROFILE } from "@/config/profile";
import { text } from "@/lib/i18n";
import { loadPageContent } from "@/lib/pageContent";
import { pageFetcher } from "@/lib/pageFetcher";
import { requestLanguage } from "@/lib/requestLanguage";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [language, page] = await Promise.all([requestLanguage(), loadPageContent(pageFetcher())]);
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  return (
    <>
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
        <Experience language={language} />
        <Skills language={language} />
        <Contact language={language} page={page} />
      </main>
      <Footer language={language} />
      <svg className="edge-crack" viewBox="0 0 16 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points="10,0 5,14 12,27 3,43 11,58 6,73 12,86 8,100" />
      </svg>
    </>
  );
}
