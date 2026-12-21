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
  mesh.receiveShadow = true;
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

  if (theme === "village") {
    const hills: THREE.Matrix4[] = [];
    const houses: THREE.Matrix4[] = [];
    const roofs: THREE.Matrix4[] = [];
    const stands: THREE.Matrix4[] = [];
    const flags: THREE.Matrix4[] = [];
    for (let s = 40; s < track.length - 40; s += step) {
      for (const side of [1, -1] as const) {
        const hill = seat(track, s, side, 22);
        if (hill) hills.push(place(hill.x, hill.y + 1.4, hill.z, hill.yaw, 7.5, 2.4, 7.5));
        const house = seat(track, s + 10, side, 16);
        if (house && ((s / step) | 0) % 2 === 0) {
          houses.push(place(house.x, house.y + 1.3, house.z, house.yaw, 3.2, 2.4, 2.6));
          roofs.push(place(house.x, house.y + 2.8, house.z, house.yaw, 3.6, 1.1, 3.0));
        }
        if (s < 180) {
          const stand = seat(track, s, side, 14);
          if (stand) stands.push(place(stand.x, stand.y + 1.1, stand.z, stand.yaw, 5.2, 2.2, 2.4));
          const flag = seat(track, s + 6, side, 12);
          if (flag) flags.push(place(flag.x, flag.y + 3.4, flag.z, flag.yaw, 0.12, 1.6, 1.1));
        }
      }
    }
    counts.hills = bake(store, root, new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0x68b838, roughness: 0.92 }), hills);
    counts.houses = bake(store, root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xede3d2, roughness: 0.78 }), houses);
    counts.roofs = bake(store, root, new THREE.ConeGeometry(0.78, 1, 4), new THREE.MeshStandardMaterial({ color: 0xd94a38, roughness: 0.7 }), roofs);
    counts.stands = bake(store, root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xc9bfb0, roughness: 0.8 }), stands);
    counts.garlands = bake(store, root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.55 }), flags);

    const millSeat = seat(track, track.length * 0.28, 1, 26);
    if (millSeat) {
      const mill = new THREE.Group();
      const tower = new THREE.Mesh(keepGeo(store, new THREE.CylinderGeometry(1.1, 1.5, 7.2, 8)), keepMat(store, new THREE.MeshStandardMaterial({ color: 0xede3d2, roughness: 0.76 })));
      tower.position.y = 3.6;
      const blades = new THREE.Group();
      const bladeMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xf7f4ef, roughness: 0.6 }));
      for (let i = 0; i < 4; i += 1) {
        const blade = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(0.28, 4.4, 0.12)), bladeMat);
        blade.position.y = 2.1;
        const arm = new THREE.Group();
        arm.rotation.z = (i * Math.PI) / 2;
        arm.add(blade);
        blades.add(arm);
      }
      blades.position.set(0, 6.4, 1.2);
      mill.add(tower, blades);
      mill.position.set(millSeat.x, millSeat.y, millSeat.z);
      root.add(mill);
      movers.push(blades);
      counts.windmill = 1;
    }

    const archL = seat(track, 72, 1, 13);
    const archR = seat(track, 72, -1, 13);
    if (archL) {
      const post = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(0.7, 6.4, 0.7)), keepMat(store, new THREE.MeshStandardMaterial({ color: 0xd94a38, roughness: 0.55 })));
      post.position.set(archL.x, archL.y + 3.2, archL.z);
      root.add(post);
    }
    if (archR) {
      const post = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(0.7, 6.4, 0.7)), keepMat(store, new THREE.MeshStandardMaterial({ color: 0xd94a38, roughness: 0.55 })));
      post.position.set(archR.x, archR.y + 3.2, archR.z);
      root.add(post);
    }
    counts.startArchPosts = (archL ? 1 : 0) + (archR ? 1 : 0);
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
          mesas.push(place(mesa.x, mesa.y + 2.2, mesa.z, mesa.yaw, 8.5, 4.4, 6.2));
          caps.push(place(mesa.x, mesa.y + 4.6, mesa.z, mesa.yaw, 7.2, 1.1, 5.2));
        }
        const plant = seat(track, s + 12, side, 15);
        if (plant) cactus.push(place(plant.x, plant.y + 1.5, plant.z, plant.yaw, 0.55, 3.0, 0.55));
        if (s % (step * 2) < step) {
          const flag = seat(track, s, side, 13);
          if (flag) flags.push(place(flag.x, flag.y + 3.2, flag.z, flag.yaw, 0.1, 1.8, 1.2));
        }
        if (((s / step) | 0) % 3 === 0) {
          const swirlSeat = seat(track, s + 4, side, 18);
          if (swirlSeat) {
            const swirl = new THREE.Mesh(
              keepGeo(store, new THREE.TorusGeometry(1.4, 0.18, 6, 14)),
              keepMat(store, new THREE.MeshStandardMaterial({ color: 0xf7e3a8, transparent: true, opacity: 0.55, roughness: 0.7 })),
            );
            swirl.position.set(swirlSeat.x, swirlSeat.y + 1.6, swirlSeat.z);
            swirl.rotation.x = Math.PI / 2.4;
            root.add(swirl);
            swirls.push(swirl);
          }
        }
      }
    }
    counts.mesas = bake(store, root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xcc6e38, roughness: 0.86 }), mesas);
    counts.mesaCaps = bake(store, root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x8c4120, roughness: 0.88 }), caps);
    counts.cactus = bake(store, root, new THREE.CylinderGeometry(0.5, 0.62, 1, 7), new THREE.MeshStandardMaterial({ color: 0x3f8f46, roughness: 0.8 }), cactus);
    counts.flags = bake(store, root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xf7e3a8, roughness: 0.6 }), flags);
    counts.sandSwirls = swirls.length;
  }

  if (theme === "mine") {
    const rocks: THREE.Matrix4[] = [];
    const crystals: THREE.Matrix4[] = [];
    const golds: THREE.Matrix4[] = [];
    const arches: THREE.Matrix4[] = [];
    for (let s = 32; s < track.length - 32; s += step) {
      for (const side of [1, -1] as const) {
        const rock = seat(track, s, side, 18);
        if (rock) rocks.push(place(rock.x, rock.y + 1.8, rock.z, rock.yaw, 3.4, 3.6, 2.8));
        const crystal = seat(track, s + 8, side, 14);
        if (crystal) crystals.push(place(crystal.x, crystal.y + 1.3, crystal.z, crystal.yaw, 0.55, 2.4, 0.55));
        const gold = seat(track, s + 14, side, 16);
        if (gold) golds.push(place(gold.x, gold.y + 1.1, gold.z, gold.yaw + 0.4, 0.45, 2.0, 0.45));
        const lamp = seat(track, s, side, 12.4);
        if (lamp) arches.push(place(lamp.x, lamp.y + 5.2, lamp.z, lamp.yaw, 0.22, 0.22, 2.4));
      }
    }
    counts.rocks = bake(store, root, new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x3a404d, roughness: 0.84 }), rocks);
    counts.crystals = bake(
      store,
      root,
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.15, roughness: 0.28 }),
      crystals,
    );
    counts.goldCrystals = bake(
      store,
      root,
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: 0xffc400, emissive: 0xffb300, emissiveIntensity: 1.05, roughness: 0.3 }),
      golds,
    );
    counts.tunnelArches = bake(
      store,
      root,
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x2b303a, emissive: 0x00e5ff, emissiveIntensity: 0.55, roughness: 0.5 }),
      arches,
    );

    const sparkCount = lite ? 40 : 80;
    const positions = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i += 1) {
      const frame = frameAt(track, (i / sparkCount) * track.length);
      const side = i % 2 === 0 ? 1 : -1;
      const seated = seat(track, frame.s, side, 12);
      positions[i * 3] = seated?.x ?? frame.x + frame.nx * side * (track.def.roadHalfWidth + 14);
      positions[i * 3 + 1] = (seated?.y ?? frame.y) + 2.4 + (i % 5) * 0.35;
      positions[i * 3 + 2] = seated?.z ?? frame.z + frame.nz * side * (track.def.roadHalfWidth + 14);
    }
    const sparkGeo = keepGeo(store, new THREE.BufferGeometry());
    sparkGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const sparks = new THREE.Points(
      sparkGeo,
      keepMat(store, new THREE.PointsMaterial({ color: 0x9be7ff, size: 0.28, transparent: true, opacity: 0.8, depthWrite: false })),
    );
    root.add(sparks);
    counts.sparks = sparkCount;
  }

  return {
    counts,
    update(time) {
      for (const mover of movers) mover.rotation.z = time * 0.85;
      for (const swirl of swirls) swirl.rotation.z = time * 1.4;
    },
  };
}
