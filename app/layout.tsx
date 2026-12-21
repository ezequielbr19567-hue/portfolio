import type { Metadata } from "next";
import { cookies } from "next/headers";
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
  const store = await cookies();
  const reality = parseReality(store.get("reality")?.value);
  const motion = store.get("motion")?.value === "off" ? "off" : undefined;
  return (
    <html lang={language === "pt" ? "pt-BR" : "en"} data-reality={reality} data-motion={motion} suppressHydrationWarning>
      <body>
        {children}
      </body>
    </html>
  );
}
