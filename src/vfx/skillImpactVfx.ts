import * as THREE from "three";
import type { CharacterId } from "../config/constants";
import { applyCharacterNoise, characterNoiseOf, type CharacterNoiseHandle } from "./characterVfx";

const BURST_SEC = 0.5;
const FLASH_SEC = 0.3;

interface ImpactSlot {
  root: THREE.Group;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  ringNoise: CharacterNoiseHandle;
  sparks: THREE.InstancedMesh;
  sparkMat: THREE.MeshBasicMaterial;
  sparkNoise: CharacterNoiseHandle;
  dirs: Float32Array;
  flash: THREE.Mesh;
  flashMat: THREE.MeshBasicMaterial;
  flashNoise: CharacterNoiseHandle;
  target: THREE.Object3D | null;
  age: number;
  active: boolean;
}

export interface SkillImpactVfx {
  burst: (attacker: CharacterId, target: THREE.Object3D) => void;
  update: (dt: number) => void;
  reset: () => void;
  dispose: () => void;
}

function impactMaterial(shape: "wave" | "spark" | "flash", boost: number, rim: number): THREE.MeshBasicMaterial {
  return applyCharacterNoise(new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: shape === "flash" ? THREE.FrontSide : THREE.DoubleSide,
  }), "bear", { shape, boost, rim, strength: 1 });
}

/** Flat annulus whose UVs keep the radial noise layout. */
function ringGeometry(): THREE.BufferGeometry {
  const geo = new THREE.RingGeometry(0.62, 1, 48, 1);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function createSkillImpactVfx(scene: THREE.Scene, poolSize: number, sparkCount: number): SkillImpactVfx {
  const ringGeo = ringGeometry();
  const sparkGeo = new THREE.OctahedronGeometry(0.16, 0);
  sparkGeo.scale(0.7, 0.7, 1.8);
  const flashGeo = new THREE.SphereGeometry(1, 20, 14);
  const dummy = new THREE.Object3D();
  const slots: ImpactSlot[] = [];

  for (let i = 0; i < poolSize; i += 1) {
    const root = new THREE.Group();
    root.visible = false;
    const ringMat = impactMaterial("wave", 1.8, 0.8);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    const sparkMat = impactMaterial("spark", 2, 0.5);
    const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const flashMat = impactMaterial("flash", 1.6, 1.4);
    const flash = new THREE.Mesh(flashGeo, flashMat);
    flash.visible = false;
    flash.userData.kartAttachment = true;
    flash.position.y = 0.72;
    flash.scale.set(1.25, 1.0, 1.45);
    for (const mesh of [ring, sparks, flash]) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
    }
    root.add(ring, sparks);
    scene.add(root);
    const dirs = new Float32Array(sparkCount * 4);
    for (let s = 0; s < sparkCount; s += 1) {
      const ang = (s / sparkCount) * Math.PI * 2 + i * 0.7;
      const lift = 0.25 + ((s * 7 + i * 3) % 5) * 0.16;
      dirs[s * 4] = Math.cos(ang);
      dirs[s * 4 + 1] = lift;
      dirs[s * 4 + 2] = Math.sin(ang);
      dirs[s * 4 + 3] = 2.2 + ((s * 5 + i) % 4) * 0.45;
    }
    slots.push({
      root, ring, ringMat, ringNoise: characterNoiseOf(ringMat)!,
      sparks, sparkMat, sparkNoise: characterNoiseOf(sparkMat)!, dirs,
      flash, flashMat, flashNoise: characterNoiseOf(flashMat)!,
      target: null, age: 0, active: false,
    });
  }

  const release = (slot: ImpactSlot): void => {
    slot.active = false;
    slot.root.visible = false;
    slot.flash.visible = false;
    slot.flash.removeFromParent();
    slot.target = null;
  };

  const animate = (slot: ImpactSlot): void => {
    const target = slot.target;
    if (!target || !target.parent) {
      release(slot);
      return;
    }
    const u = Math.min(1, slot.age / BURST_SEC);
    const ease = 1 - (1 - u) * (1 - u) * (1 - u);
    slot.root.position.copy(target.position);

    slot.ring.position.y = 0.45;
    slot.ring.scale.setScalar(0.9 + ease * 3.1);
    slot.ring.rotation.y = slot.age * 2.5;
    slot.ringMat.opacity = 0.95 * (1 - u * u);
    slot.ringNoise.setDissolve(u * 0.85);

    slot.sparkMat.opacity = 1 - u * 0.4;
    slot.sparkNoise.setDissolve(Math.max(0, (u - 0.15) / 0.85));
    const dirs = slot.dirs;
    for (let s = 0; s < sparkCount; s += 1) {
      const dx = dirs[s * 4];
      const dy = dirs[s * 4 + 1];
      const dz = dirs[s * 4 + 2];
      const dist = 0.7 + dirs[s * 4 + 3] * ease;
      dummy.position.set(dx * dist, 0.8 + dy * dist - u * u * 1.2, dz * dist);
      dummy.lookAt(dx * (dist + 1), dummy.position.y + dy, dz * (dist + 1));
      dummy.scale.setScalar(1.15 - u * 0.55);
      dummy.updateMatrix();
      slot.sparks.setMatrixAt(s, dummy.matrix);
    }
    slot.sparks.instanceMatrix.needsUpdate = true;

    const f = slot.age / FLASH_SEC;
    if (f < 1) {
      slot.flash.visible = true;
      slot.flashMat.opacity = f < 0.15 ? 0.55 + (f / 0.15) * 0.45 : 1 - (f - 0.15) / 0.85;
      slot.flashNoise.setDissolve(f * 0.7);
    } else slot.flash.visible = false;
  };

  return {
    burst(attacker, target) {
      let slot = slots.find((item) => item.active && item.target === target) ?? slots.find((item) => !item.active);
      if (!slot) {
        slot = slots[0];
        for (const item of slots) if (item.age > slot.age) slot = item;
      }
      release(slot);
      slot.active = true;
      slot.age = 0;
      slot.target = target;
      slot.ringNoise.setCharacter(attacker);
      slot.sparkNoise.setCharacter(attacker);
      slot.flashNoise.setCharacter(attacker);
      slot.root.visible = true;
      target.add(slot.flash);
      animate(slot);
    },
    update(dt) {
      for (const slot of slots) {
        if (!slot.active) continue;
        slot.age += dt;
        if (slot.age >= BURST_SEC) release(slot);
        else animate(slot);
      }
    },
    reset() {
      for (const slot of slots) {
        release(slot);
        // 피격 전에도 워밍업 순회가 카트 부착용 플래시까지 도달하도록 둔다.
        slot.root.add(slot.flash);
      }
    },
    dispose() {
      for (const slot of slots) {
        release(slot);
        slot.root.removeFromParent();
        slot.sparks.dispose();
        slot.ringMat.dispose();
        slot.sparkMat.dispose();
        slot.flashMat.dispose();
      }
      slots.length = 0;
      ringGeo.dispose();
      sparkGeo.dispose();
      flashGeo.dispose();
    },
  };
}
