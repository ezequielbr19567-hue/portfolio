import { requestLanguage } from "@/lib/requestLanguage";

/** O aviso de 404. `home` é o início da área em que a pessoa estava: os jogos não apontam para o currículo. */
export default async function NotFoundView({ home }: { home: "/" | "/servicos" }) {
  const language = await requestLanguage();
  const t = (pt: string, en: string) => (language === "pt" ? pt : en);
  return (
    <main className="contentRecovery">
      <div className="panel">
        <h1>{t("Esta página não existe", "This page doesn't exist")}</h1>
        <p>{t("O endereço pode ter mudado ou estar escrito errado.", "The address may have changed or been mistyped.")}</p>
        <p><a className="btn btn-primary" href={home}>{t("Ir para o início", "Go to the home page")}</a></p>
      </div>
    </main>
  );
}
