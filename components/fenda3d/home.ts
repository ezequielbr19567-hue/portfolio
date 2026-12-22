import * as THREE from "three";
import type { Viewer } from "./engine";
import type { create } from "./models/zefim/zefim";

type Zefim = ReturnType<typeof create>;

/** Retrato do Zefim na casa dele: o que o voo precisa para desenhá-lo igual, no mesmo ponto da tela. */
export type HomeShot = {
  /** Centro dele na tela, em px. */
  x: number;
  y: number;
  /** Px por unidade do mundo, na distância em que ele está. */
  unit: number;
  eye: THREE.Vector3;
  aim: THREE.Quaternion;
  depth: number;
  /** Quanto ele está fora do centro da câmera (tangentes): o voo repete o mesmo ângulo de vista. */
  aside: { x: number; y: number };
  spot: THREE.Vector3;
  pose: THREE.Quaternion;
};

export type ZefimHome = {
  readonly zefim: Zefim;
  /** Largura dele em unidades do mundo da casa. */
  readonly width: number;
  /** Há mais coisa desenhada na casa além dele (a ilha); em /servicos o quadro fica vazio. */
  readonly painted: boolean;
  /** Verdadeiro enquanto ele voa fora daqui. */
  readonly away: boolean;
  rect(): DOMRect;
  shot(rect: DOMRect): HomeShot;
  /** O modelo é um só: sai de uma cena para a outra, e as duas redesenham no mesmo quadro. */
  leave(to: THREE.Object3D): void;
  comeBack(): void;
  /** Passa pelo outro canvas e volta, sem ninguém ver, para deixar tudo pronto lá. */
  borrow(to: THREE.Object3D, run: () => void): void;
};

type Parts = { zefim: Zefim; holder: THREE.Object3D; width: number; viewer: Viewer; frame: HTMLElement; painted: boolean };

export function homeFor({ zefim, holder, width, viewer, frame, painted }: Parts): ZefimHome {
  const { camera } = viewer;
  let away = false;
  const move = (to: THREE.Object3D, gone: boolean) => {
    to.add(zefim.group);
    away = gone;
    viewer.flush();
  };
  return {
    zefim,
    width,
    painted,
    get away() {
      return away;
    },
    rect: () => frame.getBoundingClientRect(),
    shot(rect) {
      const spot = holder.getWorldPosition(new THREE.Vector3());
      const eye = camera.position.clone();
      const seen = spot.clone().applyMatrix4(camera.matrixWorldInverse);
      const flat = spot.clone().project(camera);
      return {
        x: rect.left + ((flat.x + 1) / 2) * rect.width,
        y: rect.top + ((1 - flat.y) / 2) * rect.height,
        unit: (camera.projectionMatrix.elements[5] * rect.height) / 2 / -seen.z,
        eye,
        aim: camera.quaternion.clone(),
        depth: -seen.z,
        aside: { x: seen.x / -seen.z, y: seen.y / -seen.z },
        spot,
        pose: holder.getWorldQuaternion(new THREE.Quaternion()),
      };
    },
    leave: (to) => move(to, true),
    comeBack: () => move(holder, false),
    borrow(to, run) {
      to.add(zefim.group);
      run();
      holder.add(zefim.group);
    },
  };
}

/** A casa desta página (a ilha ou o quadro de /servicos), quando já está desenhada. */
let current: ZefimHome | null = null;
const listeners = new Set<(home: ZefimHome | null) => void>();

export function setHome(home: ZefimHome | null) {
  if (home === current) return;
  current = home;
  listeners.forEach((run) => run(home));
}

export function onHome(run: (home: ZefimHome | null) => void) {
  listeners.add(run);
  if (current) run(current);
  return () => {
    listeners.delete(run);
  };
}
