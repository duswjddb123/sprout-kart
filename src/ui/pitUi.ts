import { CHARACTERS, characterBaseKmh, type CharacterId } from "../config/constants";
import { fillPortrait } from "../game/characters";
import { el } from "./dom";

const ROLE: Record<CharacterId, string> = {
  bear: "타이어 절약",
  hamster: "스피드",
  bull: "몸빵",
  tanuki: "드리프트",
};

export interface PitChoiceState {
  tireEnabled: boolean;
  tireLabel: string;
  swapEnabled: boolean;
  softLock: boolean;
}

export interface PitController {
  root: HTMLElement;
  openChoices: (state: PitChoiceState) => void;
  showRoster: (current: CharacterId, used: ReadonlySet<CharacterId>) => void;
  startService: (label: string, cinema: string) => void;
  setProgress: (ratio: number) => void;
  showGo: () => void;
  close: () => void;
}

export function createPitUi(handlers: {
  onTire: () => void;
  onBrowse: () => void;
  onCharacter: (id: CharacterId) => void;
  onLeave: () => void;
}): PitController {
  const root = el("section", "pit-sheet hidden");
  root.dataset.testid = "pit-modal";
  const choices = el("div", "pit-cards");
  const tire = el("button", "pit-card", "");
  tire.type = "button";
  tire.dataset.testid = "pit-tire";
  const tireTitle = el("strong", undefined, "타이어 교체 (3초)");
  const tireDetail = el("span", undefined, "1/1");
  tire.append(tireTitle, tireDetail);
  tire.addEventListener("click", () => handlers.onTire());
  const swap = el("button", "pit-card", "");
  swap.type = "button";
  swap.dataset.testid = "pit-swap";
  swap.append(el("strong", undefined, "캐릭터 교체 (바톤 터치)"), el("span", undefined, "2.6초 · 하이파이브"));
  const leave = el("button", "pit-card pit-card-ghost", "");
  leave.type = "button";
  leave.dataset.testid = "pit-leave";
  leave.append(el("strong", undefined, "그냥 출발"), el("span", undefined, "대기 없이 출구로"));
  leave.addEventListener("click", () => handlers.onLeave());
  choices.append(tire, swap, leave);

  const roster = el("div", "pit-roster hidden");
  const grid = el("div", "pit-grid");
  for (const character of CHARACTERS) {
    const button = el("button", "pit-char");
    button.type = "button";
    button.dataset.testid = `pit-${character.id}`;
    const portrait = el("div", "portrait portrait-sm");
    fillPortrait(portrait, character.id);
    const meta = el("span", "pit-char-meta");
    const badge = el("i", "used-badge hidden", "사용 완료");
    const riding = el("i", "pit-ride-badge hidden", "현재 탑승 중");
    const stats = el("small", "pit-char-stats", `${character.speedGrade} · ${Math.round(characterBaseKmh(character.id))} km/h · 가속 ${Math.round(character.accel * 100)} · 코너 ${Math.round(character.corner * 100)}`);
    meta.append(el("strong", undefined, character.name), riding, badge, el("em", undefined, ROLE[character.id]), stats);
    button.append(portrait, meta);
    button.addEventListener("click", () => handlers.onCharacter(character.id));
    grid.append(button);
  }
  roster.append(el("p", "pit-kicker", "누구로 바꿀까요?"), grid);

  const service = el("div", "pit-service hidden");
  const gauge = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  gauge.setAttribute("viewBox", "0 0 80 80");
  gauge.classList.add("pit-gauge");
  const track = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  track.setAttribute("cx", "40");
  track.setAttribute("cy", "40");
  track.setAttribute("r", "30");
  track.classList.add("pit-gauge-track");
  const arc = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  arc.setAttribute("cx", "40");
  arc.setAttribute("cy", "40");
  arc.setAttribute("r", "30");
  arc.classList.add("pit-gauge-arc");
  const length = 2 * Math.PI * 30;
  arc.style.strokeDasharray = `${length}`;
  arc.style.strokeDashoffset = `${length}`;
  gauge.append(track, arc);
  const cinema = el("p", "pit-cinema", "정비 중");
  const serviceLabel = el("p", "pit-service-label", "정비 중");
  service.append(cinema, gauge, serviceLabel);

  const go = el("div", "pit-go hidden", "GO!");
  root.append(choices, roster, service, go);

  swap.addEventListener("click", () => handlers.onBrowse());

  const hideAll = (): void => {
    choices.classList.add("hidden");
    roster.classList.add("hidden");
    service.classList.add("hidden");
    go.classList.add("hidden");
  };

  return {
    root,
    openChoices(state) {
      root.classList.remove("hidden", "is-cinema", "is-roster");
      root.inert = false;
      hideAll();
      choices.classList.remove("hidden");
      tire.disabled = !state.tireEnabled;
      tireDetail.textContent = state.tireLabel;
      swap.disabled = !state.swapEnabled;
      leave.classList.toggle("is-emphasis", state.softLock);
    },
    showRoster(current, used) {
      root.classList.remove("hidden", "is-cinema");
      root.classList.add("is-roster");
      root.inert = false;
      hideAll();
      roster.classList.remove("hidden");
      for (const button of grid.querySelectorAll("button")) {
        const id = button.dataset.testid?.replace("pit-", "") as CharacterId | undefined;
        const blocked = id === current || (id !== undefined && used.has(id));
        button.disabled = blocked;
        button.classList.toggle("is-selected", id === current);
        const badge = button.querySelector(".used-badge");
        badge?.classList.toggle("hidden", !(id && used.has(id)));
        const riding = button.querySelector(".pit-ride-badge");
        riding?.classList.toggle("hidden", id !== current);
      }
    },
    startService(label, cinemaText) {
      root.classList.remove("hidden", "is-roster");
      root.classList.add("is-cinema");
      root.inert = true;
      hideAll();
      service.classList.remove("hidden");
      serviceLabel.textContent = label;
      cinema.textContent = cinemaText;
      arc.style.strokeDashoffset = `${length}`;
    },
    setProgress(ratio) {
      const clamped = Math.max(0, Math.min(1, ratio));
      arc.style.strokeDashoffset = `${length * (1 - clamped)}`;
      const left = Math.max(0, (1 - clamped) * (serviceLabel.textContent?.includes("바톤") ? 2.6 : 3));
      cinema.textContent = `${serviceLabel.textContent ?? "정비 중"} ${left.toFixed(1)}s`;
    },
    showGo() {
      root.classList.remove("is-roster");
      hideAll();
      go.classList.remove("hidden");
    },
    close() {
      root.classList.add("hidden");
      root.classList.remove("is-cinema", "is-roster");
      root.inert = true;
      hideAll();
      if (root.contains(document.activeElement) && document.activeElement instanceof HTMLElement) document.activeElement.blur();
    },
  };
}
