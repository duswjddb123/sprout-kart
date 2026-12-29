import * as THREE from "three";
import { ROAD_SURFACE_LIFT } from "../../config/constants";
import type { MeshStore } from "../props";
import { decorOutsideWalls, nudgeDecorOutside } from "../solidWalls";
import { nearPitLaneT } from "../pitHub";
import {
  carveMineRock,
  createMineRockMaterial,
  finishMineWall,
  getMineTerrainHeight,
  hasMineTerrain,
  mineWallPush,
} from "./mineTerrain";
import { zoneAt } from "./trackLayouts";
import { cutPitFenceRun, insidePitFenceOpening, pitFenceOpeningAt } from "./pitFenceOpenings";
import { frameAt, tInRange, type Frame, type TrackRuntime } from "./trackData";

const ARCH_CLEAR_M = 11.4;
const ARCH_POST = 0.52;
const CRYSTAL_CLEAR_M = 3.2;
const CANYON_WALL_H = 10.5;

export interface MineThemeView {
  object: THREE.Group;
  update: (time: number) => void;
  dispose: () => void;
}

function keepGeo(store: MeshStore, geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  store.geos.push(geometry);
  return geometry;
}

function keepMat<T extends THREE.Material>(store: MeshStore, material: T): T {
  store.mats.push(material);
  return material;
}

function groundY(x: number, z: number, fallback: number): number {
  return hasMineTerrain() ? getMineTerrainHeight(x, z) : fallback;
}

function nearPit(track: TrackRuntime, t: number): boolean {
  return track.pits.some((pit) => tInRange(t, pit.t0 - 0.05, pit.t1 + 0.05)) || nearPitLaneT(track, t, 0.05);
}

function zoneKind(track: TrackRuntime, t: number): string {
  return zoneAt(track.zones, t)?.kind ?? "straight";
}

function inTunnel(track: TrackRuntime, t: number): boolean {
  if (zoneKind(track, t) === "tunnel") return true;
  return Boolean(track.tunnel && tInRange(t, track.tunnel.t0, track.tunnel.t1));
}

function inBridge(track: TrackRuntime, t: number): boolean {
  return zoneKind(track, t) === "bridge";
}

function inCanyon(track: TrackRuntime, t: number): boolean {
  return !inTunnel(track, t) && !inBridge(track, t);
}

function placeOutside(
  track: TrackRuntime,
  s: number,
  side: number,
  extra: number,
): { x: number; y: number; z: number; yaw: number; frame: Frame } | null {
  const frame = frameAt(track, s);
  const t = frame.s / track.length;
  if (nearPit(track, t)) return null;
  const lat = track.def.roadHalfWidth + extra;
  const placed = nudgeDecorOutside(track, frame.x + frame.nx * side * lat, frame.z + frame.nz * side * lat, frame.y);
  if (!decorOutsideWalls(track, placed.x, placed.z, frame.y)) return null;
  if (Math.hypot(placed.x - frame.x, placed.z - frame.z) < track.def.roadHalfWidth + CRYSTAL_CLEAR_M - 0.15) return null;
  return { x: placed.x, y: groundY(placed.x, placed.z, frame.y + ROAD_SURFACE_LIFT), z: placed.z, yaw: Math.atan2(frame.tx, frame.tz), frame };
}

function bake(
  store: MeshStore,
  root: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  matrices: THREE.Matrix4[],
): void {
  if (matrices.length === 0) return;
  const mesh = new THREE.InstancedMesh(keepGeo(store, geometry), keepMat(store, material), matrices.length);
  matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData.visualOnly = true;
  root.add(mesh);
}

function stamp(
  dummy: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  yaw: number,
  sx: number,
  sy: number,
  sz: number,
): THREE.Matrix4 {
  dummy.position.set(x, y, z);
  dummy.rotation.set(0, yaw, 0);
  dummy.scale.set(sx, sy, sz);
  dummy.updateMatrix();
  return dummy.matrix.clone();
}

function collectRuns(track: TrackRuntime, pred: (t: number) => boolean, step: number): Frame[][] {
  const runs: Frame[][] = [];
  let current: Frame[] = [];
  for (let s = 0; s <= track.length; s += step) {
    const frame = frameAt(track, s);
    const t = frame.s / track.length;
    if (nearPit(track, t) || !pred(t)) {
      if (current.length >= 2) runs.push(current);
      current = [];
      continue;
    }
    current.push(frame);
  }
  if (current.length >= 2) runs.push(current);
  return runs;
}

function wallRibbon(frames: Frame[], side: number, half: number, rows: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const lat = half + 8.2;
  const stride = rows + 1;
  for (const frame of frames) {
    const x = frame.x + frame.nx * side * lat;
    const z = frame.z + frame.nz * side * lat;
    const y0 = groundY(x, z, frame.y + ROAD_SURFACE_LIFT) - 0.6;
    const top = frame.y + ROAD_SURFACE_LIFT - 0.4 + CANYON_WALL_H;
    const crest = top - mineWallPush(x, top, z) * 0.9;
    for (let r = 0; r <= rows; r += 1) {
      const u = r / rows;
      const y = y0 + (crest - y0) * u;
      // Displace outward only so the wall never leans into the road.
      const out = mineWallPush(x, y, z) * (0.35 + u * 0.65);
      positions.push(x + frame.nx * side * out, y, z + frame.nz * side * out);
    }
  }
  for (let i = 0; i < frames.length - 1; i += 1) {
    for (let r = 0; r < rows; r += 1) {
      const a = i * stride + r;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (side > 0) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return finishMineWall(geometry);
}

function addCanyonWalls(store: MeshStore, root: THREE.Group, track: TrackRuntime, lite: boolean): void {
  const rock = keepMat(store, createMineRockMaterial(true));
  const cap = createMineRockMaterial();
  for (const frames of collectRuns(track, (t) => inCanyon(track, t), lite ? 5 : 3)) {
    for (const side of [1, -1] as const) {
      for (const run of cutPitFenceRun(track, frames, side, track.def.roadHalfWidth + 8.2)) {
        const mesh = new THREE.Mesh(keepGeo(store, wallRibbon(run, side, track.def.roadHalfWidth, lite ? 3 : 5)), rock);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.userData.visualOnly = true;
        root.add(mesh);
      }
    }
  }
  const rocks: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (let s = 24; s < track.length - 24; s += 18) {
    const t = frameAt(track, s).s / track.length;
    if (!inCanyon(track, t) || nearPit(track, t)) continue;
    for (const side of [1, -1] as const) {
      const slot = placeOutside(track, s, side, 7.6 + ((s / 18) | 0) % 3);
      if (!slot) continue;
      const h = 3.4 + ((s / 18) | 0) % 4 * 0.7;
      rocks.push(stamp(dummy, slot.x, slot.y + h * 0.45, slot.z, slot.yaw + side * 0.2, 2.8, h, 2.4));
    }
  }
  bake(store, root, carveMineRock(new THREE.DodecahedronGeometry(1, lite ? 1 : 2), 1, [2.8, 4.4, 2.4]), cap, rocks);
}

function addMineRailsAndCarts(store: MeshStore, root: THREE.Group, track: TrackRuntime, lite: boolean): void {
  const railMat = new THREE.MeshStandardMaterial({ color: 0x6a7078, metalness: 0.55, roughness: 0.38 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.86 });
  const cartMat = new THREE.MeshStandardMaterial({ color: 0x4a5560, metalness: 0.42, roughness: 0.46 });
  const oreMat = new THREE.MeshStandardMaterial({ color: 0xffb830, emissive: 0xffb830, emissiveIntensity: 0.55, roughness: 0.4 });
  const rails: THREE.Matrix4[] = [];
  const sleepers: THREE.Matrix4[] = [];
  const carts: THREE.Matrix4[] = [];
  const ores: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const step = lite ? 8 : 5;
  const canyonRuns = collectRuns(track, (t) => inCanyon(track, t), step)
    .flatMap((frames) => cutPitFenceRun(track, frames, 1, track.def.roadHalfWidth + 4.6));
  for (const frames of canyonRuns) {
    const side = 1;
    for (let i = 0; i < frames.length - 1; i += 1) {
      const a = frames[i];
      const b = frames[i + 1];
      const lat = track.def.roadHalfWidth + 4.6;
      const ax = a.x + a.nx * side * lat;
      const az = a.z + a.nz * side * lat;
      const bx = b.x + b.nx * side * lat;
      const bz = b.z + b.nz * side * lat;
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      const ay = groundY(ax, az, a.y + ROAD_SURFACE_LIFT);
      const by = groundY(bx, bz, b.y + ROAD_SURFACE_LIFT);
      const my = (ay + by) * 0.5;
      const yaw = Math.atan2(bx - ax, bz - az);
      const run = Math.hypot(bx - ax, bz - az) || 0.4;
      const len = Math.hypot(run, by - ay);
      const pitch = -Math.atan2(by - ay, run);
      for (const offset of [0.38, -0.38]) {
        dummy.position.set(mx + a.nx * offset, my + 0.12, mz + a.nz * offset);
        dummy.rotation.set(pitch, yaw, 0, "YXZ");
        dummy.scale.set(0.08, 0.08, len);
        dummy.updateMatrix();
        rails.push(dummy.matrix.clone());
      }
      dummy.rotation.order = "XYZ";
      if (i % 2 === 0) sleepers.push(stamp(dummy, mx, groundY(mx, mz, my) + 0.04, mz, yaw, 1.15, 0.08, 0.22));
    }
    for (let i = 2; i < frames.length; i += lite ? 8 : 6) {
      const frame = frames[i];
      const lat = track.def.roadHalfWidth + 4.6;
      const x = frame.x + frame.nx * side * lat;
      const z = frame.z + frame.nz * side * lat;
      const yaw = Math.atan2(frame.tx, frame.tz);
      const y = groundY(x, z, frame.y + ROAD_SURFACE_LIFT);
      carts.push(stamp(dummy, x, y + 0.62, z, yaw, 1.15, 0.85, 1.85));
      ores.push(stamp(dummy, x, y + 1.12, z, yaw, 0.72, 0.38, 1.15));
    }
  }
  bake(store, root, new THREE.BoxGeometry(1, 1, 1), railMat, rails);
  bake(store, root, new THREE.BoxGeometry(1, 1, 1), sleeperMat, sleepers);
  bake(store, root, new THREE.BoxGeometry(1, 1, 1), cartMat, carts);
  bake(store, root, new THREE.BoxGeometry(1, 1, 1), oreMat, ores);
}

function addTimberTunnels(store: MeshStore, root: THREE.Group, track: TrackRuntime, lite: boolean): void {
  const timber = new THREE.MeshStandardMaterial({ color: 0x6b4428, roughness: 0.84 });
  const lamp = new THREE.MeshStandardMaterial({
    color: 0xffc56a,
    emissive: 0xffb830,
    emissiveIntensity: 1.85,
    roughness: 0.32,
  });
  const posts: THREE.Matrix4[] = [];
  const beams: THREE.Matrix4[] = [];
  const braces: THREE.Matrix4[] = [];
  const lamps: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const half = track.def.roadHalfWidth;
  const span = half + 1.7;
  const step = lite ? 8 : 6;
  for (const frames of collectRuns(track, (t) => inTunnel(track, t), step)) {
    for (let i = 0; i < frames.length; i += 1) {
      const frame = frames[i];
      const yaw = Math.atan2(frame.tx, frame.tz);
      const y = frame.y + ROAD_SURFACE_LIFT;
      for (const side of [-1, 1] as const) {
        const x = frame.x + frame.nx * side * span;
        const z = frame.z + frame.nz * side * span;
        const foot = Math.min(y, groundY(x, z, y) - 0.2);
        const postH = y + ARCH_CLEAR_M - foot;
        posts.push(stamp(dummy, x, foot + postH * 0.5, z, yaw, ARCH_POST, postH, ARCH_POST));
        if (i % 2 === 0) {
          lamps.push(stamp(
            dummy,
            x - frame.nx * side * 0.42,
            y + 3.35,
            z - frame.nz * side * 0.42,
            yaw,
            0.22,
            0.28,
            0.38,
          ));
        }
      }
      beams.push(stamp(dummy, frame.x, y + ARCH_CLEAR_M + 0.28, frame.z, yaw, span * 2 + 0.9, 0.48, 0.52));
      braces.push(stamp(dummy, frame.x, y + ARCH_CLEAR_M - 0.55, frame.z, yaw, span * 1.55, 0.22, 0.22));
    }
  }
  bake(store, root, new THREE.BoxGeometry(1, 1, 1), timber, posts);
  bake(store, root, new THREE.BoxGeometry(1, 1, 1), timber, beams);
  bake(store, root, new THREE.BoxGeometry(1, 1, 1), timber, braces);
  bake(store, root, new THREE.BoxGeometry(1, 1, 1), lamp, lamps);
}

function addWoodBridge(store: MeshStore, root: THREE.Group, track: TrackRuntime): void {
  const wood = new THREE.MeshStandardMaterial({ color: 0x6a4a32, roughness: 0.8 });
  const rail = new THREE.MeshStandardMaterial({ color: 0x7a5538, roughness: 0.74 });
  const posts: THREE.Matrix4[] = [];
  const rails: THREE.Matrix4[] = [];
  const piers: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const half = track.def.roadHalfWidth;
  for (const frames of collectRuns(track, (t) => inBridge(track, t), 3.2)) {
    for (let i = 0; i < frames.length; i += 1) {
      const frame = frames[i];
      const yaw = Math.atan2(frame.tx, frame.tz);
      const y = frame.y + ROAD_SURFACE_LIFT;
      for (const side of [-1, 1] as const) {
        const lat = half + 0.72;
        if (pitFenceOpeningAt(track, frame.s, side) || insidePitFenceOpening(track, frame.x + frame.nx * side * lat, frame.y, frame.z + frame.nz * side * lat)) continue;
        posts.push(stamp(dummy, frame.x + frame.nx * side * lat, y + 0.72, frame.z + frame.nz * side * lat, yaw, 0.16, 1.35, 0.16));
      }
      if (i % 4 === 0) {
        const foot = groundY(frame.x, frame.z, 0) - 0.3;
        const pierH = frame.y - foot;
        if (pierH > 1.2) piers.push(stamp(dummy, frame.x, foot + pierH * 0.5, frame.z, yaw, 0.55, pierH, 0.55));
      }
    }
    for (let i = 0; i < frames.length - 1; i += 1) {
      const a = frames[i];
      const b = frames[i + 1];
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 0.3;
      const my = (a.y + b.y) * 0.5 + ROAD_SURFACE_LIFT;
      for (const side of [-1, 1] as const) {
        const lat = half + 0.72;
        const mx = (a.x + b.x) * 0.5 + a.nx * side * lat;
        const mz = (a.z + b.z) * 0.5 + a.nz * side * lat;
        if (pitFenceOpeningAt(track, a.s, side) || pitFenceOpeningAt(track, b.s, side) || insidePitFenceOpening(track, mx, (a.y + b.y) * 0.5, mz)) continue;
        rails.push(stamp(dummy, mx, my + 0.52, mz, yaw, 0.1, 0.12, len));
        rails.push(stamp(dummy, mx, my + 1.12, mz, yaw, 0.1, 0.12, len));
      }
    }
  }
  bake(store, root, new THREE.BoxGeometry(1, 1, 1), wood, posts);
  bake(store, root, new THREE.BoxGeometry(1, 1, 1), rail, rails);
  bake(store, root, new THREE.CylinderGeometry(1, 1.12, 1, 6), wood, piers);
}

function addCrystalClusters(store: MeshStore, root: THREE.Group, track: TrackRuntime, lite: boolean): void {
  const cyan: THREE.Matrix4[] = [];
  const emerald: THREE.Matrix4[] = [];
  const amber: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const step = lite ? 22 : 14;
  const buckets = [cyan, emerald, amber];
  for (let s = 28; s < track.length - 28; s += step) {
    for (const side of [1, -1] as const) {
      const slot = placeOutside(track, s + (side > 0 ? 0 : 6), side, CRYSTAL_CLEAR_M + ((s / step) | 0) % 3 * 0.7);
      if (!slot) continue;
      const bucket = buckets[((s / step) | 0) % 3];
      for (let k = 0; k < 3; k += 1) {
        const ox = slot.frame.nx * side * (k * 0.55) + slot.frame.tx * (k - 1) * 0.48;
        const oz = slot.frame.nz * side * (k * 0.55) + slot.frame.tz * (k - 1) * 0.48;
        const h = 2.4 + k * 0.55 + (((s / step) | 0) % 3) * 0.25;
        const cy = groundY(slot.x + ox, slot.z + oz, slot.y);
        bucket.push(stamp(dummy, slot.x + ox, cy + h * 0.5, slot.z + oz, slot.yaw + k * 0.35, 0.55 + k * 0.08, h, 0.55 + k * 0.08));
      }
    }
  }
  const crystalGeo = keepGeo(store, new THREE.OctahedronGeometry(1, 0));
  bake(store, root, crystalGeo, keepMat(store, new THREE.MeshStandardMaterial({
    color: 0x38e8ff, emissive: 0x38e8ff, emissiveIntensity: 1.45, roughness: 0.22, metalness: 0.18,
  })), cyan);
  bake(store, root, crystalGeo, keepMat(store, new THREE.MeshStandardMaterial({
    color: 0x22e58b, emissive: 0x22e58b, emissiveIntensity: 1.35, roughness: 0.24, metalness: 0.16,
  })), emerald);
  bake(store, root, crystalGeo, keepMat(store, new THREE.MeshStandardMaterial({
    color: 0xffb830, emissive: 0xffb830, emissiveIntensity: 1.4, roughness: 0.24, metalness: 0.16,
  })), amber);
}

export function buildMineTheme(store: MeshStore, root: THREE.Group, track: TrackRuntime, lite = false): MineThemeView {
  const group = new THREE.Group();
  group.name = "mine-crystal-theme";
  root.add(group);
  addCanyonWalls(store, group, track, lite);
  addMineRailsAndCarts(store, group, track, lite);
  addTimberTunnels(store, group, track, lite);
  addWoodBridge(store, group, track);
  addCrystalClusters(store, group, track, lite);
  return {
    object: group,
    update: () => undefined,
    dispose: () => {
      group.removeFromParent();
    },
  };
}
