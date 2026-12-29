/**
 * Deterministic, dependency-free Simplex noise for procedural terrain and props.
 */

export interface FbmOptions {
  octaves?: number;
  frequency?: number;
  amplitude?: number;
  lacunarity?: number;
  gain?: number;
}

export interface RidgeOptions extends FbmOptions {
  /** Sharpens each ridge crest. Higher values give narrower ridges. */
  sharpness?: number;
}

export interface ProceduralNoise {
  readonly seed: number;
  /** 2D Simplex noise in roughly [-1, 1]. */
  noise2D(x: number, y: number): number;
  /** 3D Simplex noise in roughly [-1, 1]. */
  noise3D(x: number, y: number, z: number): number;
}

const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;
const F3 = 1 / 3;
const G3 = 1 / 6;

const GRAD3 = new Float32Array([
  1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0,
  1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1,
  0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1,
]);

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildPermutation(seed: number): Uint8Array {
  const table = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) table[i] = i;
  const random = mulberry32(seed);
  for (let i = 255; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const swap = table[i];
    table[i] = table[j];
    table[j] = swap;
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i += 1) perm[i] = table[i & 255];
  return perm;
}

export function createProceduralNoise(seed: number): ProceduralNoise {
  const perm = buildPermutation(seed);
  const permMod12 = new Uint8Array(512);
  for (let i = 0; i < 512; i += 1) permMod12[i] = perm[i] % 12;

  const noise2D = (x: number, y: number): number => {
    const s = (x + y) * F2;
    const i = Math.floor(x + s);
    const j = Math.floor(y + s);
    const t = (i + j) * G2;
    const x0 = x - (i - t);
    const y0 = y - (j - t);
    const i1 = x0 > y0 ? 1 : 0;
    const j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2;
    const y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2;
    const y2 = y0 - 1 + 2 * G2;
    const ii = i & 255;
    const jj = j & 255;
    let n = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 > 0) {
      const g = permMod12[ii + perm[jj]] * 3;
      t0 *= t0;
      n += t0 * t0 * (GRAD3[g] * x0 + GRAD3[g + 1] * y0);
    }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 > 0) {
      const g = permMod12[ii + i1 + perm[jj + j1]] * 3;
      t1 *= t1;
      n += t1 * t1 * (GRAD3[g] * x1 + GRAD3[g + 1] * y1);
    }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 > 0) {
      const g = permMod12[ii + 1 + perm[jj + 1]] * 3;
      t2 *= t2;
      n += t2 * t2 * (GRAD3[g] * x2 + GRAD3[g + 1] * y2);
    }
    return 70 * n;
  };

  const corner3 = (g: number, dx: number, dy: number, dz: number): number => {
    let t = 0.6 - dx * dx - dy * dy - dz * dz;
    if (t <= 0) return 0;
    t *= t;
    const k = g * 3;
    return t * t * (GRAD3[k] * dx + GRAD3[k + 1] * dy + GRAD3[k + 2] * dz);
  };

  const noise3D = (x: number, y: number, z: number): number => {
    const s = (x + y + z) * F3;
    const i = Math.floor(x + s);
    const j = Math.floor(y + s);
    const k = Math.floor(z + s);
    const t = (i + j + k) * G3;
    const x0 = x - (i - t);
    const y0 = y - (j - t);
    const z0 = z - (k - t);
    let i1: number;
    let j1: number;
    let k1: number;
    let i2: number;
    let j2: number;
    let k2: number;
    if (x0 >= y0) {
      if (y0 >= z0) {
        i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0;
      } else if (x0 >= z0) {
        i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1;
      } else {
        i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1;
      }
    } else if (y0 < z0) {
      i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1;
    } else if (x0 < z0) {
      i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1;
    } else {
      i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0;
    }
    const ii = i & 255;
    const jj = j & 255;
    const kk = k & 255;
    const n0 = corner3(permMod12[ii + perm[jj + perm[kk]]], x0, y0, z0);
    const n1 = corner3(permMod12[ii + i1 + perm[jj + j1 + perm[kk + k1]]], x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3);
    const n2 = corner3(permMod12[ii + i2 + perm[jj + j2 + perm[kk + k2]]], x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3);
    const n3 = corner3(permMod12[ii + 1 + perm[jj + 1 + perm[kk + 1]]], x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3);
    return 32 * (n0 + n1 + n2 + n3);
  };

  return { seed, noise2D, noise3D };
}

/** Multi-octave Simplex noise, normalized to roughly [-amplitude, amplitude]. */
export function fbm2D(noise: ProceduralNoise, x: number, y: number, options: FbmOptions = {}): number {
  const octaves = options.octaves ?? 4;
  const lacunarity = options.lacunarity ?? 2;
  const gain = options.gain ?? 0.5;
  let frequency = options.frequency ?? 1;
  let weight = 1;
  let sum = 0;
  let total = 0;
  for (let o = 0; o < octaves; o += 1) {
    sum += noise.noise2D(x * frequency + o * 17.31, y * frequency - o * 9.17) * weight;
    total += weight;
    frequency *= lacunarity;
    weight *= gain;
  }
  return (sum / total) * (options.amplitude ?? 1);
}

export function fbm3D(noise: ProceduralNoise, x: number, y: number, z: number, options: FbmOptions = {}): number {
  const octaves = options.octaves ?? 4;
  const lacunarity = options.lacunarity ?? 2;
  const gain = options.gain ?? 0.5;
  let frequency = options.frequency ?? 1;
  let weight = 1;
  let sum = 0;
  let total = 0;
  for (let o = 0; o < octaves; o += 1) {
    sum += noise.noise3D(x * frequency + o * 17.31, y * frequency - o * 9.17, z * frequency + o * 5.53) * weight;
    total += weight;
    frequency *= lacunarity;
    weight *= gain;
  }
  return (sum / total) * (options.amplitude ?? 1);
}

/** Ridged multifractal built from `1 - Math.abs(noise)`, in [0, amplitude]. */
export function ridgeNoise2D(noise: ProceduralNoise, x: number, y: number, options: RidgeOptions = {}): number {
  const octaves = options.octaves ?? 4;
  const lacunarity = options.lacunarity ?? 2.1;
  const gain = options.gain ?? 0.5;
  const sharpness = options.sharpness ?? 2;
  let frequency = options.frequency ?? 1;
  let weight = 1;
  let carry = 1;
  let sum = 0;
  let total = 0;
  for (let o = 0; o < octaves; o += 1) {
    const n = noise.noise2D(x * frequency + o * 31.7, y * frequency + o * 11.3);
    let ridge = Math.max(0, 1 - Math.abs(n));
    ridge = Math.pow(ridge, sharpness) * carry;
    carry = Math.min(1, ridge * 1.8);
    sum += ridge * weight;
    total += weight;
    frequency *= lacunarity;
    weight *= gain;
  }
  return (sum / total) * (options.amplitude ?? 1);
}

export function ridgeNoise3D(noise: ProceduralNoise, x: number, y: number, z: number, options: RidgeOptions = {}): number {
  const octaves = options.octaves ?? 3;
  const lacunarity = options.lacunarity ?? 2.1;
  const gain = options.gain ?? 0.5;
  const sharpness = options.sharpness ?? 2;
  let frequency = options.frequency ?? 1;
  let weight = 1;
  let carry = 1;
  let sum = 0;
  let total = 0;
  for (let o = 0; o < octaves; o += 1) {
    const n = noise.noise3D(x * frequency + o * 31.7, y * frequency + o * 11.3, z * frequency - o * 7.9);
    let ridge = Math.max(0, 1 - Math.abs(n));
    ridge = Math.pow(ridge, sharpness) * carry;
    carry = Math.min(1, ridge * 1.8);
    sum += ridge * weight;
    total += weight;
    frequency *= lacunarity;
    weight *= gain;
  }
  return (sum / total) * (options.amplitude ?? 1);
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
