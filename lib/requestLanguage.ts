import { cookies, headers } from "next/headers";
import type { Language } from "@/config/portfolio";
import { pickLanguage } from "./i18n";

export async function requestLanguage(): Promise<Language> {
  return pickLanguage((await cookies()).get("lang")?.value, (await headers()).get("accept-language"));
}
