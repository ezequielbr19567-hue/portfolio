import * as THREE from 'three';
import { buildAtlas, canvas, cloudTexture, leafTextures, softDot } from './realista/atlas';
import { finish, type Steps } from './passos';
import type { PathPt } from './realista/campo';
import type { Scene } from './realista/cena';
import { mundo } from './realista/mundo';
import { arenaScene, bunker, cidade, ilha } from './realista/lugares';
import { Batch, blades, sailboat } from './realista/obra';
import { noiseTexture } from './realista/ruido';
import { natural, terrainMaterial, terrainMesh, waterMaterial, waterMesh, type Shared } from './realista/terreno';
import { broadleaf, bush, conifer, instanced, person, place, rock, sheep, type Inst } from './realista/vida';

type Opts = { kind: 'ilha' | 'cidade' | 'mundo' | 'arena' | 'bunker'; size: 'p' | 'm' | 'g'; seed: number };
/** raio em unidades de cena: grande o bastante para as sombras não descolarem das casas */
const RADIUS = 8;

type Maquete = { group: THREE.Group; radius: number; front: number; update(t: number, still: boolean): void; setReality(r: string): void; dispose(): void };

export const build = (o: Opts) => finish(steps(o));

export function* steps(o: Opts): Steps<Maquete> {
  const s: Scene = o.kind === 'mundo' ? yield* mundo(o.seed) : { cidade, ilha, arena: arenaScene, bunker }[o.kind](o.seed);
  yield;
  const owned: { dispose(): void }[] = [], own = <T extends { dispose(): void }>(x: T): T => { owned.push(x); return x; };
  let edge = 0; for (let i = 0; i < 120; i++) edge = Math.max(edge, s.out((i / 120) * Math.PI * 2));
  const K = (RADIUS * 0.985) / edge, group = new THREE.Group(), map = new THREE.Group(); map.scale.setScalar(K); map.rotation.y = -0.95; map.position.y = s.lift * K; group.add(map);
  const sh: Shared = { uNz: { value: own(yield* noiseTexture(o.seed)) }, uR: { value: RADIUS }, uHaze: { value: new THREE.Color(0xd3e2ec) }, uNight: { value: 0 }, uTime: { value: 0 } };
  const add = (g: THREE.BufferGeometry, m: THREE.Material, cast: boolean, receive: boolean, order = 0) => { const q = new THREE.Mesh(own(g), m); q.castShadow = cast; q.receiveShadow = receive; q.renderOrder = order; q.frustumCulled = false; map.add(q); return q; };
  const small = s.ax < 3;

  yield;
  // chão: malha fina na tela, versão grossa só para projetar sombra das montanhas
  const ov = own(new THREE.CanvasTexture(yield* s.overlay(small ? 1024 : 1536))); ov.flipY = false; ov.premultiplyAlpha = true; ov.colorSpace = THREE.NoColorSpace; ov.anisotropy = 8;
  const gl = own(new THREE.CanvasTexture(s.glow(512))); gl.flipY = false; gl.colorSpace = THREE.SRGBColorSpace;
  yield;
  const t = yield* terrainMesh(s.f, s.out, s.ax, s.az, small ? 72 : 114, small ? 60 : 93, s.deep), ground = add(t.geo, own(terrainMaterial(s.f, sh, ov, gl, s.look, own)), true, true);
  t.geo.setDrawRange(0, t.full); ground.onBeforeShadow = () => t.geo.setDrawRange(t.full, t.coarse); ground.onAfterShadow = () => t.geo.setDrawRange(0, t.full);
  yield;
  if (s.sea || s.rivers.length) add(waterMesh(s.f, s.out, s.ax, s.az, s.rivers, s.sea, s.deep), own(waterMaterial(s.f, sh, own)), false, true, 1);

  yield;
  // tudo que é construído
  const atlas = yield* buildAtlas(o.seed); own(atlas.map); own(atlas.glow);
  const built = own(natural(new THREE.MeshStandardMaterial({ map: atlas.map, emissiveMap: atlas.glow, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }), sh, { key: 'obra' }));
  yield;
  add(s.b.geometry(), built, true, true);
  yield;
  const mills: THREE.Object3D[] = []; if (s.mills.length) { const b = new Batch(); blades(b); const g = own(b.geometry()); for (const m of s.mills) { const q = new THREE.Mesh(g, built); q.castShadow = q.receiveShadow = true; q.position.set(m.x + Math.sin(m.ry) * 0.16 * s.U, m.y, m.z + Math.cos(m.ry) * 0.16 * s.U); q.rotation.order = 'YXZ'; q.rotation.y = m.ry; q.scale.setScalar(s.U); map.add(q); mills.push(q); } }
  let boats: THREE.InstancedMesh | null = null; if (s.boats.length) { const b = new Batch(); sailboat(b); boats = instanced(own(b.geometry()), built, s.boats.map((q) => ({ ...q, y: 0 }))); map.add(own(boats)); }

  yield;
  // vegetação
  const leaf = leafTextures(o.seed); own(leaf.leaf); own(leaf.pine);
  const foliage = (tex: THREE.Texture, key: string) => own(natural(new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, alphaTest: 0.42, roughness: 0.95, side: THREE.DoubleSide }), sh, { key, color: 'diffuseColor.rgb/=max(diffuseColor.a,.3);', normal: 'normal=normalize(vNormal);' }));
  const mLeaf = foliage(leaf.leaf, 'folha'), mPine = foliage(leaf.pine, 'folha'), few = small;
  const put = (g: THREE.BufferGeometry, m: THREE.Material, l: Inst[], cast = true, receive = true) => { own(g); if (l.length) map.add(own(instanced(g, m, l, cast, receive))); };
  put(broadleaf(3, few ? 46 : 15, 1, 1), mLeaf, s.oak); put(broadleaf(9, few ? 34 : 12, 0.72, 1.18), mLeaf, s.birch); put(conifer(few ? 7 : 4, 1), mPine, s.pine); put(bush(5), mLeaf, s.bush, few);
  const stone = own(natural(new THREE.MeshStandardMaterial({ roughness: 0.95 }), sh, { key: 'pedra', vertHead: 'varying vec3 vP;', vert: 'vP=position;', fragHead: 'varying vec3 vP;', color: 'diffuseColor.rgb*=.7+.6*texture2D(uNz,vP.xy*.6+vP.z*.4).r;' })); put(rock(2), stone, s.rock);
  yield;
  // gente e bichos: a cor da instância só entra na roupa
  const cloth = own(natural(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), sh, { key: 'gente', vert: '\n#ifdef USE_INSTANCING_COLOR\n if(color.r<.99) vColor.rgb=color.rgb;\n#endif\n' }));
  const walkers = s.walks.map(() => ({ x: 0, y: 0, z: 0, ry: 0, s: 1, c: 0xffffff })), crowd = instanced(own(person(small)), cloth, [...s.people, ...walkers.map((w, i) => ({ ...w, c: s.walks[i].c }))]); map.add(own(crowd));
  if (s.sheep.length) put(sheep(), own(natural(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), sh, { key: 'ovelha' })), s.sheep);

  yield;
  // nuvens e fumaça: placas sempre de frente para a câmera
  const puffs = s.smoke.slice(0, 7).flatMap((p) => [0, 1, 2, 3, 4, 5].map((k) => ({ p, k }))), air: Inst[] = [...s.clouds, ...puffs.map(({ p }) => ({ x: p[0], y: p[1], z: p[2], ry: 0, s: 0.1 }))];
  let sky: THREE.InstancedMesh | null = null; const skyTone = { value: new THREE.Color(0xffffff) };
  if (air.length) {
    const m = own(new THREE.MeshBasicMaterial({ map: own(cloudTexture(o.seed)), transparent: true, depthWrite: false, opacity: 0.8, color: skyTone.value }));
    m.onBeforeCompile = (q) => { q.fragmentShader = 'varying float vA;\n' + q.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a*=vA;'); q.vertexShader = 'varying float vA;\n' + q.vertexShader.replace('#include <project_vertex>', 'float iS=length(instanceMatrix[0].xyz);vA=iS<.45?.5:1.;vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);mvPosition.xy+=position.xy*vec2(1.,iS<.45?.9:.5)*iS*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*mvPosition;'); };
    m.customProgramCacheKey = () => 'realista-nuvem'; sky = instanced(own(new THREE.PlaneGeometry(1, 1)), m, air, false, false); sky.renderOrder = 3; map.add(own(sky));
  }

  yield;
  // luzes da noite
  const dot = own(softDot()), lg = own(new THREE.BufferGeometry()), glowMat = own(new THREE.PointsMaterial({ map: dot, color: 0xffb765, size: 1.15 * K * s.U, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
  lg.setAttribute('position', new THREE.Float32BufferAttribute(s.lamps.flatMap((l) => [l.x, l.y, l.z]), 3)); const halos = new THREE.Points(lg, glowMat); halos.visible = false; halos.renderOrder = 4; halos.frustumCulled = false; map.add(halos);
  let beam: THREE.Mesh | null = null;
  if (s.beam) {
    const [c, g] = canvas(4, 64), q = g.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, 'rgba(255,226,160,.42)'); q.addColorStop(1, 'rgba(255,226,160,0)'); g.fillStyle = q; g.fillRect(0, 0, 4, 64);
    const tx = own(new THREE.CanvasTexture(c)), m = own(new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })), pg = own(new THREE.CylinderGeometry(0.03, 0.26, 1.9, 14, 1, true)); pg.translate(0, -0.95, 0); pg.rotateZ(Math.PI / 2 - 0.06);
    beam = new THREE.Mesh(pg, m); beam.position.set(...s.beam); beam.visible = false; beam.renderOrder = 4; map.add(beam);
  }

  const along = (p: PathPt[], d: number) => { let i = 1; while (i < p.length - 1 && p[i].s < d) i++; const a = p[i - 1], b = p[i], k = Math.min(1, Math.max(0, (d - a.s) / (b.s - a.s || 1))), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l }; };
  const animate = (t: number) => {
    sh.uTime.value = t;
    s.walks.forEach((w, i) => { const L = w.path[w.path.length - 1].s, m = (((w.at + t * w.v) % (2 * L)) + 2 * L) % (2 * L), back = m > L, q = along(w.path, back ? 2 * L - m : m), side = w.side * w.path[0].w * 0.55, d = (w.v < 0 ? -1 : 1) * (back ? -1 : 1); place(crowd, s.people.length + i, { x: q.x - q.dz * side, y: q.y + 0.004 + Math.abs(Math.sin(t * 7 + i)) * 0.004, z: q.z + q.dx * side, ry: Math.atan2(q.dx * d, q.dz * d), s: s.U }); }); crowd.instanceMatrix.needsUpdate = true;
    if (boats) { s.boats.forEach((b, i) => { const a = b.ry + t * 0.05, l = b.loop ?? 0; place(boats!, i, { x: b.x + Math.cos(a) * l * 0.5, z: b.z + Math.sin(a) * l * 0.5, y: 0.006 * Math.sin(t * 1.4 + i * 2), ry: -a - Math.PI / 2, s: b.s }); }); boats.instanceMatrix.needsUpdate = true; }
    mills.forEach((m) => { m.rotation.z = t * 0.6 + 0.4; }); if (beam) beam.rotation.y = t * 0.5 + 0.6;
    if (sky) { s.clouds.forEach((c, i) => place(sky!, i, { ...c, x: c.x + Math.sin(t * 0.05 + i) * (c.s > 0.9 ? 0.25 : 0.03) })); puffs.forEach(({ p, k }, i) => { const a = (t * 0.12 + k / 6 + Math.floor(i / 6) * 0.13) % 1; place(sky!, s.clouds.length + i, { x: p[0] + a * a * 0.16 * s.U, y: p[1] + a * 0.34 * s.U, z: p[2], ry: 0, s: s.U * (0.09 + a * 0.26) * Math.min(1, (1 - a) * 2.2) }); }); sky.instanceMatrix.needsUpdate = true; }
  };
  animate(0);

  return {
    group, radius: RADIUS / s.fill, front: s.front,
    update(time: number, still: boolean) { animate(still ? 0 : time); },
    setReality(r: string) { const night = r === 'vazio'; sh.uNight.value = night ? 1 : 0; sh.uHaze.value.set(night ? 0x2b2150 : 0xd3e2ec); built.emissiveIntensity = night ? 1.25 : 0; halos.visible = night; if (beam) beam.visible = night; skyTone.value.set(night ? 0x6b5f96 : 0xffffff); if (sky) (sky.material as THREE.MeshBasicMaterial).color.copy(skyTone.value); },
    dispose() { owned.forEach((x) => x.dispose()); group.clear(); },
  };
}
