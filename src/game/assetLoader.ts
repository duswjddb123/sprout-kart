import { textureAnisotropy } from "./thermal";
import { prepareGpuTexture, prepareObjectTextures } from "./gpuMemory";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

export const DECOR_WALL_CLEAR_M = 2.5;

export interface LoadedModel {
  scene: THREE.Group;
  fromFallback: boolean;
}

export interface BillboardOptions {
  width: number;
  height: number;
  standee?: boolean;
  opacity?: number;
  alphaTest?: number;
  yBillboard?: boolean;
}

const gltfCache = new Map<string, Promise<LoadedModel>>();
const textureCache = new Map<string, Promise<THREE.Texture>>();
const hdrCache = new Map<string, Promise<THREE.DataTexture | null>>();

const gltfLoader = new GLTFLoader();
const textureLoader = new THREE.TextureLoader();
const rgbeLoader = new RGBELoader();

function baseUrl(): string {
  const base = import.meta.env.BASE_URL || "./";
  return base.endsWith("/") ? base : `${base}/`;
}

/** GitHub Pages 하위 경로에서도 열리도록 BASE_URL + assets/ 를 붙인다. */
export function assetUrl(path: string): string {
  const trimmed = path.replace(/^\/+/, "").replace(/^assets\//, "");
  return `${baseUrl()}assets/${trimmed}`;
}

function fallbackTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = "rgba(74, 79, 87, 0.0)";
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = "rgba(242, 244, 247, 0.35)";
    ctx.strokeRect(4, 4, 56, 56);
    ctx.fillStyle = "rgba(242, 244, 247, 0.55)";
    ctx.font = "700 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label.slice(0, 10), 32, 34);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function fallbackModel(): LoadedModel {
  const scene = new THREE.Group();
  scene.userData.assetFallback = true;
  return { scene, fromFallback: true };
}

function prepareTexture(texture: THREE.Texture, seamless: boolean): THREE.Texture {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = textureAnisotropy();
  if (seamless) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  } else {
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
  }
  prepareGpuTexture(texture, "world");
  texture.needsUpdate = true;
  return texture;
}

function disableDecorShadows(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
  });
}

/** BoundingBox 최저점을 y=0에 맞춰 모델을 바닥에 접지한다. */
export function snapModelToGround(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (!Number.isFinite(box.min.y)) return box;
  root.position.y -= box.min.y;
  root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(root);
}

export function loadGltf(path: string): Promise<LoadedModel> {
  const url = assetUrl(path);
  const hit = gltfCache.get(url);
  if (hit) return hit;
  const pending = new Promise<LoadedModel>((resolve) => {
    gltfLoader.load(
      url,
      (gltf) => {
        const scene = gltf.scene;
        disableDecorShadows(scene);
        prepareObjectTextures(scene, "world");
        snapModelToGround(scene);
        resolve({ scene, fromFallback: false });
      },
      undefined,
      () => {
        gltfCache.delete(url);
        console.info(`[gltf] load failed ${url}`);
        resolve(fallbackModel());
      },
    );
  });
  gltfCache.set(url, pending);
  return pending;
}

function tryLoadTexture(path: string, seamless: boolean): Promise<THREE.Texture | null> {
  const url = assetUrl(path);
  return new Promise((resolve) => {
    textureLoader.load(
      url,
      (texture) => resolve(prepareTexture(texture, seamless)),
      undefined,
      () => resolve(null),
    );
  });
}

export function loadTexture(path: string, seamless = false): Promise<THREE.Texture> {
  const url = assetUrl(path);
  const key = `${url}|${seamless ? "tile" : "clamp"}`;
  const hit = textureCache.get(key);
  if (hit) return hit;
  const pending = tryLoadTexture(path, seamless).then((texture) => texture ?? prepareTexture(fallbackTexture(path), seamless));
  textureCache.set(key, pending);
  return pending;
}

/** `.png`/`.webp`와 `sprites/desert/`·`sprites/` 위치를 순서대로 찾아 첫 성공 파일을 쓴다. */
export async function loadFirstTexture(paths: string[], seamless = false): Promise<THREE.Texture> {
  for (const path of paths) {
    const url = assetUrl(path);
    const key = `${url}|${seamless ? "tile" : "clamp"}`;
    const hit = textureCache.get(key);
    if (hit) {
      const texture = await hit;
      if (!texture.userData.assetFallback) return texture;
      continue;
    }
    const loaded = await tryLoadTexture(path, seamless);
    if (!loaded) continue;
    const pending = Promise.resolve(loaded);
    textureCache.set(key, pending);
    return loaded;
  }
  const fallback = prepareTexture(fallbackTexture(paths[0] ?? "sprite"), seamless);
  fallback.userData.assetFallback = true;
  return fallback;
}

export function desertSpritePaths(name: string): string[] {
  return [
    `sprites/desert/${name}.png`,
    `sprites/desert/${name}.webp`,
    `sprites/${name}.png`,
    `sprites/${name}.webp`,
  ];
}

export function loadSeamlessTexture(path: string): Promise<THREE.Texture> {
  return loadTexture(path, true);
}

/** 선택적 1K HDR. 파일이 없으면 null을 돌려 기존 조명을 유지한다. */
export function loadHdrEnvironment(path: string): Promise<THREE.DataTexture | null> {
  const url = assetUrl(path);
  const hit = hdrCache.get(url);
  if (hit) return hit;
  const pending = new Promise<THREE.DataTexture | null>((resolve) => {
    rgbeLoader.load(
      url,
      (texture) => {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        resolve(texture);
      },
      undefined,
      () => resolve(null),
    );
  });
  hdrCache.set(url, pending);
  return pending;
}

export function createSpriteBillboard(texture: THREE.Texture, options: BillboardOptions): THREE.Mesh {
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: options.opacity ?? 1,
    alphaTest: options.alphaTest ?? 0.12,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(options.width, options.height), material);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData.visualOnly = true;
  mesh.userData.spriteBillboard = true;
  if (options.standee) {
    mesh.position.y = options.height * 0.5;
    mesh.userData.spriteStandee = true;
  }
  if (options.yBillboard) mesh.userData.yBillboard = true;
  return mesh;
}

/** 카메라의 좌우 방향만 따라가고 위아래로는 기울지 않는 Y축 빌보드. */
const billboardCache = new WeakMap<THREE.Object3D, { list: THREE.Object3D[]; at: number }>();

export function updateYBillboards(root: THREE.Object3D, camera: THREE.Camera): void {
  const now = performance.now();
  let entry = billboardCache.get(root);
  if (!entry || now - entry.at > 2000) {
    const list: THREE.Object3D[] = [];
    root.traverse((obj) => {
      if (obj.userData.yBillboard) list.push(obj);
    });
    entry = { list, at: now };
    billboardCache.set(root, entry);
  }
  for (const obj of entry.list) {
    const dx = camera.position.x - obj.position.x;
    const dz = camera.position.z - obj.position.z;
    if (dx * dx + dz * dz > 90 * 90) continue;
    obj.rotation.x = 0;
    obj.rotation.z = 0;
    obj.rotation.y = Math.atan2(dx, dz);
  }
}

export async function loadSpriteBillboard(path: string, options: BillboardOptions): Promise<THREE.Mesh> {
  const texture = await loadTexture(path, false);
  return createSpriteBillboard(texture, options);
}

export function decorOutsideSlot(halfWidth: number, extra = 0): number {
  return halfWidth + DECOR_WALL_CLEAR_M + extra;
}

export function clearAssetCache(): void {
  gltfCache.clear();
  textureCache.clear();
  hdrCache.clear();
}
