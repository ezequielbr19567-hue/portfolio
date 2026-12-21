"use client";

import { useEffect, useRef, useState } from "react";
import type { Language } from "@/config/portfolio";

export default function VisitCounter({ language }: { language: Language }) {
  const [visits, setVisits] = useState<number | null>(null);
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    fetch("/api/visit", { method: "POST", signal: AbortSignal.timeout(8000) })
      .then((response) => response.json())
      .then((data) => {
        if (typeof data.visits === "number") setVisits(data.visits);
      })
      .catch(() => undefined);
  }, []);

  if (!visits) return null;
  const number = new Intl.NumberFormat(language === "pt" ? "pt-BR" : "en-US").format(visits);
  return <span>{number} {language === "pt" ? "visitas a este site" : "visits to this site"}</span>;
}
