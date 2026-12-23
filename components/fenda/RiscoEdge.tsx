"use client";

import { useEffect, useRef, useState } from "react";
import { emit, EVENTS, listen, zefimSpot } from "@/lib/events";
import { isStill } from "@/lib/motion";
import { addRead, createCutter, readingFast, restoreRead } from "./riscoLogic";
import "./risco.css";

const SMILE = "0,9 4,12 7,10 10,17 14,12 18,17 21,10 24,12 28,9 24,20 18,25 10,25 4,20";
/** O sorriso do Risco em miniatura, para as reações fora da ilha. */
export const RiscoGrin = () => (
  <svg className="risco-grin" viewBox="0 0 28 28" aria-hidden="true">
    <polygon points="4,0 12,5 6,7" />
    <polygon points="24,0 16,5 22,7" />
    <polygon points={SMILE} />
  </svg>
);
export const RiscoShard = () => (
  <svg className="risco-shine" viewBox="0 0 16 24" aria-hidden="true">
    <polygon points="9,0 15,10 7,24 1,13" />
  </svg>
);

const CRACK = [[14, 0], [9, 34], [17, 66], [7, 104], [15, 140], [10, 172], [18, 206], [13, 216]];
/** Ponto da rachadura na altura `y`: é onde o caco daquela seção se encaixa. */
function crackX(y: number) {
  const i = CRACK.findIndex((point) => point[1] >= y);
  const [x0, y0] = CRACK[i - 1], [x1, y1] = CRACK[i];
  return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
}

const STORE = "risco-read";
/** Do arremesso do caco até a cabeçada. */
const THROW = 650;
/** Um puxão no meio da rolagem ainda vale quando a página para. */
const WISH = 4000;
/** Parado por este tempo, ele entende que a pessoa está lendo. */
const READ_AFTER = 900;
type Mood = "idle" | "shrink" | "peek" | "glad" | "laugh";

/** A casa do Risco fora da ilha: uma rachadura na borda que lê a página junto. */
export default function RiscoEdge() {
  const [keys, setKeys] = useState<string[]>([]);
  const [read, setRead] = useState<Set<string>>(new Set());
  const [mood, setMood] = useState<Mood>("idle");
  const [rain, setRain] = useState(false);
  const shard = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("main > section:not(.hero):not(.retry)"));
    const names = sections.map((section) => section.id || section.className);
    let stored: string | null = null;
    try {
      stored = sessionStorage.getItem(STORE);
    } catch {}
    let done = restoreRead(stored, names);
    setKeys(names);
    setRead(done);

    let settle = 0, stop = 0, rainOff = 0, cutting = 0;
    let flight = "home", wished = -WISH, teased = false;
    // Quem tem mais prioridade: a risada não é interrompida pela rolagem.
    let busyUntil = 0;
    const show = (next: Mood, ms: number, hold = false) => {
      if (!hold && performance.now() < busyUntil) return;
      busyUntil = hold ? performance.now() + ms : 0;
      window.clearTimeout(settle);
      setMood(next);
      if (ms) settle = window.setTimeout(() => setMood("idle"), ms);
    };

    // A seção que cruza o meio da tela é a que está sendo lida.
    const inView = new Set<Element>();
    const views = new IntersectionObserver((entries) => entries.forEach((entry) => (entry.isIntersecting ? inView.add(entry.target) : inView.delete(entry.target))), { rootMargin: "-45% 0px -45% 0px" });
    sections.forEach((section) => views.observe(section));

    function reading() {
      // Uma vez por visita, passado o meio da página, ele provoca sem ninguém pedir.
      const middle = window.scrollY + window.innerHeight / 2 > document.documentElement.scrollHeight / 2;
      if (performance.now() - wished < WISH) wished = throwShard(1) ? -WISH : wished;
      else if (middle && !teased && zefimSpot()?.calm) teased = throwShard(1);
      // No fim da página a última seção não chega ao meio: vale ela.
      const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      const index = bottom && window.scrollY > 0 ? sections.length - 1 : sections.findIndex((section) => inView.has(section));
      if (index < 0 || document.hidden) return show("idle", 0);
      const result = addRead(done, names[index], names);
      if (result.added) {
        done = result.read;
        setRead(done);
        try {
          sessionStorage.setItem(STORE, JSON.stringify([...done]));
        } catch {}
      }
      if (!result.completed) return show("peek", 2600);
      show("laugh", 2600, true);
      emit(EVENTS.risada);
      if (isStill()) return;
      setRain(true);
      rainOff = window.setTimeout(() => setRain(false), 1600);
    }

    let lastY = window.scrollY, lastAt = performance.now();
    function onScroll() {
      const now = performance.now();
      // Depois de uma pausa, a conta recomeça.
      const elapsed = Math.min(0.2, Math.max(0.016, (now - lastAt) / 1000));
      if (readingFast((window.scrollY - lastY) / elapsed, window.innerHeight)) show("shrink", 500);
      lastY = window.scrollY;
      lastAt = now;
      window.clearTimeout(stop);
      stop = window.setTimeout(reading, READ_AFTER);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    stop = window.setTimeout(reading, READ_AFTER);

    // O Risco atira um caco no Zefim, que o devolve com uma cabeçada.
    const cut = createCutter();
    /** Leva de volta à borda o caco que está no ar. */
    let recall: (() => void) | null = null;
    function throwShard(speed: number) {
      const piece = shard.current, zefim = zefimSpot();
      if (!piece || !zefim || isStill() || document.hidden || !cut(performance.now(), speed, flight)) return false;
      const { innerWidth: width, innerHeight: height } = window, reach = zefim.size * 0.6;
      // Chega pelo lado do Risco; se ali não há espaço, um pouco por cima.
      const x = Math.max(24, zefim.x - reach), y = zefim.y - Math.sqrt(Math.max(0, reach ** 2 - (zefim.x - x) ** 2)) * 0.8;
      const home = `translate(-16px, ${Math.min(height * 0.52 + 26, height - 236)}px)`, hit = `translate(${x - 7}px, ${y - 12}px)`;
      const up = Math.min(height * 0.52, y) - height * 0.12;
      piece.animate(
        [
          { transform: `${home} rotate(0deg) scale(0.6)`, opacity: 1 },
          { transform: `translate(${x * 0.5}px, ${up}px) rotate(300deg) scale(1.25)`, opacity: 1, offset: 0.5, easing: "ease-in" },
          { transform: `${hit} rotate(620deg) scale(1.25)`, opacity: 1 },
        ],
        { duration: THROW, easing: "ease-out", fill: "forwards" },
      );
      emit(EVENTS.caco, { x: Math.min(x, width), y, ms: THROW });
      recall = () => {
        recall = null;
        window.clearTimeout(cutting);
        const { transform } = getComputedStyle(piece);
        piece.getAnimations().forEach((move) => move.cancel());
        piece.animate([{ transform, opacity: 1 }, { transform: `${home} rotate(0deg) scale(0.6)`, opacity: 0 }], { duration: 320, easing: "ease-in" });
      };
      cutting = window.setTimeout(() => {
        recall = null;
        emit(EVENTS.corta);
        piece.getAnimations().forEach((move) => move.cancel());
        piece.animate(
          [
            { transform: `${hit} rotate(620deg) scale(1.5)`, opacity: 1 },
            { transform: `translate(${x * 0.45}px, ${up + 30}px) rotate(-300deg) scale(1.25)`, opacity: 1, offset: 0.55 },
            { transform: `${home} rotate(-900deg) scale(0.6)`, opacity: 1 },
          ],
          { duration: 480, easing: "linear" },
        );
        // Leva a pancada, se encolhe e só depois acha graça.
        cutting = window.setTimeout(() => {
          show("shrink", 520, true);
          cutting = window.setTimeout(() => {
            show("laugh", 1800, true);
            emit(EVENTS.risada);
          }, 520);
        }, 440);
      }, THROW);
      return true;
    }

    const off = [
      listen(EVENTS.voo, ({ state }) => (flight = state)),
      listen(EVENTS.rapido, ({ speed }) => {
        const passing = ["loose", "follow", "perch"].includes(flight) && !zefimSpot();
        if (speed >= 0.9 && !throwShard(speed) && passing) wished = performance.now();
      }),
      // O Zefim teve de sair: sem cabeçada não há batida nem risada.
      listen(EVENTS.desiste, () => recall?.()),
      // E-mail copiado ou avaliação enviada: o sorriso acende.
      listen(EVENTS.risada, () => show("glad", 1800)),
    ];

    return () => {
      [settle, stop, rainOff, cutting].forEach((timer) => window.clearTimeout(timer));
      views.disconnect();
      window.removeEventListener("scroll", onScroll);
      off.forEach((stopListening) => stopListening());
    };
  }, []);

  const full = keys.length > 0 && keys.every((key) => read.has(key));
  return (
    <div className="risco-edge" data-mood={mood} data-full={full || undefined} aria-hidden="true">
      <svg className="risco-art" viewBox="0 0 28 250" width="28" height="250">
        <polyline className="risco-crack" points={CRACK.join(" ")} />
        <g className="risco-eye">
          <polygon points="2,30 10,22 20,20 26,24 18,32 8,34" />
          <polygon className="risco-pupil" points="16,22 18,27 16,32 14,27" />
        </g>
        {keys.map((key, i) => {
          const y = 50 + ((i + 0.5) * 158) / keys.length, x = crackX(y);
          return <polygon key={key} className="risco-piece" data-lit={read.has(key) || undefined} points={`${x + 1},${y - 10} ${x + 7},${y - 1} ${x - 1},${y + 10} ${x - 6},${y + 2}`} />;
        })}
        <polygon className="risco-smile-edge" points={SMILE} transform="translate(0 220)" />
      </svg>
      <span className="risco-ticks">
        {keys.map((key) => (
          <i key={key} data-lit={read.has(key) || undefined} />
        ))}
      </span>
      {rain && (
        <span className="risco-rain">
          {Array.from({ length: 14 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 37) % 90}px`, animationDelay: `${(i % 5) * 70}ms` }} />
          ))}
        </span>
      )}
      <span className="risco-cut" ref={shard} />
    </div>
  );
}
