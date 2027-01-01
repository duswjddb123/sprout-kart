import {
  DPR_ADAPTIVE_FLOOR,
  HEAT_SAVE_STORAGE_KEY,
  HUD_TEXT_HZ,
  MOBILE_CAMERA_FAR,
  MOBILE_DPR_CAP,
  MOBILE_DPR_FLOOR,
  MOBILE_FPS_CAP,
  MOBILE_HEATSAVE_FPS_CAP,
  MOBILE_IDLE_FPS_CAP,
  MOBILE_SIM_HZ,
  PC_CAMERA_FAR,
  PC_DPR_CAP,
  PC_FPS_CAP,
  PC_IGPU_CAMERA_FAR,
  PC_IGPU_DPR_CAP,
  PC_IGPU_DPR_FLOOR,
} from "../config/constants";

export interface FramePace {
  t: number;
}

export function isMobileGpu(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(pointer: coarse)").matches) return true;
  const shortSide = Math.min(window.innerWidth || 0, window.innerHeight || 0);
  return navigator.maxTouchPoints > 0 && shortSide > 0 && shortSide <= 920;
}

let integratedGpuCache: boolean | null = null;

/** Intel/AMD 내장·모바일 GPU. 이산 NVIDIA/라데온 RX는 제외한다. */
export function isIntegratedGpu(): boolean {
  if (integratedGpuCache !== null) return integratedGpuCache;
  if (typeof document === "undefined") {
    integratedGpuCache = false;
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) {
      integratedGpuCache = false;
      return false;
    }
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
    const discrete = /nvidia|geforce|rtx|gtx|quadro|radeon rx|radeon pro/.test(renderer);
    integratedGpuCache = !discrete && /intel|uhd|iris|hd graphics|radeon graphics|apple gpu|mali|adreno|powervr/.test(renderer);
    return integratedGpuCache;
  } catch {
    integratedGpuCache = false;
    return false;
  }
}

export function isLowPowerGpu(): boolean {
  return isMobileGpu() || isIntegratedGpu();
}

export function readHeatSave(): boolean {
  try {
    return localStorage.getItem(HEAT_SAVE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeHeatSave(on: boolean): void {
  try {
    localStorage.setItem(HEAT_SAVE_STORAGE_KEY, on ? "1" : "0");
  } catch {
    /* 저장소가 막혀도 이번 실행의 발열 모드는 유지한다. */
  }
}

export function mobilePixelCap(heatSave: boolean, adaptiveFloor: boolean): number {
  if (isMobileGpu()) {
    if (heatSave || adaptiveFloor) return MOBILE_DPR_FLOOR;
    return MOBILE_DPR_CAP;
  }
  if (isIntegratedGpu()) {
    if (heatSave || adaptiveFloor) return PC_IGPU_DPR_FLOOR;
    return PC_IGPU_DPR_CAP;
  }
  if (heatSave || adaptiveFloor) return DPR_ADAPTIVE_FLOOR;
  return PC_DPR_CAP;
}

let maxAnisotropy = 4;

export function setMaxAnisotropy(value: number): void {
  maxAnisotropy = Math.max(1, value || 1);
}

export function textureAnisotropy(): number {
  return Math.min(isLowPowerGpu() ? 1 : 4, maxAnisotropy);
}

export function mobileCameraFar(): number {
  if (isMobileGpu()) return MOBILE_CAMERA_FAR;
  if (isIntegratedGpu()) return PC_IGPU_CAMERA_FAR;
  return PC_CAMERA_FAR;
}

export function simIntervalMs(idleSim: boolean): number {
  if (!isMobileGpu()) return 0;
  return 1000 / (idleSim ? MOBILE_IDLE_FPS_CAP : MOBILE_SIM_HZ);
}

export function renderIntervalMs(idleRender: boolean, heatSave: boolean): number {
  if (isMobileGpu()) {
    if (idleRender) return 1000 / MOBILE_IDLE_FPS_CAP;
    return 1000 / (heatSave ? MOBILE_HEATSAVE_FPS_CAP : MOBILE_FPS_CAP);
  }
  if (idleRender) return 1000 / MOBILE_IDLE_FPS_CAP;
  return 1000 / PC_FPS_CAP;
}

export function hudIntervalMs(): number {
  return 1000 / HUD_TEXT_HZ;
}

/** 120Hz rAF에서도 목표 FPS에 맞춰 다음 작업 시각을 누적한다. 물리는 호출 간격과 분리한다. */
export function paceDue(pace: FramePace, now: number, intervalMs: number): boolean {
  if (intervalMs <= 0) return true;
  if (pace.t <= 0) {
    pace.t = now + intervalMs;
    return true;
  }
  if (now + 0.45 < pace.t) return false;
  pace.t += intervalMs;
  if (pace.t < now) pace.t = now + intervalMs;
  return true;
}
