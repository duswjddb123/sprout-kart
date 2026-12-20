import { TRACKS } from "../src/config/constants.ts";
import { wallPenetration } from "../src/game/solidWalls.ts";
import { createTrackRuntime, projectNear } from "../src/game/tracks/trackData.ts";

const track = createTrackRuntime(TRACKS[0]);
const samples = [146, 194, 218, 346, 408, 668];
for (const i of samples) {
  const frame = track.samples[i];
  const bound = track.boundaries[i];
  const next = track.samples[(i + 1) % track.samples.length];
  for (const side of [1, -1] as const) {
    const closed = side > 0 ? bound.hasLeftWall : bound.hasRightWall;
    const wx = frame.x + frame.nx * side * (track.def.roadHalfWidth + 0.55);
    const wz = frame.z + frame.nz * side * (track.def.roadHalfWidth + 0.55);
    const nearby = track.solidWalls.segments
      .map((seg) => {
        const mx = (seg.x1 + seg.x2) * 0.5;
        const mz = (seg.z1 + seg.z2) * 0.5;
        const d = Math.hypot(mx - wx, mz - wz);
        return { d, seg };
      })
      .filter((item) => item.d < 8)
      .sort((a, b) => a.d - b.d)
      .slice(0, 4)
      .map((item) => ({
        d: +item.d.toFixed(2),
        src: item.seg.source,
        side: item.seg.side,
        yMin: +item.seg.yMin.toFixed(2),
        yMax: +item.seg.yMax.toFixed(2),
        lat: +projectNear(track, (item.seg.x1 + item.seg.x2) * 0.5, (item.seg.z1 + item.seg.z2) * 0.5, frame.s, frame.y).lateral.toFixed(2),
      }));
    console.log(JSON.stringify({
      i,
      t: +(frame.s / track.length).toFixed(3),
      side,
      closed,
      y: +frame.y.toFixed(2),
      wallBase: +bound.wallBaseY.toFixed(2),
      wallTop: +bound.wallTopY.toFixed(2),
      pen: +wallPenetration(track, wx, wz, frame.y, 0.2).toFixed(3),
      nearby,
      nextClosed: side > 0 ? track.boundaries[(i + 1) % track.boundaries.length].hasLeftWall : track.boundaries[(i + 1) % track.boundaries.length].hasRightWall,
      segLen: +Math.hypot(next.x - frame.x, next.z - frame.z).toFixed(2),
    }));
  }
}
