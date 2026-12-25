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
  lines?: string[];
  progress?: number;
  progressLabel?: string;
  dialog?: string;
  hint: string;
  showHint: boolean;
  showSkip?: boolean;
  showRetry?: boolean;
  highlights: TutorialHighlight[];
}

export interface TutorialOverlay {
  root: HTMLElement;
  update: (model: TutorialOverlayModel) => void;
  showBanner: (text: string) => void;
  showNice: () => void;
  hideAll: () => void;
  showFinale: (onLobby: () => void) => void;
  hideFinale: () => void;
  showCatalog: (lines: string[], onContinue: () => void) => void;
  hideCatalog: () => void;
  onAdvance: (handler: (() => void) | null) => void;
  onSkip: (handler: (() => void) | null) => void;
  onRetry: (handler: (() => void) | null) => void;
  dispose: () => void;
}

const HIGHLIGHT_TARGETS: Record<TutorialHighlight, string[]> = {
  steer: ["btn-left", "btn-right"],
  left: ["btn-left"],
  right: ["btn-right"],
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
  const meter = el("div", "tut-run-meter");
  const meterFill = el("i", "tut-run-meter-fill");
  const meterLabel = el("span", "tut-run-meter-label");
  meter.append(meterFill, meterLabel);
  const hint = el("button", "tut-run-hint", "실습 시작");
  hint.type = "button";
  hint.dataset.testid = "tutorial-run-next";
  copy.append(step, title, line, meter, hint);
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

  const catalog = el("div", "tut-catalog hidden");
  catalog.dataset.testid = "tutorial-reward-catalog";
  const catalogCard = el("div", "tut-catalog-card");
  catalogCard.append(el("strong", undefined, "클로버 보상 10종"));
  const catalogList = el("div", "tut-catalog-list");
  const catalogBtn = el("button", "tut-catalog-go", "카드 고르기");
  catalogBtn.type = "button";
  catalogCard.append(catalogList, catalogBtn);
  catalog.append(catalogCard);

  const finale = el("div", "tut-finale hidden");
  finale.dataset.testid = "tutorial-finale";
  const finaleCard = el("div", "tut-finale-card");
  finaleCard.append(el("strong", undefined, "전반부 튜토리얼 완료!"));
  finaleCard.append(el("p", undefined, "스타트 부스트, 드리프트, 장미·클로버 보상, 타이어 마모, 피트 정비를 직접 해 봤어."));
  finaleCard.append(el("p", undefined, "전투·필살기·4챔피언 총정리는 다음 단계에서 이어진다. 지금은 로비로 돌아가 실전 6인 레이스를 달려 보자."));
  const lobbyBtn = el("button", "tut-finale-lobby", "로비로 가기");
  lobbyBtn.type = "button";
  lobbyBtn.dataset.testid = "tutorial-finale-lobby";
  finaleCard.append(lobbyBtn);
  finale.append(finaleCard);

  root.append(dialog, actions, banner, nice, keys, rings, catalog, finale);
  parent.append(root);
  const confetti: TutorialConfetti = createTutorialConfetti(parent);

  let advance: (() => void) | null = null;
  let skipHandler: (() => void) | null = null;
  let retryHandler: (() => void) | null = null;
  let lobbyHandler: (() => void) | null = null;
  let catalogHandler: (() => void) | null = null;
  let bannerTimer = 0;
  let niceTimer = 0;
  let lastHighlights = "";
  let liveHighlights: TutorialHighlight[] = [];
  let hintOpen = false;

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

  hint.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    advance?.();
  });
  skip.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    skipHandler?.();
  });
  retry.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    retryHandler?.();
  });
  lobbyBtn.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    lobbyHandler?.();
  });
  catalogBtn.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    catalog.classList.add("hidden");
    const next = catalogHandler;
    catalogHandler = null;
    next?.();
  });

  const onKey = (event: KeyboardEvent): void => {
    if (root.classList.contains("hidden") || !hintOpen) return;
    if (event.code !== "Space" && event.code !== "Enter") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    advance?.();
  };
  window.addEventListener("keydown", onKey, true);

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
      const lines = model.lines?.length ? model.lines : [model.dialog ?? ""];
      line.textContent = lines.filter(Boolean).join("\n");
      line.style.whiteSpace = "pre-line";
      const ratio = Math.max(0, Math.min(1, model.progress ?? 0));
      meterFill.style.width = `${Math.round(ratio * 100)}%`;
      meterLabel.textContent = model.progressLabel ?? "";
      hint.textContent = model.hint || "실습 시작";
      hintOpen = model.showHint;
      hint.classList.toggle("hidden", !model.showHint);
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
      root.classList.add("hidden");
      banner.classList.add("hidden");
      nice.classList.add("hidden");
      keys.classList.add("hidden");
      finale.classList.add("hidden");
      catalog.classList.add("hidden");
      confetti.stop();
      hideRings();
      document.body.classList.remove("tutorial-run");
      lastHighlights = "";
      liveHighlights = [];
      hintOpen = false;
      lobbyHandler = null;
      catalogHandler = null;
    },
    showFinale(onLobby) {
      lobbyHandler = onLobby;
      finale.classList.remove("hidden");
      actions.classList.add("hidden");
      dialog.classList.add("hidden");
      playTutorialSfx("finish");
      banner.textContent = "전반부 튜토리얼 완료!";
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
    },
    showCatalog(lines, onContinue) {
      catalogHandler = onContinue;
      catalogList.replaceChildren();
      for (const text of lines) catalogList.append(el("p", "tut-catalog-line", text));
      catalog.classList.remove("hidden");
    },
    hideCatalog() {
      catalog.classList.add("hidden");
      catalogHandler = null;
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
      confetti.dispose();
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      document.body.classList.remove("tutorial-run");
      root.remove();
    },
  };
}
