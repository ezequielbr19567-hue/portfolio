import type { Metadata } from "next";
import Contact from "@/components/fenda/Contact";
import Experience from "@/components/fenda/Experience";
import Footer from "@/components/fenda/Footer";
import HomeMark from "@/components/fenda/HomeMark";
import Intro from "@/components/fenda/Intro";
import Portal from "@/components/fenda/Portal";
import Projects from "@/components/fenda/Projects";
import Proofs from "@/components/fenda/Proofs";
import RiscoEdge from "@/components/fenda/RiscoEdge";
import RiscoStars from "@/components/fenda/RiscoStars";
import Scene from "@/components/fenda/Scene";
import Skills from "@/components/fenda/Skills";
import TopBar from "@/components/fenda/TopBar";
import { PROFILE } from "@/config/profile";
import { text } from "@/lib/i18n";
import { INTRO_SCRIPT } from "@/lib/intro";
import { loadPageContent } from "@/lib/pageContent";
import { pageFetcher } from "@/lib/pageFetcher";
import { requestLanguage } from "@/lib/requestLanguage";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const pt = (await requestLanguage()) === "pt";
  const title = `Ezequiel Brasil Pothin Filho: ${pt ? "estágio em TI ou administrativo" : "internship in IT or administration"}`;
  const description = pt
    ? "Planilhas no Excel, automação no Power Automate e programação em Luau: projetos, experiência como aprendiz e contato."
    : "Excel spreadsheets, Power Automate automation and Luau programming: projects, experience as an apprentice and contact.";
  return { title, description, openGraph: { type: "website", title, description } };
}

export default async function Home() {
  const [language, page] = await Promise.all([requestLanguage(), loadPageContent(pageFetcher())]);
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  return (
    <>
      <a className="skip-link" href="/#projetos">{t("Ir para os projetos", "Skip to projects")}</a>
      <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      <Intro language={language}>
        <img src="/art/zefim.webp" alt="" width={555} height={363} />
      </Intro>
      <HomeMark />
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
        <Projects language={language} />
        <Portal language={language} page={page} />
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
      <RiscoEdge />
      <RiscoStars />
    </>
  );
}
