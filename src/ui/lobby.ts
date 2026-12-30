import { AI_DIFFICULTY_PRESETS, CHARACTERS, RACE_TOTAL_RACERS, TRACKS, championSelectBlurb, characterBaseKmh, getCharacter, parseAiDifficulty, trackDifficultyLabel, type AiDifficultyId, type CharacterId, type TrackId } from "../config/constants";
import type { NetPeerInfo } from "../game/net";
import { fillPortrait } from "../game/characters";
import type { RaceAudio } from "../game/audio";
import { createAudioControls } from "./audioControls";
import { el } from "./dom";
import { readStoredNickname, resolveNickname, storeNickname } from "../game/nickname";

export interface LobbyController {
  root: HTMLElement;
  setSelection: (characterId: CharacterId, trackId: TrackId) => void;
  setOnline: (text: string) => void;
  setGhost: (on: boolean) => void;
  setAiDifficulty: (id: AiDifficultyId, locked: boolean) => void;
  setHeatSave: (on: boolean) => void;
  setRoom: (room: { code: string; host: boolean; selfId: string; peers: NetPeerInfo[] } | null) => void;
  show: (on: boolean) => void;
}

export function createLobby(handlers: {
  onCharacter: (id: CharacterId) => void;
  onTrack: (id: TrackId) => void;
  onStart: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onNickname: (nickname: string) => void;
  onReady: () => void;
  onGhostToggle: () => void;
  onAiDifficulty: (id: AiDifficultyId) => void;
  onHeatSave: (on: boolean) => void;
  onTutorial: () => void;
  onCodex: () => void;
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
  tutorialBtn.addEventListener("click", () => handlers.onTutorial());
  const codexBtn = el("button", "lobby-pill-btn", "도감");
  codexBtn.type = "button";
  codexBtn.dataset.testid = "lobby-codex";
  codexBtn.addEventListener("click", () => handlers.onCodex());
  headActions.append(codexBtn, tutorialBtn);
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
  const trackName = el("strong", "track-name");
  const trackDiff = el("span", "track-diff");
  const trackBlurb = el("span");
  trackName.append(trackDiff);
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
  const nickRow = el("div", "nick-row");
  const nickLabel = el("label", "nick-label", "닉네임");
  nickLabel.setAttribute("for", "lobby-nickname");
  const nickInput = el("input", "nick-input") as HTMLInputElement;
  nickInput.id = "lobby-nickname";
  nickInput.type = "text";
  nickInput.placeholder = "최대 8자";
  nickInput.autocomplete = "off";
  nickInput.spellcheck = false;
  nickInput.dataset.testid = "nickname";
  nickInput.value = readStoredNickname();
  let nickComposing = false;
  const persistNickname = (notify: boolean): string => {
    const nick = storeNickname(nickInput.value);
    if (nickInput.value !== nick && !nickComposing) nickInput.value = nick;
    if (notify) handlers.onNickname(nick);
    return nick;
  };
  nickInput.addEventListener("compositionstart", () => {
    nickComposing = true;
  });
  nickInput.addEventListener("compositionend", () => {
    nickComposing = false;
    persistNickname(true);
  });
  nickInput.addEventListener("input", () => {
    if (nickComposing) return;
    persistNickname(true);
  });
  nickInput.addEventListener("blur", () => persistNickname(true));
  nickRow.append(nickLabel, nickInput);
  create.addEventListener("click", () => {
    persistNickname(false);
    handlers.onCreateRoom();
  });
  const joinRow = el("div", "join-row");
  const codeInput = el("input", "room-code") as HTMLInputElement;
  codeInput.placeholder = "방 코드";
  codeInput.maxLength = 4;
  codeInput.dataset.testid = "room-code";
  const join = el("button", "room-btn", "참가");
  join.type = "button";
  join.dataset.testid = "join-room";
  join.addEventListener("click", () => {
    persistNickname(false);
    handlers.onJoinRoom(codeInput.value);
  });
  joinRow.append(codeInput, join);
  const onlineBar = el("div", "online-bar");
  onlineBar.append(online, create, nickRow, joinRow);
  const roomPanel = el("div", "room-panel hidden");
  roomPanel.dataset.testid = "room-panel";
  const roomHead = el("div", "room-head");
  const roomTitle = el("strong", undefined, "대기실");
  const readyBtn = el("button", "room-btn", "준비");
  readyBtn.type = "button";
  readyBtn.dataset.testid = "room-ready";
  readyBtn.addEventListener("click", () => handlers.onReady());
  roomHead.append(roomTitle, readyBtn);
  const slotGrid = el("div", "room-slot-grid");
  slotGrid.dataset.testid = "room-slots";
  const charTally = el("p", "room-tally");
  const rematchNote = el("p", "room-tally hidden");
  rematchNote.dataset.testid = "room-rematch";
  roomPanel.append(roomHead, rematchNote, slotGrid, charTally);

  const diffWrap = el("div", "ai-diff");
  diffWrap.dataset.testid = "ai-difficulty";
  const diffLabel = el("div", "ai-diff-label", "AI 난이도");
  const diffSeg = el("div", "ai-diff-seg");
  const diffButtons = new Map<AiDifficultyId, HTMLButtonElement>();
  let diffLocked = false;
  const paintDifficulty = (id: AiDifficultyId): void => {
    for (const [key, button] of diffButtons) {
      button.classList.toggle("is-on", key === id);
      button.disabled = diffLocked;
    }
    diffLabel.textContent = diffLocked ? "AI 난이도 · 방장 설정" : "AI 난이도";
  };
  (["easy", "normal", "hard"] as const).forEach((id) => {
    const button = el("button", "ai-diff-btn", AI_DIFFICULTY_PRESETS[id].label);
    button.type = "button";
    button.dataset.testid = `ai-diff-${id}`;
    button.addEventListener("click", () => {
      if (diffLocked) return;
      handlers.onAiDifficulty(id);
      paintDifficulty(id);
    });
    diffButtons.set(id, button);
    diffSeg.append(button);
  });
  diffWrap.append(diffLabel, diffSeg);
  paintDifficulty("normal");

  const heatWrap = el("div", "ai-diff heat-save");
  heatWrap.dataset.testid = "heat-save";
  const heatLabel = el("div", "ai-diff-label", "발열 절약");
  const heatSeg = el("div", "ai-diff-seg heat-save-seg");
  const heatStd = el("button", "ai-diff-btn", "표준");
  const heatLow = el("button", "ai-diff-btn", "저발열");
  heatStd.type = "button";
  heatLow.type = "button";
  heatStd.dataset.testid = "heat-std";
  heatLow.dataset.testid = "heat-low";
  const paintHeat = (on: boolean): void => {
    heatStd.classList.toggle("is-on", !on);
    heatLow.classList.toggle("is-on", on);
  };
  heatStd.addEventListener("click", () => {
    handlers.onHeatSave(false);
    paintHeat(false);
  });
  heatLow.addEventListener("click", () => {
    handlers.onHeatSave(true);
    paintHeat(true);
  });
  heatSeg.append(heatStd, heatLow);
  heatWrap.append(heatLabel, heatSeg);
  paintHeat(false);

  body.append(trackHead, trackCarousel, charHead, charCarousel, diffWrap, heatWrap, el("h2", "panel-label", "같이 달리기"), onlineBar, roomPanel);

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
    button.append(pickPortrait, el("strong", undefined, `${character.name} #${character.number}`), el("span", undefined, `${character.speedGrade} · ${Math.round(characterBaseKmh(character.id))} km/h`), el("span", "char-pick-blurb", championSelectBlurb(character.id)));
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

  root.append(body, footer, charModal);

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
    trackName.replaceChildren(document.createTextNode(track.name), trackDiff);
    trackDiff.textContent = trackDifficultyLabel(track);
    trackDiff.hidden = !track.difficulty;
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
    charRole.textContent = `${character.speedGrade} · ${championSelectBlurb(character.id)}`;
    charCard.dataset.testid = `char-${character.id}`;
    charIndexLabel.textContent = `${charIndex + 1} / ${CHARACTERS.length}`;
    const speedMin = Math.min(...CHARACTERS.map((item) => item.speed));
    const speedMax = Math.max(...CHARACTERS.map((item) => item.speed));
    const speedSpan = Math.max(0.001, speedMax - speedMin);
    statList.replaceChildren(
      statRow("속도", 0.18 + ((character.speed - speedMin) / speedSpan) * 0.82),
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

  applyCharacter("bear", false);
  applyTrack("village", false);
  document.body.classList.add("lobby-open");

  return {
    root,
    setSelection(characterId, trackId) {
      applyCharacter(characterId, false);
      applyTrack(trackId, false);
    },
    setOnline(text) {
      online.textContent = text;
    },
    setRoom(room) {
      roomPanel.classList.toggle("hidden", !room);
      if (!room) {
        slotGrid.replaceChildren();
        charTally.textContent = "";
        rematchNote.textContent = "";
        rematchNote.classList.add("hidden");
        return;
      }
      const friends = room.peers.filter((peer) => peer.id !== room.selfId);
      const away = friends.filter((peer) => peer.phase === "racing" || peer.phase === "finished").length;
      const waiting = friends.filter((peer) => peer.rematch).length;
      const note = away > 0
        ? `친구 ${away}명이 아직 레이스·결과 화면에 있어요. 모두 돌아오면 출발할 수 있어요`
        : waiting > 0
          ? `친구 ${waiting}명이 방으로 복귀해 재경기를 기다리는 중이에요`
          : "";
      rematchNote.textContent = note;
      rematchNote.classList.toggle("hidden", note.length === 0);
      roomTitle.textContent = `${room.peers.length} / ${RACE_TOTAL_RACERS} · 대기실 ${room.code}`;
      const me = room.peers.find((peer) => peer.id === room.selfId);
      readyBtn.textContent = me?.ready ? "준비 완료" : "준비";
      readyBtn.classList.toggle("is-ready", Boolean(me?.ready));
      const bySlot = new Map<number, NetPeerInfo>();
      for (const peer of room.peers) {
        const slot = Number.isInteger(peer.slotIndex) ? Math.max(0, Math.min(RACE_TOTAL_RACERS - 1, peer.slotIndex ?? 0)) : bySlot.size;
        if (!bySlot.has(slot)) bySlot.set(slot, peer);
      }
      slotGrid.replaceChildren();
      for (let i = 0; i < RACE_TOTAL_RACERS; i += 1) {
        const peer = bySlot.get(i);
        const card = el("div", peer ? "room-slot" : "room-slot is-empty");
        card.append(el("em", "room-slot-index", `${i + 1}`));
        if (!peer) {
          card.append(el("span", "room-slot-ai", "AI 자동 합류"));
          slotGrid.append(card);
          continue;
        }
        const stats = getCharacter(peer.character);
        const icon = el("div", "portrait room-slot-icon");
        fillPortrait(icon, peer.character);
        const nick = resolveNickname(peer.nickname, Number.isInteger(peer.slotIndex) ? peer.slotIndex ?? i : i);
        const name = el("strong", undefined, peer.id === room.selfId ? `${nick} · 나` : nick);
        const status = peer.phase === "racing"
          ? " · 레이스 중"
          : peer.phase === "finished"
            ? " · 결과 확인 중"
            : peer.rematch && peer.ready
              ? " · 재경기 대기"
              : peer.ready ? " · READY" : " · 대기";
        const meta = el("span", undefined, `${stats.name}${peer.host ? " · 👑 방장" : ""}${status}`);
        card.append(icon, name, meta);
        slotGrid.append(card);
      }
      const counts = CHARACTERS.map((character) => {
        const n = room.peers.filter((peer) => peer.character === character.id).length;
        return n > 0 ? `${character.name} ${n}` : "";
      }).filter(Boolean);
      charTally.textContent = counts.length > 0 ? `선택 ${counts.join(" · ")} · 같은 캐릭터 중복 가능` : "같은 캐릭터 중복 선택 가능";
      for (const [key, button] of charPickButtons) {
        const n = room.peers.filter((peer) => peer.character === key).length;
        button.disabled = false;
        button.classList.remove("is-taken");
        let badge = button.querySelector(".char-count");
        if (!badge) {
          badge = el("span", "char-count");
          button.append(badge);
        }
        badge.textContent = n > 0 ? `${n}명 선택` : "선택 가능";
      }
    },
    setGhost(on) {
      ghostToggle.textContent = on ? "고스트(내 최고기록) 표시 ON" : "고스트(내 최고기록) 표시 OFF";
    },
    setAiDifficulty(id, locked) {
      diffLocked = locked;
      paintDifficulty(parseAiDifficulty(id));
    },
    setHeatSave(on) {
      paintHeat(on);
    },
    show(on) {
      root.classList.toggle("hidden", !on);
      document.body.classList.toggle("lobby-open", on);
      if (!on) closeCharacterModal();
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
