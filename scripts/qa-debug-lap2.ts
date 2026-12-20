import { SPEED, TRACKS } from "../src/config/constants.ts";
import { aiDriveInput, createKartBody, placeKart, stepKart } from "../src/game/physics.ts";
import { createTrackRuntime, projectNear } from "../src/game/tracks/trackData.ts";
import { wallPenetration } from "../src/game/solidWalls.ts";

const track = createTrackRuntime(TRACKS[0]);
const body = createKartBody("p", "bear", true);
placeKart(body, track, 8, 0);
body.speed = SPEED.base * 0.94;
const dt = 1 / 60;
let lastCp = body.nextCheckpoint;
for (let step = 0; step < 60 * 90; step += 1) {
  stepKart(body, aiDriveInput(body, track), track, dt);
  const proj = projectNear(track, body.x, body.z, body.s, body.y);
  const pen = wallPenetration(track, body.x, body.z, body.y, body.radius);
  if (step % 60 === 0 || body.nextCheckpoint !== lastCp || pen > 0.2) {
    console.log(JSON.stringify({
      t: +(step / 60).toFixed(2),
      lap: body.lapsCompleted,
      cp: body.nextCheckpoint,
      ready: body.lapReady,
      s: +(body.s / track.length).toFixed(3),
      lat: +proj.lateral.toFixed(2),
      spd: +body.speed.toFixed(1),
      y: +body.y.toFixed(2),
      wall: body.wallHit,
      pen: +pen.toFixed(2),
      x: +body.x.toFixed(1),
      z: +body.z.toFixed(1),
    }));
    lastCp = body.nextCheckpoint;
  }
  if (body.lapsCompleted >= 1) break;
}
console.log("end", body.lapsCompleted, body.nextCheckpoint, body.s / track.length);
