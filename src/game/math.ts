export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function positiveMod(v: number, m: number): number {
  if (m === 0) return 0;
  return ((v % m) + m) % m;
}

export function wrapAngle(rad: number): number {
  return positiveMod(rad + Math.PI, Math.PI * 2) - Math.PI;
}

export function lerpAngle(a: number, b: number, t: number): number {
  return a + wrapAngle(b - a) * t;
}
