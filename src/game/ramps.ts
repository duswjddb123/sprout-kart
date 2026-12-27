import {
  BLUE_RAMP_BOOST_MULT,
  BLUE_RAMP_FLIGHT_SEC,
  RAMP_HEIGHT,
  RAMP_LENGTH,
  RAMP_WIDTH,
  DRIVE_SPEED,
  START_STAIR_CLEAR_SEC,
} from "../config/constants";
import { positiveMod } from "./math";
import { boundaryAt, frameAt, pitAt, projectNear, type TrackRuntime } from "./tracks/trackData";

export interface StairSpec {
  index: number;
  s: number;
  t: number;
  x: number;
  y: number;
  z: number;
  side: number;
}

export interface BoostRamp {
  s: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  length: number;
  width: number;
  height: number;
}

export interface StairPlan {
  deleted: StairSpec[];
  ramps: BoostRamp[];
}

function cliffSeat(track: TrackRuntime, index: number): StairSpec {
  const stride = Math.floor(track.length / 28);
  const s = index * stride;
  const frame = frameAt(track, s);
  const side = index % 2 === 0 ? -1 : 1;
  const extra = 34 + (index % 3) * 8;
  const min = track.def.roadHalfWidth + 18;
  const lat = side * (min + extra);
  let x = frame.x + frame.nx * lat;
  let z = frame.z + frame.nz * lat;
  const proj = projectNear(track, x, z, frame.s);
  if (Math.abs(proj.lateral) < min) {
    const fix = (proj.lateral >= 0 ? 1 : -1) * (min + extra);
    x = proj.frame.x + proj.frame.nx * fix;
    z = proj.frame.z + proj.frame.nz * fix;
  }
  return { index, s: frame.s, t: frame.s / track.length, x, y: frame.y, z, side };
}

export function listStairs(track: TrackRuntime): StairSpec[] {
  const stairs: StairSpec[] = [];
  for (let i = 0; i < 28; i += 1) stairs.push(cliffSeat(track, i));
  return stairs;
}

function rampBlocked(track: TrackRuntime, s: number): boolean {
  if (pitAt(track, s)) return true;
  const t = s / track.length;
  if (track.tunnel && t >= track.tunnel.t0 - 0.01 && t <= track.tunnel.t1 + 0.01) return true;
  return track.pits.some((pit) => Math.abs(pit.centerT - t) < 0.03);
}

function headingDelta(track: TrackRuntime, s: number, span: number): number {
  const a = frameAt(track, s);
  const b = frameAt(track, s + span);
  const dot = Math.max(-1, Math.min(1, a.tx * b.tx + a.tz * b.tz));
  return Math.acos(dot);
}

export function straightRunway(track: TrackRuntime, s: number, need: number): number {
  let traveled = 0;
  let cursor = s;
  while (traveled < need + 8) {
    if (rampBlocked(track, cursor)) return traveled;
    const bound = boundaryAt(track, cursor);
    if (!bound.hasLeftWall || !bound.hasRightWall) return traveled;
    if (headingDelta(track, cursor, 10) > 0.11) return traveled;
    const frame = frameAt(track, cursor);
    const ahead = frameAt(track, cursor + 8);
    if (Math.abs(ahead.y - frame.y) > 1.6) return traveled;
    cursor = positiveMod(cursor + 6, track.length);
    traveled += 6;
  }
  return traveled;
}

export function launchRunwayClear(track: TrackRuntime, s: number): boolean {
  const flight = DRIVE_SPEED * BLUE_RAMP_BOOST_MULT * BLUE_RAMP_FLIGHT_SEC;
  const need = RAMP_LENGTH + flight + 10;
  return straightRunway(track, s - RAMP_LENGTH * 0.5, need) >= need;
}

export function planStairs(track: TrackRuntime): StairPlan {
  const deleted: StairSpec[] = [];
  const ramps: BoostRamp[] = [];
  const stairs = listStairs(track);
  for (const stair of stairs) deleted.push(stair);
  const clear = DRIVE_SPEED * START_STAIR_CLEAR_SEC;
  for (let s = clear + 20; s < track.length - 20; s += 8) {
    if (!launchRunwayClear(track, s)) continue;
    if (ramps.some((ramp) => Math.abs(loopish(ramp.s, s, track.length)) < RAMP_LENGTH + DRIVE_SPEED * BLUE_RAMP_FLIGHT_SEC)) continue;
    const frame = frameAt(track, s);
    ramps.push({
      s,
      x: frame.x,
      y: frame.y,
      z: frame.z,
      tx: frame.tx,
      tz: frame.tz,
      nx: frame.nx,
      nz: frame.nz,
      length: RAMP_LENGTH,
      width: Math.min(RAMP_WIDTH, track.def.roadHalfWidth * 1.35),
      height: RAMP_HEIGHT,
    });
    if (ramps.length >= 6) break;
  }
  return { deleted, ramps };
}

function loopish(a: number, b: number, length: number): number {
  let delta = a - b;
  if (delta > length * 0.5) delta -= length;
  if (delta < -length * 0.5) delta += length;
  return delta;
}

export function rampHeightAt(ramp: BoostRamp, along: number): number {
  const u = Math.max(0, Math.min(1, along / ramp.length));
  if (u < 0.58) return (u / 0.58) * ramp.height;
  return ((1 - u) / 0.42) * ramp.height;
}

export function rampLocal(ramp: BoostRamp, x: number, z: number): { along: number; lat: number } {
  const dx = x - ramp.x;
  const dz = z - ramp.z;
  return {
    along: dx * ramp.tx + dz * ramp.tz + ramp.length * 0.5,
    lat: dx * ramp.nx + dz * ramp.nz,
  };
}

export function rampSurfaceY(track: TrackRuntime, x: number, z: number, latPad = 0): number | null {
  const isDesert = track.def.id === "forest";
  let best: number | null = null;
  for (const ramp of track.ramps) {
    const local = rampLocal(ramp, x, z);
    if (local.along < -0.4 || local.along > ramp.length + 0.4) continue;
    if (Math.abs(local.lat) > ramp.width * 0.5 + latPad) continue;
    const y = isDesert
      ? frameAt(track, ramp.s - ramp.length * 0.5 + Math.max(0, Math.min(ramp.length, local.along))).y + 0.06
      : ramp.y + rampHeightAt(ramp, local.along);
    if (best === null || y > best) best = y;
  }
  return best;
}

export function rampAt(track: TrackRuntime, x: number, z: number, latPad = 0): BoostRamp | null {
  for (const ramp of track.ramps) {
    const local = rampLocal(ramp, x, z);
    if (local.along >= 0 && local.along <= ramp.length && Math.abs(local.lat) <= ramp.width * 0.5 + latPad) return ramp;
  }
  return null;
}

export function rampSidePush(track: TrackRuntime, x: number, z: number, radius: number): { x: number; z: number } | null {
  if (track.def.id === "forest") return null;
  for (const ramp of track.ramps) {
    const local = rampLocal(ramp, x, z);
    if (local.along < -0.3 || local.along > ramp.length + 0.3) continue;
    const half = ramp.width * 0.5;
    const lat = Math.abs(local.lat);
    if (lat <= half + radius && lat >= half - 0.05) {
      const sign = local.lat >= 0 ? 1 : -1;
      const push = half + radius + 0.04 - lat;
      return { x: x + ramp.nx * sign * push, z: z + ramp.nz * sign * push };
    }
  }
  return null;
}
