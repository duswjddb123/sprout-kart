import * as THREE from "three";
import type { CharacterId } from "../config/constants";
import { vfxTime } from "../utils/vfxNoise";

export interface CharacterVfxPalette {
  base: number;
  core: number;
  /** RGBA channel of the baked pattern atlas. */
  channel: 0 | 1 | 2 | 3;
  /** UV scroll per second. */
  scroll: [number, number];
  /** UV repeat. */
  scale: [number, number];
  /** Swirl distortion amount. */
  warp: number;
}

export const CHARACTER_VFX: Record<CharacterId, CharacterVfxPalette> = {
  bear: { base: 0x38bdf8, core: 0xe0f2fe, channel: 0, scroll: [0.04, -0.22], scale: [2, 2], warp: 0.02 },
  hamster: { base: 0xfacc15, core: 0xf97316, channel: 1, scroll: [0.28, -0.55], scale: [1, 1.5], warp: 0.16 },
  bull: { base: 0xef4444, core: 0xfb923c, channel: 2, scroll: [-0.18, -0.7], scale: [2, 1.5], warp: 0.12 },
  tanuki: { base: 0x10b981, core: 0xa3e635, channel: 3, scroll: [0.65, -0.35], scale: [2, 1], warp: 0.08 },
};

const SIZE = 128;
let atlas: THREE.DataTexture | null = null;

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function wrap(i: number, n: number): number {
  return ((i % n) + n) % n;
}

function noise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = wrap(xi, period);
  const y0 = wrap(yi, period);
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const a = hash(x0, y0, seed);
  const b = hash(x1, y0, seed);
  const c = hash(x0, y1, seed);
  const d = hash(x1, y1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(u: number, v: number, period: number, seed: number): number {
  return noise(u * period, v * period, period, seed) * 0.65 + noise(u * period * 2, v * period * 2, period * 2, seed + 17) * 0.35;
}

/** Returns the distance gap between the two nearest tileable cell points. */
function cellField(period: number, seed: number): (u: number, v: number) => number {
  const pts = new Float32Array(period * period * 2);
  for (let y = 0; y < period; y += 1) {
    for (let x = 0; x < period; x += 1) {
      const i = (y * period + x) * 2;
      pts[i] = hash(x, y, seed);
      pts[i + 1] = hash(x, y, seed + 1);
    }
  }
  return (u, v) => {
    const x = u * period;
    const y = v * period;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    let d1 = 9;
    let d2 = 9;
    for (let oy = -1; oy <= 1; oy += 1) {
      const cy = yi + oy;
      const row = wrap(cy, period) * period;
      for (let ox = -1; ox <= 1; ox += 1) {
        const cx = xi + ox;
        const i = (row + wrap(cx, period)) * 2;
        const dx = cx + pts[i] - x;
        const dy = cy + pts[i + 1] - y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < d1) {
          d2 = d1;
          d1 = d;
        } else if (d < d2) d2 = d;
      }
    }
    return d2 - d1;
  };
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smooth(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

/** Once-baked tileable atlas: R frost, G swirl flame, B plasma, A wind and leaves. */
export function characterNoiseTexture(): THREE.DataTexture {
  if (atlas) return atlas;
  const data = new Uint8Array(SIZE * SIZE * 4);
  const tau = Math.PI * 2;
  const coarse = cellField(6, 11);
  const fine = cellField(12, 23);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const u = (x + 0.5) / SIZE;
      const v = (y + 0.5) / SIZE;
      const i = (y * SIZE + x) * 4;

      const frostEdge = 1 - smooth(0.0, 0.16, coarse(u, v));
      const frostFine = 1 - smooth(0.0, 0.1, fine(u, v));
      const frost = clamp01(fbm(u, v, 4, 5) * 0.55 + frostEdge * 0.6 + frostFine * 0.3);

      const swirlW = fbm(u, v, 3, 41);
      const swirl = 0.5 + 0.5 * Math.sin((u * 2 + v * 3 + swirlW * 2.4) * tau);
      const flame = fbm(u + swirlW * 0.25, v * 1, 6, 53);
      const amber = clamp01(swirl * 0.45 + smooth(0.25, 0.75, flame) * 0.65);

      const plasmaW = fbm(u, v, 4, 67);
      const plasmaN = fbm(u + plasmaW * 0.4, v - plasmaW * 0.3, 5, 71);
      const ridge = 1 - Math.abs(plasmaN * 2 - 1);
      const plasma = clamp01(smooth(0.55, 1.0, ridge) * 0.75 + plasmaN * 0.45);

      const windW = fbm(u, v, 3, 83);
      const band = 0.5 + 0.5 * Math.sin((u * 1 + v * 4 + windW * 1.2) * tau);
      const leaf = smooth(0.62, 0.78, noise(u * 10, v * 10, 10, 89));
      const wind = clamp01(smooth(0.35, 0.95, band) * 0.6 + fbm(u, v, 6, 97) * 0.35 + leaf * 0.35);

      data[i] = Math.round(frost * 255);
      data[i + 1] = Math.round(amber * 255);
      data[i + 2] = Math.round(plasma * 255);
      data[i + 3] = Math.round(wind * 255);
    }
  }
  atlas = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  atlas.wrapS = THREE.RepeatWrapping;
  atlas.wrapT = THREE.RepeatWrapping;
  atlas.magFilter = THREE.LinearFilter;
  atlas.minFilter = THREE.LinearFilter;
  atlas.generateMipmaps = false;
  atlas.needsUpdate = true;
  return atlas;
}

export type CharacterVfxShape = "shell" | "trail" | "ring" | "spark" | "wave" | "flash" | "flame";

const SHAPE_ID: Record<CharacterVfxShape, number> = { shell: 0, trail: 1, ring: 2, spark: 3, wave: 4, flash: 5, flame: 6 };

export interface CharacterNoiseOptions {
  shape?: CharacterVfxShape;
  /** Use the core color as the material's base color. */
  core?: boolean;
  /** HDR multiplier. Defaults to the brightness of the material's current color. */
  boost?: number;
  strength?: number;
  rim?: number;
}

export interface CharacterNoiseHandle {
  setCharacter: (id: CharacterId) => void;
  setDissolve: (amount: number) => void;
}

const handles = new WeakMap<THREE.Material, CharacterNoiseHandle>();

export function characterNoiseOf(material: THREE.Material): CharacterNoiseHandle | undefined {
  return handles.get(material);
}

const CHAR_VERT_PARS = /* glsl */ `
varying vec2 vCharUv;
varying float vCharFace;
varying float vCharSeed;
`;

const CHAR_VERT = /* glsl */ `
vCharUv = uv;
#ifdef USE_INSTANCING
vCharSeed = fract(float(gl_InstanceID) * 0.618);
#else
vCharSeed = 0.0;
#endif
vec3 charN = normal;
#ifdef USE_INSTANCING
charN = mat3(instanceMatrix) * charN;
#endif
charN = normalMatrix * charN;
vCharFace = abs(dot(charN / max(length(charN), 1e-5), normalize(-mvPosition.xyz)));
`;

const CHAR_FRAG_PARS = /* glsl */ `
uniform float uCharTime;
uniform sampler2D uCharNoise;
uniform vec4 uCharMask;
uniform vec3 uCharCore;
uniform vec4 uCharFlow;
uniform vec4 uCharLook;
uniform float uCharDissolve;
varying vec2 vCharUv;
varying float vCharFace;
varying float vCharSeed;
float charNoise(vec2 p) { return dot(texture2D(uCharNoise, p), uCharMask); }
`;

const CHAR_FRAG = /* glsl */ `
float charShape = uCharLook.w;
vec2 charUv = vCharUv;
if ((charShape > 1.5 && charShape < 2.5) || (charShape > 3.5 && charShape < 4.5)) {
  vec2 charC = vCharUv - 0.5;
  charUv = vec2(atan(charC.y, charC.x) * 0.15915494 + 0.5, length(charC) * 2.0);
}
vec2 charP = charUv * uCharFlow.zw + uCharFlow.xy * uCharTime + vec2(vCharSeed, vCharSeed * 1.7);
float charA = charNoise(charP);
float charB = charNoise(charP * 1.0 + vec2(charA * uCharLook.z + 0.37, 0.61 - uCharTime * 0.11));
float charN2 = clamp(charA * 0.62 + charB * 0.48, 0.0, 1.0);
float charK = smoothstep(0.28, 0.82, charN2);
float charRim = 1.0 - clamp(vCharFace, 0.0, 1.0);
charRim *= charRim;
float charStr = uCharLook.x;
vec3 charCol = diffuseColor.rgb * mix(1.0, 0.62 + charK * 0.7, charStr);
charCol = mix(charCol, uCharCore, smoothstep(0.62, 0.95, charN2) * 0.7 * charStr);
float charAlpha = mix(1.0, 0.5 + charK * 0.75, charStr);
if (charShape < 0.5) {
  charCol += uCharCore * charRim * uCharLook.y * (0.55 + charK * 0.6);
  charAlpha += charRim * uCharLook.y * 0.5;
} else if (charShape < 1.5) {
  float charSide = 1.0 - abs(vCharUv.x * 2.0 - 1.0);
  float charEnds = smoothstep(0.0, 0.18, vCharUv.y) * (1.0 - smoothstep(0.82, 1.0, vCharUv.y));
  charAlpha *= smoothstep(0.0, 0.55, charSide + (charN2 - 0.5) * 0.5) * charEnds;
  charCol = mix(charCol, uCharCore, smoothstep(0.6, 1.0, charSide) * 0.35);
} else if (charShape < 2.5) {
  charCol += uCharCore * charK * uCharLook.y * 0.35;
} else if (charShape > 5.5) {
  float charAlong = clamp(vCharUv.y, 0.0, 1.0);
  float charBody = clamp(vCharFace, 0.0, 1.0) * (0.4 + charAlong * 0.75) + (charN2 - 0.5) * (1.1 - charAlong * 0.75);
  charAlpha = smoothstep(0.18, 0.5, charBody) * smoothstep(0.0, 0.28, charAlong - (charN2 - 0.5) * 0.3);
  charCol = mix(charCol, uCharCore, smoothstep(0.62, 1.0, charBody) * 0.7);
} else if (charShape > 4.5) {
  float charGlow = pow(1.0 - clamp(vCharFace, 0.0, 1.0), 1.6);
  charCol = mix(charCol, uCharCore, charGlow * 0.6);
  charAlpha = (0.12 + charGlow * 1.3) * (0.55 + charK * 0.8);
} else if (charShape > 3.5) {
  float charEdgeT = clamp((charUv.y - 0.62) / 0.38, 0.0, 1.0);
  float charBand = clamp(charEdgeT + (charN2 - 0.5) * 0.3, 0.0, 1.0);
  float charWave = sin(charBand * 3.14159265) * sin(charEdgeT * 3.14159265);
  charAlpha *= charWave * charWave;
  charCol += uCharCore * charWave * uCharLook.y * 0.4;
} else {
  charCol += uCharCore * (1.0 - charRim) * 0.25;
  charAlpha *= 0.35 + clamp(vCharFace, 0.0, 1.0) * 0.9;
}
if (uCharDissolve > 0.0) {
  float charCut = uCharDissolve * 1.1 - 0.05;
  float charKeep = smoothstep(charCut, charCut + 0.08, charN2);
  float charEdge = charKeep * (1.0 - smoothstep(charCut + 0.08, charCut + 0.22, charN2));
  charCol += uCharCore * charEdge * 1.2;
  charAlpha *= charKeep;
}
diffuseColor.rgb = charCol;
diffuseColor.a = clamp(diffuseColor.a * charAlpha, 0.0, 1.0);
`;

/** Applies a character's baked noise pattern, palette and fresnel rim to a transparent basic material. */
export function applyCharacterNoise<T extends THREE.MeshBasicMaterial>(material: T, id: CharacterId, options: CharacterNoiseOptions = {}): T {
  const current = material.color;
  const boost = options.boost ?? Math.max(1, Math.min(2.2, Math.max(current.r, current.g, current.b)));
  const useCore = options.core === true;
  const mask = { value: new THREE.Vector4() };
  const core = { value: new THREE.Color() };
  const flow = { value: new THREE.Vector4() };
  const look = { value: new THREE.Vector4(options.strength ?? 0.85, options.rim ?? 0.55, 0, SHAPE_ID[options.shape ?? "shell"]) };
  const dissolve = { value: 0 };
  const handle: CharacterNoiseHandle = {
    setCharacter(next) {
      const p = CHARACTER_VFX[next];
      mask.value.set(p.channel === 0 ? 1 : 0, p.channel === 1 ? 1 : 0, p.channel === 2 ? 1 : 0, p.channel === 3 ? 1 : 0);
      material.color.setHex(useCore ? p.core : p.base).multiplyScalar(boost);
      core.value.setHex(useCore ? p.base : p.core).multiplyScalar(boost * 1.15);
      flow.value.set(p.scroll[0], p.scroll[1], p.scale[0], p.scale[1]);
      look.value.z = p.warp;
    },
    setDissolve(amount) {
      dissolve.value = amount;
    },
  };
  handle.setCharacter(id);
  material.transparent = true;
  material.depthWrite = false;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCharTime = vfxTime;
    shader.uniforms.uCharNoise = { value: characterNoiseTexture() };
    shader.uniforms.uCharMask = mask;
    shader.uniforms.uCharCore = core;
    shader.uniforms.uCharFlow = flow;
    shader.uniforms.uCharLook = look;
    shader.uniforms.uCharDissolve = dissolve;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${CHAR_VERT_PARS}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n${CHAR_VERT}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${CHAR_FRAG_PARS}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${CHAR_FRAG}`);
  };
  material.customProgramCacheKey = () => "character-vfx-noise";
  material.needsUpdate = true;
  handles.set(material, handle);
  return material;
}

/** Adds the character's noise pattern and fresnel rim to an opaque emissive surface. */
export function applyCharacterEmissive(material: THREE.MeshStandardMaterial, id: CharacterId, strength = 0.5): THREE.MeshStandardMaterial {
  const p = CHARACTER_VFX[id];
  const mask = { value: new THREE.Vector4(p.channel === 0 ? 1 : 0, p.channel === 1 ? 1 : 0, p.channel === 2 ? 1 : 0, p.channel === 3 ? 1 : 0) };
  const core = { value: new THREE.Color(p.core) };
  const flow = { value: new THREE.Vector4(p.scroll[0], p.scroll[1], p.scale[0], p.scale[1]) };
  const look = { value: new THREE.Vector4(strength, 0.6, p.warp, 0) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCharTime = vfxTime;
    shader.uniforms.uCharNoise = { value: characterNoiseTexture() };
    shader.uniforms.uCharMask = mask;
    shader.uniforms.uCharCore = core;
    shader.uniforms.uCharFlow = flow;
    shader.uniforms.uCharLook = look;
    shader.uniforms.uCharDissolve = { value: 0 };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${CHAR_VERT_PARS}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n${CHAR_VERT}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${CHAR_FRAG_PARS}`)
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        vec2 charP = vCharUv * uCharFlow.zw + uCharFlow.xy * uCharTime;
        float charN2 = charNoise(charP + vec2(charNoise(charP * 0.5) * uCharLook.z, 0.0));
        float charK = smoothstep(0.35, 0.85, charN2);
        float charRim = 1.0 - clamp(vCharFace, 0.0, 1.0);
        totalEmissiveRadiance = totalEmissiveRadiance * (0.6 + charK * 0.8) + uCharCore * (charK * 0.6 + charRim * charRim) * uCharLook.x;`,
      );
  };
  material.customProgramCacheKey = () => "character-vfx-emissive";
  material.needsUpdate = true;
  return material;
}

/** Tints a point cloud with the character palette and modulates each sprite with the character noise. */
export function applyCharacterPoints(material: THREE.PointsMaterial, id: CharacterId, core = false): THREE.PointsMaterial {
  const p = CHARACTER_VFX[id];
  material.color.setHex(core ? p.core : p.base);
  material.transparent = true;
  material.depthWrite = false;
  const mask = { value: new THREE.Vector4(p.channel === 0 ? 1 : 0, p.channel === 1 ? 1 : 0, p.channel === 2 ? 1 : 0, p.channel === 3 ? 1 : 0) };
  const accent = { value: new THREE.Color(core ? p.base : p.core) };
  const flow = { value: new THREE.Vector2(p.scroll[0], p.scroll[1]) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCharTime = vfxTime;
    shader.uniforms.uCharNoise = { value: characterNoiseTexture() };
    shader.uniforms.uCharMask = mask;
    shader.uniforms.uCharCore = accent;
    shader.uniforms.uCharScroll = flow;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vCharSeed;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCharSeed = fract(float(gl_VertexID) * 0.618);");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uCharTime;\nuniform sampler2D uCharNoise;\nuniform vec4 uCharMask;\nuniform vec3 uCharCore;\nuniform vec2 uCharScroll;\nvarying float vCharSeed;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float charN2 = dot(texture2D(uCharNoise, gl_PointCoord * 0.5 + vec2(vCharSeed, vCharSeed * 1.7) + uCharScroll * uCharTime), uCharMask);
        float charK = smoothstep(0.3, 0.8, charN2);
        diffuseColor.rgb = mix(diffuseColor.rgb, uCharCore, charK * 0.6);
        diffuseColor.a *= 0.6 + charK * 0.6;
        diffuseColor.a *= 1.0 - smoothstep(0.35, 0.5, length(gl_PointCoord - 0.5));`,
      );
  };
  material.customProgramCacheKey = () => "character-vfx-points";
  material.needsUpdate = true;
  return material;
}

/** Recolors every basic mesh, line and point material under root with the character palette and noise. */
export function styleCharacterVfx(root: THREE.Object3D, id: CharacterId): void {
  const p = CHARACTER_VFX[id];
  const seen = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    const material = mesh.material as THREE.Material | undefined;
    if (!material || Array.isArray(material) || seen.has(material)) return;
    seen.add(material);
    if (handles.has(material)) return;
    const basic = material as THREE.MeshBasicMaterial;
    if (!basic.color) return;
    const c = basic.color;
    const peak = Math.max(c.r, c.g, c.b, 1e-4);
    const low = Math.min(c.r, c.g, c.b);
    // Pale or warm accents become the core color; saturated parts take the base color.
    const warm = id === "bull" ? c.g / peak > 0.3 : id === "hamster" ? c.g / peak < 0.3 : false;
    const pale = low / peak > 0.35 || warm;
    if (basic.isMeshBasicMaterial) {
      const key = basic.customProgramCacheKey();
      if (!basic.transparent || (key !== THREE.Material.prototype.onBeforeCompile.toString() && !key.startsWith("vfx-noise-"))) {
        c.setHex(pale ? p.core : p.base).multiplyScalar(Math.max(1, Math.min(2.2, peak)));
        return;
      }
      const type = mesh.geometry?.type;
      const shape: CharacterVfxShape = type === "PlaneGeometry" ? "trail" : type === "RingGeometry" || type === "CircleGeometry" ? "ring" : "shell";
      if (shape === "trail") basic.map = null;
      applyCharacterNoise(basic, id, { shape, core: pale });
    } else if ((material as THREE.LineBasicMaterial).isLineBasicMaterial || (material as THREE.PointsMaterial).isPointsMaterial) {
      c.setHex(pale ? p.core : p.base).multiplyScalar(Math.max(1, Math.min(2.4, peak)));
      if (material.transparent) material.depthWrite = false;
    }
  });
}
