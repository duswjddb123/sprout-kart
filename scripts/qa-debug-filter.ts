import { TRACKS } from "../src/config/constants.ts";
import { createTrackRuntime } from "../src/game/tracks/trackData.ts";

const track = createTrackRuntime(TRACKS[0]);
const half = track.def.roadHalfWidth;
for (const i of [145, 146, 193, 194, 217, 218, 345, 346, 407, 408, 667, 668]) {
  const frame = track.samples[i];
  const next = track.samples[(i + 1) % track.samples.length];
  const bound = track.boundaries[i];
  for (const side of [1, -1] as const) {
    const a = { x: frame.x + frame.nx * side * (half + 0.55), z: frame.z + frame.nz * side * (half + 0.55) };
    const b = { x: next.x + next.nx * side * (half + 0.55), z: next.z + next.nz * side * (half + 0.55) };
    const mx = (a.x + b.x) * 0.5;
    const mz = (a.z + b.z) * 0.5;
    let invade = "";
    const projHits: string[] = [];
    for (let s = 0; s < track.samples.length; s += 1) {
      const other = track.samples[s];
      if (Math.abs(other.y - bound.wallBaseY) >= 2) continue;
      const d = Math.hypot(other.x - mx, other.z - mz);
      if (d < half * 0.92) projHits.push(`main@${(other.s / track.length).toFixed(3)} d=${d.toFixed(1)} dy=${(other.y - bound.wallBaseY).toFixed(2)}`);
    }
    if (track.shortcut) {
      for (const other of track.shortcut.samples) {
        if (Math.abs(other.y - bound.wallBaseY) >= 2) continue;
        const d = Math.hypot(other.x - mx, other.z - mz);
        if (d < 6.4 * 0.92) projHits.push(`cut d=${d.toFixed(1)}`);
      }
    }
    for (const lane of track.pitLanes) {
      for (const samples of [lane.entrySamples, lane.exitSamples]) {
        for (const sample of samples) {
          if (Math.abs(sample.y - bound.wallBaseY) >= 2) continue;
          const d = Math.hypot(sample.x - mx, sample.z - mz);
          if (d < 4.2 * 0.92) projHits.push(`pit${lane.id} d=${d.toFixed(1)}`);
        }
      }
    }
    const closed = side > 0 ? bound.hasLeftWall : bound.hasRightWall;
    if (!closed) continue;
    console.log(JSON.stringify({ i, side, t: +(frame.s / track.length).toFixed(3), y: +frame.y.toFixed(2), hits: projHits.slice(0, 4), invade }));
  }
}
