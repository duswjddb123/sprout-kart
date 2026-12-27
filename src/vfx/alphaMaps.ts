import * as THREE from "three";

function canvasTexture(draw: (ctx: CanvasRenderingContext2D, size: number) => void, size = 64): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  texture.premultiplyAlpha = false;
  return texture;
}

export function makeCircleAlphaMap(): THREE.CanvasTexture {
  return canvasTexture((ctx, size) => {
    const mid = size * 0.5;
    const gradient = ctx.createRadialGradient(mid, mid, size * 0.06, mid, mid, mid * 0.98);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.42, "rgba(255,255,255,0.72)");
    gradient.addColorStop(0.78, "rgba(255,255,255,0.18)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  });
}

export function makeFlameAlphaMap(): THREE.CanvasTexture {
  return canvasTexture((ctx, size) => {
    const mid = size * 0.5;
    const gradient = ctx.createRadialGradient(mid, size * 0.62, size * 0.04, mid, size * 0.48, size * 0.5);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.38, "rgba(255,255,255,0.7)");
    gradient.addColorStop(0.72, "rgba(255,255,255,0.16)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }, 64);
}

export const CIRCLE_ALPHA_MAP = makeCircleAlphaMap();
export const FLAME_ALPHA_MAP = makeFlameAlphaMap();
