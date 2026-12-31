import { textureAnisotropy } from "./thermal";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ROAD_SURFACE_LIFT, SIDE_FENCE_HEIGHT, TERRAIN_CARVE_DEPTH, type TrackId } from "../config/constants";
import { glowPanel, listTextures } from "./textures";
import { insidePitApproach, nearPitLaneT, pitSurfaceY } from "./pitHub";
import { decorOutsideWalls, nudgeDecorOutside } from "./solidWalls";
import { gridFor } from "./sampleGrid";
import { frameAt, pitAt, projectNear, tInRange, type Frame, type TrackRuntime } from "./tracks/trackData";
import { desertResolveDecor } from "./tracks/desertDecor";
import { buildIndustrialTerrain } from "./tracks/industrialTerrain";
import { buildMineTerrain } from "./tracks/mineTerrain";
import {
  buildOasisTerrain,
  carveOasisRock,
  createOasisRockMaterial,
  desertBackdropSites,
  getOasisTerrainHeight,
  oasisPond,
  reseatOasisDecor,
  type OasisPond,
  type OasisSite,
} from "./tracks/oasisTerrain";
import { buildIceTerrain, createIceMaterial, iceSeatY, iceSpireGeometry, reseatIceDecor, tagIceSeat, type IcePad } from "./tracks/iceTerrain";

export type VisualTheme = "desert" | "forest" | "sea" | "space" | "village";

export interface MeshStore {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  textures: THREE.Texture[];
}

export interface ScenicMotion {
  update: (time: number) => void;
}

export interface WorldView extends ScenicMotion {
  groundHeightAt: (x: number, z: number) => number;
}

const dummy = new THREE.Object3D();

export function visualTheme(id: TrackId): VisualTheme {
  if (id === "ice") return "sea";
  if (id === "mine") return "space";
  if (id === "forest") return "desert";
  return "village";
}

function keepGeo(store: MeshStore, geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  store.geos.push(geometry);
  return geometry;
}

function keepMat<T extends THREE.Material>(store: MeshStore, material: T): T {
  store.mats.push(material);
  return material;
}

function stamp(): THREE.Matrix4 {
  dummy.updateMatrix();
  return dummy.matrix.clone();
}

function place(x: number, y: number, z: number, yaw = 0, sx = 1, sy = 1, sz = 1): THREE.Matrix4 {
  dummy.position.set(x, y, z);
  dummy.rotation.order = "XYZ";
  dummy.rotation.set(0, yaw, 0);
  dummy.scale.set(sx, sy, sz);
  return stamp();
}

function lay(x: number, y: number, z: number, yaw: number, sx: number, sy: number): THREE.Matrix4 {
  dummy.position.set(x, y, z);
  dummy.rotation.order = "YXZ";
  dummy.rotation.set(-Math.PI / 2, yaw, 0);
  dummy.scale.set(sx, sy, 1);
  return stamp();
}

function bake(store: MeshStore, root: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[]): THREE.InstancedMesh | null {
  if (matrices.length === 0) return null;
  const mesh = new THREE.InstancedMesh(keepGeo(store, geometry), keepMat(store, material), matrices.length);
  matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  root.add(mesh);
  return mesh;
}

function blocked(track: TrackRuntime, t: number): boolean {
  return track.pits.some((pit) => tInRange(t, pit.t0 - 0.02, pit.t1 + 0.02)) || nearPitLaneT(track, t, 0.02);
}

function clearance(track: TrackRuntime): number {
  return track.def.roadHalfWidth + 18;
}

function seatOutside(track: TrackRuntime, frame: Frame, side: number, extra: number, lift: number): THREE.Vector3 {
  const min = clearance(track);
  const sign = side >= 0 ? 1 : -1;
  const lat = sign * (min + extra);
  const x = frame.x + frame.nx * lat;
  const z = frame.z + frame.nz * lat;
  const proj = projectNear(track, x, z, frame.s);
  if (Math.abs(proj.lateral) < min) {
    const fix = (proj.lateral >= 0 ? 1 : -1) * (min + extra);
    const placed = new THREE.Vector3(proj.frame.x + proj.frame.nx * fix, proj.frame.y + lift, proj.frame.z + proj.frame.nz * fix);
    if (track.def.id === "ice" && iceRoadBlocked(track, placed.x, placed.z)) {
      placed.x = proj.frame.x + proj.frame.nx * (proj.lateral >= 0 ? 1 : -1) * (track.def.roadHalfWidth + 22 + extra);
      placed.z = proj.frame.z + proj.frame.nz * (proj.lateral >= 0 ? 1 : -1) * (track.def.roadHalfWidth + 22 + extra);
    }
    return placed;
  }
  const placed = new THREE.Vector3(x, frame.y + lift, z);
  if (track.def.id === "ice" && iceRoadBlocked(track, placed.x, placed.z)) {
    const sideSign = proj.lateral >= 0 ? 1 : -1;
    placed.x = proj.frame.x + proj.frame.nx * sideSign * (track.def.roadHalfWidth + 22 + extra);
    placed.z = proj.frame.z + proj.frame.nz * sideSign * (track.def.roadHalfWidth + 22 + extra);
  }
  return placed;
}

function seatNearRoad(track: TrackRuntime, frame: Frame, side: number, extra: number): THREE.Vector3 | null {
  const sign = side >= 0 ? 1 : -1;
  const lat = track.def.roadHalfWidth + 8.4 + extra;
  const placed = nudgeDecorOutside(track, frame.x + frame.nx * sign * lat, frame.z + frame.nz * sign * lat, frame.y);
  if (!decorOutsideWalls(track, placed.x, placed.z, frame.y)) return null;
  if (nearPitWorks(track, placed.x, placed.z, 8)) return null;
  return new THREE.Vector3(placed.x, frame.y, placed.z);
}

function iceRoadBlocked(track: TrackRuntime, x: number, z: number): boolean {
  const clear = track.def.roadHalfWidth + 4.5;
  if (insidePitApproach(track, x, z, 4.5)) return true;
  for (const sample of track.samples) {
    if (Math.hypot(sample.x - x, sample.z - z) < clear) return true;
  }
  for (const lane of track.pitLanes) {
    for (const list of [lane.approachSamples, lane.entrySamples, lane.exitSamples]) {
      for (const sample of list) {
        if (Math.hypot(sample.x - x, sample.z - z) < clear) return true;
      }
    }
  }
  return false;
}

function nearPitWorks(track: TrackRuntime, x: number, z: number, pad: number): boolean {
  const hub = track.pitHub;
  if (hub && Math.hypot(x - hub.center.x, z - hub.center.z) < hub.radius + pad) return true;
  if (pitSurfaceY(track, x, z) !== null) return true;
  if (insidePitApproach(track, x, z, pad)) return true;
  for (const lane of track.pitLanes) {
    const lists = track.def.id === "ice"
      ? [lane.approachSamples, lane.entrySamples, lane.exitSamples]
      : [lane.entrySamples, lane.exitSamples];
    for (const samples of lists) {
      for (const sample of samples) {
        if (Math.hypot(x - sample.x, z - sample.z) < pad) return true;
      }
    }
  }
  return false;
}


function seatDistant(track: TrackRuntime, x: number, y: number, z: number): THREE.Vector3 {
  const min = clearance(track) + 72;
  const proj = projectNear(track, x, z);
  const away = Math.hypot(x - proj.frame.x, z - proj.frame.z);
  const start = track.samples[0];
  const nearStart = Math.hypot(x - start.x, z - start.z) < SPEED_CLEAR;
  if (!nearStart && away >= min && Math.abs(proj.lateral) >= min) return new THREE.Vector3(x, y, z);
  const sign = proj.lateral === 0 ? 1 : Math.sign(proj.lateral);
  return new THREE.Vector3(proj.frame.x + proj.frame.nx * sign * min, Math.max(y, proj.frame.y + 28), proj.frame.z + proj.frame.nz * sign * min);
}

const SPEED_CLEAR = 140;

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const geometry = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  if (!geometry) return new THREE.BoxGeometry(1, 1, 1);
  return geometry;
}

function flowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#14324a";
    ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = "#ffe56a";
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(20, 18 + i * 42);
      ctx.lineTo(64, 40 + i * 42);
      ctx.lineTo(108, 18 + i * 42);
      ctx.lineTo(96, 18 + i * 42);
      ctx.lineTo(64, 32 + i * 42);
      ctx.lineTo(32, 18 + i * 42);
      ctx.closePath();
      ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = textureAnisotropy();
  return texture;
}

export function dressCircuit(store: MeshStore, root: THREE.Object3D, track: TrackRuntime, theme: VisualTheme, lite = false): ScenicMotion {
  const half = track.def.roadHalfWidth;
  const pads = [0xe23b3b, 0xffd84a, 0x2f7de0, 0x3ecf6e].map(() => [] as THREE.Matrix4[]);
  const bolts: THREE.Matrix4[] = [];
  const tires: THREE.Matrix4[] = [];
  const signs: THREE.Matrix4[] = [];
  const poles: THREE.Matrix4[] = [];
  const heads: THREE.Matrix4[] = [];
  const wires: THREE.Matrix4[] = [];
  const glows: THREE.Matrix4[] = [];
  const arrows: THREE.Matrix4[] = [];
  const sideLamps: { x: number; y: number; z: number; s: number }[][] = [[], []];
  const step = lite ? 9.6 : 4.8;
  const count = Math.floor(track.length / step);
  let startIntrusion = 0;
  for (let i = 0; i < count; i += 1) {
    const s = i * step;
    const frame = frameAt(track, s);
    const t = frame.s / track.length;
    const yaw = Math.atan2(frame.tx, frame.tz);
    const next = frameAt(track, s + 16);
    const intoLeft = next.tx * frame.nx + next.tz * frame.nz;
    for (const side of [1, -1] as const) {
      const bound = track.boundaries[Math.round(t * (track.boundaries.length - 1)) % track.boundaries.length];
      if (side > 0 && !bound.hasLeftWall) continue;
      if (side < 0 && !bound.hasRightWall) continue;
      const lat = side * (half + 2.15);
      const wall = side > 0 ? Math.abs(bound.leftOffset) : Math.abs(bound.rightOffset);
      if (t <= 0.15 && Math.abs(lat) - 0.58 < wall) startIntrusion += 1;
      const placed = nudgeDecorOutside(track, frame.x + frame.nx * side * (half + 5.4), frame.z + frame.nz * side * (half + 5.4), frame.y);
      const x = placed.x;
      const z = placed.z;
      if (!decorOutsideWalls(track, x, z, frame.y)) continue;
      if (nearPitWorks(track, x, z, 10)) continue;
      let seatX = x;
      let seatZ = z;
      if (track.def.id === "forest") {
        const resolved = desertResolveDecor(track, x, z, 1.1);
        if (!resolved) continue;
        seatX = resolved.x;
        seatZ = resolved.z;
      }
      pads[i % 4].push(place(seatX, frame.y + 0.48, seatZ, yaw, 1.15, 0.9, 0.72));
      bolts.push(place(seatX + frame.tx * 0.35, frame.y + 0.96, seatZ + frame.tz * 0.35, yaw, 0.12, 0.12, 0.12));
      if (i % 5 === 0) {
        const tireSeat = nudgeDecorOutside(track, seatX + frame.nx * side * 2.4, seatZ + frame.nz * side * 2.4, frame.y);
        const tireResolved = track.def.id === "forest" ? desertResolveDecor(track, tireSeat.x, tireSeat.z, 0.6) : tireSeat;
        if (tireResolved && !nearPitWorks(track, tireResolved.x, tireResolved.z, 10) && decorOutsideWalls(track, tireResolved.x, tireResolved.z, frame.y)) {
          for (let stack = 0; stack < 3; stack += 1) {
            tires.push(place(tireResolved.x, frame.y + 0.28 + stack * 0.34, tireResolved.z, yaw, 1, 1, 1));
          }
        }
      }
      if (i % 7 === 0) {
        const lampSeat = nudgeDecorOutside(track, frame.x + frame.nx * side * (half + 7.2), frame.z + frame.nz * side * (half + 7.2), frame.y);
        if (!nearPitWorks(track, lampSeat.x, lampSeat.z, 10) && decorOutsideWalls(track, lampSeat.x, lampSeat.z, frame.y)) {
          const lampResolved = track.def.id === "forest" ? desertResolveDecor(track, lampSeat.x, lampSeat.z, 0.3) : lampSeat;
          if (!lampResolved) continue;
          poles.push(place(lampResolved.x, frame.y + 2.4, lampResolved.z, yaw));
          heads.push(place(lampResolved.x, frame.y + 4.9, lampResolved.z, yaw));
          sideLamps[side === 1 ? 0 : 1].push({ x: lampResolved.x, y: frame.y + 4.7, z: lampResolved.z, s });
        }
      }
    }
    if (Math.abs(intoLeft) > 0.14 && i % 2 === 0) {
      const outside = intoLeft > 0 ? -1 : 1;
      if (!(outside === 1 && blocked(track, t))) {
        const lat = outside * (half + (track.def.id === "ice" ? 6.7 : 3.25));
        const placedSign = nudgeDecorOutside(track, frame.x + frame.nx * lat, frame.z + frame.nz * lat, frame.y);
        const sx = placedSign.x;
        const sz = placedSign.z;
        if (!decorOutsideWalls(track, sx, sz, frame.y)) continue;
        const signResolved = track.def.id === "forest" ? desertResolveDecor(track, sx, sz, 1.4) : { x: sx, z: sz };
        if (!signResolved) continue;
        signs.push(place(signResolved.x, frame.y + ROAD_SURFACE_LIFT + SIDE_FENCE_HEIGHT + 1.15, signResolved.z, Math.atan2(-frame.tx, -frame.tz)));
      }
    }
    if (i % 20 === 8 && !pitAt(track, s)) {
      glows.push(lay(frame.x, frame.y + 0.12, frame.z, yaw, 3.6, 3.6));
    }
  }
  console.info(`[fence-decor] startIntrusion=${startIntrusion}`);
  for (const row of sideLamps) {
    for (let i = 0; i < row.length - 1; i += 1) {
      const a = row[i];
      const b = row[i + 1];
      const mx = (a.x + b.x) * 0.5;
      const mz = (a.z + b.z) * 0.5;
      const proj = projectNear(track, mx, mz, a.s);
      if (Math.abs(proj.lateral) < half + 2.5) continue;
      const span = Math.hypot(b.x - a.x, b.z - a.z);
      wires.push(place(mx, (a.y + b.y) * 0.5, mz, Math.atan2(b.x - a.x, b.z - a.z), 1, 1, span));
    }
  }
  const padMat = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.04 });
  pads.forEach((matrices, index) => bake(store, root, new THREE.BoxGeometry(1.35, 1, 1), padMat([0xe23b3b, 0xffd84a, 0x2f7de0, 0x3ecf6e][index]), matrices));
  bake(store, root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x2a241c, metalness: 0.6, roughness: 0.35 }), bolts);
  const tireGeo = new THREE.TorusGeometry(0.42, 0.15, 8, 12);
  tireGeo.rotateX(Math.PI / 2);
  bake(store, root, tireGeo, new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 }), tires);
  const signTex = signCanvas();
  store.textures.push(signTex);
  void signs;
  void signTex;
  bake(store, root, new THREE.CylinderGeometry(0.09, 0.11, 4.8, 6), new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.6 }), poles);
  const lampGlow = theme === "space" ? 2.6 : 0.55;
  bake(
    store,
    root,
    new THREE.SphereGeometry(0.22, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0xffd27a, emissiveIntensity: lampGlow, roughness: 0.3 }),
    heads,
  );
  void wires;
  const glow = glowPanel();
  listTextures(glow).forEach((texture) => store.textures.push(texture));
  const glowMat = new THREE.MeshStandardMaterial({
    map: glow.albedo,
    emissive: 0xfff1a8,
    emissiveMap: glow.emissive,
    emissiveIntensity: 1.6,
    roughness: 0.32,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  bake(store, root, new THREE.PlaneGeometry(1, 1), glowMat, glows);
  const flow = flowTexture();
  store.textures.push(flow);
  const flowMat = new THREE.MeshStandardMaterial({
    map: flow,
    emissive: 0xffe56a,
    emissiveMap: flow,
    emissiveIntensity: 0.8,
    roughness: 0.4,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  bake(store, root, new THREE.PlaneGeometry(1, 1), flowMat, arrows);
  const crowd = addGrandstands(store, root, track);
  return {
    update(time: number) {
      flow.offset.y = -time * 0.45;
      glowMat.emissiveIntensity = 1.2 + Math.sin(time * 5) * 0.45;
      crowd(time);
    },
  };
}

function signCanvas(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#161616";
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = "#ffe14a";
    ctx.font = "900 72px Arial Black, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(">>>", 128, 68);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = textureAnisotropy();
  return texture;
}

function addGrandstands(store: MeshStore, root: THREE.Object3D, track: TrackRuntime): (time: number) => void {
  if (track.def.id === "forest") return () => undefined;
  const bodies: THREE.Matrix4[] = [];
  const phases: number[] = [];
  const bases: { x: number; y: number; z: number }[] = [];
  for (const t of [0.08, 0.52]) {
    const frame = frameAt(track, t * track.length);
    const seat = seatOutside(track, frame, -1, 0, 0);
    const yaw = Math.atan2(frame.tx, frame.tz);
    const group = new THREE.Group();
    group.position.copy(seat);
    group.rotation.y = yaw;
    const deck = new THREE.Mesh(
      keepGeo(store, new THREE.BoxGeometry(7, 2.2, 16)),
      keepMat(store, new THREE.MeshStandardMaterial({ color: 0xc9d4de, roughness: 0.55, metalness: 0.18 })),
    );
    deck.position.set(4.5, 1.1, 0);
    const shade = new THREE.Mesh(
      keepGeo(store, new THREE.BoxGeometry(7.4, 0.18, 16.4)),
      keepMat(store, new THREE.MeshStandardMaterial({ color: 0xff6b6b, roughness: 0.45 })),
    );
    shade.position.set(4.5, 3.4, 0);
    group.add(deck, shade);
    root.add(group);
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const localX = 2.4 + row * 1.3;
        const localZ = -6 + col * 1.7;
        const x = seat.x + frame.nx * localX + frame.tx * localZ;
        const z = seat.z + frame.nz * localX + frame.tz * localZ;
        const y = seat.y + 1.5 + row * 0.35;
        bodies.push(place(x, y, z, yaw, 0.34, 0.42, 0.34));
        bases.push({ x, y, z });
        phases.push(row * 0.6 + col);
      }
    }
  }
  const mesh = bake(store, root, new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffd2a8, roughness: 0.6 }), bodies);
  return (time: number) => {
    if (!mesh) return;
    bases.forEach((base, index) => {
      const hop = Math.abs(Math.sin(time * 4.2 + phases[index])) * 0.16;
      dummy.position.set(base.x, base.y + hop, base.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.34, 0.42, 0.34);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}

export function buildMegaArch(
  store: MeshStore,
  root: THREE.Object3D,
  track: TrackRuntime,
  title: string,
  balloonColors: number[],
): { lamps: THREE.Mesh[]; balloons: THREE.Object3D[]; flags: THREE.Object3D[] } {
  const frame = frameAt(track, 150);
  const yaw = Math.atan2(frame.tx, frame.tz);
  const group = new THREE.Group();
  group.position.set(frame.x, frame.y, frame.z);
  group.rotation.y = yaw;
  root.add(group);
  const half = track.def.roadHalfWidth;
  const left = half + 11;
  const right = -(half + 3.6);
  const steel = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xd5dbe3, metalness: 0.72, roughness: 0.32, envMapIntensity: 0.9 }));
  const span = left - right;
  for (const x of [left, right]) {
    const post = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(0.7, 8.6, 0.7)), steel);
    post.position.set(x, 4.3, 0);
    group.add(post);
    for (let y = 1.4; y < 8; y += 1.6) {
      const brace = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(0.16, 1.5, 0.16)), steel);
      brace.position.set(x, y, 0);
      brace.rotation.z = x > 0 ? 0.7 : -0.7;
      group.add(brace);
    }
  }
  const beam = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(span + 1.4, 0.46, 0.7)), steel);
  beam.position.set((left + right) * 0.5, 8.5, 0);
  group.add(beam);
  for (let i = 0; i < 7; i += 1) {
    const x = right + (span * i) / 6;
    const hanger = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(0.12, 1.3, 0.12)), steel);
    hanger.position.set(x, 7.7, 0);
    group.add(hanger);
  }
  const signCanvas = document.createElement("canvas");
  signCanvas.width = 1024;
  signCanvas.height = 280;
  const ctx = signCanvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#1b2430";
    ctx.fillRect(0, 0, 1024, 280);
    ctx.fillStyle = "#ffe56a";
    ctx.font = "700 84px Arial Black, Arial";
    ctx.textAlign = "center";
    ctx.fillText(title, 512, 120);
    ctx.fillStyle = "#fff6ea";
    ctx.font = "700 52px Arial Black, Arial";
    ctx.fillText("READY", 512, 210);
  }
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  store.textures.push(signTex);
  const sign = new THREE.Mesh(
    keepGeo(store, new THREE.PlaneGeometry(Math.min(18, span - 2), 3.1)),
    keepMat(store, new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4, emissive: 0x241820, emissiveIntensity: 0.25 })),
  );
  sign.position.set(0, 6.5, -0.5);
  sign.rotation.y = Math.PI;
  group.add(sign);
  const lamps: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i += 1) {
    const lamp = new THREE.Mesh(
      keepGeo(store, new THREE.SphereGeometry(0.2, 10, 8)),
      keepMat(store, new THREE.MeshStandardMaterial({ color: 0xfff1f3, emissive: 0xff3344, emissiveIntensity: 2.4, roughness: 0.28 })),
    );
    lamp.position.set(-0.55 + i * 0.55, 4.7, -0.45);
    group.add(lamp);
    lamps.push(lamp);
  }
  const flags: THREE.Object3D[] = [];
  const pennant = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xff5a5a, side: THREE.DoubleSide, roughness: 0.5 }));
  for (let i = 0; i < 8; i += 1) {
    const flag = new THREE.Mesh(keepGeo(store, new THREE.PlaneGeometry(0.7, 0.42)), pennant);
    flag.position.set(right + 1.5 + i * (span / 9), 8.9, 0);
    group.add(flag);
    flags.push(flag);
  }
  const balloons: THREE.Object3D[] = [];
  balloonColors.forEach((color, index) => {
    const balloon = new THREE.Mesh(
      keepGeo(store, new THREE.SphereGeometry(0.34, 8, 6)),
      keepMat(store, new THREE.MeshStandardMaterial({ color, roughness: 0.35 })),
    );
    const x = right + 1.2 + index * 1.8;
    balloon.position.set(x, 9.6, 0.2);
    balloon.userData.baseY = balloon.position.y;
    group.add(balloon);
    balloons.push(balloon);
  });
  return { lamps, balloons, flags };
}

export function buildPitGarages(store: MeshStore, root: THREE.Object3D, track: TrackRuntime): ScenicMotion {
  const leds: THREE.Mesh[] = [];
  const label = awning();
  store.textures.push(label);
  for (const pit of track.pits) {
    const frame = frameAt(track, pit.centerT * track.length);
    const group = new THREE.Group();
    group.position.set(frame.x, frame.y, frame.z);
    group.rotation.y = Math.atan2(frame.tx, frame.tz);
    root.add(group);
    const outward = Math.sign(pit.lateral || 1);
    const x = pit.lateral + outward * (pit.halfWidth + 6.5);
    const wall = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.48, metalness: 0.08 }));
    const trim = keepMat(store, new THREE.MeshStandardMaterial({ color: pit.id === 1 ? 0xffb703 : 0x5ddec8, roughness: 0.4 }));
    const shell = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(6.5, 3.4, 14)), wall);
    shell.position.set(x, 1.7, 0);
    const bay = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(2.2, 2.2, 8)), keepMat(store, new THREE.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.6 })));
    bay.position.set(x - 2.2, 1.2, 0);
    const roof = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(8, 0.28, 15)), trim);
    roof.position.set(x, 3.5, 0);
    roof.rotation.z = -0.18;
    const sign = new THREE.Mesh(
      keepGeo(store, new THREE.PlaneGeometry(8, 2)),
      keepMat(store, new THREE.MeshStandardMaterial({ map: label, roughness: 0.4 })),
    );
    sign.position.set(x - 3.3, 2.5, 0);
    sign.rotation.y = -Math.PI / 2;
    const stand = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(5, 1.2, 12)), keepMat(store, new THREE.MeshStandardMaterial({ color: 0xd5dde6, roughness: 0.5 })));
    stand.position.set(x + 0.4, 4.3, 0);
    group.add(shell, bay, roof, sign, stand);
    for (const z of [-4.2, 4.2]) {
      const tire = new THREE.Mesh(
        keepGeo(store, new THREE.TorusGeometry(0.48, 0.16, 8, 12)),
        keepMat(store, new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.65 })),
      );
      tire.position.set(x - 1.2, 0.5, z);
      tire.rotation.y = Math.PI / 2;
      const box = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(0.7, 0.45, 0.4)), keepMat(store, new THREE.MeshStandardMaterial({ color: 0xc47a3a, roughness: 0.55 })));
      box.position.set(x - 2.4, 0.3, z * 0.4);
      group.add(tire, box);
    }
    for (let i = 0; i < 4; i += 1) {
      const led = new THREE.Mesh(
        keepGeo(store, new THREE.SphereGeometry(0.12, 8, 6)),
        keepMat(store, new THREE.MeshStandardMaterial({ color: 0xb8ff9a, emissive: 0x7dff6a, emissiveIntensity: 1.4, roughness: 0.3 })),
      );
      led.position.set(x - 3.35, 3.15, -2.2 + i * 1.4);
      group.add(led);
      leds.push(led);
    }
  }
  return {
    update(time: number) {
      const glow = 0.8 + Math.sin(time * 6) * 0.6;
      for (const led of leds) {
        const material = led.material as THREE.MeshStandardMaterial;
        material.emissiveIntensity = glow;
      }
    },
  };
}

function awning(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#f7f4ef";
    ctx.fillRect(0, 0, 1024, 256);
    ctx.fillStyle = "#ff3b30";
    ctx.fillRect(0, 0, 1024, 26);
    ctx.fillRect(0, 230, 1024, 26);
    ctx.fillStyle = "#24180f";
    ctx.font = "800 88px Malgun Gothic, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("선수 교체!", 512, 132);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = textureAnisotropy();
  return texture;
}

function buildIceWorld(store: MeshStore, root: THREE.Object3D, track: TrackRuntime, reach: number, lite: boolean): WorldView {
  const width = reach * 2.5;
  let minRoadY = 0;
  for (const sample of track.samples) {
    if (sample.y < minRoadY) minRoadY = sample.y;
  }
  const waterY = Math.min(-1.2, minRoadY - TERRAIN_CARVE_DEPTH - 0.85);
  const pads: IcePad[] = [];
  const pad = (seat: THREE.Vector3, radius: number): void => {
    pads.push({ x: seat.x, y: seat.y, z: seat.z, radius });
  };
  for (const t of [0.08, 0.52]) pad(seatOutside(track, frameAt(track, t * track.length), -1, 0, 0), 12);
  pad(seatOutside(track, frameAt(track, track.length * 0.22), 1, 11, 0), 4);
  const beam = frameAt(track, 0.48 * track.length);
  pad(seatOutside(track, beam, 1, 2, 0), 3);
  pad(seatOutside(track, beam, -1, 2, 0), 3);
  const terrain = buildIceTerrain(store, root, track, width, waterY, lite, pads);
  const water = addWater(store, root, width, waterY);
  addSeaSet(store, root, track, reach);
  reseatIceDecor(root, track);
  return { groundHeightAt: terrain.groundHeightAt, update: water };
}

function desertPyramidSeats(track: TrackRuntime, reach: number): { x: number; z: number }[] {
  const seats: { x: number; z: number }[] = [];
  for (const angle of [0.4, 2.4]) {
    const far = seatDistant(track, Math.cos(angle) * reach * 0.78, 0, Math.sin(angle) * reach * 0.78);
    const resolved = desertResolveDecor(track, far.x, far.z, 12);
    if (resolved) seats.push(resolved);
  }
  return seats;
}

function desertMarketSeat(track: TrackRuntime, reach: number): { x: number; z: number } | null {
  const market = seatDistant(track, -reach * 0.35, 0, reach * 0.48);
  return desertResolveDecor(track, market.x, market.z, 9);
}

function buildOasisWorld(store: MeshStore, root: THREE.Object3D, track: TrackRuntime, reach: number, lite: boolean): WorldView {
  const width = reach * 2.5;
  const oasis = seatDistant(track, reach * 0.42, 0, reach * 0.2);
  const oasisSeat = desertResolveDecor(track, oasis.x, oasis.z, 11);
  const pond = oasisSeat ? oasisPond(oasisSeat.x, oasisSeat.z, 10, width, lite) : null;
  const sites: OasisSite[] = desertBackdropSites(track);
  for (const seat of desertPyramidSeats(track, reach)) sites.push({ x: seat.x, z: seat.z, radius: 12 });
  const market = desertMarketSeat(track, reach);
  if (market) sites.push({ x: market.x + 4, z: market.z + 2, radius: 9 });
  const groundHeightAt = buildOasisTerrain(store, root, track, width, lite, pond, sites);
  addDesertSet(store, root, track, reach, pond);
  reseatOasisDecor(root);
  return { groundHeightAt, update: () => undefined };
}

export function buildWorld(store: MeshStore, root: THREE.Object3D, track: TrackRuntime, theme: VisualTheme, reach: number, lite = false): WorldView {
  if (track.def.id === "ice") return buildIceWorld(store, root, track, reach, lite);
  if (track.def.id === "village" || track.def.id === "tutorial") {
    return { groundHeightAt: buildIndustrialTerrain(store, root, track, reach * 2.5, lite), update: () => undefined };
  }
  if (track.def.id === "forest") return buildOasisWorld(store, root, track, reach, lite);
  if (track.def.id === "mine") {
    return { groundHeightAt: buildMineTerrain(store, root, track, reach * 2.5, lite), update: () => undefined };
  }
  const groundTex = theme === "desert" ? sandCanvas() : theme === "sea" ? snowIceCanvas() : theme === "space" ? plateCanvas() : mossCanvas();
  groundTex.repeat.set(theme === "space" ? 18 : theme === "village" ? 32 : 24, theme === "space" ? 18 : theme === "village" ? 32 : 24);
  store.textures.push(groundTex);
  const width = reach * 2.5;
  const segs = lite ? 64 : 128;
  let minRoadY = 0;
  for (const sample of track.samples) {
    if (sample.y < minRoadY) minRoadY = sample.y;
  }
  const waterY = Math.min(-1.2, minRoadY - TERRAIN_CARVE_DEPTH - 0.85);
  const groundGeo = keepGeo(store, new THREE.PlaneGeometry(width, width, segs, segs));
  groundGeo.rotateX(-Math.PI / 2);
  const positions = groundGeo.attributes.position;
  const sampleGrid = gridFor(track.samples);
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    if (theme === "village") {
      // Smooth emerald meadow hills that follow elevated village hill roads while staying safely carved under road/pit surfaces.
      const half = track.def.roadHalfWidth;
      let nearest = Infinity;
      let roadY = 0;
      let wSum = 0;
      let ySum = 0;
      for (const frame of sampleGrid.nearby(x, z, 120)) {
        const dist = Math.hypot(frame.x - x, frame.z - z);
        if (dist < nearest) {
          nearest = dist;
          roadY = frame.y;
        }
        const w = 1 / Math.pow(Math.max(1.5, dist), 2.8);
        wSum += w;
        ySum += frame.y * w;
      }
      if (!Number.isFinite(nearest)) {
        for (const frame of track.samples) {
          const dist = Math.hypot(frame.x - x, frame.z - z);
          if (dist < nearest) {
            nearest = dist;
            roadY = frame.y;
          }
          const w = 1 / Math.pow(Math.max(1.5, dist), 2.6);
          wSum += w;
          ySum += frame.y * w;
        }
      }
      const smoothRoadY = wSum > 0 ? ySum / wSum : roadY;
      const hillWave = Math.sin(x * 0.018) * Math.cos(z * 0.016) * 2.1 +
        Math.sin((x - z) * 0.011) * 1.15;
      let y: number;
      if (nearest < half + 2.4) {
        y = roadY - TERRAIN_CARVE_DEPTH;
      } else if (nearest < half + 4.2) {
        const u = (nearest - (half + 2.4)) / 1.8;
        const s = u * u * (3 - 2 * u);
        y = (roadY - TERRAIN_CARVE_DEPTH) * (1 - s) + (smoothRoadY - 0.14) * s;
      } else if (nearest < half + 11.5) {
        const u = (nearest - (half + 4.2)) / 7.3;
        const s = u * u * (3 - 2 * u);
        y = (smoothRoadY - 0.14) * (1 - s) + (smoothRoadY + 0.12 + hillWave * 0.28) * s;
      } else {
        const u = Math.min(1, (nearest - (half + 11.5)) / 36);
        const swell = u * u * (3 - 2 * u) * 3.4;
        y = smoothRoadY * Math.max(0.2, 1 - u * 0.65) + swell + hillWave;
      }
      const hub = track.pitNetwork?.hub ?? track.pitHub;
      if (hub && Math.hypot(x - hub.center.x, z - hub.center.z) < hub.radius + 18) {
        y = Math.min(y, hub.groundY - TERRAIN_CARVE_DEPTH);
      }
      const pitY = pitSurfaceY(track, x, z);
      if (pitY !== null) y = Math.min(y, pitY - TERRAIN_CARVE_DEPTH);
      for (const lane of track.pitLanes) {
        for (const list of [lane.approachSamples, lane.entrySamples, lane.exitSamples]) {
          for (const sample of list) {
            if (Math.hypot(x - sample.x, z - sample.z) < half + 3.2) {
              y = Math.min(y, sample.y - TERRAIN_CARVE_DEPTH);
            }
          }
        }
      }
      positions.setY(i, y);
      continue;
    }
    const amp = theme === "desert" ? 1.8 : theme === "forest" ? 1.2 : 0.45;
    let y = (theme === "sea" ? waterY - 2.4 : -2.5) + Math.sin(x * 0.018) * Math.cos(z * 0.016) * amp;
    let nearest = Infinity;
    let roadY = 0;
    const cut = track.def.roadHalfWidth + 10;
    for (const frame of sampleGrid.nearby(x, z, cut + 26)) {
      const dist = Math.hypot(frame.x - x, frame.z - z);
      if (dist < nearest) {
        nearest = dist;
        roadY = frame.y;
      }
    }
    const hub = track.pitNetwork?.hub;
    if (hub && Math.hypot(x - hub.center.x, z - hub.center.z) < hub.radius + 16) y = Math.min(y, hub.groundY - TERRAIN_CARVE_DEPTH);
    const pitY = pitSurfaceY(track, x, z);
    if (pitY !== null) y = Math.min(y, pitY - TERRAIN_CARVE_DEPTH);
    if (track.shortcut) {
      for (const frame of track.shortcut.samples) {
        const dist = Math.hypot(frame.x - x, frame.z - z);
        if (dist < nearest) {
          nearest = dist;
          roadY = frame.y;
        }
      }
    }
    if (nearest < cut) y = Math.min(y, roadY - TERRAIN_CARVE_DEPTH);
    else if (nearest < cut + 18) {
      const blend = (nearest - cut) / 18;
      y = Math.min(y, roadY - TERRAIN_CARVE_DEPTH) * (1 - blend) + y * blend;
    }
    positions.setY(i, y);
  }
  positions.needsUpdate = true;
  groundGeo.computeVertexNormals();
  const cols = segs + 1;
  const halfW = width * 0.5;
  const cell = width / segs;
  const groundHeightAt = (x: number, z: number): number => {
    const gx = Math.max(0, Math.min(segs - 0.0001, (x + halfW) / cell));
    const gz = Math.max(0, Math.min(segs - 0.0001, (z + halfW) / cell));
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const iA = iz * cols + ix;
    const iB = iA + 1;
    const iC = iA + cols;
    const iD = iC + 1;
    const yA = positions.getY(iA);
    const yB = positions.getY(iB);
    const yC = positions.getY(iC);
    const yD = positions.getY(iD);
    if (fx + fz <= 1) {
      return yA + fx * (yB - yA) + fz * (yC - yA);
    }
    return yD + (1 - fx) * (yC - yD) + (1 - fz) * (yB - yD);
  };
  const ground = new THREE.Mesh(
    groundGeo,
    keepMat(store, new THREE.MeshStandardMaterial({
      map: groundTex,
      color: theme === "village" ? 0x7be058 : theme === "desert" ? 0xe8b96a : theme === "space" ? 0x6a4032 : 0xdff4ff,
      roughness: theme === "space" ? 0.9 : theme === "sea" ? 0.48 : 0.88,
      metalness: theme === "space" ? 0.04 : theme === "sea" ? 0.08 : 0.02,
      envMapIntensity: theme === "space" ? 0.8 : theme === "sea" ? 0.28 : 0.3,
      transparent: false,
      opacity: 1,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    })),
  );
  ground.receiveShadow = theme !== "sea";
  root.add(ground);
  const motions: ((time: number) => void)[] = [];
  if (theme === "sea") motions.push(addWater(store, root, width, waterY));
  addLandmarks(store, root, track, theme, reach, motions);
  return {
    groundHeightAt,
    update: (time) => motions.forEach((motion) => motion(time)),
  };
}

function sandCanvas(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const image = ctx.createImageData(256, 256);
    for (let y = 0; y < 256; y += 1) {
      for (let x = 0; x < 256; x += 1) {
        const ripple = Math.sin(x * 0.18 + Math.sin(y * 0.05) * 2);
        const grain = Math.sin(x * 0.07 + y * 0.11) * 10;
        const i = (y * 256 + x) * 4;
        image.data[i] = 214 + ripple * 22 + grain;
        image.data[i + 1] = 168 + ripple * 14 + grain * 0.6;
        image.data[i + 2] = 96 + ripple * 8;
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = textureAnisotropy();
  return texture;
}

function mossCanvas(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#5cae32";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#8ad142";
    for (let i = 0; i < 90; i += 1) ctx.fillRect(Math.random() * 128, Math.random() * 128, 7, 3);
    ctx.fillStyle = "#2e6b24";
    for (let i = 0; i < 36; i += 1) ctx.fillRect(Math.random() * 128, Math.random() * 128, 5, 4);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = textureAnisotropy();
  return texture;
}

function snowIceCanvas(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#cdeeff";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#eefaff";
    for (let i = 0; i < 80; i += 1) ctx.fillRect(Math.random() * 128, Math.random() * 128, 9, 4);
    ctx.fillStyle = "#8dd7ff";
    for (let i = 0; i < 42; i += 1) ctx.fillRect(Math.random() * 128, Math.random() * 128, 6, 3);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = textureAnisotropy();
  return texture;
}

function plateCanvas(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#1a2040";
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "#8fd0ff";
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 120, 120);
    ctx.strokeStyle = "#ff8ad4";
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(128, 64);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = textureAnisotropy();
  return texture;
}

function addWater(store: MeshStore, root: THREE.Object3D, width: number, waterY = -0.35): (time: number) => void {
  const uniforms = { uTime: { value: 0 } };
  const material = keepMat(store, new THREE.ShaderMaterial({
    uniforms,
    transparent: false,
    depthWrite: true,
    vertexShader: `
      uniform float uTime;
      varying float vSpark;
      varying vec3 vWorldPos;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = position;
        float wave = sin(p.x * 0.045 + uTime * 0.85) * cos(p.z * 0.042 - uTime * 0.65);
        p.y += wave * 0.22;
        vSpark = wave * 0.5 + 0.5;
        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying float vSpark;
      varying vec3 vWorldPos;
      #include <fog_pars_fragment>
      void main() {
        // Glassy mirror aurora reflection inspired by Image 2
        vec3 deep = vec3(0.04, 0.11, 0.28);
        vec3 cyanIce = vec3(0.20, 0.82, 0.98);
        vec3 magentaAurora = vec3(0.96, 0.24, 0.60);
        vec3 violetAurora = vec3(0.56, 0.28, 0.92);
        float ribA = sin(vWorldPos.x * 0.016 + sin(vWorldPos.z * 0.014 + uTime * 0.22) * 2.1 + uTime * 0.14);
        float ribB = cos(vWorldPos.z * 0.021 - sin(vWorldPos.x * 0.015 - uTime * 0.18) * 1.7 + uTime * 0.11);
        float band = pow(max(0.0, 1.0 - abs(ribA * 0.6 + ribB * 0.4)), 4.2);
        vec3 col = mix(deep, violetAurora, 0.22 + 0.25 * vSpark);
        col = mix(col, mix(magentaAurora, cyanIce, ribB * 0.5 + 0.5), band * 0.78);
        float glint = smoothstep(0.84, 0.99, vSpark);
        col += vec3(0.88, 0.96, 1.0) * glint * 0.55;
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
  }));
  const mesh = new THREE.Mesh(keepGeo(store, new THREE.PlaneGeometry(width * 0.94, width * 0.94, 18, 18)), material);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = waterY;
  root.add(mesh);
  return (time: number) => {
    uniforms.uTime.value = time;
  };
}

function addLandmarks(store: MeshStore, root: THREE.Object3D, track: TrackRuntime, theme: VisualTheme, reach: number, motions: ((time: number) => void)[]): void {
  if (theme === "desert") addDesertSet(store, root, track, reach);
  if (theme === "forest") addForestSet(store, root, track);
  if (theme === "sea") addSeaSet(store, root, track, reach);
  if (theme === "space" && track.def.id !== "mine") addSpaceSet(store, root, track, reach, motions);
}

function palmGeometry(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.25, 0.38, 4.2, 6);
  trunk.translate(0, 2.1, 0);
  const parts = [trunk];
  for (let i = 0; i < 6; i += 1) {
    const frond = new THREE.ConeGeometry(0.28, 2.2, 4);
    frond.translate(0, 1.1, 0);
    frond.rotateZ(1.15);
    frond.rotateY((i / 6) * Math.PI * 2);
    frond.translate(0, 4.2, 0);
    parts.push(frond);
  }
  return merged(parts);
}

function cactusGeometry(): THREE.BufferGeometry {
  const body = new THREE.CylinderGeometry(0.28, 0.32, 2.4, 6);
  body.translate(0, 1.2, 0);
  const arm = new THREE.CylinderGeometry(0.16, 0.18, 0.9, 5);
  arm.rotateZ(Math.PI / 2);
  arm.translate(0.55, 1.5, 0);
  return merged([body, arm]);
}

function canopyGeometry(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.22, 0.34, 2.4, 6);
  trunk.translate(0, 1.2, 0);
  const top = new THREE.SphereGeometry(1.45, 8, 6);
  top.translate(0, 3.05, 0);
  const side = new THREE.SphereGeometry(0.95, 7, 5);
  side.translate(0.85, 2.55, 0.15);
  const sideB = new THREE.SphereGeometry(0.82, 7, 5);
  sideB.translate(-0.7, 2.7, -0.2);
  return merged([trunk, top, side, sideB]);
}

function bushGeometry(): THREE.BufferGeometry {
  const a = new THREE.SphereGeometry(0.7, 7, 5);
  a.translate(0, 0.55, 0);
  const b = new THREE.SphereGeometry(0.48, 6, 5);
  b.translate(0.42, 0.42, 0.1);
  return merged([a, b]);
}

function rockGeometry(variant: number): THREE.BufferGeometry {
  const rock = new THREE.DodecahedronGeometry(0.85, 1);
  rock.scale(1.2, 0.7, 1);
  rock.translate(0, 0.4, 0);
  return carveOasisRock(rock, variant);
}

function addDesertSet(store: MeshStore, root: THREE.Object3D, track: TrackRuntime, reach: number, pondSite: OasisPond | null = null): void {
  const ground = (x: number, z: number): number => getOasisTerrainHeight(x, z) - 0.1;
  const palms: THREE.Matrix4[] = [];
  const cacti: THREE.Matrix4[] = [];
  const rocks: THREE.Matrix4[] = [];
  const bushes: THREE.Matrix4[] = [];
  const stride = Math.floor(track.length / 56);
  for (let i = 0; i < 56; i += 1) {
    const frame = frameAt(track, i * stride + 20);
    const seat = seatOutside(track, frame, i % 2 === 0 ? 1 : -1, 3 + (i % 5) * 2.4, 0);
    const radius = i % 4 === 0 ? 0.7 : i % 4 === 1 ? 1.1 : i % 4 === 2 ? 0.9 : 1.6;
    const resolved = desertResolveDecor(track, seat.x, seat.z, radius);
    if (!resolved || nearPitWorks(track, resolved.x, resolved.z, 7)) continue;
    if (pondSite && Math.hypot(resolved.x - pondSite.x, resolved.z - pondSite.z) < pondSite.surfaceRadius) continue;
    const yaw = Math.atan2(frame.tx, frame.tz);
    const y = ground(resolved.x, resolved.z);
    if (i % 4 === 0) cacti.push(place(resolved.x, y, resolved.z, yaw));
    else if (i % 4 === 1) rocks.push(place(resolved.x, y, resolved.z, yaw, 0.8 + (i % 3) * 0.2, 0.8, 0.9));
    else if (i % 4 === 2) bushes.push(place(resolved.x, y, resolved.z, yaw, 1, 0.9 + (i % 3) * 0.1, 1));
    else palms.push(place(resolved.x, y, resolved.z, yaw, 1, 1 + (i % 3) * 0.08, 1));
  }
  bake(store, root, palmGeometry(), new THREE.MeshStandardMaterial({ color: 0x2f9a4a, roughness: 0.6 }), palms);
  bake(store, root, cactusGeometry(), new THREE.MeshStandardMaterial({ color: 0x3f8f45, roughness: 0.55 }), cacti);
  bake(store, root, rockGeometry(1), createOasisRockMaterial(), rocks);
  bake(store, root, bushGeometry(), new THREE.MeshStandardMaterial({ color: 0x6aaa3a, roughness: 0.7 }), bushes);
  const nearPalms: THREE.Matrix4[] = [];
  const nearRocks: THREE.Matrix4[] = [];
  const nearBushes: THREE.Matrix4[] = [];
  const nearStride = Math.floor(track.length / 72);
  for (let i = 0; i < 72; i += 1) {
    const frame = frameAt(track, i * nearStride + 8);
    const seat = seatNearRoad(track, frame, i % 2 === 0 ? 1 : -1, (i % 3) * 1.4);
    if (!seat) continue;
    const radius = i % 3 === 0 ? 1.5 : i % 3 === 1 ? 1.0 : 0.85;
    const resolved = desertResolveDecor(track, seat.x, seat.z, radius);
    if (!resolved) continue;
    const yaw = Math.atan2(frame.tx, frame.tz);
    const y = ground(resolved.x, resolved.z);
    if (i % 3 === 0) nearPalms.push(place(resolved.x, y, resolved.z, yaw, 0.92, 0.95 + (i % 3) * 0.06, 0.92));
    else if (i % 3 === 1) nearRocks.push(place(resolved.x, y, resolved.z, yaw, 0.7 + (i % 2) * 0.25, 0.7, 0.8));
    else nearBushes.push(place(resolved.x, y, resolved.z, yaw));
  }
  bake(store, root, palmGeometry(), new THREE.MeshStandardMaterial({ color: 0x2f9a4a, roughness: 0.6 }), nearPalms);
  bake(store, root, rockGeometry(2), createOasisRockMaterial(), nearRocks);
  bake(store, root, bushGeometry(), new THREE.MeshStandardMaterial({ color: 0x7cb342, roughness: 0.7 }), nearBushes);
  const stone = new THREE.MeshStandardMaterial({ color: 0xe7c48a, roughness: 0.78 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffd56a, metalness: 0.65, roughness: 0.28, emissive: 0xffc14a, emissiveIntensity: 0.25 });
  for (const resolved of desertPyramidSeats(track, reach)) {
    const pyramid = new THREE.Group();
    const baseY = ground(resolved.x, resolved.z);
    for (let step = 0; step < 5; step += 1) {
      const block = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(16 - step * 2.6, 3, 16 - step * 2.6)), keepMat(store, step === 4 ? gold : stone));
      block.position.set(resolved.x, baseY + 1.5 + step * 3, resolved.z);
      pyramid.add(block);
    }
    root.add(pyramid);
  }
  if (pondSite) {
    const pond = new THREE.Mesh(
      keepGeo(store, new THREE.CircleGeometry(pondSite.surfaceRadius, 32)),
      keepMat(store, new THREE.MeshStandardMaterial({ color: 0x3ec0d8, roughness: 0.18, metalness: 0.2, envMapIntensity: 0.9 })),
    );
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(pondSite.x, pondSite.waterY, pondSite.z);
    pond.name = "oasis-pond";
    root.add(pond);
  }
  const tents: THREE.Matrix4[] = [];
  const marketSeat = desertMarketSeat(track, reach);
  if (marketSeat) {
    for (let i = 0; i < 6; i += 1) {
      const x = marketSeat.x + (i % 3) * 4;
      const z = marketSeat.z + Math.floor(i / 3) * 4;
      tents.push(place(x, ground(x, z) + 1.4, z, i, 1.6, 1.4, 1.6));
    }
  }
  bake(store, root, new THREE.ConeGeometry(1.4, 2, 4), new THREE.MeshStandardMaterial({ color: 0xff6b4a, roughness: 0.6 }), tents);
}

function addForestSet(store: MeshStore, root: THREE.Object3D, track: TrackRuntime): void {
  const trees: THREE.Matrix4[] = [];
  const bushes: THREE.Matrix4[] = [];
  const stride = Math.floor(track.length / 64);
  for (let i = 0; i < 64; i += 1) {
    const frame = frameAt(track, i * stride);
    const seat = seatOutside(track, frame, i % 2 === 0 ? 1 : -1, 2.4 + (i % 5) * 1.8, 0);
    if (nearPitWorks(track, seat.x, seat.z, 7)) continue;
    if (i % 3 === 0) bushes.push(place(seat.x, seat.y, seat.z, i, 1.05, 0.95, 1.05));
    else trees.push(place(seat.x, seat.y, seat.z, i, 1, 0.9 + (i % 4) * 0.12, 1));
  }
  bake(store, root, canopyGeometry(), new THREE.MeshStandardMaterial({ color: 0x3e8f3a, roughness: 0.62 }), trees);
  bake(store, root, bushGeometry(), new THREE.MeshStandardMaterial({ color: 0x6db84a, roughness: 0.68 }), bushes);
  const nearTrees: THREE.Matrix4[] = [];
  const nearBushes: THREE.Matrix4[] = [];
  const nearStride = Math.floor(track.length / 80);
  for (let i = 0; i < 80; i += 1) {
    const frame = frameAt(track, i * nearStride);
    const seat = seatNearRoad(track, frame, i % 2 === 0 ? 1 : -1, (i % 4) * 1.1);
    if (!seat) continue;
    if (i % 2 === 0) nearTrees.push(place(seat.x, seat.y, seat.z, i, 0.95, 0.92 + (i % 3) * 0.08, 0.95));
    else nearBushes.push(place(seat.x, seat.y, seat.z, i));
  }
  bake(store, root, canopyGeometry(), new THREE.MeshStandardMaterial({ color: 0x34843a, roughness: 0.62 }), nearTrees);
  bake(store, root, bushGeometry(), new THREE.MeshStandardMaterial({ color: 0x79c24e, roughness: 0.68 }), nearBushes);

  // Distant celestial fantasy spires silhouette inspired by Image 1
  const spireMat = keepMat(store, new THREE.MeshStandardMaterial({
    color: 0x2f365f,
    emissive: 0x4b5fc2,
    emissiveIntensity: 0.32,
    roughness: 0.65,
  }));
  for (const angle of [0.35, 1.15, 2.2, 3.8, 5.1]) {
    const far = seatDistant(track, Math.cos(angle) * 380, 0, Math.sin(angle) * 380);
    const castle = new THREE.Group();
    castle.position.set(far.x, far.y - 4, far.z);
    for (let k = -1; k <= 1; k += 1) {
      const h = k === 0 ? 52 : 34;
      const r = k === 0 ? 7.5 : 4.6;
      const spire = new THREE.Mesh(keepGeo(store, new THREE.ConeGeometry(r, h, 7)), spireMat);
      spire.position.set(k * 12, h * 0.5, (k % 2) * 5);
      castle.add(spire);
    }
    root.add(castle);
  }
}

function addSeaSet(store: MeshStore, root: THREE.Object3D, track: TrackRuntime, reach: number): void {
  const cyanSpires: THREE.Matrix4[] = [];
  const pinkCrystals: THREE.Matrix4[] = [];
  const stride = Math.floor(track.length / 44);
  for (let i = 0; i < 44; i += 1) {
    const frame = frameAt(track, i * stride + 24);
    const seat = seatOutside(track, frame, i % 2 === 0 ? -1 : 1, 5 + (i % 4) * 2.2, 0);
    if (nearPitWorks(track, seat.x, seat.z, track.def.id === "ice" ? track.def.roadHalfWidth + 6 : 8)) continue;
    if (track.def.id === "ice" && iceRoadBlocked(track, seat.x, seat.z)) continue;
    if (i % 3 === 0) pinkCrystals.push(place(seat.x, seat.y + 2.2, seat.z, i * 0.6, 1.3, 3.6 + (i % 3), 1.3));
    else cyanSpires.push(place(seat.x, seat.y + 3.0, seat.z, i * 0.5, 1.8, 5.4 + (i % 4) * 1.4, 1.8));
  }
  for (let v = 0; v < 2; v += 1) {
    tagIceSeat(bake(
      store,
      root,
      iceSpireGeometry(1.1, 1.6, { variant: 10 + v, scale: [1.8, 7, 1.8] }),
      createIceMaterial(),
      cyanSpires.filter((_, i) => i % 2 === v),
    ), 3.0);
  }
  tagIceSeat(bake(
    store,
    root,
    new THREE.OctahedronGeometry(1.0, 0),
    new THREE.MeshStandardMaterial({ color: 0xff8ad8, emissive: 0xff3b9a, emissiveIntensity: 0.85, roughness: 0.2, metalness: 0.2 }),
    pinkCrystals,
  ), 2.2);
  const frame = frameAt(track, track.length * 0.22);
  const foot = seatOutside(track, frame, 1, 11, 0);
  const tower = new THREE.Group();
  const shaft = new THREE.Mesh(
    keepGeo(store, new THREE.CylinderGeometry(1.15, 1.65, 16, 8)),
    keepMat(store, new THREE.MeshStandardMaterial({ color: 0xeaf8ff, emissive: 0x2b6cb0, emissiveIntensity: 0.25, roughness: 0.25 })),
  );
  shaft.position.set(foot.x, foot.y + 8, foot.z);
  const band = new THREE.Mesh(
    keepGeo(store, new THREE.CylinderGeometry(1.26, 1.26, 1.6, 8)),
    keepMat(store, new THREE.MeshStandardMaterial({ color: 0x5ce1e6, emissive: 0x00e5ff, emissiveIntensity: 1.1, roughness: 0.25 })),
  );
  band.position.set(foot.x, foot.y + 11, foot.z);
  const lamp = new THREE.Mesh(
    keepGeo(store, new THREE.OctahedronGeometry(1.1, 0)),
    keepMat(store, new THREE.MeshStandardMaterial({ color: 0xffa8e8, emissive: 0xff4da6, emissiveIntensity: 1.8, roughness: 0.18 })),
  );
  lamp.position.set(foot.x, foot.y + 17.2, foot.z);
  tower.add(shaft, band, lamp);
  root.add(tower);
  highBeam(store, root, track, 0.48, keepMat(store, new THREE.MeshStandardMaterial({
    color: 0x7af0ff,
    roughness: 0.22,
    emissive: 0x38d9ff,
    emissiveIntensity: 0.75,
  })), 12.5);
  // Distant monumental aurora glacier peaks on horizon (Image 2 mountain silhouette)
  const peakMat = keepMat(store, createIceMaterial());
  for (let p = 0; p < 8; p += 1) {
    const ang = (p / 8) * Math.PI * 2 + 0.2;
    const far = seatDistant(track, Math.cos(ang) * reach * 0.85, 0, Math.sin(ang) * reach * 0.85);
    const peakH = 68 + (p % 4) * 16;
    const peak = new THREE.Mesh(keepGeo(store, iceSpireGeometry(28 + (p % 3) * 8, peakH, { variant: 20 + p, strength: 1.15 }, 1.4)), peakMat);
    const groundY = iceSeatY(track, far.x, far.z, far.y);
    const baseY = Math.min(far.y + 22 - peakH * 0.5, groundY - 10);
    peak.position.set(far.x, baseY + peakH * 0.5, far.z);
    peak.userData.visualOnly = true;
    peak.rotation.y = ang;
    root.add(peak);
  }
}

function highBeam(store: MeshStore, root: THREE.Object3D, track: TrackRuntime, t: number, material: THREE.Material, height: number): void {
  const frame = frameAt(track, t * track.length);
  const left = seatOutside(track, frame, 1, 2, 0);
  const right = seatOutside(track, frame, -1, 2, 0);
  for (const foot of [left, right]) {
    const pillar = new THREE.Mesh(keepGeo(store, new THREE.CylinderGeometry(0.45, 0.6, height, 8)), material);
    pillar.position.set(foot.x, foot.y + height * 0.5, foot.z);
    root.add(pillar);
  }
  const beam = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(left.distanceTo(right), 0.8, 1.2)), material);
  beam.position.set((left.x + right.x) / 2, frame.y + height, (left.z + right.z) / 2);
  beam.rotation.y = Math.atan2(right.x - left.x, right.z - left.z);
  root.add(beam);
}

function addSpaceSet(store: MeshStore, root: THREE.Object3D, track: TrackRuntime, reach: number, motions: ((time: number) => void)[]): void {
  const crystals: THREE.Matrix4[] = [];
  const stride = Math.floor(track.length / 32);
  for (let i = 0; i < 32; i += 1) {
    const frame = frameAt(track, i * stride);
    const seat = seatOutside(track, frame, i % 2 === 0 ? 1 : -1, 4 + (i % 3), 0);
    crystals.push(place(seat.x, seat.y + 1.4, seat.z, i, 0.7, 1.4 + (i % 3) * 0.3, 0.7));
  }
  bake(store, root, new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({
    color: 0x9af6ff,
    emissive: 0x6ae0ff,
    emissiveIntensity: 0.8,
    roughness: 0.2,
    metalness: 0.35,
  }), crystals);
  const neon = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xff7ad9, emissive: 0xff7ad9, emissiveIntensity: 0.9, roughness: 0.25 }));
  highBeam(store, root, track, 0.33, neon, 13);
  const station = new THREE.Group();
  const far = seatDistant(track, reach * 0.55, 40, -reach * 0.25);
  station.position.copy(far);
  const metal = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xd5dbe3, metalness: 0.8, roughness: 0.28 }));
  for (let i = 0; i < 18; i += 1) {
    const angle = (i / 18) * Math.PI * 2;
    const pod = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(4, 1.2, 2.2)), metal);
    pod.position.set(Math.cos(angle) * 16, Math.sin(angle) * 16, 0);
    pod.rotation.z = angle;
    station.add(pod);
  }
  root.add(station);
  const rocks: THREE.Matrix4[] = [];
  for (let i = 0; i < 14; i += 1) {
    const angle = (i / 14) * Math.PI * 2;
    rocks.push(place(Math.cos(angle) * 26, Math.sin(angle) * 10, Math.sin(angle) * 6, angle, 1.4, 1.1, 1.6));
  }
  const belt = bake(store, station, new THREE.DodecahedronGeometry(1.2, 0), new THREE.MeshStandardMaterial({ color: 0x8a7a72, roughness: 0.7 }), rocks);
  void belt;
  motions.push((time) => {
    station.rotation.z = time * 0.12;
  });
}
