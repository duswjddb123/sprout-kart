import { textureAnisotropy } from "./thermal";
import * as THREE from "three";

export interface SurfaceSet {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  emissive?: THREE.CanvasTexture;
}

const SIZE = 256;

function hash(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise(x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0);
  const b = hash(x0 + 1, y0);
  const c = hash(x0, y0 + 1);
  const d = hash(x0 + 1, y0 + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm(x: number, y: number): number {
  return noise(x, y) * 0.55 + noise(x * 2.05, y * 2.05) * 0.28 + noise(x * 4.2, y * 4.2) * 0.17;
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function paintField(draw: (x: number, y: number) => [number, number, number]): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const image = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const [r, g, b] = draw(x / SIZE, y / SIZE);
      const index = (y * SIZE + x) * 4;
      image.data[index] = clampByte(r);
      image.data[index + 1] = clampByte(g);
      image.data[index + 2] = clampByte(b);
      image.data[index + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function asTexture(canvas: HTMLCanvasElement, color: boolean): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = textureAnisotropy();
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return texture;
}

function pack(
  albedo: (x: number, y: number) => [number, number, number],
  rough: (x: number, y: number) => number,
  bump: (x: number, y: number) => number,
  glow?: (x: number, y: number) => [number, number, number],
): SurfaceSet {
  const set: SurfaceSet = {
    albedo: asTexture(paintField(albedo), true),
    roughness: asTexture(paintField((x, y) => {
      const value = rough(x, y);
      return [value, value, value];
    }), false),
    bump: asTexture(paintField((x, y) => {
      const value = bump(x, y);
      return [value, value, value];
    }), false),
  };
  if (glow) set.emissive = asTexture(paintField(glow), true);
  return set;
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function charcoalAsphalt(): SurfaceSet {
  return pack(
    (x, y) => {
      const grain = fbm(x * 28, y * 28);
      const pebble = noise(x * 90, y * 70);
      let r = mix(58, 74, grain) + pebble * 6;
      let g = mix(62, 78, grain) + pebble * 5;
      let b = mix(70, 86, grain) + pebble * 4;
      const lane = Math.abs(x - 0.32) < 0.045 || Math.abs(x - 0.68) < 0.045;
      if (lane) {
        r *= 0.9;
        g *= 0.9;
        b *= 0.9;
      }
      const shoulder = x < 0.07 || x > 0.93;
      const yellow = x < 0.045 || x > 0.955;
      const dash = x > 0.47 && x < 0.53 && Math.floor(y * 10) % 2 === 0;
      if (dash || (shoulder && !yellow)) return [246, 248, 250];
      if (yellow) return [255, 214, 48];
      return [r, g, b];
    },
    (x, y) => {
      const dash = x > 0.47 && x < 0.53 && Math.floor(y * 10) % 2 === 0;
      return dash ? 70 : 148 + fbm(x * 12, y * 12) * 36;
    },
    (x, y) => 118 + noise(x * 80, y * 80) * 46 + (x < 0.08 || x > 0.92 ? 28 : 0),
  );
}

export function deckConcrete(): SurfaceSet {
  return pack(
    (x, y) => {
      const seam = Math.abs((x * 4) % 1) < 0.035 || Math.abs((y * 6) % 1) < 0.03;
      if (seam) return [42, 50, 64];
      const n = fbm(x * 14, y * 14);
      let r = mix(62, 78, n);
      let g = mix(72, 90, n);
      let b = mix(90, 110, n);
      if (x < 0.06) return [48, 230, 220];
      if (x > 0.94) return [255, 214, 64];
      return [r, g, b];
    },
    (x, y) => (Math.abs((x * 4) % 1) < 0.035 || Math.abs((y * 6) % 1) < 0.03 ? 210 : 120),
    (x, y) => 90 + noise(x * 40, y * 40) * 40 + (Math.abs((y * 6) % 1) < 0.03 ? 50 : 0),
    (x) => (x < 0.05 || x > 0.95 ? [40, 220, 210] : [0, 0, 0]),
  );
}

export function tunnelEpoxy(): SurfaceSet {
  return pack(
    (x, y) => {
      const n = fbm(x * 16, y * 16);
      let r = mix(28, 40, n);
      let g = mix(36, 48, n);
      let b = mix(50, 66, n);
      if (x < 0.055 || x > 0.945) return [70, 255, 230];
      if (x > 0.48 && x < 0.52 && Math.floor(y * 12) % 2 === 0) return [180, 255, 245];
      return [r, g, b];
    },
    () => 90,
    (x, y) => 100 + noise(x * 50, y * 50) * 30,
    (x) => (x < 0.06 || x > 0.94 ? [40, 255, 220] : [0, 0, 0]),
  );
}

export function pitSlate(): SurfaceSet {
  return pack(
    (x, y) => {
      const tile = (Math.floor(x * 6) + Math.floor(y * 6)) % 2 === 0;
      const n = noise(x * 22, y * 22) * 10;
      let r = (tile ? 78 : 88) + n;
      let g = (tile ? 86 : 96) + n;
      let b = (tile ? 98 : 110) + n;
      const chevron = Math.abs(((x * 0.35 + y) * 8) % 1 - 0.5) < 0.16 && x > 0.28 && x < 0.72;
      if (chevron) return [48, 230, 196];
      if (x < 0.05 || x > 0.95) return [255, 214, 64];
      return [r, g, b];
    },
    (x, y) => (Math.abs(((x * 0.35 + y) * 8) % 1 - 0.5) < 0.16 ? 70 : 160),
    (x, y) => 110 + noise(x * 30, y * 30) * 28,
    (x, y) => {
      const chevron = Math.abs(((x * 0.35 + y) * 8) % 1 - 0.5) < 0.14 && x > 0.3 && x < 0.7;
      return chevron ? [40, 255, 210] : [0, 0, 0];
    },
  );
}

export function desertAsphalt(): SurfaceSet {
  return pack(
    (x, y) => {
      const grain = fbm(x * 28, y * 28);
      const pebble = noise(x * 90, y * 70);
      let r = mix(28, 40, grain) + pebble * 8;
      let g = mix(28, 38, grain) + pebble * 6;
      let b = mix(30, 38, grain);
      const edge = x < 0.045 || x > 0.955;
      const dash = x > 0.47 && x < 0.53 && (Math.floor(y * 14) % 2 === 0);
      if (edge || dash) {
        r = 246;
        g = 248;
        b = 250;
      }
      const skid = Math.abs(x - 0.32) < 0.03 || Math.abs(x - 0.68) < 0.025;
      if (skid && noise(y * 18, x * 4) > 0.35) {
        r *= 0.55;
        g *= 0.55;
        b *= 0.55;
      }
      if (x > 0.9) {
        const dust = (x - 0.9) / 0.1;
        r = mix(r, 90, dust * 0.25);
        g = mix(g, 74, dust * 0.25);
        b = mix(b, 58, dust * 0.25);
      }
      return [r, g, b];
    },
    (x, y) => {
      const skid = (Math.abs(x - 0.32) < 0.03 || Math.abs(x - 0.68) < 0.025) && noise(y * 18, 2) > 0.35;
      return skid ? 70 : 150 + fbm(x * 12, y * 12) * 40;
    },
    (x, y) => 118 + noise(x * 80, y * 80) * 50 + (x < 0.07 || x > 0.93 ? 30 : 0),
  );
}

export function desertDirt(): SurfaceSet {
  return pack(
    (x, y) => {
      const dune = fbm(x * 6, y * 10);
      const pebble = noise(x * 50, y * 46);
      let r = mix(176, 214, dune) + pebble * 16;
      let g = mix(112, 146, dune) + pebble * 8;
      let b = mix(62, 84, dune);
      const rut = Math.abs(x - 0.34) < 0.06 || Math.abs(x - 0.66) < 0.06;
      if (rut) {
        r *= 0.72;
        g *= 0.7;
        b *= 0.68;
      }
      return [r, g, b];
    },
    () => 235,
    (x, y) => {
      const rut = Math.abs(x - 0.34) < 0.06 || Math.abs(x - 0.66) < 0.06;
      return (rut ? 70 : 150) + noise(x * 40, y * 36) * 40;
    },
  );
}

export function seaAsphalt(): SurfaceSet {
  return pack(
    (x, y) => {
      const grain = fbm(x * 22, y * 22);
      const wet = noise(x * 6, y * 4) > 0.72;
      let r = mix(28, 44, grain);
      let g = mix(40, 58, grain);
      let b = mix(52, 70, grain);
      if (wet) {
        r -= 28;
        g -= 18;
        b -= 8;
      }
      if (x < 0.045 || x > 0.955 || (x > 0.47 && x < 0.53 && Math.floor(y * 14) % 2 === 0)) {
        r = 236;
        g = 240;
        b = 244;
      }
      return [r, g, b];
    },
    (x, y) => (noise(x * 6, y * 4) > 0.72 ? 28 : 170),
    (x, y) => 130 + noise(x * 60, y * 60) * 28,
  );
}

export function seaWood(): SurfaceSet {
  return pack(
    (x, y) => {
      const plank = Math.floor(x * 8);
      const seam = (x * 8) % 1 < 0.06;
      const grain = fbm(x * 4, y * 30 + plank);
      const tone = 0.85 + (plank % 3) * 0.08;
      if (seam) return [92, 58, 34];
      return [168 * tone + grain * 28, 112 * tone + grain * 16, 62 * tone];
    },
    (x) => ((x * 8) % 1 < 0.06 ? 210 : 96),
    (x, y) => {
      const seam = (x * 8) % 1 < 0.06;
      return seam ? 40 : 150 + noise(x * 8, y * 48) * 36;
    },
  );
}

export function spacePlate(): SurfaceSet {
  return pack(
    (x, y) => {
      const seam = x < 0.03 || y < 0.03 || Math.abs((x * 4) % 1) < 0.035 || Math.abs((y * 4) % 1) < 0.035;
      if (seam) return [150, 170, 190];
      const n = fbm(x * 10, y * 10);
      return [18 + n * 14, 24 + n * 18, 58 + n * 20];
    },
    (x, y) => {
      const line = Math.abs(x - 0.5) < 0.015 || Math.abs((y * 6) % 1 - 0.5) < 0.02;
      return line ? 30 : 70;
    },
    (x, y) => {
      const seam = Math.abs((x * 4) % 1) < 0.035 || Math.abs((y * 4) % 1) < 0.035;
      return seam ? 60 : 150;
    },
    (x, y) => {
      const cyan = Math.abs(x - 0.18) < 0.012 || Math.abs(x - 0.82) < 0.012;
      const pink = Math.abs((y * 5) % 1 - 0.5) < 0.018 && x > 0.3 && x < 0.7;
      if (cyan) return [80, 255, 240];
      if (pink) return [255, 120, 210];
      return [0, 0, 0];
    },
  );
}

export function forestFloor(): SurfaceSet {
  return pack(
    (x, y) => {
      const moss = fbm(x * 8, y * 8);
      const pebble = noise(x * 46, y * 40);
      let r = mix(86, 120, moss);
      let g = mix(108, 78, moss);
      let b = mix(48, 42, moss);
      if (pebble > 0.72) {
        r += 30;
        g += 24;
        b += 16;
      }
      if (x < 0.05 || x > 0.95) {
        r = 220;
        g = 214;
        b = 180;
      }
      return [r, g, b];
    },
    () => 210,
    (x, y) => 100 + noise(x * 36, y * 30) * 80,
  );
}

export function sandRipple(): SurfaceSet {
  return pack(
    (x, y) => {
      const ripple = Math.sin((x * 10 + fbm(x * 3, y * 3) * 2) * Math.PI * 2);
      const t = ripple * 0.5 + 0.5;
      return [mix(214, 176, t), mix(176, 132, t), mix(104, 72, t)];
    },
    () => 240,
    (x, y) => 128 + Math.sin((x * 10 + fbm(x * 3, y * 3)) * Math.PI * 2) * 48,
  );
}

export function mossGround(): SurfaceSet {
  return pack(
    (x, y) => {
      const n = fbm(x * 5, y * 5);
      return [mix(70, 120, n), mix(120, 90, n), mix(48, 40, n)];
    },
    () => 230,
    (x, y) => 120 + fbm(x * 7, y * 7) * 50,
  );
}

export function pitFloor(_mint: boolean): SurfaceSet {
  return pitSlate();
}

export function glowPanel(): SurfaceSet {
  return pack(
    (x, y) => {
      const ring = Math.abs(Math.hypot(x - 0.5, y - 0.5) - 0.32);
      const core = Math.hypot(x - 0.5, y - 0.5) < 0.12;
      if (ring < 0.05 || core) return [255, 236, 140];
      return [255, 196, 60];
    },
    () => 40,
    (x, y) => (Math.abs(Math.hypot(x - 0.5, y - 0.5) - 0.32) < 0.05 ? 210 : 100),
    (x, y) => {
      const ring = Math.abs(Math.hypot(x - 0.5, y - 0.5) - 0.32) < 0.06;
      const core = Math.hypot(x - 0.5, y - 0.5) < 0.14;
      return ring || core ? [255, 230, 140] : [40, 20, 0];
    },
  );
}

export function barrierPaint(colors: [string, string, string]): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = colors[2];
    ctx.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? colors[0] : colors[1];
      ctx.fillRect(i * 32, 10, 32, 42);
    }
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillRect(0, 0, 256, 8);
    ctx.fillStyle = "rgba(20,24,30,0.28)";
    ctx.fillRect(0, 54, 256, 10);
  }
  return asTexture(canvas, true);
}

export function curbStripe(colors: [string, string, string]): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    colors.forEach((color, index) => {
      ctx.fillStyle = color;
      ctx.fillRect(index * 42, 0, 42, 32);
    });
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(0, 0, 128, 6);
  }
  return asTexture(canvas, true);
}

export function chevronSign(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#141414";
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = "#ffe14a";
    ctx.font = "900 78px Arial Black, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(">>>", 128, 68);
  }
  const texture = asTexture(canvas, true);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export function startGrid(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    for (let y = 0; y < 8; y += 1) {
      for (let x = 0; x < 16; x += 1) {
        ctx.fillStyle = (x + y) % 2 === 0 ? "#f4f1ea" : "#1c1c1c";
        ctx.fillRect(x * 32, y * 32, 32, 32);
      }
    }
    ctx.fillStyle = "rgba(80,70,60,0.18)";
    for (let i = 0; i < 40; i += 1) ctx.fillRect(Math.random() * 512, Math.random() * 256, 14, 3);
    ctx.font = "800 42px Arial Black, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let lane = 0; lane < 4; lane += 1) {
      ctx.fillStyle = lane % 2 === 0 ? "#ff4d4d" : "#1f6fe5";
      ctx.fillText(String(lane + 1), 64 + lane * 128, 48);
    }
  }
  const texture = asTexture(canvas, true);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export function awningLabel(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#f4f7fb";
    ctx.fillRect(0, 0, 1024, 256);
    ctx.fillStyle = "#ff3b30";
    ctx.fillRect(0, 0, 1024, 28);
    ctx.fillRect(0, 228, 1024, 28);
    ctx.fillStyle = "#24180f";
    ctx.font = "800 92px Malgun Gothic, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("선수 교체!", 512, 132);
  }
  const texture = asTexture(canvas, true);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export function listTextures(set: SurfaceSet): THREE.Texture[] {
  const textures = [set.albedo, set.roughness, set.bump];
  if (set.emissive) textures.push(set.emissive);
  return textures;
}

export function surfaceMaterial(set: SurfaceSet, options: {
  bumpScale?: number;
  metalness?: number;
  roughness?: number;
  envMapIntensity?: number;
  emissiveIntensity?: number;
}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: set.albedo,
    roughnessMap: set.roughness,
    bumpMap: set.bump,
    bumpScale: options.bumpScale ?? 0.2,
    roughness: options.roughness ?? 1,
    metalness: options.metalness ?? 0,
    emissive: set.emissive ? 0xffffff : 0x000000,
    emissiveMap: set.emissive,
    emissiveIntensity: set.emissive ? options.emissiveIntensity ?? 1 : 0,
    envMapIntensity: options.envMapIntensity ?? 0.45,
    transparent: false,
    opacity: 1,
    depthWrite: true,
    depthTest: true,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

export type SignKind = "left" | "right" | "hard-left" | "hard-right" | "pit-in" | "track-out" | "straight" | "cross";

export function directionSignTexture(kind: SignKind): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const pit = kind === "pit-in" || kind === "track-out" || kind === "straight";
    const cross = kind === "cross";
    ctx.fillStyle = pit ? "#12c2b0" : cross ? "#ff8a1f" : "#FFD600";
    ctx.fillRect(0, 0, 768, 384);
    ctx.lineWidth = 28;
    ctx.strokeStyle = cross ? "#d01212" : "#111111";
    ctx.strokeRect(16, 16, 736, 352);
    ctx.fillStyle = pit ? "#ffffff" : "#111111";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 148px Arial Black, Arial";
    const glyph = kind === "left" || kind === "hard-left"
      ? "<<<"
      : kind === "right" || kind === "hard-right"
        ? ">>>"
        : kind === "pit-in"
          ? "PIT IN ↗"
          : kind === "track-out"
            ? "TRACK OUT →"
            : kind === "straight"
              ? "본선 직진 ↑"
              : "교차로 ↑";
    ctx.fillText(glyph, 384, pit || cross ? 168 : 176);
    ctx.font = "800 52px Malgun Gothic, Arial";
    const caption = kind === "left" ? "좌회전" : kind === "right" ? "우회전" : kind === "hard-left" || kind === "hard-right" ? "급커브!" : "";
    if (caption) ctx.fillText(caption, 384, 300);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = textureAnisotropy();
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export function roadArrowTexture(kind: "up" | "left" | "right", fill: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#2c3340";
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = fill;
    ctx.beginPath();
    if (kind === "up") {
      ctx.moveTo(128, 18);
      ctx.lineTo(214, 118);
      ctx.lineTo(164, 118);
      ctx.lineTo(164, 236);
      ctx.lineTo(92, 236);
      ctx.lineTo(92, 118);
      ctx.lineTo(42, 118);
    } else if (kind === "left") {
      ctx.moveTo(28, 128);
      ctx.lineTo(128, 36);
      ctx.lineTo(128, 88);
      ctx.lineTo(228, 88);
      ctx.lineTo(228, 168);
      ctx.lineTo(128, 168);
      ctx.lineTo(128, 220);
    } else {
      ctx.moveTo(228, 128);
      ctx.lineTo(128, 36);
      ctx.lineTo(128, 88);
      ctx.lineTo(28, 88);
      ctx.lineTo(28, 168);
      ctx.lineTo(128, 168);
      ctx.lineTo(128, 220);
    }
    ctx.closePath();
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  // alignRoadDecal seats the plane with local +Y opposite the driving tangent so the
  // face points up. Default CanvasTexture flipY maps the arrow tip onto that +Y, which
  // aims every floor arrow backward. Keep left/right and flip only V.
  texture.flipY = false;
  return texture;
}
