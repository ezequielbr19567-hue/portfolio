import { NextResponse } from "next/server";
import type { PortfolioContent } from "@/config/portfolio";
import { getPublicPortfolioContent } from "@/lib/contentStore";
import { bridgedContent } from "@/lib/ponte";
export const dynamic = "force-dynamic";
export const revalidate = 0;
const headers = { "Cache-Control": "no-store, max-age=0", "CDN-Cache-Control": "no-store" };
/** A resposta é pública: os campos do dono e o e-mail salvo não saem (o site usa config/profile.ts). */
function publicContent(content: PortfolioContent): PortfolioContent {
  const owner = Object.fromEntries(Object.keys(content.owner).map((key) => [key, ""])) as unknown as PortfolioContent["owner"];
  return { ...content, owner, links: { ...content.links, email: "" } };
}
export async function GET(request: Request) {
  try {
    const { content, source } = await (bridgedContent(request.headers.get("host")) ?? getPublicPortfolioContent)();
    return NextResponse.json({ content: publicContent(content), source }, {headers});
  } catch {
    return NextResponse.json({ error: "Content temporarily unavailable" }, {status:503, headers:{...headers,"Retry-After":"2"}});
  }
}
