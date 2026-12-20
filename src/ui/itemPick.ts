import { el } from "./dom";

export interface OfferCard {
  id: string;
  name: string;
  detail: string;
}

export interface ItemPickController {
  root: HTMLElement;
  show: (choices: [OfferCard, OfferCard]) => void;
  close: () => void;
}

export function createItemPick(onPick: (id: string) => void): ItemPickController {
  const root = el("section", "item-sheet hidden");
  root.dataset.testid = "item-pick";
  const title = el("p", "item-kicker", "클로버 7개");
  const help = el("p", "item-help", "달리면서 하나를 고르세요");
  const row = el("div", "item-row");
  root.append(title, help, row);

  const buttons = [0, 1].map(() => {
    const button = el("button", "item-card");
    button.type = "button";
    const name = el("strong");
    const detail = el("span");
    button.append(name, detail);
    row.append(button);
    return { button, name, detail };
  });

  return {
    root,
    show(choices) {
      choices.forEach((spec, index) => {
        const card = buttons[index];
        if (!card) return;
        card.name.textContent = spec.name;
        card.detail.textContent = spec.detail;
        card.button.dataset.testid = `item-${spec.id}`;
        card.button.onclick = () => onPick(spec.id);
      });
      root.classList.remove("hidden");
    },
    close() {
      root.classList.add("hidden");
    },
  };
}
