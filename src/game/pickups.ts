import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  CLOVER_DENSITY_BOOST,
  CLOVER_DISAPPEAR_ON_PICKUP,
  CLOVER_RESPAWN_SEC,
  CLOVER_SPAWN_MULTIPLIER,
  KART_WIDTH,
  ROSE_COUNT_MULTIPLIER,
  ROSE_RESPAWN_SEC,
  SHORTCUT_HALF_WIDTH,
  ITEM_CLEAR_M,
  ITEM_FOOTPRINT_M,
  ITEM_RADIUS_M,
  CLOVER_MAGNET_KM,
  CLOVER_ROSE_DROP_LIFE_SEC,
  CLOVER_ROSE_DROP_IMMUNE_SEC,
  giftPickupReach,
  kartMeters,
} from "../config/constants";
import { positiveMod } from "./math";
import { frameAt, loopDelta, pitAt, pitBlocksGift, type TrackRuntime } from "./tracks/trackData";
import { iceLoopWorldPoint } from "./tracks/iceLoop";
import { DESERT_ITEM_LIFT, desertRoadBasis } from "./tracks/desertDecor";
import { resolveTutorialZones } from "./tracks/tutorialLayout";
import { TUTORIAL_CLOVER_GIFT_CAP, TUTORIAL_CLOVER_LANE_SPACING_M, TUTORIAL_CLOVER_LANE_ROW_LAT_M } from "./tutorialSteps";
import { wallPenetration } from "./solidWalls";
import type { KartBody } from "./physics";
import { finishInstances, hideInstance } from "./gpuResources";

export type RoadGift = "clover" | "rose";

export { ITEM_CLEAR_M, ITEM_FOOTPRINT_M, ITEM_RADIUS_M, giftPickupReach };

interface Gift {
  id: string;
  kind: RoadGift;
  mesh: THREE.Group;
  floater: THREE.Group;
  x: number;
  z: number;
  s: number;
  lateral: number;
  baseY: number;
  pop: number;
  restScale: number;
  active: boolean;
  respawn: number;
  dropOwner: string;
  dropLife: number;
  dropImmune: number;
}

export interface PickupField {
  object: THREE.Group;
  update: (time: number, dt: number, camX?: number, camZ?: number) => void;
  gather: (kartId: string, x: number, y: number, z: number, kartRadius: number, cloverBonus?: number) => RoadGift[];
  listActive: () => { kind: RoadGift; x: number; y: number; z: number }[];
  countActiveClovers: () => number;
  respawnClovers: () => void;
  spawnAssistClovers: (track: TrackRuntime, s: number, count: number) => void;
  spawnTutorialCloverLane: (track: TrackRuntime, s: number, count: number) => void;
  placeCenterRose: (s: number) => void;
  expandTutorialClovers: () => void;
  dropRewardRoses: (ownerId: string, spots: readonly { s: number; lateral: number }[]) => { s: number; lateral: number; x: number; y: number; z: number }[];
  pullMagnetClovers: (x: number, z: number, dt: number) => void;
  clearRewardDrops: () => void;
  reset: () => void;
  dispose: () => void;
}

/** Phase 3 슈퍼 클로버 자석이 켜질 때만 반경을 넓힌다. 기본은 0. */
export function getCloverPickupBonusRadius(kart: KartBody): number {
  return kart.cloverMagnetTimer > 0 ? kartMeters(CLOVER_MAGNET_KM) : 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildPickups(track: TrackRuntime): PickupField {
  const root = new THREE.Group();
  const gifts: Gift[] = [];
  if (track.def.id === "tutorial") {
    placeTutorialGifts(root, gifts, track);
    return createPickupField(root, gifts, track);
  }
  placeRaceGifts(root, gifts, track);
  return createPickupField(root, gifts, track);
}

function placeRaceGifts(root: THREE.Group, gifts: Gift[], track: TrackRuntime): void {
  const spacing = 42;
  const count = Math.floor(track.length / spacing);
  let placed = 0;
  let baseRoses = 0;
  let cloverBefore = 0;
  for (let i = 0; i < count; i += 1) {
    const s = (i + 0.5) * spacing;
    if (pitAt(track, s)) continue;
    const along = wrapS(track, s);
    if (along < 48 || track.length - along < 48) continue;
    const rose = placed % 3 === 2;
    placed += 1;
    if (rose) baseRoses += 1;
    else cloverBefore += 1;
  }
  const roseTarget = Math.round(baseRoses * ROSE_COUNT_MULTIPLIER);
  const cloverNow = Math.round(cloverBefore * CLOVER_SPAWN_MULTIPLIER);
  const cloverTarget = Math.round(cloverNow * CLOVER_DENSITY_BOOST);
  placeRoses(root, gifts, track, roseTarget);
  placeClovers(root, gifts, track, cloverTarget);
}

function placeRoses(root: THREE.Group, gifts: Gift[], track: TrackRuntime, roseTarget: number): void {
  const rand = mulberry32(Math.round(track.length) ^ track.def.id.length * 997);
  const spread = Math.max(4, track.def.roadHalfWidth - 3.2);
  const gap = KART_WIDTH * 2.6;
  let roses = 0;
  let guard = 0;
  while (roses < roseTarget && guard < roseTarget * 12) {
    guard += 1;
    const pattern = roses % 3;
    const s = 80 + rand() * (track.length - 160);
    if (pitBlocksGift(track, s)) continue;
    if (pattern === 2 && roses + 1 < roseTarget) {
      const half = gap * 0.5 + 0.35;
      const idA = `rose-${roses}`;
      const idB = `rose-${roses + 1}`;
      const okA = tryAddGift(root, gifts, track, "rose", idA, s, -half);
      const okB = okA && tryAddGift(root, gifts, track, "rose", idB, s, half);
      if (okA && okB) roses += 2;
      else if (okA) dropGift(gifts, idA);
      continue;
    }
    const frame = frameAt(track, s);
    const ahead = frameAt(track, s + 36);
    const cross = frame.tx * ahead.tz - frame.tz * ahead.tx;
    const inside = cross < 0 ? 1 : -1;
    const lateral = pattern === 0 ? (roses % 2 === 0 ? -spread * 0.7 : spread * 0.7) : inside * spread * 0.55;
    const center = pattern === 0 && roses % 3 === 2 ? 0 : lateral;
    if (tryAddGift(root, gifts, track, "rose", `rose-${roses}`, s, pattern === 0 ? (roses % 3 === 1 ? 0 : center) : center)) {
      roses += 1;
    }
  }
  if (track.shortcut) {
    for (const u of [0.38, 0.62]) addShortcutRose(root, gifts, track, u, `rose-cut-${u}`);
  }
}

function placeClovers(root: THREE.Group, gifts: Gift[], track: TrackRuntime, cloverTarget: number): number {
  const safeLat = Math.max(1.1, track.def.roadHalfWidth - ITEM_CLEAR_M);
  let cloverPlaced = 0;
  const tryPlace = (s: number, lateral: number): boolean => {
    if (cloverPlaced >= cloverTarget) return false;
    if (!tryAddGift(root, gifts, track, "clover", `clover-${cloverPlaced}`, s, clampLat(lateral, safeLat))) return false;
    cloverPlaced += 1;
    return true;
  };
  let s = 64;
  let guard = 0;
  while (cloverPlaced < cloverTarget && guard < cloverTarget * 18) {
    guard += 1;
    const along = wrapS(track, s);
    if (along < 64 || track.length - along < 56 || pitBlocksGift(track, along) || nearPitMouth(track, along)) {
      s += 8;
      if (s > track.length + 64) break;
      continue;
    }
    const turn = turnAmount(track, along);
    const side = turnSign(track, along);
    const lane = Math.min(safeLat * 0.72, 3.1);
    if (turn < 0.1) {
      tryPlace(along, -lane);
      tryPlace(along + 7.2, 0);
      tryPlace(along + 14.4, lane);
      s += 26;
    } else {
      tryPlace(along, side * lane);
      tryPlace(along + 8, 0);
      tryPlace(along + 16, -side * lane);
      s += 28;
    }
  }
  if (cloverPlaced < cloverTarget) {
    for (let i = 0; i < cloverTarget * 10 && cloverPlaced < cloverTarget; i += 1) {
      const along = 64 + ((i + 0.5) / (cloverTarget * 2)) * (track.length - 128);
      const lateral = ((i % 5) - 2) * (safeLat / 2.6);
      tryPlace(along, lateral);
    }
  }
  return cloverPlaced;
}

function restoreTutorialClovers(gifts: Gift[], track: TrackRuntime): void {
  const zones = resolveTutorialZones(track.length);
  const items = zones.find((zone) => zone.id === "items");
  const drift = zones.find((zone) => zone.id === "drift-1");
  if (!items || !drift) return;
  const start = items.s0 + 2;
  const end = Math.max(start + 36, drift.s0 - 6);
  const span = end - start;
  const weave = [-2.6, 2.6, -2.4, 2.5, 0, -2.5, 2.4];
  for (let i = 0; i < 7; i += 1) {
    const gift = gifts.find((item) => item.id === `tut-clover-${i}`);
    if (!gift) continue;
    relocateGift(gift, track, start + ((i + 0.5) / 7) * span, weave[i] ?? 0);
  }
}

function placeTutorialGifts(root: THREE.Group, gifts: Gift[], track: TrackRuntime): void {
  const zones = resolveTutorialZones(track.length);
  const items = zones.find((zone) => zone.id === "items");
  const drift = zones.find((zone) => zone.id === "drift-1");
  if (!items || !drift) return;
  const start = items.s0 + 2;
  const end = Math.max(start + 36, drift.s0 - 6);
  const span = end - start;
  const weave = [-2.6, 2.6, -2.4, 2.5, 0, -2.5, 2.4];
  for (let i = 0; i < 7; i += 1) {
    const s = start + ((i + 0.5) / 7) * span;
    if (!tryAddGift(root, gifts, track, "clover", `tut-clover-${i}`, s, weave[i] ?? 0, true)) {
      tryAddGift(root, gifts, track, "clover", `tut-clover-${i}`, s + 1.6, -(weave[i] ?? 0), true);
    }
  }
  const roses: { t: number; lat: number }[] = [
    { t: 0.12, lat: 3.6 },
    { t: 0.36, lat: -3.6 },
    { t: 0.62, lat: 3.5 },
    { t: 0.86, lat: -3.5 },
  ];
  roses.forEach((rose, index) => {
    if (!tryAddGift(root, gifts, track, "rose", `tut-rose-${index}`, start + rose.t * span, rose.lat, true)) {
      tryAddGift(root, gifts, track, "rose", `tut-rose-${index}`, start + rose.t * span + 2.2, -rose.lat, true);
    }
  });
}

function createPickupField(root: THREE.Group, gifts: Gift[], track: TrackRuntime): PickupField {
  const foundBuf: RoadGift[] = [];
  const activeBuf: { kind: RoadGift; x: number; y: number; z: number }[] = [];
  ensureGiftBatches(root);
  return {
    object: root,
    update(time, dt, camX, camZ) {
      for (const gift of gifts) {
        if (gift.dropLife > 0) {
          gift.dropLife = Math.max(0, gift.dropLife - dt);
          gift.dropImmune = Math.max(0, gift.dropImmune - dt);
          if (gift.dropLife <= 0) {
            gift.active = false;
            gift.mesh.visible = false;
            gift.floater.visible = false;
            continue;
          }
        }
        if (!gift.active) {
          if (gift.dropOwner) {
            gift.mesh.visible = false;
            continue;
          }
          gift.respawn = Math.max(0, gift.respawn - dt);
          if (gift.respawn === 0) {
            gift.active = true;
            gift.pop = gift.kind === "clover" ? 0.18 : 0.28;
            gift.floater.scale.setScalar(gift.restScale * (gift.kind === "clover" ? 0.1 : 0.05));
          }
        }
        const ready = gift.active;
        gift.floater.visible = ready;
        gift.mesh.children[1].visible = ready;
        gift.mesh.visible = ready;
        if (ready) {
          const far = camX !== undefined && camZ !== undefined && (gift.x - camX) * (gift.x - camX) + (gift.z - camZ) * (gift.z - camZ) > 80 * 80;
          if (!far) {
            gift.floater.position.y = (0.5 + 0.5 * Math.sin(time * 3 + gift.x)) * 0.08;
            gift.floater.rotation.y = time * (gift.kind === "clover" ? 1.4 : 0.8);
          }
        }
        if (gift.pop > 0) {
          gift.pop = Math.max(0, gift.pop - dt);
          const span = gift.kind === "clover" ? 0.18 : 0.28;
          const k = 1 - gift.pop / span;
          const bounce = gift.kind === "clover" ? (k < 0.55 ? 0.1 + 0.9 * (k / 0.55) : 1) : Math.min(1, k);
          gift.floater.scale.setScalar(gift.restScale * bounce);
        }
      }
      syncGiftBatches(root, gifts);
    },
    gather(_kartId, x, y, z, kartRadius, cloverBonus = 0) {
      foundBuf.length = 0;
      for (const gift of gifts) {
        const dist = Math.hypot(gift.x - x, gift.baseY - y, gift.z - z);
        let reach = gift.kind === "clover" ? giftPickupReach(kartRadius, 0) : giftPickupReach(kartRadius);
        if (gift.kind === "clover" && cloverBonus > 0) reach = Math.max(reach, cloverBonus);
        if (dist > reach) continue;
        if (gift.kind === "rose" && gift.dropOwner === _kartId && gift.dropImmune > 0) continue;
        if (gift.kind === "clover") {
          if (!gift.active) continue;
          if (CLOVER_DISAPPEAR_ON_PICKUP) {
            gift.active = false;
            gift.respawn = track.def.id === "tutorial" ? 0.28 : CLOVER_RESPAWN_SEC;
            gift.floater.visible = false;
            gift.mesh.children[1].visible = false;
          }
          foundBuf.push("clover");
          continue;
        }
        if (!gift.active) continue;
        gift.active = false;
        gift.respawn = gift.dropOwner ? 0 : ROSE_RESPAWN_SEC;
        if (gift.dropOwner) gift.dropLife = 0;
        gift.floater.visible = false;
        gift.mesh.children[1].visible = false;
        foundBuf.push("rose");
      }
      return foundBuf;
    },
    listActive() {
      let n = 0;
      for (const gift of gifts) {
        if (!gift.active) continue;
        const slot = activeBuf[n] ?? (activeBuf[n] = { kind: gift.kind, x: gift.x, y: gift.baseY, z: gift.z });
        slot.kind = gift.kind;
        slot.x = gift.x;
        slot.y = gift.baseY;
        slot.z = gift.z;
        n += 1;
      }
      activeBuf.length = n;
      return activeBuf;
    },
    countActiveClovers() {
      let count = 0;
      for (const gift of gifts) {
        if (gift.kind === "clover" && gift.active) count += 1;
      }
      return count;
    },
    respawnClovers() {
      for (const gift of gifts) {
        if (gift.kind !== "clover" || gift.active) continue;
        gift.active = true;
        gift.respawn = 0;
        gift.pop = 0.18;
        gift.floater.visible = true;
        gift.mesh.visible = true;
        gift.mesh.children[1].visible = true;
        gift.floater.scale.setScalar(gift.restScale);
      }
    },
    spawnAssistClovers(_track, s, count) {
      const need = Math.max(0, Math.min(12, Math.floor(count)));
      if (need <= 0) return;
      const weave = [-1.8, 1.8, 0, -2.2, 2.2, -1.2, 1.2, -1.6, 1.6, 0, -2, 2];
      const ahead0 = wrapS(track, s);
      let spawned = 0;
      const take = (gift: Gift): void => {
        const s = ahead0 + 8 + spawned * 6.2;
        const lateral = weave[spawned] ?? 0;
        const pose = giftPose(track, wrapS(track, s), lateral);
        if (giftBlocked(track, gifts, pose.x, pose.y, pose.z, wrapS(track, s), track.def.id === "tutorial", gift)) return;
        relocateGift(gift, track, s, lateral);
        spawned += 1;
      };
      for (const gift of gifts) {
        if (spawned >= need) break;
        if (gift.kind !== "clover" || gift.active) continue;
        take(gift);
      }
      for (const gift of gifts) {
        if (spawned >= need) break;
        if (gift.kind !== "clover" || !gift.active) continue;
        const behind = gift.s + 4 < ahead0 || gift.s > ahead0 + 70;
        if (!behind) continue;
        take(gift);
      }
      while (spawned < need && gifts.length < 36) {
        if (!tryAddGift(root, gifts, track, "clover", `assist-clover-${gifts.length}`, ahead0 + 8 + spawned * 6.2, weave[spawned] ?? 0, track.def.id === "tutorial")) break;
        spawned += 1;
      }
    },
    spawnTutorialCloverLane(_track, s, count) {
      const need = Math.max(1, Math.floor(count) || 33);
      const spacing = TUTORIAL_CLOVER_LANE_SPACING_M;
      const rowLat = TUTORIAL_CLOVER_LANE_ROW_LAT_M;
      const ahead0 = wrapS(track, s);
      for (let i = gifts.length - 1; i >= 0; i -= 1) {
        const gift = gifts[i];
        if (!gift.id.startsWith("tut-lane-")) continue;
        gift.mesh.removeFromParent();
        gifts.splice(i, 1);
      }
      for (const gift of gifts) {
        if (gift.kind !== "clover") continue;
        relocateGift(gift, track, 4, 0);
        gift.active = false;
        gift.mesh.visible = false;
        gift.floater.visible = false;
      }
      let spawned = 0;
      let along = ahead0 + 6;
      let guard = 0;
      const placeOne = (index: number, lateral: number): boolean => {
        if (tryAddGift(root, gifts, track, "clover", `tut-lane-${index}`, along, lateral, true)) return true;
        return tryAddGift(root, gifts, track, "clover", `tut-lane-${index}-b`, along + 1.2, -lateral, true);
      };
      while (spawned < need && gifts.length < TUTORIAL_CLOVER_GIFT_CAP && guard < need * 6) {
        guard += 1;
        const pair = spawned % 3 !== 0 && spawned + 1 < need;
        if (pair) {
          const leftOk = placeOne(spawned, rowLat);
          if (leftOk) spawned += 1;
          if (spawned < need) {
            const rightOk = placeOne(spawned, -rowLat);
            if (rightOk) spawned += 1;
          }
        } else if (placeOne(spawned, 0)) {
          spawned += 1;
        }
        along += spacing;
      }
    },
    placeCenterRose(s) {
      const along = wrapS(track, s);
      for (const gift of gifts) {
        if (gift.kind !== "rose" || gift.dropOwner) continue;
        relocateGift(gift, track, along, 0);
        gift.active = true;
        gift.respawn = 0;
        gift.mesh.visible = true;
        gift.floater.visible = true;
        return;
      }
      tryAddGift(root, gifts, track, "rose", `tut-rose-practice`, along, 0, true);
    },
    dropRewardRoses(ownerId, spots) {
      const placed: { s: number; lateral: number; x: number; y: number; z: number }[] = [];
      for (const spot of spots) {
        const along = wrapS(track, spot.s);
        const maxLat = Math.max(0.4, track.def.roadHalfWidth - ITEM_RADIUS_M - 0.08);
        let lateral = Math.max(-maxLat, Math.min(maxLat, spot.lateral));
        let pose = giftPose(track, along, lateral);
        let x = pose.x;
        let z = pose.z;
        if (wallPenetration(track, x, z, pose.y, ITEM_RADIUS_M, along) > 0) {
          lateral *= 0.45;
          pose = giftPose(track, along, lateral);
          x = pose.x;
          z = pose.z;
        }
        if (wallPenetration(track, x, z, pose.y, ITEM_RADIUS_M, along) > 0) {
          lateral = 0;
          pose = giftPose(track, along, 0);
          x = pose.x;
          z = pose.z;
        }
        const pooled = gifts.find((gift) => gift.dropOwner && !gift.active && gift.dropLife <= 0);
        if (pooled) {
          pooled.dropOwner = ownerId;
          pooled.dropLife = CLOVER_ROSE_DROP_LIFE_SEC;
          pooled.dropImmune = CLOVER_ROSE_DROP_IMMUNE_SEC;
          relocateGift(pooled, track, along, lateral);
        } else {
          addGift(root, gifts, track, "rose", `drop-rose-${gifts.length}`, along, lateral);
          const gift = gifts[gifts.length - 1];
          gift.dropOwner = ownerId;
          gift.dropLife = CLOVER_ROSE_DROP_LIFE_SEC;
          gift.dropImmune = CLOVER_ROSE_DROP_IMMUNE_SEC;
        }
        placed.push({ s: along, lateral, x, y: pose.y, z });
      }
      return placed;
    },
    pullMagnetClovers(x, z, dt) {
      const range = kartMeters(CLOVER_MAGNET_KM);
      for (const gift of gifts) {
        if (gift.kind !== "clover" || !gift.active) continue;
        const dx = x - gift.x;
        const dy = 0;
        const dz = z - gift.z;
        const dist = Math.hypot(dx, gift.baseY - dy, dz);
        if (dist <= 0.05 || dist > range) continue;
        const step = Math.min(dist, 16 * dt);
        gift.x += (dx / dist) * step;
        gift.z += (dz / dist) * step;
        const pose = giftPose(track, gift.s, gift.lateral);
        seatGiftMesh(gift.mesh, gift.x, gift.baseY, gift.z, pose.upX, pose.upY, pose.upZ, pose.tx, pose.ty, pose.tz);
      }
    },
    clearRewardDrops() {
      for (const gift of gifts) {
        if (!gift.dropOwner) continue;
        gift.active = false;
        gift.dropLife = 0;
        gift.dropImmune = 0;
        gift.mesh.visible = false;
        gift.floater.visible = false;
      }
    },
    expandTutorialClovers() {
      if (track.def.id !== "tutorial") return;
      const target = Math.round(7 * CLOVER_DENSITY_BOOST);
      let have = 0;
      for (const gift of gifts) if (gift.kind === "clover") have += 1;
      if (have >= target) return;
      const zones = resolveTutorialZones(track.length);
      const items = zones.find((zone) => zone.id === "items");
      const safeLat = Math.max(1.1, track.def.roadHalfWidth - ITEM_CLEAR_M);
      let s = (items?.s1 ?? 80) + 36;
      let guard = 0;
      while (have < target && guard < 80) {
        guard += 1;
        const along = wrapS(track, s);
        if (along < 64 || pitBlocksGift(track, along) || (items && along >= items.s0 - 8 && along <= items.s1 + 8)) {
          s += 18;
          continue;
        }
        const lateral = ((have % 3) - 1) * Math.min(2.4, safeLat * 0.55);
        if (tryAddGift(root, gifts, track, "clover", `tut-extra-${have}`, along, lateral)) have += 1;
        s += 42;
      }
    },
    reset() {
      for (let i = gifts.length - 1; i >= 0; i -= 1) {
        const gift = gifts[i];
        if (!gift.id.startsWith("tut-extra-") && !gift.id.startsWith("tut-lane-") && !gift.id.startsWith("assist-clover-") && !gift.dropOwner) continue;
        gift.mesh.removeFromParent();
        gifts.splice(i, 1);
      }
      for (const gift of gifts) {
        gift.pop = 0;
        gift.active = true;
        gift.respawn = 0;
        gift.mesh.visible = true;
        gift.floater.visible = true;
        gift.mesh.children[1].visible = true;
        gift.floater.scale.setScalar(gift.restScale);
      }
      if (track.def.id === "tutorial") restoreTutorialClovers(gifts, track);
    },
    dispose() {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        const points = obj as THREE.Points;
        if (mesh.isMesh || points.isPoints) {
          const geometry = (mesh.isMesh ? mesh : points).geometry;
          if (!geometry.userData.shared) geometries.add(geometry);
          const material = mesh.isMesh ? mesh.material : points.material;
          if (Array.isArray(material)) material.forEach((item) => materials.add(item));
          else if (!material.userData.shared) materials.add(material);
        }
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      const batches = root.userData.giftBatches as GiftBatches | undefined;
      if (batches) {
        for (const mesh of [...batches.clover.floaters, batches.clover.ring, ...batches.rose.floaters, batches.rose.ring]) {
          mesh.dispose();
        }
      }
      root.removeFromParent();
    },
  };
}

function addShortcutRose(root: THREE.Group, gifts: Gift[], track: TrackRuntime, u: number, id: string): void {
  const cut = track.shortcut;
  if (!cut || cut.samples.length < 2) return;
  const index = Math.round(u * (cut.samples.length - 1));
  const frame = cut.samples[index];
  const along = index / (cut.samples.length - 1);
  const span = loopDelta(cut.s1, cut.s0, track.length);
  const s = positiveMod(cut.s0 + Math.max(0, span) * along, track.length);
  const tryLat = [0, 1.2, -1.2, 2.1, -2.1];
  for (const lateral of tryLat) {
    const x = frame.x + frame.nx * lateral;
    const z = frame.z + frame.nz * lateral;
    if (shortcutBlocked(track, gifts, x, frame.y, z, frame, s)) continue;
    const mesh = roseMesh();
    seatGiftMesh(mesh, x, frame.y, z);
    root.add(mesh);
    gifts.push(makeGift(id, "rose", mesh, x, z, s, lateral, frame.y));
    return;
  }
}

function shortcutBlocked(track: TrackRuntime, gifts: Gift[], x: number, y: number, z: number, frame: { x: number; z: number; nx: number; nz: number }, s: number): boolean {
  const lat = (x - frame.x) * frame.nx + (z - frame.z) * frame.nz;
  if (Math.abs(lat) + ITEM_RADIUS_M > SHORTCUT_HALF_WIDTH - 0.05) return true;
  if (wallPenetration(track, x, z, y, ITEM_RADIUS_M, s) > 0) return true;
  return gifts.some((gift) => Math.hypot(gift.x - x, gift.z - z) < ITEM_CLEAR_M);
}

function dropGift(gifts: Gift[], id: string): void {
  const index = gifts.findIndex((gift) => gift.id === id);
  if (index < 0) return;
  gifts[index].mesh.removeFromParent();
  gifts.splice(index, 1);
}

function wrapS(track: TrackRuntime, s: number): number {
  return ((s % track.length) + track.length) % track.length;
}

function clampLat(lateral: number, safeLat: number): number {
  return Math.max(-safeLat, Math.min(safeLat, lateral));
}

function turnAmount(track: TrackRuntime, s: number): number {
  const a = frameAt(track, s);
  const b = frameAt(track, s + 18);
  return Math.abs(a.tx * b.tz - a.tz * b.tx);
}

function turnSign(track: TrackRuntime, s: number): 1 | -1 {
  const a = frameAt(track, s);
  const b = frameAt(track, s + 18);
  return a.tx * b.tz - a.tz * b.tx < 0 ? 1 : -1;
}

function nearPitMouth(track: TrackRuntime, s: number): boolean {
  return pitBlocksGift(track, s - 10) || pitBlocksGift(track, s + 10);
}

function giftBlocked(track: TrackRuntime, gifts: Gift[], x: number, y: number, z: number, s: number, ignorePit = false, skip?: Gift): boolean {
  if (!ignorePit && pitBlocksGift(track, s)) return true;
  if (Math.abs(lateralOf(track, x, z, s)) + ITEM_RADIUS_M > track.def.roadHalfWidth - 0.05) return true;
  if (wallPenetration(track, x, z, y, ITEM_RADIUS_M, s) > 0) return true;
  if (track.ramps.some((ramp) => Math.hypot(ramp.x - x, ramp.z - z) < ramp.width * 0.5 + ITEM_RADIUS_M)) return true;
  return gifts.some((gift) => gift !== skip && Math.hypot(gift.x - x, gift.baseY - y, gift.z - z) < ITEM_CLEAR_M);
}

function lateralOf(track: TrackRuntime, x: number, z: number, s: number): number {
  const loop = iceLoopWorldPoint(track, s, 0, 0);
  if (loop) {
    const latLen = Math.hypot(loop.frame.bx, loop.frame.bz) || 1;
    return ((x - loop.frame.x) * loop.frame.bx + (z - loop.frame.z) * loop.frame.bz) / latLen;
  }
  const frame = frameAt(track, s);
  return (x - frame.x) * frame.nx + (z - frame.z) * frame.nz;
}

function giftPose(track: TrackRuntime, s: number, lateral: number): { x: number; y: number; z: number; upX: number; upY: number; upZ: number; tx?: number; ty?: number; tz?: number } {
  const loop = iceLoopWorldPoint(track, s, lateral, 0);
  if (loop) {
    const lift = 0.11;
    return {
      x: loop.x + loop.frame.nx * lift,
      y: loop.y + loop.frame.ny * lift,
      z: loop.z + loop.frame.nz * lift,
      upX: loop.frame.nx,
      upY: loop.frame.ny,
      upZ: loop.frame.nz,
    };
  }
  const frame = frameAt(track, s);
  if (track.def.id === "forest") {
    const basis = desertRoadBasis(frame);
    return {
      x: frame.x + frame.nx * lateral + basis.ux * DESERT_ITEM_LIFT,
      y: frame.y + basis.uy * DESERT_ITEM_LIFT,
      z: frame.z + frame.nz * lateral + basis.uz * DESERT_ITEM_LIFT,
      upX: basis.ux,
      upY: basis.uy,
      upZ: basis.uz,
      tx: basis.tx,
      ty: basis.ty,
      tz: basis.tz,
    };
  }
  return { x: frame.x + frame.nx * lateral, y: frame.y, z: frame.z + frame.nz * lateral, upX: 0, upY: 1, upZ: 0 };
}

function tryAddGift(root: THREE.Group, gifts: Gift[], track: TrackRuntime, kind: RoadGift, id: string, s: number, lateral: number, ignorePit = false): boolean {
  const along = wrapS(track, s);
  const pose = giftPose(track, along, lateral);
  if (giftBlocked(track, gifts, pose.x, pose.y, pose.z, along, ignorePit)) return false;
  addGift(root, gifts, track, kind, id, along, lateral);
  return true;
}

function relocateGift(gift: Gift, track: TrackRuntime, s: number, lateral: number): void {
  const along = wrapS(track, s);
  const pose = giftPose(track, along, lateral);
  gift.s = along;
  gift.lateral = lateral;
  gift.x = pose.x;
  gift.z = pose.z;
  gift.baseY = pose.y;
  seatGiftMesh(gift.mesh, gift.x, gift.baseY, gift.z, pose.upX, pose.upY, pose.upZ, pose.tx, pose.ty, pose.tz);
  gift.active = true;
  gift.respawn = 0;
  gift.pop = 0.18;
  gift.floater.visible = true;
  gift.mesh.visible = true;
  gift.mesh.children[1].visible = true;
  gift.floater.scale.setScalar(gift.restScale);
}

function addGift(root: THREE.Group, gifts: Gift[], track: TrackRuntime, kind: RoadGift, id: string, s: number, lateral: number): void {
  const along = wrapS(track, s);
  const pose = giftPose(track, along, lateral);
  const mesh = kind === "clover" ? cloverMesh() : roseMesh();
  seatGiftMesh(mesh, pose.x, pose.y, pose.z, pose.upX, pose.upY, pose.upZ, pose.tx, pose.ty, pose.tz);
  root.add(mesh);
  gifts.push(makeGift(id, kind, mesh, pose.x, pose.z, along, lateral, pose.y));
}

function makeGift(id: string, kind: RoadGift, mesh: THREE.Group, x: number, z: number, s: number, lateral: number, baseY: number): Gift {
  const floater = mesh.children[0] as THREE.Group;
  return {
    id,
    kind,
    mesh,
    floater,
    x,
    z,
    s,
    lateral,
    baseY,
    pop: 0,
    restScale: floater.scale.x,
    active: true,
    respawn: 0,
    dropOwner: "",
    dropLife: 0,
    dropImmune: 0,
  };
}

function seatGiftMesh(
  mesh: THREE.Group,
  x: number,
  y: number,
  z: number,
  upX = 0,
  upY = 1,
  upZ = 0,
  tx?: number,
  ty?: number,
  tz?: number,
): void {
  const lift = mesh.userData.seatLift ?? mesh.position.y;
  mesh.userData.seatLift = lift;
  _seatUp.set(upX, upY, upZ).normalize();
  mesh.position.set(x + _seatUp.x * lift, y + _seatUp.y * lift, z + _seatUp.z * lift);
  if (tx !== undefined && ty !== undefined && tz !== undefined) {
    _seatForward.set(tx, ty, tz).normalize();
    _seatRight.crossVectors(_seatUp, _seatForward).normalize();
    _seatAligned.crossVectors(_seatRight, _seatUp).normalize();
    _seatBasis.makeBasis(_seatRight, _seatUp, _seatAligned);
    mesh.quaternion.setFromRotationMatrix(_seatBasis);
    return;
  }
  mesh.quaternion.setFromUnitVectors(_seatUnitY, _seatUp);
}

const _seatUp = new THREE.Vector3();
const _seatForward = new THREE.Vector3();
const _seatRight = new THREE.Vector3();
const _seatAligned = new THREE.Vector3();
const _seatBasis = new THREE.Matrix4();
const _seatUnitY = new THREE.Vector3(0, 1, 0);

const leafMat = new THREE.MeshStandardMaterial({ color: 0x2ecc71, emissive: 0x1fa86a, emissiveIntensity: 0.42, roughness: 0.28, metalness: 0.22, envMapIntensity: 0.9 });
leafMat.userData.shared = true;
const goldMat = new THREE.MeshStandardMaterial({ color: 0xffe38a, emissive: 0xfff2b0, emissiveIntensity: 2.4, roughness: 0.22, metalness: 0.64, envMapIntensity: 1 });
const petalMat = new THREE.MeshStandardMaterial({ color: 0xe74c3c, emissive: 0x8a1424, emissiveIntensity: 0.28, roughness: 0.38, metalness: 0.08, envMapIntensity: 0.55 });
const stemMat = new THREE.MeshStandardMaterial({ color: 0x2f8a3a, roughness: 0.55 });
goldMat.userData.shared = true;
petalMat.userData.shared = true;
stemMat.userData.shared = true;
const leafGeo = new THREE.SphereGeometry(0.28, 10, 8);
const budGeo = new THREE.SphereGeometry(0.12, 10, 8);
const cloverRingGeo = new THREE.TorusGeometry(0.72, 0.045, 8, 24);
const roseRingGeo = new THREE.TorusGeometry(0.7, 0.04, 8, 24);
const stalkGeo = new THREE.CylinderGeometry(0.035, 0.05, 0.36, 6);
const thornGeo = new THREE.ConeGeometry(0.03, 0.1, 4);
for (const geometry of [leafGeo, budGeo, cloverRingGeo, roseRingGeo, stalkGeo, thornGeo]) geometry.userData.shared = true;
leafGeo.userData.shared = true;
budGeo.userData.shared = true;
cloverRingGeo.userData.shared = true;
roseRingGeo.userData.shared = true;
stalkGeo.userData.shared = true;
thornGeo.userData.shared = true;
const cloverRingMat = new THREE.MeshStandardMaterial({ color: 0xfff1a0, emissive: 0xffe14a, emissiveIntensity: 1.8, roughness: 0.3 });
const roseRingMat = new THREE.MeshStandardMaterial({ color: 0xff4d6d, emissive: 0xff2a3c, emissiveIntensity: 1.3, roughness: 0.35 });
cloverRingMat.userData.shared = true;
roseRingMat.userData.shared = true;

function markGiftMesh(mesh: THREE.Mesh): void {
  mesh.castShadow = false;
  mesh.receiveShadow = false;
}

function normalizeGiftMesh(mesh: THREE.Group): void {
  mesh.position.set(0, 0, 0);
  mesh.rotation.set(0, 0, 0);
  mesh.scale.set(1, 1, 1);
  mesh.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(mesh);
  const size = new THREE.Vector3();
  box.getSize(size);
  const sx = ITEM_FOOTPRINT_M / Math.max(1e-6, size.x);
  const sz = ITEM_FOOTPRINT_M / Math.max(1e-6, size.z);
  const sy = (sx + sz) * 0.5;
  mesh.scale.set(sx, sy, sz);
  mesh.updateMatrixWorld(true);
  const seated = new THREE.Box3().setFromObject(mesh);
  const lift = -seated.min.y;
  mesh.position.y += lift;
  mesh.userData.seatLift = lift;
  mesh.traverse((obj) => {
    const item = obj as THREE.Mesh;
    if (item.isMesh) markGiftMesh(item);
  });
}

let cloverProto: THREE.Group | null = null;
let roseProto: THREE.Group | null = null;

function bakeFloater(floater: THREE.Group): void {
  floater.updateMatrixWorld(true);
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const meshes: THREE.Mesh[] = [];
  for (const child of floater.children) {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) continue;
    mesh.updateMatrix();
    const geo = mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrix);
    const mat = mesh.material as THREE.Material;
    const list = buckets.get(mat) ?? [];
    list.push(geo);
    buckets.set(mat, list);
    meshes.push(mesh);
  }
  for (const mesh of meshes) floater.remove(mesh);
  for (const [mat, geos] of buckets) {
    const merged = mergeGeometries(geos, false);
    for (const geo of geos) geo.dispose();
    if (!merged) continue;
    merged.userData.shared = true;
    const mesh = new THREE.Mesh(merged, mat);
    markGiftMesh(mesh);
    floater.add(mesh);
  }
}

function finishGiftProto(anchor: THREE.Group, floater: THREE.Group): THREE.Group {
  normalizeGiftMesh(anchor);
  bakeFloater(floater);
  normalizeGiftMesh(anchor);
  return anchor;
}

const GIFT_INSTANCE_CAP = 256;
const _giftHide = new THREE.Matrix4().makeScale(0, 0, 0);

interface GiftKindBatch {
  floaters: THREE.InstancedMesh[];
  ring: THREE.InstancedMesh;
}

interface GiftBatches {
  clover: GiftKindBatch;
  rose: GiftKindBatch;
}

function protoLayers(proto: THREE.Group): { floaters: THREE.Mesh[]; ring: THREE.Mesh } {
  const floater = proto.children[0] as THREE.Group;
  const floaters: THREE.Mesh[] = [];
  floater.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) floaters.push(mesh);
  });
  return { floaters, ring: proto.children[1] as THREE.Mesh };
}

function makeKindBatch(proto: THREE.Group): GiftKindBatch {
  const layers = protoLayers(proto);
  const floaters = layers.floaters.map((mesh) => {
    const instanced = new THREE.InstancedMesh(mesh.geometry, mesh.material, GIFT_INSTANCE_CAP);
    instanced.frustumCulled = false;
    instanced.castShadow = false;
    instanced.receiveShadow = false;
    instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < GIFT_INSTANCE_CAP; i += 1) hideInstance(instanced, i);
    finishInstances(instanced);
    instanced.frustumCulled = false;
    return instanced;
  });
  const ring = new THREE.InstancedMesh(layers.ring.geometry, layers.ring.material, GIFT_INSTANCE_CAP);
  ring.frustumCulled = false;
  ring.castShadow = false;
  ring.receiveShadow = false;
  ring.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < GIFT_INSTANCE_CAP; i += 1) hideInstance(ring, i);
  finishInstances(ring);
  ring.frustumCulled = false;
  return { floaters, ring };
}

function ensureGiftBatches(root: THREE.Group): GiftBatches {
  const existing = root.userData.giftBatches as GiftBatches | undefined;
  if (existing) return existing;
  cloverMesh();
  roseMesh();
  const batches: GiftBatches = {
    clover: makeKindBatch(cloverProto!),
    rose: makeKindBatch(roseProto!),
  };
  for (const mesh of [...batches.clover.floaters, batches.clover.ring, ...batches.rose.floaters, batches.rose.ring]) {
    root.add(mesh);
  }
  root.userData.giftBatches = batches;
  return batches;
}

function syncGiftBatches(root: THREE.Group, gifts: Gift[]): void {
  const batches = ensureGiftBatches(root);
  let cloverIndex = 0;
  let roseIndex = 0;
  for (const gift of gifts) {
    const batch = gift.kind === "clover" ? batches.clover : batches.rose;
    const index = gift.kind === "clover" ? cloverIndex : roseIndex;
    if (gift.kind === "clover") cloverIndex += 1;
    else roseIndex += 1;
    if (index >= GIFT_INSTANCE_CAP) continue;
    gift.mesh.updateMatrixWorld(true);
    const showBody = gift.mesh.visible && gift.floater.visible;
    const showRing = gift.mesh.visible && gift.mesh.children[1].visible;
    if (showBody) {
      gift.floater.updateWorldMatrix(true, false);
      for (const layer of batch.floaters) layer.setMatrixAt(index, gift.floater.matrixWorld);
    } else {
      for (const layer of batch.floaters) layer.setMatrixAt(index, _giftHide);
    }
    if (showRing) {
      gift.mesh.children[1].updateWorldMatrix(true, false);
      batch.ring.setMatrixAt(index, gift.mesh.children[1].matrixWorld);
    } else {
      batch.ring.setMatrixAt(index, _giftHide);
    }
  }
  const hideRest = (batch: GiftKindBatch, used: number): void => {
    for (let i = used; i < GIFT_INSTANCE_CAP; i += 1) {
      for (const layer of batch.floaters) layer.setMatrixAt(i, _giftHide);
      batch.ring.setMatrixAt(i, _giftHide);
    }
    for (const layer of batch.floaters) layer.instanceMatrix.needsUpdate = true;
    batch.ring.instanceMatrix.needsUpdate = true;
  };
  hideRest(batches.clover, cloverIndex);
  hideRest(batches.rose, roseIndex);
}

function dummyGiftMesh(proto: THREE.Group): THREE.Group {
  const mesh = new THREE.Group();
  const floater = new THREE.Group();
  const ring = new THREE.Object3D();
  const protoFloater = proto.children[0] as THREE.Group;
  const protoRing = proto.children[1];
  floater.scale.copy(protoFloater.scale);
  floater.position.copy(protoFloater.position);
  floater.quaternion.copy(protoFloater.quaternion);
  ring.position.copy(protoRing.position);
  ring.quaternion.copy(protoRing.quaternion);
  ring.scale.copy(protoRing.scale);
  mesh.userData.seatLift = proto.userData.seatLift ?? 0;
  mesh.add(floater, ring);
  return mesh;
}

function cloverMesh(): THREE.Group {
  if (!cloverProto) {
    const anchor = new THREE.Group();
    const floater = new THREE.Group();
    for (const [x, z] of [
      [0.24, 0.05],
      [-0.24, 0.05],
      [0.05, 0.24],
      [0.05, -0.22],
    ] as const) {
      const mesh = new THREE.Mesh(leafGeo, leafMat);
      mesh.position.set(x, 0.18, z);
      mesh.scale.set(1.05, 0.78, 0.92);
      markGiftMesh(mesh);
      floater.add(mesh);
    }
    const center = new THREE.Mesh(budGeo, goldMat);
    center.position.y = 0.26;
    markGiftMesh(center);
    floater.add(center);
    const ring = new THREE.Mesh(cloverRingGeo, cloverRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.02;
    markGiftMesh(ring);
    anchor.add(floater, ring);
    cloverProto = finishGiftProto(anchor, floater);
  }
  return dummyGiftMesh(cloverProto);
}

function roseMesh(): THREE.Group {
  if (!roseProto) {
    const anchor = new THREE.Group();
    const floater = new THREE.Group();
    for (let layer = 0; layer < 3; layer += 1) {
      const count = 5 + layer;
      for (let i = 0; i < count; i += 1) {
        const petal = new THREE.Mesh(budGeo, petalMat);
        const angle = (i / count) * Math.PI * 2 + layer;
        const radius = 0.1 + layer * 0.07;
        petal.position.set(Math.cos(angle) * radius, 0.28 + layer * 0.04, Math.sin(angle) * radius);
        petal.scale.set(0.7, 0.45, 1.1);
        petal.lookAt(0, 0.2, 0);
        markGiftMesh(petal);
        floater.add(petal);
      }
    }
    const stalk = new THREE.Mesh(stalkGeo, stemMat);
    stalk.position.y = 0.12;
    const leafL = new THREE.Mesh(leafGeo, stemMat);
    leafL.scale.set(0.35, 0.12, 0.55);
    leafL.position.set(-0.12, 0.16, 0);
    const thorn = new THREE.Mesh(thornGeo, petalMat);
    thorn.position.set(0.06, 0.14, 0);
    thorn.rotation.z = -1.2;
    markGiftMesh(stalk);
    markGiftMesh(leafL);
    markGiftMesh(thorn);
    floater.add(stalk, leafL, thorn);
    const ring = new THREE.Mesh(roseRingGeo, roseRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.02;
    markGiftMesh(ring);
    anchor.add(floater, ring);
    roseProto = finishGiftProto(anchor, floater);
  }
  return dummyGiftMesh(roseProto);
}
