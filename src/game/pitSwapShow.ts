import * as THREE from "three";
import type { CharacterId } from "../config/constants";

const LOOK: Record<CharacterId, { body: number; accent: number }> = {
  bear: { body: 0x7ec8f2, accent: 0xffd24a },
  hamster: { body: 0x3ec6c3, accent: 0xf15b5b },
  bull: { body: 0xe8832a, accent: 0xf3e2c4 },
  tanuki: { body: 0xe6c39a, accent: 0x5cbf6a },
};

export interface PitSwapShow {
  object: THREE.Group;
  sync: (time: number, x: number, y: number, z: number, yaw: number, from: CharacterId, to: CharacterId) => void;
  hide: () => void;
  dispose: () => void;
}

export function createPitSwapShow(): PitSwapShow {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const object = new THREE.Group();
  object.visible = false;
  const actorA = makeDriver(geos, mats);
  const actorB = makeDriver(geos, mats);
  const ring = new THREE.Mesh(
    keep(geos, new THREE.TorusGeometry(0.35, 0.04, 6, 16)),
    keepMat(mats, new THREE.MeshBasicMaterial({ color: 0xffe38a, transparent: true, opacity: 0, depthWrite: false })),
  );
  ring.rotation.x = Math.PI / 2;
  const puff = new THREE.Mesh(
    keep(geos, new THREE.SphereGeometry(0.45, 8, 6)),
    keepMat(mats, new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0, depthWrite: false })),
  );
  object.add(actorA.root, actorB.root, ring, puff);

  return {
    object,
    sync(time, x, y, z, yaw, from, to) {
      object.visible = true;
      object.position.set(x, y, z);
      object.rotation.y = yaw;
      paint(actorA, from);
      paint(actorB, to);
      const t = Math.max(0, Math.min(2.6, time));
      const a = poseA(t);
      const b = poseB(t);
      actorA.root.position.set(a[0], a[1], a[2]);
      actorB.root.position.set(b[0], b[1], b[2]);
      actorA.arm.rotation.z = t > 0.65 && t < 1.4 ? -1.1 : -0.2;
      actorB.arm.rotation.z = t > 0.65 && t < 1.4 ? 1.1 : 0.4;
      const impact = t > 1.15 && t < 1.55;
      ring.visible = impact;
      ring.position.set(1.55, 1.05, 0.35);
      ring.scale.setScalar(impact ? 1 + (t - 1.15) * 4 : 1);
      (ring.material as THREE.MeshBasicMaterial).opacity = impact ? 0.9 : 0;
      const smoke = t > 1.4 && t < 2.05;
      puff.visible = smoke;
      puff.position.set(0, 0.7, 0);
      puff.scale.setScalar(smoke ? 0.4 + (t - 1.4) * 1.4 : 0.2);
      (puff.material as THREE.MeshBasicMaterial).opacity = smoke ? 0.55 : 0;
    },
    hide() {
      object.visible = false;
    },
    dispose() {
      object.removeFromParent();
      for (const geometry of geos) geometry.dispose();
      for (const material of mats) material.dispose();
    },
  };
}

function poseA(t: number): [number, number, number] {
  if (t < 0.65) {
    const k = t / 0.65;
    return [k * 1.25, 0.85 * Math.sin(k * Math.PI), 0.05];
  }
  if (t < 1.4) return [1.25, 0.15 + (t > 0.9 && t < 1.2 ? 0.25 : 0), 0.2];
  if (t < 2) {
    const k = (t - 1.4) / 0.6;
    return [1.25 + k * 1.8, 0, 0.2 - k * 1.1];
  }
  return [3.1, 0, -0.9];
}

function poseB(t: number): [number, number, number] {
  if (t < 0.65) {
    const k = t / 0.65;
    return [3.1 - k * 1.5, Math.abs(Math.sin(k * Math.PI * 3)) * 0.12, 0.8 - k * 0.5];
  }
  if (t < 1.4) return [1.85, 0.15 + (t > 0.9 && t < 1.2 ? 0.25 : 0), 0.45];
  if (t < 2) {
    const k = (t - 1.4) / 0.6;
    const jump = Math.sin(k * Math.PI);
    return [1.85 - k * 1.85, 0.2 + jump * 0.7, 0.45 - k * 0.45];
  }
  return [0, 0.82, 0.05];
}

interface Driver {
  root: THREE.Group;
  body: THREE.Mesh;
  head: THREE.Mesh;
  arm: THREE.Mesh;
  accent: THREE.Mesh;
}

function makeDriver(geos: THREE.BufferGeometry[], mats: THREE.Material[]): Driver {
  const root = new THREE.Group();
  const bodyMat = keepMat(mats, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));
  const headMat = keepMat(mats, new THREE.MeshStandardMaterial({ color: 0xfff1e4, roughness: 0.8 }));
  const accentMat = keepMat(mats, new THREE.MeshStandardMaterial({ color: 0xffd24a, roughness: 0.45 }));
  const body = new THREE.Mesh(keep(geos, new THREE.CapsuleGeometry(0.16, 0.22, 3, 6)), bodyMat);
  body.position.y = 0.42;
  const head = new THREE.Mesh(keep(geos, new THREE.SphereGeometry(0.14, 8, 6)), headMat);
  head.position.y = 0.78;
  const arm = new THREE.Mesh(keep(geos, new THREE.CapsuleGeometry(0.04, 0.16, 3, 5)), bodyMat);
  arm.position.set(0.18, 0.62, 0.08);
  const accent = new THREE.Mesh(keep(geos, new THREE.SphereGeometry(0.06, 6, 5)), accentMat);
  accent.position.set(0, 0.96, 0);
  root.add(body, head, arm, accent);
  return { root, body, head, arm, accent };
}

function paint(driver: Driver, id: CharacterId): void {
  const look = LOOK[id];
  (driver.body.material as THREE.MeshStandardMaterial).color.setHex(look.body);
  (driver.arm.material as THREE.MeshStandardMaterial).color.setHex(look.body);
  (driver.accent.material as THREE.MeshStandardMaterial).color.setHex(look.accent);
}

function keep<T extends THREE.BufferGeometry>(geos: THREE.BufferGeometry[], geometry: T): T {
  geos.push(geometry);
  return geometry;
}

function keepMat<T extends THREE.Material>(mats: THREE.Material[], material: T): T {
  mats.push(material);
  return material;
}
