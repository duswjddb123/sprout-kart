import {
  CHECKPOINT_FRACTIONS,
  COLLISION,
  COLLISION_TEMP_SLOW_MULT,
  COLLISION_TEMP_SLOW_SEC,
  DRIFT,
  MAX_DRIFT_HOLD_SEC,
  MAX_TRACK_SLOPE_DEG,
  LAND_BOOST_MUL,
  LAND_BOOST_SEC,
  CLOVER_AWAKEN_MUL,
  CLOVER_AWAKEN_SEC,
  KART_COLLISION_COOLDOWN_SEC,
  KART_COLLISION_Y_GAP,
  COURSE_MIN_CLEAR,
  KART_BODY_LENGTH,
  KART_BODY_WIDTH,
  giftPickupReach,
  SUSPENSION_PITCH_LAMBDA,
  SUSPENSION_Y_LAMBDA,
  GROUND_FOLLOW_LAMBDA,
  GROUND_FOLLOW_DOWN_LAMBDA,
  WALL_KNOCK_SEC,
  WALL_SAFE_INSET,
  UNSTUCK_HOLD_SEC,
  UNSTUCK_IMMUNE_SEC,
  UNSTUCK_MOVE_EPS,
  UNSTUCK_OVERLAP_SEC,
  UNSTUCK_RESCUE_KMH,
  SHORTCUT_HALF_WIDTH,
  STACK_TEMP_COLLISION_SLOW,
  START_BOOST_DECAY_SEC,
  START_BOOST_HOLD_SEC,
  START_BOOST_MULT,
  START_PEDAL_BOOST_MAX_SEC,
  START_PEDAL_NORMAL_MAX_SEC,
  BLUE_RAMP_BOOST_MULT,
  BLUE_RAMP_FLIGHT_SEC,
  BLUE_RAMP_PEAK_HEIGHT,
  STAIR_BOOST_COOLDOWN_SEC,
  STAIR_BOOST_MULT,
  WALL_COLLISION_COOLDOWN_SEC,
  WALL_PENALTY_COOLDOWN_SEC,
  WALL_PENALTY_IMMUNE_SEC,
  HAZARD_SLOW_FACTOR,
  WALL_PUSH_IN_MARGIN,
  COLLISION_SLOW_IMMUNITY_SEC,
  WALL_BOUNCE_RETAIN,
  WALL_BOUNCE_MIN_KMH,
  WALL_BOUNCE_SLOW_SEC,
  WALL_BOUNCE_SLOW_MUL,
  WALL_BOUNCE_MAX_ANGLE_DEG,
  WALL_BOUNCE_PUSH_OUT,
  WALL_HEADING_ALIGN_FACTOR,
  WALL_BOUNCE_SPEED_KEEP,
  TIRE_WEAR_STEP_PERCENT,
  TIRE_WEAR_MAX_STEPS,
  TIRE_SPEED_FLOOR_RATIO,
  BRAKE_RAMP_SEC,
  BRAKE_REMAIN_RATIO,
  BRAKE_MIN_KMH,
  SHIELD_DURATION_SEC,
  SHIELD_MAX_CHARGES,
  TIRE_PERIODIC_INTERVAL_SEC,
  TIRE_SPEED_WEAR_SPAN,
  tireWearPer15s,
  TANUKI_CLOVER_BOOST_SEC,
  TANUKI_CLOVER_BOOST_MUL,
  TANUKI_CLOVER_BOOST_COOLDOWN_SEC,
  TANUKI_ROSE_RELIEF,
  AI_WALL_CLEAR_M,
  AI_LOOKAHEAD_MIN_M,
  AI_LOOKAHEAD_MAX_M,
  aiPitTirePct,
  SWIPE_STEER_BOOL_MIN,
  AI_GUARD_RANGE_MIN_M,
  AI_GUARD_RANGE_MAX_M,
  AI_ROSE_LOOK_M,
  AI_CLOVER_LOOK_M,
  AI_TANUKI_CLOVER_LOOK_M,
  AI_TANUKI_CLOVER_BLEND,
  AI_CLOVER_BLEND,
  DRIFT_CHARGE_SEC,
  GRID_FRONT_GAP_M,
  GRID_LANE_OFFSET_M,
  GRID_ROW_SPACING_M,
  GRID_STAGGER_M,
  JUMP,
  PICKUP,
  PIT_BOOST_CAP,
  PIT_ENTRY_MAX_SEC,
  PIT_ENTRY_MIN_SPEED_RATIO,
  PIT_ENTRY_TARGET_SEC,
  PIT_EXIT_BOOST_DECAY_SEC,
  PIT_EXIT_BOOST_HOLD_SEC,
  PIT_EXIT_BOOST_MULT,
  PIT_EXIT_BUFF_DURATION,
  PIT_EXIT_SPEED_BONUS,
  PIT_POST_MERGE_BOOST_DECAY_SEC,
  PIT_POST_MERGE_BOOST_MULT,
  DRIVE_SPEED,
  ICE_DRIFT_SLIP_MUL,
  ICE_GRIP_AI,
  ICE_GRIP_PLAYER_DRIFT,
  ICE_GRIP_PLAYER_STEER,
  ICE_GRIP_PLAYER_STRAIGHT,
  ICE_MICRO_SLIDE_AI,
  ICE_MICRO_SLIDE_PLAYER,
  ICE_SLIP_ANGLE_MAX,
  ICE_SLIP_KEEP,
  GLOBAL_SPEED_SCALE,
  HUD_KMH_PER_MPS,
  MAX_TOTAL_SPEED_MULT,
  CLOVER_DRIFT_OVERDRIVE_CHARGE_SEC,
  CLOVER_DRIFT_OVERDRIVE_BONUS,
  CLOVER_TIRE_COOL_CRUISE,
  CLOVER_HYPER_MUL,
  BEAR_SLAB_BLEND_SEC,
  BULL_SQUASH_LIFT_M,
  BULL_SQUASH_OUT_SEC,
  BULL_SQUASH_STUN_SEC,
  BULL_FINISH_WALL_PUSH_M,
  BEAR_SLAB_MIN_KMH,
  HAMSTER_METEOR_GIANT_SLOW,
  HAMSTER_METEOR_GIANT_SLOW_SEC,
  HAMSTER_METEOR_GIANT_SPIN_SEC,
  HAMSTER_METEOR_MIN_KMH,
  HAMSTER_METEOR_REVERSE_SEC,
  HAMSTER_FINAL_AIRBORNE_SEC,
  HAMSTER_FINAL_AIRBORNE_HEIGHT,
  BULL_FINISH_SEC,
  BULL_FINISH_AIRBORNE_SEC,
  BULL_FINISH_AIRBORNE_HEIGHT,
  BULL_STAMPEDE_KNOCK_MUL,
  BULL_FINISH_KNOCK_MUL,
  HAMSTER_METEOR_SMALL_IMMUNE_SEC,
  HAMSTER_METEOR_SMALL_SPIN_SEC,
  HAMSTER_METEOR_SLOW,
  HAMSTER_METEOR_SLOW_SEC,
  TANUKI_AIRBORNE_HEIGHT,
  TANUKI_AIRBORNE_SEC,
  TANUKI_STORM_STUN_SEC,
  TANUKI_TORNADO_HIT_CD,
  TANUKI_KNOCK_REACH_SEC,
  TANUKI_KNOCK_SEC,
  TANUKI_KNOCK_SPEED_MAX,
  TANUKI_KNOCK_SPEED_MIN,
  TANUKI_PULL_MIN_KMH,
  TANUKI_PULL_STEER_AI,
  TANUKI_PULL_STEER_PLAYER,
  getUltimate,
  PIT_DIVIDER_START_AHEAD,
  PIT_WALL_MARGIN,
  SPEED,
  USE_BLACKHOLE_PIT_TUNNEL,
  STEER,
  PLAYER_NORMAL_STEER_SCALE,
  PLAYER_DRIFT_STEER_SCALE,
  WRONG_WAY,
  getCharacter,
  type CharacterId,
  type DriveMode,
} from "../config/constants";
import { clamp, damp, lerp, positiveMod, wrapAngle } from "./math";
import { aiDifficultyPreset } from "./aiDifficulty";
import { containPitNetwork, driveCorridor, insideDriveBounds, pitApproachWidthOf, PIT_FORK_TAPER_M, pitBranchAt, pitDividerColliderOffset, pitForkAt, pitForkShift, pitOuterWiden, pitSideAt, pitSurfaceY, pitTunnelTrigger, type PitForkSpan } from "./pitHub";
import { rampAt, rampSidePush, rampSurfaceY, straightRunway } from "./ramps";
import { resolveSolidWalls, substepCount, wallPenetration } from "./solidWalls";
import { boundaryAt, checkpointCursor, frameAt, loopDelta, onShortcut, pitApproach, pitAt, projectNear, type PitId, type TrackRuntime } from "./tracks/trackData";
import { applyIceLoopExitBlend, applyIceLoopRail, ICE_LOOP_KART_LIFT, ICE_LOOP_SURFACE_LIFT, iceLoopWorldPoint, inIceLoopRail } from "./tracks/iceLoop";

export interface DriveInput {
  left: boolean;
  right: boolean;
  brake: boolean;
  shield?: boolean;
  drift?: boolean;
  /** 아날로그 조향. +1 좌, -1 우. 없으면 left/right 디지털 입력을 쓴다. */
  steer?: number;
}

export function steerAxisOf(input: DriveInput): number {
  if (typeof input.steer === "number" && Number.isFinite(input.steer)) {
    return clamp(input.steer, -1, 1);
  }
  return (input.left ? 1 : 0) - (input.right ? 1 : 0);
}

export interface KartBody {
  id: string;
  characterId: CharacterId;
  slotIndex: number;
  isPlayer: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  s: number;
  travel: number;
  speed: number;
  mode: DriveMode;
  driftTimer: number;
  driftChargeTime: number;
  driftChargeTier: 0 | 1 | 2 | 3;
  driftTierFlash: 0 | 1 | 2 | 3;
  driftReleased: boolean;
  driftTurboMul: number;
  driftTurboDuration: number;
  driftLatch: boolean;
  iceVx: number;
  iceVz: number;
  iceSlideYaw: number;
  iceReady: boolean;
  landBoostTimer: number;
  cloverAwakenTimer: number;
  landed: boolean;
  jumped: boolean;
  boostTimer: number;
  boostCooldown: number;
  steerHold: number;
  neutralTime: number;
  steerMul: number;
  steerVisual: number;
  tireTime: number;
  tireHealth: number;
  tireWearTimer: number;
  tireWearPulse: boolean;
  cloverGraceTimer: number;
  cloverGraceCooldown: number;
  cloverGraceStarted: boolean;
  tireWearSteps: number;
  prevTireWearSteps: number;
  tireWearMultiplier: number;
  tireSpeedMultiplier: number;
  tireTarget: number;
  collisionTireCooldown: number;
  collisionPenaltyLocked: boolean;
  kartChargeTimer: number;
  kartChargeMul: number;
  kartChargeCooldown: number;
  kartChargeStarted: boolean;
  unstuckImmune: number;
  unstuckHold: number;
  unstuckOverlap: number;
  unstuckMarkT: number;
  unstuckMarkX: number;
  unstuckMarkZ: number;
  lastValidS: number;
  flying: boolean;
  flightTime: number;
  flightStartS: number;
  flightDist: number;
  flightDuration: number;
  rampHold: boolean;
  tireFrom: number;
  tireBlend: number;
  tireDecayTimer: number;
  tireDecayStarted: boolean;
  speedDecayTimer: number;
  decaySteps: number;
  timeDecayMultiplier: number;
  speedDecayStarted: boolean;
  wallKnockTimer: number;
  scrape: number;
  hitCooldown: number;
  wallCooldown: number;
  wallPenaltyImmuneTimer: number;
  radius: number;
  halfLength: number;
  mass: number;
  collisionResist: number;
  inPitLane: boolean;
  pitLock: number;
  pitStopping: boolean;
  pitGrace: number;
  pitGraceId: 0 | PitId;
  wantPit: "tire" | "character" | null;
  committedPit: 0 | PitId;
  pitPhase: "none" | "entry" | "box" | "exit";
  pitStopsThisLap: number;
  pitUsedThisLap: boolean;
  activePitId: 0 | PitId;
  pitProgress: number;
  pitTransitTimer: number;
  pitExpressKind: "entry" | "exit" | null;
  pitExpressSpeed: number;
  pitExpressLength: number;
  pitPassThrough: boolean;
  pitExpressing: boolean;
  pitMergeBoostElapsed: number;
  pitEntryTime: number;
  pitExitTime: number;
  pitGateBlockTimer: number;
  pitBoostElapsed: number;
  pitBoostAnnounce: boolean;
  pitExitBuffTimer: number;
  pitFlybyAnnounce: boolean;
  spinTimer: number;
  slipTimer: number;
  nextCheckpoint: number;
  checkpointsPassed: boolean[];
  lapReady: boolean;
  lapsCompleted: number;
  hasStartedRace: boolean;
  stairBoostTimer: number;
  stairBoostCooldown: number;
  rampLatch: boolean;
  wrongWayTime: number;
  wrongWay: boolean;
  finished: boolean;
  finishTime: number;
  driftStarted: boolean;
  boostStarted: boolean;
  wallHit: boolean;
  kartHit: boolean;
  bumpTimer: number;
  airTime: number;
  asleep: boolean;
  roseTimer: number;
  itemBoostTimer: number;
  itemBoostFactor: number;
  roseShield: number;
  steerGuard: number;
  bumperTimer: number;
  slowTimer: number;
  slowFactor: number;
  hazardSlowTimer: number;
  skillSlowTimer: number;
  skillSlowFactor: number;
  meteorSlowTimer: number;
  meteorSlowFactor: number;
  reverseControlTimer: number;
  meteorSpinTimer: number;
  meteorSpinSec: number;
  smallMeteorImmuneTimer: number;
  airborneTimer: number;
  airborneAge: number;
  airborneHeight: number;
  meteorAirborne: boolean;
  bullAirborne: boolean;
  bullFinishTimer: number;
  bullFinishAge: number;
  bullFinishFired: boolean;
  tornadoHitCd: number;
  stormStunTimer: number;
  airborneLanded: boolean;
  tornadoPullTimer: number;
  tornadoPullS: number;
  tornadoPullD: number;
  tornadoPullRate: number;
  tornadoPullSpeed: number;
  tornadoKnockTimer: number;
  tornadoKnockVel: number;
  tornadoWallImpact: boolean;
  skillAcornHits: number;
  skillAcornWindow: number;
  freezeTimer: number;
  tempCollisionSlowTimer: number;
  wallCollisionCooldown: number;
  collisionSlowImmunityTimer: number;
  kartCollisionCooldowns: Map<string, number>;
  cloverCount: number;
  startBoostElapsed: number;
  startStunTimer: number;
  speedNotes: { kind: "fast" | "slow"; percent: number; note?: string }[];
  wallBounceTimer: number;
  wallBounceSlowTimer: number;
  isBrakeGuarding: boolean;
  brakeHeld: boolean;
  brakeHoldTime: number;
  brakeEntrySpeed: number;
  shieldCharges: number;
  shieldTimer: number;
  shieldHeld: boolean;
  homingTargetId: string;
  guardChargeIds: Set<string>;
  aiSpeedMul: number;
  tutorialDummy: boolean;
  aiGuardHold: number;
  aiGuardKey: string;
  aiSteerHold: number;
  wallBounceNx: number;
  wallBounceNz: number;
  wallReboundVx: number;
  wallReboundVz: number;
  wallReboundCooldown: number;
  preStepX: number;
  preStepZ: number;
  impactHop: number;
  impactRoll: number;
  impactWobble: number;
  impactX: number;
  impactZ: number;
  impactStrength: number;
  ultimateGauge: number;
  ultimateTimer: number;
  ultimateMaxTimer: number;
  ultimateExtend: number;
  ultimateSpeedMul: number;
  ultimateMeteorWait: number;
  ultimateMeteorsLeft: number;
  ultimateStormWait: number;
  ultimateFreezeCd: number;
  slabSpeedMul: number;
  slabSpeedTarget: number;
  slabSlowing: boolean;
  bearSlabLane: number | null;
  squashStunTimer: number;
  squashAge: number;
  squashRecover: number;
  squashLockX: number;
  squashLockY: number;
  squashLockZ: number;
  ceremonyTimer: number;
  bullHitVictims: Set<string>;
  bullHuntLane: number | null;
  goldShieldTimer: number;
  goldShieldCharges: number;
  cloverMagnetTimer: number;
  tireCoolTimer: number;
  driftOverdriveTimer: number;
  slipstreamTimer: number;
  slipstreamMul: number;
  slipstreamWallImmune: boolean;
  hyperTurboTimer: number;
  skillOverclock: boolean;
  roseDropImmuneTimer: number;
  loopLocked: boolean;
  loopBoostLeft: number;
  loopLat: number;
  loopUpX: number;
  loopUpY: number;
  loopUpZ: number;
  loopTx: number;
  loopTy: number;
  loopTz: number;
}

export interface SpeedFactors {
  mode: number;
  steer: number;
  tire: number;
}

export function syncBodyStats(body: KartBody): void {
  const stats = getCharacter(body.characterId);
  body.mass = stats.mass;
  body.collisionResist = stats.collisionResist;
  body.radius = 0.92 * stats.scale;
  body.halfLength = KART_BODY_LENGTH * 0.5 * stats.scale;
}

export function createKartBody(id: string, characterId: CharacterId, isPlayer: boolean, slotIndex = 0): KartBody {
  const body: KartBody = {
    id,
    characterId,
    slotIndex,
    isPlayer,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    s: 0,
    travel: 0,
    speed: 0,
    mode: "NORMAL",
    driftTimer: 0,
    driftChargeTime: 0,
    driftChargeTier: 0,
    driftTierFlash: 0,
    driftReleased: false,
    driftTurboMul: 1,
    driftTurboDuration: DRIFT.boostDuration,
    driftLatch: false,
    iceVx: 0,
    iceVz: 1,
    iceSlideYaw: 0,
    iceReady: false,
    landBoostTimer: 0,
    cloverAwakenTimer: 0,
    landed: false,
    jumped: false,
    boostTimer: 0,
    boostCooldown: 0,
    steerHold: 0,
    neutralTime: 0.2,
    steerMul: 1,
    steerVisual: 0,
    tireTime: 0,
    tireHealth: 100,
    tireWearTimer: 0,
    tireWearPulse: false,
    cloverGraceTimer: 0,
    cloverGraceCooldown: 0,
    cloverGraceStarted: false,
    tireWearSteps: 0,
    prevTireWearSteps: 0,
    tireWearMultiplier: 1,
    tireSpeedMultiplier: 1,
    tireTarget: 1,
    collisionTireCooldown: 0,
    collisionPenaltyLocked: false,
    kartChargeTimer: 0,
    kartChargeMul: 1,
    kartChargeCooldown: 0,
    kartChargeStarted: false,
    unstuckImmune: 0,
    unstuckHold: 0,
    unstuckOverlap: 0,
    unstuckMarkT: 0,
    unstuckMarkX: 0,
    unstuckMarkZ: 0,
    lastValidS: 0,
    flying: false,
    flightTime: 0,
    flightStartS: 0,
    flightDist: 0,
    flightDuration: 0,
    rampHold: false,
    tireFrom: 1,
    tireBlend: 1,
    tireDecayTimer: 0,
    tireDecayStarted: false,
    speedDecayTimer: 0,
    decaySteps: 0,
    timeDecayMultiplier: 1,
    speedDecayStarted: false,
    wallKnockTimer: 0,
    scrape: 0,
    hitCooldown: 0,
    wallCooldown: 0,
    wallPenaltyImmuneTimer: 0,
    radius: 0.92,
    halfLength: KART_BODY_LENGTH * 0.5,
    mass: 1,
    collisionResist: 1,
    inPitLane: false,
    pitLock: 0,
    pitStopping: false,
    pitGrace: 0,
    pitGraceId: 0,
    wantPit: null,
    committedPit: 0,
    pitPhase: "none",
    pitStopsThisLap: 0,
    pitUsedThisLap: false,
    activePitId: 0,
    pitProgress: 0,
    pitTransitTimer: 0,
    pitExpressKind: null,
    pitExpressSpeed: 0,
    pitExpressLength: 0,
    pitPassThrough: false,
    pitExpressing: false,
    pitMergeBoostElapsed: 0,
    pitEntryTime: 0,
    pitExitTime: 0,
    pitGateBlockTimer: 0,
    pitBoostElapsed: 0,
    pitBoostAnnounce: false,
    pitExitBuffTimer: 0,
    pitFlybyAnnounce: false,
    spinTimer: 0,
    slipTimer: 0,
    nextCheckpoint: 0,
    checkpointsPassed: CHECKPOINT_FRACTIONS.map(() => false),
    lapReady: false,
    lapsCompleted: 0,
    hasStartedRace: false,
    stairBoostTimer: 0,
    stairBoostCooldown: 0,
    rampLatch: false,
    wrongWayTime: 0,
    wrongWay: false,
    finished: false,
    finishTime: 0,
    driftStarted: false,
    boostStarted: false,
    wallHit: false,
    kartHit: false,
    bumpTimer: 0,
    airTime: 0,
    asleep: false,
    roseTimer: 0,
    itemBoostTimer: 0,
    itemBoostFactor: 1,
    roseShield: 0,
    steerGuard: 0,
    bumperTimer: 0,
    slowTimer: 0,
    slowFactor: 1,
    hazardSlowTimer: 0,
    skillSlowTimer: 0,
    skillSlowFactor: 1,
    meteorSlowTimer: 0,
    meteorSlowFactor: 1,
    reverseControlTimer: 0,
    meteorSpinTimer: 0,
    meteorSpinSec: 0,
    smallMeteorImmuneTimer: 0,
    airborneTimer: 0,
    airborneAge: 0,
    airborneHeight: 0,
    meteorAirborne: false,
    bullAirborne: false,
    bullFinishTimer: 0,
    bullFinishAge: 0,
    bullFinishFired: false,
    tornadoHitCd: 0,
    stormStunTimer: 0,
    airborneLanded: false,
    tornadoPullTimer: 0,
    tornadoPullS: 0,
    tornadoPullD: 0,
    tornadoPullRate: 0,
    tornadoPullSpeed: 0,
    tornadoKnockTimer: 0,
    tornadoKnockVel: 0,
    tornadoWallImpact: false,
    skillAcornHits: 0,
    skillAcornWindow: 0,
    freezeTimer: 0,
    tempCollisionSlowTimer: 0,
    wallCollisionCooldown: 0,
    collisionSlowImmunityTimer: 0,
    kartCollisionCooldowns: new Map(),
    cloverCount: 0,
    startBoostElapsed: 0,
    startStunTimer: 0,
    speedNotes: [],
    wallBounceTimer: 0,
    wallBounceSlowTimer: 0,
    isBrakeGuarding: false,
    brakeHeld: false,
    brakeHoldTime: 0,
    brakeEntrySpeed: 0,
    shieldCharges: SHIELD_MAX_CHARGES,
    shieldTimer: 0,
    shieldHeld: false,
    homingTargetId: "",
    guardChargeIds: new Set(),
    aiSpeedMul: 1,
    tutorialDummy: false,
    aiGuardHold: 0,
    aiGuardKey: "",
    aiSteerHold: 0,
    wallBounceNx: 0,
    wallBounceNz: 0,
    wallReboundVx: 0,
    wallReboundVz: 0,
    wallReboundCooldown: 0,
    preStepX: 0,
    preStepZ: 0,
    impactHop: 0,
    impactRoll: 0,
    impactWobble: 0,
    impactX: 0,
    impactZ: 0,
    impactStrength: 0,
    ultimateGauge: 0,
    ultimateTimer: 0,
    ultimateMaxTimer: 0,
    ultimateExtend: 0,
    ultimateSpeedMul: 1,
    ultimateMeteorWait: 0,
    ultimateMeteorsLeft: 0,
    ultimateStormWait: 0,
    ultimateFreezeCd: 0,
    slabSpeedMul: 1,
    slabSpeedTarget: 1,
    slabSlowing: false,
    bearSlabLane: null,
    squashStunTimer: 0,
    squashAge: 0,
    squashRecover: 0,
    squashLockX: 0,
    squashLockY: 0,
    squashLockZ: 0,
    ceremonyTimer: 0,
    bullHitVictims: new Set(),
    bullHuntLane: null,
    goldShieldTimer: 0,
    goldShieldCharges: 0,
    cloverMagnetTimer: 0,
    tireCoolTimer: 0,
    driftOverdriveTimer: 0,
    slipstreamTimer: 0,
    slipstreamMul: 1,
    slipstreamWallImmune: false,
    hyperTurboTimer: 0,
    skillOverclock: false,
    roseDropImmuneTimer: 0,
    loopLocked: false,
    loopBoostLeft: 0,
    loopLat: 0,
    loopUpX: 0,
    loopUpY: 1,
    loopUpZ: 0,
    loopTx: 0,
    loopTy: 0,
    loopTz: 1,
  };
  syncBodyStats(body);
  return body;
}

export function clearStepFlags(body: KartBody): void {
  body.tornadoWallImpact = false;
  body.driftStarted = false;
  body.boostStarted = false;
  body.driftTierFlash = 0;
  body.driftReleased = false;
  body.landed = false;
  body.jumped = false;
  body.wallHit = false;
  body.kartHit = false;
  body.tireDecayStarted = false;
  body.speedDecayStarted = false;
}

export function resetRaceState(body: KartBody): void {
  body.mode = "NORMAL";
  body.driftTimer = 0;
  body.driftChargeTime = 0;
  body.driftChargeTier = 0;
  body.driftTierFlash = 0;
  body.driftReleased = false;
  body.driftTurboMul = 1;
  body.driftTurboDuration = DRIFT.boostDuration;
  body.driftLatch = false;
  body.iceVx = 0;
  body.iceVz = 1;
  body.iceSlideYaw = 0;
  body.iceReady = false;
  body.landBoostTimer = 0;
  body.cloverAwakenTimer = 0;
  body.landed = false;
  body.jumped = false;
  body.boostTimer = 0;
  body.boostCooldown = 0;
  body.steerHold = 0;
  body.neutralTime = 0.2;
  body.steerMul = 1;
  body.steerVisual = 0;
  body.tireTime = 0;
  body.tireHealth = 100;
  body.tireWearTimer = 0;
  body.tireWearPulse = false;
  body.cloverGraceTimer = 0;
  body.cloverGraceCooldown = 0;
  body.cloverGraceStarted = false;
  body.tireWearSteps = 0;
  body.prevTireWearSteps = 0;
  body.tireWearMultiplier = 1;
  body.tireSpeedMultiplier = 1;
  body.tireTarget = 1;
  body.tireFrom = 1;
  body.tireBlend = 1;
  body.tireDecayTimer = 0;
  body.tireDecayStarted = false;
  body.speedDecayTimer = 0;
  body.decaySteps = 0;
  body.timeDecayMultiplier = 1;
  body.speedDecayStarted = false;
  body.wallKnockTimer = 0;
  body.scrape = 0;
  body.hitCooldown = 0;
  body.wallCooldown = 0;
  body.wallPenaltyImmuneTimer = 0;
  body.bumpTimer = 0;
  body.kartHit = false;
  body.airTime = 0;
  body.asleep = false;
  body.roseTimer = 0;
  body.itemBoostTimer = 0;
  body.itemBoostFactor = 1;
  body.roseShield = 0;
  body.steerGuard = 0;
  body.bumperTimer = 0;
  body.slowTimer = 0;
  body.slowFactor = 1;
  body.hazardSlowTimer = 0;
  body.skillSlowTimer = 0;
  body.skillSlowFactor = 1;
  clearMeteorDebuffs(body);
  clearStormDebuffs(body);
  body.skillAcornHits = 0;
  body.skillAcornWindow = 0;
  body.freezeTimer = 0;
  body.tempCollisionSlowTimer = 0;
  body.wallCollisionCooldown = 0;
  body.collisionSlowImmunityTimer = 0;
  body.collisionTireCooldown = 0;
  clearKartCharge(body);
  body.unstuckImmune = 0;
  body.unstuckHold = 0;
  body.unstuckOverlap = 0;
  body.unstuckMarkT = 0;
  body.unstuckMarkX = body.x;
  body.unstuckMarkZ = body.z;
  body.lastValidS = body.s;
  body.flying = false;
  body.flightTime = 0;
  body.flightStartS = body.s;
  body.flightDist = 0;
  body.flightDuration = 0;
  body.rampHold = false;
  body.kartCollisionCooldowns.clear();
  body.cloverCount = 0;
  body.startBoostElapsed = 0;
  body.startStunTimer = 0;
  body.speedNotes = [];
  body.wallBounceTimer = 0;
  body.wallBounceSlowTimer = 0;
  body.isBrakeGuarding = false;
  body.brakeHeld = false;
  body.brakeHoldTime = 0;
  body.brakeEntrySpeed = 0;
  body.shieldCharges = SHIELD_MAX_CHARGES;
  body.shieldTimer = 0;
  body.shieldHeld = false;
  body.homingTargetId = "";
  body.guardChargeIds.clear();
  body.slabSpeedMul = 1;
  body.slabSpeedTarget = 1;
  body.slabSlowing = false;
  body.bearSlabLane = null;
  clearSquashState(body);
  body.ceremonyTimer = 0;
  body.bullHitVictims.clear();
  body.bullHuntLane = null;
  body.bullAirborne = false;
  body.bullFinishTimer = 0;
  body.bullFinishAge = 0;
  body.bullFinishFired = false;
  body.aiGuardHold = 0;
  body.aiGuardKey = "";
  body.aiSteerHold = 0;
  body.wallBounceNx = 0;
  body.wallBounceNz = 0;
  body.wallReboundVx = 0;
  body.wallReboundVz = 0;
  body.wallReboundCooldown = 0;
  body.preStepX = body.x;
  body.preStepZ = body.z;
  body.impactHop = 0;
  body.impactRoll = 0;
  body.impactWobble = 0;
  body.impactStrength = 0;
  body.steerVisual = 0;
  body.ultimateGauge = 0;
  body.ultimateTimer = 0;
  body.ultimateMaxTimer = 0;
  body.ultimateExtend = 0;
  body.ultimateSpeedMul = 1;
  body.ultimateMeteorWait = 0;
  body.ultimateMeteorsLeft = 0;
  body.ultimateStormWait = 0;
  body.ultimateFreezeCd = 0;
  clearCloverRewardState(body);
  body.committedPit = 0;
  body.pitPhase = "none";
  body.pitStopsThisLap = 0;
  body.pitUsedThisLap = false;
  body.activePitId = 0;
  body.pitProgress = 0;
  body.pitTransitTimer = 0;
  body.pitExpressKind = null;
  body.pitExpressSpeed = 0;
  body.pitExpressLength = 0;
  body.pitPassThrough = false;
  body.pitExpressing = false;
  body.pitMergeBoostElapsed = 0;
  body.pitEntryTime = 0;
  body.pitExitTime = 0;
  body.pitGateBlockTimer = 0;
  body.pitBoostElapsed = 0;
  body.pitBoostAnnounce = false;
  body.pitExitBuffTimer = 0;
  body.pitFlybyAnnounce = false;
  body.spinTimer = 0;
  body.slipTimer = 0;
  body.speed = 0;
  body.finished = false;
  body.finishTime = 0;
  body.inPitLane = false;
  body.pitLock = 0;
  body.pitStopping = false;
  body.pitGrace = 0;
  body.pitGraceId = 0;
  body.wantPit = null;
  body.nextCheckpoint = 0;
  body.checkpointsPassed = CHECKPOINT_FRACTIONS.map(() => false);
  body.lapReady = false;
  body.lapsCompleted = 0;
  body.hasStartedRace = false;
  body.stairBoostTimer = 0;
  body.stairBoostCooldown = 0;
  body.rampLatch = false;
  body.wrongWayTime = 0;
  body.wrongWay = false;
  body.loopLocked = false;
  body.loopBoostLeft = 0;
  body.loopLat = 0;
  body.loopUpX = 0;
  body.loopUpY = 1;
  body.loopUpZ = 0;
  body.loopTx = 0;
  body.loopTy = 0;
  body.loopTz = 1;
  clearStepFlags(body);
}

export function startGridTravel(row: number): number {
  return -(GRID_FRONT_GAP_M + Math.max(0, row) * GRID_ROW_SPACING_M);
}

export function startGridLateral(lane: number, halfWidth: number, row = 0): number {
  const limit = Math.max(1.2, halfWidth - 1.35);
  const stagger = (Math.max(0, row) % 2) * GRID_STAGGER_M;
  const signed = lane * GRID_LANE_OFFSET_M + (lane < 0 ? -stagger : stagger);
  return clamp(signed, -limit, limit);
}

export function placeKart(body: KartBody, track: TrackRuntime, travel: number, lateral: number): void {
  const s = positiveMod(travel, track.length);
  const frame = frameAt(track, s);
  const lat = clamp(lateral, -(track.def.roadHalfWidth - 1.35), track.def.roadHalfWidth - 1.35);
  body.travel = travel;
  body.s = s;
  body.lastValidS = s;
  body.flying = false;
  body.flightTime = 0;
  const loopPlace = iceLoopWorldPoint(track, s, lat, ICE_LOOP_SURFACE_LIFT + ICE_LOOP_KART_LIFT);
  body.x = loopPlace ? loopPlace.x : frame.x + frame.nx * lat;
  body.z = loopPlace ? loopPlace.z : frame.z + frame.nz * lat;
  body.y = loopPlace ? loopPlace.y : frame.y;
  body.loopLocked = Boolean(loopPlace);
  body.loopLat = loopPlace ? lat : 0;
  body.preStepX = body.x;
  body.preStepZ = body.z;
  body.wallReboundVx = 0;
  body.wallReboundVz = 0;
  body.wallReboundCooldown = 0;
  body.unstuckHold = 0;
  body.unstuckOverlap = 0;
  body.unstuckMarkT = s / track.length;
  body.unstuckMarkX = body.x;
  body.unstuckMarkZ = body.z;
  body.pitch = Math.atan2(frame.ty, 1);
  body.yaw = Math.atan2(frame.tx, frame.tz);
  body.iceVx = frame.tx;
  body.iceVz = frame.tz;
  body.iceSlideYaw = 0;
  body.iceReady = true;
  body.speed = 0;
  body.inPitLane = false;
  body.wantPit = null;
  body.nextCheckpoint = checkpointCursor(track.length, s);
  body.checkpointsPassed = CHECKPOINT_FRACTIONS.map(() => false);
  body.lapReady = false;
  body.hasStartedRace = travel >= 0 && s < track.length * 0.02;
  body.stairBoostTimer = 0;
  body.stairBoostCooldown = 0;
  body.rampLatch = false;
  body.wrongWayTime = 0;
  body.wrongWay = false;
}

export type TireTone = "good" | "warn" | "bad";

export interface TireView {
  tireConditionPercent: number;
  nextDecayInSec: number;
  tone: TireTone;
}

export function tireView(body: KartBody): TireView {
  const tireConditionPercent = Math.round(body.tireHealth);
  const tone: TireTone = tireConditionPercent >= 70 ? "good" : tireConditionPercent >= 45 ? "warn" : "bad";
  return {
    tireConditionPercent,
    nextDecayInSec: Math.max(0, TIRE_PERIODIC_INTERVAL_SEC - body.tireWearTimer),
    tone,
  };
}

export function tireWearStepsOf(health: number): number {
  const tireLoss = Math.max(0, 100 - Math.min(100, health));
  return Math.min(TIRE_WEAR_MAX_STEPS, Math.floor(tireLoss / TIRE_WEAR_STEP_PERCENT));
}

export function tireWearMultiplierOfHealth(health: number): number {
  const ratio = Math.max(0, Math.min(100, health)) / 100;
  return TIRE_SPEED_FLOOR_RATIO + TIRE_SPEED_WEAR_SPAN * ratio;
}

function cruiseTireMultiplier(body: KartBody): number {
  const mul = body.tireWearMultiplier;
  if (!Number.isFinite(mul) || mul <= 0) return TIRE_SPEED_FLOOR_RATIO;
  return Math.max(TIRE_SPEED_FLOOR_RATIO, Math.min(1, mul));
}

export function tireWearMultiplierOf(steps: number): number {
  const health = Math.max(0, 100 - Math.max(0, steps) * TIRE_WEAR_STEP_PERCENT);
  return tireWearMultiplierOfHealth(health);
}

export function kartBaseSpeedMps(body: KartBody, track?: TrackRuntime): number {
  const stats = getCharacter(body.characterId);
  const preset = aiDifficultyPreset();
  const skill = body.isPlayer
    ? 1
    : Math.max(preset.speedMin, Math.min(preset.speedMax, body.aiSpeedMul || preset.speedMin));
  const trackMul = track?.def.speedMul ?? 1;
  return DRIVE_SPEED * stats.speed * trackMul * skill;
}

export function cruiseFloorMps(body: KartBody, track?: TrackRuntime): number {
  return kartBaseSpeedMps(body, track) * TIRE_SPEED_FLOOR_RATIO;
}

export function cruiseFloorKmh(body: KartBody, track?: TrackRuntime): number {
  return cruiseFloorMps(body, track) * HUD_KMH_PER_MPS;
}

export function refreshTireWear(body: KartBody, announce = true, track?: TrackRuntime): void {
  const steps = tireWearStepsOf(body.tireHealth);
  const mul = tireWearMultiplierOfHealth(body.tireHealth);
  const prevMul = body.tireWearMultiplier;
  body.tireWearSteps = steps;
  body.tireWearMultiplier = mul;
  if (!announce || mul >= prevMul - 1e-6) {
    if (mul > prevMul + 1e-6) body.prevTireWearSteps = steps;
    return;
  }
  const cruiseKmh = kartBaseSpeedMps(body, track) * mul * HUD_KMH_PER_MPS;
  const floorKmh = cruiseFloorKmh(body, track);
  const cumulative = Math.round((1 - mul) * 1000) / 10;
  if (body.tireHealth <= 0 || cruiseKmh <= floorKmh + 0.05) {
    body.speedNotes.push({ kind: "slow", percent: cumulative, note: `▼ 최저속도 ${Math.round(floorKmh)}km/h 도달 · 피트 교체 추천!` });
  } else {
    body.speedNotes.push({ kind: "slow", percent: Math.max(1, Math.round((prevMul - mul) * 1000) / 10), note: "▼ 타이어 마모! 속도 감소" });
  }
  body.prevTireWearSteps = steps;
}

export function resetSpeedDecay(body: KartBody): void {
  body.speedDecayTimer = 0;
  body.decaySteps = 0;
  body.timeDecayMultiplier = 1;
  body.tireSpeedMultiplier = 1;
  body.tireTarget = 1;
  body.tireFrom = 1;
  body.tireBlend = 1;
  body.tireDecayTimer = 0;
  body.tireTime = 0;
  body.speedDecayStarted = false;
  body.tireDecayStarted = false;
  body.tireWearSteps = 0;
  body.prevTireWearSteps = 0;
  body.tireWearMultiplier = 1;
}

/** 타이어 체력만으로 순항 배율을 맞춘다. */
export function syncTireSpeedFromHealth(body: KartBody): void {
  refreshTireWear(body);
  const ratio = cruiseTireMultiplier(body);
  body.tireTarget = ratio;
  body.tireSpeedMultiplier = ratio;
  body.tireFrom = ratio;
  body.tireBlend = 1;
  body.timeDecayMultiplier = 1;
  body.decaySteps = 0;
}

export function shiftTire(body: KartBody, delta: number): void {
  body.tireHealth = clamp(body.tireHealth + delta * 100, 0, 100);
  syncTireSpeedFromHealth(body);
}

export function scaleTire(body: KartBody, factor: number): void {
  shiftTire(body, body.tireTarget * factor - body.tireTarget);
}

export function replaceTires(body: KartBody): void {
  body.tireHealth = 100;
  body.tireWearTimer = 0;
  body.tireWearPulse = false;
  body.tireWearSteps = 0;
  body.prevTireWearSteps = 0;
  body.tireWearMultiplier = 1;
  body.collisionTireCooldown = 0;
  resetSpeedDecay(body);
}

export function tickPeriodicTireWear(body: KartBody, dt: number): boolean {
  if (body.finished || body.asleep || body.tutorialDummy || dt <= 0) return false;
  if (body.tireCoolTimer > 0) return false;
  if (ultimateInvuln(body)) return false;
  body.tireWearTimer += dt;
  let dropped = false;
  const wear = tireWearPer15s(body.characterId);
  while (body.tireWearTimer >= TIRE_PERIODIC_INTERVAL_SEC) {
    body.tireWearTimer -= TIRE_PERIODIC_INTERVAL_SEC;
    body.tireHealth = Math.max(0, body.tireHealth - wear);
    dropped = true;
  }
  if (!dropped) return false;
  body.tireWearPulse = true;
  refreshTireWear(body);
  syncTireSpeedFromHealth(body);
  return true;
}

export function clearCloverGrace(body: KartBody): void {
  body.cloverGraceTimer = 0;
  body.cloverGraceCooldown = 0;
  body.cloverGraceStarted = false;
}

export function grantCloverGrace(body: KartBody): boolean {
  if (body.characterId !== "tanuki") return false;
  if (body.cloverGraceCooldown > 1e-4) return false;
  body.cloverGraceTimer = TANUKI_CLOVER_BOOST_SEC;
  body.cloverGraceCooldown = TANUKI_CLOVER_BOOST_COOLDOWN_SEC;
  body.cloverGraceStarted = true;
  body.speedNotes.push({ kind: "fast", percent: Math.round((TANUKI_CLOVER_BOOST_MUL - 1) * 100), note: "+20%↑" });
  return true;
}

export function roseSlowFactorOf(body: KartBody): number {
  if (body.characterId !== "tanuki") return PICKUP.roseSlow;
  return 1 - (1 - PICKUP.roseSlow) * (1 - TANUKI_ROSE_RELIEF);
}

export function roseSlowTimeOf(body: KartBody): number {
  if (body.characterId !== "tanuki") return PICKUP.roseSlowTime;
  return PICKUP.roseSlowTime * (1 - TANUKI_ROSE_RELIEF);
}

export function clearKartCharge(body: KartBody): void {
  body.kartChargeTimer = 0;
  body.kartChargeMul = 1;
  body.kartChargeCooldown = 0;
  body.kartChargeStarted = false;
}

/**
 * 플레이어의 카트·스탯을 newCharId로 바꾼다.
 * 같은 캐릭터를 쓰던 다른 카트가 있으면 외형만 서로 맞바꾸고, 플레이어 타이어는 옵션으로 새 바퀴가 된다.
 */
export function switchCharacter(player: KartBody, newCharId: CharacterId, _racers: KartBody[], refreshTires = true): KartBody | null {
  if (player.characterId === newCharId) return null;
  player.characterId = newCharId;
  syncBodyStats(player);
  if (player.characterId !== "bull") clearKartCharge(player);
  if (refreshTires) replaceTires(player);
  return null;
}

function syncCruiseFromTires(body: KartBody): void {
  refreshTireWear(body, false);
  const mul = cruiseTireMultiplier(body);
  body.timeDecayMultiplier = 1;
  body.decaySteps = 0;
  body.speedDecayStarted = false;
  body.tireSpeedMultiplier = mul;
  body.tireTarget = mul;
}

export function speedFactors(body: KartBody): SpeedFactors {
  const stats = getCharacter(body.characterId);
  refreshTireWear(body, false);
  const tire = cruiseTireMultiplier(body);
  let mode = 1;
  if (body.mode === "DRIFTING") {
    mode = DRIFT.slowBase * stats.driftSlowRatio;
  } else if (body.mode === "DRIFT_BOOST") {
    mode = body.driftTurboMul;
  }
  const steer = body.mode === "DRIFTING" ? 1 : body.steerMul;
  const collision = body.tempCollisionSlowTimer > 0 ? COLLISION_TEMP_SLOW_MULT : 1;
  return { mode, steer, tire: tire * collision };
}

export interface AiSense {
  gifts?: { kind: "clover" | "rose"; x: number; z: number }[];
  threats?: { x: number; z: number; ownerId?: string }[];
  dt?: number;
}

export function aiDriveInput(body: KartBody, track: TrackRuntime, karts: KartBody[] = [], sense: AiSense = {}): DriveInput {
  if (body.finished || squashLocked(body)) return { left: false, right: false, brake: false, shield: false, drift: false };
  const preset = aiDifficultyPreset();
  const look = (AI_LOOKAHEAD_MIN_M + Math.min(1, body.speed / 42) * (AI_LOOKAHEAD_MAX_M - AI_LOOKAHEAD_MIN_M)) * preset.lookaheadMul;
  const ahead = frameAt(track, body.s + look);
  const near = frameAt(track, body.s + 8);
  const proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  const half = track.def.roadHalfWidth;
  const margin = Math.max(AI_WALL_CLEAR_M, 1.84 * 0.9);
  const here = driveCorridor(track, body.s);
  const aheadCorridor = driveCorridor(track, body.s + look);
  const pitSide = pitSideAt(track, body.s);
  const needPit = !body.pitUsedThisLap && body.tireHealth <= Math.max(28, Math.min(78, aiPitTirePct(body.characterId) + preset.pitTireBias));
  body.wantPit = needPit ? "tire" : null;
  const pitNow = needPit && (pitApproach(track, body.s) || Boolean(here.preview || here.lane || here.split || aheadCorridor.preview || aheadCorridor.lane));
  let minLane = -(half - margin);
  let maxLane = half - margin;
  const applyMainLane = (corridor: typeof here): void => {
    if (pitNow) return;
    if (corridor.split && corridor.dividerLat !== null) {
      if (pitSide < 0) minLane = Math.max(minLane, corridor.dividerLat + margin);
      else maxLane = Math.min(maxLane, corridor.dividerLat - margin);
    } else if (corridor.preview || corridor.lane) {
      if (pitSide < 0) minLane = Math.max(minLane, -(half - margin));
      else maxLane = Math.min(maxLane, half - margin);
    }
  };
  applyMainLane(here);
  applyMainLane(aheadCorridor);
  const onFork = Boolean(here.lane || aheadCorridor.lane || here.preview || aheadCorridor.preview || here.split || aheadCorridor.split);
  const spread = ((body.id.charCodeAt(body.id.length - 1) % 5) - 2) * (0.35 * half) / 2;
  let lane = clamp(onFork && !pitNow ? spread * 0.25 : spread, minLane, maxLane);
  if (!onFork && Math.abs(proj.lateral) > 2.4) lane = clamp(proj.lateral * 0.35, minLane, maxLane);
  if (onFork && !pitNow) lane = clamp(0, minLane, maxLane);
  if (pitNow) lane = pitSide * (half + 1.55);
  if (!pitNow && body.bearSlabLane !== null) lane = clamp(body.bearSlabLane, minLane, maxLane);
  if (!pitNow && body.bullHuntLane !== null) lane = clamp(body.bullHuntLane, minLane, maxLane);
  const fx = Math.sin(body.yaw);
  const fz = Math.cos(body.yaw);
  const lx = fz;
  const lz = -fx;
  if (!pitNow && sense.gifts) {
    const reach = giftPickupReach(body.radius);
    for (const gift of sense.gifts) {
      const dx = gift.x - body.x;
      const dz = gift.z - body.z;
      const aheadDist = dx * fx + dz * fz;
      const giftLat = dx * lx + dz * lz;
      if (aheadDist < 2.2) continue;
      if (gift.kind === "rose" && aheadDist <= AI_ROSE_LOOK_M && Math.abs(giftLat - proj.lateral) < reach) {
        const dodge = giftLat >= proj.lateral ? -2.5 : 2.5;
        lane = clamp(lane + dodge, minLane, maxLane);
      } else if (gift.kind === "clover") {
        const tanuki = body.characterId === "tanuki";
        const lookM = tanuki ? AI_TANUKI_CLOVER_LOOK_M : AI_CLOVER_LOOK_M;
        const blend = tanuki ? AI_TANUKI_CLOVER_BLEND : AI_CLOVER_BLEND;
        const window = tanuki ? reach * 1.35 : reach;
        if (aheadDist <= lookM && Math.abs(giftLat - lane) < window) {
          lane = clamp(lane * (1 - blend) + giftLat * blend, minLane, maxLane);
        }
      }
    }
  }
  const targetBlocked = (lat: number): boolean => {
    const tx = ahead.x + ahead.nx * lat;
    const tz = ahead.z + ahead.nz * lat;
    return wallPenetration(track, tx, tz, ahead.y, KART_BODY_WIDTH * 1.1, body.s) > 0;
  };
  if (!pitNow && (targetBlocked(lane) || wallPenetration(track, ahead.x, ahead.z, ahead.y, KART_BODY_WIDTH * 1.1, body.s) > 0)) {
    lane = clamp(0, minLane, maxLane);
  }
  const blocked = karts.some((other) => {
    if (other === body || other.asleep || other.finished) return false;
    const gap = loopDelta(other.s, body.s, track.length);
    return gap > 0.4 && gap < 14 && other.speed < body.speed - 1.5 * GLOBAL_SPEED_SCALE;
  });
  if (!pitNow && (blocked || body.bumpTimer > 0 || body.wallHit)) {
    const side = onFork ? (pitSide < 0 ? 1 : -1) : spread >= 0 ? 1 : -1;
    lane = clamp(lane + side * 2.4, minLane, maxLane);
    if (targetBlocked(lane)) lane = clamp(0, minLane, maxLane);
  }
  const targetX = pitNow ? ahead.x + ahead.nx * lane : ahead.x + ahead.nx * lane;
  const targetZ = pitNow ? ahead.z + ahead.nz * lane : ahead.z + ahead.nz * lane;
  const desiredYaw = Math.atan2(targetX - body.x, targetZ - body.z);
  let aim = wrapAngle(desiredYaw - body.yaw);
  aim -= clamp(proj.lateral, -4.5, 4.5) * 0.12;
  let left = aim > 0.07;
  let right = aim < -0.07;
  const curve = Math.abs(wrapAngle(Math.atan2(ahead.tx, ahead.tz) - Math.atan2(near.tx, near.tz)));
  const sharp = curve >= preset.cornerCurveRad || Math.abs(aim) > 0.42;
  const wantDrift =
    body.mode === "NORMAL" &&
    body.boostCooldown <= 0 &&
    body.speed > 8 &&
    sharp &&
    (left || right);
  if (body.mode === "DRIFTING" && body.driftChargeTime < DRIFT_CHARGE_SEC) {
    if (!left && !right) {
      if (body.aiSteerHold >= 0) left = true;
      else right = true;
    }
  }
  if (left) body.aiSteerHold = 1;
  else if (right) body.aiSteerHold = -1;
  const drift =
    body.mode === "DRIFTING"
      ? body.driftChargeTime < DRIFT_CHARGE_SEC || (Math.abs(aim) > 0.12 && (left || right))
      : wantDrift && (left || right);
  let shield = false;
  if (body.shieldTimer > 0) {
    shield = false;
  } else if (sense.threats && body.shieldCharges > 0) {
    const range = AI_GUARD_RANGE_MIN_M + ((body.id.charCodeAt(0) + body.id.length) % 5) * ((AI_GUARD_RANGE_MAX_M - AI_GUARD_RANGE_MIN_M) / 4);
    let threatKey = "";
    for (const threat of sense.threats) {
      if (threat.ownerId === body.id) continue;
      const dist = Math.hypot(threat.x - body.x, threat.z - body.z);
      if (dist <= range) {
        threatKey = `${threat.ownerId ?? "shot"}:${Math.round(threat.x)}:${Math.round(threat.z)}`;
        break;
      }
    }
    if (threatKey && threatKey !== body.aiGuardKey) {
      body.aiGuardKey = threatKey;
      const chance = preset.guardChanceMin + Math.random() * (preset.guardChanceMax - preset.guardChanceMin);
      if (Math.random() < chance) shield = true;
    } else if (!threatKey) {
      body.aiGuardKey = "";
    }
  }
  return { left, right, brake: false, shield, drift };
}

export function pitExitBuffActive(body: KartBody): boolean {
  return body.pitExitBuffTimer > 0;
}

export function ultimateActive(body: KartBody): boolean {
  return body.ultimateTimer > 0;
}

export function ultimateInvuln(body: KartBody): boolean {
  return body.characterId === "bull" && (ultimateActive(body) || body.bullFinishTimer > 0);
}

export function bullFinishActive(body: KartBody): boolean {
  return body.characterId === "bull" && body.bullFinishTimer > 0;
}

export function startBullFinish(body: KartBody): void {
  if (body.characterId !== "bull" || body.bullFinishTimer > 0) return;
  body.bullFinishTimer = BULL_FINISH_SEC;
  body.bullFinishAge = 0;
  body.bullFinishFired = false;
  body.ultimateSpeedMul = 1;
}

export function addUltimateCharge(body: KartBody, amount: number): number {
  if (body.ultimateTimer > 0 || body.finished || body.asleep) return 0;
  const before = body.ultimateGauge;
  body.ultimateGauge = Math.max(0, Math.min(100, body.ultimateGauge + amount));
  return body.ultimateGauge - before;
}

export function healTirePercent(body: KartBody, ratio: number): void {
  body.tireHealth = Math.min(100, body.tireHealth + ratio * 100);
  syncTireSpeedFromHealth(body);
}

export function squashLocked(body: KartBody): boolean {
  return body.squashStunTimer > 0;
}

export function squashHoverLift(body: KartBody): number {
  if (body.squashStunTimer > 0) return BULL_SQUASH_LIFT_M;
  if (body.squashRecover > 0) return BULL_SQUASH_LIFT_M * (body.squashRecover / Math.max(0.01, BULL_SQUASH_OUT_SEC));
  return 0;
}

export function clearSquashState(body: KartBody): void {
  body.squashStunTimer = 0;
  body.squashAge = 0;
  body.squashRecover = 0;
  body.squashLockX = body.x;
  body.squashLockY = body.y;
  body.squashLockZ = body.z;
}

export function applySquashStun(body: KartBody): boolean {
  if (body.squashStunTimer > 0 || body.squashRecover > 0) return false;
  body.squashStunTimer = BULL_SQUASH_STUN_SEC;
  body.squashAge = 0;
  body.squashRecover = 0;
  body.squashLockX = body.x;
  body.squashLockY = body.y;
  body.squashLockZ = body.z;
  body.speed = 0;
  body.mode = "NORMAL";
  body.driftChargeTime = 0;
  body.driftTimer = 0;
  body.driftChargeTier = 0;
  body.driftTurboMul = 1;
  body.itemBoostTimer = 0;
  body.itemBoostFactor = 1;
  body.wallReboundVx = 0;
  body.wallReboundVz = 0;
  body.unstuckHold = 0;
  body.unstuckOverlap = 0;
  return true;
}

export function applySquashHover(body: KartBody, track: TrackRuntime): void {
  const lift = squashHoverLift(body);
  if (body.squashStunTimer <= 0 && body.squashRecover <= 0) return;
  if (body.loopLocked || inIceLoopRail(track, body.s)) {
    const placed = iceLoopWorldPoint(track, body.s, body.loopLat, ICE_LOOP_SURFACE_LIFT + ICE_LOOP_KART_LIFT);
    if (placed) {
      body.x = placed.x + placed.frame.nx * lift;
      body.y = placed.y + placed.frame.ny * lift;
      body.z = placed.z + placed.frame.nz * lift;
      return;
    }
  }
  const roadY = Number.isFinite(body.squashLockY) ? body.squashLockY : body.y;
  body.x = body.squashStunTimer > 0 ? body.squashLockX : body.x;
  body.z = body.squashStunTimer > 0 ? body.squashLockZ : body.z;
  body.y = roadY + lift;
  if (!Number.isFinite(body.x) || !Number.isFinite(body.y) || !Number.isFinite(body.z)) {
    body.x = body.squashLockX;
    body.y = roadY;
    body.z = body.squashLockZ;
  }
}

export function tickSquashTimers(body: KartBody, dt: number): void {
  body.ceremonyTimer = Math.max(0, body.ceremonyTimer - dt);
  if (body.squashStunTimer > 0) {
    body.squashStunTimer = Math.max(0, body.squashStunTimer - dt);
    body.squashAge += dt;
    body.speed = 0;
    body.x = body.squashLockX;
    body.z = body.squashLockZ;
    body.y = body.squashLockY + BULL_SQUASH_LIFT_M;
    if (body.squashStunTimer <= 0) body.squashRecover = BULL_SQUASH_OUT_SEC;
    return;
  }
  if (body.squashRecover > 0) {
    body.squashAge += dt;
    body.squashRecover = Math.max(0, body.squashRecover - dt);
    body.y = body.squashLockY + squashHoverLift(body);
    if (body.squashRecover <= 0) {
      body.squashAge = 0;
      body.y = body.squashLockY;
    }
  }
}

export function cleanseHostileDebuffs(body: KartBody): void {
  body.roseTimer = 0;
  body.slowTimer = 0;
  body.slowFactor = 1;
  body.skillSlowTimer = 0;
  body.skillSlowFactor = 1;
  clearMeteorDebuffs(body);
  clearStormDebuffs(body);
  body.skillAcornHits = 0;
  body.skillAcornWindow = 0;
  body.freezeTimer = 0;
  body.bumpTimer = 0;
  body.tempCollisionSlowTimer = 0;
  body.wallBounceSlowTimer = 0;
  body.spinTimer = 0;
  body.slipTimer = 0;
  body.slabSpeedMul = 1;
  body.slabSpeedTarget = 1;
  body.slabSlowing = false;
  clearSquashState(body);
}

export function beginUltimate(body: KartBody): void {
  const spec = getUltimate(body.characterId);
  body.ultimateGauge = 0;
  body.ultimateTimer = spec.duration;
  body.ultimateMaxTimer = spec.maxDuration ?? spec.duration;
  body.ultimateExtend = 0;
  body.ultimateSpeedMul = spec.speedMul;
  body.ultimateMeteorWait = 0;
  body.ultimateMeteorsLeft = 0;
  body.ultimateStormWait = 0;
  if (body.characterId === "bull") {
    cleanseHostileDebuffs(body);
    body.bullHitVictims.clear();
    body.ceremonyTimer = 0;
    body.bullHuntLane = null;
    body.bullFinishTimer = 0;
    body.bullFinishAge = 0;
    body.bullFinishFired = false;
  }
  if (body.mode === "DRIFTING") {
    body.mode = "NORMAL";
    body.driftChargeTime = 0;
    body.driftTimer = 0;
    body.driftChargeTier = 0;
    body.driftTurboMul = 1;
  }
}

export function tickUltimateTimers(body: KartBody, dt: number): void {
  body.ultimateFreezeCd = Math.max(0, body.ultimateFreezeCd - dt);
  if (body.bullFinishTimer > 0) {
    body.bullFinishAge += dt;
    body.bullFinishTimer = Math.max(0, body.bullFinishTimer - dt);
  }
  if (body.ultimateTimer <= 0) {
    body.ultimateSpeedMul = 1;
    return;
  }
  body.ultimateTimer = Math.max(0, body.ultimateTimer - dt);
  if (body.ultimateTimer <= 0) {
    body.ultimateSpeedMul = 1;
    body.ultimateMeteorsLeft = 0;
    body.ultimateStormWait = 0;
    if (body.characterId === "bull") startBullFinish(body);
  }
}

export function bullCrushImmune(body: KartBody): boolean {
  return pitExitBuffActive(body) || ultimateInvuln(body);
}

export function grantPitExitBuff(body: KartBody): void {
  body.pitExitBuffTimer = PIT_EXIT_BUFF_DURATION;
  body.roseTimer = 0;
  body.slowTimer = 0;
  body.slowFactor = 1;
  body.skillSlowTimer = 0;
  body.skillSlowFactor = 1;
  clearMeteorDebuffs(body);
  clearStormDebuffs(body);
  body.skillAcornHits = 0;
  body.skillAcornWindow = 0;
  body.freezeTimer = 0;
  body.bumpTimer = 0;
  body.tempCollisionSlowTimer = 0;
  body.wallBounceSlowTimer = 0;
}

function collisionSlowImmune(body: KartBody): boolean {
  return pitExitBuffActive(body) || body.collisionSlowImmunityTimer > 0 || ultimateInvuln(body);
}

function kartCollisionSlowImmune(body: KartBody): boolean {
  return getCharacter(body.characterId).kartCollisionSlowImmune || collisionSlowImmune(body);
}

function armCollisionSlowImmunity(body: KartBody): void {
  if (body.collisionSlowImmunityTimer <= 0) body.collisionSlowImmunityTimer = COLLISION_SLOW_IMMUNITY_SEC;
}

function collisionInvulnerable(body: KartBody, source: "wall" | "vehicle"): boolean {
  if (pitExitBuffActive(body) || body.roseShield > 0 || body.startStunTimer > 0 || body.collisionPenaltyLocked || body.unstuckImmune > 0) return true;
  if (ultimateActive(body) && body.characterId === "bull") return true;
  if (ultimateInvuln(body) && source !== "wall") return true;
  return false;
}

function loseCollisionTire(body: KartBody, amount: number): void {
  if (amount <= 0) return;
  body.tireHealth = Math.max(0, Math.min(100, Number((body.tireHealth - amount).toFixed(1))));
  syncTireSpeedFromHealth(body);
}

/** 뿔황소 카트 충돌 가속. 2초 가속 종료 뒤 2초 쿨타임. 쿨 중에도 감속·타이어 패시브는 유지. */
export function grantKartChargePassive(body: KartBody): void {
  const spec = getCharacter(body.characterId);
  if (spec.kartChargeSec <= 0 || spec.kartChargeMul <= 1) return;
  if (body.asleep || body.finished) return;
  if (body.collisionPenaltyLocked || body.startStunTimer > 0 || body.unstuckImmune > 0) return;
  if (body.kartChargeTimer > 0 || body.kartChargeCooldown > 0) return;
  body.kartChargeTimer = spec.kartChargeSec;
  body.kartChargeMul = spec.kartChargeMul;
  body.kartChargeCooldown = 0;
  body.kartChargeStarted = true;
  const bonus = Math.round((spec.kartChargeMul - 1) * 100);
  body.speedNotes.push({ kind: "fast", percent: bonus, note: `🐂 돌파 가속! +${bonus}%` });
  // SFX_HOOK: passive_bull_ram_boost
}

export function applyCollisionPenalty(body: KartBody, source: "wall" | "vehicle" = "vehicle"): void {
  if (collisionInvulnerable(body, source)) return;
  const spec = getCharacter(body.characterId);
  const skipSlow = source === "wall" ? collisionSlowImmune(body) : kartCollisionSlowImmune(body);
  if (source !== "wall" && !skipSlow && body.tempCollisionSlowTimer <= 0) {
    if (STACK_TEMP_COLLISION_SLOW) body.tempCollisionSlowTimer += COLLISION_TEMP_SLOW_SEC;
    else body.tempCollisionSlowTimer = COLLISION_TEMP_SLOW_SEC;
    const slowPct = Math.round((1 - COLLISION_TEMP_SLOW_MULT) * 100);
    body.speedNotes.push({ kind: "slow", percent: slowPct });
  }
  if (source === "wall") {
    if (body.wallPenaltyImmuneTimer > 0 || body.wallCollisionCooldown > 0) return;
    body.wallCollisionCooldown = WALL_COLLISION_COOLDOWN_SEC;
    if (body.tireCoolTimer <= 0) loseCollisionTire(body, spec.wallTireDamage);
    return;
  }
  if (spec.kartTireDamage <= 0) return;
  if (body.collisionTireCooldown > 0) return;
  body.collisionTireCooldown = spec.kartTireCooldownSec;
  loseCollisionTire(body, spec.kartTireDamage);
}

function releaseDriftCharge(body: KartBody, completed: boolean): void {
  body.driftReleased = true;
  body.driftChargeTime = 0;
  body.driftTimer = 0;
  if (!completed) {
    body.driftChargeTier = 0;
    body.boostCooldown = 0.12;
    body.mode = "NORMAL";
    body.boostTimer = 0;
    body.driftTurboMul = 1;
    return;
  }
  body.driftChargeTier = 3;
  body.driftLatch = true;
  body.boostCooldown = DRIFT.retriggerCooldown;
  const mul = DRIFT.boostMul * (body.driftOverdriveTimer > 0 ? CLOVER_DRIFT_OVERDRIVE_BONUS : 1);
  const duration = DRIFT.boostDuration;
  body.mode = "DRIFT_BOOST";
  body.boostTimer = duration;
  body.driftTurboMul = mul;
  body.driftTurboDuration = duration;
  body.boostStarted = true;
  body.speedNotes.push({ kind: "fast", percent: Math.round((mul - 1) * 100) });
}

export function judgeStartPedal(holdSec: number): "normal" | "boost" | "stun" {
  if (holdSec <= START_PEDAL_NORMAL_MAX_SEC) return "normal";
  if (holdSec < START_PEDAL_BOOST_MAX_SEC) return "boost";
  return "stun";
}

export function brakeCurveSpeed(body: KartBody): number {
  const minBrake = BRAKE_MIN_KMH / HUD_KMH_PER_MPS;
  const targetBrake = Math.min(body.brakeEntrySpeed, Math.max(minBrake, body.brakeEntrySpeed * BRAKE_REMAIN_RATIO));
  const u = Math.min(1, body.brakeHoldTime / BRAKE_RAMP_SEC);
  return body.brakeEntrySpeed + (targetBrake - body.brakeEntrySpeed) * u;
}

export function stepKart(body: KartBody, input: DriveInput, track: TrackRuntime, dt: number): void {
  if (body.asleep) return;
  if (body.pitExpressing || body.finished) {
    clearMeteorDebuffs(body);
    clearStormDebuffs(body);
  }
  if (body.pitExpressing) return;
  body.preStepX = body.x;
  body.preStepZ = body.z;
  refreshTireWear(body, true, track);
  body.tempCollisionSlowTimer = Math.max(0, body.tempCollisionSlowTimer - dt);
  body.wallCollisionCooldown = Math.max(0, body.wallCollisionCooldown - dt);
  body.wallReboundCooldown = Math.max(0, body.wallReboundCooldown - dt);
  if (!body.inPitLane && !body.pitStopping) {
    body.collisionSlowImmunityTimer = Math.max(0, body.collisionSlowImmunityTimer - dt);
  }
  body.collisionTireCooldown = Math.max(0, body.collisionTireCooldown - dt);
  if (body.kartChargeTimer > 0) {
    body.kartChargeTimer = Math.max(0, body.kartChargeTimer - dt);
    if (body.kartChargeTimer <= 0) {
      body.kartChargeMul = 1;
      const chargeCd = getCharacter(body.characterId).kartChargeCooldownSec;
      if (chargeCd > 0) body.kartChargeCooldown = chargeCd;
    }
  } else {
    body.kartChargeMul = 1;
    body.kartChargeCooldown = Math.max(0, body.kartChargeCooldown - dt);
  }
  for (const [id, left] of body.kartCollisionCooldowns) {
    const next = left - dt;
    if (next <= 0) body.kartCollisionCooldowns.delete(id);
    else body.kartCollisionCooldowns.set(id, next);
  }
  if (body.startStunTimer > 0 || squashLocked(body) || body.airborneTimer > 0 || body.stormStunTimer > 0) input = { left: false, right: false, brake: false, shield: false, drift: false };
  const shieldPressed = Boolean(input.shield) && !squashLocked(body);
  if (shieldPressed && !body.shieldHeld && body.shieldTimer <= 0 && body.shieldCharges > 0) {
    body.shieldCharges = Math.max(0, body.shieldCharges - 1);
    body.shieldTimer = SHIELD_DURATION_SEC;
  } else {
    body.shieldTimer = Math.max(0, body.shieldTimer - dt);
  }
  body.shieldHeld = shieldPressed;
  body.isBrakeGuarding = body.shieldTimer > 0;
  body.brakeHeld = false;
  body.brakeHoldTime = 0;
  body.brakeEntrySpeed = 0;
  const brakingNow = false;
  body.wallBounceSlowTimer = Math.max(0, body.wallBounceSlowTimer - dt);
  if (body.roseTimer > 0) body.roseTimer = Math.max(0, body.roseTimer - dt);
  if (body.cloverGraceTimer > 0) body.cloverGraceTimer = Math.max(0, body.cloverGraceTimer - dt);
  if (body.cloverGraceCooldown > 0) body.cloverGraceCooldown = Math.max(0, body.cloverGraceCooldown - dt);
  if (body.itemBoostTimer > 0) body.itemBoostTimer = Math.max(0, body.itemBoostTimer - dt);
  else body.itemBoostFactor = 1;
  tickCloverRewardTimers(body, dt);
  if (body.roseShield > 0) body.roseShield = Math.max(0, body.roseShield - dt);
  if (body.pitExitBuffTimer > 0) body.pitExitBuffTimer = Math.max(0, body.pitExitBuffTimer - dt);
  if (body.steerGuard > 0) body.steerGuard = Math.max(0, body.steerGuard - dt);
  if (body.bumperTimer > 0) body.bumperTimer = Math.max(0, body.bumperTimer - dt);
  if (body.slowTimer > 0) body.slowTimer = Math.max(0, body.slowTimer - dt);
  else body.slowFactor = 1;
  if (body.hazardSlowTimer > 0) body.hazardSlowTimer = Math.max(0, body.hazardSlowTimer - dt);
  if (body.skillSlowTimer > 0) body.skillSlowTimer = Math.max(0, body.skillSlowTimer - dt);
  else body.skillSlowFactor = 1;
  tickMeteorDebuffs(body, dt);
  tickStormDebuffs(body, dt);
  if (body.skillAcornWindow > 0) body.skillAcornWindow = Math.max(0, body.skillAcornWindow - dt);
  else body.skillAcornHits = 0;
  if (body.freezeTimer > 0) body.freezeTimer = Math.max(0, body.freezeTimer - dt);
  tickUltimateTimers(body, dt);
  tickSquashTimers(body, dt);
  if (body.spinTimer > 0) body.spinTimer = Math.max(0, body.spinTimer - dt);
  if (body.slipTimer > 0) body.slipTimer = Math.max(0, body.slipTimer - dt);
  const steerAxis = steerAxisOf(input);
  let steer = Math.abs(steerAxis) < SWIPE_STEER_BOOL_MIN ? 0 : steerAxis;
  const tornadoHeld = tornadoMotionActive(body, track);
  if (tornadoHeld) {
    steer *= body.tornadoKnockTimer > 0 ? 0 : body.isPlayer ? TANUKI_PULL_STEER_PLAYER : TANUKI_PULL_STEER_AI;
    if (body.mode === "DRIFTING") releaseDriftCharge(body, false);
  } else if (body.reverseControlTimer > 0 && !body.meteorAirborne && !body.bullAirborne) {
    steer = body.isPlayer ? -steer : -steer * 0.62;
    if (!body.isPlayer) {
      const reverseProj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
      if (body.wallHit || Math.abs(reverseProj.lateral) >= track.def.roadHalfWidth - 2.1) {
        steer = reverseProj.lateral > 0.35 ? -0.55 : reverseProj.lateral < -0.35 ? 0.55 : 0;
      }
    }
  }

  body.boostCooldown = Math.max(0, body.boostCooldown - dt);
  body.hitCooldown = Math.max(0, body.hitCooldown - dt);
  body.wallCooldown = Math.max(0, body.wallCooldown - dt);
  body.wallPenaltyImmuneTimer = Math.max(0, body.wallPenaltyImmuneTimer - dt);
  body.pitLock = Math.max(0, body.pitLock - dt);
  body.pitGrace = Math.max(0, body.pitGrace - dt);
  body.scrape = Math.max(0, body.scrape - dt);

  const driftHeld = Boolean(input.drift);
  if (!driftHeld) body.driftLatch = false;

  // 좌/우 + DRIFT 동시 입력 시 드리프트 개시 (0.7초 -20% 유지 시 2.0초 +25% 부스트, 중도 해제 시 즉시 해제).
  if (steer !== 0 && driftHeld && !tornadoHeld && !body.driftLatch && body.boostCooldown <= 0 && body.mode !== "DRIFTING") {
    body.mode = "DRIFTING";
    body.driftTimer = DRIFT.duration;
    body.driftChargeTime = 0;
    body.driftChargeTier = 0;
    body.driftStarted = true;
    body.steerVisual = steer;
    const slow = Math.round((1 - DRIFT.slowBase * getCharacter(body.characterId).driftSlowRatio) * 100);
    body.speedNotes.push({ kind: "slow", percent: slow });
  }

  if (body.mode === "DRIFTING") {
    const holding = driftHeld && Math.abs(steerAxisOf(input)) >= SWIPE_STEER_BOOL_MIN;
    if (!holding) {
      releaseDriftCharge(body, false);
    } else {
      if (steer !== 0) body.steerVisual = steer;
      body.driftChargeTime += dt;
      const chargeNeed = driftChargeNeed(body);
      body.driftTimer = Math.max(0, chargeNeed - body.driftChargeTime);
      const nextTier: 0 | 1 | 2 | 3 =
        body.driftChargeTime >= chargeNeed
          ? 3
          : body.driftChargeTime >= chargeNeed * 0.66
            ? 2
            : body.driftChargeTime >= chargeNeed * 0.33
              ? 1
              : 0;
      if (nextTier > body.driftChargeTier) body.driftTierFlash = nextTier;
      body.driftChargeTier = nextTier;
      if (body.driftChargeTime >= chargeNeed || body.driftChargeTime >= MAX_DRIFT_HOLD_SEC) {
        releaseDriftCharge(body, true);
      }
    }
  }

  if (body.mode !== "DRIFTING") {
    if (steer !== 0) {
      body.steerHold += dt;
      body.neutralTime = 0;
      body.steerVisual = steer;
    } else {
      body.neutralTime += dt;
      if (body.neutralTime >= STEER.neutralReset) {
        body.steerHold = 0;
        if (body.mode !== "DRIFT_BOOST") body.steerVisual = 0;
      }
    }
  }

  const penalized = body.steerGuard <= 0 && body.mode !== "DRIFTING" && body.steerHold >= STEER.penaltyDelay;
  if (penalized && body.steerMul > 0.96) body.speedNotes.push({ kind: "slow", percent: 10 });
  body.steerMul = damp(body.steerMul, penalized ? STEER.penaltyRatio : 1, STEER.penaltyLerp, dt);

  const stats = getCharacter(body.characterId);
  const factors = speedFactors(body);
  const preset = aiDifficultyPreset();
  const skill = body.isPlayer
    ? 1
    : Math.max(preset.speedMin, Math.min(preset.speedMax, body.aiSpeedMul || preset.speedMin));
  const cruise =
    DRIVE_SPEED * stats.speed * track.def.speedMul * skill * cruiseTireMultiplier(body);
  const flooredCruise = Math.max(cruiseFloorMps(body, track), cruise);
  const collision = body.tempCollisionSlowTimer > 0 ? COLLISION_TEMP_SLOW_MULT : 1;
  let target = flooredCruise * factors.mode * factors.steer * collision;
  if (brakingNow) target = brakeCurveSpeed(body);
  if (body.itemBoostTimer > 0) target *= body.itemBoostFactor;
  if (body.hyperTurboTimer > 0) target *= CLOVER_HYPER_MUL;
  if (body.tireCoolTimer > 0) target *= CLOVER_TIRE_COOL_CRUISE;
  if (body.slipstreamTimer > 0) target *= body.slipstreamMul;
  if (body.kartChargeTimer > 0) target *= body.kartChargeMul;
  const slabBlend = Math.min(1, dt / Math.max(0.01, BEAR_SLAB_BLEND_SEC));
  body.slabSpeedMul += (body.slabSpeedTarget - body.slabSpeedMul) * slabBlend;
  if (Math.abs(body.slabSpeedMul - 1) < 0.01 && body.slabSpeedTarget === 1) body.slabSpeedMul = 1;
  if (ultimateInvuln(body)) {
    body.slabSpeedMul = 1;
    body.slabSpeedTarget = 1;
    body.slabSlowing = false;
  } else if (body.slabSpeedMul !== 1) target *= body.slabSpeedMul;
  if (body.pitPhase === "entry") {
    const entryLength = DRIVE_SPEED * PIT_ENTRY_TARGET_SEC;
    const floor = Math.max(DRIVE_SPEED * PIT_ENTRY_MIN_SPEED_RATIO, entryLength / PIT_ENTRY_MAX_SEC);
    if (target < floor) target = floor;
  }
  if (body.startStunTimer > 0) {
    body.startStunTimer = Math.max(0, body.startStunTimer - dt);
    body.speed = 0;
  }
  if (body.startBoostElapsed > 0) {
    body.startBoostElapsed += dt;
    let startMult = 1;
    if (body.startBoostElapsed <= START_BOOST_HOLD_SEC) startMult = START_BOOST_MULT;
    else if (body.startBoostElapsed <= START_BOOST_HOLD_SEC + START_BOOST_DECAY_SEC) {
      const u = (body.startBoostElapsed - START_BOOST_HOLD_SEC) / START_BOOST_DECAY_SEC;
      startMult = lerp(START_BOOST_MULT, 1, u * u * (3 - 2 * u));
    } else body.startBoostElapsed = 0;
    if (body.startBoostElapsed > 0) target *= startMult;
  }
  if (body.pitBoostElapsed > 0) {
    body.pitBoostElapsed += dt;
    const hold = PIT_EXIT_BOOST_HOLD_SEC;
    const decay = PIT_EXIT_BOOST_DECAY_SEC;
    let pitMult = 1;
    if (body.pitBoostElapsed <= hold) pitMult = PIT_EXIT_BOOST_MULT;
    else if (body.pitBoostElapsed <= hold + decay) {
      const t = (body.pitBoostElapsed - hold) / decay;
      pitMult = lerp(PIT_EXIT_BOOST_MULT, 1, t * t * (3 - 2 * t));
    } else {
      body.pitBoostElapsed = 0;
    }
    if (body.pitBoostElapsed > 0 && factors.mode > 0) {
      const blended = Math.min(PIT_BOOST_CAP, Math.max(factors.mode, pitMult));
      target = (target / factors.mode) * blended;
    }
  }
  if (body.pitMergeBoostElapsed > 0) {
    body.pitMergeBoostElapsed += dt;
    let mergeMult = 1;
    if (body.pitMergeBoostElapsed <= PIT_POST_MERGE_BOOST_DECAY_SEC) {
      const t = body.pitMergeBoostElapsed / PIT_POST_MERGE_BOOST_DECAY_SEC;
      mergeMult = lerp(PIT_POST_MERGE_BOOST_MULT, 1, t * t * (3 - 2 * t));
    } else {
      body.pitMergeBoostElapsed = 0;
    }
    if (body.pitMergeBoostElapsed > 0) target *= mergeMult;
  }
  body.stairBoostCooldown = Math.max(0, body.stairBoostCooldown - dt);
  if (body.stairBoostTimer > 0) {
    body.stairBoostTimer = Math.max(0, body.stairBoostTimer - dt);
    target *= body.flying ? BLUE_RAMP_BOOST_MULT : STAIR_BOOST_MULT;
  }
  if (body.landBoostTimer > 0) {
    body.landBoostTimer = Math.max(0, body.landBoostTimer - dt);
    target *= LAND_BOOST_MUL;
  }
  if (body.cloverAwakenTimer > 0) {
    body.cloverAwakenTimer = Math.max(0, body.cloverAwakenTimer - dt);
    target *= CLOVER_AWAKEN_MUL;
  }
  if (body.pitStopping) target = 0;
  const buffed = pitExitBuffActive(body);
  const ultSafe = ultimateInvuln(body);
  if (!buffed && !ultSafe && body.roseTimer > 0 && body.roseShield <= 0) target *= roseSlowFactorOf(body);
  if (body.cloverGraceTimer > 0) target *= TANUKI_CLOVER_BOOST_MUL;
  if (!buffed && !ultSafe && body.slowTimer > 0 && body.roseShield <= 0) target *= body.slowFactor;
  if (!buffed && !ultSafe && body.skillSlowTimer > 0 && body.roseShield <= 0) target *= body.skillSlowFactor;
  if (!buffed && !ultSafe && body.meteorSlowTimer > 0 && body.roseShield <= 0) target *= body.meteorSlowFactor;
  if (body.airborneTimer > 0) target *= body.meteorAirborne || body.bullAirborne ? 0.6 : 0.32;
  if (body.stormStunTimer > 0) target *= 0.08;
  if (!buffed && !ultSafe && body.wallBounceSlowTimer > 0) target *= WALL_BOUNCE_SLOW_MUL;
  if (body.hazardSlowTimer > 0) target *= HAZARD_SLOW_FACTOR;
  if (body.bumpTimer > 0) {
    body.bumpTimer = Math.max(0, body.bumpTimer - dt);
    if (!buffed && !ultSafe && body.roseShield <= 0) target *= COLLISION.bumpSlow;
  }
  if ((!buffed && !ultSafe && body.freezeTimer > 0) || body.spinTimer > 0) target = 0;
  if (ultimateActive(body)) target *= body.ultimateSpeedMul;
  {
    const cap = DRIVE_SPEED * stats.speed * track.def.speedMul * skill * MAX_TOTAL_SPEED_MULT;
    if (target > cap) target = cap;
  }
  if (buffed) {
    const fade = body.pitExitBuffTimer < 0.25 ? body.pitExitBuffTimer / 0.25 : 1;
    target *= 1 + PIT_EXIT_SPEED_BONUS * fade;
  }
  const roseHit = !buffed && !ultSafe && body.roseTimer > 0 && body.roseShield <= 0;
  const skillHit = !buffed && !ultSafe && body.roseShield <= 0 && (body.slowTimer > 0 || body.skillSlowTimer > 0 || body.meteorSlowTimer > 0);
  const wallBounceSlow = !buffed && !ultSafe && body.wallBounceSlowTimer > 0;
  const braking = false;
  if (
    !braking &&
    body.mode !== "DRIFTING" &&
    !roseHit &&
    !skillHit &&
    !wallBounceSlow &&
    body.tempCollisionSlowTimer <= 0 &&
    body.bumpTimer <= 0 &&
    body.freezeTimer <= 0 &&
    body.spinTimer <= 0 &&
    !body.pitStopping &&
    body.startStunTimer <= 0 &&
    !body.slabSlowing
  ) {
    target = Math.max(target, cruiseFloorMps(body, track));
  }
  if (body.slabSlowing) {
    const slabFloor = BEAR_SLAB_MIN_KMH / HUD_KMH_PER_MPS;
    target = Math.max(target, slabFloor);
  }
  if (body.meteorSlowTimer > 0) {
    const meteorFloor = HAMSTER_METEOR_MIN_KMH / HUD_KMH_PER_MPS;
    target = Math.max(target, meteorFloor);
  }
  if (body.driftStarted && body.speed > target) body.speed = target;
  if (body.boostStarted && body.speed < target) body.speed = target;

  if (body.freezeTimer > 0 || squashLocked(body)) body.speed = 0;
  if (!Number.isFinite(target) || target < 0) target = cruiseFloorMps(body, track);
  if (!Number.isFinite(body.speed) || body.speed < 0) body.speed = 0;
  if (brakingNow) {
    const curve = brakeCurveSpeed(body);
    target = Math.min(target, curve);
    body.speed = Math.min(body.speed, target);
  } else {
    const rate = body.speed < target ? SPEED.accel * stats.accel : SPEED.brakeDecel;
    const diff = target - body.speed;
    body.speed = clamp(body.speed + clamp(diff, -rate * dt, rate * dt), 0, DRIVE_SPEED * 2.3);
  }
  if (wallBounceSlow) {
    const bounceFloor = WALL_BOUNCE_MIN_KMH / HUD_KMH_PER_MPS;
    if (body.speed < bounceFloor) body.speed = bounceFloor;
  }
  if (tornadoHeld && body.tornadoPullTimer > 0 && body.freezeTimer <= 0 && body.spinTimer <= 0 && body.startStunTimer <= 0) {
    const deltaS = loopDelta(body.s, body.tornadoPullS, track.length);
    const floor = TANUKI_PULL_MIN_KMH / HUD_KMH_PER_MPS;
    const want = Math.max(floor, body.tornadoPullSpeed - clamp(deltaS * 3.4, -18, 18));
    body.speed += (want - body.speed) * (1 - Math.exp(-10 * dt));
  }

  if (body.mode === "DRIFT_BOOST") {
    body.boostTimer -= dt;
    if (body.boostTimer <= 0) {
      body.mode = "NORMAL";
      body.boostTimer = 0;
    }
  }

  const loopPrevS = body.s;
  const loopTornado = (body.tornadoPullTimer > 0 || body.tornadoKnockTimer > 0) && inIceLoopRail(track, body.s);
  const loopLatBefore = body.loopLocked ? body.loopLat : loopTornado ? tornadoLateralOf(body, frameAt(track, body.s)) : 0;
  const loopInput = body.reverseControlTimer > 0
    ? {
        ...input,
        left: Boolean(input.right),
        right: Boolean(input.left),
        steer: typeof input.steer === "number" ? -input.steer : input.steer,
      }
    : input;
  if (squashLocked(body) && (body.loopLocked || inIceLoopRail(track, body.s))) {
    applySquashHover(body, track);
    body.speed = 0;
    syncCruiseFromTires(body);
    return;
  }
  if (applyIceLoopRail(body, loopInput, track, dt)) {
    if (loopTornado && body.loopLocked) stepTornadoLoop(body, track, dt, loopLatBefore);
    const frame = frameAt(track, body.s);
    advanceProgress(body, track, loopPrevS, body.s, frame.tx, frame.tz, dt);
    if (squashLocked(body) || body.squashRecover > 0) {
      applySquashHover(body, track);
      body.speed = squashLocked(body) ? 0 : body.speed;
    }
    syncCruiseFromTires(body);
    return;
  }
  applyIceLoopExitBlend(body, target, dt);

  const isIce = track.def.id === "ice";
  const speedScale = clamp(0.7 + body.speed / (DRIVE_SPEED * 1.5), 0.6, 1.2);
  let yawRate = steer * STEER.rate * stats.corner * track.def.steerMul * speedScale;
  if (isIce) yawRate *= body.isPlayer ? 1.12 : 1.03;
  if (body.mode === "DRIFTING") {
    yawRate *= isIce ? DRIFT.steerMultiplier * 1.08 : DRIFT.steerMultiplier;
    if (!body.isPlayer) yawRate *= aiDifficultyPreset().driftYawComp;
  }
  if (body.isPlayer) {
    yawRate *= body.mode === "DRIFTING" ? PLAYER_DRIFT_STEER_SCALE : PLAYER_NORMAL_STEER_SCALE;
  }
  if (body.spinTimer > 0 || body.flying) {
    body.yaw = wrapAngle(body.yaw);
  } else if (body.slipTimer > 0) {
    body.yaw = wrapAngle(body.yaw + Math.sin(body.slipTimer * 18) * dt * 1.4);
  } else if (body.wallKnockTimer > 0) {
    body.wallKnockTimer = Math.max(0, body.wallKnockTimer - dt);
    if (steer !== 0) {
      const testYaw = wrapAngle(body.yaw + Math.sign(yawRate || steer) * 0.08);
      const curAway = Math.sin(body.yaw) * body.wallBounceNx + Math.cos(body.yaw) * body.wallBounceNz;
      const nextAway = Math.sin(testYaw) * body.wallBounceNx + Math.cos(testYaw) * body.wallBounceNz;
      const scale = nextAway >= curAway ? 1.15 : 0.24;
      body.yaw = wrapAngle(body.yaw + yawRate * scale * dt);
    }
  } else {
    body.yaw = wrapAngle(body.yaw + yawRate * dt);
  }
  const tornadoFrame = tornadoHeld ? frameAt(track, body.s) : null;
  if (tornadoFrame) {
    const tangentYaw = Math.atan2(tornadoFrame.tx, tornadoFrame.tz);
    body.yaw = wrapAngle(body.yaw + wrapAngle(tangentYaw - body.yaw) * (1 - Math.exp(-7 * dt)));
  }

  const fx = Math.sin(body.yaw);
  const fz = Math.cos(body.yaw);
  let wantVx = fx;
  let wantVz = fz;
  if (body.mode === "DRIFTING" && body.wallKnockTimer <= 0) {
    const slide = -body.steerVisual * (isIce ? DRIFT.slip * ICE_DRIFT_SLIP_MUL * ICE_SLIP_KEEP : DRIFT.slip);
    wantVx = fx + fz * slide;
    wantVz = fz - fx * slide;
    const mag = Math.hypot(wantVx, wantVz) || 1;
    wantVx /= mag;
    wantVz /= mag;
  } else if (isIce && steer !== 0 && body.wallKnockTimer <= 0) {
    const microSlide = -steer * (body.isPlayer ? ICE_MICRO_SLIDE_PLAYER : ICE_MICRO_SLIDE_AI) * ICE_SLIP_KEEP;
    wantVx = fx + fz * microSlide;
    wantVz = fz - fx * microSlide;
    const mag = Math.hypot(wantVx, wantVz) || 1;
    wantVx /= mag;
    wantVz /= mag;
  }

  let vx = wantVx;
  let vz = wantVz;
  if (isIce && !body.flying && !body.inPitLane) {
    if (!body.iceReady || body.speed < 1.2) {
      body.iceVx = wantVx;
      body.iceVz = wantVz;
      body.iceReady = true;
    } else {
      const grip = (body.isPlayer
        ? body.mode === "DRIFTING"
          ? ICE_GRIP_PLAYER_DRIFT
          : steer !== 0
            ? ICE_GRIP_PLAYER_STEER
            : ICE_GRIP_PLAYER_STRAIGHT
        : ICE_GRIP_AI) / ICE_SLIP_KEEP;
      const blend = 1 - Math.exp(-grip * dt);
      body.iceVx += (wantVx - body.iceVx) * blend;
      body.iceVz += (wantVz - body.iceVz) * blend;
      const mag = Math.hypot(body.iceVx, body.iceVz);
      if (mag > 1e-4) {
        body.iceVx /= mag;
        body.iceVz /= mag;
      } else {
        body.iceVx = wantVx;
        body.iceVz = wantVz;
      }
      const noseAngle = Math.atan2(fx, fz);
      const velAngle = Math.atan2(body.iceVx, body.iceVz);
      const slipAngle = clamp(wrapAngle(velAngle - noseAngle), -ICE_SLIP_ANGLE_MAX * ICE_SLIP_KEEP, ICE_SLIP_ANGLE_MAX * ICE_SLIP_KEEP);
      const clampedAngle = noseAngle + slipAngle;
      body.iceVx = Math.sin(clampedAngle);
      body.iceVz = Math.cos(clampedAngle);
    }
    vx = body.iceVx;
    vz = body.iceVz;
    body.iceSlideYaw = wrapAngle(Math.atan2(fx, fz) - Math.atan2(vx, vz));
  } else {
    body.iceVx = wantVx;
    body.iceVz = wantVz;
    body.iceSlideYaw = 0;
    body.iceReady = true;
  }

  if (body.wallKnockTimer > 0) {
    const fade = body.wallKnockTimer / WALL_KNOCK_SEC;
    vx += body.wallBounceNx * 0.18 * fade;
    vz += body.wallBounceNz * 0.18 * fade;
    const mag = Math.hypot(vx, vz) || 1;
    vx /= mag;
    vz /= mag;
    if (isIce) {
      body.iceVx = vx;
      body.iceVz = vz;
    }
  }
  const reboundDecay = Math.exp(-8.5 * dt);
  body.wallReboundVx *= reboundDecay;
  body.wallReboundVz *= reboundDecay;
  if (Math.hypot(body.wallReboundVx, body.wallReboundVz) < 0.08) {
    body.wallReboundVx = 0;
    body.wallReboundVz = 0;
  }
  const driveScale = 1;
  body.wallBounceTimer = Math.max(0, body.wallBounceTimer - dt);
  body.impactHop = Math.max(0, body.impactHop - dt * 1.75);
  body.impactRoll *= Math.exp(-6.2 * dt);
  if (Math.abs(body.impactRoll) < 0.05) body.impactRoll = 0;
  body.impactWobble = Math.max(0, body.impactWobble - dt * 1.8);
  if (tornadoFrame) {
    const side = vx * tornadoFrame.nx + vz * tornadoFrame.nz;
    const keep = body.tornadoKnockTimer > 0 ? 0 : 0.12;
    vx -= tornadoFrame.nx * side * (1 - keep);
    vz -= tornadoFrame.nz * side * (1 - keep);
    const mag = Math.hypot(vx, vz);
    if (mag > 0.2) {
      vx /= mag;
      vz /= mag;
    } else {
      vx = tornadoFrame.tx;
      vz = tornadoFrame.tz;
    }
    body.iceVx = vx;
    body.iceVz = vz;
    body.wallReboundVx = 0;
    body.wallReboundVz = 0;
  }
  const tornadoSpeed = tornadoHeld ? Math.abs(body.tornadoKnockVel) + (body.tornadoPullTimer > 0 ? 24 : 0) : 0;
  const steps = substepCount(body.speed + Math.hypot(body.wallReboundVx, body.wallReboundVz) + tornadoSpeed, dt, body.radius);
  const sub = dt / steps;
  for (let step = 0; step < steps && !body.flying; step += 1) {
    const prevX = body.x;
    const prevZ = body.z;
    body.x += (vx * body.speed * driveScale + body.wallReboundVx) * sub;
    body.z += (vz * body.speed * driveScale + body.wallReboundVz) * sub;
    const tornadoWall = tornadoHeld ? stepTornadoMotion(body, track, sub) : null;
    if (body.stormStunTimer > 0 && !body.inPitLane && body.pitPhase === "none") holdTornadoBounds(body, track);
    const solidHit = resolveSolidWalls(body, prevX, prevZ, track, sub);
    const trackHit = collideTrack(body, track, sub);
    if (body.flying) break;
    const again = resolveSolidWalls(body, prevX, prevZ, track, sub);
    const corridorHit = clampDriveCorridor(body, track, body.s);
    const wall = solidHit ?? again ?? trackHit ?? corridorHit ?? tornadoWall;
    if (wall && !body.flying) handleWallContact(body, wall.nx, wall.nz, track);
    if (tornadoHeld && wall && (tornadoWall || tornadoKnockMeets(body, track, wall.nx, wall.nz))) finishTornadoKnock(body, wall.nx, wall.nz);
    if (wallPenetration(track, body.x, body.z, body.y, body.radius, body.s) > 0.02) {
      resolveSolidWalls(body, prevX, prevZ, track, sub);
      clampDriveCorridor(body, track, body.s);
    }
  }
  const wasAir = body.flying || body.airTime > 0;
  if (body.flying) tickFlight(body, track, dt);
  if (body.airTime > 0) body.airTime = Math.max(0, body.airTime - dt);
  if (wasAir && !body.flying && body.airTime <= 0) {
    body.landed = true;
    body.landBoostTimer = LAND_BOOST_SEC;
    body.speedNotes.push({ kind: "fast", percent: 15, note: "+15%↑" });
  }
  if (squashLocked(body) || body.squashRecover > 0) {
    applySquashHover(body, track);
    if (squashLocked(body)) body.speed = 0;
  }
  syncCruiseFromTires(body);
}

export function resolveKartWalls(karts: KartBody[], track: TrackRuntime, isKinematic: (body: KartBody) => boolean = () => false): void {
  for (const body of karts) {
    if (isKinematic(body) || body.flying || body.loopLocked) continue;
    const prevX = Number.isFinite(body.preStepX) ? body.preStepX : body.x;
    const prevZ = Number.isFinite(body.preStepZ) ? body.preStepZ : body.z;
    const hit = resolveSolidWalls(body, prevX, prevZ, track, 0);
    const cor = clampDriveCorridor(body, track, body.s);
    const wall = hit ?? cor;
    if (wall) handleWallContact(body, wall.nx, wall.nz, track);
    body.preStepX = body.x;
    body.preStepZ = body.z;
  }
}

function kartPitGhost(body: KartBody): boolean {
  return body.inPitLane || body.pitExpressing || body.pitStopping || body.pitPhase !== "none";
}

function kartWorldCollisionReady(body: KartBody): boolean {
  if (body.asleep || kartPitGhost(body)) return false;
  if (!Number.isFinite(body.x) || !Number.isFinite(body.y) || !Number.isFinite(body.z)) return false;
  // Hidden / parked karts are stored far off the course.
  if (Math.abs(body.x) > 4000 || Math.abs(body.z) > 4000) return false;
  // createKartBody leaves unused bodies at the origin; every race start sits far from (0,0,0).
  if (body.x === 0 && body.y === 0 && body.z === 0) return false;
  return true;
}

export function resolveKartCollisions(
  karts: KartBody[],
  isKinematic: (body: KartBody) => boolean = () => false,
  opts: { softStart?: boolean } = {},
): void {
  const softStart = opts.softStart === true;
  for (let i = 0; i < karts.length; i += 1) {
    for (let j = i + 1; j < karts.length; j += 1) {
      const a = karts[i];
      const b = karts[j];
      if (!kartWorldCollisionReady(a) || !kartWorldCollisionReady(b)) continue;
      if (Math.abs(a.y - b.y) >= KART_COLLISION_Y_GAP) continue;
      let dx = b.x - a.x;
      const dy = b.y - a.y;
      let dz = b.z - a.z;
      // World-space 3D distance only. Lap wrap of `s` must not invent a hit.
      const dist3 = Math.hypot(dx, dy, dz);
      let dist = Math.hypot(dx, dz);
      const minDist = a.radius + b.radius;
      if (!Number.isFinite(dist3) || dist3 >= minDist || dist >= minDist) continue;
      if (dist < 1e-4) {
        dx = 1;
        dz = 0;
        dist = 1;
      }
      const nx = dx / dist;
      const nz = dz / dist;
      const crushPass =
        (ultimateInvuln(a) && a.bullHitVictims.has(b.id)) ||
        (ultimateInvuln(b) && b.bullHitVictims.has(a.id));
      if (crushPass) continue;
      // Start grace: ignore pack overlap so GO + start-line wrap cannot bump or shake.
      if (softStart) continue;
      const ghost = a.unstuckImmune > 0 || b.unstuckImmune > 0;
      const overlap = (minDist - dist) * (ghost ? 0.42 : COLLISION.separationBias);
      const kinA = isKinematic(a);
      const kinB = isKinematic(b);
      const guardA = a.bumperTimer > 0;
      const guardB = b.bumperTimer > 0;
      let invA = kinA || guardA ? 0 : 1 / a.mass;
      let invB = kinB || guardB ? 0 : 1 / b.mass;
      if (invA + invB === 0) {
        invA = kinA ? 0 : 1 / a.mass;
        invB = kinB ? 0 : 1 / b.mass;
      }
      const inv = invA + invB || 1;
      a.x -= nx * overlap * (invA / inv);
      a.z -= nz * overlap * (invA / inv);
      b.x += nx * overlap * (invB / inv);
      b.z += nz * overlap * (invB / inv);
      if (ghost) continue;
      if (a.tornadoPullTimer > 0 && b.tornadoPullTimer > 0) continue;
      if ((a.kartCollisionCooldowns.get(b.id) ?? 0) > 0 || (b.kartCollisionCooldowns.get(a.id) ?? 0) > 0) continue;
      const slowA = !kinA && !guardA && !kartCollisionSlowImmune(a);
      const slowB = !kinB && !guardB && !kartCollisionSlowImmune(b);
      if (slowA) knock(a, -nx, -nz, b.mass);
      else if (!kinA && getCharacter(a.characterId).kartCollisionSlowImmune) a.kartHit = true;
      if (slowB) knock(b, nx, nz, a.mass);
      else if (!kinB && getCharacter(b.characterId).kartCollisionSlowImmune) b.kartHit = true;
      a.kartCollisionCooldowns.set(b.id, KART_COLLISION_COOLDOWN_SEC);
      b.kartCollisionCooldowns.set(a.id, KART_COLLISION_COOLDOWN_SEC);
      if (!kinA) grantKartChargePassive(a);
      if (!kinB) grantKartChargePassive(b);
      if (!kinA && !guardA) {
        applyCollisionPenalty(a, "vehicle");
        if (slowA) armCollisionSlowImmunity(a);
      }
      if (!kinB && !guardB) {
        applyCollisionPenalty(b, "vehicle");
        if (slowB) armCollisionSlowImmunity(b);
      }
      a.hitCooldown = COLLISION.kartCooldown;
      b.hitCooldown = COLLISION.kartCooldown;
    }
  }
}

export function applyKnockbackImpulse(body: KartBody, awayX: number, awayZ: number, otherMass = body.mass): void {
  const len = Math.hypot(awayX, awayZ) || 1;
  const ix = awayX / len;
  const iz = awayZ / len;
  const ratio = clamp(otherMass / (body.mass + otherMass), 0.22, 0.78);
  const frameYaw = body.yaw;
  const latX = Math.cos(frameYaw);
  const latZ = -Math.sin(frameYaw);
  const lateral = ix * latX + iz * latZ;
  const push = (0.42 + ratio * 0.7) / Math.max(0.55, body.collisionResist);
  body.x += latX * Math.sign(lateral || 1) * push;
  body.z += latZ * Math.sign(lateral || 1) * push;
  body.x += ix * push * 0.18;
  body.z += iz * push * 0.18;
  body.scrape = Math.max(body.scrape, 0.22);
  body.impactHop = Math.max(body.impactHop, 0.28);
  body.impactRoll = lateral >= 0 ? -10 : 10;
  body.impactWobble = Math.max(body.impactWobble, 0.2);
  body.impactStrength = Math.max(body.impactStrength, ratio > 0.55 ? 0.9 : 0.6);
}

function knock(body: KartBody, awayX: number, awayZ: number, otherMass = body.mass): void {
  applyKnockbackImpulse(body, awayX, awayZ, otherMass);
  body.bumpTimer = COLLISION.bumpTime;
  body.kartHit = true;
}

function handleWallContact(body: KartBody, nx: number, nz: number, track: TrackRuntime): void {
  if (USE_BLACKHOLE_PIT_TUNNEL && !pitSpent(body) && pitTunnelTrigger(track, body.x, body.z, body.s, body.y)) return;
  const projWall = projectNear(track, body.x, body.z, body.s, body.y);
  const fork = pitForkAt(track, projWall.s, PIT_FORK_LEAD_M, PIT_FORK_TAIL_M);
  const len = Math.hypot(nx, nz) || 1;
  let ix = nx / len;
  let iz = nz / len;
  if (fork) {
    const side = fork.side;
    const offset = projWall.lateral * side;
    const outward = (ix * projWall.frame.nx + iz * projWall.frame.nz) * side;
    if (pitSpent(body) && outward < 0) {
      const margin = body.radius + Math.max(PIT_WALL_MARGIN, WALL_SAFE_INSET);
      slideOffSpentPit(body, projWall.frame, projWall.lateral, side, track.def.roadHalfWidth - margin);
      return;
    }
    // 본선 위에서는 분기 콜라이더가 카트를 바깥으로 밀어내지 않는다.
    if (offset < track.def.roadHalfWidth && outward > 0.2) {
      ix = -projWall.frame.nx * side;
      iz = -projWall.frame.nz * side;
    }
  }
  const penaltyImmune = body.wallPenaltyImmuneTimer > 0;
  const freshHit = !penaltyImmune && body.wallCooldown <= 0;
  if (freshHit) {
    body.wallHit = true;
    body.wallCooldown = WALL_PENALTY_COOLDOWN_SEC;
  }
  body.scrape = Math.max(body.scrape, 0.22);

  const aheadFrame = frameAt(track, projWall.s + 4.5);
  const sumTx = projWall.frame.tx * 0.45 + aheadFrame.tx * 0.55;
  const sumTz = projWall.frame.tz * 0.45 + aheadFrame.tz * 0.55;
  const tMag = Math.hypot(sumTx, sumTz) || 1;
  const refTx = sumTx / tMag;
  const refTz = sumTz / tMag;
  let slideTx = refTx;
  let slideTz = refTz;
  const wallDot = slideTx * ix + slideTz * iz;
  if (wallDot < 0.08) {
    slideTx += ix * (0.08 - wallDot);
    slideTz += iz * (0.08 - wallDot);
    const sMag = Math.hypot(slideTx, slideTz) || 1;
    slideTx /= sMag;
    slideTz /= sMag;
  }
  if (slideTx * refTx + slideTz * refTz < 0.5) {
    slideTx = refTx;
    slideTz = refTz;
  }
  const tangent = Math.atan2(refTx, refTz);
  const slideYaw = Math.atan2(slideTx, slideTz);
  const fx = Math.sin(body.yaw);
  const fz = Math.cos(body.yaw);
  const into = -(fx * ix + fz * iz);

  // 접선 정렬 후 트랙 진행 방향(Tangent)으로 부드럽게 슬라이딩시켜 연쇄 핑퐁·역주행 늪을 막는다.
  const maxYaw = (WALL_BOUNCE_MAX_ANGLE_DEG * Math.PI) / 180;
  const slideMaxYaw = Math.min(maxYaw, (8 * Math.PI) / 180);
  const inwardLeft = ix * Math.cos(tangent) + iz * -Math.sin(tangent);
  const inwardSign = inwardLeft >= 0 ? 1 : -1;
  const slideDelta = wrapAngle(body.yaw - slideYaw);
  const slideKeep = (1 - WALL_HEADING_ALIGN_FACTOR) * 0.55;
  let targetYaw = body.yaw;
  if (into > -0.04 || fx * refTx + fz * refTz < 0.78) {
    const glideIn = into > 0 ? inwardSign * Math.min(0.095, 0.03 + into * 0.075) : 0;
    targetYaw = wrapAngle(slideYaw + slideDelta * slideKeep + glideIn);
  }
  let nextDelta = clamp(wrapAngle(targetYaw - tangent), -slideMaxYaw, slideMaxYaw);
  if (Math.sin(wrapAngle(tangent + nextDelta)) * refTx + Math.cos(wrapAngle(tangent + nextDelta)) * refTz < 0.85) {
    nextDelta = inwardSign * Math.min(slideMaxYaw, 0.06);
  }
  body.yaw = wrapAngle(tangent + nextDelta);
  if (track.def.id === "ice" && driveCorridor(track, body.s).split) {
    const slide = wrapAngle(body.yaw - tangent);
    body.yaw = wrapAngle(tangent + clamp(slide * 0.18, -maxYaw * 0.35, maxYaw * 0.35));
  }

  if (track.def.id === "ice") {
    body.iceVx = Math.sin(body.yaw);
    body.iceVz = Math.cos(body.yaw);
    body.iceSlideYaw *= 0.25;
  }

  const reboundOut = -(body.wallReboundVx * ix + body.wallReboundVz * iz);
  if (reboundOut > 0) {
    body.wallReboundVx += ix * reboundOut;
    body.wallReboundVz += iz * reboundOut;
  }
  const iceOut = -(body.iceVx * ix + body.iceVz * iz);
  if (iceOut > 0) {
    body.iceVx += ix * iceOut;
    body.iceVz += iz * iceOut;
    const iceMag = Math.hypot(body.iceVx, body.iceVz);
    if (iceMag > 1e-4) {
      body.iceVx /= iceMag;
      body.iceVz /= iceMag;
    } else {
      body.iceVx = slideTx;
      body.iceVz = slideTz;
    }
  }

  if (!body.flying && body.wallReboundCooldown <= 0) {
    body.wallReboundCooldown = 0.65;
    const pushClear = Math.max(WALL_BOUNCE_PUSH_OUT, WALL_PUSH_IN_MARGIN);
    body.x += ix * pushClear;
    body.z += iz * pushClear;
    const reboundSpeed = clamp(Math.max(body.speed, 8) * (0.03 + 0.05 * Math.max(0, into)), 0.45, 1.4);
    body.wallReboundVx = ix * reboundSpeed * 0.55 + slideTx * reboundSpeed * 0.45;
    body.wallReboundVz = iz * reboundSpeed * 0.55 + slideTz * reboundSpeed * 0.45;
    body.wallKnockTimer = Math.max(body.wallKnockTimer, WALL_KNOCK_SEC * 0.45);
    body.wallBounceTimer = WALL_KNOCK_SEC;
    body.wallBounceNx = ix;
    body.wallBounceNz = iz;
    const latX = Math.cos(body.yaw);
    const latZ = -Math.sin(body.yaw);
    const side = ix * latX + iz * latZ;
    body.impactHop = Math.max(body.impactHop, 0.18);
    body.impactRoll = side >= 0 ? -9 : 9;
    if (body.mode === "DRIFTING" && into > 0.32) {
      releaseDriftCharge(body, false);
    }
  } else if (!body.flying) {
    body.x += ix * 0.08;
    body.z += iz * 0.08;
    body.wallReboundVx += ix * 0.22;
    body.wallReboundVz += iz * 0.22;
  }
  pushKartInsideWall(body, track, ix, iz);

  if (penaltyImmune || !freshHit || body.flying) return;
  if (pitExitBuffActive(body)) return;
  if (ultimateActive(body) && body.characterId === "bull") return;
  const wasSlowImmune = collisionSlowImmune(body);
  applyCollisionPenalty(body, "wall");
  body.wallCollisionCooldown = Math.max(body.wallCollisionCooldown, WALL_COLLISION_COOLDOWN_SEC);
  if (body.wallPenaltyImmuneTimer <= 0) body.wallPenaltyImmuneTimer = WALL_PENALTY_IMMUNE_SEC;
  if (!wasSlowImmune) {
    const prevSpeed = body.speed;
    const minMps = WALL_BOUNCE_MIN_KMH / HUD_KMH_PER_MPS;
    const intoAmt = clamp(into, 0, 1);
    const keep = WALL_BOUNCE_SPEED_KEEP + (WALL_BOUNCE_RETAIN - WALL_BOUNCE_SPEED_KEEP) * intoAmt;
    const retained = prevSpeed * keep;
    body.speed = Math.min(prevSpeed, prevSpeed > minMps ? Math.max(minMps, retained) : retained);
    body.bumpTimer = Math.max(body.bumpTimer, COLLISION.bumpTime * 0.35);
    if (body.slipstreamWallImmune) {
      body.slipstreamWallImmune = false;
      body.speedNotes.push({ kind: "fast", percent: 0, note: "슬립스트림 벽 면역" });
    } else {
      body.wallBounceSlowTimer = WALL_BOUNCE_SLOW_SEC;
      body.speedNotes.push({ kind: "slow", percent: 50, note: "벽 튕김 -50%" });
    }
    armCollisionSlowImmunity(body);
  }
}

function pushKartInsideWall(body: KartBody, track: TrackRuntime, ix: number, iz: number): void {
  if (body.flying || body.inPitLane) return;
  const proj = projectNear(track, body.x, body.z, body.s, body.y);
  const half = track.def.roadHalfWidth;
  const limit = half - body.radius - Math.max(PIT_WALL_MARGIN, WALL_SAFE_INSET) - WALL_PUSH_IN_MARGIN;
  if (limit <= 0.4) return;
  if (Math.abs(proj.lateral) <= limit) {
    body.x += ix * 0.06;
    body.z += iz * 0.06;
    return;
  }
  const sign = proj.lateral > 0 ? 1 : -1;
  const delta = sign * limit - proj.lateral;
  body.x += proj.frame.nx * delta;
  body.z += proj.frame.nz * delta;
}

export function driftChargeNeed(body: KartBody): number {
  return body.driftOverdriveTimer > 0 ? CLOVER_DRIFT_OVERDRIVE_CHARGE_SEC : DRIFT.duration;
}

export function consumeGoldShield(body: KartBody): boolean {
  if (body.goldShieldTimer <= 0 || body.goldShieldCharges <= 0) return false;
  body.goldShieldCharges = 0;
  body.goldShieldTimer = 0;
  return true;
}

export function clearCloverRewardState(body: KartBody): void {
  body.goldShieldTimer = 0;
  body.goldShieldCharges = 0;
  body.cloverMagnetTimer = 0;
  body.tireCoolTimer = 0;
  body.driftOverdriveTimer = 0;
  body.slipstreamTimer = 0;
  body.slipstreamMul = 1;
  body.slipstreamWallImmune = false;
  body.hyperTurboTimer = 0;
  body.skillOverclock = false;
  body.roseDropImmuneTimer = 0;
}

export function tickCloverRewardTimers(body: KartBody, dt: number): void {
  body.goldShieldTimer = Math.max(0, body.goldShieldTimer - dt);
  if (body.goldShieldTimer <= 0) body.goldShieldCharges = 0;
  body.cloverMagnetTimer = Math.max(0, body.cloverMagnetTimer - dt);
  body.tireCoolTimer = Math.max(0, body.tireCoolTimer - dt);
  body.driftOverdriveTimer = Math.max(0, body.driftOverdriveTimer - dt);
  body.slipstreamTimer = Math.max(0, body.slipstreamTimer - dt);
  if (body.slipstreamTimer <= 0) {
    body.slipstreamMul = 1;
    body.slipstreamWallImmune = false;
  }
  body.hyperTurboTimer = Math.max(0, body.hyperTurboTimer - dt);
  body.roseDropImmuneTimer = Math.max(0, body.roseDropImmuneTimer - dt);
}

export function grantBoost(body: KartBody, factor: number, time: number): void {
  body.itemBoostFactor = Math.max(body.itemBoostTimer > 0 ? body.itemBoostFactor : 1, factor);
  body.itemBoostTimer = Math.max(body.itemBoostTimer, time);
}

export function grantCloverAwaken(body: KartBody): void {
  body.cloverAwakenTimer = Math.max(body.cloverAwakenTimer, CLOVER_AWAKEN_SEC);
}

export function applySlow(body: KartBody, factor: number, time: number): boolean {
  if (body.asleep || body.finished || body.roseShield > 0 || pitExitBuffActive(body)) return false;
  if (body.slowTimer <= 0 || factor < body.slowFactor) body.slowFactor = factor;
  body.slowTimer = Math.max(body.slowTimer, time);
  return true;
}

export function applyFreeze(body: KartBody, time: number): boolean {
  if (body.asleep || body.finished || body.roseShield > 0 || pitExitBuffActive(body)) return false;
  body.freezeTimer = Math.max(body.freezeTimer, time);
  body.speed = 0;
  return true;
}

export function shoveKart(body: KartBody, awayX: number, awayZ: number): boolean {
  if (body.asleep || body.finished || body.bumperTimer > 0 || body.roseShield > 0 || pitExitBuffActive(body)) return false;
  knock(body, awayX, awayZ);
  return true;
}

export function shieldActive(body: KartBody): boolean {
  return body.shieldTimer > 0;
}

export function brakeGuarding(body: KartBody): boolean {
  return shieldActive(body);
}

export function breakShield(body: KartBody): boolean {
  if (body.shieldTimer <= 0) return false;
  body.shieldTimer = 0;
  body.isBrakeGuarding = false;
  return true;
}

function skillImmune(body: KartBody): boolean {
  return body.asleep || body.finished || body.roseShield > 0 || pitExitBuffActive(body) || ultimateInvuln(body) || body.isBrakeGuarding;
}

function ultimateImmune(body: KartBody): boolean {
  return body.asleep || body.finished || body.roseShield > 0 || pitExitBuffActive(body) || ultimateInvuln(body);
}

export function applyUltimateSlow(body: KartBody, factor: number, time: number): boolean {
  if (ultimateImmune(body)) return false;
  if (body.skillSlowTimer <= 0 || factor < body.skillSlowFactor) body.skillSlowFactor = factor;
  body.skillSlowTimer = Math.max(body.skillSlowTimer, time);
  body.speedNotes.push({ kind: "slow", percent: Math.round((1 - factor) * 100) });
  return true;
}

export function applySkillSlow(body: KartBody, factor: number, time: number): boolean {
  if (skillImmune(body)) return false;
  if (body.skillSlowTimer <= 0 || factor < body.skillSlowFactor) body.skillSlowFactor = factor;
  body.skillSlowTimer = Math.max(body.skillSlowTimer, time);
  body.speedNotes.push({ kind: "slow", percent: Math.round((1 - factor) * 100) });
  return true;
}

export function applyHamsterAcornHit(body: KartBody, awayX: number, awayZ: number): boolean {
  if (skillImmune(body)) return false;
  const repeat = body.skillAcornHits > 0 && body.skillSlowTimer > 0;
  body.skillAcornHits = Math.min(3, body.skillAcornHits + 1);
  body.skillAcornWindow = 1.8;
  if (repeat) {
    body.skillSlowFactor = Math.min(body.skillSlowFactor, 0.64);
    body.speedNotes.push({ kind: "slow", percent: Math.round((1 - body.skillSlowFactor) * 100) });
  } else {
    applySkillSlow(body, 0.7, 1.8);
    applyKnockbackImpulse(body, awayX, awayZ);
    body.impactHop = Math.max(body.impactHop, 0.78);
  }
  return true;
}

export function clearMeteorDebuffs(body: KartBody): void {
  body.meteorSlowTimer = 0;
  body.meteorSlowFactor = 1;
  body.reverseControlTimer = 0;
  body.meteorSpinTimer = 0;
  body.meteorSpinSec = 0;
  body.smallMeteorImmuneTimer = 0;
  if (body.meteorAirborne) {
    body.meteorAirborne = false;
    body.airborneTimer = 0;
    body.airborneAge = 0;
    body.airborneHeight = 0;
    body.airborneLanded = false;
  }
}

export function airborneLiftOf(age: number, remain: number): number {
  if (remain <= 0) return 0;
  const u = Math.max(0, Math.min(1, age / TANUKI_AIRBORNE_SEC));
  const arc = Math.sin(u * Math.PI);
  const bob = Math.sin(age * 9.4) * 0.22;
  return Math.max(0, Math.min(4.5, TANUKI_AIRBORNE_HEIGHT * arc + bob * arc));
}

export function clearStormDebuffs(body: KartBody): void {
  body.meteorAirborne = false;
  body.bullAirborne = false;
  body.airborneTimer = 0;
  body.airborneAge = 0;
  body.airborneHeight = 0;
  body.tornadoHitCd = 0;
  body.stormStunTimer = 0;
  body.airborneLanded = false;
  clearTornadoMotion(body);
}

export function clearTornadoMotion(body: KartBody): void {
  body.tornadoPullTimer = 0;
  body.tornadoPullRate = 0;
  body.tornadoPullSpeed = 0;
  body.tornadoKnockTimer = 0;
  body.tornadoKnockVel = 0;
}

function tornadoMotionActive(body: KartBody, track: TrackRuntime): boolean {
  if (body.tornadoPullTimer <= 0 && body.tornadoKnockTimer <= 0) return false;
  if (body.flying || body.loopLocked || inIceLoopRail(track, body.s)) return false;
  if (ultimateImmune(body) || squashLocked(body) || kartPitGhost(body)) {
    clearTornadoMotion(body);
    return false;
  }
  if (onShortcut(track, body.x, body.z, body.y)) {
    const proj = projectNear(track, body.x, body.z, body.s, body.y);
    if (Math.abs(proj.lateral) > track.def.roadHalfWidth) {
      clearTornadoMotion(body);
      return false;
    }
  }
  return true;
}

/** 넉백·흡인 중 카트 중심이 머물 수 있는 트랙 로컬 좌우 한계. */
function tornadoWallLimit(body: KartBody, track: TrackRuntime, frame: ReturnType<typeof frameAt>): number {
  const half = track.def.roadHalfWidth;
  const fx = Math.sin(body.yaw);
  const fz = Math.cos(body.yaw);
  const heading = fx * frame.tx + fz * frame.tz;
  const sideAmt = fx * frame.nx + fz * frame.nz;
  const extent = Math.abs(sideAmt) * body.halfLength + Math.abs(heading) * body.radius;
  const trackLimit = half - extent - 0.22;
  const corridorLimit = half - body.radius - Math.max(PIT_WALL_MARGIN, WALL_SAFE_INSET);
  return Math.max(0.5, Math.min(trackLimit, corridorLimit));
}

function tornadoLateralOf(body: KartBody, frame: ReturnType<typeof frameAt>): number {
  return (body.x - frame.x) * frame.nx + (body.z - frame.z) * frame.nz;
}

function tornadoPullStep(body: KartBody, lateralOffset: number, dt: number): number {
  const gap = body.tornadoPullD - lateralOffset;
  const eased = gap * (1 - Math.exp(-body.tornadoPullRate * dt));
  const floor = Math.min(Math.abs(gap), body.tornadoPullRate * 1.1 * dt) * Math.sign(gap);
  const step = Math.abs(eased) > Math.abs(floor) ? eased : floor;
  const cap = 26 * dt;
  return clamp(step, -cap, cap);
}

function stepTornadoMotion(body: KartBody, track: TrackRuntime, dt: number): { nx: number; nz: number } | null {
  const frame = frameAt(track, body.s);
  const lateralOffset = tornadoLateralOf(body, frame);
  const limit = tornadoWallLimit(body, track, frame);
  if (body.tornadoKnockTimer > 0) {
    const side = body.tornadoKnockVel >= 0 ? 1 : -1;
    const next = lateralOffset + body.tornadoKnockVel * dt;
    const reached = next * side >= limit;
    const settled = reached ? (lateralOffset * side > limit ? lateralOffset : side * limit) : next;
    body.x += frame.nx * (settled - lateralOffset);
    body.z += frame.nz * (settled - lateralOffset);
    return reached ? { nx: -frame.nx * side, nz: -frame.nz * side } : null;
  }
  if (body.tornadoPullTimer <= 0) return null;
  const bound = Math.max(limit, Math.abs(lateralOffset));
  const next = clamp(lateralOffset + tornadoPullStep(body, lateralOffset, dt), -bound, bound);
  body.x += frame.nx * (next - lateralOffset);
  body.z += frame.nz * (next - lateralOffset);
  const along = (body.x - frame.x) * frame.tx + (body.z - frame.z) * frame.tz;
  const deltaS = loopDelta(body.s + along, body.tornadoPullS, track.length);
  const shift = clamp(-deltaS * (1 - Math.exp(-body.tornadoPullRate * 0.5 * dt)), -10 * dt, 10 * dt);
  body.x += frame.tx * shift;
  body.z += frame.tz * shift;
  return null;
}

/** 폭발 기절 동안 열린 피트 입구로 흘러 나가지 않게 도로 경계 안에 둔다. */
function holdTornadoBounds(body: KartBody, track: TrackRuntime): void {
  const frame = frameAt(track, body.s);
  const lateralOffset = tornadoLateralOf(body, frame);
  const limit = tornadoWallLimit(body, track, frame);
  if (Math.abs(lateralOffset) <= limit || Math.abs(lateralOffset) > track.def.roadHalfWidth + 1) return;
  const delta = Math.sign(lateralOffset) * limit - lateralOffset;
  body.x += frame.nx * delta;
  body.z += frame.nz * delta;
}

function tornadoKnockMeets(body: KartBody, track: TrackRuntime, nx: number, nz: number): boolean {
  if (body.tornadoKnockTimer <= 0) return false;
  const frame = frameAt(track, body.s);
  const side = body.tornadoKnockVel >= 0 ? 1 : -1;
  return (nx * frame.nx + nz * frame.nz) * side < -0.2;
}

function finishTornadoKnock(body: KartBody, nx: number, nz: number): void {
  body.tornadoKnockTimer = 0;
  body.tornadoKnockVel = 0;
  body.tornadoWallImpact = true;
  body.impactX = body.x - nx * body.radius;
  body.impactZ = body.z - nz * body.radius;
  body.impactStrength = Math.max(body.impactStrength, 0.85);
  body.impactHop = Math.max(body.impactHop, 0.34);
  body.impactWobble = Math.max(body.impactWobble, 0.3);
  body.scrape = Math.max(body.scrape, 0.4);
}

function stepTornadoLoop(body: KartBody, track: TrackRuntime, dt: number, lateralOffset: number): void {
  const half = Math.max(1.2, track.def.roadHalfWidth - body.radius - 0.08);
  let next: number;
  let knockSide = 0;
  if (body.tornadoKnockTimer > 0) {
    const side = body.tornadoKnockVel >= 0 ? 1 : -1;
    next = lateralOffset + body.tornadoKnockVel * dt;
    if (next * side >= half) knockSide = side;
  } else {
    next = lateralOffset + tornadoPullStep(body, lateralOffset, dt);
    const deltaS = loopDelta(body.s, body.tornadoPullS, track.length);
    const shift = clamp(-deltaS * (1 - Math.exp(-body.tornadoPullRate * 0.5 * dt)), -10 * dt, 10 * dt);
    const shifted = positiveMod(body.s + shift, track.length);
    if (inIceLoopRail(track, shifted)) {
      body.s = shifted;
      body.lastValidS = shifted;
    }
  }
  body.loopLat = clamp(next, -half, half);
  const placed = iceLoopWorldPoint(track, body.s, body.loopLat, ICE_LOOP_SURFACE_LIFT + ICE_LOOP_KART_LIFT);
  if (placed) {
    body.x = placed.x;
    body.y = placed.y;
    body.z = placed.z;
  }
  if (knockSide !== 0) {
    const frame = frameAt(track, body.s);
    finishTornadoKnock(body, -frame.nx * knockSide, -frame.nz * knockSide);
  }
}

export function armTornadoPull(body: KartBody, s: number, d: number, rate: number, speed: number): boolean {
  if (ultimateImmune(body) || squashLocked(body) || body.tornadoKnockTimer > 0) return false;
  body.tornadoPullTimer = 0.1;
  body.tornadoPullS = s;
  body.tornadoPullD = d;
  body.tornadoPullRate = rate;
  body.tornadoPullSpeed = speed;
  return true;
}

export function releaseTornadoPull(body: KartBody): void {
  body.tornadoPullTimer = 0;
}

/** 트랙 로컬 좌우 축을 따라 바깥 벽으로 밀어낸다. */
export function applyTornadoKnockback(body: KartBody, track: TrackRuntime, centerD = 0): boolean {
  if (ultimateImmune(body) || squashLocked(body)) return false;
  const frame = frameAt(track, body.s);
  const lateralOffset = body.loopLocked ? body.loopLat : tornadoLateralOf(body, frame);
  const offset = lateralOffset - centerD;
  let side = Math.sign(offset);
  if (Math.abs(offset) < 0.4) {
    let hash = 0;
    for (let i = 0; i < body.id.length; i += 1) hash = (hash * 31 + body.id.charCodeAt(i)) | 0;
    side = (hash & 1) === 0 ? 1 : -1;
  }
  const limit = tornadoWallLimit(body, track, frame);
  const remain = Math.max(0, limit - lateralOffset * side);
  body.tornadoPullTimer = 0;
  body.tornadoKnockTimer = TANUKI_KNOCK_SEC;
  body.tornadoKnockVel = side * clamp(remain / TANUKI_KNOCK_REACH_SEC, TANUKI_KNOCK_SPEED_MIN, TANUKI_KNOCK_SPEED_MAX);
  body.wallReboundVx = 0;
  body.wallReboundVz = 0;
  body.wallKnockTimer = 0;
  return true;
}

export function tickStormDebuffs(body: KartBody, dt: number): void {
  body.tornadoHitCd = Math.max(0, body.tornadoHitCd - dt);
  if (body.tornadoPullTimer > 0) body.tornadoPullTimer = Math.max(0, body.tornadoPullTimer - dt);
  if (body.tornadoKnockTimer > 0 && !body.flying) {
    body.tornadoKnockTimer = Math.max(0, body.tornadoKnockTimer - dt);
    if (body.tornadoKnockTimer <= 0) body.tornadoKnockVel = 0;
  }
  if (body.airborneTimer > 0) {
    body.airborneAge += dt;
    body.airborneTimer = Math.max(0, body.airborneTimer - dt);
    if (body.airborneTimer <= 0) {
      body.airborneTimer = 0;
      body.airborneAge = 0;
      body.airborneHeight = 0;
      body.airborneLanded = true;
      if (!body.meteorAirborne && !body.bullAirborne) body.impactHop = Math.max(body.impactHop, 0.62);
      body.meteorAirborne = false;
      body.bullAirborne = false;
    } else {
      if (body.meteorAirborne) body.airborneHeight = meteorAirborneLift(body);
      else if (body.bullAirborne) body.airborneHeight = bullAirborneLift(body);
      else body.airborneHeight = airborneLiftOf(body.airborneAge, body.airborneTimer);
    }
  } else {
    body.airborneAge = 0;
    body.airborneHeight = 0;
    body.meteorAirborne = false;
    body.bullAirborne = false;
  }
  if (body.stormStunTimer > 0) {
    body.stormStunTimer = Math.max(0, body.stormStunTimer - dt);
    if (body.stormStunTimer <= 0) body.stormStunTimer = 0;
  }
}

export function applyTornadoAirborne(body: KartBody): boolean {
  if (ultimateImmune(body) || body.tornadoHitCd > 0 || body.stormStunTimer > 0) return false;
  body.meteorAirborne = false;
  body.bullAirborne = false;
  body.airborneTimer = TANUKI_AIRBORNE_SEC;
  body.airborneAge = 0;
  body.airborneHeight = 0;
  body.tornadoHitCd = TANUKI_TORNADO_HIT_CD;
  body.airborneLanded = false;
  body.mode = "NORMAL";
  body.driftTimer = 0;
  body.driftChargeTime = 0;
  body.boostTimer = 0;
  return true;
}

export function applyStormStun(body: KartBody): boolean {
  if (ultimateImmune(body)) return false;
  body.meteorAirborne = false;
  body.bullAirborne = false;
  body.airborneTimer = 0;
  body.airborneAge = 0;
  body.airborneHeight = 0;
  body.airborneLanded = false;
  body.stormStunTimer = TANUKI_STORM_STUN_SEC;
  body.mode = "NORMAL";
  body.driftTimer = 0;
  body.driftChargeTime = 0;
  body.boostTimer = 0;
  body.speed = Math.min(body.speed, 4.2);
  return true;
}

export function tickMeteorDebuffs(body: KartBody, dt: number): void {
  if (body.meteorSlowTimer > 0) {
    body.meteorSlowTimer = Math.max(0, body.meteorSlowTimer - dt);
    if (body.meteorSlowTimer <= 0) {
      body.meteorSlowTimer = 0;
      body.meteorSlowFactor = 1;
    }
  } else {
    body.meteorSlowFactor = 1;
  }
  if (body.reverseControlTimer > 0 && !body.meteorAirborne && !body.bullAirborne) {
    body.reverseControlTimer = Math.max(0, body.reverseControlTimer - dt);
    if (body.reverseControlTimer <= 0) body.reverseControlTimer = 0;
  }
  if (body.meteorSpinTimer > 0) {
    body.meteorSpinTimer = Math.max(0, body.meteorSpinTimer - dt);
    if (body.meteorSpinTimer <= 0) {
      body.meteorSpinTimer = 0;
      body.meteorSpinSec = 0;
    }
  }
  if (body.smallMeteorImmuneTimer > 0) {
    body.smallMeteorImmuneTimer = Math.max(0, body.smallMeteorImmuneTimer - dt);
    if (body.smallMeteorImmuneTimer <= 0) body.smallMeteorImmuneTimer = 0;
  }
}

export function applyUltMeteorHit(body: KartBody, kind: "small" | "giant" = "small"): boolean {
  if (ultimateImmune(body)) return false;
  if (kind === "small" && body.smallMeteorImmuneTimer > 0) return false;
  const spinSec = kind === "giant" ? HAMSTER_METEOR_GIANT_SPIN_SEC : HAMSTER_METEOR_SMALL_SPIN_SEC;
  const slowFactor = kind === "giant" ? HAMSTER_METEOR_GIANT_SLOW : HAMSTER_METEOR_SLOW;
  const slowSec = kind === "giant" ? HAMSTER_METEOR_GIANT_SLOW_SEC : HAMSTER_METEOR_SLOW_SEC;
  if (body.meteorSpinTimer <= 0) {
    body.meteorSpinSec = spinSec;
    body.meteorSpinTimer = spinSec;
  }
  body.meteorSlowFactor = slowFactor;
  body.meteorSlowTimer = slowSec;
  if (kind === "giant") {
    body.reverseControlTimer = HAMSTER_METEOR_REVERSE_SEC;
    body.smallMeteorImmuneTimer = 0;
  } else {
    body.smallMeteorImmuneTimer = HAMSTER_METEOR_SMALL_IMMUNE_SEC;
  }
  body.speedNotes.push({ kind: "slow", percent: Math.round((1 - slowFactor) * 100) });
  return true;
}

export function meteorAirborneProgress(body: KartBody): number {
  if (!body.meteorAirborne || body.airborneTimer <= 0) return 0;
  return clamp(1 - body.airborneTimer / HAMSTER_FINAL_AIRBORNE_SEC, 0, 1);
}

/** 도로에 붙은 `body.y`와 분리해 두는 마지막 유성 에어본 높이. */
export function meteorAirborneLift(body: KartBody): number {
  if (!body.meteorAirborne || body.airborneTimer <= 0) return 0;
  return Math.max(0, Math.sin(meteorAirborneProgress(body) * Math.PI) * HAMSTER_FINAL_AIRBORNE_HEIGHT);
}

export function bullAirborneProgress(body: KartBody): number {
  if (!body.bullAirborne || body.airborneTimer <= 0) return 0;
  return clamp(1 - body.airborneTimer / BULL_FINISH_AIRBORNE_SEC, 0, 1);
}

/** 도로에 붙은 `body.y`와 분리해 두는 뿔황소 피니시 미니 에어본 높이. */
export function bullAirborneLift(body: KartBody): number {
  if (!body.bullAirborne || body.airborneTimer <= 0) return 0;
  return Math.max(0, Math.sin(bullAirborneProgress(body) * Math.PI) * BULL_FINISH_AIRBORNE_HEIGHT);
}

export function applyBullStampedeHit(body: KartBody, awayX: number, awayZ: number, otherMass = body.mass): boolean {
  if (ultimateImmune(body) || body.pitExpressing) return false;
  const beforeX = body.x;
  const beforeZ = body.z;
  applyKnockbackImpulse(body, awayX, awayZ, otherMass);
  body.x += (body.x - beforeX) * (BULL_STAMPEDE_KNOCK_MUL - 1);
  body.z += (body.z - beforeZ) * (BULL_STAMPEDE_KNOCK_MUL - 1);
  const latX = Math.cos(body.yaw);
  const latZ = -Math.sin(body.yaw);
  const side = awayX * latX + awayZ * latZ;
  body.x += latX * Math.sign(side || 1) * 0.85;
  body.z += latZ * Math.sign(side || 1) * 0.85;
  body.impactHop = Math.max(body.impactHop, 0.48);
  body.impactRoll = side >= 0 ? -22 : 22;
  body.bumpTimer = Math.max(body.bumpTimer, 0.18);
  return true;
}

export function applyBullFinishAirborne(body: KartBody, awayX: number, awayZ: number): boolean {
  if (ultimateImmune(body) || body.stormStunTimer > 0 || body.pitExpressing) return false;
  body.meteorAirborne = false;
  body.bullAirborne = true;
  body.airborneTimer = BULL_FINISH_AIRBORNE_SEC;
  body.airborneAge = 0;
  body.airborneHeight = 0;
  body.airborneLanded = false;
  body.mode = "NORMAL";
  body.driftTimer = 0;
  body.driftChargeTime = 0;
  body.driftChargeTier = 0;
  body.boostTimer = 0;
  const beforeX = body.x;
  const beforeZ = body.z;
  applyKnockbackImpulse(body, awayX, awayZ);
  body.x += (body.x - beforeX) * (BULL_FINISH_KNOCK_MUL - 1);
  body.z += (body.z - beforeZ) * (BULL_FINISH_KNOCK_MUL - 1);
  return true;
}

export function applyBullFinishWallKnock(body: KartBody, track: TrackRuntime): boolean {
  if (ultimateImmune(body) || body.stormStunTimer > 0 || body.pitExpressing) return false;
  if (squashLocked(body) || body.squashRecover > 0) clearSquashState(body);
  const proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  const side = proj.lateral >= 0 ? 1 : -1;
  let ox = proj.frame.nx * side;
  let oz = proj.frame.nz * side;
  const len = Math.hypot(ox, oz);
  if (!Number.isFinite(len) || len < 1e-4) {
    ox = Math.cos(body.yaw);
    oz = -Math.sin(body.yaw);
  } else {
    ox /= len;
    oz /= len;
  }
  body.x += ox * BULL_FINISH_WALL_PUSH_M;
  body.z += oz * BULL_FINISH_WALL_PUSH_M;
  body.speed = Math.max(body.speed, 8);
  body.spinTimer = Math.max(body.spinTimer, 0.72);
  body.impactRoll = side >= 0 ? -28 : 28;
  body.impactHop = Math.max(body.impactHop, 0.42);
  body.bumpTimer = Math.max(body.bumpTimer, 0.22);
  body.mode = "NORMAL";
  body.driftTimer = 0;
  body.driftChargeTime = 0;
  if (!Number.isFinite(body.x) || !Number.isFinite(body.z) || !Number.isFinite(body.y)) {
    body.x = proj.frame.x;
    body.y = proj.frame.y;
    body.z = proj.frame.z;
  }
  resolveKartWalls([body], track);
  if (!Number.isFinite(body.x) || !Number.isFinite(body.y) || !Number.isFinite(body.z)) {
    body.x = proj.frame.x;
    body.y = proj.frame.y;
    body.z = proj.frame.z;
  }
  return true;
}

export function applyMeteorAirborne(body: KartBody): boolean {
  if (ultimateImmune(body) || body.stormStunTimer > 0 || body.pitExpressing) return false;
  body.meteorAirborne = true;
  body.bullAirborne = false;
  body.airborneTimer = HAMSTER_FINAL_AIRBORNE_SEC;
  body.airborneAge = 0;
  body.airborneHeight = 0;
  body.airborneLanded = false;
  body.meteorSpinTimer = 0;
  body.meteorSpinSec = 0;
  body.mode = "NORMAL";
  body.driftTimer = 0;
  body.driftChargeTime = 0;
  body.driftChargeTier = 0;
  body.boostTimer = 0;
  return true;
}

export function skillProjectileHitsWall(track: TrackRuntime, x: number, y: number, z: number): boolean {
  return wallPenetration(track, x, z, y, 0.45) > 0.02;
}

export function applyUltimateShove(body: KartBody, awayX: number, awayZ: number, mul = 1.2): boolean {
  if (ultimateImmune(body)) return false;
  const beforeX = body.x;
  const beforeZ = body.z;
  applyKnockbackImpulse(body, awayX, awayZ);
  body.x += (body.x - beforeX) * (mul - 1);
  body.z += (body.z - beforeZ) * (mul - 1);
  const latX = Math.cos(body.yaw);
  const latZ = -Math.sin(body.yaw);
  const side = awayX * latX + awayZ * latZ;
  body.impactRoll = side >= 0 ? -18 * Math.min(1.35, mul) : 18 * Math.min(1.35, mul);
  body.impactHop = Math.max(body.impactHop, 0.42);
  return true;
}

export function applySkillShove(body: KartBody, awayX: number, awayZ: number, mul = 1.2): boolean {
  if (skillImmune(body)) return false;
  const beforeX = body.x;
  const beforeZ = body.z;
  applyKnockbackImpulse(body, awayX, awayZ);
  body.x += (body.x - beforeX) * (mul - 1);
  body.z += (body.z - beforeZ) * (mul - 1);
  const latX = Math.cos(body.yaw);
  const latZ = -Math.sin(body.yaw);
  const side = awayX * latX + awayZ * latZ;
  body.impactRoll = side >= 0 ? -18 * Math.min(1.35, mul) : 18 * Math.min(1.35, mul);
  body.impactHop = Math.max(body.impactHop, 0.42);
  return true;
}

function holdPitLane(body: KartBody): void {
  body.committedPit = 0;
  body.pitPhase = "none";
  body.pitStopping = false;
}

const GATES = CHECKPOINT_FRACTIONS;

export function passNextCheckpoint(body: KartBody): void {
  const index = body.nextCheckpoint;
  if (index === GATES.length - 1) body.lapReady = true;
  if (index === 0 && !body.hasStartedRace) {
    body.hasStartedRace = true;
    body.lapReady = false;
  } else if (index === 0 && body.lapReady) {
    body.lapsCompleted += 1;
    body.lapReady = false;
    body.pitStopsThisLap = 0;
    body.pitUsedThisLap = false;
    body.checkpointsPassed = GATES.map(() => false);
  }
  body.checkpointsPassed[index] = true;
  body.nextCheckpoint = (index + 1) % GATES.length;
}

function crossedGate(prevS: number, projS: number, gate: number, length: number, ds: number): boolean {
  const before = loopDelta(prevS, gate, length);
  const after = loopDelta(projS, gate, length);
  const span = Math.min(length * 0.22, 180);
  if (before < 0 && after >= 0 && ds > 0 && ds < span) return true;
  const wrapped = prevS > length * 0.9 && projS < length * 0.1;
  return wrapped && gate < length * 0.02 && ds > 0 && ds < span;
}

function catchUpCheckpoints(body: KartBody, track: TrackRuntime, projS: number, ds: number): void {
  if (ds <= 0.01) return;
  const window = Math.min(track.length * 0.22, 180);
  for (let i = 0; i < GATES.length; i += 1) {
    const gate = GATES[body.nextCheckpoint] * track.length;
    const behind = loopDelta(projS, gate, track.length);
    if (behind > 0.35 && behind < window) passNextCheckpoint(body);
    else break;
  }
}

const AIR_PROGRESS_WINDOW_M = 12;

/** Altitude-free track lookup that only searches ahead of `fromS`. */
function projectForwardS(track: TrackRuntime, x: number, z: number, fromS: number, windowM = AIR_PROGRESS_WINDOW_M): number {
  const samples = track.samples;
  const count = samples.length;
  if (count < 2) return positiveMod(fromS, track.length);
  const spacing = track.length / count;
  const start = Math.floor((positiveMod(fromS, track.length) / track.length) * count);
  const steps = Math.max(2, Math.ceil(windowM / spacing) + 1);
  let bestAhead = 0;
  let bestDist = Infinity;
  for (let i = 0; i < steps; i += 1) {
    const a = samples[(start + i) % count];
    const b = samples[(start + i + 1) % count];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const ab2 = abx * abx + abz * abz || 1;
    const t = clamp(((x - a.x) * abx + (z - a.z) * abz) / ab2, 0, 1);
    const dist = (a.x + abx * t - x) ** 2 + (a.z + abz * t - z) ** 2;
    if (dist >= bestDist) continue;
    bestDist = dist;
    const span = loopDelta(b.s, a.s, track.length);
    bestAhead = loopDelta(a.s + span * t, fromS, track.length);
  }
  return positiveMod(fromS + clamp(bestAhead, 0, windowM), track.length);
}

function advanceProgress(body: KartBody, track: TrackRuntime, prevS: number, projS: number, frameTx: number, frameTz: number, dt: number): void {
  if (body.flying || (body.airTime > 0 && Math.sin(body.yaw) * frameTx + Math.cos(body.yaw) * frameTz > 0)) {
    const ahead = loopDelta(projS, prevS, track.length);
    projS = positiveMod(prevS + clamp(ahead, 0, AIR_PROGRESS_WINDOW_M), track.length);
  }
  let ds = projS - prevS;
  if (ds > track.length * 0.5) ds -= track.length;
  if (ds < -track.length * 0.5) ds += track.length;
  const span = Math.min(track.length * 0.22, 180);
  if (Math.abs(ds) < span) {
    body.travel += ds;
    if (ds > 0.01) {
      const gate = GATES[body.nextCheckpoint] * track.length;
      if (crossedGate(prevS, projS, gate, track.length, ds)) passNextCheckpoint(body);
      const wrapped = prevS > track.length * 0.9 && projS < track.length * 0.1;
      if (wrapped && body.lapReady && body.nextCheckpoint === 0) passNextCheckpoint(body);
      catchUpCheckpoints(body, track, projS, ds);
    }
  } else if (ds > 0.01) {
    catchUpCheckpoints(body, track, projS, ds);
  }
  if (body.airTime <= 0 && body.speed > DRIVE_SPEED * 0.45 && !(track.def.id === "forest" && !body.isPlayer)) {
    for (const jumpS of track.jumps) {
      const before = loopDelta(prevS, jumpS, track.length);
      const after = loopDelta(projS, jumpS, track.length);
      if (before < 0 && after >= 0 && after - before < 40) {
        body.airTime = JUMP.airTime;
        body.jumped = true;
        break;
      }
    }
  }
  body.s = projS;
  const dot = Math.sin(body.yaw) * frameTx + Math.cos(body.yaw) * frameTz;
  const progressed = ds > 0.02;
  const wallRecovering = body.wallBounceTimer > 0 || body.wallKnockTimer > 0 || body.wallReboundCooldown > 0;
  if ((inIceLoopRail(track, body.s) || body.loopLocked) && progressed) {
    body.wrongWayTime = 0;
    body.wrongWay = false;
  } else if (body.flying || (wallRecovering && dot > -0.65)) {
    body.wrongWayTime = 0;
    body.wrongWay = false;
  } else if (!progressed && dot < WRONG_WAY.dot && body.speed > 2 * GLOBAL_SPEED_SCALE) body.wrongWayTime += dt;
  else body.wrongWayTime = 0;
  if (!body.flying) body.wrongWay = body.wrongWayTime >= WRONG_WAY.hold;
}

const PIT_FORK_LEAD_M = 4;
const PIT_FORK_TAIL_M = 8;
const PIT_NOSE_FUNNEL_M = 6;

function pitSpent(body: KartBody): boolean {
  return body.pitUsedThisLap || body.pitStopsThisLap >= 1;
}

function shiftLateral(body: KartBody, frame: ReturnType<typeof frameAt>, delta: number): void {
  body.x += frame.nx * delta;
  body.z += frame.nz * delta;
}

/** 피트 완료 안내 구역: 충돌 페널티 없이 본선 안쪽으로 위치만 되돌린다. */
function slideOffSpentPit(body: KartBody, frame: ReturnType<typeof frameAt>, lateral: number, side: 1 | -1, limit: number): void {
  const over = lateral * side - limit;
  if (over <= 0) return;
  shiftLateral(body, frame, -side * over);
  const outX = frame.nx * side;
  const outZ = frame.nz * side;
  const tangent = Math.atan2(frame.tx, frame.tz);
  const heading = Math.sin(body.yaw) * outX + Math.cos(body.yaw) * outZ;
  const forward = Math.sin(body.yaw) * frame.tx + Math.cos(body.yaw) * frame.tz;
  if (heading > 0 && forward > 0.2) {
    const rel = wrapAngle(body.yaw - tangent);
    body.yaw = wrapAngle(tangent + rel * 0.82);
  }
  const slip = body.iceVx * outX + body.iceVz * outZ;
  if (slip > 0) {
    const ix = body.iceVx - outX * slip;
    const iz = body.iceVz - outZ * slip;
    const mag = Math.hypot(ix, iz);
    body.iceVx = mag > 1e-4 ? ix / mag : frame.tx;
    body.iceVz = mag > 1e-4 ? iz / mag : frame.tz;
  }
  const rebound = body.wallReboundVx * outX + body.wallReboundVz * outZ;
  if (rebound > 0) {
    body.wallReboundVx -= outX * rebound;
    body.wallReboundVz -= outZ * rebound;
  }
}

/** 열린 피트 분기에서 피트 쪽 허용 범위. 값은 피트 방향 오프셋이다. */
function openForkRange(body: KartBody, track: TrackRuntime, fork: PitForkSpan, offset: number, margin: number): { min: number; max: number; soft: boolean } {
  const half = track.def.roadHalfWidth;
  const main = half - margin;
  const length = fork.lane.approachLength;
  if (fork.along < 0 || fork.along > length) {
    if (fork.along > length && offset > pitDividerColliderOffset(track) && (body.isPlayer || body.wantPit)) {
      const outer = half + pitForkShift(track) + pitOuterWiden(length, track) - margin;
      return { min: pitDividerColliderOffset(track) + margin, max: outer, soft: true };
    }
    return { min: -Infinity, max: main, soft: false };
  }
  const outer = Math.max(main, half + pitForkShift(track) + pitOuterWiden(fork.along, track) - margin);
  const divider = pitDividerColliderOffset(track);
  const taper = clamp((length - fork.along) / PIT_FORK_TAPER_M, 0, 1);
  const mainMax = main + Math.max(0, divider - margin - main) * taper;
  const pitMin = divider + margin;
  const pastNose = fork.along - PIT_DIVIDER_START_AHEAD;
  if (pastNose < 0) return { min: -Infinity, max: outer, soft: false };
  const wantsPit = body.isPlayer || Boolean(body.wantPit);
  const soft = pastNose < PIT_NOSE_FUNNEL_M;
  if (wantsPit && offset >= divider) return { min: pitMin, max: outer, soft };
  return { min: -Infinity, max: mainMax, soft };
}

function clampDriveCorridor(body: KartBody, track: TrackRuntime, s: number): { nx: number; nz: number } | null {
  if (body.flying) return null;
  const proj = projectNear(track, body.x, body.z, s, body.y);
  const margin = body.radius + Math.max(PIT_WALL_MARGIN, WALL_SAFE_INSET);
  const half = track.def.roadHalfWidth;
  const maxLat = half - margin;
  const minLat = -(half - margin);
  const bound = boundaryAt(track, proj.s);
  let leftClosed = bound.hasLeftWall;
  let rightClosed = bound.hasRightWall;
  const fork = Math.abs(proj.frame.y - body.y) < 2.6 ? pitForkAt(track, proj.s, PIT_FORK_LEAD_M, PIT_FORK_TAIL_M) : null;
  if (fork) {
    const side = fork.side;
    if (side > 0) leftClosed = false;
    else rightClosed = false;
    const offset = proj.lateral * side;
    if (pitSpent(body)) {
      slideOffSpentPit(body, proj.frame, proj.lateral, side, half - margin);
    } else {
      const range = openForkRange(body, track, fork, offset, margin);
      if (offset > range.max) {
        shiftLateral(body, proj.frame, side * (range.max - offset));
        if (!range.soft) return { nx: -proj.frame.nx * side, nz: -proj.frame.nz * side };
      } else if (offset < range.min) {
        shiftLateral(body, proj.frame, side * (range.min - offset));
        if (!range.soft) return { nx: proj.frame.nx * side, nz: proj.frame.nz * side };
      }
    }
  }
  if (leftClosed && proj.lateral > maxLat) {
    const delta = maxLat - proj.lateral;
    body.x += proj.frame.nx * delta;
    body.z += proj.frame.nz * delta;
    return { nx: -proj.frame.nx, nz: -proj.frame.nz };
  }
  if (rightClosed && proj.lateral < minLat) {
    const delta = minLat - proj.lateral;
    body.x += proj.frame.nx * delta;
    body.z += proj.frame.nz * delta;
    return { nx: proj.frame.nx, nz: proj.frame.nz };
  }
  return null;
}

function collideTrack(body: KartBody, track: TrackRuntime, dt: number): { nx: number; nz: number } | null {
  if (body.flying || inIceLoopRail(track, body.s) || body.loopLocked) return null;
  const prevS = body.s;
  let wallContact: { nx: number; nz: number } | null = null;
  let cut = body.committedPit === 0 ? onShortcut(track, body.x, body.z, body.y) : null;
  if (cut && track.shortcut) {
    const main = projectNear(track, body.x, body.z, body.s, body.y);
    const along = loopDelta(body.s, track.shortcut.s0, track.length);
    const span = loopDelta(track.shortcut.s1, track.shortcut.s0, track.length);
    const onMain = Math.abs(main.lateral) <= track.def.roadHalfWidth && Math.abs(body.y - main.frame.y) < 2.2;
    if (onMain || along < -12 || along > span + 12) cut = null;
  }
  if (cut && track.shortcut) {
    const limitCut = SHORTCUT_HALF_WIDTH - body.radius * 0.4;
    if (Math.abs(cut.lateral) > limitCut) {
      const sample = track.shortcut.samples[Math.round(cut.u * (track.shortcut.samples.length - 1))];
      const push = (cut.lateral > 0 ? limitCut : -limitCut) - cut.lateral;
      body.x += sample.nx * push;
      body.z += sample.nz * push;
      const sign = cut.lateral > 0 ? -1 : 1;
      wallContact = { nx: sample.nx * sign, nz: sample.nz * sign };
    }
    const span = loopDelta(track.shortcut.s1, track.shortcut.s0, track.length);
    const mapped = positiveMod(track.shortcut.s0 + Math.max(0, span) * cut.u, track.length);
    const frame = frameAt(track, mapped);
    body.y = frame.y;
    body.pitch = Math.atan2(frame.ty, 1);
    advanceProgress(body, track, prevS, mapped, frame.tx, frame.tz, dt);
    return wallContact;
  }
  let proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  wallContact = clampDriveCorridor(body, track, proj.s);
  proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  const bound = boundaryAt(track, proj.s);
  const half = Math.abs(bound.leftOffset);
  const heading = Math.sin(body.yaw) * proj.frame.tx + Math.cos(body.yaw) * proj.frame.tz;
  const sideAmt = Math.sin(body.yaw) * proj.frame.nx + Math.cos(body.yaw) * proj.frame.nz;
  const extent = Math.abs(sideAmt) * body.halfLength + Math.abs(heading) * body.radius;
  const limit = half - extent - 0.22;
  const lane = pitAt(track, proj.s);
  const committed = track.pits.find((pit) => pit.id === body.committedPit) ?? null;
  let positiveOuter = limit;
  let negativeOuter = -limit;
  if (committed) {
    if (committed.side > 0) positiveOuter = Math.abs(committed.lateral) + committed.halfWidth;
    else negativeOuter = -(Math.abs(committed.lateral) + committed.halfWidth);
  } else if (track.pitLanes.length === 0 && body.isPlayer && lane && body.pitLock <= 0 && !(body.pitGrace > 0 && body.pitGraceId === lane.id)) {
    if (lane.side > 0 && !bound.hasLeftWall) positiveOuter = Math.abs(lane.lateral) + lane.halfWidth;
    if (lane.side < 0 && !bound.hasRightWall) negativeOuter = -(Math.abs(lane.lateral) + lane.halfWidth);
  }
  const leftCommitted = committed?.side === 1 || (committed?.side ?? 0) > 0;
  const rightCommitted = (committed?.side ?? 0) < 0;
  const forkNow = Math.abs(proj.frame.y - body.y) < 2.6 ? pitForkAt(track, proj.s, PIT_FORK_LEAD_M, PIT_FORK_TAIL_M) : null;
  const leftFork = forkNow?.side === 1;
  const rightFork = forkNow?.side === -1;
  if (!leftFork && leftCommitted && proj.lateral > positiveOuter) {
    const delta = positiveOuter - proj.lateral;
    body.x += proj.frame.nx * delta;
    body.z += proj.frame.nz * delta;
    wallContact = { nx: -proj.frame.nx, nz: -proj.frame.nz };
    proj = projectNear(track, body.x, body.z, proj.s, body.y);
  } else if (!leftFork && bound.hasLeftWall && proj.lateral > limit) {
    const delta = limit - proj.lateral;
    body.x += proj.frame.nx * delta;
    body.z += proj.frame.nz * delta;
    wallContact = { nx: -proj.frame.nx, nz: -proj.frame.nz };
    proj = projectNear(track, body.x, body.z, body.s, body.y);
  }
  if (!rightFork && rightCommitted && proj.lateral < negativeOuter) {
    const delta = negativeOuter - proj.lateral;
    body.x += proj.frame.nx * delta;
    body.z += proj.frame.nz * delta;
    wallContact = { nx: proj.frame.nx, nz: proj.frame.nz };
    proj = projectNear(track, body.x, body.z, proj.s, body.y);
  } else if (!rightFork && bound.hasRightWall && proj.lateral < -limit) {
    const delta = -limit - proj.lateral;
    body.x += proj.frame.nx * delta;
    body.z += proj.frame.nz * delta;
    wallContact = { nx: proj.frame.nx, nz: proj.frame.nz };
    proj = projectNear(track, body.x, body.z, body.s, body.y);
  }
  if (!committed) {
    const dx = body.x - proj.frame.x;
    const dz = body.z - proj.frame.z;
    const dist = Math.hypot(dx, dz);
    const side = proj.lateral >= 0 ? 1 : -1;
    const closed = forkNow?.side !== side && (side > 0 ? bound.hasLeftWall : bound.hasRightWall);
    if (closed && dist > limit + 0.02) {
      const pull = dist - limit;
      body.x -= (dx / dist) * pull;
      body.z -= (dz / dist) * pull;
      wallContact = { nx: -(dx / dist), nz: -(dz / dist) };
      proj = projectNear(track, body.x, body.z, body.s, body.y);
    }
  }

  holdPitLane(body);
  if (USE_BLACKHOLE_PIT_TUNNEL) {
    const branch = pitSpent(body) ? null : pitBranchAt(track, body.x, body.z, proj.s, body.y);
    if (branch) {
      if (!body.isPlayer && !body.wantPit) {
        const lateral = Math.max(-limit, Math.min(limit, proj.lateral));
        body.x = proj.frame.x + proj.frame.nx * lateral;
        body.z = proj.frame.z + proj.frame.nz * lateral;
        body.y = proj.frame.y;
        body.inPitLane = false;
        advanceProgress(body, track, prevS, proj.s, proj.frame.tx, proj.frame.tz, dt);
        return wallContact;
      }
      body.y = proj.frame.y;
      body.pitch = Math.atan2(proj.frame.ty, Math.hypot(proj.frame.tx, proj.frame.tz) || 1);
      body.inPitLane = true;
      body.lastValidS = proj.s;
      advanceProgress(body, track, prevS, proj.s, proj.frame.tx, proj.frame.tz, dt);
      return wallContact;
    }
  }
  const pitY = USE_BLACKHOLE_PIT_TUNNEL ? null : pitSurfaceY(track, body.x, body.z, body.s, body.y);
  const insideMain = Math.abs(proj.lateral) <= half + 0.35 && Math.abs(body.y - proj.frame.y) < 2.2;
  if (pitY !== null && !insideMain && body.committedPit === 0) {
    if (!body.isPlayer && !body.wantPit) {
      const lateral = Math.max(-limit, Math.min(limit, proj.lateral));
      body.x = proj.frame.x + proj.frame.nx * lateral;
      body.z = proj.frame.z + proj.frame.nz * lateral;
      body.y = proj.frame.y;
      body.inPitLane = false;
      advanceProgress(body, track, prevS, proj.s, proj.frame.tx, proj.frame.tz, dt);
      return wallContact;
    }
    const held = containPitNetwork(track, body.x, body.z, body.y, body.radius);
    if (held) {
      body.x = held.x;
      body.z = held.z;
      body.y = Math.max(held.y, pitY);
    } else {
      body.y = pitY;
    }
    if (body.y < pitY) body.y = pitY;
    body.inPitLane = true;
    return wallContact;
  }
  body.inPitLane = body.committedPit !== 0;

  proj = projectNear(track, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  if (Math.hypot(body.x - proj.frame.x, body.z - proj.frame.z) > half + pitApproachWidthOf(track) + 6) {
    proj = projectNear(track, body.x, body.z, body.lastValidS, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
  }
  const side = body.airTime > 0 ? null : rampSidePush(track, body.x, body.z, body.radius);
  if (side) {
    body.x = side.x;
    body.z = side.z;
    proj = projectNear(track, body.x, body.z, body.s, body.y);
  }
  const ramp = rampAt(track, body.x, body.z, body.rampHold ? 0.55 : 0);
  const rampY = ramp ? rampSurfaceY(track, body.x, body.z, body.rampHold ? 0.55 : 0) : null;
  body.rampHold = ramp !== null;
  const local = frameAt(track, body.s);
  const progressWindow = !body.isPlayer ? 10 : 18;
  const progressDelta = loopDelta(proj.s, body.s, track.length);
  const roadY = Math.abs(progressDelta) > progressWindow
    ? local.y
    : !body.isPlayer
      ? frameAt(track, body.s + clamp(progressDelta, -6, 6)).y
      : proj.frame.y;
  const targetY = rampY ?? roadY;
  const grounded = !body.flying && body.airTime <= 0;
  const skillAir = body.airborneTimer > 0;
  const squashAir = squashLocked(body) || body.squashRecover > 0;
  if (squashAir) {
    applySquashHover(body, track);
  } else if (grounded && !skillAir) {
    const dy = targetY - body.y;
    const lambda = dy < 0 ? GROUND_FOLLOW_DOWN_LAMBDA : GROUND_FOLLOW_LAMBDA;
    const follow = 1 - Math.exp(-lambda * dt);
    body.y += dy * follow;
    if (body.y < targetY) body.y = targetY;
    if (body.y > targetY + 0.1) body.y += (targetY + 0.1 - body.y) * follow;
  } else if (grounded) {
    body.y = targetY;
  } else {
    const follow = 1 - Math.exp(-SUSPENSION_Y_LAMBDA * dt);
    body.y += (targetY - body.y) * follow;
  }
  const pitFloor = USE_BLACKHOLE_PIT_TUNNEL ? null : pitSurfaceY(track, body.x, body.z, body.s, body.y);
  if (pitFloor !== null && body.y < pitFloor) body.y = pitFloor;
  const roadPitch = Math.atan2(proj.frame.ty, Math.hypot(proj.frame.tx, proj.frame.tz) || 1);
  const pitchFollow = 1 - Math.exp(-SUSPENSION_PITCH_LAMBDA * dt);
  if (ramp) {
    if (track.def.id === "forest") {
      body.pitch += (roadPitch - body.pitch) * pitchFollow;
    } else {
      const along = (body.x - ramp.x) * ramp.tx + (body.z - ramp.z) * ramp.tz + ramp.length * 0.5;
      const slope = along < ramp.length * 0.58 ? ramp.height / (ramp.length * 0.58) : -ramp.height / (ramp.length * 0.42);
      const rampPitch = Math.atan(slope);
      body.pitch += (rampPitch - body.pitch) * pitchFollow;
    }
    const facing = Math.sin(body.yaw) * ramp.tx + Math.cos(body.yaw) * ramp.tz;
    if (!body.rampLatch && facing > 0.35 && body.stairBoostCooldown <= 0 && body.tornadoPullTimer <= 0 && body.tornadoKnockTimer <= 0) beginFlight(body, track);
    body.rampLatch = true;
  } else {
    body.rampLatch = false;
    body.pitch += (roadPitch - body.pitch) * pitchFollow;
  }
  const maxPitch = grounded ? Math.PI * 0.42 : (MAX_TRACK_SLOPE_DEG * Math.PI) / 180 + 0.06;
  body.pitch = clamp(body.pitch, -maxPitch, maxPitch);
  const forward = Math.sin(body.yaw) * proj.frame.tx + Math.cos(body.yaw) * proj.frame.tz;
  if (Math.abs(proj.lateral) < track.def.roadHalfWidth - 0.8 && forward > 0.25 && Math.abs(body.y - roadY) < 1.4) {
    body.lastValidS = proj.s;
  }
  if (body.flying) {
    advanceProgress(body, track, prevS, body.flightStartS, proj.frame.tx, proj.frame.tz, dt);
    return null;
  }
  if (body.airTime > 0 && forward > 0) {
    const airS = projectForwardS(track, body.x, body.z, prevS);
    const airFrame = frameAt(track, airS);
    advanceProgress(body, track, prevS, airS, airFrame.tx, airFrame.tz, dt);
    return wallContact;
  }
  advanceProgress(body, track, prevS, proj.s, proj.frame.tx, proj.frame.tz, dt);
  return wallContact;
}

function beginFlight(body: KartBody, track: TrackRuntime): void {
  if (track.def.id === "forest") {
    body.stairBoostTimer = BLUE_RAMP_FLIGHT_SEC;
    body.stairBoostCooldown = STAIR_BOOST_COOLDOWN_SEC + BLUE_RAMP_FLIGHT_SEC;
    body.speedNotes.push({ kind: "fast", percent: 35, note: "+35%↑" });
    body.rampLatch = true;
    return;
  }
  const startS = projectForwardS(track, body.x, body.z, body.s);
  const cruise = Math.max(body.speed, kartBaseSpeedMps(body, track) * cruiseTireMultiplier(body));
  const flightSpeed = Math.max(DRIVE_SPEED, cruise * BLUE_RAMP_BOOST_MULT);
  const want = flightSpeed * BLUE_RAMP_FLIGHT_SEC;
  const runway = straightRunway(track, startS, want);
  body.flying = true;
  body.jumped = true;
  body.flightTime = 0;
  body.flightStartS = startS;
  body.flightDist = Math.max(16, Math.min(want, runway - 6));
  body.flightDuration = clamp(body.flightDist / flightSpeed, 0.8, BLUE_RAMP_FLIGHT_SEC);
  body.wallReboundVx = 0;
  body.wallReboundVz = 0;
  body.wallKnockTimer = 0;
  body.stairBoostTimer = BLUE_RAMP_FLIGHT_SEC;
  body.stairBoostCooldown = STAIR_BOOST_COOLDOWN_SEC + BLUE_RAMP_FLIGHT_SEC;
  body.speedNotes.push({ kind: "fast", percent: 35, note: "+35%↑" });
  body.rampLatch = true;
}

function tickFlight(body: KartBody, track: TrackRuntime, dt: number): void {
  const duration = body.flightDuration > 0 ? body.flightDuration : BLUE_RAMP_FLIGHT_SEC;
  const prevS = body.s;
  const prevFrame = frameAt(track, prevS);
  const lateral = (body.x - prevFrame.x) * prevFrame.nx + (body.z - prevFrame.z) * prevFrame.nz;
  const traveled = Math.max(0, loopDelta(prevS, body.flightStartS, track.length));
  const moved = Math.max(0, (body.x - body.preStepX) * prevFrame.tx + (body.z - body.preStepZ) * prevFrame.tz);
  const step = Math.max(0, Math.max(0, body.speed) * dt - (body.flightTime === 0 ? moved : 0));
  // Finish the arc before running past the safe runway, without ever pulling back.
  const left = Math.max(0, body.flightDist - traveled);
  const timeLeft = Math.max(0, duration - body.flightTime);
  const rate = body.speed > 0 && left < body.speed * timeLeft ? (body.speed * timeLeft) / Math.max(left, 1e-3) : 1;
  body.flightTime += dt * Math.min(rate, 3);
  const u = clamp(body.flightTime / duration, 0, 1);
  const frame = frameAt(track, prevS + step);
  const keepLat = lateral * Math.exp(-6 * dt);
  body.x = frame.x + frame.nx * keepLat;
  body.z = frame.z + frame.nz * keepLat;
  const peak = BLUE_RAMP_PEAK_HEIGHT * Math.min(1, duration / BLUE_RAMP_FLIGHT_SEC + 0.25);
  body.y = frame.y + Math.sin(Math.PI * u) * peak;
  body.yaw = Math.atan2(frame.tx, frame.tz);
  body.pitch = Math.sin(Math.PI * u) * 0.12;
  advanceProgress(body, track, prevS, frame.s, frame.tx, frame.tz, dt);
  body.lastValidS = body.s;
  body.inPitLane = false;
  body.wrongWay = false;
  body.wrongWayTime = 0;
  if (u >= 1) {
    body.flying = false;
    body.flightTime = 0;
    body.flightDuration = 0;
    body.stairBoostTimer = 0;
    body.y = frame.y;
    body.pitch = Math.atan2(frame.ty, 1);
  }
}

function nearestWallDistance(track: TrackRuntime, x: number, z: number, y: number): number {
  let best = 40;
  for (const seg of track.solidWalls.segments) {
    const roadY = seg.source === "main" ? seg.yMin + 1.15 : seg.yMin;
    if (y < roadY - 1.35 || y > roadY + 3.35) continue;
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len2 = dx * dx + dz * dz || 1;
    let u = ((x - seg.x1) * dx + (z - seg.z1) * dz) / len2;
    u = Math.max(0, Math.min(1, u));
    const dist = Math.hypot(x - (seg.x1 + dx * u), z - (seg.z1 + dz * u));
    if (dist < best) best = dist;
  }
  return best;
}

function findSafeRespawn(track: TrackRuntime, lastValidS: number, radius: number): ReturnType<typeof frameAt> {
  const wallNeed = KART_BODY_WIDTH * 1.1;
  const halfNeed = COURSE_MIN_CLEAR * 0.5;
  for (let dist = 10; dist <= 140; dist += 2) {
    const frame = frameAt(track, lastValidS + dist);
    if (nearestWallDistance(track, frame.x, frame.z, frame.y) < Math.max(radius, wallNeed)) continue;
    if (wallPenetration(track, frame.x, frame.z, frame.y, Math.max(radius, wallNeed), frame.s) > 0) continue;
    const leftX = frame.x + frame.nx * halfNeed;
    const leftZ = frame.z + frame.nz * halfNeed;
    const rightX = frame.x - frame.nx * halfNeed;
    const rightZ = frame.z - frame.nz * halfNeed;
    if (nearestWallDistance(track, leftX, leftZ, frame.y) < 0.55) continue;
    if (nearestWallDistance(track, rightX, rightZ, frame.y) < 0.55) continue;
    if (wallPenetration(track, leftX, leftZ, frame.y, 0.35, frame.s) > 0) continue;
    if (wallPenetration(track, rightX, rightZ, frame.y, 0.35, frame.s) > 0) continue;
    let leftClear = 20;
    let rightClear = 20;
    for (const seg of track.solidWalls.segments) {
      const roadY = seg.source === "main" ? seg.yMin + 1.15 : seg.yMin;
      if (frame.y < roadY - 1.35 || frame.y > roadY + 3.35) continue;
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const len2 = dx * dx + dz * dz || 1;
      let u = ((frame.x - seg.x1) * dx + (frame.z - seg.z1) * dz) / len2;
      u = Math.max(0, Math.min(1, u));
      const cx = seg.x1 + dx * u;
      const cz = seg.z1 + dz * u;
      const dist = Math.hypot(frame.x - cx, frame.z - cz);
      if (dist > 16) continue;
      const lat = (cx - frame.x) * frame.nx + (cz - frame.z) * frame.nz;
      if (lat >= 0) leftClear = Math.min(leftClear, dist);
      else rightClear = Math.min(rightClear, dist);
    }
    if (leftClear + rightClear < COURSE_MIN_CLEAR) continue;
    return frame;
  }
  return frameAt(track, lastValidS + 16);
}

export function tickUnstuck(body: KartBody, track: TrackRuntime, dt: number, enabled: boolean): boolean {
  if (body.unstuckImmune > 0) body.unstuckImmune = Math.max(0, body.unstuckImmune - dt);
  if (!enabled || body.flying || body.startStunTimer > 0 || squashLocked(body) || body.tornadoPullTimer > 0 || body.tornadoKnockTimer > 0 || body.pitExpressing || body.pitStopping || body.finished || body.isBrakeGuarding || body.brakeHeld) {
    body.unstuckHold = 0;
    body.unstuckOverlap = 0;
    body.unstuckMarkT = body.s / track.length;
    body.unstuckMarkX = body.x;
    body.unstuckMarkZ = body.z;
    return false;
  }
  const moved = Math.hypot(body.x - body.unstuckMarkX, body.z - body.unstuckMarkZ);
  const progress = Math.abs(loopDelta(body.s, body.unstuckMarkT * track.length, track.length));
  const inside = insideDriveBounds(track, body.x, body.z, body.y, body.radius, body.s);
  const overlapped = !inside || wallPenetration(track, body.x, body.z, body.y, body.radius, body.s) > 0.18;
  const stalled = (moved < UNSTUCK_MOVE_EPS && body.speed < 3.2) || progress < 0.85;
  if (overlapped) body.unstuckOverlap += dt;
  else body.unstuckOverlap = 0;
  if (stalled) body.unstuckHold += dt;
  else {
    body.unstuckHold = 0;
    body.unstuckMarkT = body.s / track.length;
    body.unstuckMarkX = body.x;
    body.unstuckMarkZ = body.z;
  }
  if (body.unstuckHold < UNSTUCK_HOLD_SEC && body.unstuckOverlap < UNSTUCK_OVERLAP_SEC) return false;
  const frame = findSafeRespawn(track, body.lastValidS, body.radius);
  const inset = Math.min(1.4, track.def.roadHalfWidth * 0.18);
  body.x = frame.x + frame.nx * inset * 0.15;
  body.z = frame.z + frame.nz * inset * 0.15;
  body.y = frame.y;
  body.s = frame.s;
  body.lastValidS = frame.s;
  body.yaw = Math.atan2(frame.tx, frame.tz);
  body.pitch = Math.atan2(frame.ty, 1);
  body.iceVx = frame.tx;
  body.iceVz = frame.tz;
  body.iceSlideYaw = 0;
  body.inPitLane = false;
  body.wallReboundVx = 0;
  body.wallReboundVz = 0;
  body.preStepX = body.x;
  body.preStepZ = body.z;
  body.stairBoostTimer = 0;
  body.pitExpressSpeed = 0;
  const cruise = kartBaseSpeedMps(body, track) * cruiseTireMultiplier(body);
  const floor = UNSTUCK_RESCUE_KMH / HUD_KMH_PER_MPS;
  body.speed = Math.min(Math.max(body.speed, floor), Math.max(cruise, floor));
  body.unstuckImmune = UNSTUCK_IMMUNE_SEC;
  body.unstuckHold = 0;
  body.unstuckOverlap = 0;
  body.unstuckMarkT = body.s / track.length;
  body.unstuckMarkX = body.x;
  body.unstuckMarkZ = body.z;
  return true;
}
