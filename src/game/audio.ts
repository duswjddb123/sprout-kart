import { createAudioManager, type AudioManager, type BgmScene } from "../audio/audioManager";
import { BGM_DUCK_RATIO } from "../audio/mix";
import { createSfxBank, type CountdownStep, type PitSfxKind, type SfxBank } from "../audio/sfxBank";
import { createSoundEngine, type SoundEngine, type SoundSettings } from "../audio/soundEngine";
import type { CharacterId, TrackId } from "../config/constants";
import { createKartSfxManager, type KartSfxManager } from "../utils/sfxManager";

export type { SoundSettings };
export type { CountdownStep, PitSfxKind };

const LIGHT_DUCK_RATIO = BGM_DUCK_RATIO;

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
  countdown(step?: CountdownStep, elapsedSec?: number): void;
  go(): void;
  setStartRev(held: boolean): void;
  startBoost(): void;
  rouletteTick(): void;
  rouletteLock(): void;
  clover(stack: number): void;
  cloverAwaken(): void;
  itemCast(): void;
  rearWarn(): void;
  hitImpact(): void;
  roseHit(): void;
  hamsterMeteorWhistle(): void;
  hamsterMeteorImpact(): void;
  hamsterGiantFall(): void;
  hamsterGiantImpact(): void;
  hamsterConfuseHit(): void;
  tanukiTornadoWind(): void;
  tanukiThunder(): void;
  tanukiMerge(): void;
  tanukiExplode(): void;
  tanukiStunSpin(): void;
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
  setBgmDuck(on: boolean, ratio?: number): void;
  recoverBgm(): void;
  playSfx(key: string): void;
  playLocalCast(characterId: CharacterId): void;
  playLocalUlt(characterId: CharacterId): void;
  playUlt(characterId: CharacterId, distanceM: number): void;
  playLocalProj(characterId: CharacterId): void;
  playLocalUltProj(characterId: CharacterId): void;
  playUltProj(characterId: CharacterId, distanceM: number): void;
  playLocalDamaged(characterId: CharacterId): void;
  playLocalClover(): void;
  playLocalRose(): void;
  playHitConfirm(): void;
  playEnemyDamaged(characterId: CharacterId, distanceM: number): void;
  tickIncomingWarn(active: boolean, urgency: number): void;
  stopIncomingWarn(): void;
  playShieldDeploy(): void;
  playShieldBlock(): void;
  duckUltBgm(): void;
  playPitBlackhole(kind: PitSfxKind): void;
  stopPitBlackhole(fadeSec?: number): void;
  stopTransientSfx(fadeSec?: number): void;
  onBgmChange(handler: ((settings: { muted: boolean; volume: number }) => void) | null): void;
  dispose(): void;
}

function asCountdownStep(step: number | undefined): CountdownStep {
  if (step === 1 || step === 2 || step === 3) return step;
  return 3;
}

export function createAudio(): RaceAudio {
  let engine: SoundEngine | null = null;
  let bgm: AudioManager | null = null;
  let sfx: SfxBank | null = null;
  let kartSfx: KartSfxManager | null = null;
  try {
    bgm = createAudioManager();
  } catch {
    bgm = null;
  }
  const music = bgm;
  const duckSfx = (durationSec: number): void => {
    music?.duckFor(durationSec);
  };
  try {
    engine = createSoundEngine(duckSfx);
  } catch {
    engine = null;
  }
  const safe = engine;
  const initialMuted = Boolean(safe?.getSettings().muted || music?.getSettings().muted);
  const initialSfx = safe?.getSettings().sfxVolume ?? 0.7;
  try {
    sfx = createSfxBank({ muted: initialMuted, sfxVolume: initialSfx, onSfxPlay: duckSfx });
  } catch {
    sfx = null;
  }
  try {
    kartSfx = createKartSfxManager({ muted: initialMuted, volume: initialSfx });
  } catch {
    kartSfx = null;
  }
  const bank = sfx;
  const voices = kartSfx;
  return {
    unlock() {
      safe?.unlock();
      music?.unlock();
      bank?.unlock();
      voices?.unlock();
    },
    startRace(trackId = "village") {
      bank?.stopAll(0.06);
      safe?.startRace(trackId);
      music?.playBgm(trackId);
    },
    stopRace() {
      bank?.stopAll(0.06);
      safe?.stopRace();
      music?.setDuck(false);
      music?.playBgm("lobby");
    },
    update() {
      safe?.update();
      const fallback = bank?.takeFallback();
      if (fallback === "countdown") safe?.countdown();
      else if (fallback === "go") safe?.go();
    },
    setPaused(paused) {
      safe?.setPaused(paused);
      if (!paused) music?.recover();
    },
    recoverBgm() {
      safe?.unlock();
      music?.recover();
      bank?.unlock();
      voices?.unlock();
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
    countdown(step, elapsedSec = 0) {
      music?.setDuck(true, LIGHT_DUCK_RATIO);
      const next = asCountdownStep(step);
      try {
        if (next === 3 && bank?.playCountdown321(elapsedSec)) return;
        if (next !== 3 && bank?.countdownClipActive()) return;
      } catch {
        /* 카운트다운 파일 재생 실패 시 기존 tick/프로시저럴로 이어간다 */
      }
      if (bank?.playTick(next)) return;
      safe?.countdown();
    },
    go() {
      music?.setDuck(true, LIGHT_DUCK_RATIO);
      bank?.stopTick(0.03);
      try {
        bank?.setStartRev(false);
      } catch {
        /* GO 직전 스타트 홀드음 정지가 출발을 막지 않게 한다 */
      }
      if (bank?.playGo()) return;
      safe?.go();
    },
    setStartRev(held) {
      try {
        bank?.setStartRev(held);
      } catch {
        /* 스타트 대기 효과음 실패가 레이스를 멈추지 않게 한다 */
      }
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
    hamsterMeteorWhistle() {
      music?.duckFor(0.28);
      safe?.hamsterMeteorWhistle();
    },
    hamsterMeteorImpact() {
      music?.duckFor(0.32);
      safe?.hamsterMeteorImpact();
    },
    hamsterGiantFall() {
      music?.duckFor(1.05);
      safe?.hamsterGiantFall();
    },
    hamsterGiantImpact() {
      music?.duckFor(0.9);
      safe?.hamsterGiantImpact();
    },
    hamsterConfuseHit() {
      music?.duckFor(0.35);
      safe?.hamsterConfuseHit();
    },
    tanukiTornadoWind() {
      music?.duckFor(0.42);
      safe?.tanukiTornadoWind();
    },
    tanukiThunder() {
      music?.duckFor(0.38);
      safe?.tanukiThunder();
    },
    tanukiMerge() {
      music?.duckFor(0.55);
      safe?.tanukiMerge();
    },
    tanukiExplode() {
      music?.duckFor(0.95);
      safe?.tanukiExplode();
    },
    tanukiStunSpin() {
      music?.duckFor(0.32);
      safe?.tanukiStunSpin();
    },
    warp() {
      if (bank && !bank.failed("pit-blackhole")) return;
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
      bank?.stopAll(0.06);
      safe?.finish(place);
    },
    setMuted(muted) {
      safe?.setMuted(muted);
      music?.setMuted(muted);
      bank?.setMuted(muted);
      voices?.setMuted(muted);
    },
    setBgmVolume(volume) {
      safe?.setBgmVolume(volume);
      music?.setVolume(volume);
    },
    setSfxVolume(volume) {
      safe?.setSfxVolume(volume);
      bank?.setSfxVolume(volume);
      voices?.setVolume(volume);
    },
    getSettings() {
      const base = safe?.getSettings() ?? { muted: false, bgmVolume: 0.4, sfxVolume: 0.7 };
      const musicSettings = music?.getSettings();
      return {
        muted: Boolean(musicSettings?.muted || base.muted),
        bgmVolume: musicSettings?.volume ?? base.bgmVolume,
        sfxVolume: base.sfxVolume,
      };
    },
    playBgm(scene) {
      music?.playBgm(scene);
    },
    setBgmMuted(muted) {
      music?.setMuted(muted);
      bank?.setMuted(muted || Boolean(safe?.getSettings().muted));
      voices?.setMuted(muted || Boolean(safe?.getSettings().muted));
    },
    setBgmDuck(on, ratio) {
      music?.setDuck(on, ratio);
      if (!on) music?.recover();
    },
    playLocalCast(characterId) {
      voices?.playLocalCast(characterId);
    },
    playLocalUlt(characterId) {
      voices?.playLocalUlt(characterId);
    },
    playUlt(characterId, distanceM) {
      voices?.playUlt(characterId, distanceM);
    },
    playLocalProj(characterId) {
      voices?.playLocalProj(characterId);
    },
    playLocalUltProj(characterId) {
      voices?.playLocalUltProj(characterId);
    },
    playUltProj(characterId, distanceM) {
      voices?.playUltProj(characterId, distanceM);
    },
    playLocalDamaged(characterId) {
      voices?.playLocalDamaged(characterId);
    },
    playLocalClover() {
      voices?.playLocalClover();
    },
    playLocalRose() {
      voices?.playLocalRose();
    },
    playHitConfirm() {
      voices?.playHitConfirm();
    },
    playEnemyDamaged(characterId, distanceM) {
      voices?.playEnemyDamaged(characterId, distanceM);
    },
    tickIncomingWarn(active, urgency) {
      voices?.tickIncomingWarn(active, urgency);
    },
    stopIncomingWarn() {
      voices?.stopIncomingWarn();
    },
    playShieldDeploy() {
      voices?.playShieldDeploy();
    },
    playShieldBlock() {
      voices?.playShieldBlock();
    },
    duckUltBgm() {
      music?.duckUlt();
    },
    playSfx(key) {
      if (key === "pit_tunnel" || key === "pit_blackhole" || key === "pit_blackhole_enter") {
        music?.setDuck(true, LIGHT_DUCK_RATIO);
        bank?.playPit("enter");
        return;
      }
      if (key === "pit_blackhole_exit") {
        music?.setDuck(true, LIGHT_DUCK_RATIO);
        bank?.playPit("exit");
        return;
      }
      if (key === "ult_cast") {
        music?.duckFor(0.45);
        safe?.itemCast();
        return;
      }
      if (key === "ult_bear_thunder") {
        music?.duckFor(0.55);
        safe?.bearThunder();
        return;
      }
      if (key === "ult_bear_crystal") {
        music?.duckFor(0.35);
        safe?.bearCrystal();
        return;
      }
      music?.playSfx(key);
    },
    playPitBlackhole(kind) {
      music?.setDuck(true, LIGHT_DUCK_RATIO);
      bank?.playPit(kind);
    },
    stopPitBlackhole(fadeSec = 0.18) {
      bank?.stopPit(fadeSec);
    },
    stopTransientSfx(fadeSec = 0.06) {
      bank?.stopAll(fadeSec);
    },
    onBgmChange(handler) {
      music?.onChange(handler);
    },
    dispose() {
      voices?.dispose();
      bank?.dispose();
      safe?.dispose();
      music?.dispose();
    },
  };
}
