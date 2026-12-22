import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requestLanguage } from "@/lib/requestLanguage";

/*
 * Todo endereço desconhecido cai aqui, dentro do layout do site. Um app/not-found.tsx na raiz
 * levaria o CSS do site para todas as páginas, inclusive a administração.
 */
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await requestLanguage()) === "pt" ? "Página não encontrada | Ezequiel" : "Page not found | Ezequiel" };
}

export default function Lost() {
  notFound();
}
