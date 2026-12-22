import * as THREE from "three";
import { parseReality } from "@/lib/reality";
import { createViewer, restWhenIdle } from "./engine";
import { homeFor, setHome } from "./home";
import { create as createZefim } from "./models/zefim/zefim";

export function mountZefim(canvas: HTMLCanvasElement, show: (visible: boolean) => void) {
  const viewer = createViewer(canvas, 28);
  if (!viewer) return null;
  const zefim = createZefim({ reality: parseReality(document.documentElement.dataset.reality) });
  const box = new THREE.Box3().setFromObject(zefim.group);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  // Suporte no centro do Zefim, igual ao da ilha: é dele que o voo o tira e nele que o devolve.
  const holder = new THREE.Group();
  holder.position.copy(sphere.center);
  zefim.group.position.sub(sphere.center);
  holder.add(zefim.group);
  viewer.scene.add(holder);
  const home = homeFor({ zefim, holder, width: box.getSize(new THREE.Vector3()).x, viewer, frame: canvas, painted: false });
  const pointer = new THREE.Vector2();
  let drawn = false;

  viewer.onReality((reality) => zefim.setReality(reality));
  viewer.onContext((lost) => {
    setHome(lost ? null : home);
    show(!lost);
  });
  viewer.onFrame((time, still) => {
    const distance = (sphere.radius * 0.95) / Math.sin((viewer.camera.fov * Math.PI) / 360) / Math.min(1.1, Math.max(0.75, viewer.camera.aspect));
    viewer.camera.position.set(sphere.center.x + distance * 0.35, sphere.center.y + distance * 0.18, sphere.center.z + distance * 0.92);
    viewer.camera.lookAt(sphere.center);
    viewer.camera.updateMatrixWorld();
    if (!home.away) zefim.update(time, { pointer, still });
    if (!drawn) {
      drawn = true;
      setHome(home);
      requestAnimationFrame(() => show(true));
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
  window.addEventListener("pointermove", follow, { passive: true });
  const stopResting = restWhenIdle(viewer);

  return {
    poke() {
      zefim.poke?.();
      viewer.invalidate();
    },
    dispose() {
      setHome(null);
      stopResting();
      window.removeEventListener("pointermove", follow);
      zefim.dispose();
      viewer.dispose();
    },
  };
}
