/** SFX 출력 배율. 슬라이더 0~1은 유지하고 실제 게인만 끌어올린다. */
export const SFX_OUTPUT_BOOST = 2.5;

/** 효과음 재생 중 BGM을 낮춘다. 0으로 고정되지 않도록 하한 0.25를 둔다. */
export const BGM_DUCK_RATIO = 0.25;
export const BGM_DUCK_FLOOR = 0.25;
export const BGM_DUCK_ATTACK_SEC = 0.05;
export const BGM_DUCK_RELEASE_SEC = 0.32;

export const SFX_LIMITER = {
  threshold: -8,
  knee: 10,
  ratio: 16,
  attack: 0.003,
  release: 0.18,
} as const;

export function connectSfxLimiter(ctx: AudioContext, input: AudioNode, output: AudioNode): DynamicsCompressorNode {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = SFX_LIMITER.threshold;
  limiter.knee.value = SFX_LIMITER.knee;
  limiter.ratio.value = SFX_LIMITER.ratio;
  limiter.attack.value = SFX_LIMITER.attack;
  limiter.release.value = SFX_LIMITER.release;
  input.connect(limiter);
  limiter.connect(output);
  return limiter;
}
