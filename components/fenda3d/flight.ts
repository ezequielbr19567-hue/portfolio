import * as THREE from "three";
import { emit, EVENTS, listen, shareZefim, type FlightState } from "@/lib/events";
import {
  closeUp, DENSITY, DIVE, facing, FAR, FEET, findSpot, GLIDE, GROUNDED, headBox, isClear, keepsSpot, leavesHome, LIFT, nextQuality, nextSize, nextState, peekOut, resized, roomiest,
  SIZES, SLEEP_AFTER, SLEEP_AFTER_TOUCH, spring, touches, wingBox, type Body, type HomeView, type Point, type Spot, type Spring,
} from "@/lib/flight";
import { createGestures, createPetting, LENGTH, tapReaction, watchCircles, type Gesture } from "@/lib/flightGestures";
import { isStill } from "@/lib/motion";
import { TYPING } from "@/lib/realityClient";
import { createViewer } from "./engine";
import type { HomeShot, ZefimHome } from "./home";
import type { Pose } from "./models/zefim/zefim";
import { measurePage, onScreen, type Page } from "./obstacles";

const LAUNCH = 0.85, GRAND_LAUNCH = 1.2, RETURN = 0.9, LOOP = 1;
/** Na primeira saída ele vem sem pressa. */
const DRIFT: Spring = { pull: 34, damp: 11, max: 1600 };
/** Folga do canvas em volta dele: cabe a pirueta inteira. */
const ROOM = 1.5;
const INTERACTIVE = "a, button, input, select, textarea, label, summary, video, iframe, dialog, [role=button], .island-stage";
const SPIN_EVERY = 4000, LOOP_EVERY = 2600;
/** Rolou mais que isto: a vaga foi embora. */
const PUSH = 40;
/** Sem rolagem por este tempo, a página parou. */
const STOPPED = 140;
/** Intervalo entre dois deslizes de quem segue descendo a página. */
const SWIPES = 700;

const { clamp, lerp } = THREE.MathUtils;
const soft = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
const ramp = (x: number) => soft(clamp(x, 0, 1));
/** Sobe, fica e desce, com `p` de 0 a 1. */
const hold = (p: number, edge = 0.18) => ramp(p / edge) * (1 - ramp((p - 1 + edge) / edge));
const bump = (p: number, at: number, half: number) => ramp(1 - Math.abs(p - at) / half);
const FORWARD = new THREE.Vector3(0, 0, 1), RIGHT = new THREE.Vector3(1, 0, 0), UP = new THREE.Vector3(0, 1, 0);

/**
 * Zefim fora da ilha: um canvas pequeno que atravessa a página por `transform`, na frente do conteúdo e sem nunca receber clique.
 * As regras (quando sair, em que vaga ficar, que gesto fazer) são de lib/flight.ts e lib/flightGestures.ts; aqui ficam o corpo e os ouvidos.
 */
export function mountFlight(layer: HTMLElement, home: ZefimHome) {
  // Um canvas novo por voo: o que já perdeu o WebGL sem ninguém ouvindo não volta mais.
  const frame = document.createElement("div"), canvas = document.createElement("canvas"), html = document.documentElement, site = layer.parentElement!;
  const coarse = window.matchMedia("(hover: none)").matches;
  frame.className = "voo-corpo";
  frame.append(canvas);
  layer.append(frame);
  let level = 0;
  const viewer = createViewer(canvas, 30, {
    sized: true,
    fps: coarse ? 30 : undefined,
    onPace(average) {
      if (state === "home") return;
      const next = nextQuality(level, average);
      if (next === level) return;
      level = next;
      side = 0;
    },
  });
  if (!viewer) {
    frame.remove();
    return null;
  }
  const { camera } = viewer, { zefim } = home;
  const holder = new THREE.Group();
  viewer.scene.add(holder);

  let state: FlightState = "home", announced: FlightState = "home";
  const body: Body = { x: 0, y: 0, vx: 0, vy: 0 };
  const view = { width: window.innerWidth, height: window.innerHeight };
  /** Lado do canvas em px; 0 pede um tamanho novo no próximo quadro. */
  let side = 0;
  let was = 0, launch = 1, back = 0, depth = 10, gone = 0;
  /** A primeira saída da visita vem na direção de quem olha. */
  let grand = false, departed = false, spun = false, leaving = false;
  /** Da primeira saída até o fim da pirueta dela. */
  let debut = false;
  let aside = { x: 0, y: 0 };
  let from = { unit: 1, turn: new THREE.Quaternion() };
  let exit: Body = { ...body };
  let unit = 1, exitUnit = 1;

  // Página
  type Nest = { left: number; right: number; top: number; bottom: number };
  let page: Page = { boxes: [], ledges: [], pinned: [] }, near = onScreen(page, view), lookedAt = 0, measuredAt = -1e5, nest: Nest | null = null, stale = true;
  const nestButton = () => site.querySelector<HTMLElement>(".contact .zefim-pousado");

  // Vaga
  let spot: Spot | null = null, size = 0, changedAt = 0, drift = 0, resettle = false, landed = false, landedAt = -10;

  // Pessoa
  let pointer: Point | null = null, touch = coarse, busyHand = false, speed = 0, movedAt = 0;
  let gestureAt = performance.now(), link: Element | null = null, linkAt: Point | null = null, called: Point | null = null, diveUntil = 0, strokedAt = -1e5;
  let wind = 0, lastY = window.scrollY, scrollAt = -1e5, flow = 0, flowY = lastY;

  // Corpo
  let look: 1 | -1 = 1, turn = 1, tilt = 0, bank = 0, asleep = 0, resting = 0, flap = 1, bliss = 0, curl = 0;
  let loopAt = -10, spunAt = -1e5, loopedAt = -1e5, nodAt = -10, yawnAt = -10, clock = 0, rapidAt = 0;

  // Gestos
  const gestures = createGestures(), pet = createPetting();
  let act: Gesture | null = null, actAt = -10, greeted = false, played = false, held: Point | null = null;
  let shard: (Point & { ms: number; at: number }) | null = null;

  const typing = () => !!document.activeElement?.matches(TYPING);
  const selecting = () => window.getSelection()?.type === "Range";
  const covered = () => !!document.querySelector("dialog[open]");
  const running = (now: number) => now - scrollAt < STOPPED;
  /** Hora de não chamar atenção. */
  const occupied = (now: number) => now - scrollAt < 300 || selecting() || typing() || covered();
  const small = () => coarse || view.width < 700;
  const sizes = () => (small() ? SIZES.small : SIZES.wide);
  const wide = () => home.width * unit;
  /** De quem ele quer ficar perto. */
  const company = () => called ?? (touch || typing() ? null : pointer);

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
    // Quem salta pelo menu deixa a ilha longe, lá em cima: ele começa logo acima da tela, já entrando.
    Object.assign(body, { x: shot.x, y: Math.max(shot.y, home.width * shot.unit * -0.4), vx: 0, vy: 0 });
    from = { unit: shot.unit, turn: shot.aim.clone().invert().multiply(shot.pose) };
    launch = side = back = tilt = bank = asleep = resting = gone = bliss = curl = 0;
    look = turn = flap = 1;
    unit = shot.unit;
    spot = held = shard = null;
    size = sizes()[0];
    grand = debut = !departed;
    leaving = true;
    spun = false;
    enter("loose");
    canvas.style.visibility = "visible";
    viewer!.setActive(true);
    home.leave(holder);
    if (!grand) zefim.poke();
    viewer!.flush();
  }

  /** O modelo volta para a casa; a troca acontece nos dois canvas no mesmo quadro. */
  function settle() {
    if (!home.away) return;
    enter("home");
    dropShard();
    canvas.style.visibility = "hidden";
    canvas.style.opacity = "";
    note("vaga", null);
    note("gesto", null);
    act = null;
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
      dropShard();
      exit = { ...body };
      exitUnit = unit;
    }
    if (next === "loose" && before === "return") {
      from = { unit, turn: camera.quaternion.clone().invert().multiply(holder.quaternion) };
      launch = 0;
      grand = false;
    }
    if (next === "loose" || next === "follow" || next === "return") {
      // Sem a beirada debaixo das patas, a vaga acabou.
      if (spot?.kind !== "gap") spot = null;
      landed = false;
    }
    if (next === "perch" && before !== "sleep") {
      landed = greeted = played = false;
      drift = 0;
    }
    if (next === "sleep") {
      viewer!.setActive(false);
      snooze();
    } else wake();
    // O pouso só é notícia quando as patas chegam.
    if (next !== "perch" || before === "sleep") announce(next);
  }

  /** Dormindo não se desenha nada: quem o faz respirar é o navegador, movendo o quadro já pronto. */
  let breath: Animation | null = null;
  function snooze() {
    breath?.cancel();
    const seated = spot?.kind === "ledge" || !!nestSpot();
    // Sentado, as patas ficam no lugar e só o corpo enche; no ar ele boia.
    frame.style.transformOrigin = `${body.x}px ${body.y + wide() * (seated ? FEET : 0)}px`;
    breath = frame.animate({ transform: ["none", seated ? "scale(1.004, 1.022)" : "translateY(-4px) rotate(1.2deg)"] }, { duration: 1900, direction: "alternate", iterations: Infinity, easing: "ease-in-out" });
  }

  function wake() {
    if (!breath) return;
    const at = getComputedStyle(frame).transform;
    breath.cancel();
    breath = null;
    frame.animate({ transform: [at, "none"] }, { duration: 220, easing: "ease-out" });
  }

  function announce(next: FlightState) {
    if (next === announced) return;
    announced = next;
    emit(EVENTS.voo, { state: next });
  }

  /** Estado à vista em `data-*`, para os testes não dependerem de imagem. */
  function note(name: "gesto" | "vaga" | "largura", value: string | null) {
    if ((layer.dataset[name] ?? null) === value) return;
    if (value === null) delete layer.dataset[name];
    else layer.dataset[name] = value;
  }

  /* ---------- gestos ---------- */

  function begin(next: Gesture, busy = false) {
    const now = performance.now();
    if (!gestures.ask(next, now, busy)) return false;
    act = next;
    actAt = clock;
    note("gesto", next);
    return true;
  }

  /** O caco fica sem quem o rebata: o Risco precisa saber. */
  function dropShard() {
    if (act === "caco") {
      gestures.stop("caco");
      act = null;
      note("gesto", null);
    }
    if (shard && clock - shard.at < shard.ms) emit(EVENTS.desiste);
    shard = null;
  }

  function pirouette() {
    const now = performance.now();
    if (now - spunAt < 1200 || !begin("pirueta")) return;
    spunAt = now;
    zefim.poke();
    emit(EVENTS.pirueta);
  }

  /** Só quando ele não está fazendo outra coisa. */
  function whirl(now: number) {
    if (now - spunAt > SPIN_EVERY && !gestures.current(now)) pirouette();
  }

  function perform(now: number) {
    const awake = state === "follow" || state === "perch";
    // Carinho: a mão devagar na cabeça dele.
    const reach = act === "carinho" ? 44 : 10, head = headBox(body, wide(), look);
    const inside = awake && !touch && !busyHand && !!pointer && touches(head, { left: pointer.x - reach, right: pointer.x + reach, top: pointer.y - reach, bottom: pointer.y + reach });
    if (pet(now, { inside, speed, idle: now - movedAt })) {
      if (act !== "carinho") begin("carinho");
      gestures.hold(now, 200);
    } else if (act === "carinho" && !touch) gestures.stop("carinho");

    const doing = gestures.current(now);
    if (act && act !== doing) {
      // Parou o carinho: ele pede mais com uma cutucada.
      if (act === "carinho") nodAt = clock;
      if (act === "carinho") held = null;
      act = doing;
      note("gesto", doing);
    }
    if (shard && act !== "caco") dropShard();
    if (act === "carinho") held ??= { x: body.x, y: body.y };
    if (state !== "perch" || !landed || spot?.kind === "away") return;
    const since = clock - landedAt;
    if (!greeted && since > 0.25) {
      // Espera acabar o que estava fazendo; passada a hora, não cobra a saudação.
      greeted = begin("encarada", occupied(now)) || since > 2.5;
    } else if (!played && since > 1.9 && now - gestureAt < (touch ? SLEEP_AFTER_TOUCH : SLEEP_AFTER) - 2600) {
      played = begin(Math.random() < 0.5 ? "juba" : "fita", occupied(now));
    }
  }

  /* ---------- pessoa ---------- */

  function gesture() {
    gestureAt = performance.now();
    if (state === "home" || covered()) return;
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
    speed = lerp(speed, Math.hypot(x - last.x, y - last.y) / gap, 0.35);
    if (state !== "follow" && state !== "perch") return;
    if (circles(pointer, now) && state === "follow" && now - loopedAt > LOOP_EVERY) {
      loopedAt = now;
      loopAt = clock;
    } else if (speed > 3000 && now - rapidAt > 260) {
      // Puxão muito rápido: o Risco não resiste a uma provocação. Se ele não vier, sobra a pirueta.
      rapidAt = now;
      emit(EVENTS.rapido, { speed: 1 });
      if (state === "follow") whirl(now);
    }
  }

  function onMove(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    // O navegador repete o último movimento quando a página muda embaixo do cursor parado.
    if (pointer && event.clientX === pointer.x && event.clientY === pointer.y) return;
    touch = false;
    const target = event.target as Element | null;
    busyHand = event.buttons > 0 || !!target?.closest?.(INTERACTIVE);
    moveTo(event.clientX, event.clientY, performance.now());
    aimAt(target);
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
      touch = false;
      pointer = { x: event.clientX, y: event.clientY };
    }
    gesture();
  }

  function onDown(event: PointerEvent) {
    touch = event.pointerType === "touch";
    gesture();
  }

  function onScroll() {
    const now = performance.now(), dy = window.scrollY - lastY;
    lastY = window.scrollY;
    lookedAt = 0;
    linkAt = null;
    link = null;
    resettle = true;
    if (state === "home") check();
    else {
      // A rolagem é vento: a página que sobe o empurra para cima.
      wind = clamp(wind - dy / view.height, -0.3, 0.3);
      if (state === "follow") body.vy -= clamp(dy * 4, -420, 420);
      if (state === "perch" || state === "sleep") {
        drift += Math.abs(dy);
        // Pouquinho de rolagem: ele vai junto com o cartão em que está sentado.
        if (drift <= PUSH && spot && (spot.kind === "ledge" || spot.kind === "gap")) {
          spot.y -= dy;
          if (landed) body.y -= dy;
        }
      }
      if (touch && now - scrollAt > 0 && Math.abs(dy) / Math.max(8, now - scrollAt) > 6) {
        // Na estreia, a pirueta tem hora: o deslize que o solta não a gasta ainda no alto da tela.
        if (!debut) whirl(now);
        // Sem ponteiro, o deslize forte é o puxão que provoca o Risco.
        if (now - rapidAt > 260) emit(EVENTS.rapido, { speed: 1 });
        rapidAt = now;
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
    touch = false;
    pointer = { x: clamp(rect.right, 0, view.width), y: clamp(rect.top + rect.height / 2, 0, view.height) };
    aimAt(target);
    gesture();
  }

  function onClick(event: MouseEvent) {
    if (state === "home" || state === "return") return;
    const at = { x: event.clientX, y: event.clientY }, now = performance.now();
    const reaction = tapReaction({
      interactive: event.detail === 0 || !!(event.target as Element | null)?.closest?.(INTERACTIVE),
      selecting: selecting(),
      touch,
      at,
      body,
      wings: wingBox(body, wide()),
      since: now - strokedAt,
    });
    if (reaction === "nod" && begin("aceno")) nodAt = clock;
    if (reaction === "pirouette") {
      pirouette();
      strokedAt = -1e5;
      window.dispatchEvent(new CustomEvent("fenda:zefim"));
    }
    if (reaction === "pet" && begin("carinho")) strokedAt = now;
    if (reaction === "come") {
      called = at;
      diveUntil = now + 700;
    }
  }

  /* ---------- casa ---------- */

  function check() {
    if (state !== "home" || level >= GROUNDED || isStill() || html.dataset.intro || document.hidden) return;
    if (leavesHome(homeView())) takeOff();
  }

  /** Confere o que há na tela, no máximo a cada 120 ms. */
  function look2d(now: number) {
    if (stale && now - measuredAt > 400) {
      stale = false;
      measuredAt = now;
      page = measurePage(site);
      const rect = nestButton()?.getBoundingClientRect();
      nest = rect ? { left: rect.left + window.scrollX, right: rect.right + window.scrollX, top: rect.top + window.scrollY, bottom: rect.bottom + window.scrollY } : null;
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
  type Roost = ReturnType<typeof nestSpot>;

  /** Escolhe a vaga: outra só quando a de agora foi invadida, ficou longe da pessoa ou a página parou em outro lugar. */
  function place(now: number, fresh: boolean) {
    const { boxes, ledges } = near, guest = company(), summoned = now < diveUntil && called;
    const settled = resettle && !running(now);
    if (!fresh && spot && !summoned) return;
    if (spot && !settled && !summoned && keepsSpot(spot, { boxes, pointer: guest })) {
      const fits = nextSize(size, roomiest(spot, { boxes, view, sizes: sizes() }), now - changedAt);
      if (fits !== size) grow(resized(spot, fits), now);
      return;
    }
    if (settled) resettle = false;
    if (summoned) called = null;
    const next = findSpot({ from: body, pointer: guest, boxes, ledges, view, sizes: sizes(), current: summoned ? null : spot });
    if (next === spot) return;
    // Encolhe para caber já; crescer fica para quando a vaga se mostrar estável.
    landed = false;
    if (state === "perch") greeted = true;
    grow(next.size > size && next.kind !== "edge" ? resized(next, size) : next, now);
  }

  function grow(next: Spot, now: number) {
    spot = { ...next };
    size = next.size;
    changedAt = now;
  }

  /* ---------- um quadro ---------- */

  viewer.onReality((next) => {
    // Em casa, quem avisa o modelo é a própria casa.
    if (home.away) zefim.setReality(next);
  });
  let able = level;
  viewer.onContext((lost) => {
    if (lost) {
      able = level;
      level = GROUNDED;
      return settle();
    }
    level = able;
    side = 0;
    check();
  });

  viewer.onFrame((time, still) => {
    // O primeiro quadro é o retrato da ilha: nada andou ainda.
    const dt = leaving ? 0 : clamp(time - was, 0, 0.05), now = performance.now();
    was = time;
    leaving = false;
    if (state === "home") return;
    if (still) return settle();
    // Com uma janela aberta na frente, ele espera.
    if (covered()) {
      dropShard();
      return viewer.setActive(false);
    }
    clock += dt;
    const shot = home.shot(home.rect());
    if (level >= GROUNDED) {
      // Aparelho sem fôlego: ele se apaga com calma e fica só na ilha.
      gone = Math.min(1, gone + dt * 3);
      canvas.style.opacity = (1 - gone).toFixed(2);
      if (gone === 1) return settle();
    }

    const fresh = look2d(now), roost = nestSpot(), down = state === "perch" || state === "sleep";
    const lost = down && !roost && (spot ? drift > PUSH || (fresh && spot.kind !== "away" && !isClear(spot, near.boxes)) : state === "sleep");
    const next = nextState(state, {
      home: homeView(shot),
      edge: touch,
      idle: now - gestureAt,
      typing: typing(),
      nest: !!roost,
      arrived: state === "return" ? back >= 1 : state === "loose" ? launch >= 1 : landed,
      running: running(now),
      // No meio da cabeçada ele não larga o cartão para seguir o ponteiro.
      near: touch || act === "caco" || !pointer || Math.hypot(pointer.x - body.x, pointer.y - body.y) <= FAR,
      pushed: lost,
    });
    if (next === "home") return settle();
    if (next !== state) enter(next);
    // Um gesto religa o desenho; se ele segue dormindo (há um campo em uso), volta a parar.
    if (state === "sleep") viewer.setActive(false);

    fly(dt, now, shot, fresh, roost);
    perform(now);
    draw(dt, now, shot, roost);
  });

  /** Para onde o corpo vai agora, e com que pressa. */
  function heading(now: number, shot: HomeShot, roost: Roost): [Point, Spring] {
    const down = state === "perch" || state === "sleep";
    if (roost && down) return [roost, GLIDE];
    if (state === "loose" && launch < 1 && grand && launch < 0.5) return [{ x: lerp(shot.x, view.width / 2, 0.4), y: view.height * 0.42 }, DRIFT];
    // A estreia é para ser vista: enquanto a pessoa segue deslizando, a borda espera a pirueta acabar.
    if (debut && now - scrollAt < SWIPES && (!spot || spot.kind === "edge" || spot.kind === "away")) {
      return [{ x: view.width - Math.max(wide(), size) * 0.5, y: view.height * 0.44 }, DRIFT];
    }
    // No toque, enquanto a página corre ele a acompanha pela borda direita.
    if (!spot) return [{ x: view.width + size * peekOut(flow), y: clamp(view.height * (0.44 + wind), size, view.height - size) }, GLIDE];
    if (act === "carinho" && held && pointer && !touch) {
      // Empurra a cabeça contra a mão.
      const far = Math.hypot(pointer.x - held.x, pointer.y - held.y) || 1;
      return [{ x: held.x + ((pointer.x - held.x) / far) * 7, y: held.y + ((pointer.y - held.y) / far) * 5 }, GLIDE];
    }
    const seat = seatOf(spot);
    if (act === "caco" && shard) {
      const t = clock - actAt, far = Math.hypot(shard.x - seat.x, shard.y - seat.y) || 1, x = (shard.x - seat.x) / far, y = (shard.y - seat.y) / far;
      // Encolhe o corpo, avança e volta.
      const lunge = t < shard.ms - 0.2 ? -0.07 * size : t < shard.ms + 0.06 ? far - 0.36 * size : 0;
      return [{ x: seat.x + x * lunge, y: seat.y + y * lunge }, DIVE];
    }
    if (down) {
      // Primeiro por cima da beirada, depois desce freando.
      const lift = spot.kind === "ledge" ? LIFT * ramp((Math.abs(body.x - seat.x) - 8) / 60) : 0;
      return [{ x: seat.x, y: seat.y - lift }, now < diveUntil ? DIVE : GLIDE];
    }
    const lazy = 5 * (1 - clamp(speed / 900, 0, 1));
    return [{ x: seat.x + Math.sin(clock * 1.3) * lazy, y: seat.y - (spot.kind === "ledge" ? LIFT * 0.7 : 0) + Math.sin(clock * 2.1 + 1) * lazy }, now < diveUntil ? DIVE : grand && launch < 1 ? DRIFT : GLIDE];
  }

  /** O centro dele naquela vaga. Na beirada, contado pelas patas: mudar de tamanho não as tira do cartão. */
  function seatOf(at: Spot): Point {
    return { x: at.x, y: at.kind === "ledge" ? at.y + at.size * FEET - wide() * FEET : at.y };
  }

  function fly(dt: number, now: number, shot: HomeShot, fresh: boolean, roost: Roost) {
    wind *= Math.exp(-dt * 1.6);
    if (now - movedAt > 90) speed *= Math.exp(-dt * 14);
    if (dt) flow = lerp(flow, Math.abs(window.scrollY - flowY) / dt, 1 - Math.exp(-dt * 6));
    flowY = window.scrollY;
    launch = Math.min(1, launch + dt / (grand ? GRAND_LAUNCH : LAUNCH));
    if (grand && !spun && launch > 0.6) {
      spun = departed = true;
      pirouette();
    }
    if (launch === 1 && act !== "pirueta") debut = false;
    if (state === "return") {
      back = Math.min(1, back + dt / RETURN);
      const e = soft(back), carry = back * (1 - back) * (1 - back) * RETURN, x = body.x, y = body.y;
      body.x = lerp(exit.x, shot.x, e) + exit.vx * carry;
      body.y = lerp(exit.y, shot.y, e) + exit.vy * carry - Math.sin(Math.PI * back) ** 2 * 90;
      if (dt) Object.assign(body, { vx: (body.x - x) / dt, vy: (body.y - y) / dt });
      return;
    }
    const down = state === "perch" || state === "sleep";
    if (touch && state === "loose" && running(now)) spot = null;
    else if (!(roost && down) && state !== "sleep") {
      // No meio do carinho ou da cabeçada ele não muda de lugar, a não ser que o lugar tenha acabado.
      const lost = !spot || (fresh && !isClear(spot, near.boxes));
      if (act !== "carinho" && act !== "caco") place(now, fresh);
      else if (lost) {
        gestures.stop(act);
        place(now, true);
      }
    }

    const [goal, pull] = heading(now, shot, roost), resting = landed && down && act !== "carinho" && act !== "caco";
    if (resting) Object.assign(body, { x: goal.x, y: goal.y, vx: 0, vy: 0 });
    else spring(body, goal, dt, pull);
    if (state !== "perch" || landed) return;
    const seat = roost ?? (spot && seatOf(spot));
    if (!seat || Math.hypot(body.x - seat.x, body.y - seat.y) > 2 || Math.hypot(body.vx, body.vy) > 60) return;
    landed = true;
    landedAt = clock;
    announce("perch");
  }

  const goalTurn = new THREE.Quaternion(), step = new THREE.Quaternion();

  function draw(dt: number, now: number, shot: HomeShot, roost: Roost) {
    const ease = (rate: number) => 1 - Math.exp(-dt * rate), pace = Math.hypot(body.vx, body.vy);
    const e = state === "return" ? soft(back) : 0, out = soft(launch), down = state === "perch" || state === "sleep";
    const p = act ? clamp((clock - actAt) / (LENGTH[act] / 1000), 0, 1) : 0;
    const stare = act === "encarada" ? hold(p) : 0, shake = act === "juba" ? hold(p) : 0, tail = act === "fita" ? hold(p) : 0;

    // Olhar
    const goal = (act === "caco" ? shard : null) ?? (act === "carinho" ? null : linkAt) ?? (touch ? null : pointer) ?? { x: view.width / 2, y: view.height / 2 };
    if (state === "return") look = 1;
    else if (state === "loose" && touch) look = -1;
    else if (spot && (spot.kind === "edge" || spot.kind === "away")) look = spot.x > view.width / 2 ? -1 : 1;
    else if (state !== "sleep" && launch > 0.35 && act !== "carinho" && !stare) look = facing(look, goal.x - body.x);
    // Olho no olho: três quartos, nunca de frente, que é onde o modelo se achata.
    // Na borda da tela só a cabeça vira: girar o corpo a levaria para fora.
    const aim = look * (1 - stare * (spot?.kind === "edge" ? 0.12 : 0.67));
    turn = clamp(turn + Math.sign(aim - turn) * Math.min(Math.abs(aim - turn), dt * 4.4), -1, 1);
    const facingNow = Math.sin((turn * Math.PI) / 2), width = wide();
    const eyes = { x: clamp((goal.x - body.x - facingNow * width * 0.2) / 230, -1, 1), y: clamp((body.y - width * 0.1 - goal.y) / 190, -1, 1) };
    // Olhar demais para a frente esconde o rosto: sobra só a nuca.
    if (eyes.x * facingNow > 0.5) eyes.x = 0.5 * Math.sign(facingNow);
    eyes.x = lerp(eyes.x, 0, asleep);
    eyes.y = lerp(eyes.y, -0.35, asleep);
    eyes.x = lerp(lerp(eyes.x, 0, Math.max(stare, shake)), -facingNow, tail);
    eyes.y = lerp(lerp(eyes.y, 0.05, Math.max(stare, shake)), -0.25, tail);

    // Corpo
    const loop = clamp((clock - loopAt) / LOOP, 0, 1), phase = loop < 1 ? soft(loop) * Math.PI * 2 : 0;
    const lean = -facingNow * (clamp(body.vy / 1100, -0.62, 0.62) + (Math.abs(body.vx) / 1500) * 0.14);
    tilt += ((landed ? 0 : lean) - tilt) * ease(7);
    bank += ((landed ? 0 : clamp(body.vx / 1500, -1, 1) * 0.3) - bank) * ease(5);
    const braking = state === "perch" && !landed, sitting = down && landed && act !== "caco";
    resting += ((sitting ? 1 : 0) - resting) * ease(state === "sleep" ? 14 : 8);
    asleep += ((state === "sleep" ? 1 : 0) - asleep) * ease(state === "sleep" ? 14 : 9);
    bliss += ((act === "carinho" ? 1 : 0) - bliss) * ease(9);
    flap += ((sitting ? 0.55 : braking ? 2 : lerp(1 + clamp(pace / 700, 0, 1.9), 1, e)) - flap) * ease(sitting ? 16 : 8);
    const drowsy = state === "sleep" || (sitting && now - gestureAt > (touch ? SLEEP_AFTER_TOUCH : SLEEP_AFTER) - 900);
    // No ar não há onde deitar: ele se enrola na própria cauda.
    curl += ((drowsy && spot?.kind === "gap" && !roost ? 1 : 0) - curl) * ease(state === "sleep" ? 14 : 4);
    if (sitting && drowsy && state !== "sleep" && clock - yawnAt > 3) yawnAt = clock;
    if (act === "caco" && shard && clock - actAt > shard.ms - 0.1 && nodAt < actAt) nodAt = clock;
    const pulse = (start: number, length: number) => Math.sin(Math.PI * clamp((clock - start) / length, 0, 1));
    // Amassa um pouco ao encostar as patas, passa do ponto e volta.
    const touchdown = down && spot?.kind === "ledge" && !roost ? clamp((clock - landedAt) / 0.3, 0, 1) : 1;
    const squash = Math.exp(-3 * touchdown) * Math.sin(Math.PI * 2 * touchdown) * 1.8;
    const pose: Pose = {
      side: facingNow, gaze: out * (1 - e), rest: resting, asleep, flap, yawn: pulse(yawnAt, 0.8), nod: pulse(nodAt, 0.36), squash, bliss, curl,
      tilt: stare * 0.85 * facingNow + shake * Math.sin(p * Math.PI * 9) * 0.9 + bliss * (0.5 + Math.sin(clock * 3.2) * 0.35),
      puff: Math.max(stare, shake, bliss * 0.8, act === "caco" ? 0.6 : 0),
      blink: stare && Math.max(bump(p, 0.4, 0.13), bump(p, 0.7, 0.13)),
      wag: Math.max(bliss, tail),
    };

    // Tamanho e giro: da casa para a viagem na saída, da viagem para a casa na volta.
    const goalWide = state === "return" ? home.width * shot.unit : roost && down ? roost.width * 0.94 : size;
    // Na primeira saída ele cresce à vontade, mesmo que a vaga à espera seja das pequenas.
    const show = grand && launch < 1 ? Math.max(goalWide, sizes()[0]) : goalWide, travel = lerp(show, goalWide, ramp(launch * 2 - 1)) / home.width;
    if (state === "return") {
      unit = exitUnit * (shot.unit / exitUnit) ** e;
      look3d(shot);
    } else if (launch < 1) unit = from.unit * (travel / from.unit) ** (grand ? ramp(launch * 1.6) : out) * (1 + (grand ? closeUp(launch, small(), level) : 0));
    else unit = lerp(unit, travel, ease(6));
    goalTurn.setFromAxisAngle(FORWARD, tilt + facingNow * phase);
    goalTurn.multiply(step.setFromAxisAngle(RIGHT, 0.16 + aside.y)).multiply(step.setFromAxisAngle(UP, (-(1 - facingNow) / 2) * Math.PI - 0.12 * facingNow - aside.x)).multiply(step.setFromAxisAngle(RIGHT, bank * facingNow));
    if (launch < 1) goalTurn.copy(step.copy(from.turn).slerp(goalTurn, out));
    if (e) goalTurn.slerp(step.copy(shot.aim).invert().multiply(shot.pose), e);
    holder.quaternion.copy(camera.quaternion).multiply(goalTurn);
    zefim.update(clock, { pointer: eyes, still: false, pose });

    // O canvas já nasce no maior tamanho do trecho e só encolhe no fim dele: mudar de tamanho custa caro.
    const now3d = home.width * unit, peak = launch < 1 && grand ? show * (1.02 + closeUp(0.5, small(), level)) : 0;
    const need = Math.max(now3d, goalWide, peak) * ROOM;
    if (need > side || (need < side * 0.82 && launch === 1 && Math.abs(now3d - goalWide) < 2)) {
      side = Math.ceil(need * 1.03);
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
    const radius = now3d * 0.42, x = body.x + facingNow * radius * Math.sin(phase), y = body.y - radius * (1 - Math.cos(phase)) + now3d * FEET * 0.1 * squash;
    canvas.style.transform = `translate3d(${x - side / 2}px, ${y - side / 2}px, 0)`;
    note("largura", String(Math.round(now3d)));
    note("vaga", roost && down ? "ninho" : spot?.kind ?? null);

    if (pace > 600 && now - rapidAt > 260) {
      rapidAt = now;
      // As asas dele fazem barulho, mas quem provoca o Risco é a mão da pessoa.
      emit(EVENTS.rapido, { speed: clamp(pace / GLIDE.max, 0.4, 0.85) });
    }
  }

  const stops = [
    listen(EVENTS.caco, ({ x, y, ms }) => {
      if ((state === "follow" || state === "perch") && begin("caco")) shard = { x, y, ms: ms / 1000, at: clock };
    }),
    shareZefim(() => {
      const now = performance.now(), doing = gestures.current(now);
      if ((state !== "follow" && state !== "perch") || !spot || (spot.kind !== "gap" && spot.kind !== "ledge") || nestSpot() || occupied(now)) return null;
      if (doing === "carinho" || doing === "pirueta" || doing === "caco" || Math.hypot(body.x - spot.x, body.y - spot.y) > 60) return null;
      const seat = seatOf(spot);
      return { ...seat, size: wide(), calm: gestures.calm(now) };
    }),
  ];

  /* ---------- ouvidos ---------- */

  const poked = () => {
    if (state !== "home") {
      zefim.poke();
      gesture();
    }
  };
  const resizedView = () => {
    view.width = window.innerWidth;
    view.height = window.innerHeight;
    spot = null;
    remeasure();
    check();
    gesture();
  };
  const remeasure = () => {
    stale = true;
  };
  const sizesWatch = new ResizeObserver(remeasure);
  sizesWatch.observe(site);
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
    [window, "resize", resizedView],
    [window, "fenda:zefim", poked],
    [document, "click", onClick as EventListener],
    [document, "focusin", onFocus as EventListener],
    [document, "focusout", gesture],
    // Acordeão, aviso ou janela que abre muda o que há embaixo dele.
    [document, "transitionend", remeasure],
    [document, "toggle", remeasure],
    [document, "close", gesture],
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
    stops.forEach((stop) => stop());
    sizesWatch.disconnect();
    shown.disconnect();
    ears.forEach(([target, name, run]) => target.removeEventListener(name, run, quietly));
    viewer.dispose();
    frame.remove();
  };
}
