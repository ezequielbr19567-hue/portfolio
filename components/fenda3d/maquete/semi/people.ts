import * as THREE from 'three';
import type { Stage } from '../semi';
import { radial } from './tex';
import { STAIR } from '../semi';
import { RING_H } from './centro';

type Walker = { pos: (t: number) => { x: number; y: number; z: number; yaw: number; walk: number; fight?: number }; shirt: number; pants: number; skin: number; hair: number };

const SHIRTS = [0x2f7fd1, 0xd0463b, 0xf2b736, 0x3fa06a, 0x8a5cc4, 0xf0f0ea, 0x1f9e9a];
const SKINS = [0xf0c49c, 0xc68a62, 0x8a5a3c, 0xe2ac82];
const HAIRS = [0x241a14, 0x5a3820, 0x0f0f12, 0xc9973f];

export function cast(s: Stage): void {
  const { a, y0, rand, level } = s;
  const pick = <T>(l: T[]) => l[Math.floor(rand() * l.length)];
  const who = (pos: Walker['pos'], shirt = pick(SHIRTS)): Walker => ({ pos, shirt, pants: pick([0x2c3242, 0x3b332b, 0x4a4f58]), skin: pick(SKINS), hair: pick(HAIRS) });
  const list: Walker[] = [];

  // sobe e desce a escada (no bunker, entra na loja lá em cima)
  const zLow = STAIR.zb + 0.55, zHigh = STAIR.zb - STAIR.steps * STAIR.tread - 0.1;
  if (s.kind === 'arena') {
    // dois lutadores se estudando no ringue
    for (const e of [0, 1]) list.push(who((t) => {
      const u = t * 0.35 + 0.4 + e * Math.PI, r = 0.34 + Math.sin(t * 1.3) * 0.07;
      return { x: Math.cos(u) * r, y: RING_H, z: Math.sin(u) * r, yaw: Math.atan2(-Math.cos(u), -Math.sin(u)), walk: 0.5, fight: e + 1 };
    }, e ? 0x2f6fd8 : 0xd8322a));
  } else list.push(who((t) => {
    const u = (t * 0.11 + 0.3) % 2, up = u < 1, k = up ? u : 2 - u;
    const z = zLow + (zHigh - zLow) * k;
    const step = Math.max(0, Math.min(STAIR.steps, Math.floor((STAIR.zb - z) / STAIR.tread) + 1));
    return { x: 0, y: (step * STAIR.h) / STAIR.steps, z, yaw: up ? Math.PI : 0, walk: 1 };
  }, 0xf2b736));

  // volta no salão, por fora da escada
  const rx = s.kind === 'cidade' ? Math.min(1.25, a - 1.35) : Math.min(1.55, a - 1.0), rz = s.kind === 'arena' ? rx : a - 0.85;
  const loop = (phase: number, dir: number) => (t: number) => {
    const u = dir * t * 0.22 + phase;
    const c = Math.cos(u), n = Math.sin(u);
    const x = rx * Math.sign(c) * Math.abs(c) ** 0.7, z = rz * Math.sign(n) * Math.abs(n) ** 0.7;
    const x2 = rx * Math.sign(Math.cos(u + dir * 0.03)) * Math.abs(Math.cos(u + dir * 0.03)) ** 0.7;
    const z2 = rz * Math.sign(Math.sin(u + dir * 0.03)) * Math.abs(Math.sin(u + dir * 0.03)) ** 0.7;
    return { x, y: 0, z, yaw: Math.atan2(x2 - x, z2 - z), walk: 1 };
  };
  list.push(who(loop(0.55, 1), 0x2f7fd1));
  if (level > 0) list.push(who(loop(3.9, 1), 0xd0463b));
  // parado diante do armário
  const stand = (x: number, z: number, yaw: number) => (t: number) => ({ x, y: 0, z, yaw: yaw + Math.sin(t * 0.7 + x) * 0.25, walk: 0 });
  list.push(who(stand(0.28, -a + 0.5, Math.PI + 0.3), 0xf0f0ea));
  if (level > 0) list.push(who(stand(-a + 0.65, 0.35, -1.2)));
  if (level > 1) list.push(who(loop(2.2, -1)), who(stand(a * 0.48, a * 0.55, -2.4)));

  const n = list.length;
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.8 }), n * 6);
  const head = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }), n * 2);
  const blobTex = radial('rgba(20,10,4,.6)', 'rgba(20,10,4,0)');
  s.textures.push(blobTex);
  const blobGeo = new THREE.PlaneGeometry(0.44, 0.44).rotateX(-Math.PI / 2);
  const blob = new THREE.InstancedMesh(blobGeo, new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }), n);
  const color = new THREE.Color();
  list.forEach((w, i) => {
    [w.shirt, w.pants, w.pants, w.shirt, w.shirt, 0x1d1a17].forEach((c, k) => body.setColorAt(i * 6 + k, color.set(c)));
    head.setColorAt(i * 2, color.set(w.skin));
    head.setColorAt(i * 2 + 1, color.set(w.hair));
  });
  const root = new THREE.Matrix4(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const part = (mesh: THREE.InstancedMesh, idx: number, p: [number, number, number], size: [number, number, number], swing = 0, pivot = 0) => {
    // gira em torno do topo da peça (quadril ou ombro)
    e.set(swing, 0, 0);
    q.setFromEuler(e);
    v.set(0, p[1] - pivot, p[2]).applyQuaternion(q);
    v.set(p[0], v.y + pivot, v.z);
    m.compose(v, q, sc.set(...size));
    m.premultiply(root);
    mesh.setMatrixAt(idx, m);
  };
  s.anim.push((t) => {
    list.forEach((w, i) => {
      const st = w.pos(t);
      const sw = st.walk ? Math.sin(t * 6 + i) * 0.55 * st.walk : 0;
      const jab = st.fight ? [Math.max(0, Math.sin(t * 5 + st.fight * 2)), Math.max(0, -Math.sin(t * 5 + st.fight * 2))] : null;
      const bob = st.walk ? Math.abs(Math.cos(t * 6 + i)) * 0.018 : Math.sin(t * 2 + i) * 0.006;
      root.makeRotationY(st.yaw).setPosition(st.x, y0 + st.y + bob, st.z);
      root.scale(sc.set(1.12, 1.12, 1.12));
      part(body, i * 6, [0, 0.315, 0], [0.19, 0.2, 0.11]);
      part(body, i * 6 + 1, [-0.05, 0.11, 0], [0.075, 0.22, 0.085], sw, 0.22);
      part(body, i * 6 + 2, [0.05, 0.11, 0], [0.075, 0.22, 0.085], -sw, 0.22);
      part(body, i * 6 + 3, [-0.128, 0.31, 0], [0.055, 0.2, 0.065], jab ? -1.15 - jab[0] * 0.5 : -sw * 0.8, 0.4);
      part(body, i * 6 + 4, [0.128, 0.31, 0], [0.055, 0.2, 0.065], jab ? -1.15 - jab[1] * 0.5 : sw * 0.8, 0.4);
      part(body, i * 6 + 5, [0, 0.225, 0], [0.195, 0.035, 0.115]);
      part(head, i * 2, [0, 0.505, 0], [0.09, 0.095, 0.09]);
      part(head, i * 2 + 1, [0, 0.54, -0.014], [0.098, 0.075, 0.098]);
      m.makeTranslation(st.x, y0 + st.y + 0.006, st.z);
      blob.setMatrixAt(i, m);
    });
    body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = blob.instanceMatrix.needsUpdate = true;
  });
  for (const mesh of [body, head, blob]) { mesh.frustumCulled = false; s.group.add(mesh); }
}
