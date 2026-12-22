import type { Box, View } from "@/lib/flight";

/** Caixas em coordenadas da página; `pinned` são os painéis que grudam na tela e mudam de lugar com a rolagem. */
export type Page = { boxes: Box[]; pinned: Element[] };

/** Textos e peças com fundo próprio, medidos uma vez. */
export function measurePage(root: HTMLElement): Page {
  const boxes: Box[] = [], pinned: Element[] = [], range = document.createRange(), { scrollX, scrollY } = window;
  const add = (rect: DOMRect, kind: Box["kind"]) => {
    if (rect.width > 6 && rect.height > 6) boxes.push({ left: rect.left + scrollX, top: rect.top + scrollY, right: rect.right + scrollX, bottom: rect.bottom + scrollY, kind });
  };
  const walk = (element: Element) => {
    // A ilha e o ninho do contato são lugares dele, não obstáculos.
    if (element.matches("script, style, noscript, dialog, .voo, .sr-only, .island-stage, .character3d, .zefim-pousado")) return;
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || style.position === "fixed") return;
    // `contents` não desenha caixa: valem os filhos.
    const boxed = style.display !== "contents";
    if (boxed && style.position === "sticky") {
      pinned.push(element);
      return;
    }
    const media = /^(IMG|VIDEO|IFRAME|CANVAS|INPUT|TEXTAREA|SELECT)$/.test(element.tagName);
    const painted = !/^(transparent|rgba\(.*, 0\))$/.test(style.backgroundColor) || style.backgroundImage !== "none";
    if (media || (boxed && painted)) {
      add(element.getBoundingClientRect(), "solid");
      // Dentro de um cartão ele já some por inteiro: não há texto a proteger.
      return;
    }
    if (Array.from(element.childNodes).some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())) {
      range.selectNodeContents(element);
      add(range.getBoundingClientRect(), "text");
      return;
    }
    for (const child of element.children) walk(child);
  };
  for (const child of root.children) walk(child);
  return { boxes, pinned };
}

/** Os que estão perto da tela agora, em coordenadas dela. */
export function onScreen({ boxes, pinned }: Page, { height }: View): Box[] {
  const { scrollX, scrollY } = window;
  const stuck = pinned.map((element): Box => {
    const { left, top, right, bottom } = element.getBoundingClientRect();
    return { left, top, right, bottom, kind: "solid" };
  });
  return boxes
    .filter((box) => box.bottom > scrollY - 100 && box.top < scrollY + height + 100)
    .map((box) => ({ left: box.left - scrollX, right: box.right - scrollX, top: box.top - scrollY, bottom: box.bottom - scrollY, kind: box.kind }))
    .concat(stuck.filter((box) => box.bottom > -100 && box.top < height + 100));
}
