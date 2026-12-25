import {
  BRAKE_GUARD_RULE,
  CLOVER_GOAL_COUNT,
  CLOVER_REWARDS,
  CLOVER_ULT_FALLBACK_MUL,
  CLOVER_ULT_FALLBACK_SEC,
  CLOVER_ULT_PACK,
  COUNTDOWN_DURATION_SEC,
  DRIFT,
  GUARD_ULT_CHARGE,
  PICKUP,
  PIT,
  PIT_EXIT_BUFF_DURATION,
  PIT_EXIT_SPEED_BONUS,
  START_BOOST_DECAY_SEC,
  START_BOOST_HOLD_SEC,
  START_BOOST_MULT,
  START_PEDAL_BOOST_MAX_SEC,
  START_PEDAL_NORMAL_MAX_SEC,
  START_STUN_SEC,
  TANUKI_CLOVER_GOAL_COUNT,
  TANUKI_ROSE_RELIEF,
  TANUKI_STEAL_GAIN,
  TIRE_PERIODIC_INTERVAL_SEC,
  TIRE_PERIODIC_RULE,
  TIRE_SPEED_FLOOR_RATIO,
  TIRE_WEAR_PER_15S_BY_CHAR,
  ULTIMATE_CHARGE,
  championSelectBlurb,
  characterBaseKmh,
  getChampionGuide,
  getCharacter,
  getCloverRewardThreshold,
  getUltimate,
  getUniqueSkill,
  tireWearPer15s,
  type CharacterId,
} from "../config/constants";
import { tireWearMultiplierOfHealth } from "./physics";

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

export function tireCruisePercent(health: number): number {
  return Math.round(tireWearMultiplierOfHealth(health) * 100);
}

export function characterPracticeBlurb(id: CharacterId): string {
  return championSelectBlurb(id);
}

export function startBoostRuleLines(): string[] {
  const boostPct = Math.round((START_BOOST_MULT - 1) * 100);
  return [
    `카운트다운 ${COUNTDOWN_DURATION_SEC}초 동안 악셀(전진)을 누른 시간으로 출발이 갈린다.`,
    `${START_PEDAL_NORMAL_MAX_SEC}초 이하: 일반 출발 · ${START_PEDAL_NORMAL_MAX_SEC}초 초과 ~ ${START_PEDAL_BOOST_MAX_SEC}초 미만: 스타트 부스트 +${boostPct}% (${START_BOOST_HOLD_SEC}초 유지 후 ${START_BOOST_DECAY_SEC}초 감쇠).`,
    `${START_PEDAL_BOOST_MAX_SEC}초 이상 누르면 과열로 ${START_STUN_SEC}초 기절한다. 너무 일찍 오래 밟지 말자.`,
  ];
}

export function driftRuleLines(): string[] {
  const boostPct = Math.round((DRIFT.boostMul - 1) * 100);
  return [
    `코너에서 DRIFT(Shift/Space)와 좌/우 조향을 같이 눌러야 드리프트가 된다. BRAKE와는 별개다.`,
    `드리프트를 ${DRIFT.duration}초 유지한 뒤 떼면 ${DRIFT.boostDuration}초 동안 속도 +${boostPct}% 부스트가 터진다.`,
    `방향키나 DRIFT를 놓치면 감속이 바로 풀린다.`,
  ];
}

export function roseRuleLines(id: CharacterId): string[] {
  const slowPct = Math.round((1 - PICKUP.roseSlow) * 100);
  const tanukiSlow = Math.round((1 - PICKUP.roseSlow) * (1 - TANUKI_ROSE_RELIEF) * 100);
  const tanukiTime = Number((PICKUP.roseSlowTime * (1 - TANUKI_ROSE_RELIEF)).toFixed(2));
  const mine = id === "tanuki"
    ? `지금 캐릭터(클로버너구리)는 장미 감속이 ${tanukiSlow}% · ${tanukiTime}초로 ${Math.round(TANUKI_ROSE_RELIEF * 100)}% 경감된다.`
    : `장미를 밟으면 클로버 ${PICKUP.roseLoss}개를 잃고, ${PICKUP.roseSlowTime}초 동안 속도 -${slowPct}%가 된다.`;
  return [
    mine,
    `클로버너구리는 장미 감속 강도·시간이 ${Math.round(TANUKI_ROSE_RELIEF * 100)}% 줄어든다.`,
    `앞에 있는 빨간 장미를 직접 밟아 효과를 확인하자. 건너뛰기로 넘어갈 수도 있다.`,
  ];
}

export function cloverRuleLines(id: CharacterId): string[] {
  const goal = getCloverRewardThreshold(id);
  return [
    `클로버너구리는 ${TANUKI_CLOVER_GOAL_COUNT}개, 나머지 캐릭터는 ${CLOVER_GOAL_COUNT}개를 모으면 보상이 열린다.`,
    `지금 캐릭터(${getCharacter(id).name}) 목표는 ${goal}개다.`,
    `목표를 채우면 10종 중 서로 다른 2장이 뜨고, 그중 1장을 고른다. A/Z와는 별개다.`,
  ];
}

export function cloverRewardCatalogLines(): string[] {
  return CLOVER_REWARDS.map((reward) => `${reward.icon} ${reward.name} · ${reward.shortHudDesc} — ${reward.codexDesc}`);
}

export function tireWearRuleLines(id: CharacterId): string[] {
  const wear = tireWearPer15s(id);
  const floorPct = Math.round(TIRE_SPEED_FLOOR_RATIO * 100);
  return [
    `${TIRE_PERIODIC_RULE}.`,
    `지금 캐릭터는 ${TIRE_PERIODIC_INTERVAL_SEC}초마다 타이어 -${wear}%다. (곰 -${TIRE_WEAR_PER_15S_BY_CHAR.bear}% · 너구리 -${TIRE_WEAR_PER_15S_BY_CHAR.tanuki}% · 햄 -${TIRE_WEAR_PER_15S_BY_CHAR.hamster}% · 황소 -${TIRE_WEAR_PER_15S_BY_CHAR.bull}%)`,
    `타이어 100% → 속도 ${tireCruisePercent(100)}% · 50% → 속도 ${tireCruisePercent(50)}% · ${TUTORIAL_TIRE_PRACTICE_HEALTH}% → 속도 ${tireCruisePercent(TUTORIAL_TIRE_PRACTICE_HEALTH)}% · 0% → 속도 ${floorPct}%(최저).`,
  ];
}

export function pitRuleLines(): string[] {
  const exitPct = Math.round(PIT_EXIT_SPEED_BONUS * 100);
  return [
    `피트는 닳은 타이어를 고치고, 필요하면 다른 캐릭터로 바톤터치하는 전용 정비소다.`,
    `갈림길의 피트 터널로 들어가면 정비소로 워프한다. 타이어 교체 ${PIT.tireService}초, 캐릭터 교체 ${PIT.characterService}초.`,
    `정비 후 타이어 100%, A 쿨타임 리셋, Z 게이지 유지. 탈출 ${PIT_EXIT_BUFF_DURATION}초 무적 + 속도 +${exitPct}%.`,
  ];
}

export function ultimateChargeRuleLines(): string[] {
  const fallbackPct = Math.round((CLOVER_ULT_FALLBACK_MUL - 1) * 100);
  return [
    `필살기(Z) 게이지는 아래 행동으로 쌓인다. 필살기 지속 중·피트 중·완주 후에는 충전되지 않는다.`,
    `드리프트 부스트 발동 +${ULTIMATE_CHARGE.driftBoost}% · 클로버 획득 +${ULTIMATE_CHARGE.clover}%`,
    `A 스킬 명중 +${ULTIMATE_CHARGE.skillHit}% (1회 시전 상한 +${ULTIMATE_CHARGE.skillHitCap}%) · BRAKE로 A 방어 성공 +${GUARD_ULT_CHARGE}%`,
    `주행 중 매초 +${ULTIMATE_CHARGE.cruisePerSec}% · 3위 이하는 매초 +${ULTIMATE_CHARGE.catchupPerSec}% (튜토리얼은 혼자라 1위 기준 +${ULTIMATE_CHARGE.cruisePerSec}%)`,
    `클로버 보상 필살기 에너지팩 +${CLOVER_ULT_PACK}%. 이미 100%이거나 Z 지속 중이면 ${CLOVER_ULT_FALLBACK_SEC}초 속도 +${fallbackPct}%로 바뀐다.`,
    `클로버너구리 Z의 확정 +${TANUKI_STEAL_GAIN} 클로버는 게이지를 채우지 않는다. AI는 충전량의 ${ULTIMATE_CHARGE.aiMul}배.`,
    `드리프트나 클로버로 게이지를 ${TUTORIAL_GAUGE_PRACTICE_GAIN}% 이상 직접 채우면 100%까지 마저 채워 준다.`,
  ];
}

export function step7TraitLines(id: CharacterId): string[] {
  const guide = getChampionGuide(id);
  const kmh = Math.round(characterBaseKmh(id));
  const wear = tireWearPer15s(id);
  const name = getCharacter(id).name;
  if (id === "bull") {
    return [
      `${name} 고유 특성: ${guide.traitTitle}`,
      `${kmh} km/h · 15초 타이어 -${wear}% · ${guide.traitDetail}`,
      `앞의 연습용 더미 카트에 직접 부딪혀 돌파 가속을 확인하자. 더미는 이 단계에서만 나온다.`,
    ];
  }
  return [
    `${name} 고유 특성: ${guide.traitTitle}`,
    `${kmh} km/h · 15초 타이어 -${wear}% · ${guide.traitDetail}`,
    `특성을 확인한 뒤 A 스킬과 Z 필살기를 이어서 실습한다. 연습용 더미는 이 단계에서만 나온다.`,
  ];
}

export function step7SkillLines(id: CharacterId): string[] {
  const skill = getUniqueSkill(id);
  const guide = getChampionGuide(id);
  return [
    `A 고유 스킬: ${skill.name} · 쿨타임 ${skill.cooldown}초`,
    guide.skillDetail,
    guide.skillPractice,
  ];
}

export function step7UltLines(id: CharacterId): string[] {
  const ult = getUltimate(id);
  const guide = getChampionGuide(id);
  return [
    `Z 필살기: ${ult.name} · 게이지 100%에서 발동 · ${BRAKE_GUARD_RULE}`,
    guide.ultDetail,
    guide.ultPractice,
  ];
}

export function finaleRaceNoteLines(): string[] {
  return [
    "실전은 항상 6명 리버스 그리드이며, 친구들과 캐릭터를 중복 선택할 수 있다.",
    "좌상단은 자기 등수만 보여 주고, 일시정지는 없다. 나가려면 로비로를 누른다.",
    "타이어가 닳으면 피트스톱으로 100% 회복하고, 필요하면 다른 캐릭터로 바톤터치한다.",
    BRAKE_GUARD_RULE,
  ];
}

export function stepRuleLines(
  step: TutorialStepId,
  id: CharacterId,
  sub: "rose" | "clover" | "main" | "trait" | "skill" | "ult" = "main",
): string[] {
  if (step === 1) return startBoostRuleLines();
  if (step === 2) return driftRuleLines();
  if (step === 3) return sub === "clover" ? cloverRuleLines(id) : roseRuleLines(id);
  if (step === 4) return tireWearRuleLines(id);
  if (step === 5) return pitRuleLines();
  if (step === 6) return ultimateChargeRuleLines();
  if (step === 7) {
    if (sub === "skill") return step7SkillLines(id);
    if (sub === "ult") return step7UltLines(id);
    return step7TraitLines(id);
  }
  if (step === 8) return finaleRaceNoteLines();
  return [];
}
