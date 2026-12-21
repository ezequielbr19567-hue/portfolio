"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { Language } from "@/config/portfolio";
import { writeCookie } from "@/lib/cookie";

export default function LanguageSwitch({ language }: { language: Language }) {
  const router = useRouter();

  function choose(next: Language) {
    writeCookie("lang", next);
    router.refresh();
  }

  useEffect(() => {
    document.documentElement.dataset.hydrated = "";
    // Escolha salva pela versão anterior do site: aproveitada uma vez.
    try {
      const old = window.localStorage.getItem("portfolio-language");
      if (old !== "pt" && old !== "en") return;
      window.localStorage.removeItem("portfolio-language");
      if (!/(^|;\s*)lang=/.test(document.cookie)) choose(old);
    } catch {}
    // só na primeira montagem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="switch" role="group" aria-label={language === "pt" ? "Idioma" : "Language"}>
      {(["pt", "en"] as const).map((item) => (
        <button key={item} type="button" aria-pressed={language === item} onClick={() => choose(item)}>
          {item.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
