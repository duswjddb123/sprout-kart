import * as THREE from "three";
import { pitApproachWidthOf } from "../pitHub";
import type { Frame, TrackRuntime } from "./trackData";

export const DESERT_DECOR_GAP = 6;
export const DESERT_EDGE_GAP = 5.5;
export const DESERT_ITEM_LIFT = 0.08;
export const DESERT_GROUND_BURY = 0.2;

export interface DesertRoadBasis {
  tx: number;
  ty: number;
  tz: number;
  nx: number;
  ny: number;
  nz: number;
  ux: number;
  uy: number;
  uz: number;
}

export function desertRoadBasis(frame: Frame): DesertRoadBasis {
  const tLen = Math.hypot(frame.tx, frame.ty, frame.tz) || 1;
  const tx = frame.tx / tLen;
  const ty = frame.ty / tLen;
  const tz = frame.tz / tLen;
  let nx = frame.nx;
  let ny = 0;
  let nz = frame.nz;
  const ndot = nx * tx + ny * ty + nz * tz;
  nx -= tx * ndot;
  ny -= ty * ndot;
  nz -= tz * ndot;
  const nLen = Math.hypot(nx, ny, nz) || 1;
  nx /= nLen;
  ny /= nLen;
  nz /= nLen;
  let ux = ty * nz - tz * ny;
  let uy = tz * nx - tx * nz;
  let uz = tx * ny - ty * nx;
  if (uy < 0) {
    ux = -ux;
    uy = -uy;
    uz = -uz;
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  const uLen = Math.hypot(ux, uy, uz) || 1;
  return { tx, ty, tz, nx, ny, nz, ux: ux / uLen, uy: uy / uLen, uz: uz / uLen };
}

export function desertClearRadius(track: TrackRuntime, objRadius: number): number {
  return track.def.roadHalfWidth + objRadius + Math.max(DESERT_DECOR_GAP, DESERT_EDGE_GAP);
}

function desertLoopGap(a: number, b: number, length: number): number {
  const raw = Math.abs(a - b);
  return Math.min(raw, length - raw);
}

function forEachDesertRoadPoint(
  track: TrackRuntime,
  visit: (x: number, z: number, s: number, isMain: boolean) => void,
): void {
  const samples = track.samples;
  for (let i = 0; i < samples.length; i += 1) {
    const cur = samples[i];
    visit(cur.x, cur.z, cur.s, true);
    const next = samples[(i + 1) % samples.length];
    const midS = i + 1 < samples.length ? (cur.s + next.s) * 0.5 : (cur.s + track.length) * 0.5;
    visit((cur.x + next.x) * 0.5, (cur.z + next.z) * 0.5, midS, true);
  }
  const spread = Math.max(0, pitApproachWidthOf(track) * 0.5 - track.def.roadHalfWidth);
  for (const lane of track.pitLanes) {
    for (let i = 0; i < lane.approachSamples.length; i += 2) {
      const cur = lane.approachSamples[i];
      visit(cur.x + cur.nx * spread, cur.z + cur.nz * spread, -1, false);
      visit(cur.x - cur.nx * spread, cur.z - cur.nz * spread, -1, false);
    }
    const end = lane.approachSamples[lane.approachSamples.length - 1];
    if (end) {
      for (const lat of [-spread, 0, spread]) visit(end.x + end.tx * 10 + end.nx * lat, end.z + end.tz * 10 + end.nz * lat, -1, false);
    }
    for (const list of [lane.approachSamples, lane.entrySamples, lane.exitSamples]) {
      for (let i = 0; i < list.length; i += 1) {
        const cur = list[i];
        visit(cur.x, cur.z, -1, false);
        if (i + 1 < list.length) {
          const next = list[i + 1];
          visit((cur.x + next.x) * 0.5, (cur.z + next.z) * 0.5, -1, false);
        }
      }
    }
  }
}

function forEachDesertRoadSample(track: TrackRuntime, visit: (x: number, z: number) => void): void {
  forEachDesertRoadPoint(track, (x, z) => visit(x, z));
}

export function desertHitsOtherRoad(
  track: TrackRuntime,
  x: number,
  z: number,
  ignoreS: number,
  ignoreLoopGap: number,
  objRadius = 0,
  minEdgeGap = DESERT_EDGE_GAP,
): boolean {
  const clear = track.def.roadHalfWidth + objRadius + minEdgeGap;
  let hit = false;
  forEachDesertRoadPoint(track, (sx, sz, ss, isMain) => {
    if (hit) return;
    if (isMain && ignoreLoopGap > 0 && desertLoopGap(ss, ignoreS, track.length) < ignoreLoopGap) return;
    if (Math.hypot(sx - x, sz - z) < clear) hit = true;
  });
  return hit;
}

export function desertObbClearsRoads(
  track: TrackRuntime,
  cx: number,
  cz: number,
  yaw: number,
  halfW: number,
  halfD: number,
  minEdgeGap = 5.2,
  ignoreS?: number,
  ignoreLoopGap = 0,
): boolean {
  const clear = track.def.roadHalfWidth + minEdgeGap;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  // In Three.js rotation.y = yaw: local +X = (cos, -sin), local +Z = (sin, cos)
  let ok = true;
  forEachDesertRoadPoint(track, (sx, sz, ss, isMain) => {
    if (!ok) return;
    if (isMain && ignoreS !== undefined && ignoreLoopGap > 0 && desertLoopGap(ss, ignoreS, track.length) < ignoreLoopGap) {
      return;
    }
    const dx = sx - cx;
    const dz = sz - cz;
    const lx = Math.abs(dx * cos - dz * sin);
    const lz = Math.abs(dx * sin + dz * cos);
    const ox = Math.max(0, lx - halfW);
    const oz = Math.max(0, lz - halfD);
    if (Math.hypot(ox, oz) < clear) ok = false;
  });
  return ok;
}

export function desertObjectClearsRoads(
  track: TrackRuntime,
  object: THREE.Object3D,
  minEdgeGap = 5.2,
  ignoreS?: number,
  ignoreLoopGap = 0,
): boolean {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  if (!Number.isFinite(box.min.x) || !Number.isFinite(box.max.x)) return true;
  const clear = track.def.roadHalfWidth + minEdgeGap;
  let ok = true;
  forEachDesertRoadPoint(track, (sx, sz, ss, isMain) => {
    if (!ok) return;
    if (isMain && ignoreS !== undefined && ignoreLoopGap > 0 && desertLoopGap(ss, ignoreS, track.length) < ignoreLoopGap) {
      return;
    }
    const dx = sx < box.min.x ? box.min.x - sx : sx > box.max.x ? sx - box.max.x : 0;
    const dz = sz < box.min.z ? box.min.z - sz : sz > box.max.z ? sz - box.max.z : 0;
    if (Math.hypot(dx, dz) < clear) ok = false;
  });
  return ok;
}

export function desertHitsRoad(track: TrackRuntime, x: number, z: number, objRadius: number): boolean {
  const clear = desertClearRadius(track, objRadius);
  let hit = false;
  forEachDesertRoadSample(track, (sx, sz) => {
    if (!hit && Math.hypot(sx - x, sz - z) < clear) hit = true;
  });
  return hit;
}

export function desertNearestRoad(track: TrackRuntime, x: number, z: number): { x: number; z: number; dist: number } {
  let bestX = track.samples[0]?.x ?? 0;
  let bestZ = track.samples[0]?.z ?? 0;
  let best = Infinity;
  forEachDesertRoadSample(track, (sx, sz) => {
    const dist = Math.hypot(sx - x, sz - z);
    if (dist < best) {
      best = dist;
      bestX = sx;
      bestZ = sz;
    }
  });
  return { x: bestX, z: bestZ, dist: best };
}

export function desertResolveDecor(
  track: TrackRuntime,
  x: number,
  z: number,
  objRadius: number,
): { x: number; z: number } | null {
  let px = x;
  let pz = z;
  const clear = desertClearRadius(track, objRadius);
  for (let step = 0; step < 10; step += 1) {
    if (!desertHitsRoad(track, px, pz, objRadius)) return { x: px, z: pz };
    const nearest = desertNearestRoad(track, px, pz);
    const dx = px - nearest.x;
    const dz = pz - nearest.z;
    const dist = Math.hypot(dx, dz) || 1;
    const push = clear - nearest.dist + 0.35;
    px += (dx / dist) * push;
    pz += (dz / dist) * push;
  }
  return desertHitsRoad(track, px, pz, objRadius) ? null : { x: px, z: pz };
}

export function desertGroundY(
  groundHeightAt: ((x: number, z: number) => number) | undefined,
  x: number,
  z: number,
  fallback = 0,
): number {
  if (!groundHeightAt) return fallback;
  const y = groundHeightAt(x, z);
  return Number.isFinite(y) ? y : fallback;
}

export function seatDesertObject(object: THREE.Object3D, groundY: number): void {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  if (!Number.isFinite(box.min.y)) return;
  object.position.y += groundY - DESERT_GROUND_BURY - box.min.y;
  object.updateMatrixWorld(true);
}

export function alignDesertDecal(
  mesh: THREE.Object3D,
  frame: Frame,
  x: number,
  z: number,
  lift = DESERT_ITEM_LIFT,
): void {
  const basis = desertRoadBasis(frame);
  const right = new THREE.Vector3(basis.nx, basis.ny, basis.nz);
  const up = new THREE.Vector3(basis.ux, basis.uy, basis.uz);
  const back = new THREE.Vector3(-basis.tx, -basis.ty, -basis.tz);
  const matrix = new THREE.Matrix4().makeBasis(right, back, up);
  mesh.quaternion.setFromRotationMatrix(matrix);
  mesh.position.set(x + basis.ux * lift, frame.y + basis.uy * lift, z + basis.uz * lift);
}

export function alignDesertBox(
  mesh: THREE.Object3D,
  frame: Frame,
  x: number,
  z: number,
  lift: number,
): void {
  const basis = desertRoadBasis(frame);
  const right = new THREE.Vector3(basis.nx, basis.ny, basis.nz);
  const up = new THREE.Vector3(basis.ux, basis.uy, basis.uz);
  const forward = new THREE.Vector3(basis.tx, basis.ty, basis.tz);
  const matrix = new THREE.Matrix4().makeBasis(right, up, forward);
  mesh.quaternion.setFromRotationMatrix(matrix);
  mesh.position.set(x + basis.ux * lift, frame.y + basis.uy * lift, z + basis.uz * lift);
}
