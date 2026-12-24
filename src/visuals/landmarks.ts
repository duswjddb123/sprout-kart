import * as THREE from "three";
import { ROAD_SURFACE_LIFT } from "../config/constants";
import { decorOutsideWalls, nudgeDecorOutside } from "../game/solidWalls";
import { frameAt, tInRange, type TrackRuntime } from "../game/tracks/trackData";
import type { MeshStore, ScenicMotion } from "../game/props";
import { themeFromTrack, type GuideTheme } from "./trackTextures";

const dummy = new THREE.Object3D();

function keepGeo(store: MeshStore, geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  store.geos.push(geometry);
  return geometry;
}

function keepMat<T extends THREE.Material>(store: MeshStore, material: T): T {
  store.mats.push(material);
  return material;
}

function place(x: number, y: number, z: number, yaw = 0, sx = 1, sy = 1, sz = 1): THREE.Matrix4 {
  dummy.position.set(x, y, z);
  dummy.rotation.set(0, yaw, 0);
  dummy.scale.set(sx, sy, sz);
  dummy.updateMatrix();
  return dummy.matrix.clone();
}

function bake(store: MeshStore, root: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[]): number {
  if (matrices.length === 0) return 0;
  const mesh = new THREE.InstancedMesh(keepGeo(store, geometry), keepMat(store, material), matrices.length);
  matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  root.add(mesh);
  return matrices.length;
}

function nearPit(track: TrackRuntime, t: number): boolean {
  return track.pits.some((pit) => tInRange(t, pit.t0 - 0.04, pit.t1 + 0.04));
}

function seat(track: TrackRuntime, s: number, side: number, extra: number): { x: number; y: number; z: number; yaw: number } | null {
  const frame = frameAt(track, s);
  const t = frame.s / track.length;
  if (nearPit(track, t) || t < 0.04 || t > 0.96) return null;
  const lat = track.def.roadHalfWidth + extra;
  const placed = nudgeDecorOutside(track, frame.x + frame.nx * side * lat, frame.z + frame.nz * side * lat, frame.y);
  if (!decorOutsideWalls(track, placed.x, placed.z, frame.y)) return null;
  const projClear = track.def.roadHalfWidth + 8;
  const dx = placed.x - frame.x;
  const dz = placed.z - frame.z;
  if (Math.hypot(dx, dz) < projClear) return null;
  return { x: placed.x, y: frame.y + ROAD_SURFACE_LIFT, z: placed.z, yaw: Math.atan2(frame.tx, frame.tz) };
}

export interface LandmarkView extends ScenicMotion {
  counts: Record<string, number>;
}

export function buildLandmarks(store: MeshStore, root: THREE.Object3D, track: TrackRuntime, lite: boolean): LandmarkView {
  const theme: GuideTheme = themeFromTrack(track.def.id);
  const step = lite ? 56 : 28;
  const counts: Record<string, number> = {};
  const movers: THREE.Object3D[] = [];
  const swirls: THREE.Object3D[] = [];
  const fireflies: { points: THREE.Points; baseY: Float32Array; tick: number }[] = [];

  if (theme === "village") {
    // Industrial City Kit GLBs, overhead gates, and contact shadows are assembled in villageTheme.ts.
    counts.villageKenney = 1;
  }

  if (theme === "desert") {
    const mesas: THREE.Matrix4[] = [];
    const caps: THREE.Matrix4[] = [];
    const cactus: THREE.Matrix4[] = [];
    const flags: THREE.Matrix4[] = [];
    for (let s = 36; s < track.length - 36; s += step) {
      for (const side of [1, -1] as const) {
        const mesa = seat(track, s, side, 24);
        if (mesa) {
          mesas.push(place(mesa.x, mesa.y + 2.4, mesa.z, mesa.yaw, 9.0, 4.8, 6.5));
          caps.push(place(mesa.x, mesa.y + 5.0, mesa.z, mesa.yaw, 7.6, 1.2, 5.4));
        }
        const plant = seat(track, s + 12, side, 15);
        if (plant) cactus.push(place(plant.x, plant.y + 1.5, plant.z, plant.yaw, 0.55, 3.0, 0.55));
        if (s % (step * 2) < step) {
          const flag = seat(track, s, side, 13);
          if (flag) flags.push(place(flag.x, flag.y + 3.2, flag.z, flag.yaw, 0.12, 1.9, 1.3));
        }
        if (((s / step) | 0) % 3 === 0) {
          const swirlSeat = seat(track, s + 4, side, 18);
          if (swirlSeat) {
            const swirl = new THREE.Mesh(
              keepGeo(store, new THREE.TorusGeometry(1.5, 0.18, 6, 16)),
              keepMat(store, new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffa834, emissiveIntensity: 0.45, transparent: true, opacity: 0.62, roughness: 0.5 })),
            );
            swirl.position.set(swirlSeat.x, swirlSeat.y + 1.6, swirlSeat.z);
            swirl.rotation.x = Math.PI / 2.4;
            root.add(swirl);
            swirls.push(swirl);
          }
        }
      }
    }
    // Monumental Sandstone Canyon Arches spanning high over the track
    const archMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xd9733e, roughness: 0.78 }));
    const runeMat = keepMat(store, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd166).multiplyScalar(1.7) }));
    let canyonArches = 0;
    for (const frac of [0.26, 0.48, 0.74]) {
      const f = frameAt(track, track.length * frac);
      if (nearPit(track, frac)) continue;
      const spanR = track.def.roadHalfWidth + 6.5;
      const archGroup = new THREE.Group();
      archGroup.position.set(f.x, f.y, f.z);
      archGroup.rotation.y = Math.atan2(f.tx, f.tz);
      const stoneArch = new THREE.Mesh(keepGeo(store, new THREE.TorusGeometry(spanR, 1.65, 8, 22, Math.PI)), archMat);
      stoneArch.position.y = 0.5;
      const goldTrim = new THREE.Mesh(keepGeo(store, new THREE.TorusGeometry(spanR - 1.5, 0.18, 6, 22, Math.PI)), runeMat);
      goldTrim.position.y = 0.5;
      archGroup.add(stoneArch, goldTrim);
      root.add(archGroup);
      canyonArches += 1;
    }
    counts.canyonArches = canyonArches;
    counts.mesas = bake(store, root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xd26f38, roughness: 0.84 }), mesas);
    counts.mesaCaps = bake(store, root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x8f4120, roughness: 0.88 }), caps);
    counts.cactus = bake(store, root, new THREE.CylinderGeometry(0.5, 0.62, 1, 7), new THREE.MeshStandardMaterial({ color: 0x3f8f46, roughness: 0.8 }), cactus);
    counts.flags = bake(store, root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffe29e, emissive: 0xff9f1c, emissiveIntensity: 0.25, roughness: 0.55 }), flags);
    counts.sandSwirls = swirls.length;
  }

  if (theme === "ice") {
    counts.moonlightVillage = 1;
  }

  if (theme === "mine") {
    counts.mineTheme = 1;
  }

  return {
    counts,
    update(time) {
      for (const mover of movers) mover.rotation.z = time * 0.85;
      for (const swirl of swirls) swirl.rotation.z = time * 1.4;
      for (const fly of fireflies) {
        fly.tick += 1;
        if (fly.tick % 3 !== 0) continue;
        const attr = fly.points.geometry.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < attr.count; i += 1) {
          attr.setY(i, fly.baseY[i] + Math.sin(time * 2.1 + i * 0.7) * 0.35);
        }
        attr.needsUpdate = true;
      }
    },
  };
}
