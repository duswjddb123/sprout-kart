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

function grayRoad(fill: string, wear: string, edge: string, plank = false): SurfaceSet {
  const albedo = paint((ctx, size) => {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = wear;
    if (plank) {
      for (let y = 0; y < size; y += 28) ctx.fillRect(0, y, size, 10);
    } else {
      ctx.fillRect(size * 0.28, 0, size * 0.1, size);
      ctx.fillRect(size * 0.62, 0, size * 0.1, size);
    }
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, size * 0.07, size);
    ctx.fillRect(size * 0.93, 0, size * 0.07, size);
    ctx.fillStyle = "#F2F4F7";
    for (let y = 0; y < size; y += 48) ctx.fillRect(size * 0.47, y, size * 0.06, 26);
  });
  const rough = paint((ctx, size) => {
    ctx.fillStyle = "#9aa0a8";
    ctx.fillRect(0, 0, size, size);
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

export function guideStone(): SurfaceSet {
  return grayRoad("#4A4F57", "#5C626B", "#32363C");
}

export function guideDirt(): SurfaceSet {
  return grayRoad("#4C5156", "#5A5F64", "#34383C");
}

/** 인더스트리얼 시티 갓길: 콘크리트 블록 톤. */
export function villageIndustrialShoulder(): SurfaceSet {
  return grayRoad("#6B7280", "#7C8594", "#4B5563");
}

/** 문라이트 빌리지 돌바닥: PNG 로드 전에도 청회 석재 톤을 유지한다. */
export function iceCobbleFallback(): SurfaceSet {
  const albedo = paint((ctx, size) => {
    ctx.fillStyle = "#5C6570";
    ctx.fillRect(0, 0, size, size);
    const cell = 32;
    for (let y = 0; y < size; y += cell) {
      const shift = ((y / cell) % 2) * (cell * 0.5);
      for (let x = -cell; x < size; x += cell) {
        ctx.fillStyle = ((x + y) / cell) % 2 === 0 ? "#6A7380" : "#545C68";
        ctx.fillRect(x + shift + 2, y + 2, cell - 4, cell - 4);
      }
    }
    ctx.fillStyle = "#F2F4F7";
    for (let y = 0; y < size; y += 48) ctx.fillRect(size * 0.47, y, size * 0.06, 26);
  });
  const rough = paint((ctx, size) => {
    ctx.fillStyle = "#8a9098";
    ctx.fillRect(0, 0, size, size);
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

export function iceSidewalk(): SurfaceSet {
  return grayRoad("#4E5662", "#5C6570", "#3A414C");
}

/** 인더스트리얼 시티 전용: 차분한 도시 아스팔트 + 또렷한 흰 중앙 점선. */
export function villageIndustrialAsphalt(): SurfaceSet {
  const albedo = paint((ctx, size) => {
    ctx.fillStyle = "#4B5563";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#5C6470";
    ctx.fillRect(size * 0.27, 0, size * 0.11, size);
    ctx.fillRect(size * 0.62, 0, size * 0.11, size);
    ctx.fillStyle = "#3F4650";
    ctx.fillRect(0, 0, size * 0.08, size);
    ctx.fillRect(size * 0.92, 0, size * 0.08, size);
    ctx.fillStyle = "#D6D3C9";
    ctx.fillRect(0, 0, size * 0.035, size);
    ctx.fillRect(size * 0.965, 0, size * 0.035, size);
    ctx.fillStyle = "#F8FAFC";
    for (let y = 0; y < size; y += 48) {
      ctx.fillRect(size * 0.47, y, size * 0.06, 26);
    }
  });
  const rough = paint((ctx, size) => {
    ctx.fillStyle = "#8d949e";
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

/** 튜토리얼 전용: 아이템 가독성(#4A4F57 계열 고대비 회색)을 지키면서 아기자기한 중세 돌길 질감을 살린다. */
export function villageCobble(): SurfaceSet {
  const albedo = paint((ctx, size) => {
    ctx.fillStyle = "#525862";
    ctx.fillRect(0, 0, size, size);
    const rows = 8;
    const cols = 6;
    const cellH = size / rows;
    const cellW = size / cols;
    for (let r = 0; r < rows; r += 1) {
      const shift = (r % 2) * (cellW * 0.5);
      for (let c = -1; c <= cols; c += 1) {
        const x = c * cellW + shift;
        const y = r * cellH;
        const tone = (r * 3 + c * 5) % 3;
        ctx.fillStyle = tone === 0 ? "#5A606B" : tone === 1 ? "#545A64" : "#606772";
        ctx.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);
      }
    }
    ctx.fillStyle = "#3E434B";
    for (let r = 0; r <= rows; r += 1) {
      ctx.fillRect(0, r * cellH - 1, size, 2);
    }
    ctx.fillStyle = "#32363C";
    ctx.fillRect(0, 0, size * 0.07, size);
    ctx.fillRect(size * 0.93, 0, size * 0.07, size);
    ctx.fillStyle = "#F2F4F7";
    for (let y = 0; y < size; y += 48) {
      ctx.fillRect(size * 0.47, y, size * 0.06, 26);
    }
  });
  const rough = paint((ctx, size) => {
    ctx.fillStyle = "#949aa3";
    ctx.fillRect(0, 0, size, size);
  });
  const bump = paint((ctx, size) => {
    ctx.fillStyle = "#828282";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#686868";
    const rows = 8;
    const cellH = size / rows;
    for (let r = 0; r <= rows; r += 1) ctx.fillRect(0, r * cellH - 1, size, 2);
  });
  return {
    albedo: asTexture(albedo, true),
    roughness: asTexture(rough, false),
    bump: asTexture(bump, false),
  };
}

export function guideWood(): SurfaceSet {
  const albedo = paint((ctx, size) => {
    ctx.fillStyle = "#4A4F57";
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 32) {
      ctx.fillStyle = "#5A564E";
      ctx.fillRect(0, y, size, 26);
      ctx.fillStyle = "#32363C";
      ctx.fillRect(0, y + 26, size, 6);
    }
    ctx.fillStyle = "#3A3E44";
    ctx.fillRect(0, 0, size * 0.07, size);
    ctx.fillRect(size * 0.93, 0, size * 0.07, size);
    ctx.fillStyle = "#F2F4F7";
    for (let y = 0; y < size; y += 48) ctx.fillRect(size * 0.47, y, size * 0.06, 26);
  });
  const rough = paint((ctx, size) => {
    ctx.fillStyle = "#9aa0a8";
    ctx.fillRect(0, 0, size, size);
  });
  const bump = paint((ctx, size) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#5a5a5a";
    for (let y = 0; y < size; y += 32) ctx.fillRect(0, y + 26, size, 6);
  });
  return {
    albedo: asTexture(albedo, true),
    roughness: asTexture(rough, false),
    bump: asTexture(bump, false),
  };
}

export function guideCurb(theme: GuideTheme, industrial = false): THREE.CanvasTexture {
  const pair =
    industrial ? ["#EAB308", "#9CA3AF"] :
    theme === "village" ? ["#D94A38", "#FFFFFF"] :
    theme === "desert" ? ["#1E9E52", "#F5F5F5", "#D9382E"] :
    theme === "mine" ? ["#242936", "#00E5FF"] :
    theme === "ice" ? ["#B83838", "#D8D5CE"] :
    ["#00D4FF", "#F5FBFF"];
  return asTexture(paint((ctx, size) => {
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = pair[i % pair.length];
      ctx.fillRect((i * size) / 8, 0, size / 8, size);
    }
    if (theme === "mine") {
      ctx.fillStyle = "#FFB300";
      ctx.fillRect(0, size * 0.42, size, size * 0.12);
    }
  }), true);
}

export function guideBarrier(theme: GuideTheme, industrial = false): THREE.CanvasTexture {
  const fill = industrial ? "#374151" : theme === "mine" ? "#242936" : theme === "desert" ? "#D96B38" : theme === "village" ? "#C84B52" : theme === "ice" ? "#4B463E" : "#1F4E78";
  const stripe = industrial ? "#F59E0B" : theme === "mine" ? "#00E5FF" : theme === "desert" ? "#FFE39F" : theme === "ice" ? "#D8D5CE" : "#FFF6E5";
  return asTexture(paint((ctx, size) => {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = stripe;
    ctx.fillRect(0, size * 0.36, size, size * 0.2);
    if (theme === "mine") {
      ctx.fillStyle = "#FFB300";
      ctx.fillRect(0, size * 0.62, size, size * 0.08);
    } else if (theme === "ice") {
      ctx.fillStyle = "#8A8174";
      ctx.fillRect(0, size * 0.62, size, size * 0.09);
    } else if (industrial) {
      ctx.fillStyle = "#E5E7EB";
      ctx.fillRect(0, size * 0.62, size, size * 0.07);
    } else if (theme === "village") {
      ctx.fillStyle = "#FFD166";
      ctx.fillRect(0, size * 0.62, size, size * 0.07);
    }
  }), true);
}

export function chevronBanner(left: boolean, theme: GuideTheme): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#111111";
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = "#F1C40F";
    for (let x = -64; x < 320; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 18, 0);
      ctx.lineTo(x + 18 - 64, 64);
      ctx.lineTo(x - 64, 64);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#111111";
    ctx.font = "900 42px Arial Black, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(left ? "<<<" : ">>>", 128, 34);
    ctx.fillStyle = theme === "mine" ? "#00E5FF" : theme === "desert" ? "#E57A44" : "#F1C40F";
    ctx.fillRect(0, 0, 256, 4);
    ctx.fillRect(0, 60, 256, 4);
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
