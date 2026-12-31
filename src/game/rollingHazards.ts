import * as THREE from "three";
import {
  BLUE_RAMP_FLIGHT_SEC,
  DRIVE_SPEED,
  HAZARD_COUNT,
  HAZARD_FADE_SEC,
  HAZARD_IMMUNE_SEC,
  HAZARD_LANDING_CLEAR_M,
  HAZARD_PIT_CLEAR_M,
  HAZARD_RESPAWN_SEC,
  HAZARD_START_CLEAR_M,
  ROAD_SURFACE_LIFT,
  type TrackId,
} from "../config/constants";
import { CIRCLE_ALPHA_MAP } from "../vfx/alphaMaps";
import { positiveMod } from "./math";
import { frameAt, loopDelta, type TrackRuntime } from "./tracks/trackData";
import { nearIceLoopRail } from "./tracks/iceLoop";

export interface HazardHit {
  id: number;
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
}

interface HazardTheme {
  kind: "snow" | "sand" | "ore" | "drum";
  radius: number;
  speed: number;
  ring: number;
  spark: number;
}

interface HazardSlot {
  id: number;
  initialS: number;
  lateral: number;
  root: THREE.Group;
  spinner: THREE.Group;
  ring: THREE.Mesh;
  sparks: THREE.Mesh[];
  fade: number;
  broken: number;
  live: boolean;
}

interface SharedAssets {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  body: THREE.Group;
  ringGeo: THREE.BufferGeometry;
  ringMat: THREE.MeshBasicMaterial;
  sparkGeo: THREE.BufferGeometry;
  sparkMat: THREE.MeshBasicMaterial;
}

const THEMES: Record<Exclude<TrackId, "tutorial">, HazardTheme> = {
  ice: { kind: "snow", radius: 2.35, speed: 13.5, ring: 0x7dd3fc, spark: 0xe0f2fe },
  forest: { kind: "sand", radius: 2.15, speed: 15.5, ring: 0xf59e0b, spark: 0xf6d7a8 },
  mine: { kind: "ore", radius: 2.25, speed: 14.8, ring: 0x22d3ee, spark: 0x34d399 },
  village: { kind: "drum", radius: 1.55, speed: 17.2, ring: 0xfacc15, spark: 0xfde68a },
};

const SEEDS: Record<Exclude<TrackId, "tutorial">, number> = {
  village: 17,
  forest: 29,
  ice: 41,
  mine: 53,
};

const _up = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _basis = new THREE.Matrix4();
const _quat = new THREE.Quaternion();

function disableShadows(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = true;
  });
}

function basic(color: number, extras?: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, ...extras });
}

function cloneBody(source: THREE.Group): THREE.Group {
  const group = new THREE.Group();
  source.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const copy = new THREE.Mesh(mesh.geometry, mesh.material);
    copy.position.copy(mesh.position);
    copy.rotation.copy(mesh.rotation);
    copy.scale.copy(mesh.scale);
    group.add(copy);
  });
  return group;
}

function buildShared(theme: HazardTheme): SharedAssets {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const body = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, material: THREE.Material, tweak?: (mesh: THREE.Mesh) => void): void => {
    if (!geos.includes(geo)) geos.push(geo);
    if (!mats.includes(material)) mats.push(material);
    const mesh = new THREE.Mesh(geo, material);
    tweak?.(mesh);
    body.add(mesh);
  };

  if (theme.kind === "snow") {
    add(new THREE.IcosahedronGeometry(theme.radius, 1), basic(0xf8fbff));
    add(new THREE.IcosahedronGeometry(theme.radius * 0.62, 0), basic(0xdbeafe), (mesh) => mesh.position.set(0.35, 0.42, -0.2));
  } else if (theme.kind === "sand") {
    add(new THREE.DodecahedronGeometry(theme.radius, 0), basic(0xcc6e38));
    add(new THREE.DodecahedronGeometry(theme.radius * 0.72, 0), basic(0x8c4120), (mesh) => mesh.position.set(-0.28, 0.18, 0.22));
  } else if (theme.kind === "ore") {
    add(new THREE.DodecahedronGeometry(theme.radius, 0), basic(0x2b303a));
    add(
      new THREE.TorusGeometry(theme.radius * 0.72, 0.08, 6, 16),
      basic(0x00e5ff, { transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false }),
      (mesh) => {
        mesh.rotation.x = Math.PI / 2.4;
      },
    );
    add(
      new THREE.TorusGeometry(theme.radius * 0.54, 0.06, 6, 14),
      basic(0x34d399, { transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }),
      (mesh) => {
        mesh.rotation.y = Math.PI / 3;
      },
    );
  } else {
    add(new THREE.CylinderGeometry(theme.radius, theme.radius, 3.15, 14, 1), basic(0xfacc15), (mesh) => {
      mesh.rotation.z = Math.PI / 2;
    });
    const stripeGeo = new THREE.CylinderGeometry(theme.radius + 0.02, theme.radius + 0.02, 0.38, 14, 1);
    const stripeMat = basic(0x111827);
    add(stripeGeo, stripeMat, (mesh) => {
      mesh.rotation.z = Math.PI / 2;
      mesh.position.x = -0.72;
    });
    add(stripeGeo, stripeMat, (mesh) => {
      mesh.rotation.z = Math.PI / 2;
      mesh.position.x = 0.72;
    });
    const rimGeo = new THREE.TorusGeometry(theme.radius * 0.92, 0.08, 6, 16);
    const rimMat = basic(0x9ca3af);
    add(rimGeo, rimMat, (mesh) => {
      mesh.rotation.y = Math.PI / 2;
      mesh.position.x = -1.52;
    });
    add(rimGeo, rimMat, (mesh) => {
      mesh.rotation.y = Math.PI / 2;
      mesh.position.x = 1.52;
    });
  }

  const ringGeo = new THREE.RingGeometry(theme.radius * 0.72, theme.radius * 1.28, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: theme.ring,
    map: CIRCLE_ALPHA_MAP,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const sparkGeo = new THREE.SphereGeometry(0.11, 6, 5);
  const sparkMat = basic(theme.spark, { transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
  geos.push(ringGeo, sparkGeo);
  mats.push(ringMat, sparkMat);
  return { geos, mats, body, ringGeo, ringMat, sparkGeo, sparkMat };
}

function laneOffset(index: number, half: number): number {
  const lane = (index % 3) - 1;
  return lane * Math.max(1.6, half * 0.42);
}

function hazardS(slot: HazardSlot, speed: number, raceTime: number, length: number): number {
  return positiveMod(slot.initialS - speed * raceTime, length);
}

export function hazardBlocked(track: TrackRuntime, s: number): boolean {
  const length = track.length;
  const wrapped = positiveMod(s, length);
  if (wrapped <= HAZARD_START_CLEAR_M || length - wrapped <= HAZARD_START_CLEAR_M) return true;
  for (const lane of track.pitLanes) {
    if (Math.abs(loopDelta(wrapped, lane.entryTrackT * length, length)) <= HAZARD_PIT_CLEAR_M) return true;
    if (Math.abs(loopDelta(wrapped, lane.exitTrackT * length, length)) <= HAZARD_PIT_CLEAR_M) return true;
  }
  for (const pit of track.pits) {
    if (Math.abs(loopDelta(wrapped, pit.splitS, length)) <= HAZARD_PIT_CLEAR_M) return true;
    if (Math.abs(loopDelta(wrapped, pit.mergeS, length)) <= HAZARD_PIT_CLEAR_M) return true;
  }
  if (nearIceLoopRail(track, wrapped, 18)) return true;
  for (const jumpS of track.jumps) {
    const land = jumpS + 36 + DRIVE_SPEED * BLUE_RAMP_FLIGHT_SEC * 0.35;
    if (Math.abs(loopDelta(wrapped, jumpS, length)) <= HAZARD_LANDING_CLEAR_M) return true;
    if (Math.abs(loopDelta(wrapped, land, length)) <= HAZARD_LANDING_CLEAR_M) return true;
  }
  for (const ramp of track.ramps) {
    const land = ramp.s + ramp.length + DRIVE_SPEED * BLUE_RAMP_FLIGHT_SEC;
    if (Math.abs(loopDelta(wrapped, ramp.s, length)) <= HAZARD_LANDING_CLEAR_M) return true;
    if (Math.abs(loopDelta(wrapped, land, length)) <= HAZARD_LANDING_CLEAR_M) return true;
  }
  return false;
}

function openS(track: TrackRuntime, s: number): number {
  let next = positiveMod(s, track.length);
  for (let i = 0; i < 36 && hazardBlocked(track, next); i += 1) next = positiveMod(next + 9, track.length);
  return next;
}

export interface RollingHazardField {
  object: THREE.Group;
  update: (raceTime: number, dt: number, clock: number) => void;
  collide: (kartId: string, x: number, y: number, z: number, radius: number) => HazardHit | null;
  breakSlot: (id: number) => void;
  reset: () => void;
  dispose: () => void;
}

export function createRollingHazards(track: TrackRuntime): RollingHazardField | null {
  const id = track.def.id;
  if (id === "tutorial") return null;
  const theme = THEMES[id];
  const seed = SEEDS[id];
  const shared = buildShared(theme);
  const object = new THREE.Group();
  object.name = "rollingHazards";
  const slots: HazardSlot[] = [];
  const immune = new Map<string, number>();
  const half = track.def.roadHalfWidth;
  const spacing = track.length / HAZARD_COUNT;
  const hitRadius = theme.kind === "drum" ? Math.max(theme.radius, 1.62) : theme.radius;

  for (let i = 0; i < HAZARD_COUNT; i += 1) {
    const root = new THREE.Group();
    const spinner = cloneBody(shared.body);
    const ring = new THREE.Mesh(shared.ringGeo, shared.ringMat);
    ring.rotation.x = -Math.PI / 2;
    const sparks: THREE.Mesh[] = [];
    for (let s = 0; s < 4; s += 1) sparks.push(new THREE.Mesh(shared.sparkGeo, shared.sparkMat));
    root.add(ring, spinner, ...sparks);
    disableShadows(root);
    object.add(root);
    slots.push({
      id: i,
      initialS: openS(track, (i + 0.5) * spacing + seed * 3.7),
      lateral: laneOffset(i + seed, half),
      root,
      spinner,
      ring,
      sparks,
      fade: 0,
      broken: 0,
      live: false,
    });
  }

  const place = (slot: HazardSlot, s: number, raceTime: number): void => {
    const frame = frameAt(track, s);
    const ux = frame.ux ?? 0;
    const uy = frame.uy ?? 1;
    const uz = frame.uz ?? 0;
    const lift = theme.radius;
    slot.root.position.set(
      frame.x + frame.nx * slot.lateral + ux * (lift + ROAD_SURFACE_LIFT),
      frame.y + uy * (lift + ROAD_SURFACE_LIFT),
      frame.z + frame.nz * slot.lateral + uz * (lift + ROAD_SURFACE_LIFT),
    );
    _fwd.set(-frame.tx, -frame.ty, -frame.tz).normalize();
    _up.set(ux, uy, uz).normalize();
    _right.crossVectors(_up, _fwd).normalize();
    _up.crossVectors(_fwd, _right).normalize();
    _basis.makeBasis(_right, _up, _fwd);
    _quat.setFromRotationMatrix(_basis);
    slot.root.quaternion.copy(_quat);
    slot.spinner.rotation.x = -(theme.speed * Math.max(0, raceTime)) / Math.max(0.4, theme.radius);
    slot.ring.position.set(0, -lift + 0.06, 0);
    slot.sparks.forEach((spark, index) => {
      const ang = raceTime * 7 + index * 1.7 + slot.id;
      spark.position.set(Math.cos(ang) * theme.radius * 0.85, -lift * 0.35 + Math.abs(Math.sin(ang * 1.4)) * 0.45, Math.sin(ang) * theme.radius * 0.55);
    });
  };

  const paintFade = (slot: HazardSlot): void => {
    const opacity = Math.max(0, Math.min(1, slot.fade));
    const shatter = slot.broken > 0 ? Math.max(0.08, slot.broken / HAZARD_RESPAWN_SEC) : 1;
    slot.root.visible = opacity > 0.04 && slot.broken <= 0;
    slot.root.scale.setScalar(0.28 + 0.72 * opacity);
    slot.spinner.scale.setScalar(slot.broken > 0 ? 1.15 - shatter * 0.9 : 1);
  };

  return {
    object,
    update(raceTime, dt, clock) {
      for (const [kartId, left] of immune) {
        const next = left - dt;
        if (next <= 0) immune.delete(kartId);
        else immune.set(kartId, next);
      }
      for (const slot of slots) {
        if (slot.broken > 0) slot.broken = Math.max(0, slot.broken - dt);
        const s = hazardS(slot, theme.speed, raceTime, track.length);
        const blocked = hazardBlocked(track, s);
        const want = blocked || slot.broken > 0 ? 0 : 1;
        const step = dt / Math.max(0.05, HAZARD_FADE_SEC);
        slot.fade = want > slot.fade ? Math.min(want, slot.fade + step) : Math.max(want, slot.fade - step);
        slot.live = !blocked && slot.broken <= 0 && slot.fade > 0.55;
        place(slot, s, raceTime);
        paintFade(slot);
        void clock;
      }
    },
    collide(kartId, x, y, z, radius) {
      if ((immune.get(kartId) ?? 0) > 0) return null;
      for (const slot of slots) {
        if (!slot.live) continue;
        const dx = x - slot.root.position.x;
        const dz = z - slot.root.position.z;
        const dy = y - (slot.root.position.y - theme.radius);
        const reach = radius + hitRadius * 0.92;
        if (dx * dx + dz * dz > reach * reach) continue;
        if (Math.abs(dy) > theme.radius + 1.6) continue;
        const mag = Math.hypot(dx, dz) || 1;
        immune.set(kartId, HAZARD_IMMUNE_SEC);
        return { id: slot.id, x: slot.root.position.x, y: slot.root.position.y, z: slot.root.position.z, nx: dx / mag, nz: dz / mag };
      }
      return null;
    },
    breakSlot(id) {
      const slot = slots[id];
      if (!slot) return;
      slot.broken = HAZARD_RESPAWN_SEC;
      slot.live = false;
      slot.root.visible = true;
    },
    reset() {
      immune.clear();
      for (const slot of slots) {
        slot.broken = 0;
        slot.fade = 0;
        slot.live = false;
        slot.spinner.scale.setScalar(1);
        slot.root.scale.setScalar(1);
      }
    },
    dispose() {
      object.removeFromParent();
      for (const geo of shared.geos) geo.dispose();
      for (const material of shared.mats) material.dispose();
    },
  };
}

export interface TutorialHazardDrill {
  object: THREE.Group;
  spawnAhead: (playerS: number) => void;
  update: (dt: number, clock: number) => void;
  collide: (x: number, y: number, z: number, radius: number) => boolean;
  passed: (playerS: number) => boolean;
  live: () => boolean;
  clear: () => void;
  dispose: () => void;
}

export function createTutorialHazardDrill(track: TrackRuntime): TutorialHazardDrill {
  const theme = THEMES.village;
  const shared = buildShared(theme);
  const object = new THREE.Group();
  object.name = "tutorialHazardDrill";
  const slots: { s: number; lateral: number; root: THREE.Group; spinner: THREE.Group; ring: THREE.Mesh; sparks: THREE.Mesh[] }[] = [];
  const laterals = [-2.8, 2.8, 0];
  const gaps = [34, 48, 62];
  let running = false;
  let hit = false;

  for (let i = 0; i < 3; i += 1) {
    const root = new THREE.Group();
    const spinner = cloneBody(shared.body);
    const ring = new THREE.Mesh(shared.ringGeo, shared.ringMat);
    ring.rotation.x = -Math.PI / 2;
    const sparks: THREE.Mesh[] = [];
    for (let s = 0; s < 4; s += 1) sparks.push(new THREE.Mesh(shared.sparkGeo, shared.sparkMat));
    root.add(ring, spinner, ...sparks);
    disableShadows(root);
    root.visible = false;
    object.add(root);
    slots.push({ s: 0, lateral: laterals[i] ?? 0, root, spinner, ring, sparks });
  }

  const place = (slot: (typeof slots)[number], clock: number): void => {
    const frame = frameAt(track, slot.s);
    const ux = frame.ux ?? 0;
    const uy = frame.uy ?? 1;
    const uz = frame.uz ?? 0;
    const lift = theme.radius;
    slot.root.position.set(
      frame.x + frame.nx * slot.lateral + ux * (lift + ROAD_SURFACE_LIFT),
      frame.y + uy * (lift + ROAD_SURFACE_LIFT),
      frame.z + frame.nz * slot.lateral + uz * (lift + ROAD_SURFACE_LIFT),
    );
    _fwd.set(-frame.tx, -frame.ty, -frame.tz).normalize();
    _up.set(ux, uy, uz).normalize();
    _right.crossVectors(_up, _fwd).normalize();
    _up.crossVectors(_fwd, _right).normalize();
    _basis.makeBasis(_right, _up, _fwd);
    _quat.setFromRotationMatrix(_basis);
    slot.root.quaternion.copy(_quat);
    slot.spinner.rotation.x = -(theme.speed * Math.max(0, clock)) / Math.max(0.4, theme.radius);
    slot.ring.position.set(0, -lift + 0.06, 0);
    slot.sparks.forEach((spark, index) => {
      const ang = clock * 7 + index * 1.7;
      spark.position.set(Math.cos(ang) * theme.radius * 0.85, -lift * 0.35 + Math.abs(Math.sin(ang * 1.4)) * 0.45, Math.sin(ang) * theme.radius * 0.55);
    });
    slot.root.visible = running;
  };

  return {
    object,
    spawnAhead(playerS) {
      running = true;
      hit = false;
      slots.forEach((slot, index) => {
        slot.s = positiveMod(playerS + (gaps[index] ?? 34), track.length);
        slot.root.visible = true;
        slot.root.scale.setScalar(1);
      });
    },
    update(dt, clock) {
      if (!running) {
        for (const slot of slots) slot.root.visible = false;
        return;
      }
      for (const slot of slots) {
        slot.s = positiveMod(slot.s - theme.speed * dt, track.length);
        place(slot, clock);
      }
    },
    collide(x, y, z, radius) {
      if (!running || hit) return false;
      for (const slot of slots) {
        const dx = x - slot.root.position.x;
        const dz = z - slot.root.position.z;
        const dy = y - (slot.root.position.y - theme.radius);
        const reach = radius + Math.max(theme.radius, 1.62) * 0.92;
        if (dx * dx + dz * dz > reach * reach) continue;
        if (Math.abs(dy) > theme.radius + 1.6) continue;
        hit = true;
        running = false;
        for (const item of slots) item.root.visible = false;
        return true;
      }
      return false;
    },
    passed(playerS) {
      if (!running) return false;
      return slots.every((slot) => loopDelta(playerS, slot.s, track.length) > 8);
    },
    live: () => running,
    clear() {
      running = false;
      hit = false;
      for (const slot of slots) slot.root.visible = false;
    },
    dispose() {
      object.removeFromParent();
      for (const geo of shared.geos) geo.dispose();
      for (const material of shared.mats) material.dispose();
    },
  };
}
