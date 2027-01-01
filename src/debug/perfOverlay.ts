import type * as THREE from "three";

export type PerfDprMode = "auto" | "1.5" | "1.0";
export type PerfSectionTag = "race" | "crowd" | "pit" | "skill";

export interface PerfOverlayHandle {
  readonly enabled: boolean;
  beginFrame: (renderer: THREE.WebGLRenderer) => void;
  tick: (now: number, renderer: THREE.WebGLRenderer) => void;
  dprOverride: () => number | null;
  dumpPerfReport: () => string;
  dispose: () => void;
}

interface SectionStats {
  tag: PerfSectionTag;
  samples: number;
  avgFrameMs: number;
  maxFrameMs: number;
  minFps: number;
  maxFps: number;
  maxDrawCalls: number;
}

interface PerfReport {
  capturedAt: string;
  dprMode: PerfDprMode;
  dpr: number;
  sampleCount: number;
  overall: SectionStats;
  sections: SectionStats[];
}

const SAMPLE_CAP = 7200;
const HUD_INTERVAL_MS = 250;
const TAGS: readonly PerfSectionTag[] = ["race", "crowd", "pit", "skill"];
const TAG_INDEX: Record<PerfSectionTag, number> = { race: 0, crowd: 1, pit: 2, skill: 3 };

const STYLE_TEXT = `
.perf-hotspot{position:absolute;left:0;top:42%;width:18px;height:46px;z-index:40;border:0;padding:0;margin:0;background:rgba(15,23,42,.18);color:transparent;cursor:pointer}
.perf-panel{position:absolute;left:8px;top:42%;transform:translateY(-50%);z-index:41;min-width:228px;max-width:min(280px,calc(100vw - 16px));padding:8px 10px;border-radius:10px;background:rgba(15,23,42,.92);color:#e2e8f0;font:700 11px/1.35 Nunito,sans-serif;pointer-events:auto}
.perf-panel[hidden],.perf-hotspot[hidden]{display:none!important}
.perf-panel h2{margin:0 0 6px;font:800 12px/1.2 Jua,Nunito,sans-serif;color:#f8fafc}
.perf-metrics{display:grid;grid-template-columns:1fr 1fr;gap:2px 8px;margin:0 0 8px}
.perf-metrics span{color:#94a3b8;font-weight:700}
.perf-metrics b{color:#f8fafc;font-weight:800}
.perf-row{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 6px}
.perf-row button{appearance:none;border:1px solid rgba(148,163,184,.35);background:#1e293b;color:#e2e8f0;border-radius:999px;padding:3px 8px;font:800 10px/1.2 Nunito,sans-serif;cursor:pointer}
.perf-row button.is-on{background:#0ea5e9;border-color:#38bdf8;color:#082f49}
.perf-note{margin:0;color:#94a3b8;font-size:10px}
`;

function queryWantsPerf(): boolean {
  try {
    return new URLSearchParams(window.location.search).get("perf") === "1";
  } catch {
    return false;
  }
}

function fpsOf(frameMs: number): number {
  return frameMs > 0.001 ? 1000 / frameMs : 0;
}

function emptyStats(tag: PerfSectionTag): SectionStats {
  return { tag, samples: 0, avgFrameMs: 0, maxFrameMs: 0, minFps: 0, maxFps: 0, maxDrawCalls: 0 };
}

export function dumpPerfReport(): string {
  const host = window as unknown as { dumpPerfReport?: () => string };
  return typeof host.dumpPerfReport === "function" ? host.dumpPerfReport() : "{}";
}

export function attachPerfOverlay(options: { host: HTMLElement; onDprChange: () => void }): PerfOverlayHandle {
  const { host, onDprChange } = options;
  const style = document.createElement("style");
  style.dataset.perfOverlay = "1";
  style.textContent = STYLE_TEXT;
  document.head.append(style);

  const hotspot = document.createElement("button");
  hotspot.type = "button";
  hotspot.className = "perf-hotspot";
  hotspot.title = "성능 오버레이 (Ctrl+Shift+P)";
  hotspot.setAttribute("aria-label", "성능 오버레이 켜기");

  const panel = document.createElement("aside");
  panel.className = "perf-panel";
  panel.hidden = true;
  panel.innerHTML = `
    <h2>PERF</h2>
    <div class="perf-metrics">
      <div><span>FPS</span> <b data-perf="fps">-</b></div>
      <div><span>frame</span> <b data-perf="frame">-</b></div>
      <div><span>max</span> <b data-perf="max">-</b></div>
      <div><span>calls</span> <b data-perf="calls">-</b></div>
      <div><span>geo</span> <b data-perf="geo">-</b></div>
      <div><span>tex</span> <b data-perf="tex">-</b></div>
      <div><span>DPR</span> <b data-perf="dpr">-</b></div>
      <div><span>tag</span> <b data-perf="tag">race</b></div>
    </div>
    <div class="perf-row" data-perf="dpr-row">
      <button type="button" data-dpr="auto">AUTO(원본)</button>
      <button type="button" data-dpr="1.5">1.5</button>
      <button type="button" data-dpr="1.0">1.0</button>
    </div>
    <div class="perf-row" data-perf="tag-row">
      <button type="button" data-tag="race">race</button>
      <button type="button" data-tag="crowd">crowd</button>
      <button type="button" data-tag="pit">pit</button>
      <button type="button" data-tag="skill">skill</button>
    </div>
    <div class="perf-row">
      <button type="button" data-act="dump">dump JSON</button>
      <button type="button" data-act="copy">copy</button>
      <button type="button" data-act="download">download</button>
      <button type="button" data-act="reset">reset</button>
      <button type="button" data-act="hide">닫기</button>
    </div>
    <p class="perf-note">Ctrl+Shift+P 토글 · Alt+1/2/3 구간 · Alt+0 race</p>
  `;
  host.append(hotspot, panel);

  const metric = {
    fps: panel.querySelector<HTMLElement>("[data-perf=fps]")!,
    frame: panel.querySelector<HTMLElement>("[data-perf=frame]")!,
    max: panel.querySelector<HTMLElement>("[data-perf=max]")!,
    calls: panel.querySelector<HTMLElement>("[data-perf=calls]")!,
    geo: panel.querySelector<HTMLElement>("[data-perf=geo]")!,
    tex: panel.querySelector<HTMLElement>("[data-perf=tex]")!,
    dpr: panel.querySelector<HTMLElement>("[data-perf=dpr]")!,
    tag: panel.querySelector<HTMLElement>("[data-perf=tag]")!,
  };

  let enabled = false;
  let dprMode: PerfDprMode = "auto";
  let tag: PerfSectionTag = "race";
  let lastNow = 0;
  let lastHudAt = 0;
  let maxFrameMs = 0;
  let write = 0;
  let filled = 0;
  let frameMsBuf: Float32Array | null = null;
  let callsBuf: Uint16Array | null = null;
  let tagBuf: Uint8Array | null = null;
  let lastJson = "{}";
  let rendererRef: THREE.WebGLRenderer | null = null;

  const ensureBuffers = (): void => {
    if (frameMsBuf && callsBuf && tagBuf) return;
    frameMsBuf = new Float32Array(SAMPLE_CAP);
    callsBuf = new Uint16Array(SAMPLE_CAP);
    tagBuf = new Uint8Array(SAMPLE_CAP);
  };

  const syncButtons = (): void => {
    for (const button of panel.querySelectorAll<HTMLButtonElement>("[data-dpr]")) {
      button.classList.toggle("is-on", button.dataset.dpr === dprMode);
    }
    for (const button of panel.querySelectorAll<HTMLButtonElement>("[data-tag]")) {
      button.classList.toggle("is-on", button.dataset.tag === tag);
    }
    metric.tag.textContent = tag;
  };

  const setEnabled = (next: boolean): void => {
    if (enabled === next) return;
    enabled = next;
    panel.hidden = !enabled;
    hotspot.hidden = enabled;
    lastNow = 0;
    lastHudAt = 0;
    if (enabled) {
      ensureBuffers();
      if (rendererRef) rendererRef.info.autoReset = false;
    } else {
      if (rendererRef) rendererRef.info.autoReset = true;
      if (dprMode !== "auto") {
        dprMode = "auto";
        onDprChange();
      }
    }
    syncButtons();
  };

  const setDprMode = (mode: PerfDprMode): void => {
    if (dprMode === mode) return;
    dprMode = mode;
    syncButtons();
    onDprChange();
  };

  const setTag = (next: PerfSectionTag): void => {
    tag = next;
    syncButtons();
  };

  const sampleAt = (index: number): { frameMs: number; calls: number; tag: PerfSectionTag } => {
    const frames = frameMsBuf!;
    const calls = callsBuf!;
    const tags = tagBuf!;
    return {
      frameMs: frames[index] ?? 0,
      calls: calls[index] ?? 0,
      tag: TAGS[tags[index] ?? 0] ?? "race",
    };
  };

  const accumulate = (stats: SectionStats, frameMs: number, calls: number): void => {
    stats.samples += 1;
    stats.avgFrameMs += frameMs;
    if (frameMs > stats.maxFrameMs) stats.maxFrameMs = frameMs;
    const fps = fpsOf(frameMs);
    if (stats.samples === 1) {
      stats.minFps = fps;
      stats.maxFps = fps;
    } else {
      if (fps < stats.minFps) stats.minFps = fps;
      if (fps > stats.maxFps) stats.maxFps = fps;
    }
    if (calls > stats.maxDrawCalls) stats.maxDrawCalls = calls;
  };

  const finishStats = (stats: SectionStats): SectionStats => {
    if (stats.samples > 0) stats.avgFrameMs = Number((stats.avgFrameMs / stats.samples).toFixed(3));
    stats.maxFrameMs = Number(stats.maxFrameMs.toFixed(3));
    stats.minFps = Number(stats.minFps.toFixed(2));
    stats.maxFps = Number(stats.maxFps.toFixed(2));
    return stats;
  };

  const buildReport = (dpr: number): PerfReport => {
    const overall = emptyStats("race");
    const sections = TAGS.map((item) => emptyStats(item));
    const count = filled;
    const start = filled < SAMPLE_CAP ? 0 : write;
    for (let i = 0; i < count; i += 1) {
      const sample = sampleAt((start + i) % SAMPLE_CAP);
      accumulate(overall, sample.frameMs, sample.calls);
      accumulate(sections[TAG_INDEX[sample.tag]], sample.frameMs, sample.calls);
    }
    return {
      capturedAt: new Date().toISOString(),
      dprMode,
      dpr,
      sampleCount: count,
      overall: finishStats(overall),
      sections: sections.filter((item) => item.samples > 0).map(finishStats),
    };
  };

  const dump = (): string => {
    const dpr = rendererRef ? rendererRef.getPixelRatio() : 0;
    const report = buildReport(dpr);
    lastJson = JSON.stringify(report, null, 2);
    console.log("[perf] dumpPerfReport", report);
    console.log(lastJson);
    return lastJson;
  };

  const download = (): void => {
    const json = dump();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sprout-perf-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const copy = async (): Promise<void> => {
    const json = dump();
    try {
      await navigator.clipboard.writeText(json);
    } catch {
      console.log("[perf] clipboard unavailable");
    }
  };

  const resetSamples = (): void => {
    write = 0;
    filled = 0;
    maxFrameMs = 0;
    lastNow = 0;
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.ctrlKey && event.shiftKey && (event.key === "P" || event.key === "p")) {
      event.preventDefault();
      setEnabled(!enabled);
      return;
    }
    if (!enabled || !event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "1") setTag("crowd");
    else if (event.key === "2") setTag("pit");
    else if (event.key === "3") setTag("skill");
    else if (event.key === "0") setTag("race");
    else if (event.key === "d" || event.key === "D") dump();
  };

  hotspot.addEventListener("click", () => setEnabled(true));
  panel.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement | null)?.closest("button");
    if (!button) return;
    const dpr = button.dataset.dpr;
    if (dpr === "auto" || dpr === "1.5" || dpr === "1.0") {
      setDprMode(dpr);
      return;
    }
    const nextTag = button.dataset.tag;
    if (nextTag === "race" || nextTag === "crowd" || nextTag === "pit" || nextTag === "skill") {
      setTag(nextTag);
      return;
    }
    const act = button.dataset.act;
    if (act === "dump") dump();
    else if (act === "copy") void copy();
    else if (act === "download") download();
    else if (act === "reset") resetSamples();
    else if (act === "hide") setEnabled(false);
  });
  window.addEventListener("keydown", onKey);

  const handle: PerfOverlayHandle = {
    get enabled() {
      return enabled;
    },
    beginFrame(renderer) {
      rendererRef = renderer;
      if (!enabled) return;
      renderer.info.autoReset = false;
      renderer.info.reset();
    },
    tick(now, renderer) {
      rendererRef = renderer;
      if (!enabled) return;
      const frames = frameMsBuf;
      const calls = callsBuf;
      const tags = tagBuf;
      if (!frames || !calls || !tags) return;
      if (lastNow > 0) {
        const frameMs = Math.max(0, now - lastNow);
        frames[write] = frameMs;
        calls[write] = Math.min(65535, renderer.info.render.calls);
        tags[write] = TAG_INDEX[tag];
        write = (write + 1) % SAMPLE_CAP;
        if (filled < SAMPLE_CAP) filled += 1;
        if (frameMs > maxFrameMs) maxFrameMs = frameMs;
        if (now - lastHudAt >= HUD_INTERVAL_MS) {
          lastHudAt = now;
          metric.fps.textContent = fpsOf(frameMs).toFixed(1);
          metric.frame.textContent = `${frameMs.toFixed(2)} ms`;
          metric.max.textContent = `${maxFrameMs.toFixed(2)} ms`;
          metric.calls.textContent = String(renderer.info.render.calls);
          metric.geo.textContent = String(renderer.info.memory.geometries);
          metric.tex.textContent = String(renderer.info.memory.textures);
          metric.dpr.textContent = renderer.getPixelRatio().toFixed(2);
        }
      }
      lastNow = now;
    },
    dprOverride() {
      if (!enabled || dprMode === "auto") return null;
      return dprMode === "1.5" ? 1.5 : 1;
    },
    dumpPerfReport: dump,
    dispose() {
      window.removeEventListener("keydown", onKey);
      if (rendererRef) rendererRef.info.autoReset = true;
      hotspot.remove();
      panel.remove();
      style.remove();
      const win = window as unknown as { dumpPerfReport?: () => string };
      if (win.dumpPerfReport === dump) delete win.dumpPerfReport;
    },
  };

  (window as unknown as { dumpPerfReport: () => string }).dumpPerfReport = dump;
  if (queryWantsPerf()) setEnabled(true);
  else hotspot.hidden = false;
  syncButtons();
  return handle;
}
