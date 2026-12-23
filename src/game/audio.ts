import { createAudioManager, type AudioManager, type BgmScene } from "../audio/audioManager";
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
  playBgm(scene: BgmScene): void;
  setBgmMuted(muted: boolean): void;
  setBgmDuck(on: boolean): void;
  playSfx(key: string): void;
  onBgmChange(handler: ((settings: { muted: boolean; volume: number }) => void) | null): void;
  dispose(): void;
}

export function createAudio(): RaceAudio {
  let engine: SoundEngine | null = null;
  let bgm: AudioManager | null = null;
  try {
    engine = createSoundEngine();
  } catch {
    engine = null;
  }
  try {
    bgm = createAudioManager();
  } catch {
    bgm = null;
  }
  const safe = engine;
  const music = bgm;
  return {
    unlock() {
      safe?.unlock();
      music?.unlock();
    },
    startRace(trackId = "village") {
      safe?.startRace(trackId);
      music?.playBgm(trackId);
    },
    stopRace() {
      safe?.stopRace();
      music?.setDuck(false);
      music?.playBgm("lobby");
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
      music?.setMuted(muted);
    },
    setBgmVolume(volume) {
      safe?.setBgmVolume(volume);
      music?.setVolume(volume);
    },
    setSfxVolume(volume) {
      safe?.setSfxVolume(volume);
    },
    getSettings() {
      const base = safe?.getSettings() ?? { muted: false, bgmVolume: 0.4, sfxVolume: 0.7 };
      const musicSettings = music?.getSettings();
      return {
        muted: musicSettings?.muted ?? base.muted,
        bgmVolume: musicSettings?.volume ?? base.bgmVolume,
        sfxVolume: base.sfxVolume,
      };
    },
    playBgm(scene) {
      music?.playBgm(scene);
    },
    setBgmMuted(muted) {
      music?.setMuted(muted);
    },
    setBgmDuck(on) {
      music?.setDuck(on);
    },
    playSfx(key) {
      music?.playSfx(key);
    },
    onBgmChange(handler) {
      music?.onChange(handler);
    },
    dispose() {
      safe?.dispose();
      music?.dispose();
    },
  };
}
