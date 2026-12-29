import * as THREE from "three";
import { ROAD_SURFACE_LIFT, SIDE_FENCE_HEIGHT } from "../../config/constants";
import type { MeshStore } from "../props";
import {
  alignDesertBox,
  desertHitsOtherRoad,
  desertObbClearsRoads,
  desertObjectClearsRoads,
  desertResolveDecor,
} from "./desertDecor";
import { carveOasisRock, createOasisRockMaterial, getOasisTerrainHeight } from "./oasisTerrain";
import { cutPitFenceRun, insidePitFenceOpening, pitFenceOpeningAt } from "./pitFenceOpenings";
import { frameAt, tInRange, type Frame, type TrackRuntime } from "./trackData";

function keepGeo(store: MeshStore, geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  store.geos.push(geometry);
  return geometry;
}

function keepMat<T extends THREE.Material>(store: MeshStore, material: T): T {
  store.mats.push(material);
  return material;
}

function elevatedRuns(track: TrackRuntime): Frame[][] {
  const runs: Frame[][] = [];
  let current: Frame[] = [];
  for (const frame of track.samples) {
    if (frame.y >= 2.6) current.push(frame);
    else if (current.length > 1) {
      runs.push(current);
      current = [];
    } else current = [];
  }
  if (current.length > 1) runs.push(current);
  return runs;
}

function loopGap(a: number, b: number, length: number): number {
  const raw = Math.abs(a - b);
  return Math.min(raw, length - raw);
}

function nearestOtherRoad(track: TrackRuntime, frame: Frame, maxDist: number): Frame | null {
  let best: Frame | null = null;
  let bestDist = maxDist;
  for (const other of track.samples) {
    if (loopGap(other.s, frame.s, track.length) < 36) continue;
    if (Math.abs(other.y - frame.y) < 2.2) continue;
    const dist = Math.hypot(other.x - frame.x, other.z - frame.z);
    if (dist < bestDist) {
      bestDist = dist;
      best = other;
    }
  }
  return best;
}

function roadHitsPoint(track: TrackRuntime, x: number, z: number, ignoreS: number, clear: number): boolean {
  for (const other of track.samples) {
    if (loopGap(other.s, ignoreS, track.length) < 18) continue;
    if (Math.hypot(other.x - x, other.z - z) < clear) return true;
  }
  return false;
}

function addSlab(store: MeshStore, root: THREE.Group, track: TrackRuntime, frames: Frame[], material: THREE.Material): void {
  const half = track.def.roadHalfWidth + 0.55;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    const other = nearestOtherRoad(track, frame, track.def.roadHalfWidth * 2 + 8);
    const yTop = frame.y - 0.04;
    let yBot = frame.y - 0.72;
    if (other && other.y < frame.y) {
      yBot = Math.max(yBot, Math.min(yTop - 0.22, other.y + 12.0));
    }
    positions.push(
      frame.x + frame.nx * half, yTop, frame.z + frame.nz * half,
      frame.x - frame.nx * half, yTop, frame.z - frame.nz * half,
      frame.x + frame.nx * half, yBot, frame.z + frame.nz * half,
      frame.x - frame.nx * half, yBot, frame.z - frame.nz * half,
    );
    if (i === 0) continue;
    const a = (i - 1) * 4;
    const b = i * 4;
    indices.push(a, b, a + 1, a + 1, b, b + 1);
    indices.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
    indices.push(a, a + 2, b, a + 2, b + 2, b);
    indices.push(a + 1, b + 1, a + 3, a + 3, b + 1, b + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(keepGeo(store, geometry), material);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.userData.driveSurface = true;
  root.add(mesh);
}

function addBarriers(store: MeshStore, root: THREE.Group, track: TrackRuntime, frames: Frame[], material: THREE.Material): void {
  const inner = track.def.roadHalfWidth + 0.18;
  const outer = inner + 0.46;
  const height = SIDE_FENCE_HEIGHT * 0.78;
  for (const side of [-1, 1] as const) {
    for (const run of cutPitFenceRun(track, frames, side, (inner + outer) * 0.5)) addBarrierRun(store, root, run, side, inner, outer, height, material);
  }
}

function addBarrierRun(store: MeshStore, root: THREE.Group, frames: Frame[], side: number, inner: number, outer: number, height: number, material: THREE.Material): void {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    const y0 = frame.y + ROAD_SURFACE_LIFT;
    const y1 = y0 + height;
    const ix = frame.x + frame.nx * side * inner;
    const iz = frame.z + frame.nz * side * inner;
    const ox = frame.x + frame.nx * side * outer;
    const oz = frame.z + frame.nz * side * outer;
    positions.push(ix, y0, iz, ix, y1, iz, ox, y0, oz, ox, y1, oz);
    if (i === 0) continue;
    const a = (i - 1) * 4;
    const b = i * 4;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
    indices.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
    indices.push(a + 1, a + 3, b + 1, a + 3, b + 3, b + 1);
    indices.push(a, b, a + 2, a + 2, b, b + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(keepGeo(store, geometry), material);
  mesh.userData.sideFence = true;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  root.add(mesh);
}

function trapezoidPillarGeometry(): THREE.BufferGeometry {
  const top = 0.62;
  const bot = 1.42;
  const positions = [
    -bot, 0, -bot, bot, 0, -bot, bot, 0, bot, -bot, 0, bot,
    -top, 1, -top, top, 1, -top, top, 1, top, -top, 1, top,
  ];
  const indices = [
    0, 1, 5, 0, 5, 4,
    1, 2, 6, 1, 6, 5,
    2, 3, 7, 2, 7, 6,
    3, 0, 4, 3, 4, 7,
    4, 5, 6, 4, 6, 7,
    0, 3, 2, 0, 2, 1,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addPillars(store: MeshStore, root: THREE.Group, track: TrackRuntime, frames: Frame[], material: THREE.Material): void {
  const geo = keepGeo(store, trapezoidPillarGeometry());
  const half = track.def.roadHalfWidth;
  const pillarHalf = 1.45;
  const hitClear = half + 5.2 + Math.SQRT2 * pillarHalf;
  const portalClear = half + 5.4 + Math.SQRT2 * pillarHalf;
  let traveled = 0;
  const placePillar = (x: number, z: number, height: number, yaw: number, ignoreS: number): void => {
    if (!desertObbClearsRoads(track, x, z, yaw, pillarHalf, pillarHalf, 5.1, ignoreS, 28)) return;
    const pillar = new THREE.Mesh(geo, material);
    const foot = Math.min(0, getOasisTerrainHeight(x, z) - 0.3);
    pillar.scale.set(1, height - foot, 1);
    pillar.position.set(x, foot, z);
    pillar.rotation.y = yaw;
    pillar.castShadow = false;
    pillar.receiveShadow = true;
    root.add(pillar);
  };
  for (let i = 1; i < frames.length; i += 1) {
    const prev = frames[i - 1];
    const frame = frames[i];
    traveled += Math.hypot(frame.x - prev.x, frame.z - prev.z);
    if (traveled < 13.5) continue;
    traveled = 0;
    if (frame.y < 3.1) continue;
    const height = Math.max(2.4, frame.y - 0.15);
    const yaw = Math.atan2(frame.tx, frame.tz);
    const other = nearestOtherRoad(track, frame, portalClear + half + 5.5);
    const lowClearance = other !== null && frame.y - 1.2 < other.y + 5.2;
    const centerBlocked = roadHitsPoint(track, frame.x, frame.z, frame.s, hitClear);
    if (!centerBlocked) {
      placePillar(frame.x, frame.z, height, yaw, frame.s);
    } else if (other && !lowClearance) {
      const otherYaw = Math.atan2(other.tx, other.tz);
      const beam = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(portalClear * 2 + 1.6, 0.42, 1.5)), material);
      beam.position.set(other.x, frame.y - 0.95, other.z);
      beam.rotation.y = otherYaw;
      root.add(beam);
      for (const side of [-1, 1] as const) {
        const px = other.x + other.nx * side * portalClear;
        const pz = other.z + other.nz * side * portalClear;
        if (roadHitsPoint(track, px, pz, other.s, hitClear)) continue;
        placePillar(px, pz, height, otherYaw, frame.s);
      }
    }
    if (lowClearance) continue;
    for (const side of [-1, 1] as const) {
      const cap = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(1.8, 0.38, 1.8)), material);
      cap.position.set(
        frame.x + frame.nx * side * (half * 0.42),
        frame.y - 0.95,
        frame.z + frame.nz * side * (half * 0.42),
      );
      cap.rotation.y = yaw;
      root.add(cap);
    }
  }
}

function addLaneDashes(store: MeshStore, root: THREE.Group, frames: Frame[], material: THREE.Material): void {
  const geo = keepGeo(store, new THREE.BoxGeometry(0.22, 0.03, 2.4));
  let traveled = 0;
  for (let i = 1; i < frames.length; i += 1) {
    const prev = frames[i - 1];
    const frame = frames[i];
    traveled += Math.hypot(frame.x - prev.x, frame.z - prev.z);
    if (traveled < 7.2) continue;
    traveled = 0;
    const dash = new THREE.Mesh(geo, material);
    alignDesertBox(dash, frame, frame.x, frame.z, 0.08);
    dash.userData.visualOnly = true;
    dash.userData.driveSurface = true;
    root.add(dash);
  }
}

function addHighwayLamps(store: MeshStore, root: THREE.Group, track: TrackRuntime, frames: Frame[], pole: THREE.Material, lamp: THREE.Material): void {
  const poleGeo = keepGeo(store, new THREE.CylinderGeometry(0.08, 0.12, 4.4, 6));
  const lampGeo = keepGeo(store, new THREE.BoxGeometry(0.55, 0.12, 0.28));
  let traveled = 0;
  for (let i = 1; i < frames.length; i += 1) {
    const prev = frames[i - 1];
    const frame = frames[i];
    traveled += Math.hypot(frame.x - prev.x, frame.z - prev.z);
    if (traveled < 18) continue;
    traveled = 0;
    const side = 1;
    if (pitFenceOpeningAt(track, frame.s, side)) continue;
    const rawX = frame.x + frame.nx * side * (track.def.roadHalfWidth + 1.15);
    const rawZ = frame.z + frame.nz * side * (track.def.roadHalfWidth + 1.15);
    const seated = desertResolveDecor(track, rawX, rawZ, 0.3);
    if (!seated || insidePitFenceOpening(track, seated.x, frame.y, seated.z)) continue;
    const x = seated.x;
    const z = seated.z;
    const post = new THREE.Mesh(poleGeo, pole);
    post.position.set(x, frame.y + 2.2, z);
    root.add(post);
    const light = new THREE.Mesh(lampGeo, lamp);
    light.position.set(x - frame.nx * 0.35, frame.y + 4.35, z - frame.nz * 0.35);
    light.rotation.y = Math.atan2(frame.tx, frame.tz);
    root.add(light);
  }
}

function addCornerArrows(store: MeshStore, root: THREE.Group, track: TrackRuntime, material: THREE.Material): void {
  const geo = keepGeo(store, new THREE.ConeGeometry(0.55, 1.6, 3));
  for (let s = 40; s < track.length - 40; s += 28) {
    const frame = frameAt(track, s);
    if (frame.y < 3.2) continue;
    const next = frameAt(track, s + 16);
    const turn = frame.tx * next.tz - frame.tz * next.tx;
    if (Math.abs(turn) < 0.08) continue;
    const arrow = new THREE.Mesh(geo, material);
    alignDesertBox(arrow, frame, frame.x, frame.z, 0.08);
    arrow.rotateX(Math.PI / 2);
    arrow.userData.visualOnly = true;
    arrow.userData.driveSurface = true;
    root.add(arrow);
  }
}

function addSandstoneTunnel(store: MeshStore, root: THREE.Group, track: TrackRuntime): void {
  if (!track.tunnel) return;
  const rock = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xc46a38, roughness: 0.86, metalness: 0.04, side: THREE.DoubleSide }));
  const sandstone = keepMat(store, createOasisRockMaterial());
  const rawFrames: Frame[] = [];
  for (let i = 0; i < track.samples.length; i += 1) {
    const t = track.samples[i].s / track.length;
    if (tInRange(t, track.tunnel.t0, track.tunnel.t1)) rawFrames.push(track.samples[i]);
  }
  if (rawFrames.length < 4) return;
  const innerHalf = track.def.roadHalfWidth + 5.4;
  const outerHalf = innerHalf + 1.25;
  const archSegs = 14;

  // Split tunnel frames so the sandstone shell/arches never approach or pierce adjacent/elevated roads.
  const safeRuns: Frame[][] = [];
  let curRun: Frame[] = [];
  for (const frame of rawFrames) {
    const blockedByOtherRoad = desertHitsOtherRoad(track, frame.x, frame.z, frame.s, 28, outerHalf, 5.5);
    if (blockedByOtherRoad) {
      if (curRun.length >= 4) safeRuns.push(curRun);
      curRun = [];
    } else {
      curRun.push(frame);
    }
  }
  if (curRun.length >= 4) safeRuns.push(curRun);

  const archGeo = keepGeo(store, new THREE.TorusGeometry(innerHalf + 0.55, 0.45, 8, 18, Math.PI));
  const wallH = 9.6;
  const wallGeo = keepGeo(store, carveOasisRock(new THREE.BoxGeometry(1.8, wallH, 4.6, 2, 6, 3), 5));
  const cliffGeo = keepGeo(store, carveOasisRock(new THREE.BoxGeometry(8.4, 14.8, 10.8, 5, 7, 5), 6));

  for (const frames of safeRuns) {
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < frames.length; i += 1) {
      const frame = frames[i];
      for (let k = 0; k <= archSegs; k += 1) {
        const ang = Math.PI * (k / archSegs);
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        positions.push(
          frame.x + frame.nx * c * innerHalf, frame.y + s * innerHalf, frame.z + frame.nz * c * innerHalf,
          frame.x + frame.nx * c * outerHalf, frame.y + s * outerHalf, frame.z + frame.nz * c * outerHalf,
        );
      }
      if (i === 0) continue;
      const stride = (archSegs + 1) * 2;
      const prev = (i - 1) * stride;
      const cur = i * stride;
      for (let k = 0; k < archSegs; k += 1) {
        const a = prev + k * 2;
        const b = cur + k * 2;
        indices.push(a, b, a + 2, a + 2, b, b + 2);
        indices.push(a + 1, a + 3, b + 1, a + 3, b + 3, b + 1);
        indices.push(a, a + 1, b, a + 1, b + 1, b);
        indices.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
      }
    }
    const shell = new THREE.BufferGeometry();
    shell.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    shell.setIndex(indices);
    shell.computeVertexNormals();
    const tunnelMesh = new THREE.Mesh(keepGeo(store, shell), rock);
    tunnelMesh.castShadow = false;
    tunnelMesh.receiveShadow = true;
    root.add(tunnelMesh);

    for (let i = 0; i < frames.length; i += 5) {
      const frame = frames[i];
      const yaw = Math.atan2(frame.tx, frame.tz);
      const arch = new THREE.Mesh(archGeo, rock);
      arch.position.set(frame.x, frame.y + 0.05, frame.z);
      arch.rotation.y = yaw;
      if (desertObjectClearsRoads(track, arch, 5.2, frame.s, 28)) {
        root.add(arch);
      }
      for (const side of [-1, 1] as const) {
        const rawWx = frame.x + frame.nx * side * (outerHalf + 1.8);
        const rawWz = frame.z + frame.nz * side * (outerHalf + 1.8);
        const wallSeat = desertResolveDecor(track, rawWx, rawWz, 2.55);
        if (!wallSeat) continue;
        if (!desertObbClearsRoads(track, wallSeat.x, wallSeat.z, yaw, 0.9, 2.3, 5.2)) continue;
        const wall = new THREE.Mesh(wallGeo, sandstone);
        const foot = Math.min(frame.y, getOasisTerrainHeight(wallSeat.x, wallSeat.z) - 0.3);
        const height = frame.y + wallH - foot;
        wall.scale.y = height / wallH;
        wall.position.set(wallSeat.x, foot + height * 0.5, wallSeat.z);
        wall.rotation.y = yaw;
        root.add(wall);
      }
    }
  }

  for (let i = 2; i < rawFrames.length - 2; i += 8) {
    const frame = rawFrames[i];
    const yaw = Math.atan2(frame.tx, frame.tz);
    for (const side of [-1, 1] as const) {
      const rawX = frame.x + frame.nx * side * (outerHalf + 9.5);
      const rawZ = frame.z + frame.nz * side * (outerHalf + 9.5);
      const seated = desertResolveDecor(track, rawX, rawZ, 7.0);
      if (!seated) continue;
      if (!desertObbClearsRoads(track, seated.x, seated.z, yaw, 4.2, 5.4, 5.2)) continue;
      const cliff = new THREE.Mesh(cliffGeo, sandstone);
      cliff.position.set(seated.x, getOasisTerrainHeight(seated.x, seated.z) + 7.0, seated.z);
      cliff.rotation.y = yaw;
      cliff.castShadow = false;
      cliff.receiveShadow = true;
      root.add(cliff);
    }
  }
}

export function buildDesertHighway(store: MeshStore, root: THREE.Group, track: TrackRuntime): void {
  if (track.def.id !== "forest") return;
  const slabMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xc4a574, roughness: 0.78, metalness: 0.06, side: THREE.DoubleSide }));
  const barrierMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xd8c09a, roughness: 0.62, metalness: 0.08, side: THREE.DoubleSide }));
  const pillarMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide }));
  const dashMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.45, metalness: 0.04 }));
  const poleMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0x8d939c, roughness: 0.4, metalness: 0.35 }));
  const lampMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffc978, emissiveIntensity: 1.15, roughness: 0.35 }));
  const arrowMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xf1c40f, emissive: 0xc9a227, emissiveIntensity: 0.35, roughness: 0.4 }));
  for (const frames of elevatedRuns(track)) {
    addSlab(store, root, track, frames, slabMat);
    addBarriers(store, root, track, frames, barrierMat);
    addPillars(store, root, track, frames, pillarMat);
    addLaneDashes(store, root, frames, dashMat);
    addHighwayLamps(store, root, track, frames, poleMat, lampMat);
  }
  addCornerArrows(store, root, track, arrowMat);
  addSandstoneTunnel(store, root, track);
}
