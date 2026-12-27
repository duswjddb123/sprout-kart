import {
  HUD_KMH_PER_MPS,
  KART_METER,
  TANUKI_CHARGE_SEC,
  TANUKI_EXPLODE_AT,
  TANUKI_EXPLODE_FX_SEC,
  TANUKI_EXPLODE_RADIUS,
  TANUKI_GIANT_RADIUS_MAX,
  TANUKI_GIANT_RADIUS_MIN,
  TANUKI_HOLD_SEC,
  TANUKI_LOCK_FORWARD_KM,
  TANUKI_PULL_MIN_KMH,
  TANUKI_SPAWN_FORWARD_KM,
  TANUKI_SPAWN_LATERAL_KM,
  TANUKI_SPLIT_RADIUS,
  TANUKI_TWIN_SPLIT_SEC,
} from "../config/constants";
import type { KartBody } from "./physics";
import { frameAt, loopDelta, projectNear, type TrackRuntime } from "./tracks/trackData";
import { clamp } from "./math";

export const TANUKI_MIN_SPEED = TANUKI_PULL_MIN_KMH / HUD_KMH_PER_MPS;
export const TANUKI_CENTER_SEP = 0.58;
export const TANUKI_STORM_LIVE_SEC = TANUKI_EXPLODE_AT + TANUKI_EXPLODE_FX_SEC;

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
  age: number;
  stealApplied: boolean;
  riseShaken: boolean;
  mergeShaken: boolean;
  exploded: boolean;
  pullNoted: Set<string>;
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
    age: 0,
    stealApplied: false,
    riseShaken: false,
    mergeShaken: false,
    exploded: false,
    pullNoted: new Set(),
  };
}

export function trackTornadoAnchor(storm: TanukiTornado, s: number, lateral: number, dt: number): void {
  storm.anchorS = s;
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
  const half = Math.max(1.4, track.def.roadHalfWidth - 0.85);
  const edge = Math.min(TANUKI_SPAWN_LATERAL_KM * KART_METER, half);
  const u = rush(storm.age / TANUKI_TWIN_SPLIT_SEC);
  return side * edge * (1 - u);
}

function holdLateral(track: TrackRuntime, storm: TanukiTornado): number {
  const half = Math.max(1.2, track.def.roadHalfWidth - 1.15);
  const lane = clamp(storm.anchorD, -half, half);
  if (storm.age <= TANUKI_TWIN_SPLIT_SEC) return 0;
  const u = clamp((storm.age - TANUKI_TWIN_SPLIT_SEC) / TANUKI_HOLD_SEC, 0, 1);
  const ease = u * u * (3 - 2 * u);
  return lane * ease;
}

export function tornadoS(track: TrackRuntime, storm: TanukiTornado): number {
  return wrapTrackS(storm.anchorS + tornadoForward(storm), track.length);
}

export function giantScale(storm: TanukiTornado): number {
  if (storm.age < TANUKI_TWIN_SPLIT_SEC) return 1;
  const u = clamp((storm.age - TANUKI_TWIN_SPLIT_SEC) / TANUKI_HOLD_SEC, 0, 1);
  return 1 + u * 0.85;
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
  return poseAt(track, tornadoS(track, storm), holdLateral(track, storm));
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
  };
}

export function tornadoLive(storm: TanukiTornado): boolean {
  return storm.age < TANUKI_STORM_LIVE_SEC;
}

export function kartInExplode(event: TornadoExplodeEvent, body: KartBody): boolean {
  return Math.hypot(body.x - event.position.x, body.y - event.position.y, body.z - event.position.z) <= event.radius + body.radius;
}

export function kartInTornado(track: TrackRuntime, storm: TanukiTornado, body: KartBody): boolean {
  const circles = tornadoHitCircles(track, storm);
  if (circles.length === 0) return false;
  const proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  for (const circle of circles) {
    if (circle.phase === "merged") {
      const world = tornadoWorld(track, storm);
      const deltaS = loopDelta(proj.s, world.s, track.length);
      if (Math.hypot(proj.lateral - world.d, deltaS) <= circle.radius + body.radius * 0.2) return true;
    } else if (Math.hypot(circle.position.x - body.x, circle.position.y - body.y, circle.position.z - body.z) <= circle.radius + body.radius) {
      return true;
    }
  }
  return false;
}

export function applyTanukiPull(track: TrackRuntime, storm: TanukiTornado, body: KartBody, dt: number): boolean {
  if (!kartInTornado(track, storm, body)) return false;
  const world = tornadoWorld(track, storm);
  const proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  const kartFrame = frameAt(track, proj.s);
  const pull = 1 - Math.exp(-11.5 * dt);
  const nextLat = proj.lateral * (1 - pull);
  const latDelta = nextLat - proj.lateral;
  body.x += kartFrame.nx * latDelta;
  body.z += kartFrame.nz * latDelta;
  const deltaS = loopDelta(proj.s, world.s, track.length);
  const along = clamp(Math.abs(deltaS) / Math.max(0.2, giantRadius(storm)), 0, 1);
  if (deltaS > 0.12) {
    const slow = 0.25 + along * 0.1;
    body.speed = Math.max(TANUKI_MIN_SPEED, body.speed * (1 - slow * (1 - Math.exp(-7.2 * dt))));
    body.x -= kartFrame.tx * (2.4 + along * 2.2) * dt;
    body.z -= kartFrame.tz * (2.4 + along * 2.2) * dt;
  } else if (deltaS < -0.12) {
    body.speed = Math.max(body.speed, Math.min(body.speed + (8.5 + along * 4) * dt, body.speed * (1 + 0.12 * dt * 8) + 1.6 * dt));
    body.x += kartFrame.tx * (3.4 + along * 2.4) * dt;
    body.z += kartFrame.tz * (3.4 + along * 2.4) * dt;
  }
  body.speed = Math.max(TANUKI_MIN_SPEED, body.speed);
  const after = projectNear(track, body.x, body.z, proj.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  const afterDelta = loopDelta(after.s, world.s, track.length);
  if (Math.hypot(after.lateral, afterDelta) < TANUKI_CENTER_SEP) {
    const signS = afterDelta === 0 ? (body.id < storm.ownerId ? -1 : 1) : Math.sign(afterDelta);
    const signD = after.lateral === 0 ? (body.id.charCodeAt(0) % 2 === 0 ? 1 : -1) : Math.sign(after.lateral);
    const hold = frameAt(track, world.s + signS * TANUKI_CENTER_SEP * 0.72);
    body.x = hold.x + hold.nx * signD * TANUKI_CENTER_SEP * 0.55;
    body.z = hold.z + hold.nz * signD * TANUKI_CENTER_SEP * 0.55;
  }
  const settled = projectNear(track, body.x, body.z, after.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  body.s = settled.s;
  body.impactRoll = Math.sin(storm.age * 12 + body.s) * 11;
  body.impactWobble = Math.max(body.impactWobble, 0.2);
  return true;
}

export function separateTornadoKarts(track: TrackRuntime, bodies: KartBody[]): void {
  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      const a = bodies[i];
      const b = bodies[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist >= 0.92 || dist < 1e-5) {
        if (dist < 1e-5) {
          const frame = frameAt(track, a.s);
          a.x -= frame.nx * 0.46;
          a.z -= frame.nz * 0.46;
          b.x += frame.nx * 0.46;
          b.z += frame.nz * 0.46;
        }
        continue;
      }
      const push = (0.92 - dist) * 0.5;
      const nx = dx / dist;
      const nz = dz / dist;
      a.x -= nx * push;
      a.z -= nz * push;
      b.x += nx * push;
      b.z += nz * push;
    }
  }
}

export function chargePulse(storm: TanukiTornado): number {
  if (storm.age < TANUKI_EXPLODE_AT - TANUKI_CHARGE_SEC) return 0;
  if (storm.age >= TANUKI_EXPLODE_AT) return 0;
  return clamp((storm.age - (TANUKI_EXPLODE_AT - TANUKI_CHARGE_SEC)) / TANUKI_CHARGE_SEC, 0, 1);
}
