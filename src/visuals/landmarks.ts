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
  const fireflies: { points: THREE.Points; baseY: Float32Array }[] = [];

  if (theme === "village") {
    const hills: THREE.Matrix4[] = [];
    const houses: THREE.Matrix4[] = [];
    const roofs: THREE.Matrix4[] = [];
    const stands: THREE.Matrix4[] = [];
    const flags: THREE.Matrix4[] = [];
    const blueBlossoms: THREE.Matrix4[] = [];
    const goldBlossoms: THREE.Matrix4[] = [];
    const roseBlossoms: THREE.Matrix4[] = [];
    for (let s = 32; s < track.length - 32; s += step) {
      for (const side of [1, -1] as const) {
        const hill = seat(track, s, side, 22);
        if (hill) hills.push(place(hill.x, hill.y + 1.4, hill.z, hill.yaw, 8.2, 2.6, 8.2));
        const house = seat(track, s + 10, side, 16);
        if (house && ((s / step) | 0) % 2 === 0) {
          houses.push(place(house.x, house.y + 1.3, house.z, house.yaw, 3.2, 2.4, 2.6));
          roofs.push(place(house.x, house.y + 2.8, house.z, house.yaw, 3.6, 1.2, 3.0));
        }
        // Bioluminescent glowing flower fields carpeting the roadside meadows (Image 1)
        for (let f = 0; f < 3; f += 1) {
          const fl = seat(track, s + f * 8.5, side, 9.5 + ((f * 3 + (s | 0)) % 9));
          if (!fl) continue;
          const matM = place(fl.x, fl.y + 0.32, fl.z, fl.yaw + f, 0.52, 0.38, 0.52);
          if ((f + (s | 0)) % 3 === 0) blueBlossoms.push(matM);
          else if ((f + (s | 0)) % 3 === 1) goldBlossoms.push(matM);
          else roseBlossoms.push(matM);
        }
        if (s < 180) {
          const stand = seat(track, s, side, 14);
          if (stand) stands.push(place(stand.x, stand.y + 1.1, stand.z, stand.yaw, 5.2, 2.2, 2.4));
          const flag = seat(track, s + 6, side, 12);
          if (flag) flags.push(place(flag.x, flag.y + 3.4, flag.z, flag.yaw, 0.12, 1.6, 1.1));
        }
      }
    }
    counts.hills = bake(store, root, new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0x4ca644, roughness: 0.9 }), hills);
    counts.houses = bake(store, root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.74 }), houses);
    counts.roofs = bake(store, root, new THREE.ConeGeometry(0.78, 1, 4), new THREE.MeshStandardMaterial({ color: 0xd94a4e, roughness: 0.65 }), roofs);
    counts.stands = bake(store, root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xc9bfb0, roughness: 0.8 }), stands);
    counts.garlands = bake(store, root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.55 }), flags);
    counts.glowFlowers =
      bake(store, root, new THREE.DodecahedronGeometry(0.65, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x38b6ff).multiplyScalar(1.9) }), blueBlossoms) +
      bake(store, root, new THREE.DodecahedronGeometry(0.6, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd95a).multiplyScalar(1.8) }), goldBlossoms) +
      bake(store, root, new THREE.DodecahedronGeometry(0.58, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5d8f).multiplyScalar(1.75) }), roseBlossoms);

    // 3 Grand Rotating Windmills across the rolling hills
    let mills = 0;
    for (const [frac, sideSign] of [[0.24, 1], [0.52, -1], [0.78, 1]] as const) {
      const millSeat = seat(track, track.length * frac, sideSign, 24);
      if (!millSeat) continue;
      const mill = new THREE.Group();
      const tower = new THREE.Mesh(
        keepGeo(store, new THREE.CylinderGeometry(1.25, 1.8, 9.2, 10)),
        keepMat(store, new THREE.MeshStandardMaterial({ color: 0xf5ebd8, roughness: 0.72 })),
      );
      tower.position.y = 4.6;
      const cap = new THREE.Mesh(
        keepGeo(store, new THREE.ConeGeometry(1.45, 1.8, 10)),
        keepMat(store, new THREE.MeshStandardMaterial({ color: 0xc84b52, roughness: 0.6 })),
      );
      cap.position.y = 9.9;
      const blades = new THREE.Group();
      const bladeMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xfff8eb, emissive: 0xffd166, emissiveIntensity: 0.3, roughness: 0.5 }));
      for (let i = 0; i < 4; i += 1) {
        const blade = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(0.42, 5.4, 0.14)), bladeMat);
        blade.position.y = 2.6;
        const arm = new THREE.Group();
        arm.rotation.z = (i * Math.PI) / 2;
        arm.add(blade);
        blades.add(arm);
      }
      blades.position.set(0, 8.2, 1.45);
      mill.add(tower, cap, blades);
      mill.position.set(millSeat.x, millSeat.y, millSeat.z);
      mill.rotation.y = millSeat.yaw + (sideSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
      root.add(mill);
      movers.push(blades);
      mills += 1;
    }
    counts.windmill = mills;

    // Floating starlight fireflies along the meadow
    const flyCount = lite ? 56 : 110;
    const flyPos = new Float32Array(flyCount * 3);
    const flyBaseY = new Float32Array(flyCount);
    for (let i = 0; i < flyCount; i += 1) {
      const f = frameAt(track, (i / flyCount) * track.length);
      const side = i % 2 === 0 ? 1 : -1;
      const seated = seat(track, f.s, side, 10 + (i % 7) * 1.6);
      flyPos[i * 3] = seated?.x ?? f.x + f.nx * side * (track.def.roadHalfWidth + 13);
      flyBaseY[i] = (seated?.y ?? f.y) + 1.4 + (i % 5) * 0.45;
      flyPos[i * 3 + 1] = flyBaseY[i];
      flyPos[i * 3 + 2] = seated?.z ?? f.z + f.nz * side * (track.def.roadHalfWidth + 13);
    }
    const flyGeo = keepGeo(store, new THREE.BufferGeometry());
    flyGeo.setAttribute("position", new THREE.BufferAttribute(flyPos, 3));
    const flyPts = new THREE.Points(
      flyGeo,
      keepMat(store, new THREE.PointsMaterial({ color: 0x99e6ff, size: 0.36, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false })),
    );
    root.add(flyPts);
    fireflies.push({ points: flyPts, baseY: flyBaseY });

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
    counts.glaciers = bake(
      store,
      root,
      new THREE.ConeGeometry(1, 1, 6),
      new THREE.MeshStandardMaterial({ color: 0x7ef2ff, emissive: 0x00c8ff, emissiveIntensity: 0.75, roughness: 0.16, metalness: 0.25 }),
      glaciers,
    );
    counts.auroraPrisms = bake(
      store,
      root,
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: 0xff85d8, emissive: 0xff3b9a, emissiveIntensity: 1.05, roughness: 0.18, metalness: 0.2 }),
      pinkPrisms,
    );
    counts.snowTotems =
      bake(store, root, new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.4 }), snowBases) +
      bake(store, root, new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x8beeff, emissiveIntensity: 0.2, roughness: 0.35 }), snowHeads);

    // Crystal Aurora Arches spanning over the Ice Coast track
    const iceArchMat = keepMat(store, new THREE.MeshStandardMaterial({
      color: 0x9bf6ff,
      emissive: 0x2cd8ff,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.72,
      roughness: 0.12,
      metalness: 0.2,
    }));
    const auroraTrimMat = keepMat(store, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5ec4).multiplyScalar(1.9) }));
    let iceArches = 0;
    for (const frac of [0.14, 0.42, 0.68]) {
      if (nearPit(track, frac)) continue;
      const f = frameAt(track, track.length * frac);
      const spanR = track.def.roadHalfWidth + 5.2;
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
      dustPos[i * 3] = seated?.x ?? f.x + f.nx * side * (track.def.roadHalfWidth + 14);
      dustBaseY[i] = (seated?.y ?? f.y) + 2.0 + (i % 5) * 0.5;
      dustPos[i * 3 + 1] = dustBaseY[i];
      dustPos[i * 3 + 2] = seated?.z ?? f.z + f.nz * side * (track.def.roadHalfWidth + 14);
    }
    const dustGeo = keepGeo(store, new THREE.BufferGeometry());
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dustPts = new THREE.Points(
      dustGeo,
      keepMat(store, new THREE.PointsMaterial({ color: 0xffb3ec, size: 0.34, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending, depthWrite: false })),
    );
    root.add(dustPts);
    fireflies.push({ points: dustPts, baseY: dustBaseY });
  }

  if (theme === "mine") {
    const rocks: THREE.Matrix4[] = [];
    const crystals: THREE.Matrix4[] = [];
    const golds: THREE.Matrix4[] = [];
    const violets: THREE.Matrix4[] = [];
    const arches: THREE.Matrix4[] = [];
    const railCarts: THREE.Matrix4[] = [];
    for (let s = 30; s < track.length - 30; s += step) {
      for (const side of [1, -1] as const) {
        const rock = seat(track, s, side, 18);
        if (rock) rocks.push(place(rock.x, rock.y + 1.9, rock.z, rock.yaw, 3.6, 3.8, 3.0));
        const crystal = seat(track, s + 6, side, 13.5);
        if (crystal) crystals.push(place(crystal.x, crystal.y + 1.7, crystal.z, crystal.yaw + 0.2, 0.82, 3.4, 0.82));
        const gold = seat(track, s + 13, side, 15.5);
        if (gold) golds.push(place(gold.x, gold.y + 1.4, gold.z, gold.yaw + 0.5, 0.72, 2.8, 0.72));
        const violet = seat(track, s + 19, side, 14.5);
        if (violet) violets.push(place(violet.x, violet.y + 1.6, violet.z, violet.yaw - 0.35, 0.78, 3.1, 0.78));
        const lamp = seat(track, s, side, 12.2);
        if (lamp) arches.push(place(lamp.x, lamp.y + 5.2, lamp.z, lamp.yaw, 0.28, 0.28, 2.8));
        if (((s / step) | 0) % 2 === 0) {
          const cart = seat(track, s + 10, side, 11.2);
          if (cart) railCarts.push(place(cart.x, cart.y + 0.65, cart.z, cart.yaw, 1.35, 0.95, 2.1));
        }
      }
    }
    // Timber & Neon Mine Tunnel Portal frames spanning over the road
    const timberMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.82 }));
    const neonStripMat = keepMat(store, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x00e5ff).multiplyScalar(1.9) }));
    let portals = 0;
    for (const frac of [0.25, 0.44, 0.66, 0.84]) {
      if (nearPit(track, frac)) continue;
      const f = frameAt(track, track.length * frac);
      const halfSpan = track.def.roadHalfWidth + 4.4;
      const g = new THREE.Group();
      g.position.set(f.x, f.y, f.z);
      g.rotation.y = Math.atan2(f.tx, f.tz);
      for (const sgn of [-1, 1]) {
        const post = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(0.95, 8.6, 0.95)), timberMat);
        post.position.set(sgn * halfSpan, 4.3, 0);
        g.add(post);
      }
      const beam = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(halfSpan * 2 + 1.8, 1.05, 1.05)), timberMat);
      beam.position.set(0, 8.7, 0);
      const neonBar = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(halfSpan * 1.85, 0.22, 0.3)), neonStripMat);
      neonBar.position.set(0, 8.05, 0);
      g.add(beam, neonBar);
      root.add(g);
      portals += 1;
    }
    counts.minePortals = portals;
    counts.rocks = bake(store, root, new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x34384a, roughness: 0.84 }), rocks);
    counts.crystals = bake(
      store,
      root,
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.55, roughness: 0.22 }),
      crystals,
    );
    counts.goldCrystals = bake(
      store,
      root,
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: 0xffc400, emissive: 0xffb300, emissiveIntensity: 1.4, roughness: 0.24 }),
      golds,
    );
    counts.violetCrystals = bake(
      store,
      root,
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0xa855f7, emissiveIntensity: 1.45, roughness: 0.24 }),
      violets,
    );
    counts.oreCarts = bake(
      store,
      root,
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x4b5563, emissive: 0xffb300, emissiveIntensity: 0.35, metalness: 0.5, roughness: 0.4 }),
      railCarts,
    );
    counts.tunnelArches = bake(
      store,
      root,
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x2b303a, emissive: 0x00e5ff, emissiveIntensity: 0.75, roughness: 0.5 }),
      arches,
    );

    const sparkCount = lite ? 48 : 96;
    const positions = new Float32Array(sparkCount * 3);
    const sparkBaseY = new Float32Array(sparkCount);
    for (let i = 0; i < sparkCount; i += 1) {
      const frame = frameAt(track, (i / sparkCount) * track.length);
      const side = i % 2 === 0 ? 1 : -1;
      const seated = seat(track, frame.s, side, 12);
      positions[i * 3] = seated?.x ?? frame.x + frame.nx * side * (track.def.roadHalfWidth + 14);
      sparkBaseY[i] = (seated?.y ?? frame.y) + 2.4 + (i % 5) * 0.4;
      positions[i * 3 + 1] = sparkBaseY[i];
      positions[i * 3 + 2] = seated?.z ?? frame.z + frame.nz * side * (track.def.roadHalfWidth + 14);
    }
    const sparkGeo = keepGeo(store, new THREE.BufferGeometry());
    sparkGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const sparks = new THREE.Points(
      sparkGeo,
      keepMat(store, new THREE.PointsMaterial({ color: 0x8ef2ff, size: 0.32, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })),
    );
    root.add(sparks);
    fireflies.push({ points: sparks, baseY: sparkBaseY });
    counts.sparks = sparkCount;
  }

  return {
    counts,
    update(time) {
      for (const mover of movers) mover.rotation.z = time * 0.85;
      for (const swirl of swirls) swirl.rotation.z = time * 1.4;
      for (const fly of fireflies) {
        const attr = fly.points.geometry.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < attr.count; i += 1) {
          attr.setY(i, fly.baseY[i] + Math.sin(time * 2.1 + i * 0.7) * 0.35);
        }
        attr.needsUpdate = true;
      }
    },
  };
}
