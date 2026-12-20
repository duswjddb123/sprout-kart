import { TRACKS } from "../src/config/constants.ts";
import { createTrackRuntime, frameAt, projectNear } from "../src/game/tracks/trackData.ts";

const track = createTrackRuntime(TRACKS[0]);
for (const t of [0.2, 0.203, 0.298, 0.3]) {
  const s = t * track.length;
  const frame = frameAt(track, s);
  const inside = track.solidWalls.segments.filter((seg) => {
    const mx = (seg.x1 + seg.x2) * 0.5;
    const mz = (seg.z1 + seg.z2) * 0.5;
    const proj = projectNear(track, mx, mz, s, frame.y);
    return Math.abs(proj.lateral) < 11.4 && Math.hypot(mx - frame.x, mz - frame.z) < 18 && Math.abs(((seg.yMin + seg.yMax) * 0.5) - frame.y) < 3.2;
  });
  console.log("t", t, "inside", inside.length);
  for (const seg of inside.slice(0, 12)) {
    const mx = (seg.x1 + seg.x2) * 0.5;
    const mz = (seg.z1 + seg.z2) * 0.5;
    const proj = projectNear(track, mx, mz, s, frame.y);
    console.log(JSON.stringify({
      src: seg.source,
      side: seg.side,
      idx: seg.segIdx,
      lat: +proj.lateral.toFixed(2),
      len: +Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1).toFixed(2),
      yMin: +seg.yMin.toFixed(2),
      a: [+seg.x1.toFixed(1), +seg.z1.toFixed(1)],
      b: [+seg.x2.toFixed(1), +seg.z2.toFixed(1)],
      n: [+seg.nx.toFixed(2), +seg.nz.toFixed(2)],
    }));
  }
  const i = Math.round(t * track.samples.length) % track.samples.length;
  console.log("bound", i, track.boundaries[i]);
}
