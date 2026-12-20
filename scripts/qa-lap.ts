import { SPEED, TRACKS } from "../src/config/constants.ts";
import { aiDriveInput, createKartBody, placeKart, stepKart } from "../src/game/physics.ts";
import { createTrackRuntime } from "../src/game/tracks/trackData.ts";
import { wallPenetration } from "../src/game/solidWalls.ts";

const track = createTrackRuntime(TRACKS[0]);
const body = createKartBody("p", "bear", true);
placeKart(body, track, 8, 0);
body.speed = SPEED.base * 0.94;
const dt = 1 / 60;
const marks: { t: number; lap: number; cp: number; ready: boolean; s: number }[] = [];
let lastLap = 0;
let lastCp = body.nextCheckpoint;
let pens = 0;
let maxPen = 0;
for (let step = 0; step < 60 * 280; step += 1) {
  stepKart(body, aiDriveInput(body, track), track, dt);
  const pen = wallPenetration(track, body.x, body.z, body.y, body.radius);
  if (pen > 0.2) {
    pens += 1;
    maxPen = Math.max(maxPen, pen);
  }
  if (body.lapsCompleted !== lastLap || body.nextCheckpoint !== lastCp) {
    marks.push({
      t: Number((step * dt).toFixed(2)),
      lap: body.lapsCompleted,
      cp: body.nextCheckpoint,
      ready: body.lapReady,
      s: Number((body.s / track.length).toFixed(3)),
    });
    lastLap = body.lapsCompleted;
    lastCp = body.nextCheckpoint;
  }
  if (body.lapsCompleted >= 3) break;
}
console.log(JSON.stringify({
  finishedLaps: body.lapsCompleted,
  time: marks.at(-1)?.t ?? 0,
  pens,
  maxPen: Number(maxPen.toFixed(3)),
  marks,
}, null, 2));
