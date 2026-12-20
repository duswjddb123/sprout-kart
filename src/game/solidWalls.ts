import {
  COURSE_MIN_CLEAR,
  PHYSICS_MAX_SUBSTEP_DIST,
  PIT_GATE_OPEN_WIDTH,
  PIT_ROAD_WIDTH,
  SHORTCUT_HALF_WIDTH,
  SIDE_FENCE_HEIGHT,
  USE_BLACKHOLE_PIT_TUNNEL,
  PIT_APPROACH_WIDTH,
  PIT_APPROACH_LENGTH,
  PIT_MOUTH_WIDTH,
  PIT_SEPARATOR_HEIGHT,
  WALL_BLOCK_Y_MAX,
  WALL_LAYER_Y_TOLERANCE,
  WALL_SLIDE_MAX_ANGLE_DEG,
} from "../config/constants";
import { clamp } from "./math";
import type { KartBody } from "./physics";
import { pitRailBlocked } from "./pitHub";
import { frameAt, loopDelta, projectNear, safeFenceLateral, type TrackRuntime } from "./tracks/trackData";

export type WallSource = "main" | "pit-road" | "pit-hub" | "shortcut" | "mouth";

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
  for (const frame of track.samples) {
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
  for (let i = 0; i < track.samples.length; i += 1) {
    const a = track.samples[i];
    const b = track.samples[(i + 1) % track.samples.length];
    if (Math.abs(a.y - seg.yMin) >= 2.4 && Math.abs(b.y - seg.yMin) >= 2.4) continue;
    for (const lat of [0, half * 0.4, -half * 0.4, half * 0.8, -half * 0.8]) {
      if (crosses(a.x + a.nx * lat, a.z + a.nz * lat, b.x + b.nx * lat, b.z + b.nz * lat)) return true;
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
  }
  return false;
}

function railClearOfMain(track: TrackRuntime, x: number, z: number, y: number): boolean {
  const proj = projectNear(track, x, z, undefined, y);
  return Math.abs(proj.lateral) > track.def.roadHalfWidth + 1.15 || Math.abs(y - proj.frame.y) > 2.2;
}

function addApproachWalls(track: TrackRuntime, segments: SolidWallSegment[]): void {
  if (!USE_BLACKHOLE_PIT_TUNNEL) return;
  const half = PIT_APPROACH_WIDTH * 0.5;
  for (const lane of track.pitLanes) {
    const samples = lane.approachSamples;
    if (samples.length < 2) continue;
    for (const side of [1, -1] as const) {
      for (let i = 1; i < samples.length; i += 1) {
        const a = samples[i - 1];
        const b = samples[i];
        if (b.s <= 4.8 && side === (lane.entrySide === "left" ? -1 : 1)) continue;
        pushSegment(
          segments,
          a.x + a.nx * side * half,
          a.z + a.nz * side * half,
          b.x + b.nx * side * half,
          b.z + b.nz * side * half,
          Math.min(a.y, b.y) - 0.4,
          Math.max(a.y, b.y) + PIT_SEPARATOR_HEIGHT + 1.2,
          (a.x + b.x) * 0.5,
          (a.z + b.z) * 0.5,
          "pit-road",
          i,
          side,
        );
      }
    }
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
          pushSegment(segments, prev.x, prev.z, join.x, join.z, frame.y - 1.15, frame.y + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX, frame.x, frame.z, "main", i, side);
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
        pushSegment(segments, join.x, join.z, node.x, node.z, frame.y - 1.15, frame.y + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX, frame.x, frame.z, "main", i, side);
      }
      prev = node;
    }
    if (prev) {
      const frame = track.samples[0];
      const wall = pointOnWall(frame, side, half + 0.55);
      const end = nearestEndpoint(segments, wall.x, wall.z, frame.y, "main");
      const join = end && end.dist < 6 ? end : { x: wall.x, z: wall.z };
      pushSegment(segments, prev.x, prev.z, join.x, join.z, frame.y - 1.15, frame.y + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX, frame.x, frame.z, "main", 0, side);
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
      );
    }
  }
}

function closestSampleIndex(track: TrackRuntime, x: number, z: number, y: number): number {
  let best = 0;
  let bestD = Infinity;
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
  return best;
}

function intendedOpening(track: TrackRuntime, t: number, side: 1 | -1): boolean {
  if (track.openings.some((opening) => (opening.side === "both" || opening.side === (side > 0 ? "left" : "right")) && ((opening.t0 <= opening.t1 && t >= opening.t0 && t <= opening.t1) || (opening.t0 > opening.t1 && (t >= opening.t0 || t <= opening.t1))))) {
    return true;
  }
  return track.pitLanes.some((lane) => {
    const laneSide = lane.entrySide === "left" ? 1 : -1;
    if (laneSide !== side) return false;
    const mouthS = lane.entryTrackT * track.length - PIT_APPROACH_LENGTH;
    const ahead = ((t * track.length - mouthS) % track.length + track.length) % track.length;
    const wrapped = ahead > track.length * 0.5 ? ahead - track.length : ahead;
    return wrapped >= -1 && wrapped <= PIT_MOUTH_WIDTH;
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
      if (closed || intendedOpening(track, t, side)) {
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
          pushSegment(segments, prev.x, prev.z, node.x, node.z, Math.min(prev.y, node.y) - 1.15, Math.max(prev.y, node.y) + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX, (prev.cx + node.cx) * 0.5, (prev.cz + node.cz) * 0.5, "main", 700 + i, side);
        }
      }
      prev = node;
    }
  }
}

function weldFenceEndpoints(segments: SolidWallSegment[]): void {
  for (let i = 0; i < segments.length; i += 1) {
    const a = segments[i];
    for (let j = i + 1; j < segments.length; j += 1) {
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

function sealMineBlackBand(track: TrackRuntime, segments: SolidWallSegment[]): void {
  const half = track.def.roadHalfWidth;
  const clearOfLane = (seg: SolidWallSegment, t0: number, t1: number): boolean => {
    for (const frame of track.samples) {
      const t = frame.s / track.length;
      if (t < t0 || t > t1) continue;
      if (frame.y < seg.yMin - 0.8 || frame.y > seg.yMax + 0.8) continue;
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const ab = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((frame.x - seg.x1) * dx + (frame.z - seg.z1) * dz) / ab));
      if (Math.hypot(frame.x - (seg.x1 + dx * u), frame.z - (seg.z1 + dz * u)) < half - 0.45) return false;
    }
    return true;
  };
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const seg = segments[i];
    if (seg.source !== "main") continue;
    if (!clearOfLane(seg, 0.24, 0.36) || !clearOfLane(seg, 0.53, 0.60)) segments.splice(i, 1);
  }
  restoreClosedWallGaps(track, segments);
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const seg = segments[i];
    if (seg.source !== "main") continue;
    if (!clearOfLane(seg, 0.24, 0.36) || !clearOfLane(seg, 0.53, 0.60)) segments.splice(i, 1);
  }
  const points: { x: number; z: number; y: number; cx: number; cz: number }[] = [];
  for (const frame of track.samples) {
    const t = frame.s / track.length;
    if (t < 0.246 || t > 0.344) continue;
    let reach = half + 0.55;
    for (let step = 0; step < 24; step += 1) {
      const x = frame.x - frame.nx * reach;
      const z = frame.z - frame.nz * reach;
      let clear = true;
      for (const other of track.samples) {
        if (Math.abs(other.y - frame.y) >= 2.4) continue;
        if (Math.abs(loopDelta(other.s, frame.s, track.length)) > 52) continue;
        if (Math.hypot(other.x - x, other.z - z) < half - 0.35) clear = false;
      }
      if (clear) break;
      reach += 0.55;
    }
    points.push({ x: frame.x - frame.nx * reach, z: frame.z - frame.nz * reach, y: frame.y, cx: frame.x, cz: frame.z });
  }
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    pushSegment(segments, a.x, a.z, b.x, b.z, Math.min(a.y, b.y) - 1.15, Math.max(a.y, b.y) + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX, a.cx, a.cz, "main", 900 + i, -1);
  }
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const seg = segments[i];
    if (seg.segIdx < 900) continue;
    if (!clearOfLane(seg, 0.23, 0.36)) segments.splice(i, 1);
  }
  for (const frame of track.samples) {
    const t = frame.s / track.length;
    if (t < 0.246 || t > 0.344) continue;
    let reach = half + 0.7;
    for (let step = 0; step < 28; step += 1) {
      const x = frame.x - frame.nx * reach;
      const z = frame.z - frame.nz * reach;
      let clear = true;
      for (const other of track.samples) {
        if (Math.abs(other.y - frame.y) >= 2.4) continue;
        if (Math.hypot(other.x - x, other.z - z) < half - 0.2) clear = false;
      }
      if (clear) break;
      reach += 0.45;
    }
    const x = frame.x - frame.nx * reach;
    const z = frame.z - frame.nz * reach;
    pushSegment(segments, x - frame.tx * 1.15, z - frame.tz * 1.15, x + frame.tx * 1.15, z + frame.tz * 1.15, frame.y - 1.15, frame.y + SIDE_FENCE_HEIGHT + WALL_BLOCK_Y_MAX, frame.x, frame.z, "main", 940, -1);
  }
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const seg = segments[i];
    if (seg.source !== "main") continue;
    if (!clearOfLane(seg, 0.23, 0.36) || !clearOfLane(seg, 0.53, 0.60)) segments.splice(i, 1);
  }
}


function fenceOwner(track: TrackRuntime, x: number, z: number, y: number): TrackRuntime["samples"][number] {
  const half = track.def.roadHalfWidth;
  let best = track.samples[closestSampleIndex(track, x, z, y)];
  let bestD = Infinity;
  for (const frame of track.samples) {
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
  return bestD < 3.2 ? best : track.samples[closestSampleIndex(track, x, z, y)];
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
  for (const frame of track.samples) {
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
      for (const frame of track.samples) {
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
    for (const frame of track.samples) {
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
    for (const frame of track.samples) {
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
    for (const frame of track.samples) {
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

function queryPreview(segments: SolidWallSegment[], x: number, z: number): SolidWallSegment[] {
  return segments.filter((seg) => {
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
  addApproachWalls(track, segments);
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
  if (track.def.id === "mine") sealMineBlackBand(track, segments);
  sealOpenBoundaryGaps(track, segments);
  weldFenceEndpoints(segments);
  clearDriveLaneIntruders(track, segments);
  restoreClosedWallGaps(track, segments);
  clearDriveLaneIntruders(track, segments);
  sealOpenBoundaryGaps(track, segments);
  weldFenceEndpoints(segments);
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

export function queryWalls(world: SolidWallWorld, x: number, z: number, radius: number): SolidWallSegment[] {
  const pad = radius + 1.4;
  const x0 = Math.floor((x - pad) / world.cellSize);
  const x1 = Math.floor((x + pad) / world.cellSize);
  const z0 = Math.floor((z - pad) / world.cellSize);
  const z1 = Math.floor((z + pad) / world.cellSize);
  const seen = new Set<number>();
  const out: SolidWallSegment[] = [];
  for (let ix = x0; ix <= x1; ix += 1) {
    for (let iz = z0; iz <= z1; iz += 1) {
      const bucket = world.grid.get(cellKey(ix, iz));
      if (!bucket) continue;
      for (const index of bucket) {
        if (seen.has(index)) continue;
        seen.add(index);
        out.push(world.segments[index]);
      }
    }
  }
  return out;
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
  return roadY + (airborne ? SIDE_FENCE_HEIGHT + 8.2 : SIDE_FENCE_HEIGHT + 1.35);
}

function sameLayer(body: KartBody, seg: SolidWallSegment): boolean {
  const roadY = wallRoadY(seg);
  const airborne = body.flying || body.airTime > 0 || body.stairBoostTimer > 0;
  return body.y >= roadY - 1.35 && body.y <= layerCeiling(roadY, airborne);
}

function pointOnLayer(y: number, seg: SolidWallSegment): boolean {
  const roadY = wallRoadY(seg);
  return y >= roadY - 1.35 && y <= layerCeiling(roadY, false);
}

function wallBelongsToKart(track: TrackRuntime, body: KartBody, seg: SolidWallSegment): boolean {
  if (!sameLayer(body, seg)) return false;
  const roadY = wallRoadY(seg);
  const proj = projectNear(track, body.x, body.z, body.s, body.y);
  if (Math.abs(proj.frame.y - roadY) > 2.4) return false;
  const closest = closestOnSegment(body.x, body.z, seg);
  const side = (body.x - closest.x) * seg.nx + (body.z - closest.z) * seg.nz;
  const centerSide = (proj.frame.x - closest.x) * seg.nx + (proj.frame.z - closest.z) * seg.nz;
  if (side < -0.04 && centerSide < -0.04) return false;
  const mx = (seg.x1 + seg.x2) * 0.5;
  const mz = (seg.z1 + seg.z2) * 0.5;
  const wallProj = projectNear(track, mx, mz, body.s, roadY);
  const along = Math.abs(loopDelta(wallProj.s, proj.s, track.length));
  if (along > 42 && Math.hypot(body.x - mx, body.z - mz) > body.radius + 1.4) return false;
  if (along > 42 && Math.abs(proj.lateral) < track.def.roadHalfWidth - 0.35) return false;
  return true;
}

function ignoresPitWallOnMain(track: TrackRuntime, x: number, z: number, y: number, source: WallSource): boolean {
  if (source !== "pit-road" && source !== "mouth" && source !== "pit-hub") return false;
  const proj = projectNear(track, x, z, undefined, y);
  return Math.abs(proj.lateral) <= track.def.roadHalfWidth + 0.15 && Math.abs(y - proj.frame.y) < 2.2;
}

export function wallPenetration(track: TrackRuntime, x: number, z: number, y: number, radius: number): number {
  const world = track.solidWalls;
  let worst = 0;
  for (const seg of queryWalls(world, x, z, radius + 3)) {
    if (ignoresPitWallOnMain(track, x, z, y, seg.source)) continue;
    if (!pointOnLayer(y, seg)) continue;
    const proj = projectNear(track, x, z, undefined, y);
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

function applyWallResponse(body: KartBody, track: TrackRuntime, contact: WallContact, _dt: number): void {
  const fx = Math.sin(body.yaw);
  const fz = Math.cos(body.yaw);
  const into = -(fx * contact.nx + fz * contact.nz);
  const angleDeg = (Math.asin(clamp(into, 0, 1)) * 180) / Math.PI;
  contact.angleDeg = angleDeg;
  contact.headOn = angleDeg > WALL_SLIDE_MAX_ANGLE_DEG;
  body.wallHit = true;
  body.scrape = Math.max(body.scrape, contact.headOn ? 0.28 : 0.16);
  body.impactHop = 0;
  body.impactRoll = 0;
  body.impactWobble = 0;
  body.impactX = contact.x;
  body.impactZ = contact.z;
  body.impactStrength = Math.max(body.impactStrength, contact.headOn ? 0.7 : 0.4);
  body.wallBounceTimer = 0;
  let vx = fx * body.speed;
  let vz = fz * body.speed;
  const vn = vx * contact.nx + vz * contact.nz;
  if (vn < 0) {
    vx -= vn * contact.nx;
    vz -= vn * contact.nz;
  }
  const frame = projectNear(track, body.x, body.z, body.s, body.y).frame;
  let forward = vx * frame.tx + vz * frame.tz;
  const floor = Math.max(8, body.speed * 0.62);
  if (forward < floor) {
    vx += frame.tx * (floor - forward);
    vz += frame.tz * (floor - forward);
    forward = floor;
  }
  const slideSpeed = Math.hypot(vx, vz);
  if (slideSpeed > 0.4) {
    const targetYaw = Math.atan2(vx, vz);
    let delta = targetYaw - body.yaw;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    body.yaw += Math.max(-0.12, Math.min(0.12, delta));
    body.speed = Math.max(forward, Math.min(slideSpeed, Math.max(body.speed, floor)));
  } else {
    body.yaw = Math.atan2(frame.tx, frame.tz);
    body.speed = Math.max(body.speed, floor);
  }
}

function collectWallHits(body: KartBody, prevX: number, prevZ: number, track: TrackRuntime): { seg: SolidWallSegment; dist: number; side: number; crossed: boolean }[] {
  const radius = body.radius;
  const nearby = queryWalls(track.solidWalls, body.x, body.z, radius + Math.hypot(body.x - prevX, body.z - prevZ) + 1.8);
  const hits: { seg: SolidWallSegment; dist: number; side: number; crossed: boolean }[] = [];
  for (const seg of nearby) {
    if (!wallBelongsToKart(track, body, seg)) continue;
    if (ignoresPitWallOnMain(track, body.x, body.z, body.y, seg.source) && ignoresPitWallOnMain(track, prevX, prevZ, body.y, seg.source)) continue;
    const closest = closestOnSegment(body.x, body.z, seg);
    const dist = Math.hypot(body.x - closest.x, body.z - closest.z);
    const side = (body.x - closest.x) * seg.nx + (body.z - closest.z) * seg.nz;
    const prevClosest = closestOnSegment(prevX, prevZ, seg);
    const prevSide = (prevX - prevClosest.x) * seg.nx + (prevZ - prevClosest.z) * seg.nz;
    const swept = segmentDistance(prevX, prevZ, body.x, body.z, seg.x1, seg.z1, seg.x2, seg.z2);
    const crossed = segmentsIntersect(prevX, prevZ, body.x, body.z, seg.x1, seg.z1, seg.x2, seg.z2);
    const escaped = side < 0 && prevSide >= -0.02 && dist <= radius + 2.8;
    const near = dist <= radius + 0.45 || swept < radius + 0.02 || crossed || escaped;
    if (!near) continue;
    const hit = crossed || swept < radius || escaped || (dist <= radius + PUSH_PAD && side < radius + PUSH_PAD);
    if (!hit) continue;
    hits.push({ seg, dist, side, crossed });
  }
  hits.sort((a, b) => a.dist - b.dist);
  return hits;
}

function projectOffWall(body: KartBody, prevX: number, prevZ: number, seg: SolidWallSegment, crossed: boolean, side: number): void {
  const radius = body.radius;
  const pushTo = closestOnSegment(body.x, body.z, seg);
  const usePrev = crossed || side < 0;
  const anchor = usePrev ? closestOnSegment(prevX, prevZ, seg) : pushTo;
  body.x = anchor.x + seg.nx * (radius + PUSH_PAD);
  body.z = anchor.z + seg.nz * (radius + PUSH_PAD);
}

export function resolveSolidWalls(body: KartBody, prevX: number, prevZ: number, track: TrackRuntime, dt: number): WallContact | null {
  const radius = body.radius;
  let contact: WallContact | null = null;
  for (let iter = 0; iter < 3; iter += 1) {
    const hits = collectWallHits(body, prevX, prevZ, track);
    if (hits.length === 0) break;
    const first = hits[0];
    const second = hits.find((hit) => hit.seg !== first.seg && Math.abs(hit.seg.nx * first.seg.nx + hit.seg.nz * first.seg.nz) < 0.82);
    projectOffWall(body, prevX, prevZ, first.seg, first.crossed, first.side);
    contact = { nx: first.seg.nx, nz: first.seg.nz, x: body.x, z: body.z, source: first.seg.source, headOn: false, angleDeg: 0 };
    if (second) {
      const closest = closestOnSegment(body.x, body.z, second.seg);
      const dist = Math.hypot(body.x - closest.x, body.z - closest.z);
      const side = (body.x - closest.x) * second.seg.nx + (body.z - closest.z) * second.seg.nz;
      if (dist < radius + PUSH_PAD || side < radius) {
        projectOffWall(body, prevX, prevZ, second.seg, second.crossed, side);
        const nx = first.seg.nx + second.seg.nx;
        const nz = first.seg.nz + second.seg.nz;
        const len = Math.hypot(nx, nz) || 1;
        contact = { nx: nx / len, nz: nz / len, x: body.x, z: body.z, source: first.seg.source, headOn: false, angleDeg: 0 };
      }
    }
  }
  if (contact) applyWallResponse(body, track, contact, dt);
  return contact;
}

export function substepCount(speed: number, dt: number): number {
  return Math.max(1, Math.ceil((Math.abs(speed) * dt) / PHYSICS_MAX_SUBSTEP_DIST));
}

export function decorOutsideWalls(track: TrackRuntime, x: number, z: number, y: number): boolean {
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
