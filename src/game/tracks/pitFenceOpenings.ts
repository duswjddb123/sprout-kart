import {
  PIT_APPROACH_GAP,
  PIT_DIVIDER_START_AHEAD,
  PIT_GATE_OPEN_WIDTH,
  USE_BLACKHOLE_PIT_TUNNEL,
} from "../../config/constants";
import { pitApproachWidthOf, pitForkShift, pitOuterWiden } from "../pitHub";
import { frameAt, loopDelta, type Frame, type TrackRuntime } from "./trackData";

/** Visual-only span of main-road fence that must stay clear at a pit opening. */
export interface PitFenceOpening {
  laneId: number;
  kind: "entry" | "exit";
  side: 1 | -1;
  pitOpenStart: number;
  pitOpenEnd: number;
  /** Distance from the main-road center to the outer edge of the full opening. */
  outerLat: number;
  mouthS: number;
  corridor: Frame[];
  cx: number;
  cz: number;
  reach: number;
}

const CORRIDOR_STEP = 1;
const cache = new WeakMap<TrackRuntime, PitFenceOpening[]>();

function makeOpening(
  track: TrackRuntime,
  laneId: number,
  kind: "entry" | "exit",
  side: 1 | -1,
  pitOpenStart: number,
  pitOpenEnd: number,
  mouthS: number,
  outerLat: number,
): PitFenceOpening {
  const span = pitOpenEnd - pitOpenStart;
  const steps = Math.max(1, Math.ceil(span / CORRIDOR_STEP));
  const corridor: Frame[] = [];
  for (let i = 0; i <= steps; i += 1) corridor.push(frameAt(track, pitOpenStart + (span * i) / steps));
  const mid = corridor[corridor.length >> 1];
  let reach = 0;
  for (const frame of corridor) reach = Math.max(reach, Math.hypot(frame.x - mid.x, frame.z - mid.z));
  return { laneId, kind, side, pitOpenStart, pitOpenEnd, outerLat, mouthS, corridor, cx: mid.x, cz: mid.z, reach: reach + outerLat + 2 };
}

export function pitFenceOpenings(track: TrackRuntime): PitFenceOpening[] {
  const cached = cache.get(track);
  if (cached) return cached;
  const list: PitFenceOpening[] = [];
  if (track.def.id !== "tutorial") {
    const half = track.def.roadHalfWidth;
    for (const lane of track.pitLanes) {
      const side = lane.entrySide === "left" ? 1 : -1;
      const entryS = lane.entryTrackT * track.length;
      if (USE_BLACKHOLE_PIT_TUNNEL) {
        const mouthS = entryS - lane.approachLength;
        const outerLat = half + pitForkShift(track) + PIT_APPROACH_GAP + pitApproachWidthOf(track);
        list.push(makeOpening(track, lane.id, "entry", side, mouthS - 0.4, entryS + 0.6, mouthS, outerLat));
        // Blackhole exits warp back onto the main road, so there is no exit opening to cut.
        continue;
      }
      const gate = PIT_GATE_OPEN_WIDTH * 0.5;
      const exitS = lane.exitTrackT * track.length;
      list.push(makeOpening(track, lane.id, "entry", side, entryS - gate, entryS + gate, entryS - gate, half + 3));
      list.push(makeOpening(track, lane.id, "exit", side, exitS - gate, exitS + gate, exitS - gate, half + 3));
    }
  }
  cache.set(track, list);
  return list;
}

export function pitFenceOpeningAt(track: TrackRuntime, s: number, side: number): PitFenceOpening | null {
  for (const opening of pitFenceOpenings(track)) {
    if (opening.side !== side) continue;
    const along = loopDelta(s, opening.pitOpenStart, track.length);
    if (along >= 0 && along <= opening.pitOpenEnd - opening.pitOpenStart) return opening;
  }
  return null;
}

/** True when a world point stands inside a pit opening's drivable corridor. */
export function insidePitFenceOpening(track: TrackRuntime, x: number, y: number, z: number): boolean {
  const half = track.def.roadHalfWidth;
  for (const opening of pitFenceOpenings(track)) {
    if (Math.abs(x - opening.cx) > opening.reach || Math.abs(z - opening.cz) > opening.reach) continue;
    const corridor = opening.corridor;
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < corridor.length; i += 1) {
      const frame = corridor[i];
      const dx = x - frame.x;
      const dz = z - frame.z;
      const dist = dx * dx + dz * dz;
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    if (best <= 0 || best >= corridor.length - 1) continue;
    const frame = corridor[best];
    if (Math.abs(y - frame.y) > 2.4) continue;
    const dx = x - frame.x;
    const dz = z - frame.z;
    if (Math.abs(dx * frame.tx + dz * frame.tz) > CORRIDOR_STEP) continue;
    const lat = (dx * frame.nx + dz * frame.nz) * opening.side;
    const outer = USE_BLACKHOLE_PIT_TUNNEL
      ? half + pitForkShift(track) + pitOuterWiden(Math.max(0, loopDelta(frame.s, opening.mouthS, track.length)), track)
      : opening.outerLat;
    if (lat >= half - 0.3 && lat <= outer - 0.2) return true;
  }
  return false;
}

export function pitFenceBlocked(track: TrackRuntime, frame: Frame, side: number, lateral: number): boolean {
  if (pitFenceOpenings(track).length === 0) return false;
  if (pitFenceOpeningAt(track, frame.s, side)) return true;
  return insidePitFenceOpening(track, frame.x + frame.nx * side * lateral, frame.y, frame.z + frame.nz * side * lateral);
}

/** True when the fence segment from s0 forward to s1 overlaps an opening on that side. */
export function pitFenceCrosses(track: TrackRuntime, s0: number, s1: number, side: number): boolean {
  let span = loopDelta(s1, s0, track.length);
  if (span < 0) span += track.length;
  for (const opening of pitFenceOpenings(track)) {
    if (opening.side !== side) continue;
    const start = loopDelta(opening.pitOpenStart, s0, track.length);
    const end = start + (opening.pitOpenEnd - opening.pitOpenStart);
    if (start <= span && end >= 0) return true;
  }
  return false;
}

function cutFrame(track: TrackRuntime, kept: Frame, dropped: Frame, side: number): Frame | null {
  const opening = pitFenceOpeningAt(track, dropped.s, side);
  if (!opening) return null;
  const forward = loopDelta(dropped.s, kept.s, track.length) > 0;
  const edge = forward ? opening.pitOpenStart : opening.pitOpenEnd;
  const gap = Math.abs(loopDelta(edge, kept.s, track.length));
  if (gap < 0.05 || gap > Math.abs(loopDelta(dropped.s, kept.s, track.length)) + 0.01) return null;
  return frameAt(track, edge);
}

/** Splits a fence run so no segment overlaps a pit opening. */
export function cutPitFenceRun(track: TrackRuntime, frames: Frame[], side: number, lateral: number): Frame[][] {
  if (pitFenceOpenings(track).length === 0) return frames.length > 1 ? [frames] : [];
  const runs: Frame[][] = [];
  let current: Frame[] = [];
  const flush = (): void => {
    if (current.length > 1) runs.push(current);
    current = [];
  };
  let prevBlocked = false;
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    const blocked = pitFenceBlocked(track, frame, side, lateral);
    if (blocked) {
      if (current.length > 0) {
        const edge = cutFrame(track, current[current.length - 1], frame, side);
        if (edge) current.push(edge);
      }
      flush();
      prevBlocked = true;
      continue;
    }
    if (prevBlocked) {
      const edge = cutFrame(track, frame, frames[i - 1], side);
      if (edge) current.push(edge);
    } else if (current.length > 0) {
      const last = current[current.length - 1];
      if (pitFenceCrosses(track, last.s, frame.s, side)) {
        for (const opening of pitFenceOpenings(track)) {
          if (opening.side !== side) continue;
          const start = loopDelta(opening.pitOpenStart, last.s, track.length);
          const span = loopDelta(frame.s, last.s, track.length);
          if (start <= 0 || start >= span) continue;
          current.push(frameAt(track, opening.pitOpenStart));
          flush();
          current.push(frameAt(track, opening.pitOpenEnd));
          break;
        }
      }
    }
    current.push(frame);
    prevBlocked = false;
  }
  flush();
  return runs;
}

/** Along-distance where the outer pit-lane fence begins, past the open entrance. */
export function pitOuterFenceStart(track: TrackRuntime): number {
  return pitFenceOpenings(track).length > 0 ? PIT_DIVIDER_START_AHEAD : 0;
}
