import type { Language, LocalizedText } from "@/config/portfolio";

export function text(value: LocalizedText | null | undefined, language: Language) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  return value[language] || value.en || value.pt || "";
}

export function setText(
  value: LocalizedText | null | undefined,
  language: Language,
  next: string
): LocalizedText {
  const current = typeof value === "string"
    ? { en: value, pt: value }
    : { en: value?.en || "", pt: value?.pt || "" };

  return { ...current, [language]: next };
}

export function detectLanguage(saved: string | null, languages: readonly string[]): Language {
  if (saved === "pt" || saved === "en") return saved;
  for (const locale of languages) {
    const base = locale.toLowerCase().split(/[-_]/)[0];
    if (base === "pt" || base === "en") return base;
  }
  return "en";
}

/** Idioma no servidor: cookie, depois o navegador; português se nada servir. */
export function pickLanguage(cookie: string | undefined, acceptLanguage: string | null): Language {
  if (cookie === "pt" || cookie === "en") return cookie;
  const preferred = (acceptLanguage || "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((param) => param.trim()).find((param) => param.startsWith("q="));
      return { base: tag.toLowerCase().split(/[-_]/)[0], q: q ? Number(q.slice(2)) : 1 };
    })
    .filter((item) => (item.base === "pt" || item.base === "en") && item.q > 0)
    .sort((a, b) => b.q - a.q)[0];
  return (preferred?.base as Language | undefined) ?? "pt";
}
