import * as THREE from "three";
import { PIT_ROAD_WIDTH, SHORTCUT_HALF_WIDTH } from "../../config/constants";
import { createProceduralNoise, fbm2D, smoothstep, type ProceduralNoise } from "../../utils/proceduralNoise";
import { pitApproachWidthOf, pitForkShift, pitOuterWiden, pitSurfaceY } from "../pitHub";
import type { MeshStore } from "../props";
import { frameAt, tInRange, type TrackRuntime } from "./trackData";

export const INDUSTRIAL_CITY_SEED = 0x51ab3c;

export const INDUSTRIAL_TERRAIN = {
  segments: 112,
  segmentsLite: 80,
  lotFrequency: 0.018,
  lotAmplitude: 0.12,
  blockFrequency: 0.012,
  blockOctaves: 3,
  blockSteps: 6,
  blockHeight: 42,
  blockCells: 2,
  lotEnd: 62,
  skylineFull: 104,
} as const;

const ROAD_GAP = 0.6;
const LOT_GAP = 0.4;

const STEEL_LIGHT = new THREE.Color(0x4a5568);
const STEEL_DARK = new THREE.Color(0x2d3748);
const PRECAST = new THREE.Color(0x8a94a0);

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

function blockHash(x: number, z: number, salt: number): number {
  let h = Math.imul(x + 4096, 73856093) ^ Math.imul(z + 4096, 19349663) ^ Math.imul(salt, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function createIndustrialMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.12,
    envMapIntensity: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const yellow = { value: new THREE.Color(0xf6c90e) };
  const cyan = { value: new THREE.Color(0x38bdf8) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSafety = yellow;
    shader.uniforms.uCyan = cyan;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 aBlock;\nvarying vec3 vBlock;\nvarying vec3 vIndPos;\nvarying vec3 vIndN;",
      )
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBlock = aBlock;\nvIndPos = position;\nvIndN = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform vec3 uSafety;
uniform vec3 uCyan;
varying vec3 vBlock;
varying vec3 vIndPos;
varying vec3 vIndN;
float indHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float indSeam(float v, float period, float width) {
  float f = abs(fract(v / period + 0.5) - 0.5) * period;
  float aa = max(fwidth(v), 0.001);
  return (1.0 - smoothstep(width, width + aa * 1.5, f)) * (1.0 - smoothstep(period * 0.08, period * 0.3, aa));
}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float indWall = 1.0 - step(0.6, abs(vIndN.y));
        vec2 indUv = indWall > 0.5 ? vec2(abs(vIndN.x) > 0.5 ? vIndPos.z : vIndPos.x, vIndPos.y) : vIndPos.xz;
        float grainFade = 1.0 - smoothstep(0.08, 0.3, length(fwidth(indUv)));
        float indGrain = (indHash(floor(indUv * 6.0)) * 0.06 - 0.03) * grainFade;
        float indPanel = max(indSeam(indUv.x, 6.0, 0.08), indSeam(indUv.y, indWall > 0.5 ? 3.5 : 6.0, 0.08));
        float indTone = indHash(floor(indUv / vec2(6.0, indWall > 0.5 ? 3.5 : 6.0))) * 0.08 - 0.04;
        float ribPhase = indUv.x * 5.2;
        float ribFade = 1.0 - smoothstep(1.2, 3.0, fwidth(ribPhase));
        float indRib = sin(ribPhase) * 0.09 * ribFade * indWall * step(0.5, vBlock.z);
        diffuseColor.rgb *= 1.0 + indGrain + indTone + indRib - indPanel * 0.22;
        vec3 indAccentCol = vBlock.z > 1.5 ? uCyan : uSafety;
        float below = vBlock.x - vIndPos.y;
        float aaY = max(fwidth(vIndPos.y), 0.02);
        float topLine = smoothstep(0.25, 0.25 + aaY, below) * (1.0 - smoothstep(0.7, 0.7 + aaY, below));
        float gapLine = indSeam(indUv.x, 18.0, 0.12) * step(0.6, indHash(vec2(floor(indUv.x / 18.0 + 0.5), floor(vBlock.x))));
        float accentOn = step(0.35, indHash(vec2(floor(indUv.x / 14.0), floor(vBlock.x))));
        float indAccent = max(topLine * accentOn, gapLine * 0.8) * indWall * step(-0.5, vBlock.z) * step(1.5, vBlock.x - vBlock.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, indAccentCol, indAccent * 0.85);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += indAccentCol * indAccent * 0.25;",
      );
  };
  material.customProgramCacheKey = () => "industrial-block-terrain";
  return material;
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
  const blockOpts = { octaves: INDUSTRIAL_TERRAIN.blockOctaves, frequency: INDUSTRIAL_TERRAIN.blockFrequency };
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

      if (pitSpots.some((spot) => Math.abs(spot.x - x) < 24 && Math.abs(spot.z - z) < 24)) {
        const pitY = pitSurfaceY(track, x, z);
        if (pitY !== null) caps[index] = Math.min(caps[index], pitY - ROAD_GAP);
      }
      heights[index] = Math.min(lotY, caps[index]);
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

  // Stepped industrial blocks beyond the building district.
  const span = INDUSTRIAL_TERRAIN.blockCells;
  const blocks = Math.ceil(segs / span);
  const blockTop = new Float32Array(blocks * blocks).fill(NaN);
  const blockKind = new Float32Array(blocks * blocks);
  const steps = INDUSTRIAL_TERRAIN.blockSteps;
  for (let bz = 0; bz < blocks; bz += 1) {
    for (let bx = 0; bx < blocks; bx += 1) {
      const x0 = bx * span;
      const z0 = bz * span;
      const x1 = Math.min(segs, x0 + span);
      const z1 = Math.min(segs, z0 + span);
      let clear = Infinity;
      let cap = Infinity;
      let floorY = -Infinity;
      let baseSum = 0;
      let n = 0;
      for (let iz = z0; iz <= z1; iz += 1) {
        for (let ix = x0; ix <= x1; ix += 1) {
          const i = iz * cols + ix;
          clear = Math.min(clear, clears[i]);
          cap = Math.min(cap, caps[i]);
          floorY = Math.max(floorY, heights[i]);
          baseSum += base[i];
          n += 1;
        }
      }
      const safeMask = smoothstep(margin, margin + 12, clear);
      const mask = smoothstep(INDUSTRIAL_TERRAIN.lotEnd, INDUSTRIAL_TERRAIN.skylineFull, clear) * safeMask;
      if (mask <= 0.05) continue;
      // Merge neighbouring cells into wider factory footprints.
      const macroX = Math.floor(bx / 2);
      const macroZ = Math.floor(bz / 2);
      const merge = blockHash(macroX, macroZ, 3);
      const sx = merge < 0.55 ? macroX * 2 : bx;
      const sz = merge < 0.3 ? macroZ * 2 : bz;
      const wx = -halfW + (sx + 0.5) * span * cell;
      const wz = -halfW + (sz + 0.5) * span * cell;
      const fbm = Math.min(0.999, Math.max(0, fbm2D(noise, wx + 173, wz - 89, blockOpts) * 1.6 + 0.55 + (blockHash(sx, sz, 7) - 0.5) * 0.4));
      const stepped = Math.floor(fbm * steps) / steps;
      const tier = Math.floor(mask * 3.999) / 3;
      const lift = (0.2 + stepped * 0.8) * INDUSTRIAL_TERRAIN.blockHeight * (0.3 + tier * 0.7);
      const street = blockHash(bx, bz, 11) < 0.05;
      const unit = INDUSTRIAL_TERRAIN.blockHeight / steps;
      const raw = baseSum / n + (street ? unit * 0.5 : lift);
      const top = Math.floor(Math.min(raw, cap) / (unit * 0.5)) * (unit * 0.5);
      if (top < floorY + 1.5) continue;
      const k = bz * blocks + bx;
      blockTop[k] = top;
      const kind = blockHash(sx, sz, 19);
      blockKind[k] = kind < 0.4 ? 0 : kind < 0.8 ? 1 : 2;
    }
  }

  const positions: number[] = [];
  const colors: number[] = [];
  const attrs: number[] = [];
  const tint = new THREE.Color();
  const quad = (
    a: number[], b: number[], c: number[], d: number[],
    color: THREE.Color, top: number, bottom: number, kind: number,
  ): void => {
    for (const v of [a, b, c, a, c, d]) {
      positions.push(v[0], v[1], v[2]);
      colors.push(color.r, color.g, color.b);
      attrs.push(top, bottom, kind);
    }
  };
  const gridPoint = (ix: number, iz: number): number[] => [-halfW + ix * cell, heights[iz * cols + ix], -halfW + iz * cell];

  for (let iz = 0; iz < segs; iz += 1) {
    for (let ix = 0; ix < segs; ix += 1) {
      const k = Math.floor(iz / span) * blocks + Math.floor(ix / span);
      if (!Number.isNaN(blockTop[k])) continue;
      const i = iz * cols + ix;
      tint.copy(STEEL_DARK).lerp(STEEL_LIGHT, Math.min(1, Math.max(0, 0.55 + grains[i] * 0.6)));
      // Winding matches PlaneGeometry rotated -PI/2: +Y facing.
      quad(gridPoint(ix, iz), gridPoint(ix, iz + 1), gridPoint(ix + 1, iz + 1), gridPoint(ix + 1, iz), tint, 0, 0, -1);
    }
  }

  const edgeLow = (bx: number, bz: number, dx: number, dz: number): number => {
    const nx = bx + dx;
    const nz = bz + dz;
    if (nx >= 0 && nz >= 0 && nx < blocks && nz < blocks) {
      const other = blockTop[nz * blocks + nx];
      if (!Number.isNaN(other)) return other;
    }
    let low = Infinity;
    const x0 = bx * span;
    const z0 = bz * span;
    const x1 = Math.min(segs, x0 + span);
    const z1 = Math.min(segs, z0 + span);
    for (let s = 0; s <= span; s += 1) {
      const ix = dx < 0 ? x0 : dx > 0 ? x1 : Math.min(x1, x0 + s);
      const iz = dz < 0 ? z0 : dz > 0 ? z1 : Math.min(z1, z0 + s);
      low = Math.min(low, heights[iz * cols + ix]);
    }
    return low - 0.2;
  };

  for (let bz = 0; bz < blocks; bz += 1) {
    for (let bx = 0; bx < blocks; bx += 1) {
      const k = bz * blocks + bx;
      const top = blockTop[k];
      if (Number.isNaN(top)) continue;
      const kind = blockKind[k];
      const ax = -halfW + bx * span * cell;
      const az = -halfW + bz * span * cell;
      const cx = -halfW + Math.min(segs, (bx + 1) * span) * cell;
      const cz = -halfW + Math.min(segs, (bz + 1) * span) * cell;
      const shade = blockHash(bx, bz, 23);
      if (kind === 0) tint.copy(PRECAST).lerp(STEEL_LIGHT, shade * 0.25);
      else tint.copy(STEEL_LIGHT).lerp(PRECAST, 0.25 + shade * 0.3);
      quad([ax, top, az], [ax, top, cz], [cx, top, cz], [cx, top, az], tint, top, top, kind);
      if (kind === 0) tint.copy(PRECAST).lerp(STEEL_LIGHT, 0.35 + shade * 0.2);
      else tint.copy(STEEL_DARK).lerp(STEEL_LIGHT, 0.35 + shade * 0.65);
      const wall = (dx: number, dz: number, p: number[], q: number[]): void => {
        const low = edgeLow(bx, bz, dx, dz);
        if (low >= top - 0.01) return;
        quad([p[0], top, p[1]], [p[0], low, p[1]], [q[0], low, q[1]], [q[0], top, q[1]], tint, top, low, kind);
      };
      wall(-1, 0, [ax, az], [ax, cz]);
      wall(1, 0, [cx, cz], [cx, az]);
      wall(0, -1, [cx, az], [ax, az]);
      wall(0, 1, [ax, cz], [cx, cz]);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("aBlock", new THREE.Float32BufferAttribute(attrs, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();

  const material = createIndustrialMaterial();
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
    const block = blockTop[Math.floor(iz / span) * blocks + Math.floor(ix / span)];
    if (!Number.isNaN(block)) return block;
    const fx = gx - ix;
    const fz = gz - iz;
    const a = iz * cols + ix;
    const yA = heights[a];
    const yB = heights[a + 1];
    const yC = heights[a + cols];
    const yD = heights[a + cols + 1];
    return mix(mix(yA, yB, fx), mix(yC, yD, fx), fz);
  };
  activeHeight = heightAt;
  return heightAt;
}
