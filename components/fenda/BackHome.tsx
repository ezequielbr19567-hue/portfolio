"use client";

import { useEffect, useState } from "react";
import type { Language } from "@/config/portfolio";
import { cameFromHome } from "@/lib/passagem";

/** O caminho de volta só existe para quem veio da página pessoal nesta aba. */
export default function BackHome({ language }: { language: Language }) {
  const [shown, setShown] = useState(false);
  useEffect(() => setShown(cameFromHome()), []);
  return shown ? <a className="topbar-back" href="/">{language === "pt" ? "Voltar ao portfólio" : "Back to portfolio"}</a> : null;
}
