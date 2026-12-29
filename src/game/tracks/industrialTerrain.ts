import * as THREE from "three";
import { PIT_ROAD_WIDTH, SHORTCUT_HALF_WIDTH } from "../../config/constants";
import { createProceduralNoise, fbm2D, ridgeNoise2D, smoothstep, type ProceduralNoise } from "../../utils/proceduralNoise";
import { pitApproachWidthOf, pitForkShift, pitOuterWiden, pitSurfaceY } from "../pitHub";
import type { MeshStore } from "../props";
import { frameAt, tInRange, type TrackRuntime } from "./trackData";

export const INDUSTRIAL_CITY_SEED = 0x51ab3c;

export const INDUSTRIAL_TERRAIN = {
  segments: 112,
  segmentsLite: 80,
  lotFrequency: 0.018,
  lotAmplitude: 0.12,
  ridgeFrequency: 0.0105,
  ridgeAmplitude: 40,
  ridgeOctaves: 4,
  rubbleFrequency: 0.034,
  rubbleAmplitude: 4.2,
  rubbleOctaves: 2,
  lotEnd: 62,
  quarryFull: 104,
  terraceStep: 6,
} as const;

const ROAD_GAP = 0.6;
const LOT_GAP = 0.4;

const CONCRETE_LIGHT = new THREE.Color(0x7a7d82);
const CONCRETE_DARK = new THREE.Color(0x63666b);
const DUST = new THREE.Color(0x5c534a);
const SLATE_LIGHT = new THREE.Color(0x3b4048);
const SLATE_DARK = new THREE.Color(0x2a2e35);

const noise: ProceduralNoise = createProceduralNoise(INDUSTRIAL_CITY_SEED);

let activeHeight: ((x: number, z: number) => number) | null = null;

export function getIndustrialTerrainHeight(x: number, z: number): number {
  return activeHeight ? activeHeight(x, z) : 0;
}

export function hasIndustrialTerrain(): boolean {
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

function paintIndustrial(out: THREE.Color, normalY: number, height01: number, grain: number): THREE.Color {
  const h = Math.min(1, Math.max(0, height01));
  out.copy(CONCRETE_DARK).lerp(CONCRETE_LIGHT, Math.min(1, Math.max(0, 0.35 + h * 0.5 + grain * 0.45)));
  const dust = 1 - smoothstep(0.86, 0.97, normalY);
  out.lerp(DUST, dust);
  const rock = 1 - smoothstep(0.62, 0.84, normalY);
  if (rock > 0) {
    const tone = Math.min(1, Math.max(0, h * 0.8 + grain * 0.3));
    out.setRGB(
      mix(out.r, mix(SLATE_DARK.r, SLATE_LIGHT.r, tone), rock),
      mix(out.g, mix(SLATE_DARK.g, SLATE_LIGHT.g, tone), rock),
      mix(out.b, mix(SLATE_DARK.b, SLATE_LIGHT.b, tone), rock),
    );
  }
  return out;
}

export function buildIndustrialTerrain(
  store: MeshStore,
  root: THREE.Object3D,
  track: TrackRuntime,
  width: number,
  lite: boolean,
): (x: number, z: number) => number {
  const segs = lite ? INDUSTRIAL_TERRAIN.segmentsLite : INDUSTRIAL_TERRAIN.segments;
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
          : floor + smoothstep(0, 10, d) * 1.2 + smoothstep(20, influence - margin, d) * 80;
        if (allow < caps[index]) caps[index] = allow;
        if ((pad === 0 || c > 30) && c < 110) {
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

  // Smooth the lot base so buildings sit on an even industrial pad.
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

  const lotOpts = { octaves: 2, frequency: INDUSTRIAL_TERRAIN.lotFrequency };
  const ridgeOpts = { octaves: INDUSTRIAL_TERRAIN.ridgeOctaves, frequency: INDUSTRIAL_TERRAIN.ridgeFrequency, sharpness: 1.8 };
  const rubbleOpts = { octaves: INDUSTRIAL_TERRAIN.rubbleOctaves, frequency: INDUSTRIAL_TERRAIN.rubbleFrequency, gain: 0.55 };
  const pitSpots = track.pitLanes.flatMap((lane) => lane.approachSamples.filter((_, i) => i % 4 === 0));
  const grains = new Float32Array(count);

  for (let iz = 0; iz <= segs; iz += 1) {
    const z = -halfW + iz * cell;
    for (let ix = 0; ix <= segs; ix += 1) {
      const x = -halfW + ix * cell;
      const index = iz * cols + ix;
      const clear = clears[index];
      const safeMask = smoothstep(margin, margin + 12, clear);
      const grain = fbm2D(noise, x, z, lotOpts);
      grains[index] = grain;
      const lotY = base[index] - LOT_GAP + grain * INDUSTRIAL_TERRAIN.lotAmplitude * safeMask;

      // Building district stays flat; quarry cliffs rise only beyond it.
      const quarryMask = smoothstep(INDUSTRIAL_TERRAIN.lotEnd, INDUSTRIAL_TERRAIN.quarryFull, clear) * safeMask;
      let y = lotY;
      if (quarryMask > 0) {
        const ridge = ridgeNoise2D(noise, x + 173, z - 89, ridgeOpts);
        const rubble = fbm2D(noise, x - 421, z + 257, rubbleOpts);
        const crest = Math.min(1, Math.max(0, (ridge - 0.06) * 1.55));
        const raw = crest * INDUSTRIAL_TERRAIN.ridgeAmplitude + 3;
        const step = INDUSTRIAL_TERRAIN.terraceStep;
        const level = raw / step;
        const bench = (Math.floor(level) + smoothstep(0.55, 1, level - Math.floor(level))) * step;
        const cliff = mix(raw, bench, 0.6);
        const debris = (rubble * 0.5 + 0.5) * INDUSTRIAL_TERRAIN.rubbleAmplitude;
        y += (cliff + debris) * quarryMask;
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
    const height01 = (heights[i] - base[i]) / 40;
    paintIndustrial(tint, nor.getY(i), height01, grains[i]);
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  store.geos.push(geometry);
  store.mats.push(material);
  const ground = new THREE.Mesh(geometry, material);
  ground.name = "industrial-city-terrain";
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
