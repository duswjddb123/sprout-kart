import { CHARACTERS, type CharacterId } from "../config/constants";
import { fillPortrait } from "../game/characters";
import { characterPracticeBlurb } from "../game/tutorialSteps";
import { el } from "./dom";

export interface TutorialCharSelect {
  root: HTMLElement;
  show: () => void;
  hide: () => void;
  dispose: () => void;
}

export function createTutorialCharSelect(
  parent: HTMLElement,
  handlers: { onPick: (id: CharacterId) => void; onCancel: () => void },
): TutorialCharSelect {
  const root = el("div", "tut-char-select hidden");
  root.dataset.testid = "tutorial-char-select";
  const card = el("div", "tut-char-select-card");
  const head = el("div", "tut-char-select-head");
  head.append(el("p", "tut-char-select-kicker", "캐릭터별 실전 튜토리얼"));
  head.append(el("strong", undefined, "누구로 실습할까요?"));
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
    const start = el("span", "tut-char-start", "이 캐릭터로 실습 시작");
    button.append(portrait, meta, start);
    button.addEventListener("click", () => handlers.onPick(character.id));
    grid.append(button);
  }
  card.append(head, grid);
  root.append(card);
  parent.append(root);

  cancel.addEventListener("click", () => handlers.onCancel());

  return {
    root,
    show() {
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
