import * as THREE from "three";
import { getSparkTexture } from "../utils/vfxNoise";
import { applyCharacterEmissive, applyCharacterNoise, applyCharacterPoints, CHARACTER_VFX, characterNoiseOf } from "./characterVfx";
import {
  BULL_FINISH_RADIUS_M,
  BULL_MANTLE_RISE_SEC,
  BULL_MANTLE_WARN_SEC,
  KART_METER_M,
} from "../config/constants";
import { CIRCLE_ALPHA_MAP } from "./alphaMaps";
import { isLowPowerGpu } from "../game/thermal";

const CRIMSON = CHARACTER_VFX.bull.base;
const LAVA = CHARACTER_VFX.bull.core;
const MANTLE_POOL = 4;
const BURST_POOL = 8;
const STAR_POOL = 4;
const FINISH_POOL = 4;
const FLASH_POOL = 4;
const SPARK_COUNT = 36;
const TRAIL_COUNT = 28;

export interface BullMantleView {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  age: number;
  remain: number;
  ceremony: number;
}

export interface BullSquashView {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  age: number;
  stun: number;
  recover: number;
}

export interface BullHornVfx {
  sync: (mantles: readonly BullMantleView[], squashes: readonly BullSquashView[], dt: number) => void;
  crushBurst: (x: number, y: number, z: number) => void;
  clashBurst: (x: number, y: number, z: number) => void;
  castFlash: (x: number, y: number, z: number) => void;
  finishBurst: (x: number, y: number, z: number, yaw: number) => void;
  reset: () => void;
  dispose: () => void;
}

interface MantleFx {
  root: THREE.Group;
  horns: THREE.Group;
  visor: THREE.Mesh;
  rimL: THREE.Mesh;
  rimR: THREE.Mesh;
  ring: THREE.Mesh;
  ringInner: THREE.Mesh;
  wave: THREE.Mesh;
  trail: THREE.Points;
  trailPos: Float32Array;
  sparks: THREE.Points;
  sparkPos: Float32Array;
  live: boolean;
  id: string;
}

interface BurstFx {
  root: THREE.Group;
  ring: THREE.Mesh;
  ringGold: THREE.Mesh;
  shards: THREE.InstancedMesh;
  life: number;
  maxLife: number;
}

interface StarFx {
  root: THREE.Group;
  stars: THREE.Mesh[];
  ring: THREE.Mesh;
  live: boolean;
  id: string;
}

interface FinishFx {
  root: THREE.Group;
  ring: THREE.Mesh;
  ringInner: THREE.Mesh;
  crack: THREE.Mesh;
  shards: THREE.InstancedMesh;
  life: number;
  maxLife: number;
}

interface FlashFx {
  root: THREE.Group;
  core: THREE.Mesh;
  ring: THREE.Mesh;
  life: number;
  maxLife: number;
}

function disableShadows(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh || (obj as THREE.Points).isPoints) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    }
  });
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

function hornCurve(side: number): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.22, 0.42, 1.42),
    new THREE.Vector3(side * 0.78, 0.52, 1.22),
    new THREE.Vector3(side * 1.28, 0.72, 0.62),
    new THREE.Vector3(side * 1.52, 1.12, -0.02),
    new THREE.Vector3(side * 1.34, 1.58, -0.62),
    new THREE.Vector3(side * 0.96, 2.08, -1.08),
    new THREE.Vector3(side * 0.62, 2.52, -1.32),
  ]);
}

const HORN_BODY_L = new THREE.TubeGeometry(hornCurve(-1), isLowPowerGpu() ? 14 : 28, 0.18, 6, false);
const HORN_BODY_R = new THREE.TubeGeometry(hornCurve(1), isLowPowerGpu() ? 14 : 28, 0.18, 6, false);
const HORN_RIM_L = new THREE.TubeGeometry(hornCurve(-1), isLowPowerGpu() ? 12 : 28, 0.06, 6, false);
const HORN_RIM_R = new THREE.TubeGeometry(hornCurve(1), isLowPowerGpu() ? 12 : 28, 0.06, 6, false);
const BULL_VISOR_GEO = new THREE.SphereGeometry(0.62, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.48);
const BULL_RING_GEO = new THREE.TorusGeometry(1.22, 0.055, 6, 18);
const BULL_RING_INNER_GEO = new THREE.TorusGeometry(0.86, 0.035, 6, 16);
const BULL_WAVE_GEO = new THREE.TorusGeometry(1.05, 0.028, 6, 16);
const BULL_BURST_RING_GEO = new THREE.RingGeometry(0.22, 0.48, 16);
const BULL_BURST_GOLD_GEO = new THREE.RingGeometry(0.12, 0.28, 14);
const BULL_SHARD_GEO = new THREE.SphereGeometry(0.11, 6, 5);
const BULL_FINISH_RING_GEO = new THREE.RingGeometry(0.42, 0.92, 20);
const BULL_FINISH_INNER_GEO = new THREE.RingGeometry(0.18, 0.48, 16);
const BULL_CRACK_GEO = new THREE.CircleGeometry(1, 16);
const BULL_FINISH_SHARD_GEO = new THREE.SphereGeometry(0.16, 6, 5);
const BULL_FLASH_CORE_GEO = new THREE.SphereGeometry(0.72, 8, 6);
const BULL_FLASH_RING_GEO = new THREE.RingGeometry(0.28, 0.7, 16);
for (const geo of [HORN_BODY_L, HORN_BODY_R, HORN_RIM_L, HORN_RIM_R, BULL_VISOR_GEO, BULL_RING_GEO, BULL_RING_INNER_GEO, BULL_WAVE_GEO, BULL_BURST_RING_GEO, BULL_BURST_GOLD_GEO, BULL_SHARD_GEO, BULL_FINISH_RING_GEO, BULL_FINISH_INNER_GEO, BULL_CRACK_GEO, BULL_FINISH_SHARD_GEO, BULL_FLASH_CORE_GEO, BULL_FLASH_RING_GEO]) {
  geo.userData.sharedGpu = true;
}

function makeHorn(side: number, mat: THREE.Material, radius: number): THREE.Mesh {
  const geo = radius > 0.1 ? (side < 0 ? HORN_BODY_L : HORN_BODY_R) : (side < 0 ? HORN_RIM_L : HORN_RIM_R);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

function makeMantle(): MantleFx {
  const root = new THREE.Group();
  const horns = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: CRIMSON,
    emissive: CRIMSON,
    emissiveIntensity: 0.85,
    roughness: 0.28,
    metalness: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: LAVA,
    emissive: LAVA,
    emissiveIntensity: 1.65,
    roughness: 0.22,
    metalness: 0.35,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x8a1020,
    emissive: CRIMSON,
    emissiveIntensity: 0.72,
    roughness: 0.3,
    metalness: 0.28,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  applyCharacterEmissive(bodyMat, "bull", 0.45);
  applyCharacterEmissive(rimMat, "bull", 0.4);
  applyCharacterEmissive(visorMat, "bull", 0.35);
  horns.add(makeHorn(-1, bodyMat, 0.18));
  horns.add(makeHorn(1, bodyMat, 0.18));
  const rimL = makeHorn(-1, rimMat, 0.06);
  const rimR = makeHorn(1, rimMat, 0.06);
  rimL.scale.setScalar(1.04);
  rimR.scale.setScalar(1.04);
  horns.add(rimL, rimR);
  const visor = new THREE.Mesh(BULL_VISOR_GEO, visorMat);
  visor.scale.set(1.18, 0.42, 0.72);
  visor.position.set(0, 0.58, 0.86);
  visor.rotation.x = 0.72;
  const ring = new THREE.Mesh(
    BULL_RING_GEO,
    applyCharacterNoise(new THREE.MeshBasicMaterial({ color: CRIMSON, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }), "bull", { boost: 1.3 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.1;
  const ringInner = new THREE.Mesh(
    BULL_RING_INNER_GEO,
    applyCharacterNoise(new THREE.MeshBasicMaterial({ color: LAVA, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0.82, depthWrite: false, blending: THREE.AdditiveBlending }), "bull", { core: true, boost: 1.3 }),
  );
  ringInner.rotation.x = Math.PI / 2;
  ringInner.position.y = 0.12;
  const wave = new THREE.Mesh(
    BULL_WAVE_GEO,
    applyCharacterNoise(new THREE.MeshBasicMaterial({ color: LAVA, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }), "bull", { core: true, boost: 1.3 }),
  );
  wave.rotation.x = Math.PI / 2;
  wave.position.y = 0.55;
  const trailPos = new Float32Array(TRAIL_COUNT * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
  const trail = new THREE.Points(
    trailGeo,
    applyCharacterPoints(new THREE.PointsMaterial({ color: CRIMSON, map: getSparkTexture(), size: 0.22, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending }), "bull"),
  );
  trail.frustumCulled = false;
  const sparkPos = new Float32Array(SPARK_COUNT * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(
    sparkGeo,
    applyCharacterPoints(new THREE.PointsMaterial({ color: LAVA, map: getSparkTexture(), size: 0.16, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }), "bull", true),
  );
  sparks.frustumCulled = false;
  root.add(horns, visor, ring, ringInner, wave, trail, sparks);
  disableShadows(root);
  root.visible = false;
  return { root, horns, visor, rimL, rimR, ring, ringInner, wave, trail, trailPos, sparks, sparkPos, live: false, id: "" };
}

const burstDummy = new THREE.Object3D();

function makeBurst(): BurstFx {
  const root = new THREE.Group();
  const ring = new THREE.Mesh(
    BULL_BURST_RING_GEO,
    applyCharacterNoise(new THREE.MeshBasicMaterial({ color: CRIMSON, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), "bull", { shape: "ring", boost: 1.3 }),
  );
  ring.rotation.x = -Math.PI / 2;
  const ringGold = new THREE.Mesh(
    BULL_BURST_GOLD_GEO,
    applyCharacterNoise(new THREE.MeshBasicMaterial({ color: LAVA, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), "bull", { shape: "ring", core: true, boost: 1.3 }),
  );
  ringGold.rotation.x = -Math.PI / 2;
  const shards = new THREE.InstancedMesh(
    BULL_SHARD_GEO,
    applyCharacterNoise(new THREE.MeshBasicMaterial({ color: LAVA, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending }), "bull", { shape: "spark", core: true, boost: 1.3 }),
    10,
  );
  shards.frustumCulled = false;
  for (let i = 0; i < 10; i += 1) {
    burstDummy.position.set(0, -40, 0);
    burstDummy.scale.set(0, 0, 0);
    burstDummy.rotation.set(0, 0, 0);
    burstDummy.updateMatrix();
    shards.setMatrixAt(i, burstDummy.matrix);
  }
  shards.instanceMatrix.needsUpdate = true;
  root.add(ring, ringGold, shards);
  disableShadows(root);
  root.visible = false;
  return { root, ring, ringGold, shards, life: 0, maxLife: 0.42 };
}

function makeStar(): THREE.Mesh {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const ang = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.16 : 0.07;
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const mesh = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshBasicMaterial({ color: 0xffe27a, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

function makeStars(): StarFx {
  const root = new THREE.Group();
  const stars = [makeStar(), makeStar(), makeStar()];
  for (const star of stars) root.add(star);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.03, 6, 18),
    applyCharacterNoise(new THREE.MeshBasicMaterial({ color: LAVA, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }), "bull", { core: true }),
  );
  ring.rotation.x = Math.PI / 2;
  root.add(ring);
  disableShadows(root);
  root.visible = false;
  return { root, stars, ring, live: false, id: "" };
}

function makeFinish(): FinishFx {
  const root = new THREE.Group();
  const ring = new THREE.Mesh(
    BULL_FINISH_RING_GEO,
    applyCharacterNoise(new THREE.MeshBasicMaterial({ color: CRIMSON, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0.96, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), "bull", { shape: "ring", boost: 1.45 }),
  );
  ring.rotation.x = -Math.PI / 2;
  const ringInner = new THREE.Mesh(
    BULL_FINISH_INNER_GEO,
    applyCharacterNoise(new THREE.MeshBasicMaterial({ color: LAVA, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), "bull", { shape: "ring", core: true, boost: 1.45 }),
  );
  ringInner.rotation.x = -Math.PI / 2;
  const crack = new THREE.Mesh(
    BULL_CRACK_GEO,
    applyCharacterNoise(new THREE.MeshBasicMaterial({ color: LAVA, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), "bull", { boost: 1.35 }),
  );
  crack.rotation.x = -Math.PI / 2;
  crack.position.y = 0.03;
  const shards = new THREE.InstancedMesh(
    BULL_FINISH_SHARD_GEO,
    applyCharacterNoise(new THREE.MeshBasicMaterial({ color: LAVA, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0.94, depthWrite: false, blending: THREE.AdditiveBlending }), "bull", { shape: "spark", core: true, boost: 1.4 }),
    16,
  );
  shards.frustumCulled = false;
  for (let i = 0; i < 16; i += 1) {
    burstDummy.position.set(0, -40, 0);
    burstDummy.scale.set(0, 0, 0);
    burstDummy.updateMatrix();
    shards.setMatrixAt(i, burstDummy.matrix);
  }
  shards.instanceMatrix.needsUpdate = true;
  root.add(ring, ringInner, crack, shards);
  disableShadows(root);
  root.visible = false;
  return { root, ring, ringInner, crack, shards, life: 0, maxLife: 0.62 };
}

function makeFlash(): FlashFx {
  const root = new THREE.Group();
  const core = new THREE.Mesh(
    BULL_FLASH_CORE_GEO,
    applyCharacterNoise(new THREE.MeshBasicMaterial({ color: CRIMSON, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending }), "bull", { core: true, boost: 1.5 }),
  );
  const ring = new THREE.Mesh(
    BULL_FLASH_RING_GEO,
    applyCharacterNoise(new THREE.MeshBasicMaterial({ color: LAVA, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), "bull", { shape: "ring", core: true, boost: 1.4 }),
  );
  ring.rotation.x = -Math.PI / 2;
  root.add(core, ring);
  disableShadows(root);
  root.visible = false;
  return { root, core, ring, life: 0, maxLife: 0.28 };
}

export function createBullHornVfx(scene: THREE.Scene): BullHornVfx {
  const mantles = Array.from({ length: MANTLE_POOL }, () => {
    const fx = makeMantle();
    scene.add(fx.root);
    return fx;
  });
  const bursts = Array.from({ length: BURST_POOL }, () => {
    const fx = makeBurst();
    scene.add(fx.root);
    return fx;
  });
  const stars = Array.from({ length: STAR_POOL }, () => {
    const fx = makeStars();
    scene.add(fx.root);
    return fx;
  });
  const finishes = Array.from({ length: FINISH_POOL }, () => {
    const fx = makeFinish();
    scene.add(fx.root);
    return fx;
  });
  const flashes = Array.from({ length: FLASH_POOL }, () => {
    const fx = makeFlash();
    scene.add(fx.root);
    return fx;
  });

  const spawnBurst = (x: number, y: number, z: number, gold: boolean): void => {
    const slot = bursts.find((item) => item.life <= 0) ?? bursts[0];
    slot.life = gold ? 0.28 : 0.42;
    slot.maxLife = slot.life;
    slot.root.visible = true;
    slot.root.position.set(x, y + 0.18, z);
    (slot.ring.material as THREE.MeshBasicMaterial).color.setHex(gold ? 0xffd27a : CRIMSON).multiplyScalar(1.3);
    (slot.ringGold.material as THREE.MeshBasicMaterial).color.setHex(gold ? 0xfff4c8 : LAVA).multiplyScalar(1.3);
  };

  return {
    sync(mantleViews, squashViews, dt) {
      const liveMantle = new Set(mantleViews.map((item) => item.id));
      for (const fx of mantles) {
        if (fx.live && !liveMantle.has(fx.id)) {
          fx.live = false;
          fx.root.visible = false;
        }
      }
      for (const view of mantleViews) {
        let fx = mantles.find((item) => item.live && item.id === view.id);
        if (!fx) {
          fx = mantles.find((item) => !item.live) ?? mantles[0];
          fx.live = true;
          fx.id = view.id;
        }
        fx.root.visible = true;
        fx.root.position.set(view.x, view.y, view.z);
        fx.root.rotation.y = view.yaw;
        const rise = Math.min(1, view.age / BULL_MANTLE_RISE_SEC);
        const riseE = easeOutBack(rise);
        const warn = view.remain < BULL_MANTLE_WARN_SEC ? 1 + Math.sin(view.age * 28) * 0.08 : 1;
        const fade = view.remain <= 0 ? 0 : view.remain < 0.18 ? view.remain / 0.18 : 1;
        fx.horns.scale.setScalar((0.18 + 0.82 * riseE) * warn);
        fx.horns.position.y = (1 - riseE) * -0.55;
        fx.visor.scale.set(1.18 * riseE, 0.42 * riseE, 0.72 * riseE);
        (fx.visor.material as THREE.MeshStandardMaterial).opacity = 0.92 * fade;
        (fx.visor.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.72 + Math.sin(view.age * 9) * 0.22 + (view.ceremony > 0 ? 0.45 : 0);
        fx.ring.scale.setScalar((0.4 + 0.7 * riseE) * (1 + Math.sin(view.age * 7) * 0.04));
        const lite = isLowPowerGpu();
        fx.ringInner.visible = !lite;
        fx.wave.visible = !lite;
        fx.ringInner.rotation.z += dt * 3.4;
        fx.wave.position.y = 0.28 + ((view.age * 1.6) % 1.1);
        fx.wave.scale.setScalar(0.85 + ((view.age * 1.6) % 1.1) * 0.35);
        (fx.wave.material as THREE.MeshBasicMaterial).opacity = lite ? 0 : 0.5 * fade * (1 - ((view.age * 1.6) % 1.1) * 0.55);
        (fx.ring.material as THREE.MeshBasicMaterial).opacity = 0.88 * fade;
        (fx.ringInner.material as THREE.MeshBasicMaterial).opacity = lite ? 0 : 0.8 * fade;
        for (let i = 0; i < TRAIL_COUNT; i += 1) {
          const t = (view.age * 3.2 + i * 0.13) % 1;
          const side = i % 2 === 0 ? -1 : 1;
          fx.trailPos[i * 3] = side * (0.48 + t * 0.28);
          fx.trailPos[i * 3 + 1] = 0.12 + t * 0.18 + Math.sin(view.age * 10 + i) * 0.04;
          fx.trailPos[i * 3 + 2] = -0.78 - t * 2.35;
        }
        fx.trail.geometry.attributes.position.needsUpdate = true;
        (fx.trail.material as THREE.PointsMaterial).opacity = 0.92 * fade;
        for (let i = 0; i < SPARK_COUNT; i += 1) {
          const t = (view.age * 3.8 + i * 0.09) % 1;
          const along = i / SPARK_COUNT;
          const side = i % 2 === 0 ? -1 : 1;
          fx.sparkPos[i * 3] = side * (0.62 + along * 0.5);
          fx.sparkPos[i * 3 + 1] = 0.55 + along * 1.45 + Math.sin(view.age * 10 + i) * 0.08;
          fx.sparkPos[i * 3 + 2] = 0.85 - along * 2.1;
          if (view.ceremony > 0) {
            fx.sparkPos[i * 3] = side * (0.42 + t * 0.2);
            fx.sparkPos[i * 3 + 1] = 1.55 + t * 0.45;
            fx.sparkPos[i * 3 + 2] = 0.05;
          }
        }
        fx.sparks.geometry.attributes.position.needsUpdate = true;
        (fx.sparks.material as THREE.PointsMaterial).opacity = (view.ceremony > 0 ? 0.98 : 0.78) * fade;
        fx.root.scale.setScalar(fade);
      }

      const liveStar = new Set(squashViews.filter((item) => item.stun > 0 || item.recover > 0).map((item) => item.id));
      for (const fx of stars) {
        if (fx.live && !liveStar.has(fx.id)) {
          fx.live = false;
          fx.root.visible = false;
        }
      }
      for (const view of squashViews) {
        if (view.stun <= 0 && view.recover <= 0) continue;
        let fx = stars.find((item) => item.live && item.id === view.id);
        if (!fx) {
          fx = stars.find((item) => !item.live) ?? stars[0];
          fx.live = true;
          fx.id = view.id;
        }
        fx.root.visible = true;
        const height = view.stun > 0 ? KART_METER_M * 0.3 + 0.42 : 0.72;
        fx.root.position.set(view.x, view.y + height, view.z);
        fx.root.rotation.y = view.age * 4.6;
        for (let i = 0; i < fx.stars.length; i += 1) {
          const ang = view.age * 5.2 + (i / fx.stars.length) * Math.PI * 2;
          fx.stars[i].position.set(Math.cos(ang) * 0.38, Math.sin(view.age * 7 + i) * 0.06, Math.sin(ang) * 0.38);
          fx.stars[i].rotation.z = -ang;
        }
        fx.ring.rotation.z += dt * 5;
        const fade = view.recover > 0 ? view.recover / 0.22 : 1;
        fx.root.scale.setScalar(0.85 + fade * 0.2);
      }

      for (const burst of bursts) {
        if (burst.life <= 0) {
          burst.root.visible = false;
          for (let i = 0; i < 10; i += 1) {
            burstDummy.position.set(0, -40, 0);
            burstDummy.scale.set(0, 0, 0);
            burstDummy.updateMatrix();
            burst.shards.setMatrixAt(i, burstDummy.matrix);
          }
          burst.shards.instanceMatrix.needsUpdate = true;
          continue;
        }
        burst.life = Math.max(0, burst.life - dt);
        const u = 1 - burst.life / Math.max(0.01, burst.maxLife);
        burst.ring.scale.setScalar(1 + u * 4.4);
        burst.ringGold.scale.setScalar(1 + u * 3.2);
        (burst.ring.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - u);
        (burst.ringGold.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - u);
        for (let i = 0; i < 10; i += 1) {
          const ang = (i / 10) * Math.PI * 2;
          burstDummy.position.set(Math.cos(ang) * u * 1.35, 0.12 + u * 0.55, Math.sin(ang) * u * 1.35);
          burstDummy.rotation.set(u * 4, ang, u * 2);
          burstDummy.scale.setScalar(1 - u * 0.55);
          burstDummy.updateMatrix();
          burst.shards.setMatrixAt(i, burstDummy.matrix);
        }
        burst.shards.instanceMatrix.needsUpdate = true;
        (burst.shards.material as THREE.MeshBasicMaterial).opacity = 0.92 * (1 - u);
        characterNoiseOf(burst.shards.material as THREE.Material)?.setDissolve(u * 0.8);
      }

      for (const flash of flashes) {
        if (flash.life <= 0) {
          flash.root.visible = false;
          continue;
        }
        flash.life = Math.max(0, flash.life - dt);
        const u = 1 - flash.life / Math.max(0.01, flash.maxLife);
        flash.core.scale.setScalar(1 + u * 2.4);
        flash.ring.scale.setScalar(1 + u * 3.6);
        (flash.core.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - u);
        (flash.ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - u);
        characterNoiseOf(flash.core.material as THREE.Material)?.setDissolve(u);
      }

      for (const finish of finishes) {
        if (finish.life <= 0) {
          finish.root.visible = false;
          for (let i = 0; i < 16; i += 1) {
            burstDummy.position.set(0, -40, 0);
            burstDummy.scale.set(0, 0, 0);
            burstDummy.updateMatrix();
            finish.shards.setMatrixAt(i, burstDummy.matrix);
          }
          finish.shards.instanceMatrix.needsUpdate = true;
          continue;
        }
        finish.life = Math.max(0, finish.life - dt);
        const u = 1 - finish.life / Math.max(0.01, finish.maxLife);
        const radius = 0.55 + u * BULL_FINISH_RADIUS_M;
        const liteFinish = isLowPowerGpu();
        finish.ringInner.visible = !liteFinish;
        finish.crack.visible = !liteFinish;
        finish.ring.scale.setScalar(radius);
        finish.ringInner.scale.setScalar(radius * 0.72);
        finish.crack.scale.setScalar(radius * 0.92);
        (finish.ring.material as THREE.MeshBasicMaterial).opacity = 0.96 * (1 - u);
        (finish.ringInner.material as THREE.MeshBasicMaterial).opacity = liteFinish ? 0 : 0.9 * (1 - u);
        (finish.crack.material as THREE.MeshBasicMaterial).opacity = liteFinish ? 0 : 0.58 * (1 - u * 0.85);
        characterNoiseOf(finish.ring.material as THREE.Material)?.setDissolve(u * 0.95);
        characterNoiseOf(finish.crack.material as THREE.Material)?.setDissolve(u);
        for (let i = 0; i < 16; i += 1) {
          const ang = (i / 16) * Math.PI * 2;
          burstDummy.position.set(Math.cos(ang) * u * BULL_FINISH_RADIUS_M * 0.82, 0.18 + u * 0.85, Math.sin(ang) * u * BULL_FINISH_RADIUS_M * 0.82);
          burstDummy.rotation.set(u * 5, ang, u * 3);
          burstDummy.scale.setScalar(1.15 - u * 0.6);
          burstDummy.updateMatrix();
          finish.shards.setMatrixAt(i, burstDummy.matrix);
        }
        finish.shards.instanceMatrix.needsUpdate = true;
        (finish.shards.material as THREE.MeshBasicMaterial).opacity = 0.94 * (1 - u);
        characterNoiseOf(finish.shards.material as THREE.Material)?.setDissolve(u * 0.85);
      }
    },
    crushBurst(x, y, z) {
      spawnBurst(x, y, z, false);
    },
    clashBurst(x, y, z) {
      spawnBurst(x, y, z, true);
    },
    castFlash(x, y, z) {
      const slot = flashes.find((item) => item.life <= 0) ?? flashes[0];
      slot.life = 0.28;
      slot.maxLife = slot.life;
      slot.root.visible = true;
      slot.root.position.set(x, y + 0.42, z);
      slot.core.scale.setScalar(1);
      slot.ring.scale.setScalar(1);
    },
    finishBurst(x, y, z, yaw) {
      const slot = finishes.find((item) => item.life <= 0) ?? finishes[0];
      slot.life = 0.62;
      slot.maxLife = slot.life;
      slot.root.visible = true;
      slot.root.position.set(x, y + 0.08, z);
      slot.root.rotation.y = yaw;
      spawnBurst(x, y, z, false);
    },
    reset() {
      for (const fx of mantles) {
        fx.live = false;
        fx.root.visible = false;
      }
      for (const fx of stars) {
        fx.live = false;
        fx.root.visible = false;
      }
      for (const burst of bursts) {
        burst.life = 0;
        burst.root.visible = false;
      }
      for (const finish of finishes) {
        finish.life = 0;
        finish.root.visible = false;
      }
      for (const flash of flashes) {
        flash.life = 0;
        flash.root.visible = false;
      }
    },
    dispose() {
      this.reset();
      const dump = (root: THREE.Object3D) => {
        root.removeFromParent();
        root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((item) => item.dispose());
          else mat?.dispose();
        });
      };
      for (const fx of mantles) dump(fx.root);
      for (const fx of bursts) dump(fx.root);
      for (const fx of stars) dump(fx.root);
      for (const fx of finishes) dump(fx.root);
      for (const fx of flashes) dump(fx.root);
    },
  };
}
