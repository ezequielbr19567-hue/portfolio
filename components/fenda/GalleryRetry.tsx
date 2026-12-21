"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Language } from "@/config/portfolio";
import { requestContent } from "@/lib/contentClient";

/** O banco falhou na renderização: tenta de novo no navegador e recarrega a página quando responder. */
export default function GalleryRetry({ language, message }: { language: Language; message?: string }) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const cancel = useRef<AbortController | null>(null);
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);

  useEffect(() => {
    const controller = new AbortController();
    cancel.current = controller;
    let timer = 0;
    let tries = 0;
    setLoading(true);
    const run = async () => {
      tries += 1;
      try {
        const result = await requestContent(controller.signal);
        if (controller.signal.aborted) return;
        if (result.source === "saved") {
          setLoading(false);
          router.refresh();
          return;
        }
      } catch {
        if (controller.signal.aborted) return;
      }
      if (tries < 3) timer = window.setTimeout(run, tries * 1500);
      else setLoading(false);
    };
    timer = window.setTimeout(run, 1000);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [attempt, router]);

  return (
    <section className="section retry">
      <p role="status">{message ?? t("Os projetos não carregaram agora.", "The projects didn't load just now.")}</p>
      <button type="button" className="btn" disabled={loading} onClick={() => setAttempt((value) => value + 1)}>
        {t("Tentar novamente", "Try again")}
      </button>
    </section>
  );
}
