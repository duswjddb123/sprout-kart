import { el } from "./dom";

export interface OfferCard {
  id: string;
  name: string;
  detail: string;
  icon?: string;
  categoryTag?: string;
  accentColor?: string;
}

export interface ItemPickController {
  root: HTMLElement;
  show: (choices: [OfferCard, OfferCard], goal?: number) => void;
  close: () => void;
  pickIndex: (index: 0 | 1) => void;
}

export function createItemPick(onPick: (id: string) => void): ItemPickController {
  const root = el("section", "item-sheet hidden");
  root.dataset.testid = "item-pick";
  const title = el("p", "item-kicker", "클로버 7개");
  const help = el("p", "item-help", "1 / 2 또는 터치로 고르세요");
  const row = el("div", "item-row");
  root.append(title, help, row);

  const buttons = [0, 1].map((index) => {
    const button = el("button", "item-card");
    button.type = "button";
    const icon = el("i", "item-icon");
    const copy = el("div", "item-copy");
    const tag = el("em", "item-tag");
    const name = el("strong");
    const detail = el("span");
    copy.append(tag, name, detail);
    button.append(icon, copy, el("b", "item-key", String(index + 1)));
    row.append(button);
    return { button, icon, tag, name, detail };
  });

  let current: [OfferCard, OfferCard] | null = null;

  return {
    root,
    show(choices, goal = 7) {
      current = choices;
      title.textContent = `클로버 ${goal}개`;
      choices.forEach((spec, index) => {
        const card = buttons[index];
        if (!card) return;
        card.icon.textContent = spec.icon ?? "🍀";
        card.tag.textContent = spec.categoryTag ?? "";
        card.name.textContent = spec.name;
        card.detail.textContent = spec.detail;
        card.button.style.setProperty("--reward", spec.accentColor ?? "#2ECC71");
        card.button.dataset.testid = `item-${spec.id}`;
        card.button.onclick = () => onPick(spec.id);
      });
      root.classList.remove("hidden");
    },
    close() {
      current = null;
      root.classList.add("hidden");
    },
    pickIndex(index) {
      const spec = current?.[index];
      if (spec) onPick(spec.id);
    },
  };
}
