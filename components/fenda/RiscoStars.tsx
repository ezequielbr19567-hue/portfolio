"use client";

import { useEffect, useRef, useState } from "react";
import { emit, EVENTS, listen } from "@/lib/events";
import { watchIdle } from "@/lib/idle";
import { isStill } from "@/lib/motion";
import { chimeRun, covered, daySeed, glowAt, starField, type Box, type Star } from "./riscoLogic";
import "./risco.css";

/** O que uma estrela não pode tapar. Cartões com fundo já a escondem: ela fica atrás de tudo. */
const TEXT = ".site :is(h1, h2, h3, h4, p, li, a, button, label, input, textarea, select, summary, img, video, iframe, canvas, dt, dd, span, strong, time, table)";
const CHIME_EVERY = 7000;

/** Estrelas roxas da noite, nas margens e no alto. */
export default function RiscoStars() {
  const layer = useRef<HTMLDivElement>(null);
  const [stars, setStars] = useState<Star[]>([]);

  useEffect(() => {
    let width = 0, height = 0;
    const place = () => {
      // A barra do celular que some e volta não troca o céu de lugar.
      if (window.innerWidth === width && Math.abs(window.innerHeight - height) < 120) return;
      width = window.innerWidth;
      height = window.innerHeight;
      setStars(starField(daySeed(new Date()), document.documentElement.clientWidth, height));
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, []);

  useEffect(() => {
    const sky = layer.current;
    if (!sky || !stars.length) return;
    const dots = Array.from(sky.children) as HTMLElement[];
    const night = () => document.documentElement.dataset.reality === "vazio";
    let boxes: Box[] = [];
    let frame = 0, later = 0, turn = 0, first = 0;
    const lit: number[] = [];

    const hide = () => {
      frame = 0;
      stars.forEach((star, i) => dots[i].toggleAttribute("data-covered", covered(star, window.scrollY, boxes)));
    };
    const measure = () => {
      if (!night()) return;
      boxes = Array.from(document.querySelectorAll(TEXT), (element) => element.getBoundingClientRect())
        .filter((rect) => rect.width && rect.height)
        .map((rect) => ({ left: rect.left, right: rect.right, top: rect.top + window.scrollY, bottom: rect.bottom + window.scrollY }));
      hide();
    };
    const soon = () => {
      window.clearTimeout(later);
      later = window.setTimeout(measure, 250);
    };
    const onScroll = () => {
      if (!night()) return;
      frame ||= requestAnimationFrame(hide);
      soon();
    };

    let near: PointerEvent | null = null, glowing = 0;
    const onPointer = (event: PointerEvent) => {
      if (!night()) return;
      near = event;
      glowing ||= requestAnimationFrame(() => {
        glowing = 0;
        stars.forEach((star, i) => dots[i].style.setProperty("--glow", glowAt(star, near!.clientX, near!.clientY).toFixed(2)));
      });
    };

    // Descanso: quando o Zefim dorme, ou depois de um tempo sem gesto.
    let dozing = false, idle = false;
    const rest = () => sky.toggleAttribute("data-asleep", dozing || idle);
    const chime = () => {
      if (dozing || idle || !night() || document.hidden || isStill() || document.documentElement.dataset.intro) return;
      const visible = dots.flatMap((dot, i) => (dot.hasAttribute("data-covered") ? [] : [i]));
      chimeRun(visible, turn++).forEach((index, k) => {
        lit.push(
          window.setTimeout(() => {
            if (dozing || idle) return;
            dots[index].setAttribute("data-lit", "");
            emit(EVENTS.estrela, { index });
            lit.push(window.setTimeout(() => dots[index].removeAttribute("data-lit"), 700));
          }, k * 380),
        );
      });
      lit.splice(0, Math.max(0, lit.length - 12));
    };

    const off = [
      listen(EVENTS.voo, ({ state }) => {
        dozing = state === "sleep";
        rest();
      }),
      listen(EVENTS.reality, soon),
      watchIdle(12_000, () => { idle = true; rest(); }, () => { idle = false; rest(); }),
    ];
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });
    const sizes = new ResizeObserver(soon);
    sizes.observe(document.body);
    measure();
    first = window.setTimeout(chime, 2500);
    const beat = window.setInterval(chime, CHIME_EVERY);

    return () => {
      [first, later, ...lit].forEach((timer) => window.clearTimeout(timer));
      window.clearInterval(beat);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(glowing);
      sizes.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
      off.forEach((stop) => stop());
    };
  }, [stars]);

  return (
    <div className="risco-stars" ref={layer} aria-hidden="true">
      {stars.map((star, i) => (
        <i key={i} data-covered="" style={{ left: star.x - star.r, top: star.y - star.r, width: star.r * 2, height: star.r * 2, animationDelay: `${-(i % 7) * 0.6}s` }} />
      ))}
    </div>
  );
}
