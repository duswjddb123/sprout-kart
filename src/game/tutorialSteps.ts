import {
  CLOVER_REWARDS,
  ULTIMATE_CHARGE,
  getCloverRewardThreshold,
  getUltimate,
  getUniqueSkill,
  tireWearPer15s,
  type CharacterId,
} from "../config/constants";

export type TutorialStepId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type TutorialStepKey =
  | "startBoost"
  | "drift"
  | "items"
  | "tireWear"
  | "pit"
  | "combat"
  | "ultimate"
  | "champions";

export interface TutorialStepDef {
  id: TutorialStepId;
  key: TutorialStepKey;
  title: string;
  phase: 2 | 3;
}

export const TUTORIAL_STEPS: readonly TutorialStepDef[] = [
  { id: 1, key: "startBoost", title: "스타트 부스트", phase: 2 },
  { id: 2, key: "drift", title: "드리프트 부스트", phase: 2 },
  { id: 3, key: "items", title: "장미 · 클로버 보상", phase: 2 },
  { id: 4, key: "tireWear", title: "타이어 마모", phase: 2 },
  { id: 5, key: "pit", title: "피트 터널 · 정비", phase: 2 },
  { id: 6, key: "ultimate", title: "필살기 게이지", phase: 3 },
  { id: 7, key: "combat", title: "특성 · A 스킬 · Z 필살기", phase: 3 },
  { id: 8, key: "champions", title: "4챔피언 총정리", phase: 3 },
];

export const TUTORIAL_LAST_STEP = 8 as const;
export const TUTORIAL_TIRE_PRACTICE_HEALTH = 35;
export const TUTORIAL_TIRE_FEEL_SEC = 3.5;
export const TUTORIAL_GAUGE_PRACTICE_GAIN = ULTIMATE_CHARGE.driftBoost;
export const TUTORIAL_TRAIT_FEEL_SEC = 2.2;
export const TUTORIAL_ULT_WATCH_SEC = 1.45;

export function tutorialStepById(id: number): TutorialStepDef | undefined {
  return TUTORIAL_STEPS.find((step) => step.id === id);
}

export function nextTutorialStepId(id: TutorialStepId): TutorialStepId | "done" {
  const index = TUTORIAL_STEPS.findIndex((step) => step.id === id);
  const next = TUTORIAL_STEPS[index + 1];
  return next ? next.id : "done";
}

export interface TutorialMissionCard {
  icon: string;
  title: string;
  action: string;
}

export function characterPracticeBlurb(id: CharacterId): string {
  if (id === "bear") return "균형 · 지구력";
  if (id === "hamster") return "최고속 · 도토리";
  if (id === "bull") return "충돌 가속";
  return "6클로버 보상";
}

export function cloverRewardCatalogLines(): string[] {
  return CLOVER_REWARDS.map((reward) => `${reward.icon} ${reward.name}`);
}

export function finaleRaceNoteLines(): string[] {
  return ["6명 레이스", "캐릭터 중복 OK", "피트 정비", "가드 +20%"];
}

export function championFinaleTags(id: CharacterId): { trait: string; skill: string; ult: string } {
  const wear = tireWearPer15s(id);
  const trait = id === "bull"
    ? "충돌 가속"
    : id === "tanuki"
      ? "6클로버 보상"
      : id === "hamster"
        ? `최고속 · 마모 -${wear}%`
        : `균형 · 마모 -${wear}%`;
  return {
    trait,
    skill: getUniqueSkill(id).name,
    ult: getUltimate(id).name,
  };
}

export function stepMissionCard(
  step: TutorialStepId,
  id: CharacterId,
  sub: "rose" | "clover" | "main" | "trait" | "skill" | "ult" = "main",
): TutorialMissionCard {
  if (step === 1) return { icon: "🚀", title: "스타트 부스트", action: "출발 전 [[ACCEL]] 꾹! 부스터!" };
  if (step === 2) return { icon: "🌀", title: "드리프트", action: "[[DRIFT]] 누르고 꺾기! 떼면 부스터!" };
  if (step === 3 && sub !== "clover") return { icon: "🌹", title: "장미 조심", action: "장미는 느려져요! 밟아 보기!" };
  if (step === 3) {
    const goal = getCloverRewardThreshold(id);
    return { icon: "🍀", title: "클로버 모으기", action: `클로버 ${goal}개! [[보상]] 골라보기!` };
  }
  if (step === 4) return { icon: "🛞", title: "타이어 마모", action: "15초마다 감소! 닳으면 느려져요!" };
  if (step === 5) return { icon: "🛠️", title: "피트 정비", action: "피트 터널로 쏙! 타이어 100%!" };
  if (step === 6) return { icon: "⚡", title: "필살기 게이지", action: "드리프트·클로버로 충전! 100%!" };
  if (step === 7 && sub === "skill") return { icon: "🅰️", title: "A 스킬", action: "[[A]] 스킬 써보기! 앞 카트!" };
  if (step === 7 && sub === "ult") return { icon: "💥", title: "Z 필살기", action: "[[Z]] 필살기! 앞 카트에!" };
  if (step === 7 && id === "bull") return { icon: "🐂", title: "충돌 가속", action: "앞 카트에 쿵! 돌파 가속!" };
  if (step === 7) return { icon: "⭐", title: "내 캐릭터 특성", action: `${characterPracticeBlurb(id)} 느껴 보기!` };
  return { icon: "🏁", title: "튜토리얼 완료", action: "다른 캐릭터 또는 로비로!" };
}

export function stepRuleLines(
  step: TutorialStepId,
  id: CharacterId,
  sub: "rose" | "clover" | "main" | "trait" | "skill" | "ult" = "main",
): string[] {
  const card = stepMissionCard(step, id, sub);
  return [card.action.replace(/\[\[|\]\]/g, "")];
}
