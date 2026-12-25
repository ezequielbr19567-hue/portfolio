// Os mundos que passam na viagem: cada um lembra um mapa dele. Pouca geometria, faces retas e uma malha por mundo.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type G = THREE.BufferGeometry;
type Paint = string | ((at: THREE.Vector3) => string);

/** Faces soltas e pintadas: o necessário para juntar peças diferentes numa malha só. */
function piece(shape: G, paint: Paint, place?: (matrix: THREE.Matrix4) => void): G {
  const geo = shape.index ? shape.toNonIndexed() : shape;
  if (geo !== shape) shape.dispose();
  geo.deleteAttribute("uv");
  if (place) {
    const matrix = new THREE.Matrix4();
    place(matrix);
    geo.applyMatrix4(matrix);
  }
  geo.computeVertexNormals();
  const { count } = geo.attributes.position, colors = new Float32Array(count * 3);
  const color = new THREE.Color(), middle = new THREE.Vector3(), corner = new THREE.Vector3();
  // Uma cor por triângulo, para as faces ficarem marcadas.
  for (let i = 0; i < count; i += 3) {
    middle.set(0, 0, 0);
    for (let k = 0; k < 3; k++) middle.add(corner.fromBufferAttribute(geo.attributes.position, i + k));
    color.set(typeof paint === "string" ? paint : paint(middle.divideScalar(3)));
    for (let k = 0; k < 3; k++) color.toArray(colors, (i + k) * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geo;
}

const at = (x: number, y: number, z: number, turn: [number, number, number] = [0, 0, 0]) => (matrix: THREE.Matrix4) => {
  matrix.makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(x, y, z);
};

function join(parts: G[]): G {
  const whole = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  whole.computeBoundingSphere();
  return whole;
}

/** Entorta os vértices sem abrir frestas: quem está no mesmo lugar anda junto. */
function rough(geo: G, amount: number, seed: number): G {
  const spots = geo.attributes.position as THREE.BufferAttribute, spot = new THREE.Vector3();
  for (let i = 0; i < spots.count; i++) {
    spot.fromBufferAttribute(spots, i);
    const wave = (k: number) => Math.sin(spot.x * 3.1 * k + seed) + Math.sin(spot.y * 4.3 * k + seed * 2) + Math.sin(spot.z * 3.7 * k + seed * 3);
    spot.x += wave(1.3) * amount;
    spot.y += wave(1.7) * amount;
    spot.z += wave(2.1) * amount;
    spots.setXYZ(i, spot.x, spot.y, spot.z);
  }
  return geo;
}

/** Pedaço de chão flutuante: tampa de uma cor, pedra embaixo. */
function ground(radius: number, top: string, edge: string, rock: string, seed: number) {
  const stone = rough(new THREE.ConeGeometry(radius * 0.96, radius * 1.7, 9, 3), 0.05, seed);
  return [
    piece(new THREE.CylinderGeometry(radius, radius * 0.96, 0.34, 9), (p) => (p.y > 0.12 ? top : edge)),
    piece(stone, rock, (matrix) => matrix.makeRotationX(Math.PI).setPosition(0, -0.17 - radius * 0.85, 0)),
  ];
}

/** 99 noites na Lua: crateras e a fogueira acesa. */
function moon() {
  const craters: [THREE.Vector3, number][] = [
    [[0.2, 0.75, 0.62], 0.42], [[-0.75, 0.3, 0.6], 0.34], [[0.85, 0.05, 0.5], 0.3], [[-0.25, -0.5, 0.82], 0.46], [[0.6, -0.75, 0.2], 0.36], [[-0.9, -0.3, -0.2], 0.4], [[0.1, 0.2, -0.97], 0.5], [[-0.3, 0.9, -0.3], 0.3],
  ].map(([spot, size]) => [new THREE.Vector3(...(spot as [number, number, number])).normalize(), size as number]);
  const ball = new THREE.IcosahedronGeometry(1.7, 5), spots = ball.attributes.position as THREE.BufferAttribute, spot = new THREE.Vector3();
  const deep = (direction: THREE.Vector3) => {
    let depth = 0;
    for (const [middle, size] of craters) {
      const far = direction.distanceTo(middle) / size;
      if (far < 1) depth = Math.max(depth, 1 - far * far);
      else if (far < 1.3) depth = Math.min(depth, -0.22 * (1.3 - far));
    }
    return depth;
  };
  for (let i = 0; i < spots.count; i++) {
    spot.fromBufferAttribute(spots, i).normalize();
    spot.multiplyScalar(1.7 - deep(spot) * 0.24);
    spots.setXYZ(i, spot.x, spot.y, spot.z);
  }
  const shade = (p: THREE.Vector3) => (deep(p.clone().normalize()) > 0.25 ? "#a99bd0" : "#e9e2ff");
  const fire = (p: THREE.Vector3) => (p.y > 2.02 ? "#ffe08a" : "#ff8c2a");
  return join([
    piece(ball, shade),
    piece(new THREE.CylinderGeometry(0.05, 0.05, 0.56, 5), "#7a4a2c", at(0.02, 1.72, 0.1, [Math.PI / 2, 0, 0.5])),
    piece(new THREE.CylinderGeometry(0.05, 0.05, 0.56, 5), "#7a4a2c", at(0.02, 1.76, 0.1, [Math.PI / 2, 0, -0.6])),
    piece(new THREE.ConeGeometry(0.2, 0.62, 5, 2), fire, at(0.02, 2.05, 0.1)),
  ]);
}

/** Ilha: areia, grama e dois coqueiros. */
function island() {
  const palm = (x: number, z: number, lean: number, tall: number) => {
    const trunk = [0, 1, 2].map((i) => piece(new THREE.CylinderGeometry(0.07 - i * 0.012, 0.09 - i * 0.012, tall / 3 + 0.04, 5), i % 2 ? "#a8693a" : "#8a5430", at(x + lean * i * i * 0.12, 0.17 + (tall / 3) * (i + 0.5), z, [0, 0, -lean * i * 0.24])));
    const topX = x + lean * 0.62, topY = 0.17 + tall;
    const leaves = Array.from({ length: 6 }, (_, i) => {
      const turn = (i / 6) * Math.PI * 2 + x;
      return piece(new THREE.ConeGeometry(0.17, 0.95, 4), i % 2 ? "#2fae7b" : "#3dcf8e", (matrix) => {
        const out = new THREE.Vector3(Math.cos(turn), -0.32, Math.sin(turn)).normalize();
        matrix.makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out)).scale(new THREE.Vector3(1, 1, 0.35)).setPosition(topX + out.x * 0.44, topY + out.y * 0.3, z + out.z * 0.44);
      });
    });
    return [...trunk, ...leaves, piece(new THREE.IcosahedronGeometry(0.09, 0), "#6b3f22", at(topX + 0.08, topY - 0.09, z + 0.06))];
  };
  return join([
    ...ground(1.9, "#ffd98f", "#e9b872", "#8d6bb0", 1),
    piece(new THREE.CylinderGeometry(1.2, 1.42, 0.26, 8), (p) => (p.y > 0.26 ? "#4fd08c" : "#38b178"), at(-0.1, 0.24, -0.1)),
    ...palm(-0.35, 0.1, 1, 1.9),
    ...palm(0.55, -0.45, -0.7, 1.4),
    piece(rough(new THREE.IcosahedronGeometry(0.34, 0), 0.03, 4), "#a78fc9", at(0.85, 0.32, 0.65)),
  ]);
}

/** Build a Bunker: laje de concreto, faixa de alerta, escotilha e lâmpada. */
function bunker() {
  const stripes = Array.from({ length: 8 }, (_, i) => piece(new THREE.BoxGeometry(0.27, 0.2, 0.05), i % 2 ? "#ffc62b" : "#2a2036", at(-0.95 + i * 0.27, 0.95, 0.89)));
  return join([
    ...ground(1.95, "#5d8a57", "#4b6f49", "#6f5a86", 2),
    piece(new THREE.BoxGeometry(2.2, 0.9, 1.7), (p) => (p.y > 1.05 ? "#b7b0c4" : "#8f87a3"), at(0, 0.62, 0)),
    piece(new THREE.BoxGeometry(2.46, 0.2, 1.96), "#c9c3d6", at(0, 1.15, 0)),
    ...stripes,
    piece(new THREE.BoxGeometry(0.62, 0.62, 0.1), "#3b3350", at(0, 0.5, 0.88)),
    piece(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 10), "#38c6c0", at(0, 0.5, 0.94, [Math.PI / 2, 0, 0])),
    piece(new THREE.CylinderGeometry(0.42, 0.48, 0.2, 10), "#7a7192", at(-0.45, 1.34, -0.1)),
    piece(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 4), "#ded9ea", at(0.8, 1.7, -0.5)),
    piece(new THREE.IcosahedronGeometry(0.11, 0), "#ff5fae", at(0.8, 2.2, -0.5)),
  ]);
}

/** O começo de todo mapa no Roblox: blocos de encaixe. */
function blocks() {
  const block = (size: number, color: string, stud: string, place: [number, number, number]) => {
    const n = Math.max(2, Math.round(size / 0.5)), step = size / n, parts = [piece(new THREE.BoxGeometry(size, size, size), color, at(...place))];
    for (const [axis, side] of [[0, 1], [0, -1], [1, 1], [2, 1], [2, -1]] as const) for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
      const u = (i + 0.5) * step - size / 2, v = (k + 0.5) * step - size / 2, out = side * (size / 2 + 0.05);
      const spot = axis === 0 ? [out, u, v] : axis === 1 ? [u, out, v] : [u, v, out];
      parts.push(piece(new THREE.CylinderGeometry(step * 0.3, step * 0.3, 0.1, 7), stud, at(place[0] + spot[0], place[1] + spot[1], place[2] + spot[2], axis === 0 ? [0, 0, Math.PI / 2] : axis === 2 ? [Math.PI / 2, 0, 0] : [0, 0, 0])));
    }
    return parts;
  };
  return join([...block(1.8, "#2ba7a2", "#43d3cc", [0, 0, 0]), ...block(1, "#ff8c2a", "#ffb067", [1.2, 1.25, 0.2]), ...block(0.8, "#ff5fae", "#ff93c8", [-1.15, -1.1, 0.35])]);
}

export const WORLDS = [moon, island, bunker, blocks];
