import * as THREE from "three";
import type { SurfaceSet } from "../game/textures";

export type GuideTheme = "village" | "desert" | "mine" | "ice";

const SIZE = 256;

function asTexture(canvas: HTMLCanvasElement, color: boolean): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function paint(draw: (ctx: CanvasRenderingContext2D, size: number) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx, SIZE);
  return canvas;
}

export function guideAsphalt(): SurfaceSet {
  const albedo = paint((ctx, size) => {
    ctx.fillStyle = "#4A4F57";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#5C626B";
    ctx.fillRect(size * 0.28, 0, size * 0.1, size);
    ctx.fillRect(size * 0.62, 0, size * 0.1, size);
    ctx.fillStyle = "#32363C";
    ctx.fillRect(0, 0, size * 0.07, size);
    ctx.fillRect(size * 0.93, 0, size * 0.07, size);
    ctx.fillStyle = "#F2F4F7";
    for (let y = 0; y < size; y += 48) {
      ctx.fillRect(size * 0.47, y, size * 0.06, 26);
    }
  });
  const rough = paint((ctx, size) => {
    ctx.fillStyle = "#9aa0a8";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#6a7078";
    for (let y = 0; y < size; y += 48) ctx.fillRect(size * 0.47, y, size * 0.06, 26);
  });
  const bump = paint((ctx, size) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);
  });
  return {
    albedo: asTexture(albedo, true),
    roughness: asTexture(rough, false),
    bump: asTexture(bump, false),
  };
}

export function guideCurb(theme: GuideTheme): THREE.CanvasTexture {
  const pair =
    theme === "village" ? ["#D94A38", "#FFFFFF"] :
    theme === "desert" ? ["#E57A44", "#F7E3A8"] :
    theme === "mine" ? ["#2B303A", "#00E5FF"] :
    ["#E8F4FF", "#7EB6D9"];
  return asTexture(paint((ctx, size) => {
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = pair[i % 2];
      ctx.fillRect((i * size) / 8, 0, size / 8, size);
    }
    if (theme === "mine") {
      ctx.fillStyle = "#FFB300";
      ctx.fillRect(0, size * 0.42, size, size * 0.12);
    }
  }), true);
}

export function guideBarrier(theme: GuideTheme): THREE.CanvasTexture {
  const fill = theme === "mine" ? "#2B303A" : theme === "desert" ? "#E57A44" : theme === "village" ? "#D94A38" : "#8FB8D4";
  const stripe = theme === "mine" ? "#00E5FF" : theme === "desert" ? "#F7E3A8" : "#FFFFFF";
  return asTexture(paint((ctx, size) => {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = stripe;
    ctx.fillRect(0, size * 0.38, size, size * 0.18);
    if (theme === "mine") {
      ctx.fillStyle = "#FFB300";
      ctx.fillRect(0, size * 0.62, size, size * 0.08);
    }
  }), true);
}

export function chevronBanner(left: boolean, theme: GuideTheme): THREE.CanvasTexture {
  const bg = theme === "mine" ? "#1A1D24" : "#1E222A";
  const fg = theme === "mine" ? "#00E5FF" : "#F1C40F";
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = fg;
    ctx.font = "900 42px Arial Black, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(left ? "<<<" : ">>>", 128, 34);
  }
  const texture = asTexture(canvas, true);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(2, 1);
  return texture;
}

export function blobShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    gradient.addColorStop(0, "rgba(18, 22, 28, 0.55)");
    gradient.addColorStop(0.55, "rgba(18, 22, 28, 0.22)");
    gradient.addColorStop(1, "rgba(18, 22, 28, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function themeFromTrack(id: string): GuideTheme {
  if (id === "mine") return "mine";
  if (id === "forest") return "desert";
  if (id === "ice") return "ice";
  return "village";
}
