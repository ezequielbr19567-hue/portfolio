import * as THREE from "three";
import { isStill, watchMotion } from "@/lib/motion";
import { parseReality, type Reality } from "@/lib/reality";

export type Viewer = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  /** Desenha de novo no próximo quadro (no modo parado só se desenha quando algo muda). */
  invalidate(): void;
  onFrame(run: (t: number, still: boolean) => void): void;
  onReality(run: (reality: Reality) => void): void;
  /** Avisa quando o aparelho tira o WebGL da página (true) e quando devolve (false). */
  onContext(run: (lost: boolean) => void): void;
  dispose(): void;
};

const SUN: Record<Reality, [number, number, number]> = { ceu: [0xfff2dd, 0x8a7a66, 2.2], vazio: [0xc9b6ff, 0x3a2470, 1.6], planta: [0xffffff, 0x1b4f8c, 1.4] };

/** Um canvas transparente com luzes por realidade, que só trabalha enquanto está à vista. */
export function createViewer(canvas: HTMLCanvasElement, fov = 30): Viewer | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.5 : 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 400);
  const sky = new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.6);
  const sun = new THREE.DirectionalLight(0xfff2dd, 2.2);
  sun.position.set(4, 7, 5);
  scene.add(sky, sun);

  const frames: ((t: number, still: boolean) => void)[] = [];
  const realities: ((reality: Reality) => void)[] = [];
  const contexts: ((lost: boolean) => void)[] = [];
  let request = 0, clock = 1.2, last = performance.now(), onScreen = true, alive = true;

  let drawn = false;
  function draw(now: number) {
    request = 0;
    const still = isStill();
    if (!still) clock += Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    frames.forEach((run) => run(clock, still));
    renderer.render(scene, camera);
    drawn = true;
    canvas.dataset.drawn = String(canvas.width);
    canvas.dataset.frames = String(Number(canvas.dataset.frames ?? 0) + 1);
    if (!still) schedule();
  }
  function schedule() {
    // Atrás da tela de carregamento basta o primeiro quadro: não disputa o processador com ela.
    if (drawn && document.documentElement.dataset.intro) return;
    if (!request && alive && onScreen && !document.hidden) request = requestAnimationFrame(draw);
  }
  function relight() {
    const reality = parseReality(document.documentElement.dataset.reality);
    const [color, ground, strength] = SUN[reality];
    sun.color.set(color);
    sun.intensity = strength;
    sky.groundColor.set(ground);
    realities.forEach((run) => run(reality));
    schedule();
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    // Mudar o tamanho apaga o canvas: vale mais um quadro, mesmo atrás da tela de carregamento.
    drawn = false;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    schedule();
  }

  const lost = () => contexts.forEach((run) => run(true));
  const restored = () => {
    drawn = false;
    contexts.forEach((run) => run(false));
    schedule();
  };
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const views = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    schedule();
  });
  views.observe(canvas);
  const stopMotion = watchMotion(schedule);
  const intro = new MutationObserver(schedule);
  intro.observe(document.documentElement, { attributes: true, attributeFilter: ["data-intro"] });
  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("fenda:reality", relight);
  // Primeiro quadro já no tamanho certo e com a luz da realidade em que a página abriu.
  resize();
  relight();

  return {
    scene,
    camera,
    renderer,
    invalidate: schedule,
    onFrame(run) {
      frames.push(run);
      schedule();
    },
    onReality(run) {
      realities.push(run);
      run(parseReality(document.documentElement.dataset.reality));
      relight();
    },
    onContext(run) {
      contexts.push(run);
    },
    dispose() {
      alive = false;
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      cancelAnimationFrame(request);
      sizes.disconnect();
      views.disconnect();
      stopMotion();
      intro.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      window.removeEventListener("fenda:reality", relight);
      renderer.dispose();
    },
  };
}
