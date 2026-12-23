import type { RaceAudio } from "../game/audio";
import { el } from "./dom";

export function createAudioControls(audio: RaceAudio): HTMLElement {
  const root = el("div", "audio-panel");
  root.dataset.testid = "audio-panel";
  const settings = audio.getSettings();
  const mute = el("button", "audio-mute", settings.muted ? "🔇" : "🔊");
  mute.type = "button";
  mute.dataset.testid = "audio-mute";
  mute.setAttribute("aria-label", settings.muted ? "BGM 켜기" : "BGM 끄기");
  const bgmLabel = el("label", "audio-row");
  bgmLabel.append(el("span", undefined, "BGM"));
  const bgm = document.createElement("input");
  bgm.type = "range";
  bgm.min = "0";
  bgm.max = "100";
  bgm.value = String(Math.round(settings.bgmVolume * 100));
  bgm.dataset.testid = "audio-bgm";
  bgmLabel.append(bgm);
  const sfxLabel = el("label", "audio-row");
  sfxLabel.append(el("span", undefined, "효과음"));
  const sfx = document.createElement("input");
  sfx.type = "range";
  sfx.min = "0";
  sfx.max = "100";
  sfx.value = String(Math.round(settings.sfxVolume * 100));
  sfx.dataset.testid = "audio-sfx";
  sfxLabel.append(sfx);
  const syncMute = (): void => {
    const muted = audio.getSettings().muted;
    mute.textContent = muted ? "🔇" : "🔊";
    mute.setAttribute("aria-label", muted ? "BGM 켜기" : "BGM 끄기");
    bgm.value = String(Math.round(audio.getSettings().bgmVolume * 100));
  };
  mute.addEventListener("click", () => {
    audio.unlock();
    audio.setBgmMuted(!audio.getSettings().muted);
    syncMute();
    audio.ui();
  });
  bgm.addEventListener("input", () => {
    audio.unlock();
    audio.setBgmVolume(Number(bgm.value) / 100);
  });
  audio.onBgmChange(() => syncMute());
  sfx.addEventListener("input", () => {
    audio.unlock();
    audio.setSfxVolume(Number(sfx.value) / 100);
  });
  root.append(mute, bgmLabel, sfxLabel);
  return root;
}
