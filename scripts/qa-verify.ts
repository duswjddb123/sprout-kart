import {
  COLLISION_TIRE_DAMAGE_COOLDOWN_SEC,
  SPEED,
  STAIR_BOOST_MULT,
  TRACKS,
  WALL_COLLISION_TIRE_DAMAGE,
} from "../src/config/constants.ts";
import { aiDriveInput, applyCollisionPenalty, createKartBody, placeKart, stepKart } from "../src/game/physics.ts";
import { rampAt, rampSurfaceY } from "../src/game/ramps.ts";
import { createTrackRuntime, frameAt, projectNear } from "../src/game/tracks/trackData.ts";
import { wallPenetration } from "../src/game/solidWalls.ts";

const track = createTrackRuntime(TRACKS[0]);
const dt = 1 / 60;

function lapHud(lapsCompleted: number, laps: number): string {
  return `${Math.min(laps, lapsCompleted + 1)}/${laps}`;
}

const lapBody = createKartBody("lap", "bear", true);
placeKart(lapBody, track, 8, 0);
lapBody.speed = SPEED.base * 0.94;
const lapMarks: string[] = [`start ${lapHud(lapBody.lapsCompleted, 3)}`];
let lastLap = 0;
let lapPens = 0;
for (let step = 0; step < 60 * 280; step += 1) {
  stepKart(lapBody, aiDriveInput(lapBody, track), track, dt);
  if (wallPenetration(track, lapBody.x, lapBody.z, lapBody.y, lapBody.radius) > 0.25) lapPens += 1;
  if (lapBody.lapsCompleted !== lastLap) {
    lastLap = lapBody.lapsCompleted;
    lapMarks.push(`lap${lastLap} hud=${lapHud(lapBody.lapsCompleted, 3)} ready=${lapBody.lapReady} cp=${lapBody.nextCheckpoint}`);
  }
  if (lapBody.lapsCompleted >= 3) break;
}

const wallBody = createKartBody("wall", "bear", true);
placeKart(wallBody, track, 80, 11.3);
wallBody.speed = SPEED.base;
wallBody.yaw = Math.atan2(frameAt(track, 80).nx, frameAt(track, 80).nz);
let wallHits = 0;
let minSpeed = wallBody.speed;
let tireAfter = wallBody.tireHealth;
let cooldownSeen = 0;
let penetrations = 0;
let stallFrames = 0;
for (let step = 0; step < 90; step += 1) {
  stepKart(wallBody, { left: false, right: false, brake: false }, track, dt);
  const pen = wallPenetration(track, wallBody.x, wallBody.z, wallBody.y, wallBody.radius);
  if (pen > 0.25) penetrations += 1;
  if (wallBody.wallHit) wallHits += 1;
  if (wallBody.speed < 8) stallFrames += 1;
  minSpeed = Math.min(minSpeed, wallBody.speed);
  if (wallBody.tireHealth < 100) tireAfter = wallBody.tireHealth;
  cooldownSeen = Math.max(cooldownSeen, wallBody.collisionTireCooldown);
}
const tireDrop = Number((100 - tireAfter).toFixed(1));

const bounceBody = createKartBody("bounce", "bear", true);
placeKart(bounceBody, track, 80, 11.6);
bounceBody.speed = 28;
bounceBody.yaw = Math.atan2(frameAt(track, 80).nx, frameAt(track, 80).nz);
const beforeYaw = bounceBody.yaw;
stepKart(bounceBody, { left: false, right: false, brake: false }, track, dt);
const bouncePen = wallPenetration(track, bounceBody.x, bounceBody.z, bounceBody.y, bounceBody.radius);
let yawDelta = Math.abs(bounceBody.yaw - beforeYaw);
if (yawDelta > Math.PI) yawDelta = Math.PI * 2 - yawDelta;

let closedHoles = 0;
for (let i = 0; i < track.samples.length; i += 2) {
  const bound = track.boundaries[i];
  const frame = track.samples[i];
  for (const side of [1, -1] as const) {
    const closed = side > 0 ? bound.hasLeftWall : bound.hasRightWall;
    if (!closed) continue;
    const wx = frame.x + frame.nx * side * (track.def.roadHalfWidth + 0.55);
    const wz = frame.z + frame.nz * side * (track.def.roadHalfWidth + 0.55);
    const projected = projectNear(track, wx, wz, frame.s, frame.y);
    if (Math.abs(projected.lateral) <= track.def.roadHalfWidth + 0.15) continue;
    if (wallPenetration(track, wx, wz, frame.y, 0.2) < 0.02) closedHoles += 1;
  }
}

let outward = 0;
for (const seg of track.solidWalls.segments) {
  if (seg.source !== "main") continue;
  const mx = (seg.x1 + seg.x2) * 0.5;
  const mz = (seg.z1 + seg.z2) * 0.5;
  const proj = frameAt(track, 0);
  void proj;
  const near = track.samples.reduce((best, frame) => {
    const d = Math.hypot(frame.x - mx, frame.z - mz);
    return d < best.d ? { d, frame } : best;
  }, { d: Infinity, frame: track.samples[0] });
  const toward = (near.frame.x - mx) * seg.nx + (near.frame.z - mz) * seg.nz;
  if (toward < 0) outward += 1;
}

const startStairs = track.deletedStairs.length;
const remainStairs = 28 - startStairs;
const ramp = track.ramps[0];
let rampOk = false;
let rampBoost = 0;
let rampMaxY = 0;
let rampHit = 0;
if (ramp) {
  const rampBody = createKartBody("ramp", "bear", true);
  placeKart(rampBody, track, ramp.s - 4, 0);
  rampBody.speed = SPEED.base;
  for (let step = 0; step < 50; step += 1) {
    stepKart(rampBody, { left: false, right: false, brake: false }, track, dt);
    const y = rampSurfaceY(track, rampBody.x, rampBody.z);
    if (y !== null) rampMaxY = Math.max(rampMaxY, rampBody.y);
    if (rampBody.stairBoostTimer > 0) rampBoost = Math.max(rampBoost, rampBody.stairBoostTimer);
    if (rampBody.wallHit) rampHit += 1;
  }
  rampOk = rampMaxY > ramp.y + 0.6 && rampBoost > 0.4 && rampHit === 0 && rampAt(track, ramp.x, ramp.z) !== null;
}

const penalty = createKartBody("pen", "bear", true);
applyCollisionPenalty(penalty, "wall");
const wallPenalty = 100 - penalty.tireHealth;
applyCollisionPenalty(penalty, "wall");
const secondHitBlocked = penalty.tireHealth === 100 - WALL_COLLISION_TIRE_DAMAGE;

console.log(JSON.stringify({
  lapsCompleted: lapBody.lapsCompleted,
  lapMarks,
  finish: lapBody.lapsCompleted >= 3,
  lapPens,
  wallHits,
  minSpeed: Number(minSpeed.toFixed(2)),
  stallFrames,
  tireDrop,
  cooldownSeen: Number(cooldownSeen.toFixed(2)),
  expectedCooldown: COLLISION_TIRE_DAMAGE_COOLDOWN_SEC,
  penetrations,
  bouncePen: Number(bouncePen.toFixed(3)),
  bounceYawDelta: Number(yawDelta.toFixed(3)),
  bounceSpeed: Number(bounceBody.speed.toFixed(2)),
  bounceLat: Number(projectNear(track, bounceBody.x, bounceBody.z, 80, bounceBody.y).lateral.toFixed(2)),
  closedHoles,
  outward,
  seamGaps: track.solidWalls.seamGaps,
  deletedStairs: track.deletedStairs.map((stair) => ({ i: stair.index, x: Number(stair.x.toFixed(1)), z: Number(stair.z.toFixed(1)), t: Number(stair.t.toFixed(3)) })),
  remainStairs,
  rampCount: track.ramps.length,
  rampOk,
  rampMaxY: Number(rampMaxY.toFixed(2)),
  rampBoost: Number(rampBoost.toFixed(2)),
  stairBoostMult: STAIR_BOOST_MULT,
  wallPenalty,
  secondHitBlocked,
  pits: track.pitHub?.bays.map((bay) => bay.id) ?? [],
}, null, 2));
