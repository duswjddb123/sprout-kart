import {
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
  | "clover"
  | "hazard"
  | "skill"
  | "shield"
  | "pit"
  | "ultimate";

export interface TutorialStepDef {
  id: TutorialStepId;
  key: TutorialStepKey;
  title: string;
  phase: 2 | 3;
}

export const TUTORIAL_STEPS: readonly TutorialStepDef[] = [
  { id: 1, key: "startBoost", title: "스타트 부스트", phase: 2 },
  { id: 2, key: "drift", title: "드리프트", phase: 2 },
  { id: 3, key: "clover", title: "클로버 모으기", phase: 2 },
  { id: 4, key: "hazard", title: "맵 장애물 회피", phase: 2 },
  { id: 5, key: "skill", title: "타겟팅 일반스킬", phase: 3 },
  { id: 6, key: "shield", title: "피격 경고 · 방어막", phase: 3 },
  { id: 7, key: "pit", title: "타이어 마모 · 피트 교체", phase: 2 },
  { id: 8, key: "ultimate", title: "필살기 발동", phase: 3 },
];

export const TUTORIAL_LAST_STEP = 8 as const;
export const TUTORIAL_TIRE_PRACTICE_HEALTH = 38;
export const TUTORIAL_TIRE_FEEL_SEC = 2.7;
export const TUTORIAL_GAUGE_PRACTICE_GAIN = ULTIMATE_CHARGE.driftBoost;
export const TUTORIAL_TRAIT_FEEL_SEC = 2.2;
export const TUTORIAL_ULT_WATCH_SEC = 2.7;
export const TUTORIAL_SKILL_RESULT_SEC = 2.7;
export const TUTORIAL_CLOVER_LANE_COUNT = 33;
export const TUTORIAL_CLOVER_LANE_SPACING_M = 4.2;
export const TUTORIAL_CLOVER_LANE_ROW_LAT_M = 1.55;
export const TUTORIAL_CLOVER_GIFT_CAP = 96;
export const TUTORIAL_DRIFT_SOLO_HINT_SEC = 0.5;
export const TUTORIAL_HAZARD_RETRY_SEC = 2;
export const TUTORIAL_SHIELD_FIRE_DELAY_SEC = 2;
export const TUTORIAL_SHIELD_RETRY_SEC = 2.5;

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

export function finaleRaceNoteLines(): string[] {
  return ["6명 레이스", "캐릭터 중복 OK", "피트 정비", "방어막 2회"];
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
): TutorialMissionCard {
  if (step === 1) return { icon: "🚀", title: "스타트 부스트", action: "출발 전 [[ACCEL]] 꾹! 부스터!" };
  if (step === 2) {
    const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
    return { icon: "🌀", title: "드리프트", action: touch ? "좌우 스와이프 + [[DRIFT]] 같이!" : "[[A/D]] + [[Shift]] 같이!" };
  }
  if (step === 3) {
    const goal = getCloverRewardThreshold(id);
    return { icon: "🍀", title: "클로버 모으기", action: `클로버 ${goal}개! [[보상]] 골라보기!` };
  }
  if (step === 4) return { icon: "🛢️", title: "맵 장애물 회피", action: "굴러오는 드럼! [[스와이프]]로 피하기!" };
  if (step === 5) {
    return {
      icon: "🅰️",
      title: "타겟팅 A 스킬",
      action: id === "bull" ? "[[A 스킬]]로 앞 카트 맞히기!" : "앞 카트 자동 락온! [[A 스킬]] 명중!",
    };
  }
  if (step === 6) return { icon: "🛡️", title: "피격 경고 · 방어막", action: "경고가 뜨면 [[방어막]]! 필살기 제외 적 스킬 방어! 본선에선 단 2회!" };
  if (step === 7) return { icon: "🛠️", title: "타이어 · 피트", action: "닳은 타이어로 피트 터널! 교체 후 복귀!" };
  return { icon: "💥", title: "Z 필살기", action: "게이지 100%! [[Z]] 필살기! 필살기는 상대 방어막을 뚫습니다!" };
}

export function skillResultCopy(id: CharacterId): { title: string; detail: string } {
  const skill = getUniqueSkill(id);
  const detail = id === "bull"
    ? "뿔황소는 주변 충격파! 다른 캐릭터는 전방 자동 타겟팅!"
    : "전방 자동 타겟팅 유도 투사체 명중!";
  return { title: `[A 스킬 발동!] ${skill.name}`, detail };
}

export function ultResultCopy(id: CharacterId): { title: string; detail: string } {
  const ult = getUltimate(id);
  return { title: `[Z 필살기 발동!] ${ult.name}`, detail: "필살기는 상대 방어막을 뚫습니다!" };
}

export function stepRuleLines(step: TutorialStepId, id: CharacterId): string[] {
  const card = stepMissionCard(step, id);
  return [card.action.replace(/\[\[|\]\]/g, "")];
}
