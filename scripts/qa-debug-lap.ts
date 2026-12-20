import { SPEED, TRACKS } from "../src/config/constants.ts";
import { aiDriveInput, createKartBody, placeKart, stepKart } from "../src/game/physics.ts";
import { createTrackRuntime, frameAt, projectNear } from "../src/game/tracks/trackData.ts";

const track = createTrackRuntime(TRACKS[0]);
console.log("ramps", track.ramps.map((ramp) => Number((ramp.s / track.length).toFixed(3))));
const body = createKartBody("p", "bear", true);
placeKart(body, track, 8, 0);
body.speed = SPEED.base * 0.94;
const dt = 1 / 60;
for (let step = 0; step < 60 * 12; step += 1) {
  const input = aiDriveInput(body, track);
  stepKart(body, input, track, dt);
  if (step >= 60 * 8 && step <= 60 * 10 && step % 6 === 0) {
    const proj = projectNear(track, body.x, body.z, body.s, body.y);
    console.log(JSON.stringify({
      t: Number((step / 60).toFixed(2)),
      s: Number((body.s / track.length).toFixed(3)),
      lat: Number(proj.lateral.toFixed(2)),
      spd: Number(body.speed.toFixed(1)),
      yaw: Number(body.yaw.toFixed(2)),
      wall: body.wallHit,
      left: input.left,
      right: input.right,
    }));
  }
}
const s = 0.2 * track.length;
const frame = frameAt(track, s);
const inside = track.solidWalls.segments.filter((seg) => {
  const mx = (seg.x1 + seg.x2) * 0.5;
  const mz = (seg.z1 + seg.z2) * 0.5;
  const proj = projectNear(track, mx, mz, s, frame.y);
  return Math.abs(proj.lateral) < 11.2 && Math.hypot(mx - frame.x, mz - frame.z) < 16 && Math.abs(seg.yMin - frame.y) < 3;
});
console.log("insideWalls", inside.length, inside.slice(0, 8).map((seg) => ({ src: seg.source, lat: Number(projectNear(track, (seg.x1 + seg.x2) * 0.5, (seg.z1 + seg.z2) * 0.5, s, frame.y).lateral.toFixed(2)), len: Number(Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1).toFixed(2)) })));
