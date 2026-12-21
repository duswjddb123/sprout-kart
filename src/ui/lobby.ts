import { CHARACTERS, TRACKS, getCharacter, type CharacterId, type TrackId } from "../config/constants";
import { fillPortrait } from "../game/characters";
import type { RaceAudio } from "../game/audio";
import { createAudioControls } from "./audioControls";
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
  setGhost: (on: boolean) => void;
  show: (on: boolean) => void;
}

export function createLobby(handlers: {
  onCharacter: (id: CharacterId) => void;
  onTrack: (id: TrackId) => void;
  onStart: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onGhostToggle: () => void;
  audio: RaceAudio;
}): LobbyController {
  const root = el("section", "lobby");
  root.setAttribute("aria-label", "로비");
  root.dataset.testid = "lobby";
  root.dataset.track = "village";

  const body = el("div", "lobby-body");
  const footer = el("div", "lobby-footer");

  const head = el("div", "lobby-head");
  const title = el("div", "brand");
  title.append(el("p", "brand-kicker", "SPROUT KART"), el("h1", "brand-title", "새싹 카트"));
  const headActions = el("div", "lobby-head-actions");
  const tutorialBtn = el("button", "lobby-pill-btn", "튜토리얼");
  tutorialBtn.type = "button";
  tutorialBtn.dataset.testid = "tutorial";
  tutorialBtn.addEventListener("click", () => openTutorialModal());
  const qualitySlot = el("div", "lobby-quality");
  headActions.append(tutorialBtn, qualitySlot);
  head.append(title, headActions);
  body.append(head);
  body.append(el("p", "lobby-help", "3바퀴의 굽잇길을 달리고, 클로버로 능력을 고르고, 피트에서 고쳐요."));

  let trackIndex = 0;
  let charIndex = 0;

  const trackHead = el("div", "section-head");
  const trackIndexLabel = el("span", "section-index", "1 / 4");
  trackIndexLabel.dataset.testid = "track-index";
  trackHead.append(el("h2", "panel-label", "트랙"), trackIndexLabel);

  const trackCarousel = el("div", "carousel");
  const trackPrev = arrowButton("이전 트랙", "track-prev", "<");
  const trackNext = arrowButton("다음 트랙", "track-next", ">");
  const trackCard = el("div", "track-card is-selected");
  trackCard.dataset.testid = "track-card";
  const trackThumb = el("span", "thumb thumb-village");
  const trackMeta = el("span", "track-meta");
  const trackName = el("strong");
  const trackBlurb = el("span");
  trackMeta.append(trackName, trackBlurb);
  trackCard.append(trackThumb, trackMeta);
  trackCarousel.append(trackPrev, trackCard, trackNext);

  const charHead = el("div", "section-head");
  const charHeadRight = el("div", "section-head-right");
  const charIndexLabel = el("span", "section-index", "1 / 4");
  charIndexLabel.dataset.testid = "char-index";
  const moreBtn = el("button", "lobby-pill-btn", "더보기");
  moreBtn.type = "button";
  moreBtn.dataset.testid = "char-more";
  moreBtn.addEventListener("click", () => openCharacterModal());
  charHeadRight.append(charIndexLabel, moreBtn);
  charHead.append(el("h2", "panel-label", "드라이버"), charHeadRight);

  const charCarousel = el("div", "carousel");
  const charPrev = arrowButton("이전 드라이버", "char-prev", "<");
  const charNext = arrowButton("다음 드라이버", "char-next", ">");
  const charCard = el("div", "driver-card is-selected");
  charCard.dataset.testid = "char-card";
  const portrait = el("div", "portrait driver-portrait");
  const charMeta = el("div", "char-meta");
  const charTitle = el("strong", "char-name");
  const charRole = el("span", "char-concept");
  const statList = el("div", "stat-list");
  charMeta.append(charTitle, charRole, statList);
  charCard.append(portrait, charMeta);
  charCarousel.append(charPrev, charCard, charNext);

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

  body.append(trackHead, trackCarousel, charHead, charCarousel, el("h2", "panel-label", "같이 달리기"), onlineBar);

  const start = el("button", "start-btn start-race", "START RACE!");
  start.type = "button";
  start.dataset.testid = "start";
  start.addEventListener("click", () => handlers.onStart());
  const ghostToggle = el("button", "lobby-pill-btn ghost-toggle", "고스트(내 최고기록) 표시 ON");
  ghostToggle.type = "button";
  ghostToggle.dataset.testid = "lobby-ghost-toggle";
  ghostToggle.addEventListener("click", () => handlers.onGhostToggle());
  footer.append(createAudioControls(handlers.audio), ghostToggle, start);

  const charModal = el("div", "lobby-modal hidden");
  charModal.dataset.testid = "char-modal";
  const charSheet = el("div", "lobby-sheet");
  const charSheetHead = el("div", "lobby-sheet-head");
  charSheetHead.append(el("h2", undefined, "캐릭터 더보기"));
  const charClose = el("button", "lobby-close", "×");
  charClose.type = "button";
  charClose.setAttribute("aria-label", "닫기");
  charClose.addEventListener("click", () => closeCharacterModal());
  charSheetHead.append(charClose);
  const charGrid = el("div", "char-pick-grid");
  const charPickButtons = new Map<CharacterId, HTMLButtonElement>();
  for (const character of CHARACTERS) {
    const button = el("button", "char-pick");
    button.type = "button";
    button.dataset.testid = `char-pick-${character.id}`;
    const pickPortrait = el("div", "portrait portrait-pick");
    fillPortrait(pickPortrait, character.id);
    button.append(pickPortrait, el("strong", undefined, `${character.name} #${character.number}`), el("span", undefined, ROLE[character.id]));
    button.addEventListener("click", () => {
      applyCharacter(character.id, true);
      closeCharacterModal();
    });
    charPickButtons.set(character.id, button);
    charGrid.append(button);
  }
  charSheet.append(charSheetHead, charGrid);
  charModal.append(charSheet);
  charModal.addEventListener("click", (event) => {
    if (event.target === charModal) closeCharacterModal();
  });

  const tutorialModal = el("div", "lobby-modal hidden");
  tutorialModal.dataset.testid = "tutorial-modal";
  const tutorialSheet = el("div", "lobby-sheet lobby-sheet-sm");
  const tutorialHead = el("div", "lobby-sheet-head");
  tutorialHead.append(el("h2", undefined, "튜토리얼"));
  const tutorialClose = el("button", "lobby-close", "×");
  tutorialClose.type = "button";
  tutorialClose.setAttribute("aria-label", "닫기");
  tutorialClose.addEventListener("click", () => closeTutorialModal());
  tutorialHead.append(tutorialClose);
  const tutorialCopy = el("p", "modal-copy", "튜토리얼 준비 중입니다. 곧 조작법과 피트스톱 가이드를 체험할 수 있어요!");
  const tutorialOk = el("button", "room-btn", "닫기");
  tutorialOk.type = "button";
  tutorialOk.addEventListener("click", () => closeTutorialModal());
  tutorialSheet.append(tutorialHead, tutorialCopy, tutorialOk);
  tutorialModal.append(tutorialSheet);
  tutorialModal.addEventListener("click", (event) => {
    if (event.target === tutorialModal) closeTutorialModal();
  });

  root.append(body, footer, charModal, tutorialModal);

  trackPrev.addEventListener("click", () => shiftTrack(-1));
  trackNext.addEventListener("click", () => shiftTrack(1));
  charPrev.addEventListener("click", () => shiftCharacter(-1));
  charNext.addEventListener("click", () => shiftCharacter(1));

  function shiftTrack(delta: number): void {
    const next = (trackIndex + delta + TRACKS.length) % TRACKS.length;
    applyTrack(TRACKS[next].id, true);
  }

  function shiftCharacter(delta: number): void {
    const next = (charIndex + delta + CHARACTERS.length) % CHARACTERS.length;
    applyCharacter(CHARACTERS[next].id, true);
  }

  function applyTrack(id: TrackId, notify: boolean): void {
    const index = TRACKS.findIndex((track) => track.id === id);
    trackIndex = index < 0 ? 0 : index;
    const track = TRACKS[trackIndex];
    const goal = `${Math.floor(track.targetTime / 60)}:${String(track.targetTime % 60).padStart(2, "0")}`;
    trackThumb.className = `thumb thumb-${track.id}`;
    trackName.textContent = track.name;
    trackBlurb.textContent = `${track.blurb} · 목표 ${goal}`;
    trackCard.dataset.testid = `track-${track.id}`;
    trackIndexLabel.textContent = `${trackIndex + 1} / ${TRACKS.length}`;
    root.dataset.track = track.id;
    if (notify) handlers.onTrack(track.id);
  }

  function applyCharacter(id: CharacterId, notify: boolean): void {
    const index = CHARACTERS.findIndex((character) => character.id === id);
    charIndex = index < 0 ? 0 : index;
    const character = getCharacter(CHARACTERS[charIndex].id);
    fillPortrait(portrait, character.id);
    charTitle.textContent = `${character.name} #${character.number}`;
    charRole.textContent = ROLE[character.id];
    charCard.dataset.testid = `char-${character.id}`;
    charIndexLabel.textContent = `${charIndex + 1} / ${CHARACTERS.length}`;
    statList.replaceChildren(
      statRow("속도", (character.speed - 0.84) / 0.38),
      statRow("몸빵", (character.mass - 0.55) / 1.45),
      statRow("코너", (character.corner - 0.78) / 0.5),
      statRow("타이어", (0.14 - character.tireDecay) / 0.1),
    );
    for (const [key, button] of charPickButtons) button.classList.toggle("is-selected", key === character.id);
    if (notify) handlers.onCharacter(character.id);
  }

  function openCharacterModal(): void {
    charModal.classList.remove("hidden");
  }

  function closeCharacterModal(): void {
    charModal.classList.add("hidden");
  }

  function openTutorialModal(): void {
    tutorialModal.classList.remove("hidden");
  }

  function closeTutorialModal(): void {
    tutorialModal.classList.add("hidden");
  }

  applyCharacter("bear", false);
  applyTrack("village", false);
  document.body.classList.add("lobby-open");

  return {
    root,
    qualitySlot,
    setSelection(characterId, trackId) {
      applyCharacter(characterId, false);
      applyTrack(trackId, false);
    },
    setOnline(text) {
      online.textContent = text;
    },
    setGhost(on) {
      ghostToggle.textContent = on ? "고스트(내 최고기록) 표시 ON" : "고스트(내 최고기록) 표시 OFF";
    },
    show(on) {
      root.classList.toggle("hidden", !on);
      document.body.classList.toggle("lobby-open", on);
      if (!on) {
        closeCharacterModal();
        closeTutorialModal();
      }
    },
  };
}

function arrowButton(label: string, testId: string, text: string): HTMLButtonElement {
  const button = el("button", "carousel-arrow", text);
  button.type = "button";
  button.dataset.testid = testId;
  button.setAttribute("aria-label", label);
  return button;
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
