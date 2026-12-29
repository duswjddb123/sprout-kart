import * as THREE from "three";
import { PIT_ROAD_WIDTH, SHORTCUT_HALF_WIDTH } from "../../config/constants";
import { createProceduralNoise, fbm2D, ridgeNoise2D, ridgeNoise3D, smoothstep, type ProceduralNoise } from "../../utils/proceduralNoise";
import { pitApproachWidthOf, pitForkShift, pitOuterWiden, pitSurfaceY } from "../pitHub";
import type { MeshStore } from "../props";
import { frameAt, tInRange, type TrackRuntime } from "./trackData";
import { zoneAt } from "./trackLayouts";

export const MINE_RIDGE_SEED = 0x4d1e7a;

export const MINE_TERRAIN = {
  segments: 112,
  segmentsLite: 80,
  shelfFrequency: 0.03,
  shelfAmplitude: 0.35,
  ridgeFrequency: 0.012,
  ridgeAmplitude: 46,
  ridgeOctaves: 4,
  cragFrequency: 0.045,
  cragAmplitude: 3.6,
  cragOctaves: 2,
  cliffStart: 24,
  cliffFull: 72,
  terraceStep: 5,
  terraceMix: 0.3,
  veinFrequency: 0.11,
  veinThreshold: 0.72,
} as const;

export const MINE_ROCK = {
  ridgeFrequency: 1.4,
  ridgeAmplitude: 0.75,
  detailFrequency: 5.5,
  detailAmplitude: 0.1,
} as const;

const ROAD_GAP = 0.6;
const SHELF_GAP = 0.4;

const DUST_LIGHT = new THREE.Color(0x7e6854);
const DUST_DARK = new THREE.Color(0x665344);
const BASALT_LIGHT = new THREE.Color(0x4b484f);
const BASALT_DARK = new THREE.Color(0x323038);
const DEEP_ROCK = new THREE.Color(0x222027);
const ORE = new THREE.Color(0xb8763c);

const noise: ProceduralNoise = createProceduralNoise(MINE_RIDGE_SEED);

let activeHeight: ((x: number, z: number) => number) | null = null;

export function getMineTerrainHeight(x: number, z: number): number {
  return activeHeight ? activeHeight(x, z) : 0;
}

export function hasMineTerrain(): boolean {
  return activeHeight !== null;
}

interface Guard {
  x: number;
  y: number;
  z: number;
  radius: number;
  nx: number;
  nz: number;
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function collectGuards(track: TrackRuntime, halfW: number): Guard[] {
  const guards: Guard[] = [];
  const half = track.def.roadHalfWidth;
  const push = (x: number, y: number, z: number, radius: number, nx = 1, nz = 0): void => {
    if (Math.abs(x) < halfW + 120 && Math.abs(z) < halfW + 120) guards.push({ x, y, z, radius, nx, nz });
  };

  for (let i = 0; i < track.samples.length; i += 2) {
    const frame = track.samples[i];
    const bound = track.boundaries[i];
    const edge = Math.max(half, bound ? Math.abs(bound.leftOffset) : 0, bound ? Math.abs(bound.rightOffset) : 0);
    const t = frame.s / track.length;
    const pitZone = track.pits.some((pit) => tInRange(t, pit.t0 - 0.03, pit.t1 + 0.03));
    push(frame.x, frame.y, frame.z, edge + (pitZone ? 5 : 3.4), frame.nx, frame.nz);
  }
  if (track.shortcut) {
    for (const frame of track.shortcut.samples) push(frame.x, frame.y, frame.z, SHORTCUT_HALF_WIDTH + 3.4, frame.nx, frame.nz);
  }

  const approachHalf = pitApproachWidthOf(track) * 0.5;
  for (const lane of track.pitLanes) {
    for (let i = 0; i < lane.approachSamples.length; i += 2) {
      const sample = lane.approachSamples[i];
      push(sample.x, sample.y, sample.z, approachHalf + 5, sample.nx, sample.nz);
    }
    const end = lane.approachSamples[lane.approachSamples.length - 1];
    if (end) push(end.x, end.y, end.z, approachHalf + 12, end.nx, end.nz);
    for (const list of [lane.entrySamples, lane.exitSamples]) {
      for (const sample of list) push(sample.x, sample.y, sample.z, PIT_ROAD_WIDTH * 0.5 + 5, sample.nx, sample.nz);
    }
    const side = lane.entrySide === "left" ? 1 : -1;
    const mouthS = lane.entryTrackT * track.length - lane.approachLength;
    for (let along = 0; along <= lane.approachLength; along += 3) {
      const frame = frameAt(track, mouthS + along);
      const lat = side * (half + pitOuterWiden(along, track) + pitForkShift(track));
      push(frame.x + frame.nx * lat, frame.y, frame.z + frame.nz * lat, 5, frame.nx, frame.nz);
    }
  }

  const hub = track.pitNetwork?.hub ?? track.pitHub;
  if (hub) push(hub.center.x, hub.groundY, hub.center.z, hub.radius + 8);
  for (const ramp of track.ramps) push(ramp.x, ramp.y, ramp.z, Math.max(ramp.width, ramp.length) * 0.5 + 3, ramp.nx, ramp.nz);
  return guards;
}

function paintMine(out: THREE.Color, normalY: number, height01: number, deep: number, vein: number): THREE.Color {
  const h = Math.min(1, Math.max(0, height01));
  const dust = smoothstep(0.62, 0.9, normalY);
  out.copy(BASALT_DARK).lerp(BASALT_LIGHT, h);
  out.setRGB(
    mix(out.r, mix(DUST_DARK.r, DUST_LIGHT.r, h), dust),
    mix(out.g, mix(DUST_DARK.g, DUST_LIGHT.g, h), dust),
    mix(out.b, mix(DUST_DARK.b, DUST_LIGHT.b, h), dust),
  );
  out.lerp(DEEP_ROCK, deep);
  const ore = smoothstep(MINE_TERRAIN.veinThreshold, MINE_TERRAIN.veinThreshold + 0.12, vein) * (1 - dust * 0.7);
  return ore > 0 ? out.lerp(ORE, ore * 0.85) : out;
}

export function createMineRockMaterial(doubleSide = false): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.04,
    envMapIntensity: 0.3,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
}

export function buildMineTerrain(
  store: MeshStore,
  root: THREE.Object3D,
  track: TrackRuntime,
  width: number,
  lite: boolean,
): (x: number, z: number) => number {
  const segs = lite ? MINE_TERRAIN.segmentsLite : MINE_TERRAIN.segments;
  const cols = segs + 1;
  const count = cols * cols;
  const halfW = width * 0.5;
  const cell = width / segs;
  const guards = collectGuards(track, halfW);
  const margin = cell * 1.42 + 1;
  const influence = 100;

  const heights = new Float32Array(count);
  const caps = new Float32Array(count).fill(Infinity);
  const clears = new Float32Array(count).fill(Infinity);
  const wSums = new Float32Array(count);
  const ySums = new Float32Array(count);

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
    const reach = guard.radius + span;
    const x0 = Math.max(0, Math.floor((guard.x - reach + halfW) / cell));
    const x1 = Math.min(segs, Math.ceil((guard.x + reach + halfW) / cell));
    const z0 = Math.max(0, Math.floor((guard.z - reach + halfW) / cell));
    const z1 = Math.min(segs, Math.ceil((guard.z + reach + halfW) / cell));
    const floor = guard.y - ROAD_GAP;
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
          : floor + smoothstep(0, 12, d) * 1.4 + smoothstep(12, influence - margin, d) * 80;
        if (allow < caps[index]) caps[index] = allow;
        if ((pad === 0 || c > 30) && c < 90) {
          const q = Math.max(0, c) + 8;
          const w = 1 / (q * q);
          wSums[index] += w;
          ySums[index] += guard.y * w;
        }
      }
    }
  }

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

  // Smooth the roadside shelf so mine props sit on even ground.
  let base = new Float32Array(count);
  for (let i = 0; i < count; i += 1) base[i] = wSums[i] > 0 ? ySums[i] / wSums[i] : 0;
  for (let pass = 0; pass < 3; pass += 1) {
    const next = new Float32Array(count);
    for (let iz = 0; iz <= segs; iz += 1) {
      for (let ix = 0; ix <= segs; ix += 1) {
        const i = iz * cols + ix;
        const l = base[ix > 0 ? i - 1 : i];
        const r = base[ix < segs ? i + 1 : i];
        const u = base[iz > 0 ? i - cols : i];
        const d = base[iz < segs ? i + cols : i];
        next[i] = base[i] * 0.4 + (l + r + u + d) * 0.15;
      }
    }
    base = next;
  }

  // Drop a canyon under the wooden bridge.
  const gorge = new Float32Array(count);
  for (let i = 0; i < track.samples.length; i += 3) {
    const frame = track.samples[i];
    if (zoneAt(track.zones, frame.s / track.length)?.kind !== "bridge") continue;
    const reach = 46;
    const x0 = Math.max(0, Math.floor((frame.x - reach + halfW) / cell));
    const x1 = Math.min(segs, Math.ceil((frame.x + reach + halfW) / cell));
    const z0 = Math.max(0, Math.floor((frame.z - reach + halfW) / cell));
    const z1 = Math.min(segs, Math.ceil((frame.z + reach + halfW) / cell));
    for (let iz = z0; iz <= z1; iz += 1) {
      for (let ix = x0; ix <= x1; ix += 1) {
        const dist = Math.hypot(-halfW + ix * cell - frame.x, -halfW + iz * cell - frame.z);
        const index = iz * cols + ix;
        gorge[index] = Math.max(gorge[index], 1 - smoothstep(14, reach, dist));
      }
    }
  }
  for (let i = 0; i < track.samples.length; i += 3) {
    const frame = track.samples[i];
    if (zoneAt(track.zones, frame.s / track.length)?.kind === "bridge") continue;
    const reach = 40;
    const x0 = Math.max(0, Math.floor((frame.x - reach + halfW) / cell));
    const x1 = Math.min(segs, Math.ceil((frame.x + reach + halfW) / cell));
    const z0 = Math.max(0, Math.floor((frame.z - reach + halfW) / cell));
    const z1 = Math.min(segs, Math.ceil((frame.z + reach + halfW) / cell));
    for (let iz = z0; iz <= z1; iz += 1) {
      for (let ix = x0; ix <= x1; ix += 1) {
        const index = iz * cols + ix;
        if (gorge[index] <= 0) continue;
        const dist = Math.hypot(-halfW + ix * cell - frame.x, -halfW + iz * cell - frame.z);
        gorge[index] = Math.min(gorge[index], smoothstep(18, reach, dist));
      }
    }
  }

  const shelfOpts = { octaves: 2, frequency: MINE_TERRAIN.shelfFrequency };
  const ridgeOpts = { octaves: MINE_TERRAIN.ridgeOctaves, frequency: MINE_TERRAIN.ridgeFrequency, sharpness: 2 };
  const cragOpts = { octaves: MINE_TERRAIN.cragOctaves, frequency: MINE_TERRAIN.cragFrequency, gain: 0.55 };
  const pitSpots = track.pitLanes.flatMap((lane) => lane.approachSamples.filter((_, i) => i % 4 === 0));

  for (let iz = 0; iz <= segs; iz += 1) {
    const z = -halfW + iz * cell;
    for (let ix = 0; ix <= segs; ix += 1) {
      const x = -halfW + ix * cell;
      const index = iz * cols + ix;
      const clear = clears[index];
      const safeMask = smoothstep(margin, margin + 14, clear);
      const shelf = base[index] - SHELF_GAP + fbm2D(noise, x, z, shelfOpts) * MINE_TERRAIN.shelfAmplitude * safeMask;

      // Keep the roadside low for the chase camera and raise cliffs farther out.
      const cliffMask = smoothstep(MINE_TERRAIN.cliffStart, MINE_TERRAIN.cliffFull, clear) * safeMask;
      let y = shelf;
      if (cliffMask > 0) {
        const ridge = ridgeNoise2D(noise, x + 211, z - 143, ridgeOpts);
        const crag = fbm2D(noise, x - 367, z + 59, cragOpts);
        const crest = Math.min(1, Math.max(0, (ridge - 0.04) * 1.7));
        const raw = crest * MINE_TERRAIN.ridgeAmplitude + 4;
        const step = MINE_TERRAIN.terraceStep;
        const level = raw / step;
        const whole = Math.floor(level);
        const terraced = (whole + smoothstep(0.6, 1, level - whole)) * step;
        y += (mix(raw, terraced, MINE_TERRAIN.terraceMix) + crag * MINE_TERRAIN.cragAmplitude) * cliffMask;
      }
      y -= gorge[index] * 9;

      if (pitSpots.some((spot) => Math.abs(spot.x - x) < 20 && Math.abs(spot.z - z) < 20)) {
        const pitY = pitSurfaceY(track, x, z);
        if (pitY !== null) caps[index] = Math.min(caps[index], pitY - ROAD_GAP);
      }
      heights[index] = Math.min(y, caps[index]);
    }
  }

  const clampCell = (px: number, pz: number, floor: number): void => {
    const gx = (px + halfW) / cell;
    const gz = (pz + halfW) / cell;
    if (gx < 0 || gz < 0 || gx >= segs || gz >= segs) return;
    const a = Math.floor(gz) * cols + Math.floor(gx);
    for (let k = 0; k < 4; k += 1) {
      const v = a + (k & 1) + (k >> 1) * cols;
      if (heights[v] > floor) heights[v] = floor;
    }
  };
  const half = track.def.roadHalfWidth + 3.4;
  for (const frame of track.samples) {
    for (let lat = -half; lat <= half; lat += 2.5) clampCell(frame.x + frame.nx * lat, frame.z + frame.nz * lat, frame.y - ROAD_GAP);
  }
  for (const wall of track.solidWalls.segments) {
    clampCell(wall.x1, wall.z1, wall.yMin + 0.55);
    clampCell(wall.x2, wall.z2, wall.yMin + 0.55);
  }
  for (const guard of guards) {
    const steps = Math.max(1, Math.ceil((guard.radius * 2) / 2.5));
    for (let s = 0; s <= steps; s += 1) {
      const lat = -guard.radius + (guard.radius * 2 * s) / steps;
      clampCell(guard.x + guard.nx * lat, guard.z + guard.nz * lat, guard.y - ROAD_GAP);
    }
  }

  const grid = new THREE.PlaneGeometry(width, width, segs, segs);
  grid.rotateX(-Math.PI / 2);
  grid.deleteAttribute("uv");
  const gridPos = grid.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < gridPos.count; i += 1) gridPos.setY(i, heights[i]);
  gridPos.needsUpdate = true;
  grid.computeVertexNormals();
  const smoothNormals = grid.getAttribute("normal") as THREE.BufferAttribute;
  const indices = grid.getIndex()!;
  const geometry = grid.toNonIndexed();
  geometry.computeVertexNormals();

  const pos = geometry.getAttribute("position") as THREE.BufferAttribute;
  const nor = geometry.getAttribute("normal") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const tint = new THREE.Color();
  const vf = MINE_TERRAIN.veinFrequency;
  for (let i = 0; i < pos.count; i += 1) {
    const source = indices.getX(i);
    const rel = heights[source] - base[source];
    const slope = mix(smoothNormals.getY(source), nor.getY(i), 0.5);
    const deep = Math.max(1 - smoothstep(-7, -1.5, rel), gorge[source] * 0.8);
    const vein = noise.noise3D(pos.getX(i) * vf, pos.getY(i) * vf * 1.6, pos.getZ(i) * vf);
    paintMine(tint, slope, (rel + 2) / 40, deep, vein);
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  grid.dispose();

  const material = createMineRockMaterial();
  material.polygonOffset = true;
  material.polygonOffsetFactor = 1;
  material.polygonOffsetUnits = 1;
  store.geos.push(geometry);
  store.mats.push(material);
  const ground = new THREE.Mesh(geometry, material);
  ground.name = "mine-ridge-terrain";
  ground.castShadow = false;
  ground.receiveShadow = true;
  ground.userData.visualOnly = true;
  root.add(ground);

  const heightAt = (x: number, z: number): number => {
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
  activeHeight = heightAt;
  return heightAt;
}

/** Carves a primitive into a jagged mine rock and bakes Mine Ridge vertex colors. */
export function carveMineRock(source: THREE.BufferGeometry, variant = 0, scale: readonly [number, number, number] = [1, 1, 1]): THREE.BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source;
  if (geometry !== source) source.dispose();
  geometry.deleteAttribute("uv");
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.z) * 0.5 || 1;
  const height = size.y || 1;
  const ox = variant * 11.3 + 2.7;
  const oy = variant * 5.9 + 8.1;
  const oz = variant * 17.7 - 3.3;
  const ridgeOpts = { octaves: 3, frequency: MINE_ROCK.ridgeFrequency, sharpness: 1.8 };
  const pos = geometry.getAttribute("position") as THREE.BufferAttribute;
  const dir = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    dir.set((px - center.x) / radius, (py - center.y) / (height * 0.5), (pz - center.z) / radius);
    const sx = dir.x + ox;
    const sy = dir.y + oy;
    const sz = dir.z + oz;
    const ridge = ridgeNoise3D(noise, sx, sy, sz, ridgeOpts);
    const f = MINE_ROCK.detailFrequency;
    const detail = noise.noise3D(sx * f, sy * f, sz * f);
    const push = Math.max(-0.3, Math.min(0.06, (ridge - 0.48) * MINE_ROCK.ridgeAmplitude + detail * MINE_ROCK.detailAmplitude));
    dir.normalize();
    pos.setXYZ(i, px + dir.x * push * radius, py + dir.y * push * height * 0.5, pz + dir.z * push * radius);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();

  const [kx, ky, kz] = scale;
  const nor = geometry.getAttribute("normal") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const tint = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    dir.set(nor.getX(i) / kx, nor.getY(i) / ky, nor.getZ(i) / kz).normalize();
    const h01 = (pos.getY(i) - box.min.y) / height;
    const vein = noise.noise3D(pos.getX(i) * 3.2 + ox, pos.getY(i) * 3.2 + oy, pos.getZ(i) * 3.2 + oz);
    paintMine(tint, dir.y, h01, (1 - smoothstep(0, 0.3, h01)) * 0.8, vein);
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

const WALL_RIDGE = { octaves: 3, frequency: 0.07, sharpness: 1.8 };

/** Outward-only displacement for world-space canyon wall vertices. */
export function mineWallPush(x: number, y: number, z: number): number {
  const ridge = ridgeNoise3D(noise, x, y, z, WALL_RIDGE);
  const detail = noise.noise3D(x * 0.45, y * 0.45, z * 0.45);
  return Math.max(0, ridge * 3.2 + detail * 0.6);
}

/** Facets a world-space canyon wall and bakes Mine Ridge vertex colors. */
export function finishMineWall(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source;
  if (geometry !== source) source.dispose();
  geometry.computeVertexNormals();
  const pos = geometry.getAttribute("position") as THREE.BufferAttribute;
  const nor = geometry.getAttribute("normal") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const tint = new THREE.Color();
  const vf = MINE_TERRAIN.veinFrequency;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const above = y - getMineTerrainHeight(x, z);
    const vein = noise.noise3D(x * vf * 1.5, y * vf * 2.2, z * vf * 1.5);
    paintMine(tint, Math.abs(nor.getY(i)), above / 12, (1 - smoothstep(0, 3, above)) * 0.75, vein);
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}