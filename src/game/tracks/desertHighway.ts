import * as THREE from "three";
import { ROAD_SURFACE_LIFT, SIDE_FENCE_HEIGHT } from "../../config/constants";
import type { MeshStore } from "../props";
import { frameAt, tInRange, type Frame, type TrackRuntime } from "./trackData";

function keepGeo(store: MeshStore, geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  store.geos.push(geometry);
  return geometry;
}

function keepMat<T extends THREE.Material>(store: MeshStore, material: T): T {
  store.mats.push(material);
  return material;
}

function elevatedRuns(track: TrackRuntime): Frame[][] {
  const runs: Frame[][] = [];
  let current: Frame[] = [];
  for (const frame of track.samples) {
    if (frame.y >= 2.6) current.push(frame);
    else if (current.length > 1) {
      runs.push(current);
      current = [];
    } else current = [];
  }
  if (current.length > 1) runs.push(current);
  return runs;
}

function addSlab(store: MeshStore, root: THREE.Group, track: TrackRuntime, frames: Frame[], material: THREE.Material): void {
  const half = track.def.roadHalfWidth + 0.55;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    const yTop = frame.y - 0.04;
    const yBot = frame.y - 1.15;
    positions.push(
      frame.x + frame.nx * half, yTop, frame.z + frame.nz * half,
      frame.x - frame.nx * half, yTop, frame.z - frame.nz * half,
      frame.x + frame.nx * half, yBot, frame.z + frame.nz * half,
      frame.x - frame.nx * half, yBot, frame.z - frame.nz * half,
    );
    if (i === 0) continue;
    const a = (i - 1) * 4;
    const b = i * 4;
    indices.push(a, b, a + 1, a + 1, b, b + 1);
    indices.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
    indices.push(a, a + 2, b, a + 2, b + 2, b);
    indices.push(a + 1, b + 1, a + 3, a + 3, b + 1, b + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(keepGeo(store, geometry), material);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.userData.driveSurface = true;
  root.add(mesh);
}

function addBarriers(store: MeshStore, root: THREE.Group, track: TrackRuntime, frames: Frame[], material: THREE.Material): void {
  const inner = track.def.roadHalfWidth + 0.18;
  const outer = inner + 0.46;
  const height = SIDE_FENCE_HEIGHT * 0.78;
  for (const side of [-1, 1] as const) {
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < frames.length; i += 1) {
      const frame = frames[i];
      const y0 = frame.y + ROAD_SURFACE_LIFT;
      const y1 = y0 + height;
      const ix = frame.x + frame.nx * side * inner;
      const iz = frame.z + frame.nz * side * inner;
      const ox = frame.x + frame.nx * side * outer;
      const oz = frame.z + frame.nz * side * outer;
      positions.push(ix, y0, iz, ix, y1, iz, ox, y0, oz, ox, y1, oz);
      if (i === 0) continue;
      const a = (i - 1) * 4;
      const b = i * 4;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
      indices.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
      indices.push(a + 1, a + 3, b + 1, a + 3, b + 3, b + 1);
      indices.push(a, b, a + 2, a + 2, b, b + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(keepGeo(store, geometry), material);
    mesh.userData.sideFence = true;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
}

function trapezoidPillarGeometry(): THREE.BufferGeometry {
  const top = 0.62;
  const bot = 1.42;
  const positions = [
    -bot, 0, -bot, bot, 0, -bot, bot, 0, bot, -bot, 0, bot,
    -top, 1, -top, top, 1, -top, top, 1, top, -top, 1, top,
  ];
  const indices = [
    0, 1, 5, 0, 5, 4,
    1, 2, 6, 1, 6, 5,
    2, 3, 7, 2, 7, 6,
    3, 0, 4, 3, 4, 7,
    4, 5, 6, 4, 6, 7,
    0, 3, 2, 0, 2, 1,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addPillars(store: MeshStore, root: THREE.Group, track: TrackRuntime, frames: Frame[], material: THREE.Material): void {
  const geo = keepGeo(store, trapezoidPillarGeometry());
  let traveled = 0;
  for (let i = 1; i < frames.length; i += 1) {
    const prev = frames[i - 1];
    const frame = frames[i];
    traveled += Math.hypot(frame.x - prev.x, frame.z - prev.z);
    if (traveled < 13.5) continue;
    traveled = 0;
    if (frame.y < 3.1) continue;
    const height = Math.max(2.4, frame.y - 0.15);
    const pillar = new THREE.Mesh(geo, material);
    pillar.scale.set(1, height, 1);
    pillar.position.set(frame.x, 0, frame.z);
    pillar.rotation.y = Math.atan2(frame.tx, frame.tz);
    pillar.castShadow = false;
    pillar.receiveShadow = true;
    root.add(pillar);
    for (const side of [-1, 1] as const) {
      const cap = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(1.8, 0.38, 1.8)), material);
      cap.position.set(
        frame.x + frame.nx * side * (track.def.roadHalfWidth * 0.42),
        frame.y - 0.95,
        frame.z + frame.nz * side * (track.def.roadHalfWidth * 0.42),
      );
      cap.rotation.y = Math.atan2(frame.tx, frame.tz);
      root.add(cap);
    }
  }
}

function addLaneDashes(store: MeshStore, root: THREE.Group, frames: Frame[], material: THREE.Material): void {
  const geo = keepGeo(store, new THREE.BoxGeometry(0.22, 0.03, 2.4));
  let traveled = 0;
  for (let i = 1; i < frames.length; i += 1) {
    const prev = frames[i - 1];
    const frame = frames[i];
    traveled += Math.hypot(frame.x - prev.x, frame.z - prev.z);
    if (traveled < 7.2) continue;
    traveled = 0;
    const dash = new THREE.Mesh(geo, material);
    dash.position.set(frame.x, frame.y + ROAD_SURFACE_LIFT + 0.03, frame.z);
    dash.rotation.y = Math.atan2(frame.tx, frame.tz);
    dash.userData.visualOnly = true;
    dash.userData.driveSurface = true;
    root.add(dash);
  }
}

function addHighwayLamps(store: MeshStore, root: THREE.Group, track: TrackRuntime, frames: Frame[], pole: THREE.Material, lamp: THREE.Material): void {
  const poleGeo = keepGeo(store, new THREE.CylinderGeometry(0.08, 0.12, 4.4, 6));
  const lampGeo = keepGeo(store, new THREE.BoxGeometry(0.55, 0.12, 0.28));
  let traveled = 0;
  for (let i = 1; i < frames.length; i += 1) {
    const prev = frames[i - 1];
    const frame = frames[i];
    traveled += Math.hypot(frame.x - prev.x, frame.z - prev.z);
    if (traveled < 18) continue;
    traveled = 0;
    const side = 1;
    const x = frame.x + frame.nx * side * (track.def.roadHalfWidth + 1.15);
    const z = frame.z + frame.nz * side * (track.def.roadHalfWidth + 1.15);
    const post = new THREE.Mesh(poleGeo, pole);
    post.position.set(x, frame.y + 2.2, z);
    root.add(post);
    const light = new THREE.Mesh(lampGeo, lamp);
    light.position.set(x - frame.nx * 0.35, frame.y + 4.35, z - frame.nz * 0.35);
    light.rotation.y = Math.atan2(frame.tx, frame.tz);
    root.add(light);
  }
}

function addCornerArrows(store: MeshStore, root: THREE.Group, track: TrackRuntime, material: THREE.Material): void {
  const geo = keepGeo(store, new THREE.ConeGeometry(0.55, 1.6, 3));
  for (let s = 40; s < track.length - 40; s += 28) {
    const frame = frameAt(track, s);
    if (frame.y < 3.2) continue;
    const next = frameAt(track, s + 16);
    const turn = frame.tx * next.tz - frame.tz * next.tx;
    if (Math.abs(turn) < 0.08) continue;
    const arrow = new THREE.Mesh(geo, material);
    arrow.rotation.x = Math.PI / 2;
    arrow.rotation.z = Math.atan2(frame.tx, frame.tz);
    arrow.position.set(frame.x, frame.y + ROAD_SURFACE_LIFT + 0.05, frame.z);
    arrow.userData.visualOnly = true;
    arrow.userData.driveSurface = true;
    root.add(arrow);
  }
}

function addSandstoneTunnel(store: MeshStore, root: THREE.Group, track: TrackRuntime): void {
  if (!track.tunnel) return;
  const rock = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xc46a38, roughness: 0.86, metalness: 0.04 }));
  const dark = keepMat(store, new THREE.MeshStandardMaterial({ color: 0x8c4120, roughness: 0.9, metalness: 0.03 }));
  const frames: Frame[] = [];
  for (let i = 0; i < track.samples.length; i += 1) {
    const t = track.samples[i].s / track.length;
    if (tInRange(t, track.tunnel.t0, track.tunnel.t1)) frames.push(track.samples[i]);
  }
  if (frames.length < 4) return;
  const half = track.def.roadHalfWidth + 1.6;
  for (let i = 0; i < frames.length; i += 5) {
    const frame = frames[i];
    const yaw = Math.atan2(frame.tx, frame.tz);
    const arch = new THREE.Mesh(keepGeo(store, new THREE.TorusGeometry(half, 0.85, 7, 14, Math.PI)), rock);
    arch.position.set(frame.x, frame.y + 0.15, frame.z);
    arch.rotation.y = yaw;
    arch.rotation.z = Math.PI;
    root.add(arch);
    for (const side of [-1, 1] as const) {
      const wall = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(2.4, 10.4, 5.2)), dark);
      wall.position.set(
        frame.x + frame.nx * side * (half + 1.5),
        frame.y + 5.2,
        frame.z + frame.nz * side * (half + 1.5),
      );
      wall.rotation.y = yaw;
      root.add(wall);
    }
    const roof = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(half * 2 + 5.2, 2.2, 5.4)), rock);
    roof.position.set(frame.x, frame.y + half + 1.35, frame.z);
    roof.rotation.y = yaw;
    root.add(roof);
  }
  const hill = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xcc6e38, roughness: 0.88, metalness: 0.03 }));
  for (let i = 2; i < frames.length - 2; i += 8) {
    const frame = frames[i];
    const yaw = Math.atan2(frame.tx, frame.tz);
    const mesa = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(half * 2 + 18, 8.4, 10.4)), hill);
    mesa.position.set(frame.x, frame.y + half + 6.4, frame.z);
    mesa.rotation.y = yaw;
    mesa.castShadow = false;
    mesa.receiveShadow = true;
    root.add(mesa);
    for (const side of [-1, 1] as const) {
      const cliff = new THREE.Mesh(keepGeo(store, new THREE.BoxGeometry(8.4, 16.2, 10.8)), rock);
      cliff.position.set(
        frame.x + frame.nx * side * (half + 8.2),
        frame.y + 7.4,
        frame.z + frame.nz * side * (half + 8.2),
      );
      cliff.rotation.y = yaw;
      cliff.castShadow = false;
      cliff.receiveShadow = true;
      root.add(cliff);
    }
  }
}

export function buildDesertHighway(store: MeshStore, root: THREE.Group, track: TrackRuntime): void {
  if (track.def.id !== "forest") return;
  const slabMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xc4a574, roughness: 0.78, metalness: 0.06, side: THREE.DoubleSide }));
  const barrierMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xd8c09a, roughness: 0.62, metalness: 0.08, side: THREE.DoubleSide }));
  const pillarMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide }));
  const dashMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.45, metalness: 0.04 }));
  const poleMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0x8d939c, roughness: 0.4, metalness: 0.35 }));
  const lampMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffc978, emissiveIntensity: 1.15, roughness: 0.35 }));
  const arrowMat = keepMat(store, new THREE.MeshStandardMaterial({ color: 0xf1c40f, emissive: 0xc9a227, emissiveIntensity: 0.35, roughness: 0.4 }));
  for (const frames of elevatedRuns(track)) {
    addSlab(store, root, track, frames, slabMat);
    addBarriers(store, root, track, frames, barrierMat);
    addPillars(store, root, track, frames, pillarMat);
    addLaneDashes(store, root, frames, dashMat);
    addHighwayLamps(store, root, track, frames, poleMat, lampMat);
  }
  addCornerArrows(store, root, track, arrowMat);
  addSandstoneTunnel(store, root, track);
}
