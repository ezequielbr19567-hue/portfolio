// O que se vê na viagem: por dentro da fenda, atrás do Zefim, com os mundos dele passando dos lados.
// Não toca na página: roda igual num worker ou na própria aba.
import * as THREE from "three";
import type { TripState } from "@/lib/viagem";
import { create as createZefim } from "./models/zefim/zefim";
import { WORLDS } from "./mundos";

export type TripScene = {
  resize(width: number, height: number, density: number): void;
  /** Leva tudo à placa de vídeo antes de alguém ver. */
  warm(): void;
  /** `dawn`: do outro lado é dia. */
  light(dawn: boolean): void;
  draw(ms: number, state: TripState): void;
  /** O mesmo espaço quase parado, para quem só espia pela fenda. */
  peek(ms: number): void;
  dispose(): void;
};

/** Até onde se enxerga, em unidades da cena. */
const FAR = 120;
/** Unidades por segundo dos mundos e dos cacos na velocidade máxima. */
const TOP_SPEED = 62;
const NIGHT = "#150b2c";
const TINTS = ["#ffffff", "#c9a8ff", "#ff5fae", "#38c6c0", "#ffb75a", "#ffffff", "#e9e2ff"];
const SHARD_TINTS = ["#ff5fae", "#8c5bd6", "#5b3aa8", "#38c6c0", "#c9a8ff", "#ff8c2a", "#7443c4"];
/** Onde cada mundo passa: lado, altura, distância na partida, tamanho e giro. */
const ROUTE: [number, number, number, number, number][] = [[-5.6, 1.5, -30, 1.25, 0.5], [5.9, -0.9, -41, 1.15, -0.4], [-6.2, -1.7, -54, 1.05, 0.7], [5.4, 2.3, -66, 1.1, -0.8]];
const LAP = 78;

/** Sorteio repetível: a viagem é sempre a mesma. */
function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const easeOut = (k: number) => 1 - (1 - k) ** 3;

function createSky() {
  const uniforms = {
    uView: { value: new THREE.Vector2(1, 1) }, uTravel: { value: 0 }, uGlow: { value: 0 }, uSpeed: { value: 0 },
    uCore: { value: new THREE.Color() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 1., 1.); }",
    fragmentShader: `
      varying vec2 vAt; uniform vec2 uView; uniform float uTravel, uGlow, uSpeed; uniform vec3 uCore;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float clouds(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 19.) * .15; }
      void main() {
        vec2 p = vAt * uView; float r = length(p) + 1e-4; vec2 way = p / r;
        // Paredes de nuvem que correm para fora do ponto de fuga.
        float deep = log(r + .02);
        float cloud = clouds(way * 2.2 + vec2(deep * 1.3 - uTravel * .035, deep * .7));
        float vein = clouds(way * 5.1 + vec2(3. - uTravel * .06, deep * 2.6 - uTravel * .05));
        vec3 color = mix(vec3(.066, .035, .145), vec3(.205, .105, .38), smoothstep(.25, .8, cloud));
        color = mix(color, vec3(.62, .2, .56), smoothstep(.56, .86, vein) * .42 * smoothstep(.05, .5, r));
        color += vec3(.05, .26, .29) * smoothstep(.62, .9, clouds(way * 3.3 + vec2(11., deep * 1.9 - uTravel * .04))) * .55;
        color *= 1. - .38 * smoothstep(.2, 1.5, r);
        // A luz do outro lado.
        float core = uGlow * .055 / (r * r + .03) + uGlow * .16 / (r + .22);
        color += uCore * min(core, 1.6);
        gl_FragColor = vec4(min(color, 1.), 1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

/** Estrelas que viram riscos conforme a velocidade. Um retângulo fino por estrela, esticado na placa de vídeo. */
function createStars(count: number) {
  const roll = dice(7), shape = new THREE.InstancedBufferGeometry();
  shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  shape.setIndex([0, 1, 2, 0, 2, 3]);
  const seeds = new Float32Array(count * 4), tints = new Float32Array(count * 3), color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const turn = roll() * Math.PI * 2, far = 1.6 + Math.pow(roll(), 0.7) * 30;
    seeds.set([Math.cos(turn) * far, Math.sin(turn) * far * 0.8, roll(), 0.55 + roll() ** 3 * 1.5], i * 4);
    color.set(TINTS[Math.floor(roll() * TINTS.length)]).convertLinearToSRGB().toArray(tints, i * 3);
  }
  shape.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
  shape.setAttribute("aTint", new THREE.InstancedBufferAttribute(tints, 3));
  const uniforms = { uTravel: { value: 0 }, uStretch: { value: 0 }, uPixels: { value: new THREE.Vector2(1, 1) }, uWidth: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `
      attribute vec4 aSeed; attribute vec3 aTint;
      uniform float uTravel, uStretch, uWidth; uniform vec2 uPixels;
      varying vec3 vTint; varying vec2 vAt; varying float vFade;
      void main() {
        float z = -mod(aSeed.z * ${FAR}. - uTravel, ${FAR}.);
        vec3 head = vec3(aSeed.xy, min(z, -.8)), tail = vec3(aSeed.xy, min(z, -.8) - uStretch * (.5 + aSeed.w * .5));
        vec4 a = projectionMatrix * modelViewMatrix * vec4(head, 1.), b = projectionMatrix * modelViewMatrix * vec4(tail, 1.);
        vec2 line = (a.xy / a.w - b.xy / b.w) * uPixels, way = normalize(line + vec2(1e-4, 0.)), side = vec2(-way.y, way.x);
        float wide = uWidth * aSeed.w * clamp(26. / (-head.z + 6.), .45, 2.1);
        // Mais fina que um ponto da tela ela viraria tracejado: fica com um ponto e brilha menos.
        float shown = max(wide, .8);
        vec4 spot = mix(b, a, position.y);
        spot.xy += (side * position.x + way * (position.y * 2. - 1.)) * shown / uPixels * spot.w;
        gl_Position = spot;
        vTint = aTint; vAt = vec2(position.x, position.y);
        vFade = (1. - smoothstep(${FAR * 0.62}, ${FAR}., -z)) * smoothstep(.4, 5., -z) * wide / shown;
      }`,
    fragmentShader: `
      varying vec3 vTint; varying vec2 vAt; varying float vFade; uniform float uStretch;
      void main() {
        float edge = 1. - vAt.x * vAt.x, along = mix(1. - abs(vAt.y * 2. - 1.) * .6, vAt.y * vAt.y, clamp(uStretch * .6, 0., 1.));
        gl_FragColor = vec4(vTint * edge * along * vFade, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(shape, material);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/** Cacos da fenda nas paredes do túnel, em três trechos que se revezam. */
function createShards() {
  const roll = dice(41), chunks: THREE.InstancedMesh[] = [], each = 54, long = FAR / 3;
  const shape = new THREE.TetrahedronGeometry(1, 0).scale(1, 0.22, 0.62).rotateZ(0.6);
  const material = new THREE.MeshLambertMaterial({ flatShading: true, emissive: 0x2a1450 });
  const spot = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), matrix = new THREE.Matrix4(), color = new THREE.Color();
  for (let c = 0; c < 3; c++) {
    const mesh = new THREE.InstancedMesh(shape, material, each);
    for (let i = 0; i < each; i++) {
      const angle = (i / each) * Math.PI * 2 * 5.3 + roll(), far = 8.6 + roll() ** 1.6 * 9;
      spot.set(Math.cos(angle) * far, Math.sin(angle) * far * 0.82, -roll() * long);
      turn.setFromEuler(new THREE.Euler(roll() * 6.3, roll() * 6.3, roll() * 6.3));
      size.setScalar(0.45 + roll() ** 2 * 2.3);
      mesh.setMatrixAt(i, matrix.compose(spot, turn, size));
      mesh.setColorAt(i, color.set(SHARD_TINTS[Math.floor(roll() * SHARD_TINTS.length)]));
    }
    mesh.frustumCulled = false;
    chunks.push(mesh);
  }
  return { chunks, long, material, shape };
}

export function createTripScene(canvas: HTMLCanvasElement | OffscreenCanvas, stars = 900): TripScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(NIGHT);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.3, 200);
  scene.fog = new THREE.Fog(0x2b1750, 34, 96);
  const sun = new THREE.DirectionalLight(0xf3e8ff, 2.5), back = new THREE.DirectionalLight(0xff7fc0, 1.7);
  sun.position.set(-3, 6, 7);
  back.position.set(2, -1, -8);
  scene.add(new THREE.HemisphereLight(0xe5d4ff, 0x4a2a86, 1.5), sun, back);

  const sky = createSky(), field = createStars(stars), shards = createShards();
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x120a24 });
  const worlds = WORLDS.map((make, i) => {
    const mesh = new THREE.Mesh(make(), paint), tilt = new THREE.Group();
    tilt.add(mesh);
    tilt.rotation.set(0.32, 0, ROUTE[i][4] * 0.4);
    scene.add(tilt);
    return { tilt, mesh };
  });
  scene.add(sky.mesh, field.mesh, ...shards.chunks);

  const zefim = createZefim({ reality: "vazio" });
  const holder = new THREE.Group(), pointer = { x: 0, y: 0 };
  zefim.group.position.sub(new THREE.Box3().setFromObject(zefim.group).getBoundingSphere(new THREE.Sphere()).center);
  holder.add(zefim.group);
  scene.add(holder);

  // `travel` e `clock` seguem de onde estavam quando quem espiava decide viajar.
  let travel = 0, clock = 0, last = 0, aspect = 1, narrow = 1;
  const core = sky.uniforms.uCore.value;
  const light = (dawn: boolean) => {
    // A cena soma esta cor sem conversão: guardo os valores da tela.
    core.set(dawn ? "#fff0cf" : "#ff9fd0").convertLinearToSRGB();
  };
  light(false);

  function place(ms: number, { phase, at, speed }: TripState, peeking = false) {
    const seconds = ms / 1000, step = clamp(seconds - last, 0, 0.05);
    last = seconds;
    clock += step;
    travel += (peeking ? 2.4 : 5 + speed * TOP_SPEED) * step;
    const leaving = phase === "chega" ? at : phase === "fim" ? 1 : 0;

    camera.fov = lerp(58, 78, speed);
    camera.rotation.z = Math.sin(clock * 1.1) * 0.07;
    camera.position.set(Math.sin(clock * 0.9) * 0.35, Math.cos(clock * 1.3) * 0.22, 0);
    camera.updateProjectionMatrix();

    sky.uniforms.uTravel.value = travel;
    sky.uniforms.uGlow.value = 0.34 + speed * 0.4 + easeOut(leaving) * 2.2;
    field.uniforms.uTravel.value = travel * 1.7;
    field.uniforms.uStretch.value = 0.12 + speed * speed * 15;

    worlds.forEach(({ tilt, mesh }, i) => {
      const [x, y, start, size, turn] = ROUTE[i];
      // Passou da câmera: volta para o fim da fila, para quem espera a página continuar vendo mundos.
      const z = start + travel, lap = Math.max(0, Math.ceil((z - 8) / LAP));
      tilt.position.set(x * lerp(0.62, 1, narrow), y * lerp(1.7, 1, narrow), z - lap * LAP);
      tilt.scale.setScalar(size);
      mesh.rotation.y = clock * turn + i * 1.4;
    });
    shards.chunks.forEach((chunk, i) => {
      chunk.position.z = ((travel * 1.15 + i * shards.long) % FAR) - FAR + shards.long + 4;
      chunk.rotation.z = clock * 0.16 + i * 2.1;
      chunk.scale.set(lerp(0.66, 1, narrow), 1, 1);
    });

    holder.visible = !peeking;
    if (peeking) return;
    // O Zefim entra por baixo da câmera, guia o caminho e dispara para a luz.
    const enter = easeOut(clamp(ms / 900, 0, 1)), dash = leaving * leaving;
    holder.position.set(
      lerp(2.4, Math.sin(seconds * 1.9) * 0.9 * lerp(0.5, 1, narrow), enter) * (1 - dash),
      lerp(-4.5, -0.75 + Math.sin(seconds * 2.6) * 0.35, enter) * (1 - dash),
      lerp(-3, -8.6, enter) - dash * 74,
    );
    holder.scale.setScalar(lerp(0.66, 1.2, narrow));
    holder.rotation.set(0.12 + Math.cos(seconds * 1.9) * 0.16, lerp(0.35, 0.82, enter) + dash * 0.5, 0.16 + Math.sin(seconds * 1.9) * -0.2, "YXZ");
    // Um parafuso no trecho mais rápido, em torno do próprio corpo.
    if (phase === "dobra") holder.rotateX(THREE.MathUtils.smootherstep(at, 0.34, 0.86) * Math.PI * 2);
    zefim.update(seconds + 1.2, { pointer, still: false, pose: { side: 1, gaze: 0, rest: 0, asleep: 0, yawn: 0, nod: 0, flap: 1.5 + speed * 2.2, tilt: 0, puff: speed * 0.5, blink: 0, bliss: 0, wag: 0.4, squash: -speed * 0.6, curl: 0 } });
  }

  return {
    resize(width, height, density) {
      aspect = width / height;
      // 0 no celular em pé, 1 na tela larga.
      narrow = clamp((aspect - 0.5) / 0.9, 0, 1);
      renderer.setPixelRatio(density);
      renderer.setSize(width, height, false);
      camera.aspect = aspect;
      sky.uniforms.uView.value.set(aspect, 1).multiplyScalar(Math.max(1, 0.8 / aspect));
      field.uniforms.uPixels.value.set(width, height);
      field.uniforms.uWidth.value = Math.max(1.1, Math.min(width, height) / 620);
    },
    warm() {
      place(0, { phase: "abre", at: 0, speed: 0 });
      renderer.render(scene, camera);
      travel = clock = last = 0;
    },
    light,
    draw(ms, state) {
      place(ms, state);
      renderer.render(scene, camera);
    },
    peek(ms) {
      place(ms, { phase: "dobra", at: 0, speed: 0 }, true);
      renderer.render(scene, camera);
    },
    dispose() {
      zefim.dispose();
      scene.traverse((item) => {
        const { geometry, material } = item as THREE.Mesh;
        geometry?.dispose();
        for (const one of material ? [material].flat() : []) one.dispose();
      });
      renderer.dispose();
    },
  };
}
