import { el } from "./dom";
import type { TireTone } from "../game/physics";

export interface HudModel {
  visible: boolean;
  speedText: string;
  boosting: boolean;
  hot: boolean;
  tireText: string;
  tireRatio: number;
  tireTone: TireTone;
  tireHint: boolean;
  cloverText: string;
  lapText: string;
  remainText: string;
  timeText: string;
  toast: string;
  pitBanner: boolean;
  paused: boolean;
  countdown: string;
  wrongWay: boolean;
  castText: string;
  damageText: string;
  warpHide: boolean;
  blackout: number;
}

export interface MapPin {
  x: number;
  z: number;
  yaw?: number;
  kind: "me" | "ghost" | "pit" | "pit-used" | "hub";
  label?: string;
}

export interface MapRoad {
  x: number;
  z: number;
}

export interface MapExtras {
  shortcut?: MapRoad[];
  crossings?: { x: number; z: number; kind: string }[];
  pitEntry?: MapRoad[][];
  pitExit?: MapRoad[][];
  hub?: { x: number; z: number; radius: number };
}

export interface HudController {
  root: HTMLElement;
  update: (model: HudModel) => void;
  drawMap: (samples: { x: number; y?: number; z: number }[], pins: MapPin[], extras?: MapExtras) => void;
}

export function createHud(handlers: { onPause: () => void; onRestart: () => void }): HudController {
  const root = el("div", "hud");
  const left = el("div", "hud-left");
  const speed = el("div", "speed-badge");
  const speedNum = el("strong");
  speedNum.dataset.testid = "hud-speed";
  speed.append(speedNum, el("small", undefined, "km/h"));
  const tire = el("div", "tire-badge");
  tire.dataset.testid = "hud-tire";
  const tireLabel = el("span", "tire-label");
  const tireBar = el("span", "tire-bar");
  const tireFill = el("i");
  tireBar.append(tireFill);
  tire.append(tireLabel, tireBar);
  let lastTire = 100;
  let tireFlashUntil = 0;
  const clover = el("div", "clover-badge");
  clover.dataset.testid = "hud-clover";
  const damage = el("div", "damage-badge hidden");
  damage.dataset.testid = "hud-damage";
  left.append(speed, tire, clover, damage);

  const toast = el("div", "toast hidden");
  toast.dataset.testid = "hud-toast";
  const pitBanner = el("div", "pit-banner hidden", "PIT!");
  pitBanner.dataset.testid = "pit-banner";

  const right = el("div", "hud-right");
  const lapBadge = el("div", "lap-badge");
  const lap = el("strong");
  lap.dataset.testid = "hud-lap";
  const remain = el("span");
  remain.dataset.testid = "hud-remain";
  lapBadge.append(lap);
  remain.classList.add("hidden");
  const mini = el("div", "mini-tire");
  mini.dataset.testid = "hud-tire-mini";
  const miniIcon = el("i", "mini-dot");
  const miniText = el("span", undefined, "교체 추천!");
  mini.append(miniIcon, miniText);
  const time = el("div", "time-badge");
  time.dataset.testid = "hud-time";
  const map = document.createElement("canvas");
  map.className = "minimap";
  map.width = 180;
  map.height = 124;
  map.dataset.testid = "minimap";
  const tools = el("div", "hud-tools");
  const pause = el("button", "hud-btn", "||");
  const restart = el("button", "hud-btn", "↻");
  pause.type = "button";
  restart.type = "button";
  pause.dataset.testid = "pause";
  restart.dataset.testid = "restart";
  pause.setAttribute("aria-label", "일시정지");
  restart.setAttribute("aria-label", "다시 시작");
  pause.addEventListener("click", () => handlers.onPause());
  restart.addEventListener("click", () => handlers.onRestart());
  tools.append(pause, restart);
  right.append(map, lapBadge, time, tools);
  left.append(mini);

  const countdown = el("div", "countdown");
  countdown.dataset.testid = "countdown";
  const wrongWay = el("div", "wrong-way hidden", "역주행!");
  wrongWay.dataset.testid = "wrong-way";
  const paused = el("div", "pause-overlay hidden", "일시정지");
  const cast = el("div", "cast-badge hidden");
  cast.dataset.testid = "cast-badge";
  const veil = el("div", "warp-veil");
  veil.style.position = "absolute";
  veil.style.inset = "0";
  veil.style.background = "#000";
  veil.style.pointerEvents = "none";
  veil.style.opacity = "0";

  root.append(left, toast, pitBanner, right, countdown, wrongWay, paused, cast, veil);

  return {
    root,
    update(model) {
      root.classList.toggle("hidden", !model.visible);
      speedNum.textContent = model.speedText;
      speed.classList.toggle("is-boost", model.boosting);
      speed.classList.toggle("is-hot", model.hot);
      tireLabel.textContent = model.tireText;
      tire.dataset.tone = model.tireTone;
      tireFill.style.width = `${Math.max(0, Math.min(100, model.tireRatio))}%`;
      if (model.tireRatio < lastTire - 0.4) tireFlashUntil = performance.now() + 280;
      lastTire = model.tireRatio;
      tire.classList.toggle("is-hit", performance.now() < tireFlashUntil);
      clover.textContent = model.cloverText;
      damage.textContent = model.damageText;
      damage.classList.toggle("hidden", model.damageText.length === 0);
      mini.dataset.tone = model.tireTone;
      mini.classList.toggle("is-hint", model.tireHint);
      lap.textContent = model.lapText;
      remain.textContent = "";
      time.textContent = model.timeText;
      toast.textContent = model.toast;
      toast.classList.toggle("hidden", model.toast.length === 0);
      pitBanner.classList.toggle("hidden", !model.pitBanner);
      pause.textContent = model.paused ? "▶" : "||";
      paused.classList.toggle("hidden", !model.paused);
      countdown.textContent = model.countdown;
      countdown.classList.toggle("hidden", model.countdown.length === 0);
      countdown.classList.toggle("is-go", model.countdown === "GO!");
      wrongWay.classList.toggle("hidden", !model.wrongWay);
      cast.textContent = model.castText;
      cast.classList.toggle("hidden", model.castText.length === 0);
      const warpOpacity = model.warpHide ? "0" : "1";
      map.style.opacity = warpOpacity;
      lapBadge.style.opacity = warpOpacity;
      time.style.opacity = warpOpacity;
      veil.style.opacity = String(Math.max(0, Math.min(1, model.blackout)));
    },
    drawMap(samples, pins, extras) {
      const ctx = map.getContext("2d");
      if (!ctx || samples.length < 2) return;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      const include = (x: number, z: number): void => {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      };
      for (const sample of samples) include(sample.x, sample.z);
      for (const road of extras?.pitEntry ?? []) for (const sample of road) include(sample.x, sample.z);
      for (const road of extras?.pitExit ?? []) for (const sample of road) include(sample.x, sample.z);
      if (extras?.hub) {
        include(extras.hub.x - extras.hub.radius, extras.hub.z - extras.hub.radius);
        include(extras.hub.x + extras.hub.radius, extras.hub.z + extras.hub.radius);
      }
      for (const pin of pins) include(pin.x, pin.z);
      const span = Math.max(maxX - minX, maxZ - minZ, 1);
      const padX = map.width * 0.18;
      const padY = map.height * 0.18;
      const project = (x: number, z: number): [number, number] => [
        padX + ((x - minX) / span) * (map.width - padX * 2),
        padY + ((z - minZ) / span) * (map.height - padY * 2),
      ];
      ctx.clearRect(0, 0, map.width, map.height);
      const layerOf = (y: number): number => (y < -2.2 ? 0 : y < 2.4 ? 1 : y < 7.2 ? 2 : 3);
      const strokeLayer = (layer: number, color: string, width: number, dash: number[]): void => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.setLineDash(dash);
        ctx.lineJoin = "round";
        ctx.beginPath();
        let drawing = false;
        samples.forEach((sample, index) => {
          const next = samples[(index + 1) % samples.length];
          if (layerOf(sample.y ?? 0) !== layer) {
            drawing = false;
            return;
          }
          const [x, y] = project(sample.x, sample.z);
          if (!drawing) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          drawing = true;
          if (layerOf(next.y ?? 0) !== layer) drawing = false;
        });
        ctx.stroke();
        ctx.setLineDash([]);
      };
      strokeLayer(0, "rgba(40, 190, 190, 0.9)", 2, [4, 3]);
      strokeLayer(1, "rgba(255,255,255,0.92)", 2.4, []);
      strokeLayer(2, "rgba(255, 230, 140, 0.95)", 2.6, []);
      const strokeRoad = (road: MapRoad[], color: string): void => {
        if (road.length < 2) return;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.7;
        ctx.lineJoin = "round";
        ctx.beginPath();
        road.forEach((sample, index) => {
          const [x, y] = project(sample.x, sample.z);
          if (index === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      };
      for (const road of extras?.pitEntry ?? []) strokeRoad(road, "#22D3EE");
      for (const road of extras?.pitExit ?? []) strokeRoad(road, "#4ADE80");
      if (extras?.hub) {
        const [hx, hy] = project(extras.hub.x, extras.hub.z);
        const edge = project(extras.hub.x + extras.hub.radius, extras.hub.z);
        const radius = Math.max(7, Math.hypot(edge[0] - hx, edge[1] - hy));
        ctx.beginPath();
        ctx.fillStyle = "rgba(16, 48, 56, 0.92)";
        ctx.strokeStyle = "#7dfff2";
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 8; i += 1) {
          const angle = (Math.PI / 4) * i - Math.PI / 8;
          const px = hx + Math.cos(angle) * radius;
          const py = hy + Math.sin(angle) * radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#eafffb";
        ctx.font = "800 9px Nunito, Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("PIT", hx, hy);
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
      }
      strokeLayer(3, "rgba(20, 24, 32, 0.85)", 6, []);
      strokeLayer(3, "#ffffff", 3, []);
      if (extras?.shortcut && extras.shortcut.length > 1) {
        ctx.strokeStyle = "rgba(255, 214, 120, 0.95)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        extras.shortcut.forEach((sample, index) => {
          const [x, y] = project(sample.x, sample.z);
          if (index === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      }
      for (const pin of pins) {
        const [x, y] = project(pin.x, pin.z);
        if (pin.kind === "hub") continue;
        ctx.beginPath();
        ctx.fillStyle = pin.kind === "me" ? "#ff8a1e" : pin.kind === "pit" ? "#49c07a" : pin.kind === "pit-used" ? "#9aa4ae" : "#7ecbff";
        if (pin.kind === "me") {
          const yaw = pin.yaw ?? 0;
          const fx = Math.sin(yaw);
          const fz = Math.cos(yaw);
          ctx.moveTo(x + fx * 6, y + fz * 6);
          ctx.lineTo(x - fx * 4 - fz * 4, y - fz * 4 + fx * 4);
          ctx.lineTo(x - fx * 4 + fz * 4, y - fz * 4 - fx * 4);
          ctx.closePath();
        } else {
          ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        }
        ctx.fill();
        if (pin.kind === "me" || pin.kind === "pit" || pin.kind === "pit-used") {
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        if (pin.label) {
          ctx.fillStyle = "#fff";
          ctx.font = "700 10px Nunito, Arial";
          const labelW = ctx.measureText(pin.label).width;
          const lx = Math.max(2, Math.min(map.width - labelW - 2, x + 6));
          const ly = Math.max(10, Math.min(map.height - 2, y - 6));
          ctx.fillText(pin.label, lx, ly);
        }
      }
    },
  };
}
