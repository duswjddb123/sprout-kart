import type { TrackId } from "../config/constants";

export type SoundCueId =
  | "engine"
  | "drift"
  | "driftTier"
  | "boost"
  | "wallHit"
  | "kartHit"
  | "ui"
  | "countdown"
  | "go"
  | "startBoost"
  | "rouletteTick"
  | "rouletteLock"
  | "clover"
  | "cloverAwaken"
  | "itemCast"
  | "rearWarn"
  | "hitImpact"
  | "roseHit"
  | "warp"
  | "transform"
  | "exitBoost"
  | "finalLap"
  | "finishWin"
  | "finish";

export interface SoundSettings {
  muted: boolean;
  bgmVolume: number;
  sfxVolume: number;
}

export interface SoundEngine {
  unlock: () => void;
  update: () => void;
  setPaused: (paused: boolean) => void;
  setMuted: (muted: boolean) => void;
  setBgmVolume: (volume: number) => void;
  setSfxVolume: (volume: number) => void;
  getSettings: () => SoundSettings;
  startRace: (trackId: TrackId) => void;
  stopRace: () => void;
  engine: (speedRatio: number, drifting: boolean, boosting: boolean, driftAmount: number) => void;
  drift: () => void;
  driftTier: (tier: 1 | 2 | 3) => void;
  boost: () => void;
  wallHit: () => void;
  kartHit: () => void;
  ui: () => void;
  countdown: () => void;
  go: () => void;
  startBoost: () => void;
  rouletteTick: () => void;
  rouletteLock: () => void;
  clover: (stack: number) => void;
  cloverAwaken: () => void;
  itemCast: () => void;
  rearWarn: () => void;
  hitImpact: () => void;
  roseHit: () => void;
  warp: () => void;
  transform: () => void;
  exitBoost: () => void;
  finalLap: () => void;
  finish: (place: number) => void;
  dispose: () => void;
}

const STORAGE_KEY = "sprout-kart-audio";
const cueOverrides = new Map<SoundCueId, () => boolean>();

export function setCueOverride(id: SoundCueId, play: (() => boolean) | null): void {
  if (play) cueOverrides.set(id, play);
  else cueOverrides.delete(id);
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function loadSettings(): SoundSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { muted: false, bgmVolume: 0.42, sfxVolume: 0.7 };
    const parsed = JSON.parse(raw) as Partial<SoundSettings>;
    return {
      muted: Boolean(parsed.muted),
      bgmVolume: clamp01(typeof parsed.bgmVolume === "number" ? parsed.bgmVolume : 0.42),
      sfxVolume: clamp01(typeof parsed.sfxVolume === "number" ? parsed.sfxVolume : 0.7),
    };
  } catch {
    return { muted: false, bgmVolume: 0.42, sfxVolume: 0.7 };
  }
}

function saveSettings(settings: SoundSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* ignore quota / private mode */
  }
}

function midi(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}

interface Theme {
  bpm: number;
  wave: OscillatorType;
  bass: number[];
  lead: number[];
}

const THEMES: Record<TrackId, Theme> = {
  village: { bpm: 118, wave: "triangle", bass: [48, 48, 55, 53], lead: [72, 74, 76, 79, 76, 74, 72, 67] },
  forest: { bpm: 126, wave: "square", bass: [45, 45, 48, 43], lead: [69, 72, 76, 72, 69, 67, 64, 67] },
  ice: { bpm: 112, wave: "sine", bass: [50, 53, 57, 53], lead: [77, 76, 74, 72, 74, 76, 77, 81] },
  mine: { bpm: 132, wave: "sawtooth", bass: [40, 40, 43, 38], lead: [64, 67, 70, 67, 64, 62, 59, 62] },
};

const CLOVER_NOTES = [72, 74, 76, 77, 79, 81, 84];

export function createSoundEngine(): SoundEngine {
  const settings = loadSettings();
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let bgmGain: GainNode | null = null;
  let sfxGain: GainNode | null = null;
  let engineGain: GainNode | null = null;
  let engineFilter: BiquadFilterNode | null = null;
  let engineOscA: OscillatorNode | null = null;
  let engineOscB: OscillatorNode | null = null;
  let driftGain: GainNode | null = null;
  let driftFilter: BiquadFilterNode | null = null;
  let driftSrc: AudioBufferSourceNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let unlocked = false;
  let paused = false;
  let racing = false;
  let hidden = false;
  let trackId: TrackId = "village";
  let tempoMul = 1;
  let nextBeat = 0;
  let beatIndex = 0;
  let voices = 0;
  let lastWall = 0;
  let lastKart = 0;
  let lastRear = 0;
  let speedRatio = 0;
  let drifting = false;
  let boosting = false;
  let driftAmount = 0;
  let disposed = false;

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  const persist = (): void => saveSettings(settings);

  const applyGains = (): void => {
    if (!master || !bgmGain || !sfxGain) return;
    const mute = settings.muted || hidden ? 0 : 1;
    master.gain.value = mute;
    bgmGain.gain.value = settings.bgmVolume * (paused ? 0.18 : 1);
    sfxGain.gain.value = settings.sfxVolume;
  };

  const ensure = (): AudioContext | null => {
    if (disposed || !AudioCtx) return null;
    if (ctx) return ctx;
    try {
      ctx = new AudioCtx();
    } catch {
      return null;
    }
    master = ctx.createGain();
    bgmGain = ctx.createGain();
    sfxGain = ctx.createGain();
    master.connect(ctx.destination);
    bgmGain.connect(master);
    sfxGain.connect(master);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 680;
    engineFilter.Q.value = 0.7;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOscA = ctx.createOscillator();
    engineOscB = ctx.createOscillator();
    engineOscA.type = "sawtooth";
    engineOscB.type = "triangle";
    engineOscA.frequency.value = 72;
    engineOscB.frequency.value = 108;
    engineOscA.connect(engineFilter);
    engineOscB.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(sfxGain);
    engineOscA.start();
    engineOscB.start();
    driftFilter = ctx.createBiquadFilter();
    driftFilter.type = "bandpass";
    driftFilter.frequency.value = 1800;
    driftFilter.Q.value = 1.4;
    driftGain = ctx.createGain();
    driftGain.gain.value = 0;
    driftSrc = ctx.createBufferSource();
    driftSrc.buffer = noiseBuffer;
    driftSrc.loop = true;
    driftSrc.connect(driftFilter);
    driftFilter.connect(driftGain);
    driftGain.connect(sfxGain);
    driftSrc.start();
    applyGains();
    return ctx;
  };

  const unlock = (): void => {
    const audio = ensure();
    if (!audio) return;
    unlocked = true;
    if (audio.state === "suspended" && !hidden) void audio.resume().catch(() => undefined);
  };

  const onGesture = (): void => {
    unlock();
  };

  const onVisibility = (): void => {
    hidden = document.visibilityState === "hidden";
    applyGains();
    if (!ctx) return;
    if (hidden) void ctx.suspend().catch(() => undefined);
    else if (unlocked) void ctx.resume().catch(() => undefined);
  };

  window.addEventListener("pointerdown", onGesture, { passive: true });
  window.addEventListener("touchstart", onGesture, { passive: true });
  window.addEventListener("keydown", onGesture);
  document.addEventListener("visibilitychange", onVisibility);

  const now = (): number => ctx?.currentTime ?? 0;

  const tone = (
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    dest: GainNode | null,
    slideTo?: number,
    delay = 0,
  ): void => {
    const audio = ensure();
    if (!audio || !dest || settings.muted || voices >= 10) return;
    const t = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest);
    voices += 1;
    osc.start(t);
    osc.stop(t + dur + 0.02);
    osc.onended = () => {
      voices = Math.max(0, voices - 1);
      osc.disconnect();
      g.disconnect();
    };
  };

  const noiseBurst = (dur: number, gain: number, freq: number, delay = 0): void => {
    const audio = ensure();
    if (!audio || !sfxGain || !noiseBuffer || settings.muted || voices >= 10) return;
    const t = audio.currentTime + delay;
    const src = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const g = audio.createGain();
    src.buffer = noiseBuffer;
    filter.type = "bandpass";
    filter.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(sfxGain);
    voices += 1;
    src.start(t);
    src.stop(t + dur + 0.02);
    src.onended = () => {
      voices = Math.max(0, voices - 1);
      src.disconnect();
      filter.disconnect();
      g.disconnect();
    };
  };

  const playCue = (id: SoundCueId, fallback: () => void): void => {
    unlock();
    const override = cueOverrides.get(id);
    if (override?.()) return;
    fallback();
  };

  const scheduleBgm = (): void => {
    const audio = ctx;
    if (!audio || !bgmGain || !racing || paused || hidden || settings.muted) return;
    const theme = THEMES[trackId];
    const step = 60 / (theme.bpm * tempoMul) / 2;
    if (nextBeat < audio.currentTime) nextBeat = audio.currentTime + 0.02;
    while (nextBeat < audio.currentTime + 0.18) {
      const bass = theme.bass[beatIndex % theme.bass.length] ?? 48;
      const lead = theme.lead[beatIndex % theme.lead.length] ?? 72;
      tone(midi(bass), step * 0.9, "triangle", 0.045, bgmGain, undefined, nextBeat - audio.currentTime);
      if (beatIndex % 2 === 0) tone(midi(lead), step * 0.7, theme.wave, 0.03, bgmGain, undefined, nextBeat - audio.currentTime);
      if (trackId === "mine" && beatIndex % 2 === 1) tone(1800, 0.03, "square", 0.018, bgmGain, undefined, nextBeat - audio.currentTime);
      nextBeat += step;
      beatIndex += 1;
    }
  };

  return {
    unlock,
    update() {
      if (!ctx || !engineGain || !engineFilter || !engineOscA || !engineOscB || !driftGain || !driftFilter) {
        if (racing) scheduleBgm();
        return;
      }
      const t = ctx.currentTime;
      const ratio = Math.max(0, Math.min(1.25, speedRatio));
      const targetFreq = 68 + ratio * 92 + (boosting ? 18 : 0);
      engineOscA.frequency.setTargetAtTime(targetFreq, t, 0.08);
      engineOscB.frequency.setTargetAtTime(targetFreq * 1.5, t, 0.08);
      engineFilter.frequency.setTargetAtTime(520 + ratio * 1400, t, 0.1);
      const engineVol = racing && !paused ? 0.018 + ratio * 0.028 : 0;
      engineGain.gain.setTargetAtTime(engineVol, t, 0.08);
      const driftVol = racing && !paused && drifting ? 0.02 + driftAmount * 0.05 + ratio * 0.02 : 0;
      driftGain.gain.setTargetAtTime(driftVol, t, 0.05);
      driftFilter.frequency.setTargetAtTime(1400 + driftAmount * 900 + ratio * 400, t, 0.08);
      scheduleBgm();
    },
    setPaused(next) {
      paused = next;
      applyGains();
    },
    setMuted(muted) {
      settings.muted = muted;
      persist();
      applyGains();
    },
    setBgmVolume(volume) {
      settings.bgmVolume = clamp01(volume);
      persist();
      applyGains();
    },
    setSfxVolume(volume) {
      settings.sfxVolume = clamp01(volume);
      persist();
      applyGains();
    },
    getSettings() {
      return { ...settings };
    },
    startRace(nextTrack) {
      unlock();
      trackId = nextTrack;
      racing = true;
      tempoMul = 1;
      beatIndex = 0;
      nextBeat = (ctx?.currentTime ?? 0) + 0.05;
      paused = false;
      applyGains();
    },
    stopRace() {
      racing = false;
      tempoMul = 1;
      speedRatio = 0;
      drifting = false;
      boosting = false;
    },
    engine(nextSpeed, nextDrift, nextBoost, nextAmount) {
      speedRatio = nextSpeed;
      drifting = nextDrift;
      boosting = nextBoost;
      driftAmount = Math.max(0, Math.min(1, nextAmount));
    },
    drift() {
      playCue("drift", () => noiseBurst(0.12, 0.05, 1600));
    },
    driftTier(tier) {
      playCue("driftTier", () => {
        const notes = tier === 1 ? [76] : tier === 2 ? [79, 84] : [84, 88, 91];
        notes.forEach((note, i) => tone(midi(note), 0.16, "sine", 0.07, sfxGain, undefined, i * 0.05));
      });
    },
    boost() {
      playCue("boost", () => {
        tone(90, 0.18, "sine", 0.12, sfxGain, 48);
        tone(420, 0.28, "sawtooth", 0.04, sfxGain, 1400);
        noiseBurst(0.22, 0.05, 2800);
      });
    },
    wallHit() {
      playCue("wallHit", () => {
        if (now() - lastWall < 0.18) return;
        lastWall = now();
        tone(180, 0.12, "triangle", 0.09, sfxGain, 90);
        noiseBurst(0.08, 0.05, 700);
      });
    },
    kartHit() {
      playCue("kartHit", () => {
        if (now() - lastKart < 0.18) return;
        lastKart = now();
        tone(140, 0.14, "square", 0.07, sfxGain, 70);
        noiseBurst(0.1, 0.06, 500);
      });
    },
    ui() {
      playCue("ui", () => tone(880, 0.06, "sine", 0.04, sfxGain));
    },
    countdown() {
      playCue("countdown", () => tone(523, 0.16, "square", 0.06, sfxGain));
    },
    go() {
      playCue("go", () => tone(1046, 0.28, "square", 0.08, sfxGain));
    },
    startBoost() {
      playCue("startBoost", () => {
        tone(110, 0.16, "sine", 0.1, sfxGain, 55);
        tone(660, 0.22, "sawtooth", 0.04, sfxGain, 1320);
      });
    },
    rouletteTick() {
      playCue("rouletteTick", () => tone(980 + Math.random() * 80, 0.04, "square", 0.035, sfxGain));
    },
    rouletteLock() {
      playCue("rouletteLock", () => {
        [72, 76, 79, 84].forEach((note, i) => tone(midi(note), 0.14, "sine", 0.06, sfxGain, undefined, i * 0.05));
      });
    },
    clover(stack) {
      playCue("clover", () => {
        const note = CLOVER_NOTES[Math.max(0, Math.min(6, stack - 1))] ?? 72;
        tone(midi(note), 0.16, "sine", 0.07, sfxGain);
        tone(midi(note + 12), 0.1, "triangle", 0.03, sfxGain, undefined, 0.03);
      });
    },
    cloverAwaken() {
      playCue("cloverAwaken", () => {
        [72, 76, 79, 84].forEach((note, i) => tone(midi(note), 0.28, "triangle", 0.07, sfxGain, undefined, i * 0.04));
      });
    },
    itemCast() {
      playCue("itemCast", () => {
        tone(240, 0.28, "sawtooth", 0.05, sfxGain, 720);
        noiseBurst(0.18, 0.04, 1800);
      });
    },
    rearWarn() {
      playCue("rearWarn", () => {
        if (now() - lastRear < 0.7) return;
        lastRear = now();
        tone(880, 0.08, "square", 0.05, sfxGain, undefined, 0);
        tone(880, 0.08, "square", 0.05, sfxGain, undefined, 0.14);
        tone(880, 0.08, "square", 0.05, sfxGain, undefined, 0.28);
      });
    },
    hitImpact() {
      playCue("hitImpact", () => {
        tone(160, 0.16, "triangle", 0.1, sfxGain, 70);
        tone(920, 0.32, "sine", 0.05, sfxGain, 220);
        noiseBurst(0.1, 0.06, 600, 0.18);
      });
    },
    roseHit() {
      playCue("roseHit", () => {
        tone(200, 0.14, "triangle", 0.09, sfxGain, 80);
        tone(780, 0.28, "sine", 0.045, sfxGain, 180);
        noiseBurst(0.12, 0.05, 900, 0.16);
      });
    },
    warp() {
      playCue("warp", () => {
        tone(70, 0.7, "sine", 0.08, sfxGain, 38);
        tone(180, 0.55, "sawtooth", 0.03, sfxGain, 60);
        noiseBurst(0.5, 0.04, 300);
      });
    },
    transform() {
      playCue("transform", () => {
        [67, 71, 74, 79].forEach((note, i) => tone(midi(note), 0.16, "triangle", 0.06, sfxGain, undefined, i * 0.05));
      });
    },
    exitBoost() {
      playCue("exitBoost", () => {
        tone(100, 0.16, "sine", 0.09, sfxGain, 50);
        tone(500, 0.24, "sawtooth", 0.04, sfxGain, 1200);
      });
    },
    finalLap() {
      playCue("finalLap", () => {
        tempoMul = 1.14;
        [72, 76, 79, 84].forEach((note, i) => tone(midi(note), 0.14, "square", 0.055, sfxGain, undefined, i * 0.08));
      });
    },
    finish(place) {
      playCue(place <= 1 ? "finishWin" : "finish", () => {
        racing = false;
        tempoMul = 1;
        if (place <= 1) {
          [72, 76, 79, 84, 88].forEach((note, i) => tone(midi(note), 0.22, "triangle", 0.07, sfxGain, undefined, i * 0.09));
        } else {
          [67, 71, 74, 79].forEach((note, i) => tone(midi(note), 0.16, "sine", 0.06, sfxGain, undefined, i * 0.07));
        }
      });
    },
    dispose() {
      disposed = true;
      window.removeEventListener("pointerdown", onGesture);
      window.removeEventListener("touchstart", onGesture);
      window.removeEventListener("keydown", onGesture);
      document.removeEventListener("visibilitychange", onVisibility);
      try {
        engineOscA?.stop();
        engineOscB?.stop();
        driftSrc?.stop();
      } catch {
        /* already stopped */
      }
      void ctx?.close().catch(() => undefined);
      ctx = null;
    },
  };
}
