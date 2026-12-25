import { el } from "./dom";

export const TUTORIAL_PROMPT_KEY = "lucky_sprout_tutorial_prompt_shown";

export interface TutorialPrompt {
  root: HTMLElement;
  show: () => void;
  hide: () => void;
  dispose: () => void;
}

export function shouldShowTutorialPrompt(): boolean {
  if (new URLSearchParams(location.search).has("room")) return false;
  try {
    return sessionStorage.getItem(TUTORIAL_PROMPT_KEY) !== "1";
  } catch {
    return true;
  }
}

export function markTutorialPromptShown(): void {
  try {
    sessionStorage.setItem(TUTORIAL_PROMPT_KEY, "1");
  } catch {
    /* private mode */
  }
}

export function createTutorialPrompt(
  parent: HTMLElement,
  handlers: { onYes: () => void; onNo: () => void },
): TutorialPrompt {
  const root = el("div", "tut-prompt hidden");
  root.dataset.testid = "tutorial-prompt";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "tut-prompt-title");
  const card = el("div", "tut-prompt-card");
  const title = el("strong", "tut-prompt-title", "튜토리얼을 시작하시겠습니까?");
  title.id = "tut-prompt-title";
  const sub = el("p", "tut-prompt-sub", "1분이면 조작과 스킬을 바로 익혀요!");
  const actions = el("div", "tut-prompt-actions");
  const yes = el("button", "tut-prompt-yes", "YES");
  yes.type = "button";
  yes.dataset.testid = "tutorial-prompt-yes";
  const no = el("button", "tut-prompt-no", "NO");
  no.type = "button";
  no.dataset.testid = "tutorial-prompt-no";
  actions.append(yes, no);
  card.append(title, sub, actions);
  root.append(card);
  parent.append(root);

  yes.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    handlers.onYes();
  });
  no.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    handlers.onNo();
  });

  return {
    root,
    show() {
      markTutorialPromptShown();
      root.classList.remove("hidden");
    },
    hide() {
      root.classList.add("hidden");
    },
    dispose() {
      root.remove();
    },
  };
}
