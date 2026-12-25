import { NextResponse } from "next/server";
import { getPublicPortfolioContent } from "@/lib/contentStore";
import { bridgedContent } from "@/lib/ponte";
import { driveId } from "@/lib/urls";

export const dynamic = "force-dynamic";

/** Cada resposta leva um pedaço: a hospedagem limita o tamanho, e o navegador pede o próximo enquanto toca. */
const PART = 4 * 1024 * 1024;
const PASSED = ["Content-Type", "Content-Length", "Content-Range", "Accept-Ranges"];

function partOf(range: string | null) {
  const asked = /^bytes=(\d{1,15})-(\d{0,15})$/.exec(range ?? "");
  if (!asked) return null;
  const from = Number(asked[1]);
  return `bytes=${from}-${Math.min(asked[2] ? Number(asked[2]) : Infinity, from + PART - 1)}`;
}

/**
 * Os vídeos dos mapas ficam no Google Drive do dono, e a página do Google mostra a conta dele.
 * Por aqui o visitante recebe só o arquivo, e só dos vídeos que estão no site.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const refuse = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 10_000);
  try {
    const { content } = await (bridgedContent(request.headers.get("host")) ?? getPublicPortfolioContent)();
    const videos = [...[...content.builderProjects, ...content.programmerProjects].map((item) => item.video), ...content.media.filter((item) => item.type === "video").map((item) => item.url)];
    if (!id || !videos.some((url) => driveId(url) === id)) return refuse("Not found", 404);
    const range = partOf(request.headers.get("range"));
    const file = await fetch(`https://drive.usercontent.google.com/download?id=${id}&export=download`, {
      cache: "no-store", signal: stop.signal, ...(range ? { headers: { Range: range } } : {}),
    });
    if (!file.ok || !file.headers.get("content-type")?.startsWith("video/")) {
      await file.body?.cancel();
      throw new Error(`Video unavailable (${file.status})`);
    }
    const headers = new Headers({ "Cache-Control": "private, max-age=86400" });
    for (const name of PASSED) if (file.headers.has(name)) headers.set(name, file.headers.get(name)!);
    return new Response(file.body, { status: file.status, headers });
  } catch (error) {
    console.error(error);
    return refuse("Video temporarily unavailable", 502);
  } finally {
    clearTimeout(timer);
  }
}
