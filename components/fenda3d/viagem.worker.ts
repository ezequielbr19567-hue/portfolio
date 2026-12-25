import { createTripScene } from "./viagemCena";
import { conduct, type Order } from "./viagemRoteiro";

/** O necessário do worker, sem trazer os tipos dele para o projeto inteiro. */
type Scope = {
  onmessage: ((event: MessageEvent) => void) | null;
  postMessage(message: "pronta" | "desenhou" | "falhou"): void;
  requestAnimationFrame?(run: () => void): number;
};
const scope = self as unknown as Scope;

type First = { canvas: OffscreenCanvas; size: [number, number, number]; stars: number };
let trip: ReturnType<typeof conduct> | null = null;

/*
 * A viagem é desenhada aqui para não engasgar enquanto a página nova é montada na linha principal.
 */
scope.onmessage = ({ data }: MessageEvent<First | Order>) => {
  if (!("canvas" in data)) return trip?.tell(data);
  try {
    const scene = createTripScene(data.canvas, data.stars);
    if (!scene) return scope.postMessage("falhou");
    scene.resize(...data.size);
    scene.warm();
    trip = conduct(scene, (run) => (scope.requestAnimationFrame ? scope.requestAnimationFrame(run) : setTimeout(run, 16)), () => scope.postMessage("desenhou"));
    scope.postMessage("pronta");
  } catch {
    scope.postMessage("falhou");
  }
};
