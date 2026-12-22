import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Style, Voxel } from "./maquetteData";

/** Monta os blocos com o estilo pedido (uma ou duas malhas instanciadas). */
export function buildMaquette(voxels: Voxel[], style: Style) {
  const group = new THREE.Group();
  const box = style === "semi" ? new RoundedBoxGeometry(1, 1, 1, 2, 0.16) : new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial({ roughness: style === "realista" ? 0.95 : 0.7, metalness: 0, flatShading: style === "lowpoly" });
  const blocks = new THREE.InstancedMesh(box, material, voxels.length);
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), place = new THREE.Vector3(), size = new THREE.Vector3(), color = new THREE.Color();
  const taken = new Set(voxels.map((v) => `${v.x},${v.y},${v.z}`));
  voxels.forEach((v, i) => {
    const jitter = ((v.x * 73 + v.y * 151 + v.z * 283) % 17) / 17;
    place.set(v.x, v.y, v.z);
    const scale = style === "lowpoly" ? 0.9 + jitter * 0.1 : style === "studs" ? 0.97 : 1;
    matrix.compose(place, turn, size.setScalar(scale));
    blocks.setMatrixAt(i, matrix);
    color.setHex(v.color);
    if (style === "realista") color.offsetHSL(0, -0.12, (jitter - 0.5) * 0.14);
    if (style === "lowpoly") color.offsetHSL(0, 0.06, (jitter - 0.5) * 0.08);
    blocks.setColorAt(i, color);
  });
  group.add(blocks);

  let stud: THREE.CylinderGeometry | null = null;
  let studs: THREE.InstancedMesh | null = null;
  if (style === "studs") {
    const tops = voxels.filter((v) => !taken.has(`${v.x},${v.y + 1},${v.z}`));
    stud = new THREE.CylinderGeometry(0.26, 0.26, 0.18, 10);
    studs = new THREE.InstancedMesh(stud, material, tops.length);
    tops.forEach((v, i) => {
      matrix.compose(place.set(v.x, v.y + 0.56, v.z), turn, size.setScalar(1));
      studs!.setMatrixAt(i, matrix);
      studs!.setColorAt(i, color.setHex(v.color));
    });
    group.add(studs);
  }

  const bounds = new THREE.Box3();
  voxels.forEach((v) => bounds.expandByPoint(place.set(v.x, v.y, v.z)));
  const center = bounds.getCenter(new THREE.Vector3());
  group.children.forEach((child) => child.position.sub(center));
  const radius = bounds.getSize(new THREE.Vector3()).length() / 2 + 0.9;

  return {
    group,
    radius,
    dispose() {
      box.dispose();
      stud?.dispose();
      material.dispose();
      blocks.dispose();
      studs?.dispose();
    },
  };
}
