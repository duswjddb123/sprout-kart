import type { RaceAudio } from "../game/audio";
import { el } from "./dom";

export function createAudioControls(audio: RaceAudio): HTMLElement {
  const root = el("div", "audio-panel");
  root.dataset.testid = "audio-panel";
  const settings = audio.getSettings();
  const mute = el("button", "audio-mute", settings.muted ? "음소거 해제" : "음소거");
  mute.type = "button";
  mute.dataset.testid = "audio-mute";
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
    mute.textContent = audio.getSettings().muted ? "음소거 해제" : "음소거";
  };
  mute.addEventListener("click", () => {
    audio.unlock();
    audio.setMuted(!audio.getSettings().muted);
    syncMute();
    audio.ui();
  });
  bgm.addEventListener("input", () => {
    audio.unlock();
    audio.setBgmVolume(Number(bgm.value) / 100);
  });
  sfx.addEventListener("input", () => {
    audio.unlock();
    audio.setSfxVolume(Number(sfx.value) / 100);
  });
  root.append(mute, bgmLabel, sfxLabel);
  return root;
}
