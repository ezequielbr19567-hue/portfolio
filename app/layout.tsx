import type { Metadata } from "next";
import { requestLanguage } from "@/lib/requestLanguage";

export const metadata: Metadata = {
  metadataBase: new URL("https://ezequielbr-portfolio.vercel.app"),
  icons: { icon: "/favicon.svg" },
  title: "Ezequiel",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const language = await requestLanguage();
  // Sempre "ceu" no servidor: a hora só existe no aparelho, e quem acerta é o script do layout do site.
  // Um valor fixo também impede o React de desfazer a noite ao atualizar a página.
  return (
    <html lang={language === "pt" ? "pt-BR" : "en"} data-reality="ceu" suppressHydrationWarning>
      <body>
        {children}
      </body>
    </html>
  );
}
