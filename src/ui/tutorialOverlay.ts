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
  | "rear";

export interface TutorialOverlayModel {
  visible: boolean;
  dialog: string;
  hint: string;
  showHint: boolean;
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
  onAdvance: (handler: (() => void) | null) => void;
  onSkip: (handler: (() => void) | null) => void;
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
  const badge = el("div", "tut-run-badge", "🐻");
  badge.setAttribute("aria-hidden", "true");
  const copy = el("div", "tut-run-copy");
  const line = el("p", "tut-run-line");
  const hint = el("button", "tut-run-hint", "다음 (Space / 화면 탭)");
  hint.type = "button";
  hint.dataset.testid = "tutorial-run-next";
  copy.append(line, hint);
  dialog.append(badge, copy);

  const skip = el("button", "tut-run-skip", "건너뛰기");
  skip.type = "button";
  skip.dataset.testid = "tutorial-run-skip";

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

  const finale = el("div", "tut-finale hidden");
  finale.dataset.testid = "tutorial-finale";
  const finaleCard = el("div", "tut-finale-card");
  finaleCard.append(el("strong", undefined, "튜토리얼 완료!"));
  finaleCard.append(el("p", undefined, "항상 6명 리버스 그리드 (친구들과 같은 캐릭터 중복 선택 가능!): 실전은 항상 6명이 달리며, 실제 플레이어는 AI 뒤에서 출발해 추월하는 방식!"));
  finaleCard.append(el("p", undefined, "공정성 UI (일시정지 없음): 좌상단에는 자기 등수만 보이고, 경기 중 일시정지 버튼은 없으며, 나가고 싶을 땐 우측 상단 로비로 버튼을 사용!"));
  finaleCard.append(el("p", undefined, "공방 핵심: 브레이크를 밟으면 감속과 동시에 A 스킬을 방어하고, 막아내면 필살기 게이지가 +20% 차올라! 뿔황소는 카트 충돌 시 2초 +30%(쿨타임 2초). Z 필살기는 관통 주의!"));
  const lobbyBtn = el("button", "tut-finale-lobby", "로비로 가기");
  lobbyBtn.type = "button";
  lobbyBtn.dataset.testid = "tutorial-finale-lobby";
  finaleCard.append(lobbyBtn);
  finale.append(finaleCard);

  root.append(dialog, skip, banner, nice, keys, rings, finale);
  parent.append(root);
  const confetti: TutorialConfetti = createTutorialConfetti(parent);

  let advance: (() => void) | null = null;
  let skipHandler: (() => void) | null = null;
  let lobbyHandler: (() => void) | null = null;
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

  const placeSkip = (): void => {
    const tools = document.querySelector<HTMLElement>(".hud-tools");
    if (!tools) return;
    const box = tools.getBoundingClientRect();
    if (box.width < 8) return;
    const skipW = skip.getBoundingClientRect().width || 72;
    skip.style.top = `${Math.max(8, box.top)}px`;
    skip.style.left = `${Math.max(8, box.left - skipW - 8)}px`;
    skip.style.right = "auto";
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
  dialog.addEventListener("click", (event) => {
    if (event.target === hint) return;
    if (hintOpen) advance?.();
  });
  skip.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    skipHandler?.();
  });
  lobbyBtn.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    lobbyHandler?.();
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
    placeSkip();
    placeRings(liveHighlights);
  };
  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", onResize);

  return {
    root,
    update(model) {
      root.classList.toggle("hidden", !model.visible);
      document.body.classList.toggle("tutorial-run", model.visible);
      line.textContent = model.dialog;
      hint.textContent = model.hint || "다음 (Space / 화면 탭)";
      hintOpen = model.showHint;
      hint.classList.toggle("hidden", !model.showHint);
      dialog.classList.toggle("is-tappable", model.showHint);
      liveHighlights = model.highlights;
      const stamp = model.highlights.join(",");
      if (stamp !== lastHighlights) {
        lastHighlights = stamp;
        renderKeys(model.highlights);
      }
      if (model.visible) {
        placeSkip();
        placeRings(model.highlights);
      } else hideRings();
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
      confetti.stop();
      hideRings();
      document.body.classList.remove("tutorial-run");
      lastHighlights = "";
      liveHighlights = [];
      hintOpen = false;
      lobbyHandler = null;
    },
    showFinale(onLobby) {
      lobbyHandler = onLobby;
      finale.classList.remove("hidden");
      skip.classList.add("hidden");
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
      skip.classList.remove("hidden");
      dialog.classList.remove("hidden");
      confetti.stop();
      lobbyHandler = null;
    },
    onAdvance(handler) {
      advance = handler;
    },
    onSkip(handler) {
      skipHandler = handler;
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
