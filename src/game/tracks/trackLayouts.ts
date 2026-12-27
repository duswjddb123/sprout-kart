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
  const deck = 13.8;
  return [
    ...start,
    vec(262, 0.15, -150),
    vec(284, 2.4, -126),
    vec(298, 5.6, -98),
    vec(304, 9.0, -70),
    vec(298, 11.8, -44),
    vec(278, deck, -24),
    vec(242, deck, -10),
    vec(196, deck, -4),
    vec(146, deck, -2),
    vec(96, deck, -2),
    vec(46, deck, -4),
    vec(8, deck, -8),
    vec(-28, deck, -14),
    vec(-62, deck, -20),
    vec(-94, deck, -26),
    vec(-124, deck, -32),
    vec(-150, 11.6, -42),
    vec(-170, 8.8, -54),
    vec(-184, 6.0, -68),
    vec(-190, 3.2, -84),
    vec(-186, 0.8, -100),
    vec(-168, 0, -112),
    vec(-136, 0, -116),
    vec(-98, 0, -112),
    vec(-58, 0, -100),
    vec(-18, 0, -84),
    vec(18, 0, -62),
    vec(48, 0, -36),
    vec(70, 0, -12),
    vec(84, 0, -2),
    vec(78, 0, 26),
    vec(66, 1.8, 48),
    vec(48, 4.4, 70),
    vec(26, 7.4, 90),
    vec(0, 10.4, 104),
    vec(-30, 12.6, 114),
    vec(-64, deck, 118),
    vec(-104, deck, 118),
    vec(-144, deck, 114),
    vec(-184, deck, 106),
    vec(-220, deck, 94),
    vec(-252, deck, 80),
    vec(-280, deck, 64),
    vec(-304, 11.6, 46),
    vec(-322, 8.8, 26),
    vec(-332, 6.0, 4),
    vec(-332, 3.2, -16),
    vec(-320, 0.8, -32),
    vec(-294, 0, -40),
    vec(-258, 0, -32),
    vec(-220, 0, -12),
    vec(-186, 0, 16),
    vec(-158, 0, 48),
    vec(-140, 0, 82),
    vec(-130, 0, 108),
    vec(-132, 0, 140),
    vec(-156, -0.2, 166),
    vec(-194, -0.4, 172),
    vec(-230, 0, 154),
    vec(-254, 0, 118),
    vec(-266, 0, 74),
    vec(-272, 0, 26),
    vec(-274, 0, -26),
    vec(-272, 0, -78),
    vec(-276, 0, -128),
    vec(-286, 0, -166),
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
    { id: "d-start", t0: 0, t1: 0.18, kind: "start", surface: "asphalt" },
    { id: "d-climb1", t0: 0.18, t1: 0.26, kind: "hill", surface: "asphalt" },
    { id: "d-bridge1", t0: 0.26, t1: 0.38, kind: "bridge", surface: "asphalt" },
    { id: "d-under1", t0: 0.38, t1: 0.5, kind: "sweeper", surface: "asphalt" },
    { id: "d-bridge2", t0: 0.5, t1: 0.62, kind: "bridge", surface: "asphalt" },
    { id: "d-under2", t0: 0.62, t1: 0.72, kind: "sweeper", surface: "asphalt" },
    { id: "d-tunnel", t0: 0.72, t1: 0.84, kind: "tunnel", surface: "stone" },
    { id: "d-finish", t0: 0.84, t1: 1, kind: "finish", surface: "asphalt" },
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
