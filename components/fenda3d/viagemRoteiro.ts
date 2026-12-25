import { tripAt } from "@/lib/viagem";
import type { TripScene } from "./viagemCena";

/** Recados da página para a cena. Os tempos são em ms desde a partida. */
export type Order =
  | { size: [width: number, height: number, density: number] }
  /** Espiar pela fenda: o espaço deriva devagar, sem o Zefim. */
  | { peek: boolean }
  | { go: { dawn: boolean; /** Há quanto tempo a página partiu. */ late?: number } }
  | { ready: number }
  | { skip: number };

type Loop = (run: () => void) => void;

/** Toca a cena no relógio da viagem. `loop` é o quadro da tela, da aba ou do worker. */
export function conduct(scene: TripScene, loop: Loop, onDrawn: () => void) {
  let start = 0, ready: number | null = null, skip: number | null = null, drawn = false, gone = false;
  let mode: "parada" | "espia" | "viaja" = "parada", odd = false;
  const shown = () => {
    if (drawn) return;
    drawn = true;
    onDrawn();
  };
  const travel = () => {
    if (gone) return;
    const now = performance.now() - start, state = tripAt(now, ready, skip);
    scene.draw(now, state);
    shown();
    if (state.phase !== "fim") loop(travel);
  };
  const peek = () => {
    if (gone || mode !== "espia") return;
    // Meia taxa de quadros basta para o que quase não anda.
    odd = !odd;
    if (odd) {
      scene.peek(performance.now());
      shown();
    }
    loop(peek);
  };
  return {
    tell(order: Order) {
      if ("size" in order) scene.resize(...order.size);
      else if ("ready" in order) ready = order.ready;
      else if ("skip" in order) skip = order.skip;
      else if ("go" in order) {
        mode = "viaja";
        scene.light(order.go.dawn);
        start = performance.now() - (order.go.late ?? 0);
        travel();
      } else if (mode !== "viaja" && order.peek !== (mode === "espia")) {
        mode = order.peek ? "espia" : "parada";
        peek();
      }
    },
    dispose() {
      gone = true;
      scene.dispose();
    },
  };
}
