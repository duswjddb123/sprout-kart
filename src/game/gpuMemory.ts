import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { isLowPowerGpu, isMobileGpu, textureAnisotropy } from "./thermal";

const MOBILE_MODEL_MAX = 512;
const MOBILE_WORLD_MAX = 1024;
const MOBILE_METALNESS_CAP = 0.25;

function isImageBitmap(image: unknown): image is ImageBitmap {
  return typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap;
}

function imageSize(image: unknown): { width: number; height: number } {
  const source = image as { width?: number; height?: number } | undefined;
  return { width: source?.width ?? 0, height: source?.height ?? 0 };
}

/** ImageBitmap은 close() 이후 컨텍스트 복구 때 재업로드가 실패하므로 캔버스로 복사해 둔다. */
export function preserveTextureSource(texture: THREE.Texture): void {
  const image = texture.image as unknown;
  if (!isImageBitmap(image)) return;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, image.width);
  canvas.height = Math.max(1, image.height);
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.drawImage(image, 0, 0);
  texture.image = canvas;
  texture.userData.preservedSource = true;
  try {
    image.close();
  } catch {
    /* already closed */
  }
}

export function downsampleTexture(texture: THREE.Texture, maxSize: number): void {
  if ((texture as THREE.DataTexture).isDataTexture) return;
  if ((texture as THREE.VideoTexture).isVideoTexture) return;
  preserveTextureSource(texture);
  const { width, height } = imageSize(texture.image);
  if (width < 2 || height < 2) return;
  const longest = Math.max(width, height);
  if (longest <= maxSize) return;
  const scale = maxSize / longest;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  try {
    ctx.drawImage(texture.image as CanvasImageSource, 0, 0, canvas.width, canvas.height);
  } catch {
    return;
  }
  texture.image = canvas;
  texture.needsUpdate = true;
}

export function prepareGpuTexture(texture: THREE.Texture, kind: "model" | "world" | "bg" = "world"): void {
  preserveTextureSource(texture);
  if (isMobileGpu() || isLowPowerGpu()) {
    const max = kind === "model" ? MOBILE_MODEL_MAX : MOBILE_WORLD_MAX;
    downsampleTexture(texture, max);
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = 1;
  } else {
    texture.anisotropy = textureAnisotropy();
  }
  texture.needsUpdate = true;
}

function isLitMaterial(material: THREE.Material): material is THREE.MeshStandardMaterial {
  return Boolean((material as THREE.MeshStandardMaterial).isMeshStandardMaterial)
    || Boolean((material as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial);
}

export function capStandardMaterial(material: THREE.Material, mobile = isMobileGpu() || isLowPowerGpu()): void {
  if (!isLitMaterial(material)) return;
  if (mobile) {
    material.metalness = Math.min(material.metalness ?? 0, MOBILE_METALNESS_CAP);
    material.envMapIntensity = Math.min(material.envMapIntensity ?? 1, 0.9);
    if (material.emissiveIntensity < 0.05 && material.color) {
      material.emissive.copy(material.color).multiplyScalar(0.1);
      material.emissiveIntensity = 0.16;
    }
  }
  const maps = [material.map, material.emissiveMap, material.normalMap, material.roughnessMap, material.metalnessMap, material.aoMap];
  for (const map of maps) {
    if (map) prepareGpuTexture(map, "model");
  }
  material.needsUpdate = true;
}

export function prepareObjectTextures(root: THREE.Object3D, kind: "model" | "world" = "world"): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    const material = mesh.material;
    if (!material) return;
    const list = Array.isArray(material) ? material : [material];
    for (const entry of list) {
      if (kind === "model") capStandardMaterial(entry);
      else {
        for (const value of Object.values(entry)) {
          const texture = value as THREE.Texture;
          if (texture?.isTexture) prepareGpuTexture(texture, "world");
        }
        entry.needsUpdate = true;
      }
    }
  });
}

export function restoreObjectGpu(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      for (const attribute of Object.values(mesh.geometry.attributes)) {
        attribute.needsUpdate = true;
      }
      if (mesh.geometry.index) mesh.geometry.index.needsUpdate = true;
    }
    const material = mesh.material;
    if (!material) return;
    const list = Array.isArray(material) ? material : [material];
    for (const entry of list) {
      capStandardMaterial(entry);
      entry.needsUpdate = true;
      for (const value of Object.values(entry)) {
        const texture = value as THREE.Texture;
        if (!texture?.isTexture) continue;
        preserveTextureSource(texture);
        texture.needsUpdate = true;
      }
    }
  });
}

export function compressSceneTextures(root: THREE.Object3D): void {
  const seen = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    const material = mesh.material;
    if (!material) return;
    const list = Array.isArray(material) ? material : [material];
    for (const entry of list) {
      for (const value of Object.values(entry)) {
        const texture = value as THREE.Texture;
        if (!texture?.isTexture || seen.has(texture)) continue;
        seen.add(texture);
        prepareGpuTexture(texture, "world");
      }
    }
  });
}

export function rebuildFallbackEnv(renderer: THREE.WebGLRenderer, previous: THREE.Texture | null): THREE.Texture {
  previous?.dispose();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return env;
}
