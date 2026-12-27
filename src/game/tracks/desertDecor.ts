import * as THREE from "three";
import type { Frame, TrackRuntime } from "./trackData";

export const DESERT_DECOR_GAP = 6;
export const DESERT_EDGE_GAP = 4;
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

function forEachDesertRoadSample(track: TrackRuntime, visit: (x: number, z: number) => void): void {
  for (const sample of track.samples) visit(sample.x, sample.z);
  for (const lane of track.pitLanes) {
    for (const list of [lane.approachSamples, lane.entrySamples, lane.exitSamples]) {
      for (const sample of list) visit(sample.x, sample.z);
    }
  }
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
