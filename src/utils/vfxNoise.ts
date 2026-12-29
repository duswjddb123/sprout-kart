import * as THREE from "three";

/** One shared clock for every procedural VFX and pit-tunnel shader. */
export const vfxTime: { value: number } = { value: 0 };

export function updateVfxNoiseTime(time: number): void {
  vfxTime.value = time % 1200;
}

/** Samples a once-baked tiling fbm texture instead of computing octaves per pixel. */
export const VFX_NOISE_GLSL = /* glsl */ `
uniform sampler2D uVfxNoise;
float vfxFbm2(vec2 p) {
  return texture2D(uVfxNoise, p * 0.125).r;
}
float vfxFbm3(vec2 p) {
  return texture2D(uVfxNoise, p * 0.125).g;
}
`;

// ---------------------------------------------------------------------------
// Once-baked textures
// ---------------------------------------------------------------------------

const sharedTextures = new Set<THREE.Texture>();
const textureCache = new Map<string, THREE.CanvasTexture>();

export function isSharedVfxTexture(texture: THREE.Texture | null | undefined): boolean {
  return !!texture && sharedTextures.has(texture);
}

function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function tileNoise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function tileFbm(u: number, v: number, base: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let period = base;
  for (let o = 0; o < octaves; o += 1) {
    sum += tileNoise(u * period, v * period, period, seed + o * 31) * amp;
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smooth(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function bake(
  key: string,
  size: number,
  pixel: (u: number, v: number, out: Uint8ClampedArray, i: number) => void,
  repeat = false,
): THREE.CanvasTexture {
  const cached = textureCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const image = ctx.createImageData(size, size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        pixel((x + 0.5) / size, (y + 0.5) / size, image.data, (y * size + x) * 4);
      }
    }
    ctx.putImageData(image, 0, 0);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.premultiplyAlpha = false;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  texture.needsUpdate = true;
  textureCache.set(key, texture);
  sharedTextures.add(texture);
  return texture;
}

function writeAlpha(out: Uint8ClampedArray, i: number, alpha: number, shade = 1): void {
  const c = Math.round(shade * 255);
  out[i] = c;
  out[i + 1] = c;
  out[i + 2] = c;
  out[i + 3] = Math.round(clamp01(alpha) * 255);
}

/** Tileable fbm: R = 2 octaves, G = 3 octaves. 8 noise cells per tile. */
export function vfxNoiseUniform(): { value: THREE.Texture } {
  const texture = bake("fbm", 256, (u, v, out, i) => {
    const n0 = tileNoise(u * 8, v * 8, 8, 211);
    const n1 = tileNoise(u * 16, v * 16, 16, 223);
    const n2 = tileNoise(u * 32, v * 32, 32, 227);
    out[i] = Math.round((n0 * 0.65 + n1 * 0.35) * 255);
    out[i + 1] = Math.round((n0 * 0.55 + n1 * 0.3 + n2 * 0.15) * 255);
    out[i + 2] = Math.round(n0 * 255);
    out[i + 3] = 255;
  }, true);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return { value: texture };
}

/** Soft cloud puff with noisy alpha. 128x128, 3 octaves. */
export function getSmokeTexture(): THREE.CanvasTexture {
  return bake("smoke", 128, (u, v, out, i) => {
    const dx = u - 0.5;
    const dy = v - 0.5;
    const r = Math.sqrt(dx * dx + dy * dy) * 2;
    const n = tileFbm(u, v, 4, 3, 11);
    const warp = tileFbm(u + 0.37, v + 0.11, 3, 2, 29);
    const edge = smooth(0.98, 0.18, r + (n - 0.5) * 0.55);
    const body = smooth(0.22, 0.72, n * 0.7 + warp * 0.45);
    const border = smooth(1.0, 0.82, r);
    writeAlpha(out, i, edge * (0.45 + body * 0.55) * border, 0.82 + n * 0.18);
  });
}

/** Soft energy spark with a slightly irregular halo. 64x64, 2 octaves. */
export function getSparkTexture(): THREE.CanvasTexture {
  return bake("spark", 64, (u, v, out, i) => {
    const dx = u - 0.5;
    const dy = v - 0.5;
    const r = Math.sqrt(dx * dx + dy * dy) * 2;
    const n = tileFbm(u, v, 4, 2, 47);
    const core = smooth(0.55, 0.0, r);
    const halo = smooth(1.0, 0.1, r + (n - 0.5) * 0.3) * (0.55 + n * 0.45);
    writeAlpha(out, i, Math.max(core, halo * 0.8) * smooth(1.0, 0.85, r));
  });
}

/** Grainy tire-mark strip, soft on both long edges. 64x64, 2 octaves. */
export function getSkidTexture(): THREE.CanvasTexture {
  return bake("skid", 64, (u, v, out, i) => {
    const across = smooth(0.0, 0.35, u) * smooth(1.0, 0.65, u);
    const n = tileFbm(u, v, 6, 2, 73);
    const tread = 0.78 + 0.22 * Math.sin(v * Math.PI * 8);
    writeAlpha(out, i, across * (0.55 + n * 0.45) * tread);
  }, true);
}

/** Tileable brushed-metal grain for bump and roughness. 128x128, 3 octaves. */
export function getMetalGrainTexture(): THREE.CanvasTexture {
  return bake("metal", 128, (u, v, out, i) => {
    const n = tileFbm(u, v, 8, 3, 101);
    const brush = tileNoise(u * 16, v * 16, 16, 131);
    const g = Math.round((0.62 + n * 0.28 + brush * 0.1) * 255);
    out[i] = g;
    out[i + 1] = g;
    out[i + 2] = g;
    out[i + 3] = 255;
  }, true);
}

export function applyMetalGrain(material: THREE.MeshStandardMaterial, bumpScale = 0.35): THREE.MeshStandardMaterial {
  const grain = getMetalGrainTexture();
  material.bumpMap = grain;
  material.bumpScale = bumpScale;
  material.roughnessMap = grain;
  material.needsUpdate = true;
  return material;
}

// ---------------------------------------------------------------------------
// Shader injection for existing materials
// ---------------------------------------------------------------------------

export type VfxNoiseMode = "swirl" | "vortex" | "radial" | "flow";

export interface VfxNoiseOptions {
  speed?: number;
  scale?: number;
  strength?: number;
}

const MODE_SAMPLE: Record<VfxNoiseMode, string> = {
  swirl: `
    vec2 vfxP = vVfxUv - 0.5;
    float vfxR = length(vfxP);
    float vfxA = uVfxTime * uVfxParams.x + vfxR * 2.4;
    float vfxC = cos(vfxA);
    float vfxS = sin(vfxA);
    vfxP = mat2(vfxC, -vfxS, vfxS, vfxC) * vfxP;
    float vfxN = vfxFbm2(vfxP * uVfxParams.y + vec2(uVfxTime * 0.21, -uVfxTime * 0.13));
  `,
  vortex: `
    float vfxAng = vVfxUv.x * 6.2831853 + vVfxUv.y * 2.6 + uVfxTime * uVfxParams.x;
    vec2 vfxP = vec2(cos(vfxAng), sin(vfxAng)) * (uVfxParams.y * 0.35);
    vfxP += vec2(vVfxUv.y * uVfxParams.y - uVfxTime * uVfxParams.x * 0.6, vVfxUv.y * 1.7);
    float vfxN = vfxFbm2(vfxP);
  `,
  radial: `
    vec2 vfxP = vVfxUv - 0.5;
    float vfxR = length(vfxP) * 2.0;
    float vfxAng = atan(vfxP.y, vfxP.x) + uVfxTime * uVfxParams.x * 0.5 + vfxR * 1.8;
    vec2 vfxQ = vec2(cos(vfxAng), sin(vfxAng)) * (uVfxParams.y * 0.4);
    vfxQ += vec2(vfxR * uVfxParams.y - uVfxTime * uVfxParams.x, 0.0);
    float vfxN = vfxFbm2(vfxQ);
  `,
  flow: `
    vec2 vfxP = vec2(vVfxUv.x * uVfxParams.y * 0.6, vVfxUv.y * uVfxParams.y - uVfxTime * uVfxParams.x * 2.0);
    float vfxN = vfxFbm2(vfxP + vec2(sin(vVfxUv.y * 5.0 + uVfxTime) * 0.15, 0.0));
  `,
};

const MODE_DEFAULTS: Record<VfxNoiseMode, Required<VfxNoiseOptions>> = {
  swirl: { speed: 1.4, scale: 4.0, strength: 0.55 },
  vortex: { speed: 2.2, scale: 3.2, strength: 0.7 },
  radial: { speed: 1.1, scale: 3.5, strength: 0.55 },
  flow: { speed: 2.4, scale: 4.0, strength: 0.6 },
};

function params(mode: VfxNoiseMode, options: VfxNoiseOptions): THREE.Vector3 {
  const base = MODE_DEFAULTS[mode];
  return new THREE.Vector3(options.speed ?? base.speed, options.scale ?? base.scale, options.strength ?? base.strength);
}

/** Adds 2-octave animated noise to a transparent material while keeping its color and opacity controls. */
export function applyVfxNoise<T extends THREE.MeshBasicMaterial | THREE.MeshStandardMaterial>(
  material: T,
  mode: VfxNoiseMode = "swirl",
  options: VfxNoiseOptions = {},
): T {
  const uniform = { value: params(mode, options) };
  material.transparent = true;
  material.depthWrite = false;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uVfxTime = vfxTime;
    shader.uniforms.uVfxNoise = vfxNoiseUniform();
    shader.uniforms.uVfxParams = uniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vVfxUv;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvVfxUv = uv;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform float uVfxTime;\nuniform vec3 uVfxParams;\nvarying vec2 vVfxUv;\n${VFX_NOISE_GLSL}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        ${MODE_SAMPLE[mode]}
        float vfxK = smoothstep(0.25, 0.75, vfxN);
        diffuseColor.a *= mix(1.0, 0.45 + vfxK * 0.85, uVfxParams.z);
        diffuseColor.rgb *= mix(1.0, 0.82 + vfxK * 0.42, uVfxParams.z);
        diffuseColor.a = clamp(diffuseColor.a, 0.0, 1.0);`,
      );
  };
  material.customProgramCacheKey = () => `vfx-noise-${mode}`;
  material.needsUpdate = true;
  return material;
}

/** Subtle shimmering energy on an opaque emissive surface. 2 octaves. */
export function applyEmissiveNoise(
  material: THREE.MeshStandardMaterial,
  tint: number,
  strength = 0.35,
  speed = 0.6,
  scale = 1.6,
): THREE.MeshStandardMaterial {
  const tintUniform = { value: new THREE.Color(tint) };
  const uniform = { value: new THREE.Vector3(strength, speed, scale) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uVfxTime = vfxTime;
    shader.uniforms.uVfxNoise = vfxNoiseUniform();
    shader.uniforms.uVfxTint = tintUniform;
    shader.uniforms.uVfxGlow = uniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vVfxPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvVfxPos = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform float uVfxTime;\nuniform vec3 uVfxTint;\nuniform vec3 uVfxGlow;\nvarying vec3 vVfxPos;\n${VFX_NOISE_GLSL}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        vec2 vfxP = vec2(vVfxPos.x + vVfxPos.z * 0.7, vVfxPos.y - vVfxPos.z * 0.4) * uVfxGlow.z;
        float vfxN = vfxFbm2(vfxP + vec2(uVfxTime * uVfxGlow.y, -uVfxTime * uVfxGlow.y * 0.7));
        float vfxK = smoothstep(0.42, 0.78, vfxN);
        totalEmissiveRadiance = totalEmissiveRadiance * (0.7 + vfxK * 0.6) + uVfxTint * vfxK * uVfxGlow.x;`,
      );
  };
  material.customProgramCacheKey = () => "vfx-emissive-noise";
  material.needsUpdate = true;
  return material;
}

export interface FlameOptions {
  /** Local axis pointing from the nozzle toward the tail. */
  axis: "x" | "y" | "z";
  /** +1 if the tail lies on the positive side of the axis. */
  tailSign: 1 | -1;
  /** Half length of the geometry along the axis. */
  halfLength: number;
  speed?: number;
}

/** Scrolling flame with a bright core and noise-dissolved edges. 2 octaves. */
export function applyFlameNoise<T extends THREE.MeshBasicMaterial | THREE.MeshStandardMaterial>(
  material: T,
  options: FlameOptions,
): T {
  const axis = new THREE.Vector3(
    options.axis === "x" ? options.tailSign : 0,
    options.axis === "y" ? options.tailSign : 0,
    options.axis === "z" ? options.tailSign : 0,
  );
  const axisUniform = { value: axis };
  const shapeUniform = { value: new THREE.Vector2(1 / Math.max(1e-4, options.halfLength), options.speed ?? 7.0) };
  material.map = null;
  material.transparent = true;
  material.depthWrite = false;
  material.blending = THREE.AdditiveBlending;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uVfxTime = vfxTime;
    shader.uniforms.uVfxNoise = vfxNoiseUniform();
    shader.uniforms.uFlameAxis = axisUniform;
    shader.uniforms.uFlameShape = shapeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uFlameAxis;\nuniform vec2 uFlameShape;\nvarying vec2 vFlame;\nvarying float vFlameFace;",
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        float flameAlong = dot(position, uFlameAxis) * uFlameShape.x * 0.5 + 0.5;
        vec3 flameSide = abs(uFlameAxis.x) > 0.5 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vFlame = vec2(dot(position, flameSide) * uFlameShape.x * 4.0, flameAlong);
        vFlameFace = abs(dot(normalize(normalMatrix * normal), normalize(-mvPosition.xyz)));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform float uVfxTime;\nuniform vec2 uFlameShape;\nvarying vec2 vFlame;\nvarying float vFlameFace;\n${VFX_NOISE_GLSL}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float flameAlong = clamp(vFlame.y, 0.0, 1.0);
        float flameN = vfxFbm2(vec2(vFlame.x * 1.5, flameAlong * 3.0 - uVfxTime * uFlameShape.y));
        float flameBody = vFlameFace * (1.15 - flameAlong * 0.75) + (flameN - 0.5) * (0.35 + flameAlong * 0.75);
        float flameMask = smoothstep(0.18, 0.5, flameBody) * (1.0 - smoothstep(0.72, 1.0, flameAlong + (flameN - 0.5) * 0.3));
        float flameCore = smoothstep(0.62, 1.0, flameBody);
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.8 + flameN * 0.4), vec3(1.0, 0.97, 0.9) * 1.35, flameCore * 0.7);
        diffuseColor.a *= flameMask;`,
      );
    if ((material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 0.55 + flameCore * 0.6;",
      );
    }
  };
  material.customProgramCacheKey = () => "vfx-flame";
  material.needsUpdate = true;
  return material;
}

// ---------------------------------------------------------------------------
// Smoke point clouds
// ---------------------------------------------------------------------------

export interface SmokePoints {
  /** x = rotation angle, y = per-particle fade. */
  data: Float32Array;
  attribute: THREE.BufferAttribute;
}

/** Turns a PointsMaterial into rotated, individually fading smoke puffs. */
export function applySmokePoints(points: THREE.Points, count: number): SmokePoints {
  const data = new Float32Array(count * 2);
  for (let i = 0; i < count; i += 1) {
    data[i * 2] = Math.random() * Math.PI * 2;
    data[i * 2 + 1] = 1;
  }
  const attribute = new THREE.BufferAttribute(data, 2);
  points.geometry.setAttribute("aSmoke", attribute);
  const material = points.material as THREE.PointsMaterial;
  material.map = getSmokeTexture();
  material.transparent = true;
  material.depthWrite = false;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aSmoke;\nvarying vec2 vSmoke;")
      .replace(
        "#include <fog_vertex>",
        `#include <fog_vertex>
        vSmoke = aSmoke;
        gl_PointSize *= 0.75 + (1.0 - aSmoke.y) * 0.7;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSmoke;")
      .replace(
        "#include <map_particle_fragment>",
        `vec2 smokeUv = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y) - 0.5;
        float smokeC = cos(vSmoke.x);
        float smokeS = sin(vSmoke.x);
        smokeUv = mat2(smokeC, -smokeS, smokeS, smokeC) * smokeUv + 0.5;
        diffuseColor *= texture2D(map, smokeUv);
        diffuseColor.a *= vSmoke.y;`,
      );
  };
  material.customProgramCacheKey = () => "vfx-smoke-points";
  material.needsUpdate = true;
  return { data, attribute };
}

/** Camera-facing smoke or dust puff. */
export function createSmokeSprite(color: number, size: number): THREE.Sprite {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      color,
      map: getSmokeTexture(),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  sprite.scale.setScalar(size);
  sprite.visible = false;
  sprite.frustumCulled = false;
  sprite.castShadow = false;
  sprite.receiveShadow = false;
  return sprite;
}

// ---------------------------------------------------------------------------
// Pit tunnel
// ---------------------------------------------------------------------------

const TUNNEL_COLOR_GLSL = /* glsl */ `
vec3 vfxTunnelColor(float n, float hue) {
  vec3 abyss = vec3(0.006, 0.007, 0.018);
  vec3 haze = vec3(0.018, 0.016, 0.045);
  vec3 cyan = vec3(0.10, 0.62, 0.78);
  vec3 violet = vec3(0.42, 0.18, 0.78);
  vec3 emerald = vec3(0.10, 0.62, 0.40);
  float h = fract(hue);
  vec3 neon = h < 0.333 ? mix(cyan, violet, h * 3.0)
    : h < 0.666 ? mix(violet, emerald, (h - 0.333) * 3.0)
    : mix(emerald, cyan, (h - 0.666) * 3.0);
  float vein = smoothstep(0.56, 0.74, n) * (1.0 - smoothstep(0.74, 0.9, n) * 0.6);
  return mix(abyss, haze, smoothstep(0.3, 0.6, n)) + neon * vein * 0.22;
}
`;

/** Dark warp-tunnel walls scrolling a baked fbm texture inward. */
export function createTunnelMaterial(halfDepth: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime: vfxTime,
      uVfxNoise: vfxNoiseUniform(),
      uHalfDepth: { value: halfDepth },
      uDim: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vTunnel;
      #include <fog_pars_vertex>
      void main() {
        vTunnel = position;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uHalfDepth;
      uniform float uDim;
      varying vec3 vTunnel;
      #include <fog_pars_fragment>
      ${VFX_NOISE_GLSL}
      ${TUNNEL_COLOR_GLSL}
      void main() {
        float depth = clamp(vTunnel.z / uHalfDepth * 0.5 + 0.5, 0.0, 1.0);
        float ang = atan(vTunnel.y, vTunnel.x) + depth * 1.4 + uTime * 0.12;
        float radial = length(vTunnel.xy);
        float cap = step(uHalfDepth - 0.01, vTunnel.z);
        float along = mix(depth * 4.0, 4.0 + (1.0 - clamp(radial / 6.0, 0.0, 1.0)) * 1.5, cap);
        vec2 p = vec2(ang * 1.2732395, along - uTime * 0.32);
        float n = vfxFbm3(p);
        vec3 col = vfxTunnelColor(n, depth * 0.8 + n * 0.7 + uTime * 0.02);
        col *= 0.55 + 0.45 * smoothstep(0.0, 0.35, depth);
        col = mix(col, vec3(0.012, 0.014, 0.02), uDim * 0.8);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}

/** Same warp energy wrapped around a dome, used by the blackhole warp scene. */
export function createWarpDomeMaterial(progress: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTime: vfxTime, uProgress: progress, uVfxNoise: vfxNoiseUniform() },
    vertexShader: /* glsl */ `
      varying vec3 vTunnel;
      void main() {
        vTunnel = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      varying vec3 vTunnel;
      ${VFX_NOISE_GLSL}
      ${TUNNEL_COLOR_GLSL}
      void main() {
        vec3 dir = normalize(vTunnel);
        float depth = dir.z * 0.5 + 0.5;
        float ang = atan(dir.y, dir.x) + depth * 1.8 + uTime * 0.15;
        float along = depth * 5.0;
        vec2 p = vec2(ang * 1.2732395, along - uTime * 0.4);
        float n = vfxFbm3(p);
        vec3 col = vfxTunnelColor(n, depth + n * 0.6 + uTime * 0.02);
        col *= 0.8 + 0.4 * smoothstep(0.1, 0.7, uProgress);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}
