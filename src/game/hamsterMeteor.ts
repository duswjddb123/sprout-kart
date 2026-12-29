import {
  HAMSTER_METEOR_AHEAD_MAX,
  HAMSTER_METEOR_AHEAD_MIN,
  HAMSTER_METEOR_COUNT,
  HAMSTER_METEOR_FALL_MAX,
  HAMSTER_METEOR_FALL_MIN,
  HAMSTER_METEOR_GAP_KM,
  HAMSTER_METEOR_GIANT_AHEAD_MAX,
  HAMSTER_METEOR_GIANT_AHEAD_MIN,
  HAMSTER_METEOR_GIANT_FALL_MAX,
  HAMSTER_METEOR_GIANT_FALL_MIN,
  HAMSTER_METEOR_GIANT_HEIGHT_MAX,
  HAMSTER_METEOR_GIANT_HEIGHT_MIN,
  HAMSTER_METEOR_GIANT_HIT_KM,
  HAMSTER_METEOR_GIANT_INDEX,
  HAMSTER_METEOR_GIANT_SPAWN,
  HAMSTER_METEOR_HIT_KM,
  HAMSTER_METEOR_SMALL_GAP,
  HAMSTER_METEOR_SMALL_HEIGHT,
  HAMSTER_METEOR_SMALL_START,
  HAMSTER_METEOR_WALL_KM,
  HAMSTER_METEOR_WIDTH_KM,
  HAMSTER_FINAL_BLAST_LATERAL_KM,
  HAMSTER_FINAL_BLAST_LONG_KM,
  kartMeters,
} from "../config/constants";
import { driveCorridor } from "./pitHub";
import type { KartBody } from "./physics";
import { frameAt, loopDelta, projectNear, type TrackRuntime } from "./tracks/trackData";
import { iceLoopFrameAt } from "./tracks/iceLoop";
import { clamp } from "./math";

export type HamsterMeteorKind = "small" | "giant";

export interface MeteorSchedule {
  spawn: number;
  fall: number;
  kind: HamsterMeteorKind;
}

export interface HamsterMeteor {
  id: string;
  ownerId: string;
  index: number;
  kind: HamsterMeteorKind;
  s: number;
  d: number;
  x: number;
  y: number;
  z: number;
  spawnAge: number;
  fallSec: number;
  dropH: number;
  age: number;
  impacted: boolean;
  blastResolved: boolean;
  blastVictims: Set<string>;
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

export interface MeteorImpactEvent {
  type: HamsterMeteorKind;
  position: { x: number; y: number; z: number };
  radius: number;
  casterId: string;
}

export const HAMSTER_METEOR_RADIUS = kartMeters(1);
export const HAMSTER_METEOR_HIT_R = kartMeters(HAMSTER_METEOR_HIT_KM);
export const HAMSTER_METEOR_GIANT_HIT_R = kartMeters(HAMSTER_METEOR_GIANT_HIT_KM);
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

export function meteorHitRadius(kind: HamsterMeteorKind): number {
  return kind === "giant" ? HAMSTER_METEOR_GIANT_HIT_R : HAMSTER_METEOR_HIT_R;
}

export function buildMeteorSchedule(rand: () => number = Math.random): MeteorSchedule[] {
  const raw: MeteorSchedule[] = [];
  for (let i = 0; i < HAMSTER_METEOR_COUNT; i += 1) {
    const fall = HAMSTER_METEOR_FALL_MIN + rand() * (HAMSTER_METEOR_FALL_MAX - HAMSTER_METEOR_FALL_MIN);
    raw.push({ spawn: HAMSTER_METEOR_SMALL_START + i * HAMSTER_METEOR_SMALL_GAP, fall, kind: "small" });
  }
  raw.push({
    spawn: HAMSTER_METEOR_GIANT_SPAWN,
    fall: HAMSTER_METEOR_GIANT_FALL_MIN + rand() * (HAMSTER_METEOR_GIANT_FALL_MAX - HAMSTER_METEOR_GIANT_FALL_MIN),
    kind: "giant",
  });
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

function ownerProj(track: TrackRuntime, owner: KartBody): { s: number; d: number } {
  const proj = projectNear(track, owner.x, owner.z, owner.s, owner.y, Math.sin(owner.yaw), Math.cos(owner.yaw));
  return { s: wrapTrackS(proj.s, track.length), d: clampMeteorD(track, proj.s, proj.lateral) };
}

function aheadRivals(track: TrackRuntime, owner: KartBody, rivals: readonly KartBody[], minAhead: number, maxAhead: number): KartBody[] {
  const origin = ownerProj(track, owner);
  return rivals.filter((rival) => {
    if (rival.id === owner.id || rival.asleep || rival.finished) return false;
    const ahead = loopDelta(rival.s, origin.s, track.length);
    return ahead >= minAhead && ahead <= maxAhead;
  });
}

export function pickSmallMeteorTarget(
  track: TrackRuntime,
  owner: KartBody,
  rivals: readonly KartBody[],
  prev: { s: number; d: number } | null,
  band = 0,
  rand: () => number = Math.random,
): { s: number; d: number } {
  const origin = ownerProj(track, owner);
  const pack = aheadRivals(track, owner, rivals, HAMSTER_METEOR_AHEAD_MIN, HAMSTER_METEOR_AHEAD_MAX);
  if (pack.length > 0 && rand() < 0.72) {
    const rival = pack[Math.floor(rand() * pack.length)] ?? pack[0];
    const rivalProj = projectNear(track, rival.x, rival.z, rival.s, rival.y, Math.sin(rival.yaw), Math.cos(rival.yaw));
    const s = wrapTrackS(rival.s + (rand() - 0.5) * 3.2, track.length);
    const d = clampMeteorD(track, s, rivalProj.lateral);
    return { s, d };
  }
  let best = { s: wrapTrackS(origin.s + HAMSTER_METEOR_AHEAD_MIN, track.length), d: origin.d };
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const along = HAMSTER_METEOR_AHEAD_MIN + ((band + 1) * 0.5 + rand() * 0.18) * (HAMSTER_METEOR_AHEAD_MAX - HAMSTER_METEOR_AHEAD_MIN);
    const s = wrapTrackS(origin.s + clamp(along, HAMSTER_METEOR_AHEAD_MIN, HAMSTER_METEOR_AHEAD_MAX), track.length);
    const lateral = origin.d + band * HAMSTER_METEOR_HALF_W + (rand() - 0.5) * HAMSTER_METEOR_HALF_W;
    const d = clampMeteorD(track, s, lateral);
    best = { s, d };
    if (!prev) break;
    const ds = Math.abs(loopDelta(s, prev.s, track.length));
    const dd = Math.abs(d - prev.d);
    if (Math.hypot(ds, dd) >= HAMSTER_METEOR_GAP) break;
  }
  return best;
}

export function pickGiantMeteorTarget(
  track: TrackRuntime,
  owner: KartBody,
  rivals: readonly KartBody[],
  rand: () => number = Math.random,
): { s: number; d: number } {
  const origin = ownerProj(track, owner);
  const pack = aheadRivals(track, owner, rivals, HAMSTER_METEOR_GIANT_AHEAD_MIN - 8, HAMSTER_METEOR_GIANT_AHEAD_MAX + 12);
  if (pack.length > 0) {
    const lead = [...pack].sort((a, b) => loopDelta(b.s, origin.s, track.length) - loopDelta(a.s, origin.s, track.length))[0];
    if (lead) {
      const leadProj = projectNear(track, lead.x, lead.z, lead.s, lead.y, Math.sin(lead.yaw), Math.cos(lead.yaw));
      const s = wrapTrackS(lead.s, track.length);
      return { s, d: clampMeteorD(track, s, leadProj.lateral) };
    }
  }
  const along = HAMSTER_METEOR_GIANT_AHEAD_MIN + rand() * (HAMSTER_METEOR_GIANT_AHEAD_MAX - HAMSTER_METEOR_GIANT_AHEAD_MIN);
  const s = wrapTrackS(origin.s + along, track.length);
  return { s, d: clampMeteorD(track, s, origin.d * 0.35) };
}

export function spawnMeteor(
  track: TrackRuntime,
  ownerId: string,
  index: number,
  s: number,
  d: number,
  spawnAge: number,
  fallSec: number,
  kind: HamsterMeteorKind = index === HAMSTER_METEOR_GIANT_INDEX ? "giant" : "small",
  rand: () => number = Math.random,
): HamsterMeteor {
  const wrapped = wrapTrackS(s, track.length);
  const clamped = clampMeteorD(track, wrapped, d);
  const world = meteorWorld(track, wrapped, clamped);
  const dropH = kind === "giant"
    ? HAMSTER_METEOR_GIANT_HEIGHT_MIN + rand() * (HAMSTER_METEOR_GIANT_HEIGHT_MAX - HAMSTER_METEOR_GIANT_HEIGHT_MIN)
    : HAMSTER_METEOR_SMALL_HEIGHT;
  return {
    id: `${ownerId}-meteor-${index}`,
    ownerId,
    index,
    kind,
    s: wrapped,
    d: clamped,
    x: world.x,
    y: world.y,
    z: world.z,
    spawnAge,
    fallSec,
    dropH,
    age: 0,
    impacted: false,
    blastResolved: false,
    blastVictims: new Set(),
  };
}

export function kartHitByMeteor(track: TrackRuntime, meteor: HamsterMeteor, body: KartBody): boolean {
  if (body.id === meteor.ownerId || body.asleep || body.finished) return false;
  if (Math.abs(body.y - meteor.y) > 2.4) return false;
  const proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  const ds = loopDelta(proj.s, meteor.s, track.length);
  const dd = proj.lateral - meteor.d;
  return Math.hypot(ds, dd) <= meteorHitRadius(meteor.kind) + body.radius * 0.15;
}

export const HAMSTER_FINAL_BLAST_HALF_W = kartMeters(HAMSTER_FINAL_BLAST_LATERAL_KM);
export const HAMSTER_FINAL_BLAST_HALF_L = kartMeters(HAMSTER_FINAL_BLAST_LONG_KM);

export function isFinalMeteor(meteor: HamsterMeteor): boolean {
  return meteor.index === HAMSTER_METEOR_GIANT_INDEX;
}

/** Rectangular blast aligned to the track's forward and right axes at the impact point. */
export function kartInFinalBlast(track: TrackRuntime, meteor: HamsterMeteor, body: KartBody): boolean {
  const casterId = meteor.ownerId;
  if (body.id === casterId || body.asleep || body.finished || body.pitExpressing) return false;
  const loop = iceLoopFrameAt(track, meteor.s);
  if (loop) {
    const lx = body.x - meteor.x;
    const ly = body.y - meteor.y;
    const lz = body.z - meteor.z;
    const lateralDist = lx * loop.bx + ly * loop.by + lz * loop.bz;
    const longitudinalDist = lx * loop.tx + ly * loop.ty + lz * loop.tz;
    const lift = lx * loop.nx + ly * loop.ny + lz * loop.nz;
    return Math.abs(lift) <= 2.4 && Math.abs(lateralDist) <= HAMSTER_FINAL_BLAST_HALF_W && Math.abs(longitudinalDist) <= HAMSTER_FINAL_BLAST_HALF_L;
  }
  const frame = frameAt(track, meteor.s);
  const fLen = Math.hypot(frame.tx, frame.tz) || 1;
  const forwardX = frame.tx / fLen;
  const forwardZ = frame.tz / fLen;
  const rightX = -forwardZ;
  const rightZ = forwardX;
  const dx = body.x - meteor.x;
  const dz = body.z - meteor.z;
  const lateralDist = dx * rightX + dz * rightZ;
  const longitudinalDist = dx * forwardX + dz * forwardZ;
  const surfaceY = meteor.y + (frame.ty / fLen) * longitudinalDist;
  if (Math.abs(body.y - surfaceY) > 2.4) return false;
  return Math.abs(lateralDist) <= HAMSTER_FINAL_BLAST_HALF_W && Math.abs(longitudinalDist) <= HAMSTER_FINAL_BLAST_HALF_L;
}

export function rivalInMeteorRange(track: TrackRuntime, owner: KartBody, rival: KartBody): boolean {
  if (rival.id === owner.id || rival.asleep || rival.finished) return false;
  const ahead = loopDelta(rival.s, owner.s, track.length);
  return ahead >= 8 && ahead <= HAMSTER_METEOR_AHEAD_MAX;
}
