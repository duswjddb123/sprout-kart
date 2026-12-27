import { COUNTDOWN_DURATION_SEC } from "../config/constants";
import { SFX_OUTPUT_BOOST, connectSfxLimiter } from "./mix";

export type SfxClipId = "tick" | "go-pop" | "pit-blackhole" | "countdown-321" | "tractor-rev";
export type PitSfxKind = "enter" | "exit";
export type CountdownStep = 1 | 2 | 3;
export type SfxFallbackCue = "countdown" | "go";

export interface SfxBank {
  unlock: () => void;
  preload: () => void;
  playTick: (step: CountdownStep) => boolean;
  playCountdown321: (elapsedSec?: number) => boolean;
  countdownClipActive: () => boolean;
  playGo: () => boolean;
  playPit: (kind: PitSfxKind) => boolean;
  setStartRev: (held: boolean) => void;
  stopTick: (fadeSec?: number) => void;
  stopPit: (fadeSec?: number) => void;
  stopAll: (fadeSec?: number) => void;
  setMuted: (muted: boolean) => void;
  setSfxVolume: (volume: number) => void;
  isReady: (id: SfxClipId) => boolean;
  failed: (id: SfxClipId) => boolean;
  takeFallback: () => SfxFallbackCue | null;
  dispose: () => void;
}

const CLIP_FILES: Record<SfxClipId, string> = {
  tick: "tick.mp3",
  "go-pop": "go-pop.mp3",
  "pit-blackhole": "pit-blackhole.mp3",
  "countdown-321": "countdown_321.mp3",
  "tractor-rev": "tractor_rev_start.mp3",
};

const TICK_CURVE: Record<CountdownStep, { rate: number; gain: number }> = {
  3: { rate: 1, gain: 0.85 },
  2: { rate: 1.07, gain: 0.92 },
  1: { rate: 1.15, gain: 1 },
};

const PIT_CURVE: Record<PitSfxKind, { rate: number; gain: number }> = {
  enter: { rate: 0.98, gain: 1 },
  exit: { rate: 1.19, gain: 0.85 },
};

const SILENCE = 0.0001;
const ATTACK_SEC = 0.004;
const COUNTDOWN_GAIN = 0.95;
const TRACTOR_GAIN = 0.72;
const TRACTOR_FADE_SEC = 0.1;
const COUNTDOWN_RATE_MIN = 0.8;
const COUNTDOWN_RATE_MAX = 1.6;

interface Voice {
  id: SfxClipId;
  src: AudioBufferSourceNode;
  gain: GainNode;
  stopped: boolean;
}

interface PendingPlay {
  id: SfxClipId;
  rate: number;
  gain: number;
  fadeInSec: number;
  offset?: number;
  loop?: boolean;
  elapsedSec?: number;
  requestedAt?: number;
}

interface SpawnOpts {
  offset?: number;
  loop?: boolean;
  duckSec?: number;
}

interface CountdownSync {
  offset: number;
  rate: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function isRootClip(id: SfxClipId): boolean {
  return id === "countdown-321" || id === "tractor-rev";
}

function clipUrls(id: SfxClipId): string[] {
  const base = import.meta.env.BASE_URL || "./";
  const file = CLIP_FILES[id];
  if (isRootClip(id)) {
    return [
      `${base}assets/audio/${file}`,
      `${base}assets/audio/sfx/${file}`,
      `${base}audio/${file}`,
      `${base}audio/sfx/${file}`,
    ];
  }
  return [`${base}assets/audio/sfx/${file}`, `${base}audio/sfx/${file}`];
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

async function fetchClip(id: SfxClipId): Promise<ArrayBuffer | null> {
  for (const url of clipUrls(id)) {
    try {
      const response = await fetch(url);
      if (!response.ok) continue;
      return await response.arrayBuffer();
    } catch {
      /* try next candidate */
    }
  }
  return null;
}

function sampleAt(buffer: AudioBuffer, index: number): number {
  const channels = buffer.numberOfChannels;
  if (channels <= 0) return 0;
  let sum = 0;
  for (let c = 0; c < channels; c += 1) sum += buffer.getChannelData(c)[index] ?? 0;
  return sum / channels;
}

function countdownPlayback(buffer: AudioBuffer): CountdownSync {
  const fallbackRate = clamp(buffer.duration / Math.max(0.5, COUNTDOWN_DURATION_SEC), COUNTDOWN_RATE_MIN, COUNTDOWN_RATE_MAX);
  try {
    const sr = buffer.sampleRate || 22050;
    const win = Math.max(1, Math.floor(sr * 0.02));
    const energies: number[] = [];
    for (let i = 0; i < buffer.length; i += win) {
      const end = Math.min(buffer.length, i + win);
      let sum = 0;
      for (let j = i; j < end; j += 1) {
        const sample = sampleAt(buffer, j);
        sum += sample * sample;
      }
      energies.push(Math.sqrt(sum / Math.max(1, end - i)));
    }
    let peak = 0.0001;
    for (const energy of energies) peak = Math.max(peak, energy);
    const thresh = peak * 0.28;
    const onsets: number[] = [];
    let armed = true;
    for (let i = 0; i < energies.length; i += 1) {
      if (armed && energies[i] >= thresh) {
        onsets.push((i * win) / sr);
        armed = false;
      } else if (!armed && energies[i] < thresh * 0.55) {
        armed = true;
      }
    }
    if (onsets.length >= 3) {
      const first = onsets[0];
      const third = onsets[2];
      const span = Math.max(0.4, third - first);
      return {
        offset: Math.max(0, first - 0.02),
        rate: clamp(span / 2, COUNTDOWN_RATE_MIN, COUNTDOWN_RATE_MAX),
      };
    }
    let firstAudible = 0;
    let lastAudible = buffer.duration;
    for (let i = 0; i < energies.length; i += 1) {
      if (energies[i] >= thresh * 0.7) {
        firstAudible = (i * win) / sr;
        break;
      }
    }
    for (let i = energies.length - 1; i >= 0; i -= 1) {
      if (energies[i] >= thresh * 0.7) {
        lastAudible = Math.min(buffer.duration, ((i + 1) * win) / sr);
        break;
      }
    }
    const active = Math.max(0.5, lastAudible - firstAudible);
    return {
      offset: Math.max(0, firstAudible - 0.02),
      rate: clamp(active / Math.max(0.5, COUNTDOWN_DURATION_SEC), COUNTDOWN_RATE_MIN, COUNTDOWN_RATE_MAX),
    };
  } catch {
    return { offset: 0, rate: fallbackRate };
  }
}

export function createSfxBank(initial?: { muted?: boolean; sfxVolume?: number; onSfxPlay?: (durationSec: number) => void }): SfxBank {
  const Ctor = audioContextCtor();
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let limiter: DynamicsCompressorNode | null = null;
  const onSfxPlay = initial?.onSfxPlay;
  let muted = Boolean(initial?.muted);
  let sfxVolume = clamp01(initial?.sfxVolume ?? 0.7);
  let unlocked = false;
  let hidden = false;
  let disposed = false;
  let retriedAfterUnlock = false;
  const buffers = new Map<SfxClipId, AudioBuffer>();
  const failed = new Set<SfxClipId>();
  const loading = new Map<SfxClipId, Promise<void>>();
  const voices: Voice[] = [];
  let pendingTick: PendingPlay | null = null;
  let pendingGo: PendingPlay | null = null;
  let pendingPit: PendingPlay | null = null;
  let pendingCountdown: PendingPlay | null = null;
  let pendingTractor: PendingPlay | null = null;
  let tractorWanted = false;
  let fallbackCue: SfxFallbackCue | null = null;

  const applyMaster = (rampSec = 0): void => {
    if (!ctx || !master) return;
    const target = muted || hidden ? 0 : sfxVolume * SFX_OUTPUT_BOOST;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    const current = Math.max(SILENCE, master.gain.value);
    master.gain.setValueAtTime(current, t);
    if (rampSec <= 0) master.gain.setValueAtTime(Math.max(0, target), t);
    else master.gain.linearRampToValueAtTime(Math.max(0, target), t + rampSec);
  };

  const ensure = (): AudioContext | null => {
    if (disposed || !Ctor) return null;
    if (ctx && master) return ctx;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
    master = ctx.createGain();
    master.gain.value = muted || hidden ? 0 : sfxVolume * SFX_OUTPUT_BOOST;
    limiter = connectSfxLimiter(ctx, master, ctx.destination);
    return ctx;
  };

  const kickSilent = (audio: AudioContext): void => {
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
      /* ignore unlock kick failures */
    }
  };

  const running = (): boolean => Boolean(ctx && ctx.state === "running" && !hidden);

  const disconnectVoice = (voice: Voice): void => {
    try {
      voice.src.disconnect();
      voice.gain.disconnect();
    } catch {
      /* already disconnected */
    }
  };

  const fadeVoice = (voice: Voice, fadeSec: number): void => {
    if (voice.stopped || !ctx) return;
    voice.stopped = true;
    const t = ctx.currentTime;
    const fade = Math.max(0.012, fadeSec);
    try {
      const current = Math.max(SILENCE, voice.gain.gain.value);
      voice.gain.gain.cancelScheduledValues(t);
      voice.gain.gain.setValueAtTime(current, t);
      voice.gain.gain.exponentialRampToValueAtTime(SILENCE, t + fade);
      voice.src.stop(t + fade + 0.02);
    } catch {
      try {
        voice.src.stop();
      } catch {
        /* already stopped */
      }
      disconnectVoice(voice);
    }
  };

  const stopId = (id: SfxClipId, fadeSec: number): void => {
    for (const voice of voices) {
      if (voice.id === id) fadeVoice(voice, fadeSec);
    }
  };

  const voiceLive = (id: SfxClipId): boolean => voices.some((voice) => voice.id === id && !voice.stopped);

  const spawn = (id: SfxClipId, buffer: AudioBuffer, rate: number, gain: number, fadeInSec: number, opts?: SpawnOpts): void => {
    const audio = ensure();
    if (!audio || !master || muted || hidden) return;
    const src = audio.createBufferSource();
    const node = audio.createGain();
    src.buffer = buffer;
    src.loop = Boolean(opts?.loop);
    src.playbackRate.value = Math.max(0.25, rate);
    const t = audio.currentTime;
    const peak = Math.max(SILENCE, gain);
    const offset = clamp(opts?.offset ?? 0, 0, Math.max(0, buffer.duration - 0.01));
    node.gain.setValueAtTime(SILENCE, t);
    node.gain.exponentialRampToValueAtTime(peak, t + Math.max(ATTACK_SEC, fadeInSec));
    src.connect(node);
    node.connect(master);
    const voice: Voice = { id, src, gain: node, stopped: false };
    voices.push(voice);
    const playDur = opts?.loop
      ? (opts.duckSec ?? 0.45)
      : Math.max(0.05, (buffer.duration - offset) / Math.max(0.25, rate));
    onSfxPlay?.(playDur);
    src.onended = () => {
      const index = voices.indexOf(voice);
      if (index >= 0) voices.splice(index, 1);
      disconnectVoice(voice);
    };
    try {
      src.start(t, offset);
    } catch {
      disconnectVoice(voice);
    }
  };

  const playCountdownNow = (pending: PendingPlay): boolean => {
    const buffer = buffers.get("countdown-321");
    if (!buffer) return false;
    const sync = countdownPlayback(buffer);
    const waited = Math.max(0, pending.elapsedSec ?? 0) + Math.max(0, (performance.now() - (pending.requestedAt ?? performance.now())) / 1000);
    if (waited >= COUNTDOWN_DURATION_SEC) return true;
    const offset = sync.offset + waited * sync.rate;
    if (offset >= buffer.duration - 0.02) return true;
    stopId("countdown-321", 0.02);
    spawn("countdown-321", buffer, sync.rate, COUNTDOWN_GAIN, 0, { offset });
    return true;
  };

  const playTractorNow = (): boolean => {
    const buffer = buffers.get("tractor-rev");
    if (!buffer || !tractorWanted) return false;
    if (voiceLive("tractor-rev")) return true;
    spawn("tractor-rev", buffer, 1, TRACTOR_GAIN, 0.04, { loop: true, duckSec: 0.45 });
    return true;
  };

  const playNow = (pending: PendingPlay): boolean => {
    if (pending.id === "countdown-321") return playCountdownNow(pending);
    if (pending.id === "tractor-rev") return playTractorNow();
    const buffer = buffers.get(pending.id);
    if (!buffer) return false;
    spawn(pending.id, buffer, pending.rate, pending.gain, pending.fadeInSec, {
      offset: pending.offset,
      loop: pending.loop,
    });
    return true;
  };

  const queuePending = (pending: PendingPlay): void => {
    if (pending.id === "tick") pendingTick = pending;
    else if (pending.id === "go-pop") pendingGo = pending;
    else if (pending.id === "countdown-321") pendingCountdown = pending;
    else if (pending.id === "tractor-rev") pendingTractor = pending;
    else pendingPit = pending;
  };

  const flushPending = (): void => {
    if (!running() || muted) return;
    if (pendingCountdown && buffers.has("countdown-321")) {
      const next = pendingCountdown;
      pendingCountdown = null;
      playNow(next);
    }
    if (pendingTick && buffers.has("tick")) {
      const next = pendingTick;
      pendingTick = null;
      playNow(next);
    }
    if (pendingGo && buffers.has("go-pop")) {
      const next = pendingGo;
      pendingGo = null;
      playNow(next);
    }
    if (pendingPit && buffers.has("pit-blackhole")) {
      const next = pendingPit;
      pendingPit = null;
      playNow(next);
    }
    if (pendingTractor && buffers.has("tractor-rev") && tractorWanted) {
      pendingTractor = null;
      playTractorNow();
    }
  };

  const noteLoadFailure = (id: SfxClipId): void => {
    failed.add(id);
    if (id === "tick" && pendingTick) {
      pendingTick = null;
      fallbackCue = "countdown";
    }
    if (id === "countdown-321" && pendingCountdown) {
      pendingCountdown = null;
      fallbackCue = "countdown";
    }
    if (id === "go-pop" && pendingGo) {
      pendingGo = null;
      fallbackCue = "go";
    }
    if (id === "pit-blackhole") pendingPit = null;
    if (id === "tractor-rev") pendingTractor = null;
  };

  const loadClip = (id: SfxClipId): Promise<void> => {
    const existing = loading.get(id);
    if (existing) return existing;
    const task = (async () => {
      const audio = ensure();
      if (!audio) {
        noteLoadFailure(id);
        return;
      }
      const data = await fetchClip(id);
      if (disposed) return;
      if (!data) {
        noteLoadFailure(id);
        return;
      }
      try {
        const buffer = await decodeBuffer(audio, data);
        if (disposed) return;
        buffers.set(id, buffer);
        failed.delete(id);
        flushPending();
      } catch {
        noteLoadFailure(id);
      }
    })();
    loading.set(id, task);
    return task;
  };

  const preload = (): void => {
    if (disposed) return;
    ensure();
    void loadClip("tick");
    void loadClip("go-pop");
    void loadClip("pit-blackhole");
    void loadClip("countdown-321");
    void loadClip("tractor-rev");
  };

  const retryFailedAfterUnlock = (): void => {
    if (retriedAfterUnlock || failed.size === 0) return;
    retriedAfterUnlock = true;
    for (const id of [...failed]) {
      failed.delete(id);
      loading.delete(id);
      void loadClip(id);
    }
  };

  const unlock = (): void => {
    const audio = ensure();
    if (!audio) return;
    unlocked = true;
    retryFailedAfterUnlock();
    preload();
    if (hidden) return;
    const resume = audio.state === "suspended" ? audio.resume() : Promise.resolve();
    void resume.then(() => {
      if (disposed || hidden) return;
      kickSilent(audio);
      flushPending();
    }).catch(() => undefined);
    if (audio.state === "running") {
      kickSilent(audio);
      flushPending();
    }
  };

  const request = (pending: PendingPlay): boolean => {
    if (disposed) return false;
    unlock();
    if (failed.has(pending.id) && !buffers.has(pending.id)) return false;
    if (buffers.has(pending.id) && running() && !muted) {
      playNow(pending);
      return true;
    }
    if (buffers.has(pending.id) && muted) return true;
    queuePending(pending);
    void loadClip(pending.id);
    return true;
  };

  const onGesture = (): void => {
    unlock();
  };

  const stopStartRev = (fadeSec = TRACTOR_FADE_SEC): void => {
    tractorWanted = false;
    pendingTractor = null;
    stopId("tractor-rev", fadeSec);
  };

  const haltTransient = (fadeSec: number): void => {
    pendingTick = null;
    pendingGo = null;
    pendingPit = null;
    pendingCountdown = null;
    pendingTractor = null;
    tractorWanted = false;
    fallbackCue = null;
    stopId("tick", fadeSec);
    stopId("go-pop", fadeSec);
    stopId("pit-blackhole", fadeSec);
    stopId("countdown-321", fadeSec);
    stopId("tractor-rev", fadeSec);
  };

  const onVisibility = (): void => {
    hidden = document.visibilityState === "hidden";
    if (hidden) {
      haltTransient(0.06);
      applyMaster(0.04);
      if (ctx) void ctx.suspend().catch(() => undefined);
      return;
    }
    applyMaster(0.04);
    if (unlocked) unlock();
  };

  const onPageHide = (): void => {
    hidden = true;
    haltTransient(0.04);
    applyMaster(0);
    if (ctx) void ctx.suspend().catch(() => undefined);
  };

  const onPageShow = (): void => {
    hidden = document.visibilityState === "hidden";
    if (hidden) return;
    applyMaster(0.04);
    if (unlocked) unlock();
  };

  window.addEventListener("pointerdown", onGesture, { passive: true });
  window.addEventListener("touchstart", onGesture, { passive: true });
  window.addEventListener("click", onGesture);
  window.addEventListener("keydown", onGesture);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);

  preload();

  return {
    unlock,
    preload,
    playTick(step) {
      const curve = TICK_CURVE[step];
      pendingGo = null;
      stopId("tick", 0.02);
      return request({
        id: "tick",
        rate: curve.rate,
        gain: curve.gain,
        fadeInSec: 0,
      });
    },
    playCountdown321(elapsedSec = 0) {
      pendingGo = null;
      pendingTick = null;
      stopId("tick", 0.02);
      stopId("countdown-321", 0.02);
      return request({
        id: "countdown-321",
        rate: 1,
        gain: COUNTDOWN_GAIN,
        fadeInSec: 0,
        elapsedSec: Math.max(0, elapsedSec),
        requestedAt: performance.now(),
      });
    },
    countdownClipActive() {
      if (failed.has("countdown-321") && !buffers.has("countdown-321")) return false;
      if (pendingCountdown) return true;
      return voiceLive("countdown-321");
    },
    playGo() {
      pendingTick = null;
      pendingCountdown = null;
      stopId("tick", 0.03);
      stopId("countdown-321", 0.03);
      stopStartRev(TRACTOR_FADE_SEC);
      return request({
        id: "go-pop",
        rate: 1,
        gain: 1,
        fadeInSec: 0,
      });
    },
    playPit(kind) {
      const curve = PIT_CURVE[kind];
      stopId("pit-blackhole", 0.06);
      return request({
        id: "pit-blackhole",
        rate: curve.rate,
        gain: curve.gain,
        fadeInSec: 0.05,
      });
    },
    setStartRev(held) {
      try {
        if (!held) {
          if (tractorWanted || pendingTractor || voiceLive("tractor-rev")) stopStartRev(TRACTOR_FADE_SEC);
          return;
        }
        tractorWanted = true;
        if (failed.has("tractor-rev") && !buffers.has("tractor-rev")) return;
        if (voiceLive("tractor-rev")) return;
        request({
          id: "tractor-rev",
          rate: 1,
          gain: TRACTOR_GAIN,
          fadeInSec: 0.04,
          loop: true,
        });
      } catch {
        /* 스타트 대기 효과음 실패가 레이스를 멈추지 않게 한다 */
      }
    },
    stopTick(fadeSec = 0.03) {
      pendingTick = null;
      stopId("tick", fadeSec);
    },
    stopPit(fadeSec = 0.18) {
      pendingPit = null;
      stopId("pit-blackhole", fadeSec);
    },
    stopAll(fadeSec = 0.06) {
      haltTransient(fadeSec);
    },
    setMuted(next) {
      muted = next;
      applyMaster(0.04);
      if (muted) haltTransient(0.04);
    },
    setSfxVolume(volume) {
      sfxVolume = clamp01(volume);
      applyMaster(0.03);
    },
    isReady(id) {
      return buffers.has(id);
    },
    failed(id) {
      return failed.has(id) && !buffers.has(id);
    },
    takeFallback() {
      const cue = fallbackCue;
      fallbackCue = null;
      return cue;
    },
    dispose() {
      disposed = true;
      haltTransient(0.02);
      window.removeEventListener("pointerdown", onGesture);
      window.removeEventListener("touchstart", onGesture);
      window.removeEventListener("click", onGesture);
      window.removeEventListener("keydown", onGesture);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      for (const voice of voices) fadeVoice(voice, 0.02);
      voices.length = 0;
      try {
        limiter?.disconnect();
      } catch {
        /* already disconnected */
      }
      void ctx?.close().catch(() => undefined);
      ctx = null;
      master = null;
      limiter = null;
    },
  };
}
