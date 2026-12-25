import type { Box, Ledge, View } from "@/lib/flight";

/** Painel que gruda na tela: o que há nele anda com ele. */
type Pinned = { element: Element; boxes: Box[] };
/** Em coordenadas da página. `boxes` é o que o Zefim não pode tapar; `ledges`, o alto dos cartões, só para o pouso. */
export type Page = { boxes: Box[]; ledges: Ledge[]; pinned: Pinned[] };

/** Lugares dele, enfeites e o que só aparece com o foco. */
const SKIP = "script, style, noscript, dialog, .voo, .sr-only, .focus-only:not(:focus-within), .zefim-pousado, .risco-edge, .risco-stars, #intro";
/** Tapam por inteiro: não há o que procurar dentro. */
const SOLID = "img, video, iframe, canvas, svg, input, textarea, select, button, .btn, .island-stage, .character3d, .orbit";
const LINK = "a, label, summary";
/** Peça pintada mais baixa que isto (etiqueta, chave) é um botãozinho, e não um cartão com respiro. */
const CHIP = 90;
/** A camada do voo: painel acima dela esconderia o Zefim. */
const LAYER = 2;

/** O alto do cartão, mesmo torto. */
function topOf(element: HTMLElement, rect: DOMRect, rotate: string): Ledge {
  const turn = ((parseFloat(rotate) || 0) * Math.PI) / 180, half = element.offsetWidth / 2, up = element.offsetHeight / 2;
  const x = (rect.left + rect.right) / 2, y = (rect.top + rect.bottom) / 2, sin = Math.sin(turn), cos = Math.cos(turn);
  return { left: x - half * cos + up * sin, leftY: y - half * sin - up * cos, right: x + half * cos + up * sin, rightY: y + half * sin - up * cos };
}

/** Textos (linha por linha), fotos, campos, botões e links, medidos uma vez. */
export function measurePage(root: HTMLElement): Page {
  const page: Page = { boxes: [], ledges: [], pinned: [] }, range = document.createRange();
  /** Lista e origem de quem está sendo medido: a página ou um painel preso. */
  type Into = { boxes: Box[]; x: number; y: number };
  const add = ({ boxes, x, y }: Into, rect: DOMRect) => {
    if (rect.width > 6 && rect.height > 6) boxes.push({ left: rect.left + x, top: rect.top + y, right: rect.right + x, bottom: rect.bottom + y });
  };
  const walk = (element: Element, into: Into) => {
    if (element.matches(SKIP)) return;
    const style = getComputedStyle(element);
    // `contents` não desenha caixa: valem os filhos.
    if (style.display !== "contents") {
      if (!element.checkVisibility({ visibilityProperty: true })) return;
      const rect = element.getBoundingClientRect();
      if (style.position === "sticky" || style.position === "fixed") {
        const boxes: Box[] = [];
        page.pinned.push({ element, boxes });
        into = { boxes, x: -rect.left, y: -rect.top };
        if (Number(style.zIndex) >= LAYER) return add(into, rect);
      }
      const painted = !/^(transparent|rgba\(.*, 0\))$/.test(style.backgroundColor) || style.backgroundImage !== "none";
      if (element.matches(SOLID) || (painted && rect.height < CHIP)) return add(into, rect);
      if (element.matches(LINK)) for (const line of element.getClientRects()) add(into, line);
      if (painted && into.boxes === page.boxes) {
        const { left, right, leftY, rightY } = topOf(element as HTMLElement, rect, style.rotate);
        page.ledges.push({ left: left + into.x, right: right + into.x, leftY: leftY + into.y, rightY: rightY + into.y });
      }
    }
    for (const node of element.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
      range.selectNodeContents(node);
      for (const line of range.getClientRects()) add(into, line);
    }
    for (const child of element.children) walk(child, into);
  };
  const into = { boxes: page.boxes, x: window.scrollX, y: window.scrollY };
  for (const child of root.children) walk(child, into);
  return page;
}

/** O que está perto da tela agora, em coordenadas dela. */
export function onScreen({ boxes, ledges, pinned }: Page, { height }: View): { boxes: Box[]; ledges: Ledge[] } {
  const { scrollX, scrollY } = window, seen = (top: number, bottom: number) => bottom > -100 && top < height + 100;
  const near = (box: Box, x: number, y: number) => ({ left: box.left + x, right: box.right + x, top: box.top + y, bottom: box.bottom + y });
  const stuck = pinned.flatMap(({ element, boxes: own }) => {
    const { left, top } = element.getBoundingClientRect();
    return own.map((box) => near(box, left, top));
  });
  return {
    boxes: boxes.map((box) => near(box, -scrollX, -scrollY)).concat(stuck).filter((box) => seen(box.top, box.bottom)),
    ledges: ledges
      .map((one) => ({ left: one.left - scrollX, right: one.right - scrollX, leftY: one.leftY - scrollY, rightY: one.rightY - scrollY }))
      .filter((one) => seen(one.leftY, one.rightY)),
  };
}
