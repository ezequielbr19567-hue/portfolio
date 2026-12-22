"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  // O limite de erro não recebe o idioma da página: ele está no <html>.
  const english = typeof document !== "undefined" && document.documentElement.lang.startsWith("en");
  const t = (pt: string, en: string) => (english ? en : pt);
  return (
    <main className="contentRecovery">
      <div className="panel">
        <h1>{t("Vamos tentar novamente?", "Shall we try again?")}</h1>
        <p>{t("Não foi possível exibir esta página.", "This page couldn't be displayed.")}</p>
        <button type="button" className="btn btn-primary" onClick={reset}>{t("Tentar novamente", "Try again")}</button>
      </div>
    </main>
  );
}
