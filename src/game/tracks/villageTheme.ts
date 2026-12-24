import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { KART_METER_M, ROAD_SURFACE_LIFT, START_LINE_S } from "../../config/constants";
import { loadGltf, loadTexture, snapModelToGround, type LoadedModel } from "../assetLoader";
import { pitSurfaceY } from "../pitHub";
import type { MeshStore } from "../props";
import { gridFor } from "../sampleGrid";
import { decorOutsideWalls } from "../solidWalls";
import { frameAt, tInRange, type Frame, type TrackRuntime } from "./trackData";

/**
 * Kenney Retro Fantasy Kit pieces from `public/assets/models/village/`.
 * Filenames match the folder 1:1, including hyphenated Kenney names.
 */
export const VILLAGE_GLB_MANIFEST = {
  straight: "models/village/straight.glb",
  straightWide: "models/village/straight-wide.glb",
  straightHole: "models/village/straight-hole.glb",
  curveWide: "models/village/curve-wide.glb",
  endSquare: "models/village/end-square.glb",
  endRounded: "models/village/end-rounded.glb",
  endHoleRounded: "models/village/end-hole-rounded.glb",
  endHoleSquare: "models/village/end-hole-square.glb",
  tunnel: "models/village/tunnel.glb",
  slantSolidB: "models/village/slant-solid-b.glb",
  slantSolidD: "models/village/slant-solid-d.glb",
  slantSolidLongA: "models/village/slant-solid-long-a.glb",
  rampLongSolidA: "models/village/ramp-long-solid-a.glb",
  supportFourBottom: "models/village/support-four-bottom.glb",
  supportFourMiddle: "models/village/support-four-middle.glb",
  supportFourTop: "models/village/support-four-top.glb",
  supportTwoBottom: "models/village/support-two-bottom.glb",
  supportTwoMiddle: "models/village/support-two-middle.glb",
  supportTwoTop: "models/village/support-two-top.glb",
  banner: "models/village/banner.glb",
  bannerHigh: "models/village/banner-high.glb",
  bannerDouble: "models/village/banner-double.glb",
  bannerHangingDouble: "models/village/banner-hanging-double-high.glb",
  fanStandingFour: "models/village/fan-standing-four.glb",
  tree: "models/village/tree.glb",
  treeTall: "models/village/tree-tall.glb",
  treeLarge: "models/village/tree-large.glb",
  treeTallLarge: "models/village/tree-tall-large.glb",
} as const;

const VILLAGE_COLORMAP_PATH = "models/village/Textures/colormap.png";
/** Kenney modules are ~1m; 3.35x sits in the requested 2.5–4.5 band and matches kart/track scale. */
const MODULE_SCALE = 3.35;
const HOUSE_SCALE = 1.08;

/** Outer fence outer face sits at `roadHalfWidth + 0.62m`; enforce `>= +3.0m` clearance beyond it for every placed bounding edge. */
const OUTER_FENCE_OFFSET_M = 0.62;
const MIN_FENCE_CLEAR_M = 3.08;
const ARCH_MIN_CLEARANCE_M = 11.6;

type PieceKey = keyof typeof VILLAGE_GLB_MANIFEST;

/** Swatch coordinates `(col 0..15, row "upper" | "lower")` inside `Textures/colormap.png` (512x512, 16x2 gradient atlas). */
interface PaletteSwatch {
  col: number;
  row: "upper" | "lower";
}

const SWATCH = {
  creamPlaster: { col: 0, row: "upper" } as PaletteSwatch,
  warmSandStone: { col: 1, row: "upper" } as PaletteSwatch,
  meadowEmerald: { col: 2, row: "upper" } as PaletteSwatch,
  pineGreen: { col: 3, row: "upper" } as PaletteSwatch,
  sunGold: { col: 4, row: "upper" } as PaletteSwatch,
  terracottaTile: { col: 6, row: "upper" } as PaletteSwatch,
  crimsonBrick: { col: 8, row: "upper" } as PaletteSwatch,
  royalCobalt: { col: 10, row: "upper" } as PaletteSwatch,
  windowGlass: { col: 12, row: "upper" } as PaletteSwatch,
  ashStone: { col: 2, row: "lower" } as PaletteSwatch,
  deepAshStone: { col: 3, row: "lower" } as PaletteSwatch,
  slateRoof: { col: 4, row: "lower" } as PaletteSwatch,
  cutLimestone: { col: 6, row: "lower" } as PaletteSwatch,
  whitewash: { col: 8, row: "lower" } as PaletteSwatch,
  oakTimber: { col: 12, row: "lower" } as PaletteSwatch,
  darkOak: { col: 13, row: "lower" } as PaletteSwatch,
  beechWood: { col: 14, row: "lower" } as PaletteSwatch,
};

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

interface RawPiece {
  geometries: { geometry: THREE.BufferGeometry; name: string; localMatrix: THREE.Matrix4 }[];
  box: THREE.Box3;
  size: THREE.Vector3;
}

interface PrefabSpec {
  geometry: THREE.BufferGeometry;
  box: THREE.Box3;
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

function swatchUvRange(swatch: PaletteSwatch): { u: number; v0: number; v1: number } {
  const u = (swatch.col + 0.5) / 16;
  const v0 = swatch.row === "upper" ? 0.535 : 0.785;
  const v1 = swatch.row === "upper" ? 0.715 : 0.965;
  return { u, v0, v1 };
}

function normalizeGeometryForMerge(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geom = source.index ? source.toNonIndexed() : source.clone();
  if (!geom.getAttribute("normal")) geom.computeVertexNormals();
  let uv = geom.getAttribute("uv") as THREE.BufferAttribute | undefined;
  const count = geom.getAttribute("position").count;
  if (!uv) {
    uv = new THREE.BufferAttribute(new Float32Array(count * 2), 2);
    geom.setAttribute("uv", uv);
  } else {
    geom.setAttribute("uv", uv.clone());
  }
  for (const name of Object.keys(geom.attributes)) {
    if (name !== "position" && name !== "normal" && name !== "uv") {
      geom.deleteAttribute(name);
    }
  }
  geom.morphAttributes = {};
  return geom;
}

/** Remaps a cloned geometry's UVs onto a specific gradient column of `Textures/colormap.png`, keeping vertical shading. */
function paintPieceGeometry(
  source: THREE.BufferGeometry,
  primary: PaletteSwatch,
  secondary?: PaletteSwatch,
): THREE.BufferGeometry {
  const geom = normalizeGeometryForMerge(source);
  const pos = geom.getAttribute("position") as THREE.BufferAttribute;
  const uv = geom.getAttribute("uv") as THREE.BufferAttribute;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanY = Math.max(0.001, maxY - minY);
  const pA = swatchUvRange(primary);
  const pB = swatchUvRange(secondary ?? primary);
  for (let i = 0; i < pos.count; i += 1) {
    const oldU = uv.getX(i);
    const t = Math.max(0, Math.min(1, (pos.getY(i) - minY) / spanY));
    const useSecondary = secondary && oldU > 0.62;
    const target = useSecondary ? pB : pA;
    uv.setXY(i, target.u, target.v1 - t * (target.v1 - target.v0));
  }
  uv.needsUpdate = true;
  return geom;
}

/** Separates pine trunk vertices (`r <= 0.17` in lower trunk) into rich oak bark and tiered cone needles into lush pine green. */
function paintPineGeometry(
  source: THREE.BufferGeometry,
  foliage: PaletteSwatch,
  trunk: PaletteSwatch,
): THREE.BufferGeometry {
  const geom = normalizeGeometryForMerge(source);
  const pos = geom.getAttribute("position") as THREE.BufferAttribute;
  const uv = geom.getAttribute("uv") as THREE.BufferAttribute;
  let maxY = 0.01;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    if (y > maxY) maxY = y;
  }
  const leafRange = swatchUvRange(foliage);
  const barkRange = swatchUvRange(trunk);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const isTrunk = r <= 0.17 && y < maxY * 0.58;
    const range = isTrunk ? barkRange : leafRange;
    const t = Math.max(0, Math.min(1, y / maxY));
    uv.setXY(i, range.u, range.v1 - t * (range.v1 - range.v0));
  }
  uv.needsUpdate = true;
  return geom;
}

function extractRawPiece(loaded: LoadedModel): RawPiece {
  const clone = loaded.scene.clone(true);
  const box = snapModelToGround(clone);
  const size = new THREE.Vector3();
  box.getSize(size);
  clone.updateMatrixWorld(true);
  const invRoot = clone.matrixWorld.clone().invert();
  const geometries: { geometry: THREE.BufferGeometry; name: string; localMatrix: THREE.Matrix4 }[] = [];
  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const localMatrix = invRoot.clone().multiply(mesh.matrixWorld);
    geometries.push({
      geometry: mesh.geometry,
      name: mesh.name || obj.name || "part",
      localMatrix,
    });
  });
  return { geometries, box, size };
}

function extractSharedPaletteTexture(models: Record<PieceKey, LoadedModel>): THREE.Texture | null {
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

class PrefabBuilder {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly mtx = new THREE.Matrix4();
  private readonly quat = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly pos = new THREE.Vector3();
  private readonly scl = new THREE.Vector3();

  add(
    piece: RawPiece,
    primary: PaletteSwatch,
    options: {
      x?: number;
      y?: number;
      z?: number;
      rx?: number;
      ry?: number;
      rz?: number;
      sx?: number;
      sy?: number;
      sz?: number;
      secondary?: PaletteSwatch;
      skipNode?: string;
    } = {},
  ): void {
    this.pos.set(options.x ?? 0, options.y ?? 0, options.z ?? 0);
    this.euler.set(options.rx ?? 0, options.ry ?? 0, options.rz ?? 0, "YXZ");
    this.quat.setFromEuler(this.euler);
    this.scl.set(options.sx ?? 1, options.sy ?? 1, options.sz ?? 1);
    this.mtx.compose(this.pos, this.quat, this.scl);

    for (const item of piece.geometries) {
      if (options.skipNode && (item.name === options.skipNode || item.name.startsWith(`${options.skipNode}_`))) continue;
      const painted = paintPieceGeometry(item.geometry, primary, options.secondary);
      const combined = this.mtx.clone().multiply(item.localMatrix);
      painted.applyMatrix4(combined);
      this.parts.push(painted);
    }
  }

  build(groundSnap = true): PrefabSpec {
    const merged = mergeGeometries(this.parts, false);
    for (const part of this.parts) part.dispose();
    this.parts.length = 0;
    if (!merged) throw new Error("village prefab merge failed");
    const geometry = merged;
    geometry.computeBoundingBox();
    const box = (geometry.boundingBox ?? new THREE.Box3()).clone();
    if (groundSnap && Number.isFinite(box.min.y) && Math.abs(box.min.y) > 1e-5) {
      geometry.translate(0, -box.min.y, 0);
      geometry.computeBoundingBox();
      box.copy(geometry.boundingBox!);
    }
    geometry.computeBoundingSphere();
    const size = new THREE.Vector3();
    box.getSize(size);
    const halfX = Math.max(Math.abs(box.min.x), Math.abs(box.max.x));
    const halfZ = Math.max(Math.abs(box.min.z), Math.abs(box.max.z));
    return {
      geometry,
      box,
      size,
      halfX,
      halfZ,
      footprintRadius: Math.hypot(halfX, halfZ),
    };
  }
}

/** Prefab 1 — Village Stone Cottage (돌벽 기단 + 크림 석조 벽체 + 경사 테라코타 기와지붕 + 아치 현관문/사각 창문 + 깃발). */
function assembleStoneCottage(pieces: Record<PieceKey, RawPiece>): PrefabSpec {
  const b = new PrefabBuilder();
  const baseH = pieces.straightWide.size.y * 1.9; // 0.95m stone foundation plinth
  b.add(pieces.straightWide, SWATCH.ashStone, { y: 0, sx: 3.1, sy: 1.9, sz: 4.0 });

  // Main cottage masonry body (5.0m x 2.75m x 3.7m)
  const wallH = pieces.straightWide.size.y * 5.5; // 2.75m
  b.add(pieces.straightWide, SWATCH.creamPlaster, { y: baseH, sx: 2.94, sy: 5.5, sz: 3.7 });

  // Corner stone quoins
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.add(pieces.endRounded, SWATCH.ashStone, {
        x: sx * 2.25,
        y: baseH,
        z: sz * 1.58,
        sx: 0.72,
        sy: 5.55,
        sz: 0.72,
      });
    }
  }

  // Protruding arched stone doorway porch (+Z front face) + recessed dark oak door
  b.add(pieces.tunnel, SWATCH.ashStone, { x: 0, y: baseH, z: 1.98, sx: 1.75, sy: 3.5, sz: 0.85 });
  b.add(pieces.endSquare, SWATCH.darkOak, { x: 0, y: baseH + 0.05, z: 1.72, sx: 1.05, sy: 3.3, sz: 0.32 });

  // Front & side 3D carved square casement windows (end-hole-square rotated upright + sunlit glass pane)
  for (const wx of [-1.52, 1.52]) {
    b.add(pieces.endHoleSquare, SWATCH.oakTimber, {
      x: wx,
      y: baseH + 1.55,
      z: 1.78,
      rx: Math.PI / 2,
      sx: 1.15,
      sy: 0.36,
      sz: 1.15,
    });
    b.add(pieces.endSquare, SWATCH.sunGold, {
      x: wx,
      y: baseH + 1.08,
      z: 1.66,
      sx: 0.78,
      sy: 1.85,
      sz: 0.2,
    });
  }
  for (const side of [-1, 1]) {
    b.add(pieces.endHoleRounded, SWATCH.ashStone, {
      x: side * 2.42,
      y: baseH + 1.58,
      z: 0,
      rx: Math.PI / 2,
      ry: (side * Math.PI) / 2,
      sx: 1.2,
      sy: 0.36,
      sz: 1.2,
    });
    b.add(pieces.endSquare, SWATCH.windowGlass, {
      x: side * 2.3,
      y: baseH + 1.12,
      z: 0,
      sx: 0.2,
      sy: 1.8,
      sz: 0.8,
    });
  }

  // Symmetric A-frame pitched terracotta roof (two back-to-back slant-solid-b modules)
  const roofY = baseH + wallH - 0.04;
  const halfSpanZ = 2.25;
  b.add(pieces.slantSolidB, SWATCH.terracottaTile, {
    x: 0,
    y: roofY,
    z: -halfSpanZ * 0.5,
    ry: 0,
    sx: 5.75,
    sy: 2.15,
    sz: halfSpanZ,
  });
  b.add(pieces.slantSolidB, SWATCH.terracottaTile, {
    x: 0,
    y: roofY,
    z: halfSpanZ * 0.5,
    ry: Math.PI,
    sx: 5.75,
    sy: 2.15,
    sz: halfSpanZ,
  });

  // Stone chimney & medieval wall banner
  b.add(pieces.endSquare, SWATCH.deepAshStone, { x: 1.65, y: roofY + 0.9, z: -0.65, sx: 0.82, sy: 3.1, sz: 0.82 });
  b.add(pieces.bannerHigh, SWATCH.crimsonBrick, {
    x: -2.05,
    y: baseH + 0.85,
    z: 1.94,
    sx: 0.95,
    sy: 1.75,
    sz: 1.2,
    secondary: SWATCH.sunGold,
  });

  return b.build(true);
}

/** Prefab 2 — Two-Story Stone & Half-Timber Village Manor (석조 1층 아케이드 + 목재 골조 회벽 2층 + 긴 슬레이트 박공지붕). */
function assembleTimberManor(pieces: Record<PieceKey, RawPiece>): PrefabSpec {
  const b = new PrefabBuilder();
  const plinthH = pieces.straightWide.size.y * 2.0; // 1.0m stone plinth
  b.add(pieces.straightWide, SWATCH.deepAshStone, { y: 0, sx: 4.0, sy: 2.0, sz: 4.6 });

  // 1st floor stone masonry (6.5m x 2.6m x 4.3m) + corner rounded stone buttresses
  const floor1H = pieces.straightWide.size.y * 5.2; // 2.6m
  b.add(pieces.straightWide, SWATCH.cutLimestone, { y: plinthH, sx: 3.82, sy: 5.2, sz: 4.3 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.add(pieces.endRounded, SWATCH.ashStone, {
        x: sx * 3.05,
        y: 0,
        z: sz * 1.95,
        sx: 0.95,
        sy: 7.2,
        sz: 0.95,
      });
    }
  }
  // Double arched stone entryway on 1st floor
  for (const dx of [-1.25, 1.25]) {
    b.add(pieces.tunnel, SWATCH.ashStone, { x: dx, y: plinthH, z: 2.25, sx: 1.55, sy: 3.4, sz: 0.78 });
    b.add(pieces.endSquare, SWATCH.darkOak, { x: dx, y: plinthH + 0.05, z: 2.02, sx: 0.95, sy: 3.15, sz: 0.25 });
  }

  // Overhanging half-timbered 2nd floor (oak support-four-bottom frame + whitewash plaster + casement & rose windows)
  const floor2Y = plinthH + floor1H - 0.03;
  const floor2H = pieces.supportFourBottom.size.y * 5.4; // 2.7m
  b.add(pieces.straightWide, SWATCH.whitewash, { y: floor2Y, sx: 4.02, sy: 5.3, sz: 4.55 });
  for (const fx of [-1.72, 1.72]) {
    b.add(pieces.supportFourBottom, SWATCH.oakTimber, {
      x: fx,
      y: floor2Y,
      z: 0,
      sx: 3.55,
      sy: 5.4,
      sz: 4.72,
    });
  }
  for (const wx of [-2.05, 0, 2.05]) {
    const piece = wx === 0 ? pieces.endHoleRounded : pieces.endHoleSquare;
    b.add(piece, SWATCH.oakTimber, {
      x: wx,
      y: floor2Y + 1.45,
      z: 2.24,
      rx: Math.PI / 2,
      sx: 1.22,
      sy: 0.36,
      sz: 1.22,
    });
    b.add(pieces.endSquare, wx === 0 ? SWATCH.sunGold : SWATCH.windowGlass, {
      x: wx,
      y: floor2Y + 0.95,
      z: 2.12,
      sx: 0.82,
      sy: 1.9,
      sz: 0.2,
    });
  }

  // Long overhanging slate gable roof using two back-to-back slant-solid-long-a modules (rotated ±PI/2 so 2.0-unit length spans X!)
  const roofY = floor2Y + floor2H - 0.05;
  const halfDepthZ = 2.65;
  b.add(pieces.slantSolidLongA, SWATCH.slateRoof, {
    x: 0,
    y: roofY,
    z: -halfDepthZ * 0.5,
    ry: 0,
    sx: 7.45,
    sy: 3.1,
    sz: halfDepthZ * 0.5,
  });
  b.add(pieces.slantSolidLongA, SWATCH.slateRoof, {
    x: 0,
    y: roofY,
    z: halfDepthZ * 0.5,
    ry: Math.PI,
    sx: 7.45,
    sy: 3.1,
    sz: halfDepthZ * 0.5,
  });

  // Twin stone chimneys + royal blue manor banners
  for (const cx of [-2.2, 2.2]) {
    b.add(pieces.endSquare, SWATCH.ashStone, { x: cx, y: roofY + 1.05, z: -0.75, sx: 0.88, sy: 3.2, sz: 0.88 });
  }
  b.add(pieces.bannerHigh, SWATCH.royalCobalt, {
    x: 0,
    y: plinthH + 0.7,
    z: 2.38,
    sx: 1.05,
    sy: 2.0,
    sz: 1.2,
    secondary: SWATCH.sunGold,
  });

  return b.build(true);
}

/** Prefab 3 — Citadel Watchtower (팔각 석조 보루 기단 + 다단 석조 탑신 + 돌출 성벽 망루 + 고깔 첨탑 + 쌍깃발). */
function assembleCitadelWatchtower(pieces: Record<PieceKey, RawPiece>): PrefabSpec {
  const b = new PrefabBuilder();
  // Octagonal stone bastion base (two end-rounded rotated 0° and 45°)
  const plinthH = pieces.endRounded.size.y * 4.4; // 2.2m
  b.add(pieces.endRounded, SWATCH.deepAshStone, { y: 0, ry: 0, sx: 5.4, sy: 4.4, sz: 5.4 });
  b.add(pieces.endRounded, SWATCH.ashStone, { y: 0, ry: Math.PI / 4, sx: 5.2, sy: 4.45, sz: 5.2 });

  // Tier 1: Buttressed stone tower base
  let y = plinthH - 0.04;
  const tier1H = pieces.supportFourBottom.size.y * 6.4; // 3.2m
  b.add(pieces.supportFourBottom, SWATCH.ashStone, { y, sx: 4.4, sy: 6.4, sz: 4.4 });
  b.add(pieces.endRounded, SWATCH.cutLimestone, { y, ry: Math.PI / 4, sx: 3.85, sy: 6.4, sz: 3.85 });
  b.add(pieces.tunnel, SWATCH.deepAshStone, { x: 0, y: 0.4, z: 2.35, sx: 1.8, sy: 3.8, sz: 0.9 });
  y += tier1H - 0.04;

  // Tier 2 & Tier 3: Stacked octagonal watchtower shaft + illuminated arched arrow-slit windows
  for (let tier = 0; tier < 2; tier += 1) {
    const h = pieces.supportFourMiddle.size.y * 6.2; // 3.1m each
    const scale = 4.1 - tier * 0.25;
    b.add(pieces.supportFourMiddle, SWATCH.ashStone, { y, sx: scale, sy: 6.2, sz: scale });
    b.add(pieces.endRounded, SWATCH.creamPlaster, { y, ry: Math.PI / 4, sx: scale * 0.88, sy: 6.2, sz: scale * 0.88 });
    for (let dir = 0; dir < 4; dir += 1) {
      const ang = (dir * Math.PI) / 2;
      const r = scale * 0.46;
      b.add(pieces.endHoleRounded, SWATCH.deepAshStone, {
        x: Math.sin(ang) * r,
        y: y + 1.55,
        z: Math.cos(ang) * r,
        rx: Math.PI / 2,
        ry: ang,
        sx: 1.15,
        sy: 0.35,
        sz: 1.35,
      });
      b.add(pieces.endSquare, SWATCH.sunGold, {
        x: Math.sin(ang) * (r - 0.14),
        y: y + 1.0,
        z: Math.cos(ang) * (r - 0.14),
        ry: ang,
        sx: 0.72,
        sy: 2.0,
        sz: 0.22,
      });
    }
    y += h - 0.04;
  }

  // Tier 4: Overhanging battlement belfry crown (support-four-top)
  const crownH = pieces.supportFourTop.size.y * 4.0; // 2.8m
  b.add(pieces.supportFourTop, SWATCH.deepAshStone, { y, sx: 4.5, sy: 4.0, sz: 4.9 });
  b.add(pieces.supportFourTop, SWATCH.ashStone, { y, ry: Math.PI / 2, sx: 4.5, sy: 4.0, sz: 4.9 });
  for (const side of [-1, 1]) {
    b.add(pieces.bannerHigh, SWATCH.crimsonBrick, {
      x: side * 2.55,
      y: y + 0.35,
      z: 0,
      ry: (side * Math.PI) / 2,
      sx: 1.15,
      sy: 2.5,
      sz: 1.4,
      secondary: SWATCH.sunGold,
    });
  }
  y += crownH - 0.06;

  // Steep royal cobalt spire roof (two back-to-back slant-solid-d modules + golden finial)
  const halfSpireZ = 2.35;
  const spireH = pieces.slantSolidD.size.y * 2.35; // 4.7m
  b.add(pieces.slantSolidD, SWATCH.royalCobalt, {
    x: 0,
    y,
    z: -halfSpireZ * 0.5,
    ry: 0,
    sx: 4.7,
    sy: 2.35,
    sz: halfSpireZ,
  });
  b.add(pieces.slantSolidD, SWATCH.royalCobalt, {
    x: 0,
    y,
    z: halfSpireZ * 0.5,
    ry: Math.PI,
    sx: 4.7,
    sy: 2.35,
    sz: halfSpireZ,
  });
  b.add(pieces.endSquare, SWATCH.sunGold, { x: 0, y: y + spireH - 0.1, z: 0, sx: 0.55, sy: 1.4, sz: 0.55 });

  return b.build(true);
}

/** Prefab 4a — Gatehouse Pillar for High Overhead Stone-Timber Arch Gate. */
function assembleArchGateTower(pieces: Record<PieceKey, RawPiece>): PrefabSpec {
  const b = new PrefabBuilder();
  let y = 0;
  // Base bastion (footprint ~3.1m x 3.1m)
  const baseH = pieces.endRounded.size.y * 4.2; // 2.1m
  b.add(pieces.endRounded, SWATCH.deepAshStone, { y, sx: 3.1, sy: 4.2, sz: 3.1 });
  b.add(pieces.endRounded, SWATCH.ashStone, { y, ry: Math.PI / 4, sx: 3.0, sy: 4.2, sz: 3.0 });
  y += baseH - 0.04;

  // 3 stacked stone-timber pier tiers (9.9m)
  const tier1H = pieces.supportFourBottom.size.y * 6.6; // 3.3m
  b.add(pieces.supportFourBottom, SWATCH.ashStone, { y, sx: 2.75, sy: 6.6, sz: 2.75 });
  y += tier1H - 0.04;

  for (let i = 0; i < 2; i += 1) {
    const h = pieces.supportFourMiddle.size.y * 6.8; // 3.4m each
    b.add(pieces.supportFourMiddle, SWATCH.cutLimestone, { y, sx: 2.7, sy: 6.8, sz: 2.7 });
    b.add(pieces.endSquare, SWATCH.oakTimber, { y: y + h - 0.35, sx: 2.6, sy: 0.65, sz: 2.6 });
    y += h - 0.04;
  }

  // Capital battlement + mini spire cap (total height ~16.2m)
  const capH = pieces.supportFourTop.size.y * 3.1; // 2.17m
  b.add(pieces.supportFourTop, SWATCH.deepAshStone, { y, sx: 2.9, sy: 3.1, sz: 3.1 });
  y += capH - 0.05;
  b.add(pieces.slantSolidD, SWATCH.terracottaTile, { x: 0, y, z: -0.75, ry: 0, sx: 3.0, sy: 1.35, sz: 1.5 });
  b.add(pieces.slantSolidD, SWATCH.terracottaTile, { x: 0, y, z: 0.75, ry: Math.PI, sx: 3.0, sy: 1.35, sz: 1.5 });

  return b.build(true);
}

/** Prefab 4a (span) — Overhead Stone-Timber Arch Bridge (`Box3.min.y === 0`, placed at `y = roadY + 11.7m+`). */
function assembleArchGateSpan(pieces: Record<PieceKey, RawPiece>, spanWidth: number): PrefabSpec {
  const b = new PrefabBuilder();
  // Hanging royal double banners sit at y = 0..1.45m, main stone-timber lintel sits at y = 1.35m..3.3m -> whole span placed at >= roadY + 11.65m!
  const beamY = 1.35;
  b.add(pieces.straightWide, SWATCH.ashStone, {
    x: 0,
    y: beamY,
    z: 0,
    sx: spanWidth / pieces.straightWide.size.x,
    sy: 2.5,
    sz: 2.4,
  });
  b.add(pieces.straightWide, SWATCH.oakTimber, {
    x: 0,
    y: beamY + 1.2,
    z: 0,
    sx: (spanWidth + 0.8) / pieces.straightWide.size.x,
    sy: 1.1,
    sz: 2.65,
  });
  // Central arched keystone crest + pitched cap
  b.add(pieces.tunnel, SWATCH.cutLimestone, { x: 0, y: beamY + 1.65, z: 0, sx: 3.8, sy: 2.6, sz: 2.75 });
  b.add(pieces.slantSolidB, SWATCH.crimsonBrick, { x: 0, y: beamY + 3.15, z: -0.7, ry: 0, sx: 4.4, sy: 1.2, sz: 1.4 });
  b.add(pieces.slantSolidB, SWATCH.crimsonBrick, { x: 0, y: beamY + 3.15, z: 0.7, ry: Math.PI, sx: 4.4, sy: 1.2, sz: 1.4 });

  // Corbel brackets near left & right tower joints + festive hanging double banners (staying >= y=0 so clearance >= 11.65m!)
  for (const side of [-1, 1]) {
    b.add(pieces.supportFourTop, SWATCH.oakTimber, {
      x: side * (spanWidth * 0.42),
      y: 0.45,
      z: 0,
      sx: 2.4,
      sy: 1.6,
      sz: 2.35,
    });
    b.add(pieces.bannerHangingDouble, SWATCH.crimsonBrick, {
      x: side * (spanWidth * 0.22),
      y: 0,
      z: 0,
      sx: 1.65,
      sy: 1.55,
      sz: 2.55,
      secondary: SWATCH.sunGold,
    });
  }

  return b.build(true);
}

/** Castle curtain wall: two stacked wide modules + corner posts + Kenney banner, scaled from ~1m kit pieces. */
function assembleCastleWall(pieces: Record<PieceKey, RawPiece>): PrefabSpec {
  const b = new PrefabBuilder();
  const s = MODULE_SCALE;
  const moduleH = pieces.straightWide.size.y * s;
  b.add(pieces.straightWide, SWATCH.ashStone, { y: 0, sx: s, sy: s, sz: s });
  b.add(pieces.straight, SWATCH.cutLimestone, { y: moduleH - 0.02, sx: s * 1.02, sy: s, sz: s * 0.92 });
  const halfLen = pieces.straightWide.size.x * s * 0.48;
  for (const side of [-1, 1] as const) {
    b.add(pieces.supportFourBottom, SWATCH.deepAshStone, {
      x: side * halfLen,
      y: 0,
      sx: s * 0.92,
      sy: s * 2.15,
      sz: s * 0.92,
    });
    b.add(pieces.supportFourTop, SWATCH.ashStone, {
      x: side * halfLen,
      y: moduleH * 2.05,
      sx: s * 0.78,
      sy: s * 0.72,
      sz: s * 0.78,
    });
  }
  b.add(pieces.banner, SWATCH.crimsonBrick, {
    x: 0,
    y: moduleH * 0.72,
    z: pieces.straightWide.size.z * s * 0.52,
    sx: s * 1.15,
    sy: s * 1.55,
    sz: s,
    secondary: SWATCH.sunGold,
  });
  b.add(pieces.curveWide, SWATCH.cutLimestone, {
    y: moduleH * 1.92,
    sx: s * 0.62,
    sy: s * 0.55,
    sz: s * 0.62,
  });
  return b.build(true);
}

/** Roadside stone bridge / ramp cluster kept outside the racing lane. */
function assembleRoadsideBridge(pieces: Record<PieceKey, RawPiece>): PrefabSpec {
  const b = new PrefabBuilder();
  const s = MODULE_SCALE;
  b.add(pieces.rampLongSolidA, SWATCH.ashStone, { y: 0, sx: s, sy: s, sz: s });
  b.add(pieces.straightHole, SWATCH.cutLimestone, {
    y: pieces.rampLongSolidA.size.y * s * 0.92,
    sx: s * 1.05,
    sy: s * 0.85,
    sz: s,
  });
  b.add(pieces.bannerDouble, SWATCH.royalCobalt, {
    x: 0,
    y: pieces.rampLongSolidA.size.y * s * 0.55,
    z: pieces.rampLongSolidA.size.z * s * 0.42,
    sx: s,
    sy: s * 1.2,
    sz: s,
    secondary: SWATCH.sunGold,
  });
  return b.build(true);
}

/** Prefab 4b — Roadside Wooden Windmill House + Timber Scaffolding & Crate Cluster (fan rotor animated separately). */
function assembleWindmillAndScaffoldCluster(pieces: Record<PieceKey, RawPiece>): {
  spec: PrefabSpec;
  rotorLocalPos: THREE.Vector3;
  rotorGeometry: THREE.BufferGeometry;
} {
  const b = new PrefabBuilder();
  // Stone mill base + timber mill tower
  const baseH = pieces.endRounded.size.y * 3.6; // 1.8m
  b.add(pieces.endRounded, SWATCH.ashStone, { x: 0, y: 0, z: 0, sx: 3.4, sy: 3.6, sz: 3.4 });
  const bodyH = pieces.supportFourBottom.size.y * 6.0; // 3.0m
  b.add(pieces.supportFourBottom, SWATCH.oakTimber, { x: 0, y: baseH - 0.04, z: 0, sx: 2.9, sy: 6.0, sz: 2.9 });
  b.add(pieces.endRounded, SWATCH.creamPlaster, { x: 0, y: baseH - 0.04, z: 0, ry: Math.PI / 4, sx: 2.55, sy: 6.0, sz: 2.55 });

  // Standing wooden windmill A-frame mounted atop the stone-timber mill house (skip child "fan" so rotor spins live!)
  const millTopY = baseH + bodyH - 0.08;
  const fanScale = 4.5;
  b.add(pieces.fanStandingFour, SWATCH.oakTimber, {
    x: 0,
    y: millTopY,
    z: 0.55,
    ry: Math.PI, // face +Z toward road!
    sx: fanScale,
    sy: fanScale,
    sz: fanScale,
    skipNode: "fan",
  });

  // Adjacent roadside wooden scaffolding + stacked wooden supply crates + pennant banner
  b.add(pieces.supportFourBottom, SWATCH.oakTimber, { x: 2.95, y: 0, z: 0.3, sx: 2.1, sy: 4.2, sz: 2.1 });
  b.add(pieces.straightWide, SWATCH.beechWood, { x: 2.95, y: 2.08, z: 0.3, sx: 1.35, sy: 0.45, sz: 2.2 });
  // Crate cluster
  b.add(pieces.endSquare, SWATCH.oakTimber, { x: -2.45, y: 0, z: 0.65, ry: 0.18, sx: 1.25, sy: 2.2, sz: 1.25 });
  b.add(pieces.endSquare, SWATCH.beechWood, { x: -1.3, y: 0, z: 1.15, ry: -0.22, sx: 1.05, sy: 1.8, sz: 1.05 });
  b.add(pieces.endSquare, SWATCH.oakTimber, { x: -1.95, y: 1.08, z: 0.85, ry: 0.42, sx: 0.95, sy: 1.7, sz: 0.95 });
  b.add(pieces.bannerHigh, SWATCH.terracottaTile, {
    x: 3.9,
    y: 2.25,
    z: 0.3,
    sx: 0.9,
    sy: 2.0,
    sz: 1.1,
    secondary: SWATCH.sunGold,
  });

  const spec = b.build(true);

  // Extract & paint the rotating 4-blade windmill fan geometry centered around its local rotation pivot!
  const fanEntry = pieces.fanStandingFour.geometries.find((g) => g.name === "fan") ?? pieces.fanStandingFour.geometries[0];
  const rotorGeometry = paintPieceGeometry(fanEntry.geometry, SWATCH.creamPlaster, SWATCH.beechWood);
  rotorGeometry.scale(fanScale, fanScale, fanScale);
  rotorGeometry.rotateY(Math.PI);
  rotorGeometry.computeBoundingSphere();

  // In fan-standing-four.glb, child "fan" pivot is at (0, 0.5, -0.05); rotated Y by PI -> (0, 0.5, +0.05) * fanScale
  const rotorLocalPos = new THREE.Vector3(0, millTopY + 0.5 * fanScale, 0.55 + 0.05 * fanScale);
  return { spec, rotorLocalPos, rotorGeometry };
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

function isSpotFree(occupied: OccupiedCircle[], x: number, z: number, r: number, pad = 1.2): boolean {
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
  group.name = "village-medieval-theme";
  root.add(group);

  const alive = { current: true };
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const rotors: THREE.Object3D[] = [];

  const bakeInstances = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    matrices: THREE.Matrix4[],
    name: string,
  ): THREE.InstancedMesh | null => {
    ownedGeos.push(geometry);
    if (matrices.length === 0) return null;
    const inst = new THREE.InstancedMesh(geometry, material, matrices.length);
    inst.name = name;
    matrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = false;
    inst.receiveShadow = false;
    inst.userData.visualOnly = true;
    inst.computeBoundingSphere();
    inst.computeBoundingBox();
    group.add(inst);
    return inst;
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

    const paletteFromGltf = extractSharedPaletteTexture(loadedMap);
    const paletteTex = paletteFromGltf ?? (await loadTexture(VILLAGE_COLORMAP_PATH, false));
    paletteTex.colorSpace = THREE.SRGBColorSpace;
    paletteTex.magFilter = THREE.NearestFilter;
    paletteTex.minFilter = THREE.NearestFilter;
    paletteTex.needsUpdate = true;
    const sharedMat = new THREE.MeshStandardMaterial({
      map: paletteTex,
      roughness: 0.74,
      metalness: 0.04,
      envMapIntensity: 0.42,
      side: THREE.DoubleSide,
    });
    ownedMats.push(sharedMat);

    const pieces = Object.fromEntries(
      (Object.keys(loadedMap) as PieceKey[]).map((key) => [key, extractRawPiece(loadedMap[key])]),
    ) as Record<PieceKey, RawPiece>;

    // Assemble the modular prefabs (all Box3-snapped to min.y === 0)
    const cottagePrefab = assembleStoneCottage(pieces);
    const manorPrefab = assembleTimberManor(pieces);
    const watchtowerPrefab = assembleCitadelWatchtower(pieces);
    const gateTowerPrefab = assembleArchGateTower(pieces);
    const half = track.def.roadHalfWidth;
    const gateLat = half + OUTER_FENCE_OFFSET_M + MIN_FENCE_CLEAR_M + gateTowerPrefab.footprintRadius + 0.35;
    const gateSpanPrefab = assembleArchGateSpan(pieces, gateLat * 2 - 0.6);
    const windmillBundle = assembleWindmillAndScaffoldCluster(pieces);
    const castleWallPrefab = assembleCastleWall(pieces);
    const roadsideBridgePrefab = assembleRoadsideBridge(pieces);
    ownedGeos.push(windmillBundle.rotorGeometry);

    // Prepare pine & fence instanced geometries (bushy tree-large + tall alpine tree-tall-large)
    const pineEmeraldSource = pieces.treeLarge.geometries[0] ?? pieces.tree.geometries[0];
    const pineDeepSource = pieces.treeTallLarge.geometries[0] ?? pieces.treeTall.geometries[0];
    if (!pineEmeraldSource || !pineDeepSource) return null;
    const pineEmeraldGeo = paintPineGeometry(pineEmeraldSource.geometry, SWATCH.meadowEmerald, SWATCH.oakTimber);
    pineEmeraldGeo.computeBoundingBox();
    if (pineEmeraldGeo.boundingBox) pineEmeraldGeo.translate(0, -pineEmeraldGeo.boundingBox.min.y, 0);

    const pineDeepGeo = paintPineGeometry(pineDeepSource.geometry, SWATCH.pineGreen, SWATCH.darkOak);
    pineDeepGeo.computeBoundingBox();
    if (pineDeepGeo.boundingBox) pineDeepGeo.translate(0, -pineDeepGeo.boundingBox.min.y, 0);

    const fenceRailBuilder = new PrefabBuilder();
    fenceRailBuilder.add(pieces.supportTwoBottom, SWATCH.oakTimber, { sx: MODULE_SCALE, sy: MODULE_SCALE * 0.85, sz: MODULE_SCALE * 0.7 });
    fenceRailBuilder.add(pieces.supportTwoMiddle, SWATCH.oakTimber, { y: pieces.supportTwoBottom.size.y * MODULE_SCALE * 0.82, sx: MODULE_SCALE, sy: MODULE_SCALE * 0.8, sz: MODULE_SCALE * 0.7 });
    fenceRailBuilder.add(pieces.straightWide, SWATCH.ashStone, { y: 0, sx: MODULE_SCALE * 0.72, sy: MODULE_SCALE * 0.28, sz: MODULE_SCALE * 0.22 });
    const fenceRailPrefab = fenceRailBuilder.build(true);

    const fencePostBuilder = new PrefabBuilder();
    fencePostBuilder.add(pieces.endRounded, SWATCH.cutLimestone, { sx: 2.6, sy: 3.15, sz: 2.6 });
    fencePostBuilder.add(pieces.supportTwoTop, SWATCH.ashStone, { y: pieces.endRounded.size.y * 3.05, sx: 2.55, sy: 2.5, sz: 2.55 });
    const fencePostPrefab = fencePostBuilder.build(true);

    const sampleGrid = gridFor(track.samples);
    const occupied: OccupiedCircle[] = [];
    const dummy = new THREE.Object3D();

    // Reserve existing start-line mega-arch & props.ts grandstands so nothing overlaps them
    const startFrame = frameAt(track, START_LINE_S);
    for (const side of [-1, 1] as const) {
      occupied.push({
        x: startFrame.x + startFrame.nx * side * (half + 8),
        z: startFrame.z + startFrame.nz * side * (half + 8),
        r: 7.5,
      });
    }
    for (const gt of [0.08, 0.52]) {
      const gf = frameAt(track, gt * track.length);
      occupied.push({
        x: gf.x - gf.nx * (half + 22),
        z: gf.z - gf.nz * (half + 22),
        r: 12,
      });
    }

    let minWallEdgeClearanceM = Infinity;
    let minArchClearanceM = Infinity;
    let floatingCount = 0;
    let buriedCount = 0;

    const recordGroundAudit = (placedY: number, centerGroundY: number, minCornerY: number): void => {
      if (placedY - minCornerY > 0.08) floatingCount += 1;
      if (centerGroundY - placedY > 1.35) buriedCount += 1;
    };

    const stampMatrix = (x: number, y: number, z: number, yaw: number, sx = 1, sy = 1, sz = 1): THREE.Matrix4 => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      return dummy.matrix.clone();
    };

    const tryPlaceGroundPrefab = (
      s: number,
      side: 1 | -1,
      lateralFromCenter: number,
      yawOffset: number,
      prefab: PrefabSpec,
      maxSlope = 1.05,
      tallStructure = true,
      pad = 1.4,
    ): { x: number; y: number; z: number; yaw: number; frame: Frame } | null => {
      const frame = frameAt(track, s);
      const t = frame.s / track.length;
      if (nearPitT(track, t, 0.055)) return null;

      // Sightline safety: push tall structures back extra on the inside apex of turns
      const cross = turnCrossAt(track, s);
      const insideSign = cross > 0 ? -1 : 1;
      if (tallStructure && Math.abs(cross) > 0.11 && side === insideSign && lateralFromCenter < half + 15.5) {
        return null;
      }

      const x = frame.x + frame.nx * side * lateralFromCenter;
      const z = frame.z + frame.nz * side * lateralFromCenter;
      if (nearPitZone(track, x, z, prefab.footprintRadius + 4.5)) return null;
      if (!decorOutsideWalls(track, x, z, frame.y)) return null;

      const edgeClear = minRoadEdgeClearance(track, sampleGrid, x, z, prefab.footprintRadius);
      if (edgeClear < MIN_FENCE_CLEAR_M) return null;
      if (!isSpotFree(occupied, x, z, prefab.footprintRadius, pad)) return null;

      const roadYaw = Math.atan2(frame.tx, frame.tz);
      const faceRoadYaw = roadYaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2) + yawOffset;
      const ground = sampleFootprintGround(groundHeightAt, x, z, faceRoadYaw, prefab.halfX, prefab.halfZ);
      if (ground.maxY - ground.minY > maxSlope) return null;

      const y = ground.minY - 0.02;
      minWallEdgeClearanceM = Math.min(minWallEdgeClearanceM, edgeClear);
      recordGroundAudit(y, ground.centerY, ground.minY);
      occupied.push({ x, z, r: prefab.footprintRadius });
      return { x, y, z, yaw: faceRoadYaw, frame };
    };

    const gateTowerMatrices: THREE.Matrix4[] = [];
    const gateSpanMatrices: THREE.Matrix4[] = [];
    const watchtowerMatrices: THREE.Matrix4[] = [];
    const cottageMatrices: THREE.Matrix4[] = [];
    const manorMatrices: THREE.Matrix4[] = [];
    const windmillMatrices: THREE.Matrix4[] = [];
    const fenceRailMatrices: THREE.Matrix4[] = [];
    const fencePostMatrices: THREE.Matrix4[] = [];
    const castleWallMatrices: THREE.Matrix4[] = [];
    const roadsideBridgeMatrices: THREE.Matrix4[] = [];
    const pineEmeraldMatrices: THREE.Matrix4[] = [];
    const pineDeepMatrices: THREE.Matrix4[] = [];

    // 1. High Stone-Timber Arch Gates spanning the track (clearance strictly >= 11.6m > 11m+)
    for (const targetFrac of [0.232, 0.385, 0.712]) {
      let placedGate = false;
      for (const offsetM of [0, 14, -14, 26, -26]) {
        if (placedGate) break;
        const s = targetFrac * track.length + offsetM;
        const f = frameAt(track, s);
        const t = f.s / track.length;
        if (nearPitT(track, t, 0.06)) continue;
        const lx = f.x + f.nx * gateLat;
        const lz = f.z + f.nz * gateLat;
        const rx = f.x - f.nx * gateLat;
        const rz = f.z - f.nz * gateLat;
        if (nearPitZone(track, lx, lz, gateTowerPrefab.footprintRadius + 4)) continue;
        if (nearPitZone(track, rx, rz, gateTowerPrefab.footprintRadius + 4)) continue;

        const clearL = minRoadEdgeClearance(track, sampleGrid, lx, lz, gateTowerPrefab.footprintRadius);
        const clearR = minRoadEdgeClearance(track, sampleGrid, rx, rz, gateTowerPrefab.footprintRadius);
        if (clearL < MIN_FENCE_CLEAR_M || clearR < MIN_FENCE_CLEAR_M) continue;
        if (!isSpotFree(occupied, lx, lz, gateTowerPrefab.footprintRadius, 1.5)) continue;
        if (!isSpotFree(occupied, rx, rz, gateTowerPrefab.footprintRadius, 1.5)) continue;

        const yaw = Math.atan2(f.tx, f.tz);
        const gL = sampleFootprintGround(groundHeightAt, lx, lz, yaw, gateTowerPrefab.halfX, gateTowerPrefab.halfZ);
        const gR = sampleFootprintGround(groundHeightAt, rx, rz, yaw, gateTowerPrefab.halfX, gateTowerPrefab.halfZ);
        const yL = gL.minY - 0.02;
        const yR = gR.minY - 0.02;
        const roadSurfaceY = f.y + ROAD_SURFACE_LIFT;
        const spanBottomY = roadSurfaceY + ARCH_MIN_CLEARANCE_M;
        // Scale tower height slightly if terrain sits lower than road so towers always rise cleanly above the lintel
        const neededTopY = spanBottomY + 2.85;
        const syL = Math.max(1, (neededTopY - yL) / Math.max(1, gateTowerPrefab.size.y - 1.6));
        const syR = Math.max(1, (neededTopY - yR) / Math.max(1, gateTowerPrefab.size.y - 1.6));

        gateTowerMatrices.push(stampMatrix(lx, yL, lz, yaw, 1, syL, 1));
        gateTowerMatrices.push(stampMatrix(rx, yR, rz, yaw, 1, syR, 1));
        gateSpanMatrices.push(stampMatrix(f.x, spanBottomY, f.z, yaw, 1, 1, 1));

        minWallEdgeClearanceM = Math.min(minWallEdgeClearanceM, clearL, clearR);
        minArchClearanceM = Math.min(minArchClearanceM, spanBottomY - roadSurfaceY);
        recordGroundAudit(yL, gL.centerY, gL.minY);
        recordGroundAudit(yR, gR.centerY, gR.minY);
        occupied.push({ x: lx, z: lz, r: gateTowerPrefab.footprintRadius + 1.2 });
        occupied.push({ x: rx, z: rz, r: gateTowerPrefab.footprintRadius + 1.2 });
        placedGate = true;
      }
    }

    // 2. Citadel Watchtowers (hilltop overlooks & finish-line distant vista landmarks)
    const watchtowerSpots: [number, 1 | -1, number][] = [
      [0.985, 1, half + 20.5], // Finish-line vista citadel tower (left)
      [0.045, 1, half + 21.5], // Start/Finish straight distant citadel tower
      [0.255, -1, half + 19.5], // East sweep hillside keep
      [0.365, -1, half + 17.5], // Village Hill summit overlook tower
      [0.425, 1, half + 18.5], // Hill crest descent overlook tower
      [0.655, -1, half + 19.0], // S-curve valley overlook tower
      [0.745, 1, half + 18.5], // Meadow straight watchtower
    ];
    for (const [frac, side, lat] of watchtowerSpots) {
      for (const nudgeS of [0, 12, -12, 24]) {
        const placed = tryPlaceGroundPrefab(frac * track.length + nudgeS, side, lat, 0, watchtowerPrefab, 1.55, true, 2.0);
        if (placed) {
          watchtowerMatrices.push(stampMatrix(placed.x, placed.y, placed.z, placed.yaw));
          break;
        }
      }
    }

    // 3. Roadside Windmill & Wooden Scaffolding / Crate Clusters (live rotating windmill blades!)
    const windmillSpots: [number, 1 | -1, number][] = [
      [0.22, -1, half + 18.4],
      [0.35, 1, half + 18.8],
      [0.525, 1, half + 18.6],
      [0.675, -1, half + 18.7],
      [0.735, -1, half + 18.2],
    ];
    for (const [frac, side, lat] of windmillSpots) {
      if (lite && windmillMatrices.length >= 3) break;
      for (const nudgeS of [0, 10, -10, 18]) {
        const placed = tryPlaceGroundPrefab(frac * track.length + nudgeS, side, lat, 0, windmillBundle.spec, 1.5, true, 1.6);
        if (placed) {
          windmillMatrices.push(stampMatrix(placed.x, placed.y, placed.z, placed.yaw));
          const rotor = new THREE.Mesh(windmillBundle.rotorGeometry, sharedMat);
          rotor.castShadow = false;
          rotor.receiveShadow = false;
          rotor.userData.visualOnly = true;
          const worldPivot = windmillBundle.rotorLocalPos.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), placed.yaw);
          rotor.position.set(placed.x + worldPivot.x, placed.y + worldPivot.y, placed.z + worldPivot.z);
          rotor.rotation.y = placed.yaw;
          group.add(rotor);
          rotors.push(rotor);
          break;
        }
      }
    }

    // 4. Medieval Stone Cottages & 2-Story Timber Manors arranged in picturesque hillside village clusters
    const houseStep = lite ? 46 : 30;
    let houseIdx = 0;
    for (let s = 44; s < track.length - 36; s += houseStep) {
      for (const side of [1, -1] as const) {
        if ((houseIdx + (side > 0 ? 0 : 1)) % 3 === 2) continue;
        const isManor = houseIdx % 3 === 1;
        const prefab = isManor ? manorPrefab : cottagePrefab;
        const lat = half + 16.8 + (houseIdx % 3) * 3.1;
        const yawJitter = (((houseIdx * 37) % 9) - 4) * 0.035;
        const placed = tryPlaceGroundPrefab(s + (side > 0 ? 0 : 11), side, lat, yawJitter, prefab, 1.1, true, 1.6);
        houseIdx += 1;
        if (!placed) continue;
        const scale = HOUSE_SCALE + (houseIdx % 3) * 0.04;
        const mtx = stampMatrix(placed.x, placed.y, placed.z, placed.yaw, scale, scale, scale);
        if (isManor) manorMatrices.push(mtx);
        else cottageMatrices.push(mtx);
      }
    }

    // 4b. Castle curtain walls + roadside bridges on both shoulders, kept outside the racing lane and pit divider.
    const wallStep = lite ? 16 : 7.2;
    const wallLat = half + 11.6;
    for (let s = 32; s < track.length - 32; s += wallStep) {
      for (const side of [1, -1] as const) {
        const placed = tryPlaceGroundPrefab(s + (side > 0 ? 0 : 3.4), side, wallLat, 0, castleWallPrefab, 1.2, true, 0.85);
        if (!placed) continue;
        castleWallMatrices.push(stampMatrix(placed.x, placed.y, placed.z, placed.yaw));
      }
    }
    for (const frac of [0.29, 0.57, 0.83]) {
      for (const side of [1, -1] as const) {
        const placed = tryPlaceGroundPrefab(frac * track.length, side, half + 19.4, 0, roadsideBridgePrefab, 1.35, false, 1.8);
        if (!placed) continue;
        roadsideBridgeMatrices.push(stampMatrix(placed.x, placed.y, placed.z, placed.yaw));
      }
    }

    // 5. Stone & Timber Perimeter Fences following outside the outer safety barrier (`>= +3.35m` clear of fence)
    const fenceStep = lite ? 14 : 9.5;
    const fenceLat = half + OUTER_FENCE_OFFSET_M + MIN_FENCE_CLEAR_M + fenceRailPrefab.footprintRadius * 0.45 + 0.55;
    let fenceIdx = 0;
    for (let s = 26; s < track.length - 26; s += fenceStep) {
      const f = frameAt(track, s);
      const t = f.s / track.length;
      if (nearPitT(track, t, 0.055)) continue;
      for (const side of [1, -1] as const) {
        // Place perimeter walls along village clusters & outer curves while leaving gaps for natural forest vistas
        const cross = turnCrossAt(track, s);
        const isOuterCurve = (cross > 0.07 && side === 1) || (cross < -0.07 && side === -1);
        const inVillageBand = (t > 0.17 && t < 0.47) || (t > 0.68 && t < 0.94);
        if (!isOuterCurve && !inVillageBand) continue;

        const x = f.x + f.nx * side * fenceLat;
        const z = f.z + f.nz * side * fenceLat;
        if (nearPitZone(track, x, z, 4.5)) continue;
        if (!decorOutsideWalls(track, x, z, f.y)) continue;

        const clear = minRoadEdgeClearance(track, sampleGrid, x, z, fenceRailPrefab.halfZ + 0.25);
        if (clear < MIN_FENCE_CLEAR_M) continue;
        if (!isSpotFree(occupied, x, z, 1.35, 0.35)) continue;

        const yaw = Math.atan2(f.tx, f.tz);
        const g = sampleFootprintGround(groundHeightAt, x, z, yaw, 0.35, 1.4);
        if (g.maxY - g.minY > 0.95) continue;
        const y = g.minY - 0.02;
        fenceRailMatrices.push(stampMatrix(x, y, z, yaw + Math.PI / 2));
        minWallEdgeClearanceM = Math.min(minWallEdgeClearanceM, clear);
        recordGroundAudit(y, g.centerY, g.minY);

        if (fenceIdx % 2 === 0) {
          const px = x + f.tx * 1.85;
          const pz = z + f.tz * 1.85;
          const pClear = minRoadEdgeClearance(track, sampleGrid, px, pz, fencePostPrefab.footprintRadius);
          if (pClear >= MIN_FENCE_CLEAR_M) {
            const pg = groundHeightAt(px, pz);
            fencePostMatrices.push(stampMatrix(px, pg - 0.02, pz, yaw));
            minWallEdgeClearanceM = Math.min(minWallEdgeClearanceM, pClear);
          }
        }
        fenceIdx += 1;
      }
    }

    // 6. Background Pine Forest Groves (2 layered rows of lush emerald & deep-pine trees framing the hills)
    const treeStep = lite ? 20 : 12.5;
    let treeIdx = 0;
    for (let s = 14; s < track.length - 14; s += treeStep) {
      for (const side of [1, -1] as const) {
        for (const row of [0, 1] as const) {
          if (lite && row === 1 && treeIdx % 2 === 1) continue;
          const scale = (row === 0 ? 3.15 : 3.85) + ((treeIdx * 17) % 5) * 0.18;
          const treeRadius = 0.52 * scale;
          const baseLat = row === 0 ? half + 22.4 + ((treeIdx * 7) % 4) * 2.2 : half + 28.5 + ((treeIdx * 11) % 6) * 3.2;
          const cross = turnCrossAt(track, s);
          const insideSign = cross > 0 ? -1 : 1;
          const lat = Math.abs(cross) > 0.1 && side === insideSign ? baseLat + 5.5 : baseLat;

          const f = frameAt(track, s + row * 5.5 + (side > 0 ? 0 : 3.5));
          const t = f.s / track.length;
          if (row === 0 && nearPitT(track, t, 0.05)) continue;
          const x = f.x + f.nx * side * lat;
          const z = f.z + f.nz * side * lat;
          if (nearPitZone(track, x, z, treeRadius + 4.0)) continue;
          if (!decorOutsideWalls(track, x, z, f.y)) continue;

          const clear = minRoadEdgeClearance(track, sampleGrid, x, z, treeRadius);
          if (clear < MIN_FENCE_CLEAR_M) continue;
          if (!isSpotFree(occupied, x, z, treeRadius * 0.78, 0.65)) continue;

          const gy = groundHeightAt(x, z);
          const gMin = Math.min(
            gy,
            groundHeightAt(x + treeRadius * 0.5, z),
            groundHeightAt(x - treeRadius * 0.5, z),
            groundHeightAt(x, z + treeRadius * 0.5),
            groundHeightAt(x, z - treeRadius * 0.5),
          );
          if (gy - gMin > 0.85) continue;
          const y = gMin - 0.03;
          const yaw = ((treeIdx * 53) % 360) * (Math.PI / 180);
          const sy = scale * (0.95 + ((treeIdx * 13) % 5) * 0.05);
          const mtx = stampMatrix(x, y, z, yaw, scale, sy, scale);
          if ((treeIdx + row) % 2 === 0) pineEmeraldMatrices.push(mtx);
          else pineDeepMatrices.push(mtx);

          occupied.push({ x, z, r: treeRadius * 0.72 });
          minWallEdgeClearanceM = Math.min(minWallEdgeClearanceM, clear);
          recordGroundAudit(y, gy, gMin);
          treeIdx += 1;
        }
      }
    }

    bakeInstances(gateTowerPrefab.geometry, sharedMat, gateTowerMatrices, "village-arch-gate-towers");
    bakeInstances(gateSpanPrefab.geometry, sharedMat, gateSpanMatrices, "village-arch-gate-spans");
    bakeInstances(watchtowerPrefab.geometry, sharedMat, watchtowerMatrices, "village-citadel-watchtowers");
    bakeInstances(windmillBundle.spec.geometry, sharedMat, windmillMatrices, "village-windmills-scaffolds");
    bakeInstances(cottagePrefab.geometry, sharedMat, cottageMatrices, "village-stone-cottages");
    bakeInstances(manorPrefab.geometry, sharedMat, manorMatrices, "village-timber-manors");
    bakeInstances(castleWallPrefab.geometry, sharedMat, castleWallMatrices, "village-castle-walls");
    bakeInstances(roadsideBridgePrefab.geometry, sharedMat, roadsideBridgeMatrices, "village-roadside-bridges");
    bakeInstances(fenceRailPrefab.geometry, sharedMat, fenceRailMatrices, "village-perimeter-fences");
    bakeInstances(fencePostPrefab.geometry, sharedMat, fencePostMatrices, "village-perimeter-posts");
    bakeInstances(pineEmeraldGeo, sharedMat, pineEmeraldMatrices, "village-pines-emerald");
    bakeInstances(pineDeepGeo, sharedMat, pineDeepMatrices, "village-pines-deep");

    const audit: VillagePlacementAudit = {
      prefabs: {
        stoneCottages: cottageMatrices.length,
        timberManors: manorMatrices.length,
        citadelWatchtowers: watchtowerMatrices.length,
        stoneArchGates: gateSpanMatrices.length,
        windmillScaffoldClusters: windmillMatrices.length,
        castleWalls: castleWallMatrices.length,
        roadsideBridges: roadsideBridgeMatrices.length,
        perimeterFenceSegments: fenceRailMatrices.length + fencePostMatrices.length,
        pineTrees: pineEmeraldMatrices.length + pineDeepMatrices.length,
        moduleScale: MODULE_SCALE,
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
    update: (time: number) => {
      const spin = time * 1.35;
      for (let i = 0; i < rotors.length; i += 1) {
        rotors[i].rotation.z = spin + i * 0.7;
      }
    },
    dispose: () => {
      alive.current = false;
      // Detach before TrackView traverses root so shared gltfCache colormap texture is never disposed!
      group.removeFromParent();
      group.traverse((obj) => {
        const inst = obj as THREE.InstancedMesh;
        if (inst.isInstancedMesh) inst.dispose();
      });
      for (const geometry of ownedGeos) geometry.dispose();
      for (const material of ownedMats) material.dispose();
      ownedGeos.length = 0;
      ownedMats.length = 0;
      rotors.length = 0;
      group.clear();
    },
  };
}
