import { CHARACTERS, getCharacter } from "../config/constants";
import { championFinaleTags, finaleRaceNoteLines } from "../game/tutorialSteps";
import { el } from "./dom";
import { createTutorialConfetti, type TutorialConfetti } from "./tutorialConfetti";
import { playTutorialSfx } from "./tutorialSfx";

export type TutorialHighlight =
  | "steer"
  | "left"
  | "right"
  | "drift"
  | "brake"
  | "skill"
  | "ult"
  | "rear"
  | "accel";

export interface TutorialOverlayModel {
  visible: boolean;
  stepLabel?: string;
  title?: string;
  icon?: string;
  action?: string;
  lines?: string[];
  progress?: number;
  progressLabel?: string;
  dialog?: string;
  hint: string;
  showHint: boolean;
  warn?: string;
  showSkip?: boolean;
  showRetry?: boolean;
  highlights: TutorialHighlight[];
}

export interface TutorialOverlay {
  root: HTMLElement;
  update: (model: TutorialOverlayModel) => void;
  showBanner: (text: string) => void;
  showResult: (title: string, detail: string) => void;
  showNice: () => void;
  hideAll: () => void;
  showFinale: (onLobby: () => void, onRetryChar?: () => void) => void;
  hideFinale: () => void;
  onAdvance: (handler: (() => void) | null) => void;
  onSkip: (handler: (() => void) | null) => void;
  onRetry: (handler: (() => void) | null) => void;
  dispose: () => void;
}

const HIGHLIGHT_TARGETS: Record<TutorialHighlight, string[]> = {
  steer: ["btn-steer"],
  left: ["btn-steer"],
  right: ["btn-steer"],
  drift: ["btn-drift"],
  brake: ["btn-brake"],
  skill: ["btn-skill"],
  ult: ["btn-ultimate"],
  rear: ["btn-rear"],
  accel: ["btn-accel"],
};

const PC_KEYS: Record<TutorialHighlight, string> = {
  steer: "◀ A   ▶ D",
  left: "◀ A",
  right: "▶ D",
  drift: "DRIFT  Shift / Space",
  brake: "BRAKE  S",
  skill: "A 스킬  Q / E",
  ult: "Z 필살기",
  rear: "후방  C / R",
  accel: "ACCEL  W / ↑",
};

const RING_POOL = 8;
const INTRO_EXIT_MS = 400;

function isTouchUi(): boolean {
  return window.matchMedia("(pointer: coarse)").matches;
}

interface RingSlot {
  ring: HTMLElement;
  arrow: HTMLElement;
}

export function createTutorialOverlay(parent: HTMLElement): TutorialOverlay {
  const root = el("div", "tut-run hidden");
  root.dataset.testid = "tutorial-run";
  root.setAttribute("aria-live", "polite");

  const dialog = el("div", "tut-run-dialog");
  const badge = el("div", "tut-run-badge", "실습");
  badge.setAttribute("aria-hidden", "true");
  const copy = el("div", "tut-run-copy");
  const step = el("p", "tut-run-step", "STEP 1");
  const title = el("strong", "tut-run-title", "");
  const line = el("p", "tut-run-line");
  const warn = el("p", "tut-run-warn hidden");
  warn.dataset.testid = "tutorial-run-warn";
  const meter = el("div", "tut-run-meter");
  const meterFill = el("i", "tut-run-meter-fill");
  const meterLabel = el("span", "tut-run-meter-label");
  meter.append(meterFill, meterLabel);
  const hint = el("button", "tut-run-hint", "실습 시작");
  hint.type = "button";
  hint.dataset.testid = "tutorial-run-next";
  copy.append(step, title, line, warn, meter, hint);
  dialog.append(badge, copy);

  const actions = el("div", "tut-run-actions");
  const retry = el("button", "tut-run-retry", "다시 해보기");
  retry.type = "button";
  retry.dataset.testid = "tutorial-run-retry";
  const skip = el("button", "tut-run-skip", "다음(건너뛰기)");
  skip.type = "button";
  skip.dataset.testid = "tutorial-run-skip";
  actions.append(retry, skip);

  const banner = el("div", "tut-run-banner hidden");
  banner.dataset.testid = "tutorial-run-banner";
  const result = el("div", "tut-run-result hidden");
  result.dataset.testid = "tutorial-run-result";
  const resultTitle = el("strong", "tut-run-result-title");
  const resultDetail = el("span", "tut-run-result-detail");
  result.append(resultTitle, resultDetail);
  const nice = el("div", "tut-run-nice hidden", "나이스!");
  nice.dataset.testid = "tutorial-run-nice";
  const keys = el("div", "tut-run-keys hidden");
  const rings = el("div", "tut-run-rings");
  const pool: RingSlot[] = [];
  for (let i = 0; i < RING_POOL; i += 1) {
    const ring = el("i", "tut-run-ring hidden");
    const arrow = el("b", "tut-run-arrow hidden", "▼");
    rings.append(ring, arrow);
    pool.push({ ring, arrow });
  }

  const finale = el("div", "tut-finale hidden");
  finale.dataset.testid = "tutorial-finale";
  const finaleCard = el("div", "tut-finale-card");
  finaleCard.append(el("strong", undefined, "튜토리얼 완료!"));
  finaleCard.append(el("p", "tut-finale-lead", "챔피언 고르기"));
  const champTabs = el("div", "tut-finale-tabs");
  champTabs.setAttribute("role", "tablist");
  const champBody = el("div", "tut-finale-champ");
  const champName = el("strong", "tut-finale-champ-name");
  const champTags = el("div", "tut-finale-tags");
  const champTrait = el("span", "tut-finale-tag");
  const champSkill = el("span", "tut-finale-tag");
  const champUlt = el("span", "tut-finale-tag");
  champTags.append(champTrait, champSkill, champUlt);
  champBody.append(champName, champTags);
  const notes = el("div", "tut-finale-notes");
  for (const text of finaleRaceNoteLines()) notes.append(el("span", "tut-finale-tag", text));
  const retryCharBtn = el("button", "tut-finale-retry", "다른 캐릭터로 튜토리얼 해보기");
  retryCharBtn.type = "button";
  retryCharBtn.dataset.testid = "tutorial-finale-retry-char";
  const lobbyBtn = el("button", "tut-finale-lobby", "로비로 나가기");
  lobbyBtn.type = "button";
  lobbyBtn.dataset.testid = "tutorial-finale-lobby";
  const finaleActions = el("div", "tut-finale-actions");
  finaleActions.append(retryCharBtn, lobbyBtn);
  finaleCard.append(champTabs, champBody, notes, finaleActions);
  finale.append(finaleCard);

  let champTab = CHARACTERS[0]?.id ?? "bear";
  const paintChamp = (): void => {
    const champ = getCharacter(champTab);
    const tags = championFinaleTags(champTab);
    champName.textContent = champ.name;
    champTrait.textContent = tags.trait;
    champSkill.textContent = `A ${tags.skill}`;
    champUlt.textContent = `Z ${tags.ult}`;
    for (const tab of champTabs.querySelectorAll<HTMLButtonElement>(".tut-finale-tab")) {
      tab.classList.toggle("is-on", tab.dataset.char === champTab);
    }
  };
  for (const champ of CHARACTERS) {
    const tab = el("button", "tut-finale-tab", champ.name);
    tab.type = "button";
    tab.dataset.char = champ.id;
    tab.setAttribute("role", "tab");
    tab.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      champTab = champ.id;
      paintChamp();
    });
    champTabs.append(tab);
  }
  paintChamp();

  root.append(dialog, actions, banner, result, nice, keys, rings, finale);
  parent.append(root);
  const confetti: TutorialConfetti = createTutorialConfetti(parent);

  let advance: (() => void) | null = null;
  let skipHandler: (() => void) | null = null;
  let retryHandler: (() => void) | null = null;
  let lobbyHandler: (() => void) | null = null;
  let retryCharHandler: (() => void) | null = null;
  let bannerTimer = 0;
  let niceTimer = 0;
  let lastHighlights = "";
  let liveHighlights: TutorialHighlight[] = [];
  let hintOpen = false;
  let introLeaving = false;
  let introLeaveTimer = 0;

  const setIntroInteractive = (on: boolean): void => {
    const value = on ? "auto" : "none";
    dialog.style.pointerEvents = value;
    hint.style.pointerEvents = value;
    retry.style.pointerEvents = "auto";
    skip.style.pointerEvents = "auto";
    dialog.style.opacity = on ? "1" : "";
    dialog.style.visibility = on ? "visible" : "";
    hint.style.opacity = on ? "1" : "";
    hint.style.visibility = on ? "visible" : "";
    hint.disabled = false;
    retry.disabled = false;
    skip.disabled = false;
    root.classList.toggle("is-intro", on);
    document.body.classList.toggle("tutorial-intro", on);
  };

  const clearIntroLeave = (): void => {
    if (introLeaveTimer) window.clearTimeout(introLeaveTimer);
    introLeaveTimer = 0;
    introLeaving = false;
    dialog.classList.remove("is-leaving", "closing", "fade-out", "hidden");
    hint.classList.remove("closing", "fade-out");
    setIntroInteractive(false);
  };

  const restoreIntroUi = (): void => {
    if (introLeaveTimer) window.clearTimeout(introLeaveTimer);
    introLeaveTimer = 0;
    introLeaving = false;
    dialog.classList.remove("hidden", "is-leaving", "closing", "fade-out");
    hint.classList.remove("hidden", "closing", "fade-out");
    hintOpen = true;
    setIntroInteractive(true);
  };

  const beginIntroLeave = (): void => {
    if (introLeaving) return;
    introLeaving = true;
    hintOpen = false;
    setIntroInteractive(false);
    dialog.classList.add("is-leaving");
    if (introLeaveTimer) window.clearTimeout(introLeaveTimer);
    introLeaveTimer = window.setTimeout(() => {
      introLeaveTimer = 0;
      introLeaving = false;
      dialog.classList.remove("is-leaving", "closing", "fade-out");
      dialog.classList.add("hidden");
      setIntroInteractive(false);
    }, INTRO_EXIT_MS);
  };

  const clearTimers = (): void => {
    if (bannerTimer) window.clearTimeout(bannerTimer);
    if (niceTimer) window.clearTimeout(niceTimer);
    bannerTimer = 0;
    niceTimer = 0;
  };

  const hideRings = (): void => {
    for (const slot of pool) {
      slot.ring.classList.add("hidden");
      slot.arrow.classList.add("hidden");
    }
  };

  const placeRings = (highlights: TutorialHighlight[]): void => {
    hideRings();
    if (!isTouchUi() || highlights.length === 0) return;
    const seen = new Set<string>();
    let used = 0;
    for (const key of highlights) {
      for (const id of HIGHLIGHT_TARGETS[key]) {
        if (seen.has(id) || used >= pool.length) continue;
        seen.add(id);
        const target = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
        if (!target || target.classList.contains("hidden")) continue;
        const box = target.getBoundingClientRect();
        if (box.width < 8 || box.height < 8) continue;
        const slot = pool[used];
        used += 1;
        slot.ring.classList.remove("hidden");
        slot.arrow.classList.remove("hidden");
        slot.ring.style.left = `${box.left - 7}px`;
        slot.ring.style.top = `${box.top - 7}px`;
        slot.ring.style.width = `${box.width + 14}px`;
        slot.ring.style.height = `${box.height + 14}px`;
        slot.arrow.style.left = `${box.left + box.width * 0.5 - 8}px`;
        slot.arrow.style.top = `${Math.max(8, box.top - 22)}px`;
      }
    }
  };

  const renderKeys = (highlights: TutorialHighlight[]): void => {
    keys.replaceChildren();
    if (isTouchUi() || highlights.length === 0) {
      keys.classList.add("hidden");
      return;
    }
    keys.classList.remove("hidden");
    for (const key of highlights) keys.append(el("span", "tut-run-key", PC_KEYS[key]));
  };

  const stopUiEvent = (event: Event): void => {
    event.preventDefault();
    event.stopPropagation();
  };
  const onRootPointer = (event: Event): void => {
    const target = event.target as HTMLElement | null;
    if (!target?.closest("button")) return;
    event.stopPropagation();
  };
  root.addEventListener("pointerdown", onRootPointer);
  root.addEventListener("touchstart", onRootPointer, { passive: true });
  root.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    const btn = target?.closest("button");
    if (!btn || !root.contains(btn)) return;
    stopUiEvent(event);
    if (btn === hint) {
      if (!hintOpen || introLeaving || hint.disabled) return;
      beginIntroLeave();
      advance?.();
      return;
    }
    if (btn === skip) {
      skipHandler?.();
      return;
    }
    if (btn === retry) {
      retryHandler?.();
      return;
    }
    if (btn === lobbyBtn) {
      lobbyHandler?.();
      return;
    }
    if (btn === retryCharBtn) {
      retryCharHandler?.();
    }
  });
  const onKey = (event: KeyboardEvent): void => {
    if (root.classList.contains("hidden") || !hintOpen) return;
    if (event.code !== "Space" && event.code !== "Enter") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    beginIntroLeave();
    advance?.();
  };
  window.addEventListener("keydown", onKey, true);

  const paintAction = (text: string): void => {
    line.replaceChildren();
    const source = text || "";
    const re = /\[\[(.+?)\]\]/g;
    let last = 0;
    let match = re.exec(source);
    while (match) {
      if (match.index > last) line.append(document.createTextNode(source.slice(last, match.index)));
      line.append(el("b", "tut-run-keywd", match[1] ?? ""));
      last = match.index + match[0].length;
      match = re.exec(source);
    }
    if (last < source.length) line.append(document.createTextNode(source.slice(last)));
  };

  const onResize = (): void => {
    if (root.classList.contains("hidden")) return;
    placeRings(liveHighlights);
  };
  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", onResize);

  return {
    root,
    update(model) {
      root.classList.toggle("hidden", !model.visible);
      document.body.classList.toggle("tutorial-run", model.visible);
      step.textContent = model.stepLabel ?? "";
      title.textContent = model.title ?? "";
      badge.textContent = model.icon || "실습";
      paintAction(model.action ?? model.lines?.[0] ?? model.dialog ?? "");
      const warnText = model.warn ?? "";
      warn.textContent = warnText;
      warn.classList.toggle("hidden", !warnText);
      const ratio = Math.max(0, Math.min(1, model.progress ?? 0));
      meterFill.style.width = `${Math.round(ratio * 100)}%`;
      meterLabel.textContent = model.progressLabel ?? "";
      hint.textContent = model.hint || "실습 시작";
      if (model.showHint) {
        restoreIntroUi();
      } else if (introLeaving) {
        hintOpen = false;
        hint.classList.add("hidden");
        dialog.classList.add("is-leaving");
        setIntroInteractive(false);
      } else {
        hintOpen = false;
        hint.classList.add("hidden");
        if (!dialog.classList.contains("is-leaving")) dialog.classList.remove("hidden");
        setIntroInteractive(false);
        dialog.style.pointerEvents = "none";
      }
      skip.classList.toggle("hidden", model.showSkip === false);
      retry.classList.toggle("hidden", model.showRetry === false);
      liveHighlights = model.highlights;
      const stamp = model.highlights.join(",");
      if (stamp !== lastHighlights) {
        lastHighlights = stamp;
        renderKeys(model.highlights);
      }
      if (model.visible) placeRings(model.highlights);
      else hideRings();
    },
    showBanner(text) {
      playTutorialSfx("banner");
      banner.textContent = text;
      banner.classList.remove("hidden", "is-out");
      banner.classList.add("is-in");
      if (bannerTimer) window.clearTimeout(bannerTimer);
      bannerTimer = window.setTimeout(() => {
        banner.classList.add("is-out");
        bannerTimer = window.setTimeout(() => banner.classList.add("hidden"), 280);
      }, 1400);
    },
    showResult(title, detail) {
      playTutorialSfx("banner");
      resultTitle.textContent = title;
      resultDetail.textContent = detail;
      result.classList.remove("hidden", "is-out");
      result.classList.add("is-in");
      if (bannerTimer) window.clearTimeout(bannerTimer);
      bannerTimer = window.setTimeout(() => {
        result.classList.add("is-out");
        bannerTimer = window.setTimeout(() => result.classList.add("hidden"), 280);
      }, 2700);
    },
    showNice() {
      playTutorialSfx("step_clear");
      nice.classList.remove("hidden");
      nice.classList.remove("is-pop");
      void nice.offsetWidth;
      nice.classList.add("is-pop");
      if (niceTimer) window.clearTimeout(niceTimer);
      niceTimer = window.setTimeout(() => nice.classList.add("hidden"), 1100);
    },
    hideAll() {
      clearTimers();
      clearIntroLeave();
      dialog.classList.remove("hidden");
      root.classList.add("hidden");
      banner.classList.add("hidden");
      result.classList.add("hidden");
      nice.classList.add("hidden");
      keys.classList.add("hidden");
      finale.classList.add("hidden");
      confetti.stop();
      hideRings();
      document.body.classList.remove("tutorial-run", "tutorial-intro");
      root.classList.remove("is-intro");
      lastHighlights = "";
      liveHighlights = [];
      hintOpen = false;
      lobbyHandler = null;
      retryCharHandler = null;
    },
    showFinale(onLobby, onRetryChar) {
      lobbyHandler = onLobby;
      retryCharHandler = onRetryChar ?? null;
      champTab = CHARACTERS[0]?.id ?? "bear";
      paintChamp();
      finale.classList.remove("hidden");
      actions.classList.add("hidden");
      dialog.classList.add("hidden");
      playTutorialSfx("finish");
      banner.textContent = "튜토리얼 완료!";
      banner.classList.remove("hidden", "is-out");
      banner.classList.add("is-in");
      if (bannerTimer) window.clearTimeout(bannerTimer);
      bannerTimer = window.setTimeout(() => {
        banner.classList.add("is-out");
        bannerTimer = window.setTimeout(() => banner.classList.add("hidden"), 280);
      }, 1800);
      confetti.start();
    },
    hideFinale() {
      finale.classList.add("hidden");
      actions.classList.remove("hidden");
      dialog.classList.remove("hidden");
      confetti.stop();
      lobbyHandler = null;
      retryCharHandler = null;
    },
    onAdvance(handler) {
      advance = handler;
    },
    onSkip(handler) {
      skipHandler = handler;
    },
    onRetry(handler) {
      retryHandler = handler;
    },
    dispose() {
      clearTimers();
      clearIntroLeave();
      confetti.dispose();
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      document.body.classList.remove("tutorial-run", "tutorial-intro");
      root.remove();
    },
  };
}
