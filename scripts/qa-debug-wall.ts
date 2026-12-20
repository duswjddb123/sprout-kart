import { TRACKS } from "../src/config/constants.ts";
import { createTrackRuntime, frameAt, projectNear } from "../src/game/tracks/trackData.ts";

const track = createTrackRuntime(TRACKS[0]);
const s = 0.2 * track.length;
const frame = frameAt(track, s);
for (const seg of track.solidWalls.segments) {
  const mx = (seg.x1 + seg.x2) * 0.5;
  const mz = (seg.z1 + seg.z2) * 0.5;
  if (Math.hypot(mx - frame.x, mz - frame.z) > 16) continue;
  const proj = projectNear(track, mx, mz, s, frame.y);
  if (Math.abs(proj.lateral) >= 11.2) continue;
  console.log(JSON.stringify({
    src: seg.source,
    side: seg.side,
    idx: seg.segIdx,
    lat: Number(proj.lateral.toFixed(2)),
    yMin: Number(seg.yMin.toFixed(2)),
    frameY: Number(frame.y.toFixed(2)),
    a: [Number(seg.x1.toFixed(1)), Number(seg.z1.toFixed(1))],
    b: [Number(seg.x2.toFixed(1)), Number(seg.z2.toFixed(1))],
    len: Number(Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1).toFixed(2)),
  }));
}
const i = Math.round(0.2 * (track.boundaries.length - 1));
console.log("bounds", track.boundaries.slice(i - 3, i + 4).map((b, k) => ({ i: i - 3 + k, L: b.hasLeftWall, R: b.hasRightWall, t: Number((b.s / track.length).toFixed(3)) })));
