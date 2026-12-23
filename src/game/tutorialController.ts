import { DRIFT } from "../config/constants";
import type { DriveInput, KartBody } from "./physics";
import type { PickupField } from "./pickups";
import type { TrackRuntime } from "./tracks/trackData";
import { resolveTutorialZones, type TutorialZone } from "./tracks/tutorialLayout";
import type { TutorialGuideSystem } from "./tutorialGuides";
import type { TutorialHighlight, TutorialOverlay } from "../ui/tutorialOverlay";
import { playTutorialSfx } from "../ui/tutorialSfx";

/** Phase 3~4에서 4~7을 이어 붙인다. */
export type TutorialLessonId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | "done";
export type TutorialPhase = "intro" | "active" | "triggerPrompt" | "clear";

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
}

export interface TutorialLessonController {
  tick: (dt: number) => void;
  isHolding: () => boolean;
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

const LESSONS: Record<1 | 2 | 3, LessonCopy> = {
  1: {
    banner: "STEP 1 · 기본 주행",
    intro: "좌우로 살짝 꺾으며 하늘색 화살표를 따라가 보자!",
    active: "전방 체크포인트의 빛나는 문을 통과하면 성공이야.",
  },
  2: {
    banner: "STEP 2 · 클로버 & 아이템",
    intro: "빨간 장미는 피하고, 초록 클로버 7개를 모아 보자!",
    active: "클로버 7개를 모으면 A·Z 스킬과 별개로 랜덤 아이템을 고를 수 있어!",
  },
  3: {
    banner: "STEP 3 · 드리프트",
    intro: `코너 앞에서 ◀/▶ 와 DRIFT를 같이 ${DRIFT.duration}초 유지하면 ${DRIFT.boostDuration}초 부스트!`,
    active: "하늘색 드리프트 존에서 방향키와 DRIFT를 함께 눌러 봐.",
    prompt: "지금이야! 방향키와 DRIFT를 동시에 꾹 눌러. BRAKE와는 달라.",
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

  const kart = () => host.player();
  const pose = () => {
    const body = kart();
    return { x: body.x, z: body.z, s: body.s, y: body.y };
  };

  const setGuides = (): void => {
    host.guides.setChevronVisible(lesson !== "done");
    host.guides.setAllZonesVisible(false);
    if (lesson === 1) host.guides.setCheckpoint("checkpoint-1", true);
    if (lesson === 2) host.guides.setCheckpoint("checkpoint-2", true);
    if (lesson === 3) {
      host.guides.setDriftZone(0, driftIndex === 0);
      host.guides.setDriftZone(1, driftIndex === 1);
    }
  };

  const highlights = (): TutorialHighlight[] => {
    if (lesson === "done" || phase === "clear" || phase === "intro") return HL_NONE;
    if (lesson === 1) return HL_STEER;
    if (lesson === 3) return HL_DRIFT;
    return HL_NONE;
  };

  const needsCloverAssist = (): boolean => {
    if (lesson !== 2 || itemChosen || host.offerOpen() || host.itemUsed()) return false;
    if (host.clovers() >= 7) return false;
    const body = kart();
    const items = zone("items");
    if (body.s < items.s0) return false;
    const remain = host.pickups.countActiveClovers();
    return host.clovers() + remain < 7 || body.s > items.s1 - 2;
  };

  const dialogText = (): string => {
    if (lesson === "done") return "Step 3까지 완료! 로비로 돌아가거나 건너뛰기를 눌러 줘.";
    if (lesson !== 1 && lesson !== 2 && lesson !== 3) return "";
    const copy = LESSONS[lesson];
    if (phase === "intro") return copy.intro;
    if (phase === "triggerPrompt") return copy.prompt ?? copy.active;
    if (phase === "clear") return "나이스! 다음 레슨으로 넘어갈게.";
    if (lesson === 2 && host.offerOpen()) return "둘 중 하나를 골라 바로 써 보자!";
    if (lesson === 2 && needsCloverAssist()) return "클로버가 부족해! 앞에 다시 채워 둘게.";
    if (lesson === 3 && driftIndex === 1 && phase === "active") {
      return "좋아! 다음 하늘색 코너에서도 한 번 더 드리프트해 보자.";
    }
    return copy.active;
  };

  const paint = (): void => {
    const model = {
      visible: true,
      dialog: dialogText(),
      hint: lesson === "done" ? "로비로 돌아가기" : "다음 (Space / 화면 탭)",
      showHint: phase === "intro" || lesson === "done",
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

  const enterIntro = (next: 1 | 2 | 3): void => {
    lesson = next;
    phase = "intro";
    phaseAge = 0;
    setHold(true);
    host.resetControls();
    setGuides();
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

  const enterPrompt = (): void => {
    phase = "triggerPrompt";
    phaseAge = 0;
    host.resetControls();
    setHold(true);
    playTutorialSfx("dialog");
    lastPaint = "";
    paint();
  };

  const finishAll = (): void => {
    lesson = "done";
    phase = "clear";
    phaseAge = 0;
    setHold(false);
    host.guides.setChevronVisible(false);
    host.guides.setAllZonesVisible(false);
    playTutorialSfx("finish");
    // Phase 3: finishAll 대신 enterIntro(4)로 가드·스킬 레슨을 연다.
    host.overlay.showBanner("STEP 3 CLEAR · 기본기 완료");
    lastPaint = "";
    paint();
  };

  const advanceIntro = (): void => {
    if (lesson === "done") {
      host.exitToLobby();
      return;
    }
    if (phase === "intro") enterActive();
  };

  const repositionDrift = (): void => {
    const current = zone(driftIndex === 0 ? "drift-1" : "drift-2");
    host.resetControls();
    host.placeAt(Math.max(8, current.s0 - 22));
    driftArmed = false;
    enterPrompt();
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
      const missing = Math.max(0, 7 - host.clovers());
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
        enterPrompt();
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

  const tickClear = (dt: number): void => {
    phaseAge += dt;
    if (phaseAge < 1.15) return;
    if (lesson === 1) enterIntro(2);
    else if (lesson === 2) enterIntro(3);
    else if (lesson === 3) finishAll();
  };

  host.overlay.onAdvance(advanceIntro);
  host.overlay.onSkip(() => host.exitToLobby());
  enterIntro(1);

  return {
    tick(dt) {
      if (disposed) return;
      if (phase === "intro" || lesson === "done") {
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
      paint();
    },
    isHolding: () => holding,
    onItemChosen() {
      itemChosen = true;
    },
    restart() {
      itemChosen = false;
      driftIndex = 0;
      driftArmed = false;
      assistCool = 0;
      lastPaint = "";
      host.pickups.reset();
      enterIntro(1);
    },
    dispose() {
      disposed = true;
      setHold(false);
      host.resetControls();
      host.overlay.onAdvance(null);
      host.overlay.onSkip(null);
      host.overlay.hideAll();
    },
  };
}
