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
  TUTORIAL_GAUGE_PRACTICE_GAIN,
  TUTORIAL_LAST_STEP,
  TUTORIAL_SKILL_RESULT_SEC,
  TUTORIAL_STEPS,
  TUTORIAL_TIRE_FEEL_SEC,
  TUTORIAL_TIRE_PRACTICE_HEALTH,
  TUTORIAL_TRAIT_FEEL_SEC,
  TUTORIAL_ULT_WATCH_SEC,
  cloverRewardCatalogLines,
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
type Step3Sub = "rose" | "clover" | "catalog";
type Step7Sub = "trait" | "skill" | "ult";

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
  spawnDummies?: () => void;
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
const HL_BULL: TutorialHighlight[] = ["steer", "accel"];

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
  let step3: Step3Sub = "rose";
  let roseArmed = false;
  let catalogOpen = false;
  let feelLeft = 0;
  let retryWait = 0;
  let startArmed = false;
  let driftArmed = false;
  let driftSoloHold = 0;
  let driftSoloHint = false;
  let gaugeStart = 0;
  let gaugeFilled = false;
  let step7: Step7Sub = "trait";
  let traitFeel = TUTORIAL_TRAIT_FEEL_SEC;
  let skillArmed = false;
  let skillWatch = 0;
  let ultArmed = false;
  let ultWatch = 0;
  let crashArmed = false;
  let crashHint = false;

  const kart = () => host.player();
  const gauge = (): number => host.ultimateGauge?.() ?? kart().ultimateGauge;

  const setHold = (on: boolean): void => {
    holding = on;
    host.setHold(on);
  };

  const hideDummy = (): void => {
    host.hideDummies?.();
  };

  const ensureDummy = (): void => {
    if (host.dummyAlive?.()) return;
    host.spawnDummies?.();
  };

  const setGuides = (): void => {
    host.guides.setChevronVisible(lesson !== "done" && lesson !== 8);
    host.guides.setAllZonesVisible(false);
    if (lesson === 2) host.guides.setDriftZone(0, true);
    if (lesson === 3) host.guides.setCheckpoint("checkpoint-2", true);
    if (lesson === 5) host.guides.setCheckpoint("checkpoint-pit", true);
    if (lesson === 6) host.guides.setDriftZone(0, true);
  };

  const highlights = (): TutorialHighlight[] => {
    if (lesson === "done" || phase !== "active") return HL_NONE;
    if (lesson === 1) return HL_ACCEL;
    if (lesson === 2 || lesson === 6) return HL_DRIFT;
    if (lesson === 3 || lesson === 4 || lesson === 5) return HL_STEER;
    if (lesson === 7 && step7 === "trait") return host.characterId() === "bull" ? HL_BULL : HL_STEER;
    if (lesson === 7 && step7 === "skill") return HL_SKILL;
    if (lesson === 7 && step7 === "ult") return HL_ULT;
    return HL_NONE;
  };

  const progress = (): { value: number; label: string } => {
    if (lesson === 1) return { value: host.startBoosted() ? 1 : 0, label: host.startBoosted() ? "성공!" : "악셀 꾹!" };
    if (lesson === 2) return { value: kart().mode === "DRIFT_BOOST" ? 1 : 0, label: "부스터 1회" };
    if (lesson === 3 && step3 === "rose") return { value: host.roseHit() || roseArmed ? 1 : 0, label: "장미 밟기" };
    if (lesson === 3) {
      const goal = getCloverRewardThreshold(host.characterId());
      return { value: Math.min(1, host.clovers() / Math.max(1, goal)), label: `클로버 ${host.clovers()}/${goal}` };
    }
    if (lesson === 4) {
      if (!crashArmed) return { value: 0.15, label: "충돌하기" };
      const done = TUTORIAL_TIRE_FEEL_SEC - feelLeft;
      return { value: Math.min(1, Math.max(0, done / TUTORIAL_TIRE_FEEL_SEC)), label: "느려짐 느끼기" };
    }
    if (lesson === 5) return { value: host.pitServiced() ? 1 : host.inPitFlow() ? 0.55 : 0, label: host.pitServiced() ? "정비 완료" : "피트 입장" };
    if (lesson === 6) {
      const gained = Math.max(0, gauge() - gaugeStart);
      return {
        value: gaugeFilled ? 1 : Math.min(1, gained / TUTORIAL_GAUGE_PRACTICE_GAIN),
        label: gaugeFilled ? "게이지 100%" : `게이지 ${Math.round(gauge())}%`,
      };
    }
    if (lesson === 7) {
      if (step7 === "trait") {
        if (host.characterId() === "bull") return { value: host.kartCharging?.() ? 1 : 0.15, label: "☐특성 ☐A ☐Z" };
        const done = TUTORIAL_TRAIT_FEEL_SEC - traitFeel;
        return { value: Math.min(1, Math.max(0, done / TUTORIAL_TRAIT_FEEL_SEC)), label: "☐특성 ☐A ☐Z" };
      }
      if (step7 === "skill") return { value: skillArmed ? 1 : 0.4, label: "☑특성 ☐A ☐Z" };
      return { value: ultArmed ? 0.85 : 0.65, label: "☑특성 ☑A ☐Z" };
    }
    return { value: 1, label: "완료" };
  };

  const paint = (): void => {
    const step = lesson === "done" ? TUTORIAL_LAST_STEP : lesson;
    const def = tutorialStepById(step);
    const sub = lesson === 3 && step3 !== "rose" ? "clover" : lesson === 3 ? "rose" : lesson === 7 ? step7 : "main";
    const card = lesson === "done"
      ? stepMissionCard(8, host.characterId())
      : lesson === 4 && crashArmed
        ? { icon: "🛞", title: "타이어 마모", action: "타이어가 닳으면 속도가 느려져요!" }
        : stepMissionCard(lesson, host.characterId(), sub);
    const meter = progress();
    const warn = lesson === 2 && driftSoloHint
      ? (typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches
        ? "좌우로 스와이프도 같이 하세요!"
        : "A 또는 D도 같이 누르세요!")
      : lesson === 5
        ? "타이어 교체는 캐릭터당 1회! 다 쓰면 캐릭터 교체!"
        : crashHint
          ? "충돌! 타이어 감소 → 최고속도 ↓"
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
      hint: phase === "intro" ? (lesson === 8 ? "총정리 보기" : "실습 시작") : "",
      showHint: phase === "intro" && lesson !== "done",
      warn,
      showSkip: lesson !== "done" && lesson !== 8,
      showRetry: lesson !== "done" && lesson !== 8,
      highlights: highlights(),
    };
    const stamp = `${model.stepLabel}|${model.title}|${model.action}|${model.progress}|${model.progressLabel}|${model.showHint}|${model.warn}|${model.highlights.join(",")}|${phase}|${step3}|${step7}|${gaugeFilled}|${crashArmed}`;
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
    host.overlay.hideCatalog();
    catalogOpen = false;
    retryWait = 0;
    startArmed = false;
    driftArmed = false;
    driftSoloHold = 0;
    driftSoloHint = false;
    roseArmed = false;
    feelLeft = TUTORIAL_TIRE_FEEL_SEC;
    crashArmed = false;
    crashHint = false;
    gaugeFilled = false;
    step7 = "trait";
    traitFeel = TUTORIAL_TRAIT_FEEL_SEC;
    skillArmed = false;
    skillWatch = 0;
    ultArmed = false;
    ultWatch = 0;
    if (next !== 4 && next !== 7) hideDummy();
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
      step3 = "rose";
      host.resetItemProgress();
      host.pickups.reset();
      host.setCloverOfferOpen(false);
      const items = zone("items");
      host.placeAt(Math.max(8, items.s0 - 10));
      host.pickups.placeCenterRose(items.s0 + 10);
    }
    if (next === 4) {
      host.setCloverOfferOpen(false);
      host.placeAt(Math.max(8, zone("tactics").s0));
    }
    if (next === 5) {
      host.setCloverOfferOpen(false);
      if (kart().tireHealth > 50) host.wearTires(TUTORIAL_TIRE_PRACTICE_HEALTH);
      host.placeAt(host.pitForkS());
    }
    if (next === 6) {
      host.setCloverOfferOpen(false);
      host.pickups.respawnClovers();
      host.placeAt(Math.max(8, zone("drift-1").s0 - 24));
      host.pickups.spawnAssistClovers(host.track, kart().s + 10, 4);
      gaugeStart = gauge();
    }
    if (next === 7) {
      host.setCloverOfferOpen(false);
      host.placeAt(Math.max(8, zone("tactics").s0));
      host.readyCombat?.();
      host.spawnDummies?.();
    }
    if (next === 8) {
      host.setCloverOfferOpen(false);
      hideDummy();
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
    if (lesson === 3 && step3 === "clover") {
      host.pickups.spawnTutorialCloverLane(host.track, kart().s + 6, TUTORIAL_CLOVER_LANE_COUNT);
    }
    if (lesson === 4 && host.characterId() !== "bull") ensureDummy();
    if (lesson === 5) {
      host.overlay.showResult("피트 터널!", "타이어 100% 완전 회복! · 탈출 부스트 버프 획득!");
    }
    if (lesson === 6) gaugeStart = gauge();
    if (lesson === 7) {
      host.readyCombat?.();
      ensureDummy();
      if (step7 === "ult") host.fillUltimate?.();
    }
    if (lesson === 8) {
      finishAll();
      return;
    }
    lastPaint = "";
    paint();
  };

  const enterClear = (): void => {
    phase = "clear";
    phaseAge = 0;
    setHold(true);
    host.overlay.showNice();
    playTutorialSfx("step_clear");
    lastPaint = "";
    paint();
  };

  const advanceStep7 = (next: Step7Sub): void => {
    step7 = next;
    skillArmed = false;
    ultArmed = false;
    ultWatch = 0;
    host.overlay.showNice();
    playTutorialSfx("step_clear");
    host.readyCombat?.();
    ensureDummy();
    if (next === "ult") host.fillUltimate?.();
    lastPaint = "";
    paint();
  };

  const finishAll = (): void => {
    lesson = "done";
    phase = "clear";
    phaseAge = 0;
    setHold(true);
    hideDummy();
    host.guides.setChevronVisible(false);
    host.guides.setAllZonesVisible(false);
    host.overlay.hideCatalog();
    host.showFinale();
    lastPaint = "";
    paint();
  };

  const goNext = (): void => {
    if (lesson === "done") {
      host.exitToLobby();
      return;
    }
    if (lesson === 4 || lesson === 7) hideDummy();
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

  const tickStep3 = (dt: number): void => {
    void dt;
    if (host.offerOpen() && !catalogOpen && !itemChosen) {
      catalogOpen = true;
      setHold(true);
      host.overlay.showCatalog(cloverRewardCatalogLines(), () => {
        catalogOpen = false;
        setHold(false);
        lastPaint = "";
        paint();
      });
      return;
    }
    if (step3 === "rose") {
      if (host.roseHit()) {
        roseArmed = true;
        step3 = "clover";
        host.setCloverOfferOpen(true);
        host.pickups.respawnClovers();
        host.pickups.spawnTutorialCloverLane(host.track, kart().s + 6, TUTORIAL_CLOVER_LANE_COUNT);
        host.overlay.showNice();
        lastPaint = "";
        paint();
        return;
      }
      const items = zone("items");
      if (kart().s > items.s1 + 6) {
        host.pickups.placeCenterRose(kart().s + 12);
        lastPaint = "";
      }
      return;
    }
    if (itemChosen || host.itemUsed()) enterClear();
    else {
      const goal = getCloverRewardThreshold(host.characterId());
      if (host.clovers() < goal && host.pickups.countActiveClovers() + host.clovers() < goal) {
        host.pickups.spawnTutorialCloverLane(host.track, kart().s + 6, TUTORIAL_CLOVER_LANE_COUNT);
      }
    }
  };

  const tickStep4 = (dt: number): void => {
    if (host.characterId() !== "bull") ensureDummy();
    if (!crashArmed) {
      const wall = host.wallHit();
      const kartCrash = host.characterId() !== "bull" && host.kartHit();
      if (!wall && !kartCrash) return;
      crashArmed = true;
      crashHint = true;
      host.wearTires(TUTORIAL_TIRE_PRACTICE_HEALTH);
      feelLeft = TUTORIAL_TIRE_FEEL_SEC;
      host.overlay.showBanner("충돌! 타이어 감소 → 최고속도 ↓");
      lastPaint = "";
      return;
    }
    feelLeft = Math.max(0, feelLeft - dt);
    if (feelLeft <= 0) enterClear();
  };

  const tickStep5 = (dt: number): void => {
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

  const tickStep6 = (): void => {
    if (gaugeFilled) return;
    const gained = gauge() - gaugeStart;
    if (gained + 1e-4 < TUTORIAL_GAUGE_PRACTICE_GAIN && gauge() < 100) {
      if (host.pickups.countActiveClovers() < 2) {
        host.pickups.spawnAssistClovers(host.track, kart().s + 8, 3);
      }
      return;
    }
    host.fillUltimate?.();
    gaugeFilled = true;
    enterClear();
  };

  const tickStep7 = (dt: number): void => {
    ensureDummy();
    if (step7 === "trait") {
      if (host.characterId() === "bull") {
        if (host.kartCharging?.()) advanceStep7("skill");
        return;
      }
      traitFeel = Math.max(0, traitFeel - dt);
      if (traitFeel <= 0) advanceStep7("skill");
      return;
    }
    if (step7 === "skill") {
      const remain = host.skillRemain?.() ?? 0;
      if (!skillArmed && remain > 1) {
        skillArmed = true;
        skillWatch = TUTORIAL_SKILL_RESULT_SEC;
        const copy = skillResultCopy(host.characterId());
        host.overlay.showResult(copy.title, copy.detail);
        lastPaint = "";
      }
      if (skillArmed) {
        skillWatch = Math.max(0, skillWatch - dt);
        if (skillWatch <= 0) advanceStep7("ult");
      }
      return;
    }
    if (!ultArmed) {
      if (host.ultActive?.()) {
        ultArmed = true;
        ultWatch = TUTORIAL_ULT_WATCH_SEC;
        const copy = ultResultCopy(host.characterId());
        host.overlay.showResult(copy.title, copy.detail);
        lastPaint = "";
      } else if (gauge() < 100) {
        host.fillUltimate?.();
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
      else if (lesson === 3) tickStep3(dt);
      else if (lesson === 4) tickStep4(dt);
      else if (lesson === 5) tickStep5(dt);
      else if (lesson === 6) tickStep6();
      else if (lesson === 7) tickStep7(dt);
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
      host.pickups.reset();
      host.setCloverOfferOpen(false);
      enterIntro(1);
    },
    dispose() {
      disposed = true;
      setHold(false);
      hideDummy();
      host.pickups.reset();
      host.overlay.hideCatalog();
      host.resetControls();
      host.overlay.onAdvance(null);
      host.overlay.onSkip(null);
      host.overlay.onRetry(null);
      host.overlay.hideAll();
    },
  };
}

export { TUTORIAL_STEPS };
