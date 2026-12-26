import {
  CLOVER_GOAL_COUNT,
  COLLISION_SLOW_IMMUNITY_SEC,
  DRIFT,
  PIT_EXIT_BUFF_DURATION,
  PIT_EXIT_SPEED_BONUS,
  PIT_TIRE_SWAP_DURATION_SEC,
  STEER,
  TIRE_PERIODIC_INTERVAL_SEC,
  BRAKE_GUARD_RULE,
  TIRE_PERIODIC_RULE,
  CLOVER_REWARD_RULE,
  STEP6_PIT_RULE,
  TIRE_WEAR_PER_15S_BY_CHAR,
  GUARD_ULT_CHARGE,
  RACE_TOTAL_RACERS,
  UNIQUE_SKILLS,
  ULTIMATE_CHARGE,
} from "../config/constants";
import { el } from "./dom";

export const TUTORIAL_SEEN_KEY = "luckySprout_tutorialSeen_v1";

export type TutorialUiEvent = "open" | "close" | "skip" | "complete" | "slide";

export interface TutorialController {
  root: HTMLElement;
  open: (source?: "manual" | "first") => void;
  close: (reason?: "skip" | "complete" | "start") => void;
  isOpen: () => boolean;
  maybeOpenFirstVisit: () => void;
  dispose: () => void;
}

/** 추후 BGM·효과음 연결용. Phase 3에서는 호출만 한다. */
export let onTutorialUiEvent: ((event: TutorialUiEvent, slide: number) => void) | null = null;

/** Phase 4 실전 연습 진입. 등록되지 않으면 버튼을 숨긴다. */
export let onStartPracticeTutorial: (() => void) | null = null;

export function setOnTutorialUiEvent(handler: ((event: TutorialUiEvent, slide: number) => void) | null): void {
  onTutorialUiEvent = handler;
}

export function setOnStartPracticeTutorial(handler: (() => void) | null): void {
  onStartPracticeTutorial = handler;
}

const SLIDE_COUNT = 4;

function pctFromRatio(ratio: number): number {
  return Math.round((1 - ratio) * 100);
}

function skillCooldownRange(): { min: number; max: number } {
  const values = Object.values(UNIQUE_SKILLS).map((skill) => skill.cooldown);
  return { min: Math.min(...values), max: Math.max(...values) };
}

function readSeen(): boolean {
  try {
    return localStorage.getItem(TUTORIAL_SEEN_KEY) === "1";
  } catch {
    return sessionSeen;
  }
}

function writeSeen(): void {
  sessionSeen = true;
  try {
    localStorage.setItem(TUTORIAL_SEEN_KEY, "1");
  } catch {
    /* 시크릿 모드 등 localStorage 불가 */
  }
}

let sessionSeen = false;

function miniBtn(className: string, label: string, sub?: string): HTMLElement {
  const node = el("span", className);
  node.append(el("b", undefined, label));
  if (sub) node.append(el("small", undefined, sub));
  return node;
}

function bullet(text: string): HTMLElement {
  return el("p", "tutorial-line", text);
}

export function createTutorial(): TutorialController {
  const existing = document.getElementById("tutorial-overlay");
  const root = existing ?? el("div", "tutorial-overlay hidden");
  root.id = "tutorial-overlay";
  root.classList.add("tutorial-overlay", "hidden");
  root.dataset.testid = "tutorial-modal";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "튜토리얼");
  root.replaceChildren();

  const card = el("div", "tutorial-card");
  const skip = el("button", "tutorial-skip", "건너뛰기");
  skip.type = "button";
  skip.dataset.testid = "tutorial-skip";
  skip.setAttribute("aria-label", "건너뛰기");
  skip.append(el("span", "tutorial-skip-x", "×"));

  const head = el("div", "tutorial-head");
  const kicker = el("span", "tutorial-kicker", "1 / 4");
  kicker.dataset.testid = "tutorial-index";
  const title = el("h2", "tutorial-title");
  head.append(kicker, title);

  const body = el("div", "tutorial-body");
  const visual = el("div", "tutorial-visual");
  const copy = el("div", "tutorial-copy");
  body.append(visual, copy);

  const nav = el("div", "tutorial-nav");
  const prev = el("button", "tutorial-arrow", "‹");
  const next = el("button", "tutorial-arrow", "›");
  prev.type = "button";
  next.type = "button";
  prev.dataset.testid = "tutorial-prev";
  next.dataset.testid = "tutorial-next";
  prev.setAttribute("aria-label", "이전 카드");
  next.setAttribute("aria-label", "다음 카드");
  const dots = el("div", "tutorial-dots");
  dots.dataset.testid = "tutorial-dots";
  const dotNodes = Array.from({ length: SLIDE_COUNT }, (_, index) => {
    const dot = el("button", "tutorial-dot");
    dot.type = "button";
    dot.dataset.testid = `tutorial-dot-${index}`;
    dot.setAttribute("aria-label", `${index + 1}장`);
    dot.addEventListener("click", () => goTo(index));
    return dot;
  });
  dots.append(...dotNodes);
  nav.append(prev, dots, next);

  const lastActions = el("div", "tutorial-last-actions hidden");
  const startNow = el("button", "tutorial-start-btn", "바로 시작");
  startNow.type = "button";
  startNow.dataset.testid = "tutorial-start";
  const practice = el("button", "tutorial-practice-btn hidden", "실전 연습 해보기");
  practice.type = "button";
  practice.dataset.testid = "tutorial-practice";
  lastActions.append(startNow, practice);

  card.append(skip, head, body, nav, lastActions);
  root.append(card);
  if (!root.parentElement) document.body.append(root);

  let open = false;
  let slide = 0;
  let swipeX = 0;
  let swipeY = 0;
  let swiping = false;

  const driftSlowPct = pctFromRatio(DRIFT.slowBase);
  const driftBoostPct = Math.round((DRIFT.boostMul - 1) * 100);
  const steerPenaltyPct = pctFromRatio(STEER.penaltyRatio);
  const pitBoostPct = Math.round(PIT_EXIT_SPEED_BONUS * 100);
  const skillCd = skillCooldownRange();
  const skillCdText = skillCd.min === skillCd.max ? `${skillCd.min}초` : `${skillCd.min}~${skillCd.max}초`;

  const emit = (event: TutorialUiEvent): void => {
    // TODO: 추후 튜토리얼 UI 효과음 연결
    onTutorialUiEvent?.(event, slide);
  };

  const renderSlide = (): void => {
    kicker.textContent = `${slide + 1} / ${SLIDE_COUNT}`;
    visual.replaceChildren();
    copy.replaceChildren();
    prev.disabled = slide === 0;
    next.disabled = slide === SLIDE_COUNT - 1;
    next.classList.toggle("hidden", slide === SLIDE_COUNT - 1);
    lastActions.classList.toggle("hidden", slide !== SLIDE_COUNT - 1);
    const practiceReady = typeof onStartPracticeTutorial === "function";
    practice.classList.toggle("hidden", !practiceReady);
    practice.disabled = !practiceReady;
    dotNodes.forEach((dot, index) => {
      dot.classList.toggle("is-on", index === slide);
      dot.textContent = index === slide ? "●" : "○";
    });

    if (slide === 0) {
      title.textContent = "출발 · 조향 · 드리프트";
      const grid = el("div", "tutorial-grid");
      grid.append(
        el("span", "tutorial-grid-label", "앞줄 AI"),
        miniKart("AI", "ai"),
        miniKart("AI", "ai"),
        el("span", "tutorial-grid-label", "뒷줄 나"),
        miniKart("나", "me"),
        miniKart("빈자리 AI", "ai"),
      );
      const pads = el("div", "tutorial-pads");
      const leftPad = el("div", "tutorial-pad-row");
      leftPad.append(miniBtn("tut-ctrl", "◀", "A"), miniBtn("tut-ctrl", "▶", "D"));
      pads.append(leftPad, miniBtn("tut-drift", "DRIFT", "Shift"), miniBtn("tut-brake", "BRAKE", "S"));
      visual.append(grid, pads);
      copy.append(
        bullet(`항상 ${RACE_TOTAL_RACERS}명 리버스 그리드 (친구들과 같은 캐릭터 중복 선택 가능!). AI보다 뒤에서 출발!`),
        bullet(`멀티 인원이 적으면 방장이 AI로 빈자리를 채워 항상 ${RACE_TOTAL_RACERS}명이 달려요.`),
        bullet(`좌우 스와이프(PC는 A/D) + DRIFT를 같이 누르면 ${DRIFT.duration}초 감속(-${driftSlowPct}%) 후 ${DRIFT.boostDuration}초 부스트(+${driftBoostPct}%).`),
        bullet(`드리프트 없이 ${STEER.penaltyDelay}초 이상 꺾으면 -${steerPenaltyPct}% 감속 주의. PC는 Shift(드리프트) · S(브레이크).`),
      );
      return;
    }

    if (slide === 1) {
      title.textContent = "감속 · 피트스톱 · 경기 규칙";
      const pit = el("div", "tutorial-pit");
      pit.append(
        el("span", "tutorial-chip is-slow", `타이어 ${TIRE_PERIODIC_INTERVAL_SEC}초 -${TIRE_WEAR_PER_15S_BY_CHAR.bear}~${TIRE_WEAR_PER_15S_BY_CHAR.bull}%`),
        el("span", "tutorial-chip is-pit", "우측 피트 터널"),
        el("span", "tutorial-chip is-ok", `${PIT_TIRE_SWAP_DURATION_SEC}초 정비`),
        el("span", "tutorial-chip is-boost", `탈출 +${pitBoostPct}%`),
      );
      const lobbyHint = el("div", "tutorial-lobby-hint");
      lobbyHint.append(el("span", "tut-lobby-btn", "⌂ 로비로"));
      visual.append(pit, lobbyHint);
      copy.append(
        bullet(`${STEP6_PIT_RULE} ${TIRE_PERIODIC_RULE}.`),
        bullet(`벽·카트 충돌 뒤에는 ${COLLISION_SLOW_IMMUNITY_SEC}초 동안 속도감소 면역.`),
        bullet(`피트 ${PIT_TIRE_SWAP_DURATION_SEC}초 정비: 타이어 100%, A 쿨타임 초기화, Z 게이지 유지.`),
        bullet(`탈출 후 ${PIT_EXIT_BUFF_DURATION}초 무적 + 속도 +${pitBoostPct}%.`),
        bullet("실시간 공정 레이스라 일시정지 없음 — 나가려면 우측 상단 로비로!"),
        bullet("좌상단에는 자기 등수만 보여. 뿔황소는 카트 충돌 시 2초 +30%, 가속이 끝난 뒤 쿨타임 2초!"),
      );
      return;
    }

    if (slide === 2) {
      title.textContent = "장미 회피 · 클로버 뽑기";
      const pick = el("div", "tutorial-pick");
      const rose = el("div", "tutorial-token is-rose");
      rose.append(el("b", undefined, "장미"), el("small", undefined, "감속 · 피하기"));
      const clover = el("div", "tutorial-token is-clover");
      clover.append(el("b", undefined, `클로버 ${CLOVER_GOAL_COUNT}`), el("small", undefined, "너구리는 6개"));
      const choice = el("div", "tutorial-choice");
      choice.append(el("span", undefined, "아이템 A"), el("em", undefined, "또는"), el("span", undefined, "아이템 B"));
      pick.append(rose, clover, choice);
      visual.append(pick);
      copy.append(
        bullet("빨간 장미는 감속! 피해서 달리세요."),
        bullet(`${CLOVER_REWARD_RULE}.`),
      );
      return;
    }

    title.textContent = "고유 스킬 A · 필살기 Z";
    const skills = el("div", "tutorial-skills");
    skills.append(miniBtn("tut-skill", "A", "Q/E"), miniBtn("tut-ult", "Z", "필살기"));
    const gauge = el("div", "tutorial-ult-gauge");
    gauge.append(el("span", undefined, "⚡ 필살기 게이지 바"), el("i"));
    visual.append(skills, gauge);
    copy.append(
      bullet(`A 스킬(PC Q/E, 좌회전 A와 별개): 클로버 없이 ${skillCdText} 쿨타임 견제. 타이어 피해 0%.`),
      bullet("Z 필살기: 하단 ⚡ 필살기 게이지 바가 100%일 때 발동."),
      bullet(`충전: 드리프트 부스트 +${ULTIMATE_CHARGE.driftBoost}, 클로버 +${ULTIMATE_CHARGE.clover}, 스킬 명중 +${ULTIMATE_CHARGE.skillHit}, 가드 성공 +${GUARD_ULT_CHARGE}.`),
      bullet(BRAKE_GUARD_RULE),
    );
  };

  const goTo = (index: number): void => {
    const nextSlide = Math.max(0, Math.min(SLIDE_COUNT - 1, index));
    if (nextSlide === slide && open) {
      renderSlide();
      return;
    }
    slide = nextSlide;
    renderSlide();
    if (open) emit("slide");
  };

  const openModal = (source: "manual" | "first" = "manual"): void => {
    if (open) return;
    open = true;
    slide = 0;
    root.classList.remove("hidden");
    document.body.classList.add("tutorial-open");
    renderSlide();
    emit("open");
    void source;
  };

  const closeModal = (reason: "skip" | "complete" | "start" = "complete"): void => {
    if (!open) return;
    open = false;
    root.classList.add("hidden");
    document.body.classList.remove("tutorial-open");
    writeSeen();
    emit(reason === "skip" ? "skip" : reason === "complete" ? "complete" : "close");
  };

  skip.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    closeModal("skip");
  });
  prev.addEventListener("click", (event) => {
    event.preventDefault();
    goTo(slide - 1);
  });
  next.addEventListener("click", (event) => {
    event.preventDefault();
    goTo(slide + 1);
  });
  startNow.addEventListener("click", (event) => {
    event.preventDefault();
    closeModal("complete");
  });
  practice.addEventListener("click", (event) => {
    event.preventDefault();
    if (!onStartPracticeTutorial) return;
    closeModal("complete");
    // TODO: 추후 튜토리얼 UI 효과음 연결
    onStartPracticeTutorial();
  });
  root.addEventListener("click", (event) => {
    if (event.target === root) closeModal("skip");
  });
  card.addEventListener("click", (event) => event.stopPropagation());

  const onPointerDown = (event: PointerEvent): void => {
    if (!open) return;
    swiping = true;
    swipeX = event.clientX;
    swipeY = event.clientY;
  };
  const onPointerUp = (event: PointerEvent): void => {
    if (!open || !swiping) return;
    swiping = false;
    const dx = event.clientX - swipeX;
    const dy = event.clientY - swipeY;
    if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0) goTo(slide + 1);
    else goTo(slide - 1);
  };
  card.addEventListener("pointerdown", onPointerDown);
  card.addEventListener("pointerup", onPointerUp);
  card.addEventListener("pointercancel", () => {
    swiping = false;
  });

  const onKey = (event: KeyboardEvent): void => {
    if (!open) return;
    if (event.code === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeModal("skip");
      return;
    }
    if (event.code === "ArrowLeft") {
      event.preventDefault();
      event.stopImmediatePropagation();
      goTo(slide - 1);
      return;
    }
    if (event.code === "ArrowRight") {
      event.preventDefault();
      event.stopImmediatePropagation();
      goTo(slide + 1);
    }
  };
  window.addEventListener("keydown", onKey, true);

  renderSlide();

  return {
    root,
    open: openModal,
    close: closeModal,
    isOpen: () => open,
    maybeOpenFirstVisit() {
      if (!readSeen()) openModal("first");
    },
    dispose() {
      window.removeEventListener("keydown", onKey, true);
      document.body.classList.remove("tutorial-open");
      if (!existing) root.remove();
      else {
        root.classList.add("hidden");
        root.replaceChildren();
      }
    },
  };
}

function miniKart(label: string, kind: "ai" | "me"): HTMLElement {
  const node = el("span", kind === "me" ? "tutorial-kart is-me" : "tutorial-kart");
  node.textContent = label;
  return node;
}
