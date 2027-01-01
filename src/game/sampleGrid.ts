export interface SampleGrid<T extends { x: number; z: number }> {
  /** out이 있으면 기존 원소를 읽지 않고 검색 결과로 덮어쓴다. */
  nearby(x: number, z: number, radius: number, out?: T[]): T[];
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
  // 같은 셀 범위에서는 버킷만 재사용한다. 실제 반경 판정은 매 위치에서 다시 한다.
  const buckets: T[][] = [];
  let minX = NaN, maxX = NaN, minZ = NaN, maxZ = NaN;
  const nearby = (x: number, z: number, radius: number, out: T[] = []): T[] => {
    const r = Math.abs(radius);
    const x0 = Math.floor((x - r) / cellSize);
    const x1 = Math.floor((x + r) / cellSize);
    const z0 = Math.floor((z - r) / cellSize);
    const z1 = Math.floor((z + r) / cellSize);
    if (minX !== x0 || maxX !== x1 || minZ !== z0 || maxZ !== z1) {
      minX = x0;
      maxX = x1;
      minZ = z0;
      maxZ = z1;
      let count = 0;
      for (let ix = x0; ix <= x1; ix += 1) {
        for (let iz = z0; iz <= z1; iz += 1) {
          const bucket = grid.get(cellKey(ix, iz));
          if (bucket) buckets[count++] = bucket;
        }
      }
      buckets.length = count;
    }
    let count = 0;
    const r2 = r * r;
    for (let i = 0; i < buckets.length; i += 1) {
      const bucket = buckets[i];
      for (let j = 0; j < bucket.length; j += 1) {
        const sample = bucket[j];
        const dx = sample.x - x;
        const dz = sample.z - z;
        if (dx * dx + dz * dz <= r2) out[count++] = sample;
      }
    }
    out.length = count;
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
