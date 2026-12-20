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
  rows: ResultRow[];
}

export interface ResultsController {
  root: HTMLElement;
  show: (report: RaceReport) => void;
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
  summary.append(total, character, pits, best);
  const list = el("ol", "result-list");
  const again = el("button", "start-btn", "같은 트랙 다시하기");
  const lobby = el("button", "ghost-btn", "트랙·캐릭터 바꾸기");
  again.type = "button";
  lobby.type = "button";
  again.dataset.testid = "again";
  lobby.dataset.testid = "to-lobby";
  again.addEventListener("click", () => handlers.onAgain());
  lobby.addEventListener("click", () => handlers.onLobby());
  card.append(title, summary, list, again, lobby);
  root.append(card);

  return {
    root,
    show(report) {
      title.textContent = report.success ? "목표 달성!" : "완주 기록";
      total.textContent = `총 기록 ${report.totalText} · 목표 ${report.targetText} (${report.deltaText})`;
      character.textContent = report.characterText;
      pits.textContent = report.pitText;
      best.textContent = report.bestLapText;
      list.replaceChildren();
      for (const row of report.rows) {
        const item = el("li", row.isPlayer ? "result-row is-player" : "result-row");
        item.style.borderColor = row.accent;
        item.append(el("span", "result-pos", `${row.position}`), el("span", "result-name", row.name), el("span", "result-time", row.time));
        list.append(item);
      }
      root.classList.remove("hidden");
    },
    hide() {
      root.classList.add("hidden");
    },
  };
}
