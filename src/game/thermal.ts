import {
  HEAT_SAVE_STORAGE_KEY,
  MINIMAP_HZ,
  MOBILE_CAMERA_FAR,
  MOBILE_DPR_CAP,
  MOBILE_DPR_FLOOR,
  MOBILE_FPS_CAP,
  MOBILE_HEATSAVE_FPS_CAP,
  MOBILE_IDLE_FPS_CAP,
  MOBILE_SIM_HZ,
  PC_CAMERA_FAR,
  PC_DPR_CAP,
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
  if (!isMobileGpu()) return PC_DPR_CAP;
  if (heatSave || adaptiveFloor) return MOBILE_DPR_FLOOR;
  return MOBILE_DPR_CAP;
}

export function mobileCameraFar(): number {
  return isMobileGpu() ? MOBILE_CAMERA_FAR : PC_CAMERA_FAR;
}

export function simIntervalMs(idleSim: boolean): number {
  if (!isMobileGpu()) return 0;
  return 1000 / (idleSim ? MOBILE_IDLE_FPS_CAP : MOBILE_SIM_HZ);
}

export function renderIntervalMs(idleRender: boolean, heatSave: boolean): number {
  if (!isMobileGpu()) return 0;
  if (idleRender) return 1000 / MOBILE_IDLE_FPS_CAP;
  return 1000 / (heatSave ? MOBILE_HEATSAVE_FPS_CAP : MOBILE_FPS_CAP);
}

export function hudIntervalMs(): number {
  return isMobileGpu() ? 1000 / MINIMAP_HZ : 0;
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
