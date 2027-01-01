import type { TrackId } from "../config/constants";
import { BGM_DUCK_ATTACK_SEC, BGM_DUCK_FLOOR, BGM_DUCK_RATIO, BGM_DUCK_RELEASE_SEC } from "./mix";

export type BgmScene = "lobby" | "tutorial" | "results" | TrackId;

export interface BgmSettings {
  muted: boolean;
  volume: number;
}

export interface AudioManager {
  unlock: () => void;
  playBgm: (scene: BgmScene) => void;
  setMuted: (muted: boolean) => void;
  setVolume: (volume: number) => void;
  getSettings: () => BgmSettings;
  setDuck: (on: boolean, ratio?: number) => void;
  duckFor: (durationSec: number) => void;
  duckUlt: () => void;
  recover: () => void;
  playSfx: (key: string) => void;
  onChange: (handler: ((settings: BgmSettings) => void) | null) => void;
  resolvedMap: () => Record<string, string>;
  dispose: () => void;
}

const STORAGE_KEY = "sprout-kart-bgm";
const DEFAULT_VOLUME = 0.4;
const FADE_MS = 420;
const DUCK_RATIO = BGM_DUCK_RATIO;
const SILENCE = 0.0001;

/** Preferred file names first; later names are fallbacks if a track is missing. */
export const BGM_FILE_TABLE: Record<BgmScene, readonly string[]> = {
  lobby: ["lobby.mp3", "village.mp3"],
  tutorial: ["tutorial.mp3", "lobby.mp3", "village.mp3"],
  village: ["village.mp3", "lobby.mp3"],
  forest: ["desert.mp3", "village.mp3", "lobby.mp3"],
  ice: ["ice.mp3", "village.mp3", "lobby.mp3"],
  mine: ["mine.mp3", "village.mp3", "lobby.mp3"],
  results: ["lobby.mp3", "village.mp3"],
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function loadSettings(): BgmSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { muted: false, volume: DEFAULT_VOLUME };
    const parsed = JSON.parse(raw) as Partial<BgmSettings>;
    return {
      muted: Boolean(parsed.muted),
      volume: clamp01(typeof parsed.volume === "number" ? parsed.volume : DEFAULT_VOLUME),
    };
  } catch {
    return { muted: false, volume: DEFAULT_VOLUME };
  }
}

function saveSettings(settings: BgmSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* ignore quota / private mode */
  }
}

function bgmUrl(file: string): string {
  return `${import.meta.env.BASE_URL}audio/bgm/${file}`;
}

function audioContextCtor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  return window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext || null;
}

function makeDeck(): HTMLAudioElement {
  const audio = new Audio();
  audio.loop = true;
  audio.preload = "auto";
  audio.setAttribute("playsinline", "");
  audio.setAttribute("webkit-playsinline", "");
  return audio;
}

export function createAudioManager(): AudioManager {
  const settings = loadSettings();
  const decks = [makeDeck(), makeDeck()] as const;
  let active = 0;
  let unlocked = false;
  let hidden = false;
  let holdDuck = false;
  let duckRatio = DUCK_RATIO;
  let duckUntilMs = 0;
  let ducked = false;
  let scene: BgmScene = "lobby";
  let currentFile = "";
  let fadeToken = 0;
  let changeHandler: ((next: BgmSettings) => void) | null = null;
  let disposed = false;
  let restoreTimer = 0;
  let watchdog = 0;
  let duckStartedMs = 0;
  const resolved: Record<string, string> = {};
  const deckLevel = [0, 0];

  const Ctor = audioContextCtor();
  let ctx: AudioContext | null = null;
  let bgmMaster: GainNode | null = null;
  const deckGains: Array<GainNode | null> = [null, null];
  const sources: Array<MediaElementAudioSourceNode | null> = [null, null];
  let graphReady = false;

  const persist = (): void => {
    saveSettings(settings);
    changeHandler?.({ ...settings });
  };

  const nowMs = (): number => performance.now();

  const duckActive = (): boolean => holdDuck || nowMs() < duckUntilMs;

  const masterTarget = (): number => {
    if (settings.muted || hidden) return 0;
    if (!(ducked || duckActive())) return settings.volume;
    const ratio = Math.max(BGM_DUCK_FLOOR, duckRatio);
    return Math.max(settings.volume * BGM_DUCK_FLOOR, settings.volume * ratio);
  };

  const applyHtmlVolume = (index: number, volume: number): void => {
    const deck = decks[index];
    deck.volume = clamp01(volume);
    deck.muted = volume <= 0.0001;
  };

  const setDeckGain = (index: number, volume: number, rampSec = 0): void => {
    deckLevel[index] = clamp01(volume);
    const gain = deckGains[index];
    if (graphReady && ctx && gain) {
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      const current = Math.max(SILENCE, gain.gain.value);
      gain.gain.setValueAtTime(current, t);
      if (rampSec <= 0) gain.gain.setValueAtTime(Math.max(SILENCE, deckLevel[index]), t);
      else gain.gain.linearRampToValueAtTime(Math.max(SILENCE, deckLevel[index]), t + rampSec);
      decks[index].volume = 1;
      decks[index].muted = false;
      return;
    }
    applyHtmlVolume(index, masterTarget() * deckLevel[index]);
  };

  const rampMaster = (to: number, sec: number): void => {
    if (graphReady && ctx && bgmMaster) {
      const t = ctx.currentTime;
      bgmMaster.gain.cancelScheduledValues(t);
      const current = Math.max(0, bgmMaster.gain.value);
      bgmMaster.gain.setValueAtTime(current, t);
      bgmMaster.gain.linearRampToValueAtTime(Math.max(0, to), t + Math.max(0.012, sec));
      return;
    }
    applyHtmlVolume(0, masterTarget() * deckLevel[0]);
    applyHtmlVolume(1, masterTarget() * deckLevel[1]);
  };

  const applyMasterNow = (): void => {
    const target = masterTarget();
    if (graphReady && bgmMaster) {
      bgmMaster.gain.cancelScheduledValues(ctx?.currentTime ?? 0);
      bgmMaster.gain.value = target;
      return;
    }
    applyHtmlVolume(0, target * deckLevel[0]);
    applyHtmlVolume(1, target * deckLevel[1]);
  };

  const ensureGraph = (): void => {
    if (disposed || graphReady || !Ctor) return;
    try {
      ctx = ctx ?? new Ctor();
      bgmMaster = ctx.createGain();
      bgmMaster.gain.value = masterTarget();
      bgmMaster.connect(ctx.destination);
      for (let i = 0; i < 2; i += 1) {
        const gain = ctx.createGain();
        gain.gain.value = Math.max(SILENCE, deckLevel[i]);
        const source = ctx.createMediaElementSource(decks[i]);
        source.connect(gain);
        gain.connect(bgmMaster);
        deckGains[i] = gain;
        sources[i] = source;
        decks[i].volume = 1;
        decks[i].muted = false;
      }
      graphReady = true;
    } catch {
      graphReady = false;
    }
  };

  const resumeGraph = (): void => {
    ensureGraph();
    if (ctx && ctx.state === "suspended" && !hidden) void ctx.resume().catch(() => undefined);
  };

  const clearRestoreTimer = (): void => {
    if (!restoreTimer) return;
    window.clearTimeout(restoreTimer);
    restoreTimer = 0;
  };

  const scheduleRelease = (): void => {
    clearRestoreTimer();
    if (holdDuck) return;
    const wait = Math.max(0, duckUntilMs - nowMs());
    restoreTimer = window.setTimeout(() => {
      restoreTimer = 0;
      if (disposed) return;
      if (holdDuck || nowMs() < duckUntilMs) {
        scheduleRelease();
        return;
      }
      ducked = false;
      duckRatio = DUCK_RATIO;
      if (settings.muted || hidden) {
        applyMasterNow();
        return;
      }
      rampMaster(settings.volume, BGM_DUCK_RELEASE_SEC);
    }, wait + 16);
  };

  const recover = (): void => {
    if (disposed) return;
    hidden = document.visibilityState === "hidden";
    if (hidden || settings.muted) return;
    resumeGraph();
    if (graphReady && bgmMaster && bgmMaster.gain.value < 0.001 && settings.volume > 0 && !holdDuck) {
      ducked = false;
    }
    applyMasterNow();
    const deck = decks[active];
    deck.loop = true;
    if (unlocked && currentFile && (deck.paused || (ctx != null && ctx.state !== "running"))) safePlay(deck);
    else if (unlocked && !currentFile) void startScene(scene);
  };

  const beginDuck = (ratio = DUCK_RATIO, attackSec = BGM_DUCK_ATTACK_SEC): void => {
    duckRatio = Math.max(BGM_DUCK_FLOOR, clamp01(ratio));
    duckStartedMs = nowMs();
    const already = ducked;
    ducked = true;
    if (settings.muted || hidden) {
      applyMasterNow();
      return;
    }
    if (already) {
      applyMasterNow();
      return;
    }
    rampMaster(settings.volume * duckRatio, attackSec);
  };

  const fadeDeck = (index: number, from: number, to: number, ms: number, token: number): Promise<void> => {
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now: number): void => {
        if (disposed || token !== fadeToken) {
          resolve();
          return;
        }
        const u = Math.min(1, (now - start) / Math.max(1, ms));
        setDeckGain(index, from + (to - from) * u);
        if (u < 1) requestAnimationFrame(step);
        else resolve();
      };
      setDeckGain(index, from);
      requestAnimationFrame(step);
    });
  };

  const safePlay = (deck: HTMLAudioElement): void => {
    const play = deck.play();
    if (play) void play.catch(() => undefined);
  };

  const resolveFile = async (nextScene: BgmScene): Promise<string> => {
    const candidates = BGM_FILE_TABLE[nextScene] ?? BGM_FILE_TABLE.lobby;
    for (const file of candidates) {
      const url = bgmUrl(file);
      try {
        const response = await fetch(url, { method: "HEAD" });
        if (response.ok) {
          resolved[nextScene] = file;
          return file;
        }
      } catch {
        resolved[nextScene] = file;
        return file;
      }
    }
    resolved[nextScene] = candidates[0] ?? "lobby.mp3";
    return resolved[nextScene];
  };

  const startScene = async (nextScene: BgmScene): Promise<void> => {
    if (disposed) return;
    scene = nextScene;
    const file = await resolveFile(nextScene);
    if (disposed || scene !== nextScene) return;
    if (file === currentFile && !decks[active].paused) {
      applyMasterNow();
      return;
    }
    const token = ++fadeToken;
    const outgoingIndex = active;
    const incomingIndex = 1 - active;
    const outgoing = decks[outgoingIndex];
    const incoming = decks[incomingIndex];
    incoming.src = bgmUrl(file);
    incoming.loop = true;
    incoming.preload = "auto";
    setDeckGain(incomingIndex, 0);
    if (unlocked && !hidden && !settings.muted) {
      resumeGraph();
      safePlay(incoming);
    }
    const fromOut = deckLevel[outgoingIndex];
    await Promise.all([
      fadeDeck(outgoingIndex, fromOut, 0, FADE_MS, token),
      fadeDeck(incomingIndex, 0, 1, FADE_MS, token),
    ]);
    if (disposed || token !== fadeToken) return;
    outgoing.pause();
    active = incomingIndex;
    currentFile = file;
    setDeckGain(active, 1);
    applyMasterNow();
  };

  const unlock = (): void => {
    if (disposed) return;
    unlocked = true;
    resumeGraph();
    if (currentFile) setDeckGain(active, 1);
    applyMasterNow();
    const deck = decks[active];
    if (!hidden && !settings.muted && currentFile) safePlay(deck);
    else if (!currentFile) void startScene(scene);
  };

  const onGesture = (): void => {
    if (!unlocked) {
      unlock();
      return;
    }
    const suspended = Boolean(ctx && ctx.state === "suspended");
    const paused = Boolean(currentFile && decks[active].paused);
    if (suspended || paused) recover();
  };

  const pauseAll = (): void => {
    hidden = true;
    decks[0].pause();
    decks[1].pause();
    applyMasterNow();
  };

  const resumeIfNeeded = (): void => {
    hidden = document.visibilityState === "hidden";
    if (hidden) {
      pauseAll();
      return;
    }
    resumeGraph();
    applyMasterNow();
    recover();
  };

  const onVisibility = (): void => {
    if (document.visibilityState === "hidden") pauseAll();
    else resumeIfNeeded();
  };

  const onPageHide = (): void => {
    pauseAll();
  };

  const onPageShow = (): void => {
    resumeIfNeeded();
  };

  window.addEventListener("pointerdown", onGesture, { passive: true });
  window.addEventListener("touchstart", onGesture, { passive: true });
  window.addEventListener("click", onGesture);
  window.addEventListener("keydown", onGesture);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);
  watchdog = window.setInterval(() => {
    if (disposed || settings.muted || hidden) return;
    if ((ducked || holdDuck) && duckStartedMs > 0 && nowMs() - duckStartedMs > 8000 && !holdDuck) {
      ducked = false;
      duckRatio = DUCK_RATIO;
      rampMaster(settings.volume, BGM_DUCK_RELEASE_SEC);
    }
    if (graphReady && bgmMaster && bgmMaster.gain.value < 0.001 && settings.volume > 0) {
      ducked = false;
      applyMasterNow();
    }
    if (unlocked && currentFile && decks[active].paused) recover();
  }, 1200);

  void startScene("lobby");

  return {
    unlock,
    playBgm(next) {
      if (next === scene && currentFile) {
        applyMasterNow();
        return;
      }
      void startScene(next);
    },
    setMuted(muted) {
      settings.muted = muted;
      persist();
      applyMasterNow();
      if (!muted && unlocked && !hidden) {
        resumeGraph();
        safePlay(decks[active]);
      }
      if (muted) {
        decks[0].pause();
        decks[1].pause();
      }
    },
    setVolume(volume) {
      settings.volume = clamp01(volume);
      persist();
      applyMasterNow();
    },
    getSettings() {
      return { ...settings };
    },
    setDuck(on, ratio = DUCK_RATIO) {
      if (on) {
        holdDuck = true;
        beginDuck(ratio);
        return;
      }
      holdDuck = false;
      if (duckActive()) {
        scheduleRelease();
        return;
      }
      if (!ducked) return;
      ducked = false;
      duckRatio = DUCK_RATIO;
      if (settings.muted || hidden) {
        applyMasterNow();
        return;
      }
      rampMaster(settings.volume, BGM_DUCK_RELEASE_SEC);
    },
    duckFor(durationSec) {
      const hold = Math.max(0.04, durationSec);
      duckUntilMs = Math.max(duckUntilMs, nowMs() + hold * 1000);
      beginDuck(DUCK_RATIO);
      scheduleRelease();
    },
    recover,
    duckUlt() {
      duckUntilMs = Math.max(duckUntilMs, nowMs() + 1650);
      duckRatio = Math.max(BGM_DUCK_FLOOR, 0.4);
      ducked = true;
      duckStartedMs = nowMs();
      if (settings.muted || hidden) {
        applyMasterNow();
        scheduleRelease();
        return;
      }
      rampMaster(settings.volume * 0.4, 0.1);
      scheduleRelease();
    },
    playSfx(_key: string) {
      /* reserved for later SFX packs */
    },
    onChange(handler) {
      changeHandler = handler;
    },
    resolvedMap() {
      return { ...resolved };
    },
    dispose() {
      disposed = true;
      fadeToken += 1;
      clearRestoreTimer();
      if (watchdog) window.clearInterval(watchdog);
      watchdog = 0;
      window.removeEventListener("pointerdown", onGesture);
      window.removeEventListener("touchstart", onGesture);
      window.removeEventListener("click", onGesture);
      window.removeEventListener("keydown", onGesture);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      for (const deck of decks) {
        deck.pause();
        deck.removeAttribute("src");
        deck.load();
      }
      try {
        sources[0]?.disconnect();
        sources[1]?.disconnect();
        deckGains[0]?.disconnect();
        deckGains[1]?.disconnect();
        bgmMaster?.disconnect();
      } catch {
        /* already disconnected */
      }
      void ctx?.close().catch(() => undefined);
      ctx = null;
    },
  };
}
