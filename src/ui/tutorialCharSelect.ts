import { CHARACTERS, type CharacterId } from "../config/constants";
import { fillPortrait } from "../game/characters";
import { characterPracticeBlurb } from "../game/tutorialSteps";
import { el } from "./dom";

export interface TutorialCharSelect {
  root: HTMLElement;
  show: () => void;
  hide: () => void;
  dismiss: () => void;
  dispose: () => void;
}

const CHAR_SELECT_EXIT_MS = 400;

export function createTutorialCharSelect(
  parent: HTMLElement,
  handlers: { onPick: (id: CharacterId) => void; onCancel: () => void },
): TutorialCharSelect {
  const root = el("div", "tut-char-select hidden");
  root.dataset.testid = "tutorial-char-select";
  const card = el("div", "tut-char-select-card");
  const head = el("div", "tut-char-select-head");
  head.append(el("p", "tut-char-select-kicker", "캐릭터 고르기"));
  head.append(el("strong", undefined, "누구로 탈까요?"));
  const cancel = el("button", "tut-char-select-cancel", "로비로");
  cancel.type = "button";
  cancel.dataset.testid = "tutorial-char-cancel";
  head.append(cancel);
  const grid = el("div", "tut-char-select-grid");
  for (const character of CHARACTERS) {
    const button = el("button", "tut-char-card");
    button.type = "button";
    button.dataset.testid = `tutorial-char-${character.id}`;
    const portrait = el("div", "portrait portrait-sm");
    fillPortrait(portrait, character.id);
    const meta = el("span", "tut-char-meta");
    meta.append(el("strong", undefined, character.name));
    meta.append(el("em", undefined, characterPracticeBlurb(character.id)));
    const start = el("span", "tut-char-start", "실습 시작");
    button.append(portrait, meta, start);
    button.addEventListener("click", () => {
      dismiss();
      handlers.onPick(character.id);
    });
    grid.append(button);
  }
  card.append(head, grid);
  root.append(card);
  parent.append(root);

  cancel.addEventListener("click", () => handlers.onCancel());

  let exitTimer = 0;
  const clearExit = (): void => {
    if (exitTimer) window.clearTimeout(exitTimer);
    exitTimer = 0;
    root.classList.remove("is-leaving");
    root.style.pointerEvents = "";
  };
  const hideNow = (): void => {
    clearExit();
    root.classList.add("hidden");
  };
  const dismiss = (): void => {
    if (root.classList.contains("hidden") || root.classList.contains("is-leaving")) return;
    root.style.pointerEvents = "none";
    root.classList.add("is-leaving");
    exitTimer = window.setTimeout(() => {
      hideNow();
    }, CHAR_SELECT_EXIT_MS);
  };

  return {
    root,
    show() {
      hideNow();
      root.classList.remove("hidden");
    },
    hide() {
      hideNow();
    },
    dismiss,
    dispose() {
      clearExit();
      root.remove();
    },
  };
}
