import * as THREE from "three";
import { emit, EVENTS, listen, type FlightState } from "@/lib/events";
import {
  AWAY, bodyBox, CHASE, covered, DENSITY, DIVE, edgeHeight, edgePerch, facing, findPerch, followTarget, GROUNDED, LAND, layerMove, leavesHome, makeRope, nextQuality,
  nextState, REACH, ropePath, spring, stepRope, tapReaction, visible, watchCircles,
  wingBox, type Body, type Box, type HomeView, type Perch, type Point, type Rope,
} from "@/lib/flight";
import { isStill } from "@/lib/motion";
import { TYPING } from "@/lib/realityClient";
import { createViewer } from "./engine";
import type { HomeShot, ZefimHome } from "./home";
import type { Pose } from "./models/zefim/zefim";
import { measurePage, onScreen, type Page } from "./obstacles";

/** Largura dele em viagem, com a fita da cauda. */
const SIZE = { mouse: 230, touch: 150 };
const LAUNCH = 0.85, RETURN = 1.05, LOOP = 1;
/** Apagar ou acender na troca de camada, em segundos. */
const SWAP = 0.075;
/** Folga do canvas em volta dele: cabe a pirueta inteira. */
const ROOM = 1.5;
const INTERACTIVE = "a, button, input, select, textarea, label, summary, video, iframe, dialog, [role=button], .island-stage";
const SPIN_EVERY = 4000, LOOP_EVERY = 2600;

const { clamp, lerp } = THREE.MathUtils;
const soft = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
const FORWARD = new THREE.Vector3(0, 0, 1), RIGHT = new THREE.Vector3(1, 0, 0), UP = new THREE.Vector3(0, 1, 0);

/**
 * Zefim fora da ilha: um canvas pequeno que atravessa a página por `transform`, atrás do conteúdo e sem nunca receber clique.
 * As regras (quando sair, onde pousar, para onde voar) são de lib/flight.ts; aqui ficam o corpo, a linha e os ouvidos.
 */
export function mountFlight(layer: HTMLElement, home: ZefimHome) {
  const canvas = layer.querySelector("canvas")!, find = (name: string) => layer.querySelector<SVGElement>(`.voo-${name}`)!;
  const line = find("linha"), halo = find("halo"), rest = find("resto"), shard = find("caco"), tip = find("ponta");
  const html = document.documentElement, site = layer.parentElement!;
  let level = 0;
  const viewer = createViewer(canvas, 30, {
    sized: true,
    fps: window.matchMedia("(hover: none)").matches ? 30 : undefined,
    onPace(average) {
      if (state === "home") return;
      const next = nextQuality(level, average);
      if (next === level) return;
      level = next;
      side = 0;
    },
  });
  if (!viewer) return null;
  const { camera } = viewer, { zefim } = home;
  const holder = new THREE.Group();
  viewer.scene.add(holder);

  let state: FlightState = "home", announced: FlightState = "home";
  const body: Body = { x: 0, y: 0, vx: 0, vy: 0 };
  const view = { width: window.innerWidth, height: window.innerHeight };
  /** Lado do canvas em px; 0 pede um tamanho novo no próximo quadro. */
  let side = 0;
  let was = 0, launch = 1, back = 0, depth = 10, gone = 0;
  let aside = { x: 0, y: 0 };
  let from = { unit: 1, turn: new THREE.Quaternion() };
  let exit: Body = { ...body };
  let unit = 1, exitUnit = 1;

  // Página
  let page: Page = { boxes: [], pinned: [] }, near: Box[] = [], lookedAt = 0, nest: Box | null = null, stale = true;
  const nestButton = () => site.querySelector<HTMLElement>(".contact .zefim-pousado");

  // Pessoa
  let pointer: Point | null = null, mouse = false, heading: Point = { x: 0.8, y: 0.6 }, speed = 0, movedAt = 0;
  let gestureAt = performance.now(), link: Element | null = null, linkAt: Point | null = null, touched: Point | null = null, visitUntil = 0, diveUntil = 0;
  let wind = 0, height: number | null = null, roomless = false, lastY = window.scrollY, scrollAt = 0;

  // Corpo
  let look: 1 | -1 = 1, turn = 1, tilt = 0, bank = 0, asleep = 0, resting = 0, flap = 1, angle: number | null = null, wanted: number | null = null, reach = REACH, wantedReach = REACH;
  let perch: Perch | null = null, landed = false, loopAt = -10, spunAt = -1e5, loopedAt = -1e5, nodAt = -10, yawnAt = -10, clock = 0, rapidAt = 0;
  let raised = false, dim = false, veil = 1, swapping = false, lit = 1;

  // Linha
  let rope: Rope | null = null, stub: Rope | null = null, glow = 0, cutAt = -10, slack = 1;

  const edge = () => !mouse || !pointer;
  const typing = () => !!document.activeElement?.matches(TYPING);
  const size = () => (edge() || view.width < 700 ? SIZE.touch : SIZE.mouse);

  function homeView(shot?: HomeShot): HomeView | null {
    const rect = home.rect();
    if (!rect.width || !rect.height) return null;
    const { y, unit: scale } = shot ?? home.shot(rect);
    const seen = Math.min(rect.bottom, view.height) - Math.max(rect.top, 0);
    return { ratio: clamp(seen / Math.min(rect.height, view.height), 0, 1), top: rect.top, y, size: home.width * scale };
  }

  function look3d(shot: HomeShot) {
    camera.position.copy(shot.eye);
    camera.quaternion.copy(shot.aim);
    holder.position.copy(shot.spot);
    ({ depth, aside } = shot);
  }

  /** Solta-se do lugar exato onde estava: mesmo ponto, mesmo tamanho, mesma pose. */
  function takeOff() {
    const shot = home.shot(home.rect());
    look3d(shot);
    Object.assign(body, { x: shot.x, y: shot.y, vx: 0, vy: 0 });
    from = { unit: shot.unit, turn: shot.aim.clone().invert().multiply(shot.pose) };
    launch = side = back = tilt = bank = asleep = resting = gone = 0;
    look = turn = flap = slack = 1;
    rope = stub = perch = null;
    swapping = false;
    lit = 1;
    raise(home.painted);
    enter("loose");
    canvas.style.visibility = "visible";
    viewer!.setActive(true);
    home.leave(holder);
    zefim.poke();
    viewer!.flush();
  }

  /** O modelo volta para a casa; a troca acontece nos dois canvas no mesmo quadro. */
  function settle() {
    if (!home.away) return;
    enter("home");
    canvas.style.visibility = "hidden";
    canvas.style.opacity = "";
    showLine(0);
    home.comeBack();
    viewer!.setActive(false);
  }

  function enter(next: FlightState) {
    const before = state;
    state = next;
    if (next === "home") delete html.dataset.voo;
    else html.dataset.voo = next;
    if (next === "return") {
      back = 0;
      exit = { ...body };
      exitUnit = unit;
    }
    if (next === "loose" && before === "return") {
      from = { unit, turn: camera.quaternion.clone().invert().multiply(holder.quaternion) };
      launch = 0;
    }
    if (next === "perch") {
      perch = null;
      landed = false;
    }
    if (next === "sleep") viewer!.setActive(false);
    if (before === "sleep") yawnAt = clock;
    // O pouso só é notícia quando as patas chegam.
    if (next !== "perch") announce(next);
  }

  function announce(next: FlightState) {
    if (next === announced) return;
    announced = next;
    emit(EVENTS.voo, { state: next });
  }

  function raise(up: boolean) {
    if (raised === up) return;
    raised = up;
    layer.toggleAttribute("data-alto", up);
  }

  function pirouette() {
    const now = performance.now();
    if (now - spunAt < 1200) return;
    spunAt = now;
    zefim.poke();
    emit(EVENTS.pirueta);
  }

  /* ---------- pessoa ---------- */

  function gesture() {
    gestureAt = performance.now();
    if (state === "home") return;
    viewer!.setActive(true);
  }

  /** Letra num campo não acorda quem já dorme. */
  function onKey() {
    if (state !== "sleep" || !typing()) gesture();
  }

  const circles = watchCircles();
  function moveTo(x: number, y: number, now: number) {
    const last = pointer, gap = (now - movedAt) / 1000;
    movedAt = now;
    pointer = { x, y };
    if (!last || gap > 0.12 || gap <= 0) return;
    const vx = (x - last.x) / gap, vy = (y - last.y) / gap, fast = Math.hypot(vx, vy);
    speed = lerp(speed, fast, 0.35);
    if (fast > 60) {
      heading = { x: lerp(heading.x, vx / fast, 0.22), y: lerp(heading.y, vy / fast, 0.22) };
    }
    if (state !== "follow") return;
    if (circles(pointer, now) && now - loopedAt > LOOP_EVERY) {
      loopedAt = now;
      loopAt = clock;
    } else if (speed > 3000 && now - spunAt > SPIN_EVERY && Math.hypot(x - body.x, y - body.y) > REACH * 1.6) pirouette();
  }

  function onMove(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    // O navegador repete o último movimento quando a página muda embaixo do cursor parado.
    if (pointer && event.clientX === pointer.x && event.clientY === pointer.y) return;
    mouse = true;
    moveTo(event.clientX, event.clientY, performance.now());
    aimAt(event.target as Element | null);
    gesture();
  }

  /** Sobre um link, o olhar vai para ele. */
  function aimAt(target: Element | null) {
    const next = target?.closest?.("a, button, [role=button], summary") ?? null;
    if (next === link) return;
    link = next;
    const rect = next?.getBoundingClientRect();
    linkAt = rect && rect.width < view.width * 0.6 ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
  }

  function onWheel(event: WheelEvent) {
    if (!pointer) {
      mouse = true;
      pointer = { x: event.clientX, y: event.clientY };
    }
    gesture();
  }

  function onDown(event: PointerEvent) {
    if (event.pointerType === "touch") {
      mouse = false;
      touched = { x: event.clientX, y: event.clientY };
    }
    gesture();
  }

  function onScroll() {
    const now = performance.now(), dy = window.scrollY - lastY;
    lastY = window.scrollY;
    lookedAt = 0;
    linkAt = null;
    link = null;
    if (state === "home") {
      check();
    } else {
      // A rolagem é vento: a página que sobe o empurra para cima.
      wind = clamp(wind - dy / view.height, -0.3, 0.3);
      if (state === "follow" && dy) body.vy -= clamp(dy * 3, -260, 260);
      if (edge() && now - scrollAt > 0 && Math.abs(dy) / Math.max(8, now - scrollAt) > 6 && now - spunAt > SPIN_EVERY) {
        pirouette();
        // Sem linha para esticar, o deslize forte é o puxão que chama o caco do Risco.
        emit(EVENTS.rapido, { speed: 1 });
      }
    }
    scrollAt = now;
    gesture();
  }

  /** Quem anda pela página com Tab também tem companhia: o foco faz as vezes do ponteiro. */
  function onFocus(event: FocusEvent) {
    const target = event.target as Element | null;
    if (state === "home" || !target?.matches?.(":focus-visible") || target.matches(TYPING)) return;
    const rect = target.getBoundingClientRect();
    mouse = true;
    pointer = { x: clamp(rect.right, 0, view.width), y: clamp(rect.top + rect.height / 2, 0, view.height) };
    aimAt(target);
    gesture();
  }

  function onClick(event: MouseEvent) {
    if (state === "home" || state === "return") return;
    const at = { x: event.clientX, y: event.clientY }, now = performance.now();
    const reaction = tapReaction({
      interactive: event.detail === 0 || !!(event.target as Element | null)?.closest?.(INTERACTIVE),
      selecting: !window.getSelection()?.isCollapsed,
      distance: Math.hypot(at.x - body.x, at.y - body.y),
    });
    if (reaction === "nod") nodAt = clock;
    if (reaction === "pirouette") {
      pirouette();
      window.dispatchEvent(new CustomEvent("fenda:zefim"));
    }
    if (reaction !== "nod" && reaction !== null && edge()) visitUntil = now + 1500;
    if (reaction === "dive") diveUntil = now + 700;
  }

  /* ---------- casa ---------- */

  function check() {
    if (state !== "home" || level >= GROUNDED || isStill() || html.dataset.intro || document.hidden) return;
    if (leavesHome(homeView())) takeOff();
  }

  function look2d(now: number) {
    if (stale) {
      stale = false;
      page = measurePage(site);
      const rect = nestButton()?.getBoundingClientRect();
      nest = rect ? { left: rect.left + window.scrollX, right: rect.right + window.scrollX, top: rect.top + window.scrollY, bottom: rect.bottom + window.scrollY, kind: "solid" } : null;
      lookedAt = 0;
    }
    if (now - lookedAt < 120) return false;
    lookedAt = now;
    near = onScreen(page, view);
    return true;
  }

  /** O lugar do Zefim pousado do contato, quando está à vista. */
  function nestSpot() {
    if (!nest) return null;
    const top = nest.top - window.scrollY, bottom = nest.bottom - window.scrollY;
    if (Math.min(bottom, view.height) - Math.max(top, 0) < (bottom - top) * 0.6) return null;
    return { x: (nest.left + nest.right) / 2 - window.scrollX, y: (top + bottom) / 2, width: nest.right - nest.left };
  }

  /* ---------- um quadro ---------- */

  viewer.onReality((next) => {
    // Em casa, quem avisa o modelo é a própria casa.
    if (home.away) zefim.setReality(next);
  });
  viewer.onContext((lost) => {
    if (!lost) return;
    level = GROUNDED;
    settle();
  });

  viewer.onFrame((time, still) => {
    const dt = clamp(time - was, 0, 0.05), now = performance.now();
    was = time;
    if (state === "home") return;
    if (still) return settle();
    clock += dt;
    const shot = home.shot(home.rect());
    if (level >= GROUNDED) {
      // Aparelho sem fôlego: ele se apaga com calma e fica só na ilha.
      gone = Math.min(1, gone + dt * 3);
      if (gone === 1) return settle();
    }

    const fresh = look2d(now), roost = nestSpot(), quiet = typing();
    // Na borda, só chegou quem já está na altura escolhida: dormir no caminho o deixaria preso atrás de um cartão.
    const spot = edgeSpot(), arrived = state === "return" ? back >= 1 : state === "loose" ? launch >= 1 && (!edge() || Math.hypot(body.x - spot.x, body.y - spot.y) < 8) : landed;
    const next = nextState(state, { home: homeView(shot), edge: edge(), idle: now - gestureAt, typing: quiet, nest: !!roost, arrived, visiting: now < visitUntil });
    if (next === "home") {
      body.x = shot.x;
      return settle();
    }
    if (next !== state) enter(next);
    // Um gesto religa o desenho; se ele segue dormindo (há um campo em uso), volta a parar.
    if (state === "sleep") viewer.setActive(false);

    fly(dt, now, shot, fresh, roost, quiet);
    draw(dt, now, shot, roost);
  });

  function edgeSpot(): Point {
    const y = height ?? view.height * 0.44;
    return { x: view.width + size() * (roomless ? AWAY : -0.06), y: clamp(y + view.height * wind, size() * 0.6, view.height - size() * 0.6) };
  }

  function fly(dt: number, now: number, shot: HomeShot, fresh: boolean, roost: ReturnType<typeof nestSpot>, quiet: boolean) {
    wind *= Math.exp(-dt * 1.6);
    if (now - movedAt > 90) speed *= Math.exp(-dt * 6);
    launch = Math.min(1, launch + dt / LAUNCH);
    // Rolagem parada: na borda, ele escolhe uma altura sem texto.
    if (fresh && edge() && now - scrollAt > 220) {
      const y = edgeHeight({ x: view.width - size() * 0.06, y: height ?? view.height * 0.44, size: size(), view, boxes: near });
      roomless = y === null;
      height = y ?? height;
    }

    if (state === "return") {
      back = Math.min(1, back + dt / RETURN);
      const e = soft(back), carry = back * (1 - back) * (1 - back) * RETURN, x = body.x, y = body.y;
      body.x = lerp(exit.x, shot.x, e) + exit.vx * carry;
      body.y = lerp(exit.y, shot.y, e) + exit.vy * carry - Math.sin(Math.PI * back) ** 2 * 90;
      if (dt) Object.assign(body, { vx: (body.x - x) / dt, vy: (body.y - y) / dt });
      return;
    }
    if (state === "sleep" || clock - yawnAt < 0.4) {
      if (roost) Object.assign(body, { x: roost.x, y: roost.y });
      spring(body, { ...body }, dt, LAND);
      return;
    }
    if (state === "perch") {
      perch ??= quiet && !roost ? edgePerch(body, view, size(), near) : roost ? { ...roost, kind: "gap" } : findPerch({ from: body, size: size(), boxes: near, view });
      if (roost) Object.assign(perch, { x: roost.x, y: roost.y });
      spring(body, perch, dt, LAND);
      if (!landed && Math.hypot(body.x - perch.x, body.y - perch.y) < 5 && Math.hypot(body.vx, body.vy) < 40) {
        landed = true;
        announce("perch");
      }
      return;
    }
    const goal = touched && edge() ? touched : pointer;
    if ((state === "loose" && edge()) || !goal) {
      spring(body, edgeSpot(), dt, LAND);
      return;
    }
    if (now < diveUntil || edge()) {
      spring(body, { x: goal.x, y: goal.y - size() * 0.42 }, dt, edge() ? CHASE : DIVE);
      angle = wanted = null;
      return;
    }
    if (fresh || wanted === null) ({ angle: wanted, reach: wantedReach } = followTarget({ pointer: goal, heading, boxes: near, view, size: size(), angle: wanted }));
    reach += (wantedReach - reach) * (1 - Math.exp(-dt * 3));
    // Muda de lado dando a volta no ponteiro, em vez de passar por cima dele.
    angle ??= Math.atan2(body.y - goal.y, body.x - goal.x);
    angle += Math.atan2(Math.sin(wanted - angle), Math.cos(wanted - angle)) * (1 - Math.exp(-dt * 5));
    // Curvas preguiçosas quando ninguém tem pressa.
    const lazy = 1 - clamp(speed / 700, 0, 1), half = size() / 2;
    const target = {
      x: goal.x + Math.cos(angle) * reach + Math.sin(clock * 1.3) * 26 * lazy,
      y: goal.y + Math.sin(angle) * reach + Math.sin(clock * 2.1 + 1) * 15 * lazy,
    };
    spring(body, { x: clamp(target.x, half * 0.9, view.width - half * 0.9), y: clamp(target.y, half * 0.75, view.height - half * 0.6) }, dt, CHASE);
  }

  const goalTurn = new THREE.Quaternion(), step = new THREE.Quaternion(), tail = new THREE.Vector3();

  function draw(dt: number, now: number, shot: HomeShot, roost: ReturnType<typeof nestSpot>) {
    const ease = (rate: number) => 1 - Math.exp(-dt * rate), pace = Math.hypot(body.vx, body.vy);
    const e = state === "return" ? soft(back) : 0, out = soft(launch);

    // Olhar
    const goal = linkAt ?? (edge() ? touched : pointer) ?? { x: view.width / 2, y: view.height / 2 };
    if (state === "return") look = 1;
    else if (state === "loose" && edge()) look = -1;
    else if (state === "perch" && perch?.kind === "edge") look = perch.x > view.width / 2 ? -1 : 1;
    else if (state !== "sleep" && launch > 0.35) look = facing(look, goal.x - body.x);
    turn = clamp(turn + Math.sign(look - turn) * Math.min(Math.abs(look - turn), dt * 4.4), -1, 1);
    const facingNow = Math.sin((turn * Math.PI) / 2), wide = home.width * unit;
    const eyes = { x: clamp((goal.x - body.x - facingNow * wide * 0.2) / 230, -1, 1), y: clamp((body.y - wide * 0.1 - goal.y) / 190, -1, 1) };

    // Corpo
    const loop = clamp((clock - loopAt) / LOOP, 0, 1), phase = loop < 1 ? soft(loop) * Math.PI * 2 : 0;
    const still = state === "perch" || state === "sleep";
    const lean = -facingNow * (clamp(body.vy / 1100, -0.62, 0.62) + (Math.abs(body.vx) / 1500) * 0.14);
    tilt += ((still ? 0 : lean) - tilt) * ease(7);
    bank += ((still ? 0 : clamp(body.vx / 1500, -1, 1) * 0.3) - bank) * ease(5);
    const close = still && !!perch && Math.hypot(body.x - perch.x, body.y - perch.y) < 60;
    resting += ((close ? 1 : 0) - resting) * ease(state === "sleep" ? 14 : 5);
    asleep += ((state === "sleep" ? 1 : 0) - asleep) * ease(state === "sleep" ? 14 : 9);
    flap += ((still ? 0.55 : lerp(1 + clamp(pace / 700, 0, 1.9), 1, e)) - flap) * ease(6);
    const pulse = (start: number, length: number) => Math.sin(Math.PI * clamp((clock - start) / length, 0, 1));
    const pose: Pose = { side: facingNow, gaze: out * (1 - e), rest: resting, asleep, flap, yawn: pulse(yawnAt, 0.6), nod: pulse(nodAt, 0.36) };

    // Tamanho e giro: da casa para a viagem na saída, da viagem para a casa na volta.
    const travel = (roost && still ? roost.width * 0.94 : size()) / home.width;
    if (state === "return") {
      unit = exitUnit * (shot.unit / exitUnit) ** e;
      look3d(shot);
    } else unit = launch < 1 ? from.unit * (travel / from.unit) ** out : lerp(unit, travel, ease(4));
    goalTurn.setFromAxisAngle(FORWARD, tilt + facingNow * phase);
    goalTurn.multiply(step.setFromAxisAngle(RIGHT, 0.16 + aside.y)).multiply(step.setFromAxisAngle(UP, (-(1 - facingNow) / 2) * Math.PI - 0.12 * facingNow - aside.x)).multiply(step.setFromAxisAngle(RIGHT, bank * facingNow));
    if (launch < 1) goalTurn.copy(step.copy(from.turn).slerp(goalTurn, out));
    if (e) goalTurn.slerp(step.copy(shot.aim).invert().multiply(shot.pose), e);
    holder.quaternion.copy(camera.quaternion).multiply(goalTurn);
    zefim.update(clock, { pointer: eyes, still: false, pose });

    // Canvas do tamanho dele, maior só na saída e na volta
    const need = home.width * unit * ROOM;
    if (need > side || need < side * 0.82) {
      side = Math.ceil(need * 1.06);
      viewer!.resize(side, DENSITY[Math.min(level, DENSITY.length - 1)]);
      canvas.style.width = canvas.style.height = `${side}px`;
    }
    camera.aspect = 1;
    camera.fov = (Math.atan(side / (2 * unit * depth)) * 360) / Math.PI;
    camera.updateProjectionMatrix();
    const lens = camera.projectionMatrix.elements;
    lens[8] = lens[0] * aside.x;
    lens[9] = lens[5] * aside.y;
    camera.updateMatrixWorld();
    const radius = wide * 0.42, x = body.x + facingNow * radius * Math.sin(phase), y = body.y - radius * (1 - Math.cos(phase));
    canvas.style.transform = `translate3d(${x - side / 2}px, ${y - side / 2}px, 0)`;

    // Por trás do conteúdo assim que não houver nada para atravessar de repente; na volta, à frente de novo.
    const room = bodyBox({ x, y }, wide), hidden = covered(room, near.filter((box) => box.kind === "solid"));
    const move = layerMove({ raised, painted: home.painted, returning: state === "return", launch, back, hidden, overHome: overHome(room) });
    swapping = move === "fade";
    // Trocar em cima de alguma coisa seria um salto: ele se apaga, troca e acende.
    lit = clamp(lit + (swapping ? -dt : dt) / SWAP, 0, 1);
    if (move === "now" || (swapping && !lit)) raise(!raised);
    const onText = roost && landed ? 0 : covered(visible(wingBox({ x, y }, wide * 0.95), view), near.filter((box) => box.kind === "text"));
    dim = onText > (dim ? 0.01 : 0.03);
    veil += ((dim && e < 0.5 && out > 0.5 ? 0.28 : 1) - veil) * ease(dim ? 14 : 7);
    canvas.style.opacity = (veil * lit * (1 - gone)).toFixed(2);

    if (pace > 600 && now - rapidAt > 260) {
      rapidAt = now;
      emit(EVENTS.rapido, { speed: clamp(pace / CHASE.max, 0, 1) });
    }
    holder.updateMatrixWorld(true);
    zefim.tail(tail).project(camera);
    drawLine(dt, now, { x: x + (tail.x * side) / 2, y: y - (tail.y * side) / 2 });
  }

  function overHome(room: Box) {
    const rect = home.rect();
    return covered(room, [{ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, kind: "solid" }]) > 0.05;
  }

  /* ---------- linha de luz ---------- */

  function showLine(amount: number) {
    glow = amount;
    line.style.opacity = halo.style.opacity = rest.style.opacity = tip.style.opacity = String(amount * lit);
    shard.style.opacity = "0";
  }

  function drawLine(dt: number, now: number, knot: Point) {
    const hand = edge() ? (now < visitUntil ? touched : null) : pointer;
    const tied = !!hand && (state === "follow" || (state === "loose" && launch > 0.5));
    showLine(clamp(glow + (tied ? dt * 3 : -dt * 1.4), 0, 1));
    if (!glow || (!hand && !rope)) {
      rope = stub = null;
      return;
    }
    const end = hand ?? knot, far = Math.hypot(end.x - knot.x, end.y - knot.y);
    rope ??= makeRope(knot, end);
    slack += (lerp(1.28, 1.01, clamp(speed / 900, 0, 1)) - slack) * (1 - Math.exp(-dt * 5));

    // O caco do Risco atravessa a linha, que se parte e se refaz em um segundo.
    const cut = (clock - cutAt) / 1.15;
    if (cut < 0.15) {
      const middle = rope.points[5], go = cut / 0.15;
      shard.style.opacity = String(Math.sin(Math.PI * go));
      shard.setAttribute("transform", `translate(${middle.x + (go - 0.7) * 260} ${middle.y - (go - 0.7) * 190}) rotate(${go * 500})`);
    }
    const parted = cut >= 0.1 && cut < 1;
    if (parted && !stub) stub = { points: rope.points.slice().reverse().map((p) => ({ ...p })), before: rope.before.slice().reverse().map((p) => ({ ...p })) };
    if (!parted && stub) {
      stub = null;
      rope = makeRope(knot, end);
    }
    stepRope(rope, knot, tied && !parted ? end : null, parted ? far * 0.42 : Math.max(60, far * slack), dt);
    const path = ropePath(rope.points);
    line.setAttribute("d", path);
    halo.setAttribute("d", path);
    if (stub) {
      stepRope(stub, end, null, far * 0.36, dt);
      rest.setAttribute("d", ropePath(stub.points));
    } else rest.setAttribute("d", "");
    tip.setAttribute("transform", `translate(${end.x} ${end.y})`);
    tip.toggleAttribute("data-aceso", !!link);
  }

  const stopCut = listen(EVENTS.corta, () => {
    if (state !== "follow" && state !== "loose") return;
    cutAt = clock;
    pirouette();
  });

  /* ---------- ouvidos ---------- */

  const called = () => {
    if (state !== "home") {
      zefim.poke();
      gesture();
    }
  };
  const resized = () => {
    view.width = window.innerWidth;
    view.height = window.innerHeight;
    stale = true;
    check();
    if (state !== "home") viewer.invalidate();
  };
  const sizes = new ResizeObserver(() => (stale = true));
  sizes.observe(site);
  const shown = new MutationObserver(check);
  shown.observe(html, { attributes: true, attributeFilter: ["data-intro", "data-still"] });
  const quietly = { passive: true, capture: true };
  const ears: [EventTarget, string, EventListener][] = [
    [window, "pointermove", onMove as EventListener],
    [window, "pointerdown", onDown as EventListener],
    [window, "wheel", onWheel as EventListener],
    [window, "scroll", onScroll],
    [window, "keydown", onKey],
    [window, "touchmove", gesture],
    [window, "resize", resized],
    [window, "fenda:zefim", called],
    [document, "click", onClick as EventListener],
    [document, "focusin", onFocus as EventListener],
    [document, "focusout", gesture],
  ];
  ears.forEach(([target, name, run]) => target.addEventListener(name, run, quietly));

  // Aquecimento: programas, texturas e malhas já ficam prontos neste canvas, para a saída não engasgar.
  viewer.setActive(false);
  look3d(home.shot(home.rect()));
  viewer.resize(64, 1);
  const warm = () => home.borrow(holder, () => viewer.renderer.render(viewer.scene, camera));
  viewer.renderer.compileAsync(zefim.group, camera, viewer.scene).then(() => {
    if (state !== "home" || home.away) return;
    warm();
    check();
  });

  return () => {
    settle();
    level = GROUNDED;
    stopCut();
    sizes.disconnect();
    shown.disconnect();
    ears.forEach(([target, name, run]) => target.removeEventListener(name, run, quietly));
    viewer.dispose();
  };
}
