import * as THREE from "three";
import { applyVfxNoise } from "../utils/vfxNoise";
import { ITEM_LOCKON_SEC, ITEM_VFX_LITE_SCALE, VFX_HEATSAVE_SCALE } from "../config/constants";
import { CIRCLE_ALPHA_MAP, FLAME_ALPHA_MAP } from "./alphaMaps";
import { sharedGeometry } from "../game/gpuResources";

export type ItemBurstKind = "clover" | "rose" | "cube";

export interface ItemVfxKart {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  clovers: number;
  shield: boolean;
  emblem: string;
}

export interface ItemVfx {
  setLite: (lite: boolean, heatSave?: boolean) => void;
  reset: () => void;
  update: (dt: number, time: number) => void;
  syncKart: (kart: ItemVfxKart) => void;
  burst: (x: number, y: number, z: number, kind: ItemBurstKind) => void;
  cloverTrail: (x: number, y: number, z: number, yaw: number) => void;
  shockRing: (x: number, y: number, z: number, color: number) => void;
  lockOn: (id: string, x: number, y: number, z: number) => void;
  hitImpact: (x: number, y: number, z: number) => void;
  roseBurst: (x: number, y: number, z: number) => void;
  awaken: (x: number, y: number, z: number) => void;
  transformPillar: (x: number, y: number, z: number) => void;
  dispose: () => void;
}

interface Particle {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

interface Ring {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  grow: number;
}

interface Attach {
  group: THREE.Group;
  aura: THREE.Mesh;
  emblem: THREE.Mesh;
  shield: THREE.Mesh;
  lock: THREE.Mesh;
  lockLife: number;
}

interface Crystal {
  mesh: THREE.Mesh;
  life: number;
}

const PARTICLE_POOL = 48;
const RING_POOL = 8;
const PARTICLE_GEO = new THREE.SphereGeometry(0.07, 5, 4);
const RING_GEO = new THREE.TorusGeometry(0.55, 0.045, 6, 22);
const CRYSTAL_GEO = new THREE.ConeGeometry(0.16, 1.15, 12);

function particleMesh(color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    PARTICLE_GEO,
    new THREE.MeshBasicMaterial({ color, map: CIRCLE_ALPHA_MAP, transparent: true, opacity: 0, depthWrite: false }),
  );
  mesh.visible = false;
  mesh.frustumCulled = false;
  return mesh;
}

function ringMesh(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    RING_GEO,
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

export function createItemVfx(scene: THREE.Scene): ItemVfx {
  let lite = false;
  let heatSave = false;
  let particleCap = PARTICLE_POOL;
  const particles: Particle[] = [];
  const rings: Ring[] = [];
  const attaches = new Map<string, Attach>();
  const crystals: Crystal[] = [];
  let particleCursor = 0;
  let ringCursor = 0;
  let crystalCursor = 0;

  for (let i = 0; i < 8; i += 1) {
    const mesh = new THREE.Mesh(
      CRYSTAL_GEO,
      applyVfxNoise(new THREE.MeshBasicMaterial({
        color: 0x9ad7ff,
        map: FLAME_ALPHA_MAP,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }), "flow"),
    );
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    crystals.push({ mesh, life: 0 });
  }

  for (let i = 0; i < PARTICLE_POOL; i += 1) {
    const mesh = particleMesh(0xffffff);
    scene.add(mesh);
    particles.push({ mesh, life: 0, maxLife: 0.4, vx: 0, vy: 0, vz: 0 });
  }
  for (let i = 0; i < RING_POOL; i += 1) {
    const mesh = ringMesh();
    scene.add(mesh);
    rings.push({ mesh, life: 0, maxLife: 0.4, grow: 8 });
  }

  const takeParticle = (): Particle => {
    const particle = particles[particleCursor % particleCap];
    particleCursor = (particleCursor + 1) % particleCap;
    return particle;
  };

  const takeRing = (): Ring => {
    const ring = rings[ringCursor];
    ringCursor = (ringCursor + 1) % RING_POOL;
    return ring;
  };

  const spawnBurst = (x: number, y: number, z: number, count: number, color: number, speed: number): void => {
    const scale = lite ? (heatSave ? VFX_HEATSAVE_SCALE : ITEM_VFX_LITE_SCALE) : 1;
    const n = Math.max(3, Math.round(count * scale));
    for (let i = 0; i < n; i += 1) {
      const p = takeParticle();
      const ang = (i / n) * Math.PI * 2;
      p.mesh.visible = true;
      p.mesh.position.set(x, y + 0.35, z);
      p.life = 0.38;
      p.maxLife = 0.38;
      p.vx = Math.cos(ang) * speed;
      p.vy = 1.2 + (i % 3) * 0.35;
      p.vz = Math.sin(ang) * speed;
      (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      p.mesh.scale.setScalar(color === 0x3dba6a ? 0.9 : 1.05);
    }
  };

  const attachFor = (id: string): Attach => {
    const existing = attaches.get(id);
    if (existing) return existing;
    const group = new THREE.Group();
    const aura = new THREE.Mesh(
      sharedGeometry("item:aura", () => new THREE.SphereGeometry(0.55, 10, 8)),
      applyVfxNoise(new THREE.MeshBasicMaterial({
        color: 0x5dff8a,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }), "swirl"),
    );
    const emblem = new THREE.Mesh(
      sharedGeometry("item:emblem", () => new THREE.OctahedronGeometry(0.18, 0)),
      new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.92, depthWrite: false }),
    );
    emblem.position.set(0.55, 1.15, -0.15);
    const shield = new THREE.Mesh(
      sharedGeometry("item:shield", () => new THREE.SphereGeometry(1.15, 12, 10)),
      applyVfxNoise(new THREE.MeshBasicMaterial({
        color: 0x7af0ff,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        wireframe: true,
      }), "swirl"),
    );
    shield.position.y = 0.55;
    const lock = new THREE.Mesh(
      sharedGeometry("item:lock", () => new THREE.TorusGeometry(0.28, 0.035, 6, 16)),
      applyVfxNoise(new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.9, depthWrite: false }), "vortex", { strength: 0.4 }),
    );
    lock.rotation.x = Math.PI / 2;
    lock.position.y = 1.7;
    aura.visible = false;
    emblem.visible = false;
    shield.visible = false;
    lock.visible = false;
    group.add(aura, emblem, shield, lock);
    scene.add(group);
    const attach = { group, aura, emblem, shield, lock, lockLife: 0 };
    attaches.set(id, attach);
    return attach;
  };

  return {
    setLite(next, save = false) {
      lite = next;
      heatSave = Boolean(save);
      const scale = lite ? (heatSave ? VFX_HEATSAVE_SCALE : ITEM_VFX_LITE_SCALE) : 1;
      particleCap = Math.max(12, Math.round(PARTICLE_POOL * scale));
    },
    reset() {
      for (const p of particles) {
        p.life = 0;
        p.mesh.visible = false;
      }
      for (const ring of rings) {
        ring.life = 0;
        ring.mesh.visible = false;
      }
      for (const attach of attaches.values()) {
        attach.lockLife = 0;
        attach.lock.visible = false;
        attach.aura.visible = false;
        attach.emblem.visible = false;
        attach.shield.visible = false;
      }
      for (const crystal of crystals) {
        crystal.life = 0;
        crystal.mesh.visible = false;
      }
    },
    update(dt, time) {
      for (let i = 0; i < particleCap; i += 1) {
        const p = particles[i];
        if (p.life <= 0) continue;
        p.life -= dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.vy -= 6 * dt;
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life / p.maxLife);
        if (p.life <= 0) p.mesh.visible = false;
      }
      for (const ring of rings) {
        if (ring.life <= 0) continue;
        ring.life -= dt;
        const u = 1 - ring.life / ring.maxLife;
        ring.mesh.scale.setScalar(1 + u * ring.grow);
        (ring.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, ring.life / ring.maxLife) * 0.85;
        if (ring.life <= 0) ring.mesh.visible = false;
      }
      for (const crystal of crystals) {
        if (crystal.life <= 0) continue;
        crystal.life -= dt;
        (crystal.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, crystal.life / 0.45) * 0.8;
        crystal.mesh.rotation.y += dt * 4;
        if (crystal.life <= 0) crystal.mesh.visible = false;
      }
      for (const attach of attaches.values()) {
        attach.emblem.rotation.y = time * 2.4;
        attach.emblem.position.y = 1.15 + Math.sin(time * 3.2) * 0.08;
        attach.shield.rotation.y = time * 1.6;
        attach.aura.rotation.y = time * 0.8;
        if (attach.lockLife > 0) {
          attach.lockLife = Math.max(0, attach.lockLife - dt);
          attach.lock.visible = attach.lockLife > 0;
          attach.lock.rotation.z = time * 6;
          attach.lock.scale.setScalar(1 + Math.sin(time * 14) * 0.12);
        }
      }
    },
    syncKart(kart) {
      const attach = attachFor(kart.id);
      attach.group.position.set(kart.x, kart.y, kart.z);
      attach.group.rotation.y = kart.yaw;
      const stack = Math.max(0, Math.min(7, kart.clovers));
      attach.aura.visible = stack > 0;
      (attach.aura.material as THREE.MeshBasicMaterial).opacity = 0.06 + stack * 0.035;
      attach.aura.scale.setScalar(0.85 + stack * 0.08);
      attach.aura.position.set(0, 0.2, -0.55);
      attach.emblem.visible = kart.emblem.length > 0;
      attach.shield.visible = kart.shield;
      attach.lock.position.set(0, 1.7, 0);
    },
    burst(x, y, z, kind) {
      if (kind === "clover") spawnBurst(x, y, z, 10, 0x3dba6a, 2.1);
      else if (kind === "rose") spawnBurst(x, y, z, 12, 0xe23b4a, 2.3);
      else spawnBurst(x, y, z, 10, 0xb9e7ff, 2.4);
    },
    cloverTrail(x, y, z, yaw) {
      const n = lite ? 5 : 8;
      const backX = -Math.sin(yaw);
      const backZ = -Math.cos(yaw);
      for (let i = 0; i < n; i += 1) {
        const p = takeParticle();
        p.mesh.visible = true;
        p.mesh.position.set(x + backX * 0.85, y + 0.28, z + backZ * 0.85);
        p.life = 0.32;
        p.maxLife = 0.32;
        p.vx = backX * (1.6 + (i % 3) * 0.35) + (i - n * 0.5) * 0.18;
        p.vy = 0.7 + (i % 3) * 0.22;
        p.vz = backZ * (1.6 + (i % 3) * 0.35);
        (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(i % 2 === 0 ? 0x34d399 : 0x6ee7b7);
        p.mesh.scale.setScalar(0.82);
      }
    },
    shockRing(x, y, z, color) {
      const ring = takeRing();
      ring.mesh.visible = true;
      ring.mesh.position.set(x, y + 0.12, z);
      ring.mesh.scale.setScalar(1);
      ring.life = 0.42;
      ring.maxLife = 0.42;
      ring.grow = 14;
      (ring.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    },
    lockOn(id, x, y, z) {
      const attach = attachFor(id);
      attach.group.position.set(x, y, z);
      attach.lockLife = ITEM_LOCKON_SEC;
      attach.lock.visible = true;
    },
    hitImpact(x, y, z) {
      spawnBurst(x, y + 0.8, z, 8, 0xffd56a, 2.6);
      const crystal = crystals[crystalCursor];
      crystalCursor = (crystalCursor + 1) % crystals.length;
      crystal.mesh.visible = true;
      crystal.mesh.position.set(x, y + 0.7, z);
      crystal.life = 0.45;
      (crystal.mesh.material as THREE.MeshBasicMaterial).opacity = 0.8;
      const ring = takeRing();
      ring.mesh.visible = true;
      ring.mesh.position.set(x, y + 0.2, z);
      ring.life = 0.3;
      ring.maxLife = 0.3;
      ring.grow = 6;
      (ring.mesh.material as THREE.MeshBasicMaterial).color.setHex(0x9ad7ff);
      spawnBurst(x, y, z, 6, 0xa8f0ff, 1.4);
    },
    roseBurst(x, y, z) {
      spawnBurst(x, y, z, 14, 0xe23b4a, 2.5);
    },
    awaken(x, y, z) {
      this.shockRing(x, y, z, 0x5dff8a);
      this.shockRing(x, y, z, 0xffd56a);
      spawnBurst(x, y, z, 12, 0xffe08a, 2.8);
    },
    transformPillar(x, y, z) {
      this.shockRing(x, y, z, 0xffd56a);
      this.shockRing(x, y, z, 0xc084fc);
      spawnBurst(x, y + 0.4, z, 14, 0xffe08a, 2.2);
      spawnBurst(x, y + 0.8, z, 10, 0xd8b4fe, 1.8);
    },
    dispose() {
      for (const p of particles) {
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        scene.remove(p.mesh);
      }
      for (const ring of rings) {
        ring.mesh.geometry.dispose();
        (ring.mesh.material as THREE.Material).dispose();
        scene.remove(ring.mesh);
      }
      for (const crystal of crystals) {
        crystal.mesh.geometry.dispose();
        (crystal.mesh.material as THREE.Material).dispose();
        scene.remove(crystal.mesh);
      }
      for (const attach of attaches.values()) {
        if (!attach.aura.geometry.userData.sharedGpu) attach.aura.geometry.dispose();
        if (!attach.emblem.geometry.userData.sharedGpu) attach.emblem.geometry.dispose();
        if (!attach.shield.geometry.userData.sharedGpu) attach.shield.geometry.dispose();
        if (!attach.lock.geometry.userData.sharedGpu) attach.lock.geometry.dispose();
        (attach.aura.material as THREE.Material).dispose();
        (attach.emblem.material as THREE.Material).dispose();
        (attach.shield.material as THREE.Material).dispose();
        (attach.lock.material as THREE.Material).dispose();
        scene.remove(attach.group);
      }
      attaches.clear();
    },
  };
}
