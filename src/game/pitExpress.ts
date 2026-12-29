import {
  CHECKPOINT_FRACTIONS,
  PIT_BLACKHOLE_TOTAL_SEC,
  PIT_EXPRESS_BOOST_MULT,
  PIT_EXPRESS_FAILSAFE_SEC,
  PIT_EXIT_WARP_SEC,
  PIT_ROAD_TARGET_SEC,
  DRIVE_SPEED,
  USE_BLACKHOLE_PIT_TUNNEL,
  getCharacter,
} from "../config/constants";
import { clearMeteorDebuffs, clearStormDebuffs, passNextCheckpoint, type DriveInput, type KartBody } from "./physics";
import { insidePitBranch, pitApproachHit, pitSurfaceY, pitTunnelTrigger, type PitLaneRoad, type PitRoadSample } from "./pitHub";
import { frameAt, loopDelta, projectNear, type PitId, type TrackRuntime } from "./tracks/trackData";

const GATE_ALONG = 8;

export function expressSpeedFor(length: number, baseSpeed: number, currentSpeed: number): number {
  const targetSpeed = length / PIT_ROAD_TARGET_SEC;
  const boostedNormal = Math.max(baseSpeed, currentSpeed) * PIT_EXPRESS_BOOST_MULT;
  return Math.max(boostedNormal, targetSpeed);
}

export function pitUsedThisLap(body: KartBody): boolean {
  return body.pitUsedThisLap || body.pitStopsThisLap >= 1;
}

function sideSign(lane: PitLaneRoad): 1 | -1 {
  return lane.entrySide === "left" ? 1 : -1;
}

export function returnKartToMain(body: KartBody, track: TrackRuntime): void {
  const proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  const half = track.def.roadHalfWidth;
  const lateral = Math.max(-(half - body.radius - 0.35), Math.min(half - body.radius - 0.35, proj.lateral));
  if (track.def.id === "ice") {
    body.x = proj.frame.x;
    body.z = proj.frame.z;
    body.y = proj.frame.y;
  } else {
    body.x = proj.frame.x + proj.frame.nx * lateral;
    body.z = proj.frame.z + proj.frame.nz * lateral;
    body.y = proj.frame.y;
  }
  body.yaw = Math.atan2(proj.frame.tx, proj.frame.tz);
  body.pitch = Math.atan2(proj.frame.ty, 1);
  body.s = proj.s;
  body.lastValidS = proj.s;
  body.iceVx = proj.frame.tx;
  body.iceVz = proj.frame.tz;
  body.iceSlideYaw = 0;
  body.unstuckHold = 0;
  body.unstuckOverlap = 0;
  body.unstuckMarkT = proj.s / track.length;
  body.unstuckMarkX = body.x;
  body.unstuckMarkZ = body.z;
  body.inPitLane = false;
  body.pitExpressing = false;
  body.wrongWay = false;
  body.wrongWayTime = 0;
}

export function detectPitGate(body: KartBody, track: TrackRuntime, input: DriveInput): PitLaneRoad | null {
  if (!body.isPlayer || !track.pitNetwork || body.pitExpressing) return null;
  const half = track.def.roadHalfWidth;
  const proj = projectNear(track, body.x, body.z, body.s, body.y);
  const onPit = !USE_BLACKHOLE_PIT_TUNNEL && pitSurfaceY(track, body.x, body.z, body.s, body.y) !== null && Math.abs(proj.lateral) > half + 0.15;
  for (const lane of track.pitLanes) {
    const entryS = lane.entryTrackT * track.length;
    const approach = USE_BLACKHOLE_PIT_TUNNEL ? pitApproachHit(track, body.x, body.z, body.s, body.y) : null;
    if (Math.abs(loopDelta(body.s, entryS, track.length)) > GATE_ALONG && !onPit && approach?.lane.id !== lane.id) continue;
    const side = sideSign(lane);
    const laneEdge = USE_BLACKHOLE_PIT_TUNNEL ? half + 0.22 : half * 0.72;
    const trigger = USE_BLACKHOLE_PIT_TUNNEL ? pitTunnelTrigger(track, body.x, body.z, body.s, body.y) : null;
    const crossed = USE_BLACKHOLE_PIT_TUNNEL
      ? trigger?.id === lane.id || (approach?.lane.id === lane.id && approach.sample.s > lane.approachLength - 5.5 && insidePitBranch(track, lane, body.x, body.z, body.s, body.y))
      : side > 0 ? proj.lateral > laneEdge : proj.lateral < -laneEdge;
    const steered = side > 0 ? input.left || body.steerVisual > 0.12 : input.right || body.steerVisual < -0.12;
    const nearGate = Math.abs(loopDelta(body.s, entryS, track.length)) <= GATE_ALONG + 6
      || (approach?.lane.id === lane.id && approach.sample.s > lane.approachLength * 0.55);
    if ((crossed || onPit) && (steered || onPit || USE_BLACKHOLE_PIT_TUNNEL) && nearGate) return lane;
  }
  return null;
}

export function kartCrossedGate(body: KartBody, track: TrackRuntime): boolean {
  const half = track.def.roadHalfWidth;
  const proj = projectNear(track, body.x, body.z, body.s, body.y);
  if (!USE_BLACKHOLE_PIT_TUNNEL && pitSurfaceY(track, body.x, body.z, body.s, body.y) !== null && Math.abs(proj.lateral) > half + 0.15) return true;
  for (const lane of track.pitLanes) {
    const approach = USE_BLACKHOLE_PIT_TUNNEL ? pitApproachHit(track, body.x, body.z, body.s, body.y) : null;
    if (pitTunnelTrigger(track, body.x, body.z, body.s, body.y)?.id === lane.id) return true;
    if (approach && approach.lane.id === lane.id && approach.sample.s > lane.approachLength - 5.5 && insidePitBranch(track, lane, body.x, body.z, body.s, body.y)) return true;
    if (Math.abs(loopDelta(body.s, lane.entryTrackT * track.length, track.length)) > GATE_ALONG) continue;
    const side = sideSign(lane);
    if (USE_BLACKHOLE_PIT_TUNNEL) continue;
    const edge = half + 0.15;
    if (side > 0 ? proj.lateral > edge : proj.lateral < -edge) return true;
  }
  return false;
}

function sampleLane(lane: PitLaneRoad, kind: "entry" | "exit", progress: number): PitRoadSample {
  const length = kind === "entry" ? lane.entryLength : lane.exitLength;
  const s = Math.max(0, Math.min(1, progress)) * length;
  return kind === "entry" ? lane.sampleEntry(s) : lane.sampleExit(s);
}

function placeOnSample(body: KartBody, sample: PitRoadSample, wobble: number): void {
  body.x = sample.x + sample.nx * wobble;
  body.y = sample.y;
  body.z = sample.z + sample.nz * wobble;
  body.yaw = Math.atan2(sample.tx, sample.tz);
  body.pitch = Math.atan2(sample.ty, 1);
}

export function beginPitExpress(body: KartBody, track: TrackRuntime, pitId: PitId, kind: "entry" | "exit", passThrough: boolean): number {
  const lane = track.pitLanes.find((item) => item.id === pitId);
  if (!lane) return 0;
  const length = kind === "entry" ? lane.entryLength : lane.exitLength;
  const stats = getCharacter(body.characterId);
  const baseSpeed = DRIVE_SPEED * stats.speed * track.def.speedMul;
  const express = expressSpeedFor(length, baseSpeed, Math.max(body.speed, 0));
  const reference = Math.max(body.speed, baseSpeed * Math.max(0.35, body.tireSpeedMultiplier), 1);
  body.activePitId = pitId;
  body.pitExpressKind = kind;
  body.pitProgress = 0;
  body.pitTransitTimer = 0;
  body.pitExpressSpeed = express;
  body.pitExpressLength = length;
  body.pitPassThrough = passThrough;
  body.pitExpressing = true;
  clearMeteorDebuffs(body);
  clearStormDebuffs(body);
  body.speed = express;
  body.mode = "NORMAL";
  body.driftTimer = 0;
  body.boostTimer = 0;
  body.steerHold = 0;
  body.steerMul = 1;
  body.steerVisual = 0;
  body.pitStopping = false;
  body.wantPit = null;
  body.committedPit = 0;
  body.pitPhase = "none";
  body.inPitLane = true;
  body.wrongWay = false;
  body.wrongWayTime = 0;
  body.airTime = 0;
  body.collisionPenaltyLocked = true;
  if (USE_BLACKHOLE_PIT_TUNNEL) {
    const anchor = kind === "entry" ? frameAt(track, lane.entryTrackT * track.length) : frameAt(track, lane.exitTrackT * track.length);
    body.x = kind === "entry" ? anchor.x : body.x;
    body.y = kind === "entry" ? anchor.y : body.y;
    body.z = kind === "entry" ? anchor.z : body.z;
    body.s = (kind === "entry" ? lane.entryTrackT : lane.exitTrackT) * track.length;
  } else {
    placeOnSample(body, sampleLane(lane, kind, 0), 0);
  }
  return Math.max(1, Math.round((express / reference - 1) * 100));
}

function clampWarpPose(body: KartBody, track: TrackRuntime, lane: PitLaneRoad, kind: "entry" | "exit", u: number): void {
  const entry = frameAt(track, lane.entryTrackT * track.length);
  const exit = frameAt(track, lane.exitTrackT * track.length);
  const hub = track.pitHub;
  const bay = hub?.bays.find((item) => item.id === lane.id);
  const bayWorld = bay && hub
    ? { x: hub.center.x + (bay.x - hub.center.x), y: bay.y, z: hub.center.z + (bay.z - hub.center.z) }
    : null;
  const from = kind === "entry" ? entry : { x: bayWorld?.x ?? exit.x, y: bayWorld?.y ?? exit.y, z: bayWorld?.z ?? exit.z, tx: exit.tx, tz: exit.tz };
  const to = kind === "entry" ? { x: bayWorld?.x ?? entry.x, y: bayWorld?.y ?? entry.y, z: bayWorld?.z ?? entry.z } : exit;
  const blend = Math.max(0, Math.min(1, u));
  body.x = from.x + (to.x - from.x) * blend;
  body.y = from.y + (to.y - from.y) * blend;
  body.z = from.z + (to.z - from.z) * blend;
  body.s = (kind === "entry" ? lane.entryTrackT : lane.exitTrackT) * track.length;
  body.yaw = Math.atan2(exit.tx, exit.tz);
  body.speed = Math.max(0, Math.min(body.speed, 80));
}

export function stepPitExpress(body: KartBody, track: TrackRuntime, dt: number): "running" | "arrived" | "merged" {
  const lane = track.pitLanes.find((item) => item.id === body.activePitId);
  if (!lane || !body.pitExpressKind) return "merged";
  if (USE_BLACKHOLE_PIT_TUNNEL) {
    const step = Math.min(Math.max(dt, 0), 0.05);
    body.pitTransitTimer += step;
    const total = body.pitExpressKind === "entry" ? PIT_BLACKHOLE_TOTAL_SEC : PIT_EXIT_WARP_SEC;
    body.pitProgress = Math.min(1, body.pitTransitTimer / total);
    if (body.pitTransitTimer >= PIT_EXPRESS_FAILSAFE_SEC) body.pitProgress = 1;
    clampWarpPose(body, track, lane, body.pitExpressKind, body.pitProgress);
    body.mode = "NORMAL";
    body.driftTimer = 0;
    body.boostTimer = 0;
    body.wallHit = false;
    body.kartHit = false;
    body.driftStarted = false;
    body.boostStarted = false;
    if (body.pitProgress < 1) return "running";
    if (body.pitExpressKind === "entry") {
      body.pitEntryTime = body.pitTransitTimer;
      snapToBay(body, track, lane.id);
      return "arrived";
    }
    body.pitExitTime = body.pitTransitTimer;
    mergePitExit(body, track, lane);
    return "merged";
  }
  const step = Math.min(Math.max(dt, 0), 0.05);
  body.pitTransitTimer += step;
  const length = Math.max(1, body.pitExpressLength);
  let speed = body.pitExpressSpeed;
  if (body.pitExpressKind === "entry" && body.pitProgress > 0.88) {
    const u = Math.min(1, (body.pitProgress - 0.88) / 0.12);
    speed = body.pitExpressSpeed * (1 - 0.42 * u);
    const remain = length * (1 - body.pitProgress);
    const budget = Math.max(0.04, PIT_EXPRESS_FAILSAFE_SEC - 0.03 - body.pitTransitTimer);
    speed = Math.max(speed, remain / budget);
  }
  body.speed = speed;
  body.pitProgress += (speed * step) / length;
  if (body.pitTransitTimer >= PIT_EXPRESS_FAILSAFE_SEC && body.pitProgress < 1) body.pitProgress = 1;
  if (body.pitProgress >= 1) body.pitProgress = 1;
  const sample = sampleLane(lane, body.pitExpressKind, body.pitProgress);
  const wobble = body.pitProgress > 0.02 && body.pitProgress < 0.98 ? Math.sin(body.pitTransitTimer * 18) * 0.06 : 0;
  placeOnSample(body, sample, wobble);
  body.mode = "NORMAL";
  body.driftTimer = 0;
  body.boostTimer = 0;
  body.wallHit = false;
  body.kartHit = false;
  body.driftStarted = false;
  body.boostStarted = false;
  if (body.pitProgress < 1) return "running";
  if (body.pitExpressKind === "entry") {
    body.pitEntryTime = body.pitTransitTimer;
    snapToBay(body, track, lane.id);
    return "arrived";
  }
  body.pitExitTime = body.pitTransitTimer;
  mergePitExit(body, track, lane);
  return "merged";
}

export function snapToBay(body: KartBody, track: TrackRuntime, pitId: PitId): void {
  const hub = track.pitHub;
  const bay = hub?.bays.find((item) => item.id === pitId);
  if (!hub || !bay) return;
  const localX = bay.x - hub.center.x;
  const localZ = bay.z - hub.center.z;
  body.x = hub.center.x + localX;
  body.y = bay.y;
  body.z = hub.center.z + localZ;
  body.yaw = Math.atan2(bay.forwardX, bay.forwardZ);
  body.pitch = 0;
  body.speed = 0;
  body.mode = "NORMAL";
  body.driftTimer = 0;
  body.boostTimer = 0;
  body.pitExpressing = false;
  body.inPitLane = true;
  const lane = track.pitLanes.find((item) => item.id === pitId);
  if (lane) body.s = lane.entryTrackT * track.length;
}

function checkpointBetween(entryS: number, exitS: number, gateS: number, length: number): boolean {
  const span = loopDelta(exitS, entryS, length);
  const ahead = loopDelta(gateS, entryS, length);
  return span > 0 && ahead > 0.001 && ahead <= span + 0.001;
}

function wrapTrackS(value: number, length: number): number {
  return ((value % length) + length) % length;
}

function resolveDesertExitS(track: TrackRuntime, entryS: number, rawExitS: number): number {
  let candidateS = wrapTrackS(
    entryS + Math.max(22, loopDelta(rawExitS, entryS, track.length)),
    track.length,
  );
  // Ensure the return point sits on a flat, straight main-road runway well clear of walls/dividers.
  for (let offset = 0; offset <= 48; offset += 4) {
    const testS = wrapTrackS(candidateS + offset, track.length);
    const cur = frameAt(track, testS);
    const ahead = frameAt(track, testS + 18);
    const behind = frameAt(track, testS - 10);
    const dotAhead = cur.tx * ahead.tx + cur.tz * ahead.tz;
    const dotBehind = cur.tx * behind.tx + cur.tz * behind.tz;
    if (Math.abs(cur.y) <= 0.45 && Math.abs(cur.ty) <= 0.04 && dotAhead >= 0.992 && dotBehind >= 0.992) {
      return testS;
    }
  }
  return candidateS;
}

export function mergePitExit(body: KartBody, track: TrackRuntime, lane: PitLaneRoad): void {
  const entryS = lane.entryTrackT * track.length;
  const rawExitS = lane.exitTrackT * track.length;
  const isDesert = track.def.id === "forest";
  const isIce = track.def.id === "ice";
  const exitS = isDesert ? resolveDesertExitS(track, entryS, rawExitS) : rawExitS;
  const frame = frameAt(track, exitS);
  const half = track.def.roadHalfWidth;
  body.s = exitS;
  const clearLat = isDesert || isIce ? 0 : (lane.entrySide === "right" ? 1.4 : -1.4);
  body.x = frame.x + frame.nx * clearLat;
  body.y = frame.y;
  body.z = frame.z + frame.nz * clearLat;
  if (isIce) {
    body.x = frame.x;
    body.z = frame.z;
    body.y = frame.y;
  } else if (!isDesert) {
    const proj = projectNear(track, body.x, body.z, exitS, body.y);
    if (Math.abs(proj.lateral) > half - body.radius) {
      const lateral = Math.max(-(half - body.radius), Math.min(half - body.radius, proj.lateral));
      body.x = proj.frame.x + proj.frame.nx * lateral;
      body.z = proj.frame.z + proj.frame.nz * lateral;
    }
  }
  const horizLen = Math.hypot(frame.tx, frame.tz) || 1;
  const fwdTx = frame.tx / horizLen;
  const fwdTz = frame.tz / horizLen;
  body.yaw = Math.atan2(fwdTx, fwdTz);
  body.pitch = Math.atan2(frame.ty, 1);
  body.s = exitS;
  body.lastValidS = exitS;
  body.iceVx = fwdTx;
  body.iceVz = fwdTz;
  body.iceSlideYaw = 0;
  body.wallReboundVx = 0;
  body.wallReboundVz = 0;
  body.wallKnockTimer = 0;
  body.wallBounceTimer = 0;
  body.steerVisual = 0;
  body.steerHold = 0;
  body.preStepX = body.x;
  body.preStepZ = body.z;
  body.unstuckHold = 0;
  body.unstuckOverlap = 0;
  body.unstuckMarkT = exitS / track.length;
  body.unstuckMarkX = body.x;
  body.unstuckMarkZ = body.z;
  body.speed = Math.max(body.speed, body.pitExpressSpeed * 0.72);
  body.wrongWay = false;
  body.wrongWayTime = 0;
  body.pitExpressing = false;
  body.pitExpressKind = null;
  body.pitProgress = 1;
  body.inPitLane = false;
  body.pitUsedThisLap = true;
  body.pitStopsThisLap = Math.max(body.pitStopsThisLap, 1);
  body.pitMergeBoostElapsed = 0.001;
  body.mode = "NORMAL";
  body.driftTimer = 0;
  body.boostTimer = 0;
  body.collisionPenaltyLocked = false;
  let guard = 0;
  while (guard < CHECKPOINT_FRACTIONS.length) {
    guard += 1;
    const gateS = CHECKPOINT_FRACTIONS[body.nextCheckpoint] * track.length;
    if (!checkpointBetween(entryS, exitS, gateS, track.length)) break;
    passNextCheckpoint(body);
  }
  body.travel += Math.max(0, loopDelta(exitS, entryS, track.length));
}
