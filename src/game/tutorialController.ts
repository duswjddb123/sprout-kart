import type { CharacterId } from "../config/constants";
import type { DriveInput, KartBody } from "./physics";
import type { PickupField } from "./pickups";
import type { TrackRuntime } from "./tracks/trackData";
import { resolveTutorialZones, type TutorialZone } from "./tracks/tutorialLayout";
import type { TutorialGuideSystem } from "./tutorialGuides";
import type { TutorialHighlight, TutorialOverlay } from "../ui/tutorialOverlay";
import { playTutorialSfx } from "../ui/tutorialSfx";
import {
  TUTORIAL_PHASE2_LAST_STEP,
  TUTORIAL_STEPS,
  TUTORIAL_TIRE_FEEL_SEC,
  TUTORIAL_TIRE_PRACTICE_HEALTH,
  cloverRewardCatalogLines,
  nextTutorialStepId,
  stepRuleLines,
  tutorialStepById,
  type TutorialStepId,
} from "./tutorialSteps";

import { getCloverRewardThreshold } from "../config/constants";

export type TutorialLessonId = TutorialStepId | "done";
export type TutorialPhase = "intro" | "active" | "clear";
type Step3Sub = "rose" | "clover" | "catalog";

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
  resetItemProgress: () => void;
  /** Phase 3 Step 6~8에서 드론·더미·랩 완주를 다시 연결한다. */
  showDrone?: (on: boolean) => void;
  fireDrone?: () => void;
  spawnDummies?: () => void;
  dummySkillHit?: () => boolean;
  hideDummies?: () => void;
  resetLapRun?: () => void;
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

  const kart = () => host.player();

  const setHold = (on: boolean): void => {
    holding = on;
    host.setHold(on);
  };

  const setGuides = (): void => {
    host.guides.setChevronVisible(lesson !== "done");
    host.guides.setAllZonesVisible(false);
    if (lesson === 2) host.guides.setDriftZone(0, true);
    if (lesson === 3) host.guides.setCheckpoint("checkpoint-2", true);
    if (lesson === 5) host.guides.setCheckpoint("checkpoint-pit", true);
  };

  const highlights = (): TutorialHighlight[] => {
    if (lesson === "done" || phase !== "active") return HL_NONE;
    if (lesson === 1) return HL_ACCEL;
    if (lesson === 2) return HL_DRIFT;
    if (lesson === 3 || lesson === 4 || lesson === 5) return HL_STEER;
    return HL_NONE;
  };

  const progress = (): { value: number; label: string } => {
    if (lesson === 1) return { value: host.startBoosted() ? 1 : 0, label: host.startBoosted() ? "스타트 부스트 성공" : "스타트 부스트 대기" };
    if (lesson === 2) return { value: kart().mode === "DRIFT_BOOST" ? 1 : 0, label: "드리프트 부스트 1회" };
    if (lesson === 3 && step3 === "rose") return { value: host.roseHit() || roseArmed ? 1 : 0, label: "장미 체험" };
    if (lesson === 3) {
      const goal = getCloverRewardThreshold(host.characterId());
      return { value: Math.min(1, host.clovers() / Math.max(1, goal)), label: `클로버 ${host.clovers()} / ${goal}` };
    }
    if (lesson === 4) {
      const done = TUTORIAL_TIRE_FEEL_SEC - feelLeft;
      return { value: Math.min(1, Math.max(0, done / TUTORIAL_TIRE_FEEL_SEC)), label: `저속 체감 ${Math.max(0, done).toFixed(1)} / ${TUTORIAL_TIRE_FEEL_SEC}초` };
    }
    if (lesson === 5) return { value: host.pitServiced() ? 1 : host.inPitFlow() ? 0.55 : 0, label: host.pitServiced() ? "피트 정비 완료" : "피트 진입 · 정비" };
    return { value: 1, label: "완료" };
  };

  const paint = (): void => {
    const step = lesson === "done" ? TUTORIAL_PHASE2_LAST_STEP : lesson;
    const def = tutorialStepById(step);
    const lines = lesson === "done"
      ? ["전반부 실습(Step 1~5)을 마쳤다. 로비로 돌아가 실전 레이스를 달려 보자.", "전투·필살기·4챔피언 총정리는 다음 단계에서 이어진다."]
      : stepRuleLines(lesson, host.characterId(), lesson === 3 && step3 !== "rose" ? "clover" : lesson === 3 ? "rose" : "main");
    const meter = progress();
    const model = {
      visible: true,
      stepLabel: lesson === "done" ? "완료" : `STEP ${lesson} / ${TUTORIAL_STEPS.length}`,
      title: lesson === "done" ? "전반부 튜토리얼 완료" : def?.title ?? "",
      lines,
      progress: meter.value,
      progressLabel: meter.label,
      hint: phase === "intro" ? "실습 시작" : "",
      showHint: phase === "intro" && lesson !== "done",
      showSkip: lesson !== "done",
      showRetry: lesson !== "done",
      highlights: highlights(),
    };
    const stamp = `${model.stepLabel}|${model.title}|${model.lines.join("/")}|${model.progress}|${model.progressLabel}|${model.showHint}|${model.highlights.join(",")}|${phase}|${step3}`;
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
    roseArmed = false;
    feelLeft = TUTORIAL_TIRE_FEEL_SEC;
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
      host.setCloverOfferOpen(true);
      const items = zone("items");
      host.placeAt(Math.max(8, items.s0 - 10));
      host.pickups.placeCenterRose(items.s0 + 10);
    }
    if (next === 4) {
      host.setCloverOfferOpen(false);
      host.wearTires(TUTORIAL_TIRE_PRACTICE_HEALTH);
      host.placeAt(Math.max(8, zone("tactics").s0));
    }
    if (next === 5) {
      host.setCloverOfferOpen(false);
      host.placeAt(host.pitForkS());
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

  const finishAll = (): void => {
    lesson = "done";
    phase = "clear";
    phaseAge = 0;
    setHold(true);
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

  const tickStep2 = (): void => {
    const current = zone("drift-1");
    const body = kart();
    if (body.mode === "DRIFT_BOOST") {
      enterClear();
      return;
    }
    if (body.s > current.s1 + 10) {
      host.resetControls();
      host.placeAt(Math.max(8, current.s0 - 24));
      driftArmed = false;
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
        const goal = getCloverRewardThreshold(host.characterId());
        host.pickups.spawnAssistClovers(host.track, kart().s + 8, goal);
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
        host.pickups.spawnAssistClovers(host.track, kart().s + 8, goal - host.clovers());
      }
    }
  };

  const tickStep4 = (dt: number): void => {
    if (kart().tireHealth > TUTORIAL_TIRE_PRACTICE_HEALTH + 1) host.wearTires(TUTORIAL_TIRE_PRACTICE_HEALTH);
    feelLeft = Math.max(0, feelLeft - dt);
    if (feelLeft <= 0) enterClear();
  };

  const tickStep5 = (dt: number): void => {
    retryWait = Math.max(0, retryWait - dt);
    if (host.pitServiced()) {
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
      else if (lesson === 2) tickStep2();
      else if (lesson === 3) tickStep3(dt);
      else if (lesson === 4) tickStep4(dt);
      else if (lesson === 5) tickStep5(dt);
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
      host.pickups.reset();
      host.setCloverOfferOpen(false);
      enterIntro(1);
    },
    dispose() {
      disposed = true;
      setHold(false);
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
