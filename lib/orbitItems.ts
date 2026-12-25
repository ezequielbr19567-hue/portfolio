import type { OrbitItem } from "@/components/fenda/Orbit";
import type { Language, PortfolioCard } from "@/config/portfolio";
import { text } from "./i18n";
import { worldName } from "./pageContent";
import { imageSet, smallImage } from "./smallImage";
import { safeMediaUrl } from "./urls";

/** Mais que isto e um caco tapa o outro. */
const MOST = 7;

/** O lugar de cada mapa na galeria: a órbita aponta para cá. */
export const worldId = (index: number) => `mundo-${index + 1}`;

/** Os primeiros mapas com foto, prontos para girar; `page` é a página da galeria. */
export function orbitItems(worlds: PortfolioCard[], language: Language, page = ""): OrbitItem[] {
  return worlds.flatMap((world, index) => {
    const image = safeMediaUrl(world.image);
    if (!image) return [];
    const title = (text(world.title, language) || text(world.title, language === "pt" ? "en" : "pt")).trim();
    const name = title ? worldName(title, language).name : language === "pt" ? `Construção ${index + 1}` : `Build ${index + 1}`;
    const small = smallImage(image, 384);
    return [{ href: `${page}#${worldId(index)}`, image: small, imageSet: imageSet(image, [256, 384, 640]), whole: small === image ? undefined : image, label: language === "pt" ? `Ver o mapa ${name}` : `See the map ${name}` }];
  }).slice(0, MOST);
}
