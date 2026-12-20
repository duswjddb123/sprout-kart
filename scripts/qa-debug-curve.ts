import { TRACKS } from "../src/config/constants.ts";
import { createTrackRuntime, frameAt } from "../src/game/tracks/trackData.ts";

const track = createTrackRuntime(TRACKS[0]);
const s = 694.2794054184294;
const curve = frameAt(track, s);
const sample = track.samples.reduce((best, item) => (Math.abs(item.s - s) < Math.abs(best.s - s) ? item : best), track.samples[0]);
console.log(JSON.stringify({
  curve: { x: +curve.x.toFixed(2), y: +curve.y.toFixed(2), z: +curve.z.toFixed(2), nx: +curve.nx.toFixed(3), nz: +curve.nz.toFixed(3) },
  sample: { s: +sample.s.toFixed(2), x: +sample.x.toFixed(2), y: +sample.y.toFixed(2), z: +sample.z.toFixed(2), nx: +sample.nx.toFixed(3), nz: +sample.nz.toFixed(3) },
  gap: +Math.hypot(curve.x - sample.x, curve.z - sample.z).toFixed(2),
}, null, 2));

let worst = { gap: 0, s: 0 };
for (const item of track.samples) {
  const frame = frameAt(track, item.s);
  const gap = Math.hypot(frame.x - item.x, frame.z - item.z);
  if (gap > worst.gap) worst = { gap, s: item.s };
}
console.log("worst", worst.gap.toFixed(2), "at", worst.s.toFixed(1), "t", (worst.s / track.length).toFixed(3));
