import * as THREE from "three";
import { TUTORIAL_TRACK_LENGTH } from "../../config/constants";

export type TutorialZoneKind =
  | "start"
  | "checkpoint"
  | "items"
  | "drift"
  | "tactics"
  | "pit"
  | "finish";

export interface TutorialZoneDef {
  id: string;
  kind: TutorialZoneKind;
  t0: number;
  t1: number;
  driftIndex?: 0 | 1;
  turn?: "left" | "right";
}

export interface TutorialZone extends TutorialZoneDef {
  s0: number;
  s1: number;
  length: number;
}

/**
 * Phase 2~4가 바로 참조하는 튜토리얼 구간 메타데이터.
 * t는 닫힌 스플라인 파라미터, s는 `resolveTutorialZones(length)`로 채운다.
 *
 * 0.00-0.14 출발 직선
 * 0.14-0.18 완만한 S + 아이템
 * 0.18-0.25 드리프트 코너 1 (~106m)
 * 0.25-0.38 연결 직선 (피트 0.30)
 * 0.38-0.44 드리프트 코너 2 (~84m)
 * 0.44-0.69 전술 직선~완커브
 * 0.74-0.89 피트 직선 (피트 0.85)
 * 0.94-1.00 피니시 직선 (피트 0.94)
 */
export const TUTORIAL_ZONE_DEFS: readonly TutorialZoneDef[] = [
  { id: "start", kind: "start", t0: 0.0, t1: 0.138 },
  { id: "checkpoint-1", kind: "checkpoint", t0: 0.07, t1: 0.13 },
  { id: "items", kind: "items", t0: 0.138, t1: 0.176 },
  { id: "checkpoint-2", kind: "checkpoint", t0: 0.145, t1: 0.174 },
  { id: "drift-1", kind: "drift", t0: 0.176, t1: 0.252, driftIndex: 0, turn: "left" },
  { id: "drift-2", kind: "drift", t0: 0.378, t1: 0.442, driftIndex: 1, turn: "left" },
  { id: "tactics", kind: "tactics", t0: 0.445, t1: 0.69 },
  { id: "checkpoint-skills", kind: "checkpoint", t0: 0.52, t1: 0.62 },
  { id: "pit", kind: "pit", t0: 0.742, t1: 0.89 },
  { id: "checkpoint-pit", kind: "checkpoint", t0: 0.78, t1: 0.86 },
  { id: "finish", kind: "finish", t0: 0.938, t1: 1 },
  { id: "checkpoint-finish", kind: "checkpoint", t0: 0.95, t1: 0.992 },
];

export const TUTORIAL_ZONES = TUTORIAL_ZONE_DEFS;

function vec(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x, y, z);
}

function pushLine(
  out: THREE.Vector3[],
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y0: number,
  y1: number,
  steps: number,
): void {
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    out.push(vec(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t));
  }
}

function pushArc(
  out: THREE.Vector3[],
  cx: number,
  cz: number,
  radius: number,
  a0: number,
  a1: number,
  y: number,
  steps: number,
): void {
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const a = a0 + (a1 - a0) * t;
    out.push(vec(cx + Math.cos(a) * radius, y, cz + Math.sin(a) * radius));
  }
}

/**
 * 순환형 1바퀴 훈련 코스.
 * 남쪽 출발 직선 → 완만 S → 대형 좌회전 드리프트 2연속 → 북쪽 전술 → 서쪽 피트 직선 → 피니시.
 * x/z만 이후 `fitLength`로 `TUTORIAL_TRACK_LENGTH`에 맞춘다.
 */
export function tutorialPoints(): THREE.Vector3[] {
  // CCW: 남쪽 +X 출발 → 동쪽 드리프트 2연속 → 북쪽 전술 → 서쪽 피트 → 남쪽 피니시.
  const southZ = -268;
  const northZ = 292;
  const westX = -412;
  const eastX = 428;
  const driftR = 98;
  const cornerR = 54;
  const startX = -188;
  const driftEnterX = eastX - driftR;
  const points: THREE.Vector3[] = [vec(startX, 0, southZ)];

  // 1. 출발·기본 주행 직선. 피트 0.16·0.30이 직선에 앉도록 길게 둔다.
  const sEndX = 214;
  pushLine(points, startX, southZ, sEndX, southZ, 0, 0, 14);

  // 2. 완만한 S. 드리프트 진입점(driftEnterX, southZ)으로만 전진한다.
  pushLine(points, sEndX, southZ, sEndX + 28, southZ + 7, 0, 0.22, 4);
  pushLine(points, sEndX + 28, southZ + 7, sEndX + 56, southZ + 14, 0.22, 0.48, 4);
  pushLine(points, sEndX + 56, southZ + 14, sEndX + 84, southZ + 6, 0.48, 0.26, 4);
  pushLine(points, sEndX + 84, southZ + 6, driftEnterX, southZ, 0.26, 0.06, 4);

  // 3-a. 드리프트 코너 1: +X → +Z, 반경 98m
  pushArc(points, eastX - driftR, southZ + driftR, driftR, -Math.PI / 2, 0, 0.08, 14);

  // 연결 직선
  const linkZ0 = southZ + driftR;
  const linkZ1 = northZ - driftR;
  pushLine(points, eastX, linkZ0, eastX, linkZ1, 0.08, 0.08, 5);

  // 3-b. 드리프트 코너 2: +Z → -X, 반경 98m
  pushArc(points, eastX - driftR, northZ - driftR, driftR, 0, Math.PI / 2, 0.12, 14);

  // 4. 전술 훈련: 서쪽 직선 + 완만한 커브
  const tacX0 = eastX - driftR;
  const tacX1 = westX + cornerR + 92;
  pushLine(points, tacX0, northZ, tacX0 - 70, northZ + 9, 0.12, 0.7, 4);
  pushLine(points, tacX0 - 70, northZ + 9, tacX0 - 150, northZ - 7, 0.7, 0.95, 4);
  pushLine(points, tacX0 - 150, northZ - 7, tacX1, northZ, 0.95, 0.18, 5);

  // 북서 코너: -X → -Z
  pushArc(points, westX + cornerR, northZ - cornerR, cornerR, Math.PI / 2, Math.PI, 0.06, 8);

  // 5. 피트 갈림길 직선 (남쪽 진행)
  pushLine(points, westX, northZ - cornerR, westX, southZ + cornerR, 0.06, 0, 12);

  // 남서 코너: -Z → +X
  pushArc(points, westX + cornerR, southZ + cornerR, cornerR, Math.PI, Math.PI * 1.5, 0, 8);

  // 6. 피니시 직선 → 출발점 (+X)
  pushLine(points, westX + cornerR, southZ, startX, southZ, 0, 0, 8);

  return points;
}

export function tutorialZones(): {
  id: string;
  t0: number;
  t1: number;
  kind: "start" | "straight" | "sweeper" | "hairpin" | "chicane" | "hill" | "tunnel" | "bridge" | "canyon" | "finish";
  surface: "asphalt" | "stone" | "dirt" | "wood";
}[] {
  return [
    { id: "t-start", t0: 0, t1: 0.138, kind: "start", surface: "asphalt" },
    { id: "t-s", t0: 0.138, t1: 0.176, kind: "sweeper", surface: "asphalt" },
    { id: "t-drift", t0: 0.176, t1: 0.442, kind: "sweeper", surface: "asphalt" },
    { id: "t-tactics", t0: 0.445, t1: 0.69, kind: "straight", surface: "asphalt" },
    { id: "t-pit", t0: 0.742, t1: 0.89, kind: "straight", surface: "asphalt" },
    { id: "t-finish", t0: 0.938, t1: 1, kind: "finish", surface: "asphalt" },
  ];
}

export function resolveTutorialZones(length = TUTORIAL_TRACK_LENGTH): TutorialZone[] {
  return TUTORIAL_ZONE_DEFS.map((zone) => {
    const s0 = zone.t0 * length;
    const s1 = zone.t1 * length;
    const span = zone.t0 <= zone.t1 ? zone.t1 - zone.t0 : 1 - zone.t0 + zone.t1;
    return { ...zone, s0, s1, length: span * length };
  });
}

export function tutorialZoneById(id: string, length = TUTORIAL_TRACK_LENGTH): TutorialZone | null {
  return resolveTutorialZones(length).find((zone) => zone.id === id) ?? null;
}
