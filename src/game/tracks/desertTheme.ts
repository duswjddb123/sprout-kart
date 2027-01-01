import { batchStaticMeshes } from "../staticBatch";
import { isMobileGpu } from "../thermal";
import * as THREE from "three";
import { ROAD_SURFACE_LIFT } from "../../config/constants";
import {
  createSpriteBillboard,
  desertSpritePaths,
  loadFirstTexture,
  updateYBillboards,
} from "../assetLoader";
import type { MeshStore } from "../props";
import { decorOutsideWalls, nudgeDecorOutside } from "../solidWalls";
import { desertGroundY, desertHitsOtherRoad, desertObbClearsRoads, desertResolveDecor, seatDesertObject } from "./desertDecor";
import { carveOasisRock, createOasisRockMaterial, curveColosseumSeat, finishColosseumSeat, getOasisTerrainHeight, hasOasisTerrain } from "./oasisTerrain";
import { insidePitFenceOpening, pitFenceBlocked } from "./pitFenceOpenings";
import { frameAt, tInRange, type Frame, type TrackRuntime } from "./trackData";

const ITALY = { green: 0x1e9e52, white: 0xf5f5f5, red: 0xd9382e };
const FENCE_HEIGHT = 3.8;
const FENCE_BEND = 0.8;
const FENCE_TILT = (22 * Math.PI) / 180;

export interface DesertThemeView {
  object: THREE.Group;
  update: (time: number, camera?: THREE.Camera) => void;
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

function nearPit(track: TrackRuntime, t: number): boolean {
  if (track.pits.some((pit) => tInRange(t, pit.t0 - 0.05, pit.t1 + 0.05))) return true;
  return track.pitLanes.some((lane) => {
    const mouthT = (lane.entryTrackT * track.length - lane.approachLength - 18) / track.length;
    const endT = lane.exitTrackT + 28 / track.length;
    return tInRange(t, mouthT, endT);
  });
}

function turnSide(frame: Frame, next: Frame): number {
  return frame.tx * next.tz - frame.tz * next.tx;
}

function placeOutside(
  track: TrackRuntime,
  s: number,
  side: number,
  extra: number,
  objRadius: number,
  groundHeightAt?: (x: number, z: number) => number,
): { x: number; y: number; z: number; yaw: number; frame: Frame } | null {
  const frame = frameAt(track, s);
  const t = frame.s / track.length;
  if (nearPit(track, t)) return null;
  const lat = track.def.roadHalfWidth + Math.max(extra, objRadius + 6);
  const placed = nudgeDecorOutside(track, frame.x + frame.nx * side * lat, frame.z + frame.nz * side * lat, frame.y);
  if (!decorOutsideWalls(track, placed.x, placed.z, frame.y)) return null;
  const resolved = desertResolveDecor(track, placed.x, placed.z, objRadius);
  if (!resolved) return null;
  const y = desertGroundY(groundHeightAt, resolved.x, resolved.z, frame.y) + ROAD_SURFACE_LIFT;
  return { x: resolved.x, y, z: resolved.z, yaw: Math.atan2(frame.tx, frame.tz), frame };
}

function catchFenceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = "rgba(214, 220, 226, 0.96)";
    ctx.lineWidth = 3;
    for (let i = -256; i < 512; i += 18) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, 256);
      ctx.lineTo(i + 256, 0);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(168, 176, 184, 0.9)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 254, 254);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function canopyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const bands = ["#1E9E52", "#F5F5F5", "#D9382E"];
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = bands[i % 3];
      ctx.fillRect((i * 256) / 12, 16, 256 / 12 + 1, 96);
    }
    for (let y = 0; y < 16; y += 8) {
      for (let x = 0; x < 256; x += 8) {
        ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? "#111111" : "#F4F4F4";
        ctx.fillRect(x, y, 8, 8);
        ctx.fillRect(x, 112 + y, 8, 8);
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function fenceStrip(frames: Frame[], side: number, half: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const lat = half + 3.35;
  const inward = Math.tan(FENCE_TILT) * FENCE_BEND;
  let dist = 0;
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    if (i > 0) dist += Math.hypot(frame.x - frames[i - 1].x, frame.z - frames[i - 1].z);
    const bx = frame.x + frame.nx * side * lat;
    const bz = frame.z + frame.nz * side * lat;
    const tx = frame.x + frame.nx * side * (lat - inward);
    const tz = frame.z + frame.nz * side * (lat - inward);
    const y0 = frame.y + ROAD_SURFACE_LIFT;
    positions.push(bx, y0, bz, bx, y0 + FENCE_HEIGHT - FENCE_BEND, bz, tx, y0 + FENCE_HEIGHT, tz);
    const u = dist / 2.4;
    uvs.push(u, 0, u, 0.78, u, 1);
  }
  for (let i = 0; i < frames.length - 1; i += 1) {
    const a = i * 3;
    const b = a + 3;
    indices.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function collectFenceRuns(track: TrackRuntime): { frames: Frame[]; side: number }[] {
  const runs: { frames: Frame[]; side: number }[] = [];
  const pushRun = (s0: number, s1: number, side: number): void => {
    const frames: Frame[] = [];
    for (let s = s0; s <= s1; s += 4) {
      const frame = frameAt(track, s);
      if (nearPit(track, frame.s / track.length) || pitFenceBlocked(track, frame, side, track.def.roadHalfWidth + 3.35)) {
        if (frames.length >= 3) runs.push({ frames: frames.slice(), side });
        frames.length = 0;
        continue;
      }
      if (track.def.id === "forest") {
        const fx = frame.x + frame.nx * side * (track.def.roadHalfWidth + 3.35);
        const fz = frame.z + frame.nz * side * (track.def.roadHalfWidth + 3.35);
        if (desertHitsOtherRoad(track, fx, fz, frame.s, 26, 0.8, 5.2)) {
          if (frames.length >= 3) runs.push({ frames: frames.slice(), side });
          frames.length = 0;
          continue;
        }
      }
      frames.push(frame);
    }
    if (frames.length >= 3) runs.push({ frames, side });
  };

  pushRun(18, 310, 1);
  pushRun(18, 310, -1);
  for (const pit of track.pits) {
    const mid = pit.centerT * track.length;
    pushRun(mid - 36, mid + 36, pit.side > 0 ? -1 : 1);
  }
  for (let i = 0; i < track.samples.length; i += 8) {
    const frame = track.samples[i];
    const next = track.samples[(i + 10) % track.samples.length];
    const cross = turnSide(frame, next);
    if (Math.abs(cross) < 0.22) continue;
    const outside = cross < 0 ? 1 : -1;
    pushRun(frame.s - 18, frame.s + 28, outside);
  }
  return runs;
}

function addCatchFences(store: MeshStore, root: THREE.Group, track: TrackRuntime, groundHeightAt: (x: number, z: number) => number): void {
  const texture = catchFenceTexture();
  store.textures.push(texture);
  const material = keepMat(store, new THREE.MeshBasicMaterial({
    map: texture,
    alphaTest: 0.45,
    transparent: false,
    side: THREE.DoubleSide,
    depthWrite: true,
  }));
  const postMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xb7bec6, metalness: 0.42, roughness: 0.38 }));
  const posts: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (const run of collectFenceRuns(track)) {
    const mesh = new THREE.Mesh(keepGeo(store, fenceStrip(run.frames, run.side, track.def.roadHalfWidth)), material);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.visualOnly = true;
    mesh.userData.catchFence = true;
    root.add(mesh);
    for (let i = 0; i < run.frames.length; i += 2) {
      const frame = run.frames[i];
      const postX = frame.x + frame.nx * run.side * (track.def.roadHalfWidth + 3.35);
      const postZ = frame.z + frame.nz * run.side * (track.def.roadHalfWidth + 3.35);
      const postSeat = desertResolveDecor(track, postX, postZ, 0.2);
      if (!postSeat || insidePitFenceOpening(track, postSeat.x, frame.y, postSeat.z)) continue;
      const top = frame.y + ROAD_SURFACE_LIFT + FENCE_HEIGHT;
      const foot = Math.min(frame.y + ROAD_SURFACE_LIFT, desertGroundY(groundHeightAt, postSeat.x, postSeat.z, frame.y + ROAD_SURFACE_LIFT));
      dummy.position.set(postSeat.x, (top + foot) * 0.5, postSeat.z);
      dummy.rotation.set(0, Math.atan2(frame.tx, frame.tz), 0);
      dummy.scale.set(0.12, top - foot, 0.12);
      dummy.updateMatrix();
      posts.push(dummy.matrix.clone());
    }
  }
  if (posts.length === 0) return;
  const instanced = new THREE.InstancedMesh(keepGeo(store, new THREE.BoxGeometry(1, 1, 1)), postMat, posts.length);
  posts.forEach((matrix, index) => instanced.setMatrixAt(index, matrix));
  instanced.instanceMatrix.needsUpdate = true;
  instanced.castShadow = false;
  instanced.receiveShadow = false;
  instanced.userData.visualOnly = true;
  root.add(instanced);
}

function addGrandstandModule(store: MeshStore, root: THREE.Group, x: number, y: number, z: number, yaw: number): THREE.Vector3[] {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = yaw;
  const concrete = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xc8c2b6, roughness: 0.82 }));
  const rail = keepMat(store, new THREE.MeshStandardMaterial({ color: 0x8d949c, metalness: 0.35, roughness: 0.4 }));
  const seatMats = [
    keepMat(store, new THREE.MeshStandardMaterial({ color: ITALY.green, roughness: 0.55 })),
    keepMat(store, new THREE.MeshStandardMaterial({ color: ITALY.white, roughness: 0.5 })),
    keepMat(store, new THREE.MeshStandardMaterial({ color: ITALY.red, roughness: 0.55 })),
  ];
  const canopyMap = canopyTexture();
  store.textures.push(canopyMap);
  const canopyMat = keepMat(store, new THREE.MeshStandardMaterial({ map: canopyMap, roughness: 0.46, side: THREE.DoubleSide }));
  const seats: THREE.Vector3[] = [];
  for (let row = 0; row < 6; row += 1) {
    const step = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(14.2, 0.42, 1.15)), concrete);
    step.position.set(0, 0.28 + row * 0.48, -row * 1.12);
    step.castShadow = false;
    step.receiveShadow = false;
    group.add(step);
    for (let col = 0; col < 10; col += 1) {
      if (col === 4 || col === 5) continue;
      const seat = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(0.72, 0.28, 0.62)), seatMats[(row + col) % 3]);
      seat.position.set(-5.6 + col * 1.22, 0.62 + row * 0.48, -row * 1.12);
      seat.castShadow = false;
      seat.receiveShadow = false;
      seat.userData.grandstandSeat = true;
      group.add(seat);
    }
  }
  const aisle = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(1.3, 0.18, 7.2)), concrete);
  aisle.position.set(0, 1.55, -2.8);
  aisle.rotation.x = -0.38;
  group.add(aisle);
  const railMesh = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(14.4, 0.08, 0.08)), rail);
  railMesh.position.set(0, 3.35, 0.55);
  group.add(railMesh);
  for (const px of [-6.4, 6.4]) {
    const post = new THREE.Mesh(keepGeo(store, new THREE.CylinderGeometry(0.12, 0.14, 4.4, 6)), rail);
    post.position.set(px, 2.2, -5.6);
    group.add(post);
  }
  const canopy = new THREE.Mesh(keepGeo(store, new THREE.CylinderGeometry(8.4, 8.4, 14.6, 12, 1, false, Math.PI, Math.PI)), canopyMat);
  canopy.rotation.z = Math.PI / 2;
  canopy.rotation.y = Math.PI / 2;
  canopy.position.set(0, 5.15, -2.6);
  canopy.castShadow = false;
  canopy.receiveShadow = false;
  group.add(canopy);
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.visualOnly = true;
  });
  root.add(group);
  seatDesertObject(group, y);
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (!obj.userData.grandstandSeat) return;
    const world = new THREE.Vector3();
    obj.getWorldPosition(world);
    seats.push(world);
  });
  return seats;
}

function addGrandstands(
  store: MeshStore,
  root: THREE.Group,
  track: TrackRuntime,
  lite: boolean,
  groundHeightAt: (x: number, z: number) => number,
): void {
  const seats: THREE.Vector3[] = [];
  const spots = lite ? [96, 168, 720] : [78, 128, 178, 700, 760];
  const side = track.pits[0]?.side === 1 ? -1 : 1;
  for (const s of spots) {
    const slot = placeOutside(track, s, side, 7.8, 9.8, groundHeightAt);
    if (!slot) continue;
    const standYaw = slot.yaw + (side > 0 ? Math.PI : 0);
    if (!desertObbClearsRoads(track, slot.x, slot.z, standYaw, 7.4, 6.8, 5.2)) continue;
    seats.push(...addGrandstandModule(store, root, slot.x, desertGroundY(groundHeightAt, slot.x, slot.z, slot.y), slot.z, standYaw));
  }
  if (seats.length === 0) return;
  const bodyGeo = keepGeo(store, new THREE.CapsuleGeometry(0.16, 0.34, 3, 6));
  const headGeo = keepGeo(store, new THREE.SphereGeometry(0.13, 6, 5));
  const flagGeo = keepGeo(store, new THREE.BoxGeometry(0.28, 0.18, 0.02));
  const colors = [0x1e9e52, 0xf5f5f5, 0xd9382e, 0xf0c14a, 0x3d7ad6, 0xe07a3d];
  const dummy = new THREE.Object3D();
  const bodies = new THREE.InstancedMesh(bodyGeo, keepMat(store, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 })), seats.length);
  const heads = new THREE.InstancedMesh(headGeo, keepMat(store, new THREE.MeshStandardMaterial({ color: 0xf0d2b0, roughness: 0.7 })), seats.length);
  const flags = new THREE.InstancedMesh(flagGeo, keepMat(store, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })), seats.length);
  seats.forEach((seat, index) => {
    dummy.position.set(seat.x, seat.y + 0.38, seat.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bodies.setMatrixAt(index, dummy.matrix);
    bodies.setColorAt(index, new THREE.Color(colors[index % colors.length]));
    dummy.position.y = seat.y + 0.68;
    dummy.updateMatrix();
    heads.setMatrixAt(index, dummy.matrix);
    dummy.position.set(seat.x + 0.22, seat.y + 0.72, seat.z);
    dummy.updateMatrix();
    flags.setMatrixAt(index, dummy.matrix);
    flags.setColorAt(index, new THREE.Color(index % 3 === 0 ? ITALY.green : index % 3 === 1 ? ITALY.white : ITALY.red));
  });
  for (const mesh of [bodies, heads, flags]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.visualOnly = true;
    root.add(mesh);
  }
}

function addRuins(
  store: MeshStore,
  root: THREE.Group,
  track: TrackRuntime,
  lite: boolean,
  groundHeightAt: (x: number, z: number) => number,
): void {
  const cypress: THREE.Matrix4[] = [];
  const columns: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const step = lite ? 84 : 56;
  for (let s = 48; s < track.length - 48; s += step) {
    for (const side of [1, -1] as const) {
      const tree = placeOutside(track, s, side, 10.5, 0.85, groundHeightAt);
      if (tree) {
        dummy.position.set(tree.x, tree.y + 2.4, tree.z);
        dummy.rotation.set(0, tree.yaw, 0);
        dummy.scale.set(0.7, 4.8, 0.7);
        dummy.updateMatrix();
        cypress.push(dummy.matrix.clone());
      }
      if (((s / step) | 0) % 2 === 0) {
        const column = placeOutside(track, s + 12, side, 8.4, 0.5, groundHeightAt);
        if (column) {
          dummy.position.set(column.x, column.y + 1.15, column.z);
          dummy.rotation.set(0.08, column.yaw, 0.04);
          dummy.scale.set(0.42, 2.3, 0.42);
          dummy.updateMatrix();
          columns.push(dummy.matrix.clone());
        }
      }
    }
  }
  const bake = (geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[]): void => {
    if (matrices.length === 0) return;
    const mesh = new THREE.InstancedMesh(keepGeo(store, geometry), keepMat(store, material), matrices.length);
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.visualOnly = true;
    root.add(mesh);
  };
  bake(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshStandardMaterial({ color: 0x2f6b3a, roughness: 0.78 }), cypress);
  bake(carveOasisRock(new THREE.CylinderGeometry(1, 1.08, 1, 10, 6), 7, [0.42, 2.3, 0.42]), createOasisRockMaterial(), columns);
}

function addColosseumArc(
  store: MeshStore,
  root: THREE.Group,
  texture: THREE.Texture,
  x: number,
  y: number,
  z: number,
  yaw: number,
  width: number,
): void {
  const height = width * 0.62;
  const geometry = keepGeo(store, new THREE.CylinderGeometry(width * 0.72, width * 0.72, height, 18, 1, true, -0.7, 1.4));
  const material = keepMat(store, new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  }));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y + height * 0.5, z);
  mesh.rotation.y = yaw;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData.visualOnly = true;
  root.add(mesh);
  seatDesertObject(mesh, y);
}

async function dressSprites(
  store: MeshStore,
  root: THREE.Group,
  track: TrackRuntime,
  alive: { current: boolean },
  groundHeightAt: (x: number, z: number) => number,
): Promise<void> {
  const [colosseum, classic, bear] = await Promise.all([
    loadFirstTexture(desertSpritePaths("colosseum")),
    loadFirstTexture(desertSpritePaths("statue-classic")),
    loadFirstTexture(desertSpritePaths("statue-bear")),
  ]);
  if (!alive.current) return;
  store.textures.push(colosseum, classic, bear);

  const finish = frameAt(track, track.length - 36);
  const finishSeat = finishColosseumSeat(track);
  if (finishSeat) {
    addColosseumArc(
      store,
      root,
      colosseum,
      finishSeat.x,
      desertGroundY(groundHeightAt, finishSeat.x, finishSeat.z, 0),
      finishSeat.z,
      Math.atan2(finish.tx, finish.tz),
      54,
    );
  }
  const curve = frameAt(track, 420);
  const next = frameAt(track, 468);
  const outside = turnSide(curve, next) < 0 ? 1 : -1;
  const curveSeat = curveColosseumSeat(track);
  if (curveSeat) {
    addColosseumArc(
      store,
      root,
      colosseum,
      curveSeat.x,
      desertGroundY(groundHeightAt, curveSeat.x, curveSeat.z, 0),
      curveSeat.z,
      Math.atan2(-curve.nx * outside, -curve.nz * outside),
      50,
    );
  }

  const padMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xd2b48c, roughness: 0.84 }));
  const padGeo = keepGeo(store, new THREE.BoxGeometry(2.4, 0.38, 2.4));
  let placed = 0;
  for (let s = 340; s < track.length - 180 && placed < 8; s += 92) {
    for (const side of [1, -1] as const) {
      if (placed >= 8) break;
      const slot = placeOutside(track, s + (side > 0 ? 0 : 28), side, 4.2, 1.9, groundHeightAt);
      if (!slot) continue;
      const groundY = desertGroundY(groundHeightAt, slot.x, slot.z, 0);
      const group = new THREE.Group();
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(0, 0.19, 0);
      pad.castShadow = false;
      pad.receiveShadow = false;
      pad.userData.visualOnly = true;
      group.add(pad);
      const texture = placed % 2 === 0 ? classic : bear;
      const sprite = createSpriteBillboard(texture, {
        width: 3.4,
        height: placed % 2 === 0 ? 7.2 : 6.8,
        standee: true,
        alphaTest: 0.4,
        yBillboard: true,
      });
      sprite.position.set(0, 0.38 + (placed % 2 === 0 ? 7.2 : 6.8) * 0.5, 0);
      group.add(sprite);
      group.position.set(slot.x, groundY, slot.z);
      root.add(group);
      seatDesertObject(group, groundY);
      placed += 1;
    }
  }
}

export function buildDesertTheme(
  store: MeshStore,
  root: THREE.Group,
  track: TrackRuntime,
  fallbackHeightAt: (x: number, z: number) => number,
  lite = false,
): DesertThemeView {
  const groundHeightAt = hasOasisTerrain() ? getOasisTerrainHeight : fallbackHeightAt;
  const group = new THREE.Group();
  group.name = "desert-italy-theme";
  root.add(group);
  addCatchFences(store, group, track, groundHeightAt);
  addGrandstands(store, group, track, lite, groundHeightAt);
  addRuins(store, group, track, lite, groundHeightAt);
  batchStaticMeshes(group, [...group.children], (geometry) => keepGeo(store, geometry));
  const alive = { current: true };
  void dressSprites(store, group, track, alive, groundHeightAt);
  return {
    object: group,
    update: (_time, camera) => {
      if (camera) {
        updateYBillboards(group, camera);
        if (isMobileGpu()) {
          const maxDistSq = 190 * 190;
          for (const child of group.children) {
            if (!child.userData.visualOnly && child.children.length === 0) continue;
            const dx = child.position.x - camera.position.x;
            const dz = child.position.z - camera.position.z;
            if (child.userData.yBillboard || child.children.some((part) => part.userData.yBillboard)) {
              child.visible = dx * dx + dz * dz <= maxDistSq;
            }
          }
        }
      }
    },
    dispose: () => {
      alive.current = false;
      group.removeFromParent();
    },
  };
}
