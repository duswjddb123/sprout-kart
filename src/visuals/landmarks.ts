import * as THREE from "three";
import { ROAD_SURFACE_LIFT } from "../config/constants";
import { decorOutsideWalls, nudgeDecorOutside } from "../game/solidWalls";
import { insidePitApproach, nearPitLaneT } from "../game/pitHub";
import { frameAt, tInRange, type TrackRuntime } from "../game/tracks/trackData";
import { desertHitsOtherRoad, desertHitsRoad, desertObbClearsRoads, desertResolveDecor } from "../game/tracks/desertDecor";
import { inIceLoopRail } from "../game/tracks/iceLoop";
import { createIceMaterial, iceSpireGeometry, tagIceSeat } from "../game/tracks/iceTerrain";
import { carveOasisRock, createOasisRockMaterial, tagOasisSeat } from "../game/tracks/oasisTerrain";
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

function bakeIce(store: MeshStore, root: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[], footOffset: number): number {
  const count = bake(store, root, geometry, material, matrices);
  if (count > 0) tagIceSeat(root.children[root.children.length - 1] as THREE.InstancedMesh, footOffset);
  return count;
}

function bakeOasis(store: MeshStore, root: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[], footOffset: number): number {
  const count = bake(store, root, geometry, material, matrices);
  if (count > 0) tagOasisSeat(root.children[root.children.length - 1], footOffset);
  return count;
}

function nearPit(track: TrackRuntime, t: number): boolean {
  return track.pits.some((pit) => tInRange(t, pit.t0 - 0.04, pit.t1 + 0.04)) || nearPitLaneT(track, t, 0.04);
}

function seat(track: TrackRuntime, s: number, side: number, extra: number, objRadius = 1.2): { x: number; y: number; z: number; yaw: number } | null {
  const frame = frameAt(track, s);
  const t = frame.s / track.length;
  if (nearPit(track, t) || t < 0.04 || t > 0.96) return null;
  const lat = track.def.roadHalfWidth + Math.max(extra, track.def.id === "forest" ? objRadius + 6 : extra);
  const placed = nudgeDecorOutside(track, frame.x + frame.nx * side * lat, frame.z + frame.nz * side * lat, frame.y);
  if (!decorOutsideWalls(track, placed.x, placed.z, frame.y)) return null;
  const projClear = track.def.roadHalfWidth + (track.def.id === "ice" ? 4.5 : 8);
  const dx = placed.x - frame.x;
  const dz = placed.z - frame.z;
  if (Math.hypot(dx, dz) < projClear) return null;
  if (track.def.id === "ice" && iceDecorBlocked(track, placed.x, placed.z)) return null;
  if (track.def.id === "forest") {
    const resolved = desertResolveDecor(track, placed.x, placed.z, objRadius);
    if (!resolved) return null;
    return { x: resolved.x, y: Math.min(frame.y, 0) + ROAD_SURFACE_LIFT, z: resolved.z, yaw: Math.atan2(frame.tx, frame.tz) };
  }
  return { x: placed.x, y: frame.y + ROAD_SURFACE_LIFT, z: placed.z, yaw: Math.atan2(frame.tx, frame.tz) };
}

function iceDecorBlocked(track: TrackRuntime, x: number, z: number): boolean {
  const clear = track.def.roadHalfWidth + 4.5;
  if (insidePitApproach(track, x, z, 4.5)) return true;
  for (const sample of track.samples) {
    if (Math.hypot(sample.x - x, sample.z - z) < clear) return true;
  }
  for (const lane of track.pitLanes) {
    for (const list of [lane.approachSamples, lane.entrySamples, lane.exitSamples]) {
      for (const sample of list) {
        if (Math.hypot(sample.x - x, sample.z - z) < clear) return true;
      }
    }
    const end = lane.approachSamples[lane.approachSamples.length - 1];
    if (end && Math.hypot(end.x - x, end.z - z) < clear + 4) return true;
  }
  return false;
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
        const mesa = seat(track, s, side, 24, 5.8);
        if (mesa && desertObbClearsRoads(track, mesa.x, mesa.z, mesa.yaw, 4.5, 3.25, 5.2)) {
          mesas.push(place(mesa.x, 2.4, mesa.z, mesa.yaw, 9.0, 4.8, 6.5));
          caps.push(place(mesa.x, 5.0, mesa.z, mesa.yaw, 7.6, 1.2, 5.4));
        }
        const plant = seat(track, s + 12, side, 15, 0.45);
        if (plant) cactus.push(place(plant.x, 1.5, plant.z, plant.yaw, 0.55, 3.0, 0.55));
        if (s % (step * 2) < step) {
          const flag = seat(track, s, side, 13, 0.7);
          if (flag) flags.push(place(flag.x, 3.2, flag.z, flag.yaw, 0.12, 1.9, 1.3));
        }
        if (((s / step) | 0) % 3 === 0) {
          const swirlSeat = seat(track, s + 4, side, 18, 1.7);
          if (swirlSeat) {
            const swirl = new THREE.Mesh(
              keepGeo(store, new THREE.TorusGeometry(1.5, 0.18, 6, 16)),
              keepMat(store, new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffa834, emissiveIntensity: 0.45, transparent: true, opacity: 0.62, roughness: 0.5 })),
            );
            swirl.position.set(swirlSeat.x, swirlSeat.y + 1.6, swirlSeat.z);
            tagOasisSeat(swirl, 1.6);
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
      const spanR = track.def.roadHalfWidth + 6.9;
      const nearOtherRoad = desertHitsOtherRoad(track, f.x, f.z, f.s, 32, spanR + 1.65, 5.4);
      if (nearOtherRoad) continue;
      const leftBlocked = desertHitsRoad(track, f.x + f.nx * spanR, f.z + f.nz * spanR, 1.85);
      const rightBlocked = desertHitsRoad(track, f.x - f.nx * spanR, f.z - f.nz * spanR, 1.85);
      if (leftBlocked || rightBlocked) continue;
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
    counts.mesas = bakeOasis(store, root, carveOasisRock(new THREE.BoxGeometry(1, 1, 1, 4, 4, 4), 3, [9, 4.8, 6.5]), createOasisRockMaterial(), mesas, 2.2);
    counts.mesaCaps = bakeOasis(store, root, carveOasisRock(new THREE.BoxGeometry(1, 1, 1, 3, 2, 3), 4, [7.6, 1.2, 5.4]), createOasisRockMaterial(), caps, 4.8);
    counts.cactus = bakeOasis(store, root, new THREE.CylinderGeometry(0.5, 0.62, 1, 7), new THREE.MeshStandardMaterial({ color: 0x3f8f46, roughness: 0.8 }), cactus, 1.4);
    counts.flags = bakeOasis(store, root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffe29e, emissive: 0xff9f1c, emissiveIntensity: 0.25, roughness: 0.55 }), flags, 3.2);
    counts.sandSwirls = swirls.length;
  }

  if (theme === "ice") {
    // Sleek Mario Kart / KartRider Aurora Ice Coast landmarks
    const glaciers: THREE.Matrix4[] = [];
    const pinkPrisms: THREE.Matrix4[] = [];
    const snowBases: THREE.Matrix4[] = [];
    const snowHeads: THREE.Matrix4[] = [];
    for (let s = 34; s < track.length - 34; s += step) {
      for (const side of [1, -1] as const) {
        const gl = seat(track, s, side, 18);
        if (gl) glaciers.push(place(gl.x, gl.y + 2.4, gl.z, gl.yaw + 0.3, 1.8, 4.8, 1.8));
        const pr = seat(track, s + 9, side, 14);
        if (pr) pinkPrisms.push(place(pr.x, pr.y + 1.5, pr.z, pr.yaw + 0.7, 0.85, 2.8, 0.85));
        if (((s / step) | 0) % 2 === 0) {
          const sm = seat(track, s + 15, side, 11.5);
          if (sm) {
            snowBases.push(place(sm.x, sm.y + 0.75, sm.z, sm.yaw, 0.95, 0.9, 0.95));
            snowHeads.push(place(sm.x, sm.y + 1.75, sm.z, sm.yaw, 0.65, 0.65, 0.65));
          }
        }
      }
    }
    counts.glaciers = 0;
    for (let v = 0; v < 2; v += 1) {
      counts.glaciers += bakeIce(
        store,
        root,
        iceSpireGeometry(1, 1, { variant: 30 + v, scale: [1.8, 4.8, 1.8] }),
        createIceMaterial(),
        glaciers.filter((_, i) => i % 2 === v),
        2.4,
      );
    }
    counts.auroraPrisms = bakeIce(
      store,
      root,
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: 0xff85d8, emissive: 0xff3b9a, emissiveIntensity: 1.05, roughness: 0.18, metalness: 0.2 }),
      pinkPrisms,
      1.5,
    );
    counts.snowTotems =
      bakeIce(store, root, new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.4 }), snowBases, 0.75) +
      bakeIce(store, root, new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x8beeff, emissiveIntensity: 0.2, roughness: 0.35 }), snowHeads, 1.75);

    // Crystal Aurora Arches spanning over the Ice Coast track
    const iceArchMat = keepMat(store, new THREE.MeshStandardMaterial({
      color: 0x9bf6ff,
      emissive: 0x2cd8ff,
      emissiveIntensity: 0.55,
      transparent: false,
      opacity: 1,
      roughness: 0.22,
      metalness: 0.08,
    }));
    const auroraTrimMat = keepMat(store, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5ec4).multiplyScalar(1.9) }));
    let iceArches = 0;
    for (const frac of [0.14, 0.42, 0.68]) {
      if (nearPit(track, frac)) continue;
      const f = frameAt(track, track.length * frac);
      if (inIceLoopRail(track, f.s)) continue;
      const spanR = track.def.roadHalfWidth + 6.4;
      const leftX = f.x + f.nx * spanR;
      const leftZ = f.z + f.nz * spanR;
      const rightX = f.x - f.nx * spanR;
      const rightZ = f.z - f.nz * spanR;
      if (iceDecorBlocked(track, leftX, leftZ) || iceDecorBlocked(track, rightX, rightZ)) continue;
      const g = new THREE.Group();
      g.position.set(f.x, f.y, f.z);
      g.rotation.y = Math.atan2(f.tx, f.tz);
      const arch = new THREE.Mesh(keepGeo(store, new THREE.TorusGeometry(spanR, 0.75, 6, 20, Math.PI)), iceArchMat);
      const trim = new THREE.Mesh(keepGeo(store, new THREE.TorusGeometry(spanR + 0.85, 0.16, 6, 20, Math.PI)), auroraTrimMat);
      g.add(arch, trim);
      root.add(g);
      iceArches += 1;
    }
    counts.iceArches = iceArches;

    // Floating aurora diamond-dust sparkles
    const dustCount = lite ? 52 : 104;
    const dustPos = new Float32Array(dustCount * 3);
    const dustBaseY = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i += 1) {
      const f = frameAt(track, (i / dustCount) * track.length);
      const side = i % 2 === 0 ? 1 : -1;
      const seated = seat(track, f.s, side, 10 + (i % 6) * 1.8);
      const fallbackX = f.x + f.nx * side * (track.def.roadHalfWidth + 14);
      const fallbackZ = f.z + f.nz * side * (track.def.roadHalfWidth + 14);
      const dustX = seated?.x ?? fallbackX;
      const dustZ = seated?.z ?? fallbackZ;
      const blocked = iceDecorBlocked(track, dustX, dustZ);
      dustPos[i * 3] = blocked ? f.x + f.nx * side * (track.def.roadHalfWidth + 22) : dustX;
      dustBaseY[i] = (seated?.y ?? f.y) + 2.0 + (i % 5) * 0.5;
      dustPos[i * 3 + 1] = dustBaseY[i];
      dustPos[i * 3 + 2] = blocked ? f.z + f.nz * side * (track.def.roadHalfWidth + 22) : dustZ;
    }
    const dustGeo = keepGeo(store, new THREE.BufferGeometry());
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dustPts = new THREE.Points(
      dustGeo,
      keepMat(store, new THREE.PointsMaterial({ color: 0xffb3ec, size: 0.34, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending, depthWrite: false })),
    );
    root.add(dustPts);
    fireflies.push({ points: dustPts, baseY: dustBaseY, tick: 0 });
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
