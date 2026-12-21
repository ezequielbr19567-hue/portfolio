import type { Metadata } from "next";
import { cookies } from "next/headers";
import { parseReality } from "@/lib/reality";
import { requestLanguage } from "@/lib/requestLanguage";

export const metadata: Metadata = {
  metadataBase: new URL("https://ezequielbr-portfolio.vercel.app"),
  icons: { icon: "/favicon.svg" },
  title: "Ezequiel",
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
