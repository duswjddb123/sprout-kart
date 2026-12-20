import { SPEED, TRACKS } from "../src/config/constants.ts";
import { aiDriveInput, createKartBody, placeKart, stepKart } from "../src/game/physics.ts";
import { listStairs } from "../src/game/ramps.ts";
import { wallPenetration } from "../src/game/solidWalls.ts";
import { createTrackRuntime, projectNear } from "../src/game/tracks/trackData.ts";

const track = createTrackRuntime(TRACKS[0]);
const start = track.samples[0];
const clear = SPEED.base * 10;
console.log("clearM", clear, "start", start.x.toFixed(1), start.z.toFixed(1));
for (const stair of listStairs(track)) {
  const dist = Math.hypot(stair.x - start.x, stair.z - start.z);
  console.log("stair", stair.index, "s", stair.s.toFixed(1), "t", stair.t.toFixed(3), "dStart", dist.toFixed(1), "xz", stair.x.toFixed(1), stair.z.toFixed(1));
}
console.log("ramps", JSON.stringify(track.ramps.map((r) => ({ t: +(r.s / track.length).toFixed(3), s: +r.s.toFixed(1), x: +r.x.toFixed(1), z: +r.z.toFixed(1) }))));

const holes: { i: number; side: number; t: number; y: number; pen: number }[] = [];
for (let i = 0; i < track.samples.length; i += 2) {
  const bound = track.boundaries[i];
  const frame = track.samples[i];
  for (const side of [1, -1] as const) {
    const closed = side > 0 ? bound.hasLeftWall : bound.hasRightWall;
    if (!closed) continue;
    const wx = frame.x + frame.nx * side * (track.def.roadHalfWidth + 0.55);
    const wz = frame.z + frame.nz * side * (track.def.roadHalfWidth + 0.55);
    const pen = wallPenetration(track, wx, wz, frame.y, 0.2);
    if (pen < 0.02) holes.push({ i, side, t: +(frame.s / track.length).toFixed(3), y: +frame.y.toFixed(2), pen: +pen.toFixed(3) });
  }
}
console.log("holes", holes.length, JSON.stringify(holes.slice(0, 40)));

const body = createKartBody("p", "bear", true);
placeKart(body, track, 8, 0);
body.speed = SPEED.base * 0.94;
const dt = 1 / 60;
for (let step = 0; step < 60 * 220; step += 1) {
  stepKart(body, aiDriveInput(body, track), track, dt);
  if (step % 120 === 0) {
    const proj = projectNear(track, body.x, body.z, body.s, body.y);
    console.log(JSON.stringify({
      t: +(step / 60).toFixed(1),
      lap: body.lapsCompleted,
      cp: body.nextCheckpoint,
      ready: body.lapReady,
      s: +(body.s / track.length).toFixed(3),
      lat: +proj.lateral.toFixed(2),
      spd: +body.speed.toFixed(1),
      y: +body.y.toFixed(2),
      wall: body.wallHit,
      wrong: body.wrongWay,
    }));
  }
  if (body.lapsCompleted >= 3) break;
}
console.log("done", body.lapsCompleted, "s", body.s / track.length, "travel", body.travel);
