import { UNSTUCK_HOLD_SEC, UNSTUCK_MOVE_EPS, UNSTUCK_PROGRESS_EPS } from "../config/constants";
import { clamp, wrapAngle } from "./math";
import type { DriveInput, KartBody } from "./physics";
import { boundaryAt, frameAt, projectNear, type TrackRuntime } from "./tracks/trackData";

const STALL_SEC = 3;
const STALL_REPEAT_SEC = 1.5;
const STALL_MOVE_EPS = 2;
const STALL_S_EPS = 1.5;
const OFF_TRACK_COOLDOWN_SEC = 1;
const FALL_DY = 5;
const STATUS_SEC = 3;
const STEER_DEADZONE = 0.045;
const HUD_SEC = 0.35;
const HUD_EVENT_LIMIT = 2;

export interface AutopilotLogPayload {
  x: number;
  y: number;
  z: number;
  s: number;
  length: number;
  lateral: number;
  speed: number;
  lapsCompleted: number;
  lapReady: boolean;
  segmentIndex: number;
  segmentCount: number;
  progressPct: number;
  wrongWay: boolean;
  lap: number;
  segment: string;
}

export interface AutopilotObserveContext {
  driveActive: boolean;
  finished: boolean;
}

export interface AutopilotController {
  readonly enabled: boolean;
  shouldOverride: (driveActive: boolean) => boolean;
  driveInput: (body: KartBody, track: TrackRuntime) => DriveInput;
  observe: (dt: number, body: KartBody, track: TrackRuntime, ctx: AutopilotObserveContext) => void;
  noteUnstuckImminent: (body: KartBody, track: TrackRuntime, canUnstuck: boolean, dt: number) => void;
  noteUnstuck: (body: KartBody, track: TrackRuntime) => void;
  resetMonitor: () => void;
  dispose: () => void;
}

export function snapshotKart(body: KartBody, track: TrackRuntime): AutopilotLogPayload {
  const proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  const segmentCount = Math.max(1, track.samples.length);
  const segmentIndex = Math.floor((proj.s / track.length) * segmentCount) % segmentCount;
  const progressPct = Number(((proj.s / track.length) * 100).toFixed(2));
  return {
    x: Number(body.x.toFixed(3)),
    y: Number(body.y.toFixed(3)),
    z: Number(body.z.toFixed(3)),
    s: Number(proj.s.toFixed(3)),
    length: Number(track.length.toFixed(3)),
    lateral: Number(proj.lateral.toFixed(3)),
    speed: Number(body.speed.toFixed(3)),
    lapsCompleted: body.lapsCompleted,
    lapReady: body.lapReady,
    segmentIndex,
    segmentCount,
    progressPct,
    wrongWay: body.wrongWay,
    lap: body.lapsCompleted,
    segment: `${segmentIndex}/${segmentCount}`,
  };
}

export function autopilotDriveInput(body: KartBody, track: TrackRuntime): DriveInput {
  if (body.finished) return { left: false, right: false, brake: false };
  const look = clamp(14 + Math.min(body.speed, 48) * 0.38, 14, 30);
  const nearLook = Math.max(8, look * 0.45);
  const ahead = frameAt(track, body.s + look);
  const near = frameAt(track, body.s + nearLook);
  const proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  const targetX = ahead.x * 0.62 + near.x * 0.38;
  const targetZ = ahead.z * 0.62 + near.z * 0.38;
  let aim = wrapAngle(Math.atan2(targetX - body.x, targetZ - body.z) - body.yaw);
  aim -= clamp(proj.lateral, -6, 6) * 0.11;
  if (body.wrongWay) {
    const recover = frameAt(track, body.s + 12);
    aim = wrapAngle(Math.atan2(recover.x - body.x, recover.z - body.z) - body.yaw);
  }
  return {
    left: aim > STEER_DEADZONE,
    right: aim < -STEER_DEADZONE,
    brake: false,
  };
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

function signedDelta(prevS: number, currS: number, length: number): number {
  let ds = currS - prevS;
  if (ds > length * 0.5) ds -= length;
  if (ds < -length * 0.5) ds += length;
  return ds;
}

function unstuckWouldStall(body: KartBody, track: TrackRuntime): boolean {
  const progress = Math.abs(body.s / track.length - body.unstuckMarkT);
  const moved = Math.hypot(body.x - body.unstuckMarkX, body.z - body.unstuckMarkZ);
  return progress < UNSTUCK_PROGRESS_EPS || moved < UNSTUCK_MOVE_EPS;
}

export function createAutopilot(getSnapshot: () => AutopilotLogPayload | null): AutopilotController {
  let enabled = false;
  let listenersAttached = false;
  let disposed = false;
  let stallAge = 0;
  let stallLogAge = 0;
  let stalling = false;
  let markX = 0;
  let markZ = 0;
  let markS = 0;
  let hasMark = false;
  let offTrack = false;
  let offTrackLogAge = 0;
  let statusAge = 0;
  let prevS: number | null = null;
  let prevLap: number | null = null;
  let finishLogged = false;
  let imminentLogged = false;
  let hudEl: HTMLDivElement | null = null;
  let hudAge = 0;
  let stallCount = 0;
  let offTrackCount = 0;
  let unstuckCount = 0;
  let lapAnomalyCount = 0;
  let errorCount = 0;
  let lastLap = 0;
  let lastProgress = 0;
  let lastEvents: string[] = [];

  const isSnap = (value: AutopilotLogPayload | Record<string, never>): value is AutopilotLogPayload =>
    "x" in value && "progressPct" in value;

  const rememberSnap = (snap: AutopilotLogPayload | Record<string, never>): AutopilotLogPayload | null => {
    if (!isSnap(snap)) return null;
    lastLap = snap.lap;
    lastProgress = snap.progressPct;
    return snap;
  };

  const pushEvent = (message: string): void => {
    lastEvents = [message, ...lastEvents].slice(0, HUD_EVENT_LIMIT);
  };

  const syncDataset = (): void => {
    const data = document.body.dataset;
    data.autopilot = enabled ? "on" : "off";
    data.autopilotStalls = String(stallCount);
    data.autopilotOffTracks = String(offTrackCount);
    data.autopilotUnstucks = String(unstuckCount);
    data.autopilotLapAnomalies = String(lapAnomalyCount);
    data.autopilotErrors = String(errorCount);
    data.autopilotLap = String(lastLap);
    data.autopilotProgress = String(lastProgress);
    data.autopilotLastEvent = lastEvents[0] ?? "";
  };

  const hideHud = (): void => {
    hudEl?.remove();
    hudEl = null;
  };

  const ensureHud = (): HTMLDivElement => {
    if (hudEl) return hudEl;
    const el = document.createElement("div");
    el.dataset.testid = "autopilot-hud";
    el.setAttribute(
      "style",
      [
        "position:fixed",
        "top:8px",
        "left:50%",
        "transform:translateX(-50%)",
        "z-index:12",
        "pointer-events:none",
        "max-width:min(92vw,420px)",
        "padding:4px 8px",
        "border-radius:8px",
        "background:rgba(18,24,32,0.55)",
        "color:#f4f7fb",
        "font:11px/1.35 Nunito,Arial,sans-serif",
        "white-space:pre-wrap",
        "text-align:center",
      ].join(";"),
    );
    document.body.append(el);
    hudEl = el;
    return el;
  };

  const renderHud = (snap: AutopilotLogPayload | null): void => {
    if (!enabled || disposed) {
      hideHud();
      return;
    }
    const el = ensureHud();
    const pos = snap ? `${snap.x}, ${snap.y}, ${snap.z}` : "-";
    const progress = snap ? `${snap.s}/${snap.length}  ${snap.progressPct}%` : "-";
    const motion = snap ? `lat ${snap.lateral}  spd ${snap.speed}` : "lat -  spd -";
    const lap = snap ? `${snap.lap}/${snap.lapReady}` : "-";
    const seg = snap ? snap.segment : "-";
    const wrong = snap ? String(snap.wrongWay) : "-";
    const events = lastEvents.length > 0 ? `\n${lastEvents.join("\n")}` : "";
    el.textContent =
      `AP ON  xyz ${pos}\n` +
      `s ${progress}  ${motion}\n` +
      `lap ${lap}  seg ${seg}  wrongWay ${wrong}\n` +
      `STALL ${stallCount}  OFF_TRACK ${offTrackCount}  UNSTUCK ${unstuckCount}  LAP_ANOMALY ${lapAnomalyCount}  ERROR ${errorCount}` +
      events;
  };

  const refreshTelemetry = (snap: AutopilotLogPayload | Record<string, never> | null, forceHud: boolean): void => {
    const resolved = snap ? rememberSnap(snap) : rememberSnap(getSnapshot() ?? {});
    syncDataset();
    if (!enabled) {
      hideHud();
      return;
    }
    if (forceHud || hudAge >= HUD_SEC) {
      hudAge = 0;
      renderHud(resolved);
    }
  };

  const payloadOrFallback = (body?: KartBody, track?: TrackRuntime): AutopilotLogPayload | Record<string, never> => {
    if (body && track) return snapshotKart(body, track);
    return getSnapshot() ?? {};
  };

  const onWindowError = (event: ErrorEvent): void => {
    if (!enabled) return;
    errorCount += 1;
    pushEvent(`[ERROR] ${event.message}`);
    console.error("[AUTOPILOT][ERROR]", {
      message: event.message,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
      ...payloadOrFallback(),
    });
    refreshTelemetry(null, true);
  };

  const onUnhandledRejection = (event: PromiseRejectionEvent): void => {
    if (!enabled) return;
    const reason = event.reason;
    const message = reason instanceof Error ? reason.message : String(reason);
    errorCount += 1;
    pushEvent(`[ERROR] ${message}`);
    console.error("[AUTOPILOT][ERROR]", {
      message,
      unhandledrejection: true,
      ...payloadOrFallback(),
    });
    refreshTelemetry(null, true);
  };

  const attachErrorListeners = (): void => {
    if (listenersAttached) return;
    window.addEventListener("error", onWindowError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    listenersAttached = true;
  };

  const detachErrorListeners = (): void => {
    if (!listenersAttached) return;
    window.removeEventListener("error", onWindowError);
    window.removeEventListener("unhandledrejection", onUnhandledRejection);
    listenersAttached = false;
  };

  const resetMonitor = (): void => {
    stallAge = 0;
    stallLogAge = 0;
    stalling = false;
    hasMark = false;
    offTrack = false;
    offTrackLogAge = 0;
    statusAge = 0;
    prevS = null;
    prevLap = null;
    finishLogged = false;
    imminentLogged = false;
    hudAge = 0;
    stallCount = 0;
    offTrackCount = 0;
    unstuckCount = 0;
    lapAnomalyCount = 0;
    errorCount = 0;
    lastEvents = [];
    syncDataset();
    if (enabled) refreshTelemetry(null, true);
  };

  const toggle = (): void => {
    enabled = !enabled;
    resetMonitor();
    if (enabled) attachErrorListeners();
    else detachErrorListeners();
    const snap = getSnapshot();
    const label = enabled ? "[AUTOPILOT] ON" : "[AUTOPILOT] OFF";
    if (snap) {
      console.log(label, {
        x: snap.x,
        y: snap.y,
        z: snap.z,
        s: snap.s,
        lap: snap.lap,
        segment: snap.segment,
        segmentIndex: snap.segmentIndex,
        segmentCount: snap.segmentCount,
      });
    } else {
      console.log(label);
    }
    if (enabled) pushEvent(label);
    refreshTelemetry(snap, true);
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat) return;
    if (event.code !== "KeyT") return;
    if (isTypingTarget(event.target) || isTypingTarget(document.activeElement)) return;
    toggle();
  };

  window.addEventListener("keydown", onKeyDown);
  syncDataset();

  const logTagged = (kind: "error" | "log", tag: string, extra: object): void => {
    if (kind === "error") console.error(tag, extra);
    else console.log(tag, extra);
    if (tag.includes("[STALL]")) stallCount += 1;
    else if (tag.includes("[OFF_TRACK]")) offTrackCount += 1;
    else if (tag.includes("[UNSTUCK]")) unstuckCount += 1;
    else if (tag.includes("[LAP_ANOMALY]")) lapAnomalyCount += 1;
    if (kind === "error" || tag.includes("[LAP]") || tag.includes("[FINISH]")) {
      const reason = "reason" in extra && typeof extra.reason === "string" ? ` ${extra.reason}` : "";
      pushEvent(`${tag}${reason}`);
    }
  };

  return {
    get enabled() {
      return enabled;
    },
    shouldOverride(driveActive) {
      return enabled && driveActive;
    },
    driveInput: autopilotDriveInput,
    observe(dt, body, track, ctx) {
      if (!enabled || disposed) return;
      const snap = snapshotKart(body, track);
      const currS = snap.s;
      const currLap = body.lapsCompleted;
      hudAge += dt;

      if (prevS !== null && prevLap !== null) {
        const crossedFinish = prevS > track.length * 0.8 && currS < track.length * 0.2;
        if (crossedFinish && currLap <= prevLap) {
          logTagged("error", "[AUTOPILOT][LAP_ANOMALY]", {
            reason: "finish-cross-without-lap",
            prevS,
            currS,
            prevLap,
            currLap,
            ...snap,
          });
        }
        if (currLap >= prevLap + 2 || currLap < prevLap) {
          logTagged("error", "[AUTOPILOT][LAP_ANOMALY]", {
            reason: currLap < prevLap ? "lap-decreased" : "lap-jumped",
            prevS,
            currS,
            prevLap,
            currLap,
            ...snap,
          });
        } else if (currLap === prevLap + 1) {
          logTagged("log", "[AUTOPILOT][LAP]", {
            prevS,
            currS,
            prevLap,
            currLap,
            ...snap,
          });
        }
      }

      if ((ctx.finished || body.finished) && !finishLogged) {
        finishLogged = true;
        logTagged("log", "[AUTOPILOT][FINISH]", snap);
      }

      prevS = currS;
      prevLap = currLap;

      if (!ctx.driveActive || ctx.finished || body.finished) {
        stallAge = 0;
        stalling = false;
        hasMark = false;
        offTrack = false;
        refreshTelemetry(snap, false);
        return;
      }

      if (!hasMark) {
        markX = body.x;
        markZ = body.z;
        markS = currS;
        hasMark = true;
      }

      const moved = Math.hypot(body.x - markX, body.z - markZ);
      const advanced = signedDelta(markS, currS, track.length);
      const progressed = moved >= STALL_MOVE_EPS || advanced >= STALL_S_EPS;
      if (progressed) {
        markX = body.x;
        markZ = body.z;
        markS = currS;
        stallAge = 0;
        stallLogAge = 0;
        stalling = false;
        imminentLogged = false;
      } else {
        stallAge += dt;
      }

      if (stallAge >= STALL_SEC) {
        if (!stalling || stallLogAge >= STALL_REPEAT_SEC) {
          stalling = true;
          stallLogAge = 0;
          logTagged("error", "[AUTOPILOT][STALL]", {
            stallSec: Number(stallAge.toFixed(2)),
            moved: Number(moved.toFixed(3)),
            advanced: Number(advanced.toFixed(3)),
            ...snap,
          });
        } else {
          stallLogAge += dt;
        }
      }

      const bound = boundaryAt(track, currS);
      const frame = frameAt(track, currS);
      const minLat = Math.min(bound.leftOffset, bound.rightOffset);
      const maxLat = Math.max(bound.leftOffset, bound.rightOffset);
      const outside = snap.lateral < minLat || snap.lateral > maxLat;
      const dy = body.y - frame.y;
      const fallen = body.y < frame.y - FALL_DY;
      const nowOff = outside || fallen;
      if (nowOff) {
        offTrackLogAge += dt;
        if (!offTrack || offTrackLogAge >= OFF_TRACK_COOLDOWN_SEC) {
          offTrack = true;
          offTrackLogAge = 0;
          logTagged("error", "[AUTOPILOT][OFF_TRACK]", {
            dy: Number(dy.toFixed(3)),
            fallen,
            leftOffset: bound.leftOffset,
            rightOffset: bound.rightOffset,
            frameY: Number(frame.y.toFixed(3)),
            ...snap,
          });
        }
      } else {
        offTrack = false;
        offTrackLogAge = 0;
      }

      statusAge += dt;
      if (statusAge >= STATUS_SEC) {
        statusAge = 0;
        logTagged("log", "[AUTOPILOT][STATUS]", {
          x: snap.x,
          y: snap.y,
          z: snap.z,
          s: snap.s,
          length: snap.length,
          lap: snap.lap,
          lapReady: snap.lapReady,
          segment: snap.segment,
          segmentIndex: snap.segmentIndex,
          segmentCount: snap.segmentCount,
          lateral: snap.lateral,
          speed: snap.speed,
          wrongWay: snap.wrongWay,
          progressPct: snap.progressPct,
        });
      }
      refreshTelemetry(snap, false);
    },
    noteUnstuckImminent(body, track, canUnstuck, dt) {
      if (!enabled || disposed || !canUnstuck) return;
      if (body.flying || body.finished || body.startStunTimer > 0) return;
      if (!unstuckWouldStall(body, track)) {
        imminentLogged = false;
        return;
      }
      if (body.unstuckHold + dt < UNSTUCK_HOLD_SEC) return;
      if (imminentLogged) return;
      imminentLogged = true;
      const snap = snapshotKart(body, track);
      logTagged("error", "[AUTOPILOT][STALL]", {
        reason: "unstuck-imminent",
        unstuckHold: Number(body.unstuckHold.toFixed(3)),
        ...snap,
      });
      refreshTelemetry(snap, true);
    },
    noteUnstuck(body, track) {
      if (!enabled || disposed) return;
      imminentLogged = false;
      stallAge = 0;
      stalling = false;
      hasMark = false;
      const snap = snapshotKart(body, track);
      logTagged("error", "[AUTOPILOT][UNSTUCK]", snap);
      refreshTelemetry(snap, true);
    },
    resetMonitor,
    dispose() {
      if (disposed) return;
      disposed = true;
      enabled = false;
      window.removeEventListener("keydown", onKeyDown);
      detachErrorListeners();
      hideHud();
      syncDataset();
    },
  };
}
