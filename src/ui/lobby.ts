import { CHARACTERS, TRACKS, type CharacterId, type TrackId } from "../config/constants";
import { fillPortrait } from "../game/characters";
import { el } from "./dom";

const ROLE: Record<CharacterId, string> = {
  bear: "지구력",
  hamster: "최고속",
  bull: "몸빵",
  tanuki: "드리프트",
};

export interface LobbyController {
  root: HTMLElement;
  qualitySlot: HTMLElement;
  setSelection: (characterId: CharacterId, trackId: TrackId) => void;
  setOnline: (text: string) => void;
  show: (on: boolean) => void;
}

export function createLobby(handlers: {
  onCharacter: (id: CharacterId) => void;
  onTrack: (id: TrackId) => void;
  onStart: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
}): LobbyController {
  const root = el("section", "lobby");
  root.setAttribute("aria-label", "로비");
  root.dataset.testid = "lobby";

  const head = el("div", "lobby-head");
  const title = el("div", "brand");
  title.append(el("p", "brand-kicker", "SPROUT KART"), el("h1", "brand-title", "새싹 카트"));
  const qualitySlot = el("div", "lobby-quality");
  head.append(title, qualitySlot);
  root.append(head);
  root.append(el("p", "lobby-help", "3바퀴의 굽잇길을 달리고, 클로버로 능력을 고르고, 피트에서 고쳐요."));

  const trackRow = el("div", "track-row");
  const charRow = el("div", "card-row");
  const charButtons = new Map<CharacterId, HTMLButtonElement>();
  const trackButtons = new Map<TrackId, HTMLButtonElement>();

  for (const track of TRACKS) {
    const button = el("button", "track-card");
    button.type = "button";
    button.dataset.testid = `track-${track.id}`;
    const thumb = el("span", `thumb thumb-${track.id}`);
    const meta = el("span", "track-meta");
    const goal = `${Math.floor(track.targetTime / 60)}:${String(track.targetTime % 60).padStart(2, "0")}`;
    meta.append(el("strong", undefined, track.name), el("span", undefined, `${track.blurb} · 목표 ${goal}`));
    button.append(thumb, meta);
    button.addEventListener("click", () => {
      handlers.onTrack(track.id);
      selectTrack(track.id);
    });
    trackButtons.set(track.id, button);
    trackRow.append(button);
  }

  for (const character of CHARACTERS) {
    const button = el("button", "char-card");
    button.type = "button";
    button.dataset.testid = `char-${character.id}`;
    const portrait = el("div", "portrait");
    fillPortrait(portrait, character.id);
    const meta = el("div", "char-meta");
    meta.append(el("strong", "char-name", `${character.name} #${character.number}`), el("span", "char-concept", ROLE[character.id]));
    meta.append(
      statRow("속도", (character.speed - 0.84) / 0.38),
      statRow("몸빵", (character.mass - 0.55) / 1.45),
      statRow("코너", (character.corner - 0.78) / 0.5),
      statRow("타이어", (0.14 - character.tireDecay) / 0.1),
    );
    button.append(portrait, meta);
    button.addEventListener("click", () => {
      handlers.onCharacter(character.id);
      selectChar(character.id);
    });
    charButtons.set(character.id, button);
    charRow.append(button);
  }

  const online = el("p", "online-status", "혼자 연습 중");
  online.dataset.testid = "online-status";
  const create = el("button", "room-btn", "친구 초대");
  create.type = "button";
  create.dataset.testid = "create-room";
  create.addEventListener("click", () => handlers.onCreateRoom());
  const joinRow = el("div", "join-row");
  const codeInput = el("input", "room-code") as HTMLInputElement;
  codeInput.placeholder = "방 코드";
  codeInput.maxLength = 4;
  codeInput.dataset.testid = "room-code";
  const join = el("button", "room-btn", "참가");
  join.type = "button";
  join.dataset.testid = "join-room";
  join.addEventListener("click", () => handlers.onJoinRoom(codeInput.value));
  joinRow.append(codeInput, join);
  const onlineBar = el("div", "online-bar");
  onlineBar.append(online, create, joinRow);

  const start = el("button", "start-btn start-race", "START RACE!");
  start.type = "button";
  start.dataset.testid = "start";
  start.addEventListener("click", () => handlers.onStart());

  root.append(
    el("h2", "panel-label", "트랙"),
    trackRow,
    el("h2", "panel-label", "드라이버"),
    charRow,
    el("h2", "panel-label", "같이 달리기"),
    onlineBar,
    start,
  );

  function selectChar(id: CharacterId): void {
    for (const [key, button] of charButtons) button.classList.toggle("is-selected", key === id);
  }
  function selectTrack(id: TrackId): void {
    for (const [key, button] of trackButtons) button.classList.toggle("is-selected", key === id);
  }

  selectChar("bear");
  selectTrack("village");

  return {
    root,
    qualitySlot,
    setSelection(characterId, trackId) {
      selectChar(characterId);
      selectTrack(trackId);
    },
    setOnline(text) {
      online.textContent = text;
    },
    show(on) {
      root.classList.toggle("hidden", !on);
    },
  };
}

function statRow(label: string, ratio: number): HTMLElement {
  const row = el("span", "stat");
  const bar = el("span", "stat-bar");
  const fill = el("i");
  fill.style.width = `${Math.round(Math.max(0.08, Math.min(1, ratio)) * 100)}%`;
  bar.append(fill);
  row.append(el("em", undefined, label), bar);
  return row;
}
