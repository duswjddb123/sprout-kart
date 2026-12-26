import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type CityPieceKey =
  | "factory"
  | "warehouse"
  | "office"
  | "clock"
  | "dome"
  | "spire"
  | "lowblock"
  | "tree"
  | "lamp"
  | "park";

export interface CityPiece {
  geometry: THREE.BufferGeometry;
  size: THREE.Vector3;
  halfX: number;
  halfZ: number;
  footprintRadius: number;
}

const WALL = 0x6b7280;
const WALL_LIT = 0x9ca3af;
const WALL_DARK = 0x4b5563;
const CHARCOAL = 0x374151;
const SLATE = 0x4b5268;
const ORANGE = 0xf59e0b;
const ORANGE_DEEP = 0xd97706;
const BLUE = 0x3b82f6;
const BLUE_DEEP = 0x1d4ed8;
const WINDOW = 0x1f2937;
const GLASS = 0x93c5fd;
const CREAM = 0xf4efe6;
const TRUNK = 0x6b4f3a;
const LEAF = 0x3f5a3c;
const LEAF_LIT = 0x4b6a46;
const LAMP = 0xffe0b4;
const LAWN = 0x3f5a3c;
const HEDGE = 0x4b6a46;

function paint(geometry: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const count = geometry.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  const tint = new THREE.Color(color);
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  if (!geometry.getAttribute("uv")) {
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
  return geometry;
}

function stamp(
  parts: THREE.BufferGeometry[],
  geometry: THREE.BufferGeometry,
  color: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): void {
  const geom = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  geom.scale(sx, sy, sz);
  if (rx) geom.rotateX(rx);
  if (ry) geom.rotateY(ry);
  if (rz) geom.rotateZ(rz);
  geom.translate(x, y, z);
  parts.push(paint(geom, color));
  if (geom !== geometry) geometry.dispose();
}

function box(
  parts: THREE.BufferGeometry[],
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  color: number,
  rx = 0,
  ry = 0,
  rz = 0,
): void {
  stamp(parts, new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
}

function cyl(
  parts: THREE.BufferGeometry[],
  rTop: number,
  rBot: number,
  h: number,
  x: number,
  y: number,
  z: number,
  color: number,
  segs = 10,
  rx = 0,
  ry = 0,
  rz = 0,
): void {
  stamp(parts, new THREE.CylinderGeometry(rTop, rBot, h, segs), color, x, y, z, rx, ry, rz);
}

function finish(parts: THREE.BufferGeometry[]): CityPiece {
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error("city piece merge failed");
  merged.computeBoundingBox();
  const box3 = merged.boundingBox ?? new THREE.Box3();
  if (Number.isFinite(box3.min.y) && Math.abs(box3.min.y) > 1e-4) {
    merged.translate(0, -box3.min.y, 0);
    merged.computeBoundingBox();
  }
  merged.computeBoundingSphere();
  const size = new THREE.Vector3();
  (merged.boundingBox ?? box3).getSize(size);
  const fitted = merged.boundingBox ?? box3;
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

function addWindows(parts: THREE.BufferGeometry[], width: number, depth: number, y: number, cols: number, color = GLASS): void {
  const span = width * 0.72;
  for (let i = 0; i < cols; i += 1) {
    const x = -span * 0.5 + (span * (i + 0.5)) / cols;
    box(parts, 0.72, 1.05, 0.12, x, y, depth * 0.5 + 0.04, color);
    box(parts, 0.86, 0.12, 0.16, x, y + 0.62, depth * 0.5 + 0.05, CHARCOAL);
    cyl(parts, 0.36, 0.36, 0.12, x, y + 0.58, depth * 0.5 + 0.05, CHARCOAL, 8, Math.PI / 2);
  }
}

function addParapet(parts: THREE.BufferGeometry[], width: number, depth: number, y: number, color: number): void {
  box(parts, width + 0.18, 0.38, 0.18, 0, y, depth * 0.5, color);
  box(parts, width + 0.18, 0.38, 0.18, 0, y, -depth * 0.5, color);
  box(parts, 0.18, 0.38, depth + 0.18, width * 0.5, y, 0, color);
  box(parts, 0.18, 0.38, depth + 0.18, -width * 0.5, y, 0, color);
}

function addGable(parts: THREE.BufferGeometry[], width: number, depth: number, y: number, color: number): void {
  box(parts, width + 0.4, 0.18, depth * 0.62, 0, y + 0.55, depth * 0.18, color, 0.52);
  box(parts, width + 0.4, 0.18, depth * 0.62, 0, y + 0.55, -depth * 0.18, color, -0.52);
  box(parts, width * 0.18, 1.15, 0.16, 0, y + 0.42, depth * 0.5 + 0.02, WALL_LIT);
}

function makeFactory(): CityPiece {
  const parts: THREE.BufferGeometry[] = [];
  box(parts, 8.4, 6.4, 6.6, 0, 3.2, 0, WALL);
  box(parts, 8.6, 0.28, 6.8, 0, 6.5, 0, SLATE);
  addParapet(parts, 8.4, 6.6, 6.78, CHARCOAL);
  addWindows(parts, 8.4, 6.6, 2.5, 4);
  addWindows(parts, 8.4, 6.6, 4.6, 4, WINDOW);
  box(parts, 2.2, 2.6, 0.16, 0, 1.3, 3.38, CHARCOAL);
  cyl(parts, 0.42, 0.5, 4.8, 2.8, 8.6, -1.6, WALL_DARK, 8);
  cyl(parts, 0.5, 0.5, 0.28, 2.8, 11.05, -1.6, ORANGE, 8);
  box(parts, 1.6, 0.7, 1.6, -2.4, 6.95, 1.4, ORANGE_DEEP);
  return finish(parts);
}

function makeWarehouse(): CityPiece {
  const parts: THREE.BufferGeometry[] = [];
  box(parts, 9.2, 5.2, 6.2, 0, 2.6, 0, WALL_DARK);
  addGable(parts, 9.2, 6.2, 5.2, ORANGE);
  addWindows(parts, 9.2, 6.2, 2.4, 5, WINDOW);
  box(parts, 2.8, 2.8, 0.18, 0, 1.4, 3.18, CHARCOAL);
  box(parts, 9.4, 0.22, 1.1, 0, 0.2, 3.4, SLATE);
  box(parts, 1.1, 1.4, 0.9, 3.4, 5.9, -1.8, WALL);
  return finish(parts);
}

function makeOffice(): CityPiece {
  const parts: THREE.BufferGeometry[] = [];
  box(parts, 7.2, 11.4, 6.4, 0, 5.7, 0, WALL_LIT);
  box(parts, 7.4, 0.22, 6.6, 0, 3.6, 0, BLUE);
  box(parts, 7.4, 0.22, 6.6, 0, 7.2, 0, BLUE);
  addWindows(parts, 7.2, 6.4, 2.3, 4);
  addWindows(parts, 7.2, 6.4, 5.4, 4);
  addWindows(parts, 7.2, 6.4, 8.6, 4);
  addParapet(parts, 7.2, 6.4, 11.55, CHARCOAL);
  box(parts, 1.8, 1.1, 1.8, -1.8, 12.15, -1.2, SLATE);
  cyl(parts, 0.55, 0.55, 0.7, 2.1, 12.05, 1.3, BLUE_DEEP, 8);
  return finish(parts);
}

function makeClock(): CityPiece {
  const parts: THREE.BufferGeometry[] = [];
  box(parts, 7.6, 8.2, 6.5, 0, 4.1, 0, WALL);
  addWindows(parts, 7.6, 6.5, 2.6, 4);
  addWindows(parts, 7.6, 6.5, 5.6, 4, WINDOW);
  addGable(parts, 7.6, 6.5, 8.2, SLATE);
  box(parts, 2.5, 7.4, 2.5, 0, 11.4, 1.4, WALL_LIT);
  cyl(parts, 0.95, 0.95, 0.16, 0, 13.3, 2.72, CREAM, 16, Math.PI / 2);
  cyl(parts, 0.72, 0.72, 0.08, 0, 13.3, 2.82, CHARCOAL, 16, Math.PI / 2);
  box(parts, 0.08, 0.52, 0.06, 0, 13.42, 2.88, ORANGE);
  box(parts, 0.38, 0.08, 0.06, 0.12, 13.3, 2.88, ORANGE);
  stamp(parts, new THREE.ConeGeometry(1.7, 2.2, 4), ORANGE_DEEP, 0, 16.2, 1.4, 0, Math.PI / 4, 0);
  return finish(parts);
}

function makeDome(): CityPiece {
  const parts: THREE.BufferGeometry[] = [];
  box(parts, 8.0, 7.4, 7.0, 0, 3.7, 0, WALL_LIT);
  addWindows(parts, 8.0, 7.0, 2.5, 4);
  addWindows(parts, 8.0, 7.0, 5.3, 4);
  addParapet(parts, 8.0, 7.0, 7.55, CHARCOAL);
  cyl(parts, 2.15, 2.25, 1.3, 0, 8.3, 0, WALL, 12);
  stamp(parts, new THREE.SphereGeometry(2.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), ORANGE, 0, 8.85, 0);
  cyl(parts, 0.18, 0.22, 1.1, 0, 11.15, 0, CHARCOAL, 8);
  box(parts, 0.7, 0.18, 0.18, 0, 11.7, 0, ORANGE);
  return finish(parts);
}

function makeSpire(): CityPiece {
  const parts: THREE.BufferGeometry[] = [];
  box(parts, 7.4, 7.8, 6.6, 0, 3.9, 0, WALL_DARK);
  addWindows(parts, 7.4, 6.6, 2.5, 4, WINDOW);
  addWindows(parts, 7.4, 6.6, 5.4, 4);
  addGable(parts, 7.4, 6.6, 7.8, BLUE_DEEP);
  box(parts, 2.1, 6.6, 2.1, 2.3, 10.6, 1.8, WALL);
  stamp(parts, new THREE.ConeGeometry(1.45, 3.4, 8), BLUE, 2.3, 15.5, 1.8);
  cyl(parts, 0.38, 0.46, 3.8, -2.5, 9.6, -1.7, CHARCOAL, 8);
  box(parts, 1.4, 2.2, 0.14, 0, 1.2, 3.38, CHARCOAL);
  return finish(parts);
}

function makeLowblock(): CityPiece {
  const parts: THREE.BufferGeometry[] = [];
  box(parts, 6.2, 4.2, 5.2, 0, 2.1, 0, WALL);
  addWindows(parts, 6.2, 5.2, 2.2, 3);
  addParapet(parts, 6.2, 5.2, 4.35, SLATE);
  box(parts, 1.5, 1.8, 0.12, 0, 0.95, 2.66, CHARCOAL);
  return finish(parts);
}

function makeTree(): CityPiece {
  const parts: THREE.BufferGeometry[] = [];
  cyl(parts, 0.16, 0.22, 1.8, 0, 0.9, 0, TRUNK, 6);
  stamp(parts, new THREE.IcosahedronGeometry(1.15, 0), LEAF, 0, 2.35, 0);
  stamp(parts, new THREE.IcosahedronGeometry(0.82, 0), LEAF_LIT, 0.45, 2.85, 0.2);
  return finish(parts);
}

function makeLamp(): CityPiece {
  const parts: THREE.BufferGeometry[] = [];
  cyl(parts, 0.08, 0.11, 4.4, 0, 2.2, 0, CHARCOAL, 6);
  box(parts, 0.7, 0.08, 0.08, 0.28, 4.35, 0, SLATE);
  box(parts, 0.32, 0.16, 0.22, 0.58, 4.22, 0, LAMP);
  return finish(parts);
}

function makePark(): CityPiece {
  const parts: THREE.BufferGeometry[] = [];
  cyl(parts, 3.1, 3.1, 0.16, 0, 0.08, 0, LAWN, 12);
  box(parts, 5.6, 0.55, 0.38, 0, 0.36, 2.5, HEDGE);
  box(parts, 5.6, 0.55, 0.38, 0, 0.36, -2.5, HEDGE);
  box(parts, 0.38, 0.55, 5.0, 2.5, 0.36, 0, HEDGE);
  box(parts, 0.38, 0.55, 5.0, -2.5, 0.36, 0, HEDGE);
  return finish(parts);
}

export function buildCityPieces(): Record<CityPieceKey, CityPiece> {
  return {
    factory: makeFactory(),
    warehouse: makeWarehouse(),
    office: makeOffice(),
    clock: makeClock(),
    dome: makeDome(),
    spire: makeSpire(),
    lowblock: makeLowblock(),
    tree: makeTree(),
    lamp: makeLamp(),
    park: makePark(),
  };
}

export const CITY_BUILDING_KEYS: CityPieceKey[] = ["factory", "warehouse", "office", "clock", "dome", "spire"];
