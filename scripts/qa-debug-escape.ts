import { SPEED, TRACKS } from "../src/config/constants.ts";
import { createKartBody, placeKart, stepKart } from "../src/game/physics.ts";
import { wallPenetration } from "../src/game/solidWalls.ts";
import { boundaryAt, createTrackRuntime, frameAt, projectNear } from "../src/game/tracks/trackData.ts";

const track = createTrackRuntime(TRACKS[0]);
const t = 0.482;
const s = t * track.length;
const frame = frameAt(track, s);
const bound = boundaryAt(track, s);
console.log(JSON.stringify({
  s: +s.toFixed(1),
  y: +frame.y.toFixed(2),
  left: bound.hasLeftWall,
  right: bound.hasRightWall,
}));

for (const side of [1, -1] as const) {
  const body = createKartBody("esc", "bear", true);
  placeKart(body, track, s, side * 10.5);
  body.speed = SPEED.base;
  body.yaw = Math.atan2(frame.nx * side, frame.nz * side);
  let maxAbs = 0;
  let maxPen = 0;
  for (let i = 0; i < 90; i += 1) {
    stepKart(body, { left: false, right: false, brake: false }, track, 1 / 60);
    const proj = projectNear(track, body.x, body.z, body.s, body.y);
    maxAbs = Math.max(maxAbs, Math.abs(proj.lateral));
    maxPen = Math.max(maxPen, wallPenetration(track, body.x, body.z, body.y, body.radius));
  }
  const proj = projectNear(track, body.x, body.z, body.s, body.y);
  console.log(JSON.stringify({
    side,
    endLat: +proj.lateral.toFixed(2),
    endT: +(body.s / track.length).toFixed(3),
    maxAbs: +maxAbs.toFixed(2),
    maxPen: +maxPen.toFixed(2),
    y: +body.y.toFixed(2),
  }));
}
