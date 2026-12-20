import { TRACKS } from "../src/config/constants.ts";
import { wallPenetration } from "../src/game/solidWalls.ts";
import { createTrackRuntime } from "../src/game/tracks/trackData.ts";

const track = createTrackRuntime(TRACKS[0]);
const holes: { i: number; t: number; side: number; y: number }[] = [];
for (let i = 0; i < track.samples.length; i += 1) {
  const bound = track.boundaries[i];
  const frame = track.samples[i];
  for (const side of [1, -1] as const) {
    const closed = side > 0 ? bound.hasLeftWall : bound.hasRightWall;
    if (!closed) continue;
    const wx = frame.x + frame.nx * side * (track.def.roadHalfWidth + 0.55);
    const wz = frame.z + frame.nz * side * (track.def.roadHalfWidth + 0.55);
    if (wallPenetration(track, wx, wz, frame.y, 0.2) < 0.02) {
      holes.push({ i, t: +(frame.s / track.length).toFixed(3), side, y: +frame.y.toFixed(2) });
    }
  }
}
console.log("holes", holes.length);
console.log(JSON.stringify(holes, null, 2));

let pitOutside = 0;
for (const lane of track.pitLanes) {
  const last = lane.exitSamples[lane.exitSamples.length - 1];
  if (!last) continue;
  const projLat = Math.min(
    ...track.samples.map((frame) => Math.hypot(frame.x - last.x, frame.z - last.z)),
  );
  void projLat;
}
for (const lane of track.pitLanes) {
  const sample = lane.sampleExit(lane.exitLength);
  const nearest = track.samples.reduce((best, frame) => {
    const d = Math.hypot(frame.x - sample.x, frame.z - sample.z) + Math.abs(frame.y - sample.y);
    return d < best.d ? { d, frame } : best;
  }, { d: Infinity, frame: track.samples[0] });
  const lat = (sample.x - nearest.frame.x) * nearest.frame.nx + (sample.z - nearest.frame.z) * nearest.frame.nz;
  if (Math.abs(lat) > track.def.roadHalfWidth + 1.2) pitOutside += 1;
}
console.log("pitOutside", pitOutside);
