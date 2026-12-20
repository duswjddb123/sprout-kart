import { TRACKS } from "../src/config/constants.ts";
import { wallPenetration } from "../src/game/solidWalls.ts";
import { createTrackRuntime, projectNear } from "../src/game/tracks/trackData.ts";

const track = createTrackRuntime(TRACKS[0]);
const ids = [122, 223, 224, 225, 236, 408, 411, 670, 671, 675, 677];
for (const i of ids) {
  const frame = track.samples[i];
  const bound = track.boundaries[i];
  const prevB = track.boundaries[(i - 1 + track.boundaries.length) % track.boundaries.length];
  const nextB = track.boundaries[(i + 1) % track.boundaries.length];
  for (const side of [1, -1] as const) {
    const closed = side > 0 ? bound.hasLeftWall : bound.hasRightWall;
    if (!closed) continue;
    const wx = frame.x + frame.nx * side * (track.def.roadHalfWidth + 0.55);
    const wz = frame.z + frame.nz * side * (track.def.roadHalfWidth + 0.55);
    const pen = wallPenetration(track, wx, wz, frame.y, 0.2);
    if (pen >= 0.02) continue;
    const nearby = track.solidWalls.segments
      .map((seg) => {
        const mx = (seg.x1 + seg.x2) * 0.5;
        const mz = (seg.z1 + seg.z2) * 0.5;
        return { d: Math.hypot(mx - wx, mz - wz), seg };
      })
      .filter((item) => item.d < 6)
      .sort((a, b) => a.d - b.d)
      .slice(0, 5)
      .map((item) => ({
        d: +item.d.toFixed(2),
        src: item.seg.source,
        side: item.seg.side,
        yMin: +item.seg.yMin.toFixed(2),
        yMax: +item.seg.yMax.toFixed(2),
        yOk: frame.y >= item.seg.yMin - 2.5 && frame.y <= item.seg.yMax + 2.5,
        lat: +projectNear(track, (item.seg.x1 + item.seg.x2) * 0.5, (item.seg.z1 + item.seg.z2) * 0.5, frame.s, frame.y).lateral.toFixed(2),
      }));
    console.log(JSON.stringify({
      i,
      t: +(frame.s / track.length).toFixed(3),
      side,
      y: +frame.y.toFixed(2),
      prevClosed: side > 0 ? prevB.hasLeftWall : prevB.hasRightWall,
      nextClosed: side > 0 ? nextB.hasLeftWall : nextB.hasRightWall,
      nearby,
    }));
  }
}
