import * as THREE from "three";
import {
  DRIFT_CHARGE,
  SHOCKWAVE_SEC,
  SKID_SEGMENT_MAX,
  VFX_HEATSAVE_SCALE,
  VFX_LITE_SCALE,
} from "../config/constants";
import { CIRCLE_ALPHA_MAP, FLAME_ALPHA_MAP } from "./alphaMaps";
import { applyFlameNoise, applyVfxNoise, createSmokeSprite, getSkidTexture } from "../utils/vfxNoise";

export interface DrivingVfxKart {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  drifting: boolean;
  boosting: boolean;
  hyper?: boolean;
  chargeTier: 0 | 1 | 2 | 3;
  local: boolean;
  skipFx?: boolean;
}

export interface DrivingVfx {
  setLite: (lite: boolean, heatSave?: boolean) => void;
  reset: () => void;
  update: (dt: number) => void;
  syncKart: (kart: DrivingVfxKart, dt: number) => void;
  flashTier: (x: number, y: number, z: number, tier: 1 | 2 | 3) => void;
  burstDriftSparks: (x: number, y: number, z: number, yaw: number, tier: 0 | 1 | 2 | 3) => void;
  burstChargeSparks: (x: number, y: number, z: number, yaw: number) => void;
  burstCloverSparks: (x: number, y: number, z: number, yaw: number) => void;
  shockwave: (x: number, y: number, z: number, yaw: number, color: number) => void;
  jumpRing: (x: number, y: number, z: number) => void;
  landDust: (x: number, y: number, z: number) => void;
  dispose: () => void;
}

interface Spark {
  mesh: THREE.Object3D;
  color: THREE.Color;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

interface RingFx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  grow: number;
}

interface SkidRibbon {
  mesh: THREE.Mesh;
  positions: Float32Array;
  colors: Float32Array;
  ages: Float32Array;
  cursor: number;
  count: number;
  lastX: number;
  lastZ: number;
  active: boolean;
}

const SPARK_POOL = 64;
const RING_POOL = 12;
const DUST_POOL = 12;
const SKID_LIFE = 4.2;
const SKID_WIDTH = 0.11;

function tierColor(tier: 0 | 1 | 2 | 3): number {
  if (tier >= 3) return DRIFT_CHARGE.color3;
  if (tier === 2) return DRIFT_CHARGE.color2;
  return DRIFT_CHARGE.color1;
}

function makeSparkInstances(): THREE.InstancedMesh {
  const geo = new THREE.ConeGeometry(0.045, 0.22, 6);
  geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: FLAME_ALPHA_MAP,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, SPARK_POOL);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SPARK_POOL * 3), 3);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.visible = false;
  mesh.frustumCulled = false;
  return mesh;
}

function makeRingMesh(geo: THREE.BufferGeometry): THREE.Mesh {
  const mesh = new THREE.Mesh(
    geo,
    applyVfxNoise(new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: CIRCLE_ALPHA_MAP,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }), "vortex"),
  );
  mesh.rotation.x = Math.PI / 2;
  mesh.visible = false;
  mesh.frustumCulled = false;
  return mesh;
}

function makeRibbon(maxSeg: number): SkidRibbon {
  const vertCount = maxSeg * 4;
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 4);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];
  for (let i = 0; i < maxSeg; i += 1) {
    const b = i * 4;
    indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    const v0 = (i % 4) * 0.25;
    uvs.set([0, v0, 1, v0, 0, v0 + 0.25, 1, v0 + 0.25], b * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 4));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    map: getSkidTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.userData.driveSurface = true;
  mesh.userData.visualOnly = true;
  return {
    mesh,
    positions,
    colors,
    ages: new Float32Array(maxSeg),
    cursor: 0,
    count: 0,
    lastX: 0,
    lastZ: 0,
    active: false,
  };
}

export function createDrivingVfx(scene: THREE.Scene): DrivingVfx {
  let lite = false;
  let heatSave = false;
  let sparkCap = SPARK_POOL;
  let ringCap = RING_POOL;
  let dustCap = DUST_POOL;
  let skidCap = SKID_SEGMENT_MAX;
  const sparks: Spark[] = [];
  const rings: RingFx[] = [];
  const sparkInstances = makeSparkInstances();
  scene.add(sparkInstances);
  const sparkTint = new THREE.Color();
  for (let i = 0; i < SPARK_POOL; i += 1) {
    sparks.push({ mesh: new THREE.Object3D(), color: new THREE.Color(), life: 0, maxLife: 0.28, vx: 0, vy: 0, vz: 0 });
  }
  const ringGeo = new THREE.TorusGeometry(0.42, 0.035, 6, 20);
  for (let i = 0; i < RING_POOL; i += 1) {
    const mesh = makeRingMesh(ringGeo);
    scene.add(mesh);
    rings.push({ mesh, life: 0, maxLife: SHOCKWAVE_SEC, grow: 8 });
  }
  let sparkCursor = 0;
  let ringCursor = 0;
  const leftSkid = makeRibbon(SKID_SEGMENT_MAX);
  const rightSkid = makeRibbon(SKID_SEGMENT_MAX);
  scene.add(leftSkid.mesh, rightSkid.mesh);

  const sparkDir = new THREE.Vector3();
  const sparkForward = new THREE.Vector3(0, 0, 1);
  const exhaustGeo = new THREE.ConeGeometry(0.09, 1, 12, 4, true);
  const makeExhaustMat = (): THREE.MeshBasicMaterial => applyFlameNoise(new THREE.MeshBasicMaterial({
    color: 0xff7a2a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  }), { axis: "y", tailSign: -1, halfLength: 0.5 });
  const exhaustL = new THREE.Mesh(exhaustGeo, makeExhaustMat());
  const exhaustR = new THREE.Mesh(exhaustGeo, makeExhaustMat());
  const dustPool: { sprite: THREE.Sprite; life: number; vx: number; vy: number; vz: number }[] = [];
  for (let i = 0; i < DUST_POOL; i += 1) {
    const sprite = createSmokeSprite(0xd8c3a0, 0.5);
    scene.add(sprite);
    dustPool.push({ sprite, life: 0, vx: 0, vy: 0, vz: 0 });
  }
  let dustCursor = 0;
  exhaustL.rotation.x = Math.PI / 2;
  exhaustR.rotation.x = Math.PI / 2;
  exhaustL.visible = false;
  exhaustR.visible = false;
  scene.add(exhaustL, exhaustR);

  const applyLite = (): void => {
    const scale = lite ? (heatSave ? VFX_HEATSAVE_SCALE : VFX_LITE_SCALE) : 1;
    sparkCap = Math.max(8, Math.round(SPARK_POOL * scale));
    ringCap = Math.max(4, Math.round(RING_POOL * scale));
    dustCap = Math.max(4, Math.round(DUST_POOL * scale));
    skidCap = Math.max(24, Math.round(SKID_SEGMENT_MAX * scale));
  };

  const takeSpark = (): Spark => {
    const spark = sparks[sparkCursor % sparkCap];
    sparkCursor = (sparkCursor + 1) % sparkCap;
    return spark;
  };

  const takeRing = (): RingFx => {
    const ring = rings[ringCursor % ringCap];
    ringCursor = (ringCursor + 1) % ringCap;
    return ring;
  };

  const hideRibbon = (ribbon: SkidRibbon): void => {
    ribbon.cursor = 0;
    ribbon.count = 0;
    ribbon.active = false;
    ribbon.colors.fill(0);
    (ribbon.mesh.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
  };

  const pushSkid = (ribbon: SkidRibbon, x: number, y: number, z: number, yaw: number): void => {
    if (ribbon.active) {
      const dx = x - ribbon.lastX;
      const dz = z - ribbon.lastZ;
      if (dx * dx + dz * dz < 0.045) return;
    }
    const i = ribbon.cursor;
    const px = Math.cos(yaw) * SKID_WIDTH;
    const pz = -Math.sin(yaw) * SKID_WIDTH;
    const base = i * 4;
    const write = (vert: number, vx: number, vz: number): void => {
      const o = (base + vert) * 3;
      ribbon.positions[o] = vx;
      ribbon.positions[o + 1] = y + 0.03;
      ribbon.positions[o + 2] = vz;
    };
    if (!ribbon.active) {
      write(0, x + px, z + pz);
      write(1, x - px, z - pz);
      write(2, x + px, z + pz);
      write(3, x - px, z - pz);
    } else {
      const prev = ((i - 1 + skidCap) % skidCap) * 4;
      write(0, ribbon.positions[prev * 3 + 6], ribbon.positions[prev * 3 + 8]);
      write(1, ribbon.positions[prev * 3 + 9], ribbon.positions[prev * 3 + 11]);
      write(2, x + px, z + pz);
      write(3, x - px, z - pz);
    }
    for (let v = 0; v < 4; v += 1) {
      const c = (base + v) * 4;
      ribbon.colors[c] = 0.08;
      ribbon.colors[c + 1] = 0.08;
      ribbon.colors[c + 2] = 0.08;
      ribbon.colors[c + 3] = 0.55;
    }
    ribbon.ages[i] = 0;
    ribbon.cursor = (ribbon.cursor + 1) % skidCap;
    ribbon.count = Math.min(skidCap, ribbon.count + 1);
    ribbon.lastX = x;
    ribbon.lastZ = z;
    ribbon.active = true;
    (ribbon.mesh.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (ribbon.mesh.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
  };

  const fadeSkid = (ribbon: SkidRibbon, dt: number): void => {
    let dirty = false;
    for (let i = 0; i < skidCap; i += 1) {
      if (ribbon.ages[i] >= SKID_LIFE && ribbon.colors[i * 16 + 3] <= 0) continue;
      ribbon.ages[i] += dt;
      const alpha = Math.max(0, 1 - ribbon.ages[i] / SKID_LIFE) * 0.55;
      for (let v = 0; v < 4; v += 1) ribbon.colors[(i * 4 + v) * 4 + 3] = alpha;
      dirty = true;
    }
    if (dirty) (ribbon.mesh.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
  };

  return {
    setLite(next, save = false) {
      lite = next;
      heatSave = Boolean(save);
      applyLite();
    },
    reset() {
      for (const spark of sparks) spark.life = 0;
      sparkInstances.count = 0;
      sparkInstances.visible = false;
      for (const ring of rings) {
        ring.life = 0;
        ring.mesh.visible = false;
      }
      for (const puff of dustPool) {
        puff.life = 0;
        puff.sprite.visible = false;
      }
      hideRibbon(leftSkid);
      hideRibbon(rightSkid);
      exhaustL.visible = false;
      exhaustR.visible = false;
    },
    update(dt) {
      let live = 0;
      for (let i = 0; i < SPARK_POOL; i += 1) {
        const spark = sparks[i];
        if (spark.life <= 0) continue;
        spark.life -= dt;
        if (spark.life <= 0) continue;
        spark.mesh.position.x += spark.vx * dt;
        spark.mesh.position.y += spark.vy * dt;
        spark.mesh.position.z += spark.vz * dt;
        spark.vy -= 7 * dt;
        spark.mesh.updateMatrix();
        sparkInstances.setMatrixAt(live, spark.mesh.matrix);
        sparkInstances.setColorAt(live, sparkTint.copy(spark.color).multiplyScalar(spark.life / spark.maxLife));
        live += 1;
      }
      sparkInstances.count = live;
      sparkInstances.visible = live > 0;
      if (live > 0) {
        sparkInstances.instanceMatrix.needsUpdate = true;
        if (sparkInstances.instanceColor) sparkInstances.instanceColor.needsUpdate = true;
      }
      for (const ring of rings) {
        if (ring.life <= 0) continue;
        ring.life -= dt;
        const u = 1 - ring.life / ring.maxLife;
        ring.mesh.scale.setScalar(1 + u * ring.grow);
        (ring.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, ring.life / ring.maxLife) * 0.9;
        if (ring.life <= 0) ring.mesh.visible = false;
      }
      for (const puff of dustPool) {
        if (puff.life <= 0) continue;
        puff.life -= dt;
        const left = Math.max(0, puff.life / 0.45);
        puff.sprite.position.x += puff.vx * dt;
        puff.sprite.position.y += puff.vy * dt;
        puff.sprite.position.z += puff.vz * dt;
        puff.sprite.scale.setScalar(0.45 + (1 - left) * 0.55);
        puff.sprite.material.rotation += dt * 0.9;
        puff.sprite.material.opacity = left * left * (3 - 2 * left) * 0.5;
        if (puff.life <= 0) puff.sprite.visible = false;
      }
      fadeSkid(leftSkid, dt);
      fadeSkid(rightSkid, dt);
    },
    syncKart(kart, dt) {
      if (kart.skipFx) {
        if (kart.local) {
          leftSkid.active = false;
          rightSkid.active = false;
          exhaustL.visible = false;
          exhaustR.visible = false;
        }
        void dt;
        return;
      }
      const fx = Math.sin(kart.yaw);
      const fz = Math.cos(kart.yaw);
      const lx = fz;
      const lz = -fx;
      if (kart.local && kart.drifting) {
        pushSkid(leftSkid, kart.x - fx * 0.72 + lx * 0.46, kart.y, kart.z - fz * 0.72 + lz * 0.46, kart.yaw);
        pushSkid(rightSkid, kart.x - fx * 0.72 - lx * 0.46, kart.y, kart.z - fz * 0.72 - lz * 0.46, kart.yaw);
        if (kart.chargeTier > 0) {
          const spark = takeSpark();
          const side = sparkCursor % 2 === 0 ? 1 : -1;
          spark.mesh.visible = true;
          spark.mesh.position.set(kart.x - fx * 0.78 + lx * 0.42 * side, kart.y + 0.12, kart.z - fz * 0.78 + lz * 0.42 * side);
          spark.life = 0.18;
          spark.maxLife = 0.18;
          spark.vx = -fx * 2.4 + lx * side * 1.6;
          spark.vy = 0.8;
          spark.vz = -fz * 2.4 + lz * side * 1.6;
          spark.color.setHex(tierColor(kart.chargeTier));
          sparkDir.set(spark.vx, 0.2, spark.vz).normalize();
          spark.mesh.quaternion.setFromUnitVectors(sparkForward, sparkDir);
        }
      } else if (kart.local) {
        leftSkid.active = false;
        rightSkid.active = false;
      }
      if (!kart.local) {
        void dt;
        return;
      }
      const flameLen = kart.boosting ? Math.min(kart.hyper ? 3.1 : 2.4, (kart.hyper ? 1.15 : 0.7) + kart.speed * 0.035) * (lite ? VFX_LITE_SCALE + 0.35 : 1) : 0;
      const pulse = 1 + Math.sin(performance.now() * 0.028) * 0.12;
      exhaustL.visible = kart.boosting;
      exhaustR.visible = kart.boosting;
      if (kart.boosting) {
        exhaustL.position.set(kart.x - fx * 1.05 + lx * 0.28, kart.y + 0.28, kart.z - fz * 1.05 + lz * 0.28);
        exhaustR.position.set(kart.x - fx * 1.05 - lx * 0.28, kart.y + 0.28, kart.z - fz * 1.05 - lz * 0.28);
        exhaustL.rotation.y = kart.yaw;
        exhaustR.rotation.y = kart.yaw;
        exhaustL.scale.set(pulse, flameLen, pulse);
        exhaustR.scale.set(pulse, flameLen, pulse);
        (exhaustL.material as THREE.MeshBasicMaterial).color.setHex(kart.hyper ? 0xf5c542 : 0xff7a2a);
        (exhaustR.material as THREE.MeshBasicMaterial).color.setHex(kart.hyper ? 0x00e5ff : 0xff7a2a);
        (exhaustL.material as THREE.MeshBasicMaterial).opacity = kart.hyper ? 0.92 : 0.72;
        (exhaustR.material as THREE.MeshBasicMaterial).opacity = kart.hyper ? 0.92 : 0.72;
      }
      void dt;
    },
    flashTier(x, y, z, tier) {
      const ring = takeRing();
      ring.mesh.visible = true;
      ring.mesh.position.set(x, y + 0.08, z);
      ring.mesh.scale.setScalar(1);
      ring.life = 0.22;
      ring.maxLife = 0.22;
      ring.grow = 3.2;
      (ring.mesh.material as THREE.MeshBasicMaterial).color.setHex(tierColor(tier));
    },
    burstDriftSparks(x, y, z, yaw, tier) {
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      const lx = fz;
      const lz = -fx;
      const count = lite ? (heatSave ? 3 : 5) : 10;
      for (let i = 0; i < count; i += 1) {
        const spark = takeSpark();
        const side = i % 2 === 0 ? 1 : -1;
        spark.mesh.visible = true;
        spark.mesh.position.set(x - fx * 0.8 + lx * 0.4 * side, y + 0.1, z - fz * 0.8 + lz * 0.4 * side);
        spark.life = 0.26;
        spark.maxLife = 0.26;
        spark.vx = -fx * (3.2 + (i % 3)) + lx * side * (1.8 + (i % 2));
        spark.vy = 1.1 + (i % 3) * 0.25;
        spark.vz = -fz * (3.2 + (i % 3)) + lz * side * (1.8 + (i % 2));
        spark.color.setHex(tierColor(tier === 0 ? 1 : tier));
      }
    },
    burstChargeSparks(x, y, z, yaw) {
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      const lx = fz;
      const lz = -fx;
      const count = lite ? (heatSave ? 3 : 6) : 12;
      for (let i = 0; i < count; i += 1) {
        const spark = takeSpark();
        const side = i % 2 === 0 ? 1 : -1;
        spark.mesh.visible = true;
        spark.mesh.position.set(x - fx * 0.55 + lx * 0.38 * side, y + 0.16, z - fz * 0.55 + lz * 0.38 * side);
        spark.life = 0.28;
        spark.maxLife = 0.28;
        spark.vx = fx * (2.4 + (i % 3) * 0.7) + lx * side * (1.4 + (i % 2));
        spark.vy = 1.15 + (i % 3) * 0.28;
        spark.vz = fz * (2.4 + (i % 3) * 0.7) + lz * side * (1.4 + (i % 2));
        spark.color.setHex(i % 2 === 0 ? 0xff2a2a : 0xf5c542);
        sparkDir.set(spark.vx, 0.25, spark.vz).normalize();
        spark.mesh.quaternion.setFromUnitVectors(sparkForward, sparkDir);
      }
    },
    burstCloverSparks(x, y, z, yaw) {
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      const lx = fz;
      const lz = -fx;
      const count = lite ? (heatSave ? 4 : 7) : 14;
      for (let i = 0; i < count; i += 1) {
        const spark = takeSpark();
        const side = i % 2 === 0 ? 1 : -1;
        spark.mesh.visible = true;
        spark.mesh.position.set(x - fx * 0.62 + lx * 0.34 * side, y + 0.2, z - fz * 0.62 + lz * 0.34 * side);
        spark.life = 0.3;
        spark.maxLife = 0.3;
        spark.vx = -fx * (2.8 + (i % 3) * 0.55) + lx * side * (1.5 + (i % 2));
        spark.vy = 1.25 + (i % 3) * 0.3;
        spark.vz = -fz * (2.8 + (i % 3) * 0.55) + lz * side * (1.5 + (i % 2));
        spark.color.setHex(i % 2 === 0 ? 0x2ecc71 : 0xf5c542);
        sparkDir.set(spark.vx, 0.28, spark.vz).normalize();
        spark.mesh.quaternion.setFromUnitVectors(sparkForward, sparkDir);
      }
    },
    shockwave(x, y, z, yaw, color) {
      for (let i = 0; i < 2; i += 1) {
        const ring = takeRing();
        ring.mesh.visible = true;
        ring.mesh.position.set(x - Math.sin(yaw) * 0.9, y + 0.16, z - Math.cos(yaw) * 0.9);
        ring.mesh.scale.setScalar(0.7 + i * 0.25);
        ring.life = SHOCKWAVE_SEC;
        ring.maxLife = SHOCKWAVE_SEC;
        ring.grow = 7.5 + i * 1.4;
        (ring.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      }
    },
    jumpRing(x, y, z) {
      const ring = takeRing();
      ring.mesh.visible = true;
      ring.mesh.position.set(x, y + 0.4, z);
      ring.mesh.scale.setScalar(1);
      ring.life = 0.34;
      ring.maxLife = 0.34;
      ring.grow = 5.5;
      (ring.mesh.material as THREE.MeshBasicMaterial).color.setHex(0x7af7ff);
    },
    landDust(x, y, z) {
      const count = lite ? (heatSave ? 2 : 4) : 8;
      for (let i = 0; i < count; i += 1) {
        const puff = dustPool[dustCursor % dustCap];
        dustCursor = (dustCursor + 1) % dustCap;
        const ang = (i / count) * Math.PI * 2;
        puff.sprite.visible = true;
        puff.sprite.position.set(x, y + 0.15, z);
        puff.sprite.scale.setScalar(0.45);
        puff.sprite.material.rotation = Math.random() * Math.PI * 2;
        puff.sprite.material.opacity = 0.5;
        puff.life = 0.45;
        puff.vx = Math.cos(ang) * 1.8;
        puff.vy = 0.7;
        puff.vz = Math.sin(ang) * 1.8;
      }
      const ring = takeRing();
      ring.mesh.visible = true;
      ring.mesh.position.set(x, y + 0.06, z);
      ring.mesh.scale.setScalar(1);
      ring.life = 0.26;
      ring.maxLife = 0.26;
      ring.grow = 4.2;
      (ring.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xe8d7b0);
    },
    dispose() {
      sparkInstances.geometry.dispose();
      (sparkInstances.material as THREE.Material).dispose();
      sparkInstances.dispose();
      scene.remove(sparkInstances);
      for (const ring of rings) {
        ring.mesh.geometry.dispose();
        (ring.mesh.material as THREE.Material).dispose();
        scene.remove(ring.mesh);
      }
      leftSkid.mesh.geometry.dispose();
      rightSkid.mesh.geometry.dispose();
      (leftSkid.mesh.material as THREE.Material).dispose();
      (rightSkid.mesh.material as THREE.Material).dispose();
      scene.remove(leftSkid.mesh, rightSkid.mesh);
      exhaustL.geometry.dispose();
      (exhaustL.material as THREE.Material).dispose();
      (exhaustR.material as THREE.Material).dispose();
      scene.remove(exhaustL, exhaustR);
      for (const puff of dustPool) {
        puff.sprite.material.dispose();
        scene.remove(puff.sprite);
      }
    },
  };
}
