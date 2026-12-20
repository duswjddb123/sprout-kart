import {
  HUD_KMH_PER_MPS,
  KART_BODY_WIDTH,
  MIN_PASS_WIDTH,
  SHORTCUT_HALF_WIDTH,
  SIDE_FENCE_HEIGHT,
  TERRAIN_CARVE_DEPTH,
  TIMESTEP,
} from "../config/constants";
import { beginPitExpress, stepPitExpress } from "./pitExpress";
import { aiDriveInput, applyCollisionPenalty, createKartBody, placeKart, resolveKartCollisions, stepKart, tickUnstuck } from "./physics";
import { frameAt, projectNear, type TrackRuntime } from "./tracks/trackData";
import type { SolidWallSegment } from "./solidWalls";

export interface DeadEndAuditReport {
  crossLane: number;
  narrow: number;
  terrain: number;
  deadEnds: number;
  stalls: number;
  unstuck: number;
  lapDone: boolean;
  unstuckProbe: boolean;
}

function orient(ax: number, az: number, bx: number, bz: number, cx: number, cz: number): number {
  return (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
}

function hits(ax: number, az: number, bx: number, bz: number, wall: SolidWallSegment): boolean {
  const o1 = orient(ax, az, bx, bz, wall.x1, wall.z1);
  const o2 = orient(ax, az, bx, bz, wall.x2, wall.z2);
  const o3 = orient(wall.x1, wall.z1, wall.x2, wall.z2, ax, az);
  const o4 = orient(wall.x1, wall.z1, wall.x2, wall.z2, bx, bz);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

function sameLayer(y: number, wall: SolidWallSegment): boolean {
  return Math.abs(y - wall.yMin) < SIDE_FENCE_HEIGHT;
}

function terrainHeight(track: TrackRuntime, x: number, z: number): number {
  const themeAmp = track.def.id === "forest" ? 1.2 : track.def.id === "village" ? 1.8 : 0.45;
  let y = -2.5 + Math.sin(x * 0.018) * Math.cos(z * 0.016) * themeAmp;
  let nearest = Infinity;
  let roadY = 0;
  for (const frame of track.samples) {
    const dist = Math.hypot(frame.x - x, frame.z - z);
    if (dist < nearest) {
      nearest = dist;
      roadY = frame.y;
    }
  }
  const hub = track.pitNetwork?.hub;
  if (hub && Math.hypot(x - hub.center.x, z - hub.center.z) < hub.radius + 16) y = Math.min(y, hub.groundY - TERRAIN_CARVE_DEPTH);
  for (const lane of track.pitLanes) {
    for (const samples of [lane.entrySamples, lane.exitSamples]) {
      for (const sample of samples) {
        if (Math.hypot(sample.x - x, sample.z - z) < 7.2) y = Math.min(y, sample.y - TERRAIN_CARVE_DEPTH);
      }
    }
  }
  if (track.shortcut) {
    for (const frame of track.shortcut.samples) {
      const dist = Math.hypot(frame.x - x, frame.z - z);
      if (dist < nearest) {
        nearest = dist;
        roadY = frame.y;
      }
    }
  }
  const cut = track.def.roadHalfWidth + 10;
  if (nearest < cut) y = Math.min(y, roadY - TERRAIN_CARVE_DEPTH);
  else if (nearest < cut + 18) {
    const blend = (nearest - cut) / 18;
    y = Math.min(y, roadY - TERRAIN_CARVE_DEPTH) * (1 - blend) + y * blend;
  }
  return y;
}

function laneHits(track: TrackRuntime, ax: number, az: number, bx: number, bz: number, y: number): number {
  let count = 0;
  for (const wall of track.solidWalls.segments) {
    if (!sameLayer(y, wall)) continue;
    if (hits(ax, az, bx, bz, wall)) count += 1;
  }
  return count;
}

function auditCrossLane(track: TrackRuntime): number {
  const half = track.def.roadHalfWidth;
  let count = 0;
  for (let i = 0; i < track.samples.length; i += 1) {
    const a = track.samples[i];
    const b = track.samples[(i + 1) % track.samples.length];
    for (const lat of [0, half * 0.4, -half * 0.4, half * 0.8, -half * 0.8]) {
      count += laneHits(
        track,
        a.x + a.nx * lat,
        a.z + a.nz * lat,
        b.x + b.nx * lat,
        b.z + b.nz * lat,
        (a.y + b.y) * 0.5,
      );
    }
  }
  const roads = track.pitLanes.flatMap((lane) => [lane.entrySamples, lane.exitSamples]);
  if (track.shortcut) roads.push(track.shortcut.samples);
  for (const samples of roads) {
    const width = samples === track.shortcut?.samples ? SHORTCUT_HALF_WIDTH : 6;
    for (let i = 0; i < samples.length - 1; i += 1) {
      const a = samples[i];
      const b = samples[i + 1];
      for (const lat of [0, width * 0.4, -width * 0.4, width * 0.8, -width * 0.8]) {
        count += laneHits(track, a.x + a.nx * lat, a.z + a.nz * lat, b.x + b.nx * lat, b.z + b.nz * lat, (a.y + b.y) * 0.5);
      }
    }
  }
  return count;
}

function wallGap(track: TrackRuntime, x: number, z: number, nx: number, nz: number, y: number, sign: number): number {
  let best = 40;
  const ex = x + nx * sign * 40;
  const ez = z + nz * sign * 40;
  for (const wall of track.solidWalls.segments) {
    if (!sameLayer(y, wall)) continue;
    if (!hits(x, z, ex, ez, wall)) continue;
    const dx = wall.x2 - wall.x1;
    const dz = wall.z2 - wall.z1;
    const den = (ex - x) * dz - (ez - z) * dx;
    if (Math.abs(den) < 1e-6) continue;
    const t = ((wall.x1 - x) * dz - (wall.z1 - z) * dx) / den;
    if (t > 0.02 && t < 1) best = Math.min(best, t * 40);
  }
  return best;
}

function auditWidth(track: TrackRuntime): number {
  let bad = 0;
  const check = (x: number, z: number, nx: number, nz: number, y: number): void => {
    const left = wallGap(track, x, z, nx, nz, y, 1);
    const right = wallGap(track, x, z, nx, nz, y, -1);
    if (left + right < MIN_PASS_WIDTH) bad += 1;
  };
  for (const frame of track.samples) check(frame.x, frame.z, frame.nx, frame.nz, frame.y);
  for (const lane of track.pitLanes) {
    for (const samples of [lane.entrySamples, lane.exitSamples]) {
      for (const sample of samples) check(sample.x, sample.z, sample.nx, sample.nz, sample.y);
    }
  }
  if (track.shortcut) {
    for (const frame of track.shortcut.samples) check(frame.x, frame.z, frame.nx, frame.nz, frame.y);
  }
  return bad;
}

function auditTerrain(track: TrackRuntime): number {
  let bad = 0;
  const check = (x: number, z: number, y: number): void => {
    if (terrainHeight(track, x, z) > y - 0.1) bad += 1;
  };
  for (const frame of track.samples) {
    check(frame.x, frame.z, frame.y);
    check(frame.x + frame.nx * track.def.roadHalfWidth * 0.7, frame.z + frame.nz * track.def.roadHalfWidth * 0.7, frame.y);
    check(frame.x - frame.nx * track.def.roadHalfWidth * 0.7, frame.z - frame.nz * track.def.roadHalfWidth * 0.7, frame.y);
  }
  for (const lane of track.pitLanes) {
    for (const samples of [lane.entrySamples, lane.exitSamples]) {
      for (const sample of samples) check(sample.x, sample.z, sample.y);
    }
  }
  return bad;
}

function auditDeadEnds(track: TrackRuntime): number {
  let bad = 0;
  const check = (s: number, length: number, sampleAt: (s: number) => { x: number; z: number; y: number }): void => {
    const end = Math.min(length, s + 25);
    for (let at = Math.min(length, s + 6); at < end; at += 3) {
      const a = sampleAt(at);
      const b = sampleAt(Math.min(end, at + 3));
      if (laneHits(track, a.x, a.z, b.x, b.z, (a.y + b.y) * 0.5) > 0) {
        bad += 1;
        return;
      }
    }
  };
  for (const frame of track.samples) {
    check(frame.s, track.length, (s) => frameAt(track, s));
  }
  for (const lane of track.pitLanes) {
    for (let s = 0; s < lane.entryLength - 8; s += 4) check(s, lane.entryLength, (at) => lane.sampleEntry(at));
    for (let s = 0; s < lane.exitLength - 8; s += 4) check(s, lane.exitLength, (at) => lane.sampleExit(at));
  }
  if (track.shortcut) {
    const samples = track.shortcut.samples;
    for (let i = 0; i < samples.length - 8; i += 2) {
      for (let k = i + 2; k < Math.min(samples.length - 1, i + 8); k += 1) {
        const a = samples[k];
        const b = samples[k + 1];
        if (laneHits(track, a.x, a.z, b.x, b.z, (a.y + b.y) * 0.5) > 0) {
          bad += 1;
          break;
        }
      }
    }
  }
  return bad;
}

function driveLap(track: TrackRuntime): { stalls: number; unstuck: number; lapDone: boolean } {
  const ids = ["bear", "hamster", "bull", "tanuki", "bear"] as const;
  const bodies = ids.map((id, index) => {
    const body = createKartBody(`sim-${index}`, id, index === 0);
    placeKart(body, track, 64 + index * 10, (index - 2) * 2.2);
    body.speed = 18;
    return body;
  });
  const player = bodies[0];
  const lane = track.pitLanes[1] ?? track.pitLanes[0];
  let pitPhase: "none" | "entry" | "exit" = "none";
  let stalls = 0;
  let unstuck = 0;
  let stallHold = 0;
  const dt = TIMESTEP.fixed;
  for (let step = 0; step < 60 * 100; step += 1) {
    if (pitPhase === "none" && lane && !player.pitUsedThisLap && Math.abs(player.s - lane.entryTrackT * track.length) < 6) {
      beginPitExpress(player, track, lane.id, "entry", false);
      pitPhase = "entry";
    }
    if (pitPhase === "entry") {
      const state = stepPitExpress(player, track, dt);
      if (state === "arrived") {
        beginPitExpress(player, track, lane.id, "exit", false);
        pitPhase = "exit";
      }
    } else if (pitPhase === "exit") {
      const state = stepPitExpress(player, track, dt);
      if (state === "merged") pitPhase = "none";
    }
    for (const body of bodies) {
      if (body === player && pitPhase !== "none") continue;
      stepKart(body, aiDriveInput(body, track), track, dt);
      if (tickUnstuck(body, track, dt, true)) unstuck += 1;
    }
    resolveKartCollisions(bodies, () => false);
    const racing = pitPhase === "none";
    if (racing && player.speed * HUD_KMH_PER_MPS < 20) stallHold += dt;
    else stallHold = 0;
    if (stallHold >= 1.5) {
      stalls += 1;
      stallHold = 0;
    }
    if (player.lapsCompleted >= 1 || player.travel >= 64 + track.length) {
      return { stalls, unstuck, lapDone: true };
    }
  }
  return { stalls, unstuck, lapDone: player.travel >= track.length * 0.92 };
}

export function probeUnstuck(track: TrackRuntime): boolean {
  const body = createKartBody("probe", "bear", true);
  placeKart(body, track, 80, 0);
  const frame = frameAt(track, 80);
  body.x = frame.x + frame.nx * (track.def.roadHalfWidth - 0.2);
  body.z = frame.z + frame.nz * (track.def.roadHalfWidth - 0.2);
  body.speed = 0;
  body.tireHealth = 80;
  let fired = false;
  for (let i = 0; i < 100; i += 1) {
    body.speed = 0;
    if (tickUnstuck(body, track, TIMESTEP.fixed, true)) fired = true;
  }
  const proj = projectNear(track, body.x, body.z, body.s, body.y);
  const centered = Math.abs(proj.lateral) < 0.6;
  const facing = Math.abs(Math.atan2(frame.tx, frame.tz) - body.yaw) < 0.2 || Math.abs(Math.abs(Math.atan2(frame.tx, frame.tz) - body.yaw) - Math.PI * 2) < 0.2;
  const before = body.tireHealth;
  applyCollisionPenalty(body);
  const immune = body.tireHealth === before && body.unstuckImmune > 0;
  return fired && centered && facing && immune && KART_BODY_WIDTH > 1;
}

export function auditDeadEndsAndLap(track: TrackRuntime, deferLap = false): DeadEndAuditReport {
  const crossLane = auditCrossLane(track);
  const narrow = auditWidth(track);
  const terrain = auditTerrain(track);
  const deadEnds = auditDeadEnds(track);
  const finish = (lap: { stalls: number; unstuck: number; lapDone: boolean }, unstuckProbe: boolean): DeadEndAuditReport => {
    const report = { crossLane, narrow, terrain, deadEnds, stalls: lap.stalls, unstuck: lap.unstuck, lapDone: lap.lapDone, unstuckProbe };
    const line = `[dead-end-audit] ${track.def.id} cross=${crossLane} narrow=${narrow} terrain=${terrain} deadEnds=${deadEnds} stalls=${lap.stalls} unstuck=${lap.unstuck} lap=${lap.lapDone} probe=${unstuckProbe}`;
    if (crossLane || narrow || terrain || deadEnds || lap.stalls || lap.unstuck || !lap.lapDone || !unstuckProbe) console.warn(line);
    else console.info(line);
    return report;
  };
  if (deferLap) {
    const pending = { crossLane, narrow, terrain, deadEnds, stalls: -1, unstuck: -1, lapDone: false, unstuckProbe: false };
    setTimeout(() => {
      finish(driveLap(track), probeUnstuck(track));
    }, 0);
    return pending;
  }
  return finish(driveLap(track), probeUnstuck(track));
}
