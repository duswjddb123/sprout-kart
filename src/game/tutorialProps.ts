import * as THREE from "three";
import { ROAD_SURFACE_LIFT } from "../config/constants";
import { frameAt, type TrackRuntime } from "./tracks/trackData";
import type { KartBody } from "./physics";

export interface TutorialDroneHit {
  guarded: boolean;
  missed: boolean;
}

export interface TutorialPropSystem {
  object: THREE.Group;
  showDrone: (on: boolean) => void;
  lockAndFire: () => void;
  droneBusy: () => boolean;
  consumeHit: () => TutorialDroneHit | null;
  update: (dt: number, time: number, player: KartBody, guarding: boolean) => void;
  updateDummy: (dummy: KartBody | null, clover: number, time: number) => void;
  resetShot: () => void;
  dispose: () => void;
}

function stamp(mesh: THREE.Mesh): void {
  mesh.castShadow = false;
  mesh.receiveShadow = false;
}

export function createTutorialProps(track: TrackRuntime): TutorialPropSystem {
  const root = new THREE.Group();
  root.name = "tutorial-props";

  const drone = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    emissive: 0x7dd3fc,
    emissiveIntensity: 0.35,
    roughness: 0.38,
    metalness: 0.22,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x1a75d1,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.8,
    roughness: 0.3,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xff4d4d,
    emissive: 0xff2a2a,
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });
  const hull = new THREE.Mesh(new THREE.SphereGeometry(0.72, 14, 12), bodyMat);
  hull.scale.set(1.15, 0.72, 1.35);
  stamp(hull);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.07, 8, 20), accentMat);
  ring.rotation.x = Math.PI / 2;
  stamp(ring);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), eyeMat);
  eye.position.set(0, 0.02, 0.62);
  stamp(eye);
  const rotorL = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 12), accentMat);
  const rotorR = rotorL.clone();
  rotorL.position.set(-0.78, 0.28, 0);
  rotorR.position.set(0.78, 0.28, 0);
  stamp(rotorL);
  stamp(rotorR);
  drone.add(hull, ring, eye, rotorL, rotorR);
  drone.visible = false;
  root.add(drone);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xff3b30,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.18, 1, 8), beamMat);
  beam.visible = false;
  stamp(beam);
  root.add(beam);

  const boltMat = new THREE.MeshStandardMaterial({
    color: 0xffe08a,
    emissive: 0xff9f1c,
    emissiveIntensity: 2.1,
    roughness: 0.22,
  });
  const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), boltMat);
  bolt.visible = false;
  stamp(bolt);
  root.add(bolt);

  const dummyRig = new THREE.Group();
  dummyRig.name = "tutorial-dummy-holo";
  dummyRig.visible = false;
  const holoMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xc4a574,
    emissive: 0x8fd3f4,
    emissiveIntensity: 0.22,
    roughness: 0.55,
    transparent: true,
    opacity: 0.88,
  });
  const cloverMat = new THREE.MeshStandardMaterial({
    color: 0x2ecc71,
    emissive: 0x2ecc71,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });
  const holoRing = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.06, 8, 22), holoMat);
  holoRing.rotation.x = Math.PI / 2;
  holoRing.position.y = 0.12;
  stamp(holoRing);
  const holoShell = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.18, 1.15, 12, 1, true), woodMat);
  holoShell.position.y = 0.62;
  stamp(holoShell);
  const clover = new THREE.Group();
  for (let i = 0; i < 4; i += 1) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), cloverMat);
    const ang = (i / 4) * Math.PI * 2;
    leaf.position.set(Math.cos(ang) * 0.16, 0, Math.sin(ang) * 0.16);
    stamp(leaf);
    clover.add(leaf);
  }
  clover.position.set(0, 1.85, 0);
  dummyRig.add(holoRing, holoShell, clover);
  root.add(dummyRig);

  let visible = false;
  let lockAge = 0;
  let firing = false;
  let cooldown = 0;
  let hit: TutorialDroneHit | null = null;
  const boltPos = new THREE.Vector3();
  const boltVel = new THREE.Vector3();
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const placeDrone = (player: KartBody, time: number): void => {
    const back = frameAt(track, player.s - 11);
    drone.position.set(back.x, back.y + 3.15 + Math.sin(time * 2.4) * 0.18, back.z);
    drone.rotation.y = Math.atan2(player.x - back.x, player.z - back.z);
    rotorL.rotation.y = time * 14;
    rotorR.rotation.y = -time * 14;
  };

  const aimBeam = (player: KartBody): void => {
    from.copy(drone.position);
    to.set(player.x, player.y + 0.7, player.z);
    mid.copy(from).add(to).multiplyScalar(0.5);
    const len = from.distanceTo(to);
    beam.position.copy(mid);
    beam.scale.set(1, Math.max(0.2, len), 1);
    aim.copy(to).sub(from).normalize();
    beam.quaternion.setFromUnitVectors(up, aim);
  };

  return {
    object: root,
    showDrone(on) {
      visible = on;
      drone.visible = on;
      if (!on) {
        beam.visible = false;
        bolt.visible = false;
        firing = false;
        lockAge = 0;
      }
    },
    lockAndFire() {
      if (!visible || firing || cooldown > 0) return;
      lockAge = 0.55;
      hit = null;
    },
    droneBusy: () => lockAge > 0 || firing,
    consumeHit() {
      const next = hit;
      hit = null;
      return next;
    },
    resetShot() {
      firing = false;
      lockAge = 0;
      cooldown = 0;
      bolt.visible = false;
      beam.visible = false;
      hit = null;
    },
    update(dt, time, player, guarding) {
      if (!visible) return;
      placeDrone(player, time);
      cooldown = Math.max(0, cooldown - dt);
      if (lockAge > 0) {
        lockAge = Math.max(0, lockAge - dt);
        beam.visible = true;
        beamMat.opacity = 0.35 + Math.sin(time * 18) * 0.2;
        aimBeam(player);
        if (lockAge <= 0) {
          firing = true;
          bolt.visible = true;
          boltPos.copy(drone.position);
          to.set(player.x, player.y + 0.65, player.z);
          boltVel.copy(to).sub(boltPos).normalize().multiplyScalar(26);
          beam.visible = false;
        }
        return;
      }
      if (!firing) return;
      to.set(player.x, player.y + 0.65, player.z);
      aim.copy(to).sub(boltPos);
      if (aim.lengthSq() > 0.0001) {
        aim.normalize().multiplyScalar(26);
        boltVel.lerp(aim, 0.18);
      }
      boltPos.addScaledVector(boltVel, dt);
      bolt.position.copy(boltPos);
      const dist = Math.hypot(boltPos.x - player.x, boltPos.z - player.z);
      if (dist <= 2.15 && Math.abs(boltPos.y - player.y) < 2.4) {
        firing = false;
        bolt.visible = false;
        cooldown = 0.4;
        hit = { guarded: guarding, missed: !guarding };
        return;
      }
      if (boltPos.distanceTo(drone.position) > 42) {
        firing = false;
        bolt.visible = false;
        cooldown = 0.4;
        hit = { guarded: false, missed: true };
      }
    },
    updateDummy(dummy, cloverCount, time) {
      if (!dummy) {
        dummyRig.visible = false;
        return;
      }
      dummyRig.visible = true;
      dummyRig.position.set(dummy.x, dummy.y, dummy.z);
      dummyRig.rotation.y = dummy.yaw;
      holoRing.rotation.z = time * 1.4;
      clover.visible = cloverCount > 0;
      clover.position.y = 1.85 + Math.sin(time * 3.2) * 0.08;
    },
    dispose() {
      root.removeFromParent();
      hull.geometry.dispose();
      ring.geometry.dispose();
      eye.geometry.dispose();
      rotorL.geometry.dispose();
      beam.geometry.dispose();
      bolt.geometry.dispose();
      holoRing.geometry.dispose();
      holoShell.geometry.dispose();
      for (const child of clover.children) {
        if (child instanceof THREE.Mesh) child.geometry.dispose();
      }
      bodyMat.dispose();
      accentMat.dispose();
      eyeMat.dispose();
      beamMat.dispose();
      boltMat.dispose();
      holoMat.dispose();
      woodMat.dispose();
      cloverMat.dispose();
    },
  };
}

export function dummyHomePose(track: TrackRuntime, player: KartBody, behind: boolean, aheadM = 16): { s: number; lat: number } {
  const delta = behind ? -15 : aheadM;
  const s = ((player.s + delta) % track.length + track.length) % track.length;
  return { s, lat: behind ? 1.4 : 0 };
}

export function placeDummyOnTrack(
  body: KartBody,
  track: TrackRuntime,
  s: number,
  lat: number,
): void {
  const frame = frameAt(track, s);
  body.s = s;
  body.travel = s;
  body.x = frame.x + frame.nx * lat;
  body.z = frame.z + frame.nz * lat;
  body.y = frame.y + ROAD_SURFACE_LIFT * 0;
  body.yaw = Math.atan2(frame.tx, frame.tz);
  body.speed = 0;
}
