import { SPEED, TRACKS } from "../src/config/constants.ts";
import { createTrackRuntime, frameAt, projectNear } from "../src/game/tracks/trackData.ts";
import { createKartBody, placeKart, stepKart } from "../src/game/physics.ts";
import { wallPenetration } from "../src/game/solidWalls.ts";

const START_REACH = SPEED.base * 10;

function cliffSeats(track: ReturnType<typeof createTrackRuntime>) {
  const stride = Math.floor(track.length / 28);
  const seats: { i: number; s: number; t: number; x: number; z: number; y: number; side: number }[] = [];
  for (let i = 0; i < 28; i += 1) {
    const s = i * stride;
    const frame = frameAt(track, s);
    const side = i % 2 === 0 ? -1 : 1;
    const extra = 34 + (i % 3) * 8;
    const min = track.def.roadHalfWidth + 18;
    const lat = side * (min + extra);
    let x = frame.x + frame.nx * lat;
    let z = frame.z + frame.nz * lat;
    const proj = projectNear(track, x, z, frame.s);
    if (Math.abs(proj.lateral) < min) {
      const fix = (proj.lateral >= 0 ? 1 : -1) * (min + extra);
      x = proj.frame.x + proj.frame.nx * fix;
      z = proj.frame.z + proj.frame.nz * fix;
    }
    seats.push({ i, s, t: frame.s / track.length, x, z, y: frame.y, side });
  }
  return seats;
}

function auditTrack(id: (typeof TRACKS)[number]["id"]) {
  const track = createTrackRuntime(TRACKS.find((item) => item.id === id)!);
  const walls = track.solidWalls;
  let inwardFails = 0;
  let outward = 0;
  for (const seg of walls.segments) {
    const mx = (seg.x1 + seg.x2) * 0.5;
    const mz = (seg.z1 + seg.z2) * 0.5;
    const proj = projectNear(track, mx, mz, undefined, (seg.yMin + seg.yMax) * 0.5);
    const towardRoad = (proj.frame.x - mx) * seg.nx + (proj.frame.z - mz) * seg.nz;
    if (seg.source === "main" && towardRoad < 0) {
      outward += 1;
    }
    const probe = Math.hypot(seg.nx, seg.nz);
    if (probe < 0.5) inwardFails += 1;
  }

  let closedHoles = 0;
  for (let i = 0; i < track.samples.length; i += 1) {
    const bound = track.boundaries[i];
    const frame = track.samples[i];
    for (const side of [1, -1] as const) {
      const closed = side > 0 ? bound.hasLeftWall : bound.hasRightWall;
      if (!closed) continue;
      const wx = frame.x + frame.nx * side * (track.def.roadHalfWidth + 0.55);
      const wz = frame.z + frame.nz * side * (track.def.roadHalfWidth + 0.55);
      const pen = wallPenetration(track, wx, wz, frame.y, 0.2);
      if (pen < 0.02) closedHoles += 1;
    }
  }

  const seats = cliffSeats(track);
  const startStairs = seats.filter((seat) => {
    const along = Math.min(seat.s, track.length - seat.s);
    const nearStart = Math.hypot(seat.x - track.samples[0].x, seat.z - track.samples[0].z) < START_REACH;
    return along <= START_REACH || nearStart || seat.t <= 10 / 40;
  });
  const roadHits = seats.filter((seat) => {
    for (const frame of track.samples) {
      if (Math.hypot(frame.x - seat.x, frame.z - seat.z) < track.def.roadHalfWidth + 8 && Math.abs(frame.y - seat.y) < 6) return true;
    }
    return false;
  });

  const body = createKartBody("p", "bear", true);
  placeKart(body, track, 8, 0);
  body.speed = SPEED.base;
  let laps: number[] = [0];
  let penetrations = 0;
  let stalls = 0;
  const dt = 1 / 60;
  for (let step = 0; step < 60 * 130; step += 1) {
    const input = { left: false, right: false, brake: false };
    if (step % 90 === 40) input.left = true;
    if (step % 90 === 70) input.right = true;
    stepKart(body, input, track, dt);
    const pen = wallPenetration(track, body.x, body.z, body.y, body.radius);
    if (pen > 0.35) penetrations += 1;
    if (body.speed < 4 && body.wallHit) stalls += 1;
    if (body.lapsCompleted !== laps[laps.length - 1]) laps.push(body.lapsCompleted);
  }

  const finishBody = createKartBody("f", "bear", true);
  placeKart(finishBody, track, track.length - 6, 0);
  finishBody.speed = SPEED.base;
  finishBody.nextCheckpoint = 0;
  finishBody.lapReady = true;
  for (let step = 0; step < 60 * 2; step += 1) {
    stepKart(finishBody, { left: false, right: false, brake: false }, track, dt);
  }

  console.log(JSON.stringify({
    id,
    length: Number(track.length.toFixed(1)),
    segments: walls.segments.length,
    seamGaps: walls.seamGaps,
    inwardFails: walls.inwardFails,
    outwardMain: outward,
    closedHoles,
    startStairs: startStairs.map((seat) => ({ i: seat.i, t: Number(seat.t.toFixed(3)), x: Number(seat.x.toFixed(1)), z: Number(seat.z.toFixed(1)) })),
    startStairCount: startStairs.length,
    roadHitStairs: roadHits.length,
    simLaps: laps,
    simPenetrations: penetrations,
    simStalls: stalls,
    wrapLap: finishBody.lapsCompleted,
    wrapCheckpoint: finishBody.nextCheckpoint,
    wrapReady: finishBody.lapReady,
  }, null, 2));
}

for (const track of TRACKS) auditTrack(track.id);
