import * as THREE from "three";
import { HUD_KMH_PER_MPS, ROAD_SURFACE_LIFT } from "../../config/constants";
import { positiveMod } from "../math";
import type { DriveInput, KartBody } from "../physics";
import type { Frame, TrackRuntime } from "./trackData";

export const ICE_LOOP_RADIUS = 30;
export const ICE_LOOP_HELICAL = 23.5;
export const ICE_LOOP_APPROACH = 28;
export const ICE_LOOP_EXIT = 30;
export const ICE_LOOP_LEAD = 78;
export const ICE_LOOP_REJOIN = 26;
export const ICE_LOOP_MIN_KMH = 202;
export const ICE_LOOP_MIN_SPEED = ICE_LOOP_MIN_KMH / HUD_KMH_PER_MPS;
export const ICE_LOOP_EXIT_BLEND_SEC = 0.6;
export const ICE_LOOP_WHEEL_RADIUS = 0.32;
export const ICE_LOOP_KART_LIFT = 0.5;
export const ICE_LOOP_SURFACE_LIFT = ROAD_SURFACE_LIFT;
export const ICE_LOOP_SEAM_PAD = 1.4;
const ICE_LOOP_FRAME_STEPS = 240;
const frameCache = new WeakMap<IceLoopSpec, LoopFrame[]>();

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

export function nearIceLoopRail(track: TrackRuntime, s: number, pad = ICE_LOOP_SEAM_PAD): boolean {
  const loop = track.iceLoop;
  if (!loop) return false;
  if (inIceLoopRail(track, s)) return true;
  const wrapped = positiveMod(s, track.length);
  const before = positiveMod(loop.railS0 - wrapped, track.length);
  const after = positiveMod(wrapped - loop.railS1, track.length);
  return before <= pad || after <= pad;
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
    return {
      x: loop.entryX + tx0 * (d - approach),
      y: loop.entryY,
      z: loop.entryZ + tz0 * (d - approach),
      tx: tx0,
      ty: 0,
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
      y: loop.entryY + radius * (1 - ct),
      z: loop.entryZ + tz0 * radius * st + loop.bz * side,
      tx: tangent.x,
      ty: tangent.y,
      tz: tangent.z,
    };
  }
  const after = d - approach - circle;
  const u = Math.max(0, Math.min(1, after / Math.max(exit, 1e-4)));
  const ease = smooth01(u);
  const easeDeriv = (6 * u * (1 - u)) / Math.max(exit, 1e-4);
  const side = loop.helical * (1 - ease);
  const tangent = norm3(tx0 - loop.bx * loop.helical * easeDeriv, 0, tz0 - loop.bz * loop.helical * easeDeriv);
  return {
    x: loop.entryX + tx0 * after + loop.bx * side,
    y: loop.entryY,
    z: loop.entryZ + tz0 * after + loop.bz * side,
    tx: tangent.x,
    ty: 0,
    tz: tangent.z,
  };
}

function loopUp(loop: IceLoopSpec, dist: number): { x: number; y: number; z: number } {
  const approach = loop.approach;
  const radius = loop.radius;
  const circle = Math.PI * 2 * radius;
  const d = Math.max(0, Math.min(approach + circle + loop.exit, dist));
  if (d <= approach) return { x: 0, y: 1, z: 0 };
  if (d <= approach + circle) {
    const theta = ((d - approach) / circle) * Math.PI * 2;
    return { x: -loop.tx * Math.sin(theta), y: Math.cos(theta), z: -loop.tz * Math.sin(theta) };
  }
  return { x: 0, y: 1, z: 0 };
}

function inwardUp(loop: IceLoopSpec, dist: number, tangent: PathPoint): { x: number; y: number; z: number } {
  const rawUp = loopUp(loop, dist);
  let ux = rawUp.x;
  let uy = rawUp.y;
  let uz = rawUp.z;
  const along = ux * tangent.x + uy * tangent.y + uz * tangent.z;
  ux -= tangent.x * along;
  uy -= tangent.y * along;
  uz -= tangent.z * along;
  const up = norm3(ux, uy, uz);
  if (up.x * rawUp.x + up.y * rawUp.y + up.z * rawUp.z < 0) {
    return { x: -up.x, y: -up.y, z: -up.z };
  }
  return { x: up.x, y: up.y, z: up.z };
}

function rawLoopFrame(loop: IceLoopSpec, dist: number, s: number, t: number): LoopFrame {
  const point = loopPoint(loop, dist);
  const tangent = norm3(point.tx, point.ty, point.tz);
  const up = inwardUp(loop, dist, tangent);
  // Track-compatible lateral stays continuous; player-right is normalize(cross(forward, up)).
  let bx = up.y * tangent.z - up.z * tangent.y;
  let by = up.z * tangent.x - up.x * tangent.z;
  let bz = up.x * tangent.y - up.y * tangent.x;
  if (Math.hypot(bx, by, bz) < 1e-4) {
    bx = loop.bx;
    by = 0;
    bz = loop.bz;
  }
  const lateral = norm3(bx, by, bz);
  return {
    s,
    t,
    x: point.x,
    y: point.y,
    z: point.z,
    tx: tangent.x,
    ty: tangent.y,
    tz: tangent.z,
    bx: lateral.x,
    by: lateral.y,
    bz: lateral.z,
    nx: up.x,
    ny: up.y,
    nz: up.z,
  };
}

function alignLateral(frame: LoopFrame, hintX: number, hintY: number, hintZ: number): void {
  let bx = frame.ny * frame.tz - frame.nz * frame.ty;
  let by = frame.nz * frame.tx - frame.nx * frame.tz;
  let bz = frame.nx * frame.ty - frame.ny * frame.tx;
  if (Math.hypot(bx, by, bz) < 1e-4) {
    bx = hintX;
    by = hintY;
    bz = hintZ;
  }
  if (bx * hintX + by * hintY + bz * hintZ < 0) {
    bx *= -1;
    by *= -1;
    bz *= -1;
  }
  const lateral = norm3(bx, by, bz);
  frame.bx = lateral.x;
  frame.by = lateral.y;
  frame.bz = lateral.z;
}

function stabilizeFrames(frames: LoopFrame[], loop: IceLoopSpec): void {
  if (frames.length === 0) return;
  const first = frames[0];
  const firstUp = loopUp(loop, 0);
  if (first.nx * firstUp.x + first.ny * firstUp.y + first.nz * firstUp.z < 0) {
    first.nx = firstUp.x;
    first.ny = firstUp.y;
    first.nz = firstUp.z;
  }
  alignLateral(first, loop.bx, 0, loop.bz);
  for (let i = 1; i < frames.length; i += 1) {
    const prev = frames[i - 1];
    const cur = frames[i];
    const hint = loopUp(loop, cur.t * (loop.approach + Math.PI * 2 * loop.radius + loop.exit));
    if (cur.nx * hint.x + cur.ny * hint.y + cur.nz * hint.z < 0) {
      cur.nx = hint.x;
      cur.ny = hint.y;
      cur.nz = hint.z;
      const n = norm3(cur.nx, cur.ny, cur.nz);
      cur.nx = n.x;
      cur.ny = n.y;
      cur.nz = n.z;
    }
    alignLateral(cur, prev.bx, prev.by, prev.bz);
  }
}

function loopFramesOf(track: TrackRuntime): LoopFrame[] | null {
  const loop = track.iceLoop;
  if (!loop) return null;
  const cached = frameCache.get(loop);
  if (cached) return cached;
  const span = iceLoopRailSpan(track);
  const railLen = loop.approach + Math.PI * 2 * loop.radius + loop.exit;
  // Map track progress onto the rail by arc length so the exit never stalls on a clamped point.
  const arc: number[] = [0];
  const steps = 720;
  let prev = loopPoint(loop, 0);
  for (let i = 1; i <= steps; i += 1) {
    const next = loopPoint(loop, (i / steps) * railLen);
    arc.push(arc[i - 1] + hypot3(next.x - prev.x, next.y - prev.y, next.z - prev.z));
    prev = next;
  }
  const total = arc[steps] || 1;
  const frames: LoopFrame[] = [];
  let k = 0;
  for (let i = 0; i <= ICE_LOOP_FRAME_STEPS; i += 1) {
    const t = i / ICE_LOOP_FRAME_STEPS;
    const s = positiveMod(loop.railS0 + span * t, track.length);
    const target = t * total;
    while (k < steps - 1 && arc[k + 1] < target) k += 1;
    const u = Math.max(0, Math.min(1, (target - arc[k]) / Math.max(1e-6, arc[k + 1] - arc[k])));
    const dist = ((k + u) / steps) * railLen;
    frames.push(rawLoopFrame(loop, dist, s, dist / railLen));
  }
  stabilizeFrames(frames, loop);
  frameCache.set(loop, frames);
  return frames;
}

function lerpFrame(a: LoopFrame, b: LoopFrame, u: number, s: number, t: number): LoopFrame {
  const mix = (x: number, y: number): number => x + (y - x) * u;
  const tangent = norm3(mix(a.tx, b.tx), mix(a.ty, b.ty), mix(a.tz, b.tz));
  let nx = mix(a.nx, b.nx);
  let ny = mix(a.ny, b.ny);
  let nz = mix(a.nz, b.nz);
  const along = nx * tangent.x + ny * tangent.y + nz * tangent.z;
  nx -= tangent.x * along;
  ny -= tangent.y * along;
  nz -= tangent.z * along;
  const normal = norm3(nx, ny, nz);
  const upHint = { x: a.nx + b.nx, y: a.ny + b.ny, z: a.nz + b.nz };
  const upFlip = normal.x * upHint.x + normal.y * upHint.y + normal.z * upHint.z < 0 ? -1 : 1;
  const nxu = normal.x * upFlip;
  const nyu = normal.y * upFlip;
  const nzu = normal.z * upFlip;
  let bx = nyu * tangent.z - nzu * tangent.y;
  let by = nzu * tangent.x - nxu * tangent.z;
  let bz = nxu * tangent.y - nyu * tangent.x;
  if (Math.hypot(bx, by, bz) < 1e-4) {
    bx = mix(a.bx, b.bx);
    by = mix(a.by, b.by);
    bz = mix(a.bz, b.bz);
  }
  if (bx * (a.bx + b.bx) + by * (a.by + b.by) + bz * (a.bz + b.bz) < 0) {
    bx *= -1;
    by *= -1;
    bz *= -1;
  }
  const lateral = norm3(bx, by, bz);
  return {
    s,
    t,
    x: mix(a.x, b.x),
    y: mix(a.y, b.y),
    z: mix(a.z, b.z),
    tx: tangent.x,
    ty: tangent.y,
    tz: tangent.z,
    bx: lateral.x,
    by: lateral.y,
    bz: lateral.z,
    nx: nxu,
    ny: nyu,
    nz: nzu,
  };
}

export function iceLoopFrameAt(track: TrackRuntime, s: number): LoopFrame | null {
  const loop = track.iceLoop;
  if (!loop || !inIceLoopRail(track, s)) return null;
  const wrapped = positiveMod(s, track.length);
  const span = iceLoopRailSpan(track);
  const dist = positiveMod(wrapped - loop.railS0, track.length);
  const frames = loopFramesOf(track);
  if (!frames || frames.length < 2) return rawLoopFrame(loop, dist, wrapped, span > 0 ? dist / span : 0);
  const u = span > 0 ? Math.max(0, Math.min(1, dist / span)) : 0;
  const f = u * (frames.length - 1);
  const i = Math.min(frames.length - 2, Math.floor(f));
  return lerpFrame(frames[i], frames[i + 1], f - i, wrapped, u);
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
    const nx = a.nx + (b.nx - a.nx) * t;
    const nz = a.nz + (b.nz - a.nz) * t;
    const nLen = Math.hypot(nx, nz) || 1;
    samples.push(frameFromPoint(s, point, nx / nLen, nz / nLen));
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
  const railStartIdx = path.length - 1;
  for (let k = 1; k <= railSteps; k += 1) {
    const point = loopPoint(loop, (k / railSteps) * railLen);
    path.push(frameFromPoint(0, point, bx, bz));
  }
  const railEndIdx = path.length - 1;
  const exitPoint = loopPoint(loop, railLen);
  const rejoinTargetX = Math.max(exitPoint.x, lead.x) + ICE_LOOP_REJOIN;
  let resume = span.i1;
  for (let n = leadIndex; n <= span.i1; n += 1) {
    if (samples[n].x >= rejoinTargetX && Math.abs(samples[n].z - start.z) < 8) {
      resume = n;
      break;
    }
  }
  // Blend into the original line with matching tangents so the rejoin has no kink.
  while (resume < samples.length - 2 && Math.hypot(samples[resume].x - exitPoint.x, samples[resume].z - exitPoint.z) < 40) resume += 1;
  const resumeSample = samples[resume];
  const reach = Math.hypot(resumeSample.x - exitPoint.x, resumeSample.z - exitPoint.z);
  const rejoinSteps = 24;
  for (let k = 1; k <= rejoinSteps; k += 1) {
    const t = k / rejoinSteps;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    const d00 = 6 * t2 - 6 * t;
    const d10 = 3 * t2 - 4 * t + 1;
    const d11 = 3 * t2 - 2 * t;
    const tx = d00 * exitPoint.x + d10 * heading.x * reach - d00 * resumeSample.x + d11 * resumeSample.tx * reach;
    const tz = d00 * exitPoint.z + d10 * heading.z * reach - d00 * resumeSample.z + d11 * resumeSample.tz * reach;
    const mag = Math.hypot(tx, tz) || 1;
    path.push(frameFromPoint(0, {
      x: h00 * exitPoint.x + h10 * heading.x * reach + h01 * resumeSample.x + h11 * resumeSample.tx * reach,
      y: exitPoint.y + (resumeSample.y - exitPoint.y) * smooth01(t),
      z: h00 * exitPoint.z + h10 * heading.z * reach + h01 * resumeSample.z + h11 * resumeSample.tz * reach,
      tx: tx / mag,
      ty: 0,
      tz: tz / mag,
    }, tz / mag, -tx / mag));
  }
  i = (resume + 1) % samples.length;
  while (i !== 0) {
    path.push({ ...samples[i] });
    i = (i + 1) % samples.length;
  }
  const rebuilt = resamplePath(path, sampleCount);
  let railS0 = 0;
  let railS1 = 0;
  for (let n = 1; n <= railEndIdx; n += 1) {
    railS1 += hypot3(path[n].x - path[n - 1].x, path[n].y - path[n - 1].y, path[n].z - path[n - 1].z);
    if (n === railStartIdx) railS0 = railS1;
  }
  loop.railS0 = railS0;
  loop.railS1 = railS1;
  loop.s0 = positiveMod(railS0 + loop.approach, rebuilt.length);
  loop.s1 = positiveMod(loop.s0 + Math.PI * 2 * loop.radius, rebuilt.length);
  frameCache.delete(loop);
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
  if (!body.loopLocked && !inIceLoopRail(track, body.s)) return false;
  if (!body.loopLocked && inIceLoopRail(track, body.s)) {
    const entry = frameAtSafe(track, body.s);
    body.loopLat = (body.x - entry.x) * entry.nx + (body.z - entry.z) * entry.nz;
  }
  if (!inIceLoopRail(track, body.s) && body.loopLocked) {
    body.loopLocked = false;
    body.loopLat = 0;
    body.loopBoostLeft = ICE_LOOP_EXIT_BLEND_SEC;
    return false;
  }
  if (!inIceLoopRail(track, body.s)) return false;
  const half = Math.max(1.2, track.def.roadHalfWidth - body.radius - 0.08);
  const steer = steerOf(input);
  body.steerVisual = steer;
  const latRate = body.mode === "DRIFTING" ? 12.4 : 8.6;
  body.loopLat += steer * latRate * dt;
  body.loopLat = Math.max(-half, Math.min(half, body.loopLat));
  if (Math.abs(steer) < 0.05) body.loopLat *= Math.exp(-3.8 * dt);
  const floor = ICE_LOOP_MIN_SPEED;
  body.loopBoostLeft = ICE_LOOP_EXIT_BLEND_SEC;
  if (body.speed < floor) body.speed += (floor - body.speed) * (1 - Math.exp(-10 * dt));
  if (body.speed < floor) body.speed = floor;
  if (input.brake) body.speed = Math.max(floor, Math.min(body.speed, floor + 5));
  const prevS = body.s;
  body.s = positiveMod(body.s + body.speed * dt, track.length);
  const placed = iceLoopWorldPoint(track, inIceLoopRail(track, body.s) ? body.s : track.iceLoop.railS1, body.loopLat, ICE_LOOP_SURFACE_LIFT + ICE_LOOP_KART_LIFT);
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
  if (body.s + 1e-4 >= prevS || prevS - body.s > track.length * 0.5) {
    body.wrongWay = false;
    body.wrongWayTime = 0;
  }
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

export function applyIceLoopExitBlend(body: KartBody, cruiseSpeed: number, dt: number): void {
  if (body.loopLocked || body.loopBoostLeft <= 0) return;
  const remain = body.loopBoostLeft;
  body.loopBoostLeft = Math.max(0, remain - dt);
  const target = Math.max(0, cruiseSpeed);
  const u = Math.min(1, dt / Math.max(remain, 1e-4));
  body.speed += (target - body.speed) * u;
}

export function iceLoopFovBoost(body: KartBody): number {
  if (body.loopLocked || body.loopBoostLeft > 0) {
    if (body.loopLocked) return 6;
    return 6 * Math.max(0, Math.min(1, body.loopBoostLeft / ICE_LOOP_EXIT_BLEND_SEC));
  }
  return 0;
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
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }),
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

export function buildIceLoopView(track: TrackRuntime): THREE.Group | null {
  const loop = track.iceLoop;
  if (!loop) return null;
  const frames: LoopFrame[] = [];
  const span = iceLoopRailSpan(track);
  const steps = 220;
  for (let i = 0; i <= steps; i += 1) {
    const frame = iceLoopFrameAt(track, positiveMod(loop.railS0 + (span * i) / steps, track.length));
    if (frame) frames.push(frame);
  }
  if (frames.length < 8) return null;
  const root = new THREE.Group();
  root.userData.iceLoop = true;
  const markLoopOccluder = (mesh: THREE.Mesh): void => {
    mesh.userData.loopOccluder = true;
  };
  const half = track.def.roadHalfWidth;
  const asphalt = new THREE.Color(0x4a4f57);
  const road = pushRibbon(frames, half, -half, ROAD_SURFACE_LIFT, asphalt, false);
  const roadMat = road.material as THREE.MeshStandardMaterial;
  roadMat.polygonOffset = true;
  roadMat.polygonOffsetFactor = -2;
  roadMat.polygonOffsetUnits = -2;
  markLoopOccluder(road);
  root.add(road);
  const curbL = pushRibbon(frames, half + 0.18, half - 0.86, ROAD_SURFACE_LIFT + 0.03, asphalt, true);
  const curbR = pushRibbon(frames, -(half - 0.86), -(half + 0.18), ROAD_SURFACE_LIFT + 0.03, asphalt, true);
  markLoopOccluder(curbL);
  markLoopOccluder(curbR);
  root.add(curbL);
  root.add(curbR);
  const neonMat = new THREE.MeshStandardMaterial({
    color: 0x7af6ff,
    emissive: 0x3ad4ff,
    emissiveIntensity: 1.35,
    roughness: 0.22,
    metalness: 0.18,
  });
  root.add(pushRibbon(frames, half + 0.28, half + 0.08, ROAD_SURFACE_LIFT + 0.05, new THREE.Color(0x7af6ff), false));
  root.add(pushRibbon(frames, -(half + 0.08), -(half + 0.28), ROAD_SURFACE_LIFT + 0.05, new THREE.Color(0x7af6ff), false));
  const neonL = root.children[root.children.length - 2] as THREE.Mesh;
  const neonR = root.children[root.children.length - 1] as THREE.Mesh;
  neonL.material = neonMat;
  neonR.material = neonMat;
  markLoopOccluder(neonL);
  markLoopOccluder(neonR);
  const railL = railLine(frames, 1, half);
  const railR = railLine(frames, -1, half);
  markLoopOccluder(railL);
  markLoopOccluder(railR);
  root.add(railL);
  root.add(railR);
  const archCount = 4;
  const circle0 = loop.approach / Math.max(span, 1);
  const circle1 = (loop.approach + Math.PI * 2 * loop.radius) / Math.max(span, 1);
  for (let i = 0; i < archCount; i += 1) {
    const t = circle0 + ((i + 0.5) / archCount) * Math.max(0.08, circle1 - circle0);
    const frame = frames[Math.max(0, Math.min(frames.length - 1, Math.round(t * (frames.length - 1))))];
    if (!frame) continue;
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(half + 0.55, 0.11, 8, 22, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x9af7ff, emissive: 0x4ad8ff, emissiveIntensity: 1.5, roughness: 0.2 }),
    );
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(frame.bx, frame.by, frame.bz),
      new THREE.Vector3(frame.nx, frame.ny, frame.nz),
      new THREE.Vector3(frame.tx, frame.ty, frame.tz),
    );
    arch.quaternion.setFromRotationMatrix(basis);
    arch.rotateZ(Math.PI);
    arch.position.set(
      frame.x + frame.nx * (ROAD_SURFACE_LIFT + 0.2),
      frame.y + frame.ny * (ROAD_SURFACE_LIFT + 0.2),
      frame.z + frame.nz * (ROAD_SURFACE_LIFT + 0.2),
    );
    arch.userData.visualOnly = true;
    arch.userData.loopOccluder = true;
    root.add(arch);
  }
  return root;
}
