import * as THREE from "three";
import { watchIdle } from "@/lib/idle";
import { isStill } from "@/lib/motion";
import { parseReality, type Reality } from "@/lib/reality";

export type Viewer = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  /** Desenha de novo no próximo quadro (no modo parado só se desenha quando algo muda). */
  invalidate(): void;
  /** Para (freando em meio segundo) ou retoma o laço. Parado, `invalidate` e a troca de realidade ainda desenham um quadro. */
  setActive(active: boolean): void;
  /** Desenha agora, sem esperar o próximo quadro: dois canvas que trocam o Zefim mudam juntos. */
  flush(): void;
  /** Tamanho em px e nitidez, para quem abriu com `sized`. Limpa o canvas: chame de dentro do quadro. */
  resize(size: number, density: number): void;
  /** Põe o sol e a câmera de sombra no tamanho da cena, para quem abriu com `shadows`. */
  shade(radius: number): void;
  /** Leva a cena à placa de vídeo antes de alguém vê-la; `rest` devolve o quadro ao navegador entre as etapas. */
  prepare(group: THREE.Object3D, rest: () => Promise<void>): Promise<void>;
  onFrame(run: (t: number, still: boolean) => void): void;
  onReality(run: (reality: Reality) => void): void;
  /** Avisa quando o aparelho tira o WebGL da página (true) e quando devolve (false). */
  onContext(run: (lost: boolean) => void): void;
  dispose(): void;
};

export type ViewerOptions = {
  /** Quadros por segundo no máximo. */
  fps?: number;
  /** O tamanho vem de `resize`, e não da página. */
  sized?: boolean;
  /** Sombras reais: só quem tem cena para recebê-las paga por elas. */
  shadows?: boolean;
  /** A cada 60 quadros da tela, o intervalo médio entre eles em ms. */
  onPace?(average: number): void;
};

const SUN: Record<Reality, [number, number, number]> = { ceu: [0xfff2dd, 0x8a7a66, 2.2], vazio: [0xc9b6ff, 0x3a2470, 1.6] };

/** Sem gesto por este tempo, a ilha, o Zefim de /servicos e a maquete descansam. */
const CALM_AFTER = 12_000;

/** A cena descansa sozinha e acorda com qualquer gesto; devolve a função que desliga. */
export function restWhenIdle(viewer: Viewer) {
  return watchIdle(CALM_AFTER, () => viewer.setActive(false), () => viewer.setActive(true));
}

/** Um canvas transparente com luzes por realidade, que só trabalha enquanto está à vista. */
export function createViewer(canvas: HTMLCanvasElement, fov = 30, { fps, sized = false, shadows = false, onPace }: ViewerOptions = {}): Viewer | null {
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
  if (shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.025;
  }

  const frames: ((t: number, still: boolean) => void)[] = [];
  const realities: ((reality: Reality) => void)[] = [];
  const contexts: ((lost: boolean) => void)[] = [];
  let request = 0, clock = 1.2, last = performance.now(), onScreen = true, alive = true;
  // Ritmo do relógio da cena: 1 normal, 0 parado. Desce aos poucos para ninguém congelar no meio do gesto.
  let active = true, pace = 1;

  let drawn = false;
  let ticked = 0, ticks = 0, waited = 0;
  /** Um quadro da tela: mede o ritmo do aparelho e respeita o limite de quadros da cena. */
  function tick(now: number) {
    request = 0;
    const gap = now - ticked;
    ticked = now;
    // Intervalos longos são pausa (aba escondida, sono), não lentidão.
    if (onPace && gap < 250) {
      waited += gap;
      if (++ticks === 60) {
        const average = waited / ticks;
        ticks = waited = 0;
        onPace(average);
      }
    }
    if (fps && drawn && now - last < 1000 / fps - 4) schedule();
    else draw(now);
  }
  function draw(now: number) {
    const still = isStill();
    const step = Math.min(0.05, Math.max(0, (now - last) / 1000));
    pace = Math.min(1, Math.max(0, pace + (active ? step : -step) * 2));
    if (!still) clock += step * pace;
    last = now;
    frames.forEach((run) => run(clock, still));
    renderer.render(scene, camera);
    drawn = true;
    canvas.dataset.drawn = String(canvas.width);
    canvas.dataset.frames = String(Number(canvas.dataset.frames ?? 0) + 1);
    if (!still && (active || pace > 0)) schedule();
  }
  function schedule() {
    // Atrás da tela de carregamento basta o primeiro quadro: não disputa o processador com ela.
    if (drawn && document.documentElement.dataset.intro) return;
    // Sem ninguém para desenhar, a cena ainda está sendo montada.
    if (!frames.length) return;
    if (!request && alive && onScreen && !document.hidden) request = requestAnimationFrame(tick);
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
  if (!sized) sizes.observe(canvas);
  const views = new IntersectionObserver((entries) => {
    // Entrar e sair podem chegar juntos: vale a mudança mais nova.
    onScreen = entries[entries.length - 1].isIntersecting;
    schedule();
  });
  // Quem voa pode entrar de fora da tela: ele mesmo decide quando parar.
  if (!sized) views.observe(canvas);
  const marks = new MutationObserver(schedule);
  marks.observe(document.documentElement, { attributes: true, attributeFilter: ["data-intro", "data-still"] });
  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("fenda:reality", relight);
  // Primeiro quadro já no tamanho certo e com a luz da realidade em que a página abriu.
  if (!sized) resize();
  relight();

  return {
    scene,
    camera,
    renderer,
    invalidate: schedule,
    setActive(next) {
      if (active === next) return;
      active = next;
      schedule();
    },
    flush() {
      cancelAnimationFrame(request);
      request = 0;
      draw(performance.now());
    },
    resize(size, density) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, density));
      renderer.setSize(size, size, false);
      drawn = false;
    },
    shade(radius) {
      if (!shadows) return;
      sun.position.set(4, 7, 5).normalize().multiplyScalar(radius * 3);
      const view = sun.shadow.camera, edge = radius * 1.15;
      view.left = view.bottom = -edge;
      view.right = view.top = edge;
      view.near = 0.1;
      view.far = radius * 7;
      view.updateProjectionMatrix();
      canvas.dataset.shadows = edge.toFixed(2);
      schedule();
    },
    async prepare(group, rest) {
      const textures = new Set<THREE.Texture>(), waiting = new Set<THREE.Material>();
      group.traverse((item) => {
        const { material } = item as THREE.Mesh;
        for (const one of material ? [material].flat() : []) for (const value of Object.values(one)) if (value instanceof THREE.Texture) textures.add(value);
      });
      for (const texture of textures) {
        renderer.initTexture(texture);
        await rest();
      }
      for (const part of [...group.children]) {
        if (!alive) return;
        renderer.compile(part, camera, scene).forEach((material) => waiting.add(material));
        await rest();
      }
      // O mesmo que `compileAsync`, mas sem ficar preso se o aparelho tirar o WebGL no meio.
      const limit = performance.now() + 6000;
      while (waiting.size && alive && !renderer.getContext().isContextLost() && performance.now() < limit) {
        for (const material of waiting) {
          const { currentProgram } = renderer.properties.get(material) as { currentProgram?: { isReady(): boolean } };
          if (!currentProgram || currentProgram.isReady()) waiting.delete(material);
        }
        if (waiting.size) await new Promise((next) => setTimeout(next, 10));
      }
    },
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
      marks.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      window.removeEventListener("fenda:reality", relight);
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
