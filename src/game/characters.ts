import { isLowPowerGpu, textureAnisotropy } from "./thermal";
import { capStandardMaterial, prepareGpuTexture } from "./gpuMemory";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getCharacter, type CharacterId, type DriveMode } from "../config/constants";
import { applyFlameNoise, applySmokePoints, applyVfxNoise, getSparkTexture, isSharedVfxTexture } from "../utils/vfxNoise";

interface Bag {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  textures: THREE.Texture[];
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface KartVisual {
  id: CharacterId;
  root: THREE.Group;
  tilt: THREE.Group;
  head: THREE.Group;
  leftShoulderOffset: THREE.Vector3;
  rightShoulderOffset: THREE.Vector3;
  scarf: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  wheelFL: THREE.Group;
  wheelFR: THREE.Group;
  spins: THREE.Object3D[];
  sparks: THREE.Points;
  smoke: THREE.Points;
  sparkParts: Particle[];
  smokeParts: Particle[];
  boostLight: THREE.PointLight;
  headLight: THREE.PointLight;
  headBulbs: THREE.Mesh[];
  plates: THREE.Mesh[];
  rings: THREE.MeshStandardMaterial[];
  flames: THREE.Object3D;
  shock: THREE.Mesh;
  halo: THREE.Mesh;
  gliderL: THREE.Mesh;
  gliderR: THREE.Mesh;
  portrait: THREE.Texture | null;
  bag: Bag;
  wheelSpin: number;
  lean: number;
  shockLife: number;
  prevMode: DriveMode;
  unscaledHeightM: number;
  unscaledMinY: number;
  sway: THREE.Object3D[];
  steerWheel: THREE.Object3D | null;
  torso: THREE.Group | null;
  guard: KartGuard;
}

interface KartGuardPart {
  obj: THREE.Object3D;
  sx: number;
  sy: number;
  sz: number;
}

interface KartGuardMaterial {
  mesh: THREE.Mesh;
  material: THREE.Material | THREE.Material[];
}

interface KartGuardSurface {
  material: THREE.Material;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
}

interface KartGuard {
  parts: KartGuardPart[];
  meshes: KartGuardMaterial[];
  surfaces: KartGuardSurface[];
  external: THREE.Object3D | null;
  sweep: number;
}

const imageCache = new Map<CharacterId, Promise<HTMLImageElement | null>>();
const sharedGeos = new Map<string, THREE.BufferGeometry>();
const sharedMats = new Map<string, THREE.Material>();
const sharedMatSet = new Set<THREE.Material>();
const faceTexCache = new Map<CharacterId, THREE.CanvasTexture>();
const portraitCache = new Map<CharacterId, THREE.Texture>();
const numberTexCache = new Map<string, THREE.CanvasTexture>();
const glbCache = new Map<CharacterId, Promise<THREE.Object3D | null>>();
let sharedTread: THREE.CanvasTexture | null = null;
let sharedSpoke: THREE.CanvasTexture | null = null;
let sharedShadowTex: THREE.CanvasTexture | null = null;

export function loadCharacterImage(id: CharacterId): Promise<HTMLImageElement | null> {
  const cached = imageCache.get(id);
  if (cached) return cached;
  const pending = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `${import.meta.env.BASE_URL}assets/characters/${id}.png`;
  });
  imageCache.set(id, pending);
  return pending;
}

export function drawCharacterIcon(id: CharacterId, size: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext("2d");
  if (!g) return canvas;
  const spec = getCharacter(id);
  const palette: Record<CharacterId, { bg: string; face: string; extra: string }> = {
    bear: { bg: "#7ec8f2", face: "#fff6ea", extra: "#ffd24a" },
    hamster: { bg: "#3ec6c3", face: "#f6c56e", extra: "#f15b5b" },
    bull: { bg: "#e8832a", face: "#c68642", extra: "#f3e2c4" },
    tanuki: { bg: "#e6c39a", face: "#f0d7c2", extra: "#5cbf6a" },
  };
  const color = palette[id];
  g.fillStyle = color.bg;
  g.beginPath();
  g.arc(size / 2, size / 2, size * 0.48, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = color.face;
  g.beginPath();
  g.arc(size / 2, size * 0.56, size * 0.28, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#3a2a22";
  g.beginPath();
  g.arc(size * 0.42, size * 0.52, size * 0.045, 0, Math.PI * 2);
  g.arc(size * 0.58, size * 0.52, size * 0.045, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = color.extra;
  g.beginPath();
  g.arc(size / 2, size * 0.18, size * 0.08, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.font = `700 ${Math.floor(size * 0.22)}px Nunito, Arial`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(spec.number, size / 2, size * 0.78);
  return canvas;
}

export function fillPortrait(el: HTMLElement, id: CharacterId): void {
  el.replaceChildren();
  const img = new Image();
  img.alt = getCharacter(id).name;
  img.draggable = false;
  img.src = `${import.meta.env.BASE_URL}assets/characters/${id}.png`;
  img.addEventListener("error", () => {
    el.replaceChildren(drawCharacterIcon(id, 160));
  });
  el.appendChild(img);
}

function bag(): Bag {
  return { geos: [], mats: [], textures: [] };
}

function geo<T extends THREE.BufferGeometry>(store: Bag, geometry: T): T {
  store.geos.push(geometry);
  return geometry;
}

function mat<T extends THREE.Material>(store: Bag, material: T): T {
  store.mats.push(material);
  return material;
}

function sharedMat<T extends THREE.Material>(key: string, make: () => T): T {
  const hit = sharedMats.get(key);
  if (hit) return hit as T;
  const created = make();
  sharedMats.set(key, created);
  sharedMatSet.add(created);
  return created;
}

function sharedGeo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  const hit = sharedGeos.get(key);
  if (hit) return hit as T;
  const created = make();
  created.userData.sharedGpu = true;
  sharedGeos.set(key, created);
  return created;
}

function satin(_store: Bag, color: number, roughness = 0.72, metalness = 0.04): THREE.MeshStandardMaterial {
  return sharedMat(`satin:${color}:${roughness}:${metalness}`, () => new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: 0.52,
    transparent: false,
    opacity: 1,
    depthWrite: true,
  }));
}

function paintKart(store: Bag, color: number): THREE.MeshStandardMaterial {
  return satin(store, color, 0.58, 0.08);
}

function metal(_store: Bag, color: number): THREE.MeshStandardMaterial {
  return sharedMat(`metal:${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.34, metalness: 0.72, envMapIntensity: 0.7 }));
}

function glow(_store: Bag, color: number, emissive: number, intensity: number): THREE.MeshStandardMaterial {
  return sharedMat(`glow:${color}:${emissive}:${intensity}`, () => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, roughness: 0.42, metalness: 0.04 }));
}

function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

function ball(store: Bag, parent: THREE.Object3D, r: number, color: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, segs = 12): THREE.Mesh {
  return addMesh(parent, sharedGeo(`sph:${r}:${segs}`, () => new THREE.SphereGeometry(r, segs, Math.max(6, segs - 2))), satin(store, color), x, y, z, sx, sy, sz);
}

function cyl(store: Bag, parent: THREE.Object3D, rt: number, rb: number, h: number, color: number, x: number, y: number, z: number, segs = 10): THREE.Mesh {
  return addMesh(parent, sharedGeo(`cyl:${rt}:${rb}:${h}:${segs}`, () => new THREE.CylinderGeometry(rt, rb, h, segs)), satin(store, color), x, y, z);
}

function box(store: Bag, parent: THREE.Object3D, w: number, h: number, d: number, color: number, x: number, y: number, z: number): THREE.Mesh {
  return addMesh(parent, sharedGeo(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d)), satin(store, color), x, y, z);
}

function canvasTex(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = textureAnisotropy();
  prepareGpuTexture(texture, "model");
  return texture;
}

function treadMap(): THREE.CanvasTexture {
  if (sharedTread) return sharedTread;
  sharedTread = canvasTex(128, 64, (ctx) => {
    ctx.fillStyle = "#1c1f24";
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = "#3d434c";
    for (let i = 0; i < 10; i += 1) ctx.fillRect(3 + i * 13, 5, 7, 54);
    ctx.fillStyle = "#101216";
    for (let i = 0; i < 10; i += 1) ctx.fillRect(8 + i * 13, 8, 2, 48);
  });
  return sharedTread;
}

function spokeMap(): THREE.CanvasTexture {
  if (sharedSpoke) return sharedSpoke;
  sharedSpoke = canvasTex(128, 128, (ctx) => {
    ctx.fillStyle = "#d7dee6";
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "#7b858f";
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.moveTo(64, 64);
      ctx.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56);
    }
    ctx.stroke();
    ctx.fillStyle = "#f7fbff";
    ctx.beginPath();
    ctx.arc(64, 64, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f0c14a";
    ctx.beginPath();
    ctx.arc(64, 64, 8, 0, Math.PI * 2);
    ctx.fill();
  });
  return sharedSpoke;
}

function drawEye(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, wink: boolean): void {
  if (wink) {
    ctx.strokeStyle = "#3a2a22";
    ctx.lineWidth = 10 * scale;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(x, y + 4, 22 * scale, 0.15, Math.PI - 0.15);
    ctx.stroke();
    return;
  }
  ctx.fillStyle = "#fffdf8";
  ctx.beginPath();
  ctx.ellipse(x, y, 28 * scale, 34 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5a3a28";
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 16 * scale, 20 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1b1410";
  ctx.beginPath();
  ctx.ellipse(x, y + 3, 9 * scale, 12 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x - 7 * scale, y - 8 * scale, 6 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 6 * scale, y + 6 * scale, 3 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function faceTexture(id: CharacterId): THREE.CanvasTexture {
  const cached = faceTexCache.get(id);
  if (cached) return cached;
  const texture = canvasTex(512, 512, (ctx) => {
    ctx.clearRect(0, 0, 512, 512);
    const face = id === "bear" ? "#fff6ea" : id === "hamster" ? "#ffe7b8" : id === "bull" ? "#f0c097" : "#f4e0cc";
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.ellipse(256, 268, 168, 156, 0, 0, Math.PI * 2);
    ctx.fill();
    if (id === "tanuki") {
      ctx.fillStyle = "#4a3428";
      ctx.beginPath();
      ctx.ellipse(176, 214, 62, 48, -0.18, 0, Math.PI * 2);
      ctx.ellipse(336, 214, 62, 48, 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f7efe4";
      ctx.beginPath();
      ctx.ellipse(176, 176, 28, 12, -0.2, 0, Math.PI * 2);
      ctx.ellipse(336, 176, 28, 12, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255, 138, 150, 0.55)";
    ctx.beginPath();
    ctx.ellipse(148, 292, 34, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(364, 292, 34, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    drawEye(ctx, 186, 214, 1.05, false);
    drawEye(ctx, 326, 214, 1.05, false);
    ctx.fillStyle = id === "bull" ? "#e8a090" : id === "bear" ? "#3a2a22" : "#c46b62";
    ctx.beginPath();
    ctx.ellipse(256, 286, id === "bull" ? 28 : 16, id === "bull" ? 20 : 12, 0, 0, Math.PI * 2);
    ctx.fill();
    if (id === "bull") {
      ctx.strokeStyle = "#f0c14a";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(256, 318, 18, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
    ctx.strokeStyle = "#5a3428";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(256, 318, 36, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.fillStyle = "#ff8aa0";
    ctx.beginPath();
    ctx.ellipse(256, 348, 16, 10, 0, 0, Math.PI);
    ctx.fill();
    if (id === "hamster") {
      ctx.strokeStyle = "#d7b07a";
      ctx.lineWidth = 3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(256 + side * 70, 300);
        ctx.lineTo(256 + side * 150, 286);
        ctx.moveTo(256 + side * 70, 312);
        ctx.lineTo(256 + side * 154, 318);
        ctx.stroke();
      }
    }
    if (id === "tanuki") {
      ctx.strokeStyle = "#6a4a38";
      ctx.lineWidth = 3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(256 + side * 48, 292);
        ctx.lineTo(256 + side * 150, 278);
        ctx.moveTo(256 + side * 48, 308);
        ctx.lineTo(256 + side * 152, 322);
        ctx.stroke();
      }
    }
  });
  faceTexCache.set(id, texture);
  return texture;
}

function addFacePlate(store: Bag, head: THREE.Group, id: CharacterId, y: number, z: number, scale: number): void {
  const material = sharedMat(`face:${id}`, () => new THREE.MeshStandardMaterial({
    map: faceTexture(id),
    transparent: true,
    roughness: 0.7,
    metalness: 0.02,
    depthWrite: false,
  }));
  const plate = addMesh(head, sharedGeo("face-plate", () => new THREE.PlaneGeometry(0.52, 0.52)), material, 0, y, z);
  plate.scale.setScalar(scale);
  plate.renderOrder = 2;
  const eyeWhite = satin(store, 0xfffdf8, 0.45, 0.02);
  const pupil = satin(store, 0x2b211c, 0.4, 0.02);
  const shine = glow(store, 0xffffff, 0xffffff, 0.55);
  for (const x of [-0.075, 0.075]) {
    addMesh(head, sharedGeo("eye-white", () => new THREE.SphereGeometry(0.042, 8, 6)), eyeWhite, x, y + 0.035, z + 0.012, 1, 1.15, 0.55);
    addMesh(head, sharedGeo("eye-pupil", () => new THREE.SphereGeometry(0.022, 8, 6)), pupil, x, y + 0.03, z + 0.028, 1, 1.1, 0.5);
    addMesh(head, sharedGeo("eye-catch", () => new THREE.SphereGeometry(0.01, 6, 5)), shine, x - 0.012, y + 0.048, z + 0.038);
  }
}

function contactShadow(_store: Bag, parent: THREE.Object3D): THREE.Mesh {
  if (!sharedShadowTex) {
    sharedShadowTex = canvasTex(128, 128, (ctx) => {
      const gradient = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
      gradient.addColorStop(0, "rgba(42, 28, 18, 0.72)");
      gradient.addColorStop(0.55, "rgba(42, 28, 18, 0.28)");
      gradient.addColorStop(1, "rgba(42, 28, 18, 0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 128);
    });
  }
  const material = sharedMat("shadow", () => new THREE.MeshBasicMaterial({ map: sharedShadowTex, color: 0x3a2418, transparent: true, depthWrite: false }));
  const shadow = addMesh(parent, sharedGeo("shadow", () => new THREE.CircleGeometry(1.15, 20)), material, 0, 0.04, 0);
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = 2;
  shadow.userData.ignoreBounds = true;
  return shadow;
}

function addWheel(store: Bag, parent: THREE.Object3D, x: number, z: number, wide: boolean): { pivot: THREE.Group; spin: THREE.Group; ring: THREE.MeshStandardMaterial } {
  const pivot = new THREE.Group();
  pivot.position.set(x, 0.32, z);
  parent.add(pivot);
  const spin = new THREE.Group();
  pivot.add(spin);
  const width = wide ? 0.3 : 0.22;
  const tireMat = sharedMat("tire", () => new THREE.MeshStandardMaterial({ map: treadMap(), color: 0x22262c, roughness: 0.86, metalness: 0.02 }));
  const tire = addMesh(spin, sharedGeo(`tire:${width}`, () => new THREE.CylinderGeometry(0.32, 0.32, width, 16)), tireMat, 0, 0, 0);
  tire.rotation.z = Math.PI / 2;
  const rimMat = sharedMat("rim", () => new THREE.MeshStandardMaterial({ map: spokeMap(), color: 0xd5dde6, metalness: 0.7, roughness: 0.32, envMapIntensity: 0.7 }));
  const hub = addMesh(spin, sharedGeo(`hub:${width}`, () => new THREE.CylinderGeometry(0.17, 0.17, width + 0.03, 12)), rimMat, 0, 0, 0);
  hub.rotation.z = Math.PI / 2;
  const cap = addMesh(spin, sharedGeo("hubcap", () => new THREE.CylinderGeometry(0.07, 0.07, width + 0.05, 10)), metal(store, 0xf0c14a), 0, 0, 0);
  cap.rotation.z = Math.PI / 2;
  const ringMat = mat(store, new THREE.MeshStandardMaterial({ color: 0x49c07a, emissive: 0x49c07a, emissiveIntensity: 0.45, roughness: 0.4 }));
  const ring = addMesh(spin, sharedGeo("tire-ring", () => new THREE.TorusGeometry(0.32, 0.022, 6, 16)), ringMat, 0, 0, 0);
  ring.rotation.y = Math.PI / 2;
  ring.userData.role = "tire-ring";
  return { pivot, spin, ring: ringMat };
}

interface KartLook {
  paint: number;
  cream: number;
  wing: number;
  accent: number;
  number: string;
  wide?: boolean;
  sleek?: boolean;
}

function addArcadeKart(store: Bag, tilt: THREE.Group, look: KartLook): { fl: THREE.Group; fr: THREE.Group; spins: THREE.Object3D[]; steerWheel: THREE.Group } {
  const body = paintKart(store, look.paint);
  const cream = paintKart(store, look.cream);
  const wingMat = paintKart(store, look.wing);
  const pan = addMesh(tilt, sharedGeo("pan", () => new THREE.BoxGeometry(0.92, 0.16, 1.42)), body, 0, 0.28, 0.02);
  pan.scale.x = look.wide ? 1.12 : look.sleek ? 0.94 : 1;
  addMesh(tilt, sharedGeo("nose", () => new THREE.SphereGeometry(0.34, 12, 8)), body, 0, 0.4, 0.72, look.wide ? 1.35 : 1.15, 0.62, 0.9);
  addMesh(tilt, sharedGeo("bumper", () => new THREE.TorusGeometry(0.34, 0.055, 6, 14, Math.PI)), cream, 0, 0.34, 0.92).rotation.x = Math.PI / 2;
  addMesh(tilt, sharedGeo("hood", () => new THREE.SphereGeometry(0.28, 12, 8)), cream, 0, 0.5, 0.42, 1.15, 0.42, 1.05);
  const emblem = addMesh(tilt, sharedGeo("emblem", () => new THREE.CircleGeometry(0.11, 12)), glow(store, look.accent, look.accent, 0.18), 0, 0.58, 0.62);
  emblem.rotation.x = -0.85;
  for (const x of [-0.34, 0.34]) {
    addMesh(tilt, sharedGeo("pod", () => new THREE.BoxGeometry(0.18, 0.16, 0.72)), body, x * (look.wide ? 1.15 : 1), 0.36, 0.02);
  }
  const seat = addMesh(tilt, sharedGeo("seat", () => new THREE.BoxGeometry(0.42, 0.1, 0.38)), satin(store, 0x2c333c, 0.78, 0.04), 0, 0.5, -0.08);
  seat.rotation.x = 0.08;
  addMesh(tilt, sharedGeo("backrest", () => new THREE.BoxGeometry(0.46, 0.42, 0.1)), satin(store, 0x343c46, 0.76, 0.04), 0, 0.74, -0.3);
  addMesh(tilt, sharedGeo("back-trim", () => new THREE.BoxGeometry(0.5, 0.08, 0.12)), cream, 0, 0.96, -0.3);
  const column = cyl(store, tilt, 0.025, 0.03, 0.28, 0x4a5560, 0, 0.62, 0.22, 8);
  column.rotation.x = 0.7;
  const steerWheel = new THREE.Group();
  steerWheel.position.set(0, 0.74, 0.3);
  steerWheel.rotation.x = -0.7;
  tilt.add(steerWheel);
  addMesh(steerWheel, sharedGeo("wheel-rim", () => new THREE.TorusGeometry(0.13, 0.018, 6, 16)), satin(store, 0x2a3138, 0.55, 0.12), 0, 0, 0);
  addMesh(steerWheel, sharedGeo("wheel-hub", () => new THREE.CylinderGeometry(0.03, 0.03, 0.04, 8)), metal(store, 0xd5dde6), 0, 0, 0).rotation.x = Math.PI / 2;
  const lampMat = glow(store, 0xf7fbff, 0xd7ecff, 0.35);
  for (const x of [-0.24, 0.24]) {
    addMesh(tilt, sharedGeo("lamp", () => new THREE.SphereGeometry(0.08, 10, 8)), lampMat, x, 0.42, 0.9, 1, 1, 0.7);
  }
  const pipeGeo = sharedGeo("pipe", () => {
    const geometry = new THREE.CylinderGeometry(0.055, 0.07, 0.3, 10);
    geometry.rotateX(Math.PI / 2);
    return geometry;
  });
  for (const x of [-0.22, 0.22]) {
    addMesh(tilt, pipeGeo, metal(store, 0xb7c0c8), x, 0.34, -0.92);
    addMesh(tilt, sharedGeo("pipe-tip", () => new THREE.CylinderGeometry(0.062, 0.062, 0.05, 10)), metal(store, 0x8f99a3), x, 0.34, -1.08).rotation.x = Math.PI / 2;
  }
  const wing = addMesh(tilt, sharedGeo("wing", () => new THREE.BoxGeometry(look.wide ? 1.18 : 0.96, 0.07, 0.22)), wingMat, 0, 1.0, -0.78);
  wing.rotation.x = -0.38;
  addMesh(tilt, sharedGeo("wing-post-l", () => new THREE.BoxGeometry(0.05, 0.22, 0.05)), wingMat, -0.28, 0.88, -0.7);
  addMesh(tilt, sharedGeo("wing-post-r", () => new THREE.BoxGeometry(0.05, 0.22, 0.05)), wingMat, 0.28, 0.88, -0.7);
  let numberTex = numberTexCache.get(look.number);
  if (!numberTex) {
    numberTex = canvasTex(128, 64, (ctx) => {
      ctx.fillStyle = "#fff8ee";
      ctx.fillRect(0, 0, 128, 64);
      ctx.fillStyle = "#1b2430";
      ctx.font = "800 42px Nunito, Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(look.number, 64, 34);
    });
    numberTexCache.set(look.number, numberTex);
  }
  const plate = addMesh(tilt, sharedGeo("num-plate", () => new THREE.PlaneGeometry(0.28, 0.16)), sharedMat(`num-plate:${look.number}`, () => new THREE.MeshStandardMaterial({ map: numberTex, roughness: 0.68, metalness: 0.03 })), 0, 0.7, 0.5);
  plate.rotation.x = -0.7;
  const track = look.wide ? 0.62 : 0.52;
  const fl = addWheel(store, tilt, -track, 0.58, !!look.wide);
  const fr = addWheel(store, tilt, track, 0.58, !!look.wide);
  const rl = addWheel(store, tilt, -track, -0.58, !!look.wide);
  const rr = addWheel(store, tilt, track, -0.58, !!look.wide);
  const flames = new THREE.Group();
  flames.userData.role = "flames";
  const flameMat = mat(store, applyFlameNoise(
    new THREE.MeshStandardMaterial({ color: 0xfff6d0, emissive: 0xfff1a8, emissiveIntensity: 3.2, roughness: 0.3, transparent: true, opacity: 0.92, depthWrite: false }),
    { axis: "z", tailSign: -1, halfLength: 0.12 },
  ));
  for (const x of [-0.22, 0.22]) {
    const flame = addMesh(flames, sharedGeo("flame", () => new THREE.SphereGeometry(0.12, 8, 6)), flameMat, x, 0.34, -1.12, 1, 1, 2.4);
    flame.userData.ignoreBounds = true;
  }
  flames.visible = false;
  tilt.add(flames);
  return { fl: fl.pivot, fr: fr.pivot, spins: [fl.spin, fr.spin, rl.spin, rr.spin], steerWheel };
}

function addSprout(store: Bag, parent: THREE.Object3D, y: number): THREE.Group {
  const sprout = new THREE.Group();
  sprout.position.set(0, y, 0);
  parent.add(sprout);
  cyl(store, sprout, 0.022, 0.028, 0.16, 0x3f9d45, 0, 0.08, 0, 6);
  const leafL = ball(store, sprout, 0.08, 0x67c85a, -0.07, 0.16, 0.02, 1.35, 0.42, 0.8, 8);
  leafL.rotation.z = 0.65;
  const leafR = ball(store, sprout, 0.08, 0x7ed56a, 0.07, 0.15, 0.01, 1.25, 0.4, 0.75, 8);
  leafR.rotation.z = -0.55;
  return sprout;
}

function addScarfTails(store: Bag, scarf: THREE.Group, color: number, stripe: number): void {
  box(store, scarf, 0.38, 0.1, 0.12, color, 0, 0.02, 0.02);
  box(store, scarf, 0.1, 0.3, 0.08, color, -0.16, -0.16, -0.08);
  box(store, scarf, 0.1, 0.26, 0.08, color, 0.16, -0.14, -0.1);
  box(store, scarf, 0.1, 0.06, 0.085, stripe, -0.16, -0.08, -0.08);
  box(store, scarf, 0.1, 0.05, 0.085, stripe, 0.16, -0.06, -0.1);
}

function pointCloud(store: Bag, parent: THREE.Object3D, count: number, color: number, size: number, opacity: number): { points: THREE.Points; parts: Particle[] } {
  const positions = new Float32Array(count * 3);
  const geometry = geo(store, new THREE.BufferGeometry());
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = mat(store, new THREE.PointsMaterial({
    color,
    map: getSparkTexture(),
    size,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  const points = new THREE.Points(geometry, material);
  points.visible = false;
  points.frustumCulled = false;
  points.castShadow = false;
  parent.add(points);
  const parts: Particle[] = [];
  for (let i = 0; i < count; i += 1) parts.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 });
  return { points, parts };
}

function raiseArm(store: Bag, parent: THREE.Group, side: number, fur: number, paw: number, bull = false): THREE.Group {
  const arm = new THREE.Group();
  if (bull) {
    arm.position.set(side * 0.54, 0.92, 0.04);
    ball(store, arm, 0.12, fur, 0, 0, 0, 1.08, 0.95, 1, 10);
    cyl(store, arm, 0.09, 0.1, 0.4, fur, 0, -0.22, 0.01, 8);
    cyl(store, arm, 0.08, 0.09, 0.26, fur, 0, -0.52, 0.04, 8);
    ball(store, arm, 0.13, paw, 0, -0.7, 0.06, 1.08, 0.92, 1.12, 10);
    arm.rotation.z = side * 0.42;
    arm.rotation.x = 0.18;
  } else {
    arm.position.set(side * 0.42, 0.78, 0.08);
    ball(store, arm, 0.08, fur, 0, 0, 0, 1, 1, 1, 8);
    cyl(store, arm, 0.055, 0.06, 0.28, fur, 0, -0.16, 0.02, 8);
    ball(store, arm, 0.07, paw, 0, -0.32, 0.08, 1.05, 0.9, 1.1, 8);
    arm.rotation.x = 0.55;
    arm.rotation.z = side * 0.18;
  }
  parent.add(arm);
  return arm;
}

const kartBoundBox = new THREE.Box3();
const kartBoundSize = new THREE.Vector3();

function measureNeutralKart(visual: KartVisual, box: THREE.Box3): void {
  const { root, tilt } = visual;
  const prevScale = root.scale.clone();
  const prevRot = root.quaternion.clone();
  const prevPos = root.position.clone();
  const tiltScale = tilt.scale.clone();
  const tiltRot = tilt.quaternion.clone();
  const tiltPos = tilt.position.clone();
  const parent = root.parent;
  root.parent = null;
  root.scale.set(1, 1, 1);
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  tilt.scale.set(1, 1, 1);
  tilt.rotation.set(0, 0, 0);
  tilt.position.set(0, 0, 0);
  root.updateMatrixWorld(true);
  box.makeEmpty();
  const skip = new Set<THREE.Object3D>([visual.shock, visual.halo, visual.gliderL, visual.gliderR, visual.flames]);
  const visit = (obj: THREE.Object3D): void => {
    if (!obj.visible || obj.userData.ignoreBounds || obj.userData.kartAttachment || skip.has(obj)) return;
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) box.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
    }
    for (const child of obj.children) visit(child);
  };
  for (const child of root.children) visit(child);
  root.scale.copy(prevScale);
  root.quaternion.copy(prevRot);
  root.position.copy(prevPos);
  tilt.scale.copy(tiltScale);
  tilt.quaternion.copy(tiltRot);
  tilt.position.copy(tiltPos);
  root.parent = parent;
  root.updateMatrixWorld(true);
}

export function measureKartBounds(visual: KartVisual): void {
  measureNeutralKart(visual, kartBoundBox);
  if (kartBoundBox.isEmpty()) {
    visual.unscaledMinY = 0;
    visual.unscaledHeightM = 1.53;
    return;
  }
  kartBoundBox.getSize(kartBoundSize);
  visual.unscaledMinY = Number.isFinite(kartBoundBox.min.y) ? kartBoundBox.min.y : 0;
  visual.unscaledHeightM = Number.isFinite(kartBoundSize.y) ? Math.max(0.4, kartBoundSize.y) : 1.53;
}

export function squashScaleY(visual: KartVisual, targetHeightM: number): number {
  const height = Math.max(0.4, visual.unscaledHeightM);
  return Math.max(0.12, Math.min(1, targetHeightM / height));
}

export function squashGroundLift(visual: KartVisual, scaleY: number): number {
  return visual.unscaledMinY * (1 - scaleY);
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

export function bullCeremonyRaise(age: number, duration = 0.85): number {
  if (age <= 0 || age >= duration) return 0;
  if (age < 0.15) return easeOutBack(age / 0.15);
  if (age < 0.6) return 1;
  const u = (age - 0.6) / 0.25;
  return 1 - u * u * (3 - 2 * u);
}

function finishRig(
  store: Bag,
  id: CharacterId,
  root: THREE.Group,
  tilt: THREE.Group,
  head: THREE.Group,
  scarf: THREE.Group,
  wheelFL: THREE.Group,
  wheelFR: THREE.Group,
  spins: THREE.Object3D[],
  steerWheel: THREE.Object3D | null,
  sway: THREE.Object3D[],
  torso: THREE.Group | null,
  armFur: number,
  armPaw: number,
): KartVisual {
  const liteFx = isLowPowerGpu();
  const sparks = pointCloud(store, tilt, liteFx ? 18 : 36, 0xffe7a0, 0.42, 0.95);
  const smoke = pointCloud(store, tilt, liteFx ? 14 : 28, 0xd5dde6, 0.85, 0.7);
  (smoke.points.material as THREE.PointsMaterial).blending = THREE.NormalBlending;
  applySmokePoints(smoke.points, smoke.parts.length);
  const boostLight = new THREE.PointLight(0xffd27a, 0, 5, 2);
  boostLight.position.set(0, 0.45, -0.8);
  boostLight.visible = false;
  tilt.add(boostLight);
  const headLight = new THREE.PointLight(0xd7ecff, 0, 16, 2);
  headLight.position.set(0, 0.55, 1.15);
  headLight.visible = false;
  tilt.add(headLight);
  const bulbMat = glow(store, 0xf4fbff, 0xf7fbff, 3.2);
  const bulbGeo = sharedGeo("head-bulb", () => new THREE.SphereGeometry(0.07, 8, 6));
  const headBulbs = [-0.28, 0.28].map((x) => addMesh(tilt, bulbGeo, bulbMat, x, 0.42, 1.05));
  root.rotation.order = "YXZ";
  const plateMat = satin(store, 0xffffff, 0.62, 0.02);
  const plate = addMesh(tilt, sharedGeo("portrait-plate", () => new THREE.PlaneGeometry(0.5, 0.5)), plateMat, 0, 0.4, -1.05);
  plate.rotation.y = Math.PI;
  plate.rotation.x = -0.42;
  root.scale.setScalar(getCharacter(id).scale);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  });
  const rings: THREE.MeshStandardMaterial[] = [];
  let flames: THREE.Object3D = new THREE.Group();
  tilt.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.userData.role === "tire-ring") rings.push(mesh.material as THREE.MeshStandardMaterial);
    if (mesh.userData.role === "flames") flames = mesh;
  });
  const shock = addMesh(tilt, sharedGeo("shock", () => new THREE.TorusGeometry(0.45, 0.05, 6, 18)), mat(store, applyVfxNoise(new THREE.MeshBasicMaterial({ color: 0xfff4c8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), "swirl")), 0, 0.08, 0);
  shock.rotation.x = Math.PI / 2;
  shock.visible = false;
  const halo = addMesh(tilt, sharedGeo("halo", () => new THREE.TorusGeometry(0.55, 0.035, 6, 16)), mat(store, applyVfxNoise(new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), "swirl")), 0, 1.35, 0);
  halo.visible = false;
  const gliderMat = satin(store, 0xf4fbff, 0.4, 0.04);
  const gliderGeo = sharedGeo("glider", () => new THREE.PlaneGeometry(1.7, 0.72));
  const gliderL = addMesh(tilt, gliderGeo, gliderMat, -1.15, 0.92, -0.05);
  const gliderR = addMesh(tilt, gliderGeo, gliderMat, 1.15, 0.92, -0.05);
  gliderL.rotation.z = 0.18;
  gliderR.rotation.z = -0.18;
  gliderL.visible = false;
  gliderR.visible = false;
  const bull = id === "bull";
  const armParent = bull ? root : tilt;
  const armL = raiseArm(store, armParent, -1, armFur, armPaw, bull);
  const armR = raiseArm(store, armParent, 1, armFur, armPaw, bull);
  const shoulder = driverShoulderOffsets(id, head.position.y);
  const visual: KartVisual = {
    id,
    root,
    tilt,
    head,
    leftShoulderOffset: shoulder.left,
    rightShoulderOffset: shoulder.right,
    scarf,
    armL,
    armR,
    wheelFL,
    wheelFR,
    spins,
    sparks: sparks.points,
    smoke: smoke.points,
    sparkParts: sparks.parts,
    smokeParts: smoke.parts,
    boostLight,
    headLight,
    headBulbs,
    plates: [plate],
    rings,
    flames,
    shock,
    halo,
    gliderL,
    gliderR,
    portrait: null,
    bag: store,
    wheelSpin: 0,
    lean: 0,
    shockLife: 0,
    prevMode: "NORMAL",
    unscaledHeightM: 1.53,
    unscaledMinY: 0,
    sway,
    steerWheel,
    torso,
    guard: { parts: [], meshes: [], surfaces: [], external: null, sweep: 0 },
  };
  applyPortrait(visual, null);
  measureKartBounds(visual);
  captureKartGuard(visual);
  return visual;
}

function captureKartGuard(visual: KartVisual): void {
  const guard = visual.guard;
  guard.parts.length = 0;
  guard.meshes.length = 0;
  guard.surfaces.length = 0;
  const fx = new Set<THREE.Object3D>([
    visual.sparks, visual.smoke, visual.boostLight, visual.headLight,
    visual.shock, visual.halo, visual.gliderL, visual.gliderR, visual.flames,
  ]);
  const seen = new Set<THREE.Material>();
  visual.root.frustumCulled = false;
  visual.root.traverse((obj) => {
    obj.frustumCulled = isLowPowerGpu() && obj !== visual.root;
  });
  const visit = (obj: THREE.Object3D): void => {
    if (!obj.visible || fx.has(obj) || obj.userData.kartAttachment) return;
    if (obj === visual.tilt) guard.parts.push({ obj, sx: 1, sy: 1, sz: 1 });
    else guard.parts.push({ obj, sx: obj.scale.x, sy: obj.scale.y, sz: obj.scale.z });
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.material) {
      guard.meshes.push({ mesh, material: mesh.material });
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of list) {
        if (seen.has(material)) continue;
        seen.add(material);
        guard.surfaces.push({ material, opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite });
      }
    }
    for (const child of obj.children) visit(child);
  };
  for (const child of visual.root.children) visit(child);
}

function finiteVec(v: { x: number; y: number; z: number }): boolean {
  return Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
}

/** Restores the kart body parts, materials, and scales captured when the rig was built. */
export function restoreKartVisual(visual: KartVisual, hideWheels = false): void {
  const guard = visual.guard;
  visual.tilt.visible = true;
  if (guard.external) guard.external.visible = true;
  for (let i = 0; i < guard.parts.length; i += 1) {
    const part = guard.parts[i];
    const obj = part.obj;
    obj.visible = !(hideWheels && visual.spins.includes(obj));
    const s = obj.scale;
    if (!finiteVec(s) || s.x <= 0 || s.y <= 0 || s.z <= 0) s.set(part.sx, part.sy, part.sz);
    if (!finiteVec(obj.position)) obj.position.set(0, 0, 0);
    if (!finiteVec(obj.rotation)) obj.rotation.set(0, 0, 0);
  }
  for (let i = 0; i < guard.meshes.length; i += 1) {
    const entry = guard.meshes[i];
    if (entry.mesh.material !== entry.material) entry.mesh.material = entry.material;
    entry.mesh.frustumCulled = false;
  }
  for (let i = 0; i < guard.surfaces.length; i += 1) {
    const surface = guard.surfaces[i];
    const material = surface.material;
    if (material.opacity !== surface.opacity) material.opacity = surface.opacity;
    if (material.transparent !== surface.transparent) {
      material.transparent = surface.transparent;
      material.needsUpdate = true;
    }
    if (material.depthWrite !== surface.depthWrite) material.depthWrite = surface.depthWrite;
    if (!material.visible) material.visible = true;
  }
}

export function driverShoulderOffsets(id: CharacterId, headY: number): { left: THREE.Vector3; right: THREE.Vector3 } {
  const wide = id === "bull" ? 0.4 : id === "hamster" ? 0.28 : id === "tanuki" ? 0.34 : 0.33;
  const y = Math.max(0.78, headY - 0.2);
  return {
    left: new THREE.Vector3(-wide, y, 0.02),
    right: new THREE.Vector3(wide, y, 0.02),
  };
}

function emptyRig(): { store: Bag; root: THREE.Group; tilt: THREE.Group; head: THREE.Group; scarf: THREE.Group; torso: THREE.Group } {
  const store = bag();
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  contactShadow(store, root);
  root.add(tilt);
  const torso = new THREE.Group();
  const head = new THREE.Group();
  const scarf = new THREE.Group();
  tilt.add(torso);
  torso.add(head);
  tilt.add(scarf);
  return { store, root, tilt, head, scarf, torso };
}

function buildBear(store: Bag, tilt: THREE.Group, head: THREE.Group, scarf: THREE.Group, torso: THREE.Group): { wheels: ReturnType<typeof addArcadeKart>; sway: THREE.Object3D[] } {
  const wheels = addArcadeKart(store, tilt, { paint: 0x5eb7ef, cream: 0xfff3d8, wing: 0x4ea2db, accent: 0xffd24a, number: "01" });
  addMesh(tilt, sharedGeo("sprout-fin", () => new THREE.ConeGeometry(0.08, 0.16, 6)), satin(store, 0x67c85a), 0, 1.12, -0.78);
  torso.position.set(0, 0.62, -0.04);
  ball(store, torso, 0.2, 0x5eb7ef, 0, 0.12, 0.02, 1.15, 1.05, 0.95, 12);
  ball(store, torso, 0.16, 0xfff6ea, 0, 0.08, 0.1, 1.05, 0.9, 0.7, 10);
  head.position.set(0, 0.42, 0.02);
  ball(store, head, 0.36, 0x79c7f2, 0, 0.02, -0.02, 1.08, 1.0, 1.02, 14);
  ball(store, head, 0.26, 0xfff6ea, 0, -0.02, 0.16, 1.05, 0.95, 0.72, 12);
  ball(store, head, 0.13, 0xfff6ea, 0, -0.08, 0.28, 1.15, 0.85, 0.9, 10);
  const earL = ball(store, head, 0.12, 0x79c7f2, -0.26, 0.26, -0.02, 1, 1, 0.7, 10);
  const earR = ball(store, head, 0.12, 0x79c7f2, 0.26, 0.26, -0.02, 1, 1, 0.7, 10);
  ball(store, head, 0.06, 0xffc2d0, -0.26, 0.25, 0.04, 1, 1, 0.45, 8);
  ball(store, head, 0.06, 0xffc2d0, 0.26, 0.25, 0.04, 1, 1, 0.45, 8);
  addFacePlate(store, head, "bear", -0.01, 0.34, 0.92);
  const sprout = addSprout(store, head, 0.38);
  const star = addMesh(head, sharedGeo("star", () => new THREE.OctahedronGeometry(0.055, 0)), glow(store, 0xffd24a, 0xffd24a, 0.25), 0.24, 0.18, 0.12);
  const tail = ball(store, torso, 0.09, 0x79c7f2, 0, 0.02, -0.22, 1, 0.9, 1, 8);
  scarf.position.set(0, 0.78, -0.02);
  addScarfTails(store, scarf, 0xffd56a, 0xfff7df);
  return { wheels, sway: [earL, earR, sprout, tail, star] };
}

function buildHamster(store: Bag, tilt: THREE.Group, head: THREE.Group, scarf: THREE.Group, torso: THREE.Group): { wheels: ReturnType<typeof addArcadeKart>; sway: THREE.Object3D[] } {
  const wheels = addArcadeKart(store, tilt, { paint: 0x2eb8c9, cream: 0xf2c14d, wing: 0xf2c14d, accent: 0xc68642, number: "02", sleek: true });
  addMesh(tilt, sharedGeo("acorn-wing", () => new THREE.SphereGeometry(0.08, 8, 6)), satin(store, 0xc68642), 0, 1.1, -0.78, 1.1, 0.7, 0.8);
  torso.position.set(0, 0.6, -0.02);
  ball(store, torso, 0.2, 0xf6c56e, 0, 0.1, 0.02, 1.2, 1.05, 1, 12);
  ball(store, torso, 0.14, 0xffe7b8, 0, 0.06, 0.12, 1.1, 0.9, 0.7, 10);
  head.position.set(0, 0.4, 0.02);
  ball(store, head, 0.32, 0xf6c56e, 0, 0, 0, 1.12, 1.0, 1.02, 14);
  ball(store, head, 0.16, 0xffe1b0, -0.2, -0.06, 0.12, 1.15, 1.05, 0.9, 10);
  ball(store, head, 0.16, 0xffe1b0, 0.2, -0.06, 0.12, 1.15, 1.05, 0.9, 10);
  ball(store, head, 0.12, 0xffe7b8, 0, -0.08, 0.24, 1.1, 0.85, 0.85, 10);
  const earL = ball(store, head, 0.09, 0xe0a84a, -0.2, 0.22, -0.02, 0.75, 1.05, 0.5, 8);
  const earR = ball(store, head, 0.09, 0xe0a84a, 0.2, 0.22, -0.02, 0.75, 1.05, 0.5, 8);
  ball(store, head, 0.045, 0xffc2b0, -0.2, 0.21, 0.02, 0.7, 1, 0.4, 8);
  ball(store, head, 0.045, 0xffc2b0, 0.2, 0.21, 0.02, 0.7, 1, 0.4, 8);
  const beanie = ball(store, head, 0.28, 0x3ec6c3, 0, 0.16, -0.02, 1.12, 0.7, 1.05, 12);
  for (let i = 0; i < 5; i += 1) {
    const ridge = addMesh(head, sharedGeo("beanie-ridge", () => new THREE.TorusGeometry(0.2, 0.012, 5, 12, Math.PI)), satin(store, 0x2aa8a6, 0.7, 0.03), 0, 0.2, -0.02);
    ridge.rotation.x = Math.PI / 2;
    ridge.rotation.z = (i / 5) * Math.PI;
    ridge.scale.setScalar(0.85 + i * 0.04);
  }
  const stem = cyl(store, head, 0.02, 0.025, 0.08, 0x8d5a32, 0, 0.4, -0.02, 6);
  addSprout(store, head, 0.42);
  addFacePlate(store, head, "hamster", -0.02, 0.32, 0.9);
  const tail = ball(store, torso, 0.07, 0xf0c090, 0, 0.0, -0.22, 1, 0.9, 1, 8);
  scarf.position.set(0, 0.76, -0.02);
  addScarfTails(store, scarf, 0xf15b5b, 0xffd0c8);
  return { wheels, sway: [earL, earR, beanie, stem, tail] };
}

function buildBull(store: Bag, tilt: THREE.Group, head: THREE.Group, scarf: THREE.Group, torso: THREE.Group): { wheels: ReturnType<typeof addArcadeKart>; sway: THREE.Object3D[] } {
  const wheels = addArcadeKart(store, tilt, { paint: 0xe8832a, cream: 0xf3e2c4, wing: 0xc4451d, accent: 0xf3e2c4, number: "03", wide: true });
  addMesh(tilt, sharedGeo("flame-fin", () => new THREE.ConeGeometry(0.1, 0.2, 5)), satin(store, 0xff6a2a), -0.22, 1.12, -0.78).rotation.z = 0.4;
  addMesh(tilt, sharedGeo("flame-fin", () => new THREE.ConeGeometry(0.1, 0.2, 5)), satin(store, 0xff6a2a), 0.22, 1.12, -0.78).rotation.z = -0.4;
  torso.position.set(0, 0.64, -0.02);
  ball(store, torso, 0.24, 0xc68642, 0, 0.12, 0.02, 1.2, 1.05, 1, 12);
  box(store, torso, 0.42, 0.22, 0.22, 0xd7a15e, 0, 0.1, 0.08);
  ball(store, torso, 0.16, 0xf3e2c4, 0, 0.22, 0.04, 1.3, 0.55, 0.8, 10);
  head.position.set(0, 0.44, 0.04);
  ball(store, head, 0.32, 0xc68642, 0, 0, 0, 1.08, 0.98, 0.98, 14);
  ball(store, head, 0.18, 0xa86b34, 0, 0.16, -0.04, 1.15, 0.7, 0.9, 10);
  const mane = ball(store, head, 0.16, 0x8d4a28, 0, 0.2, -0.12, 1.2, 0.7, 0.8, 10);
  const hornL = addMesh(head, sharedGeo("horn", () => new THREE.ConeGeometry(0.055, 0.34, 8)), satin(store, 0xf3e2c4, 0.55, 0.08), -0.18, 0.34, 0.02);
  const hornR = addMesh(head, sharedGeo("horn", () => new THREE.ConeGeometry(0.055, 0.34, 8)), satin(store, 0xf3e2c4, 0.55, 0.08), 0.18, 0.34, 0.02);
  hornL.rotation.z = 0.55;
  hornR.rotation.z = -0.55;
  hornL.rotation.x = -0.2;
  hornR.rotation.x = -0.2;
  const earL = ball(store, head, 0.1, 0xc68642, -0.28, 0.1, -0.02, 0.7, 1.15, 0.45, 8);
  const earR = ball(store, head, 0.1, 0xc68642, 0.28, 0.1, -0.02, 0.7, 1.15, 0.45, 8);
  ball(store, head, 0.14, 0xf2b199, 0, -0.06, 0.24, 1.15, 0.85, 0.85, 10);
  addMesh(head, sharedGeo("nose-ring", () => new THREE.TorusGeometry(0.045, 0.01, 6, 12)), metal(store, 0xf0c14a), 0, -0.12, 0.32);
  addFacePlate(store, head, "bull", -0.01, 0.32, 0.95);
  const tail = new THREE.Group();
  tail.position.set(0, 0.7, -0.55);
  tilt.add(tail);
  cyl(store, tail, 0.025, 0.03, 0.28, 0xc68642, 0, 0, -0.12, 6).rotation.x = 1.1;
  ball(store, tail, 0.06, 0xd94b4b, 0, -0.04, -0.28, 1, 0.8, 1.1, 8);
  scarf.position.set(0, 0.82, -0.02);
  addScarfTails(store, scarf, 0xd94b4b, 0xffe1a8);
  return { wheels, sway: [earL, earR, mane, tail] };
}

function buildTanuki(store: Bag, tilt: THREE.Group, head: THREE.Group, scarf: THREE.Group, torso: THREE.Group): { wheels: ReturnType<typeof addArcadeKart>; sway: THREE.Object3D[] } {
  const wheels = addArcadeKart(store, tilt, { paint: 0xc4894f, cream: 0xf0d7c2, wing: 0x5cbf6a, accent: 0x5cbf6a, number: "04" });
  addMesh(tilt, sharedGeo("leaf-fin", () => new THREE.SphereGeometry(0.09, 8, 6)), satin(store, 0x5cbf6a), 0, 1.1, -0.78, 1.4, 0.35, 0.8);
  torso.position.set(0, 0.6, -0.02);
  ball(store, torso, 0.2, 0xe6c39a, 0, 0.1, 0.02, 1.15, 1.02, 0.98, 12);
  ball(store, torso, 0.14, 0xf4e0cc, 0, 0.06, 0.12, 1.05, 0.88, 0.7, 10);
  head.position.set(0, 0.42, 0.02);
  ball(store, head, 0.33, 0xc9a27a, 0, 0.02, -0.02, 1.06, 0.98, 1, 14);
  ball(store, head, 0.24, 0xf0d7c2, 0, -0.02, 0.16, 1.05, 0.95, 0.7, 12);
  ball(store, head, 0.12, 0xf4e0cc, 0, -0.08, 0.26, 1.1, 0.85, 0.85, 10);
  const earL = addMesh(head, sharedGeo("tanuki-ear", () => new THREE.ConeGeometry(0.09, 0.18, 7)), satin(store, 0xc9a27a), -0.2, 0.3, -0.02);
  const earR = addMesh(head, sharedGeo("tanuki-ear", () => new THREE.ConeGeometry(0.09, 0.18, 7)), satin(store, 0xc9a27a), 0.2, 0.3, -0.02);
  addMesh(head, sharedGeo("tanuki-ear-in", () => new THREE.ConeGeometry(0.045, 0.1, 6)), satin(store, 0xf0d7c2), -0.2, 0.28, 0.02);
  addMesh(head, sharedGeo("tanuki-ear-in", () => new THREE.ConeGeometry(0.045, 0.1, 6)), satin(store, 0xf0d7c2), 0.2, 0.28, 0.02);
  ball(store, head, 0.09, 0x4a3428, -0.1, 0.04, 0.24, 1.05, 0.72, 0.42, 8);
  ball(store, head, 0.09, 0x4a3428, 0.1, 0.04, 0.24, 1.05, 0.72, 0.42, 8);
  addFacePlate(store, head, "tanuki", -0.01, 0.33, 0.95);
  const star = addMesh(head, sharedGeo("star", () => new THREE.OctahedronGeometry(0.05, 0)), glow(store, 0xffd24a, 0xffd24a, 0.25), 0.22, 0.18, 0.1);
  const clover = new THREE.Group();
  clover.position.set(0, 0.02, 0.2);
  scarf.add(clover);
  for (let i = 0; i < 4; i += 1) {
    const leaf = ball(store, clover, 0.035, 0x5cbf6a, Math.cos((i / 4) * Math.PI * 2) * 0.04, Math.sin((i / 4) * Math.PI * 2) * 0.04, 0, 1, 1, 0.45, 8);
    leaf.rotation.z = (i / 4) * Math.PI * 2;
  }
  const tail = new THREE.Group();
  tail.position.set(0, 0.62, -0.58);
  tilt.add(tail);
  ball(store, tail, 0.12, 0x8d6a52, 0, 0.04, -0.08, 0.9, 0.85, 1.15, 10);
  ball(store, tail, 0.11, 0xf0d7c2, 0, 0.02, -0.24, 0.9, 0.8, 1.05, 10);
  ball(store, tail, 0.1, 0x6b4a32, 0, 0.0, -0.38, 0.85, 0.75, 1, 10);
  ball(store, tail, 0.08, 0xf0d7c2, 0, -0.02, -0.5, 0.8, 0.7, 0.9, 8);
  scarf.position.set(0, 0.76, -0.02);
  addScarfTails(store, scarf, 0x7eb6e8, 0xfff4ea);
  return { wheels, sway: [earL, earR, tail, star, clover] };
}

const kartVisualPool = new Map<CharacterId, KartVisual[]>();

export function acquireKartVisual(id: CharacterId): KartVisual {
  const pooled = kartVisualPool.get(id)?.pop();
  if (pooled) {
    pooled.root.visible = true;
    restoreKartVisual(pooled);
    return pooled;
  }
  return createCharacterKart(id);
}

export function releaseKartVisual(visual: KartVisual): void {
  visual.root.removeFromParent();
  visual.root.visible = false;
  const list = kartVisualPool.get(visual.id) ?? [];
  list.push(visual);
  kartVisualPool.set(visual.id, list);
}

export function preloadCharacterGltfs(): Promise<void> {
  const ids: CharacterId[] = ["bear", "hamster", "tanuki", "bull"];
  return Promise.all(ids.map((id) => prepareCharacterGltf(id))).then(() => undefined);
}

export function prewarmKartVisualPool(): void {
  const ids: CharacterId[] = ["bear", "hamster", "tanuki", "bull"];
  for (const id of ids) {
    if ((kartVisualPool.get(id)?.length ?? 0) > 0) continue;
    releaseKartVisual(createCharacterKart(id));
  }
}

export function createCharacterKart(id: CharacterId): KartVisual {
  const rig = emptyRig();
  const built =
    id === "bear"
      ? buildBear(rig.store, rig.tilt, rig.head, rig.scarf, rig.torso)
      : id === "hamster"
        ? buildHamster(rig.store, rig.tilt, rig.head, rig.scarf, rig.torso)
        : id === "bull"
          ? buildBull(rig.store, rig.tilt, rig.head, rig.scarf, rig.torso)
          : buildTanuki(rig.store, rig.tilt, rig.head, rig.scarf, rig.torso);
  const fur = id === "bull" ? 0xc68642 : id === "hamster" ? 0xf6c56e : id === "tanuki" ? 0xe6c39a : 0xfff6ea;
  const paw = id === "bull" ? 0xf0c097 : id === "hamster" ? 0xffe1b0 : 0xfff6ea;
  const visual = finishRig(
    rig.store,
    id,
    rig.root,
    rig.tilt,
    rig.head,
    rig.scarf,
    built.wheels.fl,
    built.wheels.fr,
    built.wheels.spins,
    built.wheels.steerWheel,
    built.sway,
    rig.torso,
    fur,
    paw,
  );
  mountExternalModel(visual);
  return visual;
}

const CHARACTER_GLB_PATHS: Partial<Record<CharacterId, string>> = {
  bear: "assets/models/characters/sprout_bear.glb",
  hamster: "assets/models/characters/sprout_hamster.glb",
  tanuki: "assets/models/characters/sprout_tanuki.glb",
  bull: "assets/models/characters/sprout_bull.glb",
};
const kartFitBox = new THREE.Box3();
const kartFitSize = new THREE.Vector3();
const kartFitCenter = new THREE.Vector3();
const kartFitPoint = new THREE.Vector3();

export function loadCharacterGltfTemplate(id: CharacterId): Promise<THREE.Object3D | null> {
  return prepareCharacterGltf(id);
}

function prepareCharacterGltf(id: CharacterId): Promise<THREE.Object3D | null> {
  const path = CHARACTER_GLB_PATHS[id];
  if (!path) return Promise.resolve(null);
  const cached = glbCache.get(id);
  if (cached) return cached;
  const pending = new Promise<THREE.Object3D | null>((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      `${import.meta.env.BASE_URL}${path}`,
      (gltf) => {
        const model = gltf.scene;
        model.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = false;
          mesh.receiveShadow = false;
          mesh.geometry.userData.sharedGpu = true;
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const material of materials) {
            material.userData.sharedGpu = true;
            const std = material as THREE.MeshStandardMaterial;
            if (std.map) {
              std.map.colorSpace = THREE.SRGBColorSpace;
              std.map.anisotropy = textureAnisotropy();
              std.map.needsUpdate = true;
            }
            if (std.emissiveMap) {
              std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
              std.emissiveMap.needsUpdate = true;
            }
            std.envMapIntensity = 1.15;
            capStandardMaterial(material);
            std.needsUpdate = true;
          }
        });
        mergeSiblingKartMeshes(model);
        resolve(model);
      },
      undefined,
      () => resolve(null),
    );
  });
  glbCache.set(id, pending);
  return pending;
}

function measureKartFootprint(visual: KartVisual): { length: number; width: number; minY: number } {
  measureNeutralKart(visual, kartFitBox);
  if (kartFitBox.isEmpty()) return { length: 2.24, width: 1.84, minY: 0 };
  kartFitBox.getSize(kartFitSize);
  if (!finiteVec(kartFitSize) || !Number.isFinite(kartFitBox.min.y)) return { length: 2.24, width: 1.84, minY: 0 };
  return {
    length: Math.max(0.8, kartFitSize.z),
    width: Math.max(0.8, kartFitSize.x),
    minY: kartFitBox.min.y,
  };
}

function kartNoseOnPositiveZ(model: THREE.Object3D): boolean {
  model.updateMatrixWorld(true);
  kartFitBox.setFromObject(model);
  const zCut = Math.max(0.2, kartFitBox.max.z * 0.72);
  const zBack = Math.min(-0.2, kartFitBox.min.z * 0.72);
  let plusY = 0;
  let plusN = 0;
  let minusY = 0;
  let minusN = 0;
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const pos = mesh.geometry.getAttribute("position");
    if (!pos) return;
    for (let i = 0; i < pos.count; i += 6) {
      kartFitPoint.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (kartFitPoint.z >= zCut) {
        plusY += kartFitPoint.y;
        plusN += 1;
      } else if (kartFitPoint.z <= zBack) {
        minusY += kartFitPoint.y;
        minusN += 1;
      }
    }
  });
  if (plusN === 0 || minusN === 0) return true;
  return plusY / plusN <= minusY / minusN;
}

function fitKartModel(model: THREE.Object3D, target: { length: number; width: number; minY: number }): boolean {
  model.position.set(0, 0, 0);
  model.rotation.set(0, 0, 0);
  model.scale.set(1, 1, 1);
  model.updateMatrixWorld(true);
  kartFitBox.setFromObject(model);
  if (kartFitBox.isEmpty()) return false;
  kartFitBox.getSize(kartFitSize);
  if (kartFitSize.x > kartFitSize.z * 1.08) model.rotation.y = Math.PI / 2;
  model.updateMatrixWorld(true);
  if (!kartNoseOnPositiveZ(model)) model.rotation.y += Math.PI;
  model.updateMatrixWorld(true);
  kartFitBox.setFromObject(model);
  kartFitBox.getSize(kartFitSize);
  const scale = Math.min(
    target.length / Math.max(kartFitSize.z, 0.001),
    target.width / Math.max(kartFitSize.x, 0.001),
  );
  if (!Number.isFinite(scale) || scale <= 0) return false;
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);
  kartFitBox.setFromObject(model);
  kartFitBox.getCenter(kartFitCenter);
  model.position.x -= kartFitCenter.x;
  model.position.z -= kartFitCenter.z;
  model.position.y -= kartFitBox.min.y - target.minY;
  if (!finiteVec(model.position)) return false;
  model.userData.externalKart = true;
  model.traverse((obj) => {
    obj.userData.externalKart = true;
  });
  return true;
}

function hideProceduralKartBody(visual: KartVisual): void {
  const keep = new Set<THREE.Object3D>([
    visual.sparks,
    visual.smoke,
    visual.boostLight,
    visual.headLight,
    visual.shock,
    visual.halo,
    visual.gliderL,
    visual.gliderR,
    visual.flames,
    ...visual.headBulbs,
  ]);
  visual.tilt.traverse((obj) => {
    if (obj === visual.tilt || obj.userData.externalKart) return;
    let cursor: THREE.Object3D | null = obj;
    while (cursor && cursor !== visual.tilt) {
      if (keep.has(cursor) || cursor.userData.externalKart || cursor.userData.kartAttachment) return;
      cursor = cursor.parent;
    }
    obj.visible = false;
  });
  visual.spins = [];
  visual.steerWheel = null;
}

function mergeSiblingKartMeshes(root: THREE.Object3D): void {
  if (!isLowPowerGpu()) return;
  const mergeParent = (parent: THREE.Object3D): void => {
    for (const child of [...parent.children]) mergeParent(child);
    if (/wheel|tire|rim|steer/i.test(parent.name)) return;
    const buckets = new Map<string, THREE.Mesh[]>();
    for (const child of parent.children) {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material) || (mesh as THREE.SkinnedMesh).isSkinnedMesh) continue;
      const key = (mesh.material as THREE.Material).uuid;
      const list = buckets.get(key) ?? [];
      list.push(mesh);
      buckets.set(key, list);
    }
    for (const meshes of buckets.values()) {
      if (meshes.length < 2) continue;
      const geos: THREE.BufferGeometry[] = [];
      for (const mesh of meshes) {
        mesh.updateMatrix();
        const geo = mesh.geometry.clone();
        geo.applyMatrix4(mesh.matrix);
        geos.push(geo);
      }
      const merged = mergeGeometries(geos, false);
      for (const geo of geos) geo.dispose();
      if (!merged) continue;
      merged.userData.sharedGpu = true;
      const combined = new THREE.Mesh(merged, meshes[0].material);
      combined.castShadow = false;
      combined.receiveShadow = false;
      combined.frustumCulled = false;
      combined.name = meshes[0].name;
      parent.add(combined);
      for (const mesh of meshes) parent.remove(mesh);
    }
  };
  root.updateMatrixWorld(true);
  mergeParent(root);
}

function cloneSharedKartModel(template: THREE.Object3D): THREE.Object3D {
  const model = template.clone(true);
  const source: THREE.Mesh[] = [];
  const cloned: THREE.Mesh[] = [];
  template.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) source.push(mesh);
  });
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    cloned.push(mesh);
  });
  for (let i = 0; i < cloned.length; i += 1) {
    const from = source[i];
    const to = cloned[i];
    if (!from || !to) continue;
    to.geometry = from.geometry;
    to.material = from.material;
    to.castShadow = false;
    to.receiveShadow = false;
    to.frustumCulled = isLowPowerGpu();
  }
  return model;
}

function mountExternalModel(visual: KartVisual): void {
  if (!CHARACTER_GLB_PATHS[visual.id]) return;
  void prepareCharacterGltf(visual.id).then((template) => {
    if (!template || visual.guard.external) return;
    restoreKartVisual(visual);
    const target = measureKartFootprint(visual);
    const model = cloneSharedKartModel(template);
    if (!fitKartModel(model, target)) return;
    hideProceduralKartBody(visual);
    model.visible = true;
    visual.tilt.add(model);
    visual.guard.external = model;
    measureKartBounds(visual);
    captureKartGuard(visual);
  });
}

export function applyPortrait(visual: KartVisual, image: HTMLImageElement | null): void {
  let texture = portraitCache.get(visual.id);
  if (!texture) {
    const source = image ?? drawCharacterIcon(visual.id, 256);
    texture = new THREE.Texture(source);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    portraitCache.set(visual.id, texture);
  }
  visual.portrait = texture;
  for (const plate of visual.plates) {
    const material = plate.material as THREE.MeshStandardMaterial;
    material.map = texture;
    material.needsUpdate = true;
  }
}

export function disposeKartVisual(visual: KartVisual): void {
  visual.root.removeFromParent();
  visual.portrait = null;
  for (const texture of visual.bag.textures) texture.dispose();
  for (const geometry of visual.bag.geos) {
    if (geometry.userData.sharedGpu) continue;
    geometry.dispose();
  }
  for (const material of visual.bag.mats) {
    if (sharedMatSet.has(material)) continue;
    const mapped = material as THREE.MeshBasicMaterial;
    if (mapped.map && !isSharedVfxTexture(mapped.map) && mapped.map !== sharedTread && mapped.map !== sharedSpoke && mapped.map !== sharedShadowTex && mapped.map !== faceTexCache.get(visual.id)) {
      mapped.map.dispose();
    }
    material.dispose();
  }
}

function respawn(part: Particle, smoke: boolean): void {
  const side = Math.random() < 0.5 ? -1 : 1;
  part.x = side * 0.48 + (Math.random() - 0.5) * 0.08;
  part.y = 0.18 + Math.random() * 0.05;
  part.z = -0.78;
  part.vx = side * (smoke ? 0.25 : 0.7);
  part.vy = smoke ? 0.45 + Math.random() * 0.3 : 0.8 + Math.random() * 0.8;
  part.vz = -0.3 - Math.random() * (smoke ? 0.4 : 1.1);
  part.life = smoke ? 0.35 + Math.random() * 0.25 : 0.18 + Math.random() * 0.16;
  part.maxLife = part.life;
}

function simParticles(parts: Particle[], points: THREE.Points, dt: number, emit: boolean, smoke: boolean, chance = 1): void {
  const attr = points.geometry.getAttribute("position") as THREE.BufferAttribute;
  const puff = smoke ? (points.geometry.getAttribute("aSmoke") as THREE.BufferAttribute | undefined) : undefined;
  let alive = false;
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    part.life -= dt;
    if (part.life <= 0 && emit && Math.random() < chance) {
      respawn(part, smoke);
      if (puff) puff.setX(i, Math.random() * Math.PI * 2);
    }
    if (part.life > 0) {
      alive = true;
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.z += part.vz * dt;
    }
    if (puff) {
      const left = Math.max(0, part.life / part.maxLife);
      puff.setY(i, left * left * (3 - 2 * left));
      puff.setX(i, puff.getX(i) + dt * 0.8);
    }
    attr.setXYZ(i, part.x, part.life > 0 ? part.y : -10, part.z);
  }
  attr.needsUpdate = true;
  if (puff) puff.needsUpdate = true;
  points.visible = alive;
}

export interface KartFeel {
  tirePercent: number;
  boosting: boolean;
  surface: "sand" | "asphalt" | "wet";
  rose: boolean;
  driftLeft: number;
  driftChargeTier?: 0 | 1 | 2 | 3;
  express?: boolean;
  impactHop?: number;
  impactRoll?: number;
  impactWobble?: number;
  flying?: boolean;
  overtake?: boolean;
  jumped?: boolean;
  ceremony?: number;
  skipFx?: boolean;
  hideWheels?: boolean;
}

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function updateKartVisual(
  visual: KartVisual,
  dt: number,
  steer: number,
  speed: number,
  mode: DriveMode,
  scrape: number,
  time: number,
  worn = false,
  cheer = 0,
  feel?: KartFeel,
): void {
  dt = finiteOr(dt, 0);
  steer = finiteOr(steer, 0);
  speed = finiteOr(speed, 0);
  scrape = finiteOr(scrape, 0);
  time = finiteOr(time, 0);
  cheer = finiteOr(cheer, 0);
  const drifting = mode === "DRIFTING";
  const express = feel?.express === true;
  const boosting = mode === "DRIFT_BOOST" || feel?.boosting === true || express;
  const squash = Math.max(0, Math.min(0.22, scrape * 0.45));
  const hop = finiteOr(feel?.impactHop, 0);
  const roll = THREE.MathUtils.degToRad(finiteOr(feel?.impactRoll, 0));
  const wobble = finiteOr(feel?.impactWobble, 0);
  const flying = feel?.flying === true;
  const overtake = feel?.overtake === true;
  const jumped = feel?.jumped === true || flying;
  const ceremony = Math.max(0, Math.min(1, finiteOr(feel?.ceremony, 0)));
  const poseCheer = Math.max(cheer, overtake ? 0.85 : 0, jumped ? 0.55 : 0, ceremony);
  visual.tilt.visible = true;
  visual.tilt.position.x = 0;
  visual.tilt.position.z = 0;
  visual.lean = finiteOr(visual.lean, 0);
  visual.wheelSpin = finiteOr(visual.wheelSpin, 0);
  visual.shockLife = finiteOr(visual.shockLife, 0);
  visual.gliderL.visible = flying;
  visual.gliderR.visible = flying;
  visual.tilt.position.y = (boosting ? -0.045 : 0) + hop;
  visual.tilt.scale.set(1 + squash, 1 - squash * 1.15, 1 + squash * 0.4);
  visual.tilt.rotation.z = steer * (drifting ? 0.34 : 0.12) + Math.sin(time * 17) * 0.46 * poseCheer + roll + Math.sin(time * 22) * wobble;
  visual.tilt.rotation.y = Math.sin(time * 11.5) * 0.62 * poseCheer + Math.sin(time * 28) * wobble;
  visual.tilt.rotation.x = (flying ? -0.16 : boosting ? -0.16 : drifting ? -0.05 : 0) + Math.sin(time * 9) * 0.12 * poseCheer + hop * 0.35;
  if (flying) visual.tilt.rotation.z += Math.sin(time * 2.2) * 0.06;
  const bullArms = visual.id === "bull";
  const restZ = bullArms ? 0.42 : 0.15;
  const raiseZ = bullArms ? 2.88 : 2.35;
  const shake = Math.sin(time * 16) * (bullArms ? 0.22 : 0.18) * poseCheer;
  visual.armL.rotation.z = -restZ - poseCheer * raiseZ + shake;
  visual.armR.rotation.z = restZ + poseCheer * raiseZ + Math.sin(time * 16 + 1) * (bullArms ? 0.22 : 0.18) * poseCheer;
  visual.armL.rotation.x = bullArms ? 0.18 - ceremony * 0.55 : 0.55 + steer * 0.12;
  visual.armR.rotation.x = bullArms ? 0.18 - ceremony * 0.55 : 0.55 - steer * 0.12;
  visual.armL.rotation.y = bullArms ? ceremony * 0.18 : steer * 0.2;
  visual.armR.rotation.y = bullArms ? -ceremony * 0.18 : steer * 0.2;
  visual.lean += (-steer * 0.48 - visual.lean) * Math.min(1, dt * 7);
  visual.head.rotation.z = visual.lean + Math.sin(time * 19) * 0.28 * poseCheer + Math.sin(time * 26) * wobble * 0.8;
  visual.head.rotation.x = boosting ? -0.18 : jumped ? 0.16 + Math.sin(time * 10) * 0.08 : overtake ? 0.12 : 0;
  if (visual.torso) visual.torso.rotation.z = visual.lean * 0.55;
  if (visual.steerWheel) visual.steerWheel.rotation.z = -steer * 0.85;
  for (let i = 0; i < visual.sway.length; i += 1) {
    const part = visual.sway[i];
    part.rotation.z = Math.sin(time * 7.5 + i) * 0.08 + visual.lean * 0.15;
    part.rotation.y = Math.sin(time * 5.2 + i * 0.7) * (visual.id === "tanuki" && i === 2 ? 0.28 : 0.06);
  }
  visual.scarf.rotation.z = visual.lean * 0.8 + (drifting ? 0.12 : 0.04);
  visual.scarf.rotation.x = 0.12 + Math.abs(steer) * 0.12;
  visual.wheelFL.rotation.y = steer * 0.55;
  visual.wheelFR.rotation.y = steer * 0.55;
  visual.wheelSpin += speed * dt * 3.1;
  for (const spin of visual.spins) spin.rotation.x = visual.wheelSpin;
  const percent = feel?.tirePercent ?? (worn ? 40 : 100);
  const blink = percent <= 44 && Math.sin(time * 10) > 0;
  const ringColor = percent >= 70 ? 0x49c07a : percent >= 45 ? 0xf0c14a : blink ? 0xff4d4d : 0x8a2222;
  for (const ring of visual.rings) {
    ring.color.setHex(ringColor);
    ring.emissive.setHex(ringColor);
  }
  const emit = drifting || scrape > 0;
  const thinSmoke = percent <= 45 && !emit;
  const smokeMat = visual.smoke.material as THREE.PointsMaterial;
  if (feel?.surface === "sand") smokeMat.color.setHex(0xd2a15a);
  else if (feel?.surface === "wet") smokeMat.color.setHex(0xd7f4ff);
  else smokeMat.color.setHex(thinSmoke ? 0xb7bdc6 : 0xf4f7fb);
  const sparkMat = visual.sparks.material as THREE.PointsMaterial;
  const tier = feel?.driftChargeTier ?? 0;
  sparkMat.color.setHex(tier >= 3 ? 0xd946ef : tier === 2 ? 0xff9f1c : 0x00e5ff);
  if (feel?.skipFx) {
    visual.sparks.visible = false;
    visual.smoke.visible = false;
  } else {
    simParticles(visual.sparkParts, visual.sparks, dt, emit || boosting, false, boosting ? 0.7 : 1);
    simParticles(visual.smokeParts, visual.smoke, dt, emit || thinSmoke || boosting, true, thinSmoke ? 0.28 : 1);
  }
  visual.flames.visible = boosting;
  visual.flames.scale.set(1, 1, boosting ? (express ? 1.8 : 1.4) + Math.sin(time * 28) * 0.25 : 1);
  visual.flames.traverse((node) => {
    const mesh = node as THREE.Mesh;
    const material = mesh.material as THREE.MeshStandardMaterial | undefined;
    if (!material || !("emissive" in material)) return;
    material.color.setHex(express ? 0x7af0ff : 0xfff6d0);
    material.emissive.setHex(express ? 0x22d3ff : 0xfff1a8);
  });
  if (mode === "DRIFT_BOOST" && visual.prevMode === "DRIFTING") visual.shockLife = 0;
  if (scrape > 0.2 || feel?.rose) visual.shockLife = Math.max(visual.shockLife, 0.28);
  visual.prevMode = mode;
  visual.shockLife = Math.max(0, visual.shockLife - dt);
  const shockMat = visual.shock.material as THREE.MeshBasicMaterial;
  visual.shock.visible = visual.shockLife > 0;
  visual.shock.scale.setScalar(1 + (0.32 - visual.shockLife) * 6);
  shockMat.opacity = visual.shockLife * 2.2;
  const haloMat = visual.halo.material as THREE.MeshBasicMaterial;
  visual.halo.visible = scrape > 0.05 || feel?.rose === true;
  visual.halo.rotation.y += dt * 6;
  haloMat.opacity = visual.halo.visible ? 0.85 : 0;
  visual.boostLight.color.setHex(express ? 0x33ddff : 0xffd27a);
  visual.boostLight.intensity = boosting ? (express ? 3.1 : 2.4) : drifting ? 0.65 : 0;
  visual.guard.sweep -= dt;
  if (visual.guard.sweep <= 0) {
    visual.guard.sweep = 0.5;
    restoreKartVisual(visual, feel?.hideWheels === true);
  }
}
