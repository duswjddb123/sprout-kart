import { isSharedVfxTexture } from "../../utils/vfxNoise";
import { isSharedGpuResource } from "../gpuResources";
import { batchStaticMeshes } from "../staticBatch";
import { textureAnisotropy } from "../thermal";
import * as THREE from "three";
import { buildMegaArch, buildWorld, dressCircuit, visualTheme, type MeshStore } from "../props";
import { createArcadeSky, type ArcadeSky, type SkyStyle } from "../sky";
import {
  directionSignTexture,
  forestFloor,
  pitSlate,
  roadArrowTexture,
  sandRipple,
  startGrid,
  surfaceMaterial,
  tunnelEpoxy,
  type SignKind,
  type SurfaceSet,
} from "../textures";
import { buildLandmarks } from "../../visuals/landmarks";
import { chevronBanner, guideAsphalt, guideBarrier, guideCurb, guideDirt, guideStone, guideWood, themeFromTrack, villageIndustrialAsphalt, villageIndustrialShoulder } from "../../visuals/trackTextures";
import { decorOutsideSlot, loadHdrEnvironment } from "../assetLoader";
import { surfaceAt } from "./trackLayouts";
import { buildDesertTheme, type DesertThemeView } from "./desertTheme";
import { buildMineTheme, type MineThemeView } from "./mineTheme";
import { buildIceTheme, cullIceAirDebris, ICE_DECOR_CLEAR_M, type IceThemeView } from "./iceTheme";
import { buildVillageTheme, type VillageThemeView } from "./villageTheme";
import { updateYBillboards } from "../assetLoader";
import { DECOR_WALL_CLEAR_M, START_LINE_S } from "../../config/constants";
import {
  PIT_APPROACH_GAP,
  PIT_FORK_PREVIEW_M,
  PIT_DIVIDER_START_AHEAD,
  PIT_SEPARATOR_HEIGHT,
  FORK_MAIN_CLEAR_WIDTH,
  PIT_SIGN_GANTRY_AHEAD,
  PIT_SIGN_PREVIEW_AHEAD,
  DECAL_VISUAL_LIFT,
  ROAD_SURFACE_LIFT,
  SIDE_FENCE_HEIGHT,
  USE_BLACKHOLE_PIT_TUNNEL,
} from "../../config/constants";
import { rampHeightAt, type BoostRamp } from "../ramps";
import { buildPitHubView, createPitChangeSignMaterial, PIT_CHANGE_SIGN_ASPECT, pitApproachVisible, pitApproachWidthOf, pitForkShift, pitGateOpen, pitOuterWiden, pitSideAt } from "../pitHub";
import { frameAt, loopDelta, projectNear, safeFenceLateral, tInRange, type CrossingMark, type Frame, type PitLane, type TrackRuntime } from "./trackData";
import { buildIceLoopView, frameFromIceLoop, iceLoopFrameAt, nearIceLoopRail } from "./iceLoop";
import { buildDesertHighway } from "./desertHighway";
import { insidePitFenceOpening, pitFenceBlocked, pitFenceCrosses, pitFenceOpeningAt, pitFenceOpenings, pitOuterFenceStart } from "./pitFenceOpenings";
import { alignDesertBox, alignDesertDecal, desertRoadBasis, desertResolveDecor } from "./desertDecor";

export interface Atmosphere {
  background: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  fogDensity: number;
  sky: SkyStyle;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  ambient: number;
  ambientIntensity: number;
  sun: number;
  sunIntensity: number;
  exposure: number;
}

export interface TrackView {
  object: THREE.Group;
  lamps: THREE.Mesh[];
  balloons: THREE.Object3D[];
  flags: THREE.Object3D[];
  atmosphere: Atmosphere;
  sky: ArcadeSky;
  occluders: THREE.Mesh[];
  cinemaHide: THREE.Object3D[];
  update: (time: number, camera?: THREE.Camera) => void;
  dispose: () => void;
}

type Store = MeshStore;

function geo(store: Store, geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!store.geos.includes(geometry)) store.geos.push(geometry);
  return geometry;
}

function mat<T extends THREE.Material>(store: Store, material: T): T {
  if (!store.mats.includes(material)) store.mats.push(material);
  return material;
}


function bandGeometry(frames: Frame[], leftLat: number, rightLat: number, lift: number, closed: boolean, across = 1, meters = 14): THREE.BufferGeometry {
  const count = frames.length;
  const positions = new Float32Array(count * 6);
  const normals = new Float32Array(count * 6);
  const uvs = new Float32Array(count * 4);
  let dist = 0;
  for (let i = 0; i < count; i += 1) {
    const frame = frames[i];
    if (i > 0) {
      const prev = frames[i - 1];
      dist += Math.hypot(frame.x - prev.x, frame.y - prev.y, frame.z - prev.z);
    }
    const base = i * 6;
    positions[base] = frame.x + frame.nx * leftLat;
    positions[base + 1] = frame.y + lift;
    positions[base + 2] = frame.z + frame.nz * leftLat;
    positions[base + 3] = frame.x + frame.nx * rightLat;
    positions[base + 4] = frame.y + lift;
    positions[base + 5] = frame.z + frame.nz * rightLat;
    normals[base + 1] = 1;
    normals[base + 4] = 1;
    const v = dist / meters;
    uvs[i * 4] = 0;
    uvs[i * 4 + 1] = v;
    uvs[i * 4 + 2] = across;
    uvs[i * 4 + 3] = v;
  }
  const segments = closed ? count : count - 1;
  const indices: number[] = [];
  for (let i = 0; i < segments; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = ((i + 1) % count) * 2;
    const d = c + 1;
    indices.push(a, b, c, b, d, c);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  if (indices.length >= 3) {
    const ia = indices[0];
    const ib = indices[1];
    const ic = indices[2];
    const ax = positions[ia * 3];
    const az = positions[ia * 3 + 2];
    const bx = positions[ib * 3];
    const bz = positions[ib * 3 + 2];
    const cx = positions[ic * 3];
    const cz = positions[ic * 3 + 2];
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    if (ny < 0) {
      for (let i = 0; i < indices.length; i += 3) {
        const swap = indices[i + 1];
        indices[i + 1] = indices[i + 2];
        indices[i + 2] = swap;
      }
    }
  }
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

function curbRibbon(frames: Frame[], side: number, half: number, closed: boolean): THREE.BufferGeometry {
  const profile = [
    { lat: half - 0.04, y: 0.05 },
    { lat: half + 0.16, y: 0.26 },
    { lat: half + 0.46, y: 0.34 },
    { lat: half + 0.9, y: 0.08 },
  ];
  const cols = profile.length;
  const rows = frames.length;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  let dist = 0;
  for (let row = 0; row < rows; row += 1) {
    const frame = frames[row];
    if (row > 0) dist += Math.hypot(frame.x - frames[row - 1].x, frame.z - frames[row - 1].z);
    for (let col = 0; col < cols; col += 1) {
      const point = profile[col];
      const lat = side * point.lat;
      const index = (row * cols + col) * 3;
      positions[index] = frame.x + frame.nx * lat;
      positions[index + 1] = frame.y + ROAD_SURFACE_LIFT + point.y;
      positions[index + 2] = frame.z + frame.nz * lat;
      uvs[(row * cols + col) * 2] = dist / 1.35;
      uvs[(row * cols + col) * 2 + 1] = col / (cols - 1);
    }
  }
  const indices: number[] = [];
  const segments = closed ? rows : rows - 1;
  for (let row = 0; row < segments; row += 1) {
    const row0 = row * cols;
    const row1 = ((row + 1) % rows) * cols;
    for (let col = 0; col < cols - 1; col += 1) {
      const a = row0 + col;
      const b = a + 1;
      const c = row1 + col;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function openRuns(track: TrackRuntime, side: number): Frame[][] {
  const runs: Frame[][] = [];
  let current: Frame[] = [];
  for (let i = 0; i < track.samples.length; i += 1) {
    const frame = track.samples[i];
    const bound = track.boundaries[i];
    const t = frame.s / track.length;
    const open = nearIceLoopRail(track, frame.s) || (side > 0 ? !bound.hasLeftWall : !bound.hasRightWall) || pitApproachVisible(track, t, side > 0 ? 1 : -1)
      || pitFenceBlocked(track, frame, side, track.def.roadHalfWidth + 0.4);
    if (open) {
      if (current.length > 1) runs.push(current);
      current = [];
    } else current.push(frame);
  }
  if (current.length > 1) runs.push(current);
  const sideOpenAtStart = side > 0 ? !track.boundaries[0].hasLeftWall : !track.boundaries[0].hasRightWall;
  const sideOpenAtEnd = side > 0 ? !track.boundaries[track.boundaries.length - 1].hasLeftWall : !track.boundaries[track.boundaries.length - 1].hasRightWall;
  if (runs.length >= 2 && !sideOpenAtStart && !sideOpenAtEnd) {
    const head = runs.shift();
    const tail = runs.pop();
    if (head && tail) runs.unshift(tail.concat(head));
  }
  const reach = track.length / Math.max(1, track.samples.length) + 0.5;
  for (const run of runs) {
    for (const opening of pitFenceOpenings(track)) {
      if (opening.side !== side) continue;
      const after = loopDelta(run[0].s, opening.pitOpenEnd, track.length);
      if (after > 0.05 && after <= reach) run.unshift(frameAt(track, opening.pitOpenEnd));
      const before = loopDelta(opening.pitOpenStart, run[run.length - 1].s, track.length);
      if (before > 0.05 && before <= reach) run.push(frameAt(track, opening.pitOpenStart));
    }
  }
  return runs;
}

interface PitEndPost {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

function pitEndPostAt(frame: Frame, lat: number): PitEndPost {
  return { x: frame.x + frame.nx * lat, y: frame.y + ROAD_SURFACE_LIFT, z: frame.z + frame.nz * lat, yaw: Math.atan2(frame.tx, frame.tz) };
}

function collectPitCutEnds(track: TrackRuntime, run: Frame[], side: number, half: number, out: PitEndPost[]): void {
  for (const opening of pitFenceOpenings(track)) {
    if (opening.side !== side) continue;
    const ends: [Frame, number][] = [[run[run.length - 1], opening.pitOpenStart], [run[0], opening.pitOpenEnd]];
    for (const [frame, edge] of ends) {
      if (Math.abs(loopDelta(frame.s, edge, track.length)) > 0.1) continue;
      out.push(pitEndPostAt(frame, side * safeFenceLateral(track, frame, side > 0 ? 1 : -1, half + 0.4)));
    }
  }
}

function addPitEndPosts(store: Store, root: THREE.Group, post: THREE.Material, spots: PitEndPost[]): void {
  if (spots.length === 0) return;
  const height = SIDE_FENCE_HEIGHT + 0.2;
  const body = new THREE.InstancedMesh(geo(store, new THREE.BoxGeometry(0.52, height, 0.52)), post, spots.length);
  const cap = new THREE.InstancedMesh(geo(store, new THREE.BoxGeometry(0.64, 0.16, 0.64)), post, spots.length);
  const dummy = new THREE.Object3D();
  spots.forEach((spot, index) => {
    dummy.rotation.set(0, spot.yaw, 0);
    dummy.position.set(spot.x, spot.y + height * 0.5, spot.z);
    dummy.updateMatrix();
    body.setMatrixAt(index, dummy.matrix);
    dummy.position.y = spot.y + height + 0.08;
    dummy.updateMatrix();
    cap.setMatrixAt(index, dummy.matrix);
  });
  for (const mesh of [body, cap]) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.sideFence = true;
    mesh.userData.pitEndPost = true;
    mesh.userData.pitForkKeep = true;
    root.add(mesh);
  }
}

function rangeFrames(track: TrackRuntime, t0: number, t1: number): Frame[] {
  const span = Math.max(0.001, t1 - t0);
  const count = Math.max(6, Math.round(span * track.length / 3));
  const frames: Frame[] = [];
  for (let i = 0; i <= count; i += 1) {
    frames.push(frameAt(track, (t0 + (span * i) / count) * track.length));
  }
  return frames;
}

function pitSpans(pit: PitLane): [number, number][] {
  if (pit.t0 <= pit.t1) return [[pit.t0, pit.t1]];
  return [[pit.t0, 1], [0, pit.t1]];
}

function courseReach(track: TrackRuntime): number {
  let reach = 280;
  for (const frame of track.samples) reach = Math.max(reach, Math.hypot(frame.x, frame.z));
  return reach;
}

function addSurface(store: Store, root: THREE.Group, frames: Frame[], left: number, right: number, lift: number, closed: boolean, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geo(store, bandGeometry(frames, left, right, lift, closed, 1, 8)), material);
  mesh.receiveShadow = true;
  mesh.userData.driveSurface = true;
  root.add(mesh);
  return mesh;
}

function roadZone(track: TrackRuntime, frame: Frame): "tunnel" | "deck" | "ground" | "stone" | "dirt" | "wood" {
  const t = frame.s / track.length;
  if (track.tunnel && tInRange(t, track.tunnel.t0, track.tunnel.t1)) return "tunnel";
  const surface = surfaceAt(track.zones, t);
  if (surface === "stone" || surface === "dirt" || surface === "wood") return surface;
  if (frame.y >= 3.2) return "deck";
  return "ground";
}

function zoneRuns(track: TrackRuntime): { frames: Frame[]; zone: "tunnel" | "deck" | "ground" | "stone" | "dirt" | "wood" }[] {
  const runs: { frames: Frame[]; zone: "tunnel" | "deck" | "ground" | "stone" | "dirt" | "wood" }[] = [];
  let current: Frame[] = [];
  let zone = roadZone(track, track.samples[0]);
  let prevLoop = false;
  for (const frame of track.samples) {
    const onLoop = nearIceLoopRail(track, frame.s);
    if (onLoop) {
      if (current.length > 0 && track.iceLoop) {
        const mouth = iceLoopFrameAt(track, track.iceLoop.railS0);
        if (mouth) current.push(frameFromIceLoop(mouth));
      }
      if (current.length > 1) runs.push({ frames: current, zone });
      current = [];
      prevLoop = true;
      continue;
    }
    if (prevLoop && track.iceLoop) {
      const exit = iceLoopFrameAt(track, track.iceLoop.railS1);
      if (exit) current.push(frameFromIceLoop(exit));
    }
    prevLoop = false;
    const next = roadZone(track, frame);
    if (current.length === 0) zone = next;
    if (next !== zone && current.length > 0) {
      current.push(frame);
      runs.push({ frames: current, zone });
      current = [frame];
      zone = next;
    } else current.push(frame);
  }
  if (current.length > 1) runs.push({ frames: current, zone });
  return runs;
}

function skirtGeometry(frames: Frame[], side: number, half: number, closed: boolean): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    const lat = side * (half + 0.02);
    positions.push(frame.x + frame.nx * lat, frame.y + ROAD_SURFACE_LIFT, frame.z + frame.nz * lat);
    positions.push(frame.x + frame.nx * lat, frame.y + ROAD_SURFACE_LIFT - 0.72, frame.z + frame.nz * lat);
  }
  const segments = closed ? frames.length : frames.length - 1;
  for (let i = 0; i < segments; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = ((i + 1) % frames.length) * 2;
    const d = c + 1;
    if (side > 0) indices.push(a, c, b, b, c, d);
    else indices.push(a, b, c, b, d, c);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const fencePillarDummy = new THREE.Object3D();

function addInstancedFencePillars(store: Store, root: THREE.Group, track: TrackRuntime, post: THREE.Material, all: { x: number; y: number; z: number }[]): void {
  const spots = all.filter((spot) => !insidePitFenceOpening(track, spot.x, spot.y - ROAD_SURFACE_LIFT - SIDE_FENCE_HEIGHT * 0.5, spot.z));
  if (spots.length === 0) return;
  const mesh = new THREE.InstancedMesh(geo(store, new THREE.BoxGeometry(0.28, SIDE_FENCE_HEIGHT + 0.12, 0.28)), post, spots.length);
  spots.forEach((spot, index) => {
    fencePillarDummy.position.set(spot.x, spot.y, spot.z);
    fencePillarDummy.updateMatrix();
    mesh.setMatrixAt(index, fencePillarDummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData.sideFence = true;
  mesh.userData.fencePillars = true;
  root.add(mesh);
}

function mergeFencePillars(store: Store, root: THREE.Group): void {
  const parts = root.children.filter((obj) => obj.userData.fencePillars && obj.visible) as THREE.InstancedMesh[];
  if (parts.length < 2) return;
  const total = parts.reduce((sum, part) => sum + part.count, 0);
  const merged = new THREE.InstancedMesh(geo(store, new THREE.BoxGeometry(0.28, SIDE_FENCE_HEIGHT + 0.12, 0.28)), parts[0].material, total);
  const matrix = new THREE.Matrix4();
  let index = 0;
  for (const part of parts) {
    for (let i = 0; i < part.count; i += 1) {
      part.getMatrixAt(i, matrix);
      merged.setMatrixAt(index, matrix);
      index += 1;
    }
    part.removeFromParent();
    part.dispose();
  }
  merged.instanceMatrix.needsUpdate = true;
  merged.computeBoundingSphere();
  merged.castShadow = false;
  merged.receiveShadow = false;
  merged.userData.sideFence = true;
  root.add(merged);
}

function addSafetyBarrier(store: Store, root: THREE.Group, track: TrackRuntime, frames: Frame[], side: number, half: number, panel: THREE.Material, post: THREE.Material, occluders: THREE.Mesh[]): void {
  if (frames.length < 2) return;
  const panelMesh = new THREE.Mesh(geo(store, skirtlessBarrier(track, frames, side, half)), panel);
  panelMesh.userData.sideFence = true;
  panelMesh.castShadow = false;
  panelMesh.receiveShadow = false;
  root.add(panelMesh);
  occluders.push(panelMesh);
  const cap = new THREE.Mesh(geo(store, bandGeometry(frames, side * (half + 0.62), side * (half + 0.18), ROAD_SURFACE_LIFT + SIDE_FENCE_HEIGHT, false, 1, 4)), post);
  cap.userData.sideFence = true;
  cap.castShadow = false;
  cap.receiveShadow = false;
  root.add(cap);
  const spots: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < frames.length; i += 3) {
    const frame = frames[i];
    const lat = safeFenceLateral(track, frame, side > 0 ? 1 : -1, half + 0.4);
    spots.push({
      x: frame.x + frame.nx * side * lat,
      y: frame.y + ROAD_SURFACE_LIFT + SIDE_FENCE_HEIGHT * 0.5,
      z: frame.z + frame.nz * side * lat,
    });
  }
  addInstancedFencePillars(store, root, track, post, spots);
}

function skirtlessBarrier(track: TrackRuntime, frames: Frame[], side: number, half: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let dist = 0;
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    if (i > 0) dist += Math.hypot(frame.x - frames[i - 1].x, frame.z - frames[i - 1].z);
    const lat = side * safeFenceLateral(track, frame, side > 0 ? 1 : -1, half + 0.4);
    positions.push(frame.x + frame.nx * lat, frame.y + ROAD_SURFACE_LIFT + 0.28, frame.z + frame.nz * lat);
    positions.push(frame.x + frame.nx * lat, frame.y + ROAD_SURFACE_LIFT + SIDE_FENCE_HEIGHT, frame.z + frame.nz * lat);
    uvs.push(dist / 2.4, 0, dist / 2.4, 1);
  }
  for (let i = 0; i < frames.length - 1; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    if (side > 0) indices.push(a, c, b, b, c, d);
    else indices.push(a, b, c, b, d, c);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addCourse(store: Store, root: THREE.Group, track: TrackRuntime, ground: THREE.Material, deck: THREE.Material, tunnel: THREE.Material, stone: THREE.Material, dirt: THREE.Material, wood: THREE.Material, shoulder: THREE.Material, curb: THREE.Material, skirt: THREE.Material, panel: THREE.Material, post: THREE.Material, occluders: THREE.Mesh[], endPosts: PitEndPost[]): void {
  const half = track.def.roadHalfWidth;
  for (const run of zoneRuns(track)) {
    const material = run.zone === "tunnel" ? tunnel : run.zone === "deck" ? deck : run.zone === "stone" ? stone : run.zone === "dirt" ? dirt : run.zone === "wood" ? wood : ground;
    addSurface(store, root, run.frames, half, -half, ROAD_SURFACE_LIFT, false, material);
  }
  for (const side of [1, -1] as const) {
    const skirtRuns: Frame[][] = [];
    let skirtRun: Frame[] = [];
    let prevLoop = false;
    for (const frame of track.samples) {
      if (nearIceLoopRail(track, frame.s)) {
        if (skirtRun.length > 0 && track.iceLoop) {
          const mouth = iceLoopFrameAt(track, track.iceLoop.railS0);
          if (mouth) skirtRun.push(frameFromIceLoop(mouth));
        }
        if (skirtRun.length > 1) skirtRuns.push(skirtRun);
        skirtRun = [];
        prevLoop = true;
        continue;
      }
      if (prevLoop && track.iceLoop) {
        const exit = iceLoopFrameAt(track, track.iceLoop.railS1);
        if (exit) skirtRun.push(frameFromIceLoop(exit));
      }
      prevLoop = false;
      skirtRun.push(frame);
    }
    if (skirtRun.length > 1) skirtRuns.push(skirtRun);
    for (const run of skirtRuns) {
      const skirtMesh = new THREE.Mesh(geo(store, skirtGeometry(run, side, half, false)), skirt);
      skirtMesh.userData.driveSurface = true;
      root.add(skirtMesh);
    }
    const runs = openRuns(track, side);
    for (const frames of runs) {
      const closed = false;
      const curbMesh = new THREE.Mesh(geo(store, curbRibbon(frames, side, half, closed)), curb);
      curbMesh.userData.fenceSide = side > 0 ? "left" : "right";
      curbMesh.userData.fenceSegments = frames.length;
      root.add(curbMesh);
      addSafetyBarrier(store, root, track, frames, side, half, panel, post, occluders);
      collectPitCutEnds(track, frames, side, half, endPosts);
      const inner = side * (half + 0.82);
      const outer = side * (half + 3.1);
      addSurface(store, root, frames, inner, outer, ROAD_SURFACE_LIFT - 0.01, closed, shoulder);
    }
  }
}

function addLaneSealFences(store: Store, root: THREE.Group, track: TrackRuntime, panel: THREE.Material, post: THREE.Material, occluders: THREE.Mesh[]): void {
  for (const side of [1, -1] as const) {
    const points: { x: number; y: number; z: number }[] = [];
    const flush = (): void => {
      if (points.length < 2) {
        points.length = 0;
        return;
      }
      const positions: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i < points.length; i += 1) {
        const point = points[i];
        positions.push(point.x, point.y + ROAD_SURFACE_LIFT + 0.28, point.z);
        positions.push(point.x, point.y + ROAD_SURFACE_LIFT + SIDE_FENCE_HEIGHT, point.z);
      }
      for (let i = 0; i < points.length - 1; i += 1) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geo(store, geometry), panel);
      mesh.userData.sideFence = true;
      root.add(mesh);
      occluders.push(mesh);
      const spots: { x: number; y: number; z: number }[] = [];
      for (let i = 0; i < points.length; i += 3) {
        const point = points[i];
        spots.push({ x: point.x, y: point.y + ROAD_SURFACE_LIFT + SIDE_FENCE_HEIGHT * 0.5, z: point.z });
      }
      addInstancedFencePillars(store, root, track, post, spots);
      points.length = 0;
    };
    for (let i = 0; i < track.samples.length; i += 1) {
      const bound = track.boundaries[i];
      const sealed = side > 0 ? bound.hasLeftSeal : bound.hasRightSeal;
      const sample = track.samples[i];
      const sealX = side > 0 ? bound.leftSealX : bound.rightSealX;
      const sealZ = side > 0 ? bound.leftSealZ : bound.rightSealZ;
      if (!sealed || pitFenceOpeningAt(track, sample.s, side) || insidePitFenceOpening(track, sealX, sample.y, sealZ)) {
        flush();
        continue;
      }
      if (points.length === 0) {
        const prev = track.samples[(i - 1 + track.samples.length) % track.samples.length];
        const prevBound = track.boundaries[(i - 1 + track.boundaries.length) % track.boundaries.length];
        const prevClosed = (side > 0 ? prevBound.hasLeftWall : prevBound.hasRightWall) && !pitFenceOpeningAt(track, prev.s, side);
        if (prevClosed) {
          points.push({
            x: prev.x + prev.nx * side * (track.def.roadHalfWidth + 0.4),
            y: prev.y,
            z: prev.z + prev.nz * side * (track.def.roadHalfWidth + 0.4),
          });
        }
      }
      points.push({
        x: side > 0 ? bound.leftSealX : bound.rightSealX,
        y: sample.y,
        z: side > 0 ? bound.leftSealZ : bound.rightSealZ,
      });
    }
    flush();
  }
}

function addOpenBoundaryFences(store: Store, root: THREE.Group, track: TrackRuntime, panel: THREE.Material, post: THREE.Material, occluders: THREE.Mesh[]): void {
  const half = track.def.roadHalfWidth;
  for (const side of [1, -1] as const) {
    const points: { x: number; y: number; z: number }[] = [];
    const flush = (): void => {
      if (points.length < 2) {
        points.length = 0;
        return;
      }
      const positions: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i < points.length; i += 1) {
        const point = points[i];
        positions.push(point.x, point.y + ROAD_SURFACE_LIFT + 0.28, point.z);
        positions.push(point.x, point.y + ROAD_SURFACE_LIFT + SIDE_FENCE_HEIGHT, point.z);
      }
      for (let i = 0; i < points.length - 1; i += 1) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geo(store, geometry), panel);
      mesh.userData.sideFence = true;
      root.add(mesh);
      occluders.push(mesh);
      const spots: { x: number; y: number; z: number }[] = [];
      for (let i = 0; i < points.length; i += 3) {
        const point = points[i];
        spots.push({ x: point.x, y: point.y + ROAD_SURFACE_LIFT + SIDE_FENCE_HEIGHT * 0.5, z: point.z });
      }
      addInstancedFencePillars(store, root, track, post, spots);
      points.length = 0;
    };
    for (let i = 0; i < track.samples.length; i += 1) {
      const bound = track.boundaries[i];
      const closed = side > 0 ? bound.hasLeftWall : bound.hasRightWall;
      const sealed = side > 0 ? bound.hasLeftSeal : bound.hasRightSeal;
      const t = track.samples[i].s / track.length;
      const intended = track.openings.some((opening) => {
        if (opening.side !== "both" && opening.side !== (side > 0 ? "left" : "right")) return false;
        return tInRange(t, opening.t0, opening.t1);
      });
      const pitOpen = pitApproachVisible(track, t, side > 0 ? 1 : -1) || pitGateOpen(track, t, side > 0 ? 1 : -1)
        || (!closed && !sealed && pitFenceBlocked(track, track.samples[i], side, half + 0.42));
      if (closed || sealed || intended || pitOpen) {
        flush();
        continue;
      }
      const frame = track.samples[i];
      points.push({
        x: frame.x + frame.nx * side * (half + 0.42),
        y: frame.y,
        z: frame.z + frame.nz * side * (half + 0.42),
      });
    }
    flush();
  }
}

/** Adds a straight side rail, keeping only the parts outside pit openings. */
function addPitSafeRail(store: Store, root: THREE.Group, track: TrackRuntime, frame: Frame, side: number, lateral: number, width: number, height: number, length: number, centerY: number, material: THREE.Material, tag: boolean): void {
  const yaw = Math.atan2(frame.tx, frame.tz);
  const place = (from: number, to: number): void => {
    const span = to - from;
    if (span < 0.5) return;
    const mid = (from + to) * 0.5;
    const rail = new THREE.Mesh(geo(store, new THREE.BoxGeometry(width, height, span)), material);
    rail.position.set(frame.x + frame.nx * side * lateral + frame.tx * mid, centerY, frame.z + frame.nz * side * lateral + frame.tz * mid);
    rail.rotation.y = yaw;
    if (tag) rail.userData.sideFence = true;
    root.add(rail);
  };
  const halfLen = length * 0.5;
  const blocked = (offset: number): boolean => {
    if (pitFenceOpeningAt(track, frame.s + offset, side)) return true;
    return insidePitFenceOpening(track, frame.x + frame.nx * side * lateral + frame.tx * offset, frame.y, frame.z + frame.nz * side * lateral + frame.tz * offset);
  };
  if (!pitFenceCrosses(track, frame.s - halfLen, frame.s + halfLen, side) && !blocked(-halfLen) && !blocked(0) && !blocked(halfLen)) {
    place(-halfLen, halfLen);
    return;
  }
  let start: number | null = null;
  const step = 0.5;
  for (let offset = -halfLen; offset <= halfLen + 1e-6; offset += step) {
    const open = blocked(offset);
    if (!open && start === null) start = offset;
    if (open && start !== null) {
      place(start, offset - step);
      start = null;
    }
  }
  if (start !== null) place(start, halfLen);
}

function addCrossings(store: Store, root: THREE.Group, track: TrackRuntime, road: THREE.Material): void {
  if (track.shortcut) {
    const frames = track.shortcut.samples.map((frame, index) => ({ ...frame, s: index }));
    addSurface(store, root, frames, 6.4, -6.4, ROAD_SURFACE_LIFT, false, road);
  }
  if (track.def.id === "forest") return;
  const rail = mat(store, new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.4 }));
  const pillar = mat(store, new THREE.MeshStandardMaterial({ color: 0x8d939c, roughness: 0.7 }));
  const placed: { x: number; z: number }[] = [];
  for (const mark of track.crossings) {
    if (placed.some((spot) => Math.hypot(spot.x - mark.x, spot.z - mark.z) < 28)) continue;
    placed.push({ x: mark.x, z: mark.z });
    if (mark.kind === "over" || mark.kind === "under") {
      const under = track.crossings.find((item) => item.kind === "under" && Math.hypot(item.x - mark.x, item.z - mark.z) < 28) ?? mark;
      const frame = frameAt(track, under.s);
      const deckY = Math.max(mark.y, under.y + 4);
      for (const side of [-1, 1] as const) {
        const post = new THREE.Mesh(geo(store, new THREE.CylinderGeometry(0.45, 0.6, Math.max(2, deckY), 8)), pillar);
        post.position.set(frame.x + frame.nx * side * (track.def.roadHalfWidth + 3.2), deckY * 0.5, frame.z + frame.nz * side * (track.def.roadHalfWidth + 3.2));
        post.castShadow = false;
        root.add(post);
      }
      const over = track.crossings.find((item) => item.kind === "over" && Math.hypot(item.x - mark.x, item.z - mark.z) < 28) ?? mark;
      const deck = frameAt(track, over.s);
      for (const side of [-1, 1] as const) {
        addPitSafeRail(store, root, track, deck, side, track.def.roadHalfWidth + 0.35, 0.28, 0.7, 10, deck.y + 0.7, rail, false);
      }
    }
    if (mark.kind === "flat") {
      const arrow = new THREE.Mesh(geo(store, new THREE.BoxGeometry(1.2, 0.04, 4.2)), mat(store, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x88ddff, emissiveIntensity: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
      arrow.position.set(mark.x, mark.y + ROAD_SURFACE_LIFT + DECAL_VISUAL_LIFT, mark.z);
      arrow.userData.driveSurface = true;
      arrow.userData.visualOnly = true;
      root.add(arrow);
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 64;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#fff4c8";
        ctx.fillRect(0, 0, 256, 64);
        ctx.fillStyle = "#b42318";
        ctx.font = "700 28px sans-serif";
        ctx.fillText("교차로 주의!", 28, 42);
      }
      const texture = new THREE.CanvasTexture(canvas);
      store.textures.push(texture);
      const sign = new THREE.Mesh(geo(store, new THREE.PlaneGeometry(4.6, 2.1)), mat(store, new THREE.MeshBasicMaterial({ map: texture, side: THREE.FrontSide })));
      const frame = frameAt(track, mark.s);
      if (track.def.id === "ice") {
        const crossClear = ICE_DECOR_CLEAR_M + 2.3;
        sign.position.set(frame.x + frame.nx * (track.def.roadHalfWidth + crossClear), mark.y + SIDE_FENCE_HEIGHT + 1.2, frame.z + frame.nz * (track.def.roadHalfWidth + crossClear));
        sign.userData.visualOnly = true;
      } else {
        sign.position.set(mark.x + track.def.roadHalfWidth + 3.4, mark.y + SIDE_FENCE_HEIGHT + 1.2, mark.z);
      }
      sign.rotation.y = Math.atan2(-frame.tx, -frame.tz);
      root.add(sign);
    }
  }
}

function addTunnelAndDeck(store: Store, root: THREE.Group, track: TrackRuntime): THREE.Mesh[] {
  const occluders: THREE.Mesh[] = [];
  const glass = mat(store, new THREE.MeshStandardMaterial({ color: 0x9fe7ff, transparent: false, opacity: 1, roughness: 0.28, metalness: 0.06, emissive: 0x3aa0c8, emissiveIntensity: 0.18 }));
  const neon = mat(store, new THREE.MeshStandardMaterial({ color: 0x7cf0ff, emissive: 0x39d0ff, emissiveIntensity: 1.6, roughness: 0.3 }));
  const guide = mat(store, new THREE.MeshStandardMaterial({ color: 0xfff1a8, emissive: 0xffd56a, emissiveIntensity: 1.2 }));
  if (track.tunnel && track.def.id !== "mine" && track.def.id !== "forest") {
    const frames = rangeFrames(track, track.tunnel.t0, track.tunnel.t1);
    const ringSpots: THREE.Matrix4[] = [];
    const lampSpots: THREE.Matrix4[] = [];
    const tunnelDummy = new THREE.Object3D();
    for (let i = 0; i < frames.length; i += 6) {
      const frame = frames[i];
      const overFork = track.pitLanes.some((lane) => {
        const ahead = loopDelta(frame.s, lane.entryTrackT * track.length - lane.approachLength, track.length);
        return ahead > -PIT_SIGN_PREVIEW_AHEAD - 6 && ahead < lane.approachLength + 18;
      });
      if (overFork) continue;
      const yaw = Math.atan2(frame.tx, frame.tz);
      const arch = new THREE.Mesh(geo(store, new THREE.TorusGeometry(track.def.roadHalfWidth + 1.2, 0.28, 6, 12, Math.PI)), glass);
      arch.castShadow = false;
      arch.receiveShadow = false;
      arch.position.set(frame.x, frame.y + 0.2, frame.z);
      arch.rotation.y = yaw;
      arch.rotation.z = Math.PI;
      root.add(arch);
      occluders.push(arch);
      tunnelDummy.position.set(frame.x, frame.y + 9, frame.z);
      tunnelDummy.rotation.set(0, yaw, Math.PI);
      tunnelDummy.updateMatrix();
      ringSpots.push(tunnelDummy.matrix.clone());
      for (const side of [-1, 1] as const) {
        tunnelDummy.position.set(
          frame.x + frame.nx * side * (track.def.roadHalfWidth - 0.6),
          frame.y + 0.08,
          frame.z + frame.nz * side * (track.def.roadHalfWidth - 0.6),
        );
        tunnelDummy.rotation.set(0, yaw, 0);
        tunnelDummy.updateMatrix();
        lampSpots.push(tunnelDummy.matrix.clone());
      }
    }
    if (ringSpots.length > 0) {
      const rings = new THREE.InstancedMesh(geo(store, new THREE.TorusGeometry(track.def.roadHalfWidth + 0.4, 0.08, 6, 16, Math.PI)), neon, ringSpots.length);
      ringSpots.forEach((matrix, index) => rings.setMatrixAt(index, matrix));
      rings.instanceMatrix.needsUpdate = true;
      rings.castShadow = false;
      rings.receiveShadow = false;
      root.add(rings);
    }
    if (lampSpots.length > 0) {
      const lamps = new THREE.InstancedMesh(geo(store, new THREE.BoxGeometry(0.18, 0.08, 1.6)), guide, lampSpots.length);
      lampSpots.forEach((matrix, index) => lamps.setMatrixAt(index, matrix));
      lamps.instanceMatrix.needsUpdate = true;
      lamps.castShadow = false;
      lamps.receiveShadow = false;
      root.add(lamps);
    }
  }
  const overMarks = track.def.id === "forest" ? [] : track.crossings.filter((item) => item.kind === "over");
  const overClusters: CrossingMark[] = [];
  for (const mark of overMarks) {
    if (overClusters.some((spot) => Math.hypot(spot.x - mark.x, spot.z - mark.z) < 28)) continue;
    overClusters.push(mark);
  }
  for (const mark of overClusters) {
    const frame = frameAt(track, mark.s);
    const slab = new THREE.Mesh(geo(store, new THREE.BoxGeometry(track.def.roadHalfWidth * 2.02, 0.22, 18)), mat(store, new THREE.MeshStandardMaterial({ color: 0x3a414c, roughness: 0.7, transparent: false, opacity: 1, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 })));
    slab.position.set(frame.x, frame.y - 0.26, frame.z);
    slab.rotation.y = Math.atan2(frame.tx, frame.tz);
    slab.userData.driveSurface = true;
    root.add(slab);
    occluders.push(slab);
    for (const side of [-1, 1] as const) {
      const railMat = mat(store, new THREE.MeshStandardMaterial({ color: 0xe8f6ff, transparent: false, opacity: 1, depthWrite: true, roughness: 0.2 }));
      addPitSafeRail(store, root, track, frame, side, track.def.roadHalfWidth + 0.3, 0.42, SIDE_FENCE_HEIGHT, 18, frame.y + ROAD_SURFACE_LIFT + SIDE_FENCE_HEIGHT * 0.5, railMat, true);
    }
  }
  const under = track.crossings.find((mark) => mark.kind === "under");
  if (under) {
    const frame = frameAt(track, under.s);
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#123044";
      ctx.fillRect(0, 0, 256, 64);
      ctx.fillStyle = "#fff4c8";
      ctx.font = "700 26px sans-serif";
      ctx.fillText("교차 구간 ↑", 48, 42);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.flipY = false;
    store.textures.push(texture);
    const arrow = new THREE.Mesh(geo(store, new THREE.PlaneGeometry(8, 2)), mat(store, new THREE.MeshBasicMaterial({ map: texture, transparent: false, opacity: 1, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    layTrackArrow(track, arrow, frame, frame.x, frame.z, 0.05);
    arrow.userData.driveSurface = true;
    arrow.userData.visualOnly = true;
    root.add(arrow);
  }
  return occluders;
}

function addPitLanes(store: Store, root: THREE.Group, track: TrackRuntime, pitMat: THREE.Material): void {
  for (const pit of track.pits) {
    for (const [t0, t1] of pitSpans(pit)) {
      const frames = rangeFrames(track, t0, t1);
      const left = pit.lateral + pit.halfWidth;
      const right = pit.lateral - pit.halfWidth;
      const mesh = new THREE.Mesh(geo(store, bandGeometry(frames, left, right, ROAD_SURFACE_LIFT + 0.02, false)), pitMat);
      mesh.userData.driveSurface = true;
      mesh.receiveShadow = true;
      root.add(mesh);
    }
  }
}


function layDecal(store: Store, root: THREE.Group, track: TrackRuntime, travel: number, length: number, texture: THREE.Texture, widthScale = 1): void {
  const frame = frameAt(track, travel);
  const mesh = new THREE.Mesh(
    geo(store, new THREE.PlaneGeometry(track.def.roadHalfWidth * 2 * widthScale, length)),
    mat(store, new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })),
  );
  mesh.userData.driveSurface = true;
  mesh.userData.visualOnly = true;
  if (track.def.id === "forest") {
    alignDesertDecal(mesh, frame, frame.x, frame.z, 0.08);
  } else {
    mesh.position.set(frame.x, frame.y + ROAD_SURFACE_LIFT + DECAL_VISUAL_LIFT, frame.z);
    mesh.rotation.order = "YXZ";
    mesh.rotation.y = Math.atan2(frame.tx, frame.tz);
    mesh.rotation.x = -Math.PI / 2;
  }
  root.add(mesh);
}

function addStartLine(store: Store, root: THREE.Group, track: TrackRuntime): void {
  const texture = startGrid();
  store.textures.push(texture);
  layDecal(store, root, track, START_LINE_S + 10, 7.5, texture, 0.96);
  layDecal(store, root, track, START_LINE_S, 10, texture, 0.96);
}


const surfaceCache = new Map<string, SurfaceSet>();

function cachedSurface(key: string, make: () => SurfaceSet): SurfaceSet {
  const hit = surfaceCache.get(key);
  if (hit) return hit;
  const made = make();
  surfaceCache.set(key, made);
  return made;
}

function sharedSurfaceTextures(): Set<THREE.Texture> {
  const shared = new Set<THREE.Texture>();
  for (const set of surfaceCache.values()) {
    shared.add(set.albedo);
    shared.add(set.roughness);
    shared.add(set.bump);
    if (set.emissive) shared.add(set.emissive);
  }
  return shared;
}

function themeSurfaces(themeName: ReturnType<typeof visualTheme>, industrial = false): {
  main: SurfaceSet;
  alt: SurfaceSet;
  shoulder: SurfaceSet;
  pit: SurfaceSet;
  mainOpts: { bumpScale: number; metalness: number; roughness: number; envMapIntensity: number; emissiveIntensity?: number };
  altOpts: { bumpScale: number; metalness: number; roughness: number; envMapIntensity: number; emissiveIntensity?: number };
} {
  const main = industrial ? cachedSurface("villageIndustrialAsphalt", villageIndustrialAsphalt) : cachedSurface("guideAsphalt", guideAsphalt);
  const pit = cachedSurface("pitSlate", pitSlate);
  if (themeName === "sea") {
    return {
      main,
      alt: cachedSurface("guideAsphalt", guideAsphalt),
      shoulder: cachedSurface("sandRipple", sandRipple),
      pit,
      mainOpts: { bumpScale: 0.04, metalness: 0.04, roughness: 1, envMapIntensity: 0.35 },
      altOpts: { bumpScale: 0.04, metalness: 0.04, roughness: 1, envMapIntensity: 0.35 },
    };
  }
  if (themeName === "space") {
    return {
      main,
      alt: cachedSurface("guideAsphalt", guideAsphalt),
      shoulder: cachedSurface("forestFloor", forestFloor),
      pit,
      mainOpts: { bumpScale: 0.04, metalness: 0.06, roughness: 1, envMapIntensity: 0.4 },
      altOpts: { bumpScale: 0.04, metalness: 0.06, roughness: 1, envMapIntensity: 0.4 },
    };
  }
  if (themeName === "desert") {
    return {
      main,
      alt: cachedSurface("guideAsphalt", guideAsphalt),
      shoulder: cachedSurface("sandRipple", sandRipple),
      pit,
      mainOpts: { bumpScale: 0.04, metalness: 0.03, roughness: 1, envMapIntensity: 0.3 },
      altOpts: { bumpScale: 0.04, metalness: 0.03, roughness: 1, envMapIntensity: 0.3 },
    };
  }
  return {
    main,
    alt: industrial ? cachedSurface("villageIndustrialAsphalt", villageIndustrialAsphalt) : cachedSurface("guideAsphalt", guideAsphalt),
    shoulder: industrial ? cachedSurface("villageIndustrialShoulder", villageIndustrialShoulder) : cachedSurface("forestFloor", forestFloor),
    pit,
    mainOpts: { bumpScale: 0.04, metalness: 0.03, roughness: 1, envMapIntensity: 0.3 },
    altOpts: { bumpScale: 0.04, metalness: 0.03, roughness: 1, envMapIntensity: 0.3 },
  };
}

const TITLES: Record<TrackRuntime["def"]["id"], { arch: string; balloons: number[] }> = {
  village: { arch: "INDUSTRIAL CITY", balloons: [0xf59e0b, 0x3b82f6, 0xe5e7eb, 0x4b5563, 0xf97316] },
  forest: { arch: "MIRAGE DESERT", balloons: [0xff9e3d, 0xffe066, 0xff6b6b, 0x3ec0d8, 0xfff1d0] },
  ice: { arch: "AURORA ICE COAST", balloons: [0x5ce1e6, 0xff66c4, 0xffffff, 0x9d4edd, 0x8fd0ff] },
  mine: { arch: "CRYSTAL MINE", balloons: [0x00e5ff, 0xffb300, 0xc084fc, 0xfff6ea, 0xff5d8f] },
  tutorial: { arch: "SPROUT ACADEMY", balloons: [0xf59e0b, 0x3b82f6, 0xe5e7eb, 0x4b5563, 0x22d3ee] },
};

export function getTrackAtmosphere(id: TrackRuntime["def"]["id"]): Atmosphere {
  return ATMOSPHERE[id];
}

const ATMOSPHERE: Record<TrackRuntime["def"]["id"], Atmosphere> = {
  village: {
    background: 0x8fa8c8, fog: 0xa8bdd6, fogNear: 320, fogFar: 1720, fogDensity: 0.00036, sky: "city",
    hemiSky: 0xd5e2f0, hemiGround: 0x4b5268, hemiIntensity: 0.74, ambient: 0xf4efe6, ambientIntensity: 0.18, sun: 0xffe0b4, sunIntensity: 1.78, exposure: 1.02,
  },
  forest: {
    background: 0x7eb4d8, fog: 0xf0c49a, fogNear: 180, fogFar: 1340, fogDensity: 0.00078, sky: "sun",
    hemiSky: 0x9fd0f2, hemiGround: 0xc9a06a, hemiIntensity: 1.08, ambient: 0xfff1dc, ambientIntensity: 0.26, sun: 0xffd19a, sunIntensity: 2.38, exposure: 1.14,
  },
  ice: {
    background: 0x1a3260, fog: 0x29467a, fogNear: 200, fogFar: 1400, fogDensity: 0.00074, sky: "sea",
    hemiSky: 0x9ee8ff, hemiGround: 0x937ec4, hemiIntensity: 1.06, ambient: 0xeff8ff, ambientIntensity: 0.28, sun: 0xe8f6ff, sunIntensity: 2.16, exposure: 1.12,
  },
  mine: {
    background: 0x0c1424, fog: 0x163038, fogNear: 175, fogFar: 1280, fogDensity: 0.0008, sky: "nebula",
    hemiSky: 0x8fd4e0, hemiGround: 0x3a2a28, hemiIntensity: 1.16, ambient: 0xd5e4ea, ambientIntensity: 0.38, sun: 0xe8f2ff, sunIntensity: 1.94, exposure: 1.18,
  },
  tutorial: {
    background: 0x8fa8c8, fog: 0xa8bdd6, fogNear: 320, fogFar: 1720, fogDensity: 0.00036, sky: "city",
    hemiSky: 0xd5e2f0, hemiGround: 0x4b5268, hemiIntensity: 0.74, ambient: 0xf4efe6, ambientIntensity: 0.18, sun: 0xffe0b4, sunIntensity: 1.78, exposure: 1.02,
  },
};

/** sideDot = dot(T_next, R), R = normalize(cross(T, UP)). >0 우회전, <0 좌회전. */
function turnSideDot(frame: Frame, next: Frame): number {
  const tLen = Math.hypot(frame.tx, frame.tz) || 1;
  const nLen = Math.hypot(next.tx, next.tz) || 1;
  const tx = frame.tx / tLen;
  const tz = frame.tz / tLen;
  const rx = -tz;
  const rz = tx;
  return (next.tx / nLen) * rx + (next.tz / nLen) * rz;
}

function roadPadHalfLimit(track: TrackRuntime, padHalfWidth: number): number {
  return Math.max(0, track.def.roadHalfWidth - padHalfWidth - 1);
}

function clampRoadLateral(track: TrackRuntime, frame: Frame, x: number, z: number, padHalfWidth: number): { x: number; z: number } {
  const lat = (x - frame.x) * frame.nx + (z - frame.z) * frame.nz;
  const limit = roadPadHalfLimit(track, padHalfWidth);
  const clamped = Math.max(-limit, Math.min(limit, lat));
  return {
    x: frame.x + frame.nx * clamped,
    z: frame.z + frame.nz * clamped,
  };
}

const alignRight = new THREE.Vector3();
const alignUp = new THREE.Vector3();
const alignForward = new THREE.Vector3();
const alignBasis = new THREE.Matrix4();

function alignRoadDecal(mesh: THREE.Object3D, frame: Frame, x: number, z: number, lift: number): void {
  const basis = desertRoadBasis(frame);
  const right = alignRight.set(basis.nx, basis.ny, basis.nz);
  const up = alignUp.set(basis.ux, basis.uy, basis.uz);
  // Local +Y follows -tangent so local +Z stays road-up. Floor arrows compensate in UV (flipY).
  const back = alignForward.set(-basis.tx, -basis.ty, -basis.tz);
  mesh.quaternion.setFromRotationMatrix(alignBasis.makeBasis(right, back, up));
  mesh.position.set(
    x + basis.ux * lift,
    frame.y + ROAD_SURFACE_LIFT + basis.uy * lift,
    z + basis.uz * lift,
  );
}

function alignRoadBox(mesh: THREE.Object3D, frame: Frame, x: number, z: number, lift: number): void {
  const basis = desertRoadBasis(frame);
  const right = alignRight.set(basis.nx, basis.ny, basis.nz);
  const up = alignUp.set(basis.ux, basis.uy, basis.uz);
  const forward = alignForward.set(basis.tx, basis.ty, basis.tz);
  mesh.quaternion.setFromRotationMatrix(alignBasis.makeBasis(right, up, forward));
  mesh.position.set(
    x + basis.ux * lift,
    frame.y + ROAD_SURFACE_LIFT + basis.uy * lift,
    z + basis.uz * lift,
  );
}

function layTrackArrow(track: TrackRuntime, arrow: THREE.Mesh, frame: Frame, x: number, z: number, _lift: number): void {
  arrow.geometry.computeBoundingBox();
  const box = arrow.geometry.boundingBox;
  const padHalf = Math.max(0.6, box ? (box.max.x - box.min.x) * 0.5 : 1.7);
  const seated = clampRoadLateral(track, frame, x, z, padHalf);
  alignRoadDecal(arrow, frame, seated.x, seated.z, 0.05);
  arrow.userData.driveSurface = true;
}

function addCurveChevrons(store: Store, root: THREE.Group, track: TrackRuntime): number {
  let placed = 0;
  const arrowMats = {
    up: mat(store, new THREE.MeshBasicMaterial({ map: roadArrowTexture("up", "#ffffff"), transparent: false, opacity: 1, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })),
    left: mat(store, new THREE.MeshBasicMaterial({ map: roadArrowTexture("left", "#ffe14a"), transparent: false, opacity: 1, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })),
    right: mat(store, new THREE.MeshBasicMaterial({ map: roadArrowTexture("right", "#ffe14a"), transparent: false, opacity: 1, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })),
  };
  arrowMats.up.transparent = false;
  arrowMats.up.opacity = 1;
  store.textures.push(arrowMats.up.map as THREE.Texture, arrowMats.left.map as THREE.Texture, arrowMats.right.map as THREE.Texture);
  const signMats = new Map<SignKind, THREE.MeshBasicMaterial>();
  const signGeo = geo(store, new THREE.PlaneGeometry(4.4, 2.1));
  const arrowGeo = geo(store, new THREE.PlaneGeometry(3.4, 4.2));
  for (let i = 0; i < track.samples.length; i += 8) {
    const frame = track.samples[i];
    const next = track.samples[(i + 6) % track.samples.length];
    if (!frame || !next) continue;
    const sideDot = turnSideDot(frame, next);
    if (Math.abs(sideDot) < 0.08) continue;
    const leftTurn = sideDot < 0;
    const hard = Math.abs(sideDot) > 0.22;
    const kind: SignKind = leftTurn ? (hard ? "hard-left" : "left") : (hard ? "hard-right" : "right");
    const outside = leftTurn ? -1 : 1;
    const bound = track.boundaries[i];
    const wallOpen = outside > 0 ? !bound.hasLeftWall : !bound.hasRightWall;
    if (wallOpen) continue;
    let signMat = signMats.get(kind);
    if (!signMat) {
      const texture = directionSignTexture(kind);
      store.textures.push(texture);
      signMat = mat(store, new THREE.MeshBasicMaterial({ map: texture, side: THREE.FrontSide }));
      signMats.set(kind, signMat);
    }
    const sign = new THREE.Mesh(signGeo, signMat);
    const iceSignLat = track.def.roadHalfWidth + ICE_DECOR_CLEAR_M + 2.2;
    const signLat = track.def.id === "ice" ? iceSignLat : decorOutsideSlot(track.def.roadHalfWidth, 0.7);
    const signX = frame.x + frame.nx * outside * signLat;
    const signZ = frame.z + frame.nz * outside * signLat;
    const signSeat = track.def.id === "forest" ? desertResolveDecor(track, signX, signZ, 2.3) : { x: signX, z: signZ };
    if (!signSeat) continue;
    sign.position.set(
      signSeat.x,
      frame.y + ROAD_SURFACE_LIFT + SIDE_FENCE_HEIGHT + 1.15,
      signSeat.z,
    );
    sign.rotation.y = Math.atan2(-frame.tx, -frame.tz);
    sign.userData.signKind = kind;
    sign.userData.curveCross = sideDot;
    if (track.def.id === "ice") {
      sign.userData.visualOnly = true;
      sign.userData.curveChevron = true;
    }
    root.add(sign);
    placed += 1;
    const ahead = frameAt(track, frame.s - 25);
    const arrow = new THREE.Mesh(arrowGeo, leftTurn ? arrowMats.left : arrowMats.right);
    layTrackArrow(track, arrow, ahead, ahead.x, ahead.z, ROAD_SURFACE_LIFT + DECAL_VISUAL_LIFT);
    arrow.userData.driveSurface = true;
    arrow.userData.visualOnly = true;
    root.add(arrow);
  }
  if (track.shortcut) {
    for (const s of [track.shortcut.s0, track.shortcut.s1]) {
      const frame = frameAt(track, s - 18);
      const arrow = new THREE.Mesh(arrowGeo, arrowMats.up);
      layTrackArrow(track, arrow, frame, frame.x, frame.z, ROAD_SURFACE_LIFT + DECAL_VISUAL_LIFT);
      arrow.userData.driveSurface = true;
      arrow.userData.visualOnly = true;
      root.add(arrow);
      placed += 1;
    }
  }
  return placed;
}

function chevronStrip(frames: Frame[], side: number, half: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let dist = 0;
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    if (i > 0) dist += Math.hypot(frame.x - frames[i - 1].x, frame.z - frames[i - 1].z);
    const lat = side * (half + DECOR_WALL_CLEAR_M + 0.65);
    positions.push(frame.x + frame.nx * lat, frame.y + ROAD_SURFACE_LIFT + 0.42, frame.z + frame.nz * lat);
    positions.push(frame.x + frame.nx * lat, frame.y + ROAD_SURFACE_LIFT + SIDE_FENCE_HEIGHT - 0.08, frame.z + frame.nz * lat);
    uvs.push(dist / 3.2, 0, dist / 3.2, 1);
  }
  for (let i = 0; i < frames.length - 1; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    if (side > 0) indices.push(a, b, c, b, d, c);
    else indices.push(a, c, b, b, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addChevronRails(store: Store, root: THREE.Group, track: TrackRuntime, lite: boolean): THREE.Texture[] {
  const theme = themeFromTrack(track.def.id);
  const maps: THREE.Texture[] = [];
  const chevronMats = new Map<boolean, THREE.MeshBasicMaterial>();
  const step = lite ? 20 : 10;
  let run: Frame[] = [];
  let runSide = 0;
  let runLeft = false;
  const flush = (): void => {
    if (run.length < 3 || runSide === 0) {
      run = [];
      return;
    }
    const leftGlyph = runSide < 0 ? !runLeft : runLeft;
    let material = chevronMats.get(leftGlyph);
    if (!material) {
      const texture = chevronBanner(leftGlyph, theme);
      store.textures.push(texture);
      maps.push(texture);
      material = mat(store, new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, transparent: false, depthWrite: true }));
      chevronMats.set(leftGlyph, material);
    }
    const railHalf = track.def.id === "ice" ? track.def.roadHalfWidth + ICE_DECOR_CLEAR_M - DECOR_WALL_CLEAR_M : track.def.roadHalfWidth;
    const mesh = new THREE.Mesh(geo(store, chevronStrip(run, runSide, railHalf)), material);
    mesh.userData.visualOnly = true;
    mesh.userData.chevronRail = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    root.add(mesh);
    run = [];
  };
  for (let i = 0; i < track.samples.length; i += step) {
    const frame = track.samples[i];
    const next = track.samples[(i + 6) % track.samples.length];
    if (!frame || !next) continue;
    const t = frame.s / track.length;
    const nearFork = track.pitLanes.some((lane) => {
      const ahead = loopDelta(frame.s, lane.entryTrackT * track.length - lane.approachLength, track.length);
      return ahead > -12 && ahead < lane.approachLength + 20;
    });
    if (nearFork || tInRange(t, 0.0, 0.03) || track.pits.some((pit) => tInRange(t, pit.t0 - 0.03, pit.t1 + 0.03))) {
      flush();
      continue;
    }
    const sideDot = turnSideDot(frame, next);
    if (Math.abs(sideDot) < 0.22) {
      flush();
      continue;
    }
    const leftTurn = sideDot < 0;
    const outside = leftTurn ? -1 : 1;
    const bound = track.boundaries[i];
    const wallOpen = outside > 0 ? !bound?.hasLeftWall : !bound?.hasRightWall;
    if (wallOpen || pitFenceBlocked(track, frame, outside, track.def.roadHalfWidth + DECOR_WALL_CLEAR_M + 0.65)) {
      flush();
      continue;
    }
    if (runSide !== 0 && (runSide !== outside || runLeft !== leftTurn)) flush();
    if (run.length > 0 && pitFenceCrosses(track, run[run.length - 1].s, frame.s, outside)) flush();
    runSide = outside;
    runLeft = leftTurn;
    run.push(frame);
  }
  flush();
  return maps;
}

function desertBoostPadGeometry(track: TrackRuntime, ramp: BoostRamp): THREE.BufferGeometry {
  const segs = 12;
  const halfW = Math.min(ramp.width * 0.5, Math.max(0.8, track.def.roadHalfWidth - 1));
  const topLift = ROAD_SURFACE_LIFT + 0.05;
  const botLift = ROAD_SURFACE_LIFT + 0.01;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i += 1) {
    const s = ramp.s - ramp.length * 0.5 + (i / segs) * ramp.length;
    const f = frameAt(track, s);
    const basis = desertRoadBasis(f);
    const lx = f.x + f.nx * halfW;
    const lz = f.z + f.nz * halfW;
    const rx = f.x - f.nx * halfW;
    const rz = f.z - f.nz * halfW;
    // 0: top-left, 1: top-right, 2: bot-left, 3: bot-right
    positions.push(
      lx + basis.ux * topLift, f.y + basis.uy * topLift, lz + basis.uz * topLift,
      rx + basis.ux * topLift, f.y + basis.uy * topLift, rz + basis.uz * topLift,
      lx + basis.ux * botLift, f.y + basis.uy * botLift, lz + basis.uz * botLift,
      rx + basis.ux * botLift, f.y + basis.uy * botLift, rz + basis.uz * botLift,
    );
    if (i === 0) continue;
    const a = (i - 1) * 4;
    const b = i * 4;
    // Top face (+up)
    indices.push(a, a + 1, b, a + 1, b + 1, b);
    // Left side
    indices.push(a, b, a + 2, a + 2, b, b + 2);
    // Right side
    indices.push(a + 1, a + 3, b + 1, a + 3, b + 3, b + 1);
  }
  // Front & back endcaps
  indices.push(0, 2, 1, 1, 2, 3);
  const end = segs * 4;
  indices.push(end, end + 1, end + 2, end + 1, end + 3, end + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addBoostRamps(store: Store, root: THREE.Group, track: TrackRuntime): { update: (time: number) => void } {
  const isDesert = track.def.id === "forest";
  const rampMat = mat(store, new THREE.MeshStandardMaterial({
    color: 0x3d7cff,
    roughness: 0.38,
    metalness: 0.12,
    emissive: 0x1a4dff,
    emissiveIntensity: 0.35,
    side: isDesert ? THREE.DoubleSide : THREE.FrontSide,
  }));
  const chevronMat = mat(store, new THREE.MeshStandardMaterial({ color: 0x7af0ff, emissive: 0x39d0ff, emissiveIntensity: 1.4, roughness: 0.28 }));
  const movers: { mesh: THREE.Mesh; rampIndex: number; offset: number }[] = [];
  track.ramps.forEach((ramp, rampIndex) => {
    const padHalf = Math.min(ramp.width * 0.5, Math.max(0.8, track.def.roadHalfWidth - 1));
    const padWidth = padHalf * 2;
    const frame = frameAt(track, ramp.s);
    const seated = clampRoadLateral(track, frame, ramp.x, ramp.z, padHalf);
    if (isDesert) {
      const padMesh = new THREE.Mesh(geo(store, desertBoostPadGeometry(track, ramp)), rampMat);
      padMesh.castShadow = false;
      padMesh.receiveShadow = true;
      padMesh.userData.driveSurface = true;
      root.add(padMesh);
    } else {
      const geoRamp = geo(store, new THREE.BoxGeometry(padWidth, 0.18, ramp.length));
      const mesh = new THREE.Mesh(geoRamp, rampMat);
      alignRoadBox(mesh, frame, seated.x, seated.z, ramp.height * 0.5 + 0.05);
      mesh.userData.driveSurface = true;
      root.add(mesh);
      const nose = new THREE.Mesh(geo(store, new THREE.BoxGeometry(padWidth, ramp.height, 0.35)), rampMat);
      alignRoadBox(nose, frame, seated.x + frame.tx * ramp.length * 0.08, seated.z + frame.tz * ramp.length * 0.08, ramp.height + 0.05);
      nose.userData.driveSurface = true;
      root.add(nose);
    }
    for (let i = 0; i < 4; i += 1) {
      const chevron = new THREE.Mesh(geo(store, new THREE.ConeGeometry(0.55, 1.1, 3)), chevronMat);
      chevron.rotation.x = Math.PI / 2;
      root.add(chevron);
      movers.push({ mesh: chevron, rampIndex, offset: i / 4 });
    }
  });
  return {
    update(time: number) {
      for (const mover of movers) {
        const ramp = track.ramps[mover.rampIndex];
        const along = ((mover.offset + time * 0.55) % 1) * ramp.length;
        const f = frameAt(track, ramp.s - ramp.length * 0.5 + along);
        const padHalf = Math.min(ramp.width * 0.5, Math.max(0.8, track.def.roadHalfWidth - 1));
        const seated = clampRoadLateral(track, f, f.x, f.z, padHalf);
        alignRoadBox(mover.mesh, f, seated.x, seated.z, isDesert ? 0.11 : rampHeightAt(ramp, along) + 0.16);
        mover.mesh.rotateX(Math.PI / 2);
      }
    },
  };
}

function addJumpLips(store: Store, root: THREE.Group, track: TrackRuntime): void {
  const lip = mat(store, new THREE.MeshStandardMaterial({ color: 0xffe14a, emissive: 0xfff0b0, emissiveIntensity: 1.4, roughness: 0.35 }));
  const isDesert = track.def.id === "forest";
  for (const jumpS of track.jumps) {
    const frame = frameAt(track, jumpS);
    if (isDesert) {
      const board = new THREE.Mesh(geo(store, new THREE.BoxGeometry(track.def.roadHalfWidth * 1.7, 0.08, 2.2)), lip);
      alignDesertBox(board, frame, frame.x, frame.z, ROAD_SURFACE_LIFT + 0.06);
      board.userData.driveSurface = true;
      root.add(board);
    } else {
      const board = new THREE.Mesh(geo(store, new THREE.BoxGeometry(track.def.roadHalfWidth * 1.7, 0.45, 2.2)), lip);
      board.position.set(frame.x, frame.y + 0.4, frame.z);
      board.rotation.y = Math.atan2(frame.tx, frame.tz);
      root.add(board);
    }
  }
}

function signTexture(paint: (ctx: CanvasRenderingContext2D, width: number, height: number) => void, width: number, height: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) paint(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = textureAnisotropy();
  return texture;
}

function addPitForkGuides(store: Store, root: THREE.Group, track: TrackRuntime, panel: THREE.Material, post: THREE.Material, endPosts: PitEndPost[]): void {
  if (!USE_BLACKHOLE_PIT_TUNNEL) return;
  const half = track.def.roadHalfWidth;
  const signMats = {
    left: mat(store, createPitChangeSignMaterial("left")),
    right: mat(store, createPitChangeSignMaterial("right")),
  };
  store.textures.push(signMats.left.map as THREE.Texture, signMats.right.map as THREE.Texture);
  const backMat = mat(store, new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6, metalness: 0.3 }));
  const addBoard = (parent: THREE.Object3D, sideName: "left" | "right", w: number, x: number, bottom: number): number => {
    const h = w / PIT_CHANGE_SIGN_ASPECT;
    const board = new THREE.Mesh(geo(store, new THREE.PlaneGeometry(w, h)), signMats[sideName]);
    board.position.set(x, bottom + h * 0.5, -0.2);
    board.rotation.y = Math.PI;
    parent.add(board);
    const back = new THREE.Mesh(geo(store, new THREE.BoxGeometry(w + 0.4, h + 0.4, 0.3)), backMat);
    back.position.set(x, bottom + h * 0.5, 0);
    parent.add(back);
    return bottom + h;
  };
  const addGantry = (frame: { x: number; y: number; z: number; tx: number; tz: number }, sideName: "left" | "right", leftX: number, rightX: number, boardW: number, boardX: number, bottom: number): void => {
    const gantry = new THREE.Group();
    gantry.userData.pitForkKeep = true;
    gantry.position.set(frame.x, frame.y, frame.z);
    gantry.rotation.y = Math.atan2(frame.tx, frame.tz);
    const top = addBoard(gantry, sideName, boardW, boardX, bottom);
    for (const px of [rightX, leftX]) {
      const pillar = new THREE.Mesh(geo(store, new THREE.BoxGeometry(0.5, top, 0.5)), post);
      pillar.position.set(px, top * 0.5, 0.3);
      gantry.add(pillar);
    }
    const beam = new THREE.Mesh(geo(store, new THREE.BoxGeometry(leftX - rightX, 0.45, 0.45)), post);
    beam.position.set((leftX + rightX) * 0.5, bottom - 0.3, 0.3);
    gantry.add(beam);
    root.add(gantry);
  };

  let sharedStripe: THREE.CanvasTexture | undefined;
  let sharedRail: THREE.CanvasTexture | undefined;
  let sharedArrow: THREE.MeshBasicMaterial | undefined;
  for (const lane of track.pitLanes) {
    const side = lane.entrySide === "left" ? 1 : -1;
    const mouthS = lane.entryTrackT * track.length - lane.approachLength;
    const endS = mouthS + lane.approachLength;
    const outerFrames: Frame[] = [];
    const outerStart = pitOuterFenceStart(track);
    for (let s = mouthS + outerStart; s <= endS + 0.01; s += 2.4) {
      outerFrames.push(frameAt(track, s));
    }
    if (outerStart > 0 && outerFrames.length >= 2) {
      const first = outerFrames[0];
      endPosts.push(pitEndPostAt(first, side * (half + pitOuterWiden(outerStart, track) + pitForkShift(track) + 0.18)));
    }
    if (outerFrames.length >= 2) {
      const positions: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i < outerFrames.length; i += 1) {
        const frame = outerFrames[i];
        const along = Math.min(lane.approachLength, Math.max(0, loopDelta(frame.s, mouthS, track.length)));
        const widen = pitOuterWiden(along, track) + pitForkShift(track);
        const lat = side * (half + widen + 0.18);
        positions.push(frame.x + frame.nx * lat, frame.y + ROAD_SURFACE_LIFT + 0.28, frame.z + frame.nz * lat);
        positions.push(frame.x + frame.nx * lat, frame.y + ROAD_SURFACE_LIFT + SIDE_FENCE_HEIGHT, frame.z + frame.nz * lat);
      }
      for (let i = 0; i < outerFrames.length - 1; i += 1) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geo(store, geometry), panel);
      mesh.userData.sideFence = true;
      root.add(mesh);
    }

    const dividerStartS = mouthS + PIT_DIVIDER_START_AHEAD;
    const nose = frameAt(track, dividerStartS);
    const noseLat = side * (half + pitForkShift(track) + PIT_APPROACH_GAP * 0.5);
    const stripeMap = sharedStripe ??= signTexture((ctx, width, height) => {
      ctx.fillStyle = "#F5C542";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#1A1D24";
      for (let x = -height; x < width + height; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 14, 0);
        ctx.lineTo(x + 14 - height, height);
        ctx.lineTo(x - height, height);
        ctx.closePath();
        ctx.fill();
      }
    }, 128, 128);
    const attenuator = new THREE.Mesh(
      geo(store, new THREE.CylinderGeometry(0.92, 0.98, PIT_SEPARATOR_HEIGHT + 0.18, 20)),
      mat(store, new THREE.MeshStandardMaterial({ map: stripeMap, roughness: 0.42, metalness: 0.08 })),
    );
    attenuator.position.set(nose.x + nose.nx * noseLat, nose.y + ROAD_SURFACE_LIFT + (PIT_SEPARATOR_HEIGHT + 0.18) * 0.5, nose.z + nose.nz * noseLat);
    attenuator.userData.pitDivider = true;
    root.add(attenuator);
    const noseCap = new THREE.Mesh(
      geo(store, new THREE.SphereGeometry(0.96, 16, 12)),
      mat(store, new THREE.MeshStandardMaterial({ color: 0xf5c542, roughness: 0.38, metalness: 0.1 })),
    );
    noseCap.position.set(nose.x + nose.nx * noseLat, nose.y + ROAD_SURFACE_LIFT + PIT_SEPARATOR_HEIGHT + 0.12, nose.z + nose.nz * noseLat);
    noseCap.userData.pitDivider = true;
    root.add(noseCap);
    // Rounded V-shaped buffer wings tapering smoothly from nose into divider rail
    const noseYaw = Math.atan2(nose.tx, nose.tz);
    for (const wingSign of [-1, 1]) {
      const wing = new THREE.Mesh(
        geo(store, new THREE.BoxGeometry(0.24, PIT_SEPARATOR_HEIGHT * 0.88, 2.2)),
        mat(store, new THREE.MeshStandardMaterial({ map: stripeMap, roughness: 0.4, metalness: 0.1 })),
      );
      const wingX = nose.x + nose.nx * (noseLat + wingSign * 0.34) + nose.tx * 0.95;
      const wingZ = nose.z + nose.nz * (noseLat + wingSign * 0.34) + nose.tz * 0.95;
      wing.position.set(wingX, nose.y + ROAD_SURFACE_LIFT + PIT_SEPARATOR_HEIGHT * 0.44, wingZ);
      wing.rotation.y = noseYaw + wingSign * 0.22;
      wing.userData.pitDivider = true;
      root.add(wing);
    }
    const iceInner = track.def.id === "ice" ? ICE_DECOR_CLEAR_M : 1.15;
    const laneWidth = pitApproachWidthOf(track);
    const gantryAlong = PIT_DIVIDER_START_AHEAD + PIT_SIGN_GANTRY_AHEAD * 0.25;
    const gantryFrame = lane.approachSamples.find((sample) => sample.s >= gantryAlong);
    if (gantryFrame) {
      const innerX = -side * (laneWidth * 0.5 + PIT_APPROACH_GAP * 0.5);
      const outerX = side * (laneWidth * 0.5 + 0.4);
      addGantry(gantryFrame, lane.entrySide, Math.max(innerX, outerX), Math.min(innerX, outerX), Math.min(laneWidth * 0.62, 15), 0, 5.6);
    }

    let previewS = mouthS - PIT_SIGN_PREVIEW_AHEAD;
    for (const other of track.pitLanes) {
      if (other === lane) continue;
      const gap = loopDelta(mouthS, other.entryTrackT * track.length, track.length);
      if (gap > 0 && gap < PIT_SIGN_PREVIEW_AHEAD + 20) previewS = mouthS - Math.max(16, gap - 20);
    }
    while (track.def.id === "ice" && nearIceLoopRail(track, frameAt(track, previewS).s, 6) && previewS < mouthS - 12) previewS += 4;
    const previewFrame = frameAt(track, previewS);
    const previewW = 9;
    const previewX = side * (half + iceInner + previewW * 0.5);
    const previewClear = [-0.5, 0, 0.5].every((k) => {
      const lat = previewX + k * previewW;
      const px = previewFrame.x + previewFrame.nx * lat;
      const pz = previewFrame.z + previewFrame.nz * lat;
      return !track.samples.some((sample) => Math.abs(loopDelta(sample.s, previewFrame.s, track.length)) > 40
        && Math.abs(sample.y - previewFrame.y) < 10
        && Math.hypot(sample.x - px, sample.z - pz) < half + 1.5);
    });
    if (previewClear) addGantry(previewFrame, lane.entrySide, previewX + previewW * 0.5, previewX - previewW * 0.5, previewW, previewX, 3.4);

    const arrowMat = sharedArrow ??= mat(store, new THREE.MeshBasicMaterial({
      map: roadArrowTexture("up", "#ffe14a"),
      transparent: false,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }));
    const mainLat = side * -Math.min(half * 0.28, Math.max(2.2, FORK_MAIN_CLEAR_WIDTH * 0.12));
    for (let s = mouthS - 8; s <= endS - 6; s += 6.5) {
      const frame = frameAt(track, s);
      const arrow = new THREE.Mesh(geo(store, new THREE.PlaneGeometry(3.6, 4.6)), arrowMat);
      layTrackArrow(track, arrow, frame, frame.x + frame.nx * mainLat, frame.z + frame.nz * mainLat, ROAD_SURFACE_LIFT + DECAL_VISUAL_LIFT);
      arrow.userData.driveSurface = true;
      arrow.userData.visualOnly = true;
      root.add(arrow);
    }

    const dividerFrames: Frame[] = [];
    for (let s = dividerStartS; s <= endS + 0.01; s += 1.8) {
      dividerFrames.push(frameAt(track, s));
    }
    const endFrame = frameAt(track, endS);
    if (dividerFrames.length === 0 || Math.hypot(dividerFrames[dividerFrames.length - 1].x - endFrame.x, dividerFrames[dividerFrames.length - 1].z - endFrame.z) > 0.4) {
      dividerFrames.push(endFrame);
    }
    const railMap = sharedRail ??= signTexture((ctx, width, height) => {
      ctx.fillStyle = "#F5C542";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#1A1D24";
      for (let x = -height; x < width + height; x += 26) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 12, 0);
        ctx.lineTo(x + 12 - height, height);
        ctx.lineTo(x - height, height);
        ctx.closePath();
        ctx.fill();
      }
    }, 128, 64);
    const railMat = mat(store, new THREE.MeshStandardMaterial({ map: railMap, roughness: 0.42, metalness: 0.08, side: THREE.DoubleSide }));
    const postMatStripe = mat(store, new THREE.MeshStandardMaterial({ color: 0xffe14a, emissive: 0xaa8800, emissiveIntensity: 0.42, roughness: 0.38 }));
    const lampMat = mat(store, new THREE.MeshBasicMaterial({ color: 0xffe14a }));
    const divLat = side * (half + pitForkShift(track) + PIT_APPROACH_GAP * 0.5);
    if (dividerFrames.length >= 2) {
      const positions: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i < dividerFrames.length; i += 1) {
        const frame = dividerFrames[i];
        const lat = divLat;
        positions.push(frame.x + frame.nx * lat, frame.y + ROAD_SURFACE_LIFT + 0.08, frame.z + frame.nz * lat);
        positions.push(frame.x + frame.nx * lat, frame.y + ROAD_SURFACE_LIFT + PIT_SEPARATOR_HEIGHT, frame.z + frame.nz * lat);
      }
      for (let i = 0; i < dividerFrames.length - 1; i += 1) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const panelMesh = new THREE.Mesh(geo(store, geometry), railMat);
      panelMesh.userData.sideFence = true;
      panelMesh.userData.pitDivider = true;
      root.add(panelMesh);
    }
    for (let i = 0; i < dividerFrames.length - 1; i += 1) {
      const a = dividerFrames[i];
      const b = dividerFrames[i + 1];
      const ax = a.x + a.nx * divLat;
      const az = a.z + a.nz * divLat;
      const bx = b.x + b.nx * divLat;
      const bz = b.z + b.nz * divLat;
      const len = Math.hypot(bx - ax, bz - az) || 0.2;
      const yaw = Math.atan2(bx - ax, bz - az);
      const midY = (a.y + b.y) * 0.5 + ROAD_SURFACE_LIFT;
      for (const railY of [0.52, 1.22]) {
        const rail = new THREE.Mesh(geo(store, new THREE.BoxGeometry(0.18, 0.16, len + 0.04)), railMat);
        rail.position.set((ax + bx) * 0.5, midY + railY, (az + bz) * 0.5);
        rail.rotation.y = yaw;
        rail.userData.sideFence = true;
        rail.userData.pitDivider = true;
        root.add(rail);
      }
      const post = new THREE.Mesh(geo(store, new THREE.BoxGeometry(0.24, PIT_SEPARATOR_HEIGHT + 0.08, 0.24)), postMatStripe);
      post.position.set(ax, a.y + ROAD_SURFACE_LIFT + (PIT_SEPARATOR_HEIGHT + 0.08) * 0.5, az);
      post.userData.pitDivider = true;
      root.add(post);
      const lamp = new THREE.Mesh(geo(store, new THREE.ConeGeometry(0.14, 0.32, 3)), lampMat);
      lamp.rotation.x = Math.PI / 2;
      lamp.rotation.y = yaw;
      lamp.position.set((ax + bx) * 0.5, midY + PIT_SEPARATOR_HEIGHT + 0.08, (az + bz) * 0.5);
      root.add(lamp);
    }
    if (dividerFrames.length > 0) {
      const last = dividerFrames[dividerFrames.length - 1];
      const lastPost = new THREE.Mesh(geo(store, new THREE.BoxGeometry(0.24, PIT_SEPARATOR_HEIGHT + 0.08, 0.24)), postMatStripe);
      lastPost.position.set(last.x + last.nx * divLat, last.y + ROAD_SURFACE_LIFT + (PIT_SEPARATOR_HEIGHT + 0.08) * 0.5, last.z + last.nz * divLat);
      lastPost.userData.pitDivider = true;
      root.add(lastPost);
    }
  }
  if (sharedStripe) store.textures.push(sharedStripe);
  if (sharedRail) store.textures.push(sharedRail);
  if (sharedArrow?.map) store.textures.push(sharedArrow.map);
}

function clearForkMainLaneVisuals(track: TrackRuntime, root: THREE.Object3D): void {
  const half = track.def.roadHalfWidth;
  root.updateMatrixWorld(true);
  const pos = new THREE.Vector3();
  const hasKeepAncestor = (node: THREE.Object3D | null): boolean => {
    let cur = node;
    while (cur) {
      if (cur.userData?.pitForkKeep || cur.userData?.pitTunnel || cur.userData?.pitDivider) return true;
      cur = cur.parent;
    }
    return false;
  };
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.driveSurface || hasKeepAncestor(mesh)) return;
    mesh.getWorldPosition(pos);
    const proj = projectNear(track, pos.x, pos.z, undefined, pos.y);
    if (Math.abs(pos.y - proj.frame.y) > 3.4) return;
    for (const lane of track.pitLanes) {
      const mouthS = lane.entryTrackT * track.length - lane.approachLength;
      const ahead = loopDelta(proj.s, mouthS, track.length);
      if (ahead < -1 || ahead > lane.approachLength + 0.8) continue;
      if (Math.abs(proj.lateral) < half - 0.55) {
        mesh.visible = false;
        break;
      }
      const outer = half + pitForkShift(track) + pitOuterWiden(Math.max(0, ahead), track) - 0.55;
      const pitSide = pitSideAt(track, proj.s);
      if (ahead < PIT_FORK_PREVIEW_M - 1.2 && proj.lateral * pitSide >= half - 0.7 && proj.lateral * pitSide <= outer) {
        mesh.visible = false;
        break;
      }
    }
  });
}

export function buildTrackView(track: TrackRuntime, lite = false): TrackView {
  const store: Store = { geos: [], mats: [], textures: [] };
  const root = new THREE.Group();
  const id = track.def.id;
  const theme = TITLES[id];
  const reach = courseReach(track);
  const look = visualTheme(id);
  const guide = themeFromTrack(id);
  const industrial = id === "village" || id === "tutorial";
  const surfaces = themeSurfaces(look, industrial);
  const curbMap = guideCurb(guide, industrial);
  const barrierMap = guideBarrier(guide, industrial);
  store.textures.push(curbMap, barrierMap);
  const tunnelSet = cachedSurface("tunnelEpoxy", tunnelEpoxy);
  const stoneSet = industrial
    ? cachedSurface("villageIndustrialAsphalt", villageIndustrialAsphalt)
    : cachedSurface("guideStone", guideStone);
  const dirtSet = industrial
    ? cachedSurface("villageIndustrialAsphalt", villageIndustrialAsphalt)
    : cachedSurface("guideDirt", guideDirt);
  const woodSet = cachedSurface("guideWood", guideWood);
  const main = mat(store, surfaceMaterial(surfaces.main, surfaces.mainOpts));
  const alt = mat(store, surfaceMaterial(surfaces.alt, surfaces.altOpts));
  const stone = mat(store, surfaceMaterial(stoneSet, surfaces.mainOpts));
  const dirt = mat(store, surfaceMaterial(dirtSet, surfaces.mainOpts));
  const wood = mat(store, surfaceMaterial(woodSet, surfaces.mainOpts));
  stone.polygonOffset = true;
  stone.polygonOffsetFactor = -1;
  stone.polygonOffsetUnits = -1;
  dirt.polygonOffset = true;
  dirt.polygonOffsetFactor = -1;
  dirt.polygonOffsetUnits = -1;
  wood.polygonOffset = true;
  wood.polygonOffsetFactor = -1;
  wood.polygonOffsetUnits = -1;
  void loadHdrEnvironment(`env/${id === "tutorial" || id === "village" ? "village" : id}-1k.hdr`);
  main.polygonOffset = true;
  main.polygonOffsetFactor = -1;
  main.polygonOffsetUnits = -1;
  alt.polygonOffset = true;
  alt.polygonOffsetFactor = -1;
  alt.polygonOffsetUnits = -1;
  if (id === "mine") {
    for (const road of [main, alt, stone, dirt, wood]) {
      road.emissive = new THREE.Color(0x4a4f57);
      road.emissiveIntensity = 0.2;
    }
  }
  const tunnel = mat(store, surfaceMaterial(tunnelSet, { bumpScale: 0.1, roughness: 0.7, metalness: 0.12, emissiveIntensity: 1.1 }));
  const shoulder = mat(store, surfaceMaterial(surfaces.shoulder, { bumpScale: 0.35, roughness: 1, metalness: 0.02 }));
  const pit = mat(store, surfaceMaterial(surfaces.pit, { bumpScale: 0.08, emissiveIntensity: 0.7, metalness: 0.04 }));
  const curb = mat(store, new THREE.MeshStandardMaterial({ map: curbMap, roughness: 0.48, metalness: 0.04, envMapIntensity: 0.4, side: THREE.DoubleSide, transparent: false, opacity: 1, depthWrite: true }));
  const skirt = mat(store, new THREE.MeshStandardMaterial({ color: 0x3a414c, roughness: 0.78, metalness: 0.04, transparent: false, opacity: 1, depthWrite: true, side: THREE.FrontSide }));
  const panel = mat(store, new THREE.MeshStandardMaterial({ map: barrierMap, roughness: 0.48, metalness: 0.08, transparent: false, opacity: 1, depthWrite: true, side: THREE.DoubleSide }));
  const post = mat(store, new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.34, metalness: 0.22, transparent: false, opacity: 1, depthWrite: true }));

  const sky = createArcadeSky(ATMOSPHERE[id].sky, reach + 640);
  root.add(sky.object);
  const fenceOccluders: THREE.Mesh[] = [];
  const staticNodes: THREE.Object3D[] = [];
  const addStatic = <T>(build: () => T): T => {
    const from = root.children.length;
    const result = build();
    for (let i = from; i < root.children.length; i += 1) staticNodes.push(root.children[i]);
    return result;
  };
  const pitEndPosts: PitEndPost[] = [];
  addStatic(() => addCourse(store, root, track, main, alt, tunnel, stone, dirt, wood, shoulder, curb, skirt, panel, post, fenceOccluders, pitEndPosts));
  const iceLoopView = buildIceLoopView(track);
  if (iceLoopView) {
    root.add(iceLoopView);
    iceLoopView.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.userData.loopOccluder) fenceOccluders.push(mesh);
    });
  }
  let leftMeshes = 0;
  let rightMeshes = 0;
  let leftSeg = 0;
  let rightSeg = 0;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.userData.fenceSide === "left") {
      leftMeshes += 1;
      leftSeg += Number(mesh.userData.fenceSegments) || 0;
    }
    if (mesh.userData.fenceSide === "right") {
      rightMeshes += 1;
      rightSeg += Number(mesh.userData.fenceSegments) || 0;
    }
  });
  const leftWalls = track.boundaries.filter((bound) => bound.hasLeftWall).length;
  const rightWalls = track.boundaries.filter((bound) => bound.hasRightWall).length;
  const leftMatch = leftSeg === leftWalls || (leftWalls === track.boundaries.length && leftSeg === leftWalls);
  const rightMatch = rightSeg === rightWalls || (rightWalls === track.boundaries.length && rightSeg === rightWalls);
  console.info(`[fence-mesh] leftMeshes=${leftMeshes} leftSeg=${leftSeg} leftWalls=${leftWalls} leftMatch=${leftSeg === leftWalls} rightMeshes=${rightMeshes} rightSeg=${rightSeg} rightWalls=${rightWalls} rightMatch=${rightSeg === rightWalls} leftOk=${leftMatch} rightOk=${rightMatch}`);
  addStatic(() => addCrossings(store, root, track, main));
  const occluders = addStatic(() => addTunnelAndDeck(store, root, track));
  occluders.push(...fenceOccluders);
  addStatic(() => addLaneSealFences(store, root, track, panel, post, fenceOccluders));
  addStatic(() => addOpenBoundaryFences(store, root, track, panel, post, fenceOccluders));
  if (!USE_BLACKHOLE_PIT_TUNNEL) addPitLanes(store, root, track, pit);
  const signCount = addStatic(() => addCurveChevrons(store, root, track));
  console.info(`[dir-sign] count=${signCount} size=4.4x2.1`);
  const chevronMaps = addStatic(() => addChevronRails(store, root, track, lite));
  const circuit = dressCircuit(store, root, track, look, lite);
  const landmarks = buildLandmarks(store, root, track, lite);
  console.info(`[landmarks] ${JSON.stringify(landmarks.counts)}`);
  addStartLine(store, root, track);
  const pitHub = buildPitHubView(track);
  root.add(pitHub.object);
  addStatic(() => addPitForkGuides(store, root, track, panel, post, pitEndPosts));
  addPitEndPosts(store, root, post, pitEndPosts);
  clearForkMainLaneVisuals(track, root);
  occluders.push(...pitHub.occluders);
  pitHub.object.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.userData.sideFence) occluders.push(mesh);
  });
  const garages = { update: (_time: number) => undefined };
  const gantry = buildMegaArch(store, root, track, theme.arch, theme.balloons);
  const world = buildWorld(store, root, track, look, reach, lite);
  const villageTheme: VillageThemeView | null = id === "village" || id === "tutorial" ? buildVillageTheme(store, root, track, world.groundHeightAt, lite) : null;
  const desertTheme: DesertThemeView | null = id === "forest" ? buildDesertTheme(store, root, track, world.groundHeightAt, lite) : null;
  if (id === "forest") addStatic(() => buildDesertHighway(store, root, track));
  const mineTheme: MineThemeView | null = id === "mine" ? buildMineTheme(store, root, track, lite) : null;
  const iceTheme: IceThemeView | null = id === "ice" ? buildIceTheme(store, root, track, lite) : null;
  if (id === "ice") cullIceAirDebris(root, track);
  addStatic(() => addJumpLips(store, root, track));
  const ramps = addBoostRamps(store, root, track);
  const cinemaHide: THREE.Object3D[] = [];
  pitHub.object.traverse((obj) => {
    if (obj.userData.pitCinemaHide) cinemaHide.push(obj);
  });
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.driveSurface) return;
    if (mesh.userData.pitCinemaHide) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (mat && "color" in mat && mat.color && mat.color.getHex() === 0x8aa0b0) {
      mesh.userData.pitCinemaHide = true;
      cinemaHide.push(mesh);
    }
  });

  mergeFencePillars(store, root);
  const savedDraws = batchStaticMeshes(
    root,
    staticNodes.filter((node) => node.parent === root),
    (geometry) => geo(store, geometry),
    new Set<THREE.Object3D>([...occluders, ...cinemaHide]),
  );
  console.info(`[static-batch] ${id} savedDraws=${savedDraws}`);

  const motions = [circuit, garages, world, pitHub, ramps, landmarks];
  const update = (time: number, camera?: THREE.Camera): void => {
    sky.update(time);
    for (const motion of motions) motion.update(time);
    villageTheme?.update(time);
    desertTheme?.update(time, camera);
    mineTheme?.update(time);
    iceTheme?.update(time, camera);
    if (camera) updateYBillboards(root, camera);
    // U increases with travel distance, so decreasing offset.x moves the >>> / <<< glyphs forward along the rail.
    const scroll = -time * 0.62;
    for (const texture of chevronMaps) texture.offset.x = scroll;
  };

  const dispose = (): void => {
    const shared = sharedSurfaceTextures();
    const owned = (texture: THREE.Texture | undefined): texture is THREE.Texture =>
      Boolean(texture?.isTexture) && !shared.has(texture as THREE.Texture) && !isSharedVfxTexture(texture);
    const geos = new Set<THREE.BufferGeometry>(store.geos);
    const mats = new Set<THREE.Material>(store.mats);
    const texs = new Set<THREE.Texture>();
    for (const texture of store.textures) {
      if (owned(texture)) texs.add(texture);
    }
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if ((obj as THREE.InstancedMesh).isInstancedMesh) (obj as THREE.InstancedMesh).dispose();
      const points = obj as THREE.Points;
      const line = obj as THREE.Line;
      const geometry = mesh.geometry ?? points.geometry ?? line.geometry;
      if (geometry && !isSharedGpuResource(geometry)) geos.add(geometry);
      const material = mesh.material ?? points.material ?? line.material;
      if (!material) return;
      const list = Array.isArray(material) ? material : [material];
      for (const item of list) {
        if (!isSharedGpuResource(item)) mats.add(item);
        for (const value of Object.values(item)) {
          const texture = value as THREE.Texture;
          if (owned(texture)) texs.add(texture);
        }
        const uniforms = (item as THREE.ShaderMaterial).uniforms;
        if (uniforms) {
          for (const uniform of Object.values(uniforms)) {
            const texture = uniform?.value as THREE.Texture;
            if (owned(texture)) texs.add(texture);
          }
        }
      }
    });
    villageTheme?.dispose();
    desertTheme?.dispose();
    mineTheme?.dispose();
    iceTheme?.dispose();
    const pitDecor = pitHub.object.getObjectByName("pitHubInterior")?.userData.pitHubDecor as { dispose?: () => void } | undefined;
    pitDecor?.dispose?.();
    root.removeFromParent();
    sky.dispose();
    for (const geometry of geos) geometry.dispose();
    for (const material of mats) material.dispose();
    for (const texture of texs) texture.dispose();
    root.clear();
    store.geos.length = 0;
    store.mats.length = 0;
    store.textures.length = 0;
    occluders.length = 0;
    staticNodes.length = 0;
  };

  return {
    object: root,
    lamps: gantry.lamps,
    balloons: gantry.balloons,
    flags: gantry.flags,
    atmosphere: ATMOSPHERE[id],
    sky,
    occluders,
    cinemaHide,
    update,
    dispose,
  };
}
