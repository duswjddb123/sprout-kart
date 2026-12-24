import {
  CHARACTERS,
  CHAMPION_GUIDE,
  KART_BODY_WIDTH,
  BRAKE_GUARD_RULE,
  TIRE_PERIODIC_RULE,
  TIRE_SPEED_FLOOR_RATIO,
  ULTIMATE_GUARDIAN_SEC,
  CLOVER_REWARDS,
  characterBaseKmh,
  characterTireFloorKmh,
  getChampionGuide,
  type CharacterId,
} from "../config/constants";
import { fillPortrait } from "../game/characters";
import { el } from "./dom";

export interface CodexModal {
  root: HTMLElement;
  open: (onConfirm?: (() => void) | null, confirmLabel?: string) => void;
  close: () => void;
  isOpen: () => boolean;
  dispose: () => void;
}

function skillLine(id: CharacterId): string {
  const guide = getChampionGuide(id);
  return `${guide.skillTitle} · ${guide.skillDetail}`;
}

function ultLine(id: CharacterId): string {
  const guide = getChampionGuide(id);
  return `${guide.ultTitle} · ${guide.ultDetail}`;
}

function passiveLine(id: CharacterId): string {
  const guide = getChampionGuide(id);
  return `${guide.traitTitle} · ${guide.traitDetail}`;
}

function skillRow(kind: "skill" | "ult" | "trait", label: string, title: string, detail: string): HTMLElement {
  const row = el("div", `codex-row is-${kind}`);
  row.append(el("b", undefined, label), el("strong", undefined, title), el("span", undefined, detail));
  return row;
}

export function createCodexModal(parent: HTMLElement): CodexModal {
  const root = el("div", "codex-modal hidden");
  root.dataset.testid = "codex-modal";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", "챔피언 도감");

  const card = el("div", "codex-card");
  const head = el("div", "codex-head");
  head.append(el("strong", undefined, "새싹 카트 도감"), el("span", undefined, "최신 규칙"));
  const tabs = el("div", "codex-tabs");
  const tabChamp = el("button", "codex-tab is-on", "챔피언");
  const tabItem = el("button", "codex-tab", "클로버 보상");
  tabChamp.type = "button";
  tabItem.type = "button";
  tabChamp.dataset.testid = "codex-tab-champ";
  tabItem.dataset.testid = "codex-tab-item";
  tabs.append(tabChamp, tabItem);

  const body = el("div", "codex-body");
  const champPane = el("div", "codex-pane");
  const itemPane = el("div", "codex-pane hidden");

  const common = el("p", "codex-common");
  common.textContent = `공통: 수호령 ${ULTIMATE_GUARDIAN_SEC}초(A와 동일) 직후 화면 가장자리 보라색 기운. ${BRAKE_GUARD_RULE} ${TIRE_PERIODIC_RULE}. 타이어 0%면 각 캐릭터 기본속도의 ${Math.round(TIRE_SPEED_FLOOR_RATIO * 100)}%까지 내려간다. 카트 폭 ${KART_BODY_WIDTH}m = 1 카트미터.`;
  champPane.append(common);

  for (const champ of CHARACTERS) {
    const guide = getChampionGuide(champ.id);
    const block = el("article", "codex-champ");
    block.style.setProperty("--champ", champ.accent);
    const title = el("div", "codex-champ-head");
    const portrait = el("div", "portrait portrait-sm codex-portrait");
    fillPortrait(portrait, champ.id);
    title.append(portrait, el("i", "codex-badge", champ.number), el("h3", undefined, champ.name), el("em", undefined, `${champ.speedGrade} · ${Math.round(characterBaseKmh(champ.id))} km/h · ${guide.role}`));
    block.append(title);
    block.append(skillRow("skill", "A 일반스킬", guide.skillTitle, guide.skillDetail));
    block.append(skillRow("ult", "Z 필살기", guide.ultTitle, guide.ultDetail));
    block.append(skillRow("trait", "고유 특성", guide.traitTitle, guide.traitDetail));
    block.append(skillRow("trait", "기본속도", `${champ.speedGrade} ${Math.round(characterBaseKmh(champ.id))} km/h`, `타이어 0% 하한 ${Math.round(characterTireFloorKmh(champ.id))} km/h · 배율 ${champ.speed.toFixed(3)}`));
    champPane.append(block);
  }

  itemPane.append(el("p", "codex-common", `클로버 7개(클로버너구리는 6개)를 모으면 A·Z와 별개로 아래 10종 중 서로 다른 2개가 뜨고, 그중 1개를 고른다. ${TIRE_PERIODIC_RULE}.`));
  for (const item of CLOVER_REWARDS) {
    const row = el("article", "codex-item");
    row.style.setProperty("--champ", item.accentColor);
    row.append(el("i", "codex-icon", item.icon));
    row.append(el("b", undefined, item.name));
    row.append(el("span", undefined, item.codexDesc));
    row.append(el("em", undefined, item.categoryTag));
    itemPane.append(row);
  }

  body.append(champPane, itemPane);
  const confirm = el("button", "codex-confirm", "확인");
  confirm.type = "button";
  confirm.dataset.testid = "codex-confirm";
  card.append(head, tabs, body, confirm);
  root.append(card);
  parent.append(root);

  let opened = false;
  let confirmHandler: (() => void) | null = null;

  const showTab = (champ: boolean): void => {
    tabChamp.classList.toggle("is-on", champ);
    tabItem.classList.toggle("is-on", !champ);
    champPane.classList.toggle("hidden", !champ);
    itemPane.classList.toggle("hidden", champ);
    body.scrollTop = 0;
  };

  tabChamp.addEventListener("click", () => showTab(true));
  tabItem.addEventListener("click", () => showTab(false));
  confirm.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const next = confirmHandler;
    close();
    next?.();
  });

  const close = (): void => {
    opened = false;
    confirmHandler = null;
    confirm.textContent = "확인";
    root.classList.add("hidden");
    document.body.classList.remove("codex-open");
  };

  return {
    root,
    open(onConfirm = null, confirmLabel = "확인") {
      confirmHandler = onConfirm;
      confirm.textContent = confirmLabel;
      opened = true;
      showTab(true);
      root.classList.remove("hidden");
      document.body.classList.add("codex-open");
    },
    close,
    isOpen: () => opened,
    dispose() {
      close();
      root.remove();
    },
  };
}

export { skillLine, ultLine, passiveLine, CHAMPION_GUIDE };
