import * as THREE from "three";
import { parseReality } from "@/lib/reality";
import { createViewer, restWhenIdle } from "./engine";
import { create as createZefim } from "./models/zefim/zefim";

export function mountZefim(canvas: HTMLCanvasElement, show: (visible: boolean) => void) {
  const viewer = createViewer(canvas, 28);
  if (!viewer) return null;
  const zefim = createZefim({ reality: parseReality(document.documentElement.dataset.reality) });
  viewer.scene.add(zefim.group);
  const sphere = new THREE.Box3().setFromObject(zefim.group).getBoundingSphere(new THREE.Sphere());
  const pointer = new THREE.Vector2();
  let drawn = false;

  viewer.onReality((reality) => zefim.setReality(reality));
  viewer.onContext((lost) => show(!lost));
  viewer.onFrame((time, still) => {
    const distance = (sphere.radius * 0.95) / Math.sin((viewer.camera.fov * Math.PI) / 360) / Math.min(1.1, Math.max(0.75, viewer.camera.aspect));
    viewer.camera.position.set(sphere.center.x + distance * 0.35, sphere.center.y + distance * 0.18, sphere.center.z + distance * 0.92);
    viewer.camera.lookAt(sphere.center);
    zefim.update(time, { pointer, still });
    if (!drawn) {
      drawn = true;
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
      stopResting();
      window.removeEventListener("pointermove", follow);
      zefim.dispose();
      viewer.dispose();
    },
  };
}
