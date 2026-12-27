import {
  BEAR_SLAB_ACTIVE_SEC,
  BEAR_SLAB_DEPLOY_SEC,
  BEAR_SLAB_LENGTH_KM,
  BEAR_SLAB_OUTRO_SEC,
  BEAR_SLAB_OWNER_MUL,
  BEAR_SLAB_RIVAL_MUL,
  BEAR_SLAB_WIDTH_KM,
  kartMeters,
} from "../config/constants";
import { driveCorridor } from "./pitHub";
import type { KartBody } from "./physics";
import { frameAt, loopDelta, projectNear, type TrackRuntime } from "./tracks/trackData";
import { iceLoopWorldPoint, inIceLoopRail } from "./tracks/iceLoop";
import { clamp } from "./math";

export interface BearSlab {
  ownerId: string;
  s0: number;
  centerD: number;
  halfW: number;
  length: number;
  age: number;
  slammed: boolean;
}

export const BEAR_SLAB_HALF_W = kartMeters(BEAR_SLAB_WIDTH_KM) * 0.5;
export const BEAR_SLAB_LENGTH = kartMeters(BEAR_SLAB_LENGTH_KM);
export const BEAR_SLAB_LIFE = BEAR_SLAB_DEPLOY_SEC + BEAR_SLAB_ACTIVE_SEC + BEAR_SLAB_OUTRO_SEC;

export function slabFenceD(track: TrackRuntime, s: number, side: -1 | 1): number {
  const corridor = driveCorridor(track, s);
  return side > 0 ? corridor.leftWall - 0.1 : -(corridor.rightWall - 0.1);
}

export function clampLatToCorridor(track: TrackRuntime, s: number, d: number): number {
  const corridor = driveCorridor(track, s);
  let minD = -corridor.rightWall + 0.08;
  let maxD = corridor.leftWall - 0.08;
  if (corridor.split && corridor.dividerLat !== null) {
    if (corridor.dividerLat < 0) minD = Math.max(minD, corridor.dividerLat + 0.12);
    else maxD = Math.min(maxD, corridor.dividerLat - 0.12);
  }
  if (minD > maxD) return (minD + maxD) * 0.5;
  return clamp(d, minD, maxD);
}

export function clampSlabCenterD(track: TrackRuntime, s: number, desiredD: number, length = BEAR_SLAB_LENGTH): number {
  const halfW = BEAR_SLAB_HALF_W;
  let minD = -Infinity;
  let maxD = Infinity;
  const steps = 10;
  for (let i = 0; i <= steps; i += 1) {
    const corridor = driveCorridor(track, s + length * (i / steps));
    minD = Math.max(minD, -corridor.rightWall + halfW + 0.12);
    maxD = Math.min(maxD, corridor.leftWall - halfW - 0.12);
    if (corridor.split && corridor.dividerLat !== null) {
      if (corridor.dividerLat < 0) minD = Math.max(minD, corridor.dividerLat + halfW + 0.18);
      else maxD = Math.min(maxD, corridor.dividerLat - halfW - 0.18);
    }
  }
  if (minD > maxD) return (minD + maxD) * 0.5;
  return clamp(desiredD, minD, maxD);
}

export function spawnBearSlab(track: TrackRuntime, owner: KartBody): BearSlab {
  const proj = projectNear(track, owner.x, owner.z, owner.s, owner.y, Math.sin(owner.yaw), Math.cos(owner.yaw));
  const frontS = proj.s + owner.halfLength;
  return {
    ownerId: owner.id,
    s0: frontS,
    centerD: clampSlabCenterD(track, frontS, proj.lateral, BEAR_SLAB_LENGTH),
    halfW: BEAR_SLAB_HALF_W,
    length: BEAR_SLAB_LENGTH,
    age: 0,
    slammed: false,
  };
}

export function slabIsLive(slab: BearSlab): boolean {
  return slab.age < BEAR_SLAB_LIFE;
}

export function slabIsActive(slab: BearSlab): boolean {
  return slab.age >= BEAR_SLAB_DEPLOY_SEC && slab.age < BEAR_SLAB_DEPLOY_SEC + BEAR_SLAB_ACTIVE_SEC;
}

export function kartOnBearSlab(track: TrackRuntime, slab: BearSlab, body: KartBody): boolean {
  if (!slabIsActive(slab) || body.asleep || body.finished) return false;
  const proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  const along = loopDelta(proj.s, slab.s0, track.length);
  if (along < -body.halfLength || along > slab.length + body.halfLength * 0.35) return false;
  return Math.abs(proj.lateral - slab.centerD) <= slab.halfW + body.radius * 0.35;
}

export function slabSpeedTarget(track: TrackRuntime, slabs: readonly BearSlab[], body: KartBody, pitImmune: boolean): number {
  let mul = 1;
  for (const slab of slabs) {
    if (!kartOnBearSlab(track, slab, body)) continue;
    if (body.id === slab.ownerId) mul = Math.max(mul, BEAR_SLAB_OWNER_MUL);
    else if (!pitImmune) mul = Math.min(mul, BEAR_SLAB_RIVAL_MUL);
  }
  return mul;
}

export interface SlabSample {
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
  tx: number;
  tz: number;
  bx: number;
  by: number;
  bz: number;
  ux: number;
  uy: number;
  uz: number;
  s: number;
}

export function slabSample(track: TrackRuntime, slab: BearSlab, u: number): SlabSample {
  const s = slab.s0 + slab.length * clamp(u, 0, 1);
  const loop = inIceLoopRail(track, s) ? iceLoopWorldPoint(track, s, 0, 0) : null;
  if (loop) {
    const latLen = Math.hypot(loop.frame.bx, loop.frame.by, loop.frame.bz) || 1;
    const upLen = Math.hypot(loop.frame.nx, loop.frame.ny, loop.frame.nz) || 1;
    const tanLen = Math.hypot(loop.frame.tx, loop.frame.ty, loop.frame.tz) || 1;
    const bx = loop.frame.bx / latLen;
    const by = loop.frame.by / latLen;
    const bz = loop.frame.bz / latLen;
    return {
      x: loop.x,
      y: loop.y,
      z: loop.z,
      nx: bx,
      nz: bz,
      tx: loop.frame.tx / tanLen,
      tz: loop.frame.tz / tanLen,
      bx,
      by,
      bz,
      ux: loop.frame.nx / upLen,
      uy: loop.frame.ny / upLen,
      uz: loop.frame.nz / upLen,
      s,
    };
  }
  const frame = frameAt(track, s);
  const tanLen = Math.hypot(frame.tx, frame.tz) || 1;
  const tx = frame.tx / tanLen;
  const tz = frame.tz / tanLen;
  const nx = tz;
  const nz = -tx;
  return { x: frame.x, y: frame.y, z: frame.z, nx, nz, tx, tz, bx: nx, by: 0, bz: nz, ux: 0, uy: 1, uz: 0, s };
}
