import {
  HAMSTER_METEOR_COUNT,
  HAMSTER_METEOR_FALL_MAX,
  HAMSTER_METEOR_FALL_MIN,
  HAMSTER_METEOR_GAP_KM,
  HAMSTER_METEOR_HIT_KM,
  HAMSTER_METEOR_SPAN_KM,
  HAMSTER_METEOR_WALL_KM,
  HAMSTER_METEOR_WIDTH_KM,
  kartMeters,
} from "../config/constants";
import { driveCorridor } from "./pitHub";
import type { KartBody } from "./physics";
import { frameAt, loopDelta, projectNear, type TrackRuntime } from "./tracks/trackData";
import { clamp } from "./math";

export interface MeteorSchedule {
  spawn: number;
  fall: number;
}

export interface HamsterMeteor {
  id: string;
  ownerId: string;
  index: number;
  s: number;
  d: number;
  x: number;
  y: number;
  z: number;
  spawnAge: number;
  fallSec: number;
  age: number;
  impacted: boolean;
}

export interface HamsterBarrage {
  ownerId: string;
  age: number;
  nextIndex: number;
  schedule: MeteorSchedule[];
  lastS: number;
  lastD: number;
  hasLast: boolean;
  bands: number[];
}

export const HAMSTER_METEOR_RADIUS = kartMeters(1);
export const HAMSTER_METEOR_HIT_R = kartMeters(HAMSTER_METEOR_HIT_KM);
export const HAMSTER_METEOR_SPAN = kartMeters(HAMSTER_METEOR_SPAN_KM);
export const HAMSTER_METEOR_HALF_W = kartMeters(HAMSTER_METEOR_WIDTH_KM) * 0.5;
export const HAMSTER_METEOR_GAP = kartMeters(HAMSTER_METEOR_GAP_KM);

export function wrapTrackS(s: number, length: number): number {
  return ((s % length) + length) % length;
}

export function clampMeteorD(track: TrackRuntime, s: number, desiredD: number): number {
  const inset = kartMeters(HAMSTER_METEOR_WALL_KM);
  const corridor = driveCorridor(track, wrapTrackS(s, track.length));
  let minD = -corridor.rightWall + inset;
  let maxD = corridor.leftWall - inset;
  if (corridor.split && corridor.dividerLat !== null) {
    if (corridor.dividerLat < 0) minD = Math.max(minD, corridor.dividerLat + inset);
    else maxD = Math.min(maxD, corridor.dividerLat - inset);
  }
  if (minD > maxD) return (minD + maxD) * 0.5;
  return clamp(desiredD, minD, maxD);
}

export function meteorWorld(track: TrackRuntime, s: number, d: number): { x: number; y: number; z: number; tx: number; tz: number; nx: number; nz: number } {
  const frame = frameAt(track, wrapTrackS(s, track.length));
  return {
    x: frame.x + frame.nx * d,
    y: frame.y,
    z: frame.z + frame.nz * d,
    tx: frame.tx,
    tz: frame.tz,
    nx: frame.nx,
    nz: frame.nz,
  };
}

export function buildMeteorSchedule(rand: () => number = Math.random): MeteorSchedule[] {
  const raw: MeteorSchedule[] = [];
  let t = 0.15;
  for (let i = 0; i < HAMSTER_METEOR_COUNT; i += 1) {
    const fall = HAMSTER_METEOR_FALL_MIN + rand() * (HAMSTER_METEOR_FALL_MAX - HAMSTER_METEOR_FALL_MIN);
    raw.push({ spawn: t, fall });
    const interval = 0.62 + rand() * 0.06 + (rand() - 0.5) * 0.2;
    t += Math.max(0.52, interval);
  }
  const first = raw[0].spawn;
  const last = raw[raw.length - 1].spawn;
  const targetLast = 4.22 + rand() * 0.1;
  const span = Math.max(0.01, last - first);
  for (const item of raw) {
    item.spawn = 0.15 + ((item.spawn - first) / span) * (targetLast - 0.15);
  }
  raw[raw.length - 1].spawn = Math.min(4.35, Math.max(4.18, raw[raw.length - 1].spawn));
  return raw;
}

function shuffledBands(rand: () => number): number[] {
  const bands = [-1, -0.62, -0.28, 0.05, 0.38, 0.7, 1];
  for (let i = bands.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = bands[i];
    bands[i] = bands[j];
    bands[j] = tmp;
  }
  return bands;
}

export function startBarrage(ownerId: string, rand: () => number = Math.random): HamsterBarrage {
  return {
    ownerId,
    age: 0,
    nextIndex: 0,
    schedule: buildMeteorSchedule(rand),
    lastS: 0,
    lastD: 0,
    hasLast: false,
    bands: shuffledBands(rand),
  };
}

function bandAlong(band: number, rand: () => number): number {
  return (band + (rand() - 0.5) * 0.22) * HAMSTER_METEOR_SPAN;
}

export function pickMeteorTarget(
  track: TrackRuntime,
  owner: KartBody,
  prev: { s: number; d: number } | null,
  band = 0,
  rand: () => number = Math.random,
): { s: number; d: number } {
  const proj = projectNear(track, owner.x, owner.z, owner.s, owner.y, Math.sin(owner.yaw), Math.cos(owner.yaw));
  let best = { s: wrapTrackS(proj.s, track.length), d: clampMeteorD(track, proj.s, proj.lateral) };
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const along = clamp(bandAlong(band + attempt * 0.07, rand), -HAMSTER_METEOR_SPAN, HAMSTER_METEOR_SPAN);
    const s = wrapTrackS(proj.s + along, track.length);
    const lateral = clamp(proj.lateral + (rand() - 0.5) * HAMSTER_METEOR_HALF_W * 2, proj.lateral - HAMSTER_METEOR_HALF_W, proj.lateral + HAMSTER_METEOR_HALF_W);
    const d = clampMeteorD(track, s, lateral);
    best = { s, d };
    if (!prev) break;
    const ds = Math.abs(loopDelta(s, prev.s, track.length));
    const dd = Math.abs(d - prev.d);
    if (Math.hypot(ds, dd) >= HAMSTER_METEOR_GAP) break;
  }
  return best;
}

export function spawnMeteor(
  track: TrackRuntime,
  ownerId: string,
  index: number,
  s: number,
  d: number,
  spawnAge: number,
  fallSec: number,
): HamsterMeteor {
  const wrapped = wrapTrackS(s, track.length);
  const clamped = clampMeteorD(track, wrapped, d);
  const world = meteorWorld(track, wrapped, clamped);
  return {
    id: `${ownerId}-meteor-${index}`,
    ownerId,
    index,
    s: wrapped,
    d: clamped,
    x: world.x,
    y: world.y,
    z: world.z,
    spawnAge,
    fallSec,
    age: 0,
    impacted: false,
  };
}

export function kartHitByMeteor(track: TrackRuntime, meteor: HamsterMeteor, body: KartBody): boolean {
  if (body.id === meteor.ownerId || body.asleep || body.finished) return false;
  if (Math.abs(body.y - meteor.y) > 2.4) return false;
  const proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  const ds = loopDelta(proj.s, meteor.s, track.length);
  const dd = proj.lateral - meteor.d;
  return Math.hypot(ds, dd) <= HAMSTER_METEOR_HIT_R + body.radius * 0.15;
}

export function rivalInMeteorRange(track: TrackRuntime, owner: KartBody, rival: KartBody): boolean {
  if (rival.id === owner.id || rival.asleep || rival.finished) return false;
  return Math.abs(loopDelta(rival.s, owner.s, track.length)) <= HAMSTER_METEOR_SPAN;
}
