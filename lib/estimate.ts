import type { Language } from "@/config/portfolio";

/** Lê o preço escrito no painel ("R$ 250+ ou 10000+ Robux.") sem exigir um formato novo. */
export type Price = { brl: number | null; robux: number | null; from: boolean };
/** `allBrl`/`allRobux`: todo pacote com preço informa essa moeda, então a soma nela é completa. */
export type Total = { brl: number; robux: number; from: boolean; open: number; allBrl: boolean; allRobux: boolean; robuxOnly: number };

const NUMBER = String.raw`(\d{1,3}(?:[.,]\d{3})+|\d+)`;
const DIGITS = String.raw`(?:\d{1,3}(?:[.,]\d{3})+|\d+)`;
/** Separador de faixa ("80 a 150", "1000-2000"): vale o primeiro número, como valor mínimo. */
const SEP = String.raw`(?:\s*[-–]\s*|\s+(?:a|até|to)\s+)`;
const BRL = new RegExp(String.raw`R\$\s*(${DIGITS})(${SEP}(?:R\$\s*)?${DIGITS}(?![\d.,]*\s*Robux))?\s*(\+)?`, "i");
const ROBUX = new RegExp(String.raw`(?<!R\$\s*|[\d.,])(${DIGITS})(${SEP}${DIGITS})?\s*(\+)?\s*Robux`, "i");
const STARTING = /a partir de|\bfrom\b/i;
const amount = (match: RegExpMatchArray | null) => (match ? Number(match[1].replace(/[.,]/g, "")) : null);

export function parsePrice(value: string): Price {
  const brl = value.match(BRL);
  const robux = value.match(ROBUX);
  const priced = Boolean(brl || robux);
  return { brl: amount(brl), robux: amount(robux), from: priced && Boolean(brl?.[2] || brl?.[3] || robux?.[2] || robux?.[3] || STARTING.test(value)) };
}

export function sumPrices(values: string[]): Total {
  return values.map(parsePrice).reduce<Total>(
    (total, price) => ({
      brl: total.brl + (price.brl ?? 0),
      robux: total.robux + (price.robux ?? 0),
      from: total.from || price.from,
      open: total.open + (price.brl === null && price.robux === null ? 1 : 0),
      allBrl: total.allBrl && (price.brl !== null || price.robux === null),
      allRobux: total.allRobux && (price.robux !== null || price.brl === null),
      // Pacotes sem preço em reais: a única parte que soma ao lado do total em R$.
      robuxOnly: total.robuxOnly + (price.brl === null ? (price.robux ?? 0) : 0),
    }),
    { brl: 0, robux: 0, from: false, open: 0, allBrl: true, allRobux: true, robuxOnly: 0 },
  );
}

export function totalText(language: Language, total: Total) {
  const pt = language === "pt";
  const number = (value: number) => value.toLocaleString(pt ? "pt-BR" : "en-US");
  const parts: string[] = [];
  if (total.brl || total.robux) {
    const prefix = total.from ? (pt ? "a partir de " : "from ") : "";
    const money = `R$ ${number(total.brl)}`;
    const coins = `${number(total.robux)} Robux`;
    // Só oferece "ou" quando as duas somas estão completas; sem moeda em comum, cada parte fica na sua.
    const value = total.allBrl && total.allRobux ? `${money} ${pt ? "ou" : "or"} ${coins}` : total.allBrl ? money : total.allRobux ? coins : `${money} + ${number(total.robuxOnly)} Robux`;
    parts.push(`${prefix}${value}`);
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
