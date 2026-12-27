import {
  HUD_KMH_PER_MPS,
  TANUKI_CHARGE_SEC,
  TANUKI_EXPLODE_AT,
  TANUKI_EXPLODE_FX_SEC,
  TANUKI_EXPLODE_RADIUS,
  TANUKI_GIANT_RADIUS_MAX,
  TANUKI_GIANT_RADIUS_MIN,
  TANUKI_GIANT_SWEEP_SEC,
  TANUKI_GIANT_SWEEP_TRAVEL,
  TANUKI_PULL_MIN_KMH,
  TANUKI_SPLIT_RADIUS,
  TANUKI_TWIN_MERGE_TRAVEL,
  TANUKI_TWIN_SPAWN_AHEAD,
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

export interface TornadoHitCircle {
  phase: TanukiHitPhase;
  position: { x: number; y: number; z: number };
  radius: number;
  casterId: string;
}

export interface TornadoExplodeEvent {
  position: { x: number; y: number; z: number };
  radius: number;
  casterId: string;
}

export interface TanukiTornado {
  ownerId: string;
  castS: number;
  startS: number;
  endS: number;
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

export function spawnTanukiTornado(ownerId: string, castS: number, length: number): TanukiTornado {
  const wrapped = wrapTrackS(castS, length);
  const startS = wrapTrackS(wrapped + TANUKI_TWIN_SPAWN_AHEAD, length);
  const endS = wrapTrackS(startS - TANUKI_TWIN_MERGE_TRAVEL - TANUKI_GIANT_SWEEP_TRAVEL, length);
  return {
    ownerId,
    castS: wrapped,
    startS,
    endS,
    age: 0,
    stealApplied: false,
    riseShaken: false,
    mergeShaken: false,
    exploded: false,
    pullNoted: new Set(),
  };
}

export function stormPhase(storm: TanukiTornado): TanukiStormPhase {
  if (storm.age < TANUKI_TWIN_SPLIT_SEC) return "split";
  if (storm.age < TANUKI_TWIN_SPLIT_SEC + TANUKI_GIANT_SWEEP_SEC) return "merged";
  if (storm.age < TANUKI_EXPLODE_AT) return "charge";
  return "explode";
}

export function tornadoS(track: TrackRuntime, storm: TanukiTornado): number {
  const spawnS = storm.startS;
  if (storm.age <= TANUKI_TWIN_SPLIT_SEC) {
    const u = clamp(storm.age / TANUKI_TWIN_SPLIT_SEC, 0, 1);
    return wrapTrackS(spawnS - TANUKI_TWIN_MERGE_TRAVEL * u, track.length);
  }
  const mergeS = wrapTrackS(spawnS - TANUKI_TWIN_MERGE_TRAVEL, track.length);
  if (storm.age <= TANUKI_TWIN_SPLIT_SEC + TANUKI_GIANT_SWEEP_SEC) {
    const u = clamp((storm.age - TANUKI_TWIN_SPLIT_SEC) / TANUKI_GIANT_SWEEP_SEC, 0, 1);
    return wrapTrackS(mergeS - TANUKI_GIANT_SWEEP_TRAVEL * u, track.length);
  }
  return wrapTrackS(mergeS - TANUKI_GIANT_SWEEP_TRAVEL, track.length);
}

export function splitLateral(track: TrackRuntime, storm: TanukiTornado, side: -1 | 1): number {
  const edge = Math.max(1.6, track.def.roadHalfWidth - 1.35);
  const u = clamp(storm.age / TANUKI_TWIN_SPLIT_SEC, 0, 1);
  return side * edge * (1 - u);
}

export function giantScale(storm: TanukiTornado): number {
  if (storm.age < TANUKI_TWIN_SPLIT_SEC) return 1;
  if (storm.age < TANUKI_TWIN_SPLIT_SEC + TANUKI_GIANT_SWEEP_SEC) {
    return 1 + clamp((storm.age - TANUKI_TWIN_SPLIT_SEC) / TANUKI_GIANT_SWEEP_SEC, 0, 1);
  }
  return 2;
}

export function giantRadius(storm: TanukiTornado): number {
  if (storm.age < TANUKI_TWIN_SPLIT_SEC) return TANUKI_SPLIT_RADIUS;
  const u = storm.age < TANUKI_TWIN_SPLIT_SEC + TANUKI_GIANT_SWEEP_SEC
    ? clamp((storm.age - TANUKI_TWIN_SPLIT_SEC) / TANUKI_GIANT_SWEEP_SEC, 0, 1)
    : 1;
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
    return [
      { phase: "split", position: { x: left.x, y: left.y, z: left.z }, radius: TANUKI_SPLIT_RADIUS, casterId: storm.ownerId },
      { phase: "split", position: { x: right.x, y: right.y, z: right.z }, radius: TANUKI_SPLIT_RADIUS, casterId: storm.ownerId },
    ];
  }
  const world = tornadoWorld(track, storm);
  return [{
    phase: "merged",
    position: { x: world.x, y: world.y, z: world.z },
    radius: giantRadius(storm),
    casterId: storm.ownerId,
  }];
}

export function tornadoExplodeEvent(track: TrackRuntime, storm: TanukiTornado): TornadoExplodeEvent {
  const world = tornadoWorld(track, storm);
  return {
    position: { x: world.x, y: world.y, z: world.z },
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
      if (Math.hypot(proj.lateral, deltaS) <= circle.radius + body.radius * 0.2) return true;
    } else if (Math.hypot(circle.position.x - body.x, circle.position.z - body.z) <= circle.radius + body.radius) {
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
