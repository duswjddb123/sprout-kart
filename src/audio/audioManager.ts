import type { TrackId } from "../config/constants";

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
  playSfx: (key: string) => void;
  onChange: (handler: ((settings: BgmSettings) => void) | null) => void;
  resolvedMap: () => Record<string, string>;
  dispose: () => void;
}

const STORAGE_KEY = "sprout-kart-bgm";
const DEFAULT_VOLUME = 0.4;
const FADE_MS = 420;
const DUCK_RATIO = 0.35;
const DUCK_MS = 280;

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
  let ducked = false;
  let duckRatio = DUCK_RATIO;
  let scene: BgmScene = "lobby";
  let currentFile = "";
  let fadeToken = 0;
  let changeHandler: ((next: BgmSettings) => void) | null = null;
  let disposed = false;
  const resolved: Record<string, string> = {};

  const persist = (): void => {
    saveSettings(settings);
    changeHandler?.({ ...settings });
  };

  const targetVolume = (): number => {
    if (settings.muted || hidden) return 0;
    const base = settings.volume;
    return ducked ? base * duckRatio : base;
  };

  const applyDeckVolume = (deck: HTMLAudioElement, volume: number): void => {
    deck.volume = clamp01(volume);
    deck.muted = volume <= 0.0001;
  };

  const fadeDeck = (deck: HTMLAudioElement, from: number, to: number, ms: number, token: number): Promise<void> => {
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now: number): void => {
        if (disposed || token !== fadeToken) {
          resolve();
          return;
        }
        const u = Math.min(1, (now - start) / Math.max(1, ms));
        applyDeckVolume(deck, from + (to - from) * u);
        if (u < 1) requestAnimationFrame(step);
        else resolve();
      };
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
      applyDeckVolume(decks[active], targetVolume());
      return;
    }
    const token = ++fadeToken;
    const outgoing = decks[active];
    const incoming = decks[1 - active];
    incoming.src = bgmUrl(file);
    incoming.loop = true;
    incoming.preload = "auto";
    applyDeckVolume(incoming, 0);
    if (unlocked && !hidden && !settings.muted) safePlay(incoming);
    const fromOut = outgoing.volume;
    await Promise.all([
      fadeDeck(outgoing, fromOut, 0, FADE_MS, token),
      fadeDeck(incoming, 0, targetVolume(), FADE_MS, token),
    ]);
    if (disposed || token !== fadeToken) return;
    outgoing.pause();
    active = 1 - active;
    currentFile = file;
    applyDeckVolume(decks[active], targetVolume());
  };

  const unlock = (): void => {
    if (disposed) return;
    unlocked = true;
    const deck = decks[active];
    if (!hidden && !settings.muted && currentFile) safePlay(deck);
    else if (!currentFile) void startScene(scene);
  };

  const onGesture = (): void => {
    unlock();
  };

  const pauseAll = (): void => {
    hidden = true;
    decks[0].pause();
    decks[1].pause();
  };

  const resumeIfNeeded = (): void => {
    hidden = document.visibilityState === "hidden";
    if (hidden) {
      pauseAll();
      return;
    }
    applyDeckVolume(decks[active], targetVolume());
    if (unlocked && !settings.muted && currentFile) safePlay(decks[active]);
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

  void startScene("lobby");

  return {
    unlock,
    playBgm(next) {
      if (next === scene && currentFile) {
        applyDeckVolume(decks[active], targetVolume());
        return;
      }
      void startScene(next);
    },
    setMuted(muted) {
      settings.muted = muted;
      persist();
      applyDeckVolume(decks[active], targetVolume());
      if (!muted && unlocked && !hidden) safePlay(decks[active]);
      if (muted) {
        decks[0].pause();
        decks[1].pause();
      }
    },
    setVolume(volume) {
      settings.volume = clamp01(volume);
      persist();
      applyDeckVolume(decks[active], targetVolume());
    },
    getSettings() {
      return { ...settings };
    },
    setDuck(on, ratio = DUCK_RATIO) {
      const nextRatio = on ? clamp01(ratio) : DUCK_RATIO;
      if (ducked === on && duckRatio === nextRatio) return;
      ducked = on;
      duckRatio = nextRatio;
      const token = ++fadeToken;
      void fadeDeck(decks[active], decks[active].volume, targetVolume(), DUCK_MS, token);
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
    },
  };
}
