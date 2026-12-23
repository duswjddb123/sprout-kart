import * as THREE from "three";
import { CLOVER_DISAPPEAR_ON_PICKUP, CLOVER_RESPAWN_SEC, CLOVER_SPAWN_MULTIPLIER, KART_BODY_WIDTH, KART_WIDTH, ROSE_COUNT_MULTIPLIER, ROSE_RESPAWN_SEC } from "../config/constants";
import { frameAt, pitAt, pitBlocksGift, type TrackRuntime } from "./tracks/trackData";
import { resolveTutorialZones } from "./tracks/tutorialLayout";

export type RoadGift = "clover" | "rose";

interface Gift {
  id: string;
  kind: RoadGift;
  mesh: THREE.Group;
  floater: THREE.Group;
  stars: THREE.Points;
  x: number;
  z: number;
  s: number;
  lateral: number;
  baseY: number;
  hidden: number;
  burst: number;
  pop: number;
  active: boolean;
  respawn: number;
}

export interface PickupField {
  object: THREE.Group;
  update: (time: number, dt: number) => void;
  gather: (kartId: string, x: number, y: number, z: number, radius?: number) => RoadGift[];
  listActive: () => { kind: RoadGift; x: number; z: number }[];
  countActiveClovers: () => number;
  respawnClovers: () => void;
  spawnAssistClovers: (track: TrackRuntime, s: number, count: number) => void;
  reset: () => void;
  dispose: () => void;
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
  const spacing = 42;
  const count = Math.floor(track.length / spacing);
  const spread = Math.max(4, track.def.roadHalfWidth - 3.2);
  let placed = 0;
  let baseRoses = 0;
  const cloverSlots: { s: number; lateral: number }[] = [];
  for (let i = 0; i < count; i += 1) {
    const s = (i + 0.5) * spacing;
    if (pitAt(track, s)) continue;
    const along = ((s % track.length) + track.length) % track.length;
    if (along < 48 || track.length - along < 48) continue;
    const slot = (placed * 3) % 7;
    const lateral = (slot - 3) * (spread / 3);
    const rose = placed % 3 === 2;
    placed += 1;
    if (rose) baseRoses += 1;
    else cloverSlots.push({ s, lateral });
  }
  const roseTarget = Math.round(baseRoses * ROSE_COUNT_MULTIPLIER);
  console.info(`[roses] base ${baseRoses} -> ${roseTarget}`);
  const cloverBefore = cloverSlots.length;
  const cloverTarget = Math.round(cloverBefore * CLOVER_SPAWN_MULTIPLIER);
  const safeLat = Math.max(0.4, track.def.roadHalfWidth - KART_BODY_WIDTH * 0.9);
  const minGap = KART_BODY_WIDTH * 2.5;
  const placedClovers: { x: number; z: number }[] = [];
  let cloverPlaced = 0;
  for (let i = 0; i < cloverTarget * 6 && cloverPlaced < cloverTarget; i += 1) {
    const s = 56 + ((i + 0.5) / cloverTarget) * (track.length - 112) + ((i % 5) - 2) * 1.4;
    const along = ((s % track.length) + track.length) % track.length;
    if (pitBlocksGift(track, along)) continue;
    const lateral = ((cloverPlaced % 5) - 2) * (safeLat / 2.4);
    if (Math.abs(lateral) > safeLat) continue;
    const frame = frameAt(track, along);
    const x = frame.x + frame.nx * lateral;
    const z = frame.z + frame.nz * lateral;
    if (track.ramps.some((ramp) => Math.hypot(ramp.x - x, ramp.z - z) < ramp.width * 0.5 + KART_BODY_WIDTH)) continue;
    if (placedClovers.some((item) => Math.hypot(item.x - x, item.z - z) < minGap)) continue;
    addGift(root, gifts, track, "clover", `clover-${cloverPlaced}`, along, lateral);
    placedClovers.push({ x, z });
    cloverPlaced += 1;
  }
  console.info(`[clovers] ${track.def.id} ${cloverBefore} -> ${cloverPlaced} target=${cloverTarget}`);

  const rand = mulberry32(Math.round(track.length) ^ track.def.id.length * 997);
  const gap = KART_WIDTH * 2.6;
  let roses = 0;
  let guard = 0;
  while (roses < roseTarget && guard < roseTarget * 8) {
    guard += 1;
    const pattern = roses % 3;
    const s = 80 + rand() * (track.length - 160);
    if (pitBlocksGift(track, s)) continue;
    if (pattern === 2 && roses + 1 < roseTarget) {
      const half = gap * 0.5 + 0.35;
      addGift(root, gifts, track, "rose", `rose-${roses}`, s, -half);
      addGift(root, gifts, track, "rose", `rose-${roses + 1}`, s, half);
      roses += 2;
      continue;
    }
    const frame = frameAt(track, s);
    const ahead = frameAt(track, s + 36);
    const cross = frame.tx * ahead.tz - frame.tz * ahead.tx;
    const inside = cross < 0 ? 1 : -1;
    const lateral = pattern === 0 ? (roses % 2 === 0 ? -spread * 0.7 : spread * 0.7) : inside * spread * 0.55;
    const center = pattern === 0 && roses % 3 === 2 ? 0 : lateral;
    addGift(root, gifts, track, "rose", `rose-${roses}`, s, pattern === 0 ? (roses % 3 === 1 ? 0 : center) : center);
    roses += 1;
  }
  console.info(`[roses] placed ${roses} (target ${roseTarget})`);
  if (track.shortcut) {
    for (const u of [0.38, 0.62]) {
      const frame = track.shortcut.samples[Math.round(u * (track.shortcut.samples.length - 1))];
      addShortcutRose(root, gifts, frame, `rose-cut-${u}`);
    }
  }

  return createPickupField(root, gifts, track);
}

function placeTutorialGifts(root: THREE.Group, gifts: Gift[], track: TrackRuntime): void {
  const zones = resolveTutorialZones(track.length);
  const items = zones.find((zone) => zone.id === "items");
  const drift = zones.find((zone) => zone.id === "drift-1");
  if (!items || !drift) return;
  const start = items.s0 + 2;
  const end = Math.max(start + 36, drift.s0 - 6);
  const span = end - start;
  const weave = [-2.4, 2.2, -1.6, 2.6, 0.2, -2.2, 1.8];
  for (let i = 0; i < 7; i += 1) {
    const s = start + ((i + 0.5) / 7) * span;
    addGift(root, gifts, track, "clover", `tut-clover-${i}`, s, weave[i] ?? 0);
  }
  const roses: { t: number; lat: number }[] = [
    { t: 0.18, lat: 3.4 },
    { t: 0.38, lat: -3.5 },
    { t: 0.58, lat: 3.2 },
    { t: 0.78, lat: -3.3 },
  ];
  roses.forEach((rose, index) => {
    addGift(root, gifts, track, "rose", `tut-rose-${index}`, start + rose.t * span, rose.lat);
  });
}

function createPickupField(root: THREE.Group, gifts: Gift[], track: TrackRuntime): PickupField {
  return {
    object: root,
    update(time, dt) {
      for (const gift of gifts) {
        if (!gift.active) {
          gift.respawn = Math.max(0, gift.respawn - dt);
          if (gift.respawn === 0) {
            gift.active = true;
            gift.pop = gift.kind === "clover" ? 0.18 : 0.28;
            gift.floater.scale.setScalar(gift.kind === "clover" ? 0.1 : 0.05);
          }
        }
        const ready = gift.active;
        gift.floater.visible = ready;
        gift.mesh.children[1].visible = ready;
        gift.mesh.visible = ready || gift.burst > 0;
        if (ready) {
          gift.floater.position.y = Math.sin(time * 3 + gift.x) * 0.1;
          gift.floater.rotation.y = time * (gift.kind === "clover" ? 1.4 : 0.8);
        }
        if (gift.pop > 0) {
          gift.pop = Math.max(0, gift.pop - dt);
          const span = gift.kind === "clover" ? 0.18 : 0.28;
          const k = 1 - gift.pop / span;
          const bounce = gift.kind === "clover" ? (k < 0.55 ? 0.1 + (1.15 - 0.1) * (k / 0.55) : 1.15 - 0.15 * ((k - 0.55) / 0.45)) : Math.min(1, k);
          gift.floater.scale.setScalar((gift.kind === "clover" ? 1.55 : 1.7) * bounce);
        }
        if (gift.burst > 0) {
          gift.burst = Math.max(0, gift.burst - dt);
          const positions = gift.stars.geometry.getAttribute("position") as THREE.BufferAttribute;
          for (let n = 0; n < positions.count; n += 1) {
            positions.setXYZ(n, positions.getX(n) * 1.04, positions.getY(n) * 1.03 + dt * 0.4, positions.getZ(n) * 1.04);
          }
          positions.needsUpdate = true;
          gift.stars.visible = gift.burst > 0;
          const material = gift.stars.material as THREE.PointsMaterial;
          material.opacity = gift.burst;
        }
      }
    },
    gather(_kartId, x, y, z, radius = 3.4) {
      const found: RoadGift[] = [];
      for (const gift of gifts) {
        const dist = Math.hypot(gift.x - x, gift.z - z);
        const reach = gift.kind === "clover" ? radius : 3.4;
        if (dist > reach || Math.abs(gift.baseY - y) >= 2.2) continue;
        if (gift.kind === "clover") {
          if (!gift.active) continue;
          if (CLOVER_DISAPPEAR_ON_PICKUP) {
            gift.active = false;
            gift.respawn = track.def.id === "tutorial" ? 0.28 : CLOVER_RESPAWN_SEC;
            gift.floater.visible = false;
            gift.mesh.children[1].visible = false;
          }
          gift.burst = 0.45;
          gift.stars.visible = true;
          resetBurst(gift);
          found.push("clover");
          continue;
        }
        if (!gift.active) continue;
        gift.active = false;
        gift.respawn = ROSE_RESPAWN_SEC;
        gift.floater.visible = false;
        gift.mesh.children[1].visible = false;
        gift.burst = 0.55;
        gift.stars.visible = true;
        resetBurst(gift);
        found.push("rose");
      }
      return found;
    },
    listActive() {
      const active: { kind: RoadGift; x: number; z: number }[] = [];
      for (const gift of gifts) {
        if (!gift.active) continue;
        active.push({ kind: gift.kind, x: gift.x, z: gift.z });
      }
      return active;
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
        gift.floater.scale.setScalar(1.55);
      }
    },
    spawnAssistClovers(_track, s, count) {
      const need = Math.max(0, Math.min(7, Math.floor(count)));
      if (need <= 0) return;
      const weave = [-1.8, 1.8, 0, -2.2, 2.2, -1.2, 1.2];
      const ahead0 = wrapS(track, s);
      let spawned = 0;
      const take = (gift: Gift): void => {
        relocateGift(gift, track, ahead0 + 8 + spawned * 6.2, weave[spawned] ?? 0);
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
      while (spawned < need && gifts.length < 28) {
        addGift(root, gifts, track, "clover", `assist-clover-${gifts.length}`, ahead0 + 8 + spawned * 6.2, weave[spawned] ?? 0);
        spawned += 1;
      }
    },
    reset() {
      for (const gift of gifts) {
        gift.hidden = 0;
        gift.burst = 0;
        gift.pop = 0;
        gift.active = true;
        gift.respawn = 0;
        gift.mesh.visible = true;
        gift.floater.visible = true;
        gift.mesh.children[1].visible = true;
        gift.stars.visible = false;
        gift.floater.scale.setScalar(gift.kind === "clover" ? 1.55 : 1.7);
      }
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
      root.removeFromParent();
    },
  };
}

function addShortcutRose(root: THREE.Group, gifts: Gift[], frame: { x: number; y: number; z: number }, id: string): void {
  const mesh = roseMesh();
  const floater = mesh.children[0] as THREE.Group;
  const stars = mesh.children[2] as THREE.Points;
  const baseY = frame.y + 0.28;
  mesh.position.set(frame.x, baseY, frame.z);
  root.add(mesh);
  gifts.push({ id, kind: "rose", mesh, floater, stars, x: frame.x, z: frame.z, s: 0, lateral: 0, baseY, hidden: 0, burst: 0, pop: 0, active: true, respawn: 0 });
}

function wrapS(track: TrackRuntime, s: number): number {
  return ((s % track.length) + track.length) % track.length;
}

function relocateGift(gift: Gift, track: TrackRuntime, s: number, lateral: number): void {
  const along = wrapS(track, s);
  const frame = frameAt(track, along);
  gift.s = along;
  gift.lateral = lateral;
  gift.x = frame.x + frame.nx * lateral;
  gift.z = frame.z + frame.nz * lateral;
  gift.baseY = frame.y + 0.28;
  gift.mesh.position.set(gift.x, gift.baseY, gift.z);
  gift.mesh.rotation.y = along * 0.01;
  gift.active = true;
  gift.respawn = 0;
  gift.pop = 0.18;
  gift.hidden = 0;
  gift.burst = 0;
  gift.floater.visible = true;
  gift.mesh.visible = true;
  gift.mesh.children[1].visible = true;
  gift.floater.scale.setScalar(gift.kind === "clover" ? 1.55 : 1.7);
}

function addGift(root: THREE.Group, gifts: Gift[], track: TrackRuntime, kind: RoadGift, id: string, s: number, lateral: number): void {
  const along = wrapS(track, s);
  const frame = frameAt(track, along);
  const mesh = kind === "clover" ? cloverMesh() : roseMesh();
  const floater = mesh.children[0] as THREE.Group;
  const stars = mesh.children[2] as THREE.Points;
  const x = frame.x + frame.nx * lateral;
  const z = frame.z + frame.nz * lateral;
  const baseY = frame.y + 0.28;
  mesh.position.set(x, baseY, z);
  mesh.rotation.y = along * 0.01;
  root.add(mesh);
  gifts.push({ id, kind, mesh, floater, stars, x, z, s: along, lateral, baseY, hidden: 0, burst: 0, pop: 0, active: true, respawn: 0 });
}

const leafMat = new THREE.MeshStandardMaterial({ color: 0x1fa86a, emissive: 0x0d6a3a, emissiveIntensity: 0.25, roughness: 0.28, metalness: 0.42, envMapIntensity: 0.9 });
leafMat.userData.shared = true;
const goldMat = new THREE.MeshStandardMaterial({ color: 0xffe38a, emissive: 0xfff2b0, emissiveIntensity: 2.4, roughness: 0.22, metalness: 0.64, envMapIntensity: 1 });
const petalMat = new THREE.MeshStandardMaterial({ color: 0xc81e3a, roughness: 0.42, metalness: 0.08, envMapIntensity: 0.55 });
const stemMat = new THREE.MeshStandardMaterial({ color: 0x2f8a3a, roughness: 0.55 });
goldMat.userData.shared = true;
petalMat.userData.shared = true;
stemMat.userData.shared = true;
const leafGeo = new THREE.SphereGeometry(0.28, 10, 8);
const budGeo = new THREE.SphereGeometry(0.12, 10, 8);
leafGeo.userData.shared = true;
budGeo.userData.shared = true;

function cloverMesh(): THREE.Group {
  const anchor = new THREE.Group();
  const floater = new THREE.Group();
  const leaf = leafGeo;
  for (const [x, z] of [
    [0.24, 0.05],
    [-0.24, 0.05],
    [0.05, 0.24],
    [0.05, -0.22],
  ] as const) {
    const mesh = new THREE.Mesh(leaf, leafMat);
    mesh.position.set(x, 0.18, z);
    mesh.scale.set(1.05, 0.78, 0.92);
    floater.add(mesh);
  }
  const center = new THREE.Mesh(budGeo, goldMat);
  center.position.y = 0.26;
  floater.add(center);
  floater.scale.setScalar(1.55);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.045, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xfff1a0, emissive: 0xffe14a, emissiveIntensity: 1.8, roughness: 0.3 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.2;
  anchor.add(floater, ring, burstPoints(0xfff6c4));
  return anchor;
}

function roseMesh(): THREE.Group {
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
      floater.add(petal);
    }
  }
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.36, 6), stemMat);
  stalk.position.y = 0.12;
  const leafL = new THREE.Mesh(leafGeo, stemMat);
  leafL.scale.set(0.35, 0.12, 0.55);
  leafL.position.set(-0.12, 0.16, 0);
  const thorn = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 4), petalMat);
  thorn.position.set(0.06, 0.14, 0);
  thorn.rotation.z = -1.2;
  floater.add(stalk, leafL, thorn);
  floater.scale.setScalar(1.7);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.7, 0.04, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xff4d6d, emissive: 0xff2a3c, emissiveIntensity: 1.3, roughness: 0.35 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.2;
  anchor.add(floater, ring, burstPoints(0xff6a7a));
  return anchor;
}

function burstPoints(color: number): THREE.Points {
  const positions = new Float32Array(18 * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color, size: 0.16, transparent: true, opacity: 0, depthWrite: false }));
  points.visible = false;
  return points;
}

function resetBurst(gift: Gift): void {
  const positions = gift.stars.geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let n = 0; n < positions.count; n += 1) {
    const angle = (n / positions.count) * Math.PI * 2;
    positions.setXYZ(n, Math.cos(angle) * 0.2, 0.2, Math.sin(angle) * 0.2);
  }
  positions.needsUpdate = true;
}
