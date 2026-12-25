"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { watchIdle } from "@/lib/idle";
import { isStill } from "@/lib/motion";
import { orbitAt } from "@/lib/orbita";

/** `whole` é a foto original, para quando a versão menor não vem. */
export type OrbitItem = { href: string; image: string; imageSet?: string; whole?: string; label: string };

/** Onde a volta começa, para um mapa abrir na frente. */
const START = Math.PI / 2 - 0.25;
/** Radianos por segundo quando ninguém mexe. */
const DRIFT = 0.1;
const CALM_AFTER = 12_000;
/** Menos que isto, em px, é clique; mais, é arrasto. */
const SLOP = 6;

/** A versão menor falhou: tenta a foto original; se nem ela abrir, só este caco sai da volta. */
function rescue(photo: HTMLImageElement) {
  const { whole } = photo.dataset;
  if (!whole) {
    photo.closest("li")!.hidden = true;
    return;
  }
  delete photo.dataset.whole;
  photo.removeAttribute("srcset");
  photo.src = whole;
}

const lookOf = (index: number, count: number, turn: number) => {
  const { x, y, depth, scale, layer } = orbitAt(index, count, turn);
  return {
    transform: `translate(${(x * 36).toFixed(2)}cqw, ${(y * 29).toFixed(2)}cqw) scale(${scale.toFixed(3)})`,
    zIndex: String(layer),
    opacity: (0.62 + depth * 0.38).toFixed(2),
  };
};

/** Os mapas dele, em cacos da fenda, girando ao redor de `children`. Arrastar gira; passar por cima segura. */
export default function Orbit({ items, label, children }: { items: OrbitItem[]; label: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = root.current;
    const cards = [...(element?.querySelectorAll<HTMLElement>("li") ?? [])];
    if (!element || !cards.length) return;
    let turn = START, speed = DRIFT, last = 0, frame = 0, seen = false, awake = true, hovered = false;
    let goal: number | null = null, from: { x: number; id: number } | null = null, dragged = 0;

    const place = () => cards.forEach((card, i) => Object.assign(card.style, lookOf(i, cards.length, turn)));
    const step = (now: number) => {
      frame = 0;
      const passed = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      if (goal !== null) turn += (goal - turn) * (1 - Math.exp(-passed * 7));
      else if (!from) {
        speed += ((hovered || !awake ? 0 : DRIFT) - speed) * (1 - Math.exp(-passed * 2.2));
        turn += speed * passed;
      }
      place();
      if (awake || Math.abs(speed) > 0.002) run();
    };
    const run = () => {
      if (!frame && seen && !isStill() && !document.hidden) frame = requestAnimationFrame(step);
    };

    const over = (event: PointerEvent) => {
      hovered = event.pointerType === "mouse" && Boolean((event.target as Element).closest("li"));
    };
    const out = () => (hovered = false);
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      from = { x: event.clientX, id: event.pointerId };
      dragged = 0;
      goal = null;
    };
    const move = (event: PointerEvent) => {
      if (!from || event.pointerId !== from.id) return;
      const by = event.clientX - from.x;
      dragged += Math.abs(by);
      if (dragged < SLOP) return;
      // Só depois de virar arrasto: antes disso o clique ainda é do mapa.
      if (!element.hasPointerCapture(from.id)) element.setPointerCapture(from.id);
      from.x = event.clientX;
      const turned = -by / (element.clientWidth * 0.36);
      turn += turned;
      speed = Math.max(-3, Math.min(3, turned * 40));
      run();
    };
    const up = () => (from = null);
    const click = (event: MouseEvent) => {
      // O Enter de quem usa o teclado chega com `detail` 0 e não tem nada com o arrasto de antes.
      if (dragged < SLOP || !event.detail) return;
      event.preventDefault();
      event.stopPropagation();
    };
    // Pelo teclado, o mapa em foco vem para a frente.
    const focus = (event: FocusEvent) => {
      const index = cards.findIndex((card) => card.contains(event.target as Node));
      if (index < 0 || !(event.target as Element).matches(":focus-visible")) return;
      const front = Math.PI / 2 - (index / cards.length) * Math.PI * 2;
      goal = front + Math.round((turn - front) / (Math.PI * 2)) * Math.PI * 2;
      if (isStill()) {
        turn = goal;
        place();
      } else run();
    };
    const blur = () => (goal = null);
    const failed = (event: Event) => rescue(event.target as HTMLImageElement);
    // A que falhou antes de a página acordar não avisa mais.
    element.querySelectorAll<HTMLImageElement>("li img").forEach((photo) => { if (photo.complete && !photo.naturalWidth) rescue(photo); });

    const sight = new IntersectionObserver((entries) => {
      seen = entries[entries.length - 1].isIntersecting;
      last = 0;
      run();
    });
    sight.observe(element);
    const rest = watchIdle(CALM_AFTER, () => (awake = false), () => { awake = true; last = 0; run(); });
    const events: [string, EventListener, boolean?][] = [
      ["pointerover", over as EventListener], ["pointerleave", out], ["pointerdown", down as EventListener], ["pointermove", move as EventListener],
      ["pointerup", up], ["pointercancel", up], ["focusin", focus as EventListener], ["focusout", blur], ["click", click as EventListener, true], ["error", failed, true],
    ];
    events.forEach(([name, handler, capture]) => element.addEventListener(name, handler, capture));
    document.addEventListener("visibilitychange", run);
    return () => {
      cancelAnimationFrame(frame);
      sight.disconnect();
      rest();
      events.forEach(([name, handler, capture]) => element.removeEventListener(name, handler, capture));
      document.removeEventListener("visibilitychange", run);
    };
  }, [items.length]);

  return (
    <div className="orbit" ref={root}>
      <div className="orbit-center">{children}</div>
      {items.length > 0 && (
        <ul aria-label={label}>
          {items.map((item, index) => (
            <li key={item.href} style={lookOf(index, items.length, START) as CSSProperties}>
              <a className="shard" data-shape={index % 5} href={item.href} aria-label={item.label} draggable={false}>
                <img src={item.image} srcSet={item.imageSet} data-whole={item.whole} sizes="(max-width: 900px) 34vw, 220px" alt="" loading="lazy" decoding="async" draggable={false} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
