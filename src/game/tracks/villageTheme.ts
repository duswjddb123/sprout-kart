import { textureAnisotropy } from "../thermal";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { KART_METER_M, ROAD_SURFACE_LIFT, START_LINE_S } from "../../config/constants";
import { loadGltf, loadTexture, type LoadedModel } from "../assetLoader";
import { insidePitApproach, nearPitLaneT, pitSurfaceY } from "../pitHub";
import type { MeshStore } from "../props";
import { gridFor } from "../sampleGrid";
import { decorOutsideWalls } from "../solidWalls";
import { getIndustrialTerrainHeight, hasIndustrialTerrain } from "./industrialTerrain";
import { frameAt, tInRange, type TrackRuntime } from "./trackData";
import { buildCityPieces, CITY_BUILDING_KEYS, type CityPiece, type CityPieceKey } from "./villageCityscape";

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
const CITY_DRAW_CALL_BUDGET = 15;

type PieceKey = keyof typeof VILLAGE_GLB_MANIFEST;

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

interface PlacedKenney {
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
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
          std.map.anisotropy = textureAnisotropy();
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
  if (insidePitApproach(track, x, z, pad + 3.5)) return true;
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
  return track.pits.some((pit) => tInRange(t, pit.t0 - padT, pit.t1 + padT)) || nearPitLaneT(track, t, padT);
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

function distPointToObb(px: number, pz: number, x: number, z: number, yaw: number, halfX: number, halfZ: number): number {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const dx = px - x;
  const dz = pz - z;
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const qx = Math.max(-halfX, Math.min(halfX, lx));
  const qz = Math.max(-halfZ, Math.min(halfZ, lz));
  return Math.hypot(lx - qx, lz - qz);
}

function orientedRoadClearance(
  track: TrackRuntime,
  sampleGrid: ReturnType<typeof gridFor>,
  x: number,
  z: number,
  yaw: number,
  halfX: number,
  halfZ: number,
): number {
  const fenceOuter = track.def.roadHalfWidth + OUTER_FENCE_OFFSET_M;
  const reach = fenceOuter + Math.hypot(halfX, halfZ) + 18;
  let minDist = Infinity;
  const nearby = sampleGrid.nearby(x, z, reach);
  const samples = nearby.length > 0 ? nearby : track.samples;
  for (const sample of samples) {
    minDist = Math.min(minDist, distPointToObb(sample.x, sample.z, x, z, yaw, halfX, halfZ));
  }
  return minDist - fenceOuter;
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

function insideTrack(track: TrackRuntime, x: number, z: number): boolean {
  let inside = false;
  const samples = track.samples;
  for (let i = 0, j = samples.length - 1; i < samples.length; j = i, i += 1) {
    const zi = samples[i].z;
    const zj = samples[j].z;
    if ((zi > z) === (zj > z)) continue;
    const xi = samples[i].x;
    const xj = samples[j].x;
    const atX = ((xj - xi) * (z - zi)) / ((zj - zi) || 1e-6) + xi;
    if (x < atX) inside = !inside;
  }
  return inside;
}

function cityTint(index: number): THREE.Color {
  const tone = 0.84 + ((index * 17) % 9) * 0.035;
  const warm = index % 3 === 0 ? 1.05 : index % 3 === 1 ? 0.96 : 1;
  const cool = index % 4 === 0 ? 1.06 : 1;
  return new THREE.Color(tone * warm, tone, tone * cool);
}

async function loadVillagePiece(path: string): Promise<LoadedModel> {
  const first = await loadGltf(path);
  if (!first.fromFallback) return first;
  return loadGltf(path);
}

function ensureMergeAttrs(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const geom = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!geom.getAttribute("normal")) geom.computeVertexNormals();
  const count = geom.getAttribute("position").count;
  if (!geom.getAttribute("uv")) geom.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  if (geom.getAttribute("tangent")) geom.deleteAttribute("tangent");
  if (geom.getAttribute("color")) geom.deleteAttribute("color");
  return geom;
}

export function buildVillageTheme(
  _store: MeshStore,
  root: THREE.Group,
  track: TrackRuntime,
  fallbackHeightAt: (x: number, z: number) => number,
  lite = false,
): VillageThemeView {
  const groundHeightAt = hasIndustrialTerrain() ? getIndustrialTerrainHeight : fallbackHeightAt;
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
    colors?: THREE.Color[],
  ): THREE.InstancedMesh | null => {
    if (!ownedGeos.includes(geometry)) ownedGeos.push(geometry);
    if (matrices.length === 0) return null;
    const inst = new THREE.InstancedMesh(geometry, material, matrices.length);
    inst.name = name;
    matrices.forEach((matrix, index) => inst.setMatrixAt(index, matrix));
    if (colors) {
      colors.forEach((color, index) => inst.setColorAt(index, color));
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }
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
      const cityPieces = buildCityPieces();
      for (const key of Object.keys(cityPieces) as CityPieceKey[]) ownedGeos.push(cityPieces[key].geometry);

      const cityMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.64,
        metalness: 0.08,
        envMapIntensity: 0.36,
      });
      ownedMats.push(cityMat);

      const sampleGrid = gridFor(track.samples);
      const occupied: OccupiedCircle[] = [];
      const half = track.def.roadHalfWidth;
      const cityMatrices = Object.fromEntries(
        (Object.keys(cityPieces) as CityPieceKey[]).map((key) => [key, [] as THREE.Matrix4[]]),
      ) as Record<CityPieceKey, THREE.Matrix4[]>;
      const cityColors = Object.fromEntries(
        (Object.keys(cityPieces) as CityPieceKey[]).map((key) => [key, [] as THREE.Color[]]),
      ) as Record<CityPieceKey, THREE.Color[]>;
      const shadowMatrices: THREE.Matrix4[] = [];
      const kenneyPlaced: PlacedKenney[] = [];

      let minWallEdgeClearanceM = Infinity;
      let minArchClearanceM = Infinity;
      let floatingCount = 0;
      let buriedCount = 0;
      let cityBuildings = 0;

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
        piece: PieceSpec | CityPiece,
        pad = 0.32,
        maxSlope = 1.15,
        maxLat = half + 54,
      ): { x: number; y: number; z: number; yaw: number } | null => {
        const frame = frameAt(track, s);
        const t = frame.s / track.length;
        if (nearPitT(track, t, 0.05)) return null;
        const towardRoad = Math.max(piece.halfZ, 1.1);
        const safeLat = Math.max(lateral, half + OUTER_FENCE_OFFSET_M + MIN_FENCE_CLEAR_M + towardRoad + 0.2);
        if (safeLat > maxLat) return null;
        const x = frame.x + frame.nx * side * safeLat;
        const z = frame.z + frame.nz * side * safeLat;
        if (nearPitZone(track, x, z, piece.footprintRadius + 4.2)) return null;
        if (!decorOutsideWalls(track, x, z, frame.y)) return null;
        const yaw = Math.atan2(-frame.nx * side, -frame.nz * side);
        const edgeClear = orientedRoadClearance(track, sampleGrid, x, z, yaw, piece.halfX, piece.halfZ);
        if (edgeClear < MIN_FENCE_CLEAR_M) return null;
        if (!isSpotFree(occupied, x, z, piece.footprintRadius, pad)) return null;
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

      const placeCity = (
        key: CityPieceKey,
        s: number,
        side: 1 | -1,
        lateral: number,
        pad = 0.28,
      ): boolean => {
        const placed = tryPlace(s, side, lateral, cityPieces[key], pad);
        if (!placed) return false;
        cityMatrices[key].push(stampMatrix(placed.x, placed.y, placed.z, placed.yaw));
        cityColors[key].push(cityTint(cityMatrices[key].length + s));
        if (CITY_BUILDING_KEYS.includes(key) || key === "lowblock") cityBuildings += 1;
        return true;
      };

      const row1Step = lite ? 10.2 : 8.4;
      const row2Step = lite ? 12.4 : 10.2;
      const row3Step = lite ? 15.2 : 12.6;
      let rowIdx = 0;
      for (let s = 16; s < track.length - 16; s += row1Step) {
        for (const side of [1, -1] as const) {
          const key = CITY_BUILDING_KEYS[rowIdx % CITY_BUILDING_KEYS.length];
          const piece = cityPieces[key];
          placeCity(key, s, side, half + OUTER_FENCE_OFFSET_M + MIN_FENCE_CLEAR_M + piece.halfZ + 0.2, 0.22);
          if (rowIdx % 2 === 0) {
            placeCity("lamp", s + 3.4, side, half + 4.6, 0.4);
          }
          rowIdx += 1;
        }
      }

      let midIdx = 0;
      for (let s = 22; s < track.length - 22; s += row2Step) {
        for (const side of [1, -1] as const) {
          const key = CITY_BUILDING_KEYS[(midIdx + 2) % CITY_BUILDING_KEYS.length];
          const piece = cityPieces[key];
          placeCity(key, s + 4.1, side, half + 22.4 + piece.halfZ * 0.2, 0.34);
          midIdx += 1;
        }
      }

      let highIdx = 0;
      for (let s = 28; s < track.length - 28; s += row3Step) {
        for (const side of [1, -1] as const) {
          const tall: CityPieceKey[] = ["office", "clock", "dome", "spire"];
          const key = tall[highIdx % tall.length];
          placeCity(key, s + 6.4, side, half + 34.6 + (highIdx % 3) * 0.8, 0.4);
          highIdx += 1;
        }
      }

      const infieldStep = lite ? 16 : 12;
      let innerIdx = 0;
      for (const band of [40, 50, 60, 72]) {
        for (let s = 28; s < track.length - 28; s += infieldStep) {
          const frame = frameAt(track, s);
          for (const side of [1, -1] as const) {
            const probeLat = half + band;
            const px = frame.x + frame.nx * side * probeLat;
            const pz = frame.z + frame.nz * side * probeLat;
            if (!insideTrack(track, px, pz)) continue;
            if (innerIdx % 4 === 0) placeCity("park", s, side, probeLat, 0.65);
            else if (innerIdx % 4 === 1) placeCity("lowblock", s + 1.6, side, probeLat, 0.4);
            else placeCity("tree", s + 2.2, side, probeLat - 1.4, 0.5);
            if (innerIdx % 2 === 0) placeCity("lamp", s + 4.4, side, probeLat - 3.2, 0.45);
            if (innerIdx % 5 === 0) placeCity("tree", s + 6.1, side, probeLat + 3.4, 0.5);
            innerIdx += 1;
          }
        }
      }

      let kenneyMat: THREE.MeshStandardMaterial | null = null;
      let pieces: Record<PieceKey, PieceSpec> | null = null;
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
      } else {
        const paletteFromGltf = extractPalette(loadedMap);
        const paletteTex = paletteFromGltf ?? (await loadTexture(VILLAGE_COLORMAP_PATH, false));
        paletteTex.colorSpace = THREE.SRGBColorSpace;
        paletteTex.magFilter = THREE.NearestFilter;
        paletteTex.minFilter = THREE.NearestFilter;
        paletteTex.needsUpdate = true;
        kenneyMat = new THREE.MeshStandardMaterial({
          map: paletteTex,
          roughness: 0.62,
          metalness: 0.08,
          envMapIntensity: 0.38,
        });
        ownedMats.push(kenneyMat);

        const nativeHeight = (key: PieceKey): number => {
          const box = new THREE.Box3().setFromObject(loadedMap[key].scene);
          return Math.max(0.2, box.max.y - box.min.y);
        };
        pieces = {} as Record<PieceKey, PieceSpec>;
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

        const placeKey = (key: PieceKey, s: number, side: 1 | -1, lateral: number, stack = 1): boolean => {
          if (!pieces) return false;
          const placed = tryPlace(s, side, lateral, pieces[key], 0.7);
          if (!placed) return false;
          kenneyPlaced.push({ geometry: pieces[key].geometry, matrix: stampMatrix(placed.x, placed.y, placed.z, placed.yaw) });
          for (let level = 1; level < stack; level += 1) {
            kenneyPlaced.push({
              geometry: pieces[key].geometry,
              matrix: stampMatrix(placed.x, placed.y + pieces[key].size.y * level, placed.z, placed.yaw),
            });
          }
          return true;
        };

        for (const side of [1, -1] as const) {
          placeKey(side > 0 ? "buildingF" : "buildingL", 18, side, half + 43.8);
          placeKey("tankLarge", 26, side, half + 42.6);
          placeKey(side > 0 ? "chimneyLarge" : "chimneyMedium", 44, side, half + 42.4);
          placeKey("tank", track.length - 18, side, half + 42.8);
        }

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
          kenneyPlaced.push({ geometry: pillar.geometry, matrix: stampMatrix(lx, yL, lz, yaw, 1, syL, 1) });
          kenneyPlaced.push({ geometry: pillar.geometry, matrix: stampMatrix(rx, yR, rz, yaw, 1, syR, 1) });
          const spanYaw = Math.atan2(frame.nx, frame.nz);
          const spanScaleZ = (lat * 2 + 1.6) / Math.max(0.4, span.size.z);
          kenneyPlaced.push({ geometry: span.geometry, matrix: stampMatrix(frame.x, spanBottomY, frame.z, spanYaw, 1.12, 1, spanScaleZ) });
          pushShadow(lx, yL, lz, pillar.footprintRadius);
          pushShadow(rx, yR, rz, pillar.footprintRadius);
          occupied.push({ x: lx, z: lz, r: pillar.footprintRadius + 0.8 });
          occupied.push({ x: rx, z: rz, r: pillar.footprintRadius + 0.8 });
          minArchClearanceM = Math.min(minArchClearanceM, spanBottomY - roadSurfaceY);
          minWallEdgeClearanceM = Math.min(minWallEdgeClearanceM, clearL, clearR);
        }

        const landmarkSpots: [number, 1 | -1, PieceKey, number][] = [
          [0.18, 1, "waterTower", half + 44.8],
          [0.27, -1, "containerA", half + 43.4],
          [0.39, 1, "buildingR", half + 44.6],
          [0.52, -1, "waterTower", half + 45.4],
          [0.58, 1, "containerB", half + 43.6],
          [0.71, -1, "buildingQ", half + 44.8],
          [0.84, 1, "windmill", half + 46.2],
          [0.86, -1, "windmillLow", half + 45.6],
        ];
        for (const [frac, side, key, lat] of landmarkSpots) {
          const stack = key.startsWith("container") ? 3 : 1;
          for (const nudge of [0, 10, -10, 18]) {
            if (placeKey(key, frac * track.length + nudge, side, lat, stack)) break;
          }
        }

        for (const pit of track.pits) {
          const midT = (pit.t0 + pit.t1) * 0.5;
          const s = midT * track.length;
          placeKey("buildingH", s - 16, 1, half + 43.6);
          placeKey("buildingI", s + 16, -1, half + 43.8);
        }
      }
      } catch (kenneyError) {
        console.info(`[village-theme] kenney skipped ${kenneyError instanceof Error ? kenneyError.message : "unknown"}`);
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

      for (const key of Object.keys(cityPieces) as CityPieceKey[]) {
        bakeInstances(cityPieces[key].geometry, cityMat, cityMatrices[key], `village-city-${key}`, cityColors[key]);
      }

      if (kenneyMat && kenneyPlaced.length > 0) {
        const baked: THREE.BufferGeometry[] = [];
        for (const item of kenneyPlaced) {
          const geom = ensureMergeAttrs(item.geometry.clone());
          geom.applyMatrix4(item.matrix);
          baked.push(geom);
        }
        const mergedKenney = mergeGeometries(baked, false);
        for (const geom of baked) geom.dispose();
        if (mergedKenney) {
          ownedGeos.push(mergedKenney);
          const mesh = new THREE.Mesh(mergedKenney, kenneyMat);
          mesh.name = "village-kenney-merged";
          mesh.castShadow = false;
          mesh.receiveShadow = false;
          mesh.userData.visualOnly = true;
          group.add(mesh);
        }
      }

      let drawCalls = 0;
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) drawCalls += 1;
      });

      const audit: VillagePlacementAudit = {
        prefabs: {
          industrialPieces: kenneyPlaced.length,
          cityBuildings,
          cityTrees: cityMatrices.tree.length,
          cityLamps: cityMatrices.lamp.length,
          cityParks: cityMatrices.park.length,
          contactShadows: shadowMatrices.length,
          drawCalls,
          drawCallBudget: CITY_DRAW_CALL_BUDGET,
          kartMeterM: KART_METER_M,
        },
        minWallEdgeClearanceM: Number(minWallEdgeClearanceM.toFixed(2)),
        minArchClearanceM: Number((Number.isFinite(minArchClearanceM) ? minArchClearanceM : ARCH_MIN_CLEARANCE_M).toFixed(2)),
        floatingCount,
        buriedCount,
      };
      console.info(`[village-theme] ${JSON.stringify(audit)}`);
      if (drawCalls > CITY_DRAW_CALL_BUDGET) {
        console.warn(`[village-theme] drawCalls=${drawCalls} budget=${CITY_DRAW_CALL_BUDGET}`);
      }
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
