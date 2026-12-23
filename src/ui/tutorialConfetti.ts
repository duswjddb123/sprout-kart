export interface TutorialConfetti {
  root: HTMLCanvasElement;
  start: () => void;
  stop: () => void;
  dispose: () => void;
}

interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vr: number;
  color: string;
  live: boolean;
}

const COLORS = ["#1A75D1", "#8FD3F4", "#F5C542", "#2ECC71", "#F7E3A8", "#FFFFFF", "#E57A44"];
const POOL_DESKTOP = 88;
const POOL_MOBILE = 52;

export function createTutorialConfetti(parent: HTMLElement): TutorialConfetti {
  const canvas = document.createElement("canvas");
  canvas.className = "tut-confetti hidden";
  canvas.dataset.testid = "tutorial-confetti";
  canvas.setAttribute("aria-hidden", "true");
  parent.append(canvas);
  const ctx = canvas.getContext("2d");
  const poolSize = window.matchMedia("(pointer: coarse)").matches ? POOL_MOBILE : POOL_DESKTOP;
  const flakes: Flake[] = Array.from({ length: poolSize }, () => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    w: 6,
    h: 10,
    rot: 0,
    vr: 0,
    color: COLORS[0],
    live: false,
  }));

  let running = false;
  let raf = 0;
  let last = 0;
  let width = 1;
  let height = 1;

  const resize = (): void => {
    const mobile = window.matchMedia("(pointer: coarse)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
    width = Math.max(1, parent.clientWidth || window.innerWidth);
    height = Math.max(1, parent.clientHeight || window.innerHeight);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const spawn = (flake: Flake, burst: boolean): void => {
    flake.live = true;
    flake.x = Math.random() * width;
    flake.y = burst ? Math.random() * height * 0.35 : -12 - Math.random() * 40;
    flake.vx = (Math.random() - 0.5) * 70;
    flake.vy = 70 + Math.random() * 110;
    flake.w = 5 + Math.random() * 5;
    flake.h = 8 + Math.random() * 7;
    flake.rot = Math.random() * Math.PI;
    flake.vr = (Math.random() - 0.5) * 8;
    flake.color = COLORS[Math.floor(Math.random() * COLORS.length)] ?? COLORS[0];
  };

  const tick = (now: number): void => {
    if (!running || !ctx) return;
    const dt = Math.min(0.033, Math.max(0.008, (now - last) / 1000 || 0.016));
    last = now;
    ctx.clearRect(0, 0, width, height);
    for (const flake of flakes) {
      if (!flake.live) spawn(flake, false);
      flake.x += flake.vx * dt;
      flake.y += flake.vy * dt;
      flake.rot += flake.vr * dt;
      flake.vy += 28 * dt;
      if (flake.y > height + 16) spawn(flake, false);
      ctx.save();
      ctx.translate(flake.x, flake.y);
      ctx.rotate(flake.rot);
      ctx.fillStyle = flake.color;
      ctx.fillRect(-flake.w * 0.5, -flake.h * 0.5, flake.w, flake.h);
      ctx.restore();
    }
    raf = window.requestAnimationFrame(tick);
  };

  const onResize = (): void => {
    if (running) resize();
  };
  window.addEventListener("resize", onResize);

  return {
    root: canvas,
    start() {
      if (running) return;
      running = true;
      resize();
      canvas.classList.remove("hidden");
      for (const flake of flakes) spawn(flake, true);
      last = performance.now();
      raf = window.requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
      canvas.classList.add("hidden");
      ctx?.clearRect(0, 0, width, height);
      for (const flake of flakes) flake.live = false;
    },
    dispose() {
      this.stop();
      window.removeEventListener("resize", onResize);
      canvas.remove();
    },
  };
}
