import type { Metadata } from "next";
import { cookies } from "next/headers";
import { PROFILE } from "@/config/profile";
import { parseReality } from "@/lib/reality";
import { requestLanguage } from "@/lib/requestLanguage";

export const metadata: Metadata = {
  icons: { icon: "/brand.png", apple: "/brand.png" },
  title: "Roblox Studio — Builder & Luau Portfolio",
  description: "Mapas, ambientes e sistemas em Luau para Roblox. Explore projetos de construção e desenvolvimento e converse sobre seu próximo jogo.",
  openGraph: {
    type: "website",
    title: "Roblox Studio — Builder & Luau Portfolio",
    description: "Construção de mundos, direção visual e desenvolvimento em Luau.",
  },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const language = await requestLanguage();
  const reality = parseReality((await cookies()).get("reality")?.value);
  return (
    <html lang={language === "pt" ? "pt-BR" : "en"} data-reality={reality} suppressHydrationWarning>
      <body>
        {children}
        <noscript>
          <div className="noScriptNotice">
            {language === "pt" ? "Algumas animações precisam de JavaScript. Contato: " : "Some animations need JavaScript. Contact: "}
            <a href={`mailto:${PROFILE.email}`}>{PROFILE.email}</a>
          </div>
        </noscript>
      </body>
    </html>
  );
}
