import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { EXRLoader } from "three/examples/jsm/loaders/EXRLoader.js";

export type HdriTrackId = "village" | "forest" | "ice" | "mine";
export type HdriMode = "day" | "night" | "sunset" | "evening";

export interface HdriPreset {
  trackId: HdriTrackId;
  file: string;
  mode: HdriMode;
  toneMappingExposure: number;
  envMapIntensity: number;
  backgroundBlurriness: number;
  backgroundIntensity: number;
  sunIntensity: number;
  hemiIntensity: number;
  ambientIntensity: number;
  fallbackSunDir: THREE.Vector3;
}

export interface HdriHandle {
  trackId: HdriTrackId;
  url: string;
  source: THREE.DataTexture;
  envMap: THREE.Texture;
  renderTarget: THREE.WebGLRenderTarget;
  sunDir: THREE.Vector3;
  preset: HdriPreset;
}

const HDRI_PRESETS: Record<HdriTrackId, HdriPreset> = {
  forest: {
    trackId: "forest",
    file: "desert_oasis_1k.hdr",
    mode: "day",
    toneMappingExposure: 0.9,
    envMapIntensity: 0.7,
    backgroundBlurriness: 0.04,
    backgroundIntensity: 0.94,
    sunIntensity: 2.15,
    hemiIntensity: 0.22,
    ambientIntensity: 0.16,
    fallbackSunDir: new THREE.Vector3(0.38, 0.84, 0.28).normalize(),
  },
  mine: {
    trackId: "mine",
    file: "mine_ridge_night_1k.hdr",
    mode: "night",
    toneMappingExposure: 1.2,
    envMapIntensity: 1,
    backgroundBlurriness: 0.06,
    backgroundIntensity: 1.04,
    sunIntensity: 1.28,
    hemiIntensity: 0.28,
    ambientIntensity: 0.22,
    fallbackSunDir: new THREE.Vector3(-0.42, 0.58, 0.34).normalize(),
  },
  ice: {
    trackId: "ice",
    file: "ice_coast_1k.hdr",
    mode: "sunset",
    toneMappingExposure: 0.95,
    envMapIntensity: 0.65,
    backgroundBlurriness: 0.05,
    backgroundIntensity: 0.96,
    sunIntensity: 1.68,
    hemiIntensity: 0.24,
    ambientIntensity: 0.16,
    fallbackSunDir: new THREE.Vector3(0.74, 0.3, -0.22).normalize(),
  },
  village: {
    trackId: "village",
    file: "industrial_city_1k.hdr",
    mode: "evening",
    toneMappingExposure: 0.95,
    envMapIntensity: 0.8,
    backgroundBlurriness: 0.04,
    backgroundIntensity: 1,
    sunIntensity: 1.82,
    hemiIntensity: 0.22,
    ambientIntensity: 0.15,
    fallbackSunDir: new THREE.Vector3(0.48, 0.4, 0.36).normalize(),
  },
};

const rgbeLoader = new RGBELoader();
const exrLoader = new EXRLoader();

function baseUrl(): string {
  const base = import.meta.env.BASE_URL || "./";
  return base.endsWith("/") ? base : `${base}/`;
}

/** GitHub Pages 하위 경로에서도 열리도록 BASE_URL + assets/hdri 를 붙인다. */
export function hdriAssetUrl(file: string): string {
  const trimmed = file.replace(/^\/+/, "").replace(/^assets\/hdri\//, "").replace(/^hdri\//, "");
  return `${baseUrl()}assets/hdri/${trimmed}`;
}

export function hdriPresetFor(trackId: string): HdriPreset | null {
  if (trackId === "tutorial") return HDRI_PRESETS.village;
  if (trackId === "village" || trackId === "forest" || trackId === "ice" || trackId === "mine") {
    return HDRI_PRESETS[trackId];
  }
  return null;
}

function channel(data: ArrayLike<number>, index: number, half: boolean): number {
  const value = data[index] ?? 0;
  return half ? THREE.DataUtils.fromHalfFloat(value) : value;
}

function estimateSunDir(texture: THREE.DataTexture, fallback: THREE.Vector3): THREE.Vector3 {
  const image = texture.image as { data?: ArrayLike<number>; width?: number; height?: number };
  const data = image?.data;
  const width = image?.width ?? 0;
  const height = image?.height ?? 0;
  if (!data || width < 4 || height < 4) return fallback.clone();
  const half = texture.type === THREE.HalfFloatType;
  const stride = Math.max(1, Math.floor(Math.min(width, height) / 128));
  let best = -1;
  let bestU = 0.5;
  let bestV = 0.75;
  for (let y = 0; y < height; y += stride) {
    const v = (y + 0.5) / height;
    if (v < 0.42) continue;
    for (let x = 0; x < width; x += stride) {
      const i = (y * width + x) * 4;
      const r = channel(data, i, half);
      const g = channel(data, i + 1, half);
      const b = channel(data, i + 2, half);
      const lum = r * 0.2126 + g * 0.7152 + b * 0.0722;
      if (lum > best) {
        best = lum;
        bestU = (x + 0.5) / width;
        bestV = v;
      }
    }
  }
  if (best <= 0) return fallback.clone();
  const lon = (bestU - 0.5) * Math.PI * 2;
  const lat = (bestV - 0.5) * Math.PI;
  const cosLat = Math.cos(lat);
  const dir = new THREE.Vector3(cosLat * Math.cos(lon), Math.sin(lat), cosLat * Math.sin(lon));
  if (dir.y < 0.12) dir.y = 0.12;
  if (dir.lengthSq() < 1e-6) return fallback.clone();
  return dir.normalize();
}

function loadEquirect(url: string): Promise<THREE.DataTexture | null> {
  const lower = url.toLowerCase();
  return new Promise((resolve) => {
    const onLoad = (texture: THREE.DataTexture) => {
      texture.mapping = THREE.EquirectangularReflectionMapping;
      texture.colorSpace = THREE.LinearSRGBColorSpace;
      texture.needsUpdate = true;
      resolve(texture);
    };
    const onError = () => resolve(null);
    if (lower.endsWith(".exr")) {
      exrLoader.load(url, onLoad, undefined, onError);
      return;
    }
    rgbeLoader.load(url, onLoad, undefined, onError);
  });
}

export function disposeHdriHandle(handle: HdriHandle | null | undefined): void {
  if (!handle) return;
  handle.renderTarget.dispose();
  handle.envMap.dispose();
  handle.source.dispose();
}

export async function loadHdriHandle(
  renderer: THREE.WebGLRenderer,
  trackId: string,
): Promise<HdriHandle | null> {
  const preset = hdriPresetFor(trackId);
  if (!preset) return Promise.resolve(null);
  const url = hdriAssetUrl(preset.file);
  const source = await loadEquirect(url);
  if (!source) return null;
  const pmrem = new THREE.PMREMGenerator(renderer);
  try {
    pmrem.compileEquirectangularShader();
    const renderTarget = pmrem.fromEquirectangular(source);
    pmrem.dispose();
    return {
      trackId: preset.trackId,
      url,
      source,
      envMap: renderTarget.texture,
      renderTarget,
      sunDir: estimateSunDir(source, preset.fallbackSunDir),
      preset,
    };
  } catch {
    pmrem.dispose();
    source.dispose();
    return null;
  }
}

export function rebuildHdriEnv(renderer: THREE.WebGLRenderer, handle: HdriHandle): boolean {
  try {
    handle.renderTarget.dispose();
    handle.source.needsUpdate = true;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const renderTarget = pmrem.fromEquirectangular(handle.source);
    pmrem.dispose();
    handle.renderTarget = renderTarget;
    handle.envMap = renderTarget.texture;
    return true;
  } catch {
    return false;
  }
}

export function applyHdriToScene(scene: THREE.Scene, handle: HdriHandle, dim = 0): void {
  const preset = handle.preset;
  scene.environment = handle.envMap;
  scene.background = handle.source;
  scene.backgroundBlurriness = preset.backgroundBlurriness;
  scene.backgroundIntensity = preset.backgroundIntensity * (1 - dim * 0.28);
  scene.environmentIntensity = preset.envMapIntensity * (1 - dim * 0.22);
}

export function clearHdriFromScene(scene: THREE.Scene, fallbackEnv: THREE.Texture | null): void {
  scene.backgroundBlurriness = 0;
  scene.backgroundIntensity = 1;
  scene.environmentIntensity = 1;
  if (fallbackEnv) scene.environment = fallbackEnv;
}

