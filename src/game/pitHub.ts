import { batchStaticMeshes } from "./staticBatch";
import { finishInstances, UNIT_BOX, writeInstance } from "./gpuResources";
import { textureAnisotropy } from "./thermal";
import * as THREE from "three";
import { applyEmissiveNoise, applyMetalGrain, createTunnelMaterial, VFX_NOISE_GLSL, vfxNoiseUniform } from "../utils/vfxNoise";
import {
  DECK_1F_Y,
  PIT_COUNT,
  PIT_DECK_CLEARANCE_Y,
  PIT_HUB_RADIUS,
  PIT_HUB_SAFE_GAP,
  PIT_HUB_SAFE_ORIGIN,
  PIT_MAX_SLOPE_DEG,
  PIT_ROAD_MAX_SEC,
  PIT_ROAD_TARGET_SEC,
  PIT_GATE_OPEN_WIDTH,
  COURSE_MIN_CLEAR,
  PIT_ROAD_WIDTH,
  ROAD_CLEAR_GAP,
  ROAD_SURFACE_LIFT,
  SHORTCUT_HALF_WIDTH,
  SIDE_FENCE_HEIGHT,
  USE_BLACKHOLE_PIT_TUNNEL,
  PIT_TUNNEL_SIDE,
  PIT_APPROACH_CLEAR_OFFSET,
  PIT_FORK_LEAD,
  PIT_FORK_PREVIEW_M,
  PIT_FORK_LANE_M,
  PIT_DIVIDER_START_AHEAD,
  PIT_APPROACH_WIDTH,
  PIT_MOUTH_EXTRA,
  PIT_APPROACH_GAP,
  PIT_TRIGGER_DEPTH,
  PIT_TRIGGER_INSIDE,
  PIT_TRIGGER_WIDTH_PAD,
  PIT_WALL_MARGIN,
  PIT_PORTAL_OPEN_M,
  PIT_SEPARATOR_HEIGHT,
  PIT_ARCH_INNER_HEIGHT,
  PIT_VIDEO_PATH,
  PIT_TUNNEL_PLAYBACK_RATE,
  PIT_TUNNEL_WHITEOUT_REAL_SEC,
  PIT_TUNNEL_DURATION_FALLBACK_SEC,
  PIT_TUNNEL_FALLBACK_MIN_SEC,
  PIT_TUNNEL_FALLBACK_PAD_SEC,
  PIT_TUNNEL_WHITEOUT_MIN_RATIO,
  PIT_ENTER_WHITEOUT_FADE_SEC,
  PIT_EXIT_WHITEOUT_FADE_SEC,
  PIT_EXIT_FLASH_SEC,
} from "../config/constants";
import { pitSlate, surfaceMaterial } from "./textures";
import { buildPitHubDecor, type PitHubDecor } from "./pitHubDecor";
import { guideAsphalt } from "../visuals/trackTextures";
import { positiveMod } from "./math";
import { gridFor } from "./sampleGrid";
import { frameAt, loopDelta, projectNear, type Frame, type PitId, type TrackRuntime } from "./tracks/trackData";
import { inIceLoopRail, nearIceLoopRail } from "./tracks/iceLoop";

export interface PitSpeedDecayTarget {
  speedDecayTimer: number;
  decaySteps: number;
  timeDecayMultiplier: number;
  tireSpeedMultiplier: number;
  tireTarget: number;
  tireFrom: number;
  tireBlend: number;
  tireDecayTimer: number;
  tireTime: number;
  speedDecayStarted: boolean;
  tireDecayStarted: boolean;
  tireHealth?: number;
  tireWearTimer?: number;
  tireWearPulse?: boolean;
  tireWearSteps?: number;
  prevTireWearSteps?: number;
  tireWearMultiplier?: number;
}

/** 피트 정비 완료 후 15초 타이어 마모 타이머와 순항 배율을 초기화한다. */
export function resetPitSpeedDecay(body: PitSpeedDecayTarget): void {
  body.speedDecayTimer = 0;
  body.decaySteps = 0;
  body.timeDecayMultiplier = 1;
  body.tireSpeedMultiplier = 1;
  body.tireTarget = 1;
  body.tireFrom = 1;
  body.tireBlend = 1;
  body.tireDecayTimer = 0;
  body.tireTime = 0;
  body.speedDecayStarted = false;
  body.tireDecayStarted = false;
  if (body.tireHealth !== undefined) body.tireHealth = 100;
  if (body.tireWearTimer !== undefined) body.tireWearTimer = 0;
  if (body.tireWearPulse !== undefined) body.tireWearPulse = false;
  if (body.tireWearSteps !== undefined) body.tireWearSteps = 0;
  if (body.prevTireWearSteps !== undefined) body.prevTireWearSteps = 0;
  if (body.tireWearMultiplier !== undefined) body.tireWearMultiplier = 1;
}

export interface PitHubBay {
  id: PitId;
  x: number;
  y: number;
  z: number;
  forwardX: number;
  forwardZ: number;
}

export interface PitHub {
  center: { x: number; y: number; z: number };
  radius: number;
  groundY: number;
  bays: PitHubBay[];
}

export interface PitRoadSample {
  s: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  nx: number;
  nz: number;
}

export interface PitRoadBoundary {
  s: number;
  halfWidth: number;
  hasLeftWall: boolean;
  hasRightWall: boolean;
  wallBaseY: number;
  wallTopY: number;
}

export interface PitLaneRoad {
  id: PitId;
  entryTrackT: number;
  exitTrackT: number;
  entrySide: "left" | "right";
  entryCurve: THREE.CatmullRomCurve3;
  exitCurve: THREE.CatmullRomCurve3;
  entryLength: number;
  exitLength: number;
  entrySamples: PitRoadSample[];
  exitSamples: PitRoadSample[];
  bayPos: { x: number; y: number; z: number };
  bayForward: { x: number; z: number };
  sampleEntry: (s: number) => PitRoadSample;
  sampleExit: (s: number) => PitRoadSample;
  approachSamples: PitRoadSample[];
  approachLength: number;
}

export interface PitHubBoundary {
  radius: number;
  openings: { angle: number; halfAngle: number }[];
}

export interface PitNetwork {
  hub: PitHub;
  lanes: PitLaneRoad[];
  pitRoadBoundaries: { entry: PitRoadBoundary[]; exit: PitRoadBoundary[] }[];
  pitHubBoundary: PitHubBoundary;
}

const ROAD_HALF = Math.max(PIT_ROAD_WIDTH * 0.5, COURSE_MIN_CLEAR * 0.5);
const GATE_METERS = PIT_GATE_OPEN_WIDTH * 0.5;
const EXIT_GAP_METERS = 20;
const DESERT_EXIT_GAP_METERS = 24;
const SAMPLE_STEP = 2.2;
const PIT_PORTAL_DEPTH = 14;
/** Vertical band in which another track section would see a pit lane or portal hanging over it. */
const PIT_CORRIDOR_CLEAR_Y = 14;
const BRANCH_WINDOWS: { id: PitId; t0: number; t1: number; exitLimit: number }[] = [
  { id: 1, t0: 0.125, t1: 0.245, exitLimit: 0.265 },
  { id: 2, t0: 0.305, t1: 0.475, exitLimit: 0.495 },
  { id: 3, t0: 0.525, t1: 0.745, exitLimit: 0.765 },
  { id: 4, t0: 0.785, t1: 0.942, exitLimit: 0.962 },
];

function horizTangent(tx: number, tz: number): { tx: number; tz: number } {
  const len = Math.hypot(tx, tz) || 1;
  return { tx: tx / len, tz: tz / len };
}

function angleDeltaDeg(ax: number, az: number, bx: number, bz: number): number {
  const a = horizTangent(ax, az);
  const b = horizTangent(bx, bz);
  const dot = Math.max(-1, Math.min(1, a.tx * b.tx + a.tz * b.tz));
  return (Math.acos(dot) * 180) / Math.PI;
}

function roadClearance(track: TrackRuntime, x: number, z: number): number {
  const half = track.def.roadHalfWidth;
  const nearest = gridFor(track.samples).nearest(x, z);
  let best = nearest ? nearest.dist - half : Infinity;
  if (track.shortcut) {
    for (const frame of track.shortcut.samples) {
      best = Math.min(best, Math.hypot(frame.x - x, frame.z - z) - SHORTCUT_HALF_WIDTH);
    }
  }
  return best;
}

function nearestMain(track: TrackRuntime, x: number, z: number, ignoreS?: number, ignoreWindow = 0): { frame: Frame; dist: number } {
  const found = gridFor(track.samples).nearest(x, z, ignoreS === undefined
    ? undefined
    : (frame) => Math.abs(loopDelta(frame.s, ignoreS, track.length)) < ignoreWindow);
  if (found) return { frame: found.sample, dist: found.dist };
  return { frame: track.samples[0], dist: Infinity };
}

function turnDeg(track: TrackRuntime, t: number): number {
  const s = t * track.length;
  const a = frameAt(track, s - 16);
  const b = frameAt(track, s + 16);
  return angleDeltaDeg(a.tx, a.tz, b.tx, b.tz);
}

function unsafeBranch(track: TrackRuntime, t: number): boolean {
  const s = t * track.length;
  const frame = frameAt(track, s);
  const slope = (Math.atan(Math.abs(frame.ty)) * 180) / Math.PI;
  if (slope > 9.2) return true;
  const mouthS = s - (PIT_FORK_PREVIEW_M + PIT_FORK_LANE_M);
  const mouthFrame = frameAt(track, mouthS);
  const mouthSlope = (Math.atan(Math.abs(mouthFrame.ty)) * 180) / Math.PI;
  if (mouthSlope > 9.5) return true;
  if (Math.abs(frame.y - mouthFrame.y) > 3.2) return true;
  if (track.tunnel && t >= track.tunnel.t0 - 0.03 && t <= track.tunnel.t1 + 0.03) return true;
  const mouthT = positiveMod(mouthS, track.length) / track.length;
  if (track.tunnel && mouthT >= track.tunnel.t0 - 0.02 && mouthT <= track.tunnel.t1 + 0.02) return true;
  if (track.crossings.some((mark) => Math.abs(loopDelta(s, mark.s, track.length)) < 42 || Math.abs(loopDelta(mouthS, mark.s, track.length)) < 32)) return true;
  if (track.shortcut && s >= track.shortcut.s0 - 28 && s <= track.shortcut.s1 + 28) return true;
  return false;
}

function trackBounds(track: TrackRuntime): { minX: number; maxX: number; minZ: number; maxZ: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const absorb = (x: number, z: number): void => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  };
  for (const frame of track.samples) absorb(frame.x, frame.z);
  if (track.shortcut) {
    for (const frame of track.shortcut.samples) absorb(frame.x, frame.z);
  }
  return { minX, maxX, minZ, maxZ };
}

/** 피트 허브 원점 기준 로컬 XZ를 월드 좌표로 옮긴다. */
export function pitLocalToWorld(hub: PitHub, localX: number, localZ: number): { x: number; z: number } {
  return { x: hub.center.x + localX, z: hub.center.z + localZ };
}

/** 월드 XZ를 피트 허브 원점 기준 로컬 좌표로 되돌린다. */
export function pitWorldToLocal(hub: PitHub, x: number, z: number): { x: number; z: number } {
  return { x: x - hub.center.x, z: z - hub.center.z };
}

export function chooseHubCenter(track: TrackRuntime): { x: number; y: number; z: number; clearance: number } {
  const bounds = trackBounds(track);
  const gap = PIT_HUB_SAFE_GAP + PIT_HUB_RADIUS;
  const x = Math.max(PIT_HUB_SAFE_ORIGIN, bounds.maxX + gap);
  const z = Math.max(PIT_HUB_SAFE_ORIGIN, bounds.maxZ + gap);
  return { x, y: DECK_1F_Y, z, clearance: roadClearance(track, x, z) };
}

function approachMaxTurnDeg(track: TrackRuntime, entryT: number): number {
  const total = PIT_FORK_PREVIEW_M + PIT_FORK_LANE_M;
  const entryS = entryT * track.length;
  const mouthS = entryS - total;
  const entryF = frameAt(track, entryS);
  const mouthF = frameAt(track, mouthS);
  const midF = frameAt(track, entryS - total * 0.5);
  let worst = Math.max(
    angleDeltaDeg(mouthF.tx, mouthF.tz, entryF.tx, entryF.tz) * 0.75,
    angleDeltaDeg(mouthF.tx, mouthF.tz, midF.tx, midF.tz),
    angleDeltaDeg(midF.tx, midF.tz, entryF.tx, entryF.tz),
  );
  if (Math.abs(entryF.y - mouthF.y) > 2.6) worst += Math.abs(entryF.y - mouthF.y) * 5;
  for (const frac of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    const sampleT = positiveMod(entryT - (total * (1 - frac)) / track.length, 1);
    worst = Math.max(worst, turnDeg(track, sampleT));
  }
  return worst;
}

function approachStepRatios(track: TrackRuntime, entryT: number): { divMin: number; ctrMin: number } {
  const side = PIT_TUNNEL_SIDE === "left" ? 1 : -1;
  const entryS = entryT * track.length;
  const divLat = side * (track.def.roadHalfWidth + PIT_APPROACH_GAP * 0.5);
  const ctrLat = side * (track.def.roadHalfWidth + PIT_APPROACH_GAP + pitApproachWidthOf(track) * 0.5 + PIT_APPROACH_CLEAR_OFFSET);
  const step = 4;
  let divMin = Infinity;
  let ctrMin = Infinity;
  let prevDivX = 0;
  let prevDivZ = 0;
  let prevCtrX = 0;
  let prevCtrZ = 0;
  let hasPrev = false;
  for (let d = -PIT_FORK_LANE_M; d <= 4; d += step) {
    const f = frameAt(track, entryS + d);
    const dx = f.x + f.nx * divLat;
    const dz = f.z + f.nz * divLat;
    const cx = f.x + f.nx * ctrLat;
    const cz = f.z + f.nz * ctrLat;
    if (hasPrev) {
      divMin = Math.min(divMin, ((dx - prevDivX) * f.tx + (dz - prevDivZ) * f.tz) / step);
      ctrMin = Math.min(ctrMin, ((cx - prevCtrX) * f.tx + (cz - prevCtrZ) * f.tz) / step);
    }
    prevDivX = dx;
    prevDivZ = dz;
    prevCtrX = cx;
    prevCtrZ = cz;
    hasPrev = true;
  }
  return { divMin, ctrMin };
}

function approachLocalTurnDeg(track: TrackRuntime, entryT: number): number {
  const total = PIT_FORK_PREVIEW_M + PIT_FORK_LANE_M;
  let worst = 0;
  for (const frac of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    const sampleT = positiveMod(entryT - (total * (1 - frac)) / track.length, 1);
    worst = Math.max(worst, turnDeg(track, sampleT));
  }
  return worst;
}

function desertBranchSafe(track: TrackRuntime, t: number, maxTurnDeg = 5.5): boolean {
  const entryS = t * track.length;
  const mouthS = entryS - (PIT_FORK_PREVIEW_M + PIT_FORK_LANE_M);
  if (mouthS < 166) return false;
  const exitS = entryS + DESERT_EXIT_GAP_METERS;
  if (exitS + 48 >= track.length - 40) return false;
  const baseFrame = frameAt(track, entryS);
  for (let s = mouthS - 8; s <= exitS + 46; s += 6) {
    const f = frameAt(track, s);
    if (Math.abs(f.y) > 0.35) return false;
    const slope = (Math.atan(Math.abs(f.ty)) * 180) / Math.PI;
    if (slope > 1.8) return false;
    if (turnDeg(track, positiveMod(s, track.length) / track.length) > maxTurnDeg) return false;
    if (angleDeltaDeg(baseFrame.tx, baseFrame.tz, f.tx, f.tz) > maxTurnDeg) return false;
  }
  const exitFrame = frameAt(track, exitS);
  const half = track.def.roadHalfWidth;
  for (const other of track.samples) {
    const gapEntry = Math.abs(loopDelta(other.s, baseFrame.s, track.length));
    const gapExit = Math.abs(loopDelta(other.s, exitFrame.s, track.length));
    if (gapEntry >= 48 && Math.hypot(other.x - baseFrame.x, other.z - baseFrame.z) < half * 2 + 12) return false;
    if (gapExit >= 48 && Math.hypot(other.x - exitFrame.x, other.z - exitFrame.z) < half * 2 + 12) return false;
  }
  return !unsafeBranch(track, t) && !unsafeBranch(track, exitS / track.length);
}

function chooseDesertBranchT(track: TrackRuntime, _hubX: number, _hubZ: number): number {
  const preferredS = 252;
  let bestT = Math.min(0.14, preferredS / Math.max(1, track.length));
  let bestScore = Infinity;
  for (const allowTurn of [5.5, 9.5]) {
    for (let t = 0.095; t <= 0.9; t += 0.001) {
      if (!desertBranchSafe(track, t, allowTurn)) continue;
      const entryS = t * track.length;
      const exitS = entryS + DESERT_EXIT_GAP_METERS;
      const frame = frameAt(track, entryS);
      const exitFrame = frameAt(track, exitS);
      const aheadFrame = frameAt(track, exitS + 28);
      const exitTurn = Math.max(
        turnDeg(track, exitS / track.length),
        angleDeltaDeg(exitFrame.tx, exitFrame.tz, aheadFrame.tx, aheadFrame.tz),
      );
      const score =
        turnDeg(track, t) * 3.0 +
        exitTurn * 4.5 +
        (Math.abs(frame.y) + Math.abs(exitFrame.y)) * 10 +
        Math.abs(entryS - preferredS) * 0.04;
      if (score < bestScore) {
        bestScore = score;
        bestT = t;
      }
    }
    if (Number.isFinite(bestScore)) break;
  }
  return bestT;
}

function chooseBranchT(
  track: TrackRuntime,
  hubX: number,
  hubZ: number,
  window: { id: PitId; t0: number; t1: number; exitLimit: number },
  chosen: number[] = [],
  nativeOnly = false,
): number | null {
  const minSafeGap = Math.max(0.076, (PIT_FORK_PREVIEW_M + PIT_FORK_LANE_M + 18) / track.length);
  const spaced = (t: number, minGap = minSafeGap): boolean =>
    chosen.every((other) => Math.min(Math.abs(t - other), 1 - Math.abs(t - other)) >= minGap);
  let bestT = (window.t0 + window.t1) * 0.5;
  let bestScore = Infinity;
  const search = (t0: number, t1: number, exitMax: number, maxLocalTurn: number, minGap = minSafeGap, minCtr = 0.35): void => {
    for (let t = t0; t <= t1; t += 0.002) {
      if (t < 0.125 || t > 0.948 || !spaced(t, minGap)) continue;
      const mouthS = t * track.length - (PIT_FORK_PREVIEW_M + PIT_FORK_LANE_M);
      if (mouthS < 48) continue;
      const exitT = t + EXIT_GAP_METERS / track.length;
      if (exitT > exitMax) continue;
      if (unsafeBranch(track, t) || unsafeBranch(track, exitT)) continue;
      const ratios = approachStepRatios(track, t);
      if (ratios.divMin < Math.max(0.34, minCtr) || ratios.ctrMin < minCtr) continue;
      const localTurn = approachLocalTurnDeg(track, t);
      if (localTurn > maxLocalTurn || turnDeg(track, exitT) > maxLocalTurn) continue;
      const spanTurn = approachMaxTurnDeg(track, t);
      const frame = frameAt(track, t * track.length);
      const pinchPenalty = Math.max(0, 0.9 - ratios.ctrMin) * 55;
      const score = localTurn * 2.2 + spanTurn * 0.65 + turnDeg(track, exitT) * 1.0 + pinchPenalty + Math.hypot(frame.x - hubX, frame.z - hubZ) * 0.008;
      if (score < bestScore) {
        bestScore = score;
        bestT = t;
      }
    }
  };
  search(window.t0, window.t1, window.exitLimit, 24, minSafeGap + 0.015, 0.42);
  if (!Number.isFinite(bestScore)) {
    search(window.t0, window.t1, window.exitLimit, 64, minSafeGap, 0.2);
  }
  if (nativeOnly) {
    return Number.isFinite(bestScore) ? bestT : null;
  }
  if (!Number.isFinite(bestScore)) {
    search(0.125, 0.948, 0.968, 68, minSafeGap, 0.18);
  }
  if (!Number.isFinite(bestScore)) {
    search(0.125, 0.948, 0.968, 120, 0.078, 0.12);
  }
  return bestT;
}

interface CorridorScore {
  overlap: number;
  pinch: number;
  turn: number;
  rise: number;
}

function scoreCorridor(track: TrackRuntime, t: number, entrySide: "left" | "right" = PIT_TUNNEL_SIDE): CorridorScore {
  const side = entrySide === "left" ? 1 : -1;
  const half = track.def.roadHalfWidth;
  const shift = pitForkShift(track);
  const total = PIT_FORK_PREVIEW_M + PIT_FORK_LANE_M;
  const mouthS = t * track.length - total;
  const mouth = frameAt(track, mouthS);
  const grid = gridFor(track.samples);
  let overlap = 0;
  let pinch = Infinity;
  let turn = 0;
  let rise = 0;
  let prevX = 0;
  let prevZ = 0;
  let prevF: Frame | null = null;
  const entryS = t * track.length;
  const intrudes = (px: number, py: number, pz: number): boolean => {
    for (const other of grid.nearby(px, pz, half + 2)) {
      const rel = loopDelta(other.s, entryS, track.length);
      if (rel > -total - 30 && rel < 50) continue;
      if (Math.abs(other.y - py) >= PIT_CORRIDOR_CLEAR_Y) continue;
      if (Math.hypot(other.x - px, other.z - pz) < half + 1.5) return true;
    }
    return false;
  };
  for (let along = 0; along <= total + 14; along += 4) {
    const f = frameAt(track, mouthS + along);
    const outer = half + shift + pitOuterWiden(Math.min(along, total), track);
    const x = f.x + f.nx * side * outer;
    const z = f.z + f.nz * side * outer;
    if (prevF) {
      pinch = Math.min(pinch, ((x - prevX) * f.tx + (z - prevZ) * f.tz) / 4);
      turn += angleDeltaDeg(prevF.tx, prevF.tz, f.tx, f.tz);
    }
    prevX = x;
    prevZ = z;
    prevF = f;
    rise = Math.max(rise, Math.abs(f.y - mouth.y));
    if (along > total) continue;
    for (let lat = half + 2; lat < outer + 1; lat += 5) {
      if (intrudes(f.x + f.nx * side * lat, f.y, f.z + f.nz * side * lat)) overlap += 1;
    }
    if (intrudes(f.x + f.nx * side * (outer + 1), f.y, f.z + f.nz * side * (outer + 1))) overlap += 1;
  }
  // The portal box runs straight ahead of the lane end.
  const end = frameAt(track, entryS);
  const fwd = horizTangent(end.tx, end.tz);
  const outerEnd = half + shift + pitOuterWiden(total, track);
  for (let ahead = 2; ahead <= PIT_PORTAL_DEPTH + 1; ahead += 3) {
    for (let lat = half + 2; lat < outerEnd + 1; lat += 5) {
      if (intrudes(end.x + end.nx * side * lat + fwd.tx * ahead, end.y, end.z + end.nz * side * lat + fwd.tz * ahead)) overlap += 1;
    }
    if (intrudes(end.x + end.nx * side * (outerEnd + 1) + fwd.tx * ahead, end.y, end.z + end.nz * side * (outerEnd + 1) + fwd.tz * ahead)) overlap += 1;
  }
  return { overlap, pinch, turn, rise };
}

function corridorCost(score: CorridorScore): number {
  return score.overlap * 40 + Math.max(0, 0.6 - score.pinch) * 30 + score.turn * 0.8 + score.rise * 12;
}

function chooseWindowBranchT(track: TrackRuntime, t0: number, t1: number, chosen: number[], minGap: number, entrySide: "left" | "right" = PIT_TUNNEL_SIDE): number {
  const total = PIT_FORK_PREVIEW_M + PIT_FORK_LANE_M;
  const exitGap = track.def.id === "forest" ? DESERT_EXIT_GAP_METERS : EXIT_GAP_METERS;
  let bestT = (t0 + t1) * 0.5;
  let bestScore = Infinity;
  for (let t = t0; t <= t1 + 1e-6; t += 0.002) {
    const entryS = t * track.length;
    const mouthS = entryS - total;
    if (mouthS < 48 || entryS + exitGap + 10 > track.length) continue;
    if (chosen.some((other) => Math.abs(loopDelta(entryS, other * track.length, track.length)) < minGap)) continue;
    if (track.def.id === "ice" && (nearIceLoopRail(track, mouthS, 20) || nearIceLoopRail(track, entryS, 20))) continue;
    if (track.def.id !== "ice" && track.tunnel) {
      const mouthT = mouthS / track.length;
      if (t >= track.tunnel.t0 - 0.01 && mouthT <= track.tunnel.t1 + 0.01) continue;
    }
    if (track.shortcut && track.def.id !== "ice" && mouthS <= track.shortcut.s1 && entryS >= track.shortcut.s0 - 10) continue;
    if (track.crossings.some((mark) => mark.kind !== "over" && loopDelta(mark.s, mouthS, track.length) > -10 && loopDelta(mark.s, mouthS, track.length) < total + 14)) continue;
    const score = corridorCost(scoreCorridor(track, t, entrySide));
    if (score < bestScore) {
      bestScore = score;
      bestT = t;
    }
  }
  return bestT;
}

let pitPortalSpent = false;

export function setPitPortalSpent(spent: boolean): void {
  pitPortalSpent = spent;
}

function portalShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDim: { value: 0 },
      uVfxNoise: vfxNoiseUniform(),
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      uniform float uTime;
      uniform float uDim;
      varying vec2 vUv;
      ${VFX_NOISE_GLSL}
      void main() {
        vec2 p = vUv - 0.5;
        float r = length(p) * 2.0;
        float a = atan(p.y, p.x);
        float warpA = a + r * 2.2 - uTime * 0.9;
        float warpN = vfxFbm2(vec2(cos(warpA), sin(warpA)) * 1.4 + vec2(r * 3.0 + uTime * 0.6, 0.0));
        float swirl = sin(a * 6.0 - uTime * 3.4 + r * 11.0 + warpN * 2.4) * (0.55 + warpN * 0.7);
        vec3 deep = vec3(0.231, 0.027, 0.392);
        vec3 royal = vec3(0.494, 0.133, 0.808);
        vec3 electric = vec3(0.659, 0.333, 0.969);
        vec3 rim = vec3(0.910, 0.475, 0.976);
        vec3 col = mix(deep, royal, smoothstep(0.0, 0.42, r));
        col = mix(col, electric, 0.45 + 0.55 * swirl);
        col = mix(col, rim, smoothstep(0.74, 1.0, r));
        float pulse = 0.84 + 0.16 * sin(uTime * 2.2);
        float alpha = smoothstep(1.02, 0.82, r) * pulse;
        vec3 slate = vec3(0.16, 0.22, 0.34);
        col = mix(col, slate, uDim);
        gl_FragColor = vec4(col, alpha * (1.0 - 0.42 * uDim));
      }
    `,
  });
}

function curveFrom(points: THREE.Vector3[]): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(points, false, "centripetal");
}

function sampleCurve(curve: THREE.CatmullRomCurve3, length: number): PitRoadSample[] {
  const count = Math.max(10, Math.ceil(length / SAMPLE_STEP));
  const samples: PitRoadSample[] = [];
  for (let i = 0; i <= count; i += 1) {
    const u = i / count;
    const point = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u);
    const horiz = horizTangent(tangent.x, tangent.z);
    samples.push({
      s: u * length,
      x: point.x,
      y: point.y,
      z: point.z,
      tx: horiz.tx,
      ty: tangent.y,
      tz: horiz.tz,
      nx: horiz.tz,
      nz: -horiz.tx,
    });
  }
  return samples;
}

function sampleAt(samples: PitRoadSample[], s: number): PitRoadSample {
  const length = samples[samples.length - 1]?.s ?? 0;
  const clamped = Math.max(0, Math.min(length, s));
  let best = samples[0];
  for (const sample of samples) {
    if (Math.abs(sample.s - clamped) < Math.abs(best.s - clamped)) best = sample;
  }
  return best;
}

function segmentClearance(track: TrackRuntime, ax: number, az: number, bx: number, bz: number, ignoreS: number): number {
  let best = Infinity;
  for (let i = 0; i <= 10; i += 1) {
    const u = i / 10;
    const x = ax + (bx - ax) * u;
    const z = az + (bz - az) * u;
    best = Math.min(best, nearestMain(track, x, z, ignoreS, 26).dist - track.def.roadHalfWidth);
    if (track.shortcut) {
      for (const frame of track.shortcut.samples) {
        best = Math.min(best, Math.hypot(frame.x - x, frame.z - z) - SHORTCUT_HALF_WIDTH);
      }
    }
  }
  return best;
}

function bowPoint(track: TrackRuntime, ax: number, az: number, bx: number, bz: number, ignoreS: number, side: number): { x: number; z: number } {
  const mx = (ax + bx) * 0.5;
  const mz = (az + bz) * 0.5;
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const px = (-dz / len) * side;
  const pz = (dx / len) * side;
  let best = { x: mx, z: mz };
  let bestScore = -Infinity;
  for (const offset of [0, 8, 16, 26, 38, 52]) {
    const x = mx + px * offset;
    const z = mz + pz * offset;
    const score = Math.min(segmentClearance(track, ax, az, x, z, ignoreS), segmentClearance(track, x, z, bx, bz, ignoreS));
    if (score > bestScore + 1e-6 || (Math.abs(score - bestScore) <= 1e-6 && offset < Math.hypot(best.x - mx, best.z - mz))) {
      bestScore = score;
      best = { x, z };
    }
  }
  return best;
}

function applyHeightProfile(track: TrackRuntime, samples: PitRoadSample[], y0: number, y1: number, ignoreS: number, ignoreS2: number): void {
  const length = samples[samples.length - 1]?.s || 1;
  for (const sample of samples) {
    const u = sample.s / length;
    const smooth = u * u * (3 - 2 * u);
    sample.y = y0 + (y1 - y0) * smooth;
  }
  for (let pass = 0; pass < 6; pass += 1) {
    for (const sample of samples) {
      if (sample.s < 16 || sample.s > length - 16) continue;
      const near = nearestMain(track, sample.x, sample.z);
      if (track.def.id === "ice" && inIceLoopRail(track, near.frame.s)) continue;
      if (Math.abs(loopDelta(near.frame.s, ignoreS, track.length)) < 70 || Math.abs(loopDelta(near.frame.s, ignoreS2, track.length)) < 70) continue;
      const gap = track.def.roadHalfWidth + ROAD_HALF + 0.8;
      if (near.dist > gap) continue;
      if (Math.abs(sample.y - near.frame.y) >= PIT_DECK_CLEARANCE_Y) continue;
      const up = near.frame.y + PIT_DECK_CLEARANCE_Y;
      const down = near.frame.y - PIT_DECK_CLEARANCE_Y;
      sample.y = Math.abs(up - sample.y) <= Math.abs(sample.y - down) ? up : down;
    }
    for (let i = 1; i < samples.length - 1; i += 1) {
      samples[i].y = (samples[i - 1].y + samples[i].y * 2 + samples[i + 1].y) / 4;
    }
    samples[0].y = y0;
    samples[samples.length - 1].y = y1;
  }
  const maxTan = Math.tan((PIT_MAX_SLOPE_DEG * Math.PI) / 180);
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 1; i < samples.length; i += 1) {
      const prev = samples[i - 1];
      const sample = samples[i];
      const run = Math.hypot(sample.x - prev.x, sample.z - prev.z) || 0.001;
      const maxRise = maxTan * run;
      sample.y = Math.max(prev.y - maxRise, Math.min(prev.y + maxRise, sample.y));
    }
    samples[samples.length - 1].y = y1;
    for (let i = samples.length - 2; i >= 0; i -= 1) {
      const next = samples[i + 1];
      const sample = samples[i];
      const run = Math.hypot(next.x - sample.x, next.z - sample.z) || 0.001;
      const maxRise = maxTan * run;
      sample.y = Math.max(next.y - maxRise, Math.min(next.y + maxRise, sample.y));
    }
    samples[0].y = y0;
  }
  for (let i = 1; i < samples.length; i += 1) {
    const prev = samples[i - 1];
    const sample = samples[i];
    const run = Math.hypot(sample.x - prev.x, sample.z - prev.z) || 0.001;
    sample.ty = (sample.y - prev.y) / run;
  }
}

function rebuildCurve(samples: PitRoadSample[]): THREE.CatmullRomCurve3 {
  const points = samples.filter((_, index) => index % 2 === 0 || index === samples.length - 1).map((sample) => new THREE.Vector3(sample.x, sample.y, sample.z));
  return curveFrom(points);
}

function maxSlopeDeg(samples: PitRoadSample[]): number {
  let worst = 0;
  for (let i = 1; i < samples.length; i += 1) {
    const a = samples[i - 1];
    const b = samples[i];
    const run = Math.hypot(b.x - a.x, b.z - a.z) || 0.001;
    worst = Math.max(worst, (Math.atan(Math.abs(b.y - a.y) / run) * 180) / Math.PI);
  }
  return worst;
}

function finishCurve(
  track: TrackRuntime,
  points: THREE.Vector3[],
  y0: number,
  y1: number,
  ignoreS: number,
  ignoreS2: number,
): { curve: THREE.CatmullRomCurve3; samples: PitRoadSample[]; length: number } {
  let curve = curveFrom(points);
  let length = curve.getLength();
  let samples = sampleCurve(curve, length);
  applyHeightProfile(track, samples, y0, y1, ignoreS, ignoreS2);
  curve = rebuildCurve(samples);
  length = curve.getLength();
  samples = sampleCurve(curve, length);
  applyHeightProfile(track, samples, y0, y1, ignoreS, ignoreS2);
  return { curve, samples, length };
}

function hubLocalPoint(hub: PitHub, bay: PitHubBay, radial: number, lateral = 0): THREE.Vector3 {
  const sideX = bay.forwardZ;
  const sideZ = -bay.forwardX;
  const world = pitLocalToWorld(
    hub,
    bay.forwardX * radial + sideX * lateral,
    bay.forwardZ * radial + sideZ * lateral,
  );
  return new THREE.Vector3(world.x, hub.groundY, world.z);
}

function makeIsolatedLane(track: TrackRuntime, hub: PitHub, pitIndex: number, entryT: number): PitLaneRoad {
  const pit = track.pits[pitIndex];
  const exitGap = track.def.id === "forest" ? DESERT_EXIT_GAP_METERS : EXIT_GAP_METERS;
  const exitS = positiveMod(entryT * track.length + exitGap, track.length);
  const exitT = exitS / track.length;
  if ((track.def.id === "forest" || track.def.id === "ice") && pit) {
    const entryS = entryT * track.length;
    pit.centerT = entryT;
    pit.boxS = entryS;
    pit.splitS = positiveMod(entryS - (PIT_FORK_PREVIEW_M + PIT_FORK_LANE_M), track.length);
    pit.mergeS = exitS;
    pit.t0 = pit.splitS / track.length;
    pit.t1 = pit.mergeS / track.length;
  }
  const bay = hub.bays[pitIndex];
  const bayRadial = hub.radius * 0.46;
  const entryPoints = [
    hubLocalPoint(hub, bay, hub.radius + 10, 3.6),
    hubLocalPoint(hub, bay, hub.radius + 4, 3.6),
    hubLocalPoint(hub, bay, hub.radius, 3.6),
    hubLocalPoint(hub, bay, bayRadial + 4, 1.2),
    hubLocalPoint(hub, bay, bayRadial),
  ];
  const exitPoints = [
    hubLocalPoint(hub, bay, bayRadial),
    hubLocalPoint(hub, bay, bayRadial + 4, -1.2),
    hubLocalPoint(hub, bay, hub.radius, -3.6),
    hubLocalPoint(hub, bay, hub.radius + 4, -3.6),
    hubLocalPoint(hub, bay, hub.radius + 10, -3.6),
  ];
  const entryCurve = curveFrom(entryPoints);
  const exitCurve = curveFrom(exitPoints);
  const entryLength = entryCurve.getLength();
  const exitLength = exitCurve.getLength();
  const entrySamples = sampleCurve(entryCurve, entryLength);
  const exitSamples = sampleCurve(exitCurve, exitLength);
  return {
    id: pit.id,
    entryTrackT: entryT,
    exitTrackT: exitT,
    entrySide: PIT_TUNNEL_SIDE,
    entryCurve,
    exitCurve,
    entryLength,
    exitLength,
    entrySamples,
    exitSamples,
    bayPos: { x: bay.x, y: bay.y, z: bay.z },
    bayForward: { x: bay.forwardX, z: bay.forwardZ },
    sampleEntry: (s: number) => sampleAt(entrySamples, s),
    sampleExit: (s: number) => sampleAt(exitSamples, s),
    approachSamples: [],
    approachLength: PIT_FORK_PREVIEW_M + PIT_FORK_LEAD,
  };
}

function makeLane(track: TrackRuntime, hub: PitHub, pitIndex: number, entryT: number): PitLaneRoad {
  if (USE_BLACKHOLE_PIT_TUNNEL) return makeIsolatedLane(track, hub, pitIndex, entryT);
  const pit = track.pits[pitIndex];
  const exitS = positiveMod(entryT * track.length + EXIT_GAP_METERS, track.length);
  const exitT = exitS / track.length;
  const entryFrame = frameAt(track, entryT * track.length);
  const exitFrame = frameAt(track, exitS);
  const side = PIT_TUNNEL_SIDE === "left" ? 1 : -1;
  const entrySide: "left" | "right" = PIT_TUNNEL_SIDE;
  const bay = hub.bays[pitIndex];
  const inwardX = -bay.forwardX;
  const inwardZ = -bay.forwardZ;
  const sideX = bay.forwardZ;
  const sideZ = -bay.forwardX;
  const gateLat = side * (track.def.roadHalfWidth + 0.4);
  const entryGate = new THREE.Vector3(entryFrame.x + entryFrame.nx * gateLat, entryFrame.y, entryFrame.z + entryFrame.nz * gateLat);
  const exitGate = new THREE.Vector3(exitFrame.x + exitFrame.nx * gateLat, exitFrame.y, exitFrame.z + exitFrame.nz * gateLat);
  const rimEntry = new THREE.Vector3(
    hub.center.x + bay.forwardX * hub.radius + sideX * 3.6,
    hub.groundY,
    hub.center.z + bay.forwardZ * hub.radius + sideZ * 3.6,
  );
  const rimExit = new THREE.Vector3(
    hub.center.x + bay.forwardX * hub.radius - sideX * 3.6,
    hub.groundY,
    hub.center.z + bay.forwardZ * hub.radius - sideZ * 3.6,
  );
  const peel = side * (track.def.roadHalfWidth + ROAD_HALF + ROAD_CLEAR_GAP);
  const entryPeel = entryGate.clone().add(new THREE.Vector3(entryFrame.tx, 0, entryFrame.tz).multiplyScalar(18)).add(new THREE.Vector3(entryFrame.nx * peel, 0, entryFrame.nz * peel));
  const exitPeel = exitGate.clone().add(new THREE.Vector3(-exitFrame.tx, 0, -exitFrame.tz).multiplyScalar(18)).add(new THREE.Vector3(exitFrame.nx * peel, 0, exitFrame.nz * peel));
  const entryHold = entryGate.clone().add(new THREE.Vector3(entryFrame.tx, 0, entryFrame.tz).multiplyScalar(10)).add(new THREE.Vector3(entryFrame.nx * side * 8, 0, entryFrame.nz * side * 8));
  const exitHold = exitGate.clone().add(new THREE.Vector3(-exitFrame.tx, 0, -exitFrame.tz).multiplyScalar(10)).add(new THREE.Vector3(exitFrame.nx * side * 8, 0, exitFrame.nz * side * 8));
  const entryBow = bowPoint(track, entryPeel.x, entryPeel.z, rimEntry.x, rimEntry.z, entryFrame.s, side);
  const exitBow = bowPoint(track, rimExit.x, rimExit.z, exitPeel.x, exitPeel.z, exitFrame.s, -side);
  const entryPoints = [
    entryGate,
    entryGate.clone().add(new THREE.Vector3(entryFrame.tx, 0, entryFrame.tz).multiplyScalar(7)),
    entryGate.clone().add(new THREE.Vector3(entryFrame.tx, 0, entryFrame.tz).multiplyScalar(14)),
    entryHold,
    entryPeel,
    new THREE.Vector3(entryBow.x, (entryFrame.y + hub.groundY) * 0.5, entryBow.z),
    rimEntry.clone().add(new THREE.Vector3(bay.forwardX, 0, bay.forwardZ).multiplyScalar(16)),
    rimEntry.clone().add(new THREE.Vector3(bay.forwardX, 0, bay.forwardZ).multiplyScalar(8)),
    rimEntry,
    rimEntry.clone().add(new THREE.Vector3(inwardX, 0, inwardZ).multiplyScalar(6)),
  ];
  const exitPoints = [
    rimExit,
    rimExit.clone().add(new THREE.Vector3(bay.forwardX, 0, bay.forwardZ).multiplyScalar(8)),
    rimExit.clone().add(new THREE.Vector3(bay.forwardX, 0, bay.forwardZ).multiplyScalar(16)),
    new THREE.Vector3(exitBow.x, (hub.groundY + exitFrame.y) * 0.5, exitBow.z),
    exitPeel,
    exitHold,
    exitGate.clone().add(new THREE.Vector3(-exitFrame.tx, 0, -exitFrame.tz).multiplyScalar(14)),
    exitGate.clone().add(new THREE.Vector3(-exitFrame.tx, 0, -exitFrame.tz).multiplyScalar(7)),
    exitGate,
  ];
  const entry = finishCurve(track, entryPoints, entryFrame.y, hub.groundY, entryFrame.s, exitFrame.s);
  const exit = finishCurve(track, exitPoints, hub.groundY, exitFrame.y, exitFrame.s, entryFrame.s);
  return {
    id: pit.id,
    entryTrackT: entryT,
    exitTrackT: exitT,
    entrySide,
    entryCurve: entry.curve,
    exitCurve: exit.curve,
    entryLength: entry.length,
    exitLength: exit.length,
    entrySamples: entry.samples,
    exitSamples: exit.samples,
    bayPos: { x: bay.x, y: bay.y, z: bay.z },
    bayForward: { x: bay.forwardX, z: bay.forwardZ },
    sampleEntry: (s: number) => sampleAt(entry.samples, s),
    sampleExit: (s: number) => sampleAt(exit.samples, s),
    approachSamples: [],
    approachLength: PIT_FORK_PREVIEW_M + PIT_FORK_LEAD,
  };
}

function chooseApproachLength(_track: TrackRuntime, _lane: PitLaneRoad): number {
  return PIT_FORK_PREVIEW_M + PIT_FORK_LANE_M;
}

export function pitForkShift(track: TrackRuntime): number {
  if (track.def.id === "ice") return 3.6;
  if (track.def.id === "forest") return 1.35;
  return 0;
}

export function pitApproachWidthOf(track: TrackRuntime): number {
  return PIT_APPROACH_WIDTH + PIT_MOUTH_EXTRA + (track.def.id === "ice" ? 5.2 : 0);
}

export function pitOuterWiden(along: number, track?: TrackRuntime): number {
  const width = track ? pitApproachWidthOf(track) : PIT_APPROACH_WIDTH + PIT_MOUTH_EXTRA;
  const full = PIT_APPROACH_GAP + width;
  const ramp = Math.max(1, PIT_FORK_PREVIEW_M * 0.72);
  if (along >= ramp) return full;
  const u = Math.max(0, Math.min(1, along / ramp));
  const ease = u * u * (3 - 2 * u);
  return full * ease;
}

let icePitGuideOn = false;

export function setIcePitGuideActive(on: boolean): void {
  icePitGuideOn = on;
}

function pitLaneCenterLat(track: TrackRuntime, along: number, _total: number): number {
  const half = track.def.roadHalfWidth;
  const shift = pitForkShift(track);
  const width = pitApproachWidthOf(track);
  const target = half + shift + PIT_APPROACH_GAP + width * 0.5 + PIT_APPROACH_CLEAR_OFFSET;
  const start = track.def.id === "ice" ? half + shift - 0.6 : half - width * 0.175;
  const ramp = Math.max(1, PIT_FORK_PREVIEW_M * 0.72);
  if (along >= ramp) return target;
  const u = Math.max(0, Math.min(1, along / ramp));
  const eased = u * u * (3 - 2 * u);
  return start + (target - start) * eased;
}

function attachApproach(track: TrackRuntime, lane: PitLaneRoad): void {
  const side = lane.entrySide === "left" ? 1 : -1;
  const samples: PitRoadSample[] = [];
  const steps = 48;
  const total = chooseApproachLength(track, lane);
  const mouthS = lane.entryTrackT * track.length - total;
  for (let i = 0; i <= steps; i += 1) {
    const along = (i / steps) * total;
    const frame = frameAt(track, mouthS + along);
    const lat = pitLaneCenterLat(track, along, total);
    let seatY = frame.y;
    if (track.def.id === "ice" && inIceLoopRail(track, frame.s)) {
      let best = Infinity;
      for (const sample of track.samples) {
        if (inIceLoopRail(track, sample.s)) continue;
        const dist = Math.hypot(sample.x - frame.x, sample.z - frame.z);
        if (dist < best) {
          best = dist;
          seatY = sample.y;
        }
      }
    }
    samples.push({
      s: along,
      x: frame.x + frame.nx * side * lat,
      y: seatY,
      z: frame.z + frame.nz * side * lat,
      tx: frame.tx,
      ty: frame.ty,
      tz: frame.tz,
      nx: frame.nx,
      nz: frame.nz,
    });
  }
  for (let i = 0; i < samples.length; i += 1) {
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    samples[i].tx = tx / len;
    samples[i].tz = tz / len;
    samples[i].nx = samples[i].tz;
    samples[i].nz = -samples[i].tx;
  }
  lane.approachSamples = samples;
  lane.approachLength = total;
}

export interface DriveCorridor {
  leftWall: number;
  rightWall: number;
  split: boolean;
  preview: boolean;
  dividerLat: number | null;
  lane: PitLaneRoad | null;
}

export function driveCorridor(track: TrackRuntime, s: number): DriveCorridor {
  const half = track.def.roadHalfWidth;
  const shift = pitForkShift(track);
  const base: DriveCorridor = { leftWall: half, rightWall: half, split: false, preview: false, dividerLat: null, lane: null };
  if (!USE_BLACKHOLE_PIT_TUNNEL) return base;
  for (const lane of track.pitLanes) {
    const mouthS = lane.entryTrackT * track.length - lane.approachLength;
    const ahead = loopDelta(s, mouthS, track.length);
    if (ahead < -0.4 || ahead > lane.approachLength + 0.6) continue;
    const side = lane.entrySide === "left" ? 1 : -1;
    const preview = ahead < PIT_DIVIDER_START_AHEAD;
    const widen = pitOuterWiden(ahead, track) + shift;
    const split = ahead >= PIT_DIVIDER_START_AHEAD;
    if (side < 0) {
      base.rightWall = half + widen;
      if (split) {
        base.split = true;
        base.dividerLat = -(half + shift + PIT_APPROACH_GAP * 0.5);
      }
    } else {
      base.leftWall = half + widen;
      if (split) {
        base.split = true;
        base.dividerLat = half + shift + PIT_APPROACH_GAP * 0.5;
      }
    }
    base.preview = preview;
    base.lane = lane;
    return base;
  }
  return base;
}

/** 피트 분리대 중심선까지의 트랙 로컬 거리. */
export function pitDividerOffset(track: TrackRuntime): number {
  return track.def.roadHalfWidth + pitForkShift(track) + PIT_APPROACH_GAP * 0.5;
}

/** 피트 분기 콜라이더가 본선 가장자리 바깥에 머무는 최소 거리. */
export const PIT_COLLIDER_CLEAR = 0.6;

export function pitDividerColliderOffset(track: TrackRuntime): number {
  return Math.max(pitDividerOffset(track), track.def.roadHalfWidth + PIT_COLLIDER_CLEAR);
}

export const PIT_FORK_TAPER_M = 18;

/** 분기 끝에서 본선 펜스 선으로 매끄럽게 돌아오는 분리대 콜라이더 위치. */
export function pitDividerColliderAt(track: TrackRuntime, along: number, length: number): number {
  const full = pitDividerColliderOffset(track);
  const fence = track.def.roadHalfWidth + PIT_COLLIDER_CLEAR;
  const t = Math.max(0, Math.min(1, (length - along) / PIT_FORK_TAPER_M));
  return fence + (full - fence) * t;
}

export interface PitForkSpan {
  lane: PitLaneRoad;
  side: 1 | -1;
  along: number;
  mouthS: number;
}

/** s가 피트 분기 구간(앞뒤 여유 포함) 안에 있으면 그 분기를 돌려준다. */
export function pitForkAt(track: TrackRuntime, s: number, before = 0.4, after = 0.6): PitForkSpan | null {
  if (!USE_BLACKHOLE_PIT_TUNNEL) return null;
  for (const lane of track.pitLanes) {
    const mouthS = lane.entryTrackT * track.length - lane.approachLength;
    const along = loopDelta(s, mouthS, track.length);
    if (along < -before || along > lane.approachLength + after) continue;
    return { lane, side: lane.entrySide === "left" ? 1 : -1, along, mouthS };
  }
  return null;
}

/** 본선 바깥, 피트 전용 차로 안에 있는 위치만 피트 분기로 판정한다. */
export function pitBranchAt(track: TrackRuntime, x: number, z: number, hintS: number, kartY: number): PitForkSpan | null {
  if (!USE_BLACKHOLE_PIT_TUNNEL || !pitForkAt(track, hintS, 20, 20)) return null;
  const proj = projectNear(track, x, z, hintS, kartY);
  if (Math.abs(proj.frame.y - kartY) > 2.6) return null;
  const fork = pitForkAt(track, proj.s, 0, PIT_TRIGGER_INSIDE);
  if (!fork) return null;
  const offset = proj.lateral * fork.side;
  const divider = pitDividerColliderOffset(track);
  const inner = fork.along >= PIT_DIVIDER_START_AHEAD ? divider : track.def.roadHalfWidth + 0.35;
  const outer = divider + PIT_APPROACH_GAP * 0.5 + pitApproachWidthOf(track) + PIT_TRIGGER_WIDTH_PAD;
  return offset > inner && offset <= outer ? fork : null;
}

function approachSWindow(track: TrackRuntime, lane: PitLaneRoad, hintS: number): boolean {
  const mouthS = lane.entryTrackT * track.length - lane.approachLength;
  const ahead = loopDelta(hintS, mouthS, track.length);
  return ahead >= -10 && ahead <= lane.approachLength + 10;
}

export function insideDriveBounds(track: TrackRuntime, x: number, z: number, y: number, radius: number, hintS?: number): boolean {
  const proj = projectNear(track, x, z, hintS, y);
  const corridor = driveCorridor(track, proj.s);
  const margin = radius + PIT_WALL_MARGIN;
  if (proj.lateral <= corridor.leftWall - margin + 0.2 && proj.lateral >= -(corridor.rightWall - margin) - 0.2) {
    if (Math.abs(y - proj.frame.y) < 2.6) return true;
  }
  const pit = pitApproachHit(track, x, z, hintS, y);
  return pit !== null;
}

function pitBranchOffset(track: TrackRuntime, lane: PitLaneRoad, lateral: number): boolean {
  const side = lane.entrySide === "left" ? 1 : -1;
  const divider = track.def.roadHalfWidth + pitForkShift(track) + PIT_APPROACH_GAP * 0.5;
  const outer = divider + PIT_APPROACH_GAP * 0.5 + pitApproachWidthOf(track) + PIT_TRIGGER_WIDTH_PAD;
  const offset = lateral * side;
  return offset >= divider && offset <= outer;
}

export function pitTunnelTrigger(track: TrackRuntime, x: number, z: number, hintS?: number, kartY?: number): PitLaneRoad | null {
  for (const lane of track.pitLanes) {
    if (hintS !== undefined && !approachSWindow(track, lane, hintS)) continue;
    const end = lane.approachSamples[lane.approachSamples.length - 1];
    if (!end) continue;
    if (kartY !== undefined && Math.abs(end.y - kartY) > 2.6) continue;
    const entryS = lane.entryTrackT * track.length;
    const proj = projectNear(track, x, z, hintS ?? entryS, end.y);
    const along = loopDelta(proj.s, entryS, track.length);
    if (along < -PIT_TRIGGER_DEPTH || along > PIT_TRIGGER_INSIDE) continue;
    if (pitBranchOffset(track, lane, proj.lateral)) return lane;
  }
  return null;
}

/** True only when (x, z) lies on the pit-branch side of the lane divider. */
export function insidePitBranch(track: TrackRuntime, lane: PitLaneRoad, x: number, z: number, hintS: number, kartY: number): boolean {
  const proj = projectNear(track, x, z, hintS, kartY);
  return pitBranchOffset(track, lane, proj.lateral) && Math.abs(proj.frame.y - kartY) <= 2.6;
}

export function pitApproachHit(track: TrackRuntime, x: number, z: number, hintS?: number, kartY?: number): { lane: PitLaneRoad; sample: PitRoadSample; lateral: number } | null {
  const half = pitApproachWidthOf(track) * 0.5;
  let best: { lane: PitLaneRoad; sample: PitRoadSample; lateral: number; dist: number } | null = null;
  for (const lane of track.pitLanes) {
    if (hintS !== undefined && !approachSWindow(track, lane, hintS)) continue;
    for (const sample of lane.approachSamples) {
      if (kartY !== undefined && Math.abs(sample.y - kartY) > 2.6) continue;
      const dx = x - sample.x;
      const dz = z - sample.z;
      const dist = Math.hypot(dx, dz);
      if (dist > half + 1.35) continue;
      const lateral = dx * sample.nx + dz * sample.nz;
      if (!best || dist < best.dist) best = { lane, sample, lateral, dist };
    }
  }
  if (!best) return null;
  const proj = projectNear(track, x, z, hintS, kartY);
  const side = best.lane.entrySide === "left" ? 1 : -1;
  const mouthS = best.lane.entryTrackT * track.length - best.lane.approachLength;
  const ahead = loopDelta(proj.s, mouthS, track.length);
  const onPreview = ahead >= -0.4 && ahead <= PIT_FORK_PREVIEW_M + 0.4;
  const laneKeep = track.def.roadHalfWidth + pitForkShift(track);
  if (!onPreview && proj.lateral * side < laneKeep - 1.4) return null;
  if (onPreview && proj.lateral * side < laneKeep * 0.08) return null;
  return { lane: best.lane, sample: best.sample, lateral: best.lateral };
}

/** True when (x, z) falls inside a pit approach lane or its portal box, expanded by pad. */
export function insidePitApproach(track: TrackRuntime, x: number, z: number, pad = 0): boolean {
  const reach = pitApproachWidthOf(track) * 0.5 + pad;
  for (const lane of track.pitLanes) {
    const samples = lane.approachSamples;
    const end = samples[samples.length - 1];
    if (!end) continue;
    const mid = samples[samples.length >> 1];
    if (Math.abs(x - mid.x) > lane.approachLength + reach || Math.abs(z - mid.z) > lane.approachLength + reach) continue;
    const dx = x - end.x;
    const dz = z - end.z;
    const along = dx * end.tx + dz * end.tz;
    if (along >= 0 && along <= 15 + pad && Math.abs(dx * end.nx + dz * end.nz) <= reach) return true;
    for (const sample of samples) {
      if (sample.s < PIT_FORK_PREVIEW_M * 0.5) continue;
      if (Math.hypot(sample.x - x, sample.z - z) <= reach) return true;
    }
  }
  return false;
}

export function nearPitLaneT(track: TrackRuntime, t: number, padT: number): boolean {
  return track.pitLanes.some((lane) => {
    const mouthT = lane.entryTrackT - lane.approachLength / track.length;
    const rel = loopDelta(t * track.length, mouthT * track.length, track.length) / track.length;
    return rel >= -padT && rel <= lane.approachLength / track.length + padT;
  });
}

/** Side of the pit fork at s, or of the next fork ahead once the previous one is passed. */
export function pitSideAt(track: TrackRuntime, s: number): 1 | -1 {
  let best = Infinity;
  let side: 1 | -1 = PIT_TUNNEL_SIDE === "left" ? 1 : -1;
  for (const lane of track.pitLanes) {
    const mouthS = lane.entryTrackT * track.length - lane.approachLength;
    const ahead = positiveMod(s - mouthS, track.length);
    const dist = ahead <= lane.approachLength + 12 ? 0 : track.length - ahead;
    if (dist < best) {
      best = dist;
      side = lane.entrySide === "left" ? 1 : -1;
    }
  }
  return side;
}

export function pitApproachOpen(track: TrackRuntime, s: number, side: 1 | -1): boolean {
  return track.pitLanes.some((lane) => {
    const laneSide = lane.entrySide === "left" ? 1 : -1;
    if (laneSide !== side) return false;
    const mouthS = lane.entryTrackT * track.length - lane.approachLength;
    const ahead = loopDelta(s, mouthS, track.length);
    return ahead >= -0.4 && ahead <= lane.approachLength + 0.6;
  });
}

function roadBoundaries(samples: PitRoadSample[], hub: PitHub): PitRoadBoundary[] {
  const end = samples[samples.length - 1]?.s ?? 0;
  return samples.map((sample) => {
    const nearEnd = sample.s <= GATE_METERS || end - sample.s <= GATE_METERS;
    const inHub = Math.hypot(sample.x - hub.center.x, sample.z - hub.center.z) <= hub.radius + 1.4;
    const open = nearEnd || inHub;
    return {
      s: sample.s,
      halfWidth: ROAD_HALF,
      hasLeftWall: !open,
      hasRightWall: !open,
      wallBaseY: sample.y,
      wallTopY: sample.y + SIDE_FENCE_HEIGHT,
    };
  });
}

function refreshPitTangents(samples: PitRoadSample[]): void {
  for (let i = 0; i < samples.length; i += 1) {
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    samples[i].tx = tx / len;
    samples[i].tz = tz / len;
    samples[i].nx = samples[i].tz;
    samples[i].nz = -samples[i].tx;
  }
}

function separatePitRoads(track: TrackRuntime, lanes: PitLaneRoad[], hub: PitHub): void {
  const half = track.def.roadHalfWidth;
  const need = half + ROAD_HALF + ROAD_CLEAR_GAP;
  for (const lane of lanes) {
    const roads = [
      { samples: lane.entrySamples, y0: lane.sampleEntry(0).y, y1: hub.groundY, ignoreS: lane.entryTrackT * track.length },
      { samples: lane.exitSamples, y0: hub.groundY, y1: lane.sampleExit(lane.exitLength).y, ignoreS: lane.exitTrackT * track.length },
    ];
    for (const road of roads) {
      const samples = road.samples;
      const start = samples[0];
      const finish = samples[samples.length - 1];
      const side = lane.entrySide === "left" ? 1 : -1;
      const nearGate = (sample: PitRoadSample): boolean =>
        Math.hypot(sample.x - start.x, sample.z - start.z) < 20 || Math.hypot(sample.x - finish.x, sample.z - finish.z) < 20;
      for (let pass = 0; pass < 5; pass += 1) {
        for (let i = 1; i < samples.length - 1; i += 1) {
          const sample = samples[i];
          if (nearGate(sample)) continue;
          if (Math.hypot(sample.x - hub.center.x, sample.z - hub.center.z) < hub.radius + 6) continue;
          const near = nearestMain(track, sample.x, sample.z);
          if (Math.abs(sample.y - near.frame.y) >= 9) continue;
          let dx = sample.x - near.frame.x;
          let dz = sample.z - near.frame.z;
          let dist = Math.hypot(dx, dz);
          if (dist < 1) {
            dx = near.frame.nx * side;
            dz = near.frame.nz * side;
            dist = 1;
            sample.x = near.frame.x + dx * need;
            sample.z = near.frame.z + dz * need;
          } else if (dist < need) {
            const push = need - dist;
            sample.x += (dx / dist) * push;
            sample.z += (dz / dist) * push;
          }
          for (const other of lanes) {
            for (const peerSamples of [other.entrySamples, other.exitSamples]) {
              if (peerSamples === samples) continue;
              for (const peer of peerSamples) {
                if (Math.abs(sample.y - peer.y) >= 9) continue;
                if (Math.hypot(peer.x - hub.center.x, peer.z - hub.center.z) < hub.radius + 6) continue;
                const peerDist = Math.hypot(sample.x - peer.x, sample.z - peer.z);
                const peerNeed = ROAD_HALF * 2 + ROAD_CLEAR_GAP;
                if (peerDist >= peerNeed || peerDist < 0.001) continue;
                const peerPush = Math.min(1.2, (peerNeed - peerDist) * 0.5);
                sample.x += ((sample.x - peer.x) / peerDist) * peerPush;
                sample.z += ((sample.z - peer.z) / peerDist) * peerPush;
              }
            }
          }
        }
        for (let i = 2; i < samples.length - 2; i += 1) {
          const sample = samples[i];
          if (nearGate(sample)) continue;
          sample.x = sample.x * 0.6 + (samples[i - 1].x + samples[i + 1].x) * 0.2;
          sample.z = sample.z * 0.6 + (samples[i - 1].z + samples[i + 1].z) * 0.2;
        }
      }
      for (let i = 1; i < samples.length - 1; i += 1) {
        const sample = samples[i];
        if (nearGate(sample)) continue;
        if (Math.hypot(sample.x - hub.center.x, sample.z - hub.center.z) < hub.radius + 6) continue;
        const near = nearestMain(track, sample.x, sample.z);
        if (Math.abs(sample.y - near.frame.y) >= 9) continue;
        const dx = sample.x - near.frame.x;
        const dz = sample.z - near.frame.z;
        const dist = Math.hypot(dx, dz);
        if (dist >= need) continue;
        if (dist < 1) {
          sample.x = near.frame.x + near.frame.nx * side * need;
          sample.z = near.frame.z + near.frame.nz * side * need;
        } else {
          sample.x += (dx / dist) * (need - dist);
          sample.z += (dz / dist) * (need - dist);
        }
      }
      applyHeightProfile(track, samples, road.y0, road.y1, road.ignoreS, road.ignoreS);
      refreshPitTangents(samples);
      let dist = 0;
      samples[0].s = 0;
      for (let i = 1; i < samples.length; i += 1) {
        dist += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z);
        samples[i].s = dist;
      }
    }
    lane.entryCurve = rebuildCurve(lane.entrySamples);
    lane.exitCurve = rebuildCurve(lane.exitSamples);
    lane.entryLength = lane.entrySamples[lane.entrySamples.length - 1]?.s ?? lane.entryLength;
    lane.exitLength = lane.exitSamples[lane.exitSamples.length - 1]?.s ?? lane.exitLength;
  }
}

function spreadBays(hub: PitHub): void {
  let crowded = false;
  for (let i = 0; i < hub.bays.length; i += 1) {
    for (let j = i + 1; j < hub.bays.length; j += 1) {
      if (Math.hypot(hub.bays[i].x - hub.bays[j].x, hub.bays[i].z - hub.bays[j].z) < 12) crowded = true;
    }
  }
  if (!crowded) return;
  const base = Math.atan2(hub.bays[0].forwardZ, hub.bays[0].forwardX);
  hub.bays.forEach((bay, index) => {
    const angle = base + (index * Math.PI) / 2;
    bay.forwardX = Math.cos(angle);
    bay.forwardZ = Math.sin(angle);
    bay.x = hub.center.x + bay.forwardX * hub.radius * 0.46;
    bay.z = hub.center.z + bay.forwardZ * hub.radius * 0.46;
  });
}

export function buildPitNetwork(track: TrackRuntime): PitNetwork {
  const chosen = chooseHubCenter(track);
  const hub: PitHub = {
    center: { x: chosen.x, y: chosen.y, z: chosen.z },
    radius: PIT_HUB_RADIUS,
    groundY: DECK_1F_Y,
    bays: [],
  };
  const branchTs: number[] = [];
  const leftBranches = new Set<number>();
  if (track.def.id === "forest") {
    branchTs.push(chooseDesertBranchT(track, hub.center.x, hub.center.z));
    for (const [t0, t1] of [[0.35, 0.405], [0.6, 0.65], [0.955, 0.975]] as const) {
      const rightT = chooseWindowBranchT(track, t0, t1, branchTs, 160);
      const rightOverlap = scoreCorridor(track, rightT).overlap;
      if (rightOverlap > 0) {
        const leftT = chooseWindowBranchT(track, t0, t1, branchTs, 160, "left");
        if (scoreCorridor(track, leftT, "left").overlap < rightOverlap) {
          branchTs.push(leftT);
          leftBranches.add(leftT);
          continue;
        }
      }
      branchTs.push(rightT);
    }
  } else if (track.def.id === "ice") {
    // The 0.5 stretch sits on a deck above the lower ice road, so the first fork opens after the loop exit.
    const firstT = chooseWindowBranchT(track, 0.258, 0.26, branchTs, 160, "left");
    branchTs.push(firstT);
    leftBranches.add(firstT);
    for (const [t0, t1] of [[0.685, 0.715], [0.83, 0.845]] as const) {
      branchTs.push(chooseWindowBranchT(track, t0, t1, branchTs, 160));
    }
    // The remaining usable ice stretch bends right, so this fork opens on the outer (left) side.
    const leftT = chooseWindowBranchT(track, 0.905, 0.925, branchTs, 130, "left");
    branchTs.push(leftT);
    leftBranches.add(leftT);
  } else {
    const deferredWindows: typeof BRANCH_WINDOWS = [];
    for (const window of BRANCH_WINDOWS) {
      const picked = chooseBranchT(track, hub.center.x, hub.center.z, window, branchTs, true);
      if (picked !== null) branchTs.push(picked);
      else deferredWindows.push(window);
    }
    for (const window of deferredWindows) {
      const picked = chooseBranchT(track, hub.center.x, hub.center.z, window, branchTs, false);
      branchTs.push(picked ?? (window.t0 + window.t1) * 0.5);
    }
    for (let i = 0; i < branchTs.length; i += 1) {
      if (scoreCorridor(track, branchTs[i]).overlap === 0) continue;
      const others = branchTs.filter((_, index) => index !== i);
      branchTs[i] = chooseWindowBranchT(track, 0.125, 0.98, others, 180);
    }
    branchTs.sort((a, b) => a - b);
  }
  const pitCount = PIT_COUNT;
  for (let i = 0; i < pitCount; i += 1) {
    const frame = frameAt(track, branchTs[i] * track.length);
    const dx = frame.x - hub.center.x;
    const dz = frame.z - hub.center.z;
    const len = Math.hypot(dx, dz) || 1;
    const localX = (dx / len) * hub.radius * 0.46;
    const localZ = (dz / len) * hub.radius * 0.46;
    const world = pitLocalToWorld(hub, localX, localZ);
    hub.bays.push({
      id: track.pits[i]?.id ?? ((i + 1) as PitId),
      x: world.x,
      y: hub.groundY,
      z: world.z,
      forwardX: dx / len,
      forwardZ: dz / len,
    });
  }
  spreadBays(hub);
  for (const bay of hub.bays) {
    const local = pitWorldToLocal(hub, bay.x, bay.z);
    const world = pitLocalToWorld(hub, local.x, local.z);
    bay.x = world.x;
    bay.z = world.z;
  }
  const lanes = hub.bays.map((_, index) => {
    const lane = makeLane(track, hub, index, branchTs[index]);
    if (leftBranches.has(branchTs[index])) lane.entrySide = "left";
    return lane;
  });
  if (!USE_BLACKHOLE_PIT_TUNNEL) separatePitRoads(track, lanes, hub);
  lanes.forEach((lane) => attachApproach(track, lane));
  const openings = lanes.flatMap((lane) => {
    const bay = hub.bays.find((item) => item.id === lane.id) ?? hub.bays[0];
    const angle = Math.atan2(bay.forwardZ, bay.forwardX);
    const spread = Math.atan2(3.8, hub.radius);
    const halfAngle = Math.asin(Math.min(0.95, (PIT_GATE_OPEN_WIDTH * 0.5) / hub.radius));
    return [
      { angle: angle + spread, halfAngle },
      { angle: angle - spread, halfAngle },
    ];
  });
  return {
    hub,
    lanes,
    pitRoadBoundaries: lanes.map((lane) => ({
      entry: roadBoundaries(lane.entrySamples, hub),
      exit: roadBoundaries(lane.exitSamples, hub),
    })),
    pitHubBoundary: { radius: hub.radius, openings },
  };
}

export function pitHubOf(track: TrackRuntime): PitHub | null {
  return track.pitNetwork?.hub ?? null;
}

export function pitLanesOf(track: TrackRuntime): PitLaneRoad[] {
  return track.pitNetwork?.lanes ?? [];
}

export function pitRoadClearance(track: TrackRuntime, x: number, z: number, y: number): number {
  const network = track.pitNetwork;
  if (!network) return Infinity;
  let best = Infinity;
  for (const lane of network.lanes) {
    for (const samples of [lane.entrySamples, lane.exitSamples]) {
      for (const sample of samples) {
        if (Math.abs(sample.y - y) > 2.2) continue;
        best = Math.min(best, Math.hypot(x - sample.x, z - sample.z));
      }
    }
  }
  return best;
}

export function pitRailBlocked(track: TrackRuntime, ax: number, az: number, bx: number, bz: number, y: number): boolean {
  const limit = ROAD_HALF - 0.35;
  const mx = (ax + bx) * 0.5;
  const mz = (az + bz) * 0.5;
  return pitRoadClearance(track, ax, az, y) < limit
    || pitRoadClearance(track, bx, bz, y) < limit
    || pitRoadClearance(track, mx, mz, y) < limit;
}

export function pitApproachVisible(track: TrackRuntime, t: number, side: 1 | -1): boolean {
  if (!USE_BLACKHOLE_PIT_TUNNEL) return pitGateOpen(track, t, side);
  return track.pitLanes.some((lane) => {
    const laneSide = lane.entrySide === "left" ? 1 : -1;
    if (laneSide !== side) return false;
    const mouthS = lane.entryTrackT * track.length - lane.approachLength;
    const ahead = loopDelta(t * track.length, mouthS, track.length);
    return ahead >= -0.4 && ahead <= lane.approachLength + 0.6;
  });
}

export function pitGateOpen(track: TrackRuntime, t: number, side: 1 | -1): boolean {
  const network = track.pitNetwork;
  if (!network) return false;
  const half = track.def.roadHalfWidth;
  const frame = frameAt(track, t * track.length);
  const wallX = frame.x + frame.nx * side * half;
  const wallZ = frame.z + frame.nz * side * half;
  return network.lanes.some((lane) => {
    const laneSide = lane.entrySide === "left" ? 1 : -1;
    if (laneSide !== side) return false;
    const entryGap = Math.abs(loopDelta(t * track.length, lane.entryTrackT * track.length, track.length));
    const exitGap = Math.abs(loopDelta(t * track.length, lane.exitTrackT * track.length, track.length));
    if (USE_BLACKHOLE_PIT_TUNNEL) {
      const mouthS = lane.entryTrackT * track.length - lane.approachLength;
      const ahead = loopDelta(t * track.length, mouthS, track.length);
      if (ahead >= -0.4 && ahead <= lane.approachLength + 0.6) return true;
      return false;
    }
    if (entryGap <= GATE_METERS) return true;
    if (!USE_BLACKHOLE_PIT_TUNNEL && exitGap <= GATE_METERS) return true;
    if (USE_BLACKHOLE_PIT_TUNNEL) return false;
    for (const samples of [lane.entrySamples, lane.exitSamples]) {
      for (const sample of samples) {
        if (Math.abs(sample.y - frame.y) > 2.4) continue;
        if (Math.hypot(sample.x - wallX, sample.z - wallZ) <= PIT_GATE_OPEN_WIDTH * 0.5) return true;
      }
    }
    return false;
  });
}

function nearestRoad(samples: PitRoadSample[], x: number, z: number): { sample: PitRoadSample; lateral: number; dist: number } {
  let best = samples[0];
  let lateral = 0;
  let dist = Infinity;
  for (const sample of samples) {
    const dx = x - sample.x;
    const dz = z - sample.z;
    const d = Math.hypot(dx, dz);
    if (d < dist) {
      dist = d;
      best = sample;
      lateral = dx * sample.nx + dz * sample.nz;
    }
  }
  return { sample: best, lateral, dist };
}

export function pitSurfaceY(track: TrackRuntime, x: number, z: number, hintS?: number, kartY?: number): number | null {
  const network = track.pitNetwork;
  if (!network) return null;
  const hubDist = Math.hypot(x - network.hub.center.x, z - network.hub.center.z);
  if (hubDist <= network.hub.radius + 1.2) return network.hub.groundY;
  if (USE_BLACKHOLE_PIT_TUNNEL) {
    const hit = pitApproachHit(track, x, z, hintS, kartY);
    if (hit) return hit.sample.y;
    for (const lane of track.pitLanes) {
      if (hintS !== undefined && !approachSWindow(track, lane, hintS)) continue;
      const near = nearestRoad(lane.approachSamples, x, z);
      if (kartY !== undefined && Math.abs(near.sample.y - kartY) > 2.6) continue;
      if (near.dist <= pitApproachWidthOf(track) * 0.5 + 1.6) return near.sample.y;
    }
    return null;
  }
  let bestY: number | null = null;
  let bestDist = ROAD_HALF + 1.6;
  for (const lane of network.lanes) {
    for (const samples of [lane.entrySamples, lane.exitSamples]) {
      const hit = nearestRoad(samples, x, z);
      if (hit.dist < bestDist) {
        bestDist = hit.dist;
        bestY = hit.sample.y;
      }
    }
  }
  return bestY;
}

function hubOpeningAt(network: PitNetwork, x: number, z: number): boolean {
  const angle = Math.atan2(z - network.hub.center.z, x - network.hub.center.x);
  return network.pitHubBoundary.openings.some((opening) => {
    let delta = Math.abs(angle - opening.angle);
    delta = Math.min(delta, Math.PI * 2 - delta);
    return delta < opening.halfAngle + 0.04;
  });
}

export function containPitNetwork(track: TrackRuntime, x: number, z: number, y: number, radius: number): { x: number; z: number; y: number } | null {
  const network = track.pitNetwork;
  if (!network) return null;
  const hubDist = Math.hypot(x - network.hub.center.x, z - network.hub.center.z);
  if (hubDist <= network.hub.radius + 2.4 && Math.abs(y - network.hub.groundY) < 3.2) {
    const limit = network.hub.radius - radius;
    if (hubDist > limit && hubDist > 0.001 && !hubOpeningAt(network, x, z)) {
      const scale = limit / hubDist;
      return {
        x: network.hub.center.x + (x - network.hub.center.x) * scale,
        z: network.hub.center.z + (z - network.hub.center.z) * scale,
        y: network.hub.groundY,
      };
    }
    return { x, z, y: network.hub.groundY };
  }
  let best: { sample: PitRoadSample; lateral: number; dist: number } | null = null;
  const roadHalf = USE_BLACKHOLE_PIT_TUNNEL ? pitApproachWidthOf(track) * 0.5 : ROAD_HALF;
  for (const lane of network.lanes) {
    const roads = USE_BLACKHOLE_PIT_TUNNEL ? [lane.approachSamples] : [lane.entrySamples, lane.exitSamples];
    for (const samples of roads) {
      const hit = nearestRoad(samples, x, z);
      if (!best || hit.dist < best.dist) best = hit;
    }
  }
  if (!best || best.dist > roadHalf + 3.5 || Math.abs(y - best.sample.y) > 3.4) return null;
  const limit = roadHalf - radius * 0.92;
  let nextX = x;
  let nextZ = z;
  const shouldClampLat = !USE_BLACKHOLE_PIT_TUNNEL || best.sample.s >= PIT_DIVIDER_START_AHEAD;
  if (shouldClampLat && Math.abs(best.lateral) > limit) {
    const push = (best.lateral > 0 ? limit : -limit) - best.lateral;
    nextX += best.sample.nx * push;
    nextZ += best.sample.nz * push;
  }
  return { x: nextX, z: nextZ, y: best.sample.y };
}

function nearOwnGate(track: TrackRuntime, lane: PitLaneRoad, sample: PitRoadSample): boolean {
  const entry = frameAt(track, lane.entryTrackT * track.length);
  const exit = frameAt(track, lane.exitTrackT * track.length);
  return Math.hypot(sample.x - entry.x, sample.z - entry.z) < 22 || Math.hypot(sample.x - exit.x, sample.z - exit.z) < 22;
}

function flatCrossingCount(track: TrackRuntime, network: PitNetwork): number {
  let hits = 0;
  for (const lane of network.lanes) {
    for (const samples of [lane.entrySamples, lane.exitSamples]) {
      for (const sample of samples) {
        if (Math.hypot(sample.x - network.hub.center.x, sample.z - network.hub.center.z) < network.hub.radius + 2) continue;
        if (nearOwnGate(track, lane, sample)) continue;
        const near = nearestMain(track, sample.x, sample.z);
        const local = Math.abs(loopDelta(near.frame.s, lane.entryTrackT * track.length, track.length)) < 55 || Math.abs(loopDelta(near.frame.s, lane.exitTrackT * track.length, track.length)) < 55;
        if (!local && near.dist < track.def.roadHalfWidth + ROAD_HALF - 0.6 && Math.abs(sample.y - near.frame.y) < PIT_DECK_CLEARANCE_Y) hits += 1;
      }
    }
  }
  const roads = network.lanes.flatMap((lane) => [
    { lane, samples: lane.entrySamples },
    { lane, samples: lane.exitSamples },
  ]);
  for (let i = 0; i < roads.length; i += 1) {
    for (let j = i + 1; j < roads.length; j += 1) {
      if (roads[i].lane.id === roads[j].lane.id) continue;
      for (const a of roads[i].samples) {
        if (Math.hypot(a.x - network.hub.center.x, a.z - network.hub.center.z) < network.hub.radius + 8) continue;
        for (const b of roads[j].samples) {
          if (Math.hypot(b.x - network.hub.center.x, b.z - network.hub.center.z) < network.hub.radius + 8) continue;
          if (Math.hypot(a.x - b.x, a.z - b.z) < ROAD_HALF * 1.05 && Math.abs(a.y - b.y) < 2.4) hits += 1;
        }
      }
    }
  }
  return hits;
}

export function verifyPitNetwork(track: TrackRuntime): void {
  const network = track.pitNetwork;
  if (!network) {
    console.warn("[pit-hub] missing network");
    return;
  }
  let minClear = Infinity;
  let minDy = Infinity;
  for (const frame of track.samples) {
    const dist = Math.hypot(frame.x - network.hub.center.x, frame.z - network.hub.center.z);
    minClear = Math.min(minClear, dist - track.def.roadHalfWidth - network.hub.radius);
    if (dist < network.hub.radius + track.def.roadHalfWidth) {
      minDy = Math.min(minDy, Math.abs(frame.y - network.hub.groundY));
    }
  }
  if (track.shortcut) {
    for (const frame of track.shortcut.samples) {
      const dist = Math.hypot(frame.x - network.hub.center.x, frame.z - network.hub.center.z);
      minClear = Math.min(minClear, dist - SHORTCUT_HALF_WIDTH - network.hub.radius);
    }
  }
  console.info(`[pit-hub] center=(${network.hub.center.x.toFixed(1)}, ${network.hub.groundY.toFixed(2)}, ${network.hub.center.z.toFixed(1)}) radius=${network.hub.radius} roadClear=${minClear.toFixed(1)} overlapDy=${Number.isFinite(minDy) ? minDy.toFixed(2) : "none"}`);
  for (const lane of network.lanes) {
    const entryFrame = frameAt(track, lane.entryTrackT * track.length);
    const exitFrame = frameAt(track, lane.exitTrackT * track.length);
    const entryStart = lane.sampleEntry(0);
    const entryEnd = lane.sampleEntry(lane.entryLength);
    const exitStart = lane.sampleExit(0);
    const exitEnd = lane.sampleExit(lane.exitLength);
    const entrySlope = maxSlopeDeg(lane.entrySamples);
    const exitSlope = maxSlopeDeg(lane.exitSamples);
    const entryHead = angleDeltaDeg(entryStart.tx, entryStart.tz, entryFrame.tx, entryFrame.tz);
    const exitHead = angleDeltaDeg(exitEnd.tx, exitEnd.tz, exitFrame.tx, exitFrame.tz);
    const bayHead = angleDeltaDeg(entryEnd.tx, entryEnd.tz, -lane.bayForward.x, -lane.bayForward.z);
    const exitBayHead = angleDeltaDeg(exitStart.tx, exitStart.tz, lane.bayForward.x, lane.bayForward.z);
    const needEntry = lane.entryLength / PIT_ROAD_TARGET_SEC;
    const needExit = lane.exitLength / PIT_ROAD_TARGET_SEC;
    const overMax = lane.entryLength / PIT_ROAD_MAX_SEC > 80 || lane.exitLength / PIT_ROAD_MAX_SEC > 80;
    console.info(`[pit-road] P${lane.id} t=${lane.entryTrackT.toFixed(3)}->${lane.exitTrackT.toFixed(3)} entry=${lane.entryLength.toFixed(1)}m exit=${lane.exitLength.toFixed(1)}m need=${needEntry.toFixed(1)}/${needExit.toFixed(1)}m/s slope=${entrySlope.toFixed(1)}/${exitSlope.toFixed(1)} head=${entryHead.toFixed(1)}/${exitHead.toFixed(1)} bay=${bayHead.toFixed(1)}/${exitBayHead.toFixed(1)} side=${lane.entrySide} slopeOk=${entrySlope <= PIT_MAX_SLOPE_DEG + 0.05 && exitSlope <= PIT_MAX_SLOPE_DEG + 0.05} headOk=${entryHead <= 5 && exitHead <= 5 && bayHead <= 5 && exitBayHead <= 5} long=${overMax}`);
  }
  const crossings = flatCrossingCount(track, network);
  console.info(`[pit-cross] flat=${crossings}`);
  let openMismatch = 0;
  let visualMismatch = 0;
  for (let i = 0; i < track.boundaries.length; i += 1) {
    const bound = track.boundaries[i];
    const t = bound.s / track.length;
    const leftOpen = pitGateOpen(track, t, 1);
    const rightOpen = pitGateOpen(track, t, -1);
    if (leftOpen && bound.hasLeftWall) openMismatch += 1;
    if (rightOpen && bound.hasRightWall) openMismatch += 1;
    if (leftOpen && bound.hasLeftWall) visualMismatch += 1;
    if (rightOpen && bound.hasRightWall) visualMismatch += 1;
  }
  const leftOpen = track.boundaries.filter((bound) => pitGateOpen(track, bound.s / track.length, 1)).length;
  const rightOpen = track.boundaries.filter((bound) => pitGateOpen(track, bound.s / track.length, -1)).length;
  console.info(`[pit-gate] boundaryMismatch=${openMismatch} visualIntentMismatch=${visualMismatch} leftOpen=${leftOpen} rightOpen=${rightOpen} hubOpenings=${network.pitHubBoundary.openings.length}`);
}

const pitSignCache = new Map<string, THREE.CanvasTexture>();

function signTexture(title: string, fill: string): THREE.CanvasTexture {
  const key = `${title}|${fill}`;
  const cached = pitSignCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#102033";
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = fill;
    ctx.font = "700 42px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, 256, 68);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  pitSignCache.set(key, texture);
  return texture;
}

function addRoadRibbon(root: THREE.Group, samples: PitRoadSample[], half: number, material: THREE.Material, lift: number): void {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let dist = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    if (i > 0) dist += Math.hypot(sample.x - samples[i - 1].x, sample.z - samples[i - 1].z);
    positions.push(sample.x + sample.nx * half, sample.y + lift, sample.z + sample.nz * half);
    positions.push(sample.x - sample.nx * half, sample.y + lift, sample.z - sample.nz * half);
    uvs.push(0, dist / 8, 1, dist / 8);
    if (i < samples.length - 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.userData.driveSurface = true;
  root.add(mesh);
}

function addRail(root: THREE.Group, track: TrackRuntime, samples: PitRoadSample[], side: number, material: THREE.Material, bounds: PitRoadBoundary[]): void {
  for (let i = 0; i < samples.length - 1; i += 1) {
    const bound = bounds[i];
    const open = side > 0 ? !bound.hasLeftWall : !bound.hasRightWall;
    if (open) continue;
    const a = samples[i];
    const b = samples[i + 1];
    const ax = a.x + a.nx * side * (ROAD_HALF + 0.25);
    const az = a.z + a.nz * side * (ROAD_HALF + 0.25);
    const bx = b.x + b.nx * side * (ROAD_HALF + 0.25);
    const bz = b.z + b.nz * side * (ROAD_HALF + 0.25);
    if (pitRailBlocked(track, ax, az, bx, bz, (a.y + b.y) * 0.5)) continue;
    const nearGate = track.pitLanes.some((lane) => {
      const entry = frameAt(track, lane.entryTrackT * track.length);
      const exit = frameAt(track, lane.exitTrackT * track.length);
      const midX = (ax + bx) * 0.5;
      const midZ = (az + bz) * 0.5;
      return Math.hypot(midX - entry.x, midZ - entry.z) < PIT_GATE_OPEN_WIDTH * 0.5
        || Math.hypot(midX - exit.x, midZ - exit.z) < PIT_GATE_OPEN_WIDTH * 0.5;
    });
    if (nearGate) continue;
    const len = Math.hypot(bx - ax, bz - az) || 0.2;
    const baseY = (a.y + b.y) * 0.5;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.42, SIDE_FENCE_HEIGHT, len), material);
    rail.position.set((ax + bx) * 0.5, baseY + SIDE_FENCE_HEIGHT * 0.5, (az + bz) * 0.5);
    rail.rotation.y = Math.atan2(bx - ax, bz - az);
    rail.userData.pitRail = true;
    rail.userData.sideFence = true;
    root.add(rail);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, len), material);
    cap.position.set(rail.position.x, baseY + SIDE_FENCE_HEIGHT + 0.04, rail.position.z);
    cap.rotation.y = rail.rotation.y;
    cap.userData.sideFence = true;
    root.add(cap);
  }
}

function addDeckSupports(root: THREE.Group, track: TrackRuntime, samples: PitRoadSample[], pillarMat: THREE.Material, deckMat: THREE.Material, occluders: THREE.Mesh[]): void {
  for (let i = 2; i < samples.length - 2; i += 4) {
    const sample = samples[i];
    const near = nearestMain(track, sample.x, sample.z);
    if (near.dist > track.def.roadHalfWidth + ROAD_HALF + 1) continue;
    if (Math.abs(sample.y - near.frame.y) < PIT_DECK_CLEARANCE_Y - 0.2) continue;
    if (sample.y > near.frame.y) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(PIT_ROAD_WIDTH + 0.8, 0.28, 3.2), deckMat);
      slab.position.set(sample.x, sample.y - 0.2, sample.z);
      slab.rotation.y = Math.atan2(sample.tx, sample.tz);
      slab.material = (slab.material as THREE.MeshStandardMaterial).clone();
      (slab.material as THREE.MeshStandardMaterial).transparent = true;
      slab.userData.pitCinemaHide = true;
      root.add(slab);
      occluders.push(slab);
      for (const side of [-1, 1] as const) {
        const height = Math.max(1.2, sample.y - Math.min(near.frame.y, 0));
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, height, 8), pillarMat);
        post.position.set(
          sample.x + sample.nx * side * (track.def.roadHalfWidth + 2.4),
          sample.y - height * 0.5,
          sample.z + sample.nz * side * (track.def.roadHalfWidth + 2.4),
        );
        root.add(post);
      }
    }
  }
}

const pitCanvasCache = new Map<string, THREE.CanvasTexture>();

function canvasTexture(paint: (ctx: CanvasRenderingContext2D, width: number, height: number) => void, width: number, height: number, cacheKey?: string): THREE.CanvasTexture {
  if (cacheKey) {
    const hit = pitCanvasCache.get(cacheKey);
    if (hit) return hit;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) paint(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (cacheKey) pitCanvasCache.set(cacheKey, texture);
  return texture;
}

export const PIT_CHANGE_SIGN_TEX_W = 1024;
export const PIT_CHANGE_SIGN_TEX_H = 512;
export const PIT_CHANGE_SIGN_ASPECT = 3;

/** Large high-contrast "CHANGE →" / "← CHANGE" board shared by every pit guide sign. */
const pitChangeSignMats = new Map<"left" | "right", THREE.MeshBasicMaterial>();

export function createPitChangeSignMaterial(side: "left" | "right"): THREE.MeshBasicMaterial {
  const cached = pitChangeSignMats.get(side);
  if (cached) return cached;
  const map = canvasTexture((ctx, width, height) => {
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#FFE600";
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, width - 20, height - 20);

    const label = "CHANGE";
    const font = (px: number): string => `900 ${px}px "Arial Black", "Segoe UI Black", Impact, "Helvetica Neue", Arial, sans-serif`;
    ctx.font = font(200);
    const metrics = ctx.measureText(label);
    const textW = metrics.width || 900;
    const ascent = metrics.actualBoundingBoxAscent || 146;
    const descent = metrics.actualBoundingBoxDescent || 0;
    const glyphH = ascent + descent;
    const arrowW = glyphH * 1.25;
    const gap = glyphH * 0.28;
    const totalW = textW + gap + arrowW;
    const boxW = width * 0.92;
    const boxH = height * 0.84;
    const sx = boxW / totalW;
    const sy = boxH / glyphH;
    const left = side === "left";
    const textX = left ? arrowW + gap : 0;
    const arrowX = left ? 0 : textW + gap;

    ctx.save();
    ctx.translate((width - boxW) * 0.5, (height - glyphH * sy) * 0.5);
    ctx.scale(sx, sy);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.lineJoin = "round";
    ctx.lineWidth = glyphH * 0.07;
    ctx.strokeStyle = "#FFFFFF";
    ctx.fillStyle = "#FFE600";
    ctx.strokeText(label, textX, ascent);
    ctx.fillText(label, textX, ascent);

    const dir = left ? -1 : 1;
    const cx = arrowX + arrowW * 0.5;
    const cy = glyphH * 0.5;
    const hw = arrowW * 0.5;
    const hh = glyphH * 0.5;
    const shaft = glyphH * 0.17;
    const head = hw * 0.05;
    ctx.beginPath();
    ctx.moveTo(cx + dir * hw, cy);
    ctx.lineTo(cx + dir * head, cy - hh);
    ctx.lineTo(cx + dir * head, cy - shaft);
    ctx.lineTo(cx - dir * hw, cy - shaft);
    ctx.lineTo(cx - dir * hw, cy + shaft);
    ctx.lineTo(cx + dir * head, cy + shaft);
    ctx.lineTo(cx + dir * head, cy + hh);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }, PIT_CHANGE_SIGN_TEX_W, PIT_CHANGE_SIGN_TEX_H);
  map.anisotropy = textureAnisotropy();
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  const material = new THREE.MeshBasicMaterial({ map, side: THREE.FrontSide, toneMapped: false, fog: false });
  pitChangeSignMats.set(side, material);
  return material;
}

/** Chevron arrows and bright side lines confined to the pit branch lane, from the fork mouth into the portal. */
function addPitEntryGuides(root: THREE.Group, track: TrackRuntime, lane: PitLaneRoad, lift: number): void {
  const side = lane.entrySide === "left" ? 1 : -1;
  const half = track.def.roadHalfWidth;
  const shift = pitForkShift(track);
  const width = pitApproachWidthOf(track);
  const mouthS = lane.entryTrackT * track.length - lane.approachLength;
  const laneInner = half + shift + PIT_APPROACH_GAP;
  const laneOuter = laneInner + width;
  const edgesAt = (along: number): { inner: number; outer: number } => {
    const wall = half + shift + pitOuterWiden(along, track);
    const inner = laneInner + 0.8;
    return { inner, outer: Math.min(wall - 0.7, laneOuter - 0.8) };
  };
  const point = (along: number, lat: number, raise: number): [number, number, number] => {
    const f = frameAt(track, mouthS + along);
    return [f.x + f.nx * side * lat, f.y + lift + raise, f.z + f.nz * side * lat];
  };

  const group = new THREE.Group();
  group.userData.pitForkKeep = true;
  group.userData.pitEntryGuide = true;
  const decal = (color: number, offset: number, opacity = 1): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    toneMapped: false,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
    polygonOffset: true,
    polygonOffsetFactor: offset,
    polygonOffsetUnits: offset,
  });
  const push = (positions: number[], material: THREE.Material): void => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.driveSurface = true;
    mesh.userData.visualOnly = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);
  };
  const quad = (out: number[], a: number[], b: number[], c: number[], d: number[]): void => {
    out.push(...a, ...b, ...c, ...a, ...c, ...d);
  };

  let start = 0;
  while (start < PIT_DIVIDER_START_AHEAD && edgesAt(start).outer - edgesAt(start).inner < 2.4) start += 0.5;
  const end = lane.approachLength - 0.5;
  const tint: number[] = [];
  const lines: number[] = [];
  const lineW = 0.45;
  for (let along = start; along < end; along += 1.5) {
    const next = Math.min(end, along + 1.5);
    const e0 = edgesAt(along);
    const e1 = edgesAt(next);
    quad(tint, point(along, e0.inner, 0.02), point(along, e0.outer, 0.02), point(next, e1.outer, 0.02), point(next, e1.inner, 0.02));
    quad(lines, point(along, e0.inner, 0.035), point(along, e0.inner + lineW, 0.035), point(next, e1.inner + lineW, 0.035), point(next, e1.inner, 0.035));
    quad(lines, point(along, e0.outer - lineW, 0.035), point(along, e0.outer, 0.035), point(next, e1.outer, 0.035), point(next, e1.outer - lineW, 0.035));
  }
  push(tint, decal(0x5b2a86, -2, 0.45));
  push(lines, decal(0x38bdf8, -4));

  const chevrons: number[] = [];
  for (let along = start + 1.5; along < end - 4; along += 5.5) {
    const e = edgesAt(along + 1.5);
    const span = e.outer - e.inner;
    if (span < 3) continue;
    const count = span > 14 ? 2 : 1;
    const slot = span / count;
    for (let k = 0; k < count; k += 1) {
      const center = e.inner + slot * (k + 0.5);
      const arm = Math.min(4.2, slot * 0.5 - 0.8);
      const depth = 2.2;
      const thick = 0.95;
      const tip = along + depth;
      quad(chevrons, point(along, center - arm, 0.05), point(tip, center, 0.05), point(tip + thick, center, 0.05), point(along + thick, center - arm, 0.05));
      quad(chevrons, point(tip, center, 0.05), point(along, center + arm, 0.05), point(along + thick, center + arm, 0.05), point(tip + thick, center, 0.05));
    }
  }
  push(chevrons, decal(0xffe600, -5));
  root.add(group);
}

function addBlackholeGates(root: THREE.Group, track: TrackRuntime, network: NonNullable<TrackRuntime["pitNetwork"]>): THREE.InstancedMesh[] {
  const bulbs: THREE.InstancedMesh[] = [];
  const bulbGeo = new THREE.SphereGeometry(0.11, 6, 4);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bulbMatrix = new THREE.Matrix4();
  const steel = new THREE.MeshStandardMaterial({ color: 0x2e3440, roughness: 0.55, metalness: 0.42 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc89b3c, roughness: 0.32, metalness: 0.72, emissive: 0x8a6420, emissiveIntensity: 0.28 });
  applyMetalGrain(steel, 0.4);
  applyMetalGrain(gold, 0.18);
  applyEmissiveNoise(gold, 0x7c5cff, 0.22, 0.45);
  const tunnelMat = createTunnelMaterial(7);
  const roadMat = surfaceMaterial(guideAsphalt(), { bumpScale: 0.04, metalness: 0.03, roughness: 1, envMapIntensity: 0.3 });
  roadMat.polygonOffset = true;
  roadMat.polygonOffsetFactor = -1;
  roadMat.polygonOffsetUnits = -1;
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, roughness: 0.42, metalness: 0.12, emissive: 0x8a6420, emissiveIntensity: 0.18 });
  const innerW = pitApproachWidthOf(track);
  const innerH = PIT_ARCH_INNER_HEIGHT;
  const frameT = 0.42;
  const archSquash = 0.5;
  const changeSignMats = { left: createPitChangeSignMaterial("left"), right: createPitChangeSignMaterial("right") };
  for (const lane of network.lanes) {
    const end = lane.approachSamples[lane.approachSamples.length - 1];
    if (!end) continue;
    const yaw = Math.atan2(end.tx, end.tz);
    const gate = new THREE.Group();
    gate.position.set(end.x, end.y, end.z);
    gate.rotation.y = yaw;
    gate.userData.pitTunnel = true;
    const mouth = lane.approachSamples[0];
    if (mouth) {
      const side = lane.entrySide === "left" ? 1 : -1;
      const half = track.def.roadHalfWidth;
      const mouthS = lane.entryTrackT * track.length - lane.approachLength;
      // Seamless V-funnel asphalt fill from main road edge to flared outer pit wall (no Z-fighting, unified gray asphalt).
      const wedgePos: number[] = [];
      const wedgeUv: number[] = [];
      const wedgeIdx: number[] = [];
      const wedgeSteps = 18;
      for (let w = 0; w <= wedgeSteps; w += 1) {
        const along = (w / wedgeSteps) * (PIT_DIVIDER_START_AHEAD + 4);
        const f = frameAt(track, mouthS + along);
        const innerLat = side * (half - 1.2);
        const outerLat = side * (half + pitForkShift(track) + pitOuterWiden(along, track) + 0.16);
        const wedgeLift = ROAD_SURFACE_LIFT + (track.def.id === "forest" || track.def.id === "ice" ? 0.03 : -0.003);
        wedgePos.push(
          f.x + f.nx * innerLat, f.y + wedgeLift, f.z + f.nz * innerLat,
          f.x + f.nx * outerLat, f.y + wedgeLift, f.z + f.nz * outerLat,
        );
        wedgeUv.push(0, along / 12, 1, along / 12);
      }
      for (let w = 0; w < wedgeSteps; w += 1) {
        const a = w * 2;
        if (side < 0) wedgeIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        else wedgeIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const wedgeGeo = new THREE.BufferGeometry();
      wedgeGeo.setAttribute("position", new THREE.Float32BufferAttribute(wedgePos, 3));
      wedgeGeo.setAttribute("uv", new THREE.Float32BufferAttribute(wedgeUv, 2));
      wedgeGeo.setIndex(wedgeIdx);
      wedgeGeo.computeVertexNormals();
      const wedge = new THREE.Mesh(wedgeGeo, roadMat);
      wedge.userData.driveSurface = true;
      root.add(wedge);

      // Slanted 3D sliding guide barrier shown ONLY when pit has already been used this lap (비스듬한 슬라이딩 유도벽).
      const barrierFrom = 0.6;
      const barrierSpan = PIT_DIVIDER_START_AHEAD - barrierFrom;
      const barrierEnd = pitDividerColliderOffset(track) + 0.25;
      const barrierLat = (u: number): number => {
        const wall = half + pitForkShift(track) + pitOuterWiden(barrierFrom + barrierSpan * u, track);
        const slant = barrierEnd + 0.8 * (1 - u);
        return Math.max(barrierEnd, Math.min(slant, wall - 0.3));
      };
      const barrierStrip = (width: number, y0: number, y1: number): THREE.BufferGeometry => {
        const positions: number[] = [];
        const uvs: number[] = [];
        const indices: number[] = [];
        const steps = 28;
        for (let i = 0; i <= steps; i += 1) {
          const u = i / steps;
          const along = barrierFrom + barrierSpan * u;
          const f = frameAt(track, mouthS + along);
          const lat = barrierLat(u);
          const base = f.y + ROAD_SURFACE_LIFT;
          const corners: [number, number][] = [[lat - width * 0.5, y0], [lat - width * 0.5, y1], [lat + width * 0.5, y1], [lat + width * 0.5, y0]];
          corners.forEach(([c, y], k) => {
            positions.push(f.x + f.nx * side * c, base + y, f.z + f.nz * side * c);
            uvs.push(along / 4, k === 1 || k === 2 ? 1 : 0);
          });
          if (i === 0) continue;
          const a = (i - 1) * 4;
          const b = i * 4;
          for (let k = 0; k < 4; k += 1) {
            const n = (k + 1) % 4;
            indices.push(a + k, b + k, a + n, a + n, b + k, b + n);
          }
        }
        const last = steps * 4;
        indices.push(0, 1, 2, 0, 2, 3, last, last + 2, last + 1, last, last + 3, last + 2);
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        return geometry;
      };
      const midF = frameAt(track, mouthS + barrierFrom + barrierSpan * 0.5);
      const midLat = side * barrierLat(0.5);
      const spentGroup = new THREE.Group();
      spentGroup.userData.spentPitBarrier = true;
      spentGroup.userData.pitForkKeep = true;
      spentGroup.visible = false;
      const spentStripeMap = canvasTexture((ctx, width, height) => {
        ctx.fillStyle = "#2A1648";
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = "#FFB830";
        for (let x = -height; x < width + height; x += 44) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + 22, 0);
          ctx.lineTo(x + 22 - height, height);
          ctx.lineTo(x - height, height);
          ctx.closePath();
          ctx.fill();
        }
      }, 256, 64, "spent-stripe");
      const spentWallMat = new THREE.MeshStandardMaterial({
        map: spentStripeMap,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.45,
        roughness: 0.32,
        metalness: 0.16,
        side: THREE.DoubleSide,
      });
      const spentBeam = new THREE.Mesh(barrierStrip(0.36, 0, SIDE_FENCE_HEIGHT * 0.92), spentWallMat);
      spentBeam.userData.pitForkKeep = true;
      spentGroup.add(spentBeam);
      const neonTop = new THREE.Mesh(
        barrierStrip(0.42, SIDE_FENCE_HEIGHT * 0.94 - 0.07, SIDE_FENCE_HEIGHT * 0.94 + 0.07),
        new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide }),
      );
      neonTop.userData.pitForkKeep = true;
      spentGroup.add(neonTop);
      const spentLabelMap = canvasTexture((ctx, width, height) => {
        ctx.fillStyle = "#1E1238";
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = "#FFD166";
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, width - 16, height - 16);
        ctx.fillStyle = "#FFE566";
        ctx.font = "900 44px Malgun Gothic, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("◀ 이번 랩 피트 완료 · 트랙 유도", width * 0.5, height * 0.52);
      }, 640, 96, "spent-label");
      const spentSign = new THREE.Mesh(
        new THREE.PlaneGeometry(5.8, 0.92),
        new THREE.MeshBasicMaterial({ map: spentLabelMap, side: THREE.DoubleSide }),
      );
      spentSign.position.set(midF.x + midF.nx * midLat, midF.y + ROAD_SURFACE_LIFT + SIDE_FENCE_HEIGHT + 0.65, midF.z + midF.nz * midLat);
      spentSign.rotation.y = Math.atan2(-midF.tx, -midF.tz);
      spentSign.userData.pitForkKeep = true;
      spentGroup.add(spentSign);
      root.add(spentGroup);
    }
    const pitWidth = pitApproachWidthOf(track);
    const pitLift = ROAD_SURFACE_LIFT + (track.def.id === "forest" || track.def.id === "ice" ? 0.03 : 0);
    if (track.def.id === "ice") {
      const side = lane.entrySide === "left" ? 1 : -1;
      const mouthS = lane.entryTrackT * track.length - lane.approachLength;
      for (let back = 150; back >= 6; back -= 8) {
        const frame = frameAt(track, mouthS - back);
        if (nearIceLoopRail(track, frame.s, 8)) continue;
        if (driveCorridor(track, frame.s).lane) continue;
        const guide = new THREE.Mesh(
          new THREE.ConeGeometry(0.38, 0.95, 3),
          new THREE.MeshBasicMaterial({ color: back % 16 < 8 ? 0xc084fc : 0x5eead4, transparent: true, opacity: 0.9 }),
        );
        guide.rotation.x = Math.PI / 2;
        guide.rotation.y = Math.atan2(frame.tx, frame.tz);
        const lat = side * (track.def.roadHalfWidth - 1.55);
        guide.position.set(frame.x + frame.nx * lat, frame.y + pitLift + 0.04, frame.z + frame.nz * lat);
        guide.userData.icePitGuide = true;
        guide.userData.visualOnly = true;
        guide.visible = false;
        root.add(guide);
      }
    }
    addRoadRibbon(root, lane.approachSamples.filter((sample) => sample.s >= PIT_DIVIDER_START_AHEAD - 2), pitWidth * 0.5, roadMat, pitLift);
    addPitEntryGuides(root, track, lane, pitLift);
    for (let i = 1; i < lane.approachSamples.length; i += 1) {
      const a = lane.approachSamples[i - 1];
      const b = lane.approachSamples[i];
      const span = Math.hypot(b.x - a.x, b.z - a.z);
      const inner = lane.entrySide === "right" ? 1 : -1;
      if (a.s >= PIT_DIVIDER_START_AHEAD && a.s < lane.approachLength - PIT_PORTAL_OPEN_M) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, span + 0.08), curbMat);
        curb.position.set(
          (a.x + b.x) * 0.5 + a.nx * inner * (pitWidth * 0.5 - 0.12),
          (a.y + b.y) * 0.5 + ROAD_SURFACE_LIFT + 0.12,
          (a.z + b.z) * 0.5 + a.nz * inner * (pitWidth * 0.5 - 0.12),
        );
        curb.rotation.y = Math.atan2(b.tx, b.tz);
        curb.userData.pitDivider = true;
        root.add(curb);
      }
      if (track.def.id === "ice" && a.s >= 4 && i % 2 === 0) {
        const guide = new THREE.Mesh(
          new THREE.ConeGeometry(0.42, 1.05, 3),
          new THREE.MeshBasicMaterial({ color: i % 4 === 0 ? 0xc084fc : 0x5eead4, transparent: true, opacity: 0.92 }),
        );
        guide.rotation.x = Math.PI / 2;
        guide.rotation.y = Math.atan2(b.tx, b.tz);
        guide.position.set((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 + pitLift + 0.04, (a.z + b.z) * 0.5);
        guide.userData.icePitGuide = true;
        guide.userData.visualOnly = true;
        guide.visible = false;
        root.add(guide);
      }
    }
    const postH = innerH;
    for (const mark of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(frameT, postH, frameT * 1.4), steel);
      post.position.set(mark * (innerW * 0.5 + frameT * 0.5), postH * 0.5, 0);
      gate.add(post);
      const goldLine = new THREE.Mesh(new THREE.BoxGeometry(0.04, postH * 0.92, 0.04), gold);
      goldLine.position.set(mark * (innerW * 0.5 + frameT * 0.15), postH * 0.5, frameT * 0.55);
      gate.add(goldLine);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(innerW + frameT * 2.2, frameT, frameT * 1.5), steel);
    lintel.position.y = innerH + frameT * 0.4;
    gate.add(lintel);
    const goldTop = new THREE.Mesh(new THREE.BoxGeometry(innerW + frameT * 1.6, 0.035, 0.05), gold);
    goldTop.position.set(0, innerH + frameT * 0.15, frameT * 0.7);
    gate.add(goldTop);
    const outerArch = new THREE.Mesh(new THREE.TorusGeometry(innerW * 0.5 + frameT, 0.16, 8, 22, Math.PI), gold);
    outerArch.rotation.z = Math.PI;
    outerArch.scale.y = archSquash;
    outerArch.position.y = innerH * 0.42;
    gate.add(outerArch);
    const innerArch = new THREE.Mesh(new THREE.TorusGeometry(innerW * 0.5, 0.1, 8, 22, Math.PI), gold);
    innerArch.rotation.z = Math.PI;
    innerArch.scale.y = archSquash;
    innerArch.position.y = innerH * 0.42;
    gate.add(innerArch);
    const checkerMat = new THREE.MeshBasicMaterial({
      map: canvasTexture((ctx, width, height) => {
        const cell = 24;
        for (let y = 0; y < height; y += cell) {
          for (let x = 0; x < width; x += cell) {
            ctx.fillStyle = ((x / cell + y / cell) % 2) === 0 ? "#1A1D24" : "#EAECEF";
            ctx.fillRect(x, y, cell, cell);
          }
        }
      }, 256, 64, "pit-checker"),
    });
    const checkerTop = new THREE.Mesh(new THREE.BoxGeometry(innerW + frameT * 2, 0.28, 0.18), checkerMat);
    checkerTop.position.set(0, innerH + 0.55, 0.2);
    gate.add(checkerTop);
    const checkerBot = new THREE.Mesh(new THREE.BoxGeometry(innerW + frameT * 2, 0.22, 0.18), checkerMat);
    checkerBot.position.set(0, 0.16, 0.2);
    gate.add(checkerBot);
    const leds = new THREE.InstancedMesh(bulbGeo, bulbMat, 32);
    leds.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(32 * 3), 3);
    leds.instanceColor.setUsage(THREE.DynamicDrawUsage);
    for (let ring = 0; ring < 2; ring += 1) {
      for (let i = 0; i < 16; i += 1) {
        const angle = Math.PI + (i / 15) * Math.PI;
        const radius = ring === 0 ? innerW * 0.5 : innerW * 0.5 + frameT;
        leds.setMatrixAt(ring * 16 + i, bulbMatrix.makeTranslation(Math.cos(angle) * radius, innerH * 0.42 + Math.sin(angle) * radius * archSquash, 0.22));
      }
    }
    leds.computeBoundingSphere();
    gate.add(leds);
    bulbs.push(leds);
    const bannerW = Math.min(innerW * 0.55, 13.5);
    const bannerH = bannerW / PIT_CHANGE_SIGN_ASPECT;
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(bannerW, bannerH), changeSignMats[lane.entrySide]);
    banner.position.set(0, innerH + 0.8 + bannerH * 0.5, -0.3);
    banner.rotation.y = Math.PI;
    gate.add(banner);
    const bannerBack = new THREE.Mesh(new THREE.BoxGeometry(bannerW + 0.4, bannerH + 0.4, 0.3), steel);
    bannerBack.position.set(0, banner.position.y, -0.1);
    gate.add(bannerBack);
    const tunnel = new THREE.Mesh(new THREE.BoxGeometry(innerW, innerH, PIT_PORTAL_DEPTH), tunnelMat);
    tunnel.position.set(0, innerH * 0.5, PIT_PORTAL_DEPTH * 0.5);
    tunnel.userData.portalTunnel = true;
    gate.add(tunnel);
    for (let rib = 0; rib < 4; rib += 1) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(innerW * 0.42, 0.05, 6, 16, Math.PI), gold);
      ring.rotation.z = Math.PI;
      ring.scale.y = archSquash;
      ring.position.set(0, innerH * 0.42, 2.2 + rib * 2.6);
      gate.add(ring);
    }
    const glow = new THREE.Mesh(new THREE.CircleGeometry(innerW * 0.28, 18), portalShader());
    glow.scale.y = archSquash;
    glow.position.set(0, innerH * 0.42, 12.2);
    glow.userData.portalDisk = true;
    gate.add(glow);
    for (const wall of [-1, 1]) {
      const guideMap = canvasTexture((ctx, width, height) => {
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = "#FFE066";
        ctx.font = "800 64px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(wall < 0 ? ">>>>" : "<<<<", width * 0.5, height * 0.55);
      }, 256, 64, wall < 0 ? "pit-guide-l" : "pit-guide-r");
      const guide = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: guideMap, transparent: true, side: THREE.DoubleSide }));
      guide.position.set(wall * (innerW * 0.5 - 0.15), 1.35, 2.4);
      guide.rotation.y = wall > 0 ? -Math.PI / 2 : Math.PI / 2;
      gate.add(guide);
    }
    root.add(gate);
    const nearest = Math.hypot(gate.position.x - frameAt(track, lane.entryTrackT * track.length).x, gate.position.z - frameAt(track, lane.entryTrackT * track.length).z) - track.def.roadHalfWidth;
    console.info(`[pit-portal] P${lane.id} t=${lane.entryTrackT.toFixed(3)} side=${lane.entrySide} xz=(${gate.position.x.toFixed(1)}, ${gate.position.z.toFixed(1)}) inner=${innerW.toFixed(2)}x${innerH.toFixed(2)} approach=${lane.approachLength.toFixed(1)}x${pitApproachWidthOf(track).toFixed(2)} clear=${nearest.toFixed(2)} sep=${PIT_SEPARATOR_HEIGHT.toFixed(2)}`);
  }
  root.userData.pitPortals = true;
  const noop = (): void => undefined;
  batchStaticMeshes(root, root.children.filter((obj) => obj.userData.pitDivider && (obj as THREE.Mesh).material === curbMat), noop);
  for (const gate of root.children) {
    if (!gate.userData.pitTunnel) continue;
    batchStaticMeshes(gate, [...gate.children], noop);
  }
  const guides = root.children.filter((obj) => obj.userData.icePitGuide) as THREE.Mesh[];
  for (const hex of [0xc084fc, 0x5eead4]) {
    const list = guides.filter((guide) => (guide.material as THREE.MeshBasicMaterial).color.getHex() === hex);
    if (list.length === 0) continue;
    const material = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.9 });
    const batch = new THREE.InstancedMesh(new THREE.ConeGeometry(0.4, 1.0, 3), material, list.length);
    list.forEach((guide, index) => {
      guide.updateMatrix();
      batch.setMatrixAt(index, guide.matrix);
      guide.removeFromParent();
      guide.geometry.dispose();
      (guide.material as THREE.Material).dispose();
    });
    batch.computeBoundingSphere();
    batch.userData.icePitGuide = true;
    batch.userData.visualOnly = true;
    batch.visible = false;
    root.add(batch);
  }
  return bulbs;
}

export function buildPitHubView(track: TrackRuntime): { object: THREE.Group; occluders: THREE.Mesh[]; update: (time: number) => void } {
  const root = new THREE.Group();
  const network = track.pitNetwork;
  const chevrons: { mesh: THREE.Mesh; samples: PitRoadSample[]; offset: number }[] = [];
  const occluders: THREE.Mesh[] = [];
  if (!network) return { object: root, occluders, update: () => undefined };
  const slate = pitSlate();
  const floor = surfaceMaterial(slate, { bumpScale: 0.12, roughness: 1, metalness: 0.06, emissiveIntensity: 0.18 });
  const road = surfaceMaterial(slate, { bumpScale: 0.1, roughness: 1, metalness: 0.08, emissiveIntensity: 0.2 });
  floor.color.setHex(0x3a4554);
  road.color.setHex(0x334155);
  const rail = new THREE.MeshStandardMaterial({ color: 0x7dfff2, emissive: 0x39e0d0, emissiveIntensity: 1.1, roughness: 0.28, transparent: false, opacity: 1, depthWrite: true, side: THREE.FrontSide });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffd56a, emissive: 0xffc14a, emissiveIntensity: 0.8, roughness: 0.35 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.62 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.58 });
  const interior = new THREE.Group();
  interior.name = "pitHubInterior";
  interior.userData.pitHubInterior = true;
  const apron = new THREE.Mesh(new THREE.CylinderGeometry(network.hub.radius + 74, network.hub.radius + 74, 0.18, 24), floor);
  apron.position.set(network.hub.center.x, network.hub.groundY + ROAD_SURFACE_LIFT - 0.28, network.hub.center.z);
  apron.receiveShadow = true;
  apron.userData.driveSurface = true;
  interior.add(apron);
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(network.hub.radius, network.hub.radius, 0.28, 8), floor);
  plaza.position.set(network.hub.center.x, network.hub.groundY + ROAD_SURFACE_LIFT - 0.14, network.hub.center.z);
  plaza.receiveShadow = true;
  plaza.userData.driveSurface = true;
  interior.add(plaza);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.8, 7.2, 10), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5 }));
  tower.position.set(network.hub.center.x, network.hub.groundY + 3.6, network.hub.center.z);
  tower.castShadow = false;
  tower.material = (tower.material as THREE.MeshStandardMaterial).clone();
  (tower.material as THREE.MeshStandardMaterial).transparent = true;
  tower.userData.pitCinemaHide = true;
  tower.visible = false;
  interior.add(tower);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), gold);
  beacon.position.set(network.hub.center.x, network.hub.groundY + 7.5, network.hub.center.z);
  beacon.userData.pitCinemaHide = true;
  beacon.visible = false;
  interior.add(beacon);
  const hubSign = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 2.1), new THREE.MeshStandardMaterial({ map: signTexture("CENTRAL PIT", "#ffe08a"), roughness: 0.4, side: THREE.DoubleSide }));
  hubSign.position.set(network.hub.center.x, network.hub.groundY + 6.2, network.hub.center.z + 1.9);
  hubSign.userData.pitCinemaHide = true;
  hubSign.visible = false;
  interior.add(hubSign);
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + 0.4;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 6), pillarMat);
    pole.position.set(network.hub.center.x + Math.cos(angle) * 3.2, network.hub.groundY + 2.1, network.hub.center.z + Math.sin(angle) * 3.2);
    pole.userData.pitCinemaHide = true;
    pole.visible = false;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x39e0d0 : 0xffd56a, side: THREE.DoubleSide }));
    flag.position.set(pole.position.x + 0.7, network.hub.groundY + 3.7, pole.position.z);
    flag.userData.pitCinemaHide = true;
    flag.visible = false;
    interior.add(pole, flag);
  }
  const decor: PitHubDecor = buildPitHubDecor(network.hub);
  interior.add(decor.group);
  interior.userData.pitHubDecor = decor;

  for (const bay of network.hub.bays) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 11), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.62 }));
    pad.position.set(bay.x, bay.y + ROAD_SURFACE_LIFT + 0.02, bay.z);
    pad.userData.driveSurface = true;
    pad.rotation.y = Math.atan2(bay.forwardX, bay.forwardZ);
    interior.add(pad);
    const box = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.03, 9.2), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 }));
    box.position.set(bay.x, bay.y + 0.21, bay.z);
    box.rotation.y = pad.rotation.y;
    interior.add(box);
    const stop = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.04, 0.28), gold);
    stop.position.set(bay.x + bay.forwardX * 3.2, bay.y + 0.24, bay.z + bay.forwardZ * 3.2);
    stop.rotation.y = pad.rotation.y;
    interior.add(stop);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.22, 8.4), new THREE.MeshStandardMaterial({ color: 0x2f6f86, roughness: 0.45 }));
    roof.position.set(bay.x - bay.forwardX * 1.2, bay.y + 3.3, bay.z - bay.forwardZ * 1.2);
    roof.rotation.y = pad.rotation.y;
    roof.material = (roof.material as THREE.MeshStandardMaterial).clone();
    (roof.material as THREE.MeshStandardMaterial).transparent = true;
    roof.userData.pitCinemaHide = true;
    roof.userData.pitBay = bay.id;
    interior.add(roof);
    occluders.push(roof);
  }

  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.52 });
  let hubFence = 0;
  let hubOpen = 0;
  const fenceSteps = 96;
  const fenceItems: { x: number; y: number; z: number; yaw: number; len: number }[] = [];
  for (let i = 0; i < fenceSteps; i += 1) {
    const a0 = (i / fenceSteps) * Math.PI * 2;
    const a1 = ((i + 1) / fenceSteps) * Math.PI * 2;
    const mid = (a0 + a1) * 0.5;
    const open = network.pitHubBoundary.openings.some((opening) => {
      let delta = Math.abs(mid - opening.angle);
      delta = Math.min(delta, Math.PI * 2 - delta);
      return delta < opening.halfAngle;
    });
    if (open) {
      hubOpen += 1;
      continue;
    }
    const x0 = network.hub.center.x + Math.cos(a0) * network.hub.radius;
    const z0 = network.hub.center.z + Math.sin(a0) * network.hub.radius;
    const x1 = network.hub.center.x + Math.cos(a1) * network.hub.radius;
    const z1 = network.hub.center.z + Math.sin(a1) * network.hub.radius;
    const len = Math.hypot(x1 - x0, z1 - z0);
    fenceItems.push({
      x: (x0 + x1) * 0.5,
      y: network.hub.groundY + SIDE_FENCE_HEIGHT * 0.5,
      z: (z0 + z1) * 0.5,
      yaw: Math.atan2(x1 - x0, z1 - z0),
      len,
    });
    hubFence += 1;
  }
  if (fenceItems.length > 0) {
    const fenceMesh = new THREE.InstancedMesh(UNIT_BOX, fenceMat, fenceItems.length);
    fenceItems.forEach((item, index) => {
      writeInstance(fenceMesh, index, item, item.yaw, { x: 0.42, y: SIDE_FENCE_HEIGHT, z: item.len });
    });
    finishInstances(fenceMesh);
    fenceMesh.userData.hubFence = true;
    fenceMesh.userData.sideFence = true;
    interior.add(fenceMesh);
    occluders.push(fenceMesh);
  }
  root.add(interior);
  const keepInterior = (): void => undefined;
  batchStaticMeshes(interior, [...interior.children], keepInterior);
  batchStaticMeshes(root, root.children.filter((obj) => obj !== interior), keepInterior);
  console.info(`[pit-hub-fence] walls=${hubFence} openings=${hubOpen} expectedOpenings=${network.pitHubBoundary.openings.length}`);

  if (!USE_BLACKHOLE_PIT_TUNNEL) network.lanes.forEach((lane, laneIndex) => {
    const bounds = network.pitRoadBoundaries[laneIndex];
    addRoadRibbon(root, lane.entrySamples, ROAD_HALF, road, ROAD_SURFACE_LIFT);
    addRoadRibbon(root, lane.exitSamples, ROAD_HALF, road, ROAD_SURFACE_LIFT);
    addRail(root, track, lane.entrySamples, 1, rail, bounds.entry);
    addRail(root, track, lane.entrySamples, -1, rail, bounds.entry);
    addRail(root, track, lane.exitSamples, 1, rail, bounds.exit);
    addRail(root, track, lane.exitSamples, -1, rail, bounds.exit);
    addDeckSupports(root, track, lane.entrySamples, pillarMat, deckMat, occluders);
    addDeckSupports(root, track, lane.exitSamples, pillarMat, deckMat, occluders);
    for (const samples of [lane.entrySamples, lane.exitSamples]) {
      for (let i = 2; i < samples.length - 2; i += 3) {
        const sample = samples[i];
        const chevron = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 3), gold);
        chevron.rotation.x = Math.PI / 2;
        chevron.position.set(sample.x, sample.y + 0.12, sample.z);
        chevron.rotation.y = Math.atan2(sample.tx, sample.tz);
        root.add(chevron);
        chevrons.push({ mesh: chevron, samples, offset: i });
      }
    }
    const entryFrame = frameAt(track, lane.entryTrackT * track.length);
    const exitFrame = frameAt(track, lane.exitTrackT * track.length);
    const side = lane.entrySide === "left" ? 1 : -1;
    const inLabel = side > 0 ? "◀ PIT IN" : "PIT IN ▶";
    const inSign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.6), new THREE.MeshStandardMaterial({ map: signTexture(`${inLabel} · 3초 급행!`, "#7dfff2"), side: THREE.FrontSide, emissive: 0x145c58, emissiveIntensity: 0.45 }));
    inSign.position.set(entryFrame.x + entryFrame.nx * side * (track.def.roadHalfWidth + 1.4), entryFrame.y + SIDE_FENCE_HEIGHT + 1.3, entryFrame.z + entryFrame.nz * side * (track.def.roadHalfWidth + 1.4));
    inSign.rotation.y = Math.atan2(-entryFrame.tx, -entryFrame.tz);
    root.add(inSign);
    for (const gateSide of [-1, 1] as const) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, SIDE_FENCE_HEIGHT + 1.6, 10), rail);
      post.position.set(
        entryFrame.x + entryFrame.nx * side * (track.def.roadHalfWidth + 0.2) + entryFrame.tx * gateSide * (PIT_GATE_OPEN_WIDTH * 0.5),
        entryFrame.y + (SIDE_FENCE_HEIGHT + 1.6) * 0.5,
        entryFrame.z + entryFrame.nz * side * (track.def.roadHalfWidth + 0.2) + entryFrame.tz * gateSide * (PIT_GATE_OPEN_WIDTH * 0.5),
      );
      root.add(post);
    }
    const arch = new THREE.Mesh(new THREE.BoxGeometry(PIT_GATE_OPEN_WIDTH, 0.42, 0.42), gold);
    arch.position.set(entryFrame.x + entryFrame.nx * side * (track.def.roadHalfWidth + 0.2), entryFrame.y + SIDE_FENCE_HEIGHT + 1.5, entryFrame.z + entryFrame.nz * side * (track.def.roadHalfWidth + 0.2));
    arch.rotation.y = Math.atan2(entryFrame.tx, entryFrame.tz);
    root.add(arch);
    const archLabel = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.1), new THREE.MeshBasicMaterial({ map: signTexture("PIT IN ▶", "#ffffff"), side: THREE.FrontSide }));
    archLabel.position.copy(arch.position);
    archLabel.position.y += 0.7;
    archLabel.rotation.y = Math.atan2(-entryFrame.tx, -entryFrame.tz);
    root.add(archLabel);
    const outSign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.5), new THREE.MeshStandardMaterial({ map: signTexture("TRACK OUT · 3초 복귀!", "#ffe08a"), side: THREE.FrontSide }));
    const bay = network.hub.bays.find((item) => item.id === lane.id) ?? network.hub.bays[0];
    outSign.position.set(bay.x, bay.y + 4.4, bay.z);
    outSign.rotation.y = Math.atan2(-bay.forwardX, -bay.forwardZ);
    outSign.userData.pitCinemaHide = true;
    outSign.userData.pitBay = bay.id;
    root.add(outSign);
    const exitMark = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.8), new THREE.MeshBasicMaterial({ map: signTexture("TRACK OUT ▶", "#ffffff"), side: THREE.FrontSide }));
    exitMark.position.set(exitFrame.x + exitFrame.nx * side * (track.def.roadHalfWidth + 1.2), exitFrame.y + SIDE_FENCE_HEIGHT + 1.2, exitFrame.z + exitFrame.nz * side * (track.def.roadHalfWidth + 1.2));
    exitMark.rotation.y = Math.atan2(-exitFrame.tx, -exitFrame.tz);
    root.add(exitMark);
    const exitArch = new THREE.Mesh(new THREE.BoxGeometry(PIT_GATE_OPEN_WIDTH, 0.42, 0.42), gold);
    exitArch.position.set(exitFrame.x + exitFrame.nx * side * (track.def.roadHalfWidth + 0.15), exitFrame.y + SIDE_FENCE_HEIGHT + 1.45, exitFrame.z + exitFrame.nz * side * (track.def.roadHalfWidth + 0.15));
    exitArch.rotation.y = Math.atan2(exitFrame.tx, exitFrame.tz);
    root.add(exitArch);
    for (let i = 2; i < lane.approachSamples.length - 1; i += 2) {
      const sample = lane.approachSamples[i];
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 1.6), new THREE.MeshStandardMaterial({ color: i % 4 === 2 ? 0x3aa0ff : 0xffe14a, emissive: 0x224466, emissiveIntensity: 0.4 }));
      dash.position.set(sample.x, sample.y + 0.1, sample.z);
      dash.rotation.y = Math.atan2(sample.tx, sample.tz);
      root.add(dash);
    }
  });
  const gateBulbs = USE_BLACKHOLE_PIT_TUNNEL ? addBlackholeGates(root, track, network) : [];
  const bulbBase = new THREE.Color(0xffcf56);
  const bulbTint = new THREE.Color();
  const animated: THREE.Object3D[] = [];
  root.traverse((obj) => {
    const d = obj.userData;
    if (d.spentPitBarrier || d.pitEntryGuide || d.icePitGuide || d.portalDisk || d.portalTunnel || d.portalBits) animated.push(obj);
  });

  return {
    object: root,
    occluders,
    update(time: number) {
      if (interior.visible) {
        const decorView = interior.userData.pitHubDecor as PitHubDecor | undefined;
        decorView?.update(time, Boolean(interior.userData.pitCheerBoost));
      }
      const pulse = 0.7 + Math.sin(time * 5) * 0.35;
      gold.emissiveIntensity = pulse;
      for (const bulb of gateBulbs) {
        for (let index = 0; index < bulb.count; index += 1) {
          const phase = (time / 0.45 + index / 32) % 1;
          const glow = pitPortalSpent ? 0.35 : phase < 0.35 ? 2.2 : 0.55;
          bulb.setColorAt(index, bulbTint.copy(bulbBase).multiplyScalar(glow));
        }
        if (bulb.instanceColor) bulb.instanceColor.needsUpdate = true;
      }
      for (const obj of animated) {
        if (obj.userData.spentPitBarrier) {
          obj.visible = pitPortalSpent;
        }
        if (obj.userData.pitEntryGuide) {
          obj.visible = !pitPortalSpent;
        }
        if (obj.userData.icePitGuide) {
          obj.visible = icePitGuideOn;
          const mesh = obj as THREE.Mesh;
          const material = mesh.material as THREE.MeshBasicMaterial;
          material.opacity = 0.55 + Math.sin(time * 7 + mesh.position.x * 0.08) * 0.35;
        }
        const mesh = obj as THREE.Mesh;
        if (mesh.userData.portalDisk) {
          const material = mesh.material as THREE.ShaderMaterial;
          material.uniforms.uTime.value = time;
          material.uniforms.uDim.value = pitPortalSpent ? 1 : 0;
        }
        if (mesh.userData.portalTunnel) {
          (mesh.material as THREE.ShaderMaterial).uniforms.uDim.value = pitPortalSpent ? 1 : 0;
        }
        const points = obj as THREE.Points;
        if (points.userData.portalBits) {
          const attr = points.geometry.getAttribute("position") as THREE.BufferAttribute;
          for (let i = 0; i < attr.count; i += 1) {
            const spin = time * 1.7 + i * 0.4;
            const radius = 0.35 + ((i * 0.17 + time * 0.35) % 1) * 0.9;
            attr.setXYZ(i, Math.cos(spin) * radius, 1.7 + Math.sin(spin) * radius * 0.8, 0.05);
          }
          attr.needsUpdate = true;
          (points.material as THREE.PointsMaterial).opacity = pitPortalSpent ? 0.28 : 0.9;
        }
      }
      for (const chevron of chevrons) {
        const travel = (chevron.offset + time * 8) % chevron.samples.length;
        const index = Math.floor(travel) % chevron.samples.length;
        const sample = chevron.samples[index];
        chevron.mesh.position.set(sample.x, sample.y + 0.14, sample.z);
        chevron.mesh.rotation.y = Math.atan2(sample.tx, sample.tz);
      }
    },
  };
}

export type PitCutsceneKind = "enter" | "exit";

export interface PitCutsceneController {
  unlock: () => void;
  lockPlayback: () => void;
  play: (kind: PitCutsceneKind, allowSound: boolean) => void;
  flashThenPlayExit: (allowSound: boolean) => void;
  update: (dt: number) => void;
  reset: () => void;
  abort: () => void;
  whiteout: () => number;
  consumeDone: () => PitCutsceneKind | null;
  holdingWhite: () => boolean;
  whiteHoldMs: () => number;
  releaseWhiteout: () => void;
  setTunnelStartHandler: (handler: ((kind: PitCutsceneKind) => void) | null) => void;
}

function pitVideoUrl(): string {
  const base = import.meta.env.BASE_URL || "./";
  return `${base}${PIT_VIDEO_PATH}`;
}

function pitTunnelDuration(video: HTMLVideoElement): number {
  return Number.isFinite(video.duration) && video.duration > 0 ? video.duration : PIT_TUNNEL_DURATION_FALLBACK_SEC;
}

function lockPitTunnelVideo(video: HTMLVideoElement): void {
  const rate = PIT_TUNNEL_PLAYBACK_RATE;
  video.muted = true;
  video.defaultMuted = true;
  video.volume = 0;
  video.playsInline = true;
  video.defaultPlaybackRate = rate;
  video.playbackRate = rate;
  video.preload = "auto";
  video.setAttribute("muted", "");
  video.setAttribute("playsinline", "");
  video.setAttribute("webkit-playsinline", "");
}

let pitTunnelSoundHandler: ((kind: PitCutsceneKind) => void) | null = null;

function onPitTunnelSoundStart(kind: PitCutsceneKind): void {
  // pit-tunnel.mp4 stays muted; custom SFX is played by the Web Audio bank.
  pitTunnelSoundHandler?.(kind);
}

export function createPitCutscene(): PitCutsceneController {
  const video = document.getElementById("pit-cutscene-video") as HTMLVideoElement | null;
  const overlay = document.getElementById("pit-whiteout-overlay");
  if (video) {
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.playsInline = true;
    video.preload = "auto";
    lockPitTunnelVideo(video);
    video.src = pitVideoUrl();
    video.load();
    lockPitTunnelVideo(video);
  }

  let kind: PitCutsceneKind | null = null;
  let wallElapsed = 0;
  let wallMark = 0;
  let fadeLeft = 0;
  let fadeDur = PIT_ENTER_WHITEOUT_FADE_SEC;
  let flashLeft = 0;
  let pendingExitSound = false;
  let white = 0;
  let done: PitCutsceneKind | null = null;
  let finishing = false;
  let playStarted = false;
  let holdSwitch = false;
  let holdFrames = 0;
  let waitingRelease = false;
  let waitingSince = 0;
  let lastVideoTime = -1;
  let stallSec = 0;

  const setWhite = (value: number): void => {
    white = Math.max(0, Math.min(1, value));
    if (overlay) overlay.style.opacity = String(white);
  };

  const hideVideo = (): void => {
    if (!video) return;
    video.pause();
    video.classList.remove("is-on");
  };

  const beginHoldSwitch = (): void => {
    if (!kind || finishing) return;
    finishing = true;
    hideVideo();
    setWhite(1);
    holdSwitch = true;
    holdFrames = 2;
    waitingRelease = false;
    fadeLeft = 0;
  };

  const beginFallback = (): void => beginHoldSwitch();

  const finishFade = (): void => {
    kind = null;
    finishing = false;
    playStarted = false;
    holdSwitch = false;
    holdFrames = 0;
    waitingRelease = false;
    fadeLeft = 0;
    setWhite(0);
    hideVideo();
  };

  video?.addEventListener("ended", () => beginHoldSwitch());
  video?.addEventListener("error", () => beginFallback());
  video?.addEventListener("loadedmetadata", () => {
    if (video) lockPitTunnelVideo(video);
  });
  video?.addEventListener("playing", () => {
    if (video) lockPitTunnelVideo(video);
  });

  const startPlayback = (next: PitCutsceneKind, _allowSound: boolean): void => {
    kind = next;
    wallElapsed = 0;
    wallMark = performance.now();
    fadeLeft = 0;
    finishing = false;
    playStarted = false;
    holdSwitch = false;
    holdFrames = 0;
    waitingRelease = false;
    lastVideoTime = -1;
    stallSec = 0;
    done = null;
    setWhite(0);
    if (!video) {
      onPitTunnelSoundStart(next);
      beginFallback();
      return;
    }
    video.classList.add("is-on");
    lockPitTunnelVideo(video);
    video.currentTime = 0;
    video.playbackRate = PIT_TUNNEL_PLAYBACK_RATE;
    onPitTunnelSoundStart(next);
    const attempt = video.play();
    if (attempt) {
      void attempt.then(() => {
        playStarted = true;
        lockPitTunnelVideo(video);
      }).catch(() => beginFallback());
    } else {
      playStarted = true;
      lockPitTunnelVideo(video);
    }
  };

  return {
    unlock() {
      if (!video) return;
      lockPitTunnelVideo(video);
      const attempt = video.play();
      const reset = (): void => {
        video.pause();
        video.currentTime = 0;
        video.classList.remove("is-on");
        lockPitTunnelVideo(video);
      };
      if (attempt) void attempt.then(reset).catch(reset);
      else reset();
    },
    lockPlayback() {
      if (video) lockPitTunnelVideo(video);
    },
    play(next, allowSound) {
      flashLeft = 0;
      startPlayback(next, allowSound);
    },
    flashThenPlayExit(allowSound) {
      pendingExitSound = allowSound;
      flashLeft = PIT_EXIT_FLASH_SEC;
      setWhite(1);
    },
    update(dt) {
      const now = performance.now();
      if (kind && !finishing) wallElapsed += Math.max(0, (now - wallMark) / 1000);
      wallMark = now;
      if (kind && video?.paused && playStarted && !finishing) {
        lockPitTunnelVideo(video);
        void video.play().then(() => lockPitTunnelVideo(video)).catch(() => beginFallback());
      }
      if (flashLeft > 0) {
        flashLeft = Math.max(0, flashLeft - dt);
        setWhite(1);
        if (flashLeft <= 0) startPlayback("exit", pendingExitSound);
        return;
      }
      if (!kind) {
        if (fadeLeft <= 0 && white > 0 && !finishing) setWhite(0);
        return;
      }
      if (holdSwitch) {
        setWhite(1);
        holdFrames -= 1;
        if (holdFrames <= 0) {
          holdSwitch = false;
          waitingRelease = true;
          waitingSince = performance.now();
          done = kind;
        }
        return;
      }
      if (waitingRelease) {
        setWhite(1);
        return;
      }
      if (fadeLeft > 0 || finishing) {
        if (!finishing) return;
        fadeLeft = Math.max(0, fadeLeft - dt);
        setWhite(fadeDur <= 0 ? 0 : fadeLeft / fadeDur);
        if (fadeLeft <= 0) finishFade();
        return;
      }
      const rate = PIT_TUNNEL_PLAYBACK_RATE;
      const dur = video ? pitTunnelDuration(video) : PIT_TUNNEL_DURATION_FALLBACK_SEC;
      const expectedRealSec = dur / rate;
      const timeout = Math.max(PIT_TUNNEL_FALLBACK_MIN_SEC, expectedRealSec + PIT_TUNNEL_FALLBACK_PAD_SEC);
      if (!video || video.error || wallElapsed >= timeout) {
        beginFallback();
        return;
      }
      if (!playStarted && wallElapsed >= 0.4) {
        beginFallback();
        return;
      }
      if (playStarted && video.readyState < 2 && wallElapsed >= 0.4) {
        beginFallback();
        return;
      }
      if (playStarted && video.readyState >= 2) {
        if (lastVideoTime >= 0 && Math.abs(video.currentTime - lastVideoTime) < 0.001) stallSec += dt;
        else stallSec = 0;
        lastVideoTime = video.currentTime;
        if (stallSec >= 1.2) {
          beginFallback();
          return;
        }
      }
      lockPitTunnelVideo(video);
      if (video.paused && playStarted && video.currentTime < dur - 0.05) {
        void video.play().then(() => lockPitTunnelVideo(video)).catch(() => beginFallback());
      }
      const whiteoutVideoWindow = PIT_TUNNEL_WHITEOUT_REAL_SEC * rate;
      const whiteoutStart = Math.max(dur * PIT_TUNNEL_WHITEOUT_MIN_RATIO, dur - whiteoutVideoWindow);
      if (video.currentTime < whiteoutStart) setWhite(0);
      else {
        const span = Math.max(0.05, dur - whiteoutStart);
        setWhite(Math.min(1, (video.currentTime - whiteoutStart) / span));
      }
    },
    reset() {
      kind = null;
      wallElapsed = 0;
      wallMark = 0;
      fadeLeft = 0;
      flashLeft = 0;
      finishing = false;
      playStarted = false;
      holdSwitch = false;
      holdFrames = 0;
      waitingRelease = false;
      lastVideoTime = -1;
      stallSec = 0;
      done = null;
      setWhite(0);
      hideVideo();
      if (video) {
        video.currentTime = 0;
        lockPitTunnelVideo(video);
      }
      if (overlay) overlay.style.opacity = "0";
    },
    abort() {
      this.reset();
    },
    whiteout: () => white,
    consumeDone() {
      const value = done;
      done = null;
      return value;
    },
    holdingWhite: () => waitingRelease,
    whiteHoldMs: () => (waitingRelease ? performance.now() - waitingSince : 0),
    releaseWhiteout() {
      if (!waitingRelease) return;
      waitingRelease = false;
      fadeDur = kind === "enter" ? PIT_ENTER_WHITEOUT_FADE_SEC : PIT_EXIT_WHITEOUT_FADE_SEC;
      fadeLeft = fadeDur;
      setWhite(1);
    },
    setTunnelStartHandler(handler) {
      pitTunnelSoundHandler = handler;
    },
  };
}

/** 피트 바톤터치로 캐릭터가 바뀌면 고유 스킬 쿨타임을 즉시 사용 가능 상태로 되돌린다. */
export function resetUniqueSkillOnBaton(): { cooldown: number; keepUltimateGauge: true } {
  return { cooldown: 0, keepUltimateGauge: true };
}
