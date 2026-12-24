import { BRAKE_GUARD_RULE, CLOVER_GOAL_COUNT, DRIFT, STEP6_PIT_RULE, TANUKI_CLOVER_GOAL_COUNT, TIRE_PERIODIC_RULE, getChampionGuide, getCloverRewardThreshold, type CharacterId } from "../config/constants";
import type { DriveInput, KartBody } from "./physics";
import type { PickupField } from "./pickups";
import type { TrackRuntime } from "./tracks/trackData";
import { resolveTutorialZones, type TutorialZone } from "./tracks/tutorialLayout";
import type { TutorialGuideSystem } from "./tutorialGuides";
import type { TutorialHighlight, TutorialOverlay } from "../ui/tutorialOverlay";
import { playTutorialSfx } from "../ui/tutorialSfx";

export type TutorialLessonId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | "done";
export type TutorialPhase = "intro" | "active" | "triggerPrompt" | "clear";
type Step4Sub = "rear" | "guard" | "rule";
type Step5Sub = "skill" | "ult" | "codex";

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
  rearHeld: () => boolean;
  skillHitText: () => string;
  characterId: () => CharacterId;
  showDrone: (on: boolean) => void;
  fireDrone: () => void;
  droneBusy: () => boolean;
  consumeDroneHit: () => { guarded: boolean; missed: boolean } | null;
  resetDrone: () => void;
  spawnDummies: () => void;
  hideDummies: () => void;
  resetDummies: () => void;
  dummySkillHit: () => boolean;
  dummySquashed: () => boolean;
  dummyClover: () => number;
  playerOnBearSlab: () => boolean;
  meteorsLive: () => boolean;
  ultActive: () => boolean;
  ultAura: () => number;
  readySkill: () => void;
  skillCooling: () => boolean;
  fillUltimate: () => void;
  showCodex: (onConfirm: () => void) => void;
  hideCodex: () => void;
  wearTires: (health: number) => void;
  pitForkS: () => number;
  pitPassedS: () => number;
  pitMissed: () => boolean;
  inPitFlow: () => boolean;
  pitServiced: () => boolean;
  resetLapRun: () => void;
  setLapOpen: (on: boolean) => void;
  setCloverOfferOpen: (on: boolean) => void;
  lapsCompleted: () => number;
  showFinale: () => void;
  hideFinale: () => void;
}

export interface TutorialLessonController {
  tick: (dt: number) => void;
  isHolding: () => boolean;
  lessonId: () => TutorialLessonId;
  onItemChosen: () => void;
  restart: () => void;
  dispose: () => void;
}

interface LessonCopy {
  banner: string;
  intro: string;
  active: string;
  prompt?: string;
}

const HL_NONE: TutorialHighlight[] = [];
const HL_STEER: TutorialHighlight[] = ["steer"];
const HL_DRIFT: TutorialHighlight[] = ["steer", "drift"];
const HL_REAR: TutorialHighlight[] = ["rear"];
const HL_BRAKE: TutorialHighlight[] = ["brake"];
const HL_SKILL: TutorialHighlight[] = ["skill"];
const HL_ULT: TutorialHighlight[] = ["ult"];

const LESSONS: Record<1 | 2 | 3 | 4 | 5 | 6 | 7, LessonCopy> = {
  1: {
    banner: "STEP 1 · 기본 주행",
    intro: "좌우로 살짝 꺾으며 하늘색 화살표를 따라가 보자!",
    active: "전방 체크포인트의 빛나는 문을 통과하면 성공이야.",
  },
  2: {
    banner: "STEP 2 · 클로버 & 아이템",
    intro: "빨간 장미는 피하고, 초록 클로버를 모아 보자!",
    active: "클로버를 목표만큼 모으면 10종 보상 중 서로 다른 2장이 떠. 마음에 드는 1장을 골라!",
  },
  3: {
    banner: "STEP 3 · 드리프트",
    intro: `코너 앞에서 ◀/▶ 와 DRIFT를 같이 ${DRIFT.duration}초 유지하면 ${DRIFT.boostDuration}초 부스트!`,
    active: "하늘색 드리프트 존에서 방향키와 DRIFT를 함께 눌러 봐.",
    prompt: "지금이야! 방향키와 DRIFT를 동시에 꾹 눌러. BRAKE와는 달라.",
  },
  4: {
    banner: "STEP 4 · 후방 & 가드",
    intro: "뒤에 훈련 드론이 있어. 👁 후방을 누른 채 0.5초만 확인해 봐!",
    active: "후방 버튼을 누른 채로 드론을 바라보자.",
    prompt: `빨간 빔이다! ${BRAKE_GUARD_RULE}`,
  },
  5: {
    banner: "STEP 5 · A 스킬 & Z 필살기",
    intro: "앞에 연습 더미 카트가 있어. 지금 탄 캐릭터의 A 스킬부터 알아보자!",
    active: "A 스킬(PC Q/E)로 더미를 맞히면 성공이야.",
  },
  6: {
    banner: "STEP 6 · 피트스톱",
    intro: STEP6_PIT_RULE,
    active: "하늘색 피트 입구로 들어가 타이어를 고치고 탈출해!",
  },
  7: {
    banner: "STEP 7 · 자유 완주",
    intro: "정말 잘하는데? 배운 걸 바탕으로 한 바퀴만 더 돌아보자!",
    active: "드리프트, A·Z, 클로버, 피트까지 자유롭게 쓰며 결승선을 통과해!",
  },
};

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
  let driftIndex: 0 | 1 = 0;
  let driftArmed = false;
  let itemChosen = false;
  let assistCool = 0;
  let holding = false;
  let disposed = false;
  let lastPaint = "";
  let step4: Step4Sub = "rear";
  let step5: Step5Sub = "skill";
  let rearHold = 0;
  let retryWait = 0;
  let skillArmed = false;
  let skillPrimed = false;
  let skillRetryArmed = false;
  let ultArmed = false;
  let droneFireTimer = 0;

  const clearDroneFireTimer = (): void => {
    if (!droneFireTimer) return;
    window.clearTimeout(droneFireTimer);
    droneFireTimer = 0;
  };

  const kart = () => host.player();
  const pose = () => {
    const body = kart();
    return { x: body.x, z: body.z, s: body.s, y: body.y };
  };

  const setGuides = (): void => {
    host.guides.setChevronVisible(lesson !== "done" && lesson !== 4 && lesson !== 5);
    host.guides.setAllZonesVisible(false);
    if (lesson === 1) host.guides.setCheckpoint("checkpoint-1", true);
    if (lesson === 2) host.guides.setCheckpoint("checkpoint-2", true);
    if (lesson === 3) {
      host.guides.setDriftZone(0, driftIndex === 0);
      host.guides.setDriftZone(1, driftIndex === 1);
    }
    if (lesson === 5) host.guides.setCheckpoint("checkpoint-skills", true);
    if (lesson === 6) host.guides.setCheckpoint("checkpoint-pit", true);
    if (lesson === 7) host.guides.setCheckpoint("checkpoint-finish", true);
  };

  const highlights = (): TutorialHighlight[] => {
    if (lesson === "done" || phase === "clear" || phase === "intro") return HL_NONE;
    if (lesson === 1) return HL_STEER;
    if (lesson === 3) return HL_DRIFT;
    if (lesson === 4 && step4 === "rear") return HL_REAR;
    if (lesson === 4 && (step4 === "guard" || phase === "triggerPrompt")) return HL_BRAKE;
    if (lesson === 5 && step5 === "skill") return HL_SKILL;
    if (lesson === 5 && step5 === "ult") return HL_ULT;
    return HL_NONE;
  };

  const needsCloverAssist = (): boolean => {
    if (lesson !== 2 || itemChosen || host.offerOpen() || host.itemUsed()) return false;
    const goal = getCloverRewardThreshold(host.characterId());
    if (host.clovers() >= goal) return false;
    const body = kart();
    const items = zone("items");
    if (body.s < items.s0) return false;
    const remain = host.pickups.countActiveClovers();
    return host.clovers() + remain < goal || body.s > items.s1 - 2;
  };

  const dialogText = (): string => {
    if (lesson === "done") return "튜토리얼 완료! 로비로 가서 실전 레이스를 달려 보자.";
    if (lesson !== 1 && lesson !== 2 && lesson !== 3 && lesson !== 4 && lesson !== 5 && lesson !== 6 && lesson !== 7) return "";
    const copy = LESSONS[lesson];
    if (phase === "intro") {
      if (lesson === 5 && step5 === "ult") return getChampionGuide(host.characterId()).ultPractice;
      if (lesson === 5) {
        const guide = getChampionGuide(host.characterId());
        return `${guide.skillPractice} ${guide.traitTitle}: ${guide.traitDetail}`;
      }
      if (lesson === 2) {
        return host.characterId() === "tanuki"
          ? `빨간 장미는 피하고, 클로버너구리는 ${TANUKI_CLOVER_GOAL_COUNT}개만 모아도 랜덤 아이템을 고를 수 있어!`
          : `빨간 장미는 피하고, 클로버 ${CLOVER_GOAL_COUNT}개를 모으면 랜덤 아이템을 고를 수 있어! (참고: 클로버너구리는 ${TANUKI_CLOVER_GOAL_COUNT}개!)`;
      }
      if (lesson === 6) return `${STEP6_PIT_RULE} ${TIRE_PERIODIC_RULE}.`;
      if (lesson === 7) {
        const goal = getCloverRewardThreshold(host.characterId());
        return `배운 걸 바탕으로 한 바퀴만 더 돌아보자! 클로버 ${goal}개 보상과 피트 회복도 자유롭게 써 봐.`;
      }
      return copy.intro;
    }
    if (phase === "triggerPrompt") return copy.prompt ?? copy.active;
    if (phase === "clear") return "나이스! 다음 레슨으로 넘어갈게.";
    if (lesson === 2 && host.offerOpen()) return "둘 중 하나를 골라 바로 써 보자!";
    if (lesson === 2 && needsCloverAssist()) return "클로버가 부족해! 앞에 다시 채워 둘게.";
    if (lesson === 2) {
      return host.characterId() === "tanuki"
        ? `클로버너구리는 ${TANUKI_CLOVER_GOAL_COUNT}개만 모아도 랜덤 아이템을 고를 수 있어!`
        : `클로버 ${CLOVER_GOAL_COUNT}개를 모으면 랜덤 아이템을 고를 수 있어! (참고: 클로버너구리는 ${TANUKI_CLOVER_GOAL_COUNT}개!)`;
    }
    if (lesson === 3 && driftIndex === 1 && phase === "active") {
      return "좋아! 다음 하늘색 코너에서도 한 번 더 드리프트해 보자.";
    }
    if (lesson === 4 && step4 === "guard") return BRAKE_GUARD_RULE;
    if (lesson === 4 && step4 === "rule") {
      return `완벽해! ${BRAKE_GUARD_RULE}`;
    }
    if (lesson === 5 && step5 === "skill") {
      const guide = getChampionGuide(host.characterId());
      return `${guide.skillPractice} ${guide.traitTitle}: ${guide.traitDetail}`;
    }
    if (lesson === 5 && step5 === "ult") return getChampionGuide(host.characterId()).ultPractice;
    if (lesson === 5 && step5 === "codex") return "도감을 확인하면 다음으로 넘어가.";
    if (lesson === 6 && host.inPitFlow()) return "정비가 끝나면 황금 무적과 함께 트랙으로 돌아가!";
    if (lesson === 6 && retryWait > 0) return "피트 입구를 지나쳤어! 갈림길 앞으로 다시 보내 줄게.";
    if (lesson === 6) return `${STEP6_PIT_RULE} 하늘색 피트 입구로 들어가 타이어를 고치고 탈출해!`;
    if (lesson === 7) {
      const goal = getCloverRewardThreshold(host.characterId());
      return `드리프트, A·Z, 클로버 ${goal}개 보상, 피트까지 자유롭게 쓰며 결승선을 통과해!`;
    }
    return copy.active;
  };

  const paint = (): void => {
    const model = {
      visible: true,
      dialog: dialogText(),
      hint: lesson === "done" ? "로비로 돌아가기" : step4 === "rule" && lesson === 4 ? "다음 (Space / 화면 탭)" : "다음 (Space / 화면 탭)",
      showHint: phase === "intro" || lesson === "done" || (lesson === 4 && step4 === "rule"),
      highlights: highlights(),
    };
    const stamp = `${model.dialog}|${model.hint}|${model.showHint}|${model.highlights.join(",")}`;
    if (stamp === lastPaint) {
      host.overlay.update(model);
      return;
    }
    lastPaint = stamp;
    host.overlay.update(model);
  };

  const setHold = (on: boolean): void => {
    holding = on;
    host.setHold(on);
  };

  const cleanupLessonProps = (): void => {
    clearDroneFireTimer();
    host.showDrone(false);
    host.resetDrone();
    host.hideCodex();
    host.hideFinale();
    host.setLapOpen(false);
    host.setCloverOfferOpen(false);
  };

  const enterIntro = (next: 1 | 2 | 3 | 4 | 5 | 6 | 7): void => {
    lesson = next;
    phase = "intro";
    phaseAge = 0;
    setHold(true);
    host.resetControls();
    setGuides();
    if (next === 2) host.setCloverOfferOpen(true);
    if (next === 4) {
      step4 = "rear";
      rearHold = 0;
      retryWait = 0;
      host.showDrone(true);
    }
    if (next === 5) {
      step5 = "skill";
      skillArmed = false;
      skillPrimed = false;
      skillRetryArmed = false;
      ultArmed = false;
      host.showDrone(false);
      host.spawnDummies();
      host.readySkill();
    }
    if (next === 6) {
      retryWait = 0;
      host.showDrone(false);
      host.hideDummies();
      host.hideCodex();
      host.wearTires(30);
      host.placeAt(Math.max(8, host.pitForkS() - 36));
    }
    if (next === 7) {
      host.showDrone(false);
      host.hideDummies();
      host.hideCodex();
      host.setCloverOfferOpen(true);
      host.setLapOpen(true);
      host.resetLapRun();
      host.pickups.expandTutorialClovers();
    }
    host.overlay.showBanner(LESSONS[next].banner);
    playTutorialSfx("dialog");
    lastPaint = "";
    paint();
  };

  const enterActive = (): void => {
    phase = "active";
    phaseAge = 0;
    setHold(false);
    lastPaint = "";
    paint();
  };

  const enterClear = (): void => {
    phase = "clear";
    phaseAge = 0;
    setHold(false);
    host.overlay.showNice();
    lastPaint = "";
    paint();
  };

  const enterPrompt = (holdKart: boolean): void => {
    phase = "triggerPrompt";
    phaseAge = 0;
    host.resetControls();
    setHold(holdKart);
    playTutorialSfx("dialog");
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
    cleanupLessonProps();
    host.hideDummies();
    host.setLapOpen(false);
    host.showFinale();
    lastPaint = "";
    paint();
  };

  const advanceIntro = (): void => {
    if (lesson === "done") {
      host.exitToLobby();
      return;
    }
    if (lesson === 4 && step4 === "rule") {
      enterClear();
      return;
    }
    if (phase === "intro") enterActive();
  };

  const repositionDrift = (): void => {
    const current = zone(driftIndex === 0 ? "drift-1" : "drift-2");
    host.resetControls();
    host.placeAt(Math.max(8, current.s0 - 22));
    driftArmed = false;
    enterPrompt(true);
  };

  const tickStep1 = (): void => {
    const gate = zone("checkpoint-1");
    if (host.guides.kartInCheckpoint("checkpoint-1", pose()) || kart().s >= gate.s1) {
      host.guides.pulseCheckpoint("checkpoint-1");
      enterClear();
    }
  };

  const tickStep2 = (dt: number): void => {
    assistCool = Math.max(0, assistCool - dt);
    if (needsCloverAssist() && assistCool <= 0) {
      host.pickups.respawnClovers();
      const missing = Math.max(0, getCloverRewardThreshold(host.characterId()) - host.clovers());
      if (missing > 0) host.pickups.spawnAssistClovers(host.track, kart().s + 10, missing);
      assistCool = 1.2;
      lastPaint = "";
    }
    if (itemChosen || host.itemUsed()) enterClear();
  };

  const tickStep3 = (): void => {
    const current = zone(driftIndex === 0 ? "drift-1" : "drift-2");
    const body = kart();
    const input = host.input();
    if (phase === "active" && !driftArmed) {
      if (body.s > current.s1 + 8) {
        repositionDrift();
        return;
      }
      if (body.s >= current.s0 - 28 && body.s < current.s0 + 6) {
        if (body.mode === "DRIFT_BOOST") return;
        driftArmed = true;
        enterPrompt(true);
        return;
      }
    }
    if (phase === "triggerPrompt") {
      const combo = Boolean(input.drift && (input.left || input.right));
      if (combo) enterActive();
      return;
    }
    if (phase !== "active") return;
    if (body.mode === "DRIFT_BOOST" && body.s >= current.s0 - 10 && body.s <= current.s1 + 20) {
      if (driftIndex === 0) {
        driftIndex = 1;
        driftArmed = false;
        host.overlay.showNice();
        setGuides();
        lastPaint = "";
        paint();
        return;
      }
      enterClear();
      return;
    }
    if (driftArmed && body.s > current.s1 + 8 && body.mode !== "DRIFT_BOOST") {
      repositionDrift();
    }
  };

  const tickStep4 = (dt: number): void => {
    if (step4 === "rear") {
      if (host.rearHeld()) rearHold += dt;
      else rearHold = 0;
      if (rearHold >= 0.5) {
        host.overlay.showNice();
        step4 = "guard";
        retryWait = 0.35;
        lastPaint = "";
        paint();
      }
      return;
    }
    if (step4 === "rule") return;
    retryWait = Math.max(0, retryWait - dt);
    const hit = host.consumeDroneHit();
    if (hit?.guarded || host.skillHitText().includes("GUARD")) {
      step4 = "rule";
      host.resetDrone();
      playTutorialSfx("dialog");
      lastPaint = "";
      paint();
      return;
    }
    if (hit?.missed) {
      retryWait = 2;
      lastPaint = "";
    }
    if (phase === "triggerPrompt" && host.input().brake) enterActive();
    if (retryWait <= 0 && !host.droneBusy()) {
      playTutorialSfx("drone_lock");
      host.fireDrone();
      clearDroneFireTimer();
      droneFireTimer = window.setTimeout(() => {
        droneFireTimer = 0;
        playTutorialSfx("drone_fire");
      }, 520);
      enterPrompt(false);
    }
  };

  const ultExperienced = (): boolean => {
    const id = host.characterId();
    if (!host.ultActive() && host.ultAura() <= 0 && !ultArmed) return false;
    if (id === "bear") return host.playerOnBearSlab() || host.ultActive();
    if (id === "hamster") return host.meteorsLive() || host.ultActive();
    if (id === "bull") return host.dummySquashed();
    return host.dummyClover() <= 0 && (host.ultActive() || ultArmed);
  };

  const tickStep5 = (dt: number): void => {
    retryWait = Math.max(0, retryWait - dt);
    if (step5 === "skill") {
      if (!skillPrimed) {
        host.readySkill();
        skillPrimed = true;
      }
      if (host.dummySkillHit()) {
        host.overlay.showNice();
        step5 = "ult";
        phase = "intro";
        ultArmed = false;
        host.fillUltimate();
        host.resetDummies();
        retryWait = 0.4;
        setHold(true);
        lastPaint = "";
        paint();
        return;
      }
      if (host.skillCooling()) skillArmed = true;
      if (skillArmed && !host.dummySkillHit() && !skillRetryArmed) {
        retryWait = 2;
        skillRetryArmed = true;
      }
      if (skillRetryArmed && retryWait <= 0 && !host.dummySkillHit()) {
        host.readySkill();
        host.resetDummies();
        skillArmed = false;
        skillPrimed = true;
        skillRetryArmed = false;
      }
      return;
    }
    if (step5 === "ult") {
      if (!host.ultActive()) host.fillUltimate();
      if (host.ultActive()) ultArmed = true;
      if (ultArmed && ultExperienced() && (host.characterId() !== "bull" || host.dummySquashed())) {
        if (host.characterId() === "bull" && !host.dummySquashed()) return;
        if (host.characterId() === "tanuki" && host.dummyClover() > 0) return;
        host.overlay.showNice();
        step5 = "codex";
        setHold(true);
        host.showCodex(() => {
          setHold(false);
          enterClear();
        });
        lastPaint = "";
        paint();
      } else if (ultArmed && !host.ultActive() && retryWait <= 0) {
        const id = host.characterId();
        const failed = (id === "bull" && !host.dummySquashed()) || (id === "tanuki" && host.dummyClover() > 0);
        if (failed) {
          host.fillUltimate();
          host.resetDummies();
          ultArmed = false;
          retryWait = 2;
        } else if (id === "bear" || id === "hamster") {
          host.overlay.showNice();
          step5 = "codex";
          setHold(true);
          host.showCodex(() => {
            setHold(false);
            enterClear();
          });
          lastPaint = "";
          paint();
        }
      }
    }
  };

  const tickStep6 = (dt: number): void => {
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

  const tickStep7 = (): void => {
    if (host.lapsCompleted() >= 1) finishAll();
  };

  const tickClear = (dt: number): void => {
    phaseAge += dt;
    if (phaseAge < 1.15) return;
    if (lesson === 1) enterIntro(2);
    else if (lesson === 2) enterIntro(3);
    else if (lesson === 3) enterIntro(4);
    else if (lesson === 4) enterIntro(5);
    else if (lesson === 5) enterIntro(6);
    else if (lesson === 6) enterIntro(7);
    else if (lesson === 7) finishAll();
  };

  host.overlay.onAdvance(advanceIntro);
  host.overlay.onSkip(() => host.exitToLobby());
  enterIntro(1);

  return {
    tick(dt) {
      if (disposed) return;
      if (lesson === 5 && step5 === "skill" && phase === "active") {
        if (host.skillHitText().includes("명중")) skillArmed = true;
      }
      if (lesson === "done") {
        paint();
        return;
      }
      if (phase === "intro" || (lesson === 4 && step4 === "rule")) {
        paint();
        return;
      }
      if (phase === "clear") {
        tickClear(dt);
        return;
      }
      if (lesson === 1) tickStep1();
      else if (lesson === 2) tickStep2(dt);
      else if (lesson === 3) tickStep3();
      else if (lesson === 4) tickStep4(dt);
      else if (lesson === 5) tickStep5(dt);
      else if (lesson === 6) tickStep6(dt);
      else if (lesson === 7) tickStep7();
      paint();
    },
    isHolding: () => holding,
    lessonId: () => lesson,
    onItemChosen() {
      itemChosen = true;
    },
    restart() {
      itemChosen = false;
      driftIndex = 0;
      driftArmed = false;
      assistCool = 0;
      rearHold = 0;
      retryWait = 0;
      skillArmed = false;
      skillPrimed = false;
      skillRetryArmed = false;
      ultArmed = false;
      lastPaint = "";
      cleanupLessonProps();
      host.hideDummies();
      host.pickups.reset();
      host.setLapOpen(false);
      host.setCloverOfferOpen(false);
      enterIntro(1);
    },
    dispose() {
      disposed = true;
      setHold(false);
      cleanupLessonProps();
      host.hideDummies();
      host.resetControls();
      host.overlay.onAdvance(null);
      host.overlay.onSkip(null);
      host.overlay.hideAll();
    },
  };
}
