import * as THREE from "three";
import { ROAD_SURFACE_LIFT } from "../../config/constants";
import { isMobileGpu } from "../thermal";
import type { MeshStore } from "../props";
import { decorOutsideWalls, nudgeDecorOutside } from "../solidWalls";
import { insidePitApproach } from "../pitHub";
import { inIceLoopRail } from "./iceLoop";
import { createIceMaterial, iceSeatY, iceShardGeometry } from "./iceTerrain";
import { frameAt, tInRange, type TrackRuntime } from "./trackData";

export const ICE_DECOR_CLEAR_M = 4.5;
const SNOW_COUNT = 200;
const SNOW_COUNT_LITE = 80;
const SNOW_BOX = 34;
const SNOW_HEIGHT = 16;

export interface IceThemeView {
  object: THREE.Group;
  update: (time: number, camera?: THREE.Camera) => void;
  dispose: () => void;
}

function keepGeo(store: MeshStore, geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  store.geos.push(geometry);
  return geometry;
}

function keepMat<T extends THREE.Material>(store: MeshStore, material: T): T {
  store.mats.push(material);
  return material;
}

function nearPit(track: TrackRuntime, t: number): boolean {
  return track.pits.some((pit) => tInRange(t, pit.t0 - 0.05, pit.t1 + 0.05));
}

function iceBlocked(track: TrackRuntime, x: number, z: number): boolean {
  const clear = track.def.roadHalfWidth + ICE_DECOR_CLEAR_M;
  for (const sample of track.samples) {
    if (inIceLoopRail(track, sample.s)) continue;
    if (Math.hypot(sample.x - x, sample.z - z) < clear) return true;
  }
  return insidePitApproach(track, x, z, ICE_DECOR_CLEAR_M);
}

function seatOutside(
  track: TrackRuntime,
  s: number,
  side: number,
  extra: number,
): { x: number; y: number; z: number; yaw: number } | null {
  const frame = frameAt(track, s);
  const t = frame.s / track.length;
  if (nearPit(track, t) || inIceLoopRail(track, frame.s) || t < 0.04 || t > 0.96) return null;
  const lat = track.def.roadHalfWidth + Math.max(ICE_DECOR_CLEAR_M, extra);
  const placed = nudgeDecorOutside(track, frame.x + frame.nx * side * lat, frame.z + frame.nz * side * lat, frame.y);
  if (!decorOutsideWalls(track, placed.x, placed.z, frame.y)) return null;
  if (Math.hypot(placed.x - frame.x, placed.z - frame.z) < track.def.roadHalfWidth + ICE_DECOR_CLEAR_M) return null;
  if (iceBlocked(track, placed.x, placed.z)) return null;
  return { x: placed.x, y: iceSeatY(track, placed.x, placed.z, frame.y + ROAD_SURFACE_LIFT), z: placed.z, yaw: Math.atan2(frame.tx, frame.tz) };
}

function stamp(
  dummy: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  yaw: number,
  sx: number,
  sy: number,
  sz: number,
): THREE.Matrix4 {
  dummy.position.set(x, y, z);
  dummy.rotation.set(0, yaw, 0);
  dummy.scale.set(sx, sy, sz);
  dummy.updateMatrix();
  return dummy.matrix.clone();
}

function bakeFixed(
  store: MeshStore,
  root: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  matrices: THREE.Matrix4[],
  capacity: number,
): void {
  const mesh = new THREE.InstancedMesh(keepGeo(store, geometry), keepMat(store, material), capacity);
  const dummy = new THREE.Object3D();
  const hidden = stamp(dummy, 0, -80, 0, 0, 0, 0, 0);
  for (let i = 0; i < capacity; i += 1) {
    mesh.setMatrixAt(i, matrices[i] ?? hidden);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = true;
  mesh.userData.visualOnly = true;
  mesh.userData.iceTheme = true;
  root.add(mesh);
}

function auroraRibbon(color: number, phase: number): THREE.Mesh {
  const segs = 36;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const c0 = new THREE.Color(color);
  const c1 = new THREE.Color(color === 0x34d399 ? 0x67e8f9 : 0xc084fc);
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    const x = (u - 0.5) * 220;
    const z = Math.sin(u * Math.PI * 2 + phase) * 28;
    const y0 = 46 + Math.sin(u * Math.PI * 3 + phase) * 6;
    const y1 = y0 + 16 + Math.cos(u * Math.PI * 2.2) * 3;
    positions.push(x, y0, z, x, y1, z);
    const mix = c0.clone().lerp(c1, u);
    colors.push(mix.r, mix.g, mix.b, mix.r * 0.55, mix.g * 0.7, mix.b);
    if (i < segs) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.userData.iceAurora = true;
  mesh.userData.visualOnly = true;
  mesh.userData.auroraPhase = phase;
  mesh.userData.auroraBase = positions.slice();
  return mesh;
}

function waveAurora(mesh: THREE.Mesh, time: number): void {
  const attr = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
  const base = mesh.userData.auroraBase as number[];
  const phase = Number(mesh.userData.auroraPhase) || 0;
  for (let i = 0; i < attr.count; i += 1) {
    const x = base[i * 3];
    const y = base[i * 3 + 1];
    const z = base[i * 3 + 2];
    attr.setXYZ(i, x, y + Math.sin(time * 0.55 + x * 0.03 + phase) * 1.6, z + Math.sin(time * 0.4 + x * 0.02 + phase) * 2.4);
  }
  attr.needsUpdate = true;
}

export function buildIceTheme(store: MeshStore, root: THREE.Group, track: TrackRuntime, lite = false): IceThemeView {
  const group = new THREE.Group();
  group.name = "ice-coast-theme";
  group.userData.iceTheme = true;
  root.add(group);

  const auroraA = auroraRibbon(0x34d399, 0.2);
  const auroraB = auroraRibbon(0xa78bfa, 1.7);
  auroraA.position.set(0, 8, -40);
  auroraB.position.set(18, 14, 30);
  auroraB.rotation.y = 0.55;
  group.add(auroraA, auroraB);
  store.geos.push(auroraA.geometry, auroraB.geometry);
  store.mats.push(auroraA.material as THREE.Material, auroraB.material as THREE.Material);

  const snowCount = lite ? SNOW_COUNT_LITE : SNOW_COUNT;
  const snowPos = new Float32Array(snowCount * 3);
  const snowVel = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i += 1) {
    snowPos[i * 3] = (Math.random() - 0.5) * SNOW_BOX;
    snowPos[i * 3 + 1] = Math.random() * SNOW_HEIGHT;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * SNOW_BOX;
    snowVel[i] = 1.4 + Math.random() * 1.6;
  }
  const snowGeo = keepGeo(store, new THREE.BufferGeometry());
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(
    snowGeo,
    keepMat(store, new THREE.PointsMaterial({
      color: 0xf4fbff,
      size: 0.16,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      sizeAttenuation: true,
    })),
  );
  snow.frustumCulled = false;
  snow.userData.iceSnow = true;
  snow.userData.visualOnly = true;
  group.add(snow);

  const crystals: THREE.Matrix4[] = [];
  const trunks: THREE.Matrix4[] = [];
  const pines: THREE.Matrix4[] = [];
  const snowCaps: THREE.Matrix4[] = [];
  const shards: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const step = lite ? 26 : 16;
  const crystalCap = lite ? 48 : 96;
  const pineCap = lite ? 28 : 56;
  for (let s = 30; s < track.length - 30; s += step) {
    for (const side of [1, -1] as const) {
      const crystal = seatOutside(track, s, side, 6.2 + ((s / step) | 0) % 3);
      if (crystal && crystals.length < crystalCap) {
        const h = 2.2 + ((s / step) | 0) % 3 * 0.45;
        crystals.push(stamp(dummy, crystal.x, crystal.y + h * 0.5, crystal.z, crystal.yaw + 0.3, 0.7, h, 0.7));
        if (shards.length < crystalCap) {
          const shardY = iceSeatY(track, crystal.x + 0.7, crystal.z - 0.4, crystal.y);
          shards.push(stamp(dummy, crystal.x + 0.7, shardY + 0.7, crystal.z - 0.4, crystal.yaw + 0.8, 0.38, 1.3, 0.38));
        }
      }
      if (((s / step) | 0) % 2 === 0) {
        const pine = seatOutside(track, s + 8, side, 8.4);
        if (pine && trunks.length < pineCap) {
          trunks.push(stamp(dummy, pine.x, pine.y + 0.7, pine.z, pine.yaw, 0.28, 1.4, 0.28));
          pines.push(stamp(dummy, pine.x, pine.y + 2.15, pine.z, pine.yaw, 1.15, 2.3, 1.15));
          snowCaps.push(stamp(dummy, pine.x, pine.y + 3.15, pine.z, pine.yaw, 0.72, 0.55, 0.72));
        }
      }
    }
  }

  bakeFixed(
    store,
    group,
    iceShardGeometry({ variant: 40, scale: [0.7, 2.6, 0.7] }, lite ? 2 : 3),
    createIceMaterial(),
    crystals,
    crystalCap,
  );
  bakeFixed(
    store,
    group,
    iceShardGeometry({ variant: 41, scale: [0.38, 1.3, 0.38], strength: 0.8 }, 2),
    createIceMaterial(),
    shards,
    crystalCap,
  );
  bakeFixed(
    store,
    group,
    new THREE.CylinderGeometry(1, 1.15, 1, 5),
    new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 0.86 }),
    trunks,
    pineCap,
  );
  bakeFixed(
    store,
    group,
    new THREE.ConeGeometry(1, 1, 6),
    new THREE.MeshStandardMaterial({ color: 0x1f6b4a, roughness: 0.78 }),
    pines,
    pineCap,
  );
  bakeFixed(
    store,
    group,
    new THREE.ConeGeometry(1, 1, 6),
    new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.42 }),
    snowCaps,
    pineCap,
  );

  const wrap = (value: number, span: number): number => {
    const half = span * 0.5;
    if (value > half) return value - span;
    if (value < -half) return value + span;
    return value;
  };

  let lastFx = -1;
  return {
    object: group,
    update(time: number, camera?: THREE.Camera) {
      const cx = camera?.position.x ?? 0;
      const cy = camera?.position.y ?? 2;
      const cz = camera?.position.z ?? 0;
      snow.position.set(cx, cy, cz);
      if (camera && isMobileGpu()) {
        const maxDistSq = 190 * 190;
        for (const child of group.children) {
          if (child === snow || child.userData.iceAurora) continue;
          const dx = child.position.x - camera.position.x;
          const dz = child.position.z - camera.position.z;
          if (child.userData.visualOnly || child.userData.iceTheme) {
            child.visible = dx * dx + dz * dz <= maxDistSq || (child as THREE.InstancedMesh).isInstancedMesh;
          }
        }
      }
      if (lastFx >= 0 && time - lastFx < 1 / 30) return;
      const dtFx = lastFx < 0 ? 0.016 : Math.min(0.05, time - lastFx);
      lastFx = time;
      waveAurora(auroraA, time);
      waveAurora(auroraB, time + 1.3);
      const attr = snow.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i += 1) {
        let x = attr.getX(i) + Math.sin(time * 0.7 + i) * 0.01;
        let y = attr.getY(i) - snowVel[i] * dtFx * 0.96;
        let z = attr.getZ(i) + Math.cos(time * 0.5 + i * 0.3) * 0.008;
        if (y < -2) y += SNOW_HEIGHT;
        x = wrap(x, SNOW_BOX);
        z = wrap(z, SNOW_BOX);
        attr.setXYZ(i, x, y, z);
      }
      attr.needsUpdate = true;
    },
    dispose() {
      group.removeFromParent();
    },
  };
}

export function cullIceAirDebris(root: THREE.Object3D, track: TrackRuntime): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  const hide: THREE.Object3D[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.userData.driveSurface || mesh.userData.iceTheme || mesh.userData.iceLoop || mesh.userData.visualOnly) return;
    if (mesh.userData.iceAurora || mesh.userData.iceSnow) return;
    let parent: THREE.Object3D | null = mesh.parent;
    while (parent) {
      if (parent.userData.iceLoop || parent.userData.iceTheme || parent.userData.pitHubInterior) return;
      parent = parent.parent;
    }
    box.setFromObject(mesh);
    if (box.isEmpty()) return;
    box.getSize(size);
    box.getCenter(center);
    const thinPlate = size.y < 1.4 && size.x > 7 && size.z > 7;
    if (!thinPlate) return;
    let nearestY = 0;
    let nearest = Infinity;
    for (const sample of track.samples) {
      if (inIceLoopRail(track, sample.s)) continue;
      const dist = Math.hypot(sample.x - center.x, sample.z - center.z);
      if (dist < nearest) {
        nearest = dist;
        nearestY = sample.y;
      }
    }
    if (box.min.y > nearestY + 3.6) hide.push(mesh);
  });
  for (const mesh of hide) mesh.visible = false;
  root.traverse((obj) => {
    if (!obj.userData.pitTunnel) return;
    let nearestY = obj.position.y;
    let nearest = Infinity;
    for (const sample of track.samples) {
      if (inIceLoopRail(track, sample.s)) continue;
      const dist = Math.hypot(sample.x - obj.position.x, sample.z - obj.position.z);
      if (dist < nearest) {
        nearest = dist;
        nearestY = sample.y;
      }
    }
    if (obj.position.y > nearestY + 3.2) obj.position.y = nearestY;
  });
}
