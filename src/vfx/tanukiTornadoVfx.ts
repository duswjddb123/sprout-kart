import * as THREE from "three";
import { getSmokeTexture, type VfxNoiseMode } from "../utils/vfxNoise";
import { applyCharacterEmissive, applyCharacterNoise, CHARACTER_VFX } from "./characterVfx";
import {
  ROAD_SURFACE_LIFT,
  TANUKI_EXPLODE_AT,
  TANUKI_EXPLODE_FX_SEC,
  TANUKI_EXPLODE_RADIUS,
  TANUKI_MERGE_RING_SEC,
  TANUKI_SPLIT_RADIUS,
  TANUKI_SPLIT_SCALE,
  TANUKI_STEAL_FLY_SEC,
  TUNNEL_CLEARANCE,
} from "../config/constants";
import {
  chargePulse,
  giantHeightScale,
  giantRadius,
  giantScale,
  mergeAge,
  splitWorld,
  stormPhase,
  tornadoWorld,
  type TanukiTornado,
} from "../game/tanukiTornado";
import { isLowPowerGpu } from "../game/thermal";
import { inTunnel, type TrackRuntime } from "../game/tracks/trackData";
import { CIRCLE_ALPHA_MAP, FLAME_ALPHA_MAP } from "./alphaMaps";

const STORM_POOL = 6;
const STEAL_POOL = 8;
const BOLT_SEGS = isLowPowerGpu() ? 3 : 5;
const OUTER_BOLTS = isLowPowerGpu() ? 3 : 5;
const INNER_BOLTS = isLowPowerGpu() ? 2 : 4;
const SKY_BOLTS = isLowPowerGpu() ? 4 : 6;
const CLOVER_PER = isLowPowerGpu() ? 6 : 10;
const DUST_PER = isLowPowerGpu() ? 8 : 14;
const STREAK_POOL = isLowPowerGpu() ? 16 : 40;
const SMOKE_POOL = isLowPowerGpu() ? 8 : 18;
const Y_MARK = ROAD_SURFACE_LIFT + 0.07;
const beamUp = new THREE.Vector3(0, 1, 0);
const beamDir = new THREE.Vector3();
const dummy = new THREE.Object3D();
const hiddenScale = new THREE.Vector3(0, 0, 0);
const EMERALD = CHARACTER_VFX.tanuki.base;
const LIME = CHARACTER_VFX.tanuki.core;

export interface TanukiStealFx {
  ownerId: string;
  fromId: string;
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  age: number;
  bonus: boolean;
}

export interface TanukiPullView {
  id: string;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
}

export interface TanukiTornadoVfx {
  sync: (track: TrackRuntime, storms: readonly TanukiTornado[], steals: readonly TanukiStealFx[], pulls: readonly TanukiPullView[], dt: number) => void;
  reset: () => void;
  dispose: () => void;
}

interface FunnelView {
  root: THREE.Group;
  funnelA: THREE.Mesh;
  funnelB: THREE.Mesh;
  funnelC: THREE.Mesh;
  core: THREE.Mesh;
  dust: THREE.Mesh[];
}

interface StormView {
  root: THREE.Group;
  left: FunnelView;
  right: FunnelView;
  giant: FunnelView;
  warn: THREE.Mesh;
  flash: THREE.Mesh;
  live: boolean;
  ownerId: string;
}

interface StealView {
  root: THREE.Group;
  clover: THREE.Group;
  gold: THREE.Group;
  beam: THREE.Mesh;
  live: boolean;
}

interface PullView {
  line: THREE.Line;
  positions: Float32Array;
  live: boolean;
  id: string;
}

function disableShadows(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh || (obj as THREE.Points).isPoints || (obj as THREE.Line).isLine || (obj as THREE.InstancedMesh).isInstancedMesh) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
    }
  });
}

function additive(color: number, opacity: number, flame = false, mode: VfxNoiseMode = "swirl"): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    color,
    map: flame ? FLAME_ALPHA_MAP : CIRCLE_ALPHA_MAP,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  if (isLowPowerGpu()) return material;
  return applyCharacterNoise(material, "tanuki", { shape: mode === "radial" ? "ring" : "shell", core: color === LIME, boost: 1.3 });
}

function cloudMat(color: number, opacity: number, mode: VfxNoiseMode = "swirl", shade = 1): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    color,
    map: mode === "vortex" ? CIRCLE_ALPHA_MAP : getSmokeTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  if (isLowPowerGpu()) return material;
  return applyCharacterNoise(material, "tanuki", { core: color === LIME, boost: shade, strength: 0.9, rim: 0.45 });
}

function hideInstance(mesh: THREE.InstancedMesh, index: number): void {
  dummy.position.set(0, -80, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.copy(hiddenScale);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

const FUNNEL_SEGS = isLowPowerGpu() ? 10 : 16;
const FUNNEL_A_GEO = new THREE.CylinderGeometry(2.4, 0.55, 7.2, FUNNEL_SEGS, 1, true);
const FUNNEL_B_GEO = new THREE.CylinderGeometry(1.9, 0.42, 6.4, FUNNEL_SEGS, 1, true);
const FUNNEL_C_GEO = new THREE.CylinderGeometry(1.35, 0.28, 5.4, FUNNEL_SEGS, 1, true);
const FUNNEL_CORE_GEO = new THREE.CylinderGeometry(0.22, 0.55, 5.6, 8, 1, true);
const FUNNEL_DUST_GEO = new THREE.SphereGeometry(0.62, 6, 5);
const STORM_WARN_GEO = new THREE.RingGeometry(0.72, 1, 20);
const STORM_FLASH_GEO = new THREE.SphereGeometry(1, 10, 8);
const STEAL_BEAM_GEO = new THREE.CylinderGeometry(0.055, 0.03, 1, 6, 1, true);
const CLOVER_LEAF_GEO = new THREE.SphereGeometry(0.16, 6, 5);
const CLOVER_STEM_GEO = new THREE.CylinderGeometry(0.025, 0.03, 0.22, 5);
for (const geo of [FUNNEL_A_GEO, FUNNEL_B_GEO, FUNNEL_C_GEO, FUNNEL_CORE_GEO, FUNNEL_DUST_GEO, STORM_WARN_GEO, STORM_FLASH_GEO, STEAL_BEAM_GEO, CLOVER_LEAF_GEO, CLOVER_STEM_GEO]) {
  geo.userData.sharedGpu = true;
}

function makeClover(gold: boolean): THREE.Group {
  const group = new THREE.Group();
  const color = gold ? LIME : EMERALD;
  const emit = gold ? LIME : EMERALD;
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: emit,
    emissiveIntensity: 1.15,
    roughness: 0.32,
    metalness: 0.08,
  });
  applyCharacterEmissive(mat, "tanuki", 0.3);
  for (let i = 0; i < 4; i += 1) {
    const leaf = new THREE.Mesh(CLOVER_LEAF_GEO, mat);
    const ang = (i / 4) * Math.PI * 2;
    leaf.position.set(Math.cos(ang) * 0.14, Math.sin(ang) * 0.14, 0);
    leaf.scale.set(1, 0.72, 0.38);
    group.add(leaf);
  }
  const stem = new THREE.Mesh(
    CLOVER_STEM_GEO,
    new THREE.MeshStandardMaterial({ color: 0x3f9d45, roughness: 0.5 }),
  );
  stem.position.y = -0.2;
  group.add(stem);
  disableShadows(group);
  return group;
}

function makeFunnelMesh(geo: THREE.CylinderGeometry, color: number, opacity: number, shade: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, cloudMat(color, opacity, "vortex", shade));
  mesh.frustumCulled = false;
  return mesh;
}

function makeFunnel(): FunnelView {
  const root = new THREE.Group();
  const funnelA = makeFunnelMesh(FUNNEL_A_GEO, EMERALD, 0.42, 0.55);
  funnelA.position.y = 3.6;
  const funnelB = makeFunnelMesh(FUNNEL_B_GEO, EMERALD, 0.34, 0.85);
  funnelB.position.y = 3.3;
  const funnelC = makeFunnelMesh(FUNNEL_C_GEO, LIME, 0.28, 0.7);
  funnelC.position.y = 2.9;
  const core = new THREE.Mesh(FUNNEL_CORE_GEO, additive(LIME, 0, false, "vortex"));
  core.position.y = 2.9;
  const dust = Array.from({ length: 5 }, (_, i) => {
    const puff = new THREE.Mesh(FUNNEL_DUST_GEO, cloudMat(EMERALD, 0.28, "swirl", 0.5));
    puff.position.set(Math.cos(i * 1.3) * 0.7, 0.28, Math.sin(i * 1.3) * 0.7);
    root.add(puff);
    return puff;
  });
  root.add(funnelA, funnelB, funnelC, core);
  disableShadows(root);
  return { root, funnelA, funnelB, funnelC, core, dust };
}

function makeStorm(): StormView {
  const root = new THREE.Group();
  const left = makeFunnel();
  const right = makeFunnel();
  const giant = makeFunnel();
  const warn = new THREE.Mesh(
    STORM_WARN_GEO,
    additive(EMERALD, 0.0, false, "radial"),
  );
  warn.rotation.x = -Math.PI / 2;
  warn.position.y = Y_MARK;
  const flash = new THREE.Mesh(STORM_FLASH_GEO, additive(EMERALD, 0));
  flash.position.y = 2.4;
  root.add(left.root, right.root, giant.root, warn, flash);
  disableShadows(root);
  root.visible = false;
  return { root, left, right, giant, warn, flash, live: false, ownerId: "" };
}

function makeSteal(): StealView {
  const root = new THREE.Group();
  const clover = makeClover(false);
  const gold = makeClover(true);
  gold.visible = false;
  const beam = new THREE.Mesh(
    STEAL_BEAM_GEO,
    additive(EMERALD, 0.82, false, "flow"),
  );
  beam.frustumCulled = false;
  root.add(clover, gold, beam);
  disableShadows(root);
  root.visible = false;
  return { root, clover, gold, beam, live: false };
}

function makePull(): PullView {
  const positions = new Float32Array(6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const line = new THREE.Line(
    geo,
    new THREE.LineBasicMaterial({ color: LIME, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  line.frustumCulled = false;
  line.castShadow = false;
  line.receiveShadow = false;
  line.visible = false;
  return { line, positions, live: false, id: "" };
}

const FUNNEL_HEIGHT = 7.2;

function tunnelFit(tunnel: boolean, heightScale: number): number {
  return tunnel ? Math.min(1, (TUNNEL_CLEARANCE - 1.15) / (FUNNEL_HEIGHT * heightScale)) : 1;
}

function spinFunnel(funnel: FunnelView, age: number, spinMul: number, scale: number, heightScale: number, coreOn: boolean, pulse: number): void {
  const spin = age * (6.2 + spinMul * 5.4);
  funnel.funnelA.rotation.y = spin;
  funnel.funnelB.rotation.y = -spin * 1.28;
  funnel.funnelC.rotation.y = spin * 1.62;
  funnel.core.rotation.y = -spin * 1.9;
  funnel.root.scale.set(scale, heightScale, scale);
  const lite = isLowPowerGpu();
  funnel.funnelB.visible = !lite;
  funnel.funnelC.visible = !lite;
  (funnel.funnelA.material as THREE.MeshBasicMaterial).opacity = 0.56;
  (funnel.funnelB.material as THREE.MeshBasicMaterial).opacity = lite ? 0 : 0.5;
  (funnel.funnelC.material as THREE.MeshBasicMaterial).opacity = lite ? 0 : 0.45;
  (funnel.core.material as THREE.MeshBasicMaterial).opacity = coreOn ? 0.34 + pulse * 0.48 : 0.12;
  (funnel.core.material as THREE.MeshBasicMaterial).color.setHex(LIME).multiplyScalar(1.1 + pulse * 0.9);
  for (let i = 0; i < funnel.dust.length; i += 1) {
    const puff = funnel.dust[i];
    puff.visible = !lite && i < 3;
    if (!puff.visible) continue;
    const t = age * 2.4 + i;
    puff.position.set(Math.cos(t) * 0.85, 0.22 + Math.sin(t * 1.7) * 0.08, Math.sin(t) * 0.85);
    puff.scale.setScalar(0.9 + Math.sin(t * 2) * 0.12);
  }
}

export function createTanukiTornadoVfx(scene: THREE.Scene): TanukiTornadoVfx {
  const storms = Array.from({ length: STORM_POOL }, () => {
    const view = makeStorm();
    scene.add(view.root);
    return view;
  });
  const steals = Array.from({ length: STEAL_POOL }, () => {
    const view = makeSteal();
    scene.add(view.root);
    return view;
  });
  const pulls = Array.from({ length: 6 }, () => {
    const view = makePull();
    scene.add(view.line);
    return view;
  });

  const boltCount = STORM_POOL * (OUTER_BOLTS * 2 + SKY_BOLTS) * BOLT_SEGS;
  const innerBoltCount = STORM_POOL * INNER_BOLTS * BOLT_SEGS;
  const boltMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 1, 0.08), additive(EMERALD, 0.92), boltCount);
  const innerBoltMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 1, 0.1), additive(LIME, 0.95), innerBoltCount);
  const cloverMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 8, 6), additive(LIME, 0.88), STORM_POOL * CLOVER_PER * 3);
  const dustMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 6, 5), cloudMat(EMERALD, 0.34, "swirl", 0.6), STORM_POOL * DUST_PER * 3);
  const streakMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.08, 0.72), additive(LIME, 0.9), STORM_POOL * STREAK_POOL);
  const smokeMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.7, 7, 6), cloudMat(EMERALD, 0.4, "swirl", 0.4), STORM_POOL * SMOKE_POOL);
  boltMesh.frustumCulled = false;
  innerBoltMesh.frustumCulled = false;
  cloverMesh.frustumCulled = false;
  dustMesh.frustumCulled = false;
  streakMesh.frustumCulled = false;
  smokeMesh.frustumCulled = false;
  boltMesh.castShadow = boltMesh.receiveShadow = false;
  innerBoltMesh.castShadow = innerBoltMesh.receiveShadow = false;
  cloverMesh.castShadow = cloverMesh.receiveShadow = false;
  dustMesh.castShadow = dustMesh.receiveShadow = false;
  streakMesh.castShadow = streakMesh.receiveShadow = false;
  smokeMesh.castShadow = smokeMesh.receiveShadow = false;
  scene.add(boltMesh, innerBoltMesh, cloverMesh, dustMesh, streakMesh, smokeMesh);

  const resetInstances = (): void => {
    for (let i = 0; i < boltCount; i += 1) hideInstance(boltMesh, i);
    for (let i = 0; i < innerBoltCount; i += 1) hideInstance(innerBoltMesh, i);
    for (let i = 0; i < STORM_POOL * CLOVER_PER * 3; i += 1) hideInstance(cloverMesh, i);
    for (let i = 0; i < STORM_POOL * DUST_PER * 3; i += 1) hideInstance(dustMesh, i);
    for (let i = 0; i < STORM_POOL * STREAK_POOL; i += 1) hideInstance(streakMesh, i);
    for (let i = 0; i < STORM_POOL * SMOKE_POOL; i += 1) hideInstance(smokeMesh, i);
    boltMesh.instanceMatrix.needsUpdate = true;
    innerBoltMesh.instanceMatrix.needsUpdate = true;
    cloverMesh.instanceMatrix.needsUpdate = true;
    dustMesh.instanceMatrix.needsUpdate = true;
    streakMesh.instanceMatrix.needsUpdate = true;
    smokeMesh.instanceMatrix.needsUpdate = true;
  };
  resetInstances();

  const placeBolt = (
    mesh: THREE.InstancedMesh,
    cursor: { n: number },
    limit: number,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    thick: number,
  ): void => {
    if (cursor.n >= limit) return;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz) || 0.01;
    dummy.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    dummy.scale.set(thick, len, thick);
    dummy.quaternion.setFromUnitVectors(beamUp, beamDir.set(dx / len, dy / len, dz / len));
    dummy.updateMatrix();
    mesh.setMatrixAt(cursor.n, dummy.matrix);
    cursor.n += 1;
  };

  const emitBolts = (
    cursor: { n: number },
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    age: number,
    bolts: number,
    inner: boolean,
  ): void => {
    for (let b = 0; b < bolts; b += 1) {
      const flicker = Math.sin(age * (inner ? 28 : 18) + b * 1.7);
      if (flicker < -0.15) continue;
      let px = x;
      let py = y + 0.4;
      let pz = z;
      for (let s = 0; s < BOLT_SEGS; s += 1) {
        const u = (s + 1) / BOLT_SEGS;
        const ang = age * 3.2 + b * 1.4 + s * 0.8;
        const jag = (inner ? 0.35 : 0.55) * radius;
        const nx = x + Math.cos(ang) * (radius * (inner ? 0.28 : 0.92) + Math.sin(age * 21 + s) * jag);
        const ny = y + 0.35 + u * height;
        const nz = z + Math.sin(ang) * (radius * (inner ? 0.28 : 0.92) + Math.cos(age * 19 + s) * jag);
        placeBolt(inner ? innerBoltMesh : boltMesh, cursor, inner ? innerBoltCount : boltCount, px, py, pz, nx, ny, nz, inner ? 0.12 : 0.08);
        px = nx;
        py = ny;
        pz = nz;
      }
    }
  };

  return {
    sync(track, stormList, stealList, pullList, dt) {
      const liveStorm = new Set(stormList.map((item) => item.ownerId));
      for (const view of storms) {
        if (view.live && !liveStorm.has(view.ownerId)) {
          view.live = false;
          view.root.visible = false;
        }
      }
      resetInstances();
      const bolts = { n: 0 };
      const innerBolts = { n: 0 };
      let cloverCursor = 0;
      let dustCursor = 0;
      let streakCursor = 0;
      let smokeCursor = 0;

      for (const storm of stormList) {
        let view = storms.find((item) => item.live && item.ownerId === storm.ownerId);
        if (!view) {
          view = storms.find((item) => !item.live) ?? storms[0];
          view.live = true;
          view.ownerId = storm.ownerId;
        }
        const phase = stormPhase(storm);
        const world = tornadoWorld(track, storm);
        const tunnel = inTunnel(track, world.s);
        const pulse = chargePulse(storm);
        view.root.visible = true;
        view.root.position.set(0, 0, 0);
        view.root.rotation.set(0, 0, 0);

        const showSplit = phase === "split";
        const showGiant = phase === "merged" || phase === "charge";
        const exploding = phase === "explode";
        const sinceMerge = mergeAge(storm);
        const merging = showGiant && sinceMerge >= 0 && sinceMerge < TANUKI_MERGE_RING_SEC;
        view.left.root.visible = showSplit;
        view.right.root.visible = showSplit;
        view.giant.root.visible = showGiant;
        view.warn.visible = phase === "charge" || merging || exploding;
        view.flash.visible = exploding || (merging && sinceMerge < 0.22);

        if (showSplit) {
          const left = splitWorld(track, storm, 1);
          const right = splitWorld(track, storm, -1);
          view.left.root.position.set(left.x, left.y, left.z);
          view.right.root.position.set(right.x, right.y, right.z);
          view.left.root.rotation.y = left.yaw;
          view.right.root.rotation.y = right.yaw;
          const heightScale = TANUKI_SPLIT_SCALE * tunnelFit(tunnel, TANUKI_SPLIT_SCALE);
          spinFunnel(view.left, storm.age, 0.4, TANUKI_SPLIT_SCALE, heightScale, false, 0);
          spinFunnel(view.right, storm.age + 0.4, 0.4, TANUKI_SPLIT_SCALE, heightScale, false, 0);
          emitBolts(bolts, left.x, left.y, left.z, TANUKI_SPLIT_RADIUS, 6.6 * heightScale, storm.age, OUTER_BOLTS, false);
          emitBolts(bolts, right.x, right.y, right.z, TANUKI_SPLIT_RADIUS, 6.6 * heightScale, storm.age + 0.3, OUTER_BOLTS, false);
          for (const pose of [left, right]) {
            for (let i = 0; i < CLOVER_PER && cloverCursor < STORM_POOL * CLOVER_PER * 3; i += 1) {
              const t = storm.age * 2.1 + i * 0.62;
              const climb = (t * 0.33) % 1;
              dummy.position.set(
                pose.x + Math.cos(t) * TANUKI_SPLIT_RADIUS * (0.35 + climb * 0.45),
                pose.y + 0.3 + climb * 6.2 * heightScale,
                pose.z + Math.sin(t) * TANUKI_SPLIT_RADIUS * (0.35 + climb * 0.45),
              );
              dummy.scale.setScalar(0.85 * TANUKI_SPLIT_SCALE);
              dummy.rotation.set(t, t * 1.4, 0);
              dummy.updateMatrix();
              cloverMesh.setMatrixAt(cloverCursor, dummy.matrix);
              cloverCursor += 1;
            }
            for (let i = 0; i < DUST_PER && dustCursor < STORM_POOL * DUST_PER * 3; i += 1) {
              const t = storm.age * 1.6 + i * 0.4;
              const orbit = 1.3 * TANUKI_SPLIT_SCALE;
              dummy.position.set(pose.x + Math.cos(t) * orbit, pose.y + 0.18 + (i % 3) * 0.12, pose.z + Math.sin(t) * orbit);
              dummy.scale.setScalar((0.7 + (i % 4) * 0.12) * TANUKI_SPLIT_SCALE);
              dummy.rotation.set(0, 0, 0);
              dummy.updateMatrix();
              dustMesh.setMatrixAt(dustCursor, dummy.matrix);
              dustCursor += 1;
            }
          }
        }

        if (showGiant) {
          const scale = giantScale(storm);
          const radius = giantRadius(storm);
          view.giant.root.position.set(world.x, world.y, world.z);
          view.giant.root.rotation.y = world.yaw;
          const jitter = pulse > 0 ? Math.sin(storm.age * 42) * 0.08 * pulse : 0;
          view.giant.root.position.x += jitter;
          view.giant.root.position.z -= jitter;
          const rawHeight = giantHeightScale(storm);
          const heightScale = rawHeight * tunnelFit(tunnel, rawHeight);
          spinFunnel(view.giant, storm.age, 1 + scale * 0.25, scale, heightScale, true, pulse);
          emitBolts(bolts, world.x, world.y, world.z, radius, 7.0 * heightScale, storm.age, OUTER_BOLTS + 1, false);
          emitBolts(innerBolts, world.x, world.y, world.z, radius, 6.2 * heightScale, storm.age + 0.2, INNER_BOLTS, true);
          if (merging) {
            const u = sinceMerge / TANUKI_MERGE_RING_SEC;
            const ease = 1 - (1 - u) * (1 - u) * (1 - u);
            view.warn.position.set(world.x, world.y + Y_MARK + 0.05, world.z);
            view.warn.scale.setScalar(1.5 + ease * (radius * 1.45));
            (view.warn.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - u * u);
            (view.warn.material as THREE.MeshBasicMaterial).color.setHex(u < 0.35 ? LIME : EMERALD);
            if (view.flash.visible) {
              const f = sinceMerge / 0.22;
              view.flash.position.set(world.x, world.y + 2.6, world.z);
              view.flash.scale.setScalar(1.6 + f * radius * 0.7);
              (view.flash.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - f);
              (view.flash.material as THREE.MeshBasicMaterial).color.setHex(LIME);
            }
          } else if (phase === "charge") {
            const warnU = pulse;
            view.warn.position.set(world.x, world.y + Y_MARK, world.z);
            view.warn.scale.setScalar(radius * (0.7 + warnU * 0.9));
            (view.warn.material as THREE.MeshBasicMaterial).opacity = 0.28 + 0.5 * Math.abs(Math.sin(storm.age * 14));
            (view.warn.material as THREE.MeshBasicMaterial).color.setHex(Math.sin(storm.age * 10) > 0 ? EMERALD : LIME);
          }
          for (let i = 0; i < CLOVER_PER + 4 && cloverCursor < STORM_POOL * CLOVER_PER * 3; i += 1) {
            const t = storm.age * (2.4 + scale) + i * 0.5;
            const climb = (t * 0.3) % 1;
            dummy.position.set(
              world.x + Math.cos(t) * radius * (0.28 + climb * 0.5),
              world.y + 0.35 + climb * 7.0 * heightScale,
              world.z + Math.sin(t) * radius * (0.28 + climb * 0.5),
            );
            dummy.scale.setScalar(0.9 + scale * 0.12);
            dummy.rotation.set(t, t, 0);
            dummy.updateMatrix();
            cloverMesh.setMatrixAt(cloverCursor, dummy.matrix);
            cloverCursor += 1;
          }
          for (let i = 0; i < DUST_PER + 4 && dustCursor < STORM_POOL * DUST_PER * 3; i += 1) {
            const t = storm.age * 1.8 + i * 0.35;
            dummy.position.set(world.x + Math.cos(t) * radius * 0.55, world.y + 0.2, world.z + Math.sin(t) * radius * 0.55);
            dummy.scale.setScalar(0.85 + scale * 0.2);
            dummy.updateMatrix();
            dustMesh.setMatrixAt(dustCursor, dummy.matrix);
            dustCursor += 1;
          }
        }

        if (exploding) {
          const u = Math.min(1, (storm.age - TANUKI_EXPLODE_AT) / TANUKI_EXPLODE_FX_SEC);
          const fade = 1 - u;
          const burst = TANUKI_EXPLODE_RADIUS;
          const ease = 1 - fade * fade;
          view.flash.position.set(world.x, world.y + 2.2, world.z);
          view.flash.scale.setScalar(2 + ease * burst * 0.85);
          (view.flash.material as THREE.MeshBasicMaterial).opacity = 0.88 * fade * fade;
          (view.flash.material as THREE.MeshBasicMaterial).color.setHex(u < 0.28 ? LIME : EMERALD);
          view.warn.position.set(world.x, world.y + Y_MARK + 0.05, world.z);
          view.warn.scale.setScalar(2 + ease * (burst - 2));
          (view.warn.material as THREE.MeshBasicMaterial).opacity = 0.95 * fade;
          (view.warn.material as THREE.MeshBasicMaterial).color.setHex(u < 0.4 ? LIME : EMERALD);
          for (let b = 0; fade > 0.08 && b < SKY_BOLTS; b += 1) {
            const ang = (b / SKY_BOLTS) * Math.PI * 2 + storm.age;
            let px = world.x;
            let py = world.y + 1.2;
            let pz = world.z;
            for (let s = 0; s < BOLT_SEGS; s += 1) {
              const t = (s + 1) / BOLT_SEGS;
              const nx = world.x + Math.cos(ang) * (1.2 + t * burst * 0.75) + Math.sin(storm.age * 30 + s) * 0.4;
              const ny = world.y + 1.2 + t * 11;
              const nz = world.z + Math.sin(ang) * (1.2 + t * burst * 0.75) + Math.cos(storm.age * 26 + s) * 0.4;
              placeBolt(boltMesh, bolts, boltCount, px, py, pz, nx, ny, nz, 0.14);
              px = nx;
              py = ny;
              pz = nz;
            }
          }
          for (let i = 0; i < STREAK_POOL && streakCursor < STORM_POOL * STREAK_POOL; i += 1) {
            const ang = (i / STREAK_POOL) * Math.PI * 2 + i * 0.17;
            const dist = 0.8 + ease * (burst * 0.8 + (i % 5) * 0.6);
            dummy.position.set(world.x + Math.cos(ang) * dist, world.y + 1.1 + Math.sin(i) * 1.4 + u * 2.2, world.z + Math.sin(ang) * dist);
            dummy.scale.set(fade, fade, fade * (1.1 + fade));
            dummy.rotation.set(0.4, ang, 0.2);
            dummy.updateMatrix();
            streakMesh.setMatrixAt(streakCursor, dummy.matrix);
            streakCursor += 1;
          }
          for (let i = 0; i < SMOKE_POOL && smokeCursor < STORM_POOL * SMOKE_POOL; i += 1) {
            const ang = (i / SMOKE_POOL) * Math.PI * 2;
            const dist = 0.6 + ease * burst * 0.55;
            dummy.position.set(world.x + Math.cos(ang) * dist, world.y + 0.8 + u * 2.4 + (i % 3) * 0.3, world.z + Math.sin(ang) * dist);
            dummy.scale.setScalar(fade < 0.04 ? 0 : (1.6 + u * 2.4) * fade);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            smokeMesh.setMatrixAt(smokeCursor, dummy.matrix);
            smokeCursor += 1;
          }
        }
      }

      for (let i = bolts.n; i < boltCount; i += 1) hideInstance(boltMesh, i);
      for (let i = innerBolts.n; i < innerBoltCount; i += 1) hideInstance(innerBoltMesh, i);
      for (let i = cloverCursor; i < STORM_POOL * CLOVER_PER * 3; i += 1) hideInstance(cloverMesh, i);
      for (let i = dustCursor; i < STORM_POOL * DUST_PER * 3; i += 1) hideInstance(dustMesh, i);
      for (let i = streakCursor; i < STORM_POOL * STREAK_POOL; i += 1) hideInstance(streakMesh, i);
      for (let i = smokeCursor; i < STORM_POOL * SMOKE_POOL; i += 1) hideInstance(smokeMesh, i);
      boltMesh.instanceMatrix.needsUpdate = true;
      innerBoltMesh.instanceMatrix.needsUpdate = true;
      cloverMesh.instanceMatrix.needsUpdate = true;
      dustMesh.instanceMatrix.needsUpdate = true;
      streakMesh.instanceMatrix.needsUpdate = true;
      smokeMesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < steals.length; i += 1) {
        const view = steals[i];
        const item = stealList[i];
        if (!item || item.age >= TANUKI_STEAL_FLY_SEC) {
          view.live = false;
          view.root.visible = false;
          continue;
        }
        view.live = true;
        view.root.visible = true;
        const u = Math.min(1, item.age / TANUKI_STEAL_FLY_SEC);
        const ease = u * u * (3 - 2 * u);
        const lift = Math.sin(u * Math.PI) * (item.bonus ? 2.05 : 2.65);
        const x = item.fromX + (item.toX - item.fromX) * ease;
        const y = item.fromY + (item.toY - item.fromY) * ease + lift;
        const z = item.fromZ + (item.toZ - item.fromZ) * ease;
        view.clover.visible = !item.bonus;
        view.gold.visible = item.bonus;
        const shown = item.bonus ? view.gold : view.clover;
        shown.position.set(x, y, z);
        shown.rotation.y += dt * 9;
        shown.scale.setScalar(1.15 + Math.sin(u * Math.PI) * 0.25);
        view.beam.position.set((item.fromX + x) * 0.5, (item.fromY + y) * 0.5, (item.fromZ + z) * 0.5);
        (view.beam.material as THREE.MeshBasicMaterial).color.setHex(item.bonus ? LIME : EMERALD);
        const dx = x - item.fromX;
        const dy = y - item.fromY;
        const dz = z - item.fromZ;
        const len = Math.hypot(dx, dy, dz) || 0.01;
        view.beam.scale.set(1, len, 1);
        beamDir.set(dx / len, dy / len, dz / len);
        view.beam.quaternion.setFromUnitVectors(beamUp, beamDir);
      }

      const livePull = new Set(pullList.map((item) => item.id));
      for (const view of pulls) {
        if (view.live && !livePull.has(view.id)) {
          view.live = false;
          view.line.visible = false;
        }
      }
      for (const item of pullList) {
        let view = pulls.find((entry) => entry.live && entry.id === item.id);
        if (!view) {
          view = pulls.find((entry) => !entry.live) ?? pulls[0];
          view.live = true;
          view.id = item.id;
        }
        view.line.visible = true;
        view.positions[0] = item.x;
        view.positions[1] = item.y + 0.55;
        view.positions[2] = item.z;
        view.positions[3] = item.tx;
        view.positions[4] = item.ty + 0.8;
        view.positions[5] = item.tz;
        view.line.geometry.attributes.position.needsUpdate = true;
      }
    },
    reset() {
      for (const view of storms) {
        view.live = false;
        view.root.visible = false;
      }
      for (const view of steals) {
        view.live = false;
        view.root.visible = false;
      }
      for (const view of pulls) {
        view.live = false;
        view.line.visible = false;
      }
      resetInstances();
    },
    dispose() {
      this.reset();
      const dump = (root: THREE.Object3D) => {
        root.removeFromParent();
        root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry && !mesh.geometry.userData.sharedGpu) mesh.geometry.dispose();
          const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((item) => item.dispose());
          else mat?.dispose();
        });
      };
      for (const view of storms) dump(view.root);
      for (const view of steals) dump(view.root);
      for (const view of pulls) dump(view.line);
      boltMesh.removeFromParent();
      innerBoltMesh.removeFromParent();
      cloverMesh.removeFromParent();
      dustMesh.removeFromParent();
      streakMesh.removeFromParent();
      smokeMesh.removeFromParent();
      for (const geo of [FUNNEL_A_GEO, FUNNEL_B_GEO, FUNNEL_C_GEO, FUNNEL_CORE_GEO, FUNNEL_DUST_GEO, STORM_WARN_GEO, STORM_FLASH_GEO, STEAL_BEAM_GEO, CLOVER_LEAF_GEO, CLOVER_STEM_GEO]) {
        geo.dispose();
      }
      boltMesh.geometry.dispose();
      innerBoltMesh.geometry.dispose();
      cloverMesh.geometry.dispose();
      dustMesh.geometry.dispose();
      streakMesh.geometry.dispose();
      smokeMesh.geometry.dispose();
      (boltMesh.material as THREE.Material).dispose();
      (innerBoltMesh.material as THREE.Material).dispose();
      (cloverMesh.material as THREE.Material).dispose();
      (dustMesh.material as THREE.Material).dispose();
      (streakMesh.material as THREE.Material).dispose();
      (smokeMesh.material as THREE.Material).dispose();
    },
  };
}
