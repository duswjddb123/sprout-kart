import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { KART_METER_M, ROAD_SURFACE_LIFT, START_LINE_S } from "../../config/constants";
import { loadGltf, loadTexture, type LoadedModel } from "../assetLoader";
import { pitSurfaceY } from "../pitHub";
import type { MeshStore } from "../props";
import { gridFor } from "../sampleGrid";
import { decorOutsideWalls } from "../solidWalls";
import { frameAt, tInRange, type TrackRuntime } from "./trackData";

/**
 * Kenney City Kit (Industrial) pieces that actually exist in `public/assets/models/village/`.
 * Filenames are hyphenated Kenney originals and must stay 1:1 with the folder.
 */
export const VILLAGE_GLB_MANIFEST = {
  buildingA: "models/village/building-a.glb",
  buildingB: "models/village/building-b.glb",
  buildingC: "models/village/building-c.glb",
  buildingD: "models/village/building-d.glb",
  buildingE: "models/village/building-e.glb",
  buildingF: "models/village/building-f.glb",
  buildingG: "models/village/building-g.glb",
  buildingH: "models/village/building-h.glb",
  buildingI: "models/village/building-i.glb",
  buildingJ: "models/village/building-j.glb",
  buildingK: "models/village/building-k.glb",
  buildingL: "models/village/building-l.glb",
  buildingM: "models/village/building-m.glb",
  buildingN: "models/village/building-n.glb",
  buildingO: "models/village/building-o.glb",
  buildingP: "models/village/building-p.glb",
  buildingQ: "models/village/building-q.glb",
  buildingR: "models/village/building-r.glb",
  buildingS: "models/village/building-s.glb",
  buildingT: "models/village/building-t.glb",
  chimneyBasic: "models/village/chimney-basic.glb",
  chimneySmall: "models/village/chimney-small.glb",
  chimneyMedium: "models/village/chimney-medium.glb",
  chimneyLarge: "models/village/chimney-large.glb",
  tank: "models/village/detail-tank.glb",
  tankLarge: "models/village/detail-tank-large.glb",
  containerA: "models/village/shipping-container-a.glb",
  containerB: "models/village/shipping-container-b.glb",
  containerC: "models/village/shipping-container-c.glb",
  solarFlat: "models/village/solar-panel-flat.glb",
  solarLandscape: "models/village/solar-panel-landscape.glb",
  solarLandscapeGroup: "models/village/solar-panel-landscape-group.glb",
  solarPortrait: "models/village/solar-panel-portrait.glb",
  solarPortraitGroup: "models/village/solar-panel-portrait-group.glb",
  waterTower: "models/village/water-tower.glb",
  windmill: "models/village/windmill.glb",
  windmillLow: "models/village/windmill-low.glb",
} as const;

const VILLAGE_COLORMAP_PATH = "models/village/Textures/colormap.png";
const OUTER_FENCE_OFFSET_M = 0.62;
const MIN_FENCE_CLEAR_M = 2.55;
const ARCH_MIN_CLEARANCE_M = 10.8;
const BUILDING_KEYS = [
  "buildingA", "buildingB", "buildingC", "buildingD", "buildingE",
  "buildingF", "buildingG", "buildingH", "buildingI", "buildingJ",
  "buildingK", "buildingL", "buildingM", "buildingN", "buildingO",
  "buildingP", "buildingQ", "buildingR", "buildingS", "buildingT",
] as const;

type PieceKey = keyof typeof VILLAGE_GLB_MANIFEST;
type BuildingKey = (typeof BUILDING_KEYS)[number];

export interface VillagePlacementAudit {
  prefabs: Record<string, number>;
  minWallEdgeClearanceM: number;
  minArchClearanceM: number;
  floatingCount: number;
  buriedCount: number;
}

export interface VillageThemeView {
  object: THREE.Group;
  ready: Promise<VillagePlacementAudit | null>;
  update: (time: number) => void;
  dispose: () => void;
}

interface PieceSpec {
  geometry: THREE.BufferGeometry;
  size: THREE.Vector3;
  footprintRadius: number;
  halfX: number;
  halfZ: number;
}

interface OccupiedCircle {
  x: number;
  z: number;
  r: number;
}

function targetScale(nativeHeight: number, targetHeight: number): number {
  return targetHeight / Math.max(0.2, nativeHeight);
}

function extractScaledPiece(loaded: LoadedModel, scale: number): PieceSpec {
  const clone = loaded.scene.clone(true);
  clone.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const geom = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    if (!geom.getAttribute("normal")) geom.computeVertexNormals();
    geom.applyMatrix4(mesh.matrixWorld);
    geom.scale(scale, scale, scale);
    parts.push(geom);
  });
  const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
  if (parts.length > 1) {
    for (const part of parts) part.dispose();
  }
  if (!merged) throw new Error("industrial piece merge failed");
  merged.computeBoundingBox();
  const box = merged.boundingBox ?? new THREE.Box3();
  if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 1e-4) {
    merged.translate(0, -box.min.y, 0);
    merged.computeBoundingBox();
  }
  merged.computeBoundingSphere();
  const size = new THREE.Vector3();
  (merged.boundingBox ?? box).getSize(size);
  const fitted = merged.boundingBox ?? box;
  const halfX = Math.max(Math.abs(fitted.min.x), Math.abs(fitted.max.x));
  const halfZ = Math.max(Math.abs(fitted.min.z), Math.abs(fitted.max.z));
  return {
    geometry: merged,
    size,
    halfX,
    halfZ,
    footprintRadius: Math.hypot(halfX, halfZ),
  };
}

function extractPalette(models: Record<PieceKey, LoadedModel>): THREE.Texture | null {
  for (const loaded of Object.values(models)) {
    let found: THREE.Texture | null = null;
    loaded.scene.traverse((obj) => {
      if (found) return;
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const item of list) {
        const std = item as THREE.MeshStandardMaterial;
        if (std.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
          std.map.anisotropy = 4;
          std.map.needsUpdate = true;
          found = std.map;
          break;
        }
      }
    });
    if (found) return found;
  }
  return null;
}

function nearPitZone(track: TrackRuntime, x: number, z: number, pad: number): boolean {
  const hub = track.pitHub ?? track.pitNetwork?.hub;
  if (hub && Math.hypot(x - hub.center.x, z - hub.center.z) < hub.radius + pad + 8) return true;
  if (pitSurfaceY(track, x, z) !== null) return true;
  for (const lane of track.pitLanes) {
    for (const list of [lane.approachSamples, lane.entrySamples, lane.exitSamples]) {
      for (const sample of list) {
        if (Math.hypot(x - sample.x, z - sample.z) < track.def.roadHalfWidth + pad + 3.5) return true;
      }
    }
  }
  return false;
}

function nearPitT(track: TrackRuntime, t: number, padT = 0.055): boolean {
  return track.pits.some((pit) => tInRange(t, pit.t0 - padT, pit.t1 + padT));
}

function turnCrossAt(track: TrackRuntime, s: number): number {
  const a = frameAt(track, s - 12);
  const b = frameAt(track, s + 16);
  return a.tx * b.tz - a.tz * b.tx;
}

function minRoadEdgeClearance(
  track: TrackRuntime,
  sampleGrid: ReturnType<typeof gridFor>,
  x: number,
  z: number,
  footprintRadius: number,
): number {
  const fenceOuter = track.def.roadHalfWidth + OUTER_FENCE_OFFSET_M;
  let minDist = Infinity;
  for (const sample of sampleGrid.nearby(x, z, fenceOuter + footprintRadius + 46)) {
    const d = Math.hypot(x - sample.x, z - sample.z);
    if (d < minDist) minDist = d;
  }
  if (!Number.isFinite(minDist)) {
    for (const sample of track.samples) {
      const d = Math.hypot(x - sample.x, z - sample.z);
      if (d < minDist) minDist = d;
    }
  }
  return minDist - fenceOuter - footprintRadius;
}

function isSpotFree(occupied: OccupiedCircle[], x: number, z: number, r: number, pad = 1.05): boolean {
  for (const item of occupied) {
    if (Math.hypot(x - item.x, z - item.z) < item.r + r + pad) return false;
  }
  return true;
}

function sampleFootprintGround(
  groundHeightAt: (x: number, z: number) => number,
  x: number,
  z: number,
  yaw: number,
  halfX: number,
  halfZ: number,
): { minY: number; maxY: number; centerY: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const centerY = groundHeightAt(x, z);
  let minY = centerY;
  let maxY = centerY;
  const rx = halfX * 0.82;
  const rz = halfZ * 0.82;
  for (const [lx, lz] of [
    [-rx, -rz],
    [rx, -rz],
    [-rx, rz],
    [rx, rz],
  ] as const) {
    const wx = x + lx * c + lz * s;
    const wz = z - lx * s + lz * c;
    const gy = groundHeightAt(wx, wz);
    if (gy < minY) minY = gy;
    if (gy > maxY) maxY = gy;
  }
  return { minY, maxY, centerY };
}

async function loadVillagePiece(path: string): Promise<LoadedModel> {
  const first = await loadGltf(path);
  if (!first.fromFallback) return first;
  return loadGltf(path);
}

export function buildVillageTheme(
  _store: MeshStore,
  root: THREE.Group,
  track: TrackRuntime,
  groundHeightAt: (x: number, z: number) => number,
  lite = false,
): VillageThemeView {
  const group = new THREE.Group();
  group.name = "village-industrial-theme";
  root.add(group);

  const alive = { current: true };
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const dummy = new THREE.Object3D();

  const bakeInstances = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    matrices: THREE.Matrix4[],
    name: string,
  ): THREE.InstancedMesh | null => {
    if (!ownedGeos.includes(geometry)) ownedGeos.push(geometry);
    if (matrices.length === 0) return null;
    const inst = new THREE.InstancedMesh(geometry, material, matrices.length);
    inst.name = name;
    matrices.forEach((matrix, index) => inst.setMatrixAt(index, matrix));
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = false;
    inst.receiveShadow = false;
    inst.userData.visualOnly = true;
    inst.computeBoundingSphere();
    inst.computeBoundingBox();
    group.add(inst);
    return inst;
  };

  const stampMatrix = (x: number, y: number, z: number, yaw: number, sx = 1, sy = 1, sz = 1): THREE.Matrix4 => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    return dummy.matrix.clone();
  };

  const ready = (async (): Promise<VillagePlacementAudit | null> => {
    try {
      const entries = await Promise.all(
        (Object.keys(VILLAGE_GLB_MANIFEST) as PieceKey[]).map(async (key) => {
          const loaded = await loadVillagePiece(VILLAGE_GLB_MANIFEST[key]);
          return [key, loaded] as const;
        }),
      );
      if (!alive.current) return null;

      const loadedMap = Object.fromEntries(entries) as Record<PieceKey, LoadedModel>;
      const failed = (Object.keys(loadedMap) as PieceKey[]).filter((key) => loadedMap[key].fromFallback);
      if (failed.length > 0) {
        console.info(`[village-theme] missing ${failed.map((key) => VILLAGE_GLB_MANIFEST[key]).join(",")}`);
        return null;
      }

      const paletteFromGltf = extractPalette(loadedMap);
      const paletteTex = paletteFromGltf ?? (await loadTexture(VILLAGE_COLORMAP_PATH, false));
      paletteTex.colorSpace = THREE.SRGBColorSpace;
      paletteTex.magFilter = THREE.NearestFilter;
      paletteTex.minFilter = THREE.NearestFilter;
      paletteTex.needsUpdate = true;

      const sharedMat = new THREE.MeshStandardMaterial({
        map: paletteTex,
        roughness: 0.62,
        metalness: 0.08,
        envMapIntensity: 0.38,
      });
      ownedMats.push(sharedMat);

      const nativeHeight = (key: PieceKey): number => {
        const box = new THREE.Box3().setFromObject(loadedMap[key].scene);
        return Math.max(0.2, box.max.y - box.min.y);
      };

      const pieces = {} as Record<PieceKey, PieceSpec>;
      for (const key of Object.keys(VILLAGE_GLB_MANIFEST) as PieceKey[]) {
        let height = 10.4;
        if (key.startsWith("building")) height = 8.2 + ((key.charCodeAt(key.length - 1) % 6) * 1.2);
        else if (key === "waterTower") height = 15.2;
        else if (key.startsWith("chimney")) height = key === "chimneyLarge" || key === "chimneyMedium" ? 13.2 : 9.6;
        else if (key.startsWith("tank")) height = key === "tankLarge" ? 7.8 : 5.6;
        else if (key.startsWith("container")) height = 4.6;
        else if (key.startsWith("solar")) height = 2.8;
        else if (key.startsWith("windmill")) height = 12.4;
        pieces[key] = extractScaledPiece(loadedMap[key], targetScale(nativeHeight(key), height));
        ownedGeos.push(pieces[key].geometry);
      }

      const sampleGrid = gridFor(track.samples);
      const occupied: OccupiedCircle[] = [];
      const half = track.def.roadHalfWidth;
      const matrices = Object.fromEntries(
        (Object.keys(VILLAGE_GLB_MANIFEST) as PieceKey[]).map((key) => [key, [] as THREE.Matrix4[]]),
      ) as Record<PieceKey, THREE.Matrix4[]>;
      const shadowMatrices: THREE.Matrix4[] = [];
      const gatePillarMatrices: THREE.Matrix4[] = [];
      const gateSpanMatrices: THREE.Matrix4[] = [];

      let minWallEdgeClearanceM = Infinity;
      let minArchClearanceM = Infinity;
      let floatingCount = 0;
      let buriedCount = 0;

      const recordGroundAudit = (placedY: number, centerGroundY: number, minCornerY: number): void => {
        if (placedY - minCornerY > 0.08) floatingCount += 1;
        if (centerGroundY - placedY > 1.35) buriedCount += 1;
      };

      const pushShadow = (x: number, y: number, z: number, radius: number): void => {
        shadowMatrices.push(stampMatrix(x, y + 0.04, z, 0, radius * 1.15, 1, radius * 1.15));
      };

      const tryPlace = (
        s: number,
        side: 1 | -1,
        lateral: number,
        piece: PieceSpec,
        yawOffset = 0,
        maxSlope = 1.15,
      ): { x: number; y: number; z: number; yaw: number } | null => {
        const frame = frameAt(track, s);
        const t = frame.s / track.length;
        if (nearPitT(track, t, 0.05)) return null;
        const safeLat = Math.max(lateral, half + MIN_FENCE_CLEAR_M + piece.footprintRadius + 0.35);
        if (safeLat > half + 22.6) return null;
        const cross = turnCrossAt(track, s);
        const insideSign = cross > 0 ? -1 : 1;
        if (Math.abs(cross) > 0.11 && side === insideSign && safeLat < half + 14.5) return null;
        const x = frame.x + frame.nx * side * safeLat;
        const z = frame.z + frame.nz * side * safeLat;
        if (nearPitZone(track, x, z, piece.footprintRadius + 4.2)) return null;
        if (!decorOutsideWalls(track, x, z, frame.y)) return null;
        const edgeClear = minRoadEdgeClearance(track, sampleGrid, x, z, piece.footprintRadius);
        if (edgeClear < MIN_FENCE_CLEAR_M) return null;
        if (!isSpotFree(occupied, x, z, piece.footprintRadius, 0.85)) return null;
        const roadYaw = Math.atan2(frame.tx, frame.tz);
        const yaw = roadYaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2) + yawOffset;
        const ground = sampleFootprintGround(groundHeightAt, x, z, yaw, piece.halfX, piece.halfZ);
        if (ground.maxY - ground.minY > maxSlope) return null;
        const y = ground.minY - 0.02;
        minWallEdgeClearanceM = Math.min(minWallEdgeClearanceM, edgeClear);
        recordGroundAudit(y, ground.centerY, ground.minY);
        occupied.push({ x, z, r: piece.footprintRadius });
        pushShadow(x, y, z, Math.max(piece.halfX, piece.halfZ));
        return { x, y, z, yaw };
      };

      const startFrame = frameAt(track, START_LINE_S);
      for (const side of [-1, 1] as const) {
        occupied.push({
          x: startFrame.x + startFrame.nx * side * (half + 8),
          z: startFrame.z + startFrame.nz * side * (half + 8),
          r: 7.2,
        });
      }

      const placeKey = (key: PieceKey, s: number, side: 1 | -1, lateral: number, yawOffset = 0, stack = 1): boolean => {
        const placed = tryPlace(s, side, lateral, pieces[key], yawOffset);
        if (!placed) return false;
        matrices[key].push(stampMatrix(placed.x, placed.y, placed.z, placed.yaw));
        for (let level = 1; level < stack; level += 1) {
          matrices[key].push(stampMatrix(placed.x, placed.y + pieces[key].size.y * level, placed.z, placed.yaw));
        }
        return true;
      };

      // Start / finish factory row: large plants, orange tanks, chimneys.
      for (const side of [1, -1] as const) {
        placeKey(side > 0 ? "buildingF" : "buildingL", 18, side, half + 12.8);
        placeKey(side > 0 ? "buildingB" : "buildingA", 36, side, half + 13.4);
        placeKey("tankLarge", 26, side, half + 9.6);
        placeKey(side > 0 ? "chimneyLarge" : "chimneyMedium", 44, side, half + 10.4);
        placeKey(side > 0 ? "buildingN" : "buildingE", track.length - 28, side, half + 13.2);
        placeKey("tank", track.length - 18, side, half + 9.8);
      }

      // Overhead industrial gates: pillars stay outside the lane, span clearance >= 10.8m.
      const pillar = pieces.chimneyLarge;
      const span = pieces.containerB;
      for (const frac of [0.045, 0.31, 0.63, 0.91]) {
        const s = frac * track.length;
        const frame = frameAt(track, s);
        const t = frame.s / track.length;
        if (nearPitT(track, t, 0.06)) continue;
        const lat = half + MIN_FENCE_CLEAR_M + pillar.footprintRadius + 0.55;
        const lx = frame.x + frame.nx * lat;
        const lz = frame.z + frame.nz * lat;
        const rx = frame.x - frame.nx * lat;
        const rz = frame.z - frame.nz * lat;
        if (nearPitZone(track, lx, lz, 6) || nearPitZone(track, rx, rz, 6)) continue;
        const clearL = minRoadEdgeClearance(track, sampleGrid, lx, lz, pillar.footprintRadius);
        const clearR = minRoadEdgeClearance(track, sampleGrid, rx, rz, pillar.footprintRadius);
        if (clearL < MIN_FENCE_CLEAR_M || clearR < MIN_FENCE_CLEAR_M) continue;
        const yaw = Math.atan2(frame.tx, frame.tz);
        const yL = groundHeightAt(lx, lz) - 0.02;
        const yR = groundHeightAt(rx, rz) - 0.02;
        const roadSurfaceY = frame.y + ROAD_SURFACE_LIFT;
        const spanBottomY = roadSurfaceY + ARCH_MIN_CLEARANCE_M;
        const neededTop = spanBottomY + span.size.y + 0.35;
        const syL = Math.max(1, (neededTop - yL) / Math.max(1, pillar.size.y));
        const syR = Math.max(1, (neededTop - yR) / Math.max(1, pillar.size.y));
        gatePillarMatrices.push(stampMatrix(lx, yL, lz, yaw, 1, syL, 1));
        gatePillarMatrices.push(stampMatrix(rx, yR, rz, yaw, 1, syR, 1));
        const spanYaw = Math.atan2(frame.nx, frame.nz);
        const spanScaleZ = (lat * 2 + 1.6) / Math.max(0.4, span.size.z);
        gateSpanMatrices.push(stampMatrix(frame.x, spanBottomY, frame.z, spanYaw, 1.12, 1, spanScaleZ));
        pushShadow(lx, yL, lz, pillar.footprintRadius);
        pushShadow(rx, yR, rz, pillar.footprintRadius);
        occupied.push({ x: lx, z: lz, r: pillar.footprintRadius + 0.8 });
        occupied.push({ x: rx, z: rz, r: pillar.footprintRadius + 0.8 });
        minArchClearanceM = Math.min(minArchClearanceM, spanBottomY - roadSurfaceY);
        minWallEdgeClearanceM = Math.min(minWallEdgeClearanceM, clearL, clearR);
      }

      // Corner landmarks: water towers, container yards, warehouses, solar pads.
      const landmarkSpots: [number, 1 | -1, PieceKey, number][] = [
        [0.18, 1, "waterTower", half + 16.8],
        [0.27, -1, "containerA", half + 12.4],
        [0.27, -1, "containerC", half + 16.2],
        [0.39, 1, "buildingR", half + 13.6],
        [0.41, 1, "solarLandscapeGroup", half + 10.8],
        [0.52, -1, "waterTower", half + 17.4],
        [0.58, 1, "containerB", half + 12.6],
        [0.59, 1, "containerA", half + 16.4],
        [0.71, -1, "buildingQ", half + 13.8],
        [0.73, -1, "solarPortraitGroup", half + 10.6],
        [0.84, 1, "windmill", half + 18.2],
        [0.86, -1, "windmillLow", half + 17.6],
      ];
      for (const [frac, side, key, lat] of landmarkSpots) {
        const stack = key.startsWith("container") ? 3 : 1;
        for (const nudge of [0, 10, -10, 18]) {
          if (placeKey(key, frac * track.length + nudge, side, lat, 0, stack)) break;
        }
      }

      // Dense 2-3 lot industrial blocks on both shoulders.
      const blockStep = lite ? 28 : 17.5;
      let blockIdx = 0;
      for (let s = 52; s < track.length - 48; s += blockStep) {
        for (const side of [1, -1] as const) {
          const keyA = BUILDING_KEYS[blockIdx % BUILDING_KEYS.length] as BuildingKey;
          const keyB = BUILDING_KEYS[(blockIdx + 7) % BUILDING_KEYS.length] as BuildingKey;
          const keyC = BUILDING_KEYS[(blockIdx + 13) % BUILDING_KEYS.length] as BuildingKey;
          placeKey(keyA, s, side, half + 12.2 + (blockIdx % 3) * 0.7);
          placeKey(keyB, s + 7.4, side, half + 13.1);
          if (!lite || blockIdx % 2 === 0) placeKey(keyC, s + 3.6, side, half + 18.6);
          if (blockIdx % 3 === 0) placeKey(blockIdx % 2 === 0 ? "chimneySmall" : "chimneyBasic", s + 5.2, side, half + 10.2);
          if (blockIdx % 4 === 1) placeKey(blockIdx % 2 === 0 ? "solarFlat" : "solarLandscape", s + 9.2, side, half + 10.6);
          if (blockIdx % 5 === 2) placeKey("tank", s + 11.4, side, half + 10.4);
          blockIdx += 1;
        }
      }

      // Outer skyline row so corners never open onto an empty horizon.
      const skyStep = lite ? 34 : 22;
      let skyIdx = 0;
      for (let s = 30; s < track.length - 30; s += skyStep) {
        for (const side of [1, -1] as const) {
          const tall = skyIdx % 2 === 0 ? "buildingF" : "buildingL";
          placeKey(tall, s, side, half + 20.4 + (skyIdx % 3) * 0.6);
          if (skyIdx % 2 === 0) placeKey(skyIdx % 4 === 0 ? "chimneyLarge" : "chimneyMedium", s + 8, side, half + 19.6);
          skyIdx += 1;
        }
      }

      // Pit garage warehouses beside the fork, leaving the divider and entry readable.
      for (const pit of track.pits) {
        const midT = (pit.t0 + pit.t1) * 0.5;
        const s = midT * track.length;
        placeKey("buildingH", s - 16, 1, half + 15.6);
        placeKey("buildingI", s + 16, -1, half + 15.8);
        placeKey("buildingK", s, 1, half + 19.4);
        placeKey("containerC", s + 8, -1, half + 12.2);
      }

      const shadowGeo = new THREE.CircleGeometry(1, 18);
      shadowGeo.rotateX(-Math.PI / 2);
      const shadowCanvas = document.createElement("canvas");
      shadowCanvas.width = 64;
      shadowCanvas.height = 64;
      const shadowCtx = shadowCanvas.getContext("2d");
      if (shadowCtx) {
        const gradient = shadowCtx.createRadialGradient(32, 32, 4, 32, 32, 31);
        gradient.addColorStop(0, "rgba(28, 34, 46, 0.62)");
        gradient.addColorStop(0.55, "rgba(28, 34, 46, 0.28)");
        gradient.addColorStop(1, "rgba(28, 34, 46, 0)");
        shadowCtx.fillStyle = gradient;
        shadowCtx.fillRect(0, 0, 64, 64);
      }
      const shadowTex = new THREE.CanvasTexture(shadowCanvas);
      shadowTex.colorSpace = THREE.SRGBColorSpace;
      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        color: 0x2b3140,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      });
      ownedMats.push(shadowMat);
      bakeInstances(shadowGeo, shadowMat, shadowMatrices, "village-contact-shadows");

      for (const key of Object.keys(VILLAGE_GLB_MANIFEST) as PieceKey[]) {
        bakeInstances(pieces[key].geometry, sharedMat, matrices[key], `village-${VILLAGE_GLB_MANIFEST[key]}`);
      }
      bakeInstances(pillar.geometry.clone(), sharedMat, gatePillarMatrices, "village-overhead-gate-pillars");
      bakeInstances(span.geometry.clone(), sharedMat, gateSpanMatrices, "village-overhead-gate-spans");

      const placedCount = (Object.keys(matrices) as PieceKey[]).reduce((sum, key) => sum + matrices[key].length, 0);
      const audit: VillagePlacementAudit = {
        prefabs: {
          industrialPieces: placedCount,
          overheadGates: gateSpanMatrices.length,
          contactShadows: shadowMatrices.length,
          waterTowers: matrices.waterTower.length,
          containerYards: matrices.containerA.length + matrices.containerB.length + matrices.containerC.length,
          kartMeterM: KART_METER_M,
        },
        minWallEdgeClearanceM: Number(minWallEdgeClearanceM.toFixed(2)),
        minArchClearanceM: Number((Number.isFinite(minArchClearanceM) ? minArchClearanceM : ARCH_MIN_CLEARANCE_M).toFixed(2)),
        floatingCount,
        buriedCount,
      };
      console.info(`[village-theme] ${JSON.stringify(audit)}`);
      return audit;
    } catch (error) {
      console.info(`[village-theme] assemble failed ${error instanceof Error ? error.message : "unknown"}`);
      return null;
    }
  })();

  return {
    object: group,
    ready,
    update: () => undefined,
    dispose: () => {
      alive.current = false;
      group.removeFromParent();
      group.traverse((obj) => {
        const inst = obj as THREE.InstancedMesh;
        if (inst.isInstancedMesh) inst.dispose();
      });
      for (const geometry of ownedGeos) geometry.dispose();
      for (const material of ownedMats) {
        const mapped = material as THREE.MeshBasicMaterial;
        if (mapped.map && mapped.transparent) mapped.map.dispose();
        material.dispose();
      }
      ownedGeos.length = 0;
      ownedMats.length = 0;
      group.clear();
    },
  };
}
