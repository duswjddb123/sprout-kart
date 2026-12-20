import { TRACKS } from "../src/config/constants.ts";
import { createTrackRuntime, frameAt, projectNear } from "../src/game/tracks/trackData.ts";

const track = createTrackRuntime(TRACKS[0]);
const x = -35.07896320692435;
const z = 52.28787262760959;
const s = 694.2794054184294;
for (const y of [9.14, 4, 0, -2]) {
  const hinted = projectNear(track, x, z, s, y);
  const frame = frameAt(track, hinted.s);
  console.log(JSON.stringify({
    y,
    lat: +hinted.lateral.toFixed(2),
    s: +hinted.s.toFixed(1),
    fy: +hinted.frame.y.toFixed(2),
    dist: +Math.hypot(x - frame.x, z - frame.z).toFixed(2),
    fx: +frame.x.toFixed(2),
    fz: +frame.z.toFixed(2),
  }));
}
const near = track.samples
  .map((sample) => ({ d: Math.hypot(sample.x - x, sample.z - z), s: sample.s, y: sample.y, t: sample.s / track.length }))
  .sort((a, b) => a.d - b.d)
  .slice(0, 5)
  .map((item) => ({ d: +item.d.toFixed(2), s: +item.s.toFixed(1), y: +item.y.toFixed(2), t: +item.t.toFixed(3) }));
console.log(JSON.stringify(near));
