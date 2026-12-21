import * as THREE from "three";
import type { TrackId } from "../config/constants";
import { lerp, lerpAngle } from "../game/math";

export const GHOST_SAMPLE_MS = 80;
export const GHOST_MAX_SAMPLES = 3000;
export const GHOST_MAX_MS = 240_000;
export const GHOST_DELTA_SEC = 1.5;
export const GHOST_SECTORS_PER_LAP = 4;

const PREF_KEY = "lucky_sprout_ghost_on";

export type GhostSample = [timeMs: number, x: number, y: number, z: number, yaw: number, isBoosting: 0 | 1];

export interface GhostRecord {
  bestTimeMs: number;
  samples: GhostSample[];
}

export interface GhostPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  boosting: boolean;
}

export interface GhostKartView {
  object: THREE.Group;
  update: (pose: GhostPose, time: number) => void;
  setVisible: (on: boolean) => void;
  dispose: () => void;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function storageKey(trackId: TrackId): string {
  return `lucky_sprout_ghost_${trackId}`;
}

function isSample(value: unknown): value is GhostSample {
  if (!Array.isArray(value) || value.length < 6) return false;
  return value.slice(0, 6).every((item) => typeof item === "number" && Number.isFinite(item));
}

export function loadGhostPref(): boolean {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (raw === null) return true;
    return raw === "1";
  } catch {
    return true;
  }
}

export function saveGhostPref(on: boolean): void {
  try {
    localStorage.setItem(PREF_KEY, on ? "1" : "0");
  } catch {
    /* quota or private mode */
  }
}

export function loadGhost(trackId: TrackId): GhostRecord | null {
  try {
    const raw = localStorage.getItem(storageKey(trackId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { bestTimeMs?: unknown; samples?: unknown };
    const bestTimeMs = typeof parsed.bestTimeMs === "number" && Number.isFinite(parsed.bestTimeMs) ? parsed.bestTimeMs : 0;
    if (!Array.isArray(parsed.samples) || bestTimeMs <= 0) return null;
    const samples: GhostSample[] = [];
    for (const item of parsed.samples) {
      if (!isSample(item)) continue;
      samples.push([
        Math.max(0, Math.round(item[0])),
        round2(item[1]),
        round2(item[2]),
        round2(item[3]),
        round2(item[4]),
        item[5] ? 1 : 0,
      ]);
      if (samples.length >= GHOST_MAX_SAMPLES) break;
    }
    if (samples.length < 2) return null;
    return { bestTimeMs: Math.round(bestTimeMs), samples };
  } catch {
    return null;
  }
}

export function saveGhost(trackId: TrackId, bestTimeMs: number, samples: GhostSample[]): boolean {
  try {
    const compact: GhostSample[] = samples.slice(0, GHOST_MAX_SAMPLES).map((sample) => [
      Math.max(0, Math.round(sample[0])),
      round2(sample[1]),
      round2(sample[2]),
      round2(sample[3]),
      round2(sample[4]),
      sample[5] ? 1 : 0,
    ]);
    if (compact.length < 2 || !(bestTimeMs > 0)) return false;
    localStorage.setItem(storageKey(trackId), JSON.stringify({ bestTimeMs: Math.round(bestTimeMs), samples: compact }));
    return true;
  } catch {
    return false;
  }
}

export class GhostRecorder {
  samples: GhostSample[] = [];

  reset(): void {
    this.samples = [];
  }

  capture(raceTimeSec: number, x: number, y: number, z: number, yaw: number, boosting: boolean): void {
    const timeMs = Math.max(0, Math.round(raceTimeSec * 1000));
    if (timeMs > GHOST_MAX_MS || this.samples.length >= GHOST_MAX_SAMPLES) return;
    const last = this.samples[this.samples.length - 1];
    if (last && timeMs - last[0] < GHOST_SAMPLE_MS) return;
    this.samples.push([timeMs, round2(x), round2(y), round2(z), round2(yaw), boosting ? 1 : 0]);
  }
}

export function sampleGhost(samples: GhostSample[], timeMs: number): GhostPose | null {
  if (samples.length === 0) return null;
  if (timeMs <= samples[0][0]) {
    const first = samples[0];
    return { x: first[1], y: first[2], z: first[3], yaw: first[4], boosting: first[5] === 1 };
  }
  const last = samples[samples.length - 1];
  if (timeMs >= last[0]) {
    return { x: last[1], y: last[2], z: last[3], yaw: last[4], boosting: false };
  }
  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid][0] <= timeMs) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const span = Math.max(1, b[0] - a[0]);
  const t = (timeMs - a[0]) / span;
  return {
    x: lerp(a[1], b[1], t),
    y: lerp(a[2], b[2], t),
    z: lerp(a[3], b[3], t),
    yaw: lerpAngle(a[4], b[4], t),
    boosting: t < 0.5 ? a[5] === 1 : b[5] === 1,
  };
}

export function ghostTimeNear(samples: GhostSample[], x: number, z: number): number | null {
  if (samples.length === 0) return null;
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    const dist = (sample[1] - x) * (sample[1] - x) + (sample[3] - z) * (sample[3] - z);
    if (dist < bestDist) {
      bestDist = dist;
      best = sample[0];
    }
  }
  return best;
}

function hologram(color: number, opacity: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity,
    depthWrite: false,
    roughness: 0.28,
    metalness: 0.12,
  });
}

function bestLabel(): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "rgba(10, 18, 28, 0.55)";
    ctx.fillRect(8, 6, 112, 36);
    ctx.fillStyle = "#F5C542";
    ctx.font = "800 26px Nunito, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("BEST", 64, 25);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.35, 0.5, 1);
  sprite.position.set(0, 1.85, 0);
  return sprite;
}

export function createGhostKart(): GhostKartView {
  const root = new THREE.Group();
  root.name = "ghost-kart";
  const bodyMat = hologram(0x7af0ff, 0.38);
  const goldMat = hologram(0xf5c542, 0.42);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.38, 1.85), bodyMat);
  body.position.y = 0.42;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 0.42), goldMat);
  nose.position.set(0, 0.48, 0.92);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.62), bodyMat);
  cabin.position.set(0, 0.78, -0.08);
  const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.16, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels: THREE.Mesh[] = [];
  for (const [x, z] of [[-0.58, 0.58], [0.58, 0.58], [-0.58, -0.62], [0.58, -0.62]] as const) {
    const wheel = new THREE.Mesh(wheelGeo, goldMat);
    wheel.position.set(x, 0.22, z);
    wheels.push(wheel);
    root.add(wheel);
  }
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x7af0ff, transparent: true, opacity: 0.42, depthWrite: false });
  const flames = new THREE.Group();
  for (let i = 0; i < 4; i += 1) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12 + i * 0.03, 0.55 + i * 0.12, 7), flameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set((i - 1.5) * 0.08, 0.38, -1.15 - i * 0.18);
    flames.add(flame);
  }
  flames.visible = false;
  const label = bestLabel();
  root.add(body, nose, cabin, flames, label);
  root.visible = false;

  return {
    object: root,
    update(pose, time) {
      root.position.set(pose.x, pose.y, pose.z);
      root.rotation.y = pose.yaw;
      flames.visible = pose.boosting;
      flameMat.opacity = pose.boosting ? 0.28 + Math.sin(time * 18) * 0.12 : 0;
      for (const wheel of wheels) wheel.rotation.x += 0.35;
    },
    setVisible(on) {
      root.visible = on;
    },
    dispose() {
      root.removeFromParent();
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) geos.add(mesh.geometry);
        const material = mesh.material;
        if (!material) return;
        const list = Array.isArray(material) ? material : [material];
        for (const item of list) {
          mats.add(item);
          const mapped = item as THREE.MeshBasicMaterial;
          mapped.map?.dispose();
        }
      });
      geos.forEach((geometry) => geometry.dispose());
      mats.forEach((material) => material.dispose());
    },
  };
}
