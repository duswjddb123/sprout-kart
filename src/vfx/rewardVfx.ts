import * as THREE from "three";
import { applyEmissiveNoise, applyVfxNoise } from "../utils/vfxNoise";
import { KART_METER_M } from "../config/constants";
import type { KartBody } from "../game/physics";

export interface RewardVfx {
  object: THREE.Group;
  sync: (karts: readonly KartBody[], clovers: readonly { x: number; y: number; z: number }[], time: number) => void;
  reset: () => void;
  dispose: () => void;
}

interface KartFx {
  shield: THREE.Mesh;
  coolL: THREE.Mesh;
  coolR: THREE.Mesh;
  magnet: THREE.Line;
}

const shieldGeo = new THREE.SphereGeometry(1.38, 12, 10);
const coolGeo = new THREE.TorusGeometry(0.28, 0.045, 6, 14);
const beamGeo = new THREE.BufferGeometry();
beamGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
shieldGeo.userData.shared = true;
coolGeo.userData.shared = true;

const shieldMat = new THREE.MeshStandardMaterial({
  color: 0xf5c542,
  emissive: 0x2ecc71,
  emissiveIntensity: 0.55,
  transparent: true,
  opacity: 0.28,
  roughness: 0.22,
  metalness: 0.18,
  depthWrite: false,
});
const coolMat = new THREE.MeshStandardMaterial({
  color: 0xd9f6ff,
  emissive: 0x8fd3f4,
  emissiveIntensity: 1.1,
  roughness: 0.28,
  metalness: 0.35,
});
const beamMat = new THREE.LineBasicMaterial({ color: 0x2ecc71, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
applyVfxNoise(shieldMat, "swirl", { speed: 1.0, strength: 0.7 });
applyEmissiveNoise(coolMat, 0x8fd3f4, 0.4, 1.4, 8);
shieldMat.userData.shared = true;
coolMat.userData.shared = true;
beamMat.userData.shared = true;

function mark(mesh: THREE.Object3D): void {
  const item = mesh as THREE.Mesh;
  if (item.isMesh) {
    item.castShadow = false;
    item.receiveShadow = false;
  }
}

export function createRewardVfx(): RewardVfx {
  const object = new THREE.Group();
  const pool = new Map<string, KartFx>();

  const ensure = (id: string): KartFx => {
    const found = pool.get(id);
    if (found) return found;
    const shield = new THREE.Mesh(shieldGeo, shieldMat);
    const coolL = new THREE.Mesh(coolGeo, coolMat);
    const coolR = new THREE.Mesh(coolGeo, coolMat);
    const magnet = new THREE.Line(beamGeo.clone(), beamMat);
    mark(shield);
    mark(coolL);
    mark(coolR);
    shield.visible = false;
    coolL.visible = false;
    coolR.visible = false;
    magnet.visible = false;
    object.add(shield, coolL, coolR, magnet);
    const fx = { shield, coolL, coolR, magnet };
    pool.set(id, fx);
    return fx;
  };

  return {
    object,
    sync(karts, clovers, time) {
      const seen = new Set<string>();
      for (const body of karts) {
        if (body.asleep || body.finished) continue;
        seen.add(body.id);
        const fx = ensure(body.id);
        const shieldOn = body.goldShieldTimer > 0 && body.goldShieldCharges > 0;
        fx.shield.visible = shieldOn;
        if (shieldOn) {
          fx.shield.position.set(body.x, body.y + 0.72, body.z);
          fx.shield.rotation.y = time * 1.4;
        }
        const coolOn = body.tireCoolTimer > 0;
        fx.coolL.visible = coolOn;
        fx.coolR.visible = coolOn;
        if (coolOn) {
          const side = 0.62;
          const fxX = Math.cos(body.yaw);
          const fxZ = -Math.sin(body.yaw);
          fx.coolL.position.set(body.x + fxX * side, body.y + 0.22, body.z + fxZ * side);
          fx.coolR.position.set(body.x - fxX * side, body.y + 0.22, body.z - fxZ * side);
          fx.coolL.rotation.set(Math.PI / 2, time * 6, 0);
          fx.coolR.rotation.set(Math.PI / 2, -time * 6, 0);
        }
        let magnetOn = false;
        if (body.cloverMagnetTimer > 0) {
          let best: { x: number; y: number; z: number } | null = null;
          let bestD = KART_METER_M * 4;
          for (const clover of clovers) {
            const d = Math.hypot(clover.x - body.x, clover.z - body.z);
            if (d < bestD) {
              bestD = d;
              best = clover;
            }
          }
          if (best) {
            magnetOn = true;
            const pos = fx.magnet.geometry.getAttribute("position") as THREE.BufferAttribute;
            pos.setXYZ(0, body.x, body.y + 0.45, body.z);
            pos.setXYZ(1, best.x, best.y + 0.35, best.z);
            pos.needsUpdate = true;
          }
        }
        fx.magnet.visible = magnetOn;
      }
      for (const [id, fx] of pool) {
        if (seen.has(id)) continue;
        fx.shield.visible = false;
        fx.coolL.visible = false;
        fx.coolR.visible = false;
        fx.magnet.visible = false;
      }
    },
    reset() {
      for (const fx of pool.values()) {
        fx.shield.visible = false;
        fx.coolL.visible = false;
        fx.coolR.visible = false;
        fx.magnet.visible = false;
      }
    },
    dispose() {
      object.removeFromParent();
      for (const fx of pool.values()) fx.magnet.geometry.dispose();
      pool.clear();
    },
  };
}
