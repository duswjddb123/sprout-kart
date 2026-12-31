import { el } from "./dom";
import type { TireTone } from "../game/physics";
import { HUD_TEXT_HZ, RACE_TOTAL_RACERS } from "../config/constants";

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
  bearIceFlash: number;
  hamsterMeteorFlash: number;
  reverseText: string;
  reverseVignette: boolean;
  stormStunText: string;
  rearView: boolean;
  rearCamEnabled: boolean;
  bgmMuted: boolean;
  incomingWarn: boolean;
  incomingWarnRatio: number;
  incomingWarnIcon: string;
  incomingWarnHot: boolean;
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
  hitVignette: HTMLElement;
  pulseHitVignette: () => void;
  skillPad: HTMLElement;
  dash: HTMLElement;
}

export function createHud(handlers: { onLobby: () => void; onRestart: () => void; onSkill: () => void; onUltimate: () => void; onBgmToggle: () => void }): HudController {
  const root = el("div", "hud");
  const left = el("div", "hud-left");
  const roulette = el("div", "item-roulette hidden");
  roulette.dataset.testid = "item-roulette";
  const rouletteIcon = el("strong");
  roulette.append(rouletteIcon);
  const rankBadge = el("div", "rank-place-badge hidden");
  rankBadge.dataset.testid = "rank-place-badge";
  const rankPlace = el("b", "rank-place-num", "1");
  const rankTotal = el("span", "rank-place-total", `/ ${RACE_TOTAL_RACERS}위`);
  rankBadge.append(rankPlace, rankTotal);
  let lastRankPlace = 0;
  const damage = el("div", "damage-badge hidden");
  damage.dataset.testid = "hud-damage";
  left.append(roulette, rankBadge);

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
  const ultPopSlot = el("span", "ult-charge-slot");
  const ultPop = el("span", "ult-charge-pop hidden");
  ultPopSlot.append(ultPop);
  ultWrap.append(ultLabel, ultBar, ultGaugePct, ultPopSlot);
  let lastUltChargeSeq = 0;
  let lastUltGuardFlashSeq = 0;
  const ultBanner = el("div", "ult-banner hidden");
  ultBanner.dataset.testid = "ult-banner";
  const ultSpeedlines = el("div", "ult-speedlines-overlay hidden");
  ultSpeedlines.dataset.testid = "ult-speedlines";
  const ultAura = el("div", "ult-edge-aura hidden");
  ultAura.dataset.testid = "ult-edge-aura";
  const hitVignette = el("div", "hit-edge-vignette");
  hitVignette.dataset.testid = "hit-edge-vignette";
  let hitPulseFlip = false;
  const clearHitVignette = (): void => {
    hitVignette.classList.remove("is-pulse-a", "is-pulse-b");
  };
  const pulseHitVignette = (): void => {
    hitPulseFlip = !hitPulseFlip;
    hitVignette.classList.remove(hitPulseFlip ? "is-pulse-b" : "is-pulse-a");
    hitVignette.classList.add(hitPulseFlip ? "is-pulse-a" : "is-pulse-b");
  };
  hitVignette.addEventListener("animationend", clearHitVignette);
  const bearIceFlash = el("div", "bear-ice-flash hidden");
  bearIceFlash.dataset.testid = "bear-ice-flash";
  const hamsterMeteorFlash = el("div", "hamster-meteor-flash hidden");
  hamsterMeteorFlash.dataset.testid = "hamster-meteor-flash";
  const dash = el("div", "race-dash");
  dash.dataset.testid = "race-dash";
  const speed = el("div", "speed-badge");
  const speedNum = el("strong");
  speedNum.dataset.testid = "hud-speed";
  speed.append(speedNum, el("small", undefined, "km/h"));
  const gauge = el("div", "dash-gauge");
  const gaugeFill = el("i");
  gauge.append(gaugeFill);
  const cloverDots = el("div", "clover-dots");
  cloverDots.dataset.testid = "hud-clover";
  const dots = Array.from({ length: 7 }, () => el("i"));
  cloverDots.append(...dots);
  const tire = el("div", "tire-badge");
  tire.dataset.testid = "hud-tire";
  const tireLabel = el("span", "tire-label");
  const tireBar = el("span", "tire-bar");
  const tireFill = el("i");
  tireBar.append(tireFill);
  const tireHint = el("span", "tire-hint hidden", "피트 교체 추천!");
  tire.append(tireLabel, tireBar, tireHint);
  const speedTag = el("span", "speed-tag hidden");
  const dashSpeedRow = el("div", "dash-row dash-row-speed");
  dashSpeedRow.append(speed, speedTag);
  const dashUltRow = el("div", "dash-row dash-row-ult");
  dashUltRow.append(ultWrap);
  const dashStatusLine = el("div", "dash-status-line");
  dashStatusLine.append(cloverDots, tire);
  const dashStatusRow = el("div", "dash-row dash-row-status");
  dashStatusRow.append(gauge, dashStatusLine);
  dash.append(dashSpeedRow, dashUltRow, dashStatusRow);
  let lastTire = 100;
  let tireFlashUntil = 0;
  let lastSpeedShown = "";
  let lastIceFlash = -1;
  let lastMeteorFlash = -1;
  let lastTireText = "";
  let lastTireTone: TireTone | "" = "";
  let lastSpeedTone = "";
  let lastBoosting = false;
  let lastHot = false;
  let lastGaugePct = -1;
  let lastGaugeKind = "";
  let lastCloverShown = -1;
  let lastCloverGoal = -1;

  const toast = el("div", "toast hidden");
  toast.dataset.testid = "hud-toast";
  const speedDelta = el("div", "speed-delta hidden");
  speedDelta.dataset.testid = "hud-speed-delta";
  speedDelta.dataset.role = "slim-speed-delta";
  let lastSpeedDeltaSeq = 0;
  const skillHit = el("div", "skill-hit hidden");
  skillHit.dataset.testid = "hud-skill-hit";
  const alertStack = el("div", "hud-alert-stack");
  alertStack.dataset.testid = "hud-alert-stack";
  alertStack.append(skillHit, speedDelta, toast);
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
  const cloverBadge = el("div", "clover-badge");
  cloverBadge.dataset.testid = "hud-clover-badge";
  let lastCloverBadgeText = "";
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
  tools.dataset.testid = "hud-tools";
  const status = el("div", "hud-status");
  status.append(lapBadge, time, cloverBadge, delta);
  right.append(map, status);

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
  const roseVignette = el("div", "rose-vignette hidden");
  const reverseBadge = el("div", "meteor-reverse-badge hidden");
  reverseBadge.dataset.testid = "meteor-reverse-badge";
  const reverseVignette = el("div", "meteor-reverse-vignette hidden");
  reverseVignette.dataset.testid = "meteor-reverse-vignette";
  let lastReverseText = "";
  const stormStunBadge = el("div", "storm-stun-badge hidden");
  stormStunBadge.dataset.testid = "storm-stun-badge";
  let lastStormStunText = "";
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
  const incomingWarn = el("div", "incoming-warn hidden");
  incomingWarn.dataset.testid = "incoming-warn";
  incomingWarn.setAttribute("aria-hidden", "true");
  const incomingBurst = el("i", "incoming-warn-burst");
  const incomingIcon = el("strong", "incoming-warn-icon", "❄");
  const incomingCopy = el("div", "incoming-warn-copy");
  incomingCopy.append(el("b", undefined, "공격 접근!"), el("span", "incoming-warn-sub", "방어막으로 막기"));
  const incomingBar = el("span", "incoming-warn-bar");
  const incomingFill = el("i");
  incomingBar.append(incomingFill);
  incomingWarn.append(incomingBurst, incomingIcon, incomingCopy, incomingBar);
  const leafOverlay = el("div", "leaf-overlay hidden");
  leafOverlay.dataset.testid = "leaf-overlay";
  for (let i = 0; i < 6; i += 1) leafOverlay.append(el("i", `leaf leaf-${i}`));
  let lastSkillBurst = 0;
  let lastSpeedTextAt = 0;
  let lastTimeText = "";
  let lastLapText = "";
  let lastDamageText = "";
  let lastTechText = "";
  let lastToastText = "";
  let lastDeltaText = "";
  let lastCountdownText = "";
  let lastCastText = "";
  let lastPitBuffText = "";
  let lastPitBuffTime = "";
  let pitBuffHideTimer = 0;
  const textGap = 1000 / HUD_TEXT_HZ;

  alertStack.replaceChildren(skillHit, reverseBadge, stormStunBadge, damage, speedDelta, toast, tech, pitBuff, cast, pitBanner);
  root.append(
    left,
    dash,
    alertStack,
    tools,
    right,
    lights,
    countdown,
    wrongWay,
    lobbyConfirm,
    incomingWarn,
    veil,
    roseVignette,
    reverseVignette,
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
    bearIceFlash,
    hamsterMeteorFlash,
    leafOverlay,
  );

  const written = new Map<string, string | number | boolean>();
  const changed = (key: string, value: string | number | boolean): boolean => {
    if (written.get(key) === value) return false;
    written.set(key, value);
    return true;
  };
  const alerts = [skillHit, reverseBadge, stormStunBadge, damage, speedDelta, toast, tech, pitBuff, cast, pitBanner];
  const HUD_ALERT_MAX = 2;

  return {
    root,
    rearCamHeld: () => rearPointers.size > 0,
    releaseRear: releaseRearHold,
    ultAura,
    hitVignette,
    pulseHitVignette,
    skillPad,
    dash,
    update(model) {
      const flash = model.visible ? Math.max(0, Math.min(0.35, model.bearIceFlash)) : 0;
      bearIceFlash.classList.toggle("hidden", flash <= 0.001);
      const flashQ = Math.round(flash * 100);
      if (flashQ !== lastIceFlash) {
        lastIceFlash = flashQ;
        bearIceFlash.style.opacity = String(flashQ / 100);
      }
      const meteorFlash = model.visible ? Math.max(0, Math.min(1, model.hamsterMeteorFlash)) : 0;
      hamsterMeteorFlash.classList.toggle("hidden", meteorFlash <= 0.001);
      const meteorQ = Math.round(meteorFlash * 100);
      if (meteorQ !== lastMeteorFlash) {
        lastMeteorFlash = meteorQ;
        hamsterMeteorFlash.style.opacity = String(meteorQ / 100);
      }
      const raceHud = model.visible && !model.hideDriveHud;
      if (!raceHud && hitVignette.classList.length > 1) clearHitVignette();
      root.classList.toggle("hidden", !model.visible);
      root.classList.toggle("is-race-hud", raceHud);
      if (!model.visible) closeLobbyConfirm();
      root.classList.toggle("is-pit-service", model.hideDriveHud);
      restart.classList.toggle("hidden", model.online);
      dash.classList.toggle("hidden", model.hideDriveHud);
      ultWrap.classList.toggle("hidden", model.hideDriveHud);
      skillPad.classList.toggle("hidden", !raceHud);
      cloverBadge.classList.toggle("hidden", !raceHud);
      rearBtn.classList.toggle("hidden", !model.visible || !model.rearCamEnabled);
      rearViewBadge.classList.toggle("hidden", !model.rearView);
      if (!model.rearCamEnabled) releaseRearHold();
      const nowMs = performance.now();
      if (model.speedText !== lastSpeedShown && (nowMs - lastSpeedTextAt >= textGap || Math.abs(Number(model.speedText) - Number(lastSpeedShown)) >= 4)) {
        lastSpeedShown = model.speedText;
        lastSpeedTextAt = nowMs;
        speedNum.textContent = model.speedText;
      }
      if (model.boosting !== lastBoosting) {
        lastBoosting = model.boosting;
        speed.classList.toggle("is-boost", model.boosting);
      }
      if (model.hot !== lastHot) {
        lastHot = model.hot;
        speed.classList.toggle("is-hot", model.hot);
      }
      if (model.speedTone !== lastSpeedTone) {
        lastSpeedTone = model.speedTone;
        speed.classList.toggle("is-fast", model.speedTone === "fast");
        speed.classList.toggle("is-slow", model.speedTone === "slow" || model.speedTone === "min");
      }
      if (speedTag.textContent !== model.speedTag) speedTag.textContent = model.speedTag;
      if (speedTag.dataset.kind !== model.speedTone) speedTag.dataset.kind = model.speedTone;
      speedTag.classList.toggle("hidden", model.speedTag.length === 0);
      const gaugePct = Math.round(Math.max(0, Math.min(1, model.boosting ? model.boostGauge : model.driftGauge)) * 100);
      const gaugeKind = model.boosting ? "boost" : "drift";
      if (gaugePct !== lastGaugePct) {
        lastGaugePct = gaugePct;
        gaugeFill.style.width = `${gaugePct}%`;
      }
      if (gaugeKind !== lastGaugeKind) {
        lastGaugeKind = gaugeKind;
        gauge.dataset.kind = gaugeKind;
      }
      const cloverGoal = Math.max(1, Math.min(dots.length, model.cloverGoal || dots.length));
      if (model.clovers !== lastCloverShown || cloverGoal !== lastCloverGoal) {
        lastCloverShown = model.clovers;
        lastCloverGoal = cloverGoal;
        dots.forEach((dot, index) => {
          dot.classList.toggle("hidden", index >= cloverGoal);
          dot.classList.toggle("is-on", index < model.clovers);
        });
      }
      const cloverBadgeText = `★ ${model.cloverText || `클로버 ${model.clovers}/${cloverGoal}`}`;
      if (cloverBadgeText !== lastCloverBadgeText) {
        lastCloverBadgeText = cloverBadgeText;
        cloverBadge.textContent = cloverBadgeText;
      }
      if (model.tireText !== lastTireText) {
        lastTireText = model.tireText;
        tireLabel.textContent = model.tireText;
      }
      if (model.tireTone !== lastTireTone) {
        lastTireTone = model.tireTone;
        tire.dataset.tone = model.tireTone;
      }
      const tireWidth = `${Math.max(0, Math.min(100, model.tireRatio))}%`;
      if (tireFill.style.width !== tireWidth) tireFill.style.width = tireWidth;
      if (model.tireRatio < lastTire - 0.4) {
        const heavy = model.tireFlashHeavy || lastTire - model.tireRatio >= 9;
        tireFlashUntil = performance.now() + (heavy ? 460 : 280);
        tire.classList.toggle("is-hit-heavy", heavy);
      }
      lastTire = model.tireRatio;
      const flashing = performance.now() < tireFlashUntil;
      tire.classList.toggle("is-hit", flashing);
      if (!flashing) tire.classList.remove("is-hit-heavy");
      tire.classList.toggle("is-warn", model.tireRatio <= 35);
      tire.classList.toggle("is-wear", model.tireWearPulse);
      if (tireHint.textContent !== model.tireHintText) tireHint.textContent = model.tireHintText;
      tireHint.classList.toggle("hidden", !model.tireHint);
      if (model.damageText !== lastDamageText) {
        lastDamageText = model.damageText;
        damage.textContent = model.damageText;
      }
      damage.classList.toggle("hidden", model.damageText.length === 0);
      if (model.techText !== lastTechText) {
        lastTechText = model.techText;
        tech.textContent = model.techText;
      }
      if (tech.dataset.tone !== model.techTone) tech.dataset.tone = model.techTone;
      tech.classList.toggle("hidden", model.techText.length === 0);
      if (model.lapText !== lastLapText) {
        lastLapText = model.lapText;
        lap.textContent = model.lapText;
      }
      if (model.timeText !== lastTimeText && (nowMs - lastSpeedTextAt >= textGap || model.timeText.slice(-1) !== lastTimeText.slice(-1))) {
        lastTimeText = model.timeText;
        time.textContent = model.timeText;
      }
      if (model.deltaText !== lastDeltaText) {
        lastDeltaText = model.deltaText;
        delta.textContent = model.deltaText;
      }
      if (delta.dataset.tone !== model.deltaTone) delta.dataset.tone = model.deltaTone;
      delta.classList.toggle("hidden", model.deltaText.length === 0);
      if (model.toast !== lastToastText) {
        lastToastText = model.toast;
        toast.textContent = model.toast;
      }
      root.classList.toggle("is-countdown", model.countdown.length > 0);
      const rewardSheet = root.parentElement?.querySelector<HTMLElement>(".item-sheet");
      const rewardOpen = Boolean(rewardSheet && !rewardSheet.classList.contains("hidden"));
      const rewardToast = rewardOpen && model.toast.includes("보상 2장 중 1장을 고르세요");
      toast.classList.toggle("hidden", model.toast.length === 0 || rewardToast);
      root.classList.toggle("is-reward-open", rewardOpen);
      if (rewardOpen && rewardSheet) {
        const rootTop = root.getBoundingClientRect().top;
        const sheetBottom = rewardSheet.getBoundingClientRect().bottom;
        const alertTop = Math.max(0, Math.round(sheetBottom - rootTop + 12));
        if (changed("alertTop", alertTop)) root.style.setProperty("--hud-alert-top", `${alertTop}px`);
      } else if (changed("alertTop", -1)) {
        root.style.removeProperty("--hud-alert-top");
      }
      if (model.speedDeltaText.length > 0 && (model.speedDeltaSeq !== lastSpeedDeltaSeq || speedDelta.textContent !== model.speedDeltaText)) {
        lastSpeedDeltaSeq = model.speedDeltaSeq;
        speedDelta.textContent = model.speedDeltaText;
        speedDelta.dataset.kind = model.speedDeltaKind;
        speedDelta.classList.remove("hidden", "is-pop");
        void speedDelta.offsetWidth;
        speedDelta.classList.add("is-pop");
      } else if (model.speedDeltaText.length === 0 && speedDelta.textContent !== "") {
        speedDelta.classList.add("hidden");
        speedDelta.classList.remove("is-pop");
        speedDelta.textContent = "";
      }
      if (model.skillHitText.length > 0 && (model.skillHitSeq !== lastSkillHitSeq || skillHit.textContent !== model.skillHitText)) {
        lastSkillHitSeq = model.skillHitSeq;
        skillHit.textContent = model.skillHitText;
        skillHit.classList.remove("hidden", "is-pop");
        skillHit.classList.toggle("is-guard", model.skillHitText.includes("방어 성공") || model.skillHitText.includes("GUARD"));
        void skillHit.offsetWidth;
        skillHit.classList.add("is-pop");
      } else if (model.skillHitText.length === 0 && skillHit.textContent !== "") {
        skillHit.classList.add("hidden");
        skillHit.classList.remove("is-pop", "is-guard");
        skillHit.textContent = "";
      }
      pitBanner.classList.toggle("hidden", !model.pitBanner);
      const buffOn = model.pitBuffText.length > 0;
      if (model.pitBuffText !== lastPitBuffText) {
        lastPitBuffText = model.pitBuffText;
        pitBuffLabel.textContent = model.pitBuffText;
      }
      const pitBuffTimeText = buffOn ? `${model.pitBuffRemain.toFixed(1)}s` : "";
      if (pitBuffTimeText !== lastPitBuffTime) {
        lastPitBuffTime = pitBuffTimeText;
        pitBuffTime.textContent = pitBuffTimeText;
      }
      const pitBuffPct = Math.round(Math.max(0, Math.min(1, model.pitBuffRatio)) * 100);
      if (changed("pitBuff", pitBuffPct)) pitBuffFill.style.width = `${pitBuffPct}%`;
      if (buffOn) {
        if (pitBuffHideTimer) {
          window.clearTimeout(pitBuffHideTimer);
          pitBuffHideTimer = 0;
        }
        pitBuff.classList.remove("hidden", "is-out");
      } else if (!pitBuff.classList.contains("is-out") && !pitBuff.classList.contains("hidden")) {
        pitBuff.classList.add("is-out");
        pitBuffHideTimer = window.setTimeout(() => {
          pitBuffHideTimer = 0;
          if (pitBuff.classList.contains("is-out")) pitBuff.classList.add("hidden");
        }, 280);
      }
      if (model.countdown !== lastCountdownText) {
        lastCountdownText = model.countdown;
        countdown.textContent = model.countdown;
        countdown.classList.toggle("hidden", model.countdown.length === 0);
        countdown.classList.toggle("is-go", model.countdown === "GO!");
      }
      lights.classList.toggle("hidden", model.countdown.length === 0);
      const litCount = model.countdown === "GO!" ? lamps.length : model.lights;
      if (changed("lights", litCount)) lamps.forEach((lamp, index) => lamp.classList.toggle("is-on", litCount > index));
      lights.classList.toggle("is-go", model.countdown === "GO!");
      wrongWay.classList.toggle("hidden", !model.wrongWay);
      if (model.castText !== lastCastText) {
        lastCastText = model.castText;
        cast.textContent = model.castText;
        cast.classList.toggle("hidden", model.castText.length === 0);
      }
      const warpOpacity = model.warpHide ? "0" : "1";
      if (changed("warp", warpOpacity)) {
        map.style.opacity = warpOpacity;
        lapBadge.style.opacity = warpOpacity;
        time.style.opacity = warpOpacity;
      }
      const blackout = Math.round(Math.max(0, Math.min(1, model.blackout)) * 100);
      if (changed("blackout", blackout)) veil.style.opacity = String(blackout / 100);
      roulette.classList.toggle("hidden", !model.roulette);
      roulette.classList.toggle("is-lock", model.rouletteLock);
      if (changed("rouletteIcon", model.rouletteIcon)) rouletteIcon.textContent = model.rouletteIcon;
      roseVignette.classList.toggle("hidden", !model.roseVignette);
      const reverseOn = model.visible && !model.hideDriveHud && model.reverseText.length > 0;
      if (model.reverseText !== lastReverseText) {
        lastReverseText = model.reverseText;
        reverseBadge.textContent = model.reverseText;
      }
      reverseBadge.classList.toggle("hidden", !reverseOn);
      reverseVignette.classList.toggle("hidden", !(model.visible && !model.hideDriveHud && model.reverseVignette));
      const stormStunOn = model.visible && !model.hideDriveHud && model.stormStunText.length > 0;
      if (model.stormStunText !== lastStormStunText) {
        lastStormStunText = model.stormStunText;
        stormStunBadge.textContent = model.stormStunText;
      }
      stormStunBadge.classList.toggle("hidden", !stormStunOn);
      const warnOn = model.visible && !model.hideDriveHud && model.incomingWarn;
      incomingWarn.classList.toggle("hidden", !warnOn);
      incomingWarn.classList.toggle("is-hot", warnOn && model.incomingWarnHot);
      if (warnOn) {
        if (incomingIcon.textContent !== model.incomingWarnIcon) incomingIcon.textContent = model.incomingWarnIcon;
        incomingFill.style.transform = `scaleX(${Math.max(0, Math.min(1, model.incomingWarnRatio)).toFixed(3)})`;
      }
      let alertShown = 0;
      for (const alert of alerts) {
        const shown = !alert.classList.contains("hidden");
        const overflow = shown && alertShown >= HUD_ALERT_MAX;
        alert.classList.toggle("is-stack-overflow", overflow);
        if (shown && !overflow) alertShown += 1;
      }
      splash.classList.toggle("hidden", !model.splash);
      awakenGlow.classList.toggle("hidden", !model.awakenGlow);
      const me = model.ranks.find((row) => row.me);
      const showRank = (Boolean(me) || lastRankPlace > 0) && raceHud;
      rankBadge.classList.toggle("hidden", !showRank);
      if (me && showRank) {
        if (rankPlace.textContent !== `${me.place}`) rankPlace.textContent = `${me.place}`;
        const totalText = `/ ${model.ranks.length}위`;
        if (rankTotal.textContent !== totalText) rankTotal.textContent = totalText;
        rankBadge.classList.toggle("is-p1", me.place === 1);
        rankBadge.classList.toggle("is-p2", me.place === 2);
        rankBadge.classList.toggle("is-p3", me.place === 3);
        rankBadge.classList.toggle("is-pack", me.place >= 4);
        if (lastRankPlace > 0 && lastRankPlace !== me.place) {
          rankBadge.classList.remove("is-pop");
          void rankBadge.offsetWidth;
          rankBadge.classList.add("is-pop");
        }
        lastRankPlace = me.place;
      } else if (!raceHud) {
        lastRankPlace = 0;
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
      if (changed("finishBanner", model.finishText)) finishBanner.textContent = model.finishText;
      finishBanner.classList.toggle("hidden", model.finishText.length === 0);
      finishBanner.classList.toggle("is-record", model.recordFlash);
      startFlame.classList.toggle("hidden", !model.startFlame);
      skillPad.classList.toggle("hidden", !raceHud);
      rearBtn.classList.toggle("hidden", !model.visible || !model.rearCamEnabled);
      if (changed("skillTheme", model.skillTheme)) skillBtn.style.setProperty("--skill-theme", model.skillTheme);
      const cdRatio = model.skillCooldown > 0 ? Math.round(Math.max(0, Math.min(1, model.skillRemain / model.skillCooldown)) * 100) : 0;
      if (changed("skillCd", cdRatio)) skillBtn.style.setProperty("--skill-cd", String(cdRatio / 100));
      skillBtn.classList.toggle("is-ready", model.skillReady);
      skillBtn.classList.toggle("is-cool", !model.skillReady);
      if (changed("skillReady", model.skillReady)) skillBtn.disabled = !model.skillReady;
      const skillSubText = model.skillReady ? "스킬" : `${Math.max(1, Math.ceil(model.skillRemain - 1e-4))}`;
      if (changed("skillSub", skillSubText)) skillSub.textContent = skillSubText;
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
      const ultWidth = `${ultPctValue}%`;
      if (ultFill.style.width !== ultWidth) ultFill.style.width = ultWidth;
      const ultLabelText = model.ultReady ? "⚡ 필살기 READY! [Z]" : "⚡ 필살기";
      if (ultLabel.textContent !== ultLabelText) ultLabel.textContent = ultLabelText;
      const ultPctText = model.ultReady ? "READY" : `${ultPctValue}%`;
      if (ultGaugePct.textContent !== ultPctText) ultGaugePct.textContent = ultPctText;
      ultWrap.classList.toggle("is-ready", model.ultReady);
      ultWrap.classList.toggle("is-active", model.ultActive);
      if (model.ultGuardFlashSeq !== lastUltGuardFlashSeq) {
        lastUltGuardFlashSeq = model.ultGuardFlashSeq;
        ultWrap.classList.remove("is-guard-flash");
        void ultWrap.offsetWidth;
        ultWrap.classList.add("is-guard-flash");
      }
      ultWrap.classList.toggle("hidden", model.hideDriveHud);
      if (changed("ultPct", ultPctValue)) {
        ultBtn.style.setProperty("--ult-cd", String(ultPctValue / 100));
        ultPct.textContent = `${ultPctValue}%`;
      }
      ultBtn.classList.toggle("is-ready", model.ultReady);
      if (changed("ultReady", model.ultReady)) ultBtn.disabled = !model.ultReady;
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
      if (changed("ultBanner", model.ultBanner)) ultBanner.textContent = model.ultBanner;
      ultBanner.classList.toggle("hidden", model.ultBanner.length === 0);
      root.classList.toggle("is-ult-banner", model.ultBanner.length > 0);
      ultSpeedlines.classList.toggle("hidden", !model.ultSpeedlines);
      const aura = model.visible ? Math.max(0, Math.min(1, model.ultAura)) : 0;
      ultAura.classList.toggle("hidden", aura <= 0.01);
      if (changed("bgm", model.bgmMuted)) {
        bgmBtn.textContent = model.bgmMuted ? "🔇" : "🔊";
        bgmBtn.setAttribute("aria-label", model.bgmMuted ? "소리 켜기" : "소리 끄기");
      }
      const auraQ = Math.round(aura * 100);
      if (changed("aura", auraQ)) ultAura.style.opacity = String(auraQ / 100);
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
      const roadStroke = extras?.trackId === "mine" ? "rgba(180, 245, 255, 0.95)" : extras?.trackId === "forest" ? "rgba(255, 214, 150, 0.95)" : extras?.trackId === "village" || extras?.trackId === "tutorial" ? "rgba(226, 232, 240, 0.95)" : "rgba(255,255,255,0.92)";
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
