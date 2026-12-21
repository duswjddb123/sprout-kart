export interface SampleGrid<T extends { x: number; z: number }> {
  nearby: (x: number, z: number, radius: number) => T[];
  nearest: (x: number, z: number, ignore?: (sample: T) => boolean) => { sample: T; dist: number } | null;
}

const grids = new WeakMap<object, SampleGrid<{ x: number; z: number }>>();

function cellKey(cx: number, cz: number): number {
  return (cx + 32768) * 65536 + (cz + 32768);
}

export function buildSampleGrid<T extends { x: number; z: number }>(samples: readonly T[], cellSize = 16): SampleGrid<T> {
  const grid = new Map<number, T[]>();
  for (const sample of samples) {
    const key = cellKey(Math.floor(sample.x / cellSize), Math.floor(sample.z / cellSize));
    const bucket = grid.get(key);
    if (bucket) bucket.push(sample);
    else grid.set(key, [sample]);
  }
  const nearby = (x: number, z: number, radius: number): T[] => {
    const reach = Math.max(1, Math.ceil(radius / cellSize));
    const cx = Math.floor(x / cellSize);
    const cz = Math.floor(z / cellSize);
    const out: T[] = [];
    const r2 = radius * radius;
    for (let ix = cx - reach; ix <= cx + reach; ix += 1) {
      for (let iz = cz - reach; iz <= cz + reach; iz += 1) {
        const bucket = grid.get(cellKey(ix, iz));
        if (!bucket) continue;
        for (const sample of bucket) {
          const dx = sample.x - x;
          const dz = sample.z - z;
          if (dx * dx + dz * dz <= r2) out.push(sample);
        }
      }
    }
    return out;
  };
  return {
    nearby,
    nearest(x, z, ignore) {
      let best: T | null = null;
      let bestD = Infinity;
      const maxRing = 48;
      for (let ring = 0; ring <= maxRing; ring += 1) {
        const cx = Math.floor(x / cellSize);
        const cz = Math.floor(z / cellSize);
        for (let ix = cx - ring; ix <= cx + ring; ix += 1) {
          for (let iz = cz - ring; iz <= cz + ring; iz += 1) {
            if (ring > 0 && Math.abs(ix - cx) !== ring && Math.abs(iz - cz) !== ring) continue;
            const bucket = grid.get(cellKey(ix, iz));
            if (!bucket) continue;
            for (const sample of bucket) {
              if (ignore?.(sample)) continue;
              const dist = Math.hypot(sample.x - x, sample.z - z);
              if (dist < bestD) {
                bestD = dist;
                best = sample;
              }
            }
          }
        }
        if (best && bestD <= ring * cellSize) break;
      }
      if (!best) {
        for (const sample of samples) {
          if (ignore?.(sample)) continue;
          const dist = Math.hypot(sample.x - x, sample.z - z);
          if (dist < bestD) {
            bestD = dist;
            best = sample;
          }
        }
      }
      return best ? { sample: best, dist: bestD } : null;
    },
  };
}

export function gridFor<T extends { x: number; z: number }>(samples: readonly T[], cellSize = 16): SampleGrid<T> {
  const cached = grids.get(samples);
  if (cached) return cached as SampleGrid<T>;
  const created = buildSampleGrid(samples, cellSize);
  grids.set(samples, created as SampleGrid<{ x: number; z: number }>);
  return created;
}
