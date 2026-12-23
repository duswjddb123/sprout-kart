import {
  HUD_KMH_PER_MPS,
  TANUKI_PULL_MIN_KMH,
  TANUKI_TORNADO_LENGTH_KM,
  TANUKI_TORNADO_OUTRO_SEC,
  TANUKI_TORNADO_SPAN_KM,
  TANUKI_ULT_SEC,
  TANUKI_TORNADO_WIDTH_KM,
  kartMeters,
} from "../config/constants";
import type { KartBody } from "./physics";
import { frameAt, loopDelta, projectNear, type TrackRuntime } from "./tracks/trackData";
import { clamp } from "./math";

export const TANUKI_HALF_W = kartMeters(TANUKI_TORNADO_WIDTH_KM) * 0.5;
export const TANUKI_HALF_L = kartMeters(TANUKI_TORNADO_LENGTH_KM) * 0.5;
export const TANUKI_SPAN = kartMeters(TANUKI_TORNADO_SPAN_KM);
export const TANUKI_TRAVEL = TANUKI_SPAN * 2;
export const TANUKI_SPEED = TANUKI_TRAVEL / TANUKI_ULT_SEC;
export const TANUKI_MIN_SPEED = TANUKI_PULL_MIN_KMH / HUD_KMH_PER_MPS;
export const TANUKI_CENTER_SEP = 0.58;

export interface TanukiTornado {
  ownerId: string;
  castS: number;
  startS: number;
  endS: number;
  age: number;
  stealApplied: boolean;
  riseShaken: boolean;
  pullNoted: Set<string>;
}

export function wrapTrackS(s: number, length: number): number {
  return ((s % length) + length) % length;
}

export function spawnTanukiTornado(ownerId: string, castS: number, length: number): TanukiTornado {
  const wrapped = wrapTrackS(castS, length);
  return {
    ownerId,
    castS: wrapped,
    startS: wrapTrackS(wrapped + TANUKI_SPAN, length),
    endS: wrapTrackS(wrapped - TANUKI_SPAN, length),
    age: 0,
    stealApplied: false,
    riseShaken: false,
    pullNoted: new Set(),
  };
}

export function tornadoS(track: TrackRuntime, storm: TanukiTornado): number {
  const u = clamp(storm.age / TANUKI_ULT_SEC, 0, 1);
  return wrapTrackS(storm.startS - TANUKI_TRAVEL * u, track.length);
}

export function tornadoWorld(track: TrackRuntime, storm: TanukiTornado): { x: number; y: number; z: number; s: number; yaw: number; tx: number; tz: number; nx: number; nz: number } {
  const s = tornadoS(track, storm);
  const frame = frameAt(track, s);
  return {
    x: frame.x,
    y: frame.y,
    z: frame.z,
    s,
    yaw: Math.atan2(frame.tx, frame.tz),
    tx: frame.tx,
    tz: frame.tz,
    nx: frame.nx,
    nz: frame.nz,
  };
}

export function kartInTornado(track: TrackRuntime, storm: TanukiTornado, body: KartBody): boolean {
  if (storm.age < 0.3 || storm.age > TANUKI_ULT_SEC) return false;
  const s = tornadoS(track, storm);
  const proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  const deltaS = loopDelta(proj.s, s, track.length);
  return Math.abs(proj.lateral) <= TANUKI_HALF_W && Math.abs(deltaS) <= TANUKI_HALF_L;
}

export function tornadoLive(storm: TanukiTornado): boolean {
  return storm.age < TANUKI_ULT_SEC + TANUKI_TORNADO_OUTRO_SEC;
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
  const along = clamp(Math.abs(deltaS) / Math.max(0.2, TANUKI_HALF_L), 0, 1);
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
