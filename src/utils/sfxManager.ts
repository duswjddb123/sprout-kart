import type { CharacterId } from "../config/constants";

export type SfxCharKey = "bear" | "hamster" | "raccoon" | "bull";

export interface KartSfxManager {
  unlock: () => void;
  preload: () => void;
  setMuted: (muted: boolean) => void;
  setVolume: (volume: number) => void;
  playLocalCast: (characterId: CharacterId) => void;
  playLocalUlt: (characterId: CharacterId) => void;
  playUlt: (characterId: CharacterId, distanceM: number) => void;
  playLocalProj: (characterId: CharacterId) => void;
  playLocalUltProj: (characterId: CharacterId) => void;
  playUltProj: (characterId: CharacterId, distanceM: number) => void;
  playLocalDamaged: (characterId: CharacterId) => void;
  playLocalClover: () => void;
  playLocalRose: () => void;
  playHitConfirm: () => void;
  playEnemyDamaged: (characterId: CharacterId, distanceM: number) => void;
  playWarningBeep: (rate?: number, gain?: number) => void;
  tickIncomingWarn: (active: boolean, urgency: number) => void;
  stopIncomingWarn: () => void;
  playShieldDeploy: () => void;
  playShieldBlock: () => void;
  dispose: () => void;
}

const HIT_MIN_DIST_M = 10;
const HIT_MAX_DIST_M = 70;
const THROTTLE_SEC = 0.1;
const WARN_SHIELD_THROTTLE_SEC = 0.08;
const CLOVER_COMBO_SEC = 1.5;
const CLOVER_RATES = [1, 1.08, 1.16, 1.24, 1.32, 1.35] as const;
const ULT_PROJ_DELAY_SEC = 0.2;
const SILENCE = 0.0001;
const WARN_BEEP_SLOW_SEC = 0.32;
const WARN_BEEP_FAST_SEC = 0.16;
const WARN_BEEP_RATE_MIN = 1;
const WARN_BEEP_RATE_MAX = 1.18;
const TRIM_STEMS = new Set(["sfx_warning_beep", "sfx_shield_block"]);

const SHARED_FILES = ["sfx_hit_confirm", "sfx_clover_pickup", "sfx_rose_step", "sfx_warning_beep", "sfx_shield_block"] as const;
const CHAR_KEYS: readonly SfxCharKey[] = ["bear", "hamster", "raccoon", "bull"];
const CHAR_SUFFIXES = ["vo_cast", "vo_damaged", "vo_ult", "sfx_proj", "sfx_ult_proj"] as const;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function sfxCharKey(characterId: CharacterId): SfxCharKey {
  return characterId === "tanuki" ? "raccoon" : characterId;
}

export function enemyDamagedVolume(distanceM: number): number {
  if (!Number.isFinite(distanceM) || distanceM >= HIT_MAX_DIST_M) return 0;
  if (distanceM <= HIT_MIN_DIST_M) return 1;
  return 1 - (distanceM - HIT_MIN_DIST_M) / (HIT_MAX_DIST_M - HIT_MIN_DIST_M);
}

function audioContextCtor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  return window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext || null;
}

function decodeBuffer(ctx: AudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  const copy = data.slice(0);
  return new Promise((resolve, reject) => {
    const maybe = ctx.decodeAudioData(copy, resolve, reject);
    if (maybe && typeof maybe.then === "function") void maybe.then(resolve, reject);
  });
}

function clipUrls(stem: string): string[] {
  const base = import.meta.env.BASE_URL || "./";
  return [`${base}assets/sfx/${stem}.mp3`, `${base}assets/sfx/${stem}.mp3.mp3`];
}

async function fetchClip(stem: string): Promise<ArrayBuffer | null> {
  for (const url of clipUrls(stem)) {
    try {
      const response = await fetch(url);
      if (!response.ok) continue;
      return await response.arrayBuffer();
    } catch {
      /* 다음 후보 경로를 시도한다 */
    }
  }
  return null;
}

function allStems(): string[] {
  const stems: string[] = [...SHARED_FILES];
  for (const key of CHAR_KEYS) {
    for (const suffix of CHAR_SUFFIXES) stems.push(`${key}_${suffix}`);
  }
  return stems;
}

function trimSilence(audio: AudioContext, buffer: AudioBuffer): AudioBuffer {
  const threshold = 0.012;
  const pad = Math.max(1, Math.floor(buffer.sampleRate * 0.008));
  let start = buffer.length;
  let end = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i += 1) {
      if (Math.abs(data[i] ?? 0) < threshold) continue;
      if (i < start) start = i;
      if (i > end) end = i;
    }
  }
  if (start >= end) return buffer;
  start = Math.max(0, start - pad);
  end = Math.min(buffer.length - 1, end + pad);
  if (start === 0 && end === buffer.length - 1) return buffer;
  const length = end - start + 1;
  const trimmed = audio.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    trimmed.copyToChannel(buffer.getChannelData(channel).subarray(start, end + 1), channel);
  }
  return trimmed;
}

export function createKartSfxManager(initial?: { muted?: boolean; volume?: number }): KartSfxManager {
  const Ctor = audioContextCtor();
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let muted = Boolean(initial?.muted);
  let volume = clamp01(initial?.volume ?? 0.7);
  let unlocked = false;
  let disposed = false;
  let preloadStarted = false;
  const buffers = new Map<string, AudioBuffer>();
  const failed = new Set<string>();
  const lastPlayAt = new Map<string, number>();
  let cloverCombo = 0;
  let cloverLastAt = -Infinity;
  let warnActive = false;
  let warnNextAt = 0;
  const ultProjTimers = new Set<number>();
  const pending: { stem: string; gain: number; rate: number; throttleKey: string; throttle: boolean }[] = [];

  const ensureGraph = (): AudioContext | null => {
    if (disposed || !Ctor) return null;
    if (ctx && master) return ctx;
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : volume;
      master.connect(ctx.destination);
      return ctx;
    } catch {
      ctx = null;
      master = null;
      return null;
    }
  };

  const applyMaster = (): void => {
    if (!master) return;
    master.gain.value = muted ? 0 : volume;
  };

  const unlock = (): void => {
    const audio = ensureGraph();
    if (!audio) return;
    unlocked = true;
    if (audio.state === "suspended") {
      void audio.resume().then(() => flushPending()).catch(() => undefined);
    } else {
      flushPending();
    }
    try {
      const buffer = audio.createBuffer(1, 1, audio.sampleRate || 22050);
      const src = audio.createBufferSource();
      const gate = audio.createGain();
      gate.gain.value = 0;
      src.buffer = buffer;
      src.connect(gate);
      gate.connect(audio.destination);
      src.start(0);
    } catch {
      /* 잠금 해제 킥 실패는 무시한다 */
    }
    preload();
  };

  const onGesture = (): void => {
    unlock();
  };

  const throttled = (key: string, windowSec = THROTTLE_SEC): boolean => {
    const now = performance.now() / 1000;
    const prev = lastPlayAt.get(key) ?? -Infinity;
    if (now - prev < windowSec) return true;
    lastPlayAt.set(key, now);
    return false;
  };

  const playFallback = (kind: "warn" | "shield", gain: number, rate: number): void => {
    if (disposed || muted || gain <= SILENCE) return;
    const audio = ensureGraph();
    if (!audio || !master) return;
    if (audio.state !== "running") {
      if (unlocked) void audio.resume().catch(() => undefined);
      return;
    }
    try {
      const now = audio.currentTime;
      const out = audio.createGain();
      out.connect(master);
      if (kind === "warn") {
        const osc = audio.createOscillator();
        const env = audio.createGain();
        osc.type = "square";
        osc.frequency.value = 1480 * rate;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(Math.max(0.0002, clamp01(gain) * 0.22), now + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
        osc.connect(env);
        env.connect(out);
        osc.start(now);
        osc.stop(now + 0.08);
        osc.onended = () => {
          try {
            osc.disconnect();
            env.disconnect();
            out.disconnect();
          } catch {
            /* already disconnected */
          }
        };
        return;
      }
      const freqs = [880, 1320, 1760];
      for (const freq of freqs) {
        const osc = audio.createOscillator();
        const env = audio.createGain();
        osc.type = "sine";
        osc.frequency.value = freq * rate;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(Math.max(0.0002, clamp01(gain) * 0.18), now + 0.01);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
        osc.connect(env);
        env.connect(out);
        osc.start(now);
        osc.stop(now + 0.22);
      }
      window.setTimeout(() => {
        try {
          out.disconnect();
        } catch {
          /* already disconnected */
        }
      }, 260);
    } catch {
      /* 폴백 재생 실패는 건너뛴다 */
    }
  };

  const playClipOrFallback = (stem: string, kind: "warn" | "shield", gain: number, rate: number, throttleKey: string): void => {
    if (disposed || muted || gain <= SILENCE) return;
    if (throttled(throttleKey, WARN_SHIELD_THROTTLE_SEC)) return;
    if (buffers.has(stem)) {
      playStem(stem, gain, rate, throttleKey, false);
      return;
    }
    playFallback(kind, gain, rate);
  };

  const flushPending = (): void => {
    if (disposed || pending.length === 0) return;
    const queued = pending.splice(0, pending.length);
    for (const item of queued) playStem(item.stem, item.gain, item.rate, item.throttleKey, item.throttle);
  };

  const playStem = (stem: string, gain = 1, rate = 1, throttleKey = stem, throttle = true): void => {
    if (disposed || muted || gain <= SILENCE) return;
    if (throttle && throttled(throttleKey)) return;
    const audio = ensureGraph();
    const buffer = buffers.get(stem);
    if (!audio || !master) return;
    if (!buffer) {
      if (!failed.has(stem) && pending.length < 12) pending.push({ stem, gain, rate, throttleKey, throttle: false });
      return;
    }
    if (audio.state !== "running") {
      if (unlocked) {
        pending.push({ stem, gain, rate, throttleKey, throttle: false });
        void audio.resume().then(() => flushPending()).catch(() => undefined);
      }
      return;
    }
    try {
      const src = audio.createBufferSource();
      const node = audio.createGain();
      src.buffer = buffer;
      src.playbackRate.value = Math.max(0.5, Math.min(1.5, rate));
      node.gain.value = clamp01(gain);
      src.connect(node);
      node.connect(master);
      src.start(0);
      src.onended = () => {
        try {
          src.disconnect();
          node.disconnect();
        } catch {
          /* already disconnected */
        }
      };
    } catch {
      /* 개별 재생 실패는 건너뛴다 */
    }
  };

  const preload = (): void => {
    if (preloadStarted || disposed) return;
    preloadStarted = true;
    const audio = ensureGraph();
    if (!audio) return;
    for (const stem of allStems()) {
      void (async () => {
        try {
          const data = await fetchClip(stem);
          if (!data || disposed) {
            failed.add(stem);
            for (let i = pending.length - 1; i >= 0; i -= 1) {
              if (pending[i]?.stem === stem) pending.splice(i, 1);
            }
            return;
          }
          const decoded = await decodeBuffer(audio, data);
          const buffer = TRIM_STEMS.has(stem) ? trimSilence(audio, decoded) : decoded;
          if (!disposed) {
            buffers.set(stem, buffer);
            flushPending();
          }
        } catch {
          failed.add(stem);
          for (let i = pending.length - 1; i >= 0; i -= 1) {
            if (pending[i]?.stem === stem) pending.splice(i, 1);
          }
        }
      })();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("pointerdown", onGesture, { passive: true });
    window.addEventListener("touchstart", onGesture, { passive: true });
    window.addEventListener("click", onGesture);
  }

  preload();

  return {
    unlock,
    preload,
    setMuted(next) {
      muted = next;
      applyMaster();
    },
    setVolume(next) {
      volume = clamp01(next);
      applyMaster();
    },
    playLocalCast(characterId) {
      playStem(`${sfxCharKey(characterId)}_vo_cast`, 1);
    },
    playLocalUlt(characterId) {
      playStem(`${sfxCharKey(characterId)}_vo_ult`, 1);
    },
    playUlt(characterId, distanceM) {
      const gain = enemyDamagedVolume(distanceM);
      if (gain <= 0) return;
      playStem(`${sfxCharKey(characterId)}_vo_ult`, gain, 1, `${sfxCharKey(characterId)}_vo_ult`);
    },
    playLocalProj(characterId) {
      playStem(`${sfxCharKey(characterId)}_sfx_proj`, 1);
    },
    playLocalUltProj(characterId) {
      this.playUltProj(characterId, 0);
    },
    playUltProj(characterId, distanceM) {
      const gain = enemyDamagedVolume(distanceM);
      if (gain <= 0) return;
      const key = sfxCharKey(characterId);
      const timer = window.setTimeout(() => {
        ultProjTimers.delete(timer);
        playStem(`${key}_sfx_ult_proj`, gain, 1, `${key}_sfx_ult_proj`);
      }, ULT_PROJ_DELAY_SEC * 1000);
      ultProjTimers.add(timer);
    },
    playLocalDamaged(characterId) {
      playStem(`${sfxCharKey(characterId)}_vo_damaged`, 1, 1, "local_vo_damaged");
    },
    playLocalClover() {
      const now = performance.now() / 1000;
      cloverCombo = now - cloverLastAt <= CLOVER_COMBO_SEC ? Math.min(CLOVER_RATES.length - 1, cloverCombo + 1) : 0;
      cloverLastAt = now;
      playStem("sfx_clover_pickup", 1, CLOVER_RATES[cloverCombo] ?? 1, "sfx_clover_pickup", false);
    },
    playLocalRose() {
      playStem("sfx_rose_step", 1);
    },
    playHitConfirm() {
      playStem("sfx_hit_confirm", 1, 1, "sfx_hit_confirm");
    },
    playEnemyDamaged(characterId, distanceM) {
      const gain = enemyDamagedVolume(distanceM);
      if (gain <= 0) return;
      playStem(`${sfxCharKey(characterId)}_vo_damaged`, gain, 1, "enemy_vo_damaged");
    },
    playWarningBeep(rate = 1, gain = 1) {
      playClipOrFallback("sfx_warning_beep", "warn", gain, rate, "sfx_warning_beep");
    },
    tickIncomingWarn(active, urgency) {
      if (!active) {
        warnActive = false;
        warnNextAt = 0;
        return;
      }
      const now = performance.now() / 1000;
      const u = clamp01(urgency);
      const interval = WARN_BEEP_SLOW_SEC + (WARN_BEEP_FAST_SEC - WARN_BEEP_SLOW_SEC) * u;
      const rate = WARN_BEEP_RATE_MIN + (WARN_BEEP_RATE_MAX - WARN_BEEP_RATE_MIN) * u;
      if (!warnActive) {
        warnActive = true;
        warnNextAt = now;
      }
      if (now + 1e-4 < warnNextAt) return;
      warnNextAt = now + interval;
      this.playWarningBeep(rate, 0.9);
    },
    stopIncomingWarn() {
      warnActive = false;
      warnNextAt = 0;
    },
    playShieldDeploy() {
      playClipOrFallback("sfx_shield_block", "shield", 0.65, 0.85, "sfx_shield_deploy");
    },
    playShieldBlock() {
      playClipOrFallback("sfx_shield_block", "shield", 1, 1.15, "sfx_shield_block");
    },
    dispose() {
      disposed = true;
      pending.length = 0;
      warnActive = false;
      for (const timer of ultProjTimers) window.clearTimeout(timer);
      ultProjTimers.clear();
      if (typeof window !== "undefined") {
        window.removeEventListener("pointerdown", onGesture);
        window.removeEventListener("touchstart", onGesture);
        window.removeEventListener("click", onGesture);
      }
      try {
        master?.disconnect();
      } catch {
        /* ignore */
      }
      if (ctx) void ctx.close().catch(() => undefined);
      ctx = null;
      master = null;
      buffers.clear();
    },
  };
}

export const KART_SFX_HIT_MIN_DIST_M = HIT_MIN_DIST_M;
export const KART_SFX_HIT_MAX_DIST_M = HIT_MAX_DIST_M;
