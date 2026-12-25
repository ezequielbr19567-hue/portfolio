import { NextResponse } from "next/server";
import type { PortfolioContent } from "@/config/portfolio";
import { sourceOrigin } from "./areas";
import { isPortfolioContent } from "./contentValidation";
import type { Fetcher } from "./pageContent";
import { MAX_UPLOAD_BODY_BYTES, readBytes, rejectCrossOrigin } from "./security";
import { getAdminClient } from "./supabaseAdmin";

/*
 * O endereço só dos mapas não tem banco nem senhas. O que já é público (conteúdo, avaliações e visitas)
 * ele pede ao site principal, de servidor para servidor: no navegador só aparece o endereço dos mapas.
 */
const TIMEOUT = 8000;
const FRESH = 60_000;
let last: { origin: string; at: number; content: PortfolioContent } | null = null;

function sourceFor(host: string | null) {
  return getAdminClient() ? null : sourceOrigin(host, process.env.HOME_ORIGIN, process.env.VERCEL_PROJECT_PRODUCTION_URL);
}

async function publishedContent(origin: string) {
  const known = last?.origin === origin ? last : null;
  if (known && Date.now() - known.at < FRESH) return { content: known.content, source: "saved" as const };
  try {
    const response = await fetch(`${origin}/api/content`, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT) });
    const body = response.ok ? await response.json() : null;
    if (body?.source !== "saved" || !isPortfolioContent(body.content)) throw new Error("Published content unavailable");
    last = { origin, at: Date.now(), content: body.content };
    return { content: last.content, source: "saved" as const };
  } catch (error) {
    // Com o site principal fora do ar, a última versão conhecida ainda serve.
    if (known) return { content: known.content, source: "saved" as const };
    throw error;
  }
}

/** Leitura do conteúdo pelo site principal; nada quando este endereço tem banco próprio. */
export function bridgedContent(host: string | null): Fetcher | null {
  const origin = sourceFor(host);
  return origin ? () => publishedContent(origin) : null;
}

/** Repassa ao site principal um pedido público; nada quando este endereço tem banco próprio. */
export async function relay(request: Request, path: "/api/reviews" | "/api/visit"): Promise<NextResponse | null> {
  const origin = sourceFor(request.headers.get("host"));
  if (!origin) return null;
  const init: RequestInit = { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT) };
  if (request.method === "POST") {
    const forbidden = rejectCrossOrigin(request);
    if (forbidden) return forbidden;
    const read = await readBytes(request, MAX_UPLOAD_BODY_BYTES);
    if ("error" in read) return read.error;
    const type = request.headers.get("content-type");
    init.method = "POST";
    init.headers = { Origin: origin, ...(type ? { "Content-Type": type } : {}) };
    init.body = read.bytes;
  }
  try {
    const response = await fetch(origin + path, init);
    return NextResponse.json(await response.json(), { status: response.status, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Temporarily unavailable" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
