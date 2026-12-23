import * as THREE from "three";
import { TRACK_LENGTH, type TrackId } from "../../config/constants";
import { tutorialPoints, tutorialZones } from "./tutorialLayout";

export type RoadSurfaceKind = "asphalt" | "stone" | "dirt" | "wood";
export type TrackZoneKind = "start" | "straight" | "sweeper" | "hairpin" | "chicane" | "hill" | "tunnel" | "bridge" | "canyon" | "finish";

export interface TrackZone {
  id: string;
  t0: number;
  t1: number;
  kind: TrackZoneKind;
  surface: RoadSurfaceKind;
}

export interface TrackLayout {
  id: TrackId;
  roadWidth: number;
  points: THREE.Vector3[];
  zones: TrackZone[];
  sharedStart: boolean;
}

export const SHARED_START_X0 = -120;
export const SHARED_START_Z = -168;
export const SHARED_START_LEN = 350;
export const SHARED_FINISH_X0 = -280;
export const SHARED_FINISH_LEN = 160;
export const SHARED_START_BLEND_M = 22;

function vec(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x, y, z);
}

function sharedStartFinish(): { start: THREE.Vector3[]; finish: THREE.Vector3[] } {
  const y = 0;
  const z = SHARED_START_Z;
  return {
    start: [
      vec(-120, y, z),
      vec(-60, y, z),
      vec(0, y, z),
      vec(60, y, z),
      vec(120, y, z),
      vec(180, y, z),
      vec(230, y, z),
    ],
    finish: [
      vec(-280, y, z),
      vec(-230, y, z),
      vec(-180, y, z),
      vec(-145, y, z),
    ],
  };
}

function villagePoints(): THREE.Vector3[] {
  const { start, finish } = sharedStartFinish();
  return [
    ...start,
    vec(262, 0, -138),
    vec(286, 0.3, -92),
    vec(292, 1.0, -38),
    vec(278, 2.6, 16),
    vec(246, 5.0, 64),
    vec(200, 6.6, 100),
    vec(144, 7.0, 120),
    vec(84, 4.8, 124),
    vec(28, 2.0, 110),
    vec(-18, 0.3, 82),
    vec(-54, 0, 46),
    vec(-86, 0, 12),
    vec(-122, 0, 22),
    vec(-156, 0, 54),
    vec(-192, 0, 82),
    vec(-226, 0.3, 74),
    vec(-252, 0.6, 36),
    vec(-262, 0.3, -8),
    vec(-256, 0.6, -52),
    vec(-236, 1.2, -92),
    vec(-248, 0.6, -128),
    vec(-268, 0.2, -152),
    vec(-286, 0, -166),
    ...finish,
  ];
}

function desertPoints(): THREE.Vector3[] {
  const { start, finish } = sharedStartFinish();
  return [
    ...start,
    vec(268, 0, -136),
    vec(300, 1.6, -86),
    vec(314, 5.2, -26),
    vec(306, 7.6, 34),
    vec(276, 6.8, 86),
    vec(228, 2.8, 122),
    vec(164, 0, 140),
    vec(94, 0, 144),
    vec(24, 0, 144),
    vec(-46, 0, 144),
    vec(-116, 0, 142),
    vec(-174, 0.2, 128),
    vec(-214, 0.8, 96),
    vec(-228, 1.0, 52),
    vec(-200, 0.8, 18),
    vec(-150, 0.3, 8),
    vec(-96, 0, 6),
    vec(-46, 0, -2),
    vec(-16, -0.5, -28),
    vec(-40, -0.3, -58),
    vec(-90, 0, -70),
    vec(-146, 0, -70),
    vec(-196, 0, -78),
    vec(-236, 0, -104),
    vec(-258, 0, -136),
    vec(-272, 0, -158),
    ...finish,
  ];
}

function minePoints(): THREE.Vector3[] {
  const { start, finish } = sharedStartFinish();
  return [
    ...start,
    vec(258, 0.3, -142),
    vec(282, 1.6, -104),
    vec(270, 2.4, -62),
    vec(232, 1.2, -34),
    vec(194, 0.2, -10),
    vec(184, 0, 26),
    vec(212, 0.2, 56),
    vec(236, -1.8, 90),
    vec(220, -4.4, 124),
    vec(178, -5.6, 144),
    vec(128, -5.6, 148),
    vec(78, -4.4, 136),
    vec(34, -2.0, 116),
    vec(-10, 0, 110),
    vec(-54, 0, 106),
    vec(-96, 1.0, 86),
    vec(-128, 3.4, 52),
    vec(-146, 5.0, 12),
    vec(-142, 5.0, -28),
    vec(-124, 2.4, -62),
    vec(-156, 0.4, -96),
    vec(-198, 0, -118),
    vec(-238, 0, -136),
    vec(-268, 0, -152),
    vec(-286, 0, -166),
    ...finish,
  ];
}

function villageZones(): TrackZone[] {
  return [
    { id: "v-start", t0: 0, t1: 0.18, kind: "start", surface: "asphalt" },
    { id: "v-east", t0: 0.18, t1: 0.32, kind: "sweeper", surface: "asphalt" },
    { id: "v-hill", t0: 0.32, t1: 0.46, kind: "hill", surface: "stone" },
    { id: "v-s", t0: 0.46, t1: 0.68, kind: "sweeper", surface: "asphalt" },
    { id: "v-meadow", t0: 0.68, t1: 0.86, kind: "straight", surface: "dirt" },
    { id: "v-finish", t0: 0.86, t1: 1, kind: "finish", surface: "asphalt" },
  ];
}

function desertZones(): TrackZone[] {
  return [
    { id: "d-start", t0: 0, t1: 0.16, kind: "start", surface: "asphalt" },
    { id: "d-mesa", t0: 0.16, t1: 0.32, kind: "hill", surface: "stone" },
    { id: "d-back", t0: 0.32, t1: 0.52, kind: "straight", surface: "asphalt" },
    { id: "d-hair1", t0: 0.52, t1: 0.64, kind: "hairpin", surface: "asphalt" },
    { id: "d-hair2", t0: 0.64, t1: 0.76, kind: "hairpin", surface: "asphalt" },
    { id: "d-canyon", t0: 0.76, t1: 0.88, kind: "canyon", surface: "stone" },
    { id: "d-finish", t0: 0.88, t1: 1, kind: "finish", surface: "asphalt" },
  ];
}

function mineZones(): TrackZone[] {
  return [
    { id: "m-start", t0: 0, t1: 0.16, kind: "start", surface: "asphalt" },
    { id: "m-hair", t0: 0.16, t1: 0.32, kind: "hairpin", surface: "asphalt" },
    { id: "m-chicane", t0: 0.32, t1: 0.42, kind: "chicane", surface: "stone" },
    { id: "m-tunnel", t0: 0.42, t1: 0.56, kind: "tunnel", surface: "stone" },
    { id: "m-bridge", t0: 0.56, t1: 0.7, kind: "bridge", surface: "wood" },
    { id: "m-gallery", t0: 0.7, t1: 0.78, kind: "tunnel", surface: "stone" },
    { id: "m-exit", t0: 0.78, t1: 0.86, kind: "straight", surface: "asphalt" },
    { id: "m-finish", t0: 0.86, t1: 1, kind: "finish", surface: "asphalt" },
  ];
}

export function layoutFor(id: TrackId): TrackLayout | null {
  if (id === "village") {
    return { id, roadWidth: 15.6, points: villagePoints(), zones: villageZones(), sharedStart: true };
  }
  if (id === "forest") {
    return { id, roadWidth: 17, points: desertPoints(), zones: desertZones(), sharedStart: true };
  }
  if (id === "mine") {
    return { id, roadWidth: 14, points: minePoints(), zones: mineZones(), sharedStart: true };
  }
  if (id === "tutorial") {
    return { id, roadWidth: 16.8, points: tutorialPoints(), zones: tutorialZones(), sharedStart: false };
  }
  return null;
}

export function zoneAt(zones: TrackZone[], t: number): TrackZone | null {
  const u = ((t % 1) + 1) % 1;
  for (const zone of zones) {
    if (zone.t0 <= zone.t1) {
      if (u >= zone.t0 && u <= zone.t1) return zone;
    } else if (u >= zone.t0 || u <= zone.t1) return zone;
  }
  return zones[0] ?? null;
}

export function surfaceAt(zones: TrackZone[], t: number): RoadSurfaceKind {
  return zoneAt(zones, t)?.surface ?? "asphalt";
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function restampRange(
  samples: { s: number; x: number; y: number; z: number }[],
  s0: number,
  s1: number,
  blendInner: "start" | "end",
  pointAt: (along: number) => { x: number; y: number; z: number },
): void {
  const span = Math.max(0.001, s1 - s0);
  for (const sample of samples) {
    if (sample.s < s0 || sample.s > s1) continue;
    const along = sample.s - s0;
    const target = pointAt(along);
    const inner = blendInner === "end" ? span - along : along;
    const blend = inner < SHARED_START_BLEND_M ? inner / SHARED_START_BLEND_M : 1;
    sample.x = lerp(sample.x, target.x, blend);
    sample.y = lerp(sample.y, target.y, blend);
    sample.z = lerp(sample.z, target.z, blend);
  }
}

/** 3개 맵의 출발·피니시 직선을 동일 규격으로 다시 찍는다. */
export function restampSharedStartFinish(
  samples: { s: number; x: number; y: number; z: number }[],
  length: number,
): void {
  restampRange(samples, 0, SHARED_START_LEN, "end", (along) => ({
    x: SHARED_START_X0 + along,
    y: 0,
    z: SHARED_START_Z,
  }));
  restampRange(samples, Math.max(0, length - SHARED_FINISH_LEN), length, "start", (along) => ({
    x: SHARED_FINISH_X0 + along,
    y: 0,
    z: SHARED_START_Z,
  }));
}

/** 공통 출발·피니시를 고정한 채 고유 구간만 늘리거나 줄여 목표 길이에 맞춘다. */
export function warpSharedBodyToLength(
  samples: { s: number; x: number; y: number; z: number }[],
  length: number,
  target = TRACK_LENGTH,
): void {
  if (Math.abs(length - target) < 1.5) return;
  const s0 = SHARED_START_LEN;
  const s1 = Math.max(s0 + 40, length - SHARED_FINISH_LEN);
  const body = samples.filter((sample) => sample.s >= s0 && sample.s <= s1);
  if (body.length < 4) return;
  const startX = body[0].x;
  const startZ = body[0].z;
  const endX = body[body.length - 1].x;
  const endZ = body[body.length - 1].z;
  let cx = 0;
  let cz = 0;
  for (const sample of body) {
    cx += sample.x;
    cz += sample.z;
  }
  cx /= body.length;
  cz /= body.length;
  let bodyLen = 0;
  for (let i = 1; i < body.length; i += 1) {
    bodyLen += Math.hypot(body[i].x - body[i - 1].x, body[i].z - body[i - 1].z);
  }
  const targetBody = Math.max(80, target - SHARED_START_LEN - SHARED_FINISH_LEN);
  const scale = targetBody / Math.max(1, bodyLen);
  for (const sample of body) {
    sample.x = cx + (sample.x - cx) * scale;
    sample.z = cz + (sample.z - cz) * scale;
  }
  const dx0 = startX - body[0].x;
  const dz0 = startZ - body[0].z;
  const dx1 = endX - body[body.length - 1].x;
  const dz1 = endZ - body[body.length - 1].z;
  const span = Math.max(1, s1 - s0);
  for (const sample of body) {
    const u = (sample.s - s0) / span;
    sample.x += dx0 * (1 - u) + dx1 * u;
    sample.z += dz0 * (1 - u) + dz1 * u;
  }
}

export function countLayoutCorners(samples: { tx: number; tz: number }[]): number {
  let corners = 0;
  let turning = false;
  for (let i = 0; i < samples.length; i += 6) {
    const a = samples[i];
    const b = samples[(i + 8) % samples.length];
    const cross = a.tx * b.tz - a.tz * b.tx;
    const hard = Math.abs(cross) > 0.18;
    if (hard && !turning) corners += 1;
    turning = hard;
  }
  return corners;
}
