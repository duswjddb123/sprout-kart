import {
  BEAR_SLAB_ACTIVE_SEC,
  BEAR_SLAB_LENGTH_KM,
  BEAR_SLAB_OWNER_MUL,
  BEAR_SLAB_RIVAL_MUL,
  BEAR_SLAB_WIDTH_KM,
  BULL_SQUASH_HEIGHT_KM,
  BULL_SQUASH_STUN_SEC,
  BULL_ULT_SEC,
  BULL_ULT_SPEED_MUL,
  CHARACTERS,
  COLLISION_SLOW_IMMUNITY_SEC,
  HAMSTER_METEOR_COUNT,
  HAMSTER_METEOR_HIT_KM,
  HAMSTER_METEOR_SIZE_KM,
  HAMSTER_METEOR_SLOW,
  HAMSTER_METEOR_SLOW_SEC,
  HAMSTER_METEOR_SPAN_KM,
  HAMSTER_METEOR_WIDTH_KM,
  HAMSTER_ULT_SEC,
  KART_BODY_WIDTH,
  TANUKI_STEAL_GAIN,
  TANUKI_TORNADO_LENGTH_KM,
  TANUKI_TORNADO_SPAN_KM,
  TANUKI_TORNADO_WIDTH_KM,
  TANUKI_ULT_SEC,
  ULTIMATE_GUARDIAN_SEC,
  UNIQUE_SKILLS,
  ULTIMATES,
  type CharacterId,
} from "../config/constants";
import { ANIMAL_ITEMS } from "../game/animalItems";
import { el } from "./dom";

export interface CodexModal {
  root: HTMLElement;
  open: (onConfirm?: (() => void) | null) => void;
  close: () => void;
  isOpen: () => boolean;
  dispose: () => void;
}

function pct(factor: number): number {
  return Math.round((1 - factor) * 100);
}

function skillLine(id: CharacterId): string {
  const spec = UNIQUE_SKILLS[id];
  if (id === "hamster") {
    return `${spec.name} · 쿨 ${spec.cooldown}초 · ${spec.shots ?? 3}연사 · 발당 ${spec.slowSec}초 -${pct(spec.slowFactor)}% (2발 ${spec.extraSlowSec}초 -${pct(spec.extraSlowFactor ?? spec.slowFactor)}%)`;
  }
  if (id === "bear") {
    return `${spec.name} · 쿨 ${spec.cooldown}초 · 전방 ${spec.range}m 얼음 창 · ${spec.slowSec}초 -${pct(spec.slowFactor)}%`;
  }
  if (id === "bull") {
    return `${spec.name} · 쿨 ${spec.cooldown}초 · 반경 ${spec.radius ?? spec.range}m · ${spec.slowSec}초 -${pct(spec.slowFactor)}% · 밀침 ×${spec.shoveMul ?? 1.2}`;
  }
  return `${spec.name} · 쿨 ${spec.cooldown}초 · ${spec.flySec ?? 0.8}초 추적 · ${spec.slowSec}초 -${pct(spec.slowFactor)}% · 잎사귀 ${spec.leafSec ?? 2}초`;
}

function ultLine(id: CharacterId): string {
  const spec = ULTIMATES[id];
  if (id === "bear") {
    return `${spec.name} · 전방 ${BEAR_SLAB_WIDTH_KM}×${BEAR_SLAB_LENGTH_KM} 카트미터 빙하 장판 · 활성 ${BEAR_SLAB_ACTIVE_SEC}초 · 시전자 +${Math.round((BEAR_SLAB_OWNER_MUL - 1) * 100)}% · 다른 카트 -${Math.round((1 - BEAR_SLAB_RIVAL_MUL) * 100)}% · 지진`;
  }
  if (id === "hamster") {
    return `${spec.name} · ${HAMSTER_ULT_SEC}초 · 유성 ${HAMSTER_METEOR_COUNT}발 · 폭 ${HAMSTER_METEOR_WIDTH_KM}×전후 ${HAMSTER_METEOR_SPAN_KM} 카트미터 · 크기 ${HAMSTER_METEOR_SIZE_KM}×${HAMSTER_METEOR_SIZE_KM} · 판정 ${HAMSTER_METEOR_HIT_KM} · 적중 ${HAMSTER_METEOR_SLOW_SEC}초 -${pct(HAMSTER_METEOR_SLOW)}% · 지진`;
  }
  if (id === "bull") {
    return `${spec.name} · ${BULL_ULT_SEC}초 · 속도 +${Math.round((BULL_ULT_SPEED_MUL - 1) * 100)}% · CC 면역 · 충돌 시 상대 Y축 ${BULL_SQUASH_HEIGHT_KM} 카트미터 압착 ${BULL_SQUASH_STUN_SEC}초 · 두 손 세레모니`;
  }
  return `${spec.name} · ${TANUKI_ULT_SEC}초 · 라이벌 클로버 각 1개 강탈(최소 0) · 확정 +${TANUKI_STEAL_GAIN} · 자석 태풍 ${TANUKI_TORNADO_WIDTH_KM}×${TANUKI_TORNADO_LENGTH_KM} 카트미터 · ±${TANUKI_TORNADO_SPAN_KM} KM 후진 스윕`;
}

const ITEM_ICONS: Record<string, string> = {
  WOLF_STOP: "🐺",
  EAGLE_RUSH: "🦅",
  FROG_SHIELD: "🐸",
  ELEPHANT_QUAKE: "🐘",
  MONKEY_TRICK: "🐵",
};

function passiveLine(id: CharacterId): string {
  const stats = CHARACTERS.find((item) => item.id === id);
  if (!stats) return "";
  if (id === "tanuki") {
    return `벽·카트 충돌 타이어 -${stats.wallTireDamage}% / -${stats.kartTireDamage}% · 카트 쿨다운 ${stats.kartTireCooldownSec}초`;
  }
  if (id === "bull") {
    return `벽 충돌 타이어 -${stats.wallTireDamage}% · 카트 충돌 타이어 ${stats.kartTireDamage}% · ${stats.kartChargeSec}초 속도 +${Math.round((stats.kartChargeMul - 1) * 100)}%`;
  }
  return `벽·카트 충돌 타이어 -${stats.wallTireDamage}% / -${stats.kartTireDamage}% · 충돌 감속 면역 ${COLLISION_SLOW_IMMUNITY_SEC}초`;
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
  common.textContent = `공통: 수호령 ${ULTIMATE_GUARDIAN_SEC}초(A와 동일) 직후 화면 가장자리 보라색 기운. BRAKE 방어는 A 일반 스킬만 막고, Z 필살기는 관통한다. 카트 폭 ${KART_BODY_WIDTH}m = 1 카트미터.`;
  champPane.append(common);

  for (const champ of CHARACTERS) {
    const block = el("article", "codex-champ");
    block.style.setProperty("--champ", champ.accent);
    block.append(el("h3", undefined, `${champ.name}`));
    block.append(el("p", undefined, `A  ${skillLine(champ.id)}`));
    block.append(el("p", undefined, `Z  ${ultLine(champ.id)}`));
    block.append(el("p", undefined, `충돌  ${passiveLine(champ.id)}`));
    champPane.append(block);
  }

  itemPane.append(el("p", "codex-common", "클로버 7개를 모으면 A·Z와 별개로 아래 동물 보상 2개 중 1개를 고른다. 솔로에서는 공격형이 빠진다."));
  for (const item of ANIMAL_ITEMS) {
    const row = el("article", "codex-item");
    row.append(el("i", "codex-icon", ITEM_ICONS[item.id] ?? "🍀"));
    row.append(el("b", undefined, item.name));
    row.append(el("span", undefined, item.detail));
    row.append(el("em", undefined, item.attack ? "공격" : "보조"));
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
    root.classList.add("hidden");
    document.body.classList.remove("codex-open");
  };

  return {
    root,
    open(onConfirm = null) {
      confirmHandler = onConfirm;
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

export { skillLine, ultLine, passiveLine };
