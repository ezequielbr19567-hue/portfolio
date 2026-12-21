"use client";

import { useRef, useState } from "react";
import type { Language } from "@/config/portfolio";

export default function CopyEmail({ email, language }: { email: string; language: Language }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef(0);
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);

  async function copy() {
    try {
      await navigator.clipboard.writeText(email);
      setStatus("copied");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setStatus("idle"), 3500);
    } catch {
      setStatus("failed");
    }
  }

  return (
    <>
      <button type="button" className="btn" onClick={copy}>
        {status === "copied" ? t("E-mail copiado", "E-mail copied") : t("Copiar e-mail", "Copy e-mail")}
      </button>
      <span role="status" className="copy-status">
        {status === "failed" ? t("Não deu para copiar. Selecione o endereço acima.", "Couldn't copy. Select the address above.") : ""}
      </span>
    </>
  );
}
