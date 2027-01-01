import * as THREE from "three";
import { ROAD_SURFACE_LIFT, type CharacterId } from "../config/constants";
import { loadCharacterGltfTemplate } from "./characters";
import { prepareGpuTexture } from "./gpuMemory";
import { textureAnisotropy } from "./thermal";
import { finishInstances, UNIT_BOX, UNIT_CYLINDER_8, writeInstance } from "./gpuResources";
import type { PitHub } from "./pitHub";

const GREEN = 0x22c55e;
const WHITE = 0xf8fafc;
const RED = 0xef4444;
const CONCRETE = 0x94a3b8;
const CONCRETE_DARK = 0x64748b;
const METAL = 0xcbd5e1;
const YELLOW = 0xfacc15;
const SEAT_COLORS = [GREEN, WHITE, RED];
const SPECTATOR_IDS: CharacterId[] = [
  "bear", "hamster", "tanuki", "bull", "bear",
  "hamster", "tanuki", "bull", "bear", "hamster",
  "tanuki", "bull", "bear", "hamster", "tanuki",
  "bull", "bear", "hamster", "tanuki", "bull",
];
const SPECTATOR_FALLBACK_IDS: CharacterId[] = ["bear", "hamster", "tanuki"];

interface Spectator {
  root: THREE.Group;
  baseY: number;
  faceYaw: number;
  phase: number;
  hop: number;
  sway: number;
}

export interface PitHubDecor {
  group: THREE.Group;
  ready: Promise<void>;
  update: (time: number, cheerBoost: boolean) => void;
  dispose: () => void;
}

function canvasTex(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w = 256, h = 256): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = textureAnisotropy();
  prepareGpuTexture(texture, "world");
  return texture;
}

function checkerTex(): THREE.CanvasTexture {
  return canvasTex((ctx, w, h) => {
    const cell = 32;
    for (let y = 0; y < h; y += cell) {
      for (let x = 0; x < w; x += cell) {
        ctx.fillStyle = ((x + y) / cell) % 2 === 0 ? "#f8fafc" : "#111827";
        ctx.fillRect(x, y, cell, cell);
      }
    }
  });
}

function neonTex(): THREE.CanvasTexture {
  return canvasTex((ctx, w, h) => {
    ctx.fillStyle = "#07111f";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#67e8f9";
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = "#fef08a";
    ctx.font = "700 42px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("LUCKY SPROUT PIT", w * 0.5, h * 0.52);
  }, 512, 128);
}

function stripeTex(color: string): THREE.CanvasTexture {
  return canvasTex((ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, h * 0.38, w, h * 0.24);
  }, 128, 64);
}

const materialCache = new Map<string, THREE.MeshStandardMaterial>();

function mat(color: number, extras: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const key = `${color}:${extras.roughness ?? 0.48}:${extras.metalness ?? 0.08}:${extras.emissive ?? 0}:${extras.emissiveIntensity ?? 1}:${extras.map?.uuid ?? ""}`;
  const hit = materialCache.get(key);
  if (hit) return hit;
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.08, ...extras });
  material.userData.sharedGpu = true;
  materialCache.set(key, material);
  return material;
}

function instanceBoxes(
  parent: THREE.Object3D,
  material: THREE.Material,
  items: { x: number; y: number; z: number; yaw: number; sx: number; sy: number; sz: number; rx?: number }[],
): THREE.InstancedMesh | null {
  if (items.length === 0) return null;
  const mesh = new THREE.InstancedMesh(UNIT_BOX, material, items.length);
  items.forEach((item, index) => {
    writeInstance(mesh, index, item, item.yaw, { x: item.sx, y: item.sy, z: item.sz }, item.rx ?? 0);
  });
  finishInstances(mesh);
  parent.add(mesh);
  return mesh;
}

function markVisual(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    const animated = Boolean(child.userData.pitBanner) || child.name === "pitSpectator";
    child.frustumCulled = !animated;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.visualOnly = true;
  });
}

function addMesh(parent: THREE.Object3D, mesh: THREE.Mesh): THREE.Mesh {
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = true;
  mesh.userData.visualOnly = true;
  parent.add(mesh);
  return mesh;
}

const spectatorMaterialCache = new Map<string, THREE.Material[]>();

function spectatorMaterials(id: CharacterId, template: THREE.Object3D): THREE.Material[] {
  const cached = spectatorMaterialCache.get(id);
  if (cached) return cached;
  const materials: THREE.Material[] = [];
  template.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of srcMats) {
      const clonedMat = material.clone();
      const src = material as THREE.MeshStandardMaterial;
      const dst = clonedMat as THREE.MeshStandardMaterial;
      if (src.map) dst.map = src.map;
      if (src.emissiveMap) dst.emissiveMap = src.emissiveMap;
      clonedMat.onBeforeCompile = (shader) => {
        shader.vertexShader = `varying float vPitCutY;\n${shader.vertexShader}`;
        shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvPitCutY = position.y;");
        shader.fragmentShader = `varying float vPitCutY;\n${shader.fragmentShader}`;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          "#include <clipping_planes_fragment>\nif (vPitCutY < -0.16) discard;",
        );
      };
      clonedMat.customProgramCacheKey = () => "pit-spectator-cut";
      clonedMat.userData.sharedGpu = true;
      materials.push(clonedMat);
    }
  });
  spectatorMaterialCache.set(id, materials);
  return materials;
}

function cloneSpectatorModel(template: THREE.Object3D, id: CharacterId): THREE.Object3D {
  const model = template.clone(true);
  const source: THREE.Mesh[] = [];
  const cloned: THREE.Mesh[] = [];
  template.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) source.push(mesh);
  });
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) cloned.push(mesh);
  });
  const sharedMats = spectatorMaterials(id, template);
  let matIndex = 0;
  for (let i = 0; i < cloned.length; i += 1) {
    const from = source[i];
    const to = cloned[i];
    if (!from || !to) continue;
    to.geometry = from.geometry;
    const srcMats = Array.isArray(from.material) ? from.material : [from.material];
    const nextMats = srcMats.map(() => sharedMats[matIndex++] ?? sharedMats[0]);
    to.material = Array.isArray(from.material) ? nextMats : nextMats[0];
    to.castShadow = false;
    to.receiveShadow = false;
    to.frustumCulled = true;
  }
  return model;
}

function fitSpectator(model: THREE.Object3D, sit: boolean): void {
  model.position.set(0, 0, 0);
  model.rotation.set(0, 0, 0);
  model.scale.set(1, 1, 1);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const height = Math.max(size.y, 0.001);
  const scale = (sit ? 1.05 : 1.22) / height;
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);
  box.setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= box.min.y;
  if (sit) model.scale.y *= 0.86;
}

function buildGrandstand(hub: PitHub, group: THREE.Group): { seats: { x: number; y: number; z: number; yaw: number }[] } {
  const cx = hub.center.x;
  const cz = hub.center.z;
  const gy = hub.groundY + ROAD_SURFACE_LIFT;
  const stand = new THREE.Group();
  stand.name = "pitHubGroup";
  const innerR = 3.15;
  const rows = 4;
  const rowDepth = 0.92;
  const rowRise = 0.48;
  const arc0 = -Math.PI * 0.92;
  const arc1 = Math.PI * 0.92;
  const steps = 28;
  const concrete = mat(CONCRETE, { roughness: 0.72 });
  const concreteDark = mat(CONCRETE_DARK, { roughness: 0.7 });
  const metal = mat(METAL, { metalness: 0.55, roughness: 0.28 });
  const rail = mat(0xe2e8f0, { metalness: 0.4, roughness: 0.32 });
  const seats: { x: number; y: number; z: number; yaw: number }[] = [];
  const stepEven: { x: number; y: number; z: number; yaw: number; sx: number; sy: number; sz: number }[] = [];
  const stepOdd: { x: number; y: number; z: number; yaw: number; sx: number; sy: number; sz: number }[] = [];
  const seatBuckets = SEAT_COLORS.map(() => [] as { x: number; y: number; z: number; yaw: number; sx: number; sy: number; sz: number }[]);
  const backBuckets = SEAT_COLORS.map(() => [] as { x: number; y: number; z: number; yaw: number; sx: number; sy: number; sz: number }[]);

  for (let row = 0; row < rows; row += 1) {
    const r0 = innerR + row * rowDepth;
    const r1 = r0 + rowDepth;
    const y = gy + row * rowRise;
    for (let i = 0; i < steps; i += 1) {
      const a0 = arc0 + ((arc1 - arc0) * i) / steps;
      const a1 = arc0 + ((arc1 - arc0) * (i + 1)) / steps;
      const mid = (a0 + a1) * 0.5;
      const len = Math.abs(a1 - a0) * ((r0 + r1) * 0.5);
      const radius = (r0 + r1) * 0.5;
      const yaw = -mid + Math.PI * 0.5;
      (row % 2 === 0 ? stepEven : stepOdd).push({
        x: cx + Math.cos(mid) * radius,
        y: y + rowRise * 0.5,
        z: cz + Math.sin(mid) * radius,
        yaw,
        sx: len + 0.04,
        sy: rowRise,
        sz: rowDepth,
      });
      if (row < 3 && i % 2 === 0) {
        const seatIndex = (row + i) % SEAT_COLORS.length;
        const seatR = r0 + 0.38;
        seatBuckets[seatIndex].push({
          x: cx + Math.cos(mid) * seatR,
          y: y + rowRise + 0.08,
          z: cz + Math.sin(mid) * seatR,
          yaw,
          sx: 0.52,
          sy: 0.1,
          sz: 0.4,
        });
        backBuckets[seatIndex].push({
          x: cx + Math.cos(mid) * (seatR - 0.2),
          y: y + rowRise + 0.28,
          z: cz + Math.sin(mid) * (seatR - 0.2),
          yaw,
          sx: 0.52,
          sy: 0.38,
          sz: 0.08,
        });
      }
    }
  }
  instanceBoxes(stand, concrete, stepEven);
  instanceBoxes(stand, concreteDark, stepOdd);
  SEAT_COLORS.forEach((seatColor, index) => {
    const seatMat = mat(seatColor, { roughness: 0.42 });
    instanceBoxes(stand, seatMat, seatBuckets[index]);
    instanceBoxes(stand, seatMat, backBuckets[index]);
  });

  const canopyR = innerR + rows * rowDepth + 0.35;
  const canopyY = gy + rows * rowRise + 2.35;
  const canopyColors = [GREEN, WHITE, RED, WHITE];
  const canopyBuckets = canopyColors.map(() => [] as { x: number; y: number; z: number; yaw: number; sx: number; sy: number; sz: number; rx?: number }[]);
  for (let i = 0; i < steps; i += 1) {
    const a0 = arc0 + ((arc1 - arc0) * i) / steps;
    const a1 = arc0 + ((arc1 - arc0) * (i + 1)) / steps;
    const mid = (a0 + a1) * 0.5;
    const len = Math.abs(a1 - a0) * canopyR;
    canopyBuckets[i % canopyColors.length].push({
      x: cx + Math.cos(mid) * (canopyR - 1.1),
      y: canopyY + Math.sin((i / steps) * Math.PI) * 0.35,
      z: cz + Math.sin(mid) * (canopyR - 1.1),
      yaw: -mid + Math.PI * 0.5,
      sx: len + 0.06,
      sy: 0.1,
      sz: 3.4,
      rx: -0.18,
    });
  }
  canopyColors.forEach((color, index) => {
    instanceBoxes(stand, mat(color, { roughness: 0.38, metalness: 0.12 }), canopyBuckets[index]);
  });

  const checker = checkerTex();
  for (const end of [arc0, arc1]) {
    const trim = addMesh(stand, new THREE.Mesh(UNIT_BOX, new THREE.MeshStandardMaterial({ map: checker, roughness: 0.4 })));
    trim.scale.set(0.28, 0.55, 3.5);
    trim.position.set(cx + Math.cos(end) * (canopyR - 1.1), canopyY + 0.1, cz + Math.sin(end) * (canopyR - 1.1));
    trim.rotation.y = -end + Math.PI * 0.5;
  }

  const pillarMesh = new THREE.InstancedMesh(UNIT_CYLINDER_8, metal, 7);
  const braceItems: { x: number; y: number; z: number; yaw: number; sx: number; sy: number; sz: number; rx?: number }[] = [];
  for (let i = 0; i <= 6; i += 1) {
    const a = arc0 + ((arc1 - arc0) * i) / 6;
    const outer = innerR + rows * rowDepth + 0.15;
    writeInstance(pillarMesh, i, { x: cx + Math.cos(a) * outer, y: gy + 1.7, z: cz + Math.sin(a) * outer }, 0, { x: 0.105, y: 3.4, z: 0.105 });
    braceItems.push({
      x: cx + Math.cos(a) * (outer - 1.0),
      y: gy + 3.15,
      z: cz + Math.sin(a) * (outer - 1.0),
      yaw: -a + Math.PI * 0.5,
      sx: 0.08,
      sy: 0.08,
      sz: 2.4,
      rx: 0.35,
    });
  }
  finishInstances(pillarMesh);
  stand.add(pillarMesh);
  instanceBoxes(stand, metal, braceItems);

  const railItems: { x: number; y: number; z: number; yaw: number; sx: number; sy: number; sz: number }[] = [];
  for (let i = 0; i < steps; i += 1) {
    const a0 = arc0 + ((arc1 - arc0) * i) / steps;
    const a1 = arc0 + ((arc1 - arc0) * (i + 1)) / steps;
    const mid = (a0 + a1) * 0.5;
    const len = Math.abs(a1 - a0) * (innerR + 0.2);
    railItems.push({
      x: cx + Math.cos(mid) * (innerR + 0.12),
      y: gy + 1.05,
      z: cz + Math.sin(mid) * (innerR + 0.12),
      yaw: -mid + Math.PI * 0.5,
      sx: len,
      sy: 0.06,
      sz: 0.06,
    });
  }
  instanceBoxes(stand, rail, railItems);

  const seatSlots = 20;
  for (let i = 0; i < seatSlots; i += 1) {
    const row = i < 10 ? 1 : 2;
    const col = i % 10;
    const a = arc0 + 0.18 + ((arc1 - arc0 - 0.36) * (col + 0.5)) / 10;
    const r = innerR + row * rowDepth + 0.34;
    seats.push({
      x: cx + Math.cos(a) * r,
      y: gy + row * rowRise + rowRise,
      z: cz + Math.sin(a) * r,
      yaw: Math.atan2(Math.cos(a), Math.sin(a)),
    });
  }

  markVisual(stand);
  group.add(stand);
  return { seats };
}

function buildGarageDressing(hub: PitHub, group: THREE.Group): void {
  const gy = hub.groundY + ROAD_SURFACE_LIFT;
  const checker = checkerTex();
  const neon = neonTex();
  const metal = mat(METAL, { metalness: 0.58, roughness: 0.26 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde68a, emissiveIntensity: 1.35, roughness: 0.25 });
  const rubber = mat(0x1f2937, { roughness: 0.78 });
  const cabinet = mat(0x2563eb, { roughness: 0.4 });
  const cabinetAlt = mat(0xdc2626, { roughness: 0.4 });

  const plazaRing = addMesh(
    group,
    new THREE.Mesh(
      new THREE.RingGeometry(hub.radius - 3.4, hub.radius - 1.6, 40),
      new THREE.MeshStandardMaterial({ map: checker, roughness: 0.55, side: THREE.DoubleSide }),
    ),
  );
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.set(hub.center.x, gy + 0.03, hub.center.z);

  for (const bay of hub.bays) {
    const yaw = Math.atan2(bay.forwardX, bay.forwardZ);
    const sx = bay.forwardZ;
    const sz = -bay.forwardX;
    const gantry = new THREE.Group();
    gantry.position.set(bay.x, bay.y, bay.z);
    gantry.rotation.y = yaw;
    const left = addMesh(gantry, new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 0.16), metal));
    left.position.set(-3.5, 1.8, -1.4);
    const right = addMesh(gantry, new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 0.16), metal));
    right.position.set(3.5, 1.8, -1.4);
    const beam = addMesh(gantry, new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.16, 0.16), metal));
    beam.position.set(0, 3.55, -1.4);
    const light = addMesh(gantry, new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.08, 0.18), glow));
    light.position.set(0, 3.38, -1.4);
    const sign = addMesh(
      gantry,
      new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.9), new THREE.MeshBasicMaterial({ map: neon, transparent: true, toneMapped: false })),
    );
    sign.position.set(0, 4.15, -1.38);
    group.add(gantry);

    const safety = addMesh(group, new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.025, 0.18), mat(YELLOW, { emissive: 0xca8a04, emissiveIntensity: 0.35 })));
    safety.position.set(bay.x + bay.forwardX * 4.6, gy + 0.04, bay.z + bay.forwardZ * 4.6);
    safety.rotation.y = yaw;
    const checkPad = addMesh(
      group,
      new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), new THREE.MeshStandardMaterial({ map: checker, roughness: 0.5 })),
    );
    checkPad.rotation.x = -Math.PI / 2;
    checkPad.rotation.z = -yaw;
    checkPad.position.set(bay.x - bay.forwardX * 4.4, gy + 0.035, bay.z - bay.forwardZ * 4.4);

    for (const side of [-1, 1]) {
      const box = addMesh(group, new THREE.Mesh(UNIT_BOX, side < 0 ? cabinet : cabinetAlt));
      box.scale.set(0.7, 1.15, 0.48);
      box.position.set(bay.x + sx * side * 4.35 - bay.forwardX * 2.2, gy + 0.58, bay.z + sz * side * 4.35 - bay.forwardZ * 2.2);
      box.rotation.y = yaw;
    }
  }

  const tireGeo = new THREE.TorusGeometry(0.32, 0.12, 8, 14);
  tireGeo.userData.sharedGpu = true;
  const tireCount = hub.bays.length * 6;
  const tires = new THREE.InstancedMesh(tireGeo, rubber, Math.max(1, tireCount));
  let tireIndex = 0;
  for (const bay of hub.bays) {
    const sx = bay.forwardZ;
    const sz = -bay.forwardX;
    for (const side of [-1, 1]) {
      for (let n = 0; n < 3; n += 1) {
        writeInstance(
          tires,
          tireIndex,
          { x: bay.x + sx * side * 4.3, y: gy + 0.14 + n * 0.24, z: bay.z + sz * side * 4.3 },
          0,
          { x: 1, y: 1, z: 1 },
          Math.PI / 2,
        );
        tireIndex += 1;
      }
    }
  }
  finishInstances(tires);
  group.add(tires);

  const bannerColors = ["#22c55e", "#ef4444", "#f8fafc", "#38bdf8"];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const r = hub.radius - 2.2;
    const pole = addMesh(group, new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 6), metal));
    pole.position.set(hub.center.x + Math.cos(a) * r, gy + 1.8, hub.center.z + Math.sin(a) * r);
    const flag = addMesh(
      group,
      new THREE.Mesh(
        new THREE.PlaneGeometry(1.35, 0.72),
        new THREE.MeshStandardMaterial({ map: stripeTex(bannerColors[i % bannerColors.length]), side: THREE.DoubleSide, roughness: 0.45 }),
      ),
    );
    flag.position.set(pole.position.x + Math.cos(a) * 0.7, gy + 3.15, pole.position.z + Math.sin(a) * 0.7);
    flag.rotation.y = -a + Math.PI * 0.5;
    flag.userData.pitBanner = true;
  }
}

async function loadSpectatorTemplate(id: CharacterId): Promise<THREE.Object3D | null> {
  try {
    const primary = await loadCharacterGltfTemplate(id);
    if (primary) return primary;
  } catch {
    // Keep pit entry going if a spectator model fails to load.
  }
  for (const fallback of SPECTATOR_FALLBACK_IDS) {
    if (fallback === id) continue;
    try {
      const template = await loadCharacterGltfTemplate(fallback);
      if (template) return template;
    } catch {
      // Try the next existing character model.
    }
  }
  return null;
}

function mountSpectators(group: THREE.Group, seats: { x: number; y: number; z: number; yaw: number }[]): { spectators: Spectator[]; ready: Promise<void> } {
  const spectators: Spectator[] = [];
  const pending: Promise<void>[] = [];
  seats.forEach((seat, index) => {
    const root = new THREE.Group();
    root.name = "pitSpectator";
    root.position.set(seat.x, seat.y, seat.z);
    root.rotation.y = seat.yaw;
    group.add(root);
    const sit = index % 2 === 0;
    spectators.push({
      root,
      baseY: seat.y,
      faceYaw: seat.yaw,
      phase: index * 0.47,
      hop: sit ? 0.1 : 0.16,
      sway: sit ? 0.08 : 0.14,
    });
    const id = SPECTATOR_IDS[index];
    pending.push(loadSpectatorTemplate(id).then((template) => {
      if (!template || group.userData.disposed || root.children.length > 0) return;
      const model = cloneSpectatorModel(template, id);
      fitSpectator(model, sit);
      root.add(model);
      markVisual(root);
    }));
  });
  return { spectators, ready: Promise.all(pending).then(() => undefined) };
}

export function buildPitHubDecor(hub: PitHub): PitHubDecor {
  const group = new THREE.Group();
  group.name = "pitHubDecor";
  const { seats } = buildGrandstand(hub, group);
  buildGarageDressing(hub, group);
  const { spectators, ready } = mountSpectators(group, seats);
  const banners: THREE.Object3D[] = [];
  group.traverse((obj) => {
    if (obj.userData.pitBanner) banners.push(obj);
  });
  markVisual(group);
  return {
    group,
    ready,
    dispose() {
      group.userData.disposed = true;
    },
    update(time, cheerBoost) {
      const speed = cheerBoost ? 7.4 : 5.2;
      for (const fan of spectators) {
        const wave = Math.sin(time * speed + fan.phase);
        const bounce = Math.max(0, wave);
        fan.root.position.y = fan.baseY + bounce * fan.hop;
        fan.root.rotation.z = Math.sin(time * speed * 0.72 + fan.phase) * fan.sway;
        fan.root.rotation.y = fan.faceYaw + Math.sin(time * speed * 0.55 + fan.phase) * 0.16;
      }
      for (let i = 0; i < banners.length; i += 1) {
        banners[i].rotation.z = Math.sin(time * 3.2 + i) * 0.12;
      }
    },
  };
}
