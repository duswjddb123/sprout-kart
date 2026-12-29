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
  HAMSTER_FINAL_SEARCH_AHEAD,
  HAMSTER_FINAL_SEARCH_BEHIND,
  KART_METER,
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
  targetId: string;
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
  fallSec = (HAMSTER_METEOR_GIANT_FALL_MIN + HAMSTER_METEOR_GIANT_FALL_MAX) * 0.5,
  rand: () => number = Math.random,
): { s: number; d: number; targetId: string } {
  const origin = ownerProj(track, owner);
  const live = rivals.filter(finalTargetable);
  const aheadOf = (rival: KartBody) => loopDelta(rival.s, origin.s, track.length);
  let pack = aheadRivals(track, owner, live, HAMSTER_METEOR_GIANT_AHEAD_MIN - 8, HAMSTER_METEOR_GIANT_AHEAD_MAX + 12);
  if (pack.length === 0) pack = aheadRivals(track, owner, live, 0, HAMSTER_FINAL_SEARCH_AHEAD);
  if (pack.length === 0) pack = aheadRivals(track, owner, live, -HAMSTER_FINAL_SEARCH_BEHIND, 0);
  const lead = [...pack].sort((a, b) => aheadOf(b) - aheadOf(a))[0];
  if (lead) return { ...predictFinalImpact(track, lead, fallSec), targetId: lead.id };
  const along = HAMSTER_METEOR_GIANT_AHEAD_MIN + rand() * (HAMSTER_METEOR_GIANT_AHEAD_MAX - HAMSTER_METEOR_GIANT_AHEAD_MIN);
  const s = wrapTrackS(origin.s + along, track.length);
  return { s, d: clampMeteorD(track, s, origin.d * 0.35), targetId: "" };
}

function finalTargetable(rival: KartBody): boolean {
  return !rival.asleep && !rival.finished && rival.pitPhase === "none" && !rival.inPitLane && !rival.pitExpressing;
}

/** 낙하하는 동안 대상이 앞으로 달려 나가므로 착탄 시점의 위치를 미리 겨눈다. */
function predictFinalImpact(track: TrackRuntime, target: KartBody, remain: number): { s: number; d: number } {
  const proj = target.loopLocked
    ? { s: target.s, lateral: target.loopLat }
    : projectNear(track, target.x, target.z, target.s, target.y, Math.sin(target.yaw), Math.cos(target.yaw));
  const travel = target.tutorialDummy ? 0 : Math.max(0, target.speed) * Math.max(0, remain);
  const s = wrapTrackS(proj.s + travel, track.length);
  return { s, d: clampMeteorD(track, s, proj.lateral) };
}

/** 원격 유성처럼 대상 ID가 없을 때 착탄 예정 지점에 가장 가까운 상대를 찾는다. */
export function inferFinalTarget(track: TrackRuntime, meteor: HamsterMeteor, rivals: readonly KartBody[]): string {
  let best = "";
  let bestGap = HAMSTER_FINAL_BLAST_HALF_L * 1.5;
  for (const rival of rivals) {
    if (rival.id === meteor.ownerId || !finalTargetable(rival)) continue;
    const aim = predictFinalImpact(track, rival, meteor.fallSec - meteor.age);
    const gap = Math.hypot(loopDelta(aim.s, meteor.s, track.length), aim.d - meteor.d);
    if (gap < bestGap) {
      bestGap = gap;
      best = rival.id;
    }
  }
  return best;
}

/** 낙하 중 대상의 속도 변화를 반영해 착탄 지점을 따라가게 한다. */
export function trackFinalMeteor(track: TrackRuntime, meteor: HamsterMeteor, target: KartBody | undefined, dt: number): void {
  if (!target || meteor.impacted || target.id === meteor.ownerId || !finalTargetable(target)) return;
  const aim = predictFinalImpact(track, target, meteor.fallSec - meteor.age);
  const follow = 1 - Math.exp(-14 * dt);
  meteor.s = wrapTrackS(meteor.s + loopDelta(aim.s, meteor.s, track.length) * follow, track.length);
  meteor.d = clampMeteorD(track, meteor.s, meteor.d + (aim.d - meteor.d) * follow);
  const world = meteorWorld(track, meteor.s, meteor.d);
  meteor.x = world.x;
  meteor.y = world.y;
  meteor.z = world.z;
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
    targetId: "",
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

export const HAMSTER_FINAL_BLAST_HALF_W = HAMSTER_FINAL_BLAST_LATERAL_KM * KART_METER;
export const HAMSTER_FINAL_BLAST_HALF_L = HAMSTER_FINAL_BLAST_LONG_KM * KART_METER;

export function isFinalMeteor(meteor: HamsterMeteor): boolean {
  return meteor.kind === "giant" || meteor.index === HAMSTER_METEOR_GIANT_INDEX;
}

/** 마지막 유성 착탄 지점의 트랙 로컬 평면 축. 판정과 바닥 표시가 같은 축을 쓴다. */
export function finalBlastAxes(track: TrackRuntime, meteor: HamsterMeteor): { forwardX: number; forwardZ: number; rightX: number; rightZ: number; slope: number } {
  const frame = frameAt(track, meteor.s);
  const fLen = Math.hypot(frame.tx, frame.tz) || 1;
  const forwardX = frame.tx / fLen;
  const forwardZ = frame.tz / fLen;
  return { forwardX, forwardZ, rightX: -forwardZ, rightZ: forwardX, slope: frame.ty / fLen };
}

/** Rectangular blast aligned to the track's forward and right axes at the impact point. */
export function kartInFinalBlast(track: TrackRuntime, meteor: HamsterMeteor, body: KartBody): boolean {
  const casterId = meteor.ownerId;
  if (body.id === casterId || body.asleep || body.finished || body.pitExpressing) return false;
  const trackGap = loopDelta(body.s, meteor.s, track.length);
  // 위아래로 겹친 다른 층 구간만 트랙 진행 거리로 걸러낸다.
  if (Math.abs(trackGap) > HAMSTER_FINAL_BLAST_HALF_L + HAMSTER_FINAL_BLAST_HALF_W + 12) return false;
  if (iceLoopFrameAt(track, meteor.s) || body.loopLocked) {
    const lateral = body.loopLocked ? body.loopLat : projectNear(track, body.x, body.z, body.s, body.y).lateral;
    return Math.abs(lateral - meteor.d) <= HAMSTER_FINAL_BLAST_HALF_W && Math.abs(trackGap) <= HAMSTER_FINAL_BLAST_HALF_L;
  }
  const { forwardX, forwardZ, rightX, rightZ } = finalBlastAxes(track, meteor);
  const dx = body.x - meteor.x;
  const dz = body.z - meteor.z;
  const lateralDist = dx * rightX + dz * rightZ;
  const longitudinalDist = dx * forwardX + dz * forwardZ;
  return Math.abs(lateralDist) <= HAMSTER_FINAL_BLAST_HALF_W && Math.abs(longitudinalDist) <= HAMSTER_FINAL_BLAST_HALF_L;
}

export function rivalInMeteorRange(track: TrackRuntime, owner: KartBody, rival: KartBody): boolean {
  if (rival.id === owner.id || rival.asleep || rival.finished) return false;
  const ahead = loopDelta(rival.s, owner.s, track.length);
  return ahead >= 8 && ahead <= HAMSTER_METEOR_AHEAD_MAX;
}
