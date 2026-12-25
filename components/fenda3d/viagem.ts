import type { Order } from "./viagemRoteiro";

export type Voyage = {
  tell(order: Order): void;
  /** Leva a cena, já montada, para outro lugar da página: da fenda para a tela inteira. */
  moveTo(host: HTMLElement): void;
  dispose(): void;
};

/** Tamanho e nitidez: borrado de velocidade não precisa de todos os pontos da tela. */
export function sizeOf(host: HTMLElement): [number, number, number] {
  return [Math.max(1, host.clientWidth), Math.max(1, host.clientHeight), Math.min(window.devicePixelRatio || 1, 1.5)];
}

/**
 * Prepara a cena da viagem dentro de `host`, num worker quando o navegador permite.
 * O canvas ganha `data-drawn` no primeiro quadro; `onFail` avisa que este aparelho não a desenha.
 */
export function createVoyage(host: HTMLElement, onFail: () => void): Voyage {
  let gone = false, close = () => {}, send: ((order: Order) => void) | null = null, canvas = document.createElement("canvas");
  // Quem clica antes de a cena existir não perde o recado; a partida leva o tempo que já correu.
  const waiting: { order: Order; since: number }[] = [];
  const open = (next: (order: Order) => void) => {
    send = next;
    for (const { order, since } of waiting.splice(0)) next("go" in order ? { go: { ...order.go, late: performance.now() - since } } : order);
  };
  const stars = window.innerWidth < 700 ? 560 : 900;
  const drawn = () => {
    canvas.dataset.drawn = "";
  };
  host.replaceChildren(canvas);

  async function runHere() {
    const [{ createTripScene }, { conduct }] = await Promise.all([import("./viagemCena"), import("./viagemRoteiro")]);
    if (gone) return;
    // Um canvas entregue ao worker não volta: aqui entra outro no lugar dele.
    const fresh = document.createElement("canvas"), place = canvas.parentElement ?? host;
    place.replaceChildren(fresh);
    canvas = fresh;
    const scene = createTripScene(fresh, stars);
    if (!scene) return onFail();
    scene.resize(...sizeOf(place));
    scene.warm();
    const trip = conduct(scene, (run) => requestAnimationFrame(run), drawn);
    close = trip.dispose;
    open(trip.tell);
  }
  const fallBack = () => {
    if (!gone) runHere().catch(onFail);
  };

  if (typeof Worker === "undefined" || !("transferControlToOffscreen" in canvas)) fallBack();
  else {
    const worker = new Worker(new URL("./viagem.worker.ts", import.meta.url), { type: "module" });
    close = () => worker.terminate();
    worker.onmessage = ({ data }) => {
      if (data === "pronta") open((order) => worker.postMessage(order));
      else if (data === "desenhou") drawn();
      else {
        worker.terminate();
        fallBack();
      }
    };
    worker.onerror = () => {
      worker.terminate();
      if (!send) fallBack();
    };
    const offscreen = canvas.transferControlToOffscreen();
    worker.postMessage({ canvas: offscreen, size: sizeOf(host), stars }, [offscreen]);
  }

  return {
    tell(order) {
      if (send) send(order);
      else waiting.push({ order, since: performance.now() });
    },
    moveTo(next) {
      next.replaceChildren(canvas);
      this.tell({ size: sizeOf(next) });
    },
    dispose() {
      gone = true;
      close();
      canvas.remove();
    },
  };
}
