import type { CharacterId } from "../config/constants";
import type { DriveInput, KartBody } from "./physics";
import type { PickupField } from "./pickups";
import type { TrackRuntime } from "./tracks/trackData";
import { resolveTutorialZones, type TutorialZone } from "./tracks/tutorialLayout";
import type { TutorialGuideSystem } from "./tutorialGuides";
import type { TutorialHighlight, TutorialOverlay } from "../ui/tutorialOverlay";
import { playTutorialSfx } from "../ui/tutorialSfx";
import {
  TUTORIAL_CLOVER_LANE_COUNT,
  TUTORIAL_DRIFT_SOLO_HINT_SEC,
  TUTORIAL_HAZARD_RETRY_SEC,
  TUTORIAL_LAST_STEP,
  TUTORIAL_SHIELD_FIRE_DELAY_SEC,
  TUTORIAL_SHIELD_RETRY_SEC,
  TUTORIAL_SKILL_RESULT_SEC,
  TUTORIAL_STEPS,
  TUTORIAL_TIRE_PRACTICE_HEALTH,
  TUTORIAL_ULT_WATCH_SEC,
  nextTutorialStepId,
  skillResultCopy,
  stepMissionCard,
  tutorialStepById,
  ultResultCopy,
  type TutorialStepId,
} from "./tutorialSteps";

import { getCloverRewardThreshold } from "../config/constants";

export type TutorialLessonId = TutorialStepId | "done";
export type TutorialPhase = "intro" | "active" | "clear";

export interface TutorialControllerHost {
  track: TrackRuntime;
  guides: TutorialGuideSystem;
  pickups: PickupField;
  overlay: TutorialOverlay;
  player: () => KartBody;
  input: () => DriveInput;
  clovers: () => number;
  offerOpen: () => boolean;
  itemUsed: () => boolean;
  placeAt: (s: number) => void;
  resetControls: () => void;
  setHold: (on: boolean) => void;
  exitToLobby: () => void;
  characterId: () => CharacterId;
  wearTires: (health: number) => void;
  pitForkS: () => number;
  pitPassedS: () => number;
  pitMissed: () => boolean;
  inPitFlow: () => boolean;
  pitServiced: () => boolean;
  setCloverOfferOpen: (on: boolean) => void;
  showFinale: () => void;
  hideFinale: () => void;
  beginStartCountdown: () => void;
  clearStartCountdown: () => void;
  countdownLeft: () => number;
  startBoosted: () => boolean;
  startResolved: () => boolean;
  roseHit: () => boolean;
  wallHit: () => boolean;
  kartHit: () => boolean;
  resetItemProgress: () => void;
  showDrone?: (on: boolean) => void;
  fireDrone?: () => void;
  spawnDummies?: (behind?: boolean) => void;
  dummySkillHit?: () => boolean;
  hideDummies?: () => void;
  resetLapRun?: () => void;
  ultimateGauge?: () => number;
  fillUltimate?: () => void;
  readyCombat?: () => void;
  skillRemain?: () => number;
  ultActive?: () => boolean;
  kartCharging?: () => boolean;
  dummyAlive?: () => boolean;
  startHazardDrill?: () => void;
  hazardHit?: () => boolean;
  hazardPassed?: () => boolean;
  clearHazardDrill?: () => void;
  fireDummySkill?: () => boolean;
  refillShield?: () => void;
  shieldCharges?: () => number;
  shieldBlocked?: () => boolean;
  playerSkillHit?: () => boolean;
  incomingWarn?: () => boolean;
  resetCombatFlags?: () => void;
}

export interface TutorialLessonController {
  tick: (dt: number) => void;
  isHolding: () => boolean;
  lessonId: () => TutorialLessonId;
  onItemChosen: () => void;
  restart: () => void;
  dispose: () => void;
}

const HL_NONE: TutorialHighlight[] = [];
const HL_ACCEL: TutorialHighlight[] = ["accel"];
const HL_DRIFT: TutorialHighlight[] = ["steer", "drift"];
const HL_STEER: TutorialHighlight[] = ["steer"];
const HL_SKILL: TutorialHighlight[] = ["skill"];
const HL_ULT: TutorialHighlight[] = ["ult"];
const HL_SHIELD: TutorialHighlight[] = ["brake"];
const HL_REWARD: TutorialHighlight[] = ["reward"];
const HL_PIT: TutorialHighlight[] = ["pitTire", "pitSwap", "pitChar"];
const HL_FINALE: TutorialHighlight[] = ["finale"];

export function createTutorialController(host: TutorialControllerHost): TutorialLessonController {
  const zones = resolveTutorialZones(host.track.length);
  const zone = (id: string): TutorialZone => {
    const found = zones.find((item) => item.id === id);
    if (!found) throw new Error(`missing tutorial zone ${id}`);
    return found;
  };

  let lesson: TutorialLessonId = 1;
  let phase: TutorialPhase = "intro";
  let phaseAge = 0;
  let holding = false;
  let disposed = false;
  let lastPaint = "";
  let itemChosen = false;
  let retryWait = 0;
  let startArmed = false;
  let driftArmed = false;
  let driftSoloHold = 0;
  let driftSoloHint = false;
  let skillArmed = false;
  let skillWatch = 0;
  let ultArmed = false;
  let ultWatch = 0;
  let hazardRetry = 0;
  let hazardArmed = false;
  let shieldWait = 0;
  let shieldRetry = 0;
  let shieldHint = false;
  let shieldFired = false;
  let shieldWarnSeen = false;

  const kart = () => host.player();
  const gauge = (): number => host.ultimateGauge?.() ?? kart().ultimateGauge;

  const setHold = (on: boolean): void => {
    holding = on;
    host.setHold(on);
  };

  const hideDummy = (): void => {
    host.hideDummies?.();
  };

  const ensureDummy = (behind = false): void => {
    if (host.dummyAlive?.()) return;
    host.spawnDummies?.(behind);
  };

  const setGuides = (): void => {
    host.guides.setChevronVisible(lesson !== "done");
    host.guides.setAllZonesVisible(false);
    if (lesson === 2) host.guides.setDriftZone(0, true);
    if (lesson === 3) host.guides.setCheckpoint("checkpoint-2", true);
    if (lesson === 7) host.guides.setCheckpoint("checkpoint-pit", true);
  };

  const highlights = (): TutorialHighlight[] => {
    if (lesson === "done") return HL_FINALE;
    if (phase !== "active") return HL_NONE;
    if (lesson === 1) return HL_ACCEL;
    if (lesson === 2) return HL_DRIFT;
    if (lesson === 3 && host.offerOpen()) return HL_REWARD;
    if (lesson === 3 || lesson === 4) return HL_STEER;
    if (lesson === 5) return HL_SKILL;
    if (lesson === 6) return host.incomingWarn?.() || shieldHint ? HL_SHIELD : HL_STEER;
    if (lesson === 7) return host.inPitFlow() ? HL_PIT : HL_STEER;
    if (lesson === 8) return HL_ULT;
    return HL_NONE;
  };

  const progress = (): { value: number; label: string } => {
    if (lesson === 1) return { value: host.startBoosted() ? 1 : 0, label: host.startBoosted() ? "성공!" : "악셀 꾹!" };
    if (lesson === 2) return { value: kart().mode === "DRIFT_BOOST" ? 1 : 0, label: "부스터 1회" };
    if (lesson === 3) {
      const goal = getCloverRewardThreshold(host.characterId());
      return { value: Math.min(1, host.clovers() / Math.max(1, goal)), label: `클로버 ${host.clovers()}/${goal}` };
    }
    if (lesson === 4) return { value: hazardArmed ? 0.45 : 0.15, label: hazardRetry > 0 ? "다시 피하기" : "드럼 피하기" };
    if (lesson === 5) return { value: skillArmed ? 1 : 0.2, label: skillArmed ? "명중!" : "A 스킬 명중" };
    if (lesson === 6) return { value: host.shieldBlocked?.() ? 1 : host.incomingWarn?.() ? 0.6 : 0.2, label: `방어막 ${host.shieldCharges?.() ?? 2}/2` };
    if (lesson === 7) return { value: host.pitServiced() ? 1 : host.inPitFlow() ? 0.55 : 0, label: host.pitServiced() ? "정비 완료" : "피트 입장" };
    if (lesson === 8) return { value: ultArmed ? 1 : gauge() / 100, label: ultArmed ? "필살기!" : `게이지 ${Math.round(gauge())}%` };
    return { value: 1, label: "완료" };
  };

  const paint = (): void => {
    const step = lesson === "done" ? TUTORIAL_LAST_STEP : lesson;
    const def = tutorialStepById(step);
    const card = lesson === "done" ? { icon: "🏁", title: "튜토리얼 완료", action: "다른 캐릭터 또는 로비로!" } : stepMissionCard(lesson, host.characterId());
    const meter = progress();
    const warn = lesson === 2 && driftSoloHint
      ? (typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches
        ? "좌우로 스와이프도 같이 하세요!"
        : "A 또는 D도 같이 누르세요!")
      : lesson === 5
        ? "뿔황소 제외 모든 캐릭터는 전방 자동 타겟팅!"
        : lesson === 6 && shieldHint
          ? "경고가 뜰 때 방어막을 눌러보세요!"
          : lesson === 6
            ? "필살기 제외 적 스킬 방어! 본선에선 단 2회!"
            : lesson === 7
              ? "타이어 교체는 캐릭터당 1회! 다 쓰면 캐릭터 교체!"
              : lesson === 8
                ? "필살기는 상대 방어막을 뚫습니다!"
                : "";
    const model = {
      visible: true,
      stepLabel: lesson === "done" ? "완료" : `STEP ${lesson} / ${TUTORIAL_STEPS.length}`,
      title: card.title || def?.title || "",
      icon: card.icon,
      action: card.action,
      lines: [card.action],
      progress: meter.value,
      progressLabel: meter.label,
      hint: phase === "intro" ? "실습 시작" : "",
      showHint: phase === "intro" && lesson !== "done",
      warn,
      showSkip: lesson !== "done",
      showRetry: lesson !== "done",
      highlights: highlights(),
    };
    const stamp = `${model.stepLabel}|${model.title}|${model.action}|${model.progress}|${model.progressLabel}|${model.showHint}|${model.warn}|${model.highlights.join(",")}|${phase}|${hazardRetry}|${shieldHint}|${skillArmed}|${ultArmed}`;
    if (stamp === lastPaint) {
      host.overlay.update(model);
      return;
    }
    lastPaint = stamp;
    host.overlay.update(model);
  };

  const prepareStep = (next: TutorialStepId): void => {
    host.resetControls();
    host.clearStartCountdown();
    host.guides.setAllZonesVisible(false);
    host.hideFinale();
    retryWait = 0;
    startArmed = false;
    driftArmed = false;
    driftSoloHold = 0;
    driftSoloHint = false;
    skillArmed = false;
    skillWatch = 0;
    ultArmed = false;
    ultWatch = 0;
    hazardRetry = 0;
    hazardArmed = false;
    shieldWait = 0;
    shieldRetry = 0;
    shieldHint = false;
    shieldFired = false;
    shieldWarnSeen = false;
    host.clearHazardDrill?.();
    host.resetCombatFlags?.();
    if (next !== 5 && next !== 6 && next !== 8) hideDummy();
    if (next !== 3) host.pickups.reset();
    if (next === 1) {
      host.resetItemProgress();
      host.setCloverOfferOpen(false);
      host.placeAt(12);
    }
    if (next === 2) {
      host.setCloverOfferOpen(false);
      host.placeAt(Math.max(8, zone("drift-1").s0 - 24));
    }
    if (next === 3) {
      host.resetItemProgress();
      host.pickups.reset();
      host.setCloverOfferOpen(true);
      const items = zone("items");
      host.placeAt(Math.max(8, items.s0 - 10));
    }
    if (next === 4) {
      host.setCloverOfferOpen(false);
      host.placeAt(Math.max(8, zone("tactics").s0));
    }
    if (next === 5) {
      host.setCloverOfferOpen(false);
      host.placeAt(Math.max(8, zone("tactics").s0));
      host.readyCombat?.();
      host.spawnDummies?.(false);
    }
    if (next === 6) {
      host.setCloverOfferOpen(false);
      host.placeAt(Math.max(8, zone("tactics").s0 + 18));
      host.readyCombat?.();
      host.refillShield?.();
      host.spawnDummies?.(true);
    }
    if (next === 7) {
      host.setCloverOfferOpen(false);
      if (kart().tireHealth > 50) host.wearTires(TUTORIAL_TIRE_PRACTICE_HEALTH);
      host.placeAt(host.pitForkS());
    }
    if (next === 8) {
      host.setCloverOfferOpen(false);
      host.placeAt(Math.max(8, zone("tactics").s0));
      host.readyCombat?.();
      host.fillUltimate?.();
      host.spawnDummies?.(false);
    }
    setGuides();
  };

  const enterIntro = (next: TutorialStepId): void => {
    lesson = next;
    phase = "intro";
    phaseAge = 0;
    setHold(true);
    prepareStep(next);
    const def = tutorialStepById(next);
    host.overlay.showBanner(`STEP ${next} · ${def?.title ?? ""}`);
    playTutorialSfx("dialog");
    lastPaint = "";
    paint();
  };

  const enterActive = (): void => {
    phase = "active";
    phaseAge = 0;
    setHold(false);
    if (lesson === 1) {
      startArmed = true;
      host.beginStartCountdown();
    }
    if (lesson === 3) {
      host.pickups.spawnTutorialCloverLane(host.track, kart().s + 6, TUTORIAL_CLOVER_LANE_COUNT);
    }
    if (lesson === 4) {
      hazardArmed = true;
      host.startHazardDrill?.();
    }
    if (lesson === 5) {
      host.readyCombat?.();
      ensureDummy(false);
    }
    if (lesson === 6) {
      host.readyCombat?.();
      host.refillShield?.();
      host.resetCombatFlags?.();
      ensureDummy(true);
      shieldWait = TUTORIAL_SHIELD_FIRE_DELAY_SEC;
      shieldFired = false;
      shieldWarnSeen = false;
      shieldHint = false;
    }
    if (lesson === 7) {
      host.overlay.showResult("피트 터널!", "타이어 100% 완전 회복! · 탈출 부스트 버프 획득!");
    }
    if (lesson === 8) {
      host.readyCombat?.();
      host.fillUltimate?.();
      ensureDummy(false);
    }
    lastPaint = "";
    paint();
  };

  const enterClear = (): void => {
    phase = "clear";
    phaseAge = 0;
    setHold(true);
    host.clearHazardDrill?.();
    host.overlay.showNice();
    playTutorialSfx("step_clear");
    lastPaint = "";
    paint();
  };

  const finishAll = (): void => {
    lesson = "done";
    phase = "clear";
    phaseAge = 0;
    setHold(true);
    hideDummy();
    host.clearHazardDrill?.();
    host.guides.setChevronVisible(false);
    host.guides.setAllZonesVisible(false);
    host.showFinale();
    lastPaint = "";
    paint();
  };

  const goNext = (): void => {
    if (lesson === "done") {
      host.exitToLobby();
      return;
    }
    hideDummy();
    host.clearHazardDrill?.();
    if (lesson === 3) {
      host.setCloverOfferOpen(false);
      host.pickups.reset();
    }
    const next = nextTutorialStepId(lesson);
    if (next === "done") finishAll();
    else enterIntro(next);
  };

  const retryStep = (): void => {
    if (lesson === "done") return;
    itemChosen = false;
    enterIntro(lesson);
  };

  const skipStep = (): void => {
    if (lesson === "done") return;
    goNext();
  };

  const advanceIntro = (): void => {
    if (lesson === "done") {
      host.exitToLobby();
      return;
    }
    if (phase === "intro") enterActive();
  };

  const tickStep1 = (): void => {
    if (!startArmed) return;
    if (host.countdownLeft() > 0) return;
    if (host.startBoosted()) {
      enterClear();
      return;
    }
    if (host.startResolved()) {
      retryWait = 1.1;
      startArmed = false;
      setHold(true);
      host.placeAt(12);
      lastPaint = "";
    }
  };

  const tickStep2 = (dt: number): void => {
    const current = zone("drift-1");
    const body = kart();
    const drive = host.input();
    const soloDrift = Boolean(drive.drift) && !drive.left && !drive.right;
    if (soloDrift) driftSoloHold += dt;
    else {
      driftSoloHold = 0;
      if (driftSoloHint) {
        driftSoloHint = false;
        lastPaint = "";
      }
    }
    if (driftSoloHold >= TUTORIAL_DRIFT_SOLO_HINT_SEC && !driftSoloHint) {
      driftSoloHint = true;
      lastPaint = "";
    }
    if (body.mode === "DRIFT_BOOST") {
      enterClear();
      return;
    }
    if (body.s > current.s1 + 10) {
      host.resetControls();
      host.placeAt(Math.max(8, current.s0 - 24));
      driftArmed = false;
      driftSoloHold = 0;
      driftSoloHint = false;
      lastPaint = "";
    } else if (body.s >= current.s0 - 8) {
      driftArmed = true;
    }
    void driftArmed;
  };

  const tickStep3 = (): void => {
    if (host.offerOpen()) return;
    if (itemChosen || host.itemUsed()) {
      enterClear();
      return;
    }
    const goal = getCloverRewardThreshold(host.characterId());
    if (host.clovers() < goal && host.pickups.countActiveClovers() + host.clovers() < goal) {
      host.pickups.spawnTutorialCloverLane(host.track, kart().s + 6, TUTORIAL_CLOVER_LANE_COUNT);
    }
  };

  const tickStep4 = (dt: number): void => {
    if (hazardRetry > 0) {
      hazardRetry = Math.max(0, hazardRetry - dt);
      if (hazardRetry <= 0) {
        host.resetCombatFlags?.();
        host.startHazardDrill?.();
        lastPaint = "";
      }
      return;
    }
    if (host.hazardHit?.()) {
      hazardRetry = TUTORIAL_HAZARD_RETRY_SEC;
      host.overlay.showBanner("다시 피하기! 2초 뒤 드럼이 다시 굴러옵니다");
      lastPaint = "";
      return;
    }
    if (host.hazardPassed?.()) enterClear();
  };

  const tickStep5 = (dt: number): void => {
    ensureDummy(false);
    host.readyCombat?.();
    if (!skillArmed && host.dummySkillHit?.()) {
      skillArmed = true;
      skillWatch = TUTORIAL_SKILL_RESULT_SEC;
      const copy = skillResultCopy(host.characterId());
      host.overlay.showResult(copy.title, copy.detail);
      lastPaint = "";
    }
    if (!skillArmed) return;
    skillWatch = Math.max(0, skillWatch - dt);
    if (skillWatch <= 0) enterClear();
  };

  const fireShieldShot = (): void => {
    host.resetCombatFlags?.();
    host.refillShield?.();
    ensureDummy(true);
    host.readyCombat?.();
    shieldFired = host.fireDummySkill?.() === true;
    shieldWarnSeen = false;
    if (!shieldFired) shieldWait = 0.35;
  };

  const tickStep6 = (dt: number): void => {
    ensureDummy(true);
    host.readyCombat?.();
    if (host.shieldBlocked?.()) {
      enterClear();
      return;
    }
    if (shieldRetry > 0) {
      shieldRetry = Math.max(0, shieldRetry - dt);
      if (shieldRetry <= 0) {
        shieldHint = true;
        fireShieldShot();
        lastPaint = "";
      }
      return;
    }
    if (!shieldFired) {
      shieldWait = Math.max(0, shieldWait - dt);
      if (shieldWait <= 0) fireShieldShot();
      return;
    }
    if (host.incomingWarn?.()) shieldWarnSeen = true;
    const missed = host.playerSkillHit?.() === true;
    const resolved = shieldWarnSeen && !host.incomingWarn?.();
    const empty = (host.shieldCharges?.() ?? 2) <= 0 && resolved;
    if (missed || empty || (resolved && !host.shieldBlocked?.())) {
      shieldRetry = TUTORIAL_SHIELD_RETRY_SEC;
      shieldHint = true;
      shieldFired = false;
      lastPaint = "";
    }
  };

  const tickStep7 = (dt: number): void => {
    retryWait = Math.max(0, retryWait - dt);
    if (host.pitServiced()) {
      host.overlay.showResult("피트 정비 완료!", "타이어 100% 완전 회복! · 탈출 부스트 버프 획득!");
      enterClear();
      return;
    }
    if (host.inPitFlow() || retryWait > 0) return;
    if (host.pitMissed()) {
      retryWait = 1.1;
      host.resetControls();
      host.placeAt(host.pitForkS());
      lastPaint = "";
    }
  };

  const tickStep8 = (dt: number): void => {
    ensureDummy(false);
    if (gauge() < 100) host.fillUltimate?.();
    if (!ultArmed) {
      if (host.ultActive?.()) {
        ultArmed = true;
        ultWatch = TUTORIAL_ULT_WATCH_SEC;
        const copy = ultResultCopy(host.characterId());
        host.overlay.showResult(copy.title, copy.detail);
        lastPaint = "";
      }
      return;
    }
    ultWatch = Math.max(0, ultWatch - dt);
    if (ultWatch <= 0) enterClear();
  };

  const tickClear = (dt: number): void => {
    phaseAge += dt;
    if (phaseAge < 1.15) return;
    goNext();
  };

  const tickRetry = (dt: number): void => {
    if (retryWait <= 0) return;
    retryWait = Math.max(0, retryWait - dt);
    if (retryWait > 0 || lesson !== 1) return;
    enterActive();
  };

  host.overlay.onAdvance(advanceIntro);
  host.overlay.onSkip(skipStep);
  host.overlay.onRetry(retryStep);
  enterIntro(1);

  return {
    tick(dt) {
      if (disposed) return;
      if (lesson === "done") {
        paint();
        return;
      }
      tickRetry(dt);
      if (phase === "intro") {
        paint();
        return;
      }
      if (phase === "clear") {
        tickClear(dt);
        paint();
        return;
      }
      if (lesson === 1) tickStep1();
      else if (lesson === 2) tickStep2(dt);
      else if (lesson === 3) tickStep3();
      else if (lesson === 4) tickStep4(dt);
      else if (lesson === 5) tickStep5(dt);
      else if (lesson === 6) tickStep6(dt);
      else if (lesson === 7) tickStep7(dt);
      else if (lesson === 8) tickStep8(dt);
      paint();
    },
    isHolding: () => holding,
    lessonId: () => lesson,
    onItemChosen() {
      itemChosen = true;
    },
    restart() {
      itemChosen = false;
      lastPaint = "";
      hideDummy();
      host.clearHazardDrill?.();
      host.pickups.reset();
      host.setCloverOfferOpen(false);
      enterIntro(1);
    },
    dispose() {
      disposed = true;
      setHold(false);
      hideDummy();
      host.clearHazardDrill?.();
      host.pickups.reset();
      host.resetControls();
      host.overlay.onAdvance(null);
      host.overlay.onSkip(null);
      host.overlay.onRetry(null);
      host.overlay.hideAll();
    },
  };
}

export { TUTORIAL_STEPS };
