import { el } from "./dom";
import type { TireTone } from "../game/physics";

const SVG_NS = "http://www.w3.org/2000/svg";
const SPEED_MAX_KMH = 260;
const SPEED_ARC_R = 78;
const SPEED_ARC_LEN = Math.PI * SPEED_ARC_R;
const TIRE_ARC_LEN = 92;
const ULT_SEGMENTS = 10;

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

function polar(cx: number, cy: number, radius: number, angle: number): { x: number; y: number } {
  return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
}

export interface RankRow {
  place: number;
  name: string;
  accent: string;
  me: boolean;
}

export interface HudModel {
  visible: boolean;
  hideDriveHud: boolean;
  speedText: string;
  boosting: boolean;
  hot: boolean;
  tireText: string;
  tireRatio: number;
  tireTone: TireTone;
  tireHint: boolean;
  tireHintText: string;
  tireFlashHeavy: boolean;
  tireWearPulse: boolean;
  speedDeltaText: string;
  speedDeltaKind: "fast" | "slow" | "";
  speedDeltaSeq: number;
  skillHitText: string;
  skillHitSeq: number;
  speedTag: string;
  speedTone: "fast" | "slow" | "min" | "";
  cloverText: string;
  clovers: number;
  cloverGoal: number;
  driftGauge: number;
  boostGauge: number;
  lapText: string;
  remainText: string;
  timeText: string;
  toast: string;
  decayBanner: string;
  pitBanner: boolean;
  online: boolean;
  countdown: string;
  lights: number;
  wrongWay: boolean;
  castText: string;
  damageText: string;
  techText: string;
  techTone: "cyan" | "gold" | "magenta" | "lime";
  warpHide: boolean;
  blackout: number;
  roulette: boolean;
  rouletteIcon: string;
  rouletteLock: boolean;
  rearWarn: boolean;
  rearWarnIcon: string;
  roseVignette: boolean;
  splash: boolean;
  awakenGlow: boolean;
  ranks: RankRow[];
  finalLap: boolean;
  lapBannerText: string;
  lapBannerKind: "second" | "last" | "mid" | "";
  lapBannerSeq: number;
  lapBadgePulse: boolean;
  finishText: string;
  recordFlash: boolean;
  startFlame: boolean;
  deltaText: string;
  deltaTone: "ahead" | "behind" | "";
  ghostOn: boolean;
  pitBuffText: string;
  pitBuffRemain: number;
  pitBuffRatio: number;
  skillReady: boolean;
  skillRemain: number;
  skillCooldown: number;
  skillTheme: string;
  skillBurstSeq: number;
  leafOverlay: boolean;
  ultGauge: number;
  ultReady: boolean;
  ultActive: boolean;
  ultBanner: string;
  ultChargeText: string;
  ultChargeSeq: number;
  ultGuardFlashSeq: number;
  ultSpeedlines: boolean;
  ultAura: number;
  rearView: boolean;
  rearCamEnabled: boolean;
  bgmMuted: boolean;
}

export interface MapPin {
  x: number;
  z: number;
  yaw?: number;
  kind: "me" | "ghost" | "pit" | "pit-used" | "hub";
  label?: string;
  color?: string;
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
  trackId?: string;
}

export interface HudController {
  root: HTMLElement;
  update: (model: HudModel) => void;
  drawMap: (samples: { x: number; y?: number; z: number }[], pins: MapPin[], extras?: MapExtras) => void;
  rearCamHeld: () => boolean;
  releaseRear: () => void;
  ultAura: HTMLElement;
}

export function createHud(handlers: { onLobby: () => void; onRestart: () => void; onSkill: () => void; onUltimate: () => void; onBgmToggle: () => void }): HudController {
  const root = el("div", "hud");
  const left = el("div", "hud-left");
  const roulette = el("div", "item-roulette hidden");
  roulette.dataset.testid = "item-roulette";
  const rouletteIcon = el("strong");
  roulette.append(rouletteIcon);
  const ranks = el("ol", "rank-board");
  ranks.dataset.testid = "rank-board";
  const rankBadge = el("div", "rank-place-badge hidden");
  rankBadge.dataset.testid = "rank-place-badge";
  const damage = el("div", "damage-badge hidden");
  damage.dataset.testid = "hud-damage";
  left.append(roulette, rankBadge, ranks, damage);

  const existingUlt = document.getElementById("ult-gauge-wrap");
  const ultWrap = existingUlt ?? el("div", "ult-gauge-wrap");
  ultWrap.id = "ult-gauge-wrap";
  ultWrap.dataset.testid = "ult-gauge";
  ultWrap.replaceChildren();
  const ultLabel = el("span", "ult-gauge-label", "⚡ 필살기");
  const ultBar = el("span", "ult-gauge-bar");
  const ultFill = el("i");
  ultBar.append(ultFill);
  const ultGaugePct = el("span", "ult-gauge-pct", "0%");
  const ultPop = el("span", "ult-charge-pop hidden");
  ultWrap.append(ultLabel, ultBar, ultGaugePct, ultPop);
  let lastUltChargeSeq = 0;
  let lastUltGuardFlashSeq = 0;
  const ultBanner = el("div", "ult-banner hidden");
  ultBanner.dataset.testid = "ult-banner";
  const ultSpeedlines = el("div", "ult-speedlines-overlay hidden");
  ultSpeedlines.dataset.testid = "ult-speedlines";
  const ultAura = el("div", "ult-edge-aura hidden");
  ultAura.dataset.testid = "ult-edge-aura";
  const dash = el("div", "race-dash cockpit-dash");
  dash.dataset.testid = "race-dash";
  const svg = svgEl("svg", {
    class: "cockpit-svg",
    viewBox: "0 0 400 188",
    "aria-hidden": "true",
  });
  const defs = svgEl("defs");
  const bezelGrad = svgEl("linearGradient", { id: "cockpit-bezel", x1: "0", y1: "0", x2: "0", y2: "1" });
  bezelGrad.append(
    svgEl("stop", { offset: "0%", "stop-color": "#6B7280" }),
    svgEl("stop", { offset: "42%", "stop-color": "#4B5563" }),
    svgEl("stop", { offset: "100%", "stop-color": "#1F2937" }),
  );
  const speedGrad = svgEl("linearGradient", { id: "cockpit-speed-grad", x1: "0", y1: "0", x2: "1", y2: "0" });
  speedGrad.append(
    svgEl("stop", { offset: "0%", "stop-color": "#38BDF8" }),
    svgEl("stop", { offset: "58%", "stop-color": "#0EA5E9" }),
    svgEl("stop", { offset: "78%", "stop-color": "#F97316" }),
    svgEl("stop", { offset: "100%", "stop-color": "#EF4444" }),
  );
  const ultGrad = svgEl("linearGradient", { id: "cockpit-ult-grad", x1: "0", y1: "1", x2: "1", y2: "0" });
  ultGrad.append(
    svgEl("stop", { offset: "0%", "stop-color": "#6366F1" }),
    svgEl("stop", { offset: "62%", "stop-color": "#A78BFA" }),
    svgEl("stop", { offset: "100%", "stop-color": "#F5C542" }),
  );
  defs.append(bezelGrad, speedGrad, ultGrad);
  svg.append(defs);
  svg.append(svgEl("path", {
    class: "cockpit-bezel",
    d: "M28 176 C28 78 92 18 200 18 C308 18 372 78 372 176 L348 176 C348 96 292 42 200 42 C108 42 52 96 52 176 Z",
    fill: "url(#cockpit-bezel)",
  }));
  svg.append(svgEl("path", {
    class: "cockpit-glass",
    d: "M58 176 C58 100 112 48 200 48 C288 48 342 100 342 176 Z",
  }));
  svg.append(svgEl("path", {
    class: "cockpit-highlight",
    d: "M78 92 C112 48 152 30 200 30 C248 30 288 48 322 92",
  }));
  const speedTrack = svgEl("path", {
    class: "cockpit-speed-track",
    d: "M122 148 A78 78 0 0 1 278 148",
  });
  const speedFill = svgEl("path", {
    class: "cockpit-speed-fill",
    d: "M122 148 A78 78 0 0 1 278 148",
  });
  speedFill.style.strokeDasharray = String(SPEED_ARC_LEN);
  speedFill.style.strokeDashoffset = String(SPEED_ARC_LEN);
  svg.append(speedTrack, speedFill);
  const tickGroup = svgEl("g", { class: "cockpit-ticks" });
  for (let kmh = 0; kmh <= SPEED_MAX_KMH; kmh += 20) {
    const t = kmh / SPEED_MAX_KMH;
    const angle = Math.PI - t * Math.PI;
    const outer = polar(200, 148, 72, angle);
    const inner = polar(200, 148, kmh % 40 === 0 ? 60 : 64, angle);
    tickGroup.append(svgEl("line", {
      class: kmh >= 180 ? "cockpit-tick is-red" : "cockpit-tick",
      x1: String(inner.x),
      y1: String(inner.y),
      x2: String(outer.x),
      y2: String(outer.y),
    }));
  }
  svg.append(tickGroup);
  const tickLabels = svgEl("g", { class: "cockpit-tick-labels" });
  for (const kmh of [0, 80, 160, 260]) {
    const t = kmh / SPEED_MAX_KMH;
    const angle = Math.PI - t * Math.PI;
    const pos = polar(200, 148, 50, angle);
    const label = svgEl("text", {
      class: kmh >= 180 ? "cockpit-tick-label is-red" : "cockpit-tick-label",
      x: String(pos.x),
      y: String(pos.y + 3),
      "text-anchor": "middle",
    });
    label.textContent = String(kmh);
    tickLabels.append(label);
  }
  svg.append(tickLabels);
  const tireTrack = svgEl("path", {
    class: "cockpit-tire-track",
    d: "M78 58 C42 86 34 128 46 168",
  });
  const tireFill = svgEl("path", {
    class: "cockpit-tire-fill",
    d: "M78 58 C42 86 34 128 46 168",
  });
  svg.append(tireTrack, tireFill);
  let tireArcLen = TIRE_ARC_LEN;
  tireFill.style.strokeDasharray = String(tireArcLen);
  tireFill.style.strokeDashoffset = "0";
  const ultSegs: SVGPathElement[] = [];
  for (let i = 0; i < ULT_SEGMENTS; i += 1) {
    const t0 = i / ULT_SEGMENTS;
    const t1 = (i + 0.72) / ULT_SEGMENTS;
    const a0 = -1.46 + t0 * 1.28;
    const a1 = -1.46 + t1 * 1.28;
    const p0 = polar(322, 128, 48, a0);
    const p1 = polar(322, 128, 48, a1);
    const seg = svgEl("path", {
      class: "cockpit-ult-seg",
      d: `M${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A48 48 0 0 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    });
    ultSegs.push(seg);
    svg.append(seg);
  }
  const speed = el("div", "speed-badge cockpit-speed");
  const speedNum = el("strong");
  speedNum.dataset.testid = "hud-speed";
  const speedUnit = el("small", undefined, "km/h");
  speed.append(speedNum, speedUnit);
  const speedTag = el("span", "speed-tag hidden");
  const tire = el("div", "tire-badge cockpit-tire");
  tire.dataset.testid = "hud-tire";
  const tireIcon = svgEl("svg", { class: "cockpit-tire-icon", viewBox: "0 0 24 24", "aria-hidden": "true" });
  tireIcon.append(
    svgEl("circle", { cx: "12", cy: "12", r: "9", fill: "none", stroke: "currentColor", "stroke-width": "2.4" }),
    svgEl("circle", { cx: "12", cy: "12", r: "3.4", fill: "currentColor" }),
  );
  const tireLabel = el("span", "tire-label");
  tire.append(tireIcon, tireLabel);
  const ultWing = el("div", "cockpit-ult");
  const ultWingLabel = el("span", "cockpit-ult-label", "⚡ 0%");
  ultWing.append(ultWingLabel);
  const tireHint = el("span", "tire-hint hidden", "피트 교체 추천!");
  dash.append(svg, speed, speedTag, tire, ultWing, tireHint);
  let lastTire = 100;
  let tireFlashUntil = 0;
  let lastSpeedShown = "";
  let lastTireShown = -1;
  let lastUltShown = -1;
  let lastTireTone: TireTone | "" = "";
  let lastSpeedTone = "";
  let lastBoosting = false;
  let lastHot = false;

  const toast = el("div", "toast hidden");
  toast.dataset.testid = "hud-toast";
  const speedDelta = el("div", "speed-delta hidden");
  speedDelta.dataset.testid = "hud-speed-delta";
  speedDelta.dataset.role = "slim-speed-delta";
  let lastSpeedDeltaSeq = 0;
  const skillHit = el("div", "skill-hit hidden");
  skillHit.dataset.testid = "hud-skill-hit";
  let lastSkillHitSeq = 0;
  const tech = el("div", "tech-badge hidden");
  tech.dataset.testid = "hud-tech";
  const pitBanner = el("div", "pit-banner hidden", "PIT!");
  pitBanner.dataset.testid = "pit-banner";
  const pitBuff = el("div", "pit-buff-badge hidden");
  pitBuff.dataset.testid = "pit-buff-badge";
  const pitBuffLabel = el("span");
  const pitBuffTime = el("span", "pit-buff-time");
  const pitBuffBar = el("span", "pit-buff-bar");
  const pitBuffFill = el("i");
  pitBuffBar.append(pitBuffFill);
  pitBuff.append(pitBuffLabel, pitBuffTime, pitBuffBar);

  const right = el("div", "hud-right");
  const map = document.createElement("canvas");
  map.className = "minimap";
  map.width = 180;
  map.height = 124;
  map.dataset.testid = "minimap";
  const lapBadge = el("div", "lap-badge");
  const lap = el("strong");
  lap.dataset.testid = "hud-lap";
  lapBadge.append(lap);
  const time = el("div", "time-badge");
  time.dataset.testid = "hud-time";
  const delta = el("div", "ghost-delta hidden");
  delta.dataset.testid = "ghost-delta";
  const lobbyConfirm = el("div", "lobby-exit-modal hidden");
  lobbyConfirm.dataset.testid = "lobby-exit-confirm";
  const lobbyCard = el("div", "lobby-exit-card");
  const lobbyAsk = el("strong", undefined, "로비로 나갈까요?");
  const lobbyActions = el("div", "lobby-exit-actions");
  const lobbyStay = el("button", "lobby-exit-stay", "계속");
  const lobbyLeave = el("button", "lobby-exit-leave", "나가기");
  lobbyStay.type = "button";
  lobbyLeave.type = "button";
  lobbyStay.dataset.testid = "lobby-exit-stay";
  lobbyLeave.dataset.testid = "lobby-exit-leave";
  const closeLobbyConfirm = (): void => {
    lobbyConfirm.classList.add("hidden");
  };
  lobbyStay.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    closeLobbyConfirm();
  });
  lobbyLeave.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    closeLobbyConfirm();
    handlers.onLobby();
  });
  lobbyConfirm.addEventListener("click", (event) => {
    if (event.target === lobbyConfirm) closeLobbyConfirm();
  });
  lobbyCard.addEventListener("click", (event) => event.stopPropagation());
  lobbyActions.append(lobbyStay, lobbyLeave);
  lobbyCard.append(lobbyAsk, lobbyActions);
  lobbyConfirm.append(lobbyCard);
  const tools = el("div", "hud-tools");
  const lobbyBtn = el("button", "hud-btn hud-lobby-btn");
  const restart = el("button", "hud-btn", "↻");
  lobbyBtn.type = "button";
  restart.type = "button";
  lobbyBtn.dataset.testid = "lobby-exit";
  restart.dataset.testid = "restart";
  lobbyBtn.setAttribute("aria-label", "로비로");
  restart.setAttribute("aria-label", "다시 시작");
  lobbyBtn.append(el("span", "hud-lobby-icon", "⌂"), el("span", "hud-lobby-label", "로비로"));
  lobbyBtn.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (document.body.classList.contains("tutorial-open")) return;
    lobbyConfirm.classList.remove("hidden");
  });
  restart.addEventListener("click", () => {
    if (document.body.classList.contains("tutorial-open")) return;
    closeLobbyConfirm();
    handlers.onRestart();
  });
  const bgmBtn = el("button", "hud-btn hud-bgm-btn", "🔊");
  bgmBtn.type = "button";
  bgmBtn.dataset.testid = "hud-bgm";
  bgmBtn.setAttribute("aria-label", "소리 끄기");
  bgmBtn.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    handlers.onBgmToggle();
  });
  tools.append(bgmBtn, lobbyBtn, restart);
  right.append(map, lapBadge, time, delta, tools);

  const lights = el("div", "start-lights hidden");
  lights.dataset.testid = "start-lights";
  const lamps = [0, 1, 2].map(() => el("i"));
  lights.append(...lamps);
  const countdown = el("div", "countdown");
  countdown.dataset.testid = "countdown";
  const wrongWay = el("div", "wrong-way hidden", "역주행!");
  wrongWay.dataset.testid = "wrong-way";
  const cast = el("div", "cast-badge hidden");
  cast.dataset.testid = "cast-badge";
  const veil = el("div", "warp-veil");
  veil.style.position = "absolute";
  veil.style.inset = "0";
  veil.style.background = "#000";
  veil.style.pointerEvents = "none";
  veil.style.opacity = "0";
  const rearWarn = el("div", "rear-warn hidden");
  rearWarn.dataset.testid = "rear-warn";
  const rearIcon = el("strong");
  rearWarn.append(rearIcon);
  const roseVignette = el("div", "rose-vignette hidden");
  const splash = el("div", "rose-splash hidden");
  splash.dataset.testid = "rose-splash";
  const awakenGlow = el("div", "awaken-glow hidden");
  const finalLap = el("div", "final-lap-banner hidden", "FINAL LAP! 마지막 바퀴!");
  finalLap.dataset.testid = "final-lap";
  const lapBanner = el("div", "lap-switch-banner hidden");
  lapBanner.dataset.testid = "lap-switch-banner";
  let lastLapBannerSeq = 0;
  const finishBanner = el("div", "finish-banner hidden");
  finishBanner.dataset.testid = "finish-banner";
  const startFlame = el("div", "start-flame hidden");
  const skillPad = el("div", "skill-pad");
  const skillBtn = el("button", "skill-btn");
  skillBtn.type = "button";
  skillBtn.dataset.testid = "btn-skill";
  skillBtn.setAttribute("aria-label", "고유스킬");
  const skillKey = el("strong", undefined, "A");
  const skillSub = el("small", undefined, "스킬");
  const skillRing = el("i", "skill-ring");
  const skillBurst = el("i", "skill-burst");
  skillBtn.append(skillRing, skillBurst, skillKey, skillSub);
  const ultBtn = el("button", "ult-btn");
  ultBtn.type = "button";
  ultBtn.dataset.testid = "btn-ultimate";
  ultBtn.setAttribute("aria-label", "필살기");
  const ultRing = el("i", "ult-ring");
  const ultPct = el("small", undefined, "0%");
  ultBtn.append(ultRing, el("strong", undefined, "Z"), ultPct);
  const tutorialBlocking = (): boolean => document.body.classList.contains("tutorial-open");
  skillBtn.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (tutorialBlocking()) return;
    handlers.onSkill();
  });
  ultBtn.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (tutorialBlocking()) return;
    handlers.onUltimate();
  });
  skillPad.append(skillBtn, ultBtn);
  const rearBtn = el("button", "rear-btn", "👁 후방");
  rearBtn.type = "button";
  rearBtn.dataset.testid = "btn-rear";
  rearBtn.setAttribute("aria-label", "후방 카메라");
  const rearViewBadge = el("div", "rear-view-indicator hidden", "◀ REAR VIEW ▶");
  rearViewBadge.dataset.testid = "rear-view-indicator";
  const rearPointers = new Set<number>();
  const releaseRearHold = (): void => {
    rearPointers.clear();
    rearBtn.classList.remove("is-down");
  };
  rearBtn.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (document.body.classList.contains("tutorial-open")) return;
    try {
      rearBtn.setPointerCapture(event.pointerId);
    } catch {
      /* 캡처가 거절돼도 누르는 동안 후방 시점을 유지한다. */
    }
    rearPointers.add(event.pointerId);
    rearBtn.classList.add("is-down");
  });
  const releaseRearPointer = (event: PointerEvent): void => {
    rearPointers.delete(event.pointerId);
    if (rearPointers.size === 0) rearBtn.classList.remove("is-down");
  };
  rearBtn.addEventListener("pointerup", releaseRearPointer);
  rearBtn.addEventListener("pointercancel", releaseRearPointer);
  rearBtn.addEventListener("lostpointercapture", releaseRearPointer);
  window.addEventListener("blur", releaseRearHold);
  const leafOverlay = el("div", "leaf-overlay hidden");
  leafOverlay.dataset.testid = "leaf-overlay";
  for (let i = 0; i < 6; i += 1) leafOverlay.append(el("i", `leaf leaf-${i}`));
  let lastSkillBurst = 0;

  root.append(
    left,
    ultWrap,
    dash,
    toast,
    speedDelta,
    skillHit,
    pitBanner,
    pitBuff,
    right,
    lights,
    countdown,
    wrongWay,
    lobbyConfirm,
    cast,
    tech,
    veil,
    rearWarn,
    roseVignette,
    splash,
    awakenGlow,
    finalLap,
    lapBanner,
    finishBanner,
    startFlame,
    skillPad,
    rearBtn,
    rearViewBadge,
    ultBanner,
    ultSpeedlines,
    leafOverlay,
  );
  tireArcLen = Math.max(1, tireFill.getTotalLength() || TIRE_ARC_LEN);
  tireFill.style.strokeDasharray = String(tireArcLen);

  return {
    root,
    rearCamHeld: () => rearPointers.size > 0,
    releaseRear: releaseRearHold,
    ultAura,
    update(model) {
      root.classList.toggle("hidden", !model.visible);
      if (!model.visible) closeLobbyConfirm();
      root.classList.toggle("is-pit-service", model.hideDriveHud);
      restart.classList.toggle("hidden", model.online);
      dash.classList.toggle("hidden", model.hideDriveHud);
      ultWrap.classList.toggle("hidden", model.hideDriveHud);
      skillPad.classList.toggle("hidden", !model.visible || model.hideDriveHud);
      rearBtn.classList.toggle("hidden", !model.visible || !model.rearCamEnabled);
      rearViewBadge.classList.toggle("hidden", !model.rearView);
      if (!model.rearCamEnabled) releaseRearHold();
      if (model.speedText !== lastSpeedShown) {
        lastSpeedShown = model.speedText;
        speedNum.textContent = model.speedText;
        const kmh = Math.max(0, Math.min(SPEED_MAX_KMH, Number(model.speedText) || 0));
        speedFill.style.strokeDashoffset = String(SPEED_ARC_LEN * (1 - kmh / SPEED_MAX_KMH));
        dash.classList.toggle("is-redzone", kmh >= 180);
      }
      if (model.boosting !== lastBoosting) {
        lastBoosting = model.boosting;
        speed.classList.toggle("is-boost", model.boosting);
        dash.classList.toggle("is-boost", model.boosting);
      }
      if (model.hot !== lastHot) {
        lastHot = model.hot;
        speed.classList.toggle("is-hot", model.hot);
      }
      if (model.speedTone !== lastSpeedTone) {
        lastSpeedTone = model.speedTone;
        speed.classList.toggle("is-fast", model.speedTone === "fast");
        speed.classList.toggle("is-slow", model.speedTone === "slow" || model.speedTone === "min");
        dash.classList.toggle("is-slow", model.speedTone === "slow" || model.speedTone === "min");
      }
      if (speedTag.textContent !== model.speedTag) speedTag.textContent = model.speedTag;
      speedTag.dataset.kind = model.speedTone;
      speedTag.classList.toggle("hidden", model.speedTag.length === 0);
      const tirePct = Math.max(0, Math.min(100, Math.round(model.tireRatio)));
      if (tirePct !== lastTireShown) {
        lastTireShown = tirePct;
        tireLabel.textContent = `${tirePct}%`;
        tireFill.style.strokeDashoffset = String(tireArcLen * (1 - tirePct / 100));
      }
      if (model.tireTone !== lastTireTone) {
        lastTireTone = model.tireTone;
        tire.dataset.tone = model.tireTone;
        dash.dataset.tireTone = model.tireTone;
      }
      if (model.tireRatio < lastTire - 0.4) {
        const heavy = model.tireFlashHeavy || lastTire - model.tireRatio >= 9;
        tireFlashUntil = performance.now() + (heavy ? 460 : 280);
        tire.classList.toggle("is-hit-heavy", heavy);
        dash.classList.toggle("is-hit-heavy", heavy);
      }
      lastTire = model.tireRatio;
      const flashing = performance.now() < tireFlashUntil;
      tire.classList.toggle("is-hit", flashing);
      dash.classList.toggle("is-hit", flashing);
      if (!flashing) {
        tire.classList.remove("is-hit-heavy");
        dash.classList.remove("is-hit-heavy");
      }
      tire.classList.toggle("is-warn", model.tireRatio <= 35);
      dash.classList.toggle("is-warn", model.tireRatio <= 29);
      tire.classList.toggle("is-wear", model.tireWearPulse);
      dash.classList.toggle("is-wear", model.tireWearPulse);
      if (tireHint.textContent !== model.tireHintText) tireHint.textContent = model.tireHintText;
      tireHint.classList.toggle("hidden", !model.tireHint);
      damage.textContent = model.damageText;
      damage.classList.toggle("hidden", model.damageText.length === 0);
      tech.textContent = model.techText;
      tech.dataset.tone = model.techTone;
      tech.classList.toggle("hidden", model.techText.length === 0);
      lap.textContent = model.lapText;
      time.textContent = model.timeText;
      delta.textContent = model.deltaText;
      delta.dataset.tone = model.deltaTone;
      delta.classList.toggle("hidden", model.deltaText.length === 0);
      toast.textContent = model.toast;
      toast.classList.toggle("hidden", model.toast.length === 0);
      root.querySelectorAll(".road-wear-warn, .center-wear-warn, .kart-wear-warn").forEach((node) => node.remove());
      if (model.speedDeltaText.length > 0 && (model.speedDeltaSeq !== lastSpeedDeltaSeq || speedDelta.textContent !== model.speedDeltaText)) {
        lastSpeedDeltaSeq = model.speedDeltaSeq;
        speedDelta.textContent = model.speedDeltaText;
        speedDelta.dataset.kind = model.speedDeltaKind;
        speedDelta.classList.remove("hidden", "is-pop");
        void speedDelta.offsetWidth;
        speedDelta.classList.add("is-pop");
      } else if (model.speedDeltaText.length === 0) {
        speedDelta.classList.add("hidden");
        speedDelta.classList.remove("is-pop");
        speedDelta.textContent = "";
      }
      if (model.skillHitText.length > 0 && (model.skillHitSeq !== lastSkillHitSeq || skillHit.textContent !== model.skillHitText)) {
        lastSkillHitSeq = model.skillHitSeq;
        skillHit.textContent = model.skillHitText;
        skillHit.classList.remove("hidden", "is-pop");
        skillHit.classList.toggle("is-guard", model.skillHitText.includes("GUARD"));
        void skillHit.offsetWidth;
        skillHit.classList.add("is-pop");
      } else if (model.skillHitText.length === 0) {
        skillHit.classList.add("hidden");
        skillHit.classList.remove("is-pop", "is-guard");
        skillHit.textContent = "";
      }
      pitBanner.classList.toggle("hidden", !model.pitBanner);
      const buffOn = model.pitBuffText.length > 0;
      pitBuffLabel.textContent = model.pitBuffText;
      pitBuffTime.textContent = buffOn ? `${model.pitBuffRemain.toFixed(1)}s` : "";
      pitBuffFill.style.width = `${Math.round(Math.max(0, Math.min(1, model.pitBuffRatio)) * 100)}%`;
      pitBuff.classList.toggle("hidden", !buffOn && !pitBuff.classList.contains("is-out"));
      pitBuff.classList.toggle("is-out", !buffOn);
      if (buffOn) pitBuff.classList.remove("hidden");
      if (!buffOn) {
        window.setTimeout(() => {
          if (pitBuff.classList.contains("is-out")) pitBuff.classList.add("hidden");
        }, 280);
      }
      countdown.textContent = model.countdown;
      countdown.classList.toggle("hidden", model.countdown.length === 0);
      countdown.classList.toggle("is-go", model.countdown === "GO!");
      lights.classList.toggle("hidden", model.countdown.length === 0);
      lamps.forEach((lamp, index) => lamp.classList.toggle("is-on", model.lights > index || model.countdown === "GO!"));
      lights.classList.toggle("is-go", model.countdown === "GO!");
      wrongWay.classList.toggle("hidden", !model.wrongWay);
      cast.textContent = model.castText;
      cast.classList.toggle("hidden", model.castText.length === 0);
      const warpOpacity = model.warpHide ? "0" : "1";
      map.style.opacity = warpOpacity;
      lapBadge.style.opacity = warpOpacity;
      time.style.opacity = warpOpacity;
      veil.style.opacity = String(Math.max(0, Math.min(1, model.blackout)));
      roulette.classList.toggle("hidden", !model.roulette);
      roulette.classList.toggle("is-lock", model.rouletteLock);
      rouletteIcon.textContent = model.rouletteIcon;
      rearWarn.classList.toggle("hidden", !model.rearWarn);
      rearIcon.textContent = model.rearWarnIcon;
      roseVignette.classList.toggle("hidden", !model.roseVignette);
      splash.classList.toggle("hidden", !model.splash);
      awakenGlow.classList.toggle("hidden", !model.awakenGlow);
      const compact = model.ranks.length > 5 && (window.innerHeight <= 500 || window.innerWidth <= 719);
      const me = model.ranks.find((row) => row.me);
      const shown = compact && me
        ? model.ranks.filter((row) => row.place <= 3 || Math.abs(row.place - me.place) <= 1)
        : model.ranks;
      rankBadge.textContent = me ? `${me.place} / ${model.ranks.length}위` : "";
      rankBadge.classList.toggle("hidden", !compact || !me);
      ranks.classList.toggle("is-compact", compact);
      while (ranks.childElementCount > shown.length) ranks.lastElementChild?.remove();
      for (let i = 0; i < shown.length; i += 1) {
        const row = shown[i];
        let item = ranks.children[i] as HTMLLIElement | undefined;
        if (!item) {
          item = el("li", "rank-row") as HTMLLIElement;
          item.append(el("b"), el("i"), el("span"));
          ranks.append(item);
        }
        item.className = row.me ? "rank-row is-me" : "rank-row";
        const place = item.children[0] as HTMLElement;
        const dot = item.children[1] as HTMLElement;
        const name = item.children[2] as HTMLElement;
        if (place.textContent !== `${row.place}`) place.textContent = `${row.place}`;
        if (dot.style.background !== row.accent) dot.style.background = row.accent;
        if (name.textContent !== row.name) name.textContent = row.name;
      }
      finalLap.classList.toggle("hidden", !model.finalLap);
      lapBadge.classList.toggle("is-last-lap", model.lapBadgePulse);
      if (model.lapBannerSeq !== lastLapBannerSeq && model.lapBannerText.length > 0) {
        lastLapBannerSeq = model.lapBannerSeq;
        lapBanner.textContent = model.lapBannerText;
        lapBanner.dataset.kind = model.lapBannerKind;
        lapBanner.classList.remove("hidden", "is-second", "is-last", "is-mid", "is-play");
        lapBanner.classList.add(model.lapBannerKind === "last" ? "is-last" : model.lapBannerKind === "second" ? "is-second" : "is-mid");
        void lapBanner.offsetWidth;
        lapBanner.classList.add("is-play");
      } else if (model.lapBannerText.length === 0) {
        lapBanner.classList.add("hidden");
        lapBanner.classList.remove("is-play");
      }
      finishBanner.textContent = model.finishText;
      finishBanner.classList.toggle("hidden", model.finishText.length === 0);
      finishBanner.classList.toggle("is-record", model.recordFlash);
      startFlame.classList.toggle("hidden", !model.startFlame);
      skillPad.classList.toggle("hidden", !model.visible || model.hideDriveHud);
      rearBtn.classList.toggle("hidden", !model.visible || !model.rearCamEnabled);
      skillBtn.style.setProperty("--skill-theme", model.skillTheme);
      const cdRatio = model.skillCooldown > 0 ? Math.max(0, Math.min(1, model.skillRemain / model.skillCooldown)) : 0;
      skillBtn.style.setProperty("--skill-cd", String(cdRatio));
      skillBtn.classList.toggle("is-ready", model.skillReady);
      skillBtn.classList.toggle("is-cool", !model.skillReady);
      skillBtn.disabled = !model.skillReady;
      skillSub.textContent = model.skillReady ? "스킬" : `${Math.max(1, Math.ceil(model.skillRemain - 1e-4))}`;
      if (model.skillBurstSeq !== lastSkillBurst) {
        lastSkillBurst = model.skillBurstSeq;
        skillBtn.classList.remove("is-burst");
        skillBurst.classList.remove("is-on");
        void skillBtn.offsetWidth;
        skillBtn.classList.add("is-burst");
        skillBurst.classList.add("is-on");
      }
      leafOverlay.classList.toggle("hidden", !model.leafOverlay);
      root.classList.toggle("is-ult-leaf", model.ultActive && model.leafOverlay);
      const ultPctValue = Math.max(0, Math.min(100, Math.round(model.ultGauge)));
      if (ultPctValue !== lastUltShown) {
        lastUltShown = ultPctValue;
        const lit = Math.round((ultPctValue / 100) * ULT_SEGMENTS);
        for (let i = 0; i < ultSegs.length; i += 1) ultSegs[i].classList.toggle("is-on", i < lit);
        ultWingLabel.textContent = ultPctValue >= 100 ? "⚡ MAX" : `⚡ ${ultPctValue}%`;
        ultWing.classList.toggle("is-max", ultPctValue >= 100);
        dash.classList.toggle("is-ult-max", ultPctValue >= 100);
      }
      ultWing.classList.toggle("is-ready", model.ultReady);
      ultWing.classList.toggle("is-active", model.ultActive);
      ultFill.style.width = `${ultPctValue}%`;
      ultLabel.textContent = model.ultReady ? "⚡ 필살기 READY! [Z]" : "⚡ 필살기";
      ultGaugePct.textContent = model.ultReady ? "READY" : `${ultPctValue}%`;
      ultWrap.classList.toggle("is-ready", model.ultReady);
      ultWrap.classList.toggle("is-active", model.ultActive);
      if (model.ultGuardFlashSeq !== lastUltGuardFlashSeq) {
        lastUltGuardFlashSeq = model.ultGuardFlashSeq;
        ultWrap.classList.remove("is-guard-flash");
        void ultWrap.offsetWidth;
        ultWrap.classList.add("is-guard-flash");
      }
      ultWrap.classList.toggle("hidden", model.hideDriveHud);
      ultBtn.style.setProperty("--ult-cd", String(ultPctValue / 100));
      ultPct.textContent = `${ultPctValue}%`;
      ultBtn.classList.toggle("is-ready", model.ultReady);
      ultBtn.disabled = !model.ultReady;
      if (model.ultChargeSeq !== lastUltChargeSeq && model.ultChargeText.length > 0) {
        lastUltChargeSeq = model.ultChargeSeq;
        ultPop.textContent = model.ultChargeText;
        ultPop.classList.remove("hidden", "is-pop");
        void ultPop.offsetWidth;
        ultPop.classList.add("is-pop");
      } else if (model.ultChargeText.length === 0) {
        ultPop.classList.add("hidden");
        ultPop.classList.remove("is-pop");
      }
      ultBanner.textContent = model.ultBanner;
      ultBanner.classList.toggle("hidden", model.ultBanner.length === 0);
      ultSpeedlines.classList.toggle("hidden", !model.ultSpeedlines);
      const aura = model.visible ? Math.max(0, Math.min(1, model.ultAura)) : 0;
      ultAura.classList.toggle("hidden", aura <= 0.01);
      bgmBtn.textContent = model.bgmMuted ? "🔇" : "🔊";
      bgmBtn.setAttribute("aria-label", model.bgmMuted ? "소리 켜기" : "소리 끄기");
      ultAura.style.opacity = String(aura);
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
      const roadStroke = extras?.trackId === "mine" ? "rgba(180, 245, 255, 0.95)" : extras?.trackId === "forest" ? "rgba(255, 214, 150, 0.95)" : extras?.trackId === "village" ? "rgba(226, 232, 240, 0.95)" : extras?.trackId === "tutorial" ? "rgba(210, 255, 190, 0.95)" : "rgba(255,255,255,0.92)";
      strokeLayer(1, roadStroke, 2.4, []);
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
        ctx.fillStyle = "rgba(16, 48, 56, 0.72)";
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
        ctx.fillText("P", hx, hy);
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
      const kartPins = pins.filter((pin) => pin.kind === "ghost" || pin.kind === "me");
      const otherPins = pins.filter((pin) => pin.kind !== "ghost" && pin.kind !== "me");
      for (const pin of [...kartPins.filter((item) => item.kind !== "me"), ...otherPins, ...kartPins.filter((item) => item.kind === "me")]) {
        const [x, y] = project(pin.x, pin.z);
        if (pin.kind === "hub") continue;
        ctx.beginPath();
        ctx.fillStyle = pin.kind === "me" ? "#ff8a1e" : pin.kind === "pit" ? "#49c07a" : pin.kind === "pit-used" ? "#9aa4ae" : (pin.color ?? "#7ecbff");
        if (pin.kind === "me") {
          const yaw = pin.yaw ?? 0;
          const fx = Math.sin(yaw);
          const fz = Math.cos(yaw);
          ctx.moveTo(x + fx * 7.2, y + fz * 7.2);
          ctx.lineTo(x - fx * 4.8 - fz * 4.8, y - fz * 4.8 + fx * 4.8);
          ctx.lineTo(x - fx * 4.8 + fz * 4.8, y - fz * 4.8 - fx * 4.8);
          ctx.closePath();
        } else {
          ctx.arc(x, y, pin.kind === "pit" || pin.kind === "pit-used" ? 5 : 3.5, 0, Math.PI * 2);
        }
        ctx.fill();
        if (pin.kind === "me") {
          ctx.beginPath();
          ctx.arc(x, y, 8.2, 0, Math.PI * 2);
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (pin.kind === "pit" || pin.kind === "pit-used") {
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        const label = pin.kind === "pit" || pin.kind === "pit-used" ? "P" : pin.label;
        if (label) {
          ctx.fillStyle = "#fff";
          ctx.font = "700 10px Nunito, Arial";
          const labelW = ctx.measureText(label).width;
          const lx = Math.max(2, Math.min(map.width - labelW - 2, x + 6));
          const ly = Math.max(10, Math.min(map.height - 2, y - 6));
          ctx.fillText(label, lx, ly);
        }
      }
    },
  };
}
