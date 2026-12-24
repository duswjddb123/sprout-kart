import { CLOVER_REWARDS, type CloverRewardDef, type CloverRewardId } from "../config/constants";

export interface CloverOfferContext {
  tireHealth: number;
  ultimateGauge: number;
  ultimateActive: boolean;
  rank: number;
  solo: boolean;
}

function weightOf(id: CloverRewardId, ctx: CloverOfferContext): number {
  if (id === "tire_patch" && ctx.tireHealth >= 95) return 0.28;
  if (id === "ult_pack" && (ctx.ultimateGauge >= 100 || ctx.ultimateActive)) return 0.32;
  if (id === "rose_drop" && ctx.solo) return 0.55;
  if (id === "slipstream" && ctx.rank <= 1) return 0.7;
  return 1;
}

function pickWeighted(pool: CloverRewardDef[], ctx: CloverOfferContext, exclude?: CloverRewardId): CloverRewardDef {
  const choices = pool.filter((item) => item.id !== exclude);
  let total = 0;
  for (const item of choices) total += weightOf(item.id, ctx);
  let roll = Math.random() * Math.max(0.0001, total);
  for (const item of choices) {
    roll -= weightOf(item.id, ctx);
    if (roll <= 0) return item;
  }
  return choices[choices.length - 1] ?? CLOVER_REWARDS[0];
}

export function rollCloverOffer(ctx: CloverOfferContext): [CloverRewardDef, CloverRewardDef] {
  const pool = [...CLOVER_REWARDS];
  const first = pickWeighted(pool, ctx);
  let second = pickWeighted(pool, ctx, first.id);
  if (second.id === first.id) {
    second = pool.find((item) => item.id !== first.id) ?? CLOVER_REWARDS[1];
  }
  return [first, second];
}

export function pickAiCloverReward(choices: readonly CloverRewardDef[], ctx: CloverOfferContext): CloverRewardDef {
  const score = (item: CloverRewardDef): number => {
    if (item.id === "tire_patch" && ctx.tireHealth <= 65) return 100;
    if (ctx.rank <= 1 && (item.id === "rose_drop" || item.id === "gold_shield")) return 80;
    if (ctx.rank >= 2 && (item.id === "hyper_turbo" || item.id === "slipstream")) return 78;
    if (item.id === "ult_pack" && ctx.ultimateGauge < 100 && !ctx.ultimateActive) return 60;
    if (item.id === "tire_cool" && ctx.tireHealth <= 80) return 55;
    if (item.id === "clover_magnet") return 48;
    if (item.id === "skill_overclock") return 46;
    if (item.id === "drift_overdrive") return 44;
    return 30;
  };
  return [...choices].sort((a, b) => score(b) - score(a))[0] ?? choices[0] ?? CLOVER_REWARDS[0];
}
