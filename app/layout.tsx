import type { Metadata } from "next";
import { headers } from "next/headers";
import { originFor } from "@/lib/areas";
import { requestLanguage } from "@/lib/requestLanguage";

export async function generateMetadata(): Promise<Metadata> {
  return {
    // As prévias de compartilhamento usam o endereço da visita: a área de jogos não cita o da página pessoal.
    metadataBase: new URL(originFor((await headers()).get("host"))),
    icons: { icon: "/favicon.svg" },
    title: "Ezequiel",
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const language = await requestLanguage();
  // Sempre "ceu" no servidor: a hora só existe no aparelho, e quem acerta é o script do layout do site.
  // Um valor fixo também impede o React de desfazer a noite ao atualizar a página.
  return (
    <html lang={language === "pt" ? "pt-BR" : "en"} data-reality="ceu" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        {children}
      </body>
    </html>
  );
}
