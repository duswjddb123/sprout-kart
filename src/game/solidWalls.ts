import {
  COURSE_MIN_CLEAR,
  CCD_MAX_SUBSTEPS,
  CCD_MIN_SUBSTEPS,
  CCD_SUBSTEP_DIST,
  PHYSICS_MAX_SUBSTEP_DIST,
  PIT_GATE_OPEN_WIDTH,
  PIT_ROAD_WIDTH,
  SHORTCUT_HALF_WIDTH,
  SIDE_FENCE_HEIGHT,
  USE_BLACKHOLE_PIT_TUNNEL,
  PIT_APPROACH_GAP,
  PIT_DIVIDER_START_AHEAD,
  PIT_SEPARATOR_HEIGHT,
  WALL_BLOCK_Y_MAX,
  WALL_LAYER_Y_TOLERANCE,
  WALL_SLIDE_MAX_ANGLE_DEG,
} from "../config/constants";
import { clamp, positiveMod } from "./math";
import type { KartBody } from "./physics";
import { driveCorridor, insidePitApproach, PIT_COLLIDER_CLEAR, pitApproachWidthOf, pitDividerColliderAt, pitDividerColliderOffset, pitForkAt, pitForkShift, pitOuterWiden, pitRailBlocked, pitSideAt } from "./pitHub";
import { gridFor } from "./sampleGrid";
import { frameAt, loopDelta, projectNear, safeFenceLateral, type Frame, type TrackRuntime } from "./tracks/trackData";
import { nearIceLoopRail } from "./tracks/iceLoop";

const sampleIndexMaps = new WeakMap<Frame[], Map<Frame, number>>();

function sampleIndex(track: TrackRuntime, frame: Frame): number {
  let map = sampleIndexMaps.get(track.samples);
  if (!map) {
    map = new Map(track.samples.map((sample, index) => [sample, index]));
    sampleIndexMaps.set(track.samples, map);
  }
  return map.get(frame) ?? 0;
}

export type WallSource = "main" | "pit-road" | "pit-hub" | "shortcut" | "mouth" | "divider";

export interface SolidWallSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  yMin: number;
  yMax: number;
  nx: number;
  nz: number;
  source: WallSource;
  segIdx: number;
  side: number;
  twoSided?: boolean;
  ownerS?: number;
}

export interface SolidWallWorld {
  segments: SolidWallSegment[];
  cellSize: number;
  grid: Map<string, number[]>;
  seamGaps: number;
  inwardFails: number;
}

export interface WallContact {
  nx: number;
  nz: number;
  x: number;
  z: number;
  source: WallSource;
  headOn: boolean;
  angleDeg: number;
}

const CELL = 6;
const ROAD_HALF = PIT_ROAD_WIDTH * 0.5;
const PUSH_PAD = 0.05;
const nearbyFrames: Frame[] = [];
function cellKey(ix: number, iz: number): string {
  return `${ix},${iz}`;
}

function pointOnWall(frame: { x: number; z: number; nx: number; nz: number }, side: number, half: number): { x: number; z: number } {
  return { x: frame.x + frame.nx * side * half, z: frame.z + frame.nz * side * half };
}

function inwardNormal(x1: number, z1: number, x2: number, z2: number, insideX: number, insideZ: number): { nx: number; nz: number } {
  const tx = x2 - x1;
  const tz = z2 - z1;
  const len = Math.hypot(tx, tz) || 1;
  let nx = -tz / len;
  let nz = tx / len;
  const mx = (x1 + x2) * 0.5;
  const mz = (z1 + z2) * 0.5;
  if ((insideX - mx) * nx + (insideZ - mz) * nz < 0) {
    nx = -nx;
    nz = -nz;
  }
  return { nx, nz };
}

function pushSegment(
  segments: SolidWallSegment[],
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  yMin: number,
  yMax: number,
  insideX: number,
  insideZ: number,
  source: WallSource,
  segIdx: number,
  side: number,
  ownerS?: number,
): void {
  if (Math.hypot(x2 - x1, z2 - z1) < 0.02) return;
  const normal = inwardNormal(x1, z1, x2, z2, insideX, insideZ);
  segments.push({
    x1,
    z1,
    x2,
    z2,
    yMin,
    yMax,
    nx: normal.nx,
    nz: normal.nz,
    source,
    segIdx,
    side,
    ownerS,
  });
}

function indexWorld(segments: SolidWallSegment[]): Map<string, number[]> {
  const grid = new Map<string, number[]>();
  segments.forEach((seg, index) => {
    const minX = Math.min(seg.x1, seg.x2) - 1.2;
    const maxX = Math.max(seg.x1, seg.x2) + 1.2;
    const minZ = Math.min(seg.z1, seg.z2) - 1.2;
    const maxZ = Math.max(seg.z1, seg.z2) + 1.2;
    const x0 = Math.floor(minX / CELL);
    const x1 = Math.floor(maxX / CELL);
    const z0 = Math.floor(minZ / CELL);
    const z1 = Math.floor(maxZ / CELL);
    for (let ix = x0; ix <= x1; ix += 1) {
      for (let iz = z0; iz <= z1; iz += 1) {
        const key = cellKey(ix, iz);
        const bucket = grid.get(key);
        if (bucket) bucket.push(index);
        else grid.set(key, [index]);
      }
    }
  });
  return grid;
}

function addMainWalls(track: TrackRuntime, segments: SolidWallSegment[]): void {
  const half = track.def.roadHalfWidth;
  const count = track.samples.length;
  for (const side of [1, -1] as const) {
    let prev: { x: number; z: number; yMin: number; yMax: number; cx: number; cz: number } | null = null;
    let run = 0;
    const closedAt = (index: number): boolean => {
      const bound = track.boundaries[index];
      return side > 0 ? bound.hasLeftWall : bound.hasRightWall;
    };
    for (let i = 0; i < count; i += 1) {
      if (!closedAt(i)) {
        prev = null;
        run += 1;
        continue;
      }
      const frame = track.samples[i];
      if (nearIceLoopRail(track, frame.s)) {
        prev = null;
        run += 1;
        continue;
      }
      const bound = track.boundaries[i];
      const point = pointOnWall(frame, side, half + 0.55);
      const node = { x: point.x, z: point.z, yMin: bound.wallBaseY, yMax: bound.wallTopY, cx: frame.x, cz: frame.z };
      if (prev) {
        pushSegment(
          segments,
          prev.x,
          prev.z,
          node.x,
          node.z,
          Math.min(prev.yMin, node.yMin) - 1.15,
          Math.max(prev.yMax, node.yMax) + WALL_BLOCK_Y_MAX,
          (prev.cx + node.cx) * 0.5,
          (prev.cz + node.cz) * 0.5,
          "main",
          run,
          side,
          frame.s,
        );
      }
      prev = node;
    }
    if (closedAt(0) && closedAt(count - 1) && prev) {
      const frame = track.samples[0];
      const bound = track.boundaries[0];
      const point = pointOnWall(frame, side, half + 0.55);
      pushSegment(
        segments,
        prev.x,
        prev.z,
        point.x,
        point.z,
        Math.min(prev.yMin, bound.wallBaseY) - 1.15,
        Math.max(prev.yMax, bound.wallTopY) + WALL_BLOCK_Y_MAX,
        (prev.cx + frame.x) * 0.5,
        (prev.cz + frame.z) * 0.5,
        "main",
        run,
        side,
        frame.s,
      );
    }
  }
}

function localRoadS(track: TrackRuntime, x: number, z: number, y: number): number {
  return projectNear(track, x, z, undefined, y).s;
}

function wallInvadesRoad(track: TrackRuntime, x: number, z: number, y: number): boolean {
  const half = track.def.roadHalfWidth;
  const selfS = localRoadS(track, x, z, y);
  for (const frame of gridFor(track.samples).nearby(x, z, half * 0.92, nearbyFrames)) {
    if (Math.abs(loopDelta(frame.s, selfS, track.length)) < 36) continue;
    if (Math.abs(frame.y - y) >= 2.4) continue;
    if (Math.hypot(frame.x - x, frame.z - z) < half * 0.92) return true;
  }
  if (track.shortcut) {
    for (const frame of track.shortcut.samples) {
      if (Math.abs(frame.y - y) >= 2.4) continue;
      if (Math.hypot(frame.x - x, frame.z - z) < SHORTCUT_HALF_WIDTH * 0.92) return true;
    }
  }
  if (!USE_BLACKHOLE_PIT_TUNNEL) {
    for (const lane of track.pitLanes) {
      for (const samples of [lane.entrySamples, lane.exitSamples]) {
        for (const sample of samples) {
          if (Math.abs(sample.y - y) >= 2.4) continue;
          if (Math.hypot(sample.x - x, sample.z - z) < ROAD_HALF * 0.92) return true;
        }
      }
    }
  } else {
    for (const lane of track.pitLanes) {
      const mouthS = lane.entryTrackT * track.length - lane.approachLength;
      const side = lane.entrySide === "left" ? 1 : -1;
      for (const sample of lane.approachSamples) {
        if (Math.abs(sample.y - y) >= 2.4) continue;
        if (Math.hypot(sample.x - x, sample.z - z) >= pitApproachWidthOf(track) * 0.42) continue;
        if (sample.s >= PIT_DIVIDER_START_AHEAD) return true;
        const frame = frameAt(track, mouthS + sample.s);
        const along = (x - frame.x) * frame.tx + (z - frame.z) * frame.tz;
        if (Math.abs(along) > 2) continue;
        const lat = ((x - frame.x) * frame.nx + (z - frame.z) * frame.nz) * side;
        const corridor = driveCorridor(track, mouthS + sample.s);
        const outer = side < 0 ? corridor.rightWall : corridor.leftWall;
        if (lat > half - 1.2 && lat < outer - 0.6) return true;
      }
    }
  }
  return false;
}

function wallCrossesDriveLane(track: TrackRuntime, seg: SolidWallSegment): boolean {
  const half = track.def.roadHalfWidth;
  const crosses = (ax: number, az: number, bx: number, bz: number): boolean => segmentsIntersect(seg.x1, seg.z1, seg.x2, seg.z2, ax, az, bx, bz);
  for (let step = 0; step <= 3; step += 1) {
    const u = step / 3;
    const x = seg.x1 + (seg.x2 - seg.x1) * u;
    const z = seg.z1 + (seg.z2 - seg.z1) * u;
    if (wallInvadesRoad(track, x, z, seg.yMin)) return true;
  }
  const count = track.samples.length;
  const mx = (seg.x1 + seg.x2) * 0.5;
  const mz = (seg.z1 + seg.z2) * 0.5;
  const reach = Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1) * 0.5 + half + 6;
  const seen = new Set<number>();
  for (const frame of gridFor(track.samples).nearby(mx, mz, reach, nearbyFrames)) {
    const index = sampleIndex(track, frame);
    for (const i of [index, (index - 1 + count) % count]) {
      if (seen.has(i)) continue;
      seen.add(i);
      const a = track.samples[i];
      const b = track.samples[(i + 1) % count];
      if (Math.abs(a.y - seg.yMin) >= 2.4 && Math.abs(b.y - seg.yMin) >= 2.4) continue;
      for (const lat of [0, half * 0.4, -half * 0.4, half * 0.8, -half * 0.8]) {
        if (crosses(a.x + a.nx * lat, a.z + a.nz * lat, b.x + b.nx * lat, b.z + b.nz * lat)) return true;
      }
    }
  }
  if (track.shortcut) {
    const samples = track.shortcut.samples;
    for (let i = 0; i < samples.length - 1; i += 1) {
      const a = samples[i];
      const b = samples[i + 1];
      if (Math.abs(a.y - seg.yMin) >= 2.4) continue;
      for (const lat of [0, SHORTCUT_HALF_WIDTH * 0.4, -SHORTCUT_HALF_WIDTH * 0.4, SHORTCUT_HALF_WIDTH * 0.8, -SHORTCUT_HALF_WIDTH * 0.8]) {
        if (crosses(a.x + a.nx * lat, a.z + a.nz * lat, b.x + b.nx * lat, b.z + b.nz * lat)) return true;
      }
    }
  }
  if (!USE_BLACKHOLE_PIT_TUNNEL) {
    for (const lane of track.pitLanes) {
      for (const samples of [lane.entrySamples, lane.exitSamples]) {
        for (let i = 0; i < samples.length - 1; i += 1) {
          const a = samples[i];
          const b = samples[i + 1];
          if (Math.abs(a.y - seg.yMin) >= 2.4) continue;
          for (const lat of [0, ROAD_HALF * 0.4, -ROAD_HALF * 0.4, ROAD_HALF * 0.8, -ROAD_HALF * 0.8]) {
            if (crosses(a.x + a.nx * lat, a.z + a.nz * lat, b.x + b.nx * lat, b.z + b.nz * lat)) return true;
          }
        }
      }
    }
  } else {
    const pitHalf = pitApproachWidthOf(track) * 0.5;
    for (const lane of track.pitLanes) {
      const samples = lane.approachSamples;
      for (let i = 0; i < samples.length - 1; i += 1) {
        const a = samples[i];
        const b = samples[i + 1];
        if (Math.abs(a.y - seg.yMin) >= 2.4) continue;
        if (a.s < PIT_DIVIDER_START_AHEAD) {
          const mouthS = lane.entryTrackT * track.length - lane.approachLength;
          const side = lane.entrySide === "left" ? 1 : -1;
          const fa = frameAt(track, mouthS + a.s);
          const fb = frameAt(track, mouthS + b.s);
          const ca = driveCorridor(track, mouthS + a.s);
          const cb = driveCorridor(track, mouthS + b.s);
          const oa = side < 0 ? ca.rightWall : ca.leftWall;
          const ob = side < 0 ? cb.rightWall : cb.leftWall;
          for (const u of [0, 0.3, 0.6, 0.85]) {
            const la = side * (half - 0.4 + (oa - half) * u);
            const lb = side * (half - 0.4 + (ob - half) * u);
            if (crosses(fa.x + fa.nx * la, fa.z + fa.nz * la, fb.x + fb.nx * lb, fb.z + fb.nz * lb)) return true;
          }
          continue;
        }
        for (const lat of [0, pitHalf * 0.4, -pitHalf * 0.4, pitHalf * 0.75, -pitHalf * 0.75]) {
          if (crosses(a.x + a.nx * lat, a.z + a.nz * lat, b.x + b.nx * lat, b.z + b.nz * lat)) return true;
        }
      }
    }
  }
  return false;
}

function railClearOfMain(track: TrackRuntime, x: number, z: number, y: number): boolean {
  const proj = projectNear(track, x, z, undefined, y);
  return Math.abs(proj.lateral) > track.def.roadHalfWidth + 1.15 || Math.abs(y - proj.frame.y) > 2.2;
}

function addApproachWalls(track: TrackRuntime, segments: SolidWallSegment[]): void {
  if (!USE_BLACKHOLE_PIT_TUNNEL) return;
  const half = track.def.roadHalfWidth;
  for (const lane of track.pitLanes) {
    const samples = lane.approachSamples;
    if (samples.length < 2) continue;
    const side = lane.entrySide === "left" ? 1 : -1;
    const mouthS = lane.entryTrackT * track.length - lane.approachLength;
    // Weld pre-mouth main fence directly to outer pit-road start so zero pre-mouth hole exists.
    const preF = frameAt(track, mouthS - 2.2);
    const startF = frameAt(track, mouthS);
    const forkShift = pitForkShift(track);
    const clearLat = half + PIT_COLLIDER_CLEAR;
    const outerAt = (along: number): number => side * Math.max(clearLat, half + forkShift + pitOuterWiden(along, track) + 0.12);
    const startOuter = outerAt(0);
    pushSegment(
      segments,
      preF.x + preF.nx * side * (half + 0.55),
      preF.z + preF.nz * side * (half + 0.55),
      startF.x + startF.nx * startOuter,
      startF.z + startF.nz * startOuter,
      Math.min(preF.y, startF.y) - 0.6,
      Math.max(preF.y, startF.y) + SIDE_FENCE_HEIGHT + 1.2,
      startF.x,
      startF.z,
      "pit-road",
      0,
      side,
      startF.s,
    );
    for (let i = 1; i < samples.length; i += 1) {
      const a = samples[i - 1];
      const b = samples[i];
      const fa = frameAt(track, mouthS + a.s);
      const fb = frameAt(track, mouthS + b.s);
      const outerA = outerAt(a.s);
      const outerB = outerAt(b.s);
      const pitLat = side * (half + forkShift + PIT_APPROACH_GAP + pitApproachWidthOf(track) * 0.5);
      const insideLat = a.s >= PIT_DIVIDER_START_AHEAD ? pitLat : 0;
      pushSegment(
        segments,
        fa.x + fa.nx * outerA,
        fa.z + fa.nz * outerA,
        fb.x + fb.nx * outerB,
        fb.z + fb.nz * outerB,
        Math.min(fa.y, fb.y) - 0.6,
        Math.max(fa.y, fb.y) + SIDE_FENCE_HEIGHT + 1.2,
        fa.x + fa.nx * insideLat,
        fa.z + fa.nz * insideLat,
        "pit-road",
        i,
        side,
        fb.s,
      );
      if (b.s <= PIT_DIVIDER_START_AHEAD) continue;
      const alongA = Math.max(a.s, PIT_DIVIDER_START_AHEAD);
      const da = a.s < PIT_DIVIDER_START_AHEAD ? frameAt(track, mouthS + PIT_DIVIDER_START_AHEAD) : fa;
      const divA = side * pitDividerColliderAt(track, alongA, lane.approachLength);
      const divB = side * pitDividerColliderAt(track, b.s, lane.approachLength);
      const before = segments.length;
      pushSegment(
        segments,
        da.x + da.nx * divA,
        da.z + da.nz * divA,
        fb.x + fb.nx * divB,
        fb.z + fb.nz * divB,
        Math.min(da.y, fb.y) - 0.6,
        Math.max(da.y, fb.y) + PIT_SEPARATOR_HEIGHT + 1.4,
        da.x,
        da.z,
        "divider",
        i,
        -side,
        fb.s,
      );
      const added = segments[segments.length - 1];
      if (added && segments.length > before) added.twoSided = true;
    }
    // Close behind the portal box and weld divider back to post-fork main fence so karts never escape past the portal.
    const endS = mouthS + lane.approachLength;
    const endF = frameAt(track, endS);
    const postF = frameAt(track, endS + 2.4);
    const endDivLat = side * pitDividerColliderOffset(track);
    const endOuterLat = side * (half + forkShift + PIT_APPROACH_GAP + pitApproachWidthOf(track) + 0.12);
    const capF = frameAt(track, endS + 2.2);
    pushSegment(
      segments,
      capF.x + capF.nx * endDivLat,
      capF.z + capF.nz * endDivLat,
      capF.x + capF.nx * endOuterLat,
      capF.z + capF.nz * endOuterLat,
      Math.min(endF.y, capF.y) - 0.6,
      Math.max(endF.y, capF.y) + SIDE_FENCE_HEIGHT + 1.4,
      endF.x + endF.nx * ((endDivLat + endOuterLat) * 0.5),
      endF.z + endF.nz * ((endDivLat + endOuterLat) * 0.5),
      "pit-road",
      900 + lane.id,
      side,
      endF.s,
    );
    pushSegment(
      segments,
      endF.x + endF.nx * side * clearLat,
      endF.z + endF.nz * side * clearLat,
      postF.x + postF.nx * side * (half + 0.55),
      postF.z + postF.nz * side * (half + 0.55),
      Math.min(endF.y, postF.y) - 0.6,
      Math.max(endF.y, postF.y) + SIDE_FENCE_HEIGHT + 1.4,
      postF.x,
      postF.z,
      "main",
      920 + lane.id,
      side,
      postF.s,
    );
  }
}

function dropForkMainLaneIntruders(track: TrackRuntime, segments: SolidWallSegment[]): void {
  const half = track.def.roadHalfWidth;
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const seg = segments[i];
    if (seg.source !== "pit-road" && seg.source !== "mouth" && seg.source !== "main") continue;
    const y = wallRoadY(seg);
    let drop = false;
    for (const u of [0, 0.5, 1]) {
      const px = seg.x1 + (seg.x2 - seg.x1) * u;
      const pz = seg.z1 + (seg.z2 - seg.z1) * u;
      const proj = projectNear(track, px, pz, undefined, y);
      if (Math.abs(proj.frame.y - y) >= 2.4) continue;
      const inFork = track.pitLanes.some((lane) => {
        const mouthS = lane.entryTrackT * track.length - lane.approachLength;
        const ahead = loopDelta(proj.s, mouthS, track.length);
        return ahead >= -0.4 && ahead <= lane.approachLength + 0.6;
      });
      if (!inFork) continue;
      if (seg.segIdx >= 900) continue;
      if (Math.abs(proj.lateral) < half - 0.65) {
        drop = true;
        break;
      }
      if ((seg.source === "main" || seg.source === "mouth") && proj.lateral * pitSideAt(track, proj.s) > half - 1.2) {
        drop = true;
        break;
      }
    }
    if (drop) segments.splice(i, 1);
  }
  // Clear any leftover collider inside the widened pit corridor.
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const seg = segments[i];
    if (seg.source === "pit-road" || seg.source === "divider" || seg.source === "pit-hub") continue;
    const y = wallRoadY(seg);
    let drop = false;
    for (const lane of track.pitLanes) {
      const side = lane.entrySide === "left" ? 1 : -1;
      const mouthS = lane.entryTrackT * track.length - lane.approachLength;
      const mid = frameAt(track, mouthS + lane.approachLength * 0.5);
      if (Math.hypot(seg.x1 - mid.x, seg.z1 - mid.z) > lane.approachLength + half + pitApproachWidthOf(track)) continue;
      for (const u of [0, 0.5, 1]) {
        const px = seg.x1 + (seg.x2 - seg.x1) * u;
        const pz = seg.z1 + (seg.z2 - seg.z1) * u;
        for (const sample of lane.approachSamples) {
          if (Math.abs(sample.y - y) >= 2.4 || sample.s > lane.approachLength - 1) continue;
          const frame = frameAt(track, mouthS + sample.s);
          const along = (px - frame.x) * frame.tx + (pz - frame.z) * frame.tz;
          if (Math.abs(along) > 1.2) continue;
          const lat = ((px - frame.x) * frame.nx + (pz - frame.z) * frame.nz) * side;
          const corridor = driveCorridor(track, mouthS + sample.s);
          const outer = side < 0 ? corridor.rightWall : corridor.leftWall;
          if (lat > half - 1.2 && lat < outer - 0.3) {
            drop = true;
            break;
          }
        }
        if (drop) break;
      }
      if (drop) break;
    }
    if (drop) segments.splice(i, 1);
  }
}

function addPitRoadWalls(track: TrackRuntime, segments: SolidWallSegment[]): void {
  const network = track.pitNetwork;
  if (!network || USE_BLACKHOLE_PIT_TUNNEL) return;
  network.lanes.forEach((lane, laneIndex) => {
    const bounds = network.pitRoadBoundaries[laneIndex];
    const roads = [
      { samples: lane.entrySamples, walls: bounds.entry, sideBase: 1 },
      { samples: lane.exitSamples, walls: bounds.exit, sideBase: -1 },
    ];
    for (const road of roads) {
      for (const side of [1, -1] as const) {
        let prev: { x: number; z: number; y: number; cx: number; cz: number } | null = null;
        let run = lane.id * 10 + road.sideBase;
        for (let i = 0; i < road.samples.length; i += 1) {
          const bound = road.walls[Math.min(i, road.walls.length - 1)];
          const open = side > 0 ? !bound.hasLeftWall : !bound.hasRightWall;
          const sample = road.samples[i];
          const point = pointOnWall(sample, side, ROAD_HALF + 0.25);
          const nearMainGate = track.pitLanes.some((lane) => {
            const entry = frameAt(track, lane.entryTrackT * track.length);
            const exit = frameAt(track, lane.exitTrackT * track.length);
            return Math.hypot(sample.x - entry.x, sample.z - entry.z) < PIT_GATE_OPEN_WIDTH * 0.5
              || Math.hypot(sample.x - exit.x, sample.z - exit.z) < PIT_GATE_OPEN_WIDTH * 0.5;
          });
          if (open || nearMainGate || !railClearOfMain(track, point.x, point.z, sample.y)) {
            prev = null;
            run += 100;
            continue;
          }
          const node = { x: point.x, z: point.z, y: sample.y, cx: sample.x, cz: sample.z };
          if (prev && pitRailBlocked(track, prev.x, prev.z, node.x, node.z, (prev.y + node.y) * 0.5)) {
            prev = node;
            run += 100;
            continue;
          }
          if (prev) {
            pushSegment(
              segments,
              prev.x,
              prev.z,
              node.x,
              node.z,
              Math.min(prev.y, node.y),
              Math.max(prev.y, node.y) + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX,
              (prev.cx + node.cx) * 0.5,
              (prev.cz + node.cz) * 0.5,
              "pit-road",
              run,
              side,
            );
          }
          prev = node;
        }
      }
    }
  });
}

function addHubWalls(track: TrackRuntime, segments: SolidWallSegment[]): void {
  const network = track.pitNetwork;
  if (!network) return;
  const hub = network.hub;
  const steps = 96;
  let prev: { x: number; z: number } | null = null;
  let run = 0;
  for (let i = 0; i < steps; i += 1) {
    const a0 = (i / steps) * Math.PI * 2;
    const a1 = ((i + 1) / steps) * Math.PI * 2;
    const mid = (a0 + a1) * 0.5;
    const open = network.pitHubBoundary.openings.some((opening) => {
      let delta = Math.abs(mid - opening.angle);
      delta = Math.min(delta, Math.PI * 2 - delta);
      return delta < opening.halfAngle;
    });
    if (open) {
      prev = null;
      run += 1;
      continue;
    }
    const x0 = hub.center.x + Math.cos(a0) * hub.radius;
    const z0 = hub.center.z + Math.sin(a0) * hub.radius;
    const x1 = hub.center.x + Math.cos(a1) * hub.radius;
    const z1 = hub.center.z + Math.sin(a1) * hub.radius;
    const start = prev ?? { x: x0, z: z0 };
    pushSegment(segments, start.x, start.z, x1, z1, hub.groundY, hub.groundY + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX, hub.center.x, hub.center.z, "pit-hub", run, 0);
    prev = { x: x1, z: z1 };
  }
}

function addLaneSeals(track: TrackRuntime, segments: SolidWallSegment[]): void {
  const half = track.def.roadHalfWidth;
  for (const side of [1, -1] as const) {
    let prev: { x: number; z: number; y: number; cx: number; cz: number } | null = null;
    for (let i = 0; i < track.samples.length; i += 1) {
      const bound = track.boundaries[i];
      const sealed = side > 0 ? bound.hasLeftSeal : bound.hasRightSeal;
      const frame = track.samples[i];
      const closed = side > 0 ? bound.hasLeftWall : bound.hasRightWall;
      if (!sealed) {
        if (prev && closed) {
          const wall = pointOnWall(frame, side, half + 0.55);
          const end = nearestEndpoint(segments, wall.x, wall.z, frame.y, "main");
          const join = end && end.dist < 6 ? end : { x: wall.x, z: wall.z };
          pushSegment(segments, prev.x, prev.z, join.x, join.z, frame.y - 1.15, frame.y + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX, frame.x, frame.z, "main", i, side, frame.s);
        }
        prev = null;
        continue;
      }
      const x = side > 0 ? bound.leftSealX : bound.rightSealX;
      const z = side > 0 ? bound.leftSealZ : bound.rightSealZ;
      const node = { x, z, y: frame.y, cx: frame.x, cz: frame.z };
      if (prev) {
        pushSegment(
          segments,
          prev.x,
          prev.z,
          node.x,
          node.z,
          Math.min(prev.y, node.y) - 1.15,
          Math.max(prev.y, node.y) + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX,
          (prev.cx + node.cx) * 0.5,
          (prev.cz + node.cz) * 0.5,
          "main",
          i,
          side,
          frame.s,
        );
      } else {
        const prevIndex = (i - 1 + track.samples.length) % track.samples.length;
        const prevBound = track.boundaries[prevIndex];
        const prevClosed = side > 0 ? prevBound.hasLeftWall : prevBound.hasRightWall;
        const prevFrame = track.samples[prevIndex];
        if (!prevClosed) {
          prev = node;
          continue;
        }
        const wall = pointOnWall(prevFrame, side, half + 0.55);
        const end = nearestEndpoint(segments, wall.x, wall.z, prevFrame.y, "main");
        const join = end && end.dist < 6 ? end : { x: wall.x, z: wall.z };
        pushSegment(segments, join.x, join.z, node.x, node.z, frame.y - 1.15, frame.y + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX, frame.x, frame.z, "main", i, side, frame.s);
      }
      prev = node;
    }
    if (prev) {
      const frame = track.samples[0];
      const wall = pointOnWall(frame, side, half + 0.55);
      const end = nearestEndpoint(segments, wall.x, wall.z, frame.y, "main");
      const join = end && end.dist < 6 ? end : { x: wall.x, z: wall.z };
      pushSegment(segments, prev.x, prev.z, join.x, join.z, frame.y - 1.15, frame.y + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX, frame.x, frame.z, "main", 0, side, frame.s);
    }
  }
}

function addShortcutWalls(track: TrackRuntime, segments: SolidWallSegment[]): void {
  const shortcut = track.shortcut;
  if (!shortcut) return;
  for (const side of [1, -1] as const) {
    let prev: { x: number; z: number; y: number; cx: number; cz: number } | null = null;
    for (let i = 0; i < shortcut.samples.length; i += 1) {
      const frame = shortcut.samples[i];
      if (i <= 2 || i >= shortcut.samples.length - 3) {
        prev = null;
        continue;
      }
      const point = pointOnWall(frame, side, SHORTCUT_HALF_WIDTH);
      const proj = projectNear(track, point.x, point.z, undefined, frame.y);
      if (Math.abs(proj.lateral) < track.def.roadHalfWidth * 0.98 && Math.abs(frame.y - proj.frame.y) < SIDE_FENCE_HEIGHT) {
        prev = null;
        continue;
      }
      const node = { x: point.x, z: point.z, y: frame.y, cx: frame.x, cz: frame.z };
      if (prev) {
        pushSegment(
          segments,
          prev.x,
          prev.z,
          node.x,
          node.z,
          Math.min(prev.y, node.y),
          Math.max(prev.y, node.y) + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX,
          (prev.cx + node.cx) * 0.5,
          (prev.cz + node.cz) * 0.5,
          "shortcut",
          side,
          side,
          positiveMod(shortcut.s0 + Math.max(0, loopDelta(shortcut.s1, shortcut.s0, track.length)) * (i / Math.max(1, shortcut.samples.length - 1)), track.length),
        );
      }
      prev = node;
    }
  }
}

function nearestEndpoint(
  segments: SolidWallSegment[],
  x: number,
  z: number,
  y: number,
  source: WallSource,
): { x: number; z: number; dist: number } | null {
  let best: { x: number; z: number; dist: number } | null = null;
  for (const seg of segments) {
    if (seg.source !== source) continue;
    if (y < seg.yMin - WALL_LAYER_Y_TOLERANCE || y > wallRoadY(seg) + WALL_BLOCK_Y_MAX) continue;
    for (const point of [{ x: seg.x1, z: seg.z1 }, { x: seg.x2, z: seg.z2 }]) {
      const dist = Math.hypot(point.x - x, point.z - z);
      if (!best || dist < best.dist) best = { x: point.x, z: point.z, dist };
    }
  }
  return best;
}

function addMouthWelds(track: TrackRuntime, segments: SolidWallSegment[]): void {
  const half = track.def.roadHalfWidth;
  for (let i = 0; i < track.samples.length; i += 1) {
    const prev = track.boundaries[(i - 1 + track.boundaries.length) % track.boundaries.length];
    const bound = track.boundaries[i];
    for (const side of [1, -1] as const) {
      const wasClosed = side > 0 ? prev.hasLeftWall : prev.hasRightWall;
      const nowOpen = side > 0 ? !bound.hasLeftWall : !bound.hasRightWall;
      if (!wasClosed || !nowOpen) continue;
      const frame = track.samples[(i - 1 + track.samples.length) % track.samples.length];
      const wall = pointOnWall(frame, side, half);
      const rail = nearestEndpoint(segments, wall.x, wall.z, frame.y, "pit-road");
      if (!rail || rail.dist < 0.05 || rail.dist > 7.5) continue;
      const midX = (wall.x + rail.x) * 0.5;
      const midZ = (wall.z + rail.z) * 0.5;
      const midProj = projectNear(track, midX, midZ, frame.s, frame.y);
      if (Math.abs(midProj.lateral) < track.def.roadHalfWidth + 1.6) continue;
      let blocksMouth = false;
      for (const lane of track.pitLanes) {
        for (const sample of [lane.sampleEntry(0), lane.sampleEntry(Math.min(8, lane.entryLength)), lane.sampleExit(lane.exitLength), lane.sampleExit(Math.max(0, lane.exitLength - 8))]) {
          if (Math.hypot(midX - sample.x, midZ - sample.z) < ROAD_HALF - 0.4) blocksMouth = true;
        }
      }
      if (blocksMouth) continue;
      pushSegment(
        segments,
        wall.x,
        wall.z,
        rail.x,
        rail.z,
        bound.wallBaseY,
        bound.wallTopY + WALL_BLOCK_Y_MAX,
        frame.x,
        frame.z,
        "mouth",
        i,
        side,
      );
    }
  }
}

function measureSeams(segments: SolidWallSegment[]): number {
  let gaps = 0;
  const groups = new Map<string, SolidWallSegment[]>();
  for (const seg of segments) {
    if (seg.source === "mouth") continue;
    const key = `${seg.source}:${seg.segIdx}:${seg.side}`;
    const list = groups.get(key);
    if (list) list.push(seg);
    else groups.set(key, [seg]);
  }
  for (const list of groups.values()) {
    for (let i = 1; i < list.length; i += 1) {
      const gap = Math.hypot(list[i].x1 - list[i - 1].x2, list[i].z1 - list[i - 1].z2);
      if (gap > 0.05) gaps += 1;
    }
  }
  return gaps;
}

function fencePointCovered(segments: SolidWallSegment[], x: number, z: number, y: number): boolean {
  for (const seg of queryPreview(segments, x, z)) {
    if (seg.source !== "main" && seg.source !== "mouth") continue;
    if (y < seg.yMin - 1.2 || y > wallRoadY(seg) + WALL_BLOCK_Y_MAX) continue;
    const closest = closestOnSegment(x, z, seg);
    if (Math.hypot(x - closest.x, z - closest.z) < 0.22) return true;
  }
  return false;
}

function fillClosedMainHoles(track: TrackRuntime, segments: SolidWallSegment[]): void {
  const half = track.def.roadHalfWidth;
  const count = track.samples.length;
  for (let i = 0; i < count; i += 1) {
    const frame = track.samples[i];
    const next = track.samples[(i + 1) % count];
    const prev = track.samples[(i - 1 + count) % count];
    const bound = track.boundaries[i];
    const nextBound = track.boundaries[(i + 1) % count];
    const prevBound = track.boundaries[(i - 1 + count) % count];
    for (const side of [1, -1] as const) {
      const closed = side > 0 ? bound.hasLeftWall : bound.hasRightWall;
      if (!closed) continue;
      const a = pointOnWall(frame, side, half + 0.55);
      if (fencePointCovered(segments, a.x, a.z, frame.y)) continue;
      const nextClosed = side > 0 ? nextBound.hasLeftWall : nextBound.hasRightWall;
      const prevClosed = side > 0 ? prevBound.hasLeftWall : prevBound.hasRightWall;
      const b = nextClosed
        ? pointOnWall(next, side, half + 0.55)
        : prevClosed
          ? pointOnWall(prev, side, half + 0.55)
          : { x: a.x + frame.tx * 0.9, z: a.z + frame.tz * 0.9 };
      const yMin = Math.min(bound.wallBaseY, nextClosed ? nextBound.wallBaseY : prevClosed ? prevBound.wallBaseY : bound.wallBaseY) - 1.15;
      const yMax = Math.max(bound.wallTopY, nextClosed ? nextBound.wallTopY : prevClosed ? prevBound.wallTopY : bound.wallTopY) + WALL_BLOCK_Y_MAX;
      const probe = { x1: a.x, z1: a.z, x2: b.x, z2: b.z, yMin, yMax, nx: 0, nz: 0, source: "main" as const, segIdx: i, side };
      if (wallInvadesRoad(track, (a.x + b.x) * 0.5, (a.z + b.z) * 0.5, frame.y) || wallInsideAnyRoad(track, probe) || wallCrossesDriveLane(track, probe)) continue;
      pushSegment(
        segments,
        a.x,
        a.z,
        b.x,
        b.z,
        yMin,
        yMax,
        frame.x,
        frame.z,
        "main",
        i,
        side,
        frame.s,
      );
    }
  }
}

function closestSampleIndex(track: TrackRuntime, x: number, z: number, y: number): number {
  let best = 0;
  let bestD = Infinity;
  const nearby = gridFor(track.samples).nearby(x, z, 48, nearbyFrames);
  const pool = nearby.length > 0 ? nearby : track.samples;
  for (const sample of pool) {
    const dy = Math.abs(sample.y - y);
    if (dy > 3.4) continue;
    const d = Math.hypot(sample.x - x, sample.z - z) + dy * 1.6;
    if (d < bestD) {
      bestD = d;
      best = sampleIndex(track, sample);
    }
  }
  if (bestD === Infinity) {
    for (let i = 0; i < track.samples.length; i += 1) {
      const sample = track.samples[i];
      const dy = Math.abs(sample.y - y);
      if (dy > 3.4) continue;
      const d = Math.hypot(sample.x - x, sample.z - z) + dy * 1.6;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  return best;
}

function intendedOpening(track: TrackRuntime, t: number, side: 1 | -1): boolean {
  if (track.openings.some((opening) => (opening.side === "both" || opening.side === (side > 0 ? "left" : "right")) && ((opening.t0 <= opening.t1 && t >= opening.t0 && t <= opening.t1) || (opening.t0 > opening.t1 && (t >= opening.t0 || t <= opening.t1))))) {
    return true;
  }
  return track.pitLanes.some((lane) => {
    const laneSide = lane.entrySide === "left" ? 1 : -1;
    if (laneSide !== side) return false;
    const mouthS = lane.entryTrackT * track.length - lane.approachLength;
    const ahead = ((t * track.length - mouthS) % track.length + track.length) % track.length;
    const wrapped = ahead > track.length * 0.5 ? ahead - track.length : ahead;
    return wrapped >= -0.4 && wrapped <= lane.approachLength + 0.6;
  });
}

function sealOpenBoundaryGaps(track: TrackRuntime, segments: SolidWallSegment[]): void {
  const half = track.def.roadHalfWidth;
  const count = track.samples.length;
  for (const side of [1, -1] as const) {
    let prev: { x: number; z: number; y: number; cx: number; cz: number } | null = null;
    for (let i = 0; i < count; i += 1) {
      const frame = track.samples[i];
      const bound = track.boundaries[i];
      const t = frame.s / track.length;
      const closed = side > 0 ? bound.hasLeftWall : bound.hasRightWall;
      const sealed = side > 0 ? bound.hasLeftSeal : bound.hasRightSeal;
      if (closed || intendedOpening(track, t, side) || nearIceLoopRail(track, frame.s)) {
        prev = null;
        continue;
      }
      const x = sealed ? (side > 0 ? bound.leftSealX : bound.rightSealX) : frame.x + frame.nx * side * (half + 0.42);
      const z = sealed ? (side > 0 ? bound.leftSealZ : bound.rightSealZ) : frame.z + frame.nz * side * (half + 0.42);
      if (fencePointCovered(segments, x, z, frame.y) && prev && fencePointCovered(segments, prev.x, prev.z, prev.y)) {
        prev = { x, z, y: frame.y, cx: frame.x, cz: frame.z };
        continue;
      }
      const node = { x, z, y: frame.y, cx: frame.x, cz: frame.z };
      if (prev) {
        const probe = { x1: prev.x, z1: prev.z, x2: node.x, z2: node.z, yMin: frame.y - 1.15, yMax: frame.y + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX, nx: 0, nz: 0, source: "main" as const, segIdx: i, side };
        if (!wallCrossesDriveLane(track, probe) && !wallInsideAnyRoad(track, probe)) {
          pushSegment(segments, prev.x, prev.z, node.x, node.z, Math.min(prev.y, node.y) - 1.15, Math.max(prev.y, node.y) + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX, (prev.cx + node.cx) * 0.5, (prev.cz + node.cz) * 0.5, "main", 700 + i, side, frame.s);
        }
      }
      prev = node;
    }
  }
}

function weldFenceEndpoints(segments: SolidWallSegment[]): void {
  previewLength = -1;
  const cell = 2;
  const buckets = new Map<number, number[]>();
  const addEnd = (x: number, z: number, index: number): void => {
    const key = previewKey(Math.floor(x / cell), Math.floor(z / cell));
    const bucket = buckets.get(key);
    if (bucket) bucket.push(index);
    else buckets.set(key, [index]);
  };
  for (let i = 0; i < segments.length; i += 1) {
    addEnd(segments[i].x1, segments[i].z1, i);
    addEnd(segments[i].x2, segments[i].z2, i);
  }
  for (let i = 0; i < segments.length; i += 1) {
    const a = segments[i];
    const nearby = new Set<number>();
    for (const point of [{ x: a.x1, z: a.z1 }, { x: a.x2, z: a.z2 }]) {
      const cx = Math.floor(point.x / cell);
      const cz = Math.floor(point.z / cell);
      for (let ix = cx - 1; ix <= cx + 1; ix += 1) {
        for (let iz = cz - 1; iz <= cz + 1; iz += 1) {
          for (const index of buckets.get(previewKey(ix, iz)) ?? []) {
            if (index > i) nearby.add(index);
          }
        }
      }
    }
    for (const j of nearby) {
      const b = segments[j];
      if (Math.abs(((a.yMin + a.yMax) * 0.5) - ((b.yMin + b.yMax) * 0.5)) > 3.2) continue;
      const pairs: [{ x: number; z: number; end: "a1" | "a2" }, { x: number; z: number; end: "b1" | "b2" }][] = [
        [{ x: a.x1, z: a.z1, end: "a1" }, { x: b.x1, z: b.z1, end: "b1" }],
        [{ x: a.x1, z: a.z1, end: "a1" }, { x: b.x2, z: b.z2, end: "b2" }],
        [{ x: a.x2, z: a.z2, end: "a2" }, { x: b.x1, z: b.z1, end: "b1" }],
        [{ x: a.x2, z: a.z2, end: "a2" }, { x: b.x2, z: b.z2, end: "b2" }],
      ];
      for (const [pa, pb] of pairs) {
        const gap = Math.hypot(pa.x - pb.x, pa.z - pb.z);
        if (gap <= 0.001 || gap > 0.85) continue;
        const x = (pa.x + pb.x) * 0.5;
        const z = (pa.z + pb.z) * 0.5;
        if (pa.end === "a1") {
          a.x1 = x;
          a.z1 = z;
        } else {
          a.x2 = x;
          a.z2 = z;
        }
        if (pb.end === "b1") {
          b.x1 = x;
          b.z1 = z;
        } else {
          b.x2 = x;
          b.z2 = z;
        }
      }
    }
  }
}

function fenceOwner(track: TrackRuntime, x: number, z: number, y: number): TrackRuntime["samples"][number] {
  const half = track.def.roadHalfWidth;
  const closest = track.samples[closestSampleIndex(track, x, z, y)];
  let best = closest;
  let bestD = Infinity;
  const nearby = gridFor(track.samples).nearby(x, z, 36, nearbyFrames);
  const pool = nearby.length > 0 ? nearby : track.samples;
  for (const frame of pool) {
    if (Math.abs(frame.y - y) > 3.4) continue;
    for (const side of [1, -1]) {
      const wall = pointOnWall(frame, side, half + 0.55);
      const d = Math.hypot(wall.x - x, wall.z - z);
      if (d < bestD) {
        bestD = d;
        best = frame;
      }
    }
  }
  return bestD < 3.2 ? best : closest;
}

function wallOnClosedFence(track: TrackRuntime, seg: SolidWallSegment): boolean {
  if (seg.source !== "main") return false;
  const mx = (seg.x1 + seg.x2) * 0.5;
  const mz = (seg.z1 + seg.z2) * 0.5;
  const y = wallRoadY(seg);
  const index = closestSampleIndex(track, mx, mz, y);
  const frame = track.samples[index];
  const bound = track.boundaries[index];
  const half = track.def.roadHalfWidth;
  const left = pointOnWall(frame, 1, half + 0.55);
  const right = pointOnWall(frame, -1, half + 0.55);
  if (bound.hasLeftWall && Math.hypot(mx - left.x, mz - left.z) < 1.55) return true;
  if (bound.hasRightWall && Math.hypot(mx - right.x, mz - right.z) < 1.55) return true;
  return false;
}

function fenceInvadesDriveLane(track: TrackRuntime, x: number, z: number, y: number, ownerS?: number): boolean {
  const half = track.def.roadHalfWidth;
  for (const frame of gridFor(track.samples).nearby(x, z, half - 0.55, nearbyFrames)) {
    if (Math.abs(frame.y - y) >= 2.4) continue;
    if (ownerS !== undefined && Math.abs(loopDelta(frame.s, ownerS, track.length)) < 12) continue;
    const dist = Math.hypot(frame.x - x, frame.z - z);
    if (dist >= half - 0.55) continue;
    const lat = Math.abs((x - frame.x) * frame.nx + (z - frame.z) * frame.nz);
    if (lat < half - 1.6) return true;
  }
  return false;
}

function clearDriveLaneIntruders(track: TrackRuntime, segments: SolidWallSegment[]): void {
  const half = track.def.roadHalfWidth;
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const seg = segments[i];
    if (seg.source !== "main") continue;
    const y = wallRoadY(seg);
    let invaded = false;
    for (let step = 0; step <= 2; step += 1) {
      const u = step / 2;
      const x = seg.x1 + (seg.x2 - seg.x1) * u;
      const z = seg.z1 + (seg.z2 - seg.z1) * u;
      for (const frame of gridFor(track.samples).nearby(x, z, half - 0.55, nearbyFrames)) {
        if (Math.abs(frame.y - y) >= 2.4) continue;
        const dist = Math.hypot(frame.x - x, frame.z - z);
        if (dist >= half - 0.55) continue;
        const lat = Math.abs((x - frame.x) * frame.nx + (z - frame.z) * frame.nz);
        if (lat < half - 1.6) {
          invaded = true;
          break;
        }
      }
      if (invaded) break;
    }
    if (invaded) segments.splice(i, 1);
  }
}

function restoreClosedWallGaps(track: TrackRuntime, segments: SolidWallSegment[]): void {
  const half = track.def.roadHalfWidth;
  const count = track.samples.length;
  for (let i = 0; i < count; i += 1) {
    const frame = track.samples[i];
    const next = track.samples[(i + 1) % count];
    const bound = track.boundaries[i];
    const nextBound = track.boundaries[(i + 1) % count];
    for (const side of [1, -1] as const) {
      const closed = side > 0 ? bound.hasLeftWall : bound.hasRightWall;
      const nextClosed = side > 0 ? nextBound.hasLeftWall : nextBound.hasRightWall;
      if (!closed || !nextClosed) continue;
      const aLat = safeFenceLateral(track, frame, side, half + 0.55);
      const bLat = safeFenceLateral(track, next, side, half + 0.55);
      const a = pointOnWall(frame, side, aLat);
      const b = pointOnWall(next, side, bLat);
      if (fenceInvadesDriveLane(track, a.x, a.z, frame.y, frame.s) || fenceInvadesDriveLane(track, b.x, b.z, next.y, next.s)) continue;
      if (fencePointCovered(segments, a.x, a.z, frame.y) && fencePointCovered(segments, b.x, b.z, next.y)) continue;
      const mx = (a.x + b.x) * 0.5;
      const mz = (a.z + b.z) * 0.5;
      const lat = (mx - frame.x) * frame.nx + (mz - frame.z) * frame.nz;
      if (Math.abs(lat) < half - 0.15) continue;
      pushSegment(
        segments,
        a.x,
        a.z,
        b.x,
        b.z,
        Math.min(bound.wallBaseY, nextBound.wallBaseY) - 1.15,
        Math.max(bound.wallTopY, nextBound.wallTopY) + WALL_BLOCK_Y_MAX,
        frame.x,
        frame.z,
        "main",
        i,
        side,
        frame.s,
      );
    }
  }
}

function sealKeepsCourseClear(track: TrackRuntime, seg: SolidWallSegment): boolean {
  const y = wallRoadY(seg);
  for (let step = 0; step <= 2; step += 1) {
    const u = step / 2;
    const x = seg.x1 + (seg.x2 - seg.x1) * u;
    const z = seg.z1 + (seg.z2 - seg.z1) * u;
    for (const frame of gridFor(track.samples).nearby(x, z, COURSE_MIN_CLEAR, nearbyFrames)) {
      if (Math.abs(frame.y - y) >= 2.4) continue;
      if (Math.hypot(frame.x - x, frame.z - z) < COURSE_MIN_CLEAR) return false;
    }
  }
  return Math.hypot(seg.nx, seg.nz) > 0.5;
}

function wallInsideAnyRoad(track: TrackRuntime, seg: SolidWallSegment): boolean {
  const half = track.def.roadHalfWidth;
  const y = wallRoadY(seg);
  const ownS = seg.source === "main" ? localRoadS(track, (seg.x1 + seg.x2) * 0.5, (seg.z1 + seg.z2) * 0.5, y) : null;
  for (let step = 0; step <= 2; step += 1) {
    const u = step / 2;
    const x = seg.x1 + (seg.x2 - seg.x1) * u;
    const z = seg.z1 + (seg.z2 - seg.z1) * u;
    let bestD = Infinity;
    let bestLat = Infinity;
    let bestS = 0;
    const nearby = gridFor(track.samples).nearby(x, z, Math.max(half + 8, 28), nearbyFrames);
    const pool = nearby.length > 0 ? nearby : track.samples;
    for (const frame of pool) {
      if (Math.abs(frame.y - y) >= 2.4) continue;
      const dx = x - frame.x;
      const dz = z - frame.z;
      const d = Math.hypot(dx, dz);
      if (d >= bestD) continue;
      bestD = d;
      bestLat = dx * frame.nx + dz * frame.nz;
      bestS = frame.s;
    }
    const local = ownS !== null && Math.abs(loopDelta(bestS, ownS, track.length)) < 26;
    if (local) {
      if (bestD < half - 0.55 && Math.abs(bestLat) < half - 0.45) return true;
    } else if (bestD < half - 0.25 && Math.abs(bestLat) < half - 0.4) return true;
    for (const frame of pool) {
      if (Math.abs(frame.y - y) >= 2.4) continue;
      if (ownS !== null && Math.abs(loopDelta(frame.s, ownS, track.length)) < 26) continue;
      const dx = x - frame.x;
      const dz = z - frame.z;
      const lat = dx * frame.nx + dz * frame.nz;
      if (Math.hypot(dx, dz) < half - 0.35 && Math.abs(lat) < half - 0.45) return true;
    }
  }
  return false;
}

function pushMainWallsOutsideLane(track: TrackRuntime, segments: SolidWallSegment[]): void {
  const half = track.def.roadHalfWidth;
  for (const seg of segments) {
    if (seg.source !== "main") continue;
    const y = wallRoadY(seg);
    const owner = fenceOwner(track, (seg.x1 + seg.x2) * 0.5, (seg.z1 + seg.z2) * 0.5, y);
    const onFence = Math.hypot((seg.x1 + seg.x2) * 0.5 - (owner.x + owner.nx * (half + 0.55)), (seg.z1 + seg.z2) * 0.5 - (owner.z + owner.nz * (half + 0.55))) < 1.8
      || Math.hypot((seg.x1 + seg.x2) * 0.5 - (owner.x - owner.nx * (half + 0.55)), (seg.z1 + seg.z2) * 0.5 - (owner.z - owner.nz * (half + 0.55))) < 1.8;
    if (onFence) continue;
    const shift = (x: number, z: number): { x: number; z: number } => {
      const proj = projectNear(track, x, z, undefined, y);
      if (Math.abs(proj.frame.y - y) > 2.4) return { x, z };
      const lat = (x - proj.frame.x) * proj.frame.nx + (z - proj.frame.z) * proj.frame.nz;
      if (Math.abs(lat) >= half + 0.42) return { x, z };
      const side = lat >= 0 ? 1 : -1;
      const want = half + 0.55;
      return { x: proj.frame.x + proj.frame.nx * side * want, z: proj.frame.z + proj.frame.nz * side * want };
    };
    const a = shift(seg.x1, seg.z1);
    const b = shift(seg.x2, seg.z2);
    seg.x1 = a.x;
    seg.z1 = a.z;
    seg.x2 = b.x;
    seg.z2 = b.z;
    const mid = projectNear(track, (seg.x1 + seg.x2) * 0.5, (seg.z1 + seg.z2) * 0.5, undefined, y);
    const normal = inwardNormal(seg.x1, seg.z1, seg.x2, seg.z2, mid.frame.x, mid.frame.z);
    seg.nx = normal.nx;
    seg.nz = normal.nz;
  }
}

function dropInteriorMainWalls(track: TrackRuntime, segments: SolidWallSegment[]): void {
  const half = track.def.roadHalfWidth;
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const seg = segments[i];
    if (seg.source !== "main") continue;
    if (wallOnClosedFence(track, seg) && !wallInsideAnyRoad(track, seg) && !wallCrossesDriveLane(track, seg)) continue;
    if (wallInsideAnyRoad(track, seg)) {
      segments.splice(i, 1);
      continue;
    }
    const mx = (seg.x1 + seg.x2) * 0.5;
    const mz = (seg.z1 + seg.z2) * 0.5;
    const y = wallRoadY(seg);
    const index = closestSampleIndex(track, mx, mz, y);
    const frame = track.samples[index];
    const lat = (mx - frame.x) * frame.nx + (mz - frame.z) * frame.nz;
    if (Math.abs(lat) < half - 0.2) segments.splice(i, 1);
  }
}

let previewSegments: SolidWallSegment[] | null = null;
let previewLength = -1;
let previewGrid = new Map<number, SolidWallSegment[]>();

function previewKey(cx: number, cz: number): number {
  return (cx + 32768) * 65536 + (cz + 32768);
}

function rebuildPreviewGrid(segments: SolidWallSegment[]): void {
  previewSegments = segments;
  previewLength = segments.length;
  previewGrid = new Map();
  const cell = 8;
  for (const seg of segments) {
    const minX = Math.floor((Math.min(seg.x1, seg.x2) - 1.4) / cell);
    const maxX = Math.floor((Math.max(seg.x1, seg.x2) + 1.4) / cell);
    const minZ = Math.floor((Math.min(seg.z1, seg.z2) - 1.4) / cell);
    const maxZ = Math.floor((Math.max(seg.z1, seg.z2) + 1.4) / cell);
    for (let cx = minX; cx <= maxX; cx += 1) {
      for (let cz = minZ; cz <= maxZ; cz += 1) {
        const key = previewKey(cx, cz);
        const bucket = previewGrid.get(key);
        if (bucket) bucket.push(seg);
        else previewGrid.set(key, [seg]);
      }
    }
  }
}

function queryPreview(segments: SolidWallSegment[], x: number, z: number): SolidWallSegment[] {
  if (previewSegments !== segments || previewLength !== segments.length) rebuildPreviewGrid(segments);
  const cell = 8;
  const bucket = previewGrid.get(previewKey(Math.floor(x / cell), Math.floor(z / cell))) ?? [];
  return bucket.filter((seg) => {
    const minX = Math.min(seg.x1, seg.x2) - 1.4;
    const maxX = Math.max(seg.x1, seg.x2) + 1.4;
    const minZ = Math.min(seg.z1, seg.z2) - 1.4;
    const maxZ = Math.max(seg.z1, seg.z2) + 1.4;
    return x >= minX && x <= maxX && z >= minZ && z <= maxZ;
  });
}

function measureInward(segments: SolidWallSegment[], track?: TrackRuntime): number {
  let fails = 0;
  for (const seg of segments) {
    const mx = (seg.x1 + seg.x2) * 0.5;
    const mz = (seg.z1 + seg.z2) * 0.5;
    if (Math.hypot(seg.nx, seg.nz) < 0.5) {
      fails += 1;
      continue;
    }
    if (!track || seg.source !== "main") continue;
    const proj = projectNear(track, mx, mz, undefined, wallRoadY(seg));
    const towardRoad = (proj.frame.x - mx) * seg.nx + (proj.frame.z - mz) * seg.nz;
    if (towardRoad < 0) {
      seg.nx = -seg.nx;
      seg.nz = -seg.nz;
    }
    const recheck = (proj.frame.x - mx) * seg.nx + (proj.frame.z - mz) * seg.nz;
    if (recheck < 0) fails += 1;
  }
  return fails;
}

export function buildSolidWalls(track: TrackRuntime): SolidWallWorld {
  const segments: SolidWallSegment[] = [];
  addMainWalls(track, segments);
  addPitRoadWalls(track, segments);
  addHubWalls(track, segments);
  addShortcutWalls(track, segments);
  addMouthWelds(track, segments);
  const kept = segments.filter((seg) => !wallInsideAnyRoad(track, seg) && !wallCrossesDriveLane(track, seg));
  segments.length = 0;
  segments.push(...kept);
  dropInteriorMainWalls(track, segments);
  fillClosedMainHoles(track, segments);
  dropInteriorMainWalls(track, segments);
  fillClosedMainHoles(track, segments);
  const beforeSeals = segments.length;
  addLaneSeals(track, segments);
  const sealed = segments.filter((seg, index) => {
    if (index >= beforeSeals) return sealKeepsCourseClear(track, seg);
    return !wallInsideAnyRoad(track, seg) && !wallCrossesDriveLane(track, seg);
  });
  segments.length = 0;
  segments.push(...sealed);
  restoreClosedWallGaps(track, segments);
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    if (wallInsideAnyRoad(track, segments[i])) segments.splice(i, 1);
  }
  restoreClosedWallGaps(track, segments);
  pushMainWallsOutsideLane(track, segments);
  const half = track.def.roadHalfWidth;
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const seg = segments[i];
    if (seg.source !== "main") continue;
    const mx = (seg.x1 + seg.x2) * 0.5;
    const mz = (seg.z1 + seg.z2) * 0.5;
    const owner = fenceOwner(track, mx, mz, (seg.yMin + seg.yMax) * 0.5);
    const lat = (mx - owner.x) * owner.nx + (mz - owner.z) * owner.nz;
    const onFence = Math.hypot(mx - (owner.x + owner.nx * (half + 0.55)), mz - (owner.z + owner.nz * (half + 0.55))) < 1.6
      || Math.hypot(mx - (owner.x - owner.nx * (half + 0.55)), mz - (owner.z - owner.nz * (half + 0.55))) < 1.6;
    const blocks = !onFence && Math.abs(lat) < half - 0.35;
    if (blocks || Math.hypot(seg.nx, seg.nz) < 0.5) segments.splice(i, 1);
  }
  restoreClosedWallGaps(track, segments);
  pushMainWallsOutsideLane(track, segments);
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const seg = segments[i];
    if (seg.source !== "main") continue;
    const mx = (seg.x1 + seg.x2) * 0.5;
    const mz = (seg.z1 + seg.z2) * 0.5;
    const owner = fenceOwner(track, mx, mz, (seg.yMin + seg.yMax) * 0.5);
    const lat = (mx - owner.x) * owner.nx + (mz - owner.z) * owner.nz;
    const onFence = Math.hypot(mx - (owner.x + owner.nx * (half + 0.55)), mz - (owner.z + owner.nz * (half + 0.55))) < 1.6
      || Math.hypot(mx - (owner.x - owner.nx * (half + 0.55)), mz - (owner.z - owner.nz * (half + 0.55))) < 1.6;
    if ((!onFence && Math.abs(lat) < half - 0.35) || Math.hypot(seg.nx, seg.nz) < 0.5) segments.splice(i, 1);
  }
  sealOpenBoundaryGaps(track, segments);
  weldFenceEndpoints(segments);
  clearDriveLaneIntruders(track, segments);
  restoreClosedWallGaps(track, segments);
  clearDriveLaneIntruders(track, segments);
  sealOpenBoundaryGaps(track, segments);
  weldFenceEndpoints(segments);
  addApproachWalls(track, segments);
  dropForkMainLaneIntruders(track, segments);
  if (track.iceLoop) {
    for (let i = segments.length - 1; i >= 0; i -= 1) {
      const ownerS = segments[i].ownerS;
      if (segments[i].source === "main" && ownerS !== undefined && nearIceLoopRail(track, ownerS, 0)) segments.splice(i, 1);
    }
  }
  measureInward(segments, track);
  const world = {
    segments,
    cellSize: CELL,
    grid: indexWorld(segments),
    seamGaps: measureSeams(segments),
    inwardFails: measureInward(segments, track),
  };
  console.info(`[solid-walls] ${track.def.id} segments=${segments.length} seamGaps=${world.seamGaps} inwardFails=${world.inwardFails}`);
  return world;
}

// 동일한 셀 범위의 후보 순서는 고정이다. 실제 접촉 검사는 매 서브스텝마다 그대로 수행한다.
interface WallCandidates {
  x0: number; x1: number; z0: number; z1: number;
  segments: SolidWallSegment[];
}
const wallQueries = new WeakMap<SolidWallWorld, { slots: WallCandidates[]; cursor: number; seen: Uint32Array; stamp: number }>();

function nearbyWalls(world: SolidWallWorld, x: number, z: number, radius: number): readonly SolidWallSegment[] {
  const pad = radius + 1.4;
  const x0 = Math.floor((x - pad) / world.cellSize);
  const x1 = Math.floor((x + pad) / world.cellSize);
  const z0 = Math.floor((z - pad) / world.cellSize);
  const z1 = Math.floor((z + pad) / world.cellSize);
  let cache = wallQueries.get(world);
  if (!cache) {
    cache = { slots: [], cursor: 0, seen: new Uint32Array(world.segments.length), stamp: 0 };
    wallQueries.set(world, cache);
  }
  for (const slot of cache.slots) {
    if (slot.x0 === x0 && slot.x1 === x1 && slot.z0 === z0 && slot.z1 === z1) return slot.segments;
  }
  const slot = cache.slots[cache.cursor] ??= { x0, x1, z0, z1, segments: [] };
  cache.cursor = (cache.cursor + 1) % 16;
  slot.x0 = x0;
  slot.x1 = x1;
  slot.z0 = z0;
  slot.z1 = z1;
  const out = slot.segments;
  const seen = cache.seen;
  if (++cache.stamp > 0xffffffff) {
    seen.fill(0);
    cache.stamp = 1;
  }
  let count = 0;
  for (let ix = x0; ix <= x1; ix += 1) {
    for (let iz = z0; iz <= z1; iz += 1) {
      const bucket = world.grid.get(cellKey(ix, iz));
      if (!bucket) continue;
      for (const index of bucket) {
        if (seen[index] === cache.stamp) continue;
        seen[index] = cache.stamp;
        out[count++] = world.segments[index];
      }
    }
  }
  out.length = count;
  return out;
}

export function queryWalls(world: SolidWallWorld, x: number, z: number, radius: number): SolidWallSegment[] {
  return nearbyWalls(world, x, z, radius).slice();
}

function closestOnSegment(px: number, pz: number, seg: SolidWallSegment): { x: number; z: number; t: number } {
  const dx = seg.x2 - seg.x1;
  const dz = seg.z2 - seg.z1;
  const len2 = dx * dx + dz * dz || 1;
  const t = clamp(((px - seg.x1) * dx + (pz - seg.z1) * dz) / len2, 0, 1);
  return { x: seg.x1 + dx * t, z: seg.z1 + dz * t, t };
}

function orient(ax: number, az: number, bx: number, bz: number, cx: number, cz: number): number {
  return (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
}

function segmentsIntersect(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number): boolean {
  const o1 = orient(ax, az, bx, bz, cx, cz);
  const o2 = orient(ax, az, bx, bz, dx, dz);
  const o3 = orient(cx, cz, dx, dz, ax, az);
  const o4 = orient(cx, cz, dx, dz, bx, bz);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

function segmentDistance(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number): number {
  if (segmentsIntersect(ax, az, bx, bz, cx, cz, dx, dz)) return 0;
  const distPoint = (px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number => {
    const vx = x2 - x1;
    const vz = z2 - z1;
    const len2 = vx * vx + vz * vz || 1;
    const t = clamp(((px - x1) * vx + (pz - z1) * vz) / len2, 0, 1);
    return Math.hypot(px - (x1 + vx * t), pz - (z1 + vz * t));
  };
  return Math.min(
    distPoint(ax, az, cx, cz, dx, dz),
    distPoint(bx, bz, cx, cz, dx, dz),
    distPoint(cx, cz, ax, az, bx, bz),
    distPoint(dx, dz, ax, az, bx, bz),
  );
}

function wallRoadY(seg: SolidWallSegment): number {
  if (seg.source === "main") return seg.yMin + 1.15;
  return seg.yMin;
}

function layerCeiling(roadY: number, airborne: boolean): number {
  return roadY + (airborne ? 3.1 : 2.2);
}

function sameLayer(body: KartBody, seg: SolidWallSegment): boolean {
  const roadY = wallRoadY(seg);
  const airborne = body.flying || body.airTime > 0;
  return body.y >= roadY - 1.1 && body.y <= layerCeiling(roadY, airborne);
}

function pointOnLayer(y: number, seg: SolidWallSegment): boolean {
  const roadY = wallRoadY(seg);
  return y >= roadY - 1.1 && y <= layerCeiling(roadY, false);
}

const WALL_PROGRESS_WINDOW_M = 34;

function wallInProgressWindow(track: TrackRuntime, kartS: number, seg: SolidWallSegment): boolean {
  if (seg.ownerS === undefined) return true;
  const count = track.samples.length;
  const windowIdx = Math.ceil((WALL_PROGRESS_WINDOW_M / track.length) * count);
  const kartIdx = Math.round((positiveMod(kartS, track.length) / track.length) * count) % count;
  const wallIdx = Math.round((positiveMod(seg.ownerS, track.length) / track.length) * count) % count;
  const diff = Math.abs(kartIdx - wallIdx);
  return Math.min(diff, count - diff) <= windowIdx;
}

function wallBelongsToKart(track: TrackRuntime, body: KartBody, seg: SolidWallSegment): boolean {
  if (!sameLayer(body, seg)) return false;
  if (!wallInProgressWindow(track, body.s, seg)) return false;
  const roadY = wallRoadY(seg);
  const proj = projectNear(track, body.x, body.z, body.s, body.y);
  if (Math.abs(proj.frame.y - roadY) > 1.85) return false;
  const mx = (seg.x1 + seg.x2) * 0.5;
  const mz = (seg.z1 + seg.z2) * 0.5;
  const wallProj = projectNear(track, mx, mz, body.s, roadY);
  const along = Math.abs(loopDelta(wallProj.s, proj.s, track.length));
  if (seg.source === "main" && along > 34) return false;
  const closest = closestOnSegment(body.x, body.z, seg);
  const dist = Math.hypot(body.x - closest.x, body.z - closest.z);
  const side = (body.x - closest.x) * seg.nx + (body.z - closest.z) * seg.nz;
  const centerSide = (proj.frame.x - closest.x) * seg.nx + (proj.frame.z - closest.z) * seg.nz;
  if (dist <= body.radius + body.halfLength + 0.35) return true;
  if (side < -0.04 && centerSide > 0.2) return true;
  if (side < -0.04 && centerSide < -0.04) return false;
  if (along > 36 && Math.hypot(body.x - mx, body.z - mz) > body.radius + 1.4) return false;
  if (along > 36 && Math.abs(proj.lateral) < track.def.roadHalfWidth - 0.35) return false;
  return true;
}

function ignoresPitWallOnMain(track: TrackRuntime, x: number, z: number, y: number, source: WallSource, hintS?: number): boolean {
  if (source !== "pit-road" && source !== "mouth" && source !== "pit-hub") return false;
  const proj = projectNear(track, x, z, hintS, y);
  return Math.abs(proj.lateral) <= track.def.roadHalfWidth + 0.15 && Math.abs(y - proj.frame.y) < 2.2;
}

function ignoresMainWallOnPit(track: TrackRuntime, x: number, z: number, y: number, source: WallSource, hintS?: number): boolean {
  if (!USE_BLACKHOLE_PIT_TUNNEL || source !== "main") return false;
  const proj = projectNear(track, x, z, hintS, y);
  const pitSide = pitSideAt(track, proj.s);
  if (proj.lateral * pitSide < track.def.roadHalfWidth - 1.8) return false;
  return track.pitLanes.some((lane) => {
    const laneSide = lane.entrySide === "left" ? 1 : -1;
    if (laneSide !== pitSide) return false;
    const mouthS = lane.entryTrackT * track.length - lane.approachLength;
    const ahead = loopDelta(proj.s, mouthS, track.length);
    return ahead >= -0.4 && ahead <= lane.approachLength + 0.6;
  });
}

/** 피트 분기 쪽 경계는 주행 코리도가 담당하므로 같은 쪽 벽 조각을 중복 적용하지 않는다. */
function ignoresForkWall(track: TrackRuntime, body: KartBody, seg: SolidWallSegment): boolean {
  if (!USE_BLACKHOLE_PIT_TUNNEL) return false;
  if (seg.source === "divider") return true;
  const fork = pitForkAt(track, body.s, 4, 8);
  if (!fork) return false;
  const spent = body.pitUsedThisLap || body.pitStopsThisLap >= 1;
  if (seg.source === "pit-road") return spent;
  if (seg.source !== "main" && seg.source !== "mouth") return false;
  const frame = frameAt(track, body.s);
  const mx = (seg.x1 + seg.x2) * 0.5 - frame.x;
  const mz = (seg.z1 + seg.z2) * 0.5 - frame.z;
  return (mx * frame.nx + mz * frame.nz) * fork.side > 0;
}

export function wallPenetration(track: TrackRuntime, x: number, z: number, y: number, radius: number, hintS?: number): number {
  const world = track.solidWalls;
  let worst = 0;
  for (const seg of nearbyWalls(world, x, z, radius + 3)) {
    if (USE_BLACKHOLE_PIT_TUNNEL && seg.source === "divider") continue;
    if (ignoresPitWallOnMain(track, x, z, y, seg.source, hintS) || ignoresMainWallOnPit(track, x, z, y, seg.source, hintS)) continue;
    if (!pointOnLayer(y, seg)) continue;
    if (hintS !== undefined && !wallInProgressWindow(track, hintS, seg)) continue;
    const proj = projectNear(track, x, z, hintS, y);
    if (Math.abs(proj.frame.y - wallRoadY(seg)) > 2.4) continue;
    const closest = closestOnSegment(x, z, seg);
    const dist = Math.hypot(x - closest.x, z - closest.z);
    const side = (x - closest.x) * seg.nx + (z - closest.z) * seg.nz;
    if (dist > radius + 2.8) continue;
    if (dist < radius - 0.001) worst = Math.max(worst, radius - dist);
    if (side < -0.02 && dist <= radius + 0.35) worst = Math.max(worst, radius - Math.max(side, 0));
  }
  return worst;
}

function applyWallResponse(body: KartBody, _track: TrackRuntime, contact: WallContact, _dt: number): void {
  const fx = Math.sin(body.yaw);
  const fz = Math.cos(body.yaw);
  const into = -(fx * contact.nx + fz * contact.nz);
  const angleDeg = (Math.asin(clamp(into, 0, 1)) * 180) / Math.PI;
  contact.angleDeg = angleDeg;
  contact.headOn = angleDeg > WALL_SLIDE_MAX_ANGLE_DEG;
  body.scrape = Math.max(body.scrape, contact.headOn ? 0.28 : 0.16);
  body.impactX = contact.x;
  body.impactZ = contact.z;
  body.impactStrength = Math.max(body.impactStrength, contact.headOn ? 0.7 : 0.4);
  body.wallBounceNx = contact.nx;
  body.wallBounceNz = contact.nz;
}

function kartProbes(body: KartBody): { x: number; z: number; r: number }[] {
  const fx = Math.sin(body.yaw);
  const fz = Math.cos(body.yaw);
  const reach = body.halfLength * 0.74;
  return [
    { x: body.x, z: body.z, r: body.radius },
    { x: body.x + fx * reach, z: body.z + fz * reach, r: body.radius },
    { x: body.x - fx * reach, z: body.z - fz * reach, r: body.radius },
  ];
}

function collectWallHits(body: KartBody, prevX: number, prevZ: number, track: TrackRuntime): { seg: SolidWallSegment; dist: number; side: number; crossed: boolean; probeX: number; probeZ: number; probeR: number }[] {
  const radius = body.radius + body.halfLength;
  const nearby = nearbyWalls(track.solidWalls, body.x, body.z, radius + Math.hypot(body.x - prevX, body.z - prevZ) + 1.8);
  const hits: { seg: SolidWallSegment; dist: number; side: number; crossed: boolean; probeX: number; probeZ: number; probeR: number }[] = [];
  const probes = kartProbes(body);
  for (const seg of nearby) {
    if (ignoresForkWall(track, body, seg)) continue;
    if (!wallBelongsToKart(track, body, seg)) continue;
    if ((ignoresPitWallOnMain(track, body.x, body.z, body.y, seg.source, body.s) && ignoresPitWallOnMain(track, prevX, prevZ, body.y, seg.source, body.s))
      || (ignoresMainWallOnPit(track, body.x, body.z, body.y, seg.source, body.s) && ignoresMainWallOnPit(track, prevX, prevZ, body.y, seg.source, body.s))) continue;
    const prevClosest = closestOnSegment(prevX, prevZ, seg);
    const prevSide = (prevX - prevClosest.x) * seg.nx + (prevZ - prevClosest.z) * seg.nz;
    const swept = segmentDistance(prevX, prevZ, body.x, body.z, seg.x1, seg.z1, seg.x2, seg.z2);
    const crossed = segmentsIntersect(prevX, prevZ, body.x, body.z, seg.x1, seg.z1, seg.x2, seg.z2);
    for (const probe of probes) {
      const closest = closestOnSegment(probe.x, probe.z, seg);
      const dist = Math.hypot(probe.x - closest.x, probe.z - closest.z);
      const side = (probe.x - closest.x) * seg.nx + (probe.z - closest.z) * seg.nz;
      const twoSided = Boolean(seg.twoSided || seg.source === "divider");
      const escaped = !twoSided && side < 0 && prevSide >= -0.02 && dist <= probe.r + 2.8;
      const near = dist <= probe.r + 0.45 || swept < probe.r + 0.02 || crossed || escaped;
      if (!near) continue;
      const hit = twoSided
        ? crossed || swept < probe.r || dist <= probe.r + PUSH_PAD
        : crossed || swept < probe.r || escaped || (dist <= probe.r + PUSH_PAD && side < probe.r + PUSH_PAD);
      if (!hit) continue;
      hits.push({ seg, dist, side, crossed, probeX: probe.x, probeZ: probe.z, probeR: probe.r });
    }
  }
  hits.sort((a, b) => a.dist - b.dist);
  return hits;
}

function projectOffWall(body: KartBody, seg: SolidWallSegment, probeX: number, probeZ: number, probeR: number, prevX: number, prevZ: number): void {
  const closest = closestOnSegment(probeX, probeZ, seg);
  if (seg.twoSided || seg.source === "divider") {
    const pad = PUSH_PAD + 0.1;
    const crossed = segmentsIntersect(prevX, prevZ, probeX, probeZ, seg.x1, seg.z1, seg.x2, seg.z2);
    if (!crossed) {
      const dx = probeX - closest.x;
      const dz = probeZ - closest.z;
      const dist = Math.hypot(dx, dz);
      if (dist >= probeR + pad) return;
      if (dist > 1e-4) {
        const push = probeR + pad - dist;
        body.x += (dx / dist) * push;
        body.z += (dz / dist) * push;
        return;
      }
    }
    const prevClosest = closestOnSegment(prevX, prevZ, seg);
    const prevSide = (prevX - prevClosest.x) * seg.nx + (prevZ - prevClosest.z) * seg.nz;
    const sign = prevSide < 0 ? -1 : 1;
    const nx = seg.nx * sign;
    const nz = seg.nz * sign;
    const side = (probeX - closest.x) * nx + (probeZ - closest.z) * nz;
    const push = probeR + pad - side;
    if (push <= 0) return;
    body.x += nx * push;
    body.z += nz * push;
    return;
  }
  const nx = seg.nx;
  const nz = seg.nz;
  const side = (probeX - closest.x) * nx + (probeZ - closest.z) * nz;
  const push = probeR + PUSH_PAD - side;
  if (push <= 0) return;
  body.x += nx * push;
  body.z += nz * push;
}

export function resolveSolidWalls(body: KartBody, prevX: number, prevZ: number, track: TrackRuntime, dt: number): WallContact | null {
  if (body.flying) return null;
  let contact: WallContact | null = null;
  for (let iter = 0; iter < 8; iter += 1) {
    const hits = collectWallHits(body, prevX, prevZ, track);
    if (hits.length === 0) break;
    const first = hits[0];
    const second = hits.find((hit) => hit.seg !== first.seg && Math.abs(hit.seg.nx * first.seg.nx + hit.seg.nz * first.seg.nz) < 0.82);
    projectOffWall(body, first.seg, first.probeX, first.probeZ, first.probeR, prevX, prevZ);
    let nx = first.seg.nx;
    let nz = first.seg.nz;
    if (first.seg.twoSided || first.seg.source === "divider") {
      const closest = closestOnSegment(prevX, prevZ, first.seg);
      const prevSide = (prevX - closest.x) * nx + (prevZ - closest.z) * nz;
      if (prevSide < 0) {
        nx = -nx;
        nz = -nz;
      }
    }
    contact = { nx, nz, x: body.x, z: body.z, source: first.seg.source, headOn: false, angleDeg: 0 };
    if (second) {
      const probes = kartProbes(body);
      let worst: { x: number; z: number; r: number; side: number; dist: number } | null = null;
      for (const probe of probes) {
        const closest = closestOnSegment(probe.x, probe.z, second.seg);
        const dist = Math.hypot(probe.x - closest.x, probe.z - closest.z);
        const side = (probe.x - closest.x) * second.seg.nx + (probe.z - closest.z) * second.seg.nz;
        if (!worst || side < worst.side) worst = { x: probe.x, z: probe.z, r: probe.r, side, dist };
      }
      const secondTwoSided = Boolean(second.seg.twoSided || second.seg.source === "divider");
      if (worst && (worst.dist < worst.r + PUSH_PAD || (!secondTwoSided && worst.side < worst.r))) {
        projectOffWall(body, second.seg, worst.x, worst.z, worst.r, prevX, prevZ);
        let nx2 = second.seg.nx;
        let nz2 = second.seg.nz;
        if (second.seg.twoSided || second.seg.source === "divider") {
          const closest = closestOnSegment(prevX, prevZ, second.seg);
          const prevSide = (prevX - closest.x) * nx2 + (prevZ - closest.z) * nz2;
          if (prevSide < 0) {
            nx2 = -nx2;
            nz2 = -nz2;
          }
        }
        const nx = contact.nx + nx2;
        const nz = contact.nz + nz2;
        const len = Math.hypot(nx, nz) || 1;
        contact = { nx: nx / len, nz: nz / len, x: body.x, z: body.z, source: first.seg.source, headOn: false, angleDeg: 0 };
      }
    }
  }
  if (contact) applyWallResponse(body, track, contact, dt);
  return contact;
}

export function substepCount(speed: number, dt: number, radius = 0.92): number {
  const dist = Math.abs(speed) * dt;
  const highSpeed = Math.abs(speed) >= 28;
  const limit = highSpeed
    ? Math.min(0.26, Math.max(0.18, radius * 0.28))
    : Math.min(CCD_SUBSTEP_DIST, Math.max(0.28, radius * 0.4), PHYSICS_MAX_SUBSTEP_DIST);
  if (dist <= limit) return highSpeed ? CCD_MIN_SUBSTEPS : 1;
  return Math.min(CCD_MAX_SUBSTEPS, Math.max(CCD_MIN_SUBSTEPS, Math.ceil(dist / limit)));
}

export function decorOutsideWalls(track: TrackRuntime, x: number, z: number, y: number): boolean {
  if (USE_BLACKHOLE_PIT_TUNNEL && insidePitApproach(track, x, z, 2)) return false;
  const world = track.solidWalls;
  let nearest: SolidWallSegment | null = null;
  let best = Infinity;
  for (const seg of queryWalls(world, x, z, 4)) {
    if (y < seg.yMin - 1.15 || y > wallRoadY(seg) + WALL_BLOCK_Y_MAX) continue
    const closest = closestOnSegment(x, z, seg);
    const dist = Math.hypot(x - closest.x, z - closest.z);
    if (dist > 4.5) continue;
    if (dist < best) {
      best = dist;
      nearest = seg;
    }
  }
  if (!nearest) return true;
  const closest = closestOnSegment(x, z, nearest);
  const side = (x - closest.x) * nearest.nx + (z - closest.z) * nearest.nz;
  return side <= 0.15;
}

export function nudgeDecorOutside(track: TrackRuntime, x: number, z: number, y: number): { x: number; z: number } {
  let px = x;
  let pz = z;
  for (let step = 0; step < 8; step += 1) {
    if (decorOutsideWalls(track, px, pz, y)) return { x: px, z: pz };
    let nearest: SolidWallSegment | null = null;
    let best = Infinity;
    for (const seg of queryWalls(track.solidWalls, px, pz, 5)) {
      if (y < seg.yMin - 1.15 || y > wallRoadY(seg) + WALL_BLOCK_Y_MAX) continue
      const closest = closestOnSegment(px, pz, seg);
      const dist = Math.hypot(px - closest.x, pz - closest.z);
      const side = (px - closest.x) * seg.nx + (pz - closest.z) * seg.nz;
      if (side <= 0.15 || dist > 4.5) continue;
      if (dist < best) {
        best = dist;
        nearest = seg;
      }
    }
    if (!nearest) return { x: px, z: pz };
    px -= nearest.nx * 0.7;
    pz -= nearest.nz * 0.7;
  }
  return { x: px, z: pz };
}
