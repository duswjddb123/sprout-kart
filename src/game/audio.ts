import { createSoundEngine, type SoundEngine, type SoundSettings } from "../audio/soundEngine";
import type { TrackId } from "../config/constants";

export type { SoundSettings };

/** 기존 훅을 유지하면서 프로시저럴 사운드 엔진으로 연결한다. */
export interface RaceAudio {
  unlock(): void;
  startRace(trackId?: TrackId): void;
  stopRace(): void;
  update(): void;
  setPaused(paused: boolean): void;
  engine(speed: number, drifting: boolean, boosting: boolean, driftAmount?: number): void;
  drift(): void;
  driftTier(tier: 1 | 2 | 3): void;
  boost(): void;
  hit(): void;
  wallHit(): void;
  kartHit(): void;
  ui(): void;
  countdown(): void;
  go(): void;
  startBoost(): void;
  rouletteTick(): void;
  rouletteLock(): void;
  clover(stack: number): void;
  cloverAwaken(): void;
  itemCast(): void;
  rearWarn(): void;
  hitImpact(): void;
  roseHit(): void;
  warp(): void;
  transform(): void;
  exitBoost(): void;
  finalLap(): void;
  finish(place?: number): void;
  setMuted(muted: boolean): void;
  setBgmVolume(volume: number): void;
  setSfxVolume(volume: number): void;
  getSettings(): SoundSettings;
  dispose(): void;
}

export function createAudio(): RaceAudio {
  let engine: SoundEngine | null = null;
  try {
    engine = createSoundEngine();
  } catch {
    engine = null;
  }
  const safe = engine;
  return {
    unlock() {
      safe?.unlock();
    },
    startRace(trackId = "village") {
      safe?.startRace(trackId);
    },
    stopRace() {
      safe?.stopRace();
    },
    update() {
      safe?.update();
    },
    setPaused(paused) {
      safe?.setPaused(paused);
    },
    engine(speed, drifting, boosting, driftAmount = 0) {
      safe?.engine(speed, drifting, boosting, driftAmount);
    },
    drift() {
      safe?.drift();
    },
    driftTier(tier) {
      safe?.driftTier(tier);
    },
    boost() {
      safe?.boost();
    },
    hit() {
      safe?.wallHit();
    },
    wallHit() {
      safe?.wallHit();
    },
    kartHit() {
      safe?.kartHit();
    },
    ui() {
      safe?.ui();
    },
    countdown() {
      safe?.countdown();
    },
    go() {
      safe?.go();
    },
    startBoost() {
      safe?.startBoost();
    },
    rouletteTick() {
      safe?.rouletteTick();
    },
    rouletteLock() {
      safe?.rouletteLock();
    },
    clover(stack) {
      safe?.clover(stack);
    },
    cloverAwaken() {
      safe?.cloverAwaken();
    },
    itemCast() {
      safe?.itemCast();
    },
    rearWarn() {
      safe?.rearWarn();
    },
    hitImpact() {
      safe?.hitImpact();
    },
    roseHit() {
      safe?.roseHit();
    },
    warp() {
      safe?.warp();
    },
    transform() {
      safe?.transform();
    },
    exitBoost() {
      safe?.exitBoost();
    },
    finalLap() {
      safe?.finalLap();
    },
    finish(place = 2) {
      safe?.finish(place);
    },
    setMuted(muted) {
      safe?.setMuted(muted);
    },
    setBgmVolume(volume) {
      safe?.setBgmVolume(volume);
    },
    setSfxVolume(volume) {
      safe?.setSfxVolume(volume);
    },
    getSettings() {
      return safe?.getSettings() ?? { muted: false, bgmVolume: 0.42, sfxVolume: 0.7 };
    },
    dispose() {
      safe?.dispose();
    },
  };
}
