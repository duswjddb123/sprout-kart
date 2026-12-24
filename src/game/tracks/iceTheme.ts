import * as THREE from "three";
import { ROAD_SURFACE_LIFT, START_LINE_S } from "../../config/constants";
import { loadTexture } from "../assetLoader";
import { pitSurfaceY } from "../pitHub";
import type { MeshStore } from "../props";
import { gridFor } from "../sampleGrid";
import { decorOutsideWalls } from "../solidWalls";
import { frameAt, tInRange, type Frame, type TrackRuntime } from "./trackData";

/** Actual Kenney Retro Textures Fantasy files in `public/assets/textures/ice_coast/`. */
export const ICE_TEXTURE_MANIFEST = {
  cobble: "textures/ice_coast/floor_stone.png",
  cobblePattern: "textures/ice_coast/floor_stone_pattern.png",
  cobbleSmall: "textures/ice_coast/floor_stone_pattern_small.png",
  plaza: "textures/ice_coast/floor_stone_pattern.png",
  grass: "textures/ice_coast/floor_ground_grass.png",
  stoneWall: "textures/ice_coast/wall_brick_stone_center.png",
  stoneWallSmall: "textures/ice_coast/wall_brick_small_stone.png",
  stonePlain: "textures/ice_coast/wall_stone.png",
  timber: "textures/ice_coast/wall_timber.png",
  timberStructure: "textures/ice_coast/wall_timber_structure.png",
  timberClay: "textures/ice_coast/timber_square_clay.png",
  timberFrame: "textures/ice_coast/timber_square_frame.png",
  roofGrey: "textures/ice_coast/roof_clay_grey_center.png",
  roofGreyTop: "textures/ice_coast/roof_clay_grey_top.png",
  roofThatch: "textures/ice_coast/roof_thatch_center.png",
  roofThatchTop: "textures/ice_coast/roof_thatch_top.png",
  roofRed: "textures/ice_coast/roof_clay_red_center.png",
  windowLit: "textures/ice_coast/window_square_divided_lit.png",
  windowTallLit: "textures/ice_coast/window_tall_divided_lit.png",
  windowPaneLit: "textures/ice_coast/window_square_pane_lit.png",
  windowDark: "textures/ice_coast/window_square_divided.png",
  windowRoundLit: "textures/ice_coast/window_round_divided_lit.png",
  door: "textures/ice_coast/door_wood.png",
  doorFrame: "textures/ice_coast/door_wood_frame.png",
  doorLit: "textures/ice_coast/door_wood_window_lit.png",
  wood: "textures/ice_coast/floor_wood_planks.png",
  woodWide: "textures/ice_coast/floor_wood_planks_wide.png",
  planks: "textures/ice_coast/timber_square_planks.png",
} as const;

const OUTER_FENCE_OFFSET_M = 0.62;
const MIN_FENCE_CLEAR_M = 2.55;
const ARCH_CLEARANCE_M = 10.8;
const HOUSE_MAX_HEIGHT_M = 8.55;
const HOUSE_CLEAR_UNDER_M = HOUSE_MAX_HEIGHT_M + 1.45;
const ELEVATED_DELTA_M = 1.85;

export interface IceKartPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  visible: boolean;
}

export interface IceThemeView {
  object: THREE.Group;
  ready: Promise<void>;
  roadMapsReady: Promise<{ road: THREE.Texture; walk: THREE.Texture } | null>;
  update: (time: number) => void;
  updateHeadlights: (karts: IceKartPose[]) => void;
  dispose: () => void;
}

interface OccupiedCircle {
  x: number;
  z: number;
  r: number;
}

function cloneTiled(texture: THREE.Texture, repeatX: number, repeatY: number): THREE.Texture {
  const cloned = texture.clone();
  cloned.colorSpace = THREE.SRGBColorSpace;
  cloned.wrapS = THREE.RepeatWrapping;
  cloned.wrapT = THREE.RepeatWrapping;
  cloned.anisotropy = 4;
  cloned.repeat.set(repeatX, repeatY);
  cloned.needsUpdate = true;
  return cloned;
}

function makeGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    gradient.addColorStop(0, "rgba(255, 214, 140, 0.95)");
    gradient.addColorStop(0.35, "rgba(255, 158, 61, 0.42)");
    gradient.addColorStop(1, "rgba(255, 120, 40, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeHeadlightTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 96, 6, 64, 70, 62);
    gradient.addColorStop(0, "rgba(255, 244, 214, 0.78)");
    gradient.addColorStop(0.45, "rgba(255, 214, 140, 0.32)");
    gradient.addColorStop(1, "rgba(255, 196, 110, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function gableRoofGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array([
    -0.62, 0, -0.58, 0.62, 0, -0.58, 0, 0.72, -0.58,
    -0.62, 0, 0.58, 0, 0.72, 0.58, 0.62, 0, 0.58,
    -0.62, 0, -0.58, 0, 0.72, -0.58, 0, 0.72, 0.58,
    -0.62, 0, -0.58, 0, 0.72, 0.58, -0.62, 0, 0.58,
    0.62, 0, -0.58, 0.62, 0, 0.58, 0, 0.72, 0.58,
    0.62, 0, -0.58, 0, 0.72, 0.58, 0, 0.72, -0.58,
  ]);
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  const uvs = new Float32Array([
    0, 0, 2.2, 0, 1.1, 1.6,
    0, 0, 1.1, 1.6, 2.2, 0,
    0, 0, 2.4, 0, 2.4, 1.8,
    0, 0, 2.4, 1.8, 0, 1.8,
    0, 0, 2.4, 0, 2.4, 1.8,
    0, 0, 2.4, 1.8, 0, 1.8,
  ]);
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return geo;
}

function nearbyFrames(sampleGrid: ReturnType<typeof gridFor>, x: number, z: number, radius: number): Frame[] {
  return sampleGrid.nearby(x, z, radius) as Frame[];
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

function minRoadEdgeClearance(
  track: TrackRuntime,
  sampleGrid: ReturnType<typeof gridFor>,
  x: number,
  z: number,
  footprintRadius: number,
): number {
  const fenceOuter = track.def.roadHalfWidth + OUTER_FENCE_OFFSET_M;
  let minDist = Infinity;
  for (const sample of nearbyFrames(sampleGrid, x, z, fenceOuter + footprintRadius + 46)) {
    const d = Math.hypot(x - sample.x, z - sample.z);
    if (d < minDist) minDist = d;
  }
  return minDist - fenceOuter - footprintRadius;
}

function overpassAbove(
  sampleGrid: ReturnType<typeof gridFor>,
  x: number,
  z: number,
  roadY: number,
): number | null {
  let best: number | null = null;
  for (const sample of nearbyFrames(sampleGrid, x, z, 22)) {
    if (sample.y < roadY + 3.4) continue;
    if (Math.hypot(x - sample.x, z - sample.z) > 16) continue;
    if (best === null || sample.y < best) best = sample.y;
  }
  return best;
}

export function buildIceTheme(
  _store: MeshStore,
  root: THREE.Group,
  track: TrackRuntime,
  groundHeightAt: (x: number, z: number) => number,
  lite = false,
): IceThemeView {
  const group = new THREE.Group();
  group.name = "ice-moonlight-theme";
  root.add(group);

  const alive = { current: true };
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTex: THREE.Texture[] = [];
  const dummy = new THREE.Object3D();
  const glowTex = makeGlowTexture();
  const headTex = makeHeadlightTexture();
  ownedTex.push(glowTex, headTex);

  const keepGeo = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => {
    ownedGeos.push(geometry);
    return geometry;
  };
  const keepMat = <T extends THREE.Material>(material: T): T => {
    ownedMats.push(material);
    return material;
  };
  const keepClone = (texture: THREE.Texture, repeatX: number, repeatY: number): THREE.Texture => {
    const cloned = cloneTiled(texture, repeatX, repeatY);
    ownedTex.push(cloned);
    return cloned;
  };

  const bake = (geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[], name: string): void => {
    if (matrices.length === 0) return;
    const inst = new THREE.InstancedMesh(geometry, material, matrices.length);
    inst.name = name;
    matrices.forEach((matrix, index) => inst.setMatrixAt(index, matrix));
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = false;
    inst.receiveShadow = false;
    inst.userData.visualOnly = true;
    inst.computeBoundingSphere();
    group.add(inst);
  };

  const stamp = (x: number, y: number, z: number, yaw: number, sx = 1, sy = 1, sz = 1): THREE.Matrix4 => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    return dummy.matrix.clone();
  };

  const headlightGeo = keepGeo(new THREE.PlaneGeometry(5.8, 9.2));
  headlightGeo.rotateX(-Math.PI / 2);
  const headlightMat = keepMat(new THREE.MeshBasicMaterial({
    map: headTex,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  const headlights: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i += 1) {
    const mesh = new THREE.Mesh(headlightGeo, headlightMat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.visible = false;
    mesh.renderOrder = 2;
    group.add(mesh);
    headlights.push(mesh);
  }

  const flameSprites: THREE.Sprite[] = [];

  const roadMapsReady = (async (): Promise<{ road: THREE.Texture; walk: THREE.Texture } | null> => {
    const [roadSrc, walkSrc] = await Promise.all([
      loadTexture(ICE_TEXTURE_MANIFEST.cobble, true),
      loadTexture(ICE_TEXTURE_MANIFEST.plaza, true),
    ]);
    if (!alive.current) return null;
    return {
      road: keepClone(roadSrc, 1, 1),
      walk: keepClone(walkSrc, 1, 1),
    };
  })();

  const ready = (async (): Promise<void> => {
    const entries = await Promise.all(
      (Object.keys(ICE_TEXTURE_MANIFEST) as (keyof typeof ICE_TEXTURE_MANIFEST)[]).map(async (key) => {
        const texture = await loadTexture(ICE_TEXTURE_MANIFEST[key], true);
        return [key, texture] as const;
      }),
    );
    if (!alive.current) return;
    const maps = Object.fromEntries(entries) as Record<keyof typeof ICE_TEXTURE_MANIFEST, THREE.Texture>;

    const stoneMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.stoneWall, 3.4, 2.6),
      roughness: 0.86,
      metalness: 0.04,
      color: 0xc5c0b6,
    }));
    const stoneSmallMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.stoneWallSmall, 3.8, 2.8),
      roughness: 0.88,
      metalness: 0.04,
      color: 0xbdb6aa,
    }));
    const stonePlainMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.stonePlain, 2.8, 2.4),
      roughness: 0.9,
      metalness: 0.03,
      color: 0xb7b1a6,
    }));
    const timberMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.timber, 2.6, 2.1),
      roughness: 0.78,
      metalness: 0.03,
      color: 0xd8c4a4,
    }));
    const timberAltMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.timberStructure, 2.4, 2.0),
      roughness: 0.8,
      metalness: 0.03,
      color: 0xd2bc98,
    }));
    const timberClayMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.timberClay, 2.2, 1.8),
      roughness: 0.82,
      metalness: 0.03,
      color: 0xe0c8a6,
    }));
    const roofGreyMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.roofGrey, 2.4, 2.0),
      roughness: 0.8,
      metalness: 0.04,
      color: 0x9aa3b0,
    }));
    const roofThatchMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.roofThatch, 2.2, 1.8),
      roughness: 0.9,
      metalness: 0.02,
      color: 0xc4a574,
    }));
    const roofRedMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.roofRed, 2.3, 1.9),
      roughness: 0.82,
      metalness: 0.03,
      color: 0xb56a58,
    }));
    const makeLitWindow = (map: THREE.Texture, intensity: number): THREE.MeshStandardMaterial => keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(map, 1, 1),
      emissive: 0xff9e3d,
      emissiveMap: keepClone(map, 1, 1),
      emissiveIntensity: intensity,
      roughness: 0.42,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }));
    const windowLitMat = makeLitWindow(maps.windowLit, 0.96);
    const windowTallMat = makeLitWindow(maps.windowTallLit, 1.04);
    const windowPaneMat = makeLitWindow(maps.windowPaneLit, 0.88);
    const windowRoundMat = makeLitWindow(maps.windowRoundLit, 0.92);
    const windowDarkMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.windowDark, 1, 1),
      roughness: 0.55,
      metalness: 0.04,
      color: 0x8a8478,
      side: THREE.DoubleSide,
    }));
    const doorMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.door, 1, 1),
      roughness: 0.7,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }));
    const doorLitMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.doorLit, 1, 1),
      emissive: 0xff9e3d,
      emissiveMap: keepClone(maps.doorLit, 1, 1),
      emissiveIntensity: 0.55,
      roughness: 0.62,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }));
    const doorFrameMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.doorFrame, 1, 1),
      roughness: 0.74,
      metalness: 0.04,
    }));
    const timberFrameMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.timberFrame, 1.6, 1.4),
      roughness: 0.78,
      metalness: 0.03,
      color: 0xcbb892,
    }));
    const roofGreyTopMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.roofGreyTop, 1.8, 1.5),
      roughness: 0.8,
      metalness: 0.04,
      color: 0x9aa3b0,
    }));
    const roofThatchTopMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.roofThatchTop, 1.7, 1.4),
      roughness: 0.9,
      metalness: 0.02,
      color: 0xc4a574,
    }));
    const woodMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.wood, 1.4, 1.4),
      roughness: 0.76,
      metalness: 0.03,
    }));
    const woodWideMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.woodWide, 1.3, 1.3),
      roughness: 0.78,
      metalness: 0.03,
    }));
    const plankMat = keepMat(new THREE.MeshStandardMaterial({
      map: keepClone(maps.planks, 1.5, 1.5),
      roughness: 0.8,
      metalness: 0.03,
    }));
    const glowMat = keepMat(new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    const poolMat = keepMat(new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));

    const box = keepGeo(new THREE.BoxGeometry(1, 1, 1));
    const roof = keepGeo(gableRoofGeometry());
    const windowGeo = keepGeo(new THREE.PlaneGeometry(1, 1));
    const shadowGeo = keepGeo(new THREE.CircleGeometry(1, 16));
    shadowGeo.rotateX(-Math.PI / 2);
    const poolGeo = keepGeo(new THREE.CircleGeometry(1, 16));
    poolGeo.rotateX(-Math.PI / 2);
    const barrelGeo = keepGeo(new THREE.CylinderGeometry(0.42, 0.46, 0.9, 8));
    barrelGeo.translate(0, 0.45, 0);
    const archGeo = keepGeo(new THREE.TorusGeometry(1, 0.085, 7, 18, Math.PI));

    const stoneM: THREE.Matrix4[] = [];
    const stoneSmallM: THREE.Matrix4[] = [];
    const stonePlainM: THREE.Matrix4[] = [];
    const timberM: THREE.Matrix4[] = [];
    const timberAltM: THREE.Matrix4[] = [];
    const timberClayM: THREE.Matrix4[] = [];
    const roofGreyM: THREE.Matrix4[] = [];
    const roofThatchM: THREE.Matrix4[] = [];
    const roofRedM: THREE.Matrix4[] = [];
    const windowLitM: THREE.Matrix4[] = [];
    const windowTallM: THREE.Matrix4[] = [];
    const windowPaneM: THREE.Matrix4[] = [];
    const windowRoundM: THREE.Matrix4[] = [];
    const windowDarkM: THREE.Matrix4[] = [];
    const doorM: THREE.Matrix4[] = [];
    const doorLitM: THREE.Matrix4[] = [];
    const doorFrameM: THREE.Matrix4[] = [];
    const crateM: THREE.Matrix4[] = [];
    const benchM: THREE.Matrix4[] = [];
    const stairM: THREE.Matrix4[] = [];
    const barrelM: THREE.Matrix4[] = [];
    const shadowM: THREE.Matrix4[] = [];
    const poolM: THREE.Matrix4[] = [];
    const pillarM: THREE.Matrix4[] = [];
    const railM: THREE.Matrix4[] = [];
    const merlonM: THREE.Matrix4[] = [];
    const towerM: THREE.Matrix4[] = [];
    const archM: THREE.Matrix4[] = [];
    const eaveM: THREE.Matrix4[] = [];
    const dormerM: THREE.Matrix4[] = [];

    const sampleGrid = gridFor(track.samples);
    const occupied: OccupiedCircle[] = [];
    const half = track.def.roadHalfWidth;
    const start = frameAt(track, START_LINE_S);
    occupied.push({ x: start.x, z: start.z, r: 10 });

    const trySeat = (s: number, side: 1 | -1, lateral: number, radius: number): { x: number; y: number; z: number; yaw: number; roadY: number } | null => {
      const frame = frameAt(track, s);
      const t = frame.s / track.length;
      if (nearPitT(track, t, 0.05)) return null;
      const x = frame.x + frame.nx * side * lateral;
      const z = frame.z + frame.nz * side * lateral;
      if (nearPitZone(track, x, z, radius + 3.5)) return null;
      if (!decorOutsideWalls(track, x, z, frame.y)) return null;
      if (minRoadEdgeClearance(track, sampleGrid, x, z, radius) < MIN_FENCE_CLEAR_M) return null;
      for (const item of occupied) {
        if (Math.hypot(x - item.x, z - item.z) < item.r + radius + 0.7) return null;
      }
      const y = groundHeightAt(x, z);
      const yaw = Math.atan2(frame.tx, frame.tz) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      occupied.push({ x, z, r: radius });
      return { x, y, z, yaw, roadY: frame.y };
    };

    const addTorch = (x: number, y: number, z: number): void => {
      const sprite = new THREE.Sprite(glowMat);
      sprite.position.set(x, y + 2.15, z);
      sprite.scale.set(1.7, 1.7, 1);
      sprite.userData.baseScale = 1.7;
      group.add(sprite);
      flameSprites.push(sprite);
      poolM.push(stamp(x, y + 0.05, z, 0, 2.6, 1, 2.6));
    };

    const houseStep = lite ? 15.5 : 10.6;
    let houseIdx = 0;
    for (let s = 28; s < track.length - 28; s += houseStep) {
      const frame = frameAt(track, s);
      const groundY = groundHeightAt(frame.x, frame.z);
      const elevated = frame.y > groundY + ELEVATED_DELTA_M;
      if (elevated) {
        for (const side of [1, -1] as const) {
          const lat = half + 1.55;
          const x = frame.x + frame.nx * side * lat;
          const z = frame.z + frame.nz * side * lat;
          const yaw = Math.atan2(frame.tx, frame.tz);
          railM.push(stamp(x, frame.y + 0.78, z, yaw, 0.46, 1.22, 3.5));
          if (houseIdx % 2 === 0) {
            merlonM.push(stamp(x, frame.y + 1.58, z, yaw, 0.5, 0.42, 0.72));
            const gy = groundHeightAt(x, z);
            const height = Math.max(1.4, frame.y - gy);
            pillarM.push(stamp(x, gy + height * 0.5, z, yaw, 1.22, height, 1.22));
          }
          if (houseIdx % 3 === 0) addTorch(x, frame.y + 1.22, z);
        }
        houseIdx += 1;
        continue;
      }

      for (const side of [1, -1] as const) {
        const variant = houseIdx % 5;
        const depth = 5.5 + variant * 0.18;
        const width = 6.3 + (variant % 2) * 0.55;
        const radius = Math.hypot(width, depth) * 0.52;
        const lat = half + 3.4 + depth * 0.5;
        const seat = trySeat(s, side, lat, radius);
        if (!seat) continue;
        const overhead = overpassAbove(sampleGrid, seat.x, seat.z, seat.roadY);
        if (overhead !== null && overhead - seat.y < HOUSE_CLEAR_UNDER_M) {
          crateM.push(stamp(seat.x, seat.y, seat.z, seat.yaw, 1.05, 0.85, 1.05));
          shadowM.push(stamp(seat.x, seat.y + 0.04, seat.z, 0, 1.3, 1, 1.3));
          continue;
        }
        const roofH = 2.05 + variant * 0.06;
        const floor1 = 3.15;
        const floor2 = 2.85;
        const stoneBucket = variant === 3 ? stoneSmallM : variant === 4 ? stonePlainM : stoneM;
        stoneBucket.push(stamp(seat.x, seat.y + floor1 * 0.5, seat.z, seat.yaw, width, floor1, depth));
        const overhang = 0.4;
        const fx = seat.x + Math.sin(seat.yaw) * overhang;
        const fz = seat.z + Math.cos(seat.yaw) * overhang;
        const timberBucket = variant === 1 ? timberAltM : variant === 2 ? timberClayM : timberM;
        timberBucket.push(stamp(fx, seat.y + floor1 + floor2 * 0.5, fz, seat.yaw, width + 0.35, floor2, depth + 0.28));
        const roofBucket = variant === 2 ? roofThatchM : variant === 4 ? roofRedM : roofGreyM;
        roofBucket.push(stamp(fx, seat.y + floor1 + floor2, fz, seat.yaw, width + 0.7, roofH, depth + 0.7));
        eaveM.push(stamp(fx, seat.y + floor1 + floor2 + 0.08, fz, seat.yaw, width + 0.95, 0.16, depth + 0.95));
        if (variant !== 3) {
          dormerM.push(stamp(
            fx + Math.sin(seat.yaw) * 0.15,
            seat.y + floor1 + floor2 + 0.72,
            fz + Math.cos(seat.yaw) * 0.15,
            seat.yaw,
            1.15,
            0.95,
            1.05,
          ));
        }
        const doorX = seat.x + Math.sin(seat.yaw) * (depth * 0.5 + 0.04);
        const doorZ = seat.z + Math.cos(seat.yaw) * (depth * 0.5 + 0.04);
        doorFrameM.push(stamp(doorX, seat.y + 1.22, doorZ, seat.yaw, 1.42, 2.38, 0.12));
        if (variant === 1) doorLitM.push(stamp(doorX, seat.y + 1.15, doorZ, seat.yaw, 1.15, 2.15, 1));
        else doorM.push(stamp(doorX, seat.y + 1.15, doorZ, seat.yaw, 1.15, 2.15, 1));
        const winY = seat.y + floor1 + 1.35;
        const leftWinX = seat.x + Math.cos(seat.yaw) * (width * 0.28) + Math.sin(seat.yaw) * (depth * 0.5 + 0.05);
        const leftWinZ = seat.z - Math.sin(seat.yaw) * (width * 0.28) + Math.cos(seat.yaw) * (depth * 0.5 + 0.05);
        const rightWinX = seat.x - Math.cos(seat.yaw) * (width * 0.28) + Math.sin(seat.yaw) * (depth * 0.5 + 0.05);
        const rightWinZ = seat.z + Math.sin(seat.yaw) * (width * 0.28) + Math.cos(seat.yaw) * (depth * 0.5 + 0.05);
        if (variant === 0) windowLitM.push(stamp(leftWinX, winY, leftWinZ, seat.yaw, 1.05, 1.15, 1));
        else if (variant === 1) windowTallM.push(stamp(leftWinX, winY, leftWinZ, seat.yaw, 0.92, 1.35, 1));
        else if (variant === 2) windowPaneM.push(stamp(leftWinX, winY, leftWinZ, seat.yaw, 1.0, 1.1, 1));
        else windowRoundM.push(stamp(leftWinX, winY + 0.08, leftWinZ, seat.yaw, 0.95, 0.95, 1));
        windowLitM.push(stamp(doorX, winY, doorZ, seat.yaw, 1.05, 1.15, 1));
        if (variant % 2 === 0) windowDarkM.push(stamp(rightWinX, winY, rightWinZ, seat.yaw, 0.9, 1.0, 1));
        else windowPaneM.push(stamp(rightWinX, winY, rightWinZ, seat.yaw, 0.92, 1.02, 1));
        shadowM.push(stamp(seat.x, seat.y + 0.04, seat.z, 0, width * 0.72, 1, depth * 0.72));
        if (houseIdx % 2 === 0) addTorch(doorX + Math.cos(seat.yaw) * 1.7, seat.y, doorZ - Math.sin(seat.yaw) * 1.7);
        if (houseIdx % 4 === 1) {
          crateM.push(stamp(seat.x + Math.cos(seat.yaw) * 2.5, seat.y, seat.z - Math.sin(seat.yaw) * 2.5, seat.yaw, 0.9, 0.9, 0.9));
        }
        if (houseIdx % 5 === 2) {
          barrelM.push(stamp(seat.x - Math.cos(seat.yaw) * 2.4, seat.y, seat.z + Math.sin(seat.yaw) * 2.4, seat.yaw));
        }
        if (houseIdx % 6 === 3) {
          benchM.push(stamp(seat.x + Math.cos(seat.yaw) * 2.7, seat.y + 0.28, seat.z - Math.sin(seat.yaw) * 2.7, seat.yaw, 1.5, 0.18, 0.48));
        }
        if (houseIdx % 7 === 4) {
          stairM.push(stamp(doorX + Math.sin(seat.yaw) * 0.55, seat.y + 0.12, doorZ + Math.cos(seat.yaw) * 0.55, seat.yaw, 1.35, 0.24, 0.7));
        }
      }
      houseIdx += 1;
    }

    for (const frac of [0.08, 0.36, 0.71]) {
      const s = frac * track.length;
      const frame = frameAt(track, s);
      const t = frame.s / track.length;
      if (nearPitT(track, t, 0.06)) continue;
      const groundY = groundHeightAt(frame.x, frame.z);
      if (frame.y > groundY + ELEVATED_DELTA_M) continue;
      if (overpassAbove(sampleGrid, frame.x, frame.z, frame.y) !== null) continue;
      const lat = half + MIN_FENCE_CLEAR_M + 2.1;
      const yaw = Math.atan2(frame.tx, frame.tz);
      for (const side of [1, -1] as const) {
        const x = frame.x + frame.nx * side * lat;
        const z = frame.z + frame.nz * side * lat;
        if (minRoadEdgeClearance(track, sampleGrid, x, z, 1.5) < MIN_FENCE_CLEAR_M) continue;
        const gy = groundHeightAt(x, z);
        pillarM.push(stamp(x, gy + ARCH_CLEARANCE_M * 0.5, z, yaw, 1.85, ARCH_CLEARANCE_M, 1.85));
        shadowM.push(stamp(x, gy + 0.04, z, 0, 1.9, 1, 1.9));
      }
      dummy.position.set(frame.x, frame.y + ARCH_CLEARANCE_M, frame.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(lat, lat, lat);
      dummy.updateMatrix();
      archM.push(dummy.matrix.clone());
      stoneM.push(stamp(frame.x, frame.y + ARCH_CLEARANCE_M + lat * 0.92, frame.z, yaw, lat * 2 + 2.2, 1.15, 1.9));
    }

    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * Math.PI * 2 + 0.18;
      const reach = 210 + (i % 3) * 18;
      const x = Math.cos(ang) * reach;
      const z = Math.sin(ang) * reach;
      const y = groundHeightAt(x, z);
      towerM.push(stamp(x, y + 9.5, z, ang, 5.2, 19, 5.2));
      stonePlainM.push(stamp(x, y + 19.6, z, ang, 6.1, 1.4, 6.1));
      merlonM.push(stamp(x, y + 20.7, z, ang, 1.1, 0.9, 1.1));
    }

    const shadowMat = keepMat(new THREE.MeshBasicMaterial({
      color: 0x1a1e28,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }));

    bake(box, stoneMat, stoneM, "ice-stone");
    bake(box, stoneSmallMat, stoneSmallM, "ice-stone-small");
    bake(box, stonePlainMat, stonePlainM, "ice-stone-plain");
    bake(box, timberMat, timberM, "ice-timber");
    bake(box, timberAltMat, timberAltM, "ice-timber-alt");
    bake(box, timberClayMat, timberClayM, "ice-timber-clay");
    bake(roof, roofGreyMat, roofGreyM, "ice-roof-grey");
    bake(roof, roofThatchMat, roofThatchM, "ice-roof-thatch");
    bake(roof, roofRedMat, roofRedM, "ice-roof-red");
    bake(windowGeo, windowLitMat, windowLitM, "ice-window-lit");
    bake(windowGeo, windowTallMat, windowTallM, "ice-window-tall");
    bake(windowGeo, windowPaneMat, windowPaneM, "ice-window-pane");
    bake(windowGeo, windowRoundMat, windowRoundM, "ice-window-round");
    bake(windowGeo, windowDarkMat, windowDarkM, "ice-window-dark");
    bake(windowGeo, doorMat, doorM, "ice-doors");
    bake(windowGeo, doorLitMat, doorLitM, "ice-doors-lit");
    bake(box, doorFrameMat, doorFrameM, "ice-door-frames");
    bake(box, woodWideMat, crateM, "ice-crates");
    bake(box, plankMat, benchM, "ice-benches");
    bake(box, stoneSmallMat, stairM, "ice-stairs");
    bake(barrelGeo, woodMat, barrelM, "ice-barrels");
    bake(box, timberFrameMat, eaveM, "ice-eaves");
    bake(box, roofGreyTopMat, dormerM.filter((_, index) => index % 2 === 0), "ice-dormers");
    bake(box, roofThatchTopMat, dormerM.filter((_, index) => index % 2 === 1), "ice-dormers-thatch");
    bake(shadowGeo, shadowMat, shadowM, "ice-contact-shadows");
    bake(poolGeo, poolMat, poolM, "ice-light-pools");
    bake(box, stoneMat, pillarM, "ice-pillars");
    bake(box, stoneMat, railM, "ice-bridge-rails");
    bake(box, stonePlainMat, merlonM, "ice-merlons");
    bake(box, stoneMat, towerM, "ice-watchtowers");
    bake(archGeo, stoneMat, archM, "ice-arches");
  })();

  return {
    object: group,
    ready,
    roadMapsReady,
    update: (time: number) => {
      for (let i = 0; i < flameSprites.length; i += 1) {
        const sprite = flameSprites[i];
        const base = Number(sprite.userData.baseScale ?? 1.7);
        const flicker = 1 + Math.sin(time * 9.5 + i * 1.7) * 0.08;
        sprite.scale.set(base * flicker, base * (1.05 + Math.sin(time * 11 + i) * 0.1), 1);
      }
    },
    updateHeadlights: (karts: IceKartPose[]) => {
      for (let i = 0; i < headlights.length; i += 1) {
        const mesh = headlights[i];
        const kart = karts[i];
        if (!kart || !kart.visible) {
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;
        mesh.position.set(
          kart.x + Math.sin(kart.yaw) * 4.6,
          kart.y + ROAD_SURFACE_LIFT + 0.07,
          kart.z + Math.cos(kart.yaw) * 4.6,
        );
        mesh.rotation.y = kart.yaw;
      }
    },
    dispose: () => {
      alive.current = false;
      group.removeFromParent();
      group.traverse((obj) => {
        const inst = obj as THREE.InstancedMesh;
        if (inst.isInstancedMesh) inst.dispose();
      });
      for (const geometry of ownedGeos) geometry.dispose();
      for (const material of ownedMats) material.dispose();
      for (const texture of ownedTex) texture.dispose();
      ownedGeos.length = 0;
      ownedMats.length = 0;
      ownedTex.length = 0;
      group.clear();
    },
  };
}

export function applyIceRoadTexture(
  material: THREE.MeshStandardMaterial,
  texture: THREE.Texture,
  repeatX: number,
  repeatY: number,
  tint: number,
): THREE.Texture {
  const tiled = texture.clone();
  tiled.colorSpace = THREE.SRGBColorSpace;
  tiled.wrapS = THREE.RepeatWrapping;
  tiled.wrapT = THREE.RepeatWrapping;
  tiled.anisotropy = 4;
  tiled.repeat.set(repeatX, repeatY);
  tiled.needsUpdate = true;
  material.map = tiled;
  material.color = new THREE.Color(tint);
  material.roughness = 0.92;
  material.metalness = 0.03;
  material.emissive = new THREE.Color(0x2c3542);
  material.emissiveIntensity = 0.14;
  material.needsUpdate = true;
  return tiled;
}
