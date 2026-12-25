"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { emit, EVENTS } from "@/lib/events";
import { watchIdle } from "@/lib/idle";
import { isStill } from "@/lib/motion";
import { realityForHour } from "@/lib/reality";
import { hole, LIMIT, tear, tripAt, tripFor, type Trip } from "@/lib/viagem";
import { onHome } from "./home";
import { createVoyage, sizeOf, type Voyage } from "./viagem";
import "./viagem.css";

type Connection = { saveData?: boolean };
/** Só o caminho entre as áreas viaja. */
const LINKS = 'a[href^="/servicos"], a[href="/"]';
/** A fenda da página pessoal, por onde se espia o espaço. */
const RIFT = "[data-fenda]";
/** Espera pela cena da página nova, em ms, antes de chegar assim mesmo. */
const PATIENCE = 1600;
/** Sem gesto por este tempo, o espaço atrás da fenda descansa. */
const CALM_AFTER = 12_000;
/** O aro claro anda à frente do rasgo. */
const RIM = 0.055;
const soften = (k: number) => k * k * (3 - 2 * k);
const inGames = () => document.documentElement.dataset.area === "jogos";

/** A passagem entre a área pessoal e a de jogos: a tela rasga no lugar do clique e se abre do outro lado. */
export default function Trip3D() {
  const layer = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const path = usePathname();
  /** Quem está viajando ouve daqui que a página nova entrou. */
  const landed = useRef<(path: string) => void>(() => {});
  /** Procura a fenda na página que acabou de entrar. */
  const look = useRef<() => void>(() => {});

  useLayoutEffect(() => landed.current(path), [path]);
  useEffect(() => look.current(), [path]);

  useEffect(() => {
    const element = layer.current;
    if (!element || (navigator as { connection?: Connection }).connection?.saveData) return;
    const rim = element.firstElementChild as HTMLElement, view = element.lastElementChild as HTMLElement;
    let voyage: Voyage | null = null, unable = false, stop: (() => void) | null = null;
    let rift: HTMLElement | null = null, seen = false, awake = true;

    /** Monta a cena antes do clique: na fenda, se ela está na página, ou já na camada da viagem. */
    const prepare = (host: HTMLElement = rift ?? view) => {
      if (voyage || unable || isStill()) return;
      voyage = createVoyage(host, () => {
        unable = true;
        voyage = null;
      });
      peek();
      router.prefetch(inGames() ? "/" : "/servicos");
    };
    const peek = () => {
      if (!stop) voyage?.tell({ peek: Boolean(rift) && seen && awake && !document.hidden });
    };

    // A fenda perto da tela já monta a cena; à vista, o espaço se mexe.
    const close = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting) && !stop) prepare();
    }, { rootMargin: "600px" });
    const sight = new IntersectionObserver((entries) => {
      seen = entries[entries.length - 1].isIntersecting;
      peek();
    });
    const sizes = new ResizeObserver(() => {
      if (rift && !stop) voyage?.tell({ size: sizeOf(rift) });
    });
    const rest = watchIdle(CALM_AFTER, () => { awake = false; peek(); }, () => { awake = true; peek(); });
    look.current = () => {
      [close, sight, sizes].forEach((observer) => observer.disconnect());
      rift = document.querySelector<HTMLElement>(RIFT);
      seen = false;
      if (rift) [close, sight, sizes].forEach((observer) => observer.observe(rift!));
    };
    look.current();

    const travel = (trip: Trip, at: { x: number; y: number }) => {
      prepare(view);
      const started = performance.now(), before = location.pathname, target = new URL(trip.to, location.href);
      let ready: number | null = null, skip: number | null = null, asked: number | null = null, entered = false, frame = 0, wait = 0, unhome = () => {};
      const elapsed = () => performance.now() - started;
      const open = () => {
        if (ready !== null || !stop) return;
        ready = elapsed();
        voyage?.tell({ ready });
      };
      // Dois quadros: a página nova já foi pintada por baixo.
      const arrive = () => requestAnimationFrame(() => requestAnimationFrame(open));
      landed.current = (now) => {
        if (now === before) return;
        entered = true;
        landed.current = () => {};
        wait = window.setTimeout(arrive, PATIENCE);
        unhome = onHome((home) => {
          if (home) arrive();
        });
      };

      const hurry = (event: Event) => {
        if (event instanceof KeyboardEvent) {
          if (event.ctrlKey || event.metaKey || event.altKey || /^F\d/.test(event.key)) return;
          event.preventDefault();
          if (event.repeat) return;
        }
        if (skip !== null || elapsed() < 250) return;
        skip = elapsed();
        voyage?.tell({ skip });
      };
      const resize = () => voyage?.tell({ size: sizeOf(view) });
      const leave = () => stop?.();
      stop = () => {
        stop = null;
        landed.current = () => {};
        cancelAnimationFrame(frame);
        window.clearTimeout(wait);
        unhome();
        window.removeEventListener("keydown", hurry, true);
        window.removeEventListener("resize", resize);
        window.removeEventListener("popstate", leave);
        element.removeEventListener("pointerdown", hurry);
        delete element.dataset.on;
        rim.style.clipPath = view.style.clipPath = "";
        voyage?.dispose();
        voyage = null;
        look.current();
      };

      const step = () => {
        const now = elapsed(), { phase, at: k } = tripAt(now, ready, skip), { innerWidth: width, innerHeight: height } = window;
        element.dataset.on = phase;
        if (phase === "abre") {
          view.style.clipPath = tear(at, soften(k), width, height);
          rim.style.clipPath = tear(at, soften(k) + RIM, width, height);
        } else if (phase === "dobra") rim.style.clipPath = view.style.clipPath = "";
        else {
          const middle = { x: width / 2, y: height / 2 }, open = soften(k) * (1 + RIM);
          view.style.clipPath = hole(middle, open, width, height);
          rim.style.clipPath = hole(middle, open - RIM, width, height);
        }
        // Só com a tela coberta a página troca.
        if (phase !== "abre" && asked === null) {
          asked = now;
          router.push(trip.to);
        }
        // A página nova não veio: a navegação comum assume. Se veio com a aba escondida, é só abrir.
        if (ready === null && asked !== null && now - asked > LIMIT) {
          if (!entered) return location.assign(trip.to);
          open();
        }
        if (phase !== "fim") {
          frame = requestAnimationFrame(step);
          return;
        }
        stop?.();
        const goal = document.getElementById(decodeURIComponent(target.hash.slice(1))) ?? document.querySelector("h1");
        goal?.setAttribute("tabindex", "-1");
        goal?.focus({ preventScroll: true });
      };
      window.addEventListener("keydown", hurry, true);
      window.addEventListener("resize", resize);
      window.addEventListener("popstate", leave);
      element.addEventListener("pointerdown", hurry);
      voyage?.moveTo(view);
      voyage?.tell({ go: { dawn: trip.direction === -1 && realityForHour(new Date().getHours()) === "ceu" } });
      emit(EVENTS.viagem, { direction: trip.direction });
      step();
    };

    // Na janela e antes de todos: o link do Next não chega a ver o clique que vira viagem.
    const click = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a");
      if (!link || unable || isStill()) return;
      if (stop) return event.preventDefault();
      const trip = tripFor(event, { href: link.href, target: link.target, download: link.hasAttribute("download") }, location.href);
      // No endereço só dos jogos a raiz já é a página de jogos.
      if (!trip || (trip.direction === 1) === inGames()) return;
      event.preventDefault();
      event.stopPropagation();
      // Do lado da fenda, é ela que se abre; nos outros links, o lugar do clique.
      const hole = link.closest("section")?.querySelector(RIFT) ?? (event.clientX || event.clientY ? null : link), rect = hole?.getBoundingClientRect();
      travel(trip, rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : { x: event.clientX, y: event.clientY });
    };
    const near = (event: Event) => {
      if ((event.target as Element | null)?.closest?.(LINKS)) prepare();
    };
    const events = ["pointerover", "pointerdown", "focusin"] as const;
    window.addEventListener("click", click, true);
    document.addEventListener("visibilitychange", peek);
    events.forEach((name) => document.addEventListener(name, near, { passive: true }));
    return () => {
      window.removeEventListener("click", click, true);
      document.removeEventListener("visibilitychange", peek);
      events.forEach((name) => document.removeEventListener(name, near));
      [close, sight, sizes].forEach((observer) => observer.disconnect());
      rest();
      look.current = () => {};
      stop?.();
      voyage?.dispose();
    };
    // `router` é o mesmo durante a vida da página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="viagem" ref={layer} aria-hidden="true">
      <div className="viagem-rim" />
      <div className="viagem-view" />
    </div>
  );
}
