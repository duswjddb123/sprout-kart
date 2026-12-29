import { el } from "./dom";

export interface ResultRow {
  position: number;
  name: string;
  time: string;
  isPlayer: boolean;
  accent: string;
}

export interface RaceReport {
  success: boolean;
  totalText: string;
  targetText: string;
  deltaText: string;
  characterText: string;
  pitText: string;
  bestLapText: string;
  driftText: string;
  boostText: string;
  hitText: string;
  cloverText: string;
  newRecord: boolean;
  rows: ResultRow[];
  multiplayer?: boolean;
}

export interface ResultsController {
  root: HTMLElement;
  show: (report: RaceReport) => void;
  setRematchStatus: (text: string) => void;
  hide: () => void;
}

export function createResults(handlers: { onAgain: () => void; onLobby: () => void }): ResultsController {
  const root = el("section", "modal hidden");
  root.dataset.testid = "results-modal";
  const card = el("div", "modal-card");
  const title = el("h2");
  const summary = el("div", "result-summary");
  const total = el("p");
  const character = el("p");
  const pits = el("p");
  const best = el("p");
  const drift = el("p");
  const boost = el("p");
  const hits = el("p");
  const clover = el("p");
  summary.append(total, best, drift, boost, hits, clover, character, pits);
  const list = el("ol", "result-list");
  const again = el("button", "start-btn", "같은 트랙 다시하기");
  const lobby = el("button", "ghost-btn", "트랙·캐릭터 바꾸기");
  again.type = "button";
  lobby.type = "button";
  again.dataset.testid = "again";
  lobby.dataset.testid = "to-lobby";
  again.addEventListener("click", () => handlers.onAgain());
  lobby.addEventListener("click", () => handlers.onLobby());
  const rematchStatus = el("p", "result-rematch hidden");
  rematchStatus.dataset.testid = "rematch-status";
  rematchStatus.setAttribute("aria-live", "polite");
  card.append(title, summary, list, rematchStatus, again, lobby);
  root.append(card);

  return {
    root,
    show(report) {
      title.textContent = report.newRecord ? "NEW RECORD!" : report.success ? "목표 달성!" : "완주 기록";
      total.textContent = `총 기록 ${report.totalText} · 목표 ${report.targetText} (${report.deltaText})`;
      character.textContent = report.characterText;
      pits.textContent = report.pitText;
      best.textContent = report.bestLapText;
      drift.textContent = report.driftText;
      boost.textContent = report.boostText;
      hits.textContent = report.hitText;
      clover.textContent = report.cloverText;
      list.replaceChildren();
      for (const row of report.rows) {
        const medal = row.position === 1 ? "podium-gold" : row.position === 2 ? "podium-silver" : row.position === 3 ? "podium-bronze" : "";
        const item = el("li", `result-row ${medal}${row.isPlayer ? " is-player" : ""}`.trim());
        item.style.borderColor = row.accent;
        const badge = el("span", "result-pos", row.position <= 3 ? `${row.position}` : `${row.position}`);
        item.append(badge, el("span", "result-name", row.name), el("span", "result-time", row.time));
        list.append(item);
      }
      again.textContent = report.multiplayer ? "친구와 한번 더 하기" : "같은 트랙 다시하기";
      lobby.textContent = report.multiplayer ? "로비로 나가기" : "트랙·캐릭터 바꾸기";
      if (!report.multiplayer) {
        rematchStatus.textContent = "";
        rematchStatus.classList.add("hidden");
      }
      root.classList.remove("hidden");
    },
    setRematchStatus(text) {
      rematchStatus.textContent = text;
      rematchStatus.classList.toggle("hidden", text.length === 0);
    },
    hide() {
      rematchStatus.textContent = "";
      rematchStatus.classList.add("hidden");
      root.classList.add("hidden");
    },
  };
}
