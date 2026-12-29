import * as THREE from "three";
import { PIT_ROAD_WIDTH, SHORTCUT_HALF_WIDTH, TERRAIN_CARVE_DEPTH } from "../../config/constants";
import {
  createProceduralNoise,
  fbm2D,
  fbm3D,
  ridgeNoise2D,
  ridgeNoise3D,
  smoothstep,
  type ProceduralNoise,
} from "../../utils/proceduralNoise";
import { pitApproachWidthOf, pitForkShift, pitOuterWiden, pitSurfaceY } from "../pitHub";
import type { MeshStore } from "../props";
import { inIceLoopRail } from "./iceLoop";
import { frameAt, tInRange, type TrackRuntime } from "./trackData";

export const ICE_COAST_SEED = 0x1ce5a7;

export const ICE_TERRAIN = {
  segments: 112,
  segmentsLite: 80,
  driftFrequency: 0.032,
  driftAmplitude: 1.35,
  driftOctaves: 3,
  ridgeFrequency: 0.0115,
  ridgeAmplitude: 52,
  ridgeOctaves: 4,
  coastFrequency: 0.0075,
  cliffStart: 34,
  cliffFull: 82,
  waterGapAbove: 1.1,
  waterGapBelow: 2.2,
} as const;

export const ICE_ROCK = {
  ridgeFrequency: 1.35,
  ridgeAmplitude: 0.7,
  detailFrequency: 5.2,
  detailAmplitude: 0.08,
  warpFrequency: 0.8,
  warpAmplitude: 0.18,
} as const;

const SNOW_LOW = new THREE.Color(0xeef7ff);
const SNOW_HIGH = new THREE.Color(0xffffff);
const CLIFF_LIGHT = new THREE.Color(0x64b8f0);
const CLIFF_DARK = new THREE.Color(0x2474b5);
const DEEP_BLUE = new THREE.Color(0x14426b);

const noise: ProceduralNoise = createProceduralNoise(ICE_COAST_SEED);

interface Guard {
  x: number;
  y: number;
  z: number;
  radius: number;
  nx: number;
  nz: number;
}

export interface IcePad {
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface IceTerrainView {
  groundHeightAt: (x: number, z: number) => number;
  waterY: number;
}

const terrains = new WeakMap<TrackRuntime, IceTerrainView>();

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function collectGuards(track: TrackRuntime, halfW: number): Guard[] {
  const guards: Guard[] = [];
  const half = track.def.roadHalfWidth;
  const loop = track.iceLoop;
  const inside = (x: number, z: number): boolean => Math.abs(x) < halfW + 120 && Math.abs(z) < halfW + 120;
  const push = (x: number, y: number, z: number, radius: number, nx = 1, nz = 0): void => {
    if (inside(x, z)) guards.push({ x, y, z, radius, nx, nz });
  };

  for (let i = 0; i < track.samples.length; i += 2) {
    const frame = track.samples[i];
    const bound = track.boundaries[i];
    const edge = Math.max(half, bound ? Math.abs(bound.leftOffset) : 0, bound ? Math.abs(bound.rightOffset) : 0);
    const y = loop && inIceLoopRail(track, frame.s) ? Math.min(frame.y, loop.entryY) : frame.y;
    const t = frame.s / track.length;
    const pitZone = track.pits.some((pit) => tInRange(t, pit.t0 - 0.03, pit.t1 + 0.03));
    push(frame.x, y, frame.z, edge + (pitZone ? 6 : 3.4), frame.nx, frame.nz);
    if (bound?.hasLeftSeal) push(bound.leftSealX, y, bound.leftSealZ, 3);
    if (bound?.hasRightSeal) push(bound.rightSealX, y, bound.rightSealZ, 3);
  }

  if (track.shortcut) {
    for (const frame of track.shortcut.samples) push(frame.x, frame.y, frame.z, SHORTCUT_HALF_WIDTH + 3.4, frame.nx, frame.nz);
  }

  const approachHalf = pitApproachWidthOf(track) * 0.5;
  for (const lane of track.pitLanes) {
    for (let i = 0; i < lane.approachSamples.length; i += 2) {
      const sample = lane.approachSamples[i];
      push(sample.x, sample.y, sample.z, approachHalf + 6, sample.nx, sample.nz);
    }
    const end = lane.approachSamples[lane.approachSamples.length - 1];
    if (end) push(end.x, end.y, end.z, approachHalf + 14, end.nx, end.nz);
    for (const list of [lane.entrySamples, lane.exitSamples]) {
      for (const sample of list) push(sample.x, sample.y, sample.z, PIT_ROAD_WIDTH * 0.5 + 5, sample.nx, sample.nz);
    }
    const side = lane.entrySide === "left" ? 1 : -1;
    const mouthS = lane.entryTrackT * track.length - lane.approachLength;
    for (let along = 0; along <= lane.approachLength; along += 3) {
      const frame = frameAt(track, mouthS + along);
      const lat = side * (half + pitOuterWiden(along, track) + pitForkShift(track));
      push(frame.x + frame.nx * lat, frame.y, frame.z + frame.nz * lat, 6, frame.nx, frame.nz);
    }
  }

  const hub = track.pitNetwork?.hub ?? track.pitHub;
  if (hub) push(hub.center.x, hub.groundY, hub.center.z, hub.radius + 8);

  for (const ramp of track.ramps) push(ramp.x, ramp.y, ramp.z, Math.max(ramp.width, ramp.length) * 0.5 + 3, ramp.nx, ramp.nz);

  const walls = track.solidWalls.segments;
  for (let i = 0; i < walls.length; i += 1) {
    const wall = walls[i];
    if (wall.source === "main") continue;
    const x = (wall.x1 + wall.x2) * 0.5;
    const z = (wall.z1 + wall.z2) * 0.5;
    let y = wall.yMin + 1.15;
    if (loop && y > loop.entryY + 12 && Math.hypot(x - loop.entryX, z - loop.entryZ) < loop.radius * 3 + 40) y = loop.entryY;
    push(x, y, z, Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1) * 0.5 + 3.2);
  }
  return guards;
}

function paintIce(out: THREE.Color, normalY: number, height01: number, deep: number, snowBias = 0): THREE.Color {
  const h = Math.min(1, Math.max(0, height01));
  const snow = smoothstep(0.58 - snowBias, 0.84 - snowBias, normalY);
  out.copy(CLIFF_DARK).lerp(CLIFF_LIGHT, smoothstep(0.05, 0.85, h));
  const sr = mix(SNOW_LOW.r, SNOW_HIGH.r, h);
  const sg = mix(SNOW_LOW.g, SNOW_HIGH.g, h);
  const sb = mix(SNOW_LOW.b, SNOW_HIGH.b, h);
  out.setRGB(mix(out.r, sr, snow), mix(out.g, sg, snow), mix(out.b, sb, snow));
  return out.lerp(DEEP_BLUE, deep);
}

export function createIceMaterial(kind: "terrain" | "rock" = "rock"): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: kind === "terrain" ? 0.62 : 0.38,
    metalness: kind === "terrain" ? 0.02 : 0.06,
    emissive: 0x1d4f7c,
    emissiveIntensity: kind === "terrain" ? 0.1 : 0.16,
    envMapIntensity: 0.28,
    polygonOffset: kind === "terrain",
    polygonOffsetFactor: kind === "terrain" ? 1 : 0,
    polygonOffsetUnits: kind === "terrain" ? 1 : 0,
  });
}

export function buildIceTerrain(
  store: MeshStore,
  root: THREE.Object3D,
  track: TrackRuntime,
  width: number,
  waterY: number,
  lite: boolean,
  pads: IcePad[] = [],
): IceTerrainView {
  const segs = lite ? ICE_TERRAIN.segmentsLite : ICE_TERRAIN.segments;
  const cols = segs + 1;
  const halfW = width * 0.5;
  const cell = width / segs;
  const guards = collectGuards(track, halfW);

  const count = cols * cols;
  const margin = cell * 1.42 + 1;
  const influence = 100;
  const heights = new Float32Array(count);
  const caps = new Float32Array(count).fill(Infinity);
  const clears = new Float32Array(count).fill(Infinity);
  const wSums = new Float32Array(count);
  const ySums = new Float32Array(count);
  const seabed = waterY - 3.4;
  const landFloor = waterY + ICE_TERRAIN.waterGapAbove;

  // Stamp each protected footprint into the grid once.
  const lowest = new Map<number, Guard>();
  for (const guard of guards) {
    const k = (Math.floor(guard.x / 14) + 256) * 512 + Math.floor(guard.z / 14) + 256;
    const held = lowest.get(k);
    if (!held) lowest.set(k, { ...guard });
    else {
      held.y = Math.min(held.y, guard.y);
      held.radius = Math.max(held.radius, guard.radius);
    }
  }
  const stamps: { guard: Guard; span: number; pad: number }[] = [];
  for (const guard of guards) stamps.push({ guard, span: 30, pad: 0 });
  for (const guard of lowest.values()) stamps.push({ guard, span: influence, pad: 10 });
  for (const { guard, span, pad } of stamps) {
    const reach = guard.radius + pad + span;
    const x0 = Math.max(0, Math.floor((guard.x - reach + halfW) / cell));
    const x1 = Math.min(segs, Math.ceil((guard.x + reach + halfW) / cell));
    const z0 = Math.max(0, Math.floor((guard.z - reach + halfW) / cell));
    const z1 = Math.min(segs, Math.ceil((guard.z + reach + halfW) / cell));
    const floor = guard.y - TERRAIN_CARVE_DEPTH;
    for (let iz = z0; iz <= z1; iz += 1) {
      const dz = -halfW + iz * cell - guard.z;
      for (let ix = x0; ix <= x1; ix += 1) {
        const dx = -halfW + ix * cell - guard.x;
        const c = Math.sqrt(dx * dx + dz * dz) - guard.radius;
        if (c > span) continue;
        const index = iz * cols + ix;
        if (c < clears[index]) clears[index] = c;
        const d = c - margin - pad * smoothstep(18, 30, c);
        const allow = d <= 0
          ? floor
          : floor + smoothstep(0, 12, d) * 2.6 + smoothstep(10, influence - margin, d) * 90;
        if (allow < caps[index]) caps[index] = allow;
        if ((pad === 0 || c > 30) && c < 70) {
          const q = Math.max(0, c) + 5;
          const w = 1 / (q * q * q);
          wSums[index] += w;
          ySums[index] += guard.y * w;
        }
      }
    }
  }

  // Extend the clearance field past the stamped radius.
  const diag = cell * Math.SQRT2;
  for (let iz = 0; iz <= segs; iz += 1) {
    for (let ix = 0; ix <= segs; ix += 1) {
      const i = iz * cols + ix;
      if (ix > 0) clears[i] = Math.min(clears[i], clears[i - 1] + cell);
      if (iz > 0) {
        clears[i] = Math.min(clears[i], clears[i - cols] + cell);
        if (ix > 0) clears[i] = Math.min(clears[i], clears[i - cols - 1] + diag);
        if (ix < segs) clears[i] = Math.min(clears[i], clears[i - cols + 1] + diag);
      }
    }
  }
  for (let iz = segs; iz >= 0; iz -= 1) {
    for (let ix = segs; ix >= 0; ix -= 1) {
      const i = iz * cols + ix;
      if (ix < segs) clears[i] = Math.min(clears[i], clears[i + 1] + cell);
      if (iz < segs) {
        clears[i] = Math.min(clears[i], clears[i + cols] + cell);
        if (ix < segs) clears[i] = Math.min(clears[i], clears[i + cols + 1] + diag);
        if (ix > 0) clears[i] = Math.min(clears[i], clears[i + cols - 1] + diag);
      }
    }
  }

  const driftOpts = { octaves: ICE_TERRAIN.driftOctaves, frequency: ICE_TERRAIN.driftFrequency, gain: 0.45 };
  const ridgeOpts = { octaves: ICE_TERRAIN.ridgeOctaves, frequency: ICE_TERRAIN.ridgeFrequency, sharpness: 2 };
  const broadOpts = { octaves: 2, frequency: 0.006 };
  const coastOpts = { octaves: 2, frequency: ICE_TERRAIN.coastFrequency };
  const pitSpots = track.pitLanes.flatMap((lane) => lane.approachSamples.filter((_, i) => i % 4 === 0));

  for (let iz = 0; iz <= segs; iz += 1) {
    const z = -halfW + iz * cell;
    for (let ix = 0; ix <= segs; ix += 1) {
      const x = -halfW + ix * cell;
      const index = iz * cols + ix;
      const clear = clears[index];
      const wSum = wSums[index];
      const localY = mix(wSum > 0 ? ySums[index] / wSum : 0, 0, smoothstep(30, 70, clear));

      const safeMask = smoothstep(margin, margin + 12, clear);
      const drift = fbm2D(noise, x, z, driftOpts) * ICE_TERRAIN.driftAmplitude * safeMask;
      const shelf = Math.max(landFloor + 0.4, localY - 0.3) + drift;

      const cliffMask = smoothstep(ICE_TERRAIN.cliffStart, ICE_TERRAIN.cliffFull, clear);
      const rim = smoothstep(halfW * 0.8, halfW * 0.93, Math.max(Math.abs(x), Math.abs(z)));
      let land = shelf;
      if (cliffMask > 0 || rim > 0) {
        const warp = fbm2D(noise, x + 311, z - 127, broadOpts) * 18;
        const ridge = ridgeNoise2D(noise, x + warp, z - warp, ridgeOpts);
        const broad = fbm2D(noise, x - 503, z + 211, broadOpts) * 0.5 + 0.5;
        const crest = Math.min(1, Math.max(0, (ridge - 0.08) * 1.6));
        const mountain = (crest * ICE_TERRAIN.ridgeAmplitude + broad * 6) * cliffMask;
        land += Math.max(mountain, rim * (10 + crest * 34));
      }

      const bayBand = smoothstep(30, 40, clear) * (1 - smoothstep(105, 150, clear)) * (1 - rim);
      let y = land;
      if (bayBand > 0) {
        const coast = fbm2D(noise, x + 977, z + 431, coastOpts);
        const bay = smoothstep(-0.06, 0.1, coast) * bayBand;
        y = mix(land, seabed, smoothstep(0.25, 0.7, bay));
      }

      for (const pad of pads) {
        const pd = Math.hypot(pad.x - x, pad.z - z) - pad.radius;
        if (pd > 16) continue;
        const padY = Math.max(landFloor, pad.y - 0.12);
        y = mix(y, padY, 1 - smoothstep(cell * 0.7, 16, pd));
      }

      if (pitSpots.some((spot) => Math.abs(spot.x - x) < 20 && Math.abs(spot.z - z) < 20)) {
        const pitY = pitSurfaceY(track, x, z);
        if (pitY !== null) caps[index] = Math.min(caps[index], pitY - TERRAIN_CARVE_DEPTH);
      }
      heights[index] = Math.min(y, caps[index]);
    }
  }

  // Clamp every grid cell that touches a protected footprint.
  const clampCell = (px: number, pz: number, floor: number): void => {
    const gx = (px + halfW) / cell;
    const gz = (pz + halfW) / cell;
    if (gx < 0 || gz < 0 || gx >= segs || gz >= segs) return;
    const a = Math.floor(gz) * cols + Math.floor(gx);
    for (let k = 0; k < 4; k += 1) {
      const v = a + (k & 1) + (k >> 1) * cols;
      if (heights[v] > floor) heights[v] = floor;
      if (caps[v] > floor) caps[v] = floor;
    }
  };
  const half = track.def.roadHalfWidth + 3.4;
  for (const frame of track.samples) {
    const y = track.iceLoop && inIceLoopRail(track, frame.s) ? Math.min(frame.y, track.iceLoop.entryY) : frame.y;
    for (let lat = -half; lat <= half; lat += 2.5) clampCell(frame.x + frame.nx * lat, frame.z + frame.nz * lat, y - TERRAIN_CARVE_DEPTH);
  }
  for (const wall of track.solidWalls.segments) {
    const floor = wall.yMin - 0.35;
    clampCell(wall.x1, wall.z1, floor);
    clampCell(wall.x2, wall.z2, floor);
  }
  for (const guard of guards) {
    const floor = guard.y - TERRAIN_CARVE_DEPTH;
    const steps = Math.max(1, Math.ceil((guard.radius * 2) / 2.5));
    for (let s = 0; s <= steps; s += 1) {
      const lat = -guard.radius + (guard.radius * 2 * s) / steps;
      clampCell(guard.x + guard.nx * lat, guard.z + guard.nz * lat, floor);
      if (guard.radius > 8 && guard.nx === 1 && guard.nz === 0) clampCell(guard.x, guard.z + lat, floor);
    }
  }

  // Keep every vertex clearly above or below the water plane.
  for (let i = 0; i < heights.length; i += 1) {
    let y = heights[i];
    const below = waterY - ICE_TERRAIN.waterGapBelow;
    if (y > below && y < landFloor) {
      y = y >= waterY + 0.2 && caps[i] >= landFloor ? landFloor : below;
    }
    heights[i] = Math.min(y, caps[i]);
  }

  const grid = new THREE.PlaneGeometry(width, width, segs, segs);
  grid.rotateX(-Math.PI / 2);
  const gridPos = grid.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < gridPos.count; i += 1) gridPos.setY(i, heights[i]);
  gridPos.needsUpdate = true;
  grid.computeVertexNormals();
  const smoothNormals = grid.getAttribute("normal") as THREE.BufferAttribute;
  const indexAttr = grid.getIndex()!;
  const geometry = grid.toNonIndexed();
  geometry.deleteAttribute("uv");
  geometry.computeVertexNormals();

  const pos = geometry.getAttribute("position") as THREE.BufferAttribute;
  const nor = geometry.getAttribute("normal") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const tint = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    const source = indexAttr.getX(i);
    const slope = mix(smoothNormals.getY(source), nor.getY(i), 0.45);
    const height01 = (y - waterY) / 48;
    const deep = 1 - smoothstep(waterY + 0.6, waterY + 3.6, y);
    paintIce(tint, slope, height01, deep);
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  grid.dispose();

  const material = createIceMaterial("terrain");
  store.geos.push(geometry);
  store.mats.push(material);
  const ground = new THREE.Mesh(geometry, material);
  ground.name = "ice-coast-terrain";
  ground.castShadow = false;
  ground.receiveShadow = false;
  ground.userData.visualOnly = true;
  ground.userData.iceTheme = true;
  root.add(ground);

  const groundHeightAt = (x: number, z: number): number => {
    const gx = Math.max(0, Math.min(segs - 0.0001, (x + halfW) / cell));
    const gz = Math.max(0, Math.min(segs - 0.0001, (z + halfW) / cell));
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const a = iz * cols + ix;
    const yA = heights[a];
    const yB = heights[a + 1];
    const yC = heights[a + cols];
    const yD = heights[a + cols + 1];
    if (fx + fz <= 1) return yA + fx * (yB - yA) + fz * (yC - yA);
    return yD + (1 - fx) * (yC - yD) + (1 - fz) * (yB - yD);
  };

  const view = { groundHeightAt, waterY };
  terrains.set(track, view);
  return view;
}

export interface IceRockOptions {
  variant?: number;
  /** Typical instance scale, used to judge slope for coloring. */
  scale?: readonly [number, number, number];
  strength?: number;
}

/** Carves a primitive into a faceted iceberg and bakes Ice Coast vertex colors. */
export function carveIceRock(source: THREE.BufferGeometry, options: IceRockOptions = {}): THREE.BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source;
  if (geometry !== source) source.dispose();
  geometry.deleteAttribute("uv");
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.z) * 0.5 || 1;
  const height = size.y || 1;
  const variant = options.variant ?? 0;
  const strength = options.strength ?? 1;
  const ox = variant * 13.7 + 3.1;
  const oy = variant * 7.3 + 1.7;
  const oz = variant * 19.1 - 4.3;
  const ridgeOpts = { octaves: 3, frequency: ICE_ROCK.ridgeFrequency, sharpness: 1.6 };
  const warpOpts = { octaves: 2, frequency: ICE_ROCK.warpFrequency };
  const pos = geometry.getAttribute("position") as THREE.BufferAttribute;
  const dir = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = (px - center.x) / radius;
    const ny = (py - center.y) / (height * 0.5);
    const nz = (pz - center.z) / radius;
    const h01 = (py - box.min.y) / height;
    const sx = nx + ox;
    const sy = ny * 1.6 + oy;
    const sz = nz + oz;
    const ridge = ridgeNoise3D(noise, sx, sy, sz, ridgeOpts);
    const f = ICE_ROCK.detailFrequency;
    const detail = noise.noise3D(sx * f, sy * f, sz * f);
    const warpX = fbm3D(noise, sx, sy, sz, warpOpts) * ICE_ROCK.warpAmplitude;
    const warpZ = fbm3D(noise, sz + 41, sy, sx - 23, warpOpts) * ICE_ROCK.warpAmplitude;
    const anchor = smoothstep(0, 0.18, h01);
    let push = ((ridge - 0.5) * ICE_ROCK.ridgeAmplitude + detail * ICE_ROCK.detailAmplitude) * strength;
    push = Math.max(-0.32, Math.min(0.08, push)) * anchor;
    dir.set(nx, ny * 0.45, nz);
    if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
    dir.normalize();
    const lean = anchor * h01 * strength;
    pos.setXYZ(
      i,
      px + (dir.x * push + warpX * lean) * radius,
      py + dir.y * push * height * 0.35,
      pz + (dir.z * push + warpZ * lean) * radius,
    );
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();

  const [kx, ky, kz] = options.scale ?? [1, 1, 1];
  const nor = geometry.getAttribute("normal") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const tint = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    dir.set(nor.getX(i) / kx, nor.getY(i) / ky, nor.getZ(i) / kz).normalize();
    const h01 = (pos.getY(i) - box.min.y) / height;
    const deep = (1 - smoothstep(0.02, 0.22, h01)) * 0.85;
    paintIce(tint, dir.y, h01, deep, 0.22 + h01 * 0.18);
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export function iceSpireGeometry(radius: number, height: number, options: IceRockOptions = {}, detail = 1): THREE.BufferGeometry {
  const radial = Math.round(12 * detail);
  const rows = Math.round(7 * detail);
  return carveIceRock(new THREE.ConeGeometry(radius, height, radial, rows), options);
}

export function iceShardGeometry(options: IceRockOptions = {}, detail = 3): THREE.BufferGeometry {
  return carveIceRock(new THREE.OctahedronGeometry(1, detail), options);
}

/** Remembers how far an instanced prop's origin sits above its foot. */
export function tagIceSeat(mesh: THREE.InstancedMesh | null, footOffset: number): void {
  if (mesh) mesh.userData.iceSeatOffset = footOffset;
}

export function iceSeatY(track: TrackRuntime, x: number, z: number, fallback: number): number {
  const view = terrains.get(track);
  if (!view) return fallback;
  return Math.max(view.waterY, view.groundHeightAt(x, z)) - 0.12;
}

export function reseatIceDecor(root: THREE.Object3D, track: TrackRuntime): void {
  const matrix = new THREE.Matrix4();
  root.traverse((obj) => {
    const offset = obj.userData.iceSeatOffset;
    if (typeof offset !== "number") return;
    const mesh = obj as THREE.InstancedMesh;
    if (!mesh.isInstancedMesh) return;
    for (let i = 0; i < mesh.count; i += 1) {
      mesh.getMatrixAt(i, matrix);
      const e = matrix.elements;
      e[13] = iceSeatY(track, e[12], e[14], e[13] - offset) + offset;
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.computeBoundingBox();
  });
}
