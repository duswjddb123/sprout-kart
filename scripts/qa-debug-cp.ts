import { SPEED, TRACKS } from "../src/config/constants.ts";
import { aiDriveInput, createKartBody, placeKart, stepKart } from "../src/game/physics.ts";
import { createTrackRuntime } from "../src/game/tracks/trackData.ts";

const track = createTrackRuntime(TRACKS[0]);
const body = createKartBody("p", "bear", true);
placeKart(body, track, 8, 0);
body.speed = SPEED.base * 0.94;
const dt = 1 / 60;
let prevS = body.s;
for (let step = 0; step < 60 * 80; step += 1) {
  stepKart(body, aiDriveInput(body, track), track, dt);
  let ds = body.s - prevS;
  if (ds > track.length * 0.5) ds -= track.length;
  if (ds < -track.length * 0.5) ds += track.length;
  const t = body.s / track.length;
  if ((t > 0.62 && t < 0.82) || Math.abs(ds) > 8) {
    if (step % 3 === 0 || Math.abs(ds) > 8) {
      console.log(JSON.stringify({
        step,
        t: +t.toFixed(4),
        ds: +ds.toFixed(2),
        cp: body.nextCheckpoint,
        ready: body.lapReady,
        spd: +body.speed.toFixed(1),
      }));
    }
  }
  prevS = body.s;
  if (body.nextCheckpoint === 7 && t > 0.8) break;
}
