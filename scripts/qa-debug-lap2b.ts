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
let lastLap = 0;
for (let step = 0; step < 60 * 140; step += 1) {
  stepKart(body, aiDriveInput(body, track), track, dt);
  if (body.lapsCompleted !== lastLap) {
    lastLap = body.lapsCompleted;
    console.log("LAP", lastLap, "t", (body.s / track.length).toFixed(3), "cp", body.nextCheckpoint);
  }
  const bucket = Math.floor(step / 120);
  if (bucket !== lastPrint && body.lapsCompleted >= 1) {
    lastPrint = bucket;
    const proj = projectNear(track, body.x, body.z, body.s, body.y);
    console.log(JSON.stringify({
      sec: +(step / 60).toFixed(1),
      t: +(body.s / track.length).toFixed(3),
      y: +body.y.toFixed(2),
      speed: +body.speed.toFixed(2),
      lat: +proj.lateral.toFixed(2),
      cp: body.nextCheckpoint,
      laps: body.lapsCompleted,
      pen: +wallPenetration(track, body.x, body.z, body.y, body.radius).toFixed(2),
    }));
  }
  if (body.lapsCompleted >= 3) break;
}
console.log("done", body.lapsCompleted, (body.s / track.length).toFixed(3));
