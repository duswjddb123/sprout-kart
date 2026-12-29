import * as THREE from "three";
import { PIT_ROAD_WIDTH, SHORTCUT_HALF_WIDTH } from "../../config/constants";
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
import { desertResolveDecor } from "./desertDecor";
import { frameAt, tInRange, type TrackRuntime } from "./trackData";

export const OASIS_SEED = 0x0a515e;

export const OASIS_TERRAIN = {
  segments: 112,
  segmentsLite: 80,
  windAngle: 0.55,
  duneFrequency: 0.009,
  duneAmplitude: 7,
  duneOctaves: 3,
  rippleFrequency: 0.028,
  rippleAmplitude: 1.1,
  mesaFrequency: 0.008,
  mesaAmplitude: 38,
  mesaOctaves: 3,
  mesaStart: 70,
  mesaFull: 120,
  terraceStep: 6,
  terraceMix: 0.35,
} as const;

export const OASIS_ROCK = {
  fbmFrequency: 1.1,
  fbmAmplitude: 0.16,
  ridgeFrequency: 1.6,
  ridgeAmplitude: 0.22,
} as const;

const ROAD_GAP = 0.6;
const FLOOR_Y = -1.1;

const WET_SAND = new THREE.Color(0x8f9c8a);
const WET_TEAL = new THREE.Color(0x58968d);
const SAND_LIGHT = new THREE.Color(0xe8c688);
const SAND_DARK = new THREE.Color(0xd8ae68);
const OCHRE = new THREE.Color(0xc48a52);
const CLAY_LIGHT = new THREE.Color(0xa65e3e);
const CLAY_DARK = new THREE.Color(0x7d432c);

const noise: ProceduralNoise = createProceduralNoise(OASIS_SEED);

let activeHeight: ((x: number, z: number) => number) | null = null;

export function getOasisTerrainHeight(x: number, z: number): number {
  return activeHeight ? activeHeight(x, z) : 0;
}

export function hasOasisTerrain(): boolean {
  return activeHeight !== null;
}

export interface OasisSite {
  x: number;
  z: number;
  radius: number;
}

export interface OasisPond extends OasisSite {
  waterY: number;
  /** Radius of the water surface, tucked under the surrounding shore. */
  surfaceRadius: number;
}

export function oasisPond(x: number, z: number, radius: number, width: number, lite: boolean): OasisPond {
  const cell = width / (lite ? OASIS_TERRAIN.segmentsLite : OASIS_TERRAIN.segments);
  return { x, z, radius, waterY: FLOOR_Y + 0.4, surfaceRadius: radius + cell * 2.2 };
}

export function finishColosseumSeat(track: TrackRuntime): { x: number; z: number } | null {
  const finish = frameAt(track, track.length - 36);
  const radius = 54 * 0.72;
  return desertResolveDecor(
    track,
    finish.x + finish.nx * -1 * (track.def.roadHalfWidth + 46 + radius),
    finish.z + finish.nz * -1 * (track.def.roadHalfWidth + 46 + radius),
    radius,
  );
}

export function curveColosseumSeat(track: TrackRuntime): { x: number; z: number } | null {
  const curve = frameAt(track, 420);
  const next = frameAt(track, 468);
  const outside = curve.tx * next.tz - curve.tz * next.tx < 0 ? 1 : -1;
  const radius = 50 * 0.72;
  return desertResolveDecor(
    track,
    curve.x + curve.nx * outside * (track.def.roadHalfWidth + 48 + radius),
    curve.z + curve.nz * outside * (track.def.roadHalfWidth + 48 + radius),
    radius,
  );
}

/** Footprints of the large desert backdrops that need level ground. */
export function desertBackdropSites(track: TrackRuntime): OasisSite[] {
  const sites: OasisSite[] = [];
  const finish = finishColosseumSeat(track);
  if (finish) sites.push({ x: finish.x, z: finish.z, radius: 54 * 0.72 });
  const curve = curveColosseumSeat(track);
  if (curve) sites.push({ x: curve.x, z: curve.z, radius: 50 * 0.72 });
  return sites;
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

function paintOasis(out: THREE.Color, normalY: number, height01: number, wet: number, grain = 0): THREE.Color {
  const h = Math.min(1, Math.max(0, height01));
  out.copy(SAND_DARK).lerp(SAND_LIGHT, Math.min(1, Math.max(0, 0.3 + h * 0.6 + grain * 0.4)));
  out.lerp(OCHRE, 1 - smoothstep(0.84, 0.96, normalY));
  const rock = 1 - smoothstep(0.58, 0.8, normalY);
  if (rock > 0) {
    out.setRGB(
      mix(out.r, mix(CLAY_DARK.r, CLAY_LIGHT.r, h), rock),
      mix(out.g, mix(CLAY_DARK.g, CLAY_LIGHT.g, h), rock),
      mix(out.b, mix(CLAY_DARK.b, CLAY_LIGHT.b, h), rock),
    );
  }
  if (wet > 0) {
    const w = smoothstep(0, 0.6, wet);
    out.setRGB(
      mix(out.r, mix(WET_SAND.r, WET_TEAL.r, wet), w),
      mix(out.g, mix(WET_SAND.g, WET_TEAL.g, wet), w),
      mix(out.b, mix(WET_SAND.b, WET_TEAL.b, wet), w),
    );
  }
  return out;
}

export function createOasisRockMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.02,
    envMapIntensity: 0.3,
  });
}

export function buildOasisTerrain(
  store: MeshStore,
  root: THREE.Object3D,
  track: TrackRuntime,
  width: number,
  lite: boolean,
  pond: OasisPond | null,
  sites: OasisSite[],
): (x: number, z: number) => number {
  const segs = lite ? OASIS_TERRAIN.segmentsLite : OASIS_TERRAIN.segments;
  const cols = segs + 1;
  const count = cols * cols;
  const halfW = width * 0.5;
  const cell = width / segs;
  const guards = collectGuards(track, halfW);
  const margin = cell * 1.42 + 1;
  const influence = 130;

  const heights = new Float32Array(count);
  const caps = new Float32Array(count).fill(Infinity);
  const clears = new Float32Array(count).fill(Infinity);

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
          : floor + smoothstep(0, 16, d) * 2 + smoothstep(30, influence - margin, d) * 80;
        if (allow < caps[index]) caps[index] = allow;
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

  const windC = Math.cos(OASIS_TERRAIN.windAngle);
  const windS = Math.sin(OASIS_TERRAIN.windAngle);
  const duneOpts = { octaves: OASIS_TERRAIN.duneOctaves, frequency: OASIS_TERRAIN.duneFrequency, gain: 0.45 };
  const rippleOpts = { octaves: 2, frequency: OASIS_TERRAIN.rippleFrequency };
  const mesaOpts = { octaves: OASIS_TERRAIN.mesaOctaves, frequency: OASIS_TERRAIN.mesaFrequency, sharpness: 1.7 };
  const pitSpots = track.pitLanes.flatMap((lane) => lane.approachSamples.filter((_, i) => i % 4 === 0));
  const grains = new Float32Array(count);
  const wets = new Float32Array(count);
  const basin = pond ? pond.radius + cell * 0.7 : 0;

  for (let iz = 0; iz <= segs; iz += 1) {
    const z = -halfW + iz * cell;
    for (let ix = 0; ix <= segs; ix += 1) {
      const x = -halfW + ix * cell;
      const index = iz * cols + ix;
      const clear = clears[index];
      const safeMask = smoothstep(margin, margin + 22, clear);

      // Wind-aligned, warped coordinates stretch the dunes across the wind.
      const warp = noise.noise2D(x * 0.004 + 31, z * 0.004 - 17) * 28;
      const u = (x * windC + z * windS) + warp;
      const v = (-x * windS + z * windC) * 0.38;
      const dune = fbm2D(noise, u, v, duneOpts);
      const ripple = fbm2D(noise, u + 400, v * 1.6 - 200, rippleOpts);
      grains[index] = ripple;
      const duneMask = smoothstep(margin + 6, margin + 60, clear) * safeMask;
      let y = FLOOR_Y
        + (dune * 0.5 + 0.5) * OASIS_TERRAIN.duneAmplitude * duneMask
        + ripple * OASIS_TERRAIN.rippleAmplitude * safeMask;

      const mesaMask = smoothstep(OASIS_TERRAIN.mesaStart, OASIS_TERRAIN.mesaFull, clear);
      if (mesaMask > 0) {
        const region = smoothstep(-0.05, 0.3, noise.noise2D(x * 0.0035 - 71, z * 0.0035 + 23));
        const ridge = ridgeNoise2D(noise, x - 260, z + 140, mesaOpts);
        // Flatten the crest into a mesa plateau, then add light sandstone steps.
        const raw = smoothstep(0.2, 0.6, ridge) * region * OASIS_TERRAIN.mesaAmplitude;
        const step = OASIS_TERRAIN.terraceStep;
        const level = raw / step;
        const whole = Math.floor(level);
        const terraced = (whole + smoothstep(0.6, 1, level - whole)) * step;
        y += mix(raw, terraced, OASIS_TERRAIN.terraceMix) * mesaMask;
      }

      for (const site of sites) {
        const d = Math.hypot(site.x - x, site.z - z) - site.radius;
        if (d > 30) continue;
        y = mix(y, FLOOR_Y, 1 - smoothstep(cell, 30, d));
      }

      if (pond) {
        const d = Math.hypot(pond.x - x, pond.z - z);
        if (d < basin + 48) {
          const shore = pond.waterY + 0.8;
          const bed = pond.waterY - 1.8;
          const around = mix(shore, y, smoothstep(basin + cell * 3, basin + 48, d));
          y = mix(bed, around, smoothstep(basin, basin + cell, d));
          wets[index] = 1 - smoothstep(basin, basin + cell * 2 + 10, d);
        }
      }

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

  const geometry = new THREE.PlaneGeometry(width, width, segs, segs);
  geometry.rotateX(-Math.PI / 2);
  geometry.deleteAttribute("uv");
  const pos = geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) pos.setY(i, heights[i]);
  pos.needsUpdate = true;
  geometry.computeVertexNormals();

  const nor = geometry.getAttribute("normal") as THREE.BufferAttribute;
  const colors = new Float32Array(count * 3);
  const tint = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    paintOasis(tint, nor.getY(i), (heights[i] - FLOOR_Y) / 36, wets[i], grains[i]);
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();

  const material = createOasisRockMaterial();
  material.roughness = 0.92;
  material.polygonOffset = true;
  material.polygonOffsetFactor = 1;
  material.polygonOffsetUnits = 1;
  store.geos.push(geometry);
  store.mats.push(material);
  const ground = new THREE.Mesh(geometry, material);
  ground.name = "oasis-terrain";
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

/** Lightly weathers a primitive into sandstone and bakes Desert Oasis vertex colors. */
export function carveOasisRock(source: THREE.BufferGeometry, variant = 0, scale: readonly [number, number, number] = [1, 1, 1]): THREE.BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source;
  if (geometry !== source) source.dispose();
  geometry.deleteAttribute("uv");
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const hx = size.x * 0.5 || 1;
  const hy = size.y * 0.5 || 1;
  const hz = size.z * 0.5 || 1;
  const ox = variant * 9.7 + 4.1;
  const oy = variant * 6.1 + 1.3;
  const oz = variant * 13.9 - 6.7;
  const fbmOpts = { octaves: 3, frequency: OASIS_ROCK.fbmFrequency };
  const ridgeOpts = { octaves: 2, frequency: OASIS_ROCK.ridgeFrequency, sharpness: 1.8 };
  const pos = geometry.getAttribute("position") as THREE.BufferAttribute;
  const dir = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    dir.set((px - center.x) / hx, (py - center.y) / hy, (pz - center.z) / hz);
    const sx = dir.x + ox;
    const sy = dir.y + oy;
    const sz = dir.z + oz;
    const soft = fbm3D(noise, sx, sy, sz, fbmOpts) * OASIS_ROCK.fbmAmplitude;
    const ridge = (ridgeNoise3D(noise, sx, sy, sz, ridgeOpts) - 0.5) * OASIS_ROCK.ridgeAmplitude;
    const strata = Math.sin(dir.y * 9) * 0.025;
    const push = Math.max(-0.18, Math.min(0.04, soft + ridge + strata));
    dir.normalize();
    pos.setXYZ(i, px + dir.x * push * hx, py + dir.y * push * hy, pz + dir.z * push * hz);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();

  const [kx, ky, kz] = scale;
  const nor = geometry.getAttribute("normal") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const tint = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    dir.set(nor.getX(i) / kx, nor.getY(i) / ky, nor.getZ(i) / kz).normalize();
    const h01 = (pos.getY(i) - box.min.y) / (hy * 2);
    paintOasis(tint, dir.y, h01, 0, Math.sin(h01 * 14) * 0.5);
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export function tagOasisSeat(object: THREE.Object3D, footOffset: number): void {
  object.userData.oasisSeatOffset = footOffset;
}

export function reseatOasisDecor(root: THREE.Object3D): void {
  const matrix = new THREE.Matrix4();
  root.traverse((obj) => {
    const offset = obj.userData.oasisSeatOffset;
    if (typeof offset !== "number") return;
    const mesh = obj as THREE.InstancedMesh;
    if (!mesh.isInstancedMesh) {
      obj.position.y = getOasisTerrainHeight(obj.position.x, obj.position.z) + offset;
      return;
    }
    for (let i = 0; i < mesh.count; i += 1) {
      mesh.getMatrixAt(i, matrix);
      const e = matrix.elements;
      e[13] = getOasisTerrainHeight(e[12], e[14]) + offset;
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.computeBoundingBox();
  });
}