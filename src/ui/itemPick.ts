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
  const title = el("p", "item-kicker", "클로버 보상");
  const help = el("p", "item-help", "1 / 2 또는 터치로 고르세요");
  const row = el("div", "item-row");
  root.append(title, help, row);

  const buttons = [0, 1].map((index) => {
    const button = el("button", "item-card reward-card");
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
  let shownKey = "";
  let pickLocked = false;
  let pointerPick = false;

  const unlockSoon = (): void => {
    window.setTimeout(() => {
      pickLocked = false;
      pointerPick = false;
    }, 360);
  };

  const commitPick = (index: 0 | 1): void => {
    const spec = current?.[index];
    if (!spec || pickLocked) return;
    pickLocked = true;
    onPick(spec.id);
    unlockSoon();
  };

  buttons.forEach((card, index) => {
    const slot = index as 0 | 1;
    const onPointerPick = (event: Event): void => {
      event.preventDefault();
      event.stopPropagation();
      pointerPick = true;
      commitPick(slot);
    };
    card.button.addEventListener("pointerdown", onPointerPick);
    card.button.addEventListener("touchstart", onPointerPick, { passive: false });
    card.button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (pointerPick || pickLocked) {
        pointerPick = false;
        pickLocked = false;
        return;
      }
      commitPick(slot);
    });
  });

  return {
    root,
    show(choices, goal = 7) {
      current = choices;
      const nextKey = `${goal}:${choices[0].id}:${choices[1].id}`;
      title.textContent = `클로버 ${goal}개`;
      if (shownKey !== nextKey || root.classList.contains("hidden")) {
        choices.forEach((spec, index) => {
          const card = buttons[index];
          if (!card) return;
          card.icon.textContent = spec.icon ?? "🍀";
          card.tag.textContent = spec.categoryTag ?? "";
          card.name.textContent = spec.name;
          card.detail.textContent = spec.detail;
          card.button.style.setProperty("--reward", spec.accentColor ?? "#2ECC71");
          card.button.dataset.testid = `item-${spec.id}`;
        });
        shownKey = nextKey;
      }
      root.classList.remove("hidden");
    },
    close() {
      current = null;
      shownKey = "";
      pickLocked = false;
      pointerPick = false;
      root.classList.add("hidden");
    },
    pickIndex(index) {
      pointerPick = false;
      commitPick(index);
    },
  };
}
