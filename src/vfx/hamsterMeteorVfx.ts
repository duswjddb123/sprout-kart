import * as THREE from "three";
import {
  HAMSTER_METEOR_COUNT,
  HAMSTER_METEOR_CRATER_SEC,
  KART_METER_M,
  ROAD_SURFACE_LIFT,
  TUNNEL_CLEARANCE,
} from "../config/constants";
import { meteorWorld, wrapTrackS, type HamsterMeteor } from "../game/hamsterMeteor";
import { inTunnel, type TrackRuntime } from "../game/tracks/trackData";

const POOL = HAMSTER_METEOR_COUNT;
const SPARK_COUNT = 42;
const Y_MARK = ROAD_SURFACE_LIFT + 0.07;
const DIAMETER = KART_METER_M * 2;

interface MeteorView {
  root: THREE.Group;
  acorn: THREE.Group;
  body: THREE.Mesh;
  cap: THREE.Mesh;
  flame: THREE.Mesh;
  trail: THREE.Mesh;
  sparks: THREE.Points;
  sparkPos: Float32Array;
  marker: THREE.Group;
  outerRing: THREE.Mesh;
  fill: THREE.Mesh;
  crater: THREE.Mesh;
  shock: THREE.Mesh;
  flash: THREE.Mesh;
  live: boolean;
  id: string;
}

export interface HamsterMeteorVfx {
  sync: (track: TrackRuntime, meteors: readonly HamsterMeteor[], camera: THREE.Camera, dt: number) => void;
  reset: () => void;
  dispose: () => void;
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

function makeView(): MeteorView {
  const root = new THREE.Group();
  const acorn = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(KART_METER_M * 0.9, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xffc44a, emissive: 0xff8a1a, emissiveIntensity: 1.15, roughness: 0.32, metalness: 0.18 }),
  );
  body.scale.set(0.96, 1.22, 0.96);
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(KART_METER_M * 0.78, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    new THREE.MeshStandardMaterial({ color: 0x8a4514, emissive: 0x5a2808, emissiveIntensity: 0.55, roughness: 0.48 }),
  );
  cap.position.y = KART_METER_M * 0.52;
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(KART_METER_M * 0.62, KART_METER_M * 2.4, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.82, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  flame.rotation.x = Math.PI / 2;
  flame.position.z = -KART_METER_M * 1.55;
  const trail = new THREE.Mesh(
    new THREE.ConeGeometry(KART_METER_M * 0.38, KART_METER_M * 3.6, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  trail.rotation.x = Math.PI / 2;
  trail.position.z = -KART_METER_M * 2.3;
  const sparkPos = new Float32Array(SPARK_COUNT * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({ color: 0xffd27a, size: 0.22, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  acorn.add(body, cap, flame, trail, sparks);

  const marker = new THREE.Group();
  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(DIAMETER * 0.42, DIAMETER * 0.52, 28),
    new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }),
  );
  const fill = new THREE.Mesh(
    new THREE.CircleGeometry(DIAMETER * 0.4, 24),
    new THREE.MeshBasicMaterial({ color: 0xffd84d, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
  );
  marker.add(outerRing, fill);

  const crater = new THREE.Mesh(
    new THREE.CircleGeometry(DIAMETER * 0.48, 22),
    new THREE.MeshBasicMaterial({ color: 0x6a2a10, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
  );
  const shock = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.62, 26),
    new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
  );
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  );

  root.add(acorn, marker, crater, shock, flash);
  root.visible = false;
  disableShadows(root);
  return { root, acorn, body, cap, flame, trail, sparks, sparkPos, marker, outerRing, fill, crater, shock, flash, live: false, id: "" };
}

const alignScratch = {
  pos: new THREE.Vector3(),
  ahead: new THREE.Vector3(),
  tangent: new THREE.Vector3(),
  normal: new THREE.Vector3(),
  binormal: new THREE.Vector3(),
  mat: new THREE.Matrix4(),
};

function alignToTrack(obj: THREE.Object3D, track: TrackRuntime, s: number, d: number, lift: number): void {
  const world = meteorWorld(track, s, d);
  const ahead = meteorWorld(track, wrapTrackS(s + 1.4, track.length), d);
  alignScratch.pos.set(world.x, world.y + lift, world.z);
  alignScratch.ahead.set(ahead.x, ahead.y + lift, ahead.z);
  alignScratch.tangent.subVectors(alignScratch.ahead, alignScratch.pos).normalize();
  alignScratch.normal.set(world.nx, 0, world.nz).normalize();
  alignScratch.binormal.crossVectors(alignScratch.tangent, alignScratch.normal).normalize();
  alignScratch.normal.crossVectors(alignScratch.binormal, alignScratch.tangent).normalize();
  alignScratch.mat.makeBasis(alignScratch.normal, alignScratch.tangent, alignScratch.binormal);
  obj.position.copy(alignScratch.pos);
  obj.quaternion.setFromRotationMatrix(alignScratch.mat);
}

export function createHamsterMeteorVfx(scene: THREE.Scene): HamsterMeteorVfx {
  const views: MeteorView[] = [];
  for (let i = 0; i < POOL; i += 1) {
    const view = makeView();
    scene.add(view.root);
    views.push(view);
  }

  const hide = (view: MeteorView): void => {
    view.live = false;
    view.id = "";
    view.root.visible = false;
  };

  return {
    sync(track, meteors, camera, dt) {
      for (const view of views) {
        if (view.live && !meteors.some((meteor) => meteor.id === view.id)) hide(view);
      }
      for (const meteor of meteors) {
        let view = views.find((item) => item.live && item.id === meteor.id);
        if (!view) {
          view = views.find((item) => !item.live);
          if (!view) continue;
          view.live = true;
          view.id = meteor.id;
        }
        view.root.visible = true;
        const world = meteorWorld(track, meteor.s, meteor.d);
        const fallU = Math.min(1, meteor.age / Math.max(0.01, meteor.fallSec));
        const dropH = inTunnel(track, meteor.s) ? TUNNEL_CLEARANCE + 26 : 40;
        const ease = fallU * fallU;
        const startX = world.x - world.tx * 8;
        const startZ = world.z - world.tz * 8;
        const startY = world.y + dropH;
        const x = startX + (world.x - startX) * ease;
        const z = startZ + (world.z - startZ) * ease;
        const y = startY + (world.y + Y_MARK + KART_METER_M * 0.7 - startY) * ease;

        alignToTrack(view.marker, track, meteor.s, meteor.d, Y_MARK);
        alignToTrack(view.crater, track, meteor.s, meteor.d, Y_MARK - 0.01);
        alignToTrack(view.shock, track, meteor.s, meteor.d, Y_MARK + 0.02);
        view.flash.position.set(world.x, world.y + 1.1, world.z);

        const falling = !meteor.impacted;
        view.marker.visible = falling;
        view.acorn.visible = falling;
        if (falling) {
          const fillU = Math.min(1, fallU * 1.08);
          view.fill.scale.setScalar(0.18 + fillU * 0.82);
          view.outerRing.rotation.z += dt * 4.6;
          (view.outerRing.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.4 * Math.sin(meteor.age * 16);
          (view.fill.material as THREE.MeshBasicMaterial).opacity = 0.16 + fillU * 0.28;
          view.acorn.position.set(x, y, z);
          view.acorn.lookAt(world.x, world.y + 0.4, world.z);
          view.acorn.rotateX(Math.PI / 2);
          view.body.rotation.y += dt * 9;
          view.cap.rotation.y -= dt * 7;
          view.flame.scale.setScalar(0.85 + ease * 0.45);
          const camDist = camera.position.distanceTo(view.acorn.position);
          const fade = camDist < 7.5 ? Math.max(0.18, camDist / 7.5) : 1;
          (view.body.material as THREE.MeshStandardMaterial).opacity = fade;
          (view.body.material as THREE.MeshStandardMaterial).transparent = fade < 0.99;
          (view.flame.material as THREE.MeshBasicMaterial).opacity = 0.82 * fade;
          (view.trail.material as THREE.MeshBasicMaterial).opacity = 0.55 * fade;
          for (let i = 0; i < SPARK_COUNT; i += 1) {
            const u = (i / SPARK_COUNT + meteor.age * 1.8) % 1;
            view.sparkPos[i * 3] = (Math.sin(i * 1.7 + meteor.age * 8) * 0.35) * (1 - u);
            view.sparkPos[i * 3 + 1] = (Math.cos(i * 1.3) * 0.28) * (1 - u);
            view.sparkPos[i * 3 + 2] = -u * KART_METER_M * 2.8;
          }
          (view.sparks.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
          view.flash.visible = meteor.age < 0.08;
          (view.flash.material as THREE.MeshBasicMaterial).opacity = meteor.age < 0.08 ? 0.85 * (1 - meteor.age / 0.08) : 0;
          view.flash.position.set(startX, startY, startZ);
        } else {
          view.flash.visible = false;
        }

        const craterAge = meteor.impacted ? meteor.age - meteor.fallSec : -1;
        const craterLive = craterAge >= 0 && craterAge < HAMSTER_METEOR_CRATER_SEC;
        view.crater.visible = craterLive;
        view.shock.visible = craterLive && craterAge < 0.38;
        if (craterLive) {
          const cool = craterAge / HAMSTER_METEOR_CRATER_SEC;
          (view.crater.material as THREE.MeshBasicMaterial).opacity = 0.62 * (1 - cool);
          (view.crater.material as THREE.MeshBasicMaterial).color.setHex(cool < 0.35 ? 0xff6a22 : 0x5a2410);
          const shockU = Math.min(1, craterAge / 0.38);
          view.shock.scale.setScalar(1 + shockU * ((KART_METER_M * 2.6) / 0.62));
          (view.shock.material as THREE.MeshBasicMaterial).opacity = 0.88 * (1 - shockU);
        }
      }
    },
    reset() {
      for (const view of views) hide(view);
    },
    dispose() {
      this.reset();
      for (const view of views) {
        view.root.removeFromParent();
        view.root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((item) => item.dispose());
          else mat?.dispose();
        });
      }
    },
  };
}
