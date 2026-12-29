import {
  KART_METER,
  TANUKI_CHARGE_SEC,
  TANUKI_EXPLODE_AT,
  TANUKI_EXPLODE_FX_SEC,
  TANUKI_EXPLODE_RADIUS,
  TANUKI_GIANT_HEIGHT_SCALE_MAX,
  TANUKI_GIANT_HEIGHT_SCALE_MIN,
  TANUKI_GIANT_RADIUS_MAX,
  TANUKI_GIANT_RADIUS_MIN,
  TANUKI_GIANT_SCALE_MAX,
  TANUKI_GIANT_SCALE_MIN,
  TANUKI_HOLD_SEC,
  TANUKI_LOCK_FORWARD_KM,
  TANUKI_MERGE_SWELL_SEC,
  TANUKI_PULL_RATE_MERGED,
  TANUKI_PULL_RATE_SPLIT,
  TANUKI_SPAWN_FORWARD_KM,
  TANUKI_SPAWN_LATERAL_KM,
  TANUKI_SPLIT_RADIUS,
  TANUKI_SPLIT_SCALE,
  TANUKI_TWIN_SPLIT_SEC,
} from "../config/constants";
import { armTornadoPull, type KartBody } from "./physics";
import { frameAt, loopDelta, projectNear, type TrackRuntime } from "./tracks/trackData";
import { clamp } from "./math";

export const TANUKI_STORM_LIVE_SEC = TANUKI_EXPLODE_AT + TANUKI_EXPLODE_FX_SEC;
const TORNADO_DECK_GAP = 5;
/** 흡인된 카트가 한 점에 겹치지 않도록 중심 주변에 두는 [진행, 좌우] 자리. */
const TORNADO_SLOTS: readonly (readonly [number, number])[] = [
  [0, 0.5],
  [2.1, 0.6],
  [-2.1, 0.6],
  [4.1, 0.5],
  [-4.1, 0.5],
  [1, 1.9],
];

export type TanukiHitPhase = "split" | "merged";
export type TanukiStormPhase = "split" | "merged" | "charge" | "explode";

export interface TornadoAxis {
  x: number;
  y: number;
  z: number;
}

export interface TornadoHitCircle {
  phase: TanukiHitPhase;
  position: { x: number; y: number; z: number };
  tangent: TornadoAxis;
  right: TornadoAxis;
  radius: number;
  casterId: string;
}

export interface TornadoExplodeEvent {
  position: { x: number; y: number; z: number };
  tangent: TornadoAxis;
  right: TornadoAxis;
  radius: number;
  casterId: string;
  s: number;
  d: number;
  captured: ReadonlyMap<string, number>;
}

export interface TornadoSplitSample {
  side: -1 | 1;
  position: { x: number; y: number; z: number };
  radius: number;
  casterId: string;
}

export interface TanukiTornado {
  ownerId: string;
  castS: number;
  startS: number;
  endS: number;
  anchorS: number;
  anchorD: number;
  anchorSpeed: number;
  age: number;
  stealApplied: boolean;
  riseShaken: boolean;
  mergeShaken: boolean;
  exploded: boolean;
  pullNoted: Set<string>;
  captured: Map<string, number>;
}

export interface TornadoPose {
  x: number;
  y: number;
  z: number;
  s: number;
  d: number;
  yaw: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
}

export function wrapTrackS(s: number, length: number): number {
  return ((s % length) + length) % length;
}

export function spawnTanukiTornado(ownerId: string, castS: number, length: number, lateral = 0): TanukiTornado {
  const wrapped = wrapTrackS(castS, length);
  const lockS = wrapTrackS(wrapped + TANUKI_LOCK_FORWARD_KM * KART_METER, length);
  return {
    ownerId,
    castS: wrapped,
    startS: lockS,
    endS: lockS,
    anchorS: wrapped,
    anchorD: lateral,
    anchorSpeed: 0,
    age: 0,
    stealApplied: false,
    riseShaken: false,
    mergeShaken: false,
    exploded: false,
    pullNoted: new Set(),
    captured: new Map(),
  };
}

export function trackTornadoAnchor(storm: TanukiTornado, s: number, lateral: number, dt: number, speed = 0): void {
  storm.anchorS = s;
  storm.anchorSpeed = Math.max(0, speed);
  const follow = 1 - Math.exp(-8 * Math.max(0, dt));
  storm.anchorD += (lateral - storm.anchorD) * follow;
}

export function stormPhase(storm: TanukiTornado): TanukiStormPhase {
  if (storm.age < TANUKI_TWIN_SPLIT_SEC) return "split";
  if (storm.age < TANUKI_EXPLODE_AT) return "charge";
  return "explode";
}

function rush(u: number): number {
  const t = clamp(u, 0, 1);
  return 1 - (1 - t) * (1 - t);
}

export function tornadoForward(storm: TanukiTornado): number {
  if (storm.age >= TANUKI_TWIN_SPLIT_SEC) return TANUKI_LOCK_FORWARD_KM * KART_METER;
  const u = rush(storm.age / TANUKI_TWIN_SPLIT_SEC);
  return (TANUKI_SPAWN_FORWARD_KM + (TANUKI_LOCK_FORWARD_KM - TANUKI_SPAWN_FORWARD_KM) * u) * KART_METER;
}

export function splitLateral(track: TrackRuntime, storm: TanukiTornado, side: -1 | 1): number {
  const half = Math.max(1.4, track.def.roadHalfWidth - 1.6);
  const edge = Math.min(TANUKI_SPAWN_LATERAL_KM * KART_METER, half);
  const u = rush(storm.age / TANUKI_TWIN_SPLIT_SEC);
  return side * edge * (1 - u);
}

export function tornadoS(track: TrackRuntime, storm: TanukiTornado): number {
  return wrapTrackS(storm.anchorS + tornadoForward(storm), track.length);
}

export function mergeAge(storm: TanukiTornado): number {
  return storm.age - TANUKI_TWIN_SPLIT_SEC;
}

function swellScale(storm: TanukiTornado, min: number, max: number): number {
  const age = mergeAge(storm);
  if (age < 0) return TANUKI_SPLIT_SCALE;
  const swell = clamp(age / TANUKI_MERGE_SWELL_SEC, 0, 1);
  const back = swell - 1;
  const pop = 1 + 2.4 * back * back * back + 1.4 * back * back;
  const grow = clamp((age - TANUKI_MERGE_SWELL_SEC) / Math.max(0.01, TANUKI_HOLD_SEC - TANUKI_MERGE_SWELL_SEC), 0, 1);
  return TANUKI_SPLIT_SCALE + (min - TANUKI_SPLIT_SCALE) * pop + (max - min) * grow;
}

export function giantScale(storm: TanukiTornado): number {
  return swellScale(storm, TANUKI_GIANT_SCALE_MIN, TANUKI_GIANT_SCALE_MAX);
}

export function giantHeightScale(storm: TanukiTornado): number {
  return swellScale(storm, TANUKI_GIANT_HEIGHT_SCALE_MIN, TANUKI_GIANT_HEIGHT_SCALE_MAX);
}

export function giantRadius(storm: TanukiTornado): number {
  if (storm.age < TANUKI_TWIN_SPLIT_SEC) return TANUKI_SPLIT_RADIUS;
  const u = clamp((storm.age - TANUKI_TWIN_SPLIT_SEC) / TANUKI_HOLD_SEC, 0, 1);
  return TANUKI_GIANT_RADIUS_MIN + (TANUKI_GIANT_RADIUS_MAX - TANUKI_GIANT_RADIUS_MIN) * u;
}

function poseAt(track: TrackRuntime, s: number, d: number): TornadoPose {
  const frame = frameAt(track, s);
  return {
    x: frame.x + frame.nx * d,
    y: frame.y,
    z: frame.z + frame.nz * d,
    s,
    d,
    yaw: Math.atan2(frame.tx, frame.tz),
    tx: frame.tx,
    tz: frame.tz,
    nx: frame.nx,
    nz: frame.nz,
  };
}

function axesOf(pose: TornadoPose): { tangent: TornadoAxis; right: TornadoAxis } {
  return {
    tangent: { x: pose.tx, y: 0, z: pose.tz },
    right: { x: pose.nx, y: 0, z: pose.nz },
  };
}

export function tornadoWorld(track: TrackRuntime, storm: TanukiTornado): TornadoPose {
  return poseAt(track, tornadoS(track, storm), 0);
}

export function splitWorld(track: TrackRuntime, storm: TanukiTornado, side: -1 | 1): TornadoPose {
  return poseAt(track, tornadoS(track, storm), splitLateral(track, storm, side));
}

export function tornadoHitCircles(track: TrackRuntime, storm: TanukiTornado): TornadoHitCircle[] {
  if (storm.age >= TANUKI_EXPLODE_AT) return [];
  const phase = stormPhase(storm);
  if (phase === "split") {
    const left = splitWorld(track, storm, 1);
    const right = splitWorld(track, storm, -1);
    const leftAxes = axesOf(left);
    const rightAxes = axesOf(right);
    return [
      { phase: "split", position: { x: left.x, y: left.y, z: left.z }, ...leftAxes, radius: TANUKI_SPLIT_RADIUS, casterId: storm.ownerId },
      { phase: "split", position: { x: right.x, y: right.y, z: right.z }, ...rightAxes, radius: TANUKI_SPLIT_RADIUS, casterId: storm.ownerId },
    ];
  }
  const world = tornadoWorld(track, storm);
  return [{
    phase: "merged",
    position: { x: world.x, y: world.y, z: world.z },
    ...axesOf(world),
    radius: giantRadius(storm),
    casterId: storm.ownerId,
  }];
}

export function tornadoSplitSamples(track: TrackRuntime, storm: TanukiTornado): TornadoSplitSample[] {
  if (stormPhase(storm) !== "split") return [];
  const left = splitWorld(track, storm, 1);
  const right = splitWorld(track, storm, -1);
  return [
    { side: 1, position: { x: left.x, y: left.y, z: left.z }, radius: TANUKI_SPLIT_RADIUS, casterId: storm.ownerId },
    { side: -1, position: { x: right.x, y: right.y, z: right.z }, radius: TANUKI_SPLIT_RADIUS, casterId: storm.ownerId },
  ];
}

export function tornadoExplodeEvent(track: TrackRuntime, storm: TanukiTornado): TornadoExplodeEvent {
  const world = tornadoWorld(track, storm);
  return {
    position: { x: world.x, y: world.y, z: world.z },
    ...axesOf(world),
    radius: TANUKI_EXPLODE_RADIUS,
    casterId: storm.ownerId,
    s: world.s,
    d: world.d,
    captured: storm.captured,
  };
}

export function tornadoLive(storm: TanukiTornado): boolean {
  return storm.age < TANUKI_STORM_LIVE_SEC;
}

function kartTrackPose(track: TrackRuntime, body: KartBody): { s: number; lateral: number; y: number } {
  if (body.loopLocked) return { s: body.s, lateral: body.loopLat, y: frameAt(track, body.s).y };
  const proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  return { s: proj.s, lateral: proj.lateral, y: proj.frame.y };
}

export function kartInExplode(track: TrackRuntime, event: TornadoExplodeEvent, body: KartBody): boolean {
  if (body.id === event.casterId) return false;
  if (event.captured.has(body.id)) return true;
  const pose = kartTrackPose(track, body);
  if (Math.abs(pose.y - event.position.y) > TORNADO_DECK_GAP + Math.abs(loopDelta(pose.s, event.s, track.length)) * 0.6) return false;
  const deltaS = loopDelta(pose.s, event.s, track.length);
  return Math.hypot(pose.lateral - event.d, deltaS) <= event.radius + body.radius;
}

export function kartInTornado(track: TrackRuntime, storm: TanukiTornado, body: KartBody): boolean {
  if (storm.age >= TANUKI_EXPLODE_AT || body.id === storm.ownerId) return false;
  const world = tornadoWorld(track, storm);
  const pose = kartTrackPose(track, body);
  const deltaS = loopDelta(pose.s, world.s, track.length);
  if (Math.abs(pose.y - world.y) > TORNADO_DECK_GAP + Math.abs(deltaS) * 0.6) return false;
  if (stormPhase(storm) === "split") {
    const reach = TANUKI_SPLIT_RADIUS + body.radius;
    const left = splitLateral(track, storm, 1);
    const right = splitLateral(track, storm, -1);
    return Math.hypot(pose.lateral - left, deltaS) <= reach || Math.hypot(pose.lateral - right, deltaS) <= reach;
  }
  return Math.hypot(pose.lateral - world.d, deltaS) <= giantRadius(storm) + body.radius;
}

/** 한 번 휘말린 카트는 폭발 전까지 토네이도 중심에 붙잡아 둔다. */
export function applyTanukiPull(track: TrackRuntime, storm: TanukiTornado, body: KartBody): boolean {
  if (body.id === storm.ownerId || storm.age >= TANUKI_EXPLODE_AT) return false;
  const world = tornadoWorld(track, storm);
  let slot = storm.captured.get(body.id);
  if (slot === undefined) {
    if (!kartInTornado(track, storm, body)) return false;
    const entry = kartTrackPose(track, body).lateral - world.d;
    const index = storm.captured.size;
    const entrySide = Math.abs(entry) < 0.4 ? (index % 2 === 0 ? 1 : -1) : Math.sign(entry);
    slot = entrySide * (index + 1);
  } else if (Math.abs(loopDelta(body.s, world.s, track.length)) > TANUKI_EXPLODE_RADIUS * 2.5) {
    storm.captured.delete(body.id);
    return false;
  }
  const merged = stormPhase(storm) !== "split";
  const index = Math.abs(slot) - 1;
  const [along, side] = TORNADO_SLOTS[index % TORNADO_SLOTS.length];
  const swirl = merged ? 0.25 + Math.sin(storm.age * 8 + index * 1.7) * 0.25 : 0;
  const rate = merged ? TANUKI_PULL_RATE_MERGED : TANUKI_PULL_RATE_SPLIT;
  const targetS = wrapTrackS(world.s + along, track.length);
  const targetD = world.d + Math.sign(slot) * (side + swirl);
  if (!armTornadoPull(body, targetS, targetD, rate, storm.anchorSpeed)) {
    storm.captured.delete(body.id);
    return false;
  }
  storm.captured.set(body.id, slot);
  body.impactRoll = Math.sin(storm.age * 12 + index * 1.3) * (merged ? 14 : 9);
  body.impactWobble = Math.max(body.impactWobble, 0.2);
  return true;
}
export function chargePulse(storm: TanukiTornado): number {
  if (storm.age < TANUKI_EXPLODE_AT - TANUKI_CHARGE_SEC) return 0;
  if (storm.age >= TANUKI_EXPLODE_AT) return 0;
  return clamp((storm.age - (TANUKI_EXPLODE_AT - TANUKI_CHARGE_SEC)) / TANUKI_CHARGE_SEC, 0, 1);
}
