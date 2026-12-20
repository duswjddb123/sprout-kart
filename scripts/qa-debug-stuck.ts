import { TRACKS } from "../src/config/constants.ts";
import { createTrackRuntime, frameAt, projectNear } from "../src/game/tracks/trackData.ts";

const track = createTrackRuntime(TRACKS[0]);
const s = 800.4;
const frame = frameAt(track, s);
const boundIndex = Math.round((s / track.length) * track.samples.length) % track.samples.length;
const bound = track.boundaries[boundIndex];
const kartX = frame.x + frame.nx * 11.15;
const kartZ = frame.z + frame.nz * 11.15;
const nearby = track.solidWalls.segments
  .map((seg) => {
    const mx = (seg.x1 + seg.x2) * 0.5;
    const mz = (seg.z1 + seg.z2) * 0.5;
    return { d: Math.hypot(mx - kartX, mz - kartZ), seg };
  })
  .filter((item) => item.d < 10)
  .sort((a, b) => a.d - b.d)
  .slice(0, 12)
  .map((item) => {
    const mx = (item.seg.x1 + item.seg.x2) * 0.5;
    const mz = (item.seg.z1 + item.seg.z2) * 0.5;
    const proj = projectNear(track, mx, mz, s, frame.y);
    return {
      d: +item.d.toFixed(2),
      src: item.seg.source,
      side: item.seg.side,
      yMin: +item.seg.yMin.toFixed(2),
      yMax: +item.seg.yMax.toFixed(2),
      lat: +proj.lateral.toFixed(2),
      s: +proj.s.toFixed(1),
      nx: +item.seg.nx.toFixed(2),
      nz: +item.seg.nz.toFixed(2),
    };
  });
console.log(JSON.stringify({
  s,
  t: +(s / track.length).toFixed(3),
  y: +frame.y.toFixed(2),
  left: bound.hasLeftWall,
  right: bound.hasRightWall,
  nearby,
}, null, 2));
