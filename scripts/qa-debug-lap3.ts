import { SPEED, TRACKS } from "../src/config/constants.ts";
import { aiDriveInput, createKartBody, placeKart, stepKart } from "../src/game/physics.ts";
import { wallPenetration } from "../src/game/solidWalls.ts";
import { createTrackRuntime, projectNear } from "../src/game/tracks/trackData.ts";

const track = createTrackRuntime(TRACKS[0]);
const body = createKartBody("lap", "bear", true);
placeKart(body, track, 8, 0);
body.speed = SPEED.base * 0.94;
const dt = 1 / 60;
let lastPrint = -1;
for (let step = 0; step < 60 * 50; step += 1) {
  stepKart(body, aiDriveInput(body, track), track, dt);
  const t = body.s / track.length;
  const bucket = Math.floor(step / 60);
  if (bucket !== lastPrint) {
    lastPrint = bucket;
    const proj = projectNear(track, body.x, body.z, body.s, body.y);
    console.log(JSON.stringify({
      sec: bucket,
      t: +t.toFixed(3),
      s: +body.s.toFixed(1),
      y: +body.y.toFixed(2),
      speed: +body.speed.toFixed(2),
      lat: +proj.lateral.toFixed(2),
      yaw: +body.yaw.toFixed(2),
      cp: body.nextCheckpoint,
      laps: body.lapsCompleted,
      wall: body.wallHit,
      pen: +wallPenetration(track, body.x, body.z, body.y, body.radius).toFixed(2),
      pit: body.inPitLane,
    }));
  }
  if (body.lapsCompleted >= 1) break;
}
