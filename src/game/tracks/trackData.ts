import * as THREE from "three";
import {
  CHECKPOINT_FRACTIONS,
  DECK_1F_Y,
  DECK_2F_Y,
  DECK_3F_Y,
  DECK_B1_Y,
  GRADE_CROSS_MIN_DY,
  MAX_TRACK_SLOPE_DEG,
  PIT_ENTRY_TARGET_SEC,
  PIT_GATE_OPEN_WIDTH,
  PIT_NORM_POSITIONS,
  COURSE_SEAL_CLEAR,
  SHORTCUT_HALF_WIDTH,
  USE_BLACKHOLE_PIT_TUNNEL,
  SIDE_FENCE_HEIGHT,
  SPEED,
  TRACK_DECK_Y_TOLERANCE,
  TRACK_LENGTH,
  TUTORIAL_TRACK_LENGTH,
  type TrackDef,
} from "../../config/constants";
import { lerp, positiveMod, wrapAngle } from "../math";
import { buildSampleGrid, gridFor } from "../sampleGrid";
import { buildPitNetwork, pitGateOpen, verifyPitNetwork, type PitNetwork } from "../pitHub";
import { planStairs, type BoostRamp, type StairSpec } from "../ramps";
import { buildSolidWalls, type SolidWallWorld } from "../solidWalls";
import { countLayoutCorners, layoutFor, restampSharedStartFinish, warpSharedBodyToLength, type TrackLayout, type TrackZone } from "./trackLayouts";
import { frameFromIceLoop, iceLoopFrameAt, inIceLoopRail, installIceLoop, nearIceLoopRail, type IceLoopSpec } from "./iceLoop";

export interface Frame {
  s: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  nx: number;
  nz: number;
  bank?: number;
  ux?: number;
  uy?: number;
  uz?: number;
}

export type PitId = 1 | 2 | 3 | 4;

export interface PitLane {
  id: PitId;
  kind: "tire" | "character";
  t0: number;
  t1: number;
  centerT: number;
  lateral: number;
  halfWidth: number;
  side: 1 | -1;
  entryMeters: number;
  exitMeters: number;
  splitS: number;
  boxS: number;
  mergeS: number;
}

export interface TunnelSpan {
  t0: number;
  t1: number;
}

export interface Projection {
  frame: Frame;
  lateral: number;
  s: number;
}

export interface WallOpening {
  t0: number;
  t1: number;
  side: "left" | "right" | "both";
}

export interface CrossingMark {
  s: number;
  kind: "over" | "under" | "flat";
  x: number;
  y: number;
  z: number;
}

export interface ShortcutPath {
  s0: number;
  s1: number;
  samples: Frame[];
  length: number;
}

export interface TrackBoundary {
  s: number;
  leftOffset: number;
  rightOffset: number;
  hasLeftWall: boolean;
  hasRightWall: boolean;
  wallBaseY: number;
  wallTopY: number;
  leftSealX: number;
  leftSealZ: number;
  rightSealX: number;
  rightSealZ: number;
  hasLeftSeal: boolean;
  hasRightSeal: boolean;
}

export interface TrackRuntime {
  def: TrackDef;
  length: number;
  samples: Frame[];
  curve: THREE.CatmullRomCurve3;
  pits: PitLane[];
  tunnel: TunnelSpan | null;
  jumps: number[];
  openings: WallOpening[];
  crossings: CrossingMark[];
  shortcut: ShortcutPath | null;
  boundaries: TrackBoundary[];
  pitNetwork: PitNetwork | null;
  pitHub: PitNetwork["hub"] | null;
  pitLanes: PitNetwork["lanes"];
  solidWalls: SolidWallWorld;
  ramps: BoostRamp[];
  deletedStairs: StairSpec[];
  zones: TrackZone[];
  layout: TrackLayout | null;
  iceLoop: IceLoopSpec | null;
}

const SAMPLE_COUNT = 720;
const PIT_HALF = 3.3;
const CHECKPOINTS = CHECKPOINT_FRACTIONS;

function vec(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x, y, z);
}

function pushArc(out: THREE.Vector3[], cx: number, cz: number, r: number, a0: number, a1: number, y0: number, y1: number, steps: number): void {
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const a = a0 + (a1 - a0) * t;
    const y = y0 + (y1 - y0) * t;
    out.push(vec(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r));
  }
}

/**
 * 시계 방향 4층 코스.
 * 출발 직선(1F) -> 동쪽 스위퍼·헤어핀·시케인으로 3F -> 고가 십자 -> 하강·지하 터널(B1)
 * -> 1F 언더패스·갈림길 -> 서쪽 롤러코스터(2F) -> 내리막 피니시.
 */
function layeredCourse(): THREE.Vector3[] {
  const s: THREE.Vector3[] = [];
  const add = (x: number, y: number, z: number) => s.push(vec(x, y, z));
  const y1 = DECK_1F_Y;
  const y2 = DECK_2F_Y;
  const y3 = DECK_3F_Y;
  const yb = DECK_B1_Y;
  add(-20, y1, -150);
  add(40, y1, -150);
  add(100, y1, -150);
  add(160, y1, -150);
  pushArc(s, 160, -80, 70, -Math.PI / 2, 0.15, y1, y1, 8);
  pushArc(s, 210, -40, 48, Math.PI, Math.PI * 0.15, y1, y2, 10);
  add(248, y2, 10);
  add(230, y2, 36);
  add(248, y2, 58);
  add(210, y2 + 1.2, 78);
  add(170, y3 - 1.4, 62);
  add(140, y3, 40);
  add(110, y3, 40);
  add(80, y3, 40);
  add(50, y3, 40);
  add(10, y3, 40);
  add(-20, y3 - 0.4, 52);
  pushArc(s, -20, 110, 58, -Math.PI / 2, Math.PI * 0.35, y3 - 0.4, y1, 10);
  add(20, y1 - 1.5, 168);
  add(55, yb + 1.2, 186);
  add(90, yb, 190);
  add(125, yb, 176);
  add(145, yb + 0.6, 140);
  add(128, y1 - 2.2, 100);
  add(80, y1, 78);
  add(80, y1, 40);
  add(80, y1, 8);
  add(62, y1, -16);
  add(28, y1, -28);
  add(-8, y1 + 0.4, -8);
  add(-40, y2, 24);
  add(-78, y2, 8);
  add(-108, y2 - 1.2, -28);
  add(-96, 1.5, -64);
  add(-70, 2.4, -92);
  add(-88, 4, -118);
  add(-78, 3.2, -142);
  add(-62, 1.4, -150);
  add(-42, y1, -150);
  return s;
}


/**
 * 인더스트리얼 시티 (INDUSTRIAL CITY, id `village`):
 * 공통 1F 출발 직선 -> 동쪽 평지 직선 -> 공장 언덕 크레스트 점프 -> 산업 단지 S자 연속 커브 -> 서쪽 직선 -> 완만한 복귀 시케인.
 */
function villageCourse(): THREE.Vector3[] {
  const s: THREE.Vector3[] = [];
  const add = (x: number, y: number, z: number) => s.push(vec(x, y, z));
  const y1 = DECK_1F_Y;
  // 공통 출발 직선 (+X)
  add(-75, y1, -160);
  add(-20, y1, -160);
  add(40, y1, -160);
  add(105, y1, -160);
  add(170, y1, -160);
  // 동쪽 완만한 코너 및 평지 직선 (Pit 1 구간)
  add(225, y1, -135);
  add(252, y1, -85);
  add(252, y1, -25);
  add(252, y1, 35);
  // 풍차 언덕 능선 상승 & 점프 크레스트
  add(242, 3.0, 92);
  add(206, 6.4, 140);
  add(156, 7.8, 166);
  add(104, 4.0, 166);
  add(54, 0.4, 150);
  // 별빛 꽃밭 밸런스 S자 연속 커브 (넓은 유격 보장)
  add(10, y1, 112);
  add(-30, y1, 64);
  add(-76, y1, 60);
  add(-118, y1, 106);
  add(-162, y1, 146);
  add(-212, y1, 144);
  // 서쪽 꽃초원 직선 및 북서쪽 복귀 언덕
  add(-248, y1, 100);
  add(-252, y1, 40);
  add(-252, y1, -22);
  add(-244, 2.2, -78);
  add(-214, 3.6, -122);
  add(-170, 1.8, -148);
  add(-125, y1, -160);
  return s;
}

/**
 * 사막 오아시스 (MIRAGE DESERT):
 * 공통 1F 출발 직선 -> 사암 메사 고원 상승 & 점프 -> 초고속 300m 신기루 백스트레치 직선 -> 협곡 더블 헤어핀 & 오아시스 호수 커브 -> 복귀.
 */
function desertCourse(): THREE.Vector3[] {
  const s: THREE.Vector3[] = [];
  const add = (x: number, y: number, z: number) => s.push(vec(x, y, z));
  const y1 = DECK_1F_Y;
  // 공통 출발 직선 (+X)
  add(-75, y1, -155);
  add(-20, y1, -155);
  add(40, y1, -155);
  add(105, y1, -155);
  add(175, y1, -155);
  // 사구 스위퍼 & 메사 고원 점프대
  add(235, y1, -135);
  add(275, 1.8, -85);
  add(286, 5.2, -20);
  add(286, 8.4, 45);
  add(264, 8.6, 104);
  add(218, 4.0, 142);
  // 초고속 긴 신기루 직선 (-X)
  add(165, y1, 156);
  add(95, y1, 156);
  add(20, y1, 156);
  add(-55, y1, 156);
  add(-130, y1, 156);
  // 협곡 더블 헤어핀 1 (넓은 반경 스위치백)
  add(-192, y1, 150);
  add(-234, 0.8, 122);
  add(-234, 1.6, 92);
  add(-192, 2.0, 74);
  add(-126, 1.4, 74);
  add(-64, y1, 74);
  // 협곡 더블 헤어핀 2 (오아시스 분지 선회)
  add(-14, y1, 60);
  add(14, -1.4, 30);
  add(-14, -1.4, -2);
  add(-74, y1, -10);
  add(-145, y1, -10);
  add(-205, y1, -22);
  // 골든 아치 피니시 코너
  add(-245, y1, -58);
  add(-245, y1, -108);
  add(-204, y1, -146);
  add(-140, y1, -155);
  return s;
}

/**
 * 광산 릿지 (CRYSTAL MINE):
 * 공통 1F 출발 직선 -> 동쪽 채석장 테크니컬 헤어핀 -> 지하 발광 수정 동굴(B1) 하강 -> 남서쪽 평지 -> 서쪽 광차 레일 고가교(3F) 90도 입체 교차 -> 언더패스 복귀.
 */
function mineCourse(): THREE.Vector3[] {
  const s: THREE.Vector3[] = [];
  const add = (x: number, y: number, z: number) => s.push(vec(x, y, z));
  const y1 = DECK_1F_Y;
  // 공통 출발 직선 (+X)
  add(-75, y1, -160);
  add(-20, y1, -160);
  add(40, y1, -160);
  add(105, y1, -160);
  add(165, y1, -160);
  // 동쪽 채석장 림 테크니컬 헤어핀
  add(220, 1.6, -140);
  add(256, 4.2, -95);
  add(246, 5.2, -45);
  add(196, 3.2, -24);
  add(148, y1, -12);
  add(148, y1, 36);
  add(196, y1, 68);
  // 지하 발광 수정 동굴 하강 (y = -6.2m -> 헤드라이트 & 수정 아치 자동 점등)
  add(236, -1.8, 108);
  add(224, -4.8, 156);
  add(174, -6.2, 186);
  add(110, -6.2, 190);
  add(45, -6.2, 176);
  add(-12, -3.0, 152);
  // 남서쪽 갱도 직선
  add(-68, y1, 156);
  add(-132, y1, 156);
  add(-196, y1, 146);
  // 서쪽 광차 트레슬 나선 상승 -> 고가 다리 (+X 방향, y = +9.6m)
  add(-238, 3.2, 102);
  add(-242, 7.0, 52);
  add(-204, 9.6, 16);
  add(-148, 9.6, 16);
  add(-105, 9.6, 16);
  add(-55, 9.4, 16);
  add(-12, 8.2, 22);
  // 중앙 분지 하강 선회 -> 고가 다리 아래 90도 수직 언더패스 (-Z 방향, y = -0.5m, dy = 10.1m)
  add(32, 4.5, 48);
  add(36, 1.2, 88);
  add(-10, y1, 104);
  add(-68, y1, 96);
  add(-102, -0.5, 62);
  add(-105, -0.5, 16);
  add(-105, -0.4, -28);
  add(-108, y1, -68);
  // 피니시 테크니컬 시케인 복귀 및 평탄 피니시 직선 확보
  add(-156, y1, -104);
  add(-176, y1, -148);
  add(-142, y1, -160);
  return s;
}

function controlPoints(id: TrackDef["id"]): THREE.Vector3[] {
  const layout = layoutFor(id);
  if (layout) return layout.points;
  if (id === "village") return villageCourse();
  if (id === "forest") return desertCourse();
  if (id === "mine") return mineCourse();
  // 아이스 코스트(ice)는 기존 4층 코스를 그대로 유지
  return layeredCourse();
}


function fitLength(points: THREE.Vector3[], target = TRACK_LENGTH): THREE.CatmullRomCurve3 {
  let pts = points.map((point) => point.clone());
  let curve = new THREE.CatmullRomCurve3(pts, true, "centripetal");
  for (let pass = 0; pass < 8; pass += 1) {
    const len = curve.getLength();
    if (len < 1) break;
    const scale = target / len;
    if (Math.abs(scale - 1) < 0.003) break;
    pts = pts.map((point) => new THREE.Vector3(point.x * scale, point.y, point.z * scale));
    curve = new THREE.CatmullRomCurve3(pts, true, "centripetal");
  }
  return curve;
}

function findJumps(curve: THREE.CatmullRomCurve3, length: number): number[] {
  const jumps: number[] = [];
  const steps = 420;
  const look = 36 / Math.max(length, 1);
  for (let i = 0; i < steps; i += 1) {
    const u = i / steps;
    const ahead = (u + look) % 1;
    const here = curve.getPointAt(u);
    const next = curve.getPointAt(ahead);
    const rise = curve.getTangentAt(u).y;
    const fall = curve.getTangentAt(ahead).y;
    if (rise <= 0.05 || fall >= -0.04 || here.y - next.y <= 2.4) continue;
    const s = u * length;
    const crowded = jumps.some((jumpS) => Math.abs(loopDelta(s, jumpS, length)) < 70);
    if (!crowded) jumps.push(s);
  }
  return jumps;
}

function frameFromCurve(curve: THREE.CatmullRomCurve3, length: number, s: number): Frame {
  const wrapped = positiveMod(s, length);
  const u = length > 0 ? wrapped / length : 0;
  const point = curve.getPointAt(u);
  const tangent = curve.getTangentAt(u);
  const horiz = Math.hypot(tangent.x, tangent.z);
  const tx = horiz > 0.08 ? tangent.x / horiz : Math.sign(tangent.x || 1);
  const tz = horiz > 0.08 ? tangent.z / horiz : 0;
  return {
    s: wrapped,
    x: point.x,
    y: point.y,
    z: point.z,
    tx,
    ty: tangent.y / Math.max(horiz, 0.18),
    tz,
    nx: tz,
    nz: -tx,
  };
}

export function tInRange(t: number, t0: number, t1: number): boolean {
  const u = positiveMod(t, 1);
  if (t0 <= t1) return u >= t0 && u <= t1;
  return u >= t0 || u <= t1;
}

function outwardSide(curve: THREE.CatmullRomCurve3, length: number, t: number): 1 | -1 {
  const here = frameFromCurve(curve, length, t * length);
  const ahead = frameFromCurve(curve, length, t * length + 48);
  const cross = here.tx * ahead.tz - here.tz * ahead.tx;
  if (Math.abs(cross) < 0.015) return 1;
  return cross < 0 ? -1 : 1;
}


function smoothstep(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

const banksBySamples = new WeakMap<Frame[], Float64Array>();
const nearbyFrames: Frame[] = [];

function sampleBank(prev: Frame, next: Frame, span: number): number {
  const yaw0 = Math.atan2(prev.tx, prev.tz);
  const yaw1 = Math.atan2(next.tx, next.tz);
  const kappa = wrapAngle(yaw1 - yaw0) / Math.max(span * 2, 0.4);
  return Math.max(-0.22, Math.min(0.22, kappa * 4.2));
}

function surfaceUp(tx: number, ty: number, tz: number, nx: number, nz: number, bank: number): { ux: number; uy: number; uz: number } {
  const pitch = Math.atan(ty);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  let ux = -tx * sp;
  let uy = cp;
  let uz = -tz * sp;
  const cb = Math.cos(bank);
  const sb = Math.sin(bank);
  const rx = ux * cb + nx * sb;
  const ry = uy * cb;
  const rz = uz * cb + nz * sb;
  const len = Math.hypot(rx, ry, rz) || 1;
  return { ux: rx / len, uy: ry / len, uz: rz / len };
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function catmullRomDeriv(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  return 0.5 * (-p0 + p2 + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t + 3 * (-p0 + 3 * p1 - 3 * p2 + p3) * t2);
}

export function frameAt(track: TrackRuntime, s: number): Frame {
  const loop = iceLoopFrameAt(track, s);
  if (loop) return frameFromIceLoop(loop);
  if (track.samples.length < 2) return frameFromCurve(track.curve, track.length, s);
  const wrapped = positiveMod(s, track.length);
  const count = track.samples.length;
  const scaled = (wrapped / track.length) * count;
  const index = Math.floor(scaled) % count;
  const prev = track.samples[(index - 1 + count) % count];
  const a = track.samples[index];
  const b = track.samples[(index + 1) % count];
  const next = track.samples[(index + 2) % count];
  const u = scaled - Math.floor(scaled);
  const w = smoothstep(u);
  const x = catmullRom(prev.x, a.x, b.x, next.x, u);
  const z = catmullRom(prev.z, a.z, b.z, next.z, u);
  const yMesh = lerp(a.y, b.y, w);
  const yCurve = catmullRom(prev.y, a.y, b.y, next.y, u);
  const y = lerp(yMesh, yCurve, 0.28);
  const dx = catmullRomDeriv(prev.x, a.x, b.x, next.x, u);
  const dz = catmullRomDeriv(prev.z, a.z, b.z, next.z, u);
  const horiz = Math.hypot(dx, dz);
  const span = track.length / count;
  let tx = lerp(a.tx, b.tx, w);
  let tz = lerp(a.tz, b.tz, w);
  const tanMag = Math.hypot(tx, tz);
  if (tanMag > 0.08) {
    tx /= tanMag;
    tz /= tanMag;
  } else if (horiz > 0.08) {
    tx = dx / horiz;
    tz = dz / horiz;
  } else {
    tx = a.tx;
    tz = a.tz;
  }
  const ty = lerp(a.ty, b.ty, w);
  const banks = banksBySamples.get(track.samples);
  const bank = banks
    ? lerp(banks[index], banks[index + 1], w)
    : lerp(sampleBank(prev, a, span), sampleBank(a, b, span), w);
  if (track.iceLoop) {
    const after = positiveMod(wrapped - track.iceLoop.railS1, track.length);
    if (after < 6) {
      const blend = smoothstep(after / 6);
      const mx = track.iceLoop.tx + (tx - track.iceLoop.tx) * blend;
      const mz = track.iceLoop.tz + (tz - track.iceLoop.tz) * blend;
      const mag = Math.hypot(mx, mz) || 1;
      tx = mx / mag;
      tz = mz / mag;
    }
  }
  const nx = tz;
  const nz = -tx;
  const up = surfaceUp(tx, ty, tz, nx, nz, bank);
  return {
    s: wrapped,
    x,
    y,
    z,
    tx,
    ty,
    tz,
    nx,
    nz,
    bank,
    ux: up.ux,
    uy: up.uy,
    uz: up.uz,
  };
}

export function createTrackRuntime(def: TrackDef): TrackRuntime {
  const layout = layoutFor(def.id);
  const curve = layout?.sharedStart
    ? new THREE.CatmullRomCurve3(controlPoints(def.id).map((point) => point.clone()), true, "centripetal")
    : fitLength(controlPoints(def.id), def.id === "tutorial" ? TUTORIAL_TRACK_LENGTH : TRACK_LENGTH);
  let length = curve.getLength();
  const samples: Frame[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    samples.push(frameFromCurve(curve, length, (i / SAMPLE_COUNT) * length));
  }
  separateOverlappingRoads(samples, length, def.roadHalfWidth);
  smoothSampleLine(samples);
  separateOverlappingRoads(samples, length, def.roadHalfWidth);
  if (layout?.sharedStart) {
    for (let pass = 0; pass < 6; pass += 1) {
      restampSharedStartFinish(samples, length);
      refreshSampleTangents(samples);
      const stamped = curveFromSamples(samples);
      length = stamped.getLength();
      samples.length = 0;
      for (let i = 0; i < SAMPLE_COUNT; i += 1) {
        samples.push(frameFromCurve(stamped, length, (i / SAMPLE_COUNT) * length));
      }
      if (Math.abs(length - TRACK_LENGTH) < 2) break;
      warpSharedBodyToLength(samples, length, TRACK_LENGTH);
    }
    restampSharedStartFinish(samples, length);
    separateOverlappingRoads(samples, length, def.roadHalfWidth);
    restampSharedStartFinish(samples, length);
  }
  refreshSampleTangents(samples);
  let liveCurve = curveFromSamples(samples);
  length = liveCurve.getLength();
  // overlap/smooth 이후 실제 호 길이가 바뀌어도 sample.s가 예전 길이에 묶이면
  // 출발 그리드(s≈length)가 피니시 샘플로 투영된다. 아이스 4층 코스에서 특히 치명적이다.
  samples.length = 0;
  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    samples.push(frameFromCurve(liveCurve, length, (i / SAMPLE_COUNT) * length));
  }
  refreshSampleTangents(samples);
  liveCurve = curveFromSamples(samples);
  length = liveCurve.getLength();
  samples.length = 0;
  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    samples.push(frameFromCurve(liveCurve, length, (i / SAMPLE_COUNT) * length));
  }
  refreshSampleTangents(samples);
  if (def.id === "forest") {
    separateDesertRamps(samples, length, def.roadHalfWidth);
    holdDesertRampClearance(samples, length, def.roadHalfWidth);
    clampDesertSlope(samples, length);
    restampSharedStartFinish(samples, length);
    refreshSampleTangents(samples);
    liveCurve = curveFromSamples(samples);
    length = liveCurve.getLength();
    samples.length = 0;
    for (let i = 0; i < SAMPLE_COUNT; i += 1) {
      samples.push(frameFromCurve(liveCurve, length, (i / SAMPLE_COUNT) * length));
    }
    refreshSampleTangents(samples);
  }
  let iceLoop: IceLoopSpec | null = null;
  if (def.id === "ice") {
    const installed = installIceLoop(samples, SAMPLE_COUNT);
    if (installed) {
      samples.length = 0;
      samples.push(...installed.samples);
      length = installed.length;
      iceLoop = installed.loop;
      liveCurve = curveFromSamples(samples);
      refreshSampleTangents(samples);
      for (let i = 0; i < samples.length; i += 1) {
        const loopFrame = iceLoopFrameAt({ def, length, samples, curve: liveCurve, iceLoop } as TrackRuntime, samples[i].s);
        if (!loopFrame) continue;
        const mapped = frameFromIceLoop(loopFrame);
        samples[i].x = mapped.x;
        samples[i].y = mapped.y;
        samples[i].z = mapped.z;
        samples[i].tx = mapped.tx;
        samples[i].ty = mapped.ty;
        samples[i].tz = mapped.tz;
        samples[i].nx = mapped.nx;
        samples[i].nz = mapped.nz;
      }
    }
  }
  const tunnel = def.id === "forest"
    ? forestTunnelSpan(samples, length)
    : tunnelSpan(samples, length);
  const crossings = findCrossings(samples, length, def.roadHalfWidth);
  const openings: WallOpening[] = [];
  const under = crossings.find((mark) => mark.kind === "under");
  let shortcut = def.id === "ice"
    ? buildShortcut(samples, length, def.roadHalfWidth, under ? under.s + 36 : length * 0.74)
    : null;
  // A shortcut anchored on the 360° loop cuts across the loop exit and traps every lane.
  if (shortcut && iceLoop) {
    const probe = { length, iceLoop } as TrackRuntime;
    const span = positiveMod(shortcut.s1 - shortcut.s0, length);
    for (let d = 0; d <= span; d += 4) {
      if (nearIceLoopRail(probe, shortcut.s0 + d, 40)) {
        shortcut = null;
        break;
      }
    }
  }
  const gateHalf = PIT_GATE_OPEN_WIDTH * 0.5;
  const pushWindow = (s: number, side: WallOpening["side"]): void => {
    openings.push({
      t0: positiveMod(s - gateHalf, length) / length,
      t1: positiveMod(s + gateHalf, length) / length,
      side,
    });
  };
  if (shortcut) {
    pushWindow(shortcut.s0, "left");
    pushWindow(shortcut.s1, "left");
  }
  for (const mark of crossings) {
    if (mark.kind !== "flat") continue;
    pushWindow(mark.s, "both");
  }
  const pits = placeSafePits(liveCurve, length, def.roadHalfWidth, samples, crossings, tunnel, shortcut, def.id);
  const runtime: TrackRuntime = { def, length, samples, curve: liveCurve, pits, tunnel, jumps: findJumps(liveCurve, length), openings, crossings, shortcut, boundaries: [], pitNetwork: null, pitHub: null, pitLanes: [], solidWalls: { segments: [], cellSize: 6, grid: new Map(), seamGaps: 0, inwardFails: 0 }, ramps: [], deletedStairs: [], zones: layout?.zones ?? [], layout, iceLoop };
  // 루프 보정까지 끝난 고정 샘플의 경사만 캐시한다. 마지막 구간은 첫 값으로 이어진다.
  const banks = new Float64Array(samples.length + 1);
  for (let i = 0; i < samples.length; i += 1) {
    banks[i] = sampleBank(samples[(i + samples.length - 1) % samples.length], samples[i], length / samples.length);
  }
  banks[samples.length] = banks[0];
  banksBySamples.set(samples, banks);
  runtime.pitNetwork = buildPitNetwork(runtime);
  runtime.pitHub = runtime.pitNetwork.hub;
  runtime.pitLanes = runtime.pitNetwork.lanes;
  separateShortcut(runtime);
  runtime.boundaries = buildBoundaries(runtime);
  const stairs = planStairs(runtime);
  runtime.ramps = stairs.ramps;
  if (def.id === "forest" && runtime.pitLanes.length > 1) {
    // Plan the desert boost pads against the original single-pit layout, then drop only pads inside a new fork.
    const legacy: TrackRuntime = { ...runtime, pits: [runtime.pits[0]], pitLanes: [runtime.pitLanes[0]] };
    legacy.pitNetwork = { ...runtime.pitNetwork, lanes: legacy.pitLanes };
    legacy.boundaries = buildBoundaries(legacy);
    runtime.ramps = planStairs(legacy).ramps.filter((ramp) => !runtime.pitLanes.some((lane) => {
      const ahead = loopDelta(ramp.s, lane.entryTrackT * runtime.length - lane.approachLength, runtime.length);
      return ahead > -ramp.length && ahead < lane.approachLength + ramp.length;
    }));
  }
  runtime.deletedStairs = stairs.deleted;
  runtime.solidWalls = buildSolidWalls(runtime);
  console.info(`[stairs] deleted=${stairs.deleted.length} ramps=${stairs.ramps.length} deletedAt=${stairs.deleted.map((stair) => `${stair.index}@${stair.x.toFixed(1)},${stair.z.toFixed(1)}`).join(";")}`);
  verifyTrack(runtime);
  verifyBoundaries(runtime);
  verifyPitNetwork(runtime);
  return runtime;
}

export function boundaryAt(track: TrackRuntime, s: number): TrackBoundary {
  const index = Math.round((positiveMod(s, track.length) / track.length) * track.samples.length) % track.boundaries.length;
  return track.boundaries[index];
}

function buildBoundaries(track: TrackRuntime): TrackBoundary[] {
  const half = track.def.roadHalfWidth;
  return track.samples.map((frame) => {
    const t = frame.s / track.length;
    let hasLeftWall = !pitGateOpen(track, t, 1);
    let hasRightWall = !pitGateOpen(track, t, -1);
    if (nearIceLoopRail(track, frame.s)) {
      hasLeftWall = false;
      hasRightWall = false;
    }
    for (const opening of track.openings) {
      if (!tInRange(t, opening.t0, opening.t1)) continue;
      if (opening.side === "both" || opening.side === "left") hasLeftWall = false;
      if (opening.side === "both" || opening.side === "right") hasRightWall = false;
    }
    const leftWall = { x: frame.x + frame.nx * half, z: frame.z + frame.nz * half };
    const rightWall = { x: frame.x - frame.nx * half, z: frame.z - frame.nz * half };
    const leftBlocked = hasLeftWall && wallBlocksOtherRoad(track, leftWall.x, leftWall.z, frame.y, frame.s);
    const rightBlocked = hasRightWall && wallBlocksOtherRoad(track, rightWall.x, rightWall.z, frame.y, frame.s);
    if (leftBlocked) hasLeftWall = false;
    if (rightBlocked) hasRightWall = false;
    const intendedLeft = pitGateOpen(track, t, 1) || track.openings.some((opening) => (opening.side === "left" || opening.side === "both") && tInRange(t, opening.t0, opening.t1));
    const intendedRight = pitGateOpen(track, t, -1) || track.openings.some((opening) => (opening.side === "right" || opening.side === "both") && tInRange(t, opening.t0, opening.t1));
    const loopOpen = nearIceLoopRail(track, frame.s);
    const leftSeal = !hasLeftWall && !intendedLeft && !loopOpen ? sealTowardOtherRoad(track, frame, 1) : null;
    const rightSeal = !hasRightWall && !intendedRight && !loopOpen ? sealTowardOtherRoad(track, frame, -1) : null;
    return {
      s: frame.s,
      // 이 코스의 +normal은 왼쪽이다. 저장 부호는 요청대로 왼쪽 음수·오른쪽 양수로 두고,
      // 물리와 렌더는 절댓값과 hasLeftWall/hasRightWall만 읽는다.
      leftOffset: -half,
      rightOffset: half,
      hasLeftWall,
      hasRightWall,
      wallBaseY: frame.y,
      wallTopY: frame.y + SIDE_FENCE_HEIGHT,
      hasLeftSeal: leftSeal !== null,
      hasRightSeal: rightSeal !== null,
      leftSealX: leftSeal?.x ?? leftWall.x,
      leftSealZ: leftSeal?.z ?? leftWall.z,
      rightSealX: rightSeal?.x ?? rightWall.x,
      rightSealZ: rightSeal?.z ?? rightWall.z,
    };
  });
}

function edgeSealPoint(frame: Frame, side: 1 | -1, half: number): { x: number; z: number } {
  const edge = half + 0.42;
  return { x: frame.x + frame.nx * side * edge, z: frame.z + frame.nz * side * edge };
}

function sealTowardOtherRoad(track: TrackRuntime, frame: Frame, side: 1 | -1): { x: number; z: number } | null {
  const half = track.def.roadHalfWidth;
  let best: { x: number; z: number; half: number; dist: number } | null = null;
  const consider = (x: number, z: number, y: number, otherHalf: number, s: number | null): void => {
    if (Math.abs(y - frame.y) >= 2.4) return;
    if (s !== null && Math.abs(loopDelta(s, frame.s, track.length)) < 28) return;
    const dist = Math.hypot(x - frame.x, z - frame.z);
    if (dist < 0.4 || dist > half + otherHalf + COURSE_SEAL_CLEAR) return;
    const lat = (x - frame.x) * frame.nx + (z - frame.z) * frame.nz;
    if (lat * side <= 0.4) return;
    if (!best || dist < best.dist) best = { x, z, half: otherHalf, dist };
  };
  for (const other of track.samples) consider(other.x, other.z, other.y, half, other.s);
  if (track.shortcut) {
    for (const other of track.shortcut.samples) consider(other.x, other.z, other.y, SHORTCUT_HALF_WIDTH, null);
  }
  if (!USE_BLACKHOLE_PIT_TUNNEL) {
    for (const lane of track.pitLanes) {
      for (const samples of [lane.entrySamples, lane.exitSamples]) {
        for (const sample of samples) consider(sample.x, sample.z, sample.y, 6, null);
      }
    }
  }
  const found = best as { x: number; z: number; half: number; dist: number } | null;
  const edgePoint = edgeSealPoint(frame, side, half);
  if (!found) return edgePoint;
  const edgeGap = Math.hypot(edgePoint.x - found.x, edgePoint.z - found.z);
  if (edgeGap < found.half + 0.45) return null;
  const dx = found.x - frame.x;
  const dz = found.z - frame.z;
  const dist = Math.hypot(dx, dz) || 1;
  const mid = Math.max(half + 0.35, Math.min(found.dist - found.half - 0.45, (found.dist - found.half + half) * 0.5));
  const place = Math.max(half + 0.35, Math.min(half + 0.42, mid));
  const point = { x: frame.x + (dx / dist) * place, z: frame.z + (dz / dist) * place };
  if (Math.hypot(point.x - found.x, point.z - found.z) < found.half + 0.2) return null;
  return point;
}

function separateOverlappingRoads(samples: Frame[], length: number, half: number): void {
  const target = half * 2 + 3.4;
  const indexOf = new Map(samples.map((sample, index) => [sample, index]));
  for (let pass = 0; pass < 16; pass += 1) {
    const shift = samples.map(() => ({ x: 0, z: 0 }));
    const grid = buildSampleGrid(samples);
    for (let i = 0; i < samples.length; i += 1) {
      const frame = samples[i];
      let best = -1;
      let bestDist = target;
      const nearby = grid.nearby(frame.x, frame.z, target, nearbyFrames);
      for (const other of nearby) {
        if (other === frame) continue;
        if (Math.abs(loopDelta(other.s, frame.s, length)) < 28) continue;
        if (Math.abs(other.y - frame.y) >= 2.4) continue;
        const dist = Math.hypot(other.x - frame.x, other.z - frame.z);
        if (dist < bestDist) {
          bestDist = dist;
          best = indexOf.get(other) ?? -1;
        }
      }
      if (best < 0 || bestDist < 0.2) continue;
      const other = samples[best];
      const push = (target - bestDist) * 0.5;
      shift[i].x += ((frame.x - other.x) / bestDist) * push;
      shift[i].z += ((frame.z - other.z) / bestDist) * push;
    }
    let moved = 0;
    for (let i = 0; i < samples.length; i += 1) {
      samples[i].x += shift[i].x;
      samples[i].z += shift[i].z;
      moved = Math.max(moved, Math.hypot(shift[i].x, shift[i].z));
    }
    if (moved < 0.02) break;
  }
  for (let i = 0; i < samples.length; i += 1) {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const next = samples[(i + 1) % samples.length];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const horiz = Math.hypot(tx, tz) || 1;
    samples[i].tx = tx / horiz;
    samples[i].tz = tz / horiz;
    samples[i].ty = (next.y - prev.y) / horiz;
    samples[i].nx = samples[i].tz;
    samples[i].nz = -samples[i].tx;
  }
}

function separateDesertRamps(samples: Frame[], length: number, half: number): void {
  const clear = half * 2 + 8;
  const count = samples.length;
  for (let pass = 0; pass < 8; pass += 1) {
    const shift = samples.map(() => ({ x: 0, z: 0 }));
    for (let i = 0; i < count; i += 1) {
      const frame = samples[i];
      if (frame.y < 2.6 || frame.y > 12.5) continue;
      if (frame.s < 40 || frame.s > length - 40) continue;
      let best: Frame | null = null;
      let bestDist = clear;
      for (const other of samples) {
        if (Math.abs(loopDelta(other.s, frame.s, length)) < 40) continue;
        if (other.y > 2.4) continue;
        const dist = Math.hypot(other.x - frame.x, other.z - frame.z);
        if (dist < bestDist && dist > 0.2) {
          bestDist = dist;
          best = other;
        }
      }
      if (!best) continue;
      const push = (clear - bestDist) * 0.45;
      shift[i].x += ((frame.x - best.x) / bestDist) * push;
      shift[i].z += ((frame.z - best.z) / bestDist) * push;
    }
    for (let i = 0; i < count; i += 1) {
      samples[i].x += shift[i].x;
      samples[i].z += shift[i].z;
    }
  }
  for (let pass = 0; pass < 4; pass += 1) {
    const next = samples.map((sample, index) => {
      if (sample.s < 28 || sample.s > length - 28) return { x: sample.x, z: sample.z };
      const prev = samples[(index - 1 + count) % count];
      const after = samples[(index + 1) % count];
      return {
        x: sample.x * 0.6 + (prev.x + after.x) * 0.2,
        z: sample.z * 0.6 + (prev.z + after.z) * 0.2,
      };
    });
    for (let i = 0; i < count; i += 1) {
      samples[i].x = next[i].x;
      samples[i].z = next[i].z;
    }
  }
}

function holdDesertRampClearance(samples: Frame[], length: number, half: number): void {
  const clear = half * 2 + 8;
  for (const frame of samples) {
    if (frame.y < 10.5 || frame.y >= 13.4) continue;
    for (const other of samples) {
      if (Math.abs(loopDelta(other.s, frame.s, length)) < 40) continue;
      if (other.y > 2.4) continue;
      if (Math.hypot(other.x - frame.x, other.z - frame.z) > clear) continue;
      frame.y = Math.max(frame.y, 12.85);
      break;
    }
  }
}

function clampDesertSlope(samples: Frame[], length: number): void {
  const maxGrade = Math.tan((16.5 * Math.PI) / 180);
  const count = samples.length;
  for (let pass = 0; pass < 18; pass += 1) {
    for (let i = 0; i < count; i += 1) {
      const prev = samples[(i - 1 + count) % count];
      const sample = samples[i];
      if (sample.s < 24 || sample.s > length - 24) continue;
      const step = Math.max(0.35, Math.hypot(sample.x - prev.x, sample.z - prev.z));
      const limit = step * maxGrade;
      if (sample.y > prev.y + limit) sample.y = prev.y + limit;
      if (sample.y < prev.y - limit) sample.y = prev.y - limit;
    }
    for (let i = count - 1; i >= 0; i -= 1) {
      const next = samples[(i + 1) % count];
      const sample = samples[i];
      if (sample.s < 24 || sample.s > length - 24) continue;
      const step = Math.max(0.35, Math.hypot(sample.x - next.x, sample.z - next.z));
      const limit = step * maxGrade;
      if (sample.y > next.y + limit) sample.y = next.y + limit;
      if (sample.y < next.y - limit) sample.y = next.y - limit;
    }
  }
}

function smoothSampleLine(samples: Frame[]): void {
  for (let pass = 0; pass < 4; pass += 1) {
    const next = samples.map((sample, index) => {
      const prev = samples[(index - 1 + samples.length) % samples.length];
      const after = samples[(index + 1) % samples.length];
      const prev2 = samples[(index - 2 + samples.length) % samples.length];
      const after2 = samples[(index + 2) % samples.length];
      return {
        x: sample.x * 0.5 + (prev.x + after.x) * 0.25,
        y: sample.y * 0.4 + (prev.y + after.y) * 0.22 + (prev2.y + after2.y) * 0.08,
        z: sample.z * 0.5 + (prev.z + after.z) * 0.25,
      };
    });
    for (let i = 0; i < samples.length; i += 1) {
      samples[i].x = next[i].x;
      samples[i].y = next[i].y;
      samples[i].z = next[i].z;
    }
  }
  for (let i = 0; i < samples.length; i += 1) {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const after = samples[(i + 1) % samples.length];
    const tx = after.x - prev.x;
    const ty = after.y - prev.y;
    const tz = after.z - prev.z;
    const horiz = Math.hypot(tx, tz);
    samples[i].tx = horiz > 0.08 ? tx / horiz : samples[i].tx;
    samples[i].tz = horiz > 0.08 ? tz / horiz : samples[i].tz;
    samples[i].ty = ty / Math.max(horiz, 0.18);
    samples[i].nx = samples[i].tz;
    samples[i].nz = -samples[i].tx;
  }
}

function refreshSampleTangents(samples: Frame[]): void {
  for (let i = 0; i < samples.length; i += 1) {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const after = samples[(i + 1) % samples.length];
    const tx = after.x - prev.x;
    const ty = after.y - prev.y;
    const tz = after.z - prev.z;
    const horiz = Math.hypot(tx, tz);
    samples[i].tx = horiz > 0.08 ? tx / horiz : samples[i].tx;
    samples[i].tz = horiz > 0.08 ? tz / horiz : samples[i].tz;
    samples[i].ty = ty / Math.max(horiz, 0.18);
    samples[i].nx = samples[i].tz;
    samples[i].nz = -samples[i].tx;
  }
}

function curveFromSamples(samples: Frame[]): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(samples.map((sample) => new THREE.Vector3(sample.x, sample.y, sample.z)), true, "centripetal");
}

function separateShortcut(track: TrackRuntime): void {
  const shortcut = track.shortcut;
  if (!shortcut) return;
  const need = track.def.roadHalfWidth + SHORTCUT_HALF_WIDTH + 1.84 * 3;
  for (let pass = 0; pass < 4; pass += 1) {
    for (let i = 2; i < shortcut.samples.length - 2; i += 1) {
      const sample = shortcut.samples[i];
      let best = track.samples[0];
      let dist = Infinity;
      for (const frame of track.samples) {
        const d = Math.hypot(frame.x - sample.x, frame.z - sample.z);
        if (d < dist) {
          dist = d;
          best = frame;
        }
      }
      if (Math.abs(sample.y - best.y) >= 9 || dist >= need || dist < 0.001) continue;
      const push = Math.min(2.2, need - dist);
      sample.x += ((sample.x - best.x) / dist) * push;
      sample.z += ((sample.z - best.z) / dist) * push;
    }
  }
  for (let i = 0; i < shortcut.samples.length; i += 1) {
    const prev = shortcut.samples[Math.max(0, i - 1)];
    const next = shortcut.samples[Math.min(shortcut.samples.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    shortcut.samples[i].tx = tx / len;
    shortcut.samples[i].tz = tz / len;
    shortcut.samples[i].nx = shortcut.samples[i].tz;
    shortcut.samples[i].nz = -shortcut.samples[i].tx;
  }
}

function wallBlocksOtherRoad(track: TrackRuntime, x: number, z: number, y: number, s: number): boolean {
  const half = track.def.roadHalfWidth;
  for (const other of gridFor(track.samples).nearby(x, z, half * 0.95, nearbyFrames)) {
    if (Math.abs(loopDelta(other.s, s, track.length)) < 28) continue;
    if (Math.abs(other.y - y) >= 2.4) continue;
    if (Math.hypot(other.x - x, other.z - z) < half * 0.95) return true;
  }
  if (track.shortcut) {
    for (const other of track.shortcut.samples) {
      if (Math.abs(other.y - y) >= 2.4) continue;
      if (Math.hypot(other.x - x, other.z - z) < 6.4 * 0.95) return true;
    }
  }
  if (!USE_BLACKHOLE_PIT_TUNNEL) {
    for (const lane of track.pitLanes) {
      for (const samples of [lane.entrySamples, lane.exitSamples]) {
        for (const sample of samples) {
          if (Math.abs(sample.y - y) >= 2.4) continue;
          if (Math.hypot(sample.x - x, sample.z - z) < 6 * 0.95) return true;
        }
      }
    }
  }
  return false;
}

function verifyBoundaries(track: TrackRuntime): void {
  let leftGaps = 0;
  let rightGaps = 0;
  let startOpen = 0;
  for (const bound of track.boundaries) {
    const t = bound.s / track.length;
    const intendedLeft = pitGateOpen(track, t, 1) || track.openings.some((opening) => (opening.side === "left" || opening.side === "both") && tInRange(t, opening.t0, opening.t1));
    const intendedRight = pitGateOpen(track, t, -1) || track.openings.some((opening) => (opening.side === "right" || opening.side === "both") && tInRange(t, opening.t0, opening.t1));
    if (bound.hasLeftWall === intendedLeft) leftGaps += 1;
    if (bound.hasRightWall === intendedRight) rightGaps += 1;
    if (t <= 0.15 && (!bound.hasLeftWall || !bound.hasRightWall) && !intendedLeft && !intendedRight) startOpen += 1;
  }
  const leftWalls = track.boundaries.filter((bound) => bound.hasLeftWall).length;
  const rightWalls = track.boundaries.filter((bound) => bound.hasRightWall).length;
  console.info(`[fence] ${track.def.id} leftWalls=${leftWalls} rightWalls=${rightWalls} leftMismatch=${leftGaps} rightMismatch=${rightGaps} startOpen=${startOpen}`);
}

function tunnelSpan(samples: Frame[], length: number): TunnelSpan | null {
  const inside = samples.filter((frame) => frame.y < DECK_B1_Y + 2.2);
  if (inside.length < 2) return null;
  return { t0: inside[0].s / length, t1: inside[inside.length - 1].s / length };
}

function forestTunnelSpan(samples: Frame[], length: number): TunnelSpan | null {
  const inside = samples.filter((frame) => frame.x < -150 && frame.z > -120 && frame.z < -18 && frame.s > length * 0.7 && frame.s < length * 0.86 && frame.y < 1.2);
  if (inside.length < 2) return null;
  return { t0: inside[0].s / length, t1: inside[inside.length - 1].s / length };
}

function placeSafePits(
  curve: THREE.CatmullRomCurve3,
  length: number,
  roadHalf: number,
  samples: Frame[],
  crossings: CrossingMark[],
  tunnel: TunnelSpan | null,
  shortcut: ShortcutPath | null,
  trackId: TrackDef["id"],
): PitLane[] {
  const entryMeters = SPEED.base * PIT_ENTRY_TARGET_SEC;
  const exitMeters = SPEED.base * 0.62;
  const chosen: number[] = [];
  const forestPrefT = Math.min(0.145, 252 / Math.max(1, length));
  const preferredTs = trackId === "forest" ? [forestPrefT, ...PIT_NORM_POSITIONS.slice(1)] : [...PIT_NORM_POSITIONS];
  return preferredTs.map((preferred, index) => {
    let bestT: number = preferred;
    let bestScore = Infinity;
    const minT = trackId === "forest" ? 0.095 : 0.14;
    for (let step = 0; step < 90; step += 1) {
      const dir = step % 2 === 0 ? 1 : -1;
      const t = positiveMod(preferred + dir * Math.ceil(step / 2) * 0.006, 1);
      if (chosen.some((used) => Math.min(Math.abs(used - t), 1 - Math.abs(used - t)) < 0.08)) continue;
      const frame = samples[Math.round(t * (samples.length - 1)) % samples.length];
      const slope = Math.atan(Math.abs(frame.ty)) * (180 / Math.PI);
      const nearCross = crossings.some((mark) => Math.abs(loopDelta(t * length, mark.s, length)) < 90);
      const inBore = tunnel ? tInRange(t, tunnel.t0 - 0.03, tunnel.t1 + 0.03) : false;
      const inSplit = shortcut ? t >= shortcut.s0 / length - 0.02 && t <= shortcut.s1 / length + 0.02 : false;
      if (slope > 2.2 || nearCross || inBore || inSplit || t < minT || t > 0.97) continue;
      if (trackId === "forest") {
        if (Math.abs(frame.y) > 0.35) continue;
        const aheadIdx = Math.round(positiveMod(t * length + 54, length) / length * (samples.length - 1)) % samples.length;
        const aheadFrame = samples[aheadIdx];
        if (Math.abs(aheadFrame.y) > 0.35) continue;
        const dot = Math.max(-1, Math.min(1, frame.tx * aheadFrame.tx + frame.tz * aheadFrame.tz));
        if ((Math.acos(dot) * 180) / Math.PI > 6) continue;
        const nearOther = samples.some((other) => {
          const gap = Math.abs(loopDelta(other.s, frame.s, length));
          if (gap < 48) return false;
          return Math.hypot(other.x - frame.x, other.z - frame.z) < roadHalf * 2 + 12;
        });
        if (nearOther) continue;
      }
      const score = Math.abs(t - preferred) + slope * 0.01;
      if (score < bestScore) {
        bestScore = score;
        bestT = t;
      }
    }
    chosen.push(bestT);
    const side = outwardSide(curve, length, bestT);
    const lateral = side * (roadHalf + PIT_HALF + 1.4);
    const boxS = bestT * length;
    const splitS = positiveMod(boxS - entryMeters, length);
    const mergeS = positiveMod(boxS + exitMeters, length);
    return {
      id: (index + 1) as PitId,
      kind: "tire" as const,
      t0: splitS / length,
      t1: mergeS / length,
      centerT: bestT,
      lateral,
      halfWidth: PIT_HALF,
      side,
      entryMeters,
      exitMeters,
      splitS,
      boxS,
      mergeS,
    };
  });
}

export function verifyTrack(track: TrackRuntime): void {
  let maxSlope = 0;
  for (const frame of track.samples) {
    if (inIceLoopRail(track, frame.s)) continue;
    maxSlope = Math.max(maxSlope, Math.atan(Math.abs(frame.ty)) * (180 / Math.PI));
  }
  const first = track.samples[0];
  const last = track.samples[track.samples.length - 1];
  const seam = Math.abs(Math.atan2(first.tx * last.tz - first.tz * last.tx, first.tx * last.tx + first.tz * last.tz)) * (180 / Math.PI);
  let flatCross = 0;
  let gradeCross = 0;
  const gap = Math.round(track.samples.length * 0.15);
  for (let i = 0; i < track.samples.length; i += 1) {
    const a = track.samples[i];
    for (let j = i + gap; j < track.samples.length; j += 1) {
      if (track.samples.length - (j - i) < gap) continue;
      const b = track.samples[j];
      if (Math.hypot(a.x - b.x, a.z - b.z) > track.def.roadHalfWidth) continue;
      if (Math.abs(a.y - b.y) >= GRADE_CROSS_MIN_DY) gradeCross += 1;
      else flatCross += 1;
    }
  }
  const pits = track.pits.map((pit) => {
    const frame = track.samples[Math.round(pit.centerT * (track.samples.length - 1)) % track.samples.length];
    const slope = Math.atan(Math.abs(frame.ty)) * (180 / Math.PI);
    const crossGap = track.crossings.reduce((best, mark) => Math.min(best, Math.abs(loopDelta(pit.boxS, mark.s, track.length))), track.length);
    return `P${pit.id} t=${pit.centerT.toFixed(3)} y=${frame.y.toFixed(2)} slope=${slope.toFixed(2)} crossGap=${crossGap.toFixed(0)}`;
  });
  const width = (track.def.roadHalfWidth * 2).toFixed(1);
  const corners = countLayoutCorners(track.samples);
  console.info(`[track] ${track.def.id} length=${track.length.toFixed(1)} width=${width} corners=${corners} zones=${track.zones.length} lap=${(track.length / SPEED.base).toFixed(1)}s slope=${maxSlope.toFixed(2)} seam=${seam.toFixed(2)} gradeCross=${gradeCross} flatCross=${flatCross} tunnel=${track.tunnel ? `${track.tunnel.t0.toFixed(3)}-${track.tunnel.t1.toFixed(3)}` : "none"}`);
  console.info(`[track] pits ${pits.join(" | ")}`);
  if (maxSlope > MAX_TRACK_SLOPE_DEG || seam > 2 || flatCross > 0) {
    console.warn(`[track] ${track.def.id} verification failed`);
  }
}

function findCrossings(samples: Frame[], _length: number, roadHalf: number): CrossingMark[] {
  const marks: CrossingMark[] = [];
  const minGap = Math.round(samples.length * 0.08);
  for (let i = 0; i < samples.length; i += 1) {
      const a = samples[i];
    for (let j = i + minGap; j < samples.length; j += 1) {
      if (samples.length - (j - i) < minGap) continue;
      const b = samples[j];
      if (a.y > 14 || b.y > 14) continue;
      const dist = Math.hypot(a.x - b.x, a.z - b.z);
      if (dist > roadHalf * 1.15) continue;
      const dy = Math.abs(a.y - b.y);
      if (dy >= 4) {
        const high = a.y >= b.y ? a : b;
        const low = a.y >= b.y ? b : a;
        marks.push({ s: high.s, kind: "over", x: high.x, y: high.y, z: high.z });
        marks.push({ s: low.s, kind: "under", x: low.x, y: low.y, z: low.z });
      } else if (dy < 1.6) {
        marks.push({ s: a.s, kind: "flat", x: a.x, y: a.y, z: a.z });
        marks.push({ s: b.s, kind: "flat", x: b.x, y: b.y, z: b.z });
      }
      j += minGap;
    }
  }
  return marks;
}

function buildShortcut(samples: Frame[], length: number, roadHalf: number, anchorS: number): ShortcutPath | null {
  const mid = samples[Math.round((positiveMod(anchorS, length) / length) * (samples.length - 1)) % samples.length];
  const s0 = positiveMod(mid.s - 70, length);
  const s1 = positiveMod(mid.s + 70, length);
  const start = samples[Math.round((s0 / length) * samples.length) % samples.length];
  const end = samples[Math.round((s1 / length) * samples.length) % samples.length];
  const shortcutSamples: Frame[] = [];
  const count = 28;
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const bulge = Math.sin(t * Math.PI) * (roadHalf + 2.2);
    const x = start.x + (end.x - start.x) * t + start.nx * bulge;
    const z = start.z + (end.z - start.z) * t + start.nz * bulge;
    const y = start.y + (end.y - start.y) * t;
    const tx = end.x - start.x;
    const tz = end.z - start.z;
    const horiz = Math.hypot(tx, tz) || 1;
    shortcutSamples.push({
      s: t,
      x,
      y,
      z,
      tx: tx / horiz,
      ty: 0,
      tz: tz / horiz,
      nx: tz / horiz,
      nz: -tx / horiz,
    });
  }
  let pathLen = 0;
  for (let i = 1; i < shortcutSamples.length; i += 1) {
    pathLen += Math.hypot(shortcutSamples[i].x - shortcutSamples[i - 1].x, shortcutSamples[i].z - shortcutSamples[i - 1].z);
  }
  return { s0, s1, samples: shortcutSamples, length: pathLen };
}


export function wallOpen(track: TrackRuntime, s: number, side: 1 | -1): boolean {
  const t = positiveMod(s, track.length) / track.length;
  return track.openings.some((opening) => {
    if (opening.side !== "both" && opening.side !== (side > 0 ? "left" : "right")) return false;
    return tInRange(t, opening.t0, opening.t1);
  });
}

export function onShortcut(track: TrackRuntime, x: number, z: number, y: number): { lateral: number; u: number } | null {
  const path = track.shortcut;
  if (!path || path.samples.length < 2) return null;
  let best = Infinity;
  let lateral = 0;
  let u = 0;
  for (let i = 0; i < path.samples.length - 1; i += 1) {
    const a = path.samples[i];
    const b = path.samples[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const ab2 = abx * abx + abz * abz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / ab2));
    const px = a.x + abx * t;
    const pz = a.z + abz * t;
    const dist = Math.hypot(x - px, z - pz);
    if (dist < best && Math.abs(y - (a.y + (b.y - a.y) * t)) <= TRACK_DECK_Y_TOLERANCE) {
      best = dist;
      u = a.s + (b.s - a.s) * t;
      lateral = (x - px) * a.nx + (z - pz) * a.nz;
    }
  }
  if (best > SHORTCUT_HALF_WIDTH) return null;
  return { lateral, u };
}

export function pitAt(track: TrackRuntime, s: number): PitLane | null {
  const t = positiveMod(s, track.length) / track.length;
  for (const pit of track.pits) {
    if (tInRange(t, pit.t0, pit.t1)) return pit;
  }
  return null;
}

export function pitBlocksGift(track: TrackRuntime, s: number): boolean {
  const t = positiveMod(s, track.length) / track.length;
  if (t < 0.055) return true;
  for (const pit of track.pits) {
    if (tInRange(t, pit.t0, pit.t1)) return true;
    const margin = 28;
    if (Math.abs(loopDelta(s, pit.splitS, track.length)) < margin) return true;
    if (Math.abs(loopDelta(s, pit.mergeS, track.length)) < margin) return true;
  }
  for (const lane of track.pitLanes) {
    if (Math.abs(loopDelta(s, lane.entryTrackT * track.length, track.length)) < 28) return true;
    if (Math.abs(loopDelta(s, lane.exitTrackT * track.length, track.length)) < 28) return true;
  }
  return false;
}

export function pitApproach(track: TrackRuntime, s: number): boolean {
  const along = positiveMod(s, track.length);
  const lanes = track.pitLanes;
  if (lanes.length > 0) {
    for (const lane of lanes) {
      const entry = lane.entryTrackT * track.length;
      const mouth = entry - lane.approachLength;
      const rel = positiveMod(mouth - along, track.length);
      if (rel > 8 && rel < 52) return true;
    }
    return false;
  }
  for (const pit of track.pits) {
    const entry = positiveMod(pit.t0, 1) * track.length;
    const rel = positiveMod(entry - along, track.length);
    if (rel > 12 && rel < 150) return true;
  }
  return false;
}

export function inTunnel(track: TrackRuntime, s: number): boolean {
  if (!track.tunnel) return false;
  const t = positiveMod(s, track.length) / track.length;
  return tInRange(t, track.tunnel.t0, track.tunnel.t1);
}

export function safeFenceLateral(track: TrackRuntime, frame: Frame, side: 1 | -1, base: number): number {
  const half = track.def.roadHalfWidth;
  const minLat = half + 0.28;
  let lat = Math.max(base, minLat);
  for (let step = 0; step < 20; step += 1) {
    const x = frame.x + frame.nx * side * lat;
    const z = frame.z + frame.nz * side * lat;
    let invade = false;
    for (const other of gridFor(track.samples).nearby(x, z, half - 0.45, nearbyFrames)) {
      if (Math.abs(other.y - frame.y) >= 2.4) continue;
      if (Math.abs(loopDelta(other.s, frame.s, track.length)) < 12) continue;
      if (Math.hypot(other.x - x, other.z - z) < half - 0.45) {
        invade = true;
        break;
      }
    }
    if (!invade) return lat;
    lat += 0.3;
  }
  return lat;
}

export function loopDelta(s: number, gate: number, length: number): number {
  let delta = positiveMod(s, length) - positiveMod(gate, length);
  if (delta > length * 0.5) delta -= length;
  if (delta < -length * 0.5) delta += length;
  return delta;
}

/** 지금 위치에서 앞으로 처음 만나는 체크포인트 인덱스 (0, 0.25, 0.5, 0.75). */
export function checkpointCursor(length: number, s: number): number {
  const u = positiveMod(s, length);
  let best = 0;
  let bestAhead = length;
  for (let i = 0; i < CHECKPOINTS.length; i += 1) {
    const ahead = positiveMod(CHECKPOINTS[i] * length - u, length);
    if (ahead < 0.35) continue;
    if (ahead < bestAhead) {
      bestAhead = ahead;
      best = i;
    }
  }
  return best;
}

const sampleIndexMaps = new WeakMap<Frame[], Map<Frame, number>>();

function sampleIndexOf(samples: Frame[], sample: Frame): number {
  let map = sampleIndexMaps.get(samples);
  if (!map) {
    map = new Map(samples.map((item, index) => [item, index]));
    sampleIndexMaps.set(samples, map);
  }
  return map.get(sample) ?? 0;
}

export function projectNear(track: TrackRuntime, x: number, z: number, hintS?: number, kartY?: number, forwardX?: number, forwardZ?: number): Projection {
  const samples = track.samples;
  const count = samples.length;
  const hint = hintS === undefined ? undefined : positiveMod(hintS, track.length);
  let best = 0;
  let bestScore = Infinity;
  const yWeight = kartY === undefined ? 0 : 7.2;
  const scan = (from: number, to: number, useDeck: boolean, backM: number, aheadM: number): void => {
    for (let i = from; i <= to; i += 1) {
      const sample = samples[(i + count) % count];
      if (useDeck && kartY !== undefined && Math.abs(sample.y - kartY) > TRACK_DECK_Y_TOLERANCE) continue;
      const dy = kartY === undefined ? 0 : sample.y - kartY;
      const dist = (sample.x - x) ** 2 + dy * dy * yWeight + (sample.z - z) ** 2;
      const along = hint === undefined ? 0 : loopDelta(sample.s, hint, track.length);
      if (hint !== undefined && (along < -backM || along > aheadM)) continue;
      const heading = forwardX === undefined || forwardZ === undefined ? 0 : Math.max(0, -(forwardX * sample.tx + forwardZ * sample.tz)) * 28;
      const score = dist + along * along * 0.18 + heading;
      if (score < bestScore) {
        bestScore = score;
        best = (i + count) % count;
      }
    }
  };
  if (hint !== undefined) {
    const hintIndex = Math.round((hint / track.length) * count) % count;
    const tryWindow = (backM: number, aheadM: number): void => {
      const back = Math.max(4, Math.round((backM / track.length) * count));
      const ahead = Math.max(8, Math.round((aheadM / track.length) * count));
      scan(hintIndex - back, hintIndex + ahead, true, backM, aheadM);
      if (!Number.isFinite(bestScore)) scan(hintIndex - back, hintIndex + ahead, false, backM, aheadM);
    };
    tryWindow(16, 40);
    if (!Number.isFinite(bestScore)) tryWindow(28, 64);
    if (!Number.isFinite(bestScore)) {
      best = hintIndex;
      bestScore = 0;
    }
  } else {
    const nearby = gridFor(samples).nearby(x, z, 42, nearbyFrames);
    if (nearby.length > 0) {
      const consider = (sample: Frame, useDeck: boolean): void => {
        if (useDeck && kartY !== undefined && Math.abs(sample.y - kartY) > TRACK_DECK_Y_TOLERANCE) return;
        const dy = kartY === undefined ? 0 : sample.y - kartY;
        const dist = (sample.x - x) ** 2 + dy * dy * yWeight + (sample.z - z) ** 2;
        const heading = forwardX === undefined || forwardZ === undefined ? 0 : Math.max(0, -(forwardX * sample.tx + forwardZ * sample.tz)) * 28;
        const score = dist + heading;
        if (score < bestScore) {
          bestScore = score;
          best = sampleIndexOf(samples, sample);
        }
      };
      for (const sample of nearby) consider(sample, kartY !== undefined);
      if (!Number.isFinite(bestScore)) {
        for (const sample of nearby) consider(sample, false);
      }
    }
    if (!Number.isFinite(bestScore)) {
      scan(0, count - 1, kartY !== undefined, track.length, track.length);
      if (!Number.isFinite(bestScore)) scan(0, count - 1, false, track.length, track.length);
    }
  }

  let bestS = samples[best].s;
  let closest = Infinity;
  for (let offset = 0; offset >= -1; offset -= 1) {
    const index = (best + offset + count) % count;
    const a = samples[index];
    const b = samples[(index + 1) % count];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const abz = b.z - a.z;
    const ab2 = abx * abx + abz * abz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / ab2));
    const px = a.x + abx * t;
    const py = a.y + aby * t;
    const pz = a.z + abz * t;
    const dy = kartY === undefined ? 0 : py - kartY;
    const dist = (px - x) ** 2 + dy * dy * yWeight + (pz - z) ** 2;
    if (dist < closest) {
      closest = dist;
      let span = b.s - a.s;
      if (span < -track.length * 0.5) span += track.length;
      bestS = positiveMod(a.s + span * t, track.length);
    }
  }
  if (hint !== undefined && Math.abs(loopDelta(bestS, hint, track.length)) > 72) bestS = hint;
  const frame = frameAt(track, bestS);
  const lateral = (x - frame.x) * frame.nx + (z - frame.z) * frame.nz;
  return { frame, lateral, s: bestS };
}
