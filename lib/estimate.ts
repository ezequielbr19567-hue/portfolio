import type { Language } from "@/config/portfolio";

/** Lê o preço escrito no painel ("R$ 250+ ou 10000+ Robux.") sem exigir um formato novo. */
export type Price = { brl: number | null; robux: number | null; from: boolean };
export type Total = { brl: number; robux: number; from: boolean; open: number };

const amount = (match: RegExpMatchArray | null) => (match ? Number(match[1].replace(/\./g, "")) : null);

export function parsePrice(value: string): Price {
  const brl = value.match(/R\$\s*(\d[\d.]*)\s*(\+)?/);
  const robux = value.match(/(\d[\d.]*)\s*(\+)?\s*Robux/i);
  return { brl: amount(brl), robux: amount(robux), from: Boolean(brl?.[2] || robux?.[2]) };
}

export function sumPrices(values: string[]): Total {
  return values.map(parsePrice).reduce<Total>(
    (total, price) => ({
      brl: total.brl + (price.brl ?? 0),
      robux: total.robux + (price.robux ?? 0),
      from: total.from || price.from,
      open: total.open + (price.brl === null && price.robux === null ? 1 : 0),
    }),
    { brl: 0, robux: 0, from: false, open: 0 },
  );
}

export function totalText(language: Language, total: Total) {
  const pt = language === "pt";
  const number = (value: number) => value.toLocaleString(pt ? "pt-BR" : "en-US");
  const parts: string[] = [];
  if (total.brl || total.robux) {
    const prefix = total.from ? (pt ? "a partir de " : "from ") : "";
    parts.push(`${prefix}R$ ${number(total.brl)} ${pt ? "ou" : "or"} ${number(total.robux)} Robux`);
  }
  if (total.open) parts.push(pt ? "itens a combinar" : "items to be agreed");
  return parts.join(" + ");
}

export function orderText(language: Language, names: string[], total: Total) {
  const list = names.map((name) => name.replace(/[.\s]+$/, "")).join(", ");
  return language === "pt"
    ? `Olá! Quero: ${list}. Estimativa: ${totalText(language, total)}.`
    : `Hi! I want: ${list}. Estimate: ${totalText(language, total)}.`;
}
