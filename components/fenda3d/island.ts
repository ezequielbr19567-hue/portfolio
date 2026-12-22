import * as THREE from "three";
import { parseReality } from "@/lib/reality";
import { createViewer, restWhenIdle } from "./engine";
import { homeFor, setHome } from "./home";
import { create as createIlha } from "./models/ilha/ilha";
import { create as createRisco } from "./models/risco/risco";
import { create as createZefim } from "./models/zefim/zefim";

type Point = [number, number];
type Rect = [left: number, top: number, right: number, bottom: number];
const overlaps = (a: Rect, b: Rect) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/** Ajusta a escala para o modelo ocupar `width` unidades e devolve o centro dele já escalado. */
function fit(group: THREE.Object3D, width: number) {
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  group.scale.multiplyScalar(width / Math.max(size.x, size.y, size.z, 0.001));
  return new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3()).sub(group.position);
}

/** Embrulha o modelo num suporte com o centro na origem, para posicionar sem saber onde ele foi modelado. */
function holderFor(group: THREE.Object3D, width: number) {
  const center = fit(group, width);
  group.position.sub(center);
  const holder = new THREE.Group();
  holder.add(group);
  return holder;
}

type Listeners = { ready(): void; opened(percent: number): void; context(lost: boolean): void };

/** Devolve a página ao navegador entre uma etapa e outra. */
const rest = () => new Promise<void>((next) => setTimeout(next));

/** Monta em etapas, para a página não travar; nada aparece antes de tudo estar na placa de vídeo. */
export async function mountIsland(canvas: HTMLCanvasElement, stage: HTMLElement, on: Listeners) {
  const viewer = createViewer(canvas, 30);
  if (!viewer) return null;
  const reality = parseReality(document.documentElement.dataset.reality);
  const ilha = createIlha({ reality });
  await rest();
  const zefim = createZefim({ reality });
  await rest();
  const risco = createRisco({ reality });
  await rest();

  const box = new THREE.Box3().setFromObject(ilha.group);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const span = Math.max(size.x, size.z);
  const dragon = holderFor(zefim.group, span * 0.47);
  const villain = holderFor(risco.group, span * 0.31);
  viewer.scene.add(ilha.group, dragon, villain);
  await viewer.prepare(viewer.scene, rest);

  const radius = size.length() / 2;
  const pointer = new THREE.Vector2();
  const look = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  const spot = new THREE.Vector3();
  const pins = () => Array.from(stage.querySelectorAll<HTMLElement>(".pin"));
  let drawn = false;
  let base = 0.2;
  let scrolled = 0;
  // Depois que a pessoa mexe no controle, a rolagem não muda mais a abertura.
  let chosen = false;
  const placed = new Map<HTMLElement, Point>();
  // Cada atalho fica no alto da própria construção, na ordem projetos, experiência, contato.
  const anchors = (["bunker", "tower", "house"] as const).map((id) => {
    const object = ilha.hotspots.find((hotspot) => hotspot.id === id)?.object;
    if (!object) return null;
    object.updateWorldMatrix(true, true);
    // Só as peças que aparecem: a caixa de toque invisível não conta.
    const bounds = new THREE.Box3();
    object.traverse((child) => {
      if (child instanceof THREE.Mesh && child.name !== "hit") bounds.expandByObject(child);
    });
    // Na casa, o alto da caixa é a fumaça: o atalho desce para o telhado.
    const top = bounds.getCenter(new THREE.Vector3()).setY(id === "house" ? THREE.MathUtils.lerp(bounds.min.y, bounds.max.y, 0.55) : bounds.max.y);
    return { object, local: object.worldToLocal(top) };
  });

  const apply = () => {
    const amount = Math.max(base, scrolled);
    canvas.dataset.open = String(Math.round(amount * 100));
    ilha.setOpen(amount);
    viewer.invalidate();
  };
  // O Zefim sai daqui quando a pessoa desce a página; enquanto isso, o suporte dele segue na órbita, vazio.
  const home = homeFor({ zefim, holder: dragon, width: span * 0.47, viewer, frame: canvas });
  viewer.onContext((lost) => {
    if (lost || drawn) setHome(lost ? null : home);
    if (lost || drawn) on.context(lost);
  });

  viewer.onReality((next) => {
    ilha.setReality(next);
    zefim.setReality(next);
    risco.setReality(next);
  });

  viewer.onFrame((time, still) => {
    const camera = viewer.camera;
    const half = (camera.fov * Math.PI) / 360;
    const distance = (radius * 0.86) / Math.sin(half) / Math.min(1.2, Math.max(0.78, camera.aspect));
    if (!still) look.lerp(pointer, 0.06);
    const yaw = 0.5 + (still ? 0 : look.x * 0.22);
    camera.position.set(center.x + Math.sin(yaw) * distance, center.y + distance * (0.34 + (still ? 0 : look.y * 0.06)), center.z + Math.cos(yaw) * distance);
    camera.lookAt(center.x, center.y + size.y * 0.04, center.z);
    // A cena vai um pouco para a direita: sobra lugar para o Zefim voar sem tapar os atalhos.
    const { clientWidth: wide, clientHeight: tall } = canvas;
    if (wide && tall) camera.setViewOffset(wide, tall, -wide * 0.06, 0, wide, tall);
    camera.updateMatrixWorld();

    // Zefim dá voltas lentas; parado, fica pairando à esquerda.
    const angle = still ? -0.9 : -0.9 + Math.sin(time * 0.35) * 0.7;
    dragon.position.set(center.x + Math.sin(angle) * span * 0.58, box.max.y + span * (0.005 + (still ? 0 : Math.sin(time * 1.3) * 0.025)), center.z + Math.cos(angle) * span * 0.4);
    dragon.rotation.y = angle * -0.35 + 0.35;
    // Risco espia por baixo, do lado em que a rocha se abre.
    villain.position.set(center.x - span * 0.27, center.y - size.y * 0.24, center.z + span * 0.46);

    ilha.update(time, { pointer, still });
    if (!home.away) zefim.update(time, { pointer, still });
    risco.update(time, { pointer, still });

    ilha.group.updateMatrixWorld(true);
    const { clientWidth: width, clientHeight: height } = canvas;
    // No toque os nomes ficam sempre à vista: o espaço reservado é o do nome, não só o do losango.
    const touch = window.matchMedia("(hover: none)").matches;
    const taken: Rect[] = [];
    pins().forEach((pin, index) => {
      const anchor = anchors[index];
      if (!anchor || !width || !height) return;
      const label = touch ? pin.querySelector<HTMLElement>(".pin-label") : null;
      const half = label ? label.offsetWidth / 2 + 2 : 28;
      const above = label && !pin.classList.contains("pin-below") ? label.offsetHeight + 18 : 24;
      const below = label && pin.classList.contains("pin-below") ? label.offsetHeight + 18 : 24;
      const rect = ([x, y]: Point): Rect => [x - half, y - above, x + half, y + below];
      const last = placed.get(pin);
      // O atalho fica quieto sob o cursor ou o foco: dá para clicar.
      if (last && pin.matches(":hover, :focus-visible")) {
        taken.push(rect(last));
        return;
      }
      anchor.object.localToWorld(spot.copy(anchor.local)).project(camera);
      const x = THREE.MathUtils.clamp(((spot.x + 1) / 2) * width, half, width - half);
      const y = THREE.MathUtils.clamp(((1 - spot.y) / 2) * height, above, height - below);
      const free = (point: Point) => !taken.some((other) => overlaps(other, rect(point)));
      // Ignora o balanço miúdo da ilha.
      let next: Point = [x, y];
      // Procura o lugar livre mais perto, sem sair do quadro.
      search: for (let step = 6; !free(next) && step <= 180; step += 6) {
        for (const [dx, dy] of [[0, -step], [-step, 0], [step, 0], [0, step]]) {
          const candidate: Point = [THREE.MathUtils.clamp(x + dx, half, width - half), THREE.MathUtils.clamp(y + dy, above, height - below)];
          if (free(candidate)) {
            next = candidate;
            break search;
          }
        }
      }
      if (last && Math.hypot(last[0] - next[0], last[1] - next[1]) < 9 && free(last)) next = last;
      taken.push(rect(next));
      placed.set(pin, next);
      pin.style.left = `${(next[0] / width) * 100}%`;
      pin.style.top = `${(next[1] / height) * 100}%`;
    });
    if (!drawn) {
      drawn = true;
      setHome(home);
      requestAnimationFrame(on.ready);
    }
  });

  function follow(event: globalThis.PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    pointer.set(
      THREE.MathUtils.clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1),
      THREE.MathUtils.clamp(1 - ((event.clientY - rect.top) / rect.height) * 2, -1, 1),
    );
    viewer!.invalidate();
  }

  let lastY = window.scrollY, lastAt = performance.now();
  function onScroll() {
    // Rolagem rápida parte o Risco em cacos; 3500 px por segundo é um arremesso.
    const now = performance.now();
    risco.setShatter?.(THREE.MathUtils.clamp(Math.abs(window.scrollY - lastY) / Math.max(8, now - lastAt) / 3.5, 0, 1));
    lastY = window.scrollY;
    lastAt = now;
    viewer!.invalidate();
    if (chosen) return;
    scrolled = Math.min(1, window.scrollY / Math.max(1, window.innerHeight * 0.8));
    apply();
    on.opened(Math.round(Math.max(base, scrolled) * 100));
  }

  let downAt = 0;
  const onDown = (event: globalThis.PointerEvent) => (downAt = event.clientX);
  function onClick(event: MouseEvent) {
    if (Math.abs(event.clientX - downAt) > 6) return;
    const rect = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2), viewer!.camera);
    if (raycaster.intersectObject(villain, true).length) {
      risco.poke?.();
      window.dispatchEvent(new CustomEvent("fenda:risco"));
    } else if (raycaster.intersectObject(dragon, true).length) {
      zefim.poke?.();
      window.dispatchEvent(new CustomEvent("fenda:zefim"));
    }
    viewer!.invalidate();
  }

  window.addEventListener("pointermove", follow, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("click", onClick);
  onScroll();
  const stopResting = restWhenIdle(viewer);

  return {
    open(amount: number) {
      chosen = true;
      base = amount;
      scrolled = 0;
      apply();
    },
    poke(who: "zefim" | "risco") {
      (who === "zefim" ? zefim : risco).poke?.();
      viewer.invalidate();
    },
    dispose() {
      setHome(null);
      stopResting();
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("scroll", onScroll);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("click", onClick);
      ilha.dispose();
      zefim.dispose();
      risco.dispose();
      viewer.dispose();
    },
  };
}
