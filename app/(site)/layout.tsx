import localFont from "next/font/local";
import { requestLanguage } from "@/lib/requestLanguage";
import "./fenda.css";

const display = localFont({ src: "./fonts/bricolage-grotesque-latin.woff2", variable: "--font-display", weight: "200 800", display: "swap" });
const body = localFont({ src: "./fonts/atkinson-hyperlegible-next-latin.woff2", variable: "--font-body", weight: "200 800", display: "swap" });

export default async function SiteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const language = await requestLanguage();
  return (
    <div className={`site ${display.variable} ${body.variable}`}>
      <a className="skip-link" href="/#projetos">{language === "pt" ? "Ir para os projetos" : "Skip to projects"}</a>
      {children}
    </div>
  );
}
