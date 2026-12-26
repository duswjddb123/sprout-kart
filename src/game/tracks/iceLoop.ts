import * as THREE from "three";
import { DRIVE_SPEED, ROAD_SURFACE_LIFT } from "../../config/constants";
import { positiveMod } from "../math";
import type { DriveInput, KartBody } from "../physics";
import type { Frame, TrackRuntime } from "./trackData";

export const ICE_LOOP_RADIUS = 30;
export const ICE_LOOP_HELICAL = 17.5;
export const ICE_LOOP_APPROACH = 28;
export const ICE_LOOP_EXIT = 30;
export const ICE_LOOP_LEAD = 78;
export const ICE_LOOP_REJOIN = 26;
export const ICE_LOOP_MIN_SPEED = Math.max(16, DRIVE_SPEED * 0.58);

export interface IceLoopSpec {
  s0: number;
  s1: number;
  railS0: number;
  railS1: number;
  entryX: number;
  entryY: number;
  entryZ: number;
  tx: number;
  tz: number;
  bx: number;
  bz: number;
  radius: number;
  helical: number;
  approach: number;
  exit: number;
}

export interface LoopFrame {
  s: number;
  t: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  bx: number;
  by: number;
  bz: number;
  nx: number;
  ny: number;
  nz: number;
}

interface PathPoint {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
}

function hypot3(x: number, y: number, z: number): number {
  return Math.hypot(x, y, z);
}

function norm3(x: number, y: number, z: number): PathPoint {
  const len = hypot3(x, y, z) || 1;
  return { x: x / len, y: y / len, z: z / len, tx: x / len, ty: y / len, tz: z / len };
}

function smooth01(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export function iceLoopOf(track: TrackRuntime): IceLoopSpec | null {
  return track.iceLoop;
}

export function inIceLoopRail(track: TrackRuntime, s: number): boolean {
  const loop = track.iceLoop;
  if (!loop) return false;
  const wrapped = positiveMod(s, track.length);
  const span = positiveMod(loop.railS1 - loop.railS0, track.length);
  const dist = positiveMod(wrapped - loop.railS0, track.length);
  return dist <= span + 0.08;
}

export function iceLoopRailSpan(track: TrackRuntime): number {
  const loop = track.iceLoop;
  if (!loop) return 0;
  return positiveMod(loop.railS1 - loop.railS0, track.length) || 1;
}

function loopPoint(loop: IceLoopSpec, dist: number): PathPoint {
  const approach = loop.approach;
  const radius = loop.radius;
  const circle = Math.PI * 2 * radius;
  const exit = loop.exit;
  const total = approach + circle + exit;
  const d = Math.max(0, Math.min(total, dist));
  const tx0 = loop.tx;
  const tz0 = loop.tz;
  if (d <= approach) {
    const ease = smooth01(d / Math.max(approach, 1e-4));
    const climb = ease * 0.85;
    const pitch = ease * 0.16;
    return {
      x: loop.entryX + tx0 * (d - approach),
      y: loop.entryY + climb,
      z: loop.entryZ + tz0 * (d - approach),
      tx: tx0,
      ty: pitch,
      tz: tz0,
    };
  }
  if (d <= approach + circle) {
    const theta = ((d - approach) / circle) * Math.PI * 2;
    const side = loop.helical * (theta / (Math.PI * 2));
    const st = Math.sin(theta);
    const ct = Math.cos(theta);
    const helix = loop.helical / circle;
    const tx = tx0 * ct + loop.bx * helix;
    const ty = st;
    const tz = tz0 * ct + loop.bz * helix;
    const tangent = norm3(tx, ty, tz);
    return {
      x: loop.entryX + tx0 * radius * st + loop.bx * side,
      y: loop.entryY + 0.85 + radius * (1 - ct),
      z: loop.entryZ + tz0 * radius * st + loop.bz * side,
      tx: tangent.x,
      ty: tangent.y,
      tz: tangent.z,
    };
  }
  const after = d - approach - circle;
  const ease = smooth01(after / Math.max(exit, 1e-4));
  const side = loop.helical * (1 - ease);
  const drop = (1 - ease) * 0.85;
  return {
    x: loop.entryX + tx0 * after + loop.bx * side,
    y: loop.entryY + drop,
    z: loop.entryZ + tz0 * after + loop.bz * side,
    tx: tx0,
    ty: -0.12 * (1 - ease),
    tz: tz0,
  };
}

function loopUp(loop: IceLoopSpec, dist: number): { x: number; y: number; z: number } {
  const approach = loop.approach;
  const radius = loop.radius;
  const circle = Math.PI * 2 * radius;
  const d = Math.max(0, Math.min(approach + circle + loop.exit, dist));
  if (d <= approach) {
    const ease = smooth01(d / Math.max(approach, 1e-4));
    return { x: -loop.tx * ease * 0.16, y: 1, z: -loop.tz * ease * 0.16 };
  }
  if (d <= approach + circle) {
    const theta = ((d - approach) / circle) * Math.PI * 2;
    return { x: -loop.tx * Math.sin(theta), y: Math.cos(theta), z: -loop.tz * Math.sin(theta) };
  }
  const after = d - approach - circle;
  const ease = smooth01(after / Math.max(loop.exit, 1e-4));
  return { x: loop.tx * (1 - ease) * 0.12, y: 1, z: loop.tz * (1 - ease) * 0.12 };
}

export function iceLoopFrameAt(track: TrackRuntime, s: number): LoopFrame | null {
  const loop = track.iceLoop;
  if (!loop || !inIceLoopRail(track, s)) return null;
  const wrapped = positiveMod(s, track.length);
  const span = iceLoopRailSpan(track);
  const dist = positiveMod(wrapped - loop.railS0, track.length);
  const point = loopPoint(loop, dist);
  const tangent = norm3(point.tx, point.ty, point.tz);
  const rawUp = loopUp(loop, dist);
  const up = norm3(rawUp.x, rawUp.y, rawUp.z);
  let bx = tangent.y * up.z - tangent.z * up.y;
  let by = tangent.z * up.x - tangent.x * up.z;
  let bz = tangent.x * up.y - tangent.y * up.x;
  const side = bx * loop.bx + bz * loop.bz >= 0 ? 1 : -1;
  bx *= side;
  by *= side;
  bz *= side;
  const binormal = norm3(bx, by, bz);
  const nx = binormal.y * tangent.z - binormal.z * tangent.y;
  const ny = binormal.z * tangent.x - binormal.x * tangent.z;
  const nz = binormal.x * tangent.y - binormal.y * tangent.x;
  const normal = norm3(nx, ny, nz);
  const flip = normal.x * up.x + normal.y * up.y + normal.z * up.z >= 0 ? 1 : -1;
  return {
    s: wrapped,
    t: span > 0 ? dist / span : 0,
    x: point.x,
    y: point.y,
    z: point.z,
    tx: tangent.x,
    ty: tangent.y,
    tz: tangent.z,
    bx: binormal.x,
    by: binormal.y,
    bz: binormal.z,
    nx: normal.x * flip,
    ny: normal.y * flip,
    nz: normal.z * flip,
  };
}

export function iceLoopWorldPoint(
  track: TrackRuntime,
  s: number,
  lateral: number,
  lift = 0,
): { x: number; y: number; z: number; frame: LoopFrame } | null {
  const frame = iceLoopFrameAt(track, s);
  if (!frame) return null;
  return {
    x: frame.x + frame.bx * lateral + frame.nx * lift,
    y: frame.y + frame.by * lateral + frame.ny * lift,
    z: frame.z + frame.bz * lateral + frame.nz * lift,
    frame,
  };
}

export function frameFromIceLoop(loop: LoopFrame): Frame {
  const horiz = Math.hypot(loop.tx, loop.tz);
  const headingX = horiz > 0.08 ? loop.tx / horiz : Math.sign(loop.tx || 1) * (Math.abs(loop.tx) >= Math.abs(loop.tz) ? 1 : 0);
  const headingZ = horiz > 0.08 ? loop.tz / horiz : Math.sign(loop.tz || 1) * (Math.abs(loop.tz) > Math.abs(loop.tx) ? 1 : 0);
  const hx = horiz > 0.08 ? headingX : loop.tx >= 0 ? 1 : -1;
  const hz = horiz > 0.08 ? headingZ : 0;
  const latLen = Math.hypot(loop.bx, loop.bz) || 1;
  return {
    s: loop.s,
    x: loop.x,
    y: loop.y,
    z: loop.z,
    tx: horiz > 0.08 ? loop.tx / horiz : hx,
    ty: loop.ty / Math.max(horiz, 0.18),
    tz: horiz > 0.08 ? loop.tz / horiz : hz,
    nx: loop.bx / latLen,
    nz: loop.bz / latLen,
  };
}

function frameFromPoint(s: number, point: PathPoint, bx: number, bz: number): Frame {
  const horiz = Math.hypot(point.tx, point.tz);
  const tx = horiz > 0.08 ? point.tx / horiz : bx * 0 + (point.tx >= 0 ? 1 : -1);
  const tz = horiz > 0.08 ? point.tz / horiz : 0;
  return {
    s,
    x: point.x,
    y: point.y,
    z: point.z,
    tx,
    ty: point.ty / Math.max(horiz, 0.18),
    tz,
    nx: bz === 0 && bx === 0 ? tz : bx,
    nz: bz === 0 && bx === 0 ? -tx : bz,
  };
}

function findStartStraight(samples: Frame[]): { i0: number; i1: number } | null {
  const origin = samples[0];
  let i0 = -1;
  let i1 = -1;
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    const aligned = sample.tx > 0.94 && Math.abs(sample.z - origin.z) < 7.5 && Math.abs(sample.y - origin.y) < 1.6;
    if (!aligned) {
      if (i0 >= 0) break;
      continue;
    }
    if (i0 < 0) i0 = i;
    i1 = i;
  }
  if (i0 < 0 || i1 <= i0) return null;
  const traveled = Math.hypot(samples[i1].x - samples[i0].x, samples[i1].z - samples[i0].z);
  return traveled > 150 ? { i0, i1 } : null;
}

function resamplePath(path: Frame[], count: number): { samples: Frame[]; length: number } {
  let length = 0;
  const dist = [0];
  for (let i = 1; i < path.length; i += 1) {
    length += hypot3(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, path[i].z - path[i - 1].z);
    dist.push(length);
  }
  length += hypot3(path[0].x - path[path.length - 1].x, path[0].y - path[path.length - 1].y, path[0].z - path[path.length - 1].z);
  const samples: Frame[] = [];
  for (let i = 0; i < count; i += 1) {
    const s = (i / count) * length;
    let index = 0;
    while (index < dist.length - 1 && dist[index + 1] < s) index += 1;
    const a = path[index];
    const b = path[(index + 1) % path.length];
    const span = (index + 1 < dist.length ? dist[index + 1] : length) - dist[index] || 1;
    const t = Math.max(0, Math.min(1, (s - dist[index]) / span));
    const point = {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
      tx: a.tx + (b.tx - a.tx) * t,
      ty: a.ty + (b.ty - a.ty) * t,
      tz: a.tz + (b.tz - a.tz) * t,
    };
    samples.push(frameFromPoint(s, point, a.nx, a.nz));
  }
  return { samples, length };
}

export function installIceLoop(samples: Frame[], sampleCount: number): { samples: Frame[]; length: number; loop: IceLoopSpec } | null {
  const span = findStartStraight(samples);
  if (!span) return null;
  const start = samples[0];
  const heading = norm3(1, 0, 0);
  const bx = 0;
  const bz = -1;
  let leadIndex = 0;
  let leadTravel = 0;
  while (leadTravel < ICE_LOOP_LEAD && leadIndex < samples.length - 1) {
    const next = samples[leadIndex + 1];
    leadTravel += hypot3(next.x - samples[leadIndex].x, next.y - samples[leadIndex].y, next.z - samples[leadIndex].z);
    leadIndex += 1;
  }
  if (leadIndex <= span.i0) leadIndex = Math.min(samples.length - 2, span.i0 + 8);
  const lead = samples[leadIndex];
  const loop: IceLoopSpec = {
    s0: 0,
    s1: 0,
    railS0: 0,
    railS1: 0,
    entryX: lead.x + heading.x * ICE_LOOP_APPROACH,
    entryY: start.y,
    entryZ: start.z + heading.z * ICE_LOOP_APPROACH,
    tx: heading.x,
    tz: heading.z,
    bx,
    bz,
    radius: ICE_LOOP_RADIUS,
    helical: ICE_LOOP_HELICAL,
    approach: ICE_LOOP_APPROACH,
    exit: ICE_LOOP_EXIT,
  };
  const railLen = loop.approach + Math.PI * 2 * loop.radius + loop.exit;
  const path: Frame[] = [];
  let i = 0;
  while (i !== leadIndex) {
    path.push({ ...samples[i] });
    i = (i + 1) % samples.length;
  }
  path.push({ ...lead, y: start.y, z: start.z, tx: 1, ty: 0, tz: 0, nx: 0, nz: -1 });
  const railSteps = 168;
  for (let k = 1; k <= railSteps; k += 1) {
    const point = loopPoint(loop, (k / railSteps) * railLen);
    path.push(frameFromPoint(0, point, bx, bz));
  }
  const exitPoint = loopPoint(loop, railLen);
  const rejoinTargetX = Math.max(exitPoint.x, lead.x) + ICE_LOOP_REJOIN;
  let resume = span.i1;
  for (let n = leadIndex; n <= span.i1; n += 1) {
    if (samples[n].x >= rejoinTargetX && Math.abs(samples[n].z - start.z) < 8) {
      resume = n;
      break;
    }
  }
  const resumeSample = {
    ...samples[resume],
    z: start.z,
    y: start.y,
  };
  const rejoinSteps = 16;
  for (let k = 1; k <= rejoinSteps; k += 1) {
    const t = smooth01(k / rejoinSteps);
    path.push(frameFromPoint(0, {
      x: exitPoint.x + (resumeSample.x - exitPoint.x) * t,
      y: exitPoint.y + (resumeSample.y - exitPoint.y) * t,
      z: exitPoint.z + (resumeSample.z - exitPoint.z) * t,
      tx: heading.x,
      ty: 0,
      tz: heading.z,
    }, bx, bz));
  }
  i = (resume + 1) % samples.length;
  while (i !== 0) {
    path.push({ ...samples[i] });
    i = (i + 1) % samples.length;
  }
  const rebuilt = resamplePath(path, sampleCount);
  let railS0 = 0;
  let railS1 = 0;
  let best0 = Infinity;
  let best1 = Infinity;
  const railStart = loopPoint(loop, 0);
  const railEnd = loopPoint(loop, railLen);
  for (const sample of rebuilt.samples) {
    const d0 = hypot3(sample.x - railStart.x, sample.y - railStart.y, sample.z - railStart.z);
    const d1 = hypot3(sample.x - railEnd.x, sample.y - railEnd.y, sample.z - railEnd.z);
    if (d0 < best0) {
      best0 = d0;
      railS0 = sample.s;
    }
    if (d1 < best1) {
      best1 = d1;
      railS1 = sample.s;
    }
  }
  loop.railS0 = railS0;
  loop.railS1 = railS1;
  loop.s0 = positiveMod(railS0 + loop.approach, rebuilt.length);
  loop.s1 = positiveMod(loop.s0 + Math.PI * 2 * loop.radius, rebuilt.length);
  return { samples: rebuilt.samples, length: rebuilt.length, loop };
}

function frameAtSafe(track: TrackRuntime, s: number): { x: number; z: number; nx: number; nz: number } {
  const loop = iceLoopFrameAt(track, s);
  if (loop) {
    const latLen = Math.hypot(loop.bx, loop.bz) || 1;
    return { x: loop.x, z: loop.z, nx: loop.bx / latLen, nz: loop.bz / latLen };
  }
  const sample = track.samples[Math.round((positiveMod(s, track.length) / track.length) * track.samples.length) % track.samples.length];
  return { x: sample.x, z: sample.z, nx: sample.nx, nz: sample.nz };
}

function steerOf(input: DriveInput): number {
  if (typeof input.steer === "number" && Number.isFinite(input.steer)) return Math.max(-1, Math.min(1, input.steer));
  return (input.left ? 1 : 0) + (input.right ? -1 : 0);
}

export function applyIceLoopRail(body: KartBody, input: DriveInput, track: TrackRuntime, dt: number): boolean {
  if (!track.iceLoop) return false;
  const lookAhead = positiveMod(body.s + Math.max(3.2, body.speed * dt + 1.4), track.length);
  const entering = !inIceLoopRail(track, body.s) && inIceLoopRail(track, lookAhead);
  if (!body.loopLocked && !inIceLoopRail(track, body.s) && !entering) return false;
  if (entering) {
    const entry = frameAtSafe(track, track.iceLoop.railS0);
    body.loopLat = (body.x - entry.x) * entry.nx + (body.z - entry.z) * entry.nz;
    body.s = track.iceLoop.railS0;
  }
  if (!inIceLoopRail(track, body.s) && body.loopLocked) {
    body.loopLocked = false;
    body.loopLat = 0;
    return false;
  }
  if (!inIceLoopRail(track, body.s)) return false;
  const half = Math.max(1.2, track.def.roadHalfWidth - body.radius - 0.45);
  const steer = steerOf(input);
  body.steerVisual = steer;
  const latRate = body.mode === "DRIFTING" ? 12.4 : 8.6;
  body.loopLat += steer * latRate * dt;
  body.loopLat = Math.max(-half, Math.min(half, body.loopLat));
  if (Math.abs(steer) < 0.05) body.loopLat *= Math.exp(-3.8 * dt);
  const floor = ICE_LOOP_MIN_SPEED;
  if (body.speed < floor) body.speed += (floor - body.speed) * (1 - Math.exp(-8 * dt));
  if (body.speed < floor) body.speed = floor;
  if (input.brake) body.speed = Math.max(floor, Math.min(body.speed, floor + 5));
  const prevS = body.s;
  body.s = positiveMod(body.s + body.speed * dt, track.length);
  const placed = iceLoopWorldPoint(track, inIceLoopRail(track, body.s) ? body.s : track.iceLoop.railS1, body.loopLat, 0);
  if (!placed) {
    body.loopLocked = false;
    return false;
  }
  body.loopLocked = inIceLoopRail(track, body.s);
  body.x = placed.x;
  body.y = placed.y;
  body.z = placed.z;
  body.yaw = Math.atan2(placed.frame.tx, placed.frame.tz);
  body.pitch = Math.atan2(placed.frame.ty, Math.hypot(placed.frame.tx, placed.frame.tz) || 1e-4);
  body.loopUpX = placed.frame.nx;
  body.loopUpY = placed.frame.ny;
  body.loopUpZ = placed.frame.nz;
  body.loopTx = placed.frame.tx;
  body.loopTy = placed.frame.ty;
  body.loopTz = placed.frame.tz;
  body.flying = false;
  body.airTime = 0;
  body.lastValidS = body.s;
  void prevS;
  if (!body.loopLocked) {
    body.loopLat = 0;
    body.loopUpX = 0;
    body.loopUpY = 1;
    body.loopUpZ = 0;
    body.loopTx = Math.sin(body.yaw);
    body.loopTy = 0;
    body.loopTz = Math.cos(body.yaw);
  }
  return true;
}

export function syncKartToIceLoop(body: KartBody, track: TrackRuntime): boolean {
  const s = nearestIceLoopS(track, body.x, body.y, body.z);
  if (s === null) {
    body.loopLocked = false;
    return false;
  }
  const frame = iceLoopFrameAt(track, s);
  if (!frame) {
    body.loopLocked = false;
    return false;
  }
  body.s = s;
  body.loopLocked = true;
  body.loopUpX = frame.nx;
  body.loopUpY = frame.ny;
  body.loopUpZ = frame.nz;
  body.loopTx = frame.tx;
  body.loopTy = frame.ty;
  body.loopTz = frame.tz;
  body.pitch = Math.atan2(frame.ty, Math.hypot(frame.tx, frame.tz) || 1e-4);
  return true;
}

export function nearestIceLoopS(track: TrackRuntime, x: number, y: number, z: number): number | null {
  const loop = track.iceLoop;
  if (!loop) return null;
  let bestS = loop.railS0;
  let bestD = Infinity;
  const span = iceLoopRailSpan(track);
  const steps = 64;
  for (let i = 0; i <= steps; i += 1) {
    const s = positiveMod(loop.railS0 + (span * i) / steps, track.length);
    const frame = iceLoopFrameAt(track, s);
    if (!frame) continue;
    const d = (frame.x - x) ** 2 + (frame.y - y) ** 2 + (frame.z - z) ** 2;
    if (d < bestD) {
      bestD = d;
      bestS = s;
    }
  }
  return bestD < 42 * 42 ? bestS : null;
}

function pushRibbon(
  frames: LoopFrame[],
  left: number,
  right: number,
  lift: number,
  color: THREE.Color,
  stripe: boolean,
): THREE.Mesh {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const red = new THREE.Color(0xe23b3b);
  const white = new THREE.Color(0xf7f4ee);
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    positions.push(
      frame.x + frame.bx * left + frame.nx * lift,
      frame.y + frame.by * left + frame.ny * lift,
      frame.z + frame.bz * left + frame.nz * lift,
      frame.x + frame.bx * right + frame.nx * lift,
      frame.y + frame.by * right + frame.ny * lift,
      frame.z + frame.bz * right + frame.nz * lift,
    );
    const tone = stripe ? (Math.floor(i / 2) % 2 === 0 ? red : white) : color;
    colors.push(tone.r, tone.g, tone.b, tone.r, tone.g, tone.b);
    if (i < frames.length - 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide }),
  );
  mesh.receiveShadow = true;
  mesh.userData.driveSurface = true;
  return mesh;
}

function railLine(frames: LoopFrame[], side: number, half: number): THREE.Mesh {
  const points = frames.map((frame) => new THREE.Vector3(
    frame.x + frame.bx * side * (half + 0.22) + frame.nx * 0.46,
    frame.y + frame.by * side * (half + 0.22) + frame.ny * 0.46,
    frame.z + frame.bz * side * (half + 0.22) + frame.nz * 0.46,
  ));
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
  return new THREE.Mesh(
    new THREE.TubeGeometry(curve, Math.max(32, frames.length), 0.065, 6, false),
    new THREE.MeshStandardMaterial({ color: 0xd5e4ee, roughness: 0.26, metalness: 0.64 }),
  );
}

function platform(frame: LoopFrame, half: number, back: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(half * 2 + 4.4, 0.48, 18),
    new THREE.MeshStandardMaterial({ color: 0xd9e8f1, roughness: 0.62, metalness: 0.08 }),
  );
  const yaw = Math.atan2(frame.tx, frame.tz);
  mesh.position.set(
    frame.x - frame.tx * back,
    frame.y - 0.32,
    frame.z - frame.tz * back,
  );
  mesh.rotation.y = yaw;
  return mesh;
}

export function buildIceLoopView(track: TrackRuntime): THREE.Group | null {
  const loop = track.iceLoop;
  if (!loop) return null;
  const frames: LoopFrame[] = [];
  const span = iceLoopRailSpan(track);
  const steps = 160;
  for (let i = 0; i <= steps; i += 1) {
    const frame = iceLoopFrameAt(track, positiveMod(loop.railS0 + (span * i) / steps, track.length));
    if (frame) frames.push(frame);
  }
  if (frames.length < 8) return null;
  const root = new THREE.Group();
  root.userData.iceLoop = true;
  const half = track.def.roadHalfWidth;
  const asphalt = new THREE.Color(0x4a4f57);
  root.add(pushRibbon(frames, half, -half, ROAD_SURFACE_LIFT, asphalt, false));
  root.add(pushRibbon(frames, half + 0.08, half - 0.72, ROAD_SURFACE_LIFT + 0.05, asphalt, true));
  root.add(pushRibbon(frames, -(half - 0.72), -(half + 0.08), ROAD_SURFACE_LIFT + 0.05, asphalt, true));
  root.add(railLine(frames, 1, half));
  root.add(railLine(frames, -1, half));
  const entry = frames[0];
  const exit = frames[frames.length - 1];
  root.add(platform(entry, half, 7));
  root.add(platform(exit, half, -7));
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(loop.radius + 1.2, loop.radius + 3.4, 1.1, 28, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xc5d8e6, roughness: 0.7, metalness: 0.06, side: THREE.DoubleSide }),
  );
  skirt.position.set(
    loop.entryX + loop.tx * 0 + loop.bx * loop.helical * 0.5,
    loop.entryY - 0.2,
    loop.entryZ + loop.tz * 0 + loop.bz * loop.helical * 0.5,
  );
  skirt.rotation.z = Math.PI / 2;
  skirt.rotation.y = Math.atan2(loop.tx, loop.tz);
  skirt.scale.set(1, 0.18, 1);
  root.add(skirt);
  return root;
}
