import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {
  CHASE_CAM_DIST,
  CHASE_CAM_HEIGHT,
  CAM_GROUND_CLEARANCE,
  CAM_UPHILL_LIFT,
  CAM_FOLLOW_K,
  CAM_LOOK_K,
  CAM_LOOK_Y_K,
  BOOST_FOV_LAMBDA,
  CAM_BASE_FOV,
  DRIFT,
  DRIFT_CHARGE,
  TECH_BADGE_SEC,
  ITEM_ROULETTE_SEC,
  ITEM_LOCKON_SEC,
  ITEM_HITSTOP_SEC,
  ITEM_HIT_SHAKE_SEC,
  ITEM_HIT_SPIN_SEC,
  HIT_SPIN_TURNS,
  HIT_SPIN_EASE_START,
  ITEM_HIT_HOP_M,
  ROSE_VIGNETTE_SEC,
  ROSE_SPLASH_SEC,
  CLOVER_AWAKEN_SEC,
  SHIELD_BADGE_SEC,
  SHIELD_MAX_CHARGES,
  HOMING_A_MIN_M,
  HOMING_A_MAX_M,
  HOMING_A_APPROACH_SEC,
  HOMING_A_WARN_SEC,
  HOMING_A_HIT_RADIUS_M,
  BULL_A_WARN_SEC,
  REAR_WARN_SEC,
  REAR_WARN_START_GRACE_SEC,
  INTRO_CAM_SEC,
  CEREMONY_SEC,
  VISUAL_ROLL_DRIFT_DEG,
  VISUAL_ROLL_STEER_DEG,
  WILLY_PITCH_DEG,
  SUSPENSION_PITCH_LAMBDA,
  SUSPENSION_ROLL_LAMBDA,
  SUSPENSION_Y_LAMBDA,
  CAM_Y_FOLLOW_K,
  SPEED_LINES_IMPACT_SEC,
  REAR_CAM_DIST,
  REAR_CAM_HEIGHT,
  REAR_LOOK_AHEAD,
  AI_SLOT_SPEED_MULTS,
  parseAiDifficulty,
  ANIMAL_ITEM_CAST_DURATION_SEC,
  CAMERA,
  tireWearPer15s,
  ELEPHANT_MAX_TARGETS,
  ELEPHANT_SLOW_MULT,
  ELEPHANT_SLOW_SEC,
  EAGLE_BOOST_MULT,
  EAGLE_BOOST_SEC,
  FALLBACK_TIRE_HEAL,
  FROG_SHIELD_SEC,
  HUD_KMH_PER_MPS,
  MONKEY_SPIN_SEC,
  MONKEY_TIRE_HEAL,
  MAX_PIT_STOPS_PER_LAP,
  MONKEY_TIRE_LOSS,
  DRIVE_SPEED,
  GUARD_ULT_CHARGE,
  WOLF_STUN_SEC,
  ITEMS,
  JUMP,
  PICKUP,
  CLOVER_HYPER_SEC,
  CLOVER_TIRE_PATCH,
  CLOVER_SHIELD_SEC,
  CLOVER_OVERCLOCK_CUT_SEC,
  CLOVER_ULT_PACK,
  CLOVER_ULT_FALLBACK_SEC,
  CLOVER_ULT_FALLBACK_MUL,
  CLOVER_MAGNET_SEC,
  CLOVER_ROSE_DROP_BACK_KM,
  CLOVER_ROSE_DROP_IMMUNE_SEC,
  CLOVER_DRIFT_OVERDRIVE_SEC,
  CLOVER_TIRE_COOL_SEC,
  CLOVER_SLIPSTREAM_SEC,
  CLOVER_SLIPSTREAM_CHASE,
  CLOVER_SLIPSTREAM_CATCH,
  CLOVER_SLIPSTREAM_LEAD,
  CLOVER_SLIPSTREAM_RANGE_M,
  getCloverReward,
  getCloverRewardThreshold,
  PIT,
  RACE,
  TIMESTEP,
  getCharacter,
  getTrack,
  isPitExpress,
  isPitLocked,
  isPitCutscene,
  PIT_EXIT_BUFF_DURATION,
  SKILL_VFX,
  ULTIMATE_CHARGE,
  ULTIMATE_GUARDIAN_SEC,
  ULT_AURA_FADE_SEC,
  ULTIMATE_VFX,
  BEAR_SLAB_DEPLOY_SEC,
  BEAR_SLAB_ACTIVE_SEC,
  BULL_CEREMONY_SEC,
  BULL_CRUSH_SHAKE_SEC,
  BULL_CAST_SHAKE_SEC,
  BULL_FINISH_SHAKE_SEC,
  BULL_FINISH_SLAM_AT,
  BULL_FINISH_SEC,
  BULL_FINISH_AIRBORNE_SEC,
  BULL_FINISH_RADIUS_M,
  BULL_AI_HUNT_MIN_M,
  BULL_AI_HUNT_MAX_M,
  TANUKI_AIRBORNE_SEC,
  TANUKI_EXPLODE_AT,
  TANUKI_EXPLODE_SHAKE_SEC,
  TANUKI_TORNADO_SPAN_KM,
  TANUKI_TWIN_SPLIT_SEC,
  TANUKI_ULT_SEC,
  HAMSTER_METEOR_GIANT_FLASH_SEC,
  HAMSTER_METEOR_GIANT_SHAKE_SEC,
  HAMSTER_METEOR_SKY_HOLD,
  BULL_A_HALF_M,
  BULL_A_BOOST_SEC,
  BULL_A_BOOST_MUL,
  TANUKI_A_BOOST_SEC,
  TANUKI_A_BOOST_MUL,
  TANUKI_A_DRIFT_CHARGE_BONUS,
  BEAR_A_TIRE_COOL_RATIO,
  kartMeters,
  getUltimate,
  UNIQUE_SKILL_AI_CHECK_MAX_SEC,
  UNIQUE_SKILL_AI_CHECK_MIN_SEC,
  UNIQUE_SKILL_START_DELAY_SEC,
  SKILL_CAST_WINDUP_SEC,
  SKILL_SIDE_FORWARD,
  SKILL_SIDE_OUTSET,
  SKILL_SIDE_Y,
  KART_BODY_WIDTH,
  getUniqueSkill,
  USE_BLACKHOLE_PIT_TUNNEL,
  CHECKPOINT_FRACTIONS,
  RACE_TOTAL_RACERS,
  RACE_ROSTER,
  LOCAL_KART_ID,
  raceFieldSize,
  slotPointColor,
  soloKartId,
  onlineAiId,
  START_PACK_SOFT_SEC,
  HAZARD_SLOW_FACTOR,
  HAZARD_SLOW_SEC,
  HAZARD_TIRE_DAMAGE,
  CAM_LOOK_FORWARD,
  CAM_LOOK_LIFT,
  ROAD_SURFACE_LIFT,
  START_BOOST_MULT,
  START_STUN_SEC,
  SHOW_START_PEDAL_GUIDE,
  TUNNEL_CLEARANCE,
  OCCLUDER_FADE_OPACITY,
  PC_IGPU_SHADOW_MAP,
  PC_SHADOW_MAP,
  DPR_HARD_CAP,
  DPR_ADAPTIVE_FLOOR,
  DPR_ADAPTIVE_FRAME_MS,
  DPR_ADAPTIVE_HOLD_SEC,
  MOBILE_DPR_FLOOR,
  NET_POSE_HZ,
  NET_EXTRAPOLATE_MAX_SEC,
  NET_INTERP_DELAY_SEC,
  SPEED_BADGE_REPEAT_COOLDOWN_SEC,
  type CharacterId,
  type GameState,
  type TrackId,
} from "../config/constants";
import { createControls } from "../ui/controls";
import { createOverheadLayer, type OverheadLayer } from "../ui/overhead";
import { createHud, type MapPin } from "../ui/hud";
import { createItemPick } from "../ui/itemPick";
import { createLobby } from "../ui/lobby";
import { createPitUi } from "../ui/pitUi";
import { createResults, type RaceReport, type ResultRow } from "../ui/results";
import { createAudio, type RaceAudio } from "./audio";
import {
  acquireKartVisual,
  applyPortrait,
  disposeKartVisual,
  loadCharacterImage,
  preloadCharacterGltfs,
  prewarmKartVisualPool,
  releaseKartVisual,
  restoreKartVisual,
  updateKartVisual,
  bullCeremonyRaise,
  type KartFeel,
  type KartVisual,
} from "./characters";
import { ANIMAL_ITEMS, createAnimalCastView, type AnimalCastView, type AnimalItemId } from "./animalItems";
import { pickAiCloverReward, rollCloverOffer } from "./cloverRewards";
import { createRewardVfx, type RewardVfx } from "../vfx/rewardVfx";
import { createImpacts, createSkids, createSpeedLines, type ImpactField, type SkidField, type SpeedLines } from "./fx";
import { createDrivingVfx, type DrivingVfx, type DrivingVfxKart } from "../vfx/drivingVfx";
import { applyVfxNoise, getSparkTexture, updateVfxNoiseTime } from "../utils/vfxNoise";
import {
  applyHdriToScene,
  clearHdriFromScene,
  disposeHdriHandle,
  hdriPresetFor,
  loadHdriHandle,
  rebuildHdriEnv,
  type HdriHandle,
} from "../utils/hdriLoader";
import { compressSceneTextures, rebuildFallbackEnv, restoreObjectGpu } from "./gpuMemory";
import { createItemVfx, type ItemVfx } from "../vfx/itemVfx";
import { blobShadowTexture } from "../visuals/trackTextures";
import {
  createGhostKart,
  ghostTimeNear,
  GHOST_DELTA_SEC,
  GHOST_SECTORS_PER_LAP,
  GhostRecorder,
  loadGhost,
  loadGhostPref,
  sampleGhost,
  saveGhost,
  saveGhostPref,
  type GhostKartView,
  type GhostRecord,
} from "../race/ghostReplay";
import { createPitAnimalShow, type PitAnimalShow } from "./pitCrewAnimals";
import { createPitSwapShow, type PitSwapShow } from "./pitSwapShow";
import { lerpAngle, wrapAngle } from "./math";
import { connectRaceNet, type NetPeerInfo, type NetPose, type NetRewardDrop, type NetRosterSlot, type NetSkillCast, type NetUltMeteor, type NetUltTanuki, type NetUltimateCast, type RaceNet } from "./net";
import { readStoredNickname, resolveNickname } from "./nickname";
import { createSkillVfx, type SkillAcornView, type SkillVfx } from "./skillVfx";
import { CameraShake } from "./cameraShake";
import { clampSlabCenterD, kartOnBearSlab, slabIsActive, slabIsLive, slabSpeedTarget, spawnBearSlab, type BearSlab } from "./bearSlab";
import { createBearSlabVfx, type BearSlabCaster, type BearSlabVfx } from "../vfx/bearSlabVfx";
import { inferFinalTarget, isFinalMeteor, kartHitByMeteor, trackFinalMeteor, kartInFinalBlast, meteorHitRadius, pickGiantMeteorTarget, pickSmallMeteorTarget, rivalInMeteorRange, spawnMeteor, startBarrage, type HamsterBarrage, type HamsterMeteor, type MeteorImpactEvent } from "./hamsterMeteor";
import { createHamsterMeteorVfx, type HamsterConfuseView, type HamsterMeteorVfx } from "../vfx/hamsterMeteorVfx";
import { createBullHornVfx, type BullHornVfx } from "../vfx/bullHornVfx";
import { applyTanukiPull, kartInExplode, kartInTornado, spawnTanukiTornado, tornadoExplodeEvent, tornadoHitCircles, tornadoLive, tornadoSplitSamples, tornadoWorld, trackTornadoAnchor, type TanukiTornado, type TornadoExplodeEvent, type TornadoHitCircle, type TornadoSplitSample } from "./tanukiTornado";
import { createTanukiTornadoVfx, type TanukiPullView, type TanukiStealFx, type TanukiTornadoVfx } from "../vfx/tanukiTornadoVfx";
import { buildPickups, getCloverPickupBonusRadius, type PickupField } from "./pickups";
import { createTutorialGuides, type TutorialGuideSystem } from "./tutorialGuides";
import { createTutorialController, type TutorialLessonController } from "./tutorialController";
import { createTutorialOverlay, type TutorialOverlay } from "../ui/tutorialOverlay";
import { createTutorialCharSelect, type TutorialCharSelect } from "../ui/tutorialCharSelect";
import { createTutorialPrompt, shouldShowTutorialPrompt, type TutorialPrompt } from "../ui/tutorialPrompt";
import { setTutorialSfxHandler } from "../ui/tutorialSfx";
import { createTutorialProps, dummyHomePose, placeDummyOnTrack, type TutorialPropSystem } from "./tutorialProps";
import { createRollingHazards, createTutorialHazardDrill, type RollingHazardField, type TutorialHazardDrill } from "./rollingHazards";
import { createCodexModal, type CodexModal } from "../ui/codexModal";
import { buildPitCrews, disposePitCrews, updatePitCrews, type CrewService, type PitCrew } from "./pit";
import {
  beginPitExpress,
  detectPitGate,
  kartCrossedGate,
  mergePitExit,
  pitUsedThisLap,
  returnKartToMain,
  snapToBay,
  stepPitExpress,
} from "./pitExpress";
import { createPitCutscene, insidePitBranch, pitApproachHit, pitSideAt, pitSurfaceY, pitTunnelTrigger, resetPitSpeedDecay, resetUniqueSkillOnBaton, setIcePitGuideActive, setPitPortalSpent, type PitCutsceneController } from "./pitHub";
import { createPitBlackholeScene, type PitBlackholeScene } from "./pitBlackholeScene";
import { aiDifficultyPreset, getAiDifficulty, readStoredAiDifficulty, setAiDifficulty } from "./aiDifficulty";
import {
  hudIntervalMs,
  setMaxAnisotropy,
  isIntegratedGpu,
  isLowPowerGpu,
  isMobileGpu,
  mobileCameraFar,
  mobilePixelCap,
  paceDue,
  readHeatSave,
  renderIntervalMs,
  simIntervalMs,
  writeHeatSave,
  type FramePace,
} from "./thermal";
import {
  aiDriveInput,
  applyFreeze,
  applyHamsterAcornHit,
  applySkillShove,
  applySkillSlow,
  applyUltMeteorHit,
  applyMeteorAirborne,
  meteorAirborneLift,
  meteorAirborneProgress,
  applyBullFinishWallKnock,
  applySquashStun,
  squashHoverLift,
  bullAirborneLift,
  bullAirborneProgress,
  bullFinishActive,
  startBullFinish,
  applyTornadoAirborne,
  applyTornadoKnockback,
  releaseTornadoPull,
  applyStormStun,
  clearStormDebuffs,
  tickMeteorDebuffs,
  tickStormDebuffs,
  applySlow,
  addUltimateCharge,
  beginUltimate,
  tickUltimateTimers,
  ultimateActive,
  ultimateInvuln,
  bullCrushImmune,
  squashLocked,
  clearSquashState,
  clearStepFlags,
  createKartBody,
  grantBoost,
  grantCloverAwaken,
  grantPitExitBuff,
  consumeGoldShield,
  clearCloverRewardState,
  driftChargeNeed,
  healTirePercent,
  pitExitBuffActive,
  brakeGuarding,
  shieldActive,
  breakShield,
  judgeStartPedal,
  placeKart,
  startGridLateral,
  startGridTravel,
  tickUnstuck,
  replaceTires,
  refreshTireWear,
  cruiseFloorKmh,
  tickPeriodicTireWear,
  grantCloverGrace,
  clearCloverGrace,
  roseSlowTimeOf,
  roseSlowFactorOf,
  clearKartCharge,
  scaleTire,
  shiftTire,
  resetRaceState,
  resolveKartCollisions,
  resolveKartWalls,
  speedFactors,
  stepKart,
  switchCharacter,
  syncBodyStats,
  tireView,
  type KartBody,
} from "./physics";
import { buildTrackView, getTrackAtmosphere, type TrackView } from "./tracks/trackBuilder";
import { rampSurfaceY } from "./ramps";
import { boundaryAt, createTrackRuntime, frameAt, inTunnel, loopDelta, pitApproach, projectNear, type PitId, type TrackRuntime } from "./tracks/trackData";
import { iceLoopFrameAt, inIceLoopRail, syncKartToIceLoop } from "./tracks/iceLoop";
import { surfaceAt } from "./tracks/trackLayouts";
import { createAutopilot, snapshotKart, type AutopilotController } from "./autopilot";
import { attachPerfOverlay, type PerfOverlayHandle } from "../debug/perfOverlay";
import type { PitHubDecor } from "./pitHubDecor";

const DOVE_ARC_POINTS = 8;
const DOVE_BODY_GEO = new THREE.SphereGeometry(0.115, 10, 8);
const DOVE_COLLAR_GEO = new THREE.TorusGeometry(0.062, 0.018, 6, 12);
const DOVE_HEAD_GEO = new THREE.SphereGeometry(0.064, 10, 8);
const DOVE_CREST_GEO = new THREE.ConeGeometry(0.018, 0.095, 5);
const DOVE_EYE_GEO = new THREE.SphereGeometry(0.011, 6, 5);
const DOVE_BEAK_GEO = new THREE.ConeGeometry(0.019, 0.062, 5);
const DOVE_TAIL_GEO = new THREE.ConeGeometry(0.045, 0.14, 5);
const DOVE_WING_GEO = new THREE.SphereGeometry(0.09, 8, 6);
const DOVE_PRIMARY_GEO = new THREE.ConeGeometry(0.058, 0.22, 5);
const DOVE_AURA_GEO = new THREE.SphereGeometry(0.28, 12, 10);
const PIT_SHIELD_GEO = new THREE.SphereGeometry(1.35, 16, 12);
const PIT_RING_A_GEO = new THREE.TorusGeometry(1.28, 0.024, 6, 26);
const PIT_RING_B_GEO = new THREE.TorusGeometry(1.2, 0.02, 6, 26);
for (const geo of [DOVE_BODY_GEO, DOVE_COLLAR_GEO, DOVE_HEAD_GEO, DOVE_CREST_GEO, DOVE_EYE_GEO, DOVE_BEAK_GEO, DOVE_TAIL_GEO, DOVE_WING_GEO, DOVE_PRIMARY_GEO, DOVE_AURA_GEO, PIT_SHIELD_GEO, PIT_RING_A_GEO, PIT_RING_B_GEO]) {
  geo.userData.sharedGpu = true;
}
const _doveLeft = new THREE.Vector3();
const _doveRight = new THREE.Vector3();
const _doveStart = new THREE.Vector3();
const _doveMid = new THREE.Vector3();
const _doveLerpA = new THREE.Vector3();
const _doveLerpB = new THREE.Vector3();
const _fadeTarget = new THREE.Vector3();
const _fadeDir = new THREE.Vector3();
const _skillLook = new THREE.Vector3();
const _stormHemi = new THREE.Color(0x1a2740);
const _stormGround = new THREE.Color(0x0c121c);
const _stormAmbient = new THREE.Color(0x1a2436);
const _stormBg = new THREE.Color(0x152033);
const _stormFog = new THREE.Color(0x121a2c);
const _stormZenith = new THREE.Color(0x0b1424);
const _stormHorizon = new THREE.Color(0x1a2438);
const _stormCloudLit = new THREE.Color(0x243044);
const _stormCloudShade = new THREE.Color(0x101826);
const _fadeRay = new THREE.Raycaster();
const _pitHubBg = new THREE.Color(0x1b2433);
const _themeColor = new THREE.Color();
const _fadeHits: THREE.Intersection[] = [];
const _fadeBlocked = new Set<THREE.Object3D>();
const EMPTY_SHOTS: SkillAcornView[] = [];
const _skillPose = { id: "", characterId: "bear" as CharacterId, x: 0, y: 0, z: 0, yaw: 0 };

interface PitBuffFx {
  root: THREE.Group;
  shield: THREE.Mesh;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  sparks: THREE.Points;
  doveL: THREE.Group;
  doveR: THREE.Group;
  wingL: THREE.Mesh[];
  wingR: THREE.Mesh[];
  arcsL: THREE.Line[];
  arcsR: THREE.Line[];
  auraL: THREE.Mesh;
  auraR: THREE.Mesh;
  trail: THREE.Points;
}

function makeDoveLightningArc(hex: string, boost: number): THREE.Line {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DOVE_ARC_POINTS * 3), 3));
  const line = new THREE.Line(
    geo,
    new THREE.LineBasicMaterial({
      color: new THREE.Color(hex).multiplyScalar(boost),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  line.frustumCulled = false;
  line.castShadow = false;
  line.receiveShadow = false;
  return line;
}

function makeDove(): { root: THREE.Group; wings: THREE.Mesh[]; arcs: THREE.Line[]; aura: THREE.Mesh } {
  const root = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({
    color: 0xf7b928,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
    roughness: 0.28,
    metalness: 0.32,
  });
  const featherTip = new THREE.MeshStandardMaterial({
    color: 0xd98218,
    emissive: 0xb45309,
    emissiveIntensity: 0.45,
    roughness: 0.34,
    metalness: 0.2,
  });
  const emeraldCollar = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x10b981,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.45,
  });
  // Sculpted golden body & puffed breast (Image 4 reference)
  const body = new THREE.Mesh(DOVE_BODY_GEO, gold);
  body.scale.set(1.12, 0.9, 1.38);
  root.add(body);
  // Iridescent emerald-teal neck collar sheen (Image 4)
  const collar = new THREE.Mesh(DOVE_COLLAR_GEO, emeraldCollar);
  collar.rotation.x = Math.PI / 2.3;
  collar.position.set(0, 0.035, 0.088);
  root.add(collar);
  // Head + swept-back 3-feather Golden Crest + dark eyes
  const head = new THREE.Mesh(DOVE_HEAD_GEO, gold);
  head.position.set(0, 0.078, 0.105);
  root.add(head);
  for (let c = -1; c <= 1; c += 1) {
    const crest = new THREE.Mesh(DOVE_CREST_GEO, gold);
    crest.position.set(c * 0.016, 0.135 + (c === 0 ? 0.012 : 0), 0.078);
    crest.rotation.x = -0.78;
    crest.rotation.z = -c * 0.22;
    root.add(crest);
  }
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1f140e });
  for (const sgn of [-1, 1]) {
    const eye = new THREE.Mesh(DOVE_EYE_GEO, eyeMat);
    eye.position.set(sgn * 0.044, 0.086, 0.142);
    root.add(eye);
  }
  const beak = new THREE.Mesh(
    DOVE_BEAK_GEO,
    new THREE.MeshStandardMaterial({ color: 0x475569, emissive: 0x1e293b, emissiveIntensity: 0.2, roughness: 0.35 }),
  );
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.066, 0.172);
  root.add(beak);
  // Fanned golden tail feathers
  for (let t = -1; t <= 1; t += 1) {
    const tail = new THREE.Mesh(DOVE_TAIL_GEO, featherTip);
    tail.rotation.x = -Math.PI / 2;
    tail.rotation.y = t * 0.22;
    tail.position.set(t * 0.032, 0.02, -0.155);
    root.add(tail);
  }
  // Layered primary & secondary golden wings
  const wings: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.065, 0.035, 0.01);
    const wing = new THREE.Mesh(DOVE_WING_GEO, gold);
    wing.scale.set(1.85, 0.18, 0.78);
    wing.position.set(side * 0.13, 0, -0.01);
    const primaries = new THREE.Mesh(DOVE_PRIMARY_GEO, featherTip);
    primaries.rotation.z = -side * (Math.PI / 2);
    primaries.scale.set(1, 1, 0.45);
    primaries.position.set(side * 0.28, 0, -0.02);
    pivot.add(wing, primaries);
    root.add(pivot);
    wings.push(wing);
    wing.userData.pivot = pivot;
  }
  // Soft purple plasma aura surrounding the golden dove (Image 4)
  const aura = new THREE.Mesh(
    DOVE_AURA_GEO,
    applyVfxNoise(new THREE.MeshBasicMaterial({
      color: new THREE.Color("#c084fc").multiplyScalar(1.9),
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }), "swirl"),
  );
  aura.scale.set(1.35, 0.95, 1.15);
  root.add(aura);
  // 3 Vivid HDR Purple/Violet-White Electric Lightning Arcs crackling around each dove
  const arcs = [
    makeDoveLightningArc("#f5d0fe", 3.4),
    makeDoveLightningArc("#d946ef", 3.0),
    makeDoveLightningArc("#a855f7", 2.8),
  ];
  arcs.forEach((arc) => root.add(arc));
  root.traverse((obj) => {
    obj.castShadow = false;
    obj.receiveShadow = false;
  });
  return { root, wings, arcs, aura };
}

function createPitBuffFx(): PitBuffFx {
  const root = new THREE.Group();
  // Low-opacity golden protective shield so shoulder doves & purple lightning remain crisp
  const shield = new THREE.Mesh(
    PIT_SHIELD_GEO,
    applyVfxNoise(new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending }), "swirl", { strength: 0.7 }),
  );
  shield.scale.set(1, 0.92, 1.15);
  const ringMat = applyVfxNoise(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe89e).multiplyScalar(1.8), transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending }), "vortex");
  const violetRingMat = applyVfxNoise(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xd946ef).multiplyScalar(2.2), transparent: true, opacity: 0.58, depthWrite: false, blending: THREE.AdditiveBlending }), "vortex");
  const ringA = new THREE.Mesh(PIT_RING_A_GEO, ringMat);
  const ringB = new THREE.Mesh(PIT_RING_B_GEO, violetRingMat);
  ringA.rotation.x = Math.PI / 2.4;
  ringB.rotation.z = Math.PI / 3;
  const sparkPos = new Float32Array(18 * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xf5d0fe, map: getSparkTexture(), size: 0.09, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
  const trailPos = new Float32Array(8 * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
  const trail = new THREE.Points(trailGeo, new THREE.PointsMaterial({ color: 0xe879f9, map: getSparkTexture(), size: 0.08, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  const left = makeDove();
  const right = makeDove();
  root.add(shield, ringA, ringB, sparks, trail, left.root, right.root);
  root.userData.kartAttachment = true;
  root.visible = false;
  return {
    root,
    shield,
    ringA,
    ringB,
    sparks,
    doveL: left.root,
    doveR: right.root,
    wingL: left.wings,
    wingR: right.wings,
    arcsL: left.arcs,
    arcsR: right.arcs,
    auraL: left.aura,
    auraR: right.aura,
    trail,
  };
}


function isRoadCenterWearNote(note: string | undefined): boolean {
  if (!note) return false;
  return note.includes("타이어 마모") || note.includes("최저속도");
}

function createIdleAutopilot(): AutopilotController {
  return {
    get enabled() {
      return false;
    },
    shouldOverride: () => false,
    driveInput: () => ({ left: false, right: false, brake: false }),
    observe: () => {},
    noteUnstuckImminent: () => {},
    noteUnstuck: () => {},
    resetMonitor: () => {},
    dispose: () => {},
  };
}

interface Racer {
  body: KartBody;
  visual: KartVisual;
  visY: number;
  visPitch: number;
  visRoll: number;
  visReady: boolean;
  willy: number;
  landDip: number;
  trickSpin: number;
  hitSpin: number;
  hitSpinSources?: number;
  hitImpact?: number;
  hitImpactSide?: number;
  lastRank: number;
  overtakeUntil: number;
  blob: THREE.Mesh;
  safePose?: { x: number; y: number; z: number; yaw: number; pitch: number; s: number };
  visualFxActive?: boolean;
}

function finite3(x: number, y: number, z: number): boolean {
  return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z);
}

function finitePose(pose: { x: number; y: number; z: number; yaw: number }): boolean {
  return finite3(pose.x, pose.y, pose.z) && Number.isFinite(pose.yaw);
}

function finiteOrZero(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

const HIT_SPIN_TOTAL_RAD = HIT_SPIN_TURNS * Math.PI * 2;
const HIT_SPIN_EASE_SPAN = 1 - HIT_SPIN_EASE_START;
const HIT_SPIN_RATE = HIT_SPIN_TOTAL_RAD / (ITEM_HIT_SPIN_SEC * (HIT_SPIN_EASE_START + HIT_SPIN_EASE_SPAN * 0.5));

const PORTRAIT_KART_CLEARANCE = 0.04;
const PORTRAIT_KART_MAX_SCREEN_Y = 0.66;
const PORTRAIT_KART_MIN_SCREEN_Y = 0.42;
const PORTRAIT_KART_REAR_M = 1.1;
const PORTRAIT_MAX_PITCH_RAD = THREE.MathUtils.degToRad(24);
const PORTRAIT_DASH_FALLBACK = 0.3;
const _portraitPoint = new THREE.Vector3();

const HIT_IMPACT_SEC = 0.28;
const HIT_MICRO_SHAKE_SEC = 0.16;

function hitSpinAngle(remain: number): number {
  if (remain <= 0) return 0;
  const u = Math.max(0, Math.min(1, 1 - remain / ITEM_HIT_SPIN_SEC));
  if (u <= HIT_SPIN_EASE_START) return HIT_SPIN_RATE * u * ITEM_HIT_SPIN_SEC;
  const e = (u - HIT_SPIN_EASE_START) / HIT_SPIN_EASE_SPAN;
  const eased = HIT_SPIN_EASE_START + HIT_SPIN_EASE_SPAN * (e - 0.5 * e * e);
  return HIT_SPIN_RATE * eased * ITEM_HIT_SPIN_SEC;
}

type GridSlot = { row: number; lane: number };

function staggeredSlots(count: number): GridSlot[] {
  const slots: GridSlot[] = [];
  for (let i = 0; i < count; i += 1) {
    slots.push({ row: Math.floor(i / 2), lane: i % 2 === 0 ? -1 : 1 });
  }
  return slots;
}

function gridPlan(humanCount: number, fieldSize: number): { ai: GridSlot[]; human: GridSlot[] } {
  const humans = Math.max(1, Math.min(fieldSize, humanCount));
  const aiCount = fieldSize - humans;
  const all = staggeredSlots(fieldSize);
  return { ai: all.slice(0, aiCount), human: all.slice(aiCount) };
}

function pickAiCharacters(playerChar: CharacterId, aiCount: number, uniqueOnly: boolean): CharacterId[] {
  if (uniqueOnly) return RACE_ROSTER.filter((id) => id !== playerChar).slice(0, aiCount);
  const counts: Record<CharacterId, number> = { bear: 0, hamster: 0, bull: 0, tanuki: 0 };
  counts[playerChar] = 1;
  const picked: CharacterId[] = [];
  for (let i = 0; i < aiCount; i += 1) {
    let best: CharacterId = RACE_ROSTER[0];
    let bestCount = Number.POSITIVE_INFINITY;
    for (const id of RACE_ROSTER) {
      if (counts[id] < bestCount) {
        best = id;
        bestCount = counts[id];
      }
    }
    counts[best] += 1;
    picked.push(best);
  }
  return picked;
}

function racerLabel(characterId: CharacterId, slotIndex: number, ai: boolean, duplicate: boolean): string {
  const stats = getCharacter(characterId);
  const tag = duplicate ? ` #${slotIndex + 1}` : "";
  return ai ? `${stats.name}${tag} (AI)` : `${stats.name}${tag}`;
}

function mergePeerInfo(prev: NetPeerInfo | undefined, next: NetPeerInfo): NetPeerInfo {
  const slotIndex = Number.isInteger(next.slotIndex) ? next.slotIndex : prev?.slotIndex;
  return {
    ...prev,
    ...next,
    slotIndex,
    nickname: resolveNickname(next.nickname ?? prev?.nickname, slotIndex ?? 0),
  };
}

class Game {
  private readonly stage: HTMLDivElement;
  private readonly scene = new THREE.Scene();
  private readonly combatFx = new THREE.Scene();
  private combatWarmPending = false;
  private trackWarmPending = false;
  private trackProgramsReady = false;
  private readonly fadeTargets: THREE.Mesh[] = [];
  private readonly fadeSources = new Map<THREE.Mesh, THREE.Material>();
  private readonly fadePool = new Map<THREE.Material, THREE.Material[]>();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer | null;
  private readonly bloom: UnrealBloomPass | null;
  private readonly rim: THREE.DirectionalLight;
  private fov: number = CAMERA.fov;
  private readonly clock = new THREE.Clock();
  private readonly sun: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly ambient: THREE.AmbientLight;
  private fallbackEnv: THREE.Texture | null = null;
  private hdriHandle: HdriHandle | null = null;
  private hdriLoadGen = 0;
  private hdriLoadingTrack: TrackId | null = null;
  private readonly hdriSunDir = new THREE.Vector3(16, 28, 8).normalize();
  private readonly audio: RaceAudio;
  private readonly lobby;
  private readonly hud;
  private readonly controls;
  private readonly pitUi;
  private readonly results;
  private readonly itemPick;
  private readonly racers: Racer[] = [];
  private readonly desired = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly left = new THREE.Vector3();
  private readonly resizeObserver: ResizeObserver;
  private runtime!: TrackRuntime;
  private view: TrackView | null = null;
  private pitHubInterior: THREE.Object3D | null = null;
  private pitLookActive = false;
  private currentBuiltTrackId: TrackId | null = null;
  private isStartingRace = false;
  private state: GameState = "MENU";
  private playerId: CharacterId = "bear";
  private trackId: TrackId = "village";
  private net: RaceNet | null = null;
  private roomCode: string | null = null;
  private roomHost = false;
  private roomHostId = "";
  private readonly remoteHumans = new Map<string, CharacterId>();
  private readonly lobbyPeers = new Map<string, NetPeerInfo>();
  private readonly departedIds = new Set<string>();
  private localReady = false;
  private pendingRoster: NetRosterSlot[] = [];
  private poseAcc = 0;
  private raceSyncAskedAt = 0;
  private netRaceStartedAt = 0;
  private rematchWaiting = false;
  private roomTrack: TrackId | null = null;
  private poseBadgeSeq = 0;
  private poseBadge: { percent: number; kind: "fast" | "slow"; seq: number } | null = null;
  private readonly remoteBadgeSeq = new Map<string, number>();
  private readonly netTargets = new Map<string, NetPose>();
  private readonly netMotion = new Map<string, { pose: NetPose; prevPose?: NetPose; prevAt?: number; vx: number; vy: number; vz: number; vyaw: number; receivedAt: number }>();
  private readonly aiAuxAt = new Map<string, number>();
  private adaptiveDpr = 0;
  private bumpToastAt = 0;
  private lastHudAt = 0;
  private lastHudKey = "";
  private fpsEma = 60;
  private lowFpsSec = 0;
  private heatSave = readHeatSave();
  private pageHidden = false;
  private contextLost = false;
  private readonly simPace: FramePace = { t: 0 };
  private readonly renderPace: FramePace = { t: 0 };
  private lastMapAt = 0;
  private readonly packBodies: KartBody[] = [];
  private readonly contactRacers: Racer[] = [];
  private readonly projectileViews: Array<{ id: string; kind: CharacterId; x: number; y: number; z: number; dx: number; dz: number; age: number; radius: number; approach?: number }> = [];
  private readonly casterLockViews: Array<{ id: string; x: number; y: number; z: number }> = [];
  private incomingWarnOn = false;
  private incomingWarnRatio = 1;
  private incomingWarnIcon = "❄";
  private incomingWarnHot = false;
  private localShieldOn = false;
  private readonly debuffViews: Array<{ id: string; kind: "ice" | "leaf"; x: number; y: number; z: number }> = [];
  private readonly guardViews: Array<{ id: string; x: number; y: number; z: number; yaw: number }> = [];
  private readonly ultViews: Array<{ id: string; characterId: CharacterId; x: number; y: number; z: number; yaw: number }> = [];
  private readonly threatViews: Array<{ x: number; z: number; ownerId?: string }> = [];
  private readonly telegraphViews: Array<{
    id: string;
    characterId: CharacterId;
    x: number;
    y: number;
    z: number;
    yaw: number;
    progress: number;
    hasTarget: boolean;
    tx: number;
    ty: number;
    tz: number;
  }> = [];
  private readonly overheadViews: Array<{
    id: string;
    x: number;
    y: number;
    z: number;
    headHeight: number;
    clovers: number;
    cloverGoal: number;
    player: boolean;
    tag: string;
    tagColor: string;
    showClover: boolean;
    tagKind: "default" | "friend" | "ai";
  }> = [];
  private readonly mantleViews: Array<{
    id: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    age: number;
    remain: number;
    ceremony: number;
  }> = [];
  private readonly squashViews: Array<{
    id: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    age: number;
    stun: number;
    recover: number;
  }> = [];
  private readonly rankField: Racer[] = [];
  private readonly liveRacers: Racer[] = [];
  private readonly aiRacers: Racer[] = [];
  private readonly racingBodies: KartBody[] = [];
  private readonly rankView: Array<{ place: number; name: string; accent: string; me: boolean }> = [];
  private readonly dupCounts = new Map<CharacterId, number>();
  private readonly dupFlags = new Map<CharacterId, boolean>();
  private readonly aiSenseBuf = {
    gifts: [] as { kind: "clover" | "rose"; x: number; z: number }[],
    threats: [] as Array<{ x: number; z: number; ownerId?: string }>,
    dt: 0,
  };
  private readonly onVisibility = (): void => this.syncPageVisibility();
  private readonly onPageHide = (): void => this.syncPageVisibility(true);
  private readonly onContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    this.renderer.setAnimationLoop(null);
  };
  private readonly onContextRestored = (): void => {
    this.restoreGpuAfterContext();
  };
  private acc = 0;
  private time = 0;
  private raceTime = 0;
  private countdown = 0;
  private goTimer = 0;
  private startPedalHoldSec = 0;
  private startJudged = false;
  private overhead: OverheadLayer | null = null;
  private snapCam = true;
  private portraitDashTop = 1 - PORTRAIT_DASH_FALLBACK;
  private portraitDashAt = -1;
  private pitChaseHold = 0;
  private wasRearView = false;
  private pitCutscene: PitCutsceneController = createPitCutscene();
  private readonly pitBuffFx = new Map<string, PitBuffFx>();
  private skillVfx!: SkillVfx;
  private readonly skillCd = new Map<string, number>();
  private readonly skillAiWait = new Map<string, number>();
  private skillBolts: {
    id: string;
    volleyId: string;
    kind: CharacterId;
    ownerId: string;
    targetId: string;
    x: number;
    y: number;
    z: number;
    dx: number;
    dz: number;
    speed: number;
    traveled: number;
    maxDist: number;
    age: number;
    radius: number;
    side: number;
    hit: Set<string>;
    s: number;
    d: number;
    homing: boolean;
    eta: number;
    approach: number;
  }[] = [];
  private skillLaunches: { ownerId: string; kind: CharacterId; targetId: string; wait: number; dx: number; dz: number; spread?: number; buff?: boolean }[] = [];
  private skillTelegraphs: {
    id: string;
    ownerId: string;
    characterId: CharacterId;
    targetId: string;
    age: number;
    duration: number;
  }[] = [];
  private skillBurstSeq = 0;
  private leafUntil = 0;
  private skillHitText = "";
  private skillHitUntil = 0;
  private skillHitSeq = 0;
  private hitVignetteAt = -1;
  private skillDebuffs: { id: string; kind: "ice" | "leaf"; until: number }[] = [];
  private ultChargeText = "";
  private ultChargeUntil = 0;
  private ultChargeSeq = 0;
  private ultGuardFlashSeq = 0;
  private tutorialDroneShotSeq = 0;
  private readonly ultHitCharge = new Map<string, number>();
  private ultAiReadyAt = 0;
  private ultShakeUntil = 0;
  private bearCamAge = -1;
  private bearIceFlash = 0;
  private hamsterGiantCamAge = -1;
  private hamsterMeteorFlash = 0;
  private readonly camShake = new CameraShake();
  private readonly bearCasterScratch: BearSlabCaster[] = [];
  private bearSlabs: BearSlab[] = [];
  private bearSlabVfx!: BearSlabVfx;
  private hamsterBarrages: HamsterBarrage[] = [];
  private hamsterMeteors: HamsterMeteor[] = [];
  private hamsterMeteorVfx!: HamsterMeteorVfx;
  private readonly confuseViews: HamsterConfuseView[] = [];
  private bullHornVfx!: BullHornVfx;
  private readonly bullMantleAge = new Map<string, number>();
  private readonly bullUltWas = new Map<string, boolean>();
  private bullCamAge = -1;
  private tanukiStorms: TanukiTornado[] = [];
  private tanukiSteals: TanukiStealFx[] = [];
  private readonly tanukiHitCircles: TornadoHitCircle[] = [];
  private readonly tanukiSplitSamples: TornadoSplitSample[] = [];
  private readonly tanukiExplodeEvents: TornadoExplodeEvent[] = [];
  private tanukiTornadoVfx!: TanukiTornadoVfx;
  private readonly tanukiPullScratch: TanukiPullView[] = [];
  private tanukiWindAcc = 0;
  private tanukiThunderAcc = 0;
  private ultAura = 0;
  private ultCastAge = 0;
  private ultAuraOwner = "";
  private skillSkyLeft = 0;
  private skillSkyAge = 0;
  private skillSkyHold: number = SKILL_VFX.skyHold;
  private lastAtmo: TrackView["atmosphere"] | null = null;
  private cachedSkyUniforms: Game["skyStormBackup"] | undefined;
  private skyStormBackup: {
    zenith: THREE.Color;
    horizon: THREE.Color;
    cloudLit: THREE.Color;
    cloudShade: THREE.Color;
  } | null = null;
  private skillSeq = 0;
  private netSelfId = "";
  private pitStops = 0;
  private startCharacter: CharacterId = "bear";
  private lapTimes: number[] = [];
  private lastLapMark = 0;
  private lastLaps = 0;
  private lastAnnouncedLap = 1;
  private lapBannerText = "";
  private lapBannerKind: "second" | "last" | "mid" | "" = "";
  private lapBannerUntil = 0;
  private lapBannerSeq = 0;
  private lapBadgePulseUntil = 0;
  private introLeft = 0;
  private ceremonyLeft = 0;
  private resultsShown = false;
  private finalLapUntil = 0;
  private finishText = "";
  private recordFlash = false;
  private readonly ghostRecorder = new GhostRecorder();
  private ghostRecord: GhostRecord | null = null;
  private ghostKart: GhostKartView | null = null;
  private ghostPref = loadGhostPref();
  private ghostOn = loadGhostPref();
  private ghostDelta = "";
  private ghostDeltaTone: "ahead" | "behind" | "" = "";
  private ghostDeltaUntil = 0;
  private lastGhostSector = 0;
  private startFlameUntil = 0;
  private driftCount = 0;
  private boostCount = 0;
  private wallHitCount = 0;
  private wallHitBannerUntil = 0;
  private kartHitCount = 0;
  private cloverGot = 0;
  private toast = "";
  private toastUntil = 0;
  private sawSteer = false;
  private pitHint = false;
  private service: { kind: "tire" | "character"; time: number; duration: number; done: boolean; pendingId: CharacterId | null; fromId: CharacterId | null; swapped: boolean } | null = null;
  private launchDelay = 0;
  private crews: PitCrew[] = [];
  private crewService: CrewService | null = null;
  private activePit: PitId = 1;
  private tireSwapUsed: Record<CharacterId, boolean> = { bear: false, hamster: false, bull: false, tanuki: false };
  private hitStopLeft = 0;
  private highFiveShown = false;
  private animalCast: { id: AnimalItemId; time: number; applied: boolean; targetId: string | null } | null = null;
  private queuedAnimal: AnimalItemId | null = null;
  private castLabel = "";
  private animalView: AnimalCastView;
  private pitAnimals: PitAnimalShow;
  private pitSwap: PitSwapShow;
  private pickups: PickupField | null = null;
  private hazards: RollingHazardField | null = null;
  private tutorialGuides: TutorialGuideSystem | null = null;
  private tutorialOverlay: TutorialOverlay | null = null;
  private tutorialCharSelect: TutorialCharSelect | null = null;
  private tutorialPrompt: TutorialPrompt | null = null;
  private tutorialLesson: TutorialLessonController | null = null;
  private tutorialHold = false;
  private tutorialItemChosen = false;
  private tutorialProps: TutorialPropSystem | null = null;
  private tutorialCodex: CodexModal | null = null;
  private tutorialDummyHit = false;
  private tutorialHazardHit = false;
  private tutorialShieldBlock = false;
  private tutorialPlayerSkillHit = false;
  private dummyBehind = false;
  private dummyHomeS = 0;
  private dummyHomeLat = 0;
  private tutorialHazards: TutorialHazardDrill | null = null;
  private tutorialLapOpen = false;
  private tutorialCloverOpen = false;
  private tutorialRewardShown = false;
  private raceTrackId: TrackId = "village";
  private clovers = 0;
  private blackhole: PitBlackholeScene | null = null;
  private blackholeHome: THREE.Object3D | null = null;
  private readonly blobMap = blobShadowTexture();
  private readonly blobGeo = new THREE.PlaneGeometry(2.4, 2.4);
  private readonly blobMat = new THREE.MeshBasicMaterial({ map: this.blobMap, transparent: true, opacity: 0.72, depthWrite: false });
  private skids: SkidField;
  private impacts: ImpactField;
  private speedLines: SpeedLines;
  private drivingVfx: DrivingVfx;
  private readonly drivingFxKart: DrivingVfxKart = {
    id: "", x: 0, y: 0, z: 0, yaw: 0, speed: 0, drifting: false, boosting: false, chargeTier: 0, local: false,
  };
  private itemVfx: ItemVfx;
  private readonly itemFxKart = { id: "", x: 0, y: 0, z: 0, yaw: 0, clovers: 0, shield: false, emblem: "" };
  private rewardVfx: RewardVfx;
  private rouletteUntil = 0;
  private rouletteLockUntil = 0;
  private rouletteIcon = "";
  private nextRouletteTick = 0;
  private rouletteLockSounded = false;
  private lastCountBeep = 0;
  private goSounded = false;
  private rearWarnSounded = false;
  private rearWarnUntil = 0;
  private rearWarnIcon = "!";
  private roseVignetteUntil = 0;
  private splashUntil = 0;
  private awakenUntil = 0;
  private itemHitStop = 0;
  private hitSpinDt = 0;
  private itemShake = 0;
  private hitMicroShake = 0;
  private heldItem = "";
  private heldItemUntil = 0;
  private techText = "";
  private techTone: "cyan" | "gold" | "magenta" | "lime" = "cyan";
  private techUntil = 0;
  private prevBoostFx = false;
  private cameraYaw = 0;
  private cameraPitch = 0;
  private cameraRoll = 0;
  private logicalHeadingYaw = 0;
  private readonly poseEuler = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly poseQuat = new THREE.Quaternion();
  private readonly loopCamUp = new THREE.Vector3(0, 1, 0);
  private readonly loopKartQuat = new THREE.Quaternion();
  private readonly loopBasis = new THREE.Matrix4();
  private readonly loopForward = new THREE.Vector3();
  private readonly loopUp = new THREE.Vector3();
  private readonly loopRight = new THREE.Vector3();
  private readonly loopRollQ = new THREE.Quaternion();
  private readonly loopTumbleE = new THREE.Euler();
  private readonly loopTumbleQ = new THREE.Quaternion();
  private readonly worldUp = new THREE.Vector3(0, 1, 0);
  private readonly atmoBg = new THREE.Color();
  private shadowTick = 0;
  private impactContact = false;
  private cameraY = 0;
  private lookY = 0;
  private decayBanner = "";
  private decayBannerUntil = 0;
  private speedDeltaHold = "";
  private speedDeltaHoldKind: "fast" | "slow" | "" = "";
  private speedDeltaUntil = 0;
  private speedDeltaSeq = 0;
  private lastTireHealth = 100;
  private tireFlashHeavy = false;
  private tireWearPulseUntil = 0;
  private prevPlayer = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  private readonly interpolatedPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  private playerPoseReady = false;
  private pendingOffers = 0;
  private offerOpen = false;
  private readonly autopilot: AutopilotController;
  private perfOverlay: PerfOverlayHandle | null = null;

  constructor(root: HTMLElement) {
    root.replaceChildren();
    this.stage = document.createElement("div");
    this.stage.className = "stage";
    this.stage.addEventListener("scroll", () => {
      this.stage.scrollTop = 0;
      this.stage.scrollLeft = 0;
    });
    root.append(this.stage);

    const lowPower = isLowPowerGpu();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !lowPower,
      powerPreference: lowPower ? "default" : "high-performance",
      alpha: false,
      stencil: false,
    });
    // WebGLProgram.onFirstUse의 동기식 링크 로그 조회는 개발 빌드에서만 실행한다.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    setMaxAnisotropy(this.renderer.capabilities.getMaxAnisotropy());
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !lowPower;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.stage.append(this.renderer.domElement);
    this.renderer.domElement.addEventListener("webglcontextlost", this.onContextLost, false);
    this.renderer.domElement.addEventListener("webglcontextrestored", this.onContextRestored, false);
    this.speedLines = createSpeedLines(this.stage);
    this.skids = createSkids(this.scene);
    this.scene.add(this.combatFx);
    this.drivingVfx = createDrivingVfx(this.combatFx);
    this.itemVfx = createItemVfx(this.scene);
    this.rewardVfx = createRewardVfx();
    this.scene.add(this.rewardVfx.object);
    this.skillVfx = createSkillVfx(this.combatFx);
    this.bearSlabVfx = createBearSlabVfx(this.combatFx);
    this.hamsterMeteorVfx = createHamsterMeteorVfx(this.combatFx);
    this.bullHornVfx = createBullHornVfx(this.combatFx);
    this.tanukiTornadoVfx = createTanukiTornadoVfx(this.combatFx);
    this.impacts = createImpacts(this.combatFx);
    this.animalView = createAnimalCastView();
    this.pitAnimals = createPitAnimalShow();
    this.pitSwap = createPitSwapShow();
    this.scene.add(this.animalView.object, this.pitAnimals.object, this.pitSwap.object);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.fallbackEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.fallbackEnv;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, 16 / 9, 0.1, mobileCameraFar());
    this.scene.background = new THREE.Color(0xffc48a);
    this.scene.fog = new THREE.FogExp2(0xffc48a, 0.0012);

    this.hemi = new THREE.HemisphereLight(0x9fd8ff, 0xf2c48a, 0.95);
    this.ambient = new THREE.AmbientLight(0xfff0dc, 0.2);
    this.sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.sun.castShadow = !lowPower;
    const shadowRes = isIntegratedGpu() ? PC_IGPU_SHADOW_MAP : PC_SHADOW_MAP;
    this.sun.shadow.mapSize.set(shadowRes, shadowRes);
    this.sun.shadow.bias = -0.00025;
    this.sun.shadow.normalBias = 0.04;
    const shadow = 46;
    this.sun.shadow.camera.left = -shadow;
    this.sun.shadow.camera.right = shadow;
    this.sun.shadow.camera.top = shadow;
    this.sun.shadow.camera.bottom = -shadow;
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 140;
    this.rim = new THREE.DirectionalLight(0xc5e4ff, 0.5);
    this.scene.add(this.hemi, this.ambient, this.sun, this.sun.target, this.rim, this.rim.target);
    this.protectUnlitVisibility(this.scene);
    if (lowPower) {
      this.composer = null;
      this.bloom = null;
    } else {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      // HDR buffer (before ACES). ~2.2 linear is the bright end of sunlit surfaces,
      // so only the sun disk, lamps, headlights, and clover glow pass the cutoff.
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.28, 0.4, 2.2);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }
    this.audio = createAudio();
    this.pitCutscene.setTunnelStartHandler((kind) => {
      this.audio.playPitBlackhole(kind);
    });
    this.spawnSoloField();
    void preloadCharacterGltfs().then(() => {
      prewarmKartVisualPool();
      this.trackWarmPending = true;
    });

    this.rebuildTrack();
    this.autopilot = import.meta.env.DEV
      ? createAutopilot(() => {
          const body = this.racers.find((racer) => racer.body.isPlayer)?.body;
          if (!body) return null;
          return snapshotKart(body, this.runtime);
        })
      : createIdleAutopilot();

    setAiDifficulty(readStoredAiDifficulty());
    this.lobby = createLobby({
      onCharacter: (id) => this.setCharacter(id),
      onTrack: (id) => this.setTrack(id),
      onStart: () => this.startRace(),
      onCreateRoom: () => this.net?.createRoom(),
      onJoinRoom: (code) => this.net?.joinRoom(code),
      onNickname: (nickname) => {
        if (!this.roomCode) return;
        this.net?.sendNick(nickname);
        const self = this.lobbyPeers.get(this.netSelfId);
        if (self) {
          this.lobbyPeers.set(this.netSelfId, { ...self, nickname: resolveNickname(nickname, self.slotIndex ?? 0) });
          this.refreshLobbyRoom();
        }
      },
      onReady: () => {
        if (!this.roomCode) return;
        this.localReady = !this.localReady;
        this.net?.sendReady(this.localReady);
        this.refreshLobbyRoom();
      },
      onGhostToggle: () => this.toggleGhost(),
      onAiDifficulty: (id) => this.chooseAiDifficulty(id),
      onHeatSave: (on) => this.chooseHeatSave(on),
      onTutorial: () => this.startSoloTutorial(),
      onCodex: () => this.tutorialCodex?.open(null),
      audio: this.audio,
    });
    this.lobby.setAiDifficulty(getAiDifficulty(), false);
    this.lobby.setHeatSave(this.heatSave);
    this.applyThermalProfile();
    this.audio.playBgm("lobby");
    this.bindNet();
    const pendingRoom = new URLSearchParams(location.search).get("room");
    if (pendingRoom) this.net?.joinRoom(pendingRoom);
    this.hud = createHud({
      onLobby: () => this.exitToLobby(),
      onRestart: () => this.restartRace(),
      onSkill: () => this.tryCastUniqueSkill(this.player().body),
      onUltimate: () => this.triggerUltimateSkill(),
      onBgmToggle: () => {
        this.audio.unlock();
        this.audio.setMuted(!this.audio.getSettings().muted);
      },
    });
    window.addEventListener("keydown", this.onSkillKey);
    this.controls = createControls(this.hud.root);
    this.controls.mountSkillPad(this.hud.skillPad);
    this.overhead = createOverheadLayer(this.stage);
    this.pitUi = createPitUi({
      onTire: () => this.beginTireService(),
      onBrowse: () => {
        this.pitUi.showRoster(this.player().body.characterId, this.tireSwapUsed);
      },
      onCharacter: (id) => this.beginCharacterService(id),
    });
    this.results = createResults({
      onAgain: () => {
        if (this.roomCode) this.returnToOnlineRoom();
        else this.startRace();
      },
      onLobby: () => this.exitToLobby(),
    });
    this.itemPick = createItemPick((id) => this.chooseItem(id));
    this.stage.append(this.hud.ultAura, this.hud.hitVignette, this.lobby.root, this.hud.root, this.pitUi.root, this.results.root, this.itemPick.root);
    this.tutorialOverlay = createTutorialOverlay(this.stage);
    this.tutorialCharSelect = createTutorialCharSelect(this.stage, {
      onPick: (id) => this.launchSoloTutorial(id),
      onCancel: () => this.tutorialCharSelect?.hide(),
    });
    this.tutorialPrompt = createTutorialPrompt(this.stage, {
      onYes: () => {
        this.tutorialPrompt?.hide();
        this.startSoloTutorial();
      },
      onNo: () => this.tutorialPrompt?.hide(),
    });
    if (!pendingRoom && shouldShowTutorialPrompt()) this.tutorialPrompt.show();
    setTutorialSfxHandler((kind) => {
      if (kind === "step_clear") this.audio.cloverAwaken();
      else if (kind === "finish") this.audio.finish(1);
      else this.audio.ui();
    });
    this.tutorialCodex = createCodexModal(this.stage);
    this.lobby.root.dataset.track = this.trackId;
    this.ghostKart = createGhostKart();
    this.scene.add(this.ghostKart.object);
    this.syncGhostToggle();

    this.resizeObserver = new ResizeObserver((entries) => {
      if (entries.some((entry) => entry.target === this.stage)) this.resize();
      if (this.offerOpen) {
        const sheet = this.itemPick.root;
        this.hud.root.style.setProperty("--hud-alert-top", `${sheet.offsetTop + sheet.offsetHeight + 12}px`);
      }
    });
    this.resizeObserver.observe(this.stage);
    this.resizeObserver.observe(this.itemPick.root);
    this.resize();
    this.updateCamera(1 / 60);
    this.perfOverlay = attachPerfOverlay({
      host: this.stage,
      onDprChange: () => this.resize(),
    });
  }

  start(): void {
    this.resize();
    this.clock.getDelta();
    document.addEventListener("visibilitychange", this.onVisibility);
    window.addEventListener("pagehide", this.onPageHide);
    this.renderer.setAnimationLoop((time) => this.frame(time));
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.renderer.domElement.removeEventListener("webglcontextlost", this.onContextLost);
    this.renderer.domElement.removeEventListener("webglcontextrestored", this.onContextRestored);
    document.removeEventListener("visibilitychange", this.onVisibility);
    window.removeEventListener("pagehide", this.onPageHide);
    this.resizeObserver.disconnect();
    this.perfOverlay?.dispose();
    this.perfOverlay = null;
    this.autopilot.dispose();
    this.controls.dispose();
    this.pitCutscene.setTunnelStartHandler(null);
    this.audio.dispose();
    this.net?.close();
    this.releaseBuiltTrack();
    this.skids.dispose();
    this.impacts.dispose();
    this.speedLines.dispose();
    this.drivingVfx.dispose();
    this.itemVfx.dispose();
    this.skillVfx.dispose();
    this.bearSlabVfx.dispose();
    this.hamsterMeteorVfx.dispose();
    this.bullHornVfx.dispose();
    this.tanukiTornadoVfx.dispose();
    window.removeEventListener("keydown", this.onSkillKey);
    this.stopTutorialLesson();
    this.tutorialOverlay?.dispose();
    this.tutorialOverlay = null;
    this.tutorialCharSelect?.dispose();
    this.tutorialCharSelect = null;
    this.tutorialPrompt?.dispose();
    this.tutorialPrompt = null;
    setTutorialSfxHandler(null);
    this.tutorialCodex?.dispose();
    this.tutorialCodex = null;
    this.animalView.dispose();
    this.pitAnimals.dispose();
    this.pitSwap.dispose();
    for (const racer of this.racers) disposeKartVisual(racer.visual);
    this.ghostKart?.dispose();
    this.composer?.dispose();
    this.releaseHdri();
    this.fallbackEnv?.dispose();
    this.fallbackEnv = null;
    this.scene.environment = null;
    this.renderer.dispose();
    this.stage.remove();
  }

  private frame(now = performance.now()): void {
    if (this.pageHidden || document.hidden || this.contextLost) return;
    this.perfOverlay?.beginFrame(this.renderer);
    const idleSim = this.thermalIdleSim();
    const idleRender = this.thermalIdleRender();
    const simDue = paceDue(this.simPace, now, simIntervalMs(idleSim));
    const renderDue = paceDue(this.renderPace, now, renderIntervalMs(idleRender, this.heatSave));
    if (!simDue && !renderDue) return;
    this.controls.flushSwipe();
    const frameDt = this.clock.getDelta();
    const rawDt = Math.min(frameDt, TIMESTEP.maxDt);
    this.hitSpinDt = Math.min(ITEM_HIT_SPIN_SEC, this.hitSpinDt + Math.max(0, frameDt));
    let dt = rawDt;
    if (this.itemHitStop > 0) {
      this.itemHitStop = Math.max(0, this.itemHitStop - rawDt);
      dt = rawDt * 0.25;
    }
    if (simDue) {
      this.tutorialLesson?.tick(rawDt);
      this.acc += dt;
      let guard = 0;
      while (this.acc >= TIMESTEP.fixed && guard < 5) {
        this.fixedUpdate(TIMESTEP.fixed);
        this.acc -= TIMESTEP.fixed;
        guard += 1;
      }
      this.pitCutscene.update(rawDt);
      this.tickPitCutscene();
      this.noteAdaptiveDpr(rawDt);
    }
    if (!renderDue) return;
    this.syncVisuals(dt);
    this.hitSpinDt = 0;
    this.skillVfx.update(dt, this.camera, this.skillPoseOf);
    this.skillVfx.syncAcorns(EMPTY_SHOTS);
    this.fillProjectileViews();
    this.skillVfx.syncProjectiles(this.projectileViews);
    this.compactSkillDebuffs();
    this.fillDebuffViews();
    this.skillVfx.syncDebuffs(this.debuffViews);
    this.fillGuardViews();
    this.skillVfx.syncBrakeGuards(this.guardViews);
    this.skillVfx.syncLockMarks(this.lockMarkViews());
    this.skillVfx.syncIncomingWarn(this.incomingWarnView());
    this.fillUltViews();
    this.skillVfx.syncUltFx(this.ultViews);
    this.skillVfx.syncMeteors(EMPTY_SHOTS);
    this.bearSlabVfx.sync(this.runtime, this.bearSlabs, dt, this.bearCasterViews());
    this.hamsterMeteorVfx.sync(this.runtime, this.hamsterMeteors, this.camera, dt);
    this.syncHamsterConfuse(dt);
    this.syncBullHornVfx(dt);
    this.syncTanukiTornadoVfx(dt);
    this.bearSlabVfx.syncKartRings(this.slabRingViews());
    this.fillTelegraphViews();
    this.skillVfx.syncTelegraphs(this.telegraphViews);
    this.tickSkillSky(dt);
    if (this.bearIceFlash > 0) this.bearIceFlash = Math.max(0, this.bearIceFlash - dt * (0.35 / 0.08));
    if (this.hamsterMeteorFlash > 0) this.hamsterMeteorFlash = Math.max(0, this.hamsterMeteorFlash - dt / HAMSTER_METEOR_GIANT_FLASH_SEC);
    this.updatePitBuffFx(dt);
    this.sendPose(dt);
    this.updateCamera(dt);
    this.audio.update();
    const countingDown = this.state === "RACING" && this.countdown > 0;
    const goBanner = this.state === "RACING" && this.countdown <= 0 && this.goTimer < RACE.goBanner;
    if (countingDown || goBanner || isPitCutscene(this.state)) this.audio.setBgmDuck(true, 0.25);
    else this.audio.setBgmDuck(false);
    this.updateHud();
    if (this.state === "FINISH" && this.ceremonyLeft <= 0 && !this.resultsShown) this.showResults();
    if (this.bloom) this.bloom.strength = isPitLocked(this.state) ? 0 : 0.28;
    if (isPitLocked(this.state)) this.applyPitHubLook();
    updateVfxNoiseTime(now * 0.001);
    if (this.trackWarmPending || this.combatWarmPending) this.warmupGpu();
    const warp = USE_BLACKHOLE_PIT_TUNNEL && isPitExpress(this.state) && this.blackhole;
    if (warp && this.blackhole) this.renderer.render(this.blackhole.scene, this.blackhole.camera);
    else if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    this.perfOverlay?.tick(now, this.renderer);
    if (import.meta.env.DEV) {
      const body = this.racers.find((racer) => racer.body.isPlayer)?.body;
      if (body) {
        const pose = this.chasePose();
        const projected = _fadeTarget.set(pose.x, pose.y + 0.6, pose.z).project(this.camera);
        (window as unknown as { __sproutDebug?: unknown }).__sproutDebug = {
          state: this.state,
          countdown: this.countdown,
          screenX: (projected.x * 0.5 + 0.5) * 100,
          screenY: (-projected.y * 0.5 + 0.5) * 100,
          tireHealth: body.tireHealth,
          tireSpeed: body.tireSpeedMultiplier,
          collisionTireCooldown: body.collisionTireCooldown,
          speed: body.speed,
          kmh: Math.round(body.speed * HUD_KMH_PER_MPS),
          s: body.s,
          t: body.s / this.runtime.length,
          lateral: projectNear(this.runtime, body.x, body.z, body.s, body.y).lateral,
          hasLeftWall: boundaryAt(this.runtime, body.s).hasLeftWall,
          hasRightWall: boundaryAt(this.runtime, body.s).hasRightWall,
          clovers: this.clovers,
          rear: this.rearViewActive(),
          yaw: body.yaw,
          pitProgress: body.pitProgress,
          pitTransitTimer: body.pitTransitTimer,
          activePitId: body.activePitId,
          pitUsedThisLap: body.pitUsedThisLap,
          pitEntryTime: body.pitEntryTime,
          pitExitTime: body.pitExitTime,
          nextCheckpoint: body.nextCheckpoint,
          lapsCompleted: body.lapsCompleted,
          wrongWay: body.wrongWay,
          mode: body.mode,
          x: body.x,
          z: body.z,
        };
      }
    }
  }

  private rememberPlayerPose(): void {
    const body = this.racers.find((racer) => racer.body.isPlayer)?.body;
    if (!body) return;
    this.prevPlayer.x = body.x;
    this.prevPlayer.y = body.y;
    this.prevPlayer.z = body.z;
    this.prevPlayer.yaw = body.yaw;
    this.prevPlayer.pitch = body.pitch;
    this.playerPoseReady = true;
  }

  private chasePose(): { x: number; y: number; z: number; yaw: number; pitch: number } {
    const body = this.player().body;
    const prev = this.prevPlayer;
    if (!this.playerPoseReady || this.snapCam || !finitePose(prev) || !Number.isFinite(prev.pitch) || Math.hypot(body.x - prev.x, body.y - prev.y, body.z - prev.z) > 8) {
      return body;
    }
    const alpha = Math.max(0, Math.min(1, finiteOrZero(this.acc / TIMESTEP.fixed)));
    let yawDelta = body.yaw - this.prevPlayer.yaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    const pose = this.interpolatedPose;
    pose.x = prev.x + (body.x - prev.x) * alpha;
    pose.y = prev.y + (body.y - prev.y) * alpha;
    pose.z = prev.z + (body.z - prev.z) * alpha;
    pose.yaw = prev.yaw + yawDelta * alpha;
    pose.pitch = prev.pitch + (body.pitch - prev.pitch) * alpha;
    return pose;
  }

  private fixedUpdate(dt: number): void {
    if (this.state === "MENU") return;
    if (this.state === "FINISH") {
      if (this.ceremonyLeft > 0) {
        const player = this.player().body;
        player.speed *= Math.exp(-1.8 * dt);
        player.x += Math.sin(player.yaw) * player.speed * dt;
        player.z += Math.cos(player.yaw) * player.speed * dt;
      }
      return;
    }
    this.rememberPlayerPose();
    if (isPitLocked(this.state)) this.tickService(dt);
    if (this.state === "RACING" && this.countdown > 0) {
      if (this.controls.accelHeld()) this.startPedalHoldSec += dt;
      this.countdown = Math.max(0, this.countdown - dt);
      if (this.countdown <= 0 && !this.startJudged) this.applyStartPedal();
      return;
    }
    if (this.state === "RACING") this.goTimer += dt;
    if (isPitCutscene(this.state)) {
      this.clearUltimateStage();
      this.tickPitCutscene();
      return;
    }
    if (!isPitLocked(this.state) && !isPitCutscene(this.state)) this.raceTime += dt;
    this.tickBearSlabs(dt);
    this.tickHamsterMeteors(dt);
    this.tickTanukiTornado(dt);
    this.applyTanukiHits();
    this.applyBearSlabSpeeds();
    this.tickUltAura(dt);
    const pitting = isPitLocked(this.state);
    const expressing = isPitExpress(this.state);
    const penaltyLocked = this.countdown > 0 || pitting || expressing;
    const sharedAiSense = this.aiSense(dt);
    this.packBodies.length = 0;
    for (const item of this.racers) this.packBodies.push(item.body);
    const packBodies = this.packBodies;
    for (const racer of this.racers) {
      racer.body.collisionPenaltyLocked = penaltyLocked || (racer.body.isPlayer && expressing);
      clearStepFlags(racer.body);
      if (racer.body.asleep || this.isNetDriven(racer.body)) continue;
      if (racer.body.isPlayer && (pitting || expressing)) {
        racer.body.isBrakeGuarding = shieldActive(racer.body);
        continue;
      }
      const input = racer.body.isPlayer
        ? this.playerDriveInput()
        : racer.body.tutorialDummy
          ? { left: false, right: false, brake: false, drift: false }
          : aiDriveInput(racer.body, this.runtime, packBodies, sharedAiSense);
      if (racer.body.isPlayer && this.state === "RACING") this.tryPitEntry();
      if (racer.body.isPlayer && this.state !== "RACING") continue;
      if (racer.body.isPlayer && this.tutorialHold) {
        racer.body.speed = 0;
        racer.body.shieldHeld = false;
        continue;
      }
      stepKart(racer.body, input, this.runtime, dt);
      if (racer.body.isPlayer) {
        const shieldOn = shieldActive(racer.body);
        if (shieldOn && !this.localShieldOn) this.audio.playShieldDeploy();
        this.localShieldOn = shieldOn;
      }
      if (racer.body.tornadoWallImpact) this.playTornadoWallImpact(racer);
      if (racer.body.tutorialDummy) this.holdTutorialDummy(racer.body);
      if (!racer.body.isPlayer && !racer.body.tutorialDummy) this.tryAiPitStopThrottled(racer.body);
      const canUnstuck = this.state === "RACING" && this.countdown <= 0 && !pitting && !expressing && racer.body.startStunTimer <= 0 && !racer.body.isBrakeGuarding;
      if (tickUnstuck(racer.body, this.runtime, dt, canUnstuck)) {
        this.autopilot.noteUnstuck(racer.body, this.runtime);
        racer.visReady = false;
        racer.hitSpin = 0;
        racer.hitImpact = 0;
        racer.trickSpin = 0;
        racer.landDip = 0;
        racer.willy = 0;
        this.restoreRacerVisual(racer);
        if (racer.body.isPlayer) {
          this.rememberPlayerPose();
          this.snapCam = true;
          this.pushToast("코스 자동 복귀!");
        }
      }
      if (this.periodicTireWearEnabled() && !racer.body.pitStopping && !racer.body.pitExpressing && !racer.body.inPitLane) {
        if (tickPeriodicTireWear(racer.body, dt) && racer.body.isPlayer) {
          this.decayBanner = `타이어 마모 -${tireWearPer15s(racer.body.characterId)}%`;
          this.decayBannerUntil = this.time + 1.4;
          this.tireWearPulseUntil = this.time + 0.5;
        }
      }
      if (!racer.body.isPlayer) continue;
      if (racer.body.driftStarted) {
        this.audio.drift();
        this.driftCount += 1;
      }
      if (racer.body.boostStarted) {
        this.audio.boost();
        this.boostCount += 1;
      }
      if (racer.body.kartHit) {
        this.audio.kartHit();
        this.kartHitCount += 1;
      }
    }
    if (isPitCutscene(this.state)) this.tickPitCutscene();
    else if (expressing) this.tickPitExpress(dt);
    else if (this.state === "RACING") this.tryPitEntry();
    const pack = this.packBodies;
    const locked = (body: KartBody) => ((pitting || expressing) && body.isPlayer) || body.asleep || this.isNetDriven(body) || Boolean(this.netTargets.get(body.id)?.inPit) || body.inPitLane || body.pitExpressing || body.pitStopping;
    const softStart = this.state === "RACING" && (this.countdown > 0 || this.raceTime < START_PACK_SOFT_SEC);
    for (let pass = 0; pass < 3; pass += 1) {
      resolveKartCollisions(pack, locked, { softStart });
      resolveKartWalls(pack, this.runtime, locked);
    }
    this.resolveBullCrush();
    const playerBody = this.player().body;
    if (playerBody.wallHit && this.state === "RACING" && !playerBody.asleep && !this.isNetDriven(playerBody)) {
      this.audio.wallHit();
      this.wallHitCount += 1;
    }
    const impacting = playerBody.wallHit || playerBody.kartHit;
    if (impacting && !this.impactContact) this.noteImpact(playerBody);
    this.impactContact = impacting;
    this.noteCollisionPassives();
    const player = this.player();
    const engineMax = Math.max(1, DRIVE_SPEED * getCharacter(player.body.characterId).speed * this.runtime.def.speedMul);
    this.audio.engine(
      player.body.speed / engineMax,
      player.body.mode === "DRIFTING",
      player.body.mode === "DRIFT_BOOST",
      Math.min(1, Math.abs(player.body.steerVisual) * 0.7 + player.body.speed / Math.max(1, engineMax) * 0.3),
    );
    this.tickCloverRewards(dt);
    // 두 검사 모두 플레이어 먼저, 이후 기존 명단 순서로 처리한다.
    this.contactRacers.length = 0;
    for (const racer of this.racers) {
      const body = racer.body;
      if (body.asleep || body.tutorialDummy || body.finished || !(body.x < 4000)) continue;
      if (body.isPlayer) this.contactRacers.unshift(racer);
      else this.contactRacers.push(racer);
    }
    this.gatherGifts();
    this.resolveRollingHazards();
    this.noteCloverGraceFx();
    this.tickUniqueSkills(dt);
    this.tickUltimates(dt);
    this.tickAnimal(dt);
    this.recordGhostSample();
    this.checkRaceEvents();
    this.observeAutopilot(dt);
  }

  private checkRaceEvents(): void {
    const finishAt = this.runtime.def.laps;
    for (const racer of this.racers) {
      if (!racer.body.finished && racer.body.lapsCompleted >= finishAt) {
        if (this.isSoloTutorial()) continue;
        racer.body.finished = true;
        racer.body.finishTime = this.raceTime;
      }
    }
    const player = this.player();
    if (player.body.lapsCompleted > this.lastLaps) {
      this.lapTimes.push(this.raceTime - this.lastLapMark);
      this.lastLapMark = this.raceTime;
      this.lastLaps = player.body.lapsCompleted;
      const currentLap = player.body.lapsCompleted + 1;
      if (currentLap > this.lastAnnouncedLap) {
        this.lastAnnouncedLap = currentLap;
        if (currentLap === finishAt) {
          this.lapBannerText = "LAST LAP!";
          this.lapBannerKind = "last";
          this.lapBannerUntil = this.time + 2.3;
          this.lapBadgePulseUntil = this.time + 1.5;
          this.audio.finalLap();
          this.finalLapUntil = 0;
        } else if (currentLap === 2 && finishAt >= 3) {
          this.lapBannerText = "SECOND LAP!";
          this.lapBannerKind = "second";
          this.lapBannerUntil = this.time + 2.1;
        } else if (finishAt >= 4) {
          this.lapBannerText = `LAP ${currentLap}!`;
          this.lapBannerKind = "mid";
          this.lapBannerUntil = this.time + 2.1;
        }
        this.lapBannerSeq += 1;
      }
    }
    if (player.body.kartHit && player.body.kartChargeTimer <= 0 && !getCharacter(player.body.characterId).kartCollisionSlowImmune) {
      if (this.time >= this.bumpToastAt) {
        this.bumpToastAt = this.time + SPEED_BADGE_REPEAT_COOLDOWN_SEC;
        this.pushToast("BUMP -10%");
      }
    }
    if (player.body.driftStarted) this.pushToast("DRIFT -20%");
    if (player.body.driftTierFlash === 1 || player.body.driftTierFlash === 2 || player.body.driftTierFlash === 3) {
      this.drivingVfx.flashTier(player.body.x, player.body.y, player.body.z, player.body.driftTierFlash);
      this.audio.driftTier(player.body.driftTierFlash);
    }
    if (player.body.boostStarted) {
      const bonus = Math.round((player.body.driftTurboMul - 1) * 100);
      this.pushToast(`BOOST +${bonus}%`);
      this.drivingVfx.burstDriftSparks(player.body.x, player.body.y, player.body.z, player.body.yaw, player.body.driftChargeTier);
      this.drivingVfx.shockwave(player.body.x, player.body.y, player.body.z, player.body.yaw, player.body.driftChargeTier >= 3 ? DRIFT_CHARGE.color3 : player.body.driftChargeTier === 2 ? DRIFT_CHARGE.color2 : DRIFT_CHARGE.color1);
      player.willy = (WILLY_PITCH_DEG * Math.PI) / 180;
      if (player.body.driftChargeTier >= 3) this.showTech("울트라 터보!", "magenta");
      else if (player.body.driftChargeTier === 2) this.showTech("슈퍼 터보!", "gold");
      else this.showTech("숏 드리프트!", "cyan");
    }
    if (player.body.jumped) {
      this.drivingVfx.jumpRing(player.body.x, player.body.y, player.body.z);
      player.trickSpin = 0;
    }
    if (player.body.landed) {
      this.drivingVfx.landDust(player.body.x, player.body.y, player.body.z);
      player.landDip = 0.12;
      this.showTech("점프 트릭!", "lime");
    }
    const penalized = speedFactors(player.body).steer < 0.96;
    if (penalized && !this.sawSteer) this.pushToast("STEER -10%");
    this.sawSteer = penalized;
    if (player.body.pitBoostAnnounce) {
      player.body.pitBoostAnnounce = false;
      this.pushToast("PIT BOOST +40%!");
      player.body.speedNotes.push({ kind: "fast", percent: 40 });
      this.drivingVfx.shockwave(player.body.x, player.body.y, player.body.z, player.body.yaw, 0x00e5ff);
    }
    if (player.body.pitFlybyAnnounce) {
      player.body.pitFlybyAnnounce = false;
      this.pushToast("이번 랩 피트 완료 — 통과!");
    }
    const tireDropped = player.body.tireHealth < this.lastTireHealth - 0.4;
    this.tireFlashHeavy = tireDropped && this.lastTireHealth - player.body.tireHealth >= tireWearPer15s(player.body.characterId) - 0.05;
    if (player.body.wallHit && tireDropped && this.time >= this.wallHitBannerUntil) {
      this.wallHitBannerUntil = this.time + 1.1;
    }
    this.lastTireHealth = player.body.tireHealth;
    const ahead = this.state === "RACING" && this.countdown <= 0 && pitApproach(this.runtime, player.body.s);
    if (ahead && !this.pitHint) this.pushToast(pitSideAt(this.runtime, player.body.s) > 0 ? "앞에 피트 있음 ←" : "앞에 피트 있음 →");
    this.pitHint = ahead;
    this.noteGhostSector(player.body);
    if (this.isSoloTutorial()) {
      player.body.finished = false;
      if (!this.tutorialLapOpen && player.body.lapsCompleted >= 1) {
        player.body.lapsCompleted = 0;
        player.body.lapReady = false;
        this.lastLaps = 0;
      }
    } else if (this.state === "RACING" && player.body.finished) {
      this.enterFinish();
      return;
    }
  }

  private rearViewAllowed(): boolean {
    const body = this.player().body;
    return this.state === "RACING" && this.countdown <= 0 && !body.finished && !isPitLocked(this.state) && !isPitCutscene(this.state) && !isPitExpress(this.state);
  }

  private rearViewActive(): boolean {
    if (!this.rearViewAllowed()) {
      this.hud.releaseRear();
      return false;
    }
    return this.controls.rearCamHeld() || this.hud.rearCamHeld();
  }

  private readonly skillPoseOf = (id: string): { id: string; characterId: CharacterId; x: number; y: number; z: number; yaw: number } | null => {
    const racer = this.racers.find((item) => item.body.id === id);
    if (!racer) return null;
    _skillPose.id = id;
    _skillPose.characterId = racer.body.characterId;
    _skillPose.x = racer.body.x;
    _skillPose.y = racer.body.y;
    _skillPose.z = racer.body.z;
    _skillPose.yaw = racer.body.yaw;
    return _skillPose;
  };

  private fillProjectileViews(): void {
    const shots = this.skillBolts;
    for (let i = 0; i < shots.length; i += 1) {
      const shot = shots[i];
      const slot = this.projectileViews[i] ?? (this.projectileViews[i] = {
        id: shot.id, kind: shot.kind, x: shot.x, y: shot.y, z: shot.z, dx: shot.dx, dz: shot.dz, age: shot.age, radius: shot.radius, approach: shot.approach,
      });
      slot.id = shot.id;
      slot.kind = shot.kind;
      slot.x = shot.x;
      slot.y = shot.y;
      slot.z = shot.z;
      slot.dx = shot.dx;
      slot.dz = shot.dz;
      slot.age = shot.age;
      slot.radius = shot.radius;
      slot.approach = shot.approach;
    }
    this.projectileViews.length = shots.length;
  }

  private compactSkillDebuffs(): void {
    let n = 0;
    for (const item of this.skillDebuffs) {
      if (item.until <= this.time) continue;
      this.skillDebuffs[n] = item;
      n += 1;
    }
    this.skillDebuffs.length = n;
  }

  private fillDebuffViews(): void {
    let n = 0;
    for (const item of this.skillDebuffs) {
      const racer = this.racers.find((entry) => entry.body.id === item.id);
      if (!racer) continue;
      const slot = this.debuffViews[n] ?? (this.debuffViews[n] = { id: item.id, kind: item.kind, x: racer.body.x, y: racer.body.y, z: racer.body.z });
      slot.id = item.id;
      slot.kind = item.kind;
      slot.x = racer.body.x;
      slot.y = racer.body.y;
      slot.z = racer.body.z;
      n += 1;
    }
    this.debuffViews.length = n;
  }

  private fillGuardViews(): void {
    let n = 0;
    for (const racer of this.racers) {
      if (!brakeGuarding(racer.body) || racer.body.asleep || !racer.visual.root.visible) continue;
      const slot = this.guardViews[n] ?? (this.guardViews[n] = { id: racer.body.id, x: racer.body.x, y: racer.body.y, z: racer.body.z, yaw: racer.body.yaw });
      slot.id = racer.body.id;
      slot.x = racer.body.x;
      slot.y = racer.body.y;
      slot.z = racer.body.z;
      slot.yaw = racer.body.yaw;
      n += 1;
    }
    this.guardViews.length = n;
  }

  private kartInPit(body: KartBody): boolean {
    return body.pitPhase !== "none" || body.inPitLane || body.pitExpressing || body.pitStopping;
  }

  private lockMarkViews(): Array<{ id: string; x: number; y: number; z: number }> {
    const player = this.player().body;
    let n = 0;
    const push = (id: string, x: number, y: number, z: number): void => {
      const slot = this.casterLockViews[n] ?? (this.casterLockViews[n] = { id, x, y, z });
      slot.id = id;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      n += 1;
    };
    for (const item of this.skillTelegraphs) {
      if (item.ownerId !== player.id || !item.targetId) continue;
      const target = this.resolveSkillTarget(item.targetId);
      if (!target || target.asleep) continue;
      push(`lock-${target.id}`, target.x, target.y, target.z);
    }
    for (const bolt of this.skillBolts) {
      if (bolt.ownerId !== player.id || !bolt.homing || !bolt.targetId || bolt.maxDist <= 0) continue;
      const target = this.resolveSkillTarget(bolt.targetId);
      if (!target || target.asleep) continue;
      push(`lock-${target.id}`, target.x, target.y, target.z);
    }
    this.casterLockViews.length = n;
    return this.casterLockViews;
  }

  private incomingWarnView(): { x: number; y: number; z: number; hot: boolean; ratio: number } | null {
    if (!this.incomingWarnOn) return null;
    const body = this.player().body;
    return { x: body.x, y: body.y, z: body.z, hot: this.incomingWarnHot, ratio: this.incomingWarnRatio };
  }

  private fillUltViews(): void {
    let n = 0;
    for (const racer of this.racers) {
      if (!ultimateActive(racer.body) || racer.body.asleep) continue;
      const slot = this.ultViews[n] ?? (this.ultViews[n] = {
        id: racer.body.id, characterId: racer.body.characterId, x: racer.body.x, y: racer.body.y, z: racer.body.z, yaw: racer.body.yaw,
      });
      slot.id = racer.body.id;
      slot.characterId = racer.body.characterId;
      slot.x = racer.body.x;
      slot.y = racer.body.y;
      slot.z = racer.body.z;
      slot.yaw = racer.body.yaw;
      n += 1;
    }
    this.ultViews.length = n;
  }

  private fillTelegraphViews(): void {
    let n = 0;
    for (const item of this.skillTelegraphs) {
      const caster = this.racers.find((entry) => entry.body.id === item.ownerId)?.body;
      if (!caster || caster.asleep) continue;
      const target = this.resolveSkillTarget(item.targetId);
      const slot = this.telegraphViews[n] ?? (this.telegraphViews[n] = {
        id: item.id,
        characterId: item.characterId,
        x: caster.x,
        y: caster.y,
        z: caster.z,
        yaw: caster.yaw,
        progress: 0,
        hasTarget: false,
        tx: caster.x,
        ty: caster.y,
        tz: caster.z,
      });
      slot.id = item.id;
      slot.characterId = item.characterId;
      slot.x = caster.x;
      slot.y = caster.y;
      slot.z = caster.z;
      slot.yaw = caster.yaw;
      slot.progress = Math.min(1, item.age / Math.max(0.05, item.duration));
      slot.hasTarget = Boolean(target && !target.asleep && !target.finished);
      slot.tx = target?.x ?? caster.x;
      slot.ty = target?.y ?? caster.y;
      slot.tz = target?.z ?? caster.z;
      n += 1;
    }
    this.telegraphViews.length = n;
  }

  private fillThreatViews(): Array<{ x: number; z: number; ownerId?: string }> {
    let n = 0;
    for (const bolt of this.skillBolts) {
      const slot = this.threatViews[n] ?? (this.threatViews[n] = { x: bolt.x, z: bolt.z, ownerId: bolt.ownerId });
      slot.x = bolt.x;
      slot.z = bolt.z;
      slot.ownerId = bolt.ownerId;
      n += 1;
    }
    this.threatViews.length = n;
    return this.threatViews;
  }

  private aiSense(dt: number): { gifts: { kind: "clover" | "rose"; x: number; z: number }[]; threats: { x: number; z: number; ownerId?: string }[]; dt: number } {
    this.aiSenseBuf.gifts = this.pickups?.listActive() ?? this.aiSenseBuf.gifts;
    if (!this.pickups) this.aiSenseBuf.gifts.length = 0;
    this.aiSenseBuf.threats = this.fillThreatViews();
    this.aiSenseBuf.dt = dt;
    return this.aiSenseBuf;
  }

  private assignAiSpeedSlots(): void {
    this.aiRacers.length = 0;
    for (const racer of this.racers) {
      if (!racer.body.isPlayer && !racer.body.tutorialDummy && !racer.body.asleep && racer.body.x < 4000 && !this.isNetDriven(racer.body)) {
        this.aiRacers.push(racer);
      }
    }
    const preset = aiDifficultyPreset();
    for (let index = 0; index < this.aiRacers.length; index += 1) {
      const slot = AI_SLOT_SPEED_MULTS[index % AI_SLOT_SPEED_MULTS.length];
      this.aiRacers[index].body.aiSpeedMul = preset.speedMul * (1 + (slot - 1) * preset.slotSpread);
    }
  }

  private tryAiPitStopThrottled(body: KartBody): void {
    const now = this.time;
    const last = this.aiAuxAt.get(body.id) ?? -1;
    if (now - last < 0.12) return;
    this.aiAuxAt.set(body.id, now);
    this.tryAiPitStop(body);
  }

  private tryAiPitStop(body: KartBody): void {
    if (this.state !== "RACING" || this.countdown > 0 || body.finished) return;
    if (!body.wantPit || body.pitUsedThisLap || body.flying) return;
    const trigger = pitTunnelTrigger(this.runtime, body.x, body.z, body.s, body.y);
    const approach = pitApproachHit(this.runtime, body.x, body.z, body.s, body.y);
    const nearMouth = Boolean(approach && approach.sample.s >= approach.lane.approachLength - 2.4 && insidePitBranch(this.runtime, approach.lane, body.x, body.z, body.s, body.y));
    if (!trigger && !nearMouth) return;
    replaceTires(body);
    resetPitSpeedDecay(body);
    clearKartCharge(body);
    grantPitExitBuff(body);
    body.pitUsedThisLap = true;
    body.wantPit = null;
    body.inPitLane = false;
    this.skillCd.set(body.id, 0);
    const pitId = trigger?.id ?? approach?.lane.id;
    const lane = pitId ? this.runtime.pitLanes.find((item) => item.id === pitId) : undefined;
    if (lane) mergePitExit(body, this.runtime, lane);
    else returnKartToMain(body, this.runtime);
    body.speed = Math.max(body.speed, DRIVE_SPEED * getCharacter(body.characterId).speed * this.runtime.def.speedMul * 1.3);
  }

  private tryPitEntry(): void {
    const player = this.player().body;
    if (this.countdown > 0 || player.finished) return;
    player.pitGateBlockTimer = Math.max(0, player.pitGateBlockTimer - TIMESTEP.fixed);
    if (player.flying) return;
    const input = this.playerDriveInput();
    const lane = detectPitGate(player, this.runtime, input);
    const crossed = kartCrossedGate(player, this.runtime);
    const proj = projectNear(this.runtime, player.x, player.z, player.s, player.y, Math.sin(player.yaw), Math.cos(player.yaw));
    const onPit = pitSurfaceY(this.runtime, player.x, player.z, player.s, player.y) !== null && Math.abs(proj.lateral) > this.runtime.def.roadHalfWidth + 0.15;
    if (pitUsedThisLap(player)) {
      if (pitTunnelTrigger(this.runtime, player.x, player.z, player.s, player.y)) {
        this.pushToast("이번 랩 피트 완료!");
        returnKartToMain(player, this.runtime);
        if (this.runtime.def.id === "ice") this.resetChaseAfterPit();
        return;
      }
      if ((crossed || onPit || pitApproachHit(this.runtime, player.x, player.z, player.s, player.y)) && player.pitGateBlockTimer <= 0) {
        this.pushToast("이번 랩 피트 완료!");
        player.pitGateBlockTimer = 1.2;
      }
      return;
    }
    const trigger = pitTunnelTrigger(this.runtime, player.x, player.z, player.s, player.y);
    if (trigger) {
      this.startEnterVideo(trigger.id);
      return;
    }
    if (lane && crossed) {
      this.startEnterVideo(lane.id);
      return;
    }
    if (pitApproachHit(this.runtime, player.x, player.z, player.s, player.y)) return;
  }

  private pitVideoSoundOn(): boolean {
    return !this.audio.getSettings().muted;
  }

  private startEnterVideo(pitId: PitId): void {
    const player = this.player().body;
    player.speed = 0;
    player.activePitId = pitId;
    player.pitUsedThisLap = false;
    player.meteorSlowTimer = 0;
    player.meteorSlowFactor = 1;
    player.reverseControlTimer = 0;
    player.meteorSpinTimer = 0;
    player.meteorSpinSec = 0;
    player.smallMeteorImmuneTimer = 0;
    clearStormDebuffs(player);
    this.activePit = pitId;
    this.state = "PIT_ENTER_VIDEO";
    this.restoreSkillSky();
    this.endUltimate(this.player().body);
    clearSquashState(this.player().body);
    this.player().body.ceremonyTimer = 0;
    this.clearUltimateStage();
    this.skillVfx.reset();
    this.clearCloverRewards();
    this.clearCloverGraceAll();
    this.pitCutscene.play("enter", this.pitVideoSoundOn());
    this.audio.setBgmDuck(true, 0.25);
    this.audio.recoverBgm();
    this.audio.warp();
  }

  private tickPitCutscene(): void {
    const done = this.pitCutscene.consumeDone();
    const stuckEnter = this.state === "PIT_ENTER_VIDEO" && this.pitCutscene.holdingWhite() && this.pitCutscene.whiteHoldMs() >= 500;
    const stuckExit = this.state === "PIT_EXIT_VIDEO" && this.pitCutscene.holdingWhite() && this.pitCutscene.whiteHoldMs() >= 500;
    if (!done && !stuckEnter && !stuckExit) return;
    if (done === "enter" || stuckEnter) {
      if (this.state === "PIT_ENTER_VIDEO") {
        this.enterPit();
        this.syncPitIsolationView();
      }
      this.pitCutscene.releaseWhiteout();
      this.audio.stopPitBlackhole(0.18);
      this.audio.setBgmDuck(false);
      this.audio.recoverBgm();
      return;
    }
    this.finishExitVideo();
    this.pitCutscene.releaseWhiteout();
    this.audio.stopPitBlackhole(0.18);
    this.audio.setBgmDuck(false);
    this.audio.recoverBgm();
  }

  private startExitVideo(): void {
    const player = this.player().body;
    const pitId = player.activePitId || this.activePit;
    const lane = this.runtime.pitLanes.find((item) => item.id === pitId);
    if (lane) {
      mergePitExit(player, this.runtime, lane);
    } else {
      returnKartToMain(player, this.runtime);
    }
    player.inPitLane = false;
    player.pitExpressing = false;
    player.speed = Math.max(player.speed, DRIVE_SPEED * getCharacter(player.characterId).speed * 0.85);
    replaceTires(player);
    resetPitSpeedDecay(player);
    player.tireWearSteps = 0;
    player.prevTireWearSteps = 0;
    player.tireWearMultiplier = 1;
    player.pitUsedThisLap = true;
    this.service = null;
    this.launchDelay = 0;
    this.crewService = null;
    this.pitAnimals.hide();
    this.pitSwap.hide();
    this.pitUi.close();
    this.state = "PIT_EXIT_VIDEO";
    this.resetChaseAfterPit();
    this.restoreSkillSky();
    this.skillVfx.reset();
    this.pitCutscene.flashThenPlayExit(this.pitVideoSoundOn());
    this.audio.setBgmDuck(true, 0.25);
    this.audio.recoverBgm();
    this.audio.exitBoost();
  }

  private finishExitVideo(): void {
    const player = this.player().body;
    this.state = "RACING";
    grantPitExitBuff(player);
    player.speed = Math.max(player.speed, DRIVE_SPEED * getCharacter(player.characterId).speed * this.runtime.def.speedMul * 1.3);
    this.restoreRacerVisual(this.player());
    this.rememberPlayerPose();
    this.resetChaseAfterPit();
  }

  private startExitExpress(passThrough: boolean): void {
    const player = this.player().body;
    const pitId = player.activePitId || this.activePit;
    const percent = beginPitExpress(player, this.runtime, pitId, "exit", passThrough);
    this.activePit = pitId;
    this.state = "PIT_EXIT_EXPRESS";
    this.armBlackhole("exit");
    this.service = null;
    this.launchDelay = 0;
    this.crewService = null;
    this.pitAnimals.hide();
    this.pitSwap.hide();
    for (const crew of this.crews) crew.group.visible = true;
    this.pitUi.close();
    this.resetChaseAfterPit();
    if (!passThrough) this.pushToast("트랙 급행 복귀! (가속 버프)");
    player.speedNotes.push({ kind: "fast", percent, note: `+${percent}%↑` });
    this.audio.exitBoost();
  }

  private tickPitExpress(dt: number): void {
    const player = this.player().body;
    const result = stepPitExpress(player, this.runtime, dt);
    if (result === "running") return;
    this.releaseBlackhole();
    if (result === "arrived") {
      player.pitEntryTime = player.pitTransitTimer;
      if (player.pitPassThrough) {
        this.startExitExpress(true);
        return;
      }
      this.enterPit();
      return;
    }
    this.state = "RACING";
    if (this.runtime.def.id === "ice") this.resetChaseAfterPit();
  }

  private armBlackhole(mode: "entry" | "exit"): void {
    if (!USE_BLACKHOLE_PIT_TUNNEL) return;
    if (!this.blackhole) this.blackhole = createPitBlackholeScene();
    this.blackhole.reset();
    const visual = this.player().visual.root;
    if (visual.parent !== this.blackhole.kartAnchor) {
      this.blackholeHome = visual.parent;
      this.blackhole.kartAnchor.add(visual);
    }
    visual.position.set(0, 0, 0);
    visual.rotation.set(0, 0, 0);
    visual.scale.set(1, 1, 1);
    void mode;
  }

  private releaseBlackhole(): void {
    const racer = this.player();
    const visual = racer.visual.root;
    if (visual.parent === this.blackhole?.kartAnchor || !visual.parent) (this.blackholeHome ?? this.scene).add(visual);
    this.restoreRacerVisual(racer);
    this.blackhole?.reset();
    this.blackholeHome = null;
  }

  private warpFrame() {
    if (!USE_BLACKHOLE_PIT_TUNNEL || !isPitExpress(this.state) || !this.blackhole) return null;
    const elapsed = this.player().body.pitTransitTimer;
    const mode = this.state === "PIT_EXIT_EXPRESS" ? "exit" : "entry";
    return this.blackhole.update(this.time, elapsed, mode);
  }

  private tickService(dt: number): void {
    if (this.launchDelay > 0) {
      this.launchDelay -= dt;
      if (this.launchDelay <= 0) this.leavePit();
      return;
    }
    if (!this.service || this.service.done) return;
    if (this.service.kind === "character" && this.hitStopLeft > 0) {
      this.hitStopLeft = Math.max(0, this.hitStopLeft - dt);
    } else {
      this.service.time += dt;
    }
    const ratio = Math.min(1, this.service.time / this.service.duration);
    this.pitUi.setProgress(ratio);
    const player = this.player().body;
    this.crewService = { pitId: this.activePit, progress: ratio, x: player.x, y: player.y, z: player.z };
    if (this.service.kind === "character" && !this.highFiveShown && this.service.time >= 1.15) {
      this.highFiveShown = true;
      this.hitStopLeft = 0.08;
      this.pushToast("HIGH-FIVE! 바톤 터치!");
    }
    if (this.service.kind === "character" && this.service.pendingId && !this.service.swapped && this.service.time >= 1.7) {
      this.applyCharacterSwap(this.service.pendingId);
      this.service.swapped = true;
    }
    if (ratio < 1) return;
    this.service.done = true;
    if (this.service.kind === "tire") {
      const oldTire = player.tireWearMultiplier;
      replaceTires(player);
      resetPitSpeedDecay(player);
      player.tireWearSteps = 0;
      player.prevTireWearSteps = 0;
      player.tireWearMultiplier = 1;
      player.tireSpeedMultiplier = 1;
      if (oldTire < 0.995) player.speedNotes.push({ kind: "fast", percent: Math.round((1 / oldTire - 1) * 100), note: "▲ 속도 회복" });
      this.tireSwapUsed[player.characterId] = true;
      this.skillCd.set(player.id, 0);
      clearKartCharge(player);
    } else {
      resetPitSpeedDecay(player);
      clearKartCharge(player);
    }
    this.pitStops += 1;
    this.player().body.pitStopsThisLap += 1;
    this.pitUi.showGo();
    this.launchDelay = 0.45;
    this.audio.ui();
  }

  private isLocalKart(body: KartBody): boolean {
    return body.isPlayer || body.id === LOCAL_KART_ID || (this.netSelfId !== "" && body.id === this.netSelfId);
  }

  private isLocalNetId(id: string): boolean {
    return id === LOCAL_KART_ID || (this.netSelfId !== "" && id === this.netSelfId);
  }

  private isLocalCaster(id: string): boolean {
    return this.isLocalNetId(id) || id === this.player().body.id;
  }

  private noteCombatSfx(casterId: string, target: KartBody): void {
    const player = this.player().body;
    const casterLocal = this.isLocalCaster(casterId);
    const targetLocal = this.isLocalKart(target);
    if (targetLocal && !casterLocal) {
      this.audio.stopIncomingWarn();
      this.audio.playLocalDamaged(player.characterId);
      return;
    }
    if (!casterLocal || targetLocal) return;
    const dist = Math.hypot(player.x - target.x, player.z - target.z);
    this.audio.playHitConfirm();
    this.audio.playEnemyDamaged(target.characterId, dist);
  }

  private isMpAiKart(body: KartBody): boolean {
    if (!this.roomCode) return !body.isPlayer;
    return body.id.startsWith("ai-") || body.id.startsWith("kart-") || this.departedIds.has(body.id);
  }

  private mpHumanNickname(id: string, slotIndex: number): string {
    const peer = this.lobbyPeers.get(id);
    return resolveNickname(peer?.nickname, Number.isInteger(peer?.slotIndex) ? peer?.slotIndex ?? slotIndex : slotIndex);
  }

  private mpAiOrderLabel(kartId: string): string {
    const ids = this.racers
      .filter((racer) => !racer.body.asleep && this.isMpAiKart(racer.body))
      .sort((a, b) => a.body.slotIndex - b.body.slotIndex || a.body.id.localeCompare(b.body.id))
      .map((racer) => racer.body.id);
    const index = ids.indexOf(kartId);
    return `AI ${index >= 0 ? index + 1 : 1}`;
  }

  private mpRaceLabel(body: KartBody): string {
    if (this.isMpAiKart(body)) return this.mpAiOrderLabel(body.id);
    return this.mpHumanNickname(body.id, body.slotIndex);
  }

  private raceAlertName(id: string, characterId: CharacterId): string {
    if (!this.roomCode) return getCharacter(characterId).name;
    const racer = this.racers.find((item) => item.body.id === id);
    if (racer) return this.mpRaceLabel(racer.body);
    if (id.startsWith("ai-") || id.startsWith("kart-") || this.departedIds.has(id)) return this.mpAiOrderLabel(id);
    return this.mpHumanNickname(id, 0);
  }

  private restoreRacerVisual(racer: Racer): void {
    const visual = racer.visual;
    visual.root.scale.set(1, 1, 1);
    visual.tilt.scale.set(1, 1, 1);
    if (this.isLocalKart(racer.body) || !racer.body.asleep) visual.root.visible = true;
    restoreKartVisual(visual);
  }

  private safeKartPose(racer: Racer): { x: number; y: number; z: number; yaw: number; pitch: number } {
    const body = racer.body;
    if (finitePose(body) && Number.isFinite(body.pitch)) return { x: body.x, y: body.y, z: body.z, yaw: body.yaw, pitch: body.pitch };
    const saved = racer.safePose;
    if (saved) return { x: saved.x, y: saved.y, z: saved.z, yaw: saved.yaw, pitch: saved.pitch };
    const s = Number.isFinite(body.s) ? body.s : finiteOrZero(body.lastValidS);
    const frame = frameAt(this.runtime, s);
    return { x: finiteOrZero(frame.x), y: finiteOrZero(frame.y), z: finiteOrZero(frame.z), yaw: finiteOrZero(Math.atan2(frame.tx, frame.tz)), pitch: 0 };
  }

  private guardKartBody(racer: Racer): void {
    const body = racer.body;
    if (!Number.isFinite(body.s)) body.s = racer.safePose?.s ?? finiteOrZero(body.lastValidS);
    if (!finitePose(body) || !Number.isFinite(body.pitch)) {
      const safe = this.safeKartPose(racer);
      body.x = safe.x;
      body.y = safe.y;
      body.z = safe.z;
      body.yaw = safe.yaw;
      body.pitch = safe.pitch;
    } else if (!body.asleep) {
      const saved = racer.safePose ?? (racer.safePose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, s: 0 });
      saved.x = body.x;
      saved.y = body.y;
      saved.z = body.z;
      saved.yaw = body.yaw;
      saved.pitch = body.pitch;
      saved.s = body.s;
    }
    if (!Number.isFinite(body.speed)) body.speed = 0;
    if (!Number.isFinite(body.steerVisual)) body.steerVisual = 0;
    if (!Number.isFinite(body.impactHop)) body.impactHop = 0;
    if (!Number.isFinite(body.impactRoll)) body.impactRoll = 0;
    if (!Number.isFinite(body.iceSlideYaw)) body.iceSlideYaw = 0;
    if (!Number.isFinite(body.airTime)) body.airTime = 0;
    if (!Number.isFinite(body.scrape)) body.scrape = 0;
    if (!Number.isFinite(body.spinTimer)) body.spinTimer = 0;
    if (!Number.isFinite(body.meteorSpinTimer)) body.meteorSpinTimer = 0;
    if (!Number.isFinite(body.airborneTimer) || !Number.isFinite(body.airborneAge) || !Number.isFinite(body.airborneHeight) || !Number.isFinite(body.stormStunTimer)) clearStormDebuffs(body);
    if (!Number.isFinite(body.squashStunTimer) || !Number.isFinite(body.squashAge) || !Number.isFinite(body.squashRecover)) clearSquashState(body);
    if (!finite3(body.loopUpX, body.loopUpY, body.loopUpZ) || !finite3(body.loopTx, body.loopTy, body.loopTz)) {
      body.loopUpX = 0;
      body.loopUpY = 1;
      body.loopUpZ = 0;
      body.loopTx = Math.sin(body.yaw);
      body.loopTy = 0;
      body.loopTz = Math.cos(body.yaw);
    }
    racer.willy = finiteOrZero(racer.willy);
    racer.landDip = finiteOrZero(racer.landDip);
    racer.trickSpin = finiteOrZero(racer.trickSpin);
    racer.hitSpin = finiteOrZero(racer.hitSpin);
    if (racer.hitImpact !== undefined) racer.hitImpact = finiteOrZero(racer.hitImpact);
  }

  private syncVisuals(dt: number): void {
    this.time += dt;
    const lift = this.service?.kind === "tire" && !this.service.done ? tireLift(this.service.time) : 0;
    this.liveRacers.length = 0;
    for (const item of this.racers) {
      if (!item.body.asleep && !item.body.tutorialDummy && item.body.x < 4000) this.liveRacers.push(item);
    }
    this.liveRacers.sort((a, b) => b.body.travel - a.body.travel);
    for (let index = 0; index < this.liveRacers.length; index += 1) {
      const item = this.liveRacers[index];
      const rank = index + 1;
      if (item.lastRank > 0 && rank < item.lastRank) item.overtakeUntil = this.time + 0.75;
      item.lastRank = rank;
    }
    for (const racer of this.racers) {
      const local = this.isLocalKart(racer.body);
      if (local) {
        if (this.netTargets.has(racer.body.id)) this.netTargets.delete(racer.body.id);
        racer.body.isPlayer = true;
        racer.body.asleep = false;
      }
      const netPose = local ? undefined : this.netTargets.get(racer.body.id);
      if (netPose) {
        this.blendRemotePose(racer.body, netPose, dt);
        if (this.runtime.iceLoop) syncKartToIceLoop(racer.body, this.runtime);
        this.stickKartToRoad(racer.body, netPose);
        racer.body.speed = netPose.speed;
        racer.body.lapsCompleted = netPose.lap;
        racer.body.finished = Boolean(netPose.finished);
        racer.body.finishTime = netPose.finishTime;
        racer.body.pitExitBuffTimer = netPose.pitExitBuff ? Math.max(racer.body.pitExitBuffTimer, 0.2) : 0;
        racer.body.isBrakeGuarding = Boolean(netPose.shieldActive || netPose.brakeGuard);
        racer.body.shieldTimer = racer.body.isBrakeGuarding ? Math.max(racer.body.shieldTimer, 0.18) : 0;
        racer.body.homingTargetId = typeof netPose.homingTargetId === "string" ? netPose.homingTargetId : "";
        if (racer.body.characterId === "bull") {
          if (netPose.bullUlt) {
            racer.body.ultimateTimer = Math.max(racer.body.ultimateTimer, 0.12);
            racer.body.ultimateSpeedMul = getUltimate("bull").speedMul;
            this.bullUltWas.set(racer.body.id, true);
          } else if (this.isNetDriven(racer.body)) {
            if (this.bullUltWas.get(racer.body.id)) startBullFinish(racer.body);
            this.bullUltWas.set(racer.body.id, false);
            racer.body.ultimateTimer = 0;
            racer.body.ultimateSpeedMul = 1;
          }
        }
        const motion = this.netMotion.get(netPose.id);
        const stale = motion ? Math.max(0, (performance.now() - motion.receivedAt) / 1000 - 0.25) : 0;
        racer.body.ceremonyTimer = typeof netPose.ceremony === "number" ? Math.max(0, netPose.ceremony - stale) : 0;
        racer.body.squashStunTimer = typeof netPose.squashStun === "number" ? Math.max(0, netPose.squashStun - stale) : 0;
        racer.body.squashAge = typeof netPose.squashAge === "number" ? netPose.squashAge : 0;
        racer.body.squashRecover = typeof netPose.squashRecover === "number" ? Math.max(0, netPose.squashRecover - stale) : 0;
        if (racer.body.squashStunTimer > 0) {
          racer.body.squashLockX = netPose.x;
          racer.body.squashLockZ = netPose.z;
          racer.body.squashLockY = Number.isFinite(netPose.y) ? netPose.y - squashHoverLift(racer.body) : racer.body.y;
          racer.body.speed = 0;
        }
        if (typeof netPose.s === "number" && Number.isFinite(netPose.s)) racer.body.s = netPose.s;
        this.restoreRemoteKartPresence(racer, netPose);
        if (typeof netPose.clover === "number") racer.body.cloverCount = netPose.clover;
        if (typeof netPose.tireHealth === "number") {
          racer.body.tireHealth = Math.max(0, Math.min(100, netPose.tireHealth));
          refreshTireWear(racer.body, false, this.runtime);
          racer.body.tireSpeedMultiplier = racer.body.tireWearMultiplier;
        }
        if (typeof netPose.tireWearTimer === "number") racer.body.tireWearTimer = Math.max(0, netPose.tireWearTimer);
        {
          const was = racer.body.cloverGraceTimer > 0;
          racer.body.cloverGraceTimer = typeof netPose.cloverGrace === "number" ? Math.max(0, netPose.cloverGrace) : 0;
          if (racer.body.cloverGraceTimer > 0 && !was) racer.body.cloverGraceStarted = true;
        }
        racer.body.cloverGraceCooldown = typeof netPose.cloverGraceCd === "number" ? Math.max(0, netPose.cloverGraceCd) : 0;
        racer.body.kartChargeTimer = typeof netPose.kartCharge === "number" ? Math.max(0, netPose.kartCharge) : 0;
        racer.body.kartChargeMul = racer.body.kartChargeTimer > 0 ? getCharacter(racer.body.characterId).kartChargeMul : 1;
        racer.body.kartChargeCooldown = typeof netPose.kartChargeCd === "number" ? Math.max(0, netPose.kartChargeCd) : 0;
        racer.body.goldShieldTimer = netPose.goldShield ? Math.max(racer.body.goldShieldTimer, 0.25) : 0;
        racer.body.goldShieldCharges = netPose.goldShield ? 1 : 0;
        racer.body.cloverMagnetTimer = netPose.cloverMagnet ? Math.max(racer.body.cloverMagnetTimer, 0.25) : 0;
        racer.body.tireCoolTimer = netPose.tireCool ? Math.max(racer.body.tireCoolTimer, 0.25) : 0;
        tickMeteorDebuffs(racer.body, dt);
        tickStormDebuffs(racer.body, dt);
        if (typeof netPose.badgeSeq === "number" && netPose.badgeSeq !== this.remoteBadgeSeq.get(netPose.id) && typeof netPose.badge === "number" && (netPose.badgeKind === "fast" || netPose.badgeKind === "slow")) {
          this.remoteBadgeSeq.set(netPose.id, netPose.badgeSeq);
          this.overhead?.emit(netPose.id, netPose.badge, netPose.badgeKind, netPose.badgeKind === "fast" ? `+${netPose.badge}%↑` : undefined);
        }
      }
      if (this.isNetDriven(racer.body) || this.state === "FINISH" || (racer.body.isPlayer && isPitLocked(this.state))) {
        racer.body.impactHop = Math.max(0, finiteOrZero(racer.body.impactHop) - dt * 1.75);
        racer.body.impactRoll = finiteOrZero(racer.body.impactRoll) * Math.exp(-6.2 * dt);
        if (Math.abs(racer.body.impactRoll) < 0.05) racer.body.impactRoll = 0;
      }
      this.guardKartBody(racer);
      if (racer.visual.id !== racer.body.characterId) this.rebuildVisual(racer);
      const raised = racer.body.isPlayer ? lift : 0;
      const hop = racer.body.airTime > 0 ? Math.sin((1 - racer.body.airTime / JUMP.airTime) * Math.PI) * 1.35 : 0;
      const finishHop = bullFinishActive(racer.body) ? Math.sin(Math.min(1, racer.body.bullFinishAge / BULL_FINISH_SEC) * Math.PI) * 0.62 : 0;
      const cheer = this.state === "FINISH" && racer.body.isPlayer && this.ceremonyLeft > 0 ? Math.abs(Math.sin(this.time * 9)) * 0.28 : 0;
      const spinSources =
        (racer.body.meteorSpinTimer > 0 ? 1 : 0) |
        (racer.body.airborneTimer > 0 ? 2 : 0) |
        (racer.body.stormStunTimer > 0 ? 4 : 0) |
        (racer.body.spinTimer > 0 ? 8 : 0);
      const newSpin = spinSources & ~(racer.hitSpinSources ?? 0);
      if (newSpin !== 0) {
        this.startHitSpin(racer);
        if (newSpin !== 8 && this.isNetDriven(racer.body)) {
          const hamsterHit = (newSpin & 1) !== 0 || ((newSpin & 2) !== 0 && racer.body.meteorAirborne);
          this.playSkillImpact(racer, hamsterHit ? "hamster" : "tanuki");
        }
      }
      racer.hitSpinSources = spinSources;
      if (racer.body.pitExpressing || racer.body.asleep) racer.hitSpin = 0;
      else if (racer.hitSpin > 0) racer.hitSpin = Math.max(0, racer.hitSpin - this.hitSpinDt);
      const hitU = racer.hitSpin > 0 ? 1 - racer.hitSpin / ITEM_HIT_SPIN_SEC : 0;
      const hitHop = racer.hitSpin > 0 && racer.body.airborneTimer <= 0 ? Math.sin(hitU * Math.PI) * ITEM_HIT_HOP_M : 0;
      const hitYaw = hitSpinAngle(racer.hitSpin);
      let impactKick = 0;
      if (racer.hitImpact) {
        racer.hitImpact = racer.body.pitExpressing || racer.body.asleep ? 0 : Math.max(0, racer.hitImpact - this.hitSpinDt);
        const impactU = 1 - racer.hitImpact / HIT_IMPACT_SEC;
        if (racer.hitImpact > 0) impactKick = Math.cos(impactU * Math.PI * 1.5) * (1 - impactU) * (1 - impactU);
      }
      const impactSide = racer.hitImpactSide ?? 1;
      const meteorAir = racer.body.meteorAirborne && racer.body.airborneTimer > 0;
      const bullAir = racer.body.bullAirborne && racer.body.airborneTimer > 0;
      const safeAir = meteorAir || bullAir;
      const stormLift = finiteOrZero(meteorAir ? meteorAirborneLift(racer.body) : bullAir ? bullAirborneLift(racer.body) : racer.body.airborneTimer > 0 ? racer.body.airborneHeight : 0);
      const stormUp = this.stormLiftAxis(racer.body);
      if (racer.body.airborneLanded) {
        racer.body.airborneLanded = false;
        this.drivingVfx.landDust(racer.body.x, racer.body.y, racer.body.z);
      }
      const parked = USE_BLACKHOLE_PIT_TUNNEL && racer.body.isPlayer && isPitExpress(this.state);
      const onLoop = racer.body.loopLocked || inIceLoopRail(this.runtime, racer.body.s);
      const surfaceLift = racer.body.flying || racer.body.airTime > 0 || onLoop ? 0 : ROAD_SURFACE_LIFT;
      let pose = racer.body.isPlayer ? this.chasePose() : racer.body;
      if (!finitePose(pose) || !Number.isFinite(pose.pitch)) pose = this.safeKartPose(racer);
      const targetY = pose.y + raised + hop + finishHop + surfaceLift - racer.landDip;
      const rollDeg = racer.body.mode === "DRIFTING" ? VISUAL_ROLL_DRIFT_DEG : VISUAL_ROLL_STEER_DEG;
      const targetPitch = pose.pitch - racer.willy;
      const ground = frameAt(this.runtime, racer.body.s);
      const roadBank = onLoop ? 0 : (ground.bank ?? 0);
      const targetRoll =
        racer.body.steerVisual * ((rollDeg * Math.PI) / 180) +
        (racer.body.impactRoll * Math.PI) / 180 +
        racer.body.iceSlideYaw * 0.25 +
        roadBank;
      racer.willy += (0 - racer.willy) * (1 - Math.exp(-7 * dt));
      racer.landDip += (0 - racer.landDip) * (1 - Math.exp(-9 * dt));
      if (racer.body.flying || racer.body.airTime > 0) racer.trickSpin += dt * Math.PI * 2 * 0.85;
      else racer.trickSpin += (0 - racer.trickSpin) * (1 - Math.exp(-10 * dt));
      const groundedVisual = !racer.body.flying && racer.body.airTime <= 0 && !onLoop;
      if (!finite3(racer.visY, racer.visPitch, racer.visRoll)) racer.visReady = false;
      if (!racer.visReady) {
        racer.visY = targetY;
        racer.visPitch = targetPitch;
        racer.visRoll = targetRoll;
        racer.visReady = true;
      } else {
        racer.visY += (targetY - racer.visY) * (1 - Math.exp(-SUSPENSION_Y_LAMBDA * dt));
        racer.visPitch += (targetPitch - racer.visPitch) * (1 - Math.exp(-SUSPENSION_PITCH_LAMBDA * dt));
        racer.visRoll += (targetRoll - racer.visRoll) * (1 - Math.exp(-SUSPENSION_ROLL_LAMBDA * dt));
      }
      const rawSquash = this.kartSquashScale(racer);
      const squashY = Number.isFinite(rawSquash) && rawSquash > 0 ? Math.max(0.12, rawSquash) : 1;
      const squashLift = 0;
      if (!parked && onLoop) {
        const loopFrame = iceLoopFrameAt(this.runtime, racer.body.s);
        const upX = loopFrame?.nx ?? racer.body.loopUpX;
        const upY = loopFrame?.ny ?? racer.body.loopUpY;
        const upZ = loopFrame?.nz ?? racer.body.loopUpZ;
        const lift = 0.04 + hitHop + finishHop + racer.body.impactHop * 0.85 + cheer + squashLift + stormLift;
        racer.visual.root.position.set(
          pose.x + upX * lift,
          pose.y + upY * lift,
          pose.z + upZ * lift,
        );
      } else if (!parked) {
        racer.visual.root.position.set(
          pose.x + stormUp.x * stormLift,
          racer.visY + hitHop + racer.body.impactHop * 0.85 + cheer + squashLift + stormUp.y * stormLift,
          pose.z + stormUp.z * stormLift,
        );
      }
      const impactSquash = squashY < 0.99 ? 0 : finiteOrZero(impactKick);
      const root = racer.visual.root;
      if (squashY === 1 && impactSquash === 0) root.scale.set(1, 1, 1);
      else root.scale.set(1 + impactSquash * 0.16, squashY * (1 - impactSquash * 0.22), 1 + impactSquash * 0.08);
      if (!finite3(root.scale.x, root.scale.y, root.scale.z) || root.scale.x <= 0 || root.scale.y <= 0 || root.scale.z <= 0) root.scale.set(1, 1, 1);
      if (!finite3(root.position.x, root.position.y, root.position.z)) {
        const safe = this.safeKartPose(racer);
        root.position.set(safe.x, safe.y + ROAD_SURFACE_LIFT, safe.z);
        racer.visReady = false;
      }
      this.syncBlob(racer, ground.y);
      if (!parked) {
        if (onLoop) this.applyLoopKartPose(racer, racer.visRoll);
        else {
          const airAge = racer.body.airborneTimer > 0 && !safeAir ? racer.body.airborneAge : 0;
          const meteorU = meteorAir ? meteorAirborneProgress(racer.body) : bullAir ? bullAirborneProgress(racer.body) : 0;
          const meteorArc = Math.sin(meteorU * Math.PI);
          const meteorSpin = safeAir ? Math.PI * 2 * (meteorU * meteorU * (3 - 2 * meteorU)) * impactSide : hitYaw;
          const yawNow = pose.yaw + (racer.body.flying || racer.body.airTime > 0 ? racer.trickSpin : 0) + meteorSpin;
          const tumblePitch = safeAir ? -(0.5 + Math.sin(meteorU * Math.PI * 3) * 0.12) * meteorArc : airAge > 0 ? Math.sin(airAge * 11.2) * 0.34 : 0;
          const tumbleRoll = safeAir ? Math.sin(meteorU * Math.PI * 2) * 0.45 * meteorArc : airAge > 0 ? Math.cos(airAge * 13.1) * 0.38 : 0;
          const pitchLimit = groundedVisual ? 0.95 : 0.72;
          const pitchNow = Math.max(-pitchLimit, Math.min(pitchLimit, racer.visPitch + tumblePitch - impactSquash * 0.16));
          const rollNow = Math.max(-0.72, Math.min(0.72, racer.visRoll + tumbleRoll + impactSquash * 0.24 * impactSide));
          if (safeAir || racer.body.flying || racer.body.airTime > 0) {
            racer.visual.root.rotation.y = yawNow;
            racer.visual.root.rotation.x = pitchNow;
            racer.visual.root.rotation.z = rollNow;
          } else {
            this.poseEuler.set(pitchNow, yawNow, rollNow, "YXZ");
            this.poseQuat.setFromEuler(this.poseEuler);
            racer.visual.root.quaternion.slerp(this.poseQuat, 1 - Math.exp(-SUSPENSION_ROLL_LAMBDA * dt));
          }
        }
        if (racer.body.loopLocked && (racer.body.airborneTimer > 0 || racer.body.stormStunTimer > 0)) {
          const airAge = racer.body.airborneAge;
          if (safeAir) {
            const u = meteorAir ? meteorAirborneProgress(racer.body) : bullAirborneProgress(racer.body);
            const arc = Math.sin(u * Math.PI);
            this.loopTumbleE.set(-0.5 * arc, Math.PI * 2 * (u * u * (3 - 2 * u)) * impactSide, Math.sin(u * Math.PI * 2) * 0.45 * arc);
          } else {
            this.loopTumbleE.set(
              racer.body.airborneTimer > 0 ? Math.sin(airAge * 11.2) * 0.34 : 0,
              hitYaw,
              racer.body.airborneTimer > 0 ? Math.cos(airAge * 13.1) * 0.38 : 0,
            );
          }
          this.loopTumbleQ.setFromEuler(this.loopTumbleE);
          racer.visual.root.quaternion.multiply(this.loopTumbleQ);
        }
      }
      const q = root.quaternion;
      if (!finite3(q.x, q.y, q.z) || !Number.isFinite(q.w) || q.lengthSq() < 1e-6) {
        root.rotation.set(0, finiteOrZero(pose.yaw), 0, "YXZ");
        racer.visReady = false;
      }
      if (!parked && root.parent !== this.scene) this.scene.add(root);
      else if (parked && this.blackhole && root.parent !== this.blackhole.kartAnchor) {
        this.blackholeHome = this.scene;
        this.blackhole.kartAnchor.add(root);
        root.position.set(0, 0, 0);
        root.rotation.set(0, 0, 0);
      }
      if (!local) this.restoreRemoteKartPresence(racer, netPose);
      const fxActive = spinSources !== 0 || racer.hitSpin > 0 || (racer.hitImpact ?? 0) > 0 || squashY !== 1 || racer.body.flying || racer.body.airTime > 0;
      if (racer.visualFxActive && !fxActive) this.restoreRacerVisual(racer);
      racer.visualFxActive = fxActive;
      const farFx = !racer.body.isPlayer && this.camera.position.distanceToSquared(racer.visual.root.position) > 55 * 55;
      if ((racer.body.driftTierFlash === 1 || racer.body.driftTierFlash === 2 || racer.body.driftTierFlash === 3) && !racer.body.isPlayer && !farFx) {
        this.drivingVfx.flashTier(racer.body.x, racer.body.y, racer.body.z, racer.body.driftTierFlash);
      }
      const boostingNow =
        racer.body.mode === "DRIFT_BOOST" ||
        racer.body.itemBoostTimer > 0 ||
        racer.body.pitBoostElapsed > 0 ||
        racer.body.pitMergeBoostElapsed > 0 ||
        racer.body.stairBoostTimer > 0 ||
        racer.body.startBoostElapsed > 0 ||
        racer.body.landBoostTimer > 0 ||
        racer.body.kartChargeTimer > 0;
      const fxKart = this.drivingFxKart;
      fxKart.id = racer.body.id;
      fxKart.x = racer.body.x;
      fxKart.y = racer.body.y;
      fxKart.z = racer.body.z;
      fxKart.yaw = racer.body.yaw;
      fxKart.speed = racer.body.speed;
      fxKart.drifting = racer.body.mode === "DRIFTING" || Math.abs(racer.body.iceSlideYaw) > 0.16;
      fxKart.boosting = boostingNow || racer.body.hyperTurboTimer > 0;
      fxKart.hyper = racer.body.hyperTurboTimer > 0;
      fxKart.chargeTier = racer.body.driftChargeTier;
      fxKart.local = racer.body.isPlayer;
      fxKart.skipFx = farFx;
      this.drivingVfx.syncKart(fxKart, dt);
      const itemKart = this.itemFxKart;
      itemKart.id = racer.body.id;
      itemKart.x = racer.body.x;
      itemKart.y = racer.visY + hitHop + (safeAir ? stormLift : 0);
      itemKart.z = racer.body.z;
      itemKart.yaw = racer.body.yaw;
      itemKart.clovers = racer.body.isPlayer ? this.clovers : racer.body.cloverCount;
      itemKart.shield = racer.body.roseShield > 0 || racer.body.bumperTimer > 0;
      itemKart.emblem = this.kartEmblem(racer);
      this.itemVfx.syncKart(itemKart);
      const glow = racer.body.isPlayer && inTunnel(this.runtime, racer.body.s);
      racer.visual.headLight.intensity = !isLowPowerGpu() && glow ? 7 : 0;
      const kartLights = racer.body.isPlayer && !isLowPowerGpu();
      racer.visual.boostLight.visible = kartLights;
      racer.visual.headLight.visible = kartLights;
      for (const bulb of racer.visual.headBulbs) {
        const material = bulb.material as THREE.MeshStandardMaterial;
        material.emissiveIntensity = glow ? 2.6 : 0.05;
      }
      const tire = tireView(racer.body);
      const feel: KartFeel = {
        tirePercent: tire.tireConditionPercent,
        boosting: racer.body.mode === "DRIFT_BOOST" || racer.body.itemBoostTimer > 0 || racer.body.pitBoostElapsed > 0 || racer.body.pitMergeBoostElapsed > 0 || racer.body.stairBoostTimer > 0,
        express: racer.body.isPlayer && isPitExpress(this.state),
        surface: roadSurface(this.trackId, racer.body.s / this.runtime.length, this.runtime),
        rose: racer.body.roseTimer > 0,
        driftLeft: racer.body.driftTimer,
        driftChargeTier: racer.body.driftChargeTier,
        impactHop: racer.body.impactHop,
        impactRoll: racer.body.impactRoll,
        impactWobble: racer.hitSpin > 0 ? 0.14 : racer.body.scrape * 0.08,
        flying: racer.body.flying,
        overtake: this.time < racer.overtakeUntil,
        jumped: racer.body.airTime > 0 || racer.body.flying,
        ceremony: racer.body.ceremonyTimer > 0 ? bullCeremonyRaise(BULL_CEREMONY_SEC - racer.body.ceremonyTimer, BULL_CEREMONY_SEC) : 0,
        skipFx: farFx,
        hideWheels: racer.body.isPlayer && this.service?.kind === "tire" && this.service.time >= 0.85 && this.service.time < 1.45,
      };
      for (const spin of racer.visual.spins) spin.visible = !feel.hideWheels;
      updateKartVisual(
        racer.visual,
        dt,
        racer.body.steerVisual,
        racer.body.speed,
        racer.body.mode,
        squashLocked(racer.body) || racer.body.squashRecover > 0 ? 0 : racer.body.scrape,
        this.time,
        tire.tone === "bad",
        racer.body.airTime > 0 ? 1 : 0,
        feel,
      );
    }
    this.syncGhostKart();
    this.syncPitCinema();
    this.syncPitCinemaHide();
    this.syncPitIsolationView();
    this.dropSkids(dt);
    updatePitCrews(this.crews, this.time, this.crewService);
    if (!this.view) return;
    for (const balloon of this.view.balloons) {
      const base = Number(balloon.userData.baseY ?? balloon.position.y);
      balloon.position.y = base + Math.sin(this.time * 1.6 + base) * 0.2;
    }
    this.view.flags.forEach((flag, index) => {
      flag.rotation.z = Math.sin(this.time * 3 + index) * 0.18;
    });
    const pitGuideKart = this.player().body;
    setPitPortalSpent(pitUsedThisLap(pitGuideKart));
    let pitGuideOn = false;
    if (this.runtime.def.id === "ice" && pitGuideKart.tireHealth <= 30) {
      const length = this.runtime.length;
      pitGuideOn = this.runtime.pitLanes.some((pitLane) => {
        const mouthS = pitLane.entryTrackT * length - pitLane.approachLength;
        const toMouth = (mouthS - pitGuideKart.s + length) % length;
        return toMouth <= 150 || (pitGuideKart.s - mouthS + length) % length <= pitLane.approachLength + 4;
      });
    }
    setIcePitGuideActive(pitGuideOn);
    this.view.update(this.time, this.camera);
    this.tutorialGuides?.update(this.time, pitGuideKart);
    if (this.tutorialProps) {
      this.tutorialProps.update(dt, this.time, pitGuideKart, brakeGuarding(pitGuideKart));
      const dummyRacer = this.racers.find((racer) => racer.body.tutorialDummy && !racer.body.asleep);
      this.tutorialProps.updateDummy(dummyRacer?.body ?? null, dummyRacer?.body.cloverCount ?? 0, this.time);
    }
    this.pickups?.update(this.time, dt, this.camera.position.x, this.camera.position.z);
    this.hazards?.update(this.raceTime, dt, this.time);
    this.tutorialHazards?.update(dt, this.time);
    this.resolveTutorialHazards();
    this.syncRewardVfx();
    this.updateLamps();
    const player = this.player();
    const sunReach = 52;
    this.sun.position.set(
      player.body.x + this.hdriSunDir.x * sunReach,
      player.body.y + Math.max(18, this.hdriSunDir.y * sunReach),
      player.body.z + this.hdriSunDir.z * sunReach,
    );
    this.sun.target.position.set(player.body.x, player.body.y + 0.6, player.body.z);
    this.sun.target.updateMatrixWorld();
    if (this.renderer.shadowMap.enabled) {
      this.shadowTick += 1;
      this.renderer.shadowMap.needsUpdate = this.shadowTick % 2 === 0;
    }
    this.rim.position.set(player.body.x - 12, player.body.y + 7, player.body.z - 14);
    this.rim.target.position.set(player.body.x, player.body.y + 0.8, player.body.z);
    this.rim.target.updateMatrixWorld();
  }

  private dropSkids(dt: number): void {
    this.skids.update(dt);
    this.impacts.update(dt);
    this.speedLines.update(dt);
    this.drivingVfx.update(dt);
    this.itemVfx.update(dt, this.time);
  }

  private noteImpact(body: KartBody): void {
    this.impacts.burst(body.impactX || body.x, body.y, body.impactZ || body.z, Math.sin(body.yaw), Math.cos(body.yaw));
    if (body.impactStrength >= 0.55) this.speedLines.impact(SPEED_LINES_IMPACT_SEC);
  }

  private resetChaseAfterPit(): void {
    this.snapCam = true;
    if (this.runtime.def.id !== "ice") return;
    this.impactContact = false;
    this.wasRearView = false;
    this.loopCamUp.set(0, 1, 0);
    this.camera.up.set(0, 1, 0);
    const body = this.player().body;
    this.pitChaseHold = 0.45;
    this.cameraYaw = body.yaw;
    this.logicalHeadingYaw = body.yaw;
    this.playerPoseReady = true;
    this.prevPlayer.x = body.x;
    this.prevPlayer.y = body.y;
    this.prevPlayer.z = body.z;
    this.prevPlayer.yaw = body.yaw;
    this.prevPlayer.pitch = body.pitch;
    const fx = Math.sin(body.yaw);
    const fz = Math.cos(body.yaw);
    this.forward.set(fx, 0, fz);
    this.camera.position.set(body.x - fx * CHASE_CAM_DIST, body.y + CHASE_CAM_HEIGHT, body.z - fz * CHASE_CAM_DIST);
    this.lookTarget.set(body.x + fx * CAM_LOOK_FORWARD, body.y + CAM_LOOK_LIFT, body.z + fz * CAM_LOOK_FORWARD);
    this.cameraY = this.camera.position.y;
    this.lookY = this.lookTarget.y;
    this.camera.lookAt(this.lookTarget);
  }

  private resolveLogicalHeading(body: KartBody, poseYaw: number): number {
    if (this.snapCam || body.spinTimer <= 0) this.logicalHeadingYaw = poseYaw;
    this.cameraYaw = this.logicalHeadingYaw;
    if (this.snapCam) this.impactContact = false;
    return this.logicalHeadingYaw;
  }

  private chaseCamHeight(poseY: number, pitch: number): number {
    return poseY + CHASE_CAM_HEIGHT + Math.max(0, Math.sin(pitch)) * CAM_UPHILL_LIFT;
  }

  private cameraGroundY(x: number, z: number, body: KartBody): number {
    if (body.flying) return projectNear(this.runtime, x, z, body.s, frameAt(this.runtime, body.s).y).frame.y;
    const pitY = pitSurfaceY(this.runtime, x, z, body.s, body.y);
    if (pitY !== null) return pitY;
    return projectNear(this.runtime, x, z, body.s, body.y).frame.y;
  }

  private clampChaseCameraY(body: KartBody, dt = 1 / 60): void {
    const floor = this.cameraGroundY(this.camera.position.x, this.camera.position.z, body) + CAM_GROUND_CLEARANCE;
    this.cameraY = this.camera.position.y;
    if (this.cameraY < floor) {
      const follow = 1 - Math.exp(-CAM_Y_FOLLOW_K * dt);
      this.cameraY += (floor - this.cameraY) * Math.max(follow, 0.35);
      this.camera.position.y = this.cameraY;
    }
  }

  private updateCamera(dt: number): void {
    const body = this.player().body;
    if (isPitCutscene(this.state)) return;
    const warp = this.warpFrame();
    if (warp && this.blackhole) {
      this.camera.position.copy(this.blackhole.camera.position);
      this.camera.quaternion.copy(this.blackhole.camera.quaternion);
      this.camera.up.copy(this.blackhole.camera.up);
      this.fov = warp.fov;
      this.camera.fov = horizontalFov(this.fov, this.camera.aspect);
      this.camera.updateProjectionMatrix();
      return;
    }
    const pitting = isPitLocked(this.state);
    const pose = this.chasePose();
    if (!pitting && (body.loopLocked || inIceLoopRail(this.runtime, body.s))) {
      this.updateLoopCamera(body, pose, dt);
      return;
    }
    if (!finite3(this.loopCamUp.x, this.loopCamUp.y, this.loopCamUp.z)) this.loopCamUp.set(0, 1, 0);
    this.loopCamUp.lerp(this.worldUp, 1 - Math.exp(-8 * dt)).normalize();
    this.camera.up.copy(this.loopCamUp);
    if (this.state === "RACING" && this.introLeft > 0) {
      this.introLeft = Math.max(0, this.introLeft - dt);
      const u = 1 - this.introLeft / INTRO_CAM_SEC;
      const ease = u * u * (3 - 2 * u);
      const orbit = pose.yaw + Math.PI * ease;
      const dist = 3.4 + ease * (CHASE_CAM_DIST - 3.4);
      const height = 1.35 + ease * (CHASE_CAM_HEIGHT - 1.35);
      this.camera.position.set(pose.x + Math.sin(orbit) * dist, pose.y + height, pose.z + Math.cos(orbit) * dist);
      this.lookTarget.set(pose.x, pose.y + 0.85, pose.z);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.lookTarget);
      this.snapCam = this.introLeft <= 0;
      return;
    }
    if (this.state === "FINISH" && this.ceremonyLeft > 0) {
      this.ceremonyLeft = Math.max(0, this.ceremonyLeft - dt);
      const orbit = pose.yaw + Math.PI * 0.72 + (CEREMONY_SEC - this.ceremonyLeft) * 0.55;
      this.camera.position.set(pose.x + Math.sin(orbit) * 4.6, pose.y + 1.7, pose.z + Math.cos(orbit) * 4.6);
      this.lookTarget.set(pose.x, pose.y + 0.9, pose.z);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.lookTarget);
      return;
    }
    this.resolveLogicalHeading(body, pose.yaw);
    const rear = this.rearViewActive();
    if (this.wasRearView !== rear) this.snapCam = true;
    this.wasRearView = rear;
    const viewYaw = rear ? pose.yaw : this.cameraYaw;
    this.forward.set(Math.sin(viewYaw), 0, Math.cos(viewYaw));
    this.left.set(this.forward.z, 0, -this.forward.x);
    if (pitting) {
      const hub = this.runtime.pitHub;
      const bay = hub?.bays.find((item) => item.id === this.activePit);
      const fx = bay?.forwardX ?? Math.sin(body.yaw);
      const fz = bay?.forwardZ ?? Math.cos(body.yaw);
      const sx = fz;
      const sz = -fx;
      const side = this.service?.kind === "character" ? 2.4 : 2.7;
      const ahead = this.service?.kind === "tire" ? 5.4 : 5.8;
      const x = hub && bay ? hub.center.x + (bay.x - hub.center.x) : body.x;
      const y = bay?.y ?? body.y;
      const z = hub && bay ? hub.center.z + (bay.z - hub.center.z) : body.z;
      this.desired.set(x + fx * ahead + sx * side, y + 3.35, z + fz * ahead + sz * side);
      this.look.set(x, y + 0.15, z);
      if (this.service?.kind === "character") {
        this.look.x += sx * 0.35;
        this.look.z += sz * 0.35;
        if (this.service.time > 1.15 && this.service.time < 1.4) {
          this.fov = Math.min(this.fov, CAM_BASE_FOV - 4);
        }
      }
    } else if (rear) {
      this.desired.set(body.x, body.y + REAR_CAM_HEIGHT, body.z);
      this.desired.addScaledVector(this.forward, REAR_CAM_DIST);
      this.clampRearCamera(body);
      this.look.set(body.x, body.y + 1.15, body.z);
      this.look.addScaledVector(this.forward, -REAR_LOOK_AHEAD);
      this.camera.position.copy(this.desired);
      this.lookTarget.copy(this.look);
      this.cameraY = this.desired.y;
      this.lookY = this.look.y;
    } else {
      const back = CHASE_CAM_DIST;
      const height = this.chaseCamHeight(pose.y, this.cameraPitch);
      this.desired.set(pose.x, height, pose.z);
      this.desired.addScaledVector(this.forward, -back);
      this.look.set(pose.x, pose.y + CAM_LOOK_LIFT, pose.z);
      this.look.addScaledVector(this.forward, CAM_LOOK_FORWARD);
      this.camera.position.x = this.desired.x;
      this.camera.position.z = this.desired.z;
      const yFollow = this.snapCam ? 1 : 1 - Math.exp(-CAM_Y_FOLLOW_K * dt);
      this.camera.position.y += (this.desired.y - this.camera.position.y) * yFollow;
      this.cameraY = this.camera.position.y;
      this.lookY += ((this.look.y - this.lookY) * (this.snapCam ? 1 : 1 - Math.exp(-CAM_LOOK_Y_K * dt)));
      this.lookTarget.copy(this.look);
      this.lookTarget.y = this.lookY;
    }
    if (pitting) {
      if (this.snapCam) {
        this.camera.position.copy(this.desired);
        this.lookTarget.copy(this.look);
        this.snapCam = false;
      } else {
        this.camera.position.lerp(this.desired, 1 - Math.exp(-CAM_FOLLOW_K * dt));
        this.lookTarget.lerp(this.look, 1 - Math.exp(-CAM_LOOK_K * dt));
      }
    }
    const camFollow = 1 - Math.exp(-CAM_Y_FOLLOW_K * dt);
    this.cameraPitch += (pose.pitch - this.cameraPitch) * camFollow;
    this.cameraRoll += (this.player().visRoll * 0.42 - this.cameraRoll) * camFollow;
    if (!pitting && !rear) this.enforceChaseRig(pose, body, dt);
    if (this.pitChaseHold > 0) this.pitChaseHold = Math.max(0, this.pitChaseHold - dt);
    this.guardLookTarget(pose);
    if (!pitting && !rear) {
      const wantLookY = pose.y + CAM_LOOK_LIFT + this.safeAirLift(body) * 0.3;
      this.lookY += (wantLookY - this.lookY) * (1 - Math.exp(-CAM_LOOK_Y_K * dt));
      this.lookTarget.set(pose.x, this.lookY, pose.z);
      this.lookTarget.addScaledVector(this.forward, CAM_LOOK_FORWARD);
    }
    this.snapCam = false;
    const ultCam = ultimateActive(body) || this.time < this.ultShakeUntil;
    if (ultCam && this.itemShake > 0) {
      this.itemShake = Math.max(0, this.itemShake - dt);
      const amp = 0.07 * (this.itemShake / ITEM_HIT_SHAKE_SEC);
      this.camera.position.x += Math.sin(this.time * 68) * amp;
      this.camera.position.y += Math.cos(this.time * 61) * amp * 0.35;
    } else if (this.itemShake > 0) {
      this.itemShake = Math.max(0, this.itemShake - dt);
    }
    if (this.time < this.ultShakeUntil) {
      this.camera.position.x += Math.sin(this.time * 74) * 0.05;
      this.camera.position.y += Math.cos(this.time * 69) * 0.03;
    }
    if (ultCam && !isPitCutscene(this.state) && this.state !== "FINISH" && this.state !== "MENU") {
      const shake = this.camShake.update(dt);
      this.camera.position.x += shake.x;
      this.camera.position.y += shake.y;
      this.camera.position.z += shake.z;
    } else {
      this.camShake.update(dt);
    }
    if (this.hitMicroShake > 0) {
      this.hitMicroShake = Math.max(0, this.hitMicroShake - dt);
      if (this.state === "RACING" && !pitting) {
        const k = this.hitMicroShake / HIT_MICRO_SHAKE_SEC;
        const amp = 0.09 * k * k;
        this.camera.position.x += Math.sin(this.time * 95) * amp;
        this.camera.position.y += Math.cos(this.time * 83) * amp * 0.6;
      }
    }
    if (!pitting && !rear) this.clampChaseCameraY(body, dt);
    const cam = this.camera.position;
    const aim = this.lookTarget;
    if (!finite3(cam.x, cam.y, cam.z) || !finite3(aim.x, aim.y, aim.z) || !finite3(this.forward.x, this.forward.y, this.forward.z)) {
      const safe = this.safeKartPose(this.player());
      this.logicalHeadingYaw = safe.yaw;
      this.cameraYaw = safe.yaw;
      this.forward.set(Math.sin(safe.yaw), 0, Math.cos(safe.yaw));
      cam.set(safe.x - this.forward.x * CHASE_CAM_DIST, safe.y + CHASE_CAM_HEIGHT, safe.z - this.forward.z * CHASE_CAM_DIST);
      aim.set(safe.x + this.forward.x * CAM_LOOK_FORWARD, safe.y + CAM_LOOK_LIFT, safe.z + this.forward.z * CAM_LOOK_FORWARD);
      this.cameraY = cam.y;
      this.lookY = aim.y;
      this.loopCamUp.set(0, 1, 0);
    }
    this.camera.up.set(
      this.left.x * Math.sin(this.cameraRoll),
      Math.cos(this.cameraRoll),
      this.left.z * Math.sin(this.cameraRoll),
    );
    this.camera.lookAt(this.lookTarget);
    this.fadeOccluders();
    const expressing = isPitExpress(this.state);
    const boosting = body.mode === "DRIFT_BOOST" || body.itemBoostTimer > 0 || body.pitBoostElapsed > 0 || body.pitMergeBoostElapsed > 0 || body.stairBoostTimer > 0 || body.startBoostElapsed > 0 || body.landBoostTimer > 0 || expressing;
    const punch = pitting && this.service?.kind === "character" && this.service.time > 1.15 && this.service.time < 1.4;
    const expressFov = CAMERA.fov + 9;
    const cruiseFov = CAMERA.fov;
    const bearUlt = body.characterId === "bear" && ultimateActive(body);
    const ultFov = ultimateActive(body) && !bearUlt ? CAMERA.fov + ULTIMATE_VFX.fovAdd : cruiseFov;
    let targetFov = punch ? CAM_BASE_FOV - 4 : expressing ? expressFov : ultimateActive(body) && !bearUlt ? ultFov : cruiseFov;
    if (this.bearCamAge >= 0) {
      const prevCam = this.bearCamAge;
      this.bearCamAge += dt;
      const t = this.bearCamAge;
      if (t < 0.2) targetFov = CAMERA.fov - 4 * (t / 0.2);
      else if (t < 0.35) targetFov = CAMERA.fov - 4;
      else if (t < 0.85) targetFov = CAMERA.fov + 8 * (1 - (t - 0.35) / 0.5);
      else targetFov = cruiseFov;
      if (prevCam < 0.35 && t >= 0.35) this.fov = CAMERA.fov + 8;
      if (t >= 1.2) this.bearCamAge = -1;
    }
    if (this.hamsterGiantCamAge >= 0) {
      this.hamsterGiantCamAge += dt;
      const t = this.hamsterGiantCamAge;
      const giantPunch = t < 0.18 ? 9 : 9 * Math.max(0, 1 - (t - 0.18) / 0.42);
      targetFov += giantPunch;
      if (t < 0.05) this.fov += 9;
      if (t >= 0.62) this.hamsterGiantCamAge = -1;
    }
    if (this.bullCamAge >= 0) {
      this.bullCamAge += dt;
      const t = this.bullCamAge;
      const bullPunch = t < 0.12 ? 7 : 7 * Math.max(0, 1 - (t - 0.12) / 0.38);
      targetFov += bullPunch;
      if (t < 0.04) this.fov += 7;
      if (t >= 0.52) this.bullCamAge = -1;
    }
    if (ultimateActive(body) || this.bearCamAge >= 0 || this.hamsterGiantCamAge >= 0 || this.bullCamAge >= 0 || expressing || punch) {
      this.fov += (targetFov - this.fov) * (1 - Math.exp(-BOOST_FOV_LAMBDA * dt));
    } else {
      this.fov = cruiseFov;
    }
    if (boosting && !this.prevBoostFx) {
      const color = body.pitBoostElapsed > 0 || expressing ? 0x00e5ff : body.startBoostElapsed > 0 ? 0xff9f1c : 0xff5a3a;
      this.drivingVfx.shockwave(body.x, body.y, body.z, body.yaw, color);
      this.player().willy = (WILLY_PITCH_DEG * Math.PI) / 180;
    }
    this.prevBoostFx = boosting;
    if (!Number.isFinite(this.fov)) this.fov = CAMERA.fov;
    this.camera.fov = horizontalFov(this.fov, this.camera.aspect);
    this.camera.updateProjectionMatrix();
    if (!pitting && !rear && this.state === "RACING" && this.camera.aspect < 1) {
      this.framePortraitKart(pose.x, pose.y + this.safeAirLift(body) * 0.55, pose.z, -this.forward.x, -this.forward.z);
    }
  }

  private measurePortraitDash(): number {
    const now = performance.now();
    if (this.portraitDashAt >= 0 && now - this.portraitDashAt < 500) return this.portraitDashTop;
    const dash = this.hud?.dash;
    const height = this.stage.clientHeight;
    if (!dash || height < 2 || dash.offsetHeight <= 0) return this.portraitDashTop;
    this.portraitDashAt = now;
    this.portraitDashTop = Math.max(0, Math.min(1, dash.offsetTop / height));
    return this.portraitDashTop;
  }

  /** Tilts the portrait chase camera down so the kart's lower edge stays above the dashboard. */
  private framePortraitKart(x: number, y: number, z: number, backX: number, backZ: number): void {
    const camera = this.camera;
    const limit = Math.max(PORTRAIT_KART_MIN_SCREEN_Y, Math.min(PORTRAIT_KART_MAX_SCREEN_Y, this.measurePortraitDash() - PORTRAIT_KART_CLEARANCE));
    camera.updateMatrixWorld();
    _portraitPoint.set(x + backX * PORTRAIT_KART_REAR_M, y, z + backZ * PORTRAIT_KART_REAR_M).applyMatrix4(camera.matrixWorldInverse);
    if (!finite3(_portraitPoint.x, _portraitPoint.y, _portraitPoint.z) || _portraitPoint.z > -0.1) return;
    const current = Math.atan2(_portraitPoint.y, -_portraitPoint.z);
    const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const wanted = Math.atan((1 - 2 * limit) * halfTan);
    const tilt = Math.min(PORTRAIT_MAX_PITCH_RAD, wanted - current);
    if (tilt > 0) camera.rotateX(-tilt);
  }

  private updateHud(): void {
    const body = this.player().body;
    const laps = this.runtime.def.laps;
    const lap = Math.min(laps, body.lapsCompleted + 1);
    const tire = tireView(body);
    const expressing = isPitExpress(this.state);
    const boosting = body.mode === "DRIFT_BOOST" || body.itemBoostTimer > 0 || body.pitBoostElapsed > 0 || body.pitMergeBoostElapsed > 0 || body.stairBoostTimer > 0 || body.kartChargeTimer > 0 || body.cloverGraceTimer > 0 || expressing;
    const rawKmh = body.speed * HUD_KMH_PER_MPS;
    const cruiseNow = DRIVE_SPEED * getCharacter(body.characterId).speed * this.runtime.def.speedMul * body.tireWearMultiplier * HUD_KMH_PER_MPS;
    const kmh = !boosting && body.tireHealth >= 99.5 && Math.abs(rawKmh - cruiseNow) < 0.55
      ? Math.round(cruiseNow)
      : Math.round(rawKmh);
    const floorKmh = cruiseFloorKmh(body, this.runtime);
    const cruiseKmh = Math.max(
      floorKmh,
      DRIVE_SPEED * getCharacter(body.characterId).speed * this.runtime.def.speedMul * body.tireWearMultiplier * HUD_KMH_PER_MPS,
    );
    const atFloor = cruiseKmh <= floorKmh + 0.05 && body.tireHealth < 99.5;
    const wearPct = Math.round((1 - body.tireWearMultiplier) * 1000) / 10;
    let speedTag = "";
    let speedTone: "fast" | "slow" | "min" | "" = "";
    if (pitExitBuffActive(body)) {
      speedTag = "+30%";
      speedTone = "fast";
    } else if (body.kartChargeTimer > 0) {
      speedTag = `🐂 돌파 가속! +${Math.round((getCharacter(body.characterId).kartChargeMul - 1) * 100)}%`;
      speedTone = "fast";
    } else if (body.cloverGraceTimer > 0) {
      speedTag = "▲ +20%";
      speedTone = "fast";
    } else if (boosting) {
      speedTag = body.mode === "DRIFT_BOOST" ? `▲ +${Math.round((DRIFT.boostMul - 1) * 100)}%` : "▲ UP";
      speedTone = "fast";
    } else if (atFloor) {
      speedTag = `▼ MIN ${Math.round(floorKmh)}`;
      speedTone = "min";
    } else if (wearPct > 0) {
      speedTag = `▼ -${wearPct}%`;
      speedTone = "slow";
    } else if (body.mode === "DRIFTING") {
      speedTag = "▼ -20%";
      speedTone = "slow";
    }
    const latestNote = body.speedNotes[0];
    if (this.time < this.decayBannerUntil && this.decayBanner.length > 0) {
      const text = this.decayBanner.startsWith("▼") ? this.decayBanner : `▼ ${this.decayBanner}`;
      if (text !== this.speedDeltaHold) {
        this.speedDeltaHold = text;
        this.speedDeltaHoldKind = "slow";
        this.speedDeltaUntil = this.time + 1.4;
        this.speedDeltaSeq += 1;
      }
    } else if (latestNote && !(pitExitBuffActive(body) && latestNote.kind === "fast") && latestNote.note !== "타이어 -10%") {
      let text = latestNote.note
        ?? (latestNote.kind === "fast" ? `▲ 속도 +${latestNote.percent}%` : `▼ 속도 -${latestNote.percent}%`);
      if (!text.startsWith("▲") && !text.startsWith("▼") && !text.startsWith("🐂")) {
        text = `${latestNote.kind === "fast" ? "▲" : "▼"} ${text}`;
      }
      if (text !== this.speedDeltaHold || this.time >= this.speedDeltaUntil) {
        this.speedDeltaHold = text;
        this.speedDeltaHoldKind = latestNote.kind;
        this.speedDeltaUntil = this.time + 1.2;
        this.speedDeltaSeq += 1;
      }
    }
    const speedDeltaText = this.time < this.speedDeltaUntil ? this.speedDeltaHold : "";
    const speedDeltaKind = speedDeltaText.length > 0 ? this.speedDeltaHoldKind : "";
    const tireHintText = tire.tireConditionPercent <= 0
      ? `타이어 0% · 최저속도 ${Math.round(floorKmh)}km/h · 피트 교체 필수!`
      : atFloor
        ? `▼ 최저속도 ${Math.round(floorKmh)}km/h 도달 · 피트 교체 추천!`
        : "피트 교체 추천!";
    let countdown = "";
    if (this.state === "RACING" && this.countdown > 0) countdown = String(Math.max(1, Math.ceil(this.countdown - 1e-4)));
    else if (this.state === "RACING" && this.goTimer < RACE.goBanner) countdown = "GO!";
    if (this.state === "RACING" && this.countdown > 0) {
      const beep = Math.ceil(this.countdown - 1e-4);
      if ((beep === 1 || beep === 2 || beep === 3) && beep !== this.lastCountBeep) {
        this.lastCountBeep = beep;
        this.audio.countdown(beep, Math.max(0, RACE.countdown - this.countdown));
      }
    } else if (this.state === "RACING" && this.goTimer < RACE.goBanner && !this.goSounded && (!this.isSoloTutorial() || this.tutorialLesson?.lessonId() === 1)) {
      this.goSounded = true;
      this.audio.go();
    }
    this.audio.setStartRev(this.state === "RACING" && this.countdown > 0 && this.controls.accelHeld());
    if (this.time < this.rouletteUntil && this.time >= this.nextRouletteTick) {
      this.audio.rouletteTick();
      this.nextRouletteTick = this.time + 0.07;
    } else if (this.time >= this.rouletteUntil && this.time < this.rouletteLockUntil && !this.rouletteLockSounded) {
      this.rouletteLockSounded = true;
      this.audio.rouletteLock();
    }
    const rearWarnLive = this.time < this.rearWarnUntil && (this.rearWarnIcon === "⚡" || this.raceTime >= REAR_WARN_START_GRACE_SEC);
    if (rearWarnLive) {
      if (!this.rearWarnSounded) {
        this.rearWarnSounded = true;
        this.audio.rearWarn();
      }
    } else {
      this.rearWarnSounded = false;
    }
    if (this.time > this.toastUntil) this.toast = "";
    if (this.time > this.decayBannerUntil) this.decayBanner = "";
    if (this.time > this.techUntil) this.techText = "";
    const hudNow = performance.now();
    const resultsOpen = this.state === "FINISH" && this.resultsShown;
    const hudKey = `${this.state}|${countdown}|${this.toast}|${resultsOpen}|${this.offerOpen}`;
    const hudDue = hudKey !== this.lastHudKey || hudNow - this.lastHudAt >= hudIntervalMs();
    if (hudDue) {
      this.lastHudAt = hudNow;
      this.lastHudKey = hudKey;
      this.hud.update({
        visible: this.state !== "MENU" && !resultsOpen,
        hideDriveHud: this.state !== "RACING" && (isPitLocked(this.state) || isPitCutscene(this.state) || isPitExpress(this.state)),
        speedText: `${kmh}`,
        boosting,
        hot: body.speed / Math.max(1, DRIVE_SPEED * getCharacter(body.characterId).speed) >= 1.02 || boosting,
        cloverText: `클로버 ${this.clovers}/${this.playerCloverGoal()}`,
        clovers: this.clovers,
        cloverGoal: this.playerCloverGoal(),
        driftGauge: Math.max(0, Math.min(1, body.driftChargeTime / Math.max(0.01, driftChargeNeed(body)))),
        boostGauge: Math.max(body.mode === "DRIFT_BOOST" ? 0.7 : 0, body.itemBoostTimer > 0 ? 1 : 0, boosting ? 0.85 : 0),
        tireText: `${tire.tireConditionPercent}%`,
        tireRatio: tire.tireConditionPercent,
        tireTone: tire.tone,
        tireHint: tire.tone !== "good" || atFloor || tire.tireConditionPercent <= 0,
        tireHintText,
        tireFlashHeavy: this.tireFlashHeavy,
        tireWearPulse: this.time < this.tireWearPulseUntil,
        speedDeltaText: this.time < this.skillHitUntil ? "" : speedDeltaText,
        speedDeltaKind: this.time < this.skillHitUntil ? "" : speedDeltaKind,
        speedDeltaSeq: this.speedDeltaSeq,
        skillHitText: this.time < this.skillHitUntil ? this.skillHitText : "",
        skillHitSeq: this.skillHitSeq,
        speedTag,
        speedTone,
        lapText: `LAP ${lap}/${laps}`,
        remainText: "",
        timeText: formatClock(this.raceTime),
        toast: this.toast,
        rewardOpen: this.offerOpen,
        decayBanner: this.decayBanner,
        pitBanner: expressing && this.countdown <= 0,
        online: Boolean(this.roomCode),
        countdown,
        lights: this.countdown > 2 ? 1 : this.countdown > 1 ? 2 : this.countdown > 0 ? 3 : countdown === "GO!" ? 3 : 0,
        wrongWay: this.state === "RACING" && this.countdown <= 0 && this.raceTime >= REAR_WARN_START_GRACE_SEC && body.wrongWay,
        castText: this.castLabel,
        damageText: this.time < this.wallHitBannerUntil ? `벽 충돌! 타이어 -${getCharacter(body.characterId).wallTireDamage}%` : "",
        techText: this.techText,
        techTone: this.techTone,
        warpHide: USE_BLACKHOLE_PIT_TUNNEL && isPitExpress(this.state) && body.pitTransitTimer < 0.35,
        blackout: USE_BLACKHOLE_PIT_TUNNEL && this.state === "PIT_ENTRY_EXPRESS" && body.pitTransitTimer >= 2.45 && body.pitTransitTimer < 2.6
          ? 1
          : USE_BLACKHOLE_PIT_TUNNEL && this.state === "PIT_ENTRY_EXPRESS" && body.pitTransitTimer >= 2.6
            ? Math.max(0, 1 - (body.pitTransitTimer - 2.6) / 0.2)
            : 0,
        roulette: this.time < this.rouletteUntil || this.time < this.rouletteLockUntil,
        rouletteIcon: this.time < this.rouletteUntil ? this.spinIcon() : this.rouletteIcon,
        rouletteLock: this.time >= this.rouletteUntil && this.time < this.rouletteLockUntil,
        roseVignette: this.time < this.roseVignetteUntil,
        splash: this.time < this.splashUntil,
        awakenGlow: this.time < this.awakenUntil,
        ranks: this.rankRows(),
        finalLap: this.time < this.finalLapUntil,
        lapBannerText: this.time < this.lapBannerUntil ? this.lapBannerText : "",
        lapBannerKind: this.time < this.lapBannerUntil ? this.lapBannerKind : "",
        lapBannerSeq: this.lapBannerSeq,
        lapBadgePulse: this.time < this.lapBadgePulseUntil,
        finishText: this.finishText,
        recordFlash: this.recordFlash,
        startFlame: this.time < this.startFlameUntil,
        deltaText: this.time < this.ghostDeltaUntil ? this.ghostDelta : "",
        deltaTone: this.time < this.ghostDeltaUntil ? this.ghostDeltaTone : "",
        ghostOn: this.ghostOn,
        pitBuffText: pitExitBuffActive(body) ? "3초간 무적 + 속도 +30%" : "",
        pitBuffRemain: Math.max(0, body.pitExitBuffTimer),
        pitBuffRatio: Math.max(0, Math.min(1, body.pitExitBuffTimer / PIT_EXIT_BUFF_DURATION)),
        skillReady: this.playerSkillReady(),
        skillRemain: this.playerSkillRemain(),
        skillCooldown: Math.max(getUniqueSkill(body.characterId).cooldown, this.playerSkillRemain()),
        skillTheme: getUniqueSkill(body.characterId).theme,
        skillBurstSeq: this.skillBurstSeq,
        leafOverlay: this.time < this.leafUntil,
        ultGauge: body.ultimateGauge,
        ultReady: body.ultimateGauge >= 100 && body.ultimateTimer <= 0 && this.skillClockOpen(),
        ultActive: ultimateActive(body),
        ultBanner: ultimateActive(body) ? `각성! ${getUltimate(body.characterId).name}` : "",
        ultChargeText: this.time < this.ultChargeUntil ? this.ultChargeText : "",
        ultChargeSeq: this.ultChargeSeq,
        ultGuardFlashSeq: this.ultGuardFlashSeq,
        ultSpeedlines: ultimateActive(body) && this.state === "RACING",
        ultAura: this.state === "RACING" ? this.ultAura : 0,
        bearIceFlash: this.state === "RACING" ? this.bearIceFlash : 0,
        hamsterMeteorFlash: this.state === "RACING" ? this.hamsterMeteorFlash : 0,
        reverseText: this.state === "RACING" && body.reverseControlTimer > 0 && !body.meteorAirborne && !body.bullAirborne ? `좌우 조작 반전! (${body.reverseControlTimer.toFixed(1)}s)` : "",
        reverseVignette: this.state === "RACING" && body.reverseControlTimer > 0 && !body.meteorAirborne && !body.bullAirborne,
        stormStunText: this.state === "RACING" && body.stormStunTimer > 0 ? "폭풍 기절! (1.0s)" : "",
        rearView: this.rearViewActive(),
        rearCamEnabled: this.rearViewAllowed(),
        bgmMuted: this.audio.getSettings().muted,
        incomingWarn: this.state === "RACING" && this.incomingWarnOn,
        incomingWarnRatio: this.incomingWarnRatio,
        incomingWarnIcon: this.incomingWarnIcon,
        incomingWarnHot: this.incomingWarnHot,
      });
    }
    this.controls.setShield(body.shieldCharges, shieldActive(body));
    this.scanRearDanger();
    const counting = this.state === "RACING" && this.countdown > 0;
    this.controls.setCountdown(counting && SHOW_START_PEDAL_GUIDE, this.startPedalHoldSec);
    this.flushSpeedNotes();
    if (hudDue) this.syncOverhead();
    const warpDrive = USE_BLACKHOLE_PIT_TUNNEL && expressing;
    this.controls.setVisible(this.state === "RACING" || (expressing && !warpDrive));
    this.controls.setEnabled(this.state === "RACING" || (expressing && !warpDrive));
    const linePower = boosting ? 1 : Math.min(1, body.speed / Math.max(1, DRIVE_SPEED * 1.15));
    this.speedLines.set((this.state === "RACING" || expressing) && (boosting || body.flying || body.speed > DRIVE_SPEED * 0.92), boosting ? 1 : linePower * 0.55);
    const pitBlocked = MAX_PIT_STOPS_PER_LAP > 0 && body.pitStopsThisLap >= MAX_PIT_STOPS_PER_LAP;
    const mapGap = hudIntervalMs();
    const mapNow = performance.now();
    if (mapGap <= 0 || mapNow - this.lastMapAt >= mapGap) {
      this.lastMapAt = mapNow;
      this.hud.drawMap(this.runtime.samples, this.mapPinsWithGhost(pitBlocked), {
        shortcut: this.runtime.shortcut?.samples,
        crossings: this.runtime.crossings,
        pitEntry: this.runtime.pitLanes.map((lane) => lane.approachSamples.length > 0 ? lane.approachSamples : lane.entrySamples),
        pitExit: USE_BLACKHOLE_PIT_TUNNEL ? [] : this.runtime.pitLanes.map((lane) => lane.exitSamples),
        hub: !USE_BLACKHOLE_PIT_TUNNEL && this.runtime.pitHub ? { x: this.runtime.pitHub.center.x, z: this.runtime.pitHub.center.z, radius: this.runtime.pitHub.radius } : undefined,
        trackId: this.runtime.def.id,
      });
    }
  }

  private fadeOccluders(): void {
    if (!this.view) return;
    const body = this.player().body;
    const origin = this.camera.position;
    _fadeTarget.set(body.x, body.y + 0.8, body.z);
    _fadeDir.copy(_fadeTarget).sub(origin);
    const dist = _fadeDir.length();
    _fadeDir.normalize();
    _fadeRay.set(origin, _fadeDir);
    _fadeRay.near = 0.2;
    _fadeRay.far = Math.max(0.4, dist - 0.4);
    _fadeHits.length = 0;
    _fadeRay.intersectObjects(this.fadeTargets, false, _fadeHits);
    const blocked = _fadeBlocked;
    blocked.clear();
    for (const hit of _fadeHits) {
      const mesh = hit.object as THREE.Mesh;
      blocked.add(mesh);
      if (this.fadeSources.has(mesh)) continue;
      const base = mesh.material as THREE.Material;
      const pool = this.fadePool.get(base);
      if (!pool) continue;
      let fade = pool.pop();
      if (!fade) {
        fade = base.clone();
        fade.transparent = true;
        fade.depthWrite = false;
      }
      fade.opacity = base.opacity;
      this.fadeSources.set(mesh, base);
      mesh.material = fade;
    }
    _fadeHits.length = 0;
    for (const [mesh, base] of this.fadeSources) {
      const material = mesh.material as THREE.Material;
      const obscured = blocked.has(mesh);
      const want = obscured ? OCCLUDER_FADE_OPACITY : base.opacity;
      material.opacity += (want - material.opacity) * 0.28;
      if (!obscured && Math.abs(material.opacity - want) < 0.02) {
        mesh.material = base;
        this.fadeSources.delete(mesh);
        this.fadePool.get(base)!.push(material);
      }
    }
    blocked.clear();
  }

  private updateLamps(): void {
    if (!this.view) return;
    const paintLamp = (lamp: THREE.Mesh, color: number, intensity: number): void => {
      const material = lamp.material as THREE.MeshStandardMaterial;
      material.color.setHex(color);
      material.emissive.setHex(color);
      material.emissiveIntensity = intensity;
    };
    if (this.state === "MENU") {
      this.view.lamps.forEach((lamp) => paintLamp(lamp, 0xff3344, 1.7));
      return;
    }
    if (this.state === "RACING" && this.countdown > 0) {
      const lit = this.countdown > 2 ? 1 : this.countdown > 1 ? 2 : 3;
      this.view.lamps.forEach((lamp, index) => paintLamp(lamp, 0xff3344, index < lit ? 2.6 : 0.15));
      return;
    }
    const go = this.state === "RACING" && this.goTimer < RACE.goBanner;
    this.view.lamps.forEach((lamp) => paintLamp(lamp, 0x49e07a, go ? 2.5 : 0.28));
  }

  private setCharacter(id: CharacterId): void {
    if (this.state !== "MENU" || id === this.playerId) return;
    this.playerId = id;
    if (this.roomCode) this.net?.sendChar(id);
    this.refreshLobbyRoom();
    this.layoutGrid();
    this.snapCam = true;
  }

  private setTrack(id: TrackId, broadcast = true): void {
    if (this.state !== "MENU" || id === this.trackId || id === "tutorial") return;
    this.trackId = id;
    this.raceTrackId = id;
    if (broadcast && this.roomCode) this.net?.sendTrack(id);
    this.lobby.setSelection(this.playerId, this.trackId);
    this.applyLobbyTheme(id);
  }

  private applyLobbyTheme(id: TrackId): void {
    const atmo = getTrackAtmosphere(id);
    this.applyAtmosphere(atmo);
    this.stage.style.background = `#${atmo.fog.toString(16).padStart(6, "0")}`;
    this.lobby.root.dataset.track = id;
  }

  private ensureSelectedTrack(): void {
    if (this.currentBuiltTrackId === this.trackId && this.view && this.pickups) return;
    this.rebuildTrack();
    this.snapCam = true;
  }

  private startRace(fromNet = false): void {
    this.tutorialPrompt?.hide();
    if (this.isStartingRace) return;
    if (this.state !== "MENU" && this.state !== "FINISH") return;
    if (this.roomCode && !this.roomHost && !fromNet) {
      this.lobby.setOnline("호스트가 시작하면 같이 달려요");
      return;
    }
    if (!fromNet && this.roomCode && this.roomHost) {
      if (this.friendsStillInRace() > 0) {
        this.lobby.setOnline("친구가 방으로 돌아오면 출발할 수 있어요");
        return;
      }
      this.localReady = true;
      this.net?.sendReady(true);
      this.pendingRoster = this.buildRoster();
      this.net?.sendStart(this.trackId, this.pendingRoster, getAiDifficulty());
      this.lobby.setOnline("출발 신호를 기다리는 중");
      this.refreshLobbyRoom();
      return;
    }
    this.isStartingRace = true;
    if (!fromNet) setAiDifficulty(readStoredAiDifficulty());
    try {
      this.ensureSelectedTrack();
      this.pitCutscene.unlock();
      this.pitCutscene.lockPlayback();
      this.skillVfx.unlockVideos();
      this.restartRace();
    } catch {
      this.lobby.show(true);
      this.state = "MENU";
      this.lobby.setOnline("레이스 시작에 실패했어요. 다시 시도해 주세요");
      this.netRaceStartedAt = 0;
      if (this.roomCode) this.net?.requestRaceSync();
    } finally {
      this.isStartingRace = false;
    }
  }

  private enterRaceFromNet(track: TrackId, roster: NetRosterSlot[], aiDifficulty?: string, startedAt?: number): void {
    if (this.state !== "MENU") return;
    if (startedAt !== undefined && startedAt === this.netRaceStartedAt) return;
    if (this.rematchWaiting && startedAt === undefined) return;
    if (roster.length !== this.raceFieldSize()) {
      this.net?.requestRaceSync();
      return;
    }
    this.netRaceStartedAt = startedAt ?? 0;
    this.rematchWaiting = false;
    this.roomTrack = track;
    this.localReady = false;
    this.pendingRoster = roster;
    setAiDifficulty(parseAiDifficulty(aiDifficulty), false);
    this.lobby.setAiDifficulty(getAiDifficulty(), Boolean(this.roomCode && !this.roomHost));
    if (this.trackId !== track && this.state === "MENU") this.setTrack(track, false);
    this.startRace(true);
  }

  private maybeRecoverRaceFromTraffic(): void {
    if (!this.roomCode || this.state !== "MENU" || this.rematchWaiting) return;
    const now = performance.now();
    if (now - this.raceSyncAskedAt < 800) return;
    this.raceSyncAskedAt = now;
    this.net?.requestRaceSync();
  }

  private restartRace(): void {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.results.hide();
    this.pitUi.close();
    this.itemPick.close();
    this.clovers = 0;
    this.pendingOffers = 0;
    this.offerOpen = false;
    this.pickups?.reset();
    this.hazards?.reset();
    this.clearCloverRewards();
    this.clearCloverGraceAll();
    this.lobby.show(false);
    this.layoutGrid();
    this.state = "RACING";
    this.countdown = this.isSoloTutorial() ? 0 : RACE.countdown;
    this.introLeft = this.isSoloTutorial() ? 0 : INTRO_CAM_SEC;
    this.tutorialItemChosen = false;
    this.tutorialLapOpen = false;
    this.tutorialCloverOpen = false;
    this.tutorialRewardShown = false;
    if (this.isSoloTutorial()) this.beginTutorialLesson();
    else this.stopTutorialLesson();
    this.ceremonyLeft = 0;
    this.resultsShown = false;
    this.finalLapUntil = 0;
    this.finishText = "";
    this.recordFlash = false;
    this.startFlameUntil = 0;
    this.driftCount = 0;
    this.boostCount = 0;
    this.wallHitCount = 0;
    this.wallHitBannerUntil = 0;
    this.kartHitCount = 0;
    this.cloverGot = 0;
    this.startPedalHoldSec = 0;
    this.startJudged = false;
    this.overhead?.clear();
    this.goTimer = 0;
    this.raceTime = 0;
    this.pitStops = 0;
    this.startCharacter = this.player().body.characterId;
    this.lapTimes = [];
    this.lastLapMark = 0;
    this.lastLaps = 0;
    this.lastAnnouncedLap = 1;
    this.lapBannerText = "";
    this.lapBannerKind = "";
    this.lapBannerUntil = 0;
    this.lapBadgePulseUntil = 0;
    this.toast = "";
    this.toastUntil = 0;
    this.sawSteer = false;
    this.pitHint = false;
    this.service = null;
    this.launchDelay = 0;
    this.tireSwapUsed = { bear: false, hamster: false, bull: false, tanuki: false };
    this.clearAnimalCast();
    this.crewService = null;
    this.drivingVfx.reset();
    this.itemVfx.reset();
    this.rouletteUntil = 0;
    this.heldItem = "";
    this.itemHitStop = 0;
    this.itemShake = 0;
    this.hitMicroShake = 0;
    this.techText = "";
    this.prevBoostFx = false;
    this.snapCam = true;
    this.impactContact = false;
    this.autopilot.resetMonitor();
    try {
      this.audio.unlock();
      this.audio.stopTransientSfx(0.06);
    } catch {
      /* iOS 제스처 제한이 있어도 레이스 진입은 계속한다 */
    }
    this.pitCutscene.unlock();
    this.pitCutscene.lockPlayback();
    this.skillVfx.unlockVideos();
    this.pitCutscene.reset();
    this.resetUniqueSkills();
    this.skillVfx.prepareRace(this.racers.map(({ body }) => body));
    this.combatWarmPending = true;
    this.clearPitBuffFx();
    try {
      this.audio.startRace(this.trackId);
    } catch {
      /* BGM 실패가 3D 출발을 막지 않게 한다 */
    }
    this.beginGhostRun();
    this.lastCountBeep = 0;
    this.goSounded = false;
    this.rearWarnSounded = false;
  }

  exitToLobby(keepRoom = false): void {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.stopTutorialLesson();
    this.tutorialCharSelect?.hide();
    this.tutorialPrompt?.hide();
    this.results.hide();
    this.pitUi.close();
    this.itemPick.close();
    this.offerOpen = false;
    this.state = "MENU";
    this.countdown = 0;
    this.tireFlashHeavy = false;
    for (const racer of this.racers) {
      clearKartCharge(racer.body);
      racer.body.meteorSlowTimer = 0;
      racer.body.meteorSlowFactor = 1;
      racer.body.reverseControlTimer = 0;
      racer.body.meteorSpinTimer = 0;
      racer.body.meteorSpinSec = 0;
      racer.body.smallMeteorImmuneTimer = 0;
      clearStormDebuffs(racer.body);
    }
    this.audio.stopTransientSfx(0.06);
    this.audio.stopRace();
    this.audio.setPaused(false);
    this.releaseBlackhole();
    this.restoreUltimateVisuals();
    this.camShake.reset();
    this.bearSlabs = [];
    this.bearSlabVfx.reset();
    this.hamsterBarrages = [];
    this.hamsterMeteors = [];
    this.hamsterMeteorVfx.reset();
    this.bullHornVfx.reset();
    this.bullMantleAge.clear();
    this.bullUltWas.clear();
    this.bullCamAge = -1;
    this.tanukiStorms = [];
    this.tanukiSteals = [];
    this.tanukiTornadoVfx.reset();
    this.ultAura = 0;
    this.resetUniqueSkills();
    this.skillVfx.reset();
    this.pitCutscene.abort();
    this.clearPitBuffFx();
    this.clearAnimalCast();
    this.leafUntil = 0;
    this.castLabel = "";
    this.techText = "";
    this.fov = CAMERA.fov;
    this.camera.fov = CAMERA.fov;
    this.camera.updateProjectionMatrix();
    this.speedLines.set(false);
    this.controls.reset();
    this.drivingVfx.reset();
    this.itemVfx.reset();
    this.clearCloverRewards();
    this.clearCloverGraceAll();
    if (!keepRoom) this.leaveOnlineRoom();
    this.pendingRoster = [];
    if (this.trackId === "tutorial") {
      this.trackId = this.raceTrackId;
      this.rebuildTrack();
    }
    this.layoutGrid();
    this.lobby.show(true);
    this.lobby.setSelection(this.playerId, this.trackId);
    this.hideGhostKart();
    this.ghostRecorder.reset();
    this.snapCam = true;
    this.autopilot.resetMonitor();
  }

  private bindNet(): void {
    this.net = connectRaceNet({
      onStatus: (text) => this.lobby.setOnline(text),
      onRoom: (code, host, self) => {
        this.netSelfId = self;
        this.joinRoom(code, host);
      },
      onTrack: (id) => {
        this.roomTrack = id;
        this.setTrack(id, false);
      },
      onStart: (id, roster, aiDifficulty, startedAt) => this.enterRaceFromNet(id, roster, aiDifficulty, startedAt),
      onRoomState: (state) => {
        if (state.track) this.roomTrack = state.track;
        if (state.peers.length > 0) this.syncPeers(state.peers);
        if (state.status === "racing" && state.startPayload) {
          this.enterRaceFromNet(state.startPayload.trackId, state.startPayload.roster, state.startPayload.aiDifficulty, state.startPayload.startedAt);
        }
      },
      onPose: (pose) => {
        if (this.rematchWaiting) return;
        this.maybeRecoverRaceFromTraffic();
        this.applyPose(pose);
      },
      onSnap: (karts) => {
        if (this.rematchWaiting) return;
        this.maybeRecoverRaceFromTraffic();
        for (const pose of karts) this.applyPose(pose);
      },
      onSkillCast: (cast) => {
        if (!this.rematchWaiting) this.applyRemoteSkill(cast);
      },
      onUltimateCast: (cast) => {
        if (!this.rematchWaiting) this.applyRemoteUltimate(cast);
      },
      onUltMeteor: (shot) => {
        if (!this.rematchWaiting) this.applyRemoteUltMeteor(shot);
      },
      onUltTanuki: (cast) => {
        if (!this.rematchWaiting) this.applyRemoteUltTanuki(cast);
      },
      onRewardDrop: (drop) => {
        if (!this.rematchWaiting) this.applyRemoteRewardDrop(drop);
      },
      onBye: (id) => this.handlePeerLeave(id),
      onPeer: (peer) => this.notePeer(peer),
      onPeers: (list) => this.syncPeers(list),
    });
  }

  private friendsStillInRace(): number {
    let count = 0;
    for (const peer of this.lobbyPeers.values()) {
      if (peer.id !== this.netSelfId && (peer.phase === "racing" || peer.phase === "finished")) count += 1;
    }
    return count;
  }

  private refreshRematchStatus(): void {
    if (!this.roomCode || this.state !== "FINISH" || !this.resultsShown) return;
    const friends = [...this.lobbyPeers.values()].filter((peer) => peer.id !== this.netSelfId);
    const waiting = friends.filter((peer) => peer.rematch);
    if (waiting.length === 0) {
      this.results.setRematchStatus("");
      return;
    }
    const who = waiting.length === 1 ? (waiting[0].host ? "방장이" : `${this.mpHumanNickname(waiting[0].id, waiting[0].slotIndex ?? 0)}님이`) : `친구 ${waiting.length}명이`;
    this.results.setRematchStatus(`${who} 방으로 복귀해 재경기를 기다리는 중이에요`);
  }

  private returnToOnlineRoom(): void {
    if (!this.roomCode || this.state !== "FINISH") return;
    this.rematchWaiting = true;
    for (const id of [...this.departedIds]) this.removeRemote(id);
    for (const racer of [...this.racers]) {
      const id = racer.body.id;
      if (id.startsWith("p") && id !== this.netSelfId && !this.lobbyPeers.has(id)) this.removeRemote(id);
    }
    this.departedIds.clear();
    this.netTargets.clear();
    this.netMotion.clear();
    this.remoteBadgeSeq.clear();
    this.aiAuxAt.clear();
    this.poseBadge = null;
    this.poseAcc = 0;
    for (const peer of this.lobbyPeers.values()) {
      if (peer.id !== this.netSelfId) this.remoteHumans.set(peer.id, peer.character);
    }
    this.clovers = 0;
    this.cloverGot = 0;
    this.pendingOffers = 0;
    this.pickups?.reset();
    this.hazards?.reset();
    this.raceTime = 0;
    this.goTimer = 0;
    this.introLeft = 0;
    this.ceremonyLeft = 0;
    this.resultsShown = false;
    this.finishText = "";
    this.recordFlash = false;
    this.lapTimes = [];
    this.lastLapMark = 0;
    this.lastLaps = 0;
    this.lastAnnouncedLap = 1;
    this.lapBannerText = "";
    this.lapBannerKind = "";
    this.lapBannerUntil = 0;
    this.lapBadgePulseUntil = 0;
    this.finalLapUntil = 0;
    this.pitStops = 0;
    this.tireSwapUsed = { bear: false, hamster: false, bull: false, tanuki: false };
    this.service = null;
    this.crewService = null;
    this.activePit = 1;
    this.pitHint = false;
    this.launchDelay = 0;
    this.lastTireHealth = 100;
    this.driftCount = 0;
    this.boostCount = 0;
    this.wallHitCount = 0;
    this.kartHitCount = 0;
    this.wallHitBannerUntil = 0;
    this.heldItem = "";
    this.heldItemUntil = 0;
    this.rouletteUntil = 0;
    this.toast = "";
    this.toastUntil = 0;
    this.overhead?.clear();
    this.exitToLobby(true);
    this.resetUniqueSkills();
    if (!this.roomHost && this.roomTrack && this.roomTrack !== this.trackId) this.setTrack(this.roomTrack, false);
    this.localReady = true;
    const self = this.lobbyPeers.get(this.netSelfId);
    if (self) this.lobbyPeers.set(this.netSelfId, { ...self, character: this.playerId, ready: true, phase: "lobby", rematch: true });
    this.net?.sendChar(this.playerId);
    this.net?.returnToRoom();
    this.lobby.setOnline(`방 ${this.roomCode} · 재경기를 준비해요`);
    this.refreshLobbyRoom();
  }

  private leaveOnlineRoom(): void {
    if (!this.roomCode) return;
    this.net?.leaveRoom();
    this.net?.close();
    this.net = null;
    for (const id of [...this.netTargets.keys()]) this.removeRemote(id);
    this.netTargets.clear();
    this.netMotion.clear();
    this.roomCode = null;
    this.roomHost = false;
    this.roomHostId = "";
    this.remoteHumans.clear();
    this.lobbyPeers.clear();
    this.departedIds.clear();
    this.localReady = false;
    this.pendingRoster = [];
    this.netRaceStartedAt = 0;
    this.rematchWaiting = false;
    this.roomTrack = null;
    this.netSelfId = "";
    this.clearOnlineAi();
    const url = new URL(location.href);
    if (url.searchParams.has("room")) {
      url.searchParams.delete("room");
      history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }
    this.bindNet();
    this.lobby.setOnline("연결됨");
    this.lobby.setRoom(null);
  }

  private enterPit(): void {
    const player = this.player();
    player.body.speed = 0;
    player.body.wantPit = null;
    player.body.pitStopping = false;
    player.body.meteorSlowTimer = 0;
    player.body.meteorSlowFactor = 1;
    player.body.reverseControlTimer = 0;
    player.body.meteorSpinTimer = 0;
    player.body.meteorSpinSec = 0;
    player.body.smallMeteorImmuneTimer = 0;
    clearStormDebuffs(player.body);
    clearKartCharge(player.body);
    const pitId = player.body.activePitId || this.activePit;
    this.activePit = pitId;
    snapToBay(player.body, this.runtime, pitId);
    player.body.mode = "NORMAL";
    player.body.driftTimer = 0;
    player.body.boostTimer = 0;
    player.body.steerHold = 0;
    player.body.steerVisual = 0;
    this.service = null;
    this.launchDelay = 0;
    this.crewService = null;
    this.state = "PIT_MENU";
    this.snapCam = true;
    this.restoreSkillSky();
    this.endUltimate(this.player().body);
    clearSquashState(this.player().body);
    this.player().body.ceremonyTimer = 0;
    this.clearUltimateStage();
    this.skillVfx.reset();
    this.clearAnimalCast();
    this.clearCloverRewards();
    this.clearCloverGraceAll();
    const state = this.pitChoiceState();
    this.pitUi.openChoices(state);
    this.audio.ui();
  }

  private pitChoiceState(): { tireEnabled: boolean; tireLabel: string; swapEnabled: boolean } {
    const id = this.player().body.characterId;
    const tireEnabled = !this.tireSwapUsed[id];
    return {
      tireEnabled,
      tireLabel: tireEnabled ? "타이어 교체 (남음 1/1)" : "타이어 교체 완료 · 캐릭터 교체 필수!",
      swapEnabled: true,
    };
  }

  private beginTireService(): void {
    if (this.state !== "PIT_MENU" || this.service) return;
    const id = this.player().body.characterId;
    if (this.tireSwapUsed[id]) return;
    this.state = "PIT_TIRE_ANIM";
    this.service = { kind: "tire", time: 0, duration: PIT.tireService, done: false, pendingId: null, fromId: null, swapped: false };
    this.pitUi.startService("타이어 교체 중...", "7인의 동물 피트크루 정비 중!");
    this.audio.ui();
  }

  private beginCharacterService(id: CharacterId): void {
    if (this.state !== "PIT_MENU" || this.service) return;
    const player = this.player();
    if (player.body.characterId === id) return;
    this.state = "PIT_CHAR_ANIM";
    this.hitStopLeft = 0;
    this.highFiveShown = false;
    this.service = { kind: "character", time: 0, duration: PIT.characterService, done: false, pendingId: id, fromId: player.body.characterId, swapped: false };
    this.pitUi.startService("바톤 터치 중...", "HIGH-FIVE! 바톤 터치!");
    this.audio.ui();
  }

  private applyCharacterSwap(id: CharacterId): void {
    const player = this.player();
    switchCharacter(
      player.body,
      id,
      this.racers.filter((racer) => !this.isRemoteBody(racer.body)).map((racer) => racer.body),
      true,
    );
    this.rebuildVisual(player);
    this.restoreRacerVisual(player);
    this.playerId = player.body.characterId;
    const keptGauge = player.body.ultimateGauge;
    this.endUltimate(player.body);
    player.body.ultimateGauge = resetUniqueSkillOnBaton().keepUltimateGauge ? keptGauge : 0;
    this.skillCd.set(player.body.id, resetUniqueSkillOnBaton().cooldown);
    this.audio.transform();
    this.itemVfx.transformPillar(player.body.x, player.body.y, player.body.z);
    this.spendCloverRewards(player, true);
  }

  private leavePit(): void {
    this.startExitVideo();
  }

  private applyStartPedal(): void {
    this.startJudged = true;
    const player = this.player().body;
    const verdict = judgeStartPedal(this.startPedalHoldSec);
    if (verdict === "boost") {
      player.startBoostElapsed = 0.001;
      this.startFlameUntil = this.time + 0.9;
      this.audio.startBoost();
      this.pushToast("START BOOST +40%!");
      this.showTech("완벽 출발!", "gold");
      this.drivingVfx.shockwave(player.x, player.y, player.z, player.yaw, 0xff9f1c);
      this.overhead?.emit(player.id, Math.round((START_BOOST_MULT - 1) * 100), "fast", undefined, true);
    } else if (verdict === "stun") {
      player.startStunTimer = START_STUN_SEC;
      player.speed = 0;
      this.pushToast("과열 폭발! 기절!");
      this.overhead?.emit(player.id, 100, "slow", "100%↓", true);
    }
  }

  private flushSpeedNotes(): void {
    for (const racer of this.racers) {
      for (const note of racer.body.speedNotes) {
        if (!isRoadCenterWearNote(note.note)) {
          this.overhead?.emit(racer.body.id, note.percent, note.kind, note.note, racer.body.isPlayer);
        }
        if (racer.body.isPlayer) {
          this.poseBadgeSeq += 1;
          this.poseBadge = { percent: note.percent, kind: note.kind, seq: this.poseBadgeSeq };
        }
      }
      racer.body.speedNotes.length = 0;
    }
  }

  private syncOverhead(): void {
    if (!this.overhead) return;
    const show = this.state === "RACING" || this.state === "PIT_MENU" || this.state === "PIT_ENTRY_EXPRESS" || this.state === "PIT_EXIT_EXPRESS" || this.state === "PIT_TIRE_ANIM" || this.state === "PIT_CHAR_ANIM";
    this.rankField.length = 0;
    for (const racer of this.racers) {
      if (!racer.body.asleep) this.rankField.push(racer);
    }
    const dup = this.characterDuplicateMap(this.rankField);
    const shortName: Record<CharacterId, string> = { bear: "곰", hamster: "햄", bull: "소", tanuki: "구리" };
    let n = 0;
    for (const racer of this.rankField) {
      const slot = this.overheadViews[n] ?? (this.overheadViews[n] = {
        id: racer.body.id,
        x: 0,
        y: 0,
        z: 0,
        headHeight: 0,
        clovers: 0,
        cloverGoal: 0,
        player: false,
        tag: "",
        tagColor: "",
        showClover: true,
        tagKind: "default",
      });
      const pitWarp = Boolean(racer.body.isPlayer && this.blackhole && isPitExpress(this.state));
      if (pitWarp) racer.visual.root.getWorldPosition(this.look);
      slot.id = racer.body.id;
      slot.x = pitWarp ? this.look.x : racer.body.x;
      slot.y = pitWarp ? this.look.y : racer.body.y;
      slot.z = pitWarp ? this.look.z : racer.body.z;
      slot.headHeight = 1.35 * getCharacter(racer.body.characterId).scale;
      slot.clovers = racer.body.isPlayer ? this.clovers : racer.body.cloverCount;
      slot.cloverGoal = getCloverRewardThreshold(racer.body.characterId);
      slot.player = racer.body.isPlayer;
      if (this.roomCode && !this.isLocalKart(racer.body) && this.isMpAiKart(racer.body)) {
        slot.showClover = false;
        slot.tag = this.mpAiOrderLabel(racer.body.id);
        slot.tagColor = "#94A3B8";
        slot.tagKind = "ai";
      } else if (this.roomCode && !this.isLocalKart(racer.body)) {
        slot.showClover = false;
        slot.tag = this.mpHumanNickname(racer.body.id, racer.body.slotIndex);
        slot.tagColor = "#F5D76E";
        slot.tagKind = "friend";
      } else {
        slot.showClover = true;
        slot.tag = dup.get(racer.body.characterId) ? `${shortName[racer.body.characterId]}#${racer.body.slotIndex + 1}` : `#${racer.body.slotIndex + 1}`;
        slot.tagColor = slotPointColor(racer.body.slotIndex);
        slot.tagKind = "default";
      }
      n += 1;
    }
    this.overheadViews.length = n;
    this.overhead.sync(this.overheadViews, this.camera, this.stage.clientWidth, this.stage.clientHeight, show);
  }

  private noteCloverGraceFx(): void {
    for (const racer of this.racers) {
      if (!racer.body.cloverGraceStarted) continue;
      racer.body.cloverGraceStarted = false;
      this.drivingVfx.burstCloverSparks(racer.body.x, racer.body.y, racer.body.z, racer.body.yaw);
      this.drivingVfx.shockwave(racer.body.x, racer.body.y, racer.body.z, racer.body.yaw, 0x2ecc71);
      if (racer.body.isPlayer) this.pushToast("🍀 클로버 질주! +20%");
    }
  }

  private noteCollisionPassives(): void {
    this.noteCloverGraceFx();
    for (const racer of this.racers) {
      if (!racer.body.kartChargeStarted) continue;
      racer.body.kartChargeStarted = false;
      this.drivingVfx.burstChargeSparks(racer.body.x, racer.body.y, racer.body.z, racer.body.yaw);
      this.drivingVfx.shockwave(racer.body.x, racer.body.y, racer.body.z, racer.body.yaw, 0xff2a2a);
      this.drivingVfx.shockwave(racer.body.x, racer.body.y, racer.body.z, racer.body.yaw, 0xf5c542);
      if (!racer.body.isPlayer) continue;
      this.pushToast("🐂 돌파 가속! +30%");
      this.showTech("🐂 돌파 가속! +30%", "gold");
      // SFX_HOOK: passive_bull_ram_boost
    }
  }

  private pushToast(text: string): void {
    this.toast = text;
    this.toastUntil = this.time + 1.4;
  }

  private readonly onSkillKey = (event: KeyboardEvent): void => {
    if (event.repeat) return;
    if (event.code === "KeyQ" || event.code === "KeyE") {
      event.preventDefault();
      this.tryCastUniqueSkill(this.player().body);
      return;
    }
    if (event.code === "KeyZ") {
      event.preventDefault();
      this.triggerUltimateSkill();
      return;
    }
    if (this.offerOpen && (event.code === "Digit1" || event.code === "Numpad1")) {
      event.preventDefault();
      this.itemPick.pickIndex(0);
      return;
    }
    if (this.offerOpen && (event.code === "Digit2" || event.code === "Numpad2")) {
      event.preventDefault();
      this.itemPick.pickIndex(1);
    }
  };

  private triggerUltimateSkill(): void {
    this.tryCastUltimate(this.player().body, true);
  }

  private resetUniqueSkills(): void {
    this.skillCd.clear();
    this.skillAiWait.clear();
    this.skillBolts = [];
    this.skillLaunches = [];
    this.skillTelegraphs = [];
    this.leafUntil = 0;
    this.skillHitText = "";
    this.skillHitUntil = 0;
    this.skillDebuffs = [];
    this.incomingWarnOn = false;
    this.audio.stopIncomingWarn();
    this.localShieldOn = false;
    this.hamsterBarrages = [];
    this.hamsterMeteors = [];
    this.hamsterMeteorVfx.reset();
    this.ultChargeText = "";
    this.ultChargeUntil = 0;
    this.ultHitCharge.clear();
    this.ultShakeUntil = 0;
    this.bearCamAge = -1;
    this.bearIceFlash = 0;
    this.hamsterGiantCamAge = -1;
    this.hamsterMeteorFlash = 0;
    this.camShake.reset();
    this.bearSlabs = [];
    this.bearSlabVfx.reset();
    this.bullHornVfx.reset();
    this.bullMantleAge.clear();
    this.bullUltWas.clear();
    this.bullCamAge = -1;
    this.tanukiStorms = [];
    this.tanukiSteals = [];
    this.tanukiTornadoVfx.reset();
    this.ultAura = 0;
    this.ultCastAge = 0;
    this.ultAuraOwner = "";
    this.restoreSkillSky();
    this.restoreUltimateVisuals();
    this.skillVfx.reset();
    for (const racer of this.racers) {
      this.skillCd.set(racer.body.id, UNIQUE_SKILL_START_DELAY_SEC);
      this.skillAiWait.set(racer.body.id, UNIQUE_SKILL_AI_CHECK_MIN_SEC);
    }
  }

  private skillClockOpen(): boolean {
    return this.state === "RACING" && this.countdown <= 0 && !isPitLocked(this.state) && !isPitCutscene(this.state);
  }

  private playerSkillRemain(): number {
    return Math.max(0, this.skillCd.get(this.player().body.id) ?? UNIQUE_SKILL_START_DELAY_SEC);
  }

  private playerSkillReady(): boolean {
    return this.skillClockOpen() && this.goTimer >= UNIQUE_SKILL_START_DELAY_SEC && this.playerSkillRemain() <= 0 && !this.player().body.finished;
  }

  private rankedRacers(): Racer[] {
    this.liveRacers.length = 0;
    for (const racer of this.racers) {
      if (!racer.body.asleep && !racer.body.tutorialDummy && !racer.body.finished && racer.body.x < 4000) this.liveRacers.push(racer);
    }
    this.liveRacers.sort((a, b) => b.body.travel - a.body.travel);
    return this.liveRacers;
  }

  private findSkillTarget(caster: KartBody): KartBody | null {
    if (caster.characterId === "bull") {
      let best: KartBody | null = null;
      let bestDist = Infinity;
      for (const racer of this.racers) {
        const body = racer.body;
        if (body.id === caster.id || body.asleep || body.finished || body.x >= 4000 || this.kartInPit(body)) continue;
        const dist = Math.hypot(body.x - caster.x, body.z - caster.z);
        if (dist < bestDist) {
          best = body;
          bestDist = dist;
        }
      }
      return best;
    }
    let best: KartBody | null = null;
    let bestAhead = Infinity;
    for (const racer of this.racers) {
      const body = racer.body;
      if (body.id === caster.id || body.asleep || body.finished || body.x >= 4000 || this.kartInPit(body)) continue;
      const ahead = loopDelta(body.s, caster.s, this.runtime.length);
      if (ahead < HOMING_A_MIN_M || ahead > HOMING_A_MAX_M) continue;
      if (ahead < bestAhead) {
        best = body;
        bestAhead = ahead;
      }
    }
    return best;
  }

  private trackLocalOffset(originS: number, originLat: number, x: number, z: number, y: number, hintS: number): { longitudinal: number; lateral: number } {
    const proj = projectNear(this.runtime, x, z, hintS, y);
    return {
      longitudinal: loopDelta(proj.s, originS, this.runtime.length),
      lateral: proj.lateral - originLat,
    };
  }

  private skillAimAt(caster: KartBody, target: KartBody): { dx: number; dz: number } {
    const dx = target.x - caster.x;
    const dz = target.z - caster.z;
    const mag = Math.hypot(dx, dz);
    if (mag > 0.05) return { dx: dx / mag, dz: dz / mag };
    return { dx: Math.sin(caster.yaw), dz: Math.cos(caster.yaw) };
  }

  private tryCastUniqueSkill(caster: KartBody): boolean {
    if (!this.skillClockOpen()) return false;
    if (caster.isPlayer && this.goTimer < UNIQUE_SKILL_START_DELAY_SEC) return false;
    if ((this.skillCd.get(caster.id) ?? UNIQUE_SKILL_START_DELAY_SEC) > 0) return false;
    if (caster.finished || caster.asleep || squashLocked(caster)) return false;
    const spec = getUniqueSkill(caster.characterId);
    const target = this.findSkillTarget(caster);
    const overclockCut = caster.skillOverclock ? CLOVER_OVERCLOCK_CUT_SEC : 0;
    caster.skillOverclock = false;
    this.skillCd.set(caster.id, Math.max(0, spec.cooldown - overclockCut));
    this.ultHitCharge.set(caster.id, 0);
    if (caster.isPlayer) this.skillBurstSeq += 1;
    const fire = target ? this.skillAimAt(caster, target) : this.skillFireDir(caster);
    caster.homingTargetId = caster.characterId === "bull" ? "" : (target?.id ?? "");
    this.resolveSkillCast({
      id: caster.id,
      character: caster.characterId,
      x: caster.x,
      y: caster.y,
      z: caster.z,
      yaw: caster.yaw,
      targetId: target?.id ?? "",
      dx: fire.dx,
      dz: fire.dz,
    }, caster.isPlayer);
    if (caster.isPlayer) this.audio.playLocalCast(caster.characterId);
    if (this.roomCode && (caster.isPlayer || this.hostDrives(caster.id))) {
      const netTarget = target ? (target.isPlayer ? this.netSelfId : target.id) : "";
      this.net?.sendSkillCast({
        id: caster.isPlayer ? undefined : caster.id,
        character: caster.characterId,
        x: caster.x,
        y: caster.y,
        z: caster.z,
        yaw: caster.yaw,
        targetId: netTarget,
        dx: fire.dx,
        dz: fire.dz,
      });
    }
    return true;
  }

  private applyRemoteSkill(cast: NetSkillCast): void {
    if (cast.id === this.player().body.id || cast.id === this.netSelfId) return;
    this.resolveSkillCast(cast, false);
  }

  private resolveSkillCast(cast: NetSkillCast, localPlayer: boolean): void {
    this.skillVfx.playCast({
      id: cast.id,
      characterId: cast.character,
      x: cast.x,
      y: cast.y,
      z: cast.z,
      yaw: cast.yaw,
    }, localPlayer);
    this.skillVfx.playSideMuzzle({
      id: cast.id,
      characterId: cast.character,
      x: cast.x,
      y: cast.y,
      z: cast.z,
      yaw: cast.yaw,
      dx: cast.dx,
      dz: cast.dz,
    });
    if (localPlayer) {
      this.skillSkyAge = 0;
      this.skillSkyHold = SKILL_VFX.skyHold;
      this.skillSkyLeft = SKILL_VFX.skyHold + SKILL_VFX.skyRestore;
    }
    this.ultHitCharge.set(cast.id, 0);
    const spec = getUniqueSkill(cast.character);
    const target = this.resolveSkillTarget(cast.targetId);
    const casterRacer = this.racers.find((racer) => racer.body.id === cast.id);
    if (casterRacer) {
      casterRacer.willy = Math.max(casterRacer.willy, (WILLY_PITCH_DEG * 1.35 * Math.PI) / 180);
    }
    this.skillSeq += 1;
    this.skillTelegraphs.push({
      id: `tele-${this.skillSeq}`,
      ownerId: cast.id,
      characterId: cast.character,
      targetId: target?.id ?? "",
      age: 0,
      duration: cast.character === "bull" ? BULL_A_WARN_SEC : SKILL_CAST_WINDUP_SEC,
    });
    const playerBody = this.player().body;
    const bullNearPlayer = cast.character === "bull" && Math.hypot(playerBody.x - cast.x, playerBody.z - cast.z) <= (spec.radius ?? BULL_A_HALF_M) + 4;
    if (!localPlayer && (target?.id === playerBody.id || bullNearPlayer)) {
      this.rearWarnUntil = Math.max(this.rearWarnUntil, this.time + SKILL_CAST_WINDUP_SEC + 0.45);
      this.rearWarnIcon = "⚡";
      this.pushToast(`⚠ ${this.raceAlertName(cast.id, cast.character)} · ${spec.name} 시전!`);
    }
    const fire = target && casterRacer ? this.skillAimAt(casterRacer.body, target) : this.skillFireFromCast(cast);
    if (casterRacer) casterRacer.body.homingTargetId = cast.character === "bull" ? "" : (target?.id ?? "");
    if (cast.character === "bull") {
      this.skillLaunches.push({ ownerId: cast.id, kind: "bull", targetId: "", wait: BULL_A_WARN_SEC, dx: fire.dx, dz: fire.dz, buff: true });
      return;
    }
    this.skillLaunches.push({
      ownerId: cast.id,
      kind: cast.character,
      targetId: target?.id ?? "",
      wait: SKILL_CAST_WINDUP_SEC,
      dx: fire.dx,
      dz: fire.dz,
      buff: true,
    });
  }

  private skillBlocked(body: KartBody): boolean {
    return body.roseShield > 0 || pitExitBuffActive(body) || shieldActive(body) || ultimateInvuln(body) || squashLocked(body);
  }

  private ultimateBlocked(body: KartBody): boolean {
    return body.roseShield > 0 || pitExitBuffActive(body) || ultimateInvuln(body) || squashLocked(body);
  }

  private grantGuardCharge(target: KartBody, shotId: string): number {
    if (this.isNetDriven(target) || target.guardChargeIds.has(shotId)) return 0;
    target.guardChargeIds.add(shotId);
    if (target.guardChargeIds.size > 48) {
      const oldest = target.guardChargeIds.values().next().value;
      if (oldest) target.guardChargeIds.delete(oldest);
    }
    const gained = addUltimateCharge(target, GUARD_ULT_CHARGE);
    if (gained > 0 && target.isPlayer) {
      this.ultChargeText = `+${Math.round(gained)}%`;
      this.ultChargeUntil = this.time + 0.7;
      this.ultChargeSeq += 1;
      this.ultGuardFlashSeq += 1;
    }
    return gained;
  }

  private noteBrakeGuard(target: KartBody, ownerId: string, shotId: string): void {
    this.skillVfx.playHit({ kind: "guard", targetId: target.id, x: target.x, y: target.y, z: target.z });
    const gained = this.grantGuardCharge(target, shotId);
    if (target.isPlayer) {
      this.skillHitText = gained > 0 ? "방어 성공! +20% ⚡" : "방어 성공!";
      this.skillHitUntil = this.time + SHIELD_BADGE_SEC;
      this.skillHitSeq += 1;
      this.audio.stopIncomingWarn();
      this.audio.playShieldBlock();
      if (this.isSoloTutorial()) this.tutorialShieldBlock = true;
      return;
    }
    if (ownerId === this.player().body.id) {
      this.skillHitText = "방어됨!";
      this.skillHitUntil = this.time + SHIELD_BADGE_SEC;
      this.skillHitSeq += 1;
    }
  }

  private noteUltPierce(target: KartBody): void {
    if (!breakShield(target)) return;
    this.skillVfx.playHit({ kind: "spark", tint: target.characterId, targetId: target.id, x: target.x, y: target.y, z: target.z });
    if (target.isPlayer) {
      this.skillHitText = "필살기 관통!";
      this.skillHitUntil = this.time + SHIELD_BADGE_SEC;
      this.skillHitSeq += 1;
      this.audio.stopIncomingWarn();
    }
  }

  private applySkillHit(ownerId: string, localPlayer: boolean, target: KartBody, kind: CharacterId, factor: number, time: number, shotId: string): void {
    if (shieldActive(target)) {
      this.noteBrakeGuard(target, ownerId, shotId);
      return;
    }
    if (target.tutorialDummy) this.tutorialDummyHit = true;
    if (target.isPlayer) this.audio.stopIncomingWarn();
    if (target.isPlayer && this.isSoloTutorial()) this.tutorialPlayerSkillHit = true;
    if (this.skillBlocked(target)) {
      this.skillVfx.playHit({ kind: "block", targetId: target.id, x: target.x, y: target.y, z: target.z });
      if (localPlayer) this.showSkillHitBadge([], 1, Math.round((1 - factor) * 100));
      return;
    }
    if (this.tryGoldShieldBlock(target)) return;
    if (!applySkillSlow(target, factor, time)) return;
    this.skillVfx.playHit({ kind, targetId: target.id, x: target.x, y: target.y, z: target.z });
    this.reactSkillHit(target, kind);
    if (kind === "bear") this.skillDebuffs.push({ id: target.id, kind: "ice", until: this.time + time });
    if (kind === "tanuki") this.skillDebuffs.push({ id: target.id, kind: "leaf", until: this.time + time });
    if (localPlayer || ownerId === this.player().body.id) this.showSkillHitBadge([target], 0, Math.round((1 - factor) * 100));
    this.noteCombatSfx(ownerId, target);
    const owner = this.racers.find((racer) => racer.body.id === ownerId)?.body;
    if (owner) this.chargeSkillHit(owner);
  }

  private showSkillHitBadge(hits: KartBody[], blocked: number, percent: number): void {
    if (hits.length >= 2) this.skillHitText = `명중! ${hits.length}명 타격!`;
    else if (hits.length === 1) this.skillHitText = `명중! ${this.raceAlertName(hits[0].id, hits[0].characterId)} -${percent}%`;
    else if (blocked > 0) this.skillHitText = "무적 방어됨!";
    else return;
    this.skillHitUntil = this.time + 1.2;
    this.skillHitSeq += 1;
  }

  private reactSkillHit(target: KartBody, attacker: CharacterId): void {
    const racer = this.racers.find((item) => item.body.id === target.id);
    if (racer) {
      this.startHitSpin(racer);
      this.playSkillImpact(racer, attacker);
    }
    this.flashHitVignette(target);
  }

  private playSkillImpact(racer: Racer, attacker: CharacterId): void {
    if (this.state !== "RACING" || racer.body.asleep || !racer.visual.root.visible) return;
    racer.hitImpact = HIT_IMPACT_SEC;
    racer.hitImpactSide = racer.hitImpactSide === 1 ? -1 : 1;
    this.skillVfx.playImpact(attacker, racer.visual.root);
    if (racer.body.isPlayer) this.hitMicroShake = HIT_MICRO_SHAKE_SEC;
  }

  private flashHitVignette(target: KartBody): void {
    if (!target.isPlayer || this.state !== "RACING") return;
    if (this.time - this.hitVignetteAt < 0.12) return;
    this.hitVignetteAt = this.time;
    this.hud.pulseHitVignette();
  }

  private startHitSpin(racer: Racer): void {
    if (racer.hitSpin > 0) return;
    racer.hitSpin = ITEM_HIT_SPIN_SEC;
  }

  private skillFireFromCast(cast: { yaw: number; dx?: number; dz?: number }): { dx: number; dz: number } {
    const mag = Math.hypot(cast.dx ?? 0, cast.dz ?? 0);
    if (mag > 0.05) return { dx: (cast.dx ?? 0) / mag, dz: (cast.dz ?? 0) / mag };
    return { dx: Math.sin(cast.yaw), dz: Math.cos(cast.yaw) };
  }

  private skillFireDir(caster: KartBody): { dx: number; dz: number } {
    if (!caster.isPlayer) return { dx: Math.sin(caster.yaw), dz: Math.cos(caster.yaw) };
    this.camera.getWorldDirection(_skillLook);
    let ux = 0;
    let uy = 1;
    let uz = 0;
    if (caster.loopLocked) {
      ux = caster.loopUpX;
      uy = caster.loopUpY;
      uz = caster.loopUpZ;
    } else {
      const frame = frameAt(this.runtime, caster.s);
      const tLen = Math.hypot(frame.tx, frame.ty, frame.tz) || 1;
      const tx = frame.tx / tLen;
      const ty = frame.ty / tLen;
      const tz = frame.tz / tLen;
      ux = 0;
      uy = 1;
      uz = 0;
      const alongUp = ux * tx + uy * ty + uz * tz;
      ux -= tx * alongUp;
      uy -= ty * alongUp;
      uz -= tz * alongUp;
      const upLen = Math.hypot(ux, uy, uz) || 1;
      ux /= upLen;
      uy /= upLen;
      uz /= upLen;
    }
    const along = _skillLook.x * ux + _skillLook.y * uy + _skillLook.z * uz;
    let dx = _skillLook.x - ux * along;
    let dz = _skillLook.z - uz * along;
    const mag = Math.hypot(dx, dz);
    if (mag > 0.08) return { dx: dx / mag, dz: dz / mag };
    const sign = this.rearViewActive() ? -1 : 1;
    return { dx: Math.sin(caster.yaw) * sign, dz: Math.cos(caster.yaw) * sign };
  }

  private skillSideOrigin(owner: KartBody, side: number, dx: number, dz: number): { x: number; y: number; z: number } {
    const half = KART_BODY_WIDTH * 0.5;
    const mag = Math.hypot(dx, dz) || 1;
    const fx = dx / mag;
    const fz = dz / mag;
    const rx = Math.cos(owner.yaw);
    const rz = -Math.sin(owner.yaw);
    return {
      x: owner.x + rx * side * (half + SKILL_SIDE_OUTSET) + fx * SKILL_SIDE_FORWARD,
      y: owner.y + SKILL_SIDE_Y,
      z: owner.z + rz * side * (half + SKILL_SIDE_OUTSET) + fz * SKILL_SIDE_FORWARD,
    };
  }

  private spawnSkillBolt(
    cast: { id: string; x: number; y: number; z: number; yaw: number },
    kind: CharacterId,
    targetId: string,
    dx: number,
    dz: number,
    speed: number,
    maxDist: number,
    radius: number,
    side = 0,
    volleyId = "",
    hit?: Set<string>,
  ): void {
    const owner = this.racers.find((racer) => racer.body.id === cast.id)?.body;
    const origin = owner && side !== 0 ? this.skillSideOrigin(owner, side, dx, dz) : null;
    const x = origin?.x ?? owner?.x ?? cast.x;
    const y = origin?.y ?? (owner?.y ?? cast.y) + (kind === "hamster" ? 0.9 : kind === "bull" ? 0.2 : 0.7);
    const z = origin?.z ?? owner?.z ?? cast.z;
    const mag = Math.hypot(dx, dz) || 1;
    const ndx = dx / mag;
    const ndz = dz / mag;
    this.skillSeq += 1;
    const proj = projectNear(this.runtime, x, z, owner?.s ?? 0, y, ndx, ndz);
    this.skillBolts.push({
      id: `bolt-${this.skillSeq}`,
      volleyId: volleyId || `volley-${this.skillSeq}`,
      kind,
      ownerId: cast.id,
      targetId,
      x,
      y,
      z,
      dx: ndx,
      dz: ndz,
      speed,
      traveled: 0,
      maxDist,
      age: 0,
      radius,
      side,
      hit: hit ?? new Set(),
      s: proj.s,
      d: proj.lateral,
      homing: kind !== "bull",
      eta: 99,
      approach: 0,
    });
  }

  private grantSkillCasterBuff(owner: KartBody, kind: CharacterId): void {
    if (this.isNetDriven(owner)) return;
    if (kind === "bull") grantBoost(owner, BULL_A_BOOST_MUL, BULL_A_BOOST_SEC);
    if (kind === "tanuki") {
      grantBoost(owner, TANUKI_A_BOOST_MUL, TANUKI_A_BOOST_SEC);
      owner.driftChargeTime = Math.min(DRIFT_CHARGE.tier3, owner.driftChargeTime + TANUKI_A_DRIFT_CHARGE_BONUS);
    }
    if (kind === "bear") {
      healTirePercent(owner, BEAR_A_TIRE_COOL_RATIO);
      owner.tireWearTimer = 0;
    }
  }

  private launchQueuedSkill(launch: { ownerId: string; kind: CharacterId; targetId: string; wait: number; dx: number; dz: number; spread?: number; buff?: boolean }): void {
    const owner = this.racers.find((racer) => racer.body.id === launch.ownerId)?.body;
    if (!owner) return;
    const spec = getUniqueSkill(launch.kind);
    this.drivingVfx.shockwave(owner.x, owner.y, owner.z, owner.yaw, _themeColor.set(spec.theme).getHex());
    this.skillVfx.playSideMuzzle({
      id: owner.id,
      characterId: launch.kind,
      x: owner.x,
      y: owner.y,
      z: owner.z,
      yaw: owner.yaw,
      dx: launch.dx,
      dz: launch.dz,
    });
    const casterRacer = this.racers.find((racer) => racer.body.id === owner.id);
    if (casterRacer) casterRacer.willy = Math.max(casterRacer.willy, (WILLY_PITCH_DEG * 1.45 * Math.PI) / 180);
    if (launch.buff) this.grantSkillCasterBuff(owner, launch.kind);
    if (this.isLocalKart(owner)) this.audio.playLocalProj(owner.characterId);
    if (launch.kind === "bull") {
      this.spawnSkillBolt(
        { id: owner.id, x: owner.x, y: owner.y, z: owner.z, yaw: owner.yaw },
        "bull",
        "",
        Math.sin(owner.yaw),
        Math.cos(owner.yaw),
        0,
        0.5,
        1.2,
      );
      return;
    }
    const liveTarget = this.resolveSkillTarget(launch.targetId);
    const locked = liveTarget && !liveTarget.asleep && !this.kartInPit(liveTarget) ? liveTarget : null;
    const fire = locked ? this.skillAimAt(owner, locked) : { dx: launch.dx, dz: launch.dz };
    const dist = locked ? Math.max(HOMING_A_MIN_M, loopDelta(locked.s, owner.s, this.runtime.length)) : HOMING_A_MAX_M;
    const cruise = launch.kind === "tanuki" ? 46 : launch.kind === "bear" ? 52 : 50;
    const flight = Math.max(HOMING_A_APPROACH_SEC, dist / cruise);
    const speed = Math.max(cruise, dist / flight);
    owner.homingTargetId = locked?.id ?? "";
    this.spawnSkillBolt(
      { id: owner.id, x: owner.x, y: owner.y, z: owner.z, yaw: owner.yaw },
      launch.kind,
      locked?.id ?? "",
      fire.dx,
      fire.dz,
      speed,
      HOMING_A_MAX_M + 12,
      HOMING_A_HIT_RADIUS_M,
    );
  }

  private resolveSkillTarget(targetId: string): KartBody | null {
    if (!targetId) return null;
    if (targetId === this.netSelfId || targetId === this.player().body.id) return this.player().body;
    return this.racers.find((racer) => racer.body.id === targetId)?.body ?? null;
  }

  private chargeUltimate(body: KartBody, amount: number, popup = true): void {
    if (!this.skillClockOpen() || body.ultimateTimer > 0) return;
    if (body.pitPhase !== "none" || body.inPitLane || body.pitExpressing) return;
    const gained = addUltimateCharge(body, body.isPlayer ? amount : amount * ULTIMATE_CHARGE.aiMul);
    if (popup && gained > 0 && body.isPlayer) {
      this.ultChargeText = Number.isInteger(gained) ? `+${gained}%` : `+${gained.toFixed(1)}%`;
      this.ultChargeUntil = this.time + 0.7;
      this.ultChargeSeq += 1;
    }
  }

  private chargeSkillHit(body: KartBody): void {
    const used = this.ultHitCharge.get(body.id) ?? 0;
    const room = Math.max(0, ULTIMATE_CHARGE.skillHitCap - used);
    const add = Math.min(ULTIMATE_CHARGE.skillHit, room);
    if (add <= 0) return;
    this.ultHitCharge.set(body.id, used + add);
    this.chargeUltimate(body, add);
  }

  private restoreUltimateVisuals(): void {
    for (const racer of this.racers) {
      racer.visual.root.scale.set(1, 1, 1);
      racer.visual.tilt.scale.set(1, 1, 1);
      restoreKartVisual(racer.visual);
      clearSquashState(racer.body);
      racer.body.ceremonyTimer = 0;
      racer.body.bullHitVictims.clear();
      racer.body.bullHuntLane = null;
    }
    this.ultShakeUntil = 0;
    this.bearCamAge = -1;
    this.bearIceFlash = 0;
    this.hamsterGiantCamAge = -1;
    this.hamsterMeteorFlash = 0;
    this.camShake.reset();
    this.restoreSkillSky();
  }

  private endUltimate(body: KartBody): void {
    body.ultimateTimer = 0;
    body.ultimateSpeedMul = 1;
    body.ultimateMeteorsLeft = 0;
    body.ultimateStormWait = 0;
    const racer = this.racers.find((item) => item.body.id === body.id);
    if (racer) racer.visual.root.scale.set(1, 1, 1);
    body.ceremonyTimer = 0;
    body.bullHuntLane = null;
    if (body.isPlayer) {
      this.ultShakeUntil = 0;
      this.ultAura = 0;
      this.restoreSkillSky();
      this.skillVfx.reset();
    }
  }

  private tryCastUltimate(caster: KartBody, localPlayer: boolean): boolean {
    if (!this.skillClockOpen()) return false;
    if (caster.ultimateGauge < 100 || caster.ultimateTimer > 0 || caster.finished || caster.asleep || squashLocked(caster)) return false;
    beginUltimate(caster);
    const proj = projectNear(this.runtime, caster.x, caster.z, caster.s, caster.y, Math.sin(caster.yaw), Math.cos(caster.yaw));
    this.resolveUltimateCast({
      id: caster.id,
      character: caster.characterId,
      x: caster.x,
      y: caster.y,
      z: caster.z,
      yaw: caster.yaw,
      s: proj.s,
      d: proj.lateral,
    }, localPlayer);
    if (this.roomCode && (localPlayer || this.hostDrives(caster.id))) {
      this.net?.sendUltimateCast({
        id: localPlayer ? undefined : caster.id,
        character: caster.characterId,
        x: caster.x,
        y: caster.y,
        z: caster.z,
        yaw: caster.yaw,
        s: proj.s,
        d: proj.lateral,
      });
    }
    return true;
  }

  private applyRemoteUltimate(cast: NetUltimateCast): void {
    if (cast.id === this.player().body.id || cast.id === this.netSelfId) return;
    const racer = this.racers.find((item) => item.body.id === cast.id);
    if (racer) {
      racer.body.characterId = cast.character;
      beginUltimate(racer.body);
    }
    this.resolveUltimateCast(cast, false);
  }

  private resolveUltimateCast(cast: NetUltimateCast, localPlayer: boolean): void {
    const spec = getUltimate(cast.character);
    this.skillVfx.playUltimate({
      id: cast.id,
      characterId: cast.character,
      x: cast.x,
      y: cast.y,
      z: cast.z,
      yaw: cast.yaw,
    }, localPlayer, spec.duration);
    if (cast.character === "bear") this.spawnBearUltimateSlab(cast);
    if (cast.character === "hamster") this.startHamsterBarrage(cast.id);
    if (cast.character === "bull") {
      this.bullMantleAge.set(cast.id, 0);
      this.bullUltWas.set(cast.id, true);
      this.skillDebuffs = this.skillDebuffs.filter((item) => item.id !== cast.id);
      if (cast.id === this.player().body.id) this.leafUntil = 0;
      this.bullHornVfx.castFlash(cast.x, cast.y, cast.z);
      const player = this.player().body;
      this.camShake.trigger(0.55, BULL_CAST_SHAKE_SEC, { x: cast.x, z: cast.z }, { x: player.x, z: player.z });
      if (localPlayer) this.bullCamAge = 0;
      // SFX_HOOK: ult_bull_start
    }
    if (cast.character === "tanuki") this.startTanukiUltimate(cast);
    const listener = this.player().body;
    const ultDist = localPlayer ? 0 : Math.hypot(listener.x - cast.x, listener.z - cast.z);
    this.audio.playUlt(cast.character, ultDist);
    this.audio.playUltProj(cast.character, ultDist);
    if (localPlayer) {
      this.skillSkyAge = 0;
      this.skillSkyHold = cast.character === "bear" ? 0.8 : cast.character === "hamster" ? HAMSTER_METEOR_SKY_HOLD : SKILL_VFX.skyHold;
      this.skillSkyLeft = this.skillSkyHold + SKILL_VFX.skyRestore;
      this.ultShakeUntil = this.time + ULTIMATE_VFX.shakeSec;
      this.ultCastAge = 0;
      this.ultAuraOwner = cast.id;
      this.ultAura = 0;
      this.ultCastAge = 0;
      this.audio.playSfx("ult_cast");
      if (cast.character === "bear") {
        this.bearCamAge = 0;
        this.bearIceFlash = 0.35;
        this.audio.playSfx("ult_bear_thunder");
      }
      this.audio.duckUltBgm();
      // SFX_HOOK: ult_aura_start
    }
    void spec;
  }

  private tickUltimates(dt: number): void {
    if (!this.skillClockOpen()) return;
    const ranked = this.rankedRacers();
    for (const racer of this.racers) {
      const body = racer.body;
      if (body.asleep || body.finished) continue;
      if (body.tutorialDummy) {
        tickUltimateTimers(body, dt);
        continue;
      }
      if (this.isNetDriven(body)) tickUltimateTimers(body, dt);
      else {
        if (body.boostStarted) this.chargeUltimate(body, ULTIMATE_CHARGE.driftBoost);
        if (body.ultimateTimer <= 0) {
          const place = ranked.findIndex((item) => item.body.id === body.id) + 1;
          const rate = place >= 3 ? ULTIMATE_CHARGE.catchupPerSec : ULTIMATE_CHARGE.cruisePerSec;
          this.chargeUltimate(body, (body.isPlayer ? rate : rate * aiDifficultyPreset().catchupMul) * dt, false);
        }
        if (!body.isPlayer && body.ultimateGauge >= 100 && body.ultimateTimer <= 0 && this.time >= this.ultAiReadyAt) {
          const rivalNear = this.racers.some((rival) => rival.body.id !== body.id && !rival.body.asleep && !rival.body.finished && Math.hypot(rival.body.x - body.x, rival.body.z - body.z) <= 24);
          const bearReady = body.characterId === "bear" && this.bearAiShouldCast(body);
          const hamsterReady = body.characterId === "hamster" && this.hamsterAiShouldCast(body);
          const bullReady = body.characterId === "bull" && this.bullAiShouldCast(body);
          const tanukiReady = body.characterId === "tanuki" && this.tanukiAiShouldCast(body);
          if ((rivalNear || bearReady || hamsterReady || bullReady || tanukiReady) && Math.random() < aiDifficultyPreset().ultChance && this.tryCastUltimate(body, false)) this.ultAiReadyAt = this.time + ULTIMATE_CHARGE.aiStaggerSec;
          else this.ultAiReadyAt = this.time + 0.45;
        }
      }
      if (!ultimateActive(body) && !bullFinishActive(body)) {
        this.bullMantleAge.delete(body.id);
        body.bullHuntLane = null;
        continue;
      }
      if (body.characterId === "bear") {
        const slab = this.bearSlabs.find((item) => item.ownerId === body.id && slabIsActive(item));
        body.bearSlabLane = slab ? slab.centerD : null;
      }
      if (body.characterId === "bull") {
        const age = (this.bullMantleAge.get(body.id) ?? 0) + dt;
        this.bullMantleAge.set(body.id, age);
        if (ultimateActive(body)) this.aimBullHunt(body);
        else body.bullHuntLane = null;
        this.tickBullFinish(body);
      } else if (body.bullHuntLane !== null) body.bullHuntLane = null;
    }
  }

  private tickUniqueSkills(dt: number): void {
    if (!this.skillClockOpen()) return;
    for (const racer of this.racers) {
      if (this.isNetDriven(racer.body)) continue;
      const left = Math.max(0, (this.skillCd.get(racer.body.id) ?? UNIQUE_SKILL_START_DELAY_SEC) - dt);
      this.skillCd.set(racer.body.id, left);
      if (racer.body.isPlayer || racer.body.tutorialDummy || left > 0 || this.goTimer < UNIQUE_SKILL_START_DELAY_SEC) continue;
      const wait = (this.skillAiWait.get(racer.body.id) ?? UNIQUE_SKILL_AI_CHECK_MIN_SEC) - dt;
      if (wait > 0) {
        this.skillAiWait.set(racer.body.id, wait);
        continue;
      }
      this.skillAiWait.set(
        racer.body.id,
        UNIQUE_SKILL_AI_CHECK_MIN_SEC + Math.random() * (UNIQUE_SKILL_AI_CHECK_MAX_SEC - UNIQUE_SKILL_AI_CHECK_MIN_SEC),
      );
      if (this.findSkillTarget(racer.body) && Math.random() < aiDifficultyPreset().skillChance) this.tryCastUniqueSkill(racer.body);
    }
    for (const telegraph of this.skillTelegraphs) telegraph.age += dt;
    this.skillTelegraphs = this.skillTelegraphs.filter((telegraph) => telegraph.age < telegraph.duration);
    for (const launch of this.skillLaunches) launch.wait -= dt;
    const ready = this.skillLaunches.filter((launch) => launch.wait <= 0);
    this.skillLaunches = this.skillLaunches.filter((launch) => launch.wait > 0);
    for (const launch of ready) this.launchQueuedSkill(launch);
    for (const bolt of this.skillBolts) {
      if (bolt.maxDist <= 0) continue;
      bolt.age += dt;
      const owner = this.racers.find((racer) => racer.body.id === bolt.ownerId)?.body;
      if (bolt.kind === "bull") {
        if (owner) {
          bolt.x = owner.x;
          bolt.y = owner.y + 0.2;
          bolt.z = owner.z;
        }
        bolt.radius = 1.2 + Math.min(1, bolt.age / 0.5) * (BULL_A_HALF_M - 1.2);
        this.resolveSkillBoltHits(bolt);
        if (bolt.age >= 0.5) bolt.maxDist = 0;
        continue;
      }
      this.advanceHomingBolt(bolt, dt);
      const struck = this.resolveSkillBoltHits(bolt);
      if (struck || bolt.traveled >= bolt.maxDist || bolt.age > 4.2) {
        if (!struck) this.skillVfx.playHit({ kind: "spark", tint: bolt.kind, targetId: "", x: bolt.x, y: bolt.y, z: bolt.z });
        bolt.maxDist = 0;
      }
    }
    this.skillBolts = this.skillBolts.filter((bolt) => bolt.maxDist > 0);
    this.refreshHomingLocks();
    this.tickIncomingWarn();
  }

  private advanceHomingBolt(bolt: {
    kind: CharacterId;
    ownerId: string;
    targetId: string;
    x: number;
    y: number;
    z: number;
    dx: number;
    dz: number;
    speed: number;
    traveled: number;
    maxDist: number;
    s: number;
    d: number;
    homing: boolean;
    eta: number;
    approach: number;
  }, dt: number): void {
    const target = bolt.targetId ? this.resolveSkillTarget(bolt.targetId) : null;
    const live = Boolean(target && !target.asleep && !target.finished && !this.kartInPit(target) && target.id !== bolt.ownerId);
    const length = this.runtime.length;
    let goalS = bolt.s + bolt.speed * dt;
    let goalD = bolt.d;
    if (live && target) {
      const ahead = loopDelta(target.s, bolt.s, length);
      const dist = Math.hypot(target.x - bolt.x, target.z - bolt.z);
      bolt.eta = dist / Math.max(8, bolt.speed);
      const approaching = bolt.eta <= HOMING_A_APPROACH_SEC || ahead <= bolt.speed * HOMING_A_APPROACH_SEC;
      bolt.approach = approaching ? Math.min(1, 1 - Math.max(0, bolt.eta) / HOMING_A_APPROACH_SEC) : 0;
      const closeMul = approaching ? 1.18 + bolt.approach * 0.72 : 1;
      const step = bolt.speed * closeMul * dt;
      if (ahead > 0.15) goalS = bolt.s + Math.min(ahead, step);
      else goalS = bolt.s + step;
      const targetProj = projectNear(this.runtime, target.x, target.z, target.s, target.y);
      const blend = approaching ? 0.22 + bolt.approach * 0.5 : 0.14;
      goalD = bolt.d + (targetProj.lateral - bolt.d) * blend;
      bolt.traveled += step;
    } else {
      bolt.eta = 99;
      bolt.approach = 0;
      const step = bolt.speed * dt;
      goalS = bolt.s + step;
      bolt.traveled += step;
    }
    bolt.s = ((goalS % length) + length) % length;
    bolt.d = goalD;
    const frame = frameAt(this.runtime, bolt.s);
    bolt.x = frame.x + frame.nx * bolt.d;
    bolt.y = frame.y + SKILL_SIDE_Y;
    bolt.z = frame.z + frame.nz * bolt.d;
    const tLen = Math.hypot(frame.tx, frame.tz) || 1;
    bolt.dx = frame.tx / tLen;
    bolt.dz = frame.tz / tLen;
  }

  private refreshHomingLocks(): void {
    for (const racer of this.racers) {
      if (this.isNetDriven(racer.body)) continue;
      const flying = this.skillBolts.find((bolt) => bolt.ownerId === racer.body.id && bolt.homing && bolt.maxDist > 0);
      const waiting = this.skillTelegraphs.find((item) => item.ownerId === racer.body.id && item.targetId);
      const launching = this.skillLaunches.find((item) => item.ownerId === racer.body.id && item.targetId);
      racer.body.homingTargetId = flying?.targetId || waiting?.targetId || launching?.targetId || "";
    }
  }

  private tickIncomingWarn(): void {
    const player = this.player().body;
    let bestEta = 99;
    let icon = "❄";
    const iconOf = (kind: CharacterId): string => (kind === "bear" ? "❄" : kind === "hamster" ? "🌰" : kind === "tanuki" ? "🍀" : "🌋");
    for (const bolt of this.skillBolts) {
      if (bolt.maxDist <= 0 || bolt.ownerId === player.id) continue;
      if (bolt.kind === "bull") continue;
      if (bolt.targetId !== player.id && bolt.targetId !== this.netSelfId) continue;
      if (bolt.eta < bestEta) {
        bestEta = bolt.eta;
        icon = iconOf(bolt.kind);
      }
    }
    for (const launch of this.skillLaunches) {
      if (launch.ownerId === player.id) continue;
      if (launch.kind === "bull") {
        const owner = this.racers.find((racer) => racer.body.id === launch.ownerId)?.body;
        if (!owner) continue;
        if (Math.hypot(player.x - owner.x, player.z - owner.z) > BULL_A_HALF_M + 1.5) continue;
        const eta = Math.max(0.02, launch.wait);
        if (eta < bestEta) {
          bestEta = eta;
          icon = "🌋";
        }
        continue;
      }
      if (launch.targetId !== player.id && launch.targetId !== this.netSelfId) continue;
      const owner = this.racers.find((racer) => racer.body.id === launch.ownerId)?.body;
      const dist = owner ? Math.max(HOMING_A_MIN_M, loopDelta(player.s, owner.s, this.runtime.length)) : HOMING_A_MAX_M;
      const eta = launch.wait + dist / 50;
      if (eta < bestEta) {
        bestEta = eta;
        icon = iconOf(launch.kind);
      }
    }
    for (const telegraph of this.skillTelegraphs) {
      if (telegraph.ownerId === player.id) continue;
      if (telegraph.characterId === "bull") {
        const owner = this.racers.find((racer) => racer.body.id === telegraph.ownerId)?.body;
        if (!owner) continue;
        if (Math.hypot(player.x - owner.x, player.z - owner.z) > BULL_A_HALF_M + 1.5) continue;
        const eta = Math.max(0.02, telegraph.duration - telegraph.age);
        if (eta < bestEta) {
          bestEta = eta;
          icon = "🌋";
        }
        continue;
      }
      if (telegraph.targetId !== player.id && telegraph.targetId !== this.netSelfId) continue;
      const owner = this.racers.find((racer) => racer.body.id === telegraph.ownerId)?.body;
      const dist = owner ? Math.max(HOMING_A_MIN_M, loopDelta(player.s, owner.s, this.runtime.length)) : HOMING_A_MAX_M;
      const eta = Math.max(0, telegraph.duration - telegraph.age) + dist / 50;
      if (eta < bestEta) {
        bestEta = eta;
        icon = iconOf(telegraph.characterId);
      }
    }
    const warnWindow = bestEta <= HOMING_A_WARN_SEC && bestEta < 90;
    this.incomingWarnOn = this.state === "RACING" && warnWindow && !player.finished;
    this.incomingWarnRatio = warnWindow ? Math.max(0, Math.min(1, bestEta / HOMING_A_WARN_SEC)) : 1;
    this.incomingWarnHot = warnWindow && bestEta <= 0.38;
    this.incomingWarnIcon = icon;
    this.audio.tickIncomingWarn(this.incomingWarnOn, 1 - this.incomingWarnRatio);
  }

  private resolveSkillBoltHits(bolt: {
    id: string;
    volleyId: string;
    kind: CharacterId;
    ownerId: string;
    targetId?: string;
    x: number;
    y: number;
    z: number;
    dx: number;
    dz: number;
    radius: number;
    hit: Set<string>;
    maxDist: number;
  }): boolean {
    if (bolt.maxDist <= 0) return false;
    const ownerLocal = bolt.ownerId === this.player().body.id;
    const spec = getUniqueSkill(bolt.kind);
    const castId = bolt.volleyId || bolt.id;
    const owner = this.racers.find((racer) => racer.body.id === bolt.ownerId)?.body;
    const origin = projectNear(this.runtime, bolt.x, bolt.z, owner?.s ?? 0, bolt.y, bolt.dx, bolt.dz);
    let struck = false;
    for (const racer of this.racers) {
      if (racer.body.id === bolt.ownerId || racer.body.asleep || racer.body.finished || bolt.hit.has(racer.body.id)) continue;
      const local = this.trackLocalOffset(origin.s, origin.lateral, racer.body.x, racer.body.z, racer.body.y, racer.body.s);
      let inRange = false;
      if (bolt.kind === "bull") {
        inRange = Math.abs(local.longitudinal) <= BULL_A_HALF_M && Math.abs(local.lateral) <= BULL_A_HALF_M;
      } else {
        const locked = Boolean(bolt.targetId) && (racer.body.id === bolt.targetId || (bolt.targetId === this.netSelfId && racer.body.isPlayer));
        const radius = locked ? HOMING_A_HIT_RADIUS_M : Math.max(bolt.radius, 1.15);
        inRange = locked
          ? Math.hypot(racer.body.x - bolt.x, racer.body.z - bolt.z) <= radius + racer.body.radius
          : Math.hypot(local.longitudinal, local.lateral) <= radius;
        if (!locked && bolt.targetId) inRange = false;
      }
      if (!inRange) continue;
      bolt.hit.add(racer.body.id);
      struck = true;
      const remoteGhost = this.isNetDriven(racer.body);
      if (shieldActive(racer.body)) {
        this.noteBrakeGuard(racer.body, bolt.ownerId, `${castId}-${racer.body.id}`);
        continue;
      }
      if (this.skillBlocked(racer.body) || ultimateInvuln(racer.body)) {
        this.skillVfx.playHit({ kind: "block", targetId: racer.body.id, x: racer.body.x, y: racer.body.y, z: racer.body.z });
        if (ownerLocal) this.showSkillHitBadge([], 1, Math.round((1 - spec.slowFactor) * 100));
        continue;
      }
      if (this.tryGoldShieldBlock(racer.body)) continue;
      if (remoteGhost) {
        this.skillVfx.playHit({ kind: bolt.kind, targetId: racer.body.id, x: racer.body.x, y: racer.body.y, z: racer.body.z });
        this.reactSkillHit(racer.body, bolt.kind);
        continue;
      }
      if (bolt.kind === "hamster") {
        if (applyHamsterAcornHit(racer.body, racer.body.x - bolt.x, racer.body.z - bolt.z)) {
          if (racer.body.tutorialDummy) this.tutorialDummyHit = true;
          this.skillVfx.playHit({ kind: "hamster", targetId: racer.body.id, x: racer.body.x, y: racer.body.y, z: racer.body.z });
          this.reactSkillHit(racer.body, "hamster");
          if (ownerLocal) this.showSkillHitBadge([racer.body], 0, racer.body.skillAcornHits >= 2 ? 36 : 30);
          const ownerBody = this.racers.find((item) => item.body.id === bolt.ownerId)?.body;
          if (ownerBody) this.chargeSkillHit(ownerBody);
          this.noteCombatSfx(bolt.ownerId, racer.body);
        }
        continue;
      }
      if (bolt.kind === "bull") {
        const frame = frameAt(this.runtime, owner?.s ?? origin.s);
        const awayLong = Math.sign(local.longitudinal || 1);
        const awayLat = Math.sign(local.lateral || (racer.body.x >= bolt.x ? 1 : -1));
        const rx = frame.tx * awayLong + frame.nx * awayLat;
        const rz = frame.tz * awayLong + frame.nz * awayLat;
        applySkillShove(racer.body, rx, rz, spec.shoveMul ?? 1.65);
      }
      if (bolt.kind === "tanuki") {
        const frame = frameAt(this.runtime, racer.body.s);
        const side = Math.sign(local.lateral || 1);
        applySkillShove(racer.body, frame.nx * side, frame.nz * side, 1.15);
      }
      this.applySkillHit(bolt.ownerId, ownerLocal, racer.body, bolt.kind, spec.slowFactor, spec.slowSec, `${castId}-${racer.body.id}`);
      if (bolt.kind === "tanuki" && racer.body.isPlayer && !shieldActive(racer.body) && !this.skillBlocked(racer.body)) {
        this.leafUntil = this.time + (spec.leafSec ?? 2);
      }
    }
    return struck;
  }

  private skyUniforms(): {
    zenith: THREE.Color;
    horizon: THREE.Color;
    cloudLit: THREE.Color;
    cloudShade: THREE.Color;
  } | null {
    if (this.cachedSkyUniforms !== undefined) return this.cachedSkyUniforms;
    const sky = this.view?.sky.object;
    if (!sky) return null;
    let found: {
      zenith: THREE.Color;
      horizon: THREE.Color;
      cloudLit: THREE.Color;
      cloudShade: THREE.Color;
    } | null = null;
    sky.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      const material = mesh.material as THREE.ShaderMaterial | undefined;
      if (!material?.uniforms?.uZenith) return;
      found = {
        zenith: material.uniforms.uZenith.value as THREE.Color,
        horizon: material.uniforms.uHorizon.value as THREE.Color,
        cloudLit: material.uniforms.uCloudLit.value as THREE.Color,
        cloudShade: material.uniforms.uCloudShade.value as THREE.Color,
      };
    });
    this.cachedSkyUniforms = found;
    return found;
  }

  private restoreSkillSky(): void {
    this.skillSkyLeft = 0;
    this.skillSkyAge = 0;
    this.skillSkyHold = SKILL_VFX.skyHold;
    if (this.pitLookActive) {
      this.applyPitHubLook();
    } else if (this.lastAtmo) {
      this.applyAtmosphere(this.lastAtmo);
    }
    const uniforms = this.skyUniforms();
    if (uniforms && this.skyStormBackup) {
      uniforms.zenith.copy(this.skyStormBackup.zenith);
      uniforms.horizon.copy(this.skyStormBackup.horizon);
      uniforms.cloudLit.copy(this.skyStormBackup.cloudLit);
      uniforms.cloudShade.copy(this.skyStormBackup.cloudShade);
    }
    this.skyStormBackup = null;
  }

  private tickSkillSky(dt: number): void {
    if (this.skillSkyLeft <= 0 || !this.lastAtmo) return;
    if (isPitLocked(this.state) || isPitCutscene(this.state) || isPitExpress(this.state)) {
      this.restoreSkillSky();
      return;
    }
    this.skillSkyAge += dt;
    this.skillSkyLeft = Math.max(0, this.skillSkyHold + SKILL_VFX.skyRestore - this.skillSkyAge);
    let dim = 1;
    if (this.skillSkyAge < SKILL_VFX.skyDimIn) dim = this.skillSkyAge / SKILL_VFX.skyDimIn;
    else if (this.skillSkyAge > this.skillSkyHold) {
      dim = Math.max(0, 1 - (this.skillSkyAge - this.skillSkyHold) / SKILL_VFX.skyRestore);
    }
    const storm = 1 - dim * 0.58;
    const hdri = this.hdriHandle?.preset;
    this.hemi.intensity = (hdri ? hdri.hemiIntensity : this.lastAtmo.hemiIntensity) * storm;
    this.ambient.intensity = (hdri ? hdri.ambientIntensity : this.lastAtmo.ambientIntensity) * storm;
    this.sun.intensity = (hdri ? hdri.sunIntensity : this.lastAtmo.sunIntensity) * storm;
    this.renderer.toneMappingExposure = (hdri ? hdri.toneMappingExposure : this.lastAtmo.exposure) * (1 - dim * 0.18);
    this.hemi.color.setHex(this.lastAtmo.hemiSky).lerp(_stormHemi, dim);
    this.hemi.groundColor.setHex(this.lastAtmo.hemiGround).lerp(_stormGround, dim);
    this.ambient.color.setHex(this.lastAtmo.ambient).lerp(_stormAmbient, dim);
    if (this.hdriHandle && this.scene.background === this.hdriHandle.source) {
      this.scene.backgroundIntensity = this.hdriHandle.preset.backgroundIntensity * (1 - dim * 0.28);
      this.scene.environmentIntensity = this.hdriHandle.preset.envMapIntensity * (1 - dim * 0.22);
    } else if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(this.lastAtmo.background).lerp(_stormBg, dim);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(this.lastAtmo.fog).lerp(_stormFog, dim);
      this.scene.fog.density = this.lastAtmo.fogDensity * (isMobileGpu() ? 1.45 : 1) * (1 + dim * 0.35);
    }
    const uniforms = this.skyUniforms();
    if (uniforms) {
      if (!this.skyStormBackup) {
        this.skyStormBackup = {
          zenith: uniforms.zenith.clone(),
          horizon: uniforms.horizon.clone(),
          cloudLit: uniforms.cloudLit.clone(),
          cloudShade: uniforms.cloudShade.clone(),
        };
      }
      uniforms.zenith.copy(this.skyStormBackup.zenith).lerp(_stormZenith, dim);
      uniforms.horizon.copy(this.skyStormBackup.horizon).lerp(_stormHorizon, dim);
      uniforms.cloudLit.copy(this.skyStormBackup.cloudLit).lerp(_stormCloudLit, dim);
      uniforms.cloudShade.copy(this.skyStormBackup.cloudShade).lerp(_stormCloudShade, dim);
    }
    if (this.skillSkyLeft <= 0) this.restoreSkillSky();
  }

  private clearUltimateStage(): void {
    this.bearSlabs = [];
    this.bearSlabVfx.reset();
    this.hamsterBarrages = [];
    this.hamsterMeteors = [];
    this.hamsterMeteorVfx.reset();
    this.bullHornVfx.reset();
    this.bullMantleAge.clear();
    this.bullUltWas.clear();
    this.bullCamAge = -1;
    this.tanukiStorms = [];
    this.tanukiSteals = [];
    this.tanukiTornadoVfx.reset();
    this.camShake.reset();
    this.ultAura = 0;
    this.ultCastAge = 0;
    this.ultAuraOwner = "";
    this.bearCamAge = -1;
    this.bearIceFlash = 0;
    this.hamsterGiantCamAge = -1;
    this.hamsterMeteorFlash = 0;
  }

  private meteorAuthority(ownerId: string): boolean {
    const owner = this.racers.find((racer) => racer.body.id === ownerId)?.body;
    if (!owner) return false;
    if (!this.roomCode) return !this.isNetDriven(owner);
    if (owner.isPlayer) return true;
    return this.hostDrives(ownerId);
  }

  private onMeteorImpact(event: MeteorImpactEvent): void {
    const player = this.player().body;
    if (event.type === "giant") {
      this.audio.hamsterGiantImpact();
      this.camShake.trigger(1.25, HAMSTER_METEOR_GIANT_SHAKE_SEC);
      if (event.casterId === player.id || this.racers.some((racer) => racer.body.isPlayer)) {
        this.hamsterGiantCamAge = 0;
        this.hamsterMeteorFlash = 1;
      }
      return;
    }
    this.audio.hamsterMeteorImpact();
    this.camShake.trigger(0.22, 0.28, event.position, { x: player.x, z: player.z });
  }

  private startHamsterBarrage(ownerId: string): void {
    this.hamsterBarrages = this.hamsterBarrages.filter((item) => item.ownerId !== ownerId);
    this.hamsterMeteors = this.hamsterMeteors.filter((item) => item.ownerId !== ownerId);
    this.hamsterBarrages.push(startBarrage(ownerId));
  }

  private applyRemoteUltMeteor(shot: NetUltMeteor): void {
    if (shot.id === this.player().body.id) return;
    if (this.hamsterMeteors.some((item) => item.ownerId === shot.id && item.index === shot.index)) return;
    const meteor = spawnMeteor(this.runtime, shot.id, shot.index, shot.s, shot.d, shot.spawnAge, shot.fallSec, shot.kind);
    const barrage = this.hamsterBarrages.find((item) => item.ownerId === shot.id);
    if (barrage) meteor.age = Math.max(0, barrage.age - shot.spawnAge);
    if (meteor.age >= meteor.fallSec) meteor.impacted = meteor.age > meteor.fallSec + 0.08;
    if (isFinalMeteor(meteor)) meteor.targetId = inferFinalTarget(this.runtime, meteor, this.racers.map((racer) => racer.body));
    this.hamsterMeteors.push(meteor);
    this.playMeteorFallSfx(meteor.kind);
  }

  private hamsterAiShouldCast(body: KartBody): boolean {
    return this.racers.some((rival) => rivalInMeteorRange(this.runtime, body, rival.body));
  }

  private tanukiAiShouldCast(body: KartBody): boolean {
    const clovers = body.isPlayer ? this.clovers : body.cloverCount;
    if (clovers >= 1) return true;
    const span = kartMeters(TANUKI_TORNADO_SPAN_KM);
    let near = 0;
    for (const rival of this.racers) {
      if (rival.body.id === body.id || rival.body.asleep || rival.body.finished) continue;
      if (Math.abs(loopDelta(rival.body.s, body.s, this.runtime.length)) <= span) near += 1;
    }
    return near >= 2;
  }

  private playerCloverGoal(): number {
    return getCloverRewardThreshold(this.player().body.characterId);
  }

  private cloverGoalOf(body: KartBody): number {
    return getCloverRewardThreshold(body.characterId);
  }

  private cloverOf(body: KartBody): number {
    return body.isPlayer ? this.clovers : body.cloverCount;
  }

  private clearCloverGraceAll(): void {
    for (const racer of this.racers) clearCloverGrace(racer.body);
  }

  private canOpenTutorialCloverReward(): boolean {
    if (!this.isSoloTutorial()) return true;
    return this.tutorialCloverOpen && this.tutorialLesson?.lessonId() === 3;
  }

  private spendCloverRewards(racer: Racer, playerToast: boolean): void {
    const goal = this.cloverGoalOf(racer.body);
    if (racer.body.isPlayer) {
      if (!this.canOpenTutorialCloverReward()) return;
      if (this.isSoloTutorial() && this.tutorialRewardShown) return;
      while (this.clovers >= goal) {
        this.clovers -= goal;
        racer.body.cloverCount = this.clovers;
        this.audio.cloverAwaken();
        this.triggerAwaken(racer);
        this.openOffer();
        if (playerToast) this.pushToast(`클로버 ${goal}개! 보상 2장 중 1장을 고르세요`);
        if (this.isSoloTutorial()) {
          this.tutorialRewardShown = true;
          break;
        }
      }
      return;
    }
    while (racer.body.cloverCount >= goal) {
      racer.body.cloverCount -= goal;
      this.triggerAwaken(racer);
      this.autoPickAiReward(racer);
    }
  }

  private netKartId(body: KartBody): string {
    if (body.isPlayer) return this.netSelfId || body.id;
    return body.id;
  }

  private kartByNetId(id: string): KartBody | undefined {
    if (id === this.netSelfId || id === this.player().body.id) return this.player().body;
    return this.racers.find((item) => item.body.id === id)?.body;
  }

  private startTanukiUltimate(cast: { id: string; s?: number; x: number; z: number; y: number; yaw: number }): void {
    const owner = this.racers.find((item) => item.body.id === cast.id)?.body;
    const proj = owner
      ? projectNear(this.runtime, owner.x, owner.z, owner.s, owner.y, Math.sin(owner.yaw), Math.cos(owner.yaw))
      : projectNear(this.runtime, cast.x, cast.z, cast.s, cast.y, Math.sin(cast.yaw), Math.cos(cast.yaw));
    const castS = typeof cast.s === "number" ? cast.s : proj.s;
    let storm = this.tanukiStorms.find((item) => item.ownerId === cast.id);
    if (!storm) {
      storm = spawnTanukiTornado(cast.id, castS, this.runtime.length, proj.lateral);
      this.tanukiStorms.push(storm);
      // SFX_HOOK: ult_raccoon_tornado_start
    }
    if (!this.meteorAuthority(cast.id) || storm.stealApplied) return;
    storm.stealApplied = true;
    if (this.roomCode) {
      this.net?.sendUltTanuki({
        id: owner?.isPlayer ? undefined : cast.id,
        castS: storm.castS,
        startS: storm.startS,
        endS: storm.endS,
        startTime: this.raceTime,
        duration: TANUKI_ULT_SEC,
        stolen: "",
        casterClover: owner ? this.cloverOf(owner) : 0,
      });
    }
  }

  private applyRemoteUltTanuki(cast: NetUltTanuki): void {
    if (cast.id === this.player().body.id || cast.id === this.netSelfId) return;
    let storm = this.tanukiStorms.find((item) => item.ownerId === cast.id);
    if (!storm) {
      storm = spawnTanukiTornado(cast.id, cast.castS, this.runtime.length);
      storm.startS = cast.startS;
      storm.endS = cast.endS;
      storm.age = Math.max(0, this.raceTime - cast.startTime);
      const remoteCaster = this.racers.find((item) => item.body.id === cast.id)?.body;
      if (remoteCaster) {
        const anchor = projectNear(this.runtime, remoteCaster.x, remoteCaster.z, remoteCaster.s, remoteCaster.y, Math.sin(remoteCaster.yaw), Math.cos(remoteCaster.yaw));
        storm.anchorS = anchor.s;
        storm.anchorD = anchor.lateral;
      }
      this.tanukiStorms.push(storm);
    }
    storm.stealApplied = true;
  }

  private tickTanukiTornado(dt: number): void {
    if (this.state !== "RACING" || isPitLocked(this.state) || isPitExpress(this.state) || isPitCutscene(this.state)) {
      if (this.tanukiStorms.length > 0 || this.tanukiSteals.length > 0) {
        this.tanukiStorms = [];
        this.tanukiSteals = [];
        this.tanukiTornadoVfx.reset();
        this.tanukiWindAcc = 0;
        this.tanukiThunderAcc = 0;
      }
      return;
    }
    const liveStorm = this.tanukiStorms.some((storm) => storm.age < TANUKI_EXPLODE_AT);
    if (liveStorm) {
      this.tanukiWindAcc += dt;
      this.tanukiThunderAcc += dt;
      if (this.tanukiWindAcc >= 0.48) {
        this.tanukiWindAcc = 0;
        this.audio.tanukiTornadoWind();
      }
      if (this.tanukiThunderAcc >= 0.86) {
        this.tanukiThunderAcc = 0;
        this.audio.tanukiThunder();
      }
    } else {
      this.tanukiWindAcc = 0;
      this.tanukiThunderAcc = 0;
    }
    for (const storm of this.tanukiStorms) {
      const owner = this.racers.find((item) => item.body.id === storm.ownerId)?.body;
      if (!owner || owner.asleep || owner.pitPhase !== "none") {
        storm.age = TANUKI_ULT_SEC + 1;
        continue;
      }
      if (owner) {
        const proj = projectNear(this.runtime, owner.x, owner.z, owner.s, owner.y, Math.sin(owner.yaw), Math.cos(owner.yaw));
        trackTornadoAnchor(storm, proj.s, proj.lateral, dt, owner.speed);
      }
      const prev = storm.age;
      storm.age += dt;
      if (!storm.riseShaken && prev < 0.3 && storm.age >= 0.3) {
        storm.riseShaken = true;
        const world = tornadoWorld(this.runtime, storm);
        const player = this.player().body;
        this.camShake.trigger(0.22, 0.22, { x: world.x, z: world.z }, { x: player.x, z: player.z });
      }
      if (!storm.mergeShaken && prev < TANUKI_TWIN_SPLIT_SEC && storm.age >= TANUKI_TWIN_SPLIT_SEC) {
        storm.mergeShaken = true;
        const world = tornadoWorld(this.runtime, storm);
        const player = this.player().body;
        this.camShake.trigger(0.9, 0.34, { x: world.x, z: world.z }, { x: player.x, z: player.z });
        this.audio.tanukiMerge();
      }
      if (!storm.exploded && prev < TANUKI_EXPLODE_AT && storm.age >= TANUKI_EXPLODE_AT) {
        storm.exploded = true;
        this.onTornadoExplode(tornadoExplodeEvent(this.runtime, storm));
      }
      if (prev < TANUKI_ULT_SEC && storm.age >= TANUKI_ULT_SEC) {
        // SFX_HOOK: ult_raccoon_tornado_end
      }
    }
    this.tanukiHitCircles.length = 0;
    this.tanukiSplitSamples.length = 0;
    this.tanukiExplodeEvents.length = 0;
    for (const storm of this.tanukiStorms) {
      this.tanukiHitCircles.push(...tornadoHitCircles(this.runtime, storm));
      this.tanukiSplitSamples.push(...tornadoSplitSamples(this.runtime, storm));
      if (storm.exploded) this.tanukiExplodeEvents.push(tornadoExplodeEvent(this.runtime, storm));
    }
    this.tanukiStorms = this.tanukiStorms.filter(tornadoLive);
    this.tanukiSteals = [];
  }

  private onTornadoExplode(event: TornadoExplodeEvent): void {
    const player = this.player().body;
    const caster = this.racers.find((item) => item.body.id === event.casterId)?.body;
    const nearBoom = Math.hypot(player.x - event.position.x, player.z - event.position.z) <= event.radius + 6;
    if (caster?.isPlayer || nearBoom) this.camShake.trigger(2.15, TANUKI_EXPLODE_SHAKE_SEC);
    this.audio.tanukiExplode();
    for (const racer of this.racers) {
      const body = racer.body;
      if (body.id === event.casterId || body.asleep || body.finished || this.isNetDriven(body)) continue;
      if (body.pitPhase !== "none" || body.inPitLane) continue;
      if (!kartInExplode(this.runtime, event, body)) continue;
      this.noteUltPierce(body);
      if (this.ultimateBlocked(body)) {
        releaseTornadoPull(body);
        this.skillVfx.playHit({ kind: "block", targetId: body.id, x: body.x, y: body.y, z: body.z });
        continue;
      }
      if (!applyStormStun(body)) continue;
      applyTornadoKnockback(body, this.runtime, event.d);
      this.triggerHit(racer, false);
      this.audio.tanukiStunSpin();
      this.playSkillImpact(racer, "tanuki");
      this.noteCombatSfx(event.casterId, body);
      if (body.isPlayer) {
        this.flashHitVignette(body);
        this.skillHitText = "폭풍 기절! (1.0s)";
        this.skillHitUntil = this.time + 1.05;
        this.skillHitSeq += 1;
      }
    }
  }

  private playTornadoWallImpact(racer: Racer): void {
    const body = racer.body;
    const nx = body.x - body.impactX;
    const nz = body.z - body.impactZ;
    const len = Math.hypot(nx, nz) || 1;
    if (!body.isPlayer || !body.wallHit) this.impacts.burst(body.impactX, body.y, body.impactZ, nx / len, nz / len);
    this.drivingVfx.burstDriftSparks(body.impactX, body.y, body.impactZ, body.yaw, 3);
    if (body.isPlayer) this.hitMicroShake = HIT_MICRO_SHAKE_SEC;
  }

  private applyTanukiHits(): void {
    if (this.tanukiStorms.length === 0 || this.state !== "RACING") return;
    for (const storm of this.tanukiStorms) {
      if (storm.age >= TANUKI_EXPLODE_AT) continue;
      for (const racer of this.racers) {
        const body = racer.body;
        if (body.id === storm.ownerId || body.asleep || body.finished || this.isNetDriven(body)) continue;
        if (body.pitPhase !== "none" || body.inPitLane) {
          if (storm.captured.delete(body.id)) releaseTornadoPull(body);
          continue;
        }
        if (!storm.captured.has(body.id) && !kartInTornado(this.runtime, storm, body)) continue;
        this.noteUltPierce(body);
        if (this.ultimateBlocked(body)) {
          if (storm.captured.delete(body.id)) releaseTornadoPull(body);
          if (!storm.pullNoted.has(`block:${body.id}`)) {
            storm.pullNoted.add(`block:${body.id}`);
            this.skillVfx.playHit({ kind: "block", targetId: body.id, x: body.x, y: body.y, z: body.z });
          }
          continue;
        }
        applyTanukiPull(this.runtime, storm, body);
        if (!applyTornadoAirborne(body)) continue;
        this.playSkillImpact(racer, "tanuki");
        this.noteCombatSfx(storm.ownerId, body);
        if (body.isPlayer) {
          this.flashHitVignette(body);
          this.skillHitText = "🌪️ 공중 부양! (1.5s)";
          this.skillHitUntil = this.time + 1.05;
          this.skillHitSeq += 1;
        }
      }
    }
  }

  private syncTanukiTornadoVfx(dt: number): void {
    const pulls = this.tanukiPullScratch;
    pulls.length = 0;
    for (const storm of this.tanukiStorms) {
      const world = tornadoWorld(this.runtime, storm);
      for (const racer of this.racers) {
        if (racer.body.id === storm.ownerId || racer.body.asleep || !racer.visual.root.visible) continue;
        if (pitExitBuffActive(racer.body) || ultimateInvuln(racer.body)) continue;
        if (storm.age >= TANUKI_EXPLODE_AT) continue;
        if (!storm.captured.has(racer.body.id) && !kartInTornado(this.runtime, storm, racer.body)) continue;
        pulls.push({
          id: racer.body.id,
          x: racer.body.x,
          y: racer.body.y,
          z: racer.body.z,
          tx: world.x,
          ty: world.y,
          tz: world.z,
        });
      }
    }
    this.tanukiTornadoVfx.sync(this.runtime, this.tanukiStorms, this.tanukiSteals, pulls, dt);
  }

  private kartSquashScale(racer: { body: KartBody; visual: KartVisual }): number {
    void racer;
    return 1;
  }

  private bullAiShouldCast(body: KartBody): boolean {
    return this.racers.some((rival) => {
      if (rival.body.id === body.id || rival.body.asleep || rival.body.finished) return false;
      const dist = Math.hypot(rival.body.x - body.x, rival.body.z - body.z);
      if (dist >= BULL_AI_HUNT_MIN_M && dist <= BULL_AI_HUNT_MAX_M) return true;
      const gap = rival.body.s - body.s;
      const wrapped = gap < -this.runtime.length * 0.5 ? gap + this.runtime.length : gap;
      if (wrapped > 2 && wrapped < BULL_AI_HUNT_MAX_M && (rival.body.skillSlowTimer > 0 || rival.body.slabSlowing)) return true;
      return this.bearSlabs.some((slab) => slabIsActive(slab) && Math.abs(slab.s0 - body.s) < 28);
    });
  }

  private aimBullHunt(body: KartBody): void {
    let best: KartBody | null = null;
    let bestDist = BULL_AI_HUNT_MAX_M;
    for (const rival of this.racers) {
      if (rival.body.id === body.id || rival.body.asleep || rival.body.finished) continue;
      if (body.bullHitVictims.has(rival.body.id)) continue;
      const dist = Math.hypot(rival.body.x - body.x, rival.body.z - body.z);
      if (dist < bestDist) {
        best = rival.body;
        bestDist = dist;
      }
    }
    if (!best) {
      body.bullHuntLane = null;
      return;
    }
    const proj = projectNear(this.runtime, best.x, best.z, best.s, best.y, Math.sin(best.yaw), Math.cos(best.yaw));
    body.bullHuntLane = proj.lateral;
  }

  private resolveBullCrush(): void {
    if (this.state !== "RACING") return;
    for (const finisher of this.racers) this.tickBullFinish(finisher.body);
    for (const bull of this.racers) {
      if (!ultimateActive(bull.body) || bull.body.characterId !== "bull" || bull.body.asleep || bull.body.finished) continue;
      for (const rival of this.racers) {
        if (rival.body.id === bull.body.id || rival.body.asleep || rival.body.finished) continue;
        const dist = Math.hypot(rival.body.x - bull.body.x, rival.body.z - bull.body.z);
        if (dist > bull.body.radius + rival.body.radius + 0.08) continue;
        if (bull.body.bullHitVictims.has(rival.body.id) || rival.body.squashStunTimer > 0 || rival.body.squashRecover > 0) continue;
        bull.body.bullHitVictims.add(rival.body.id);
        const mx = (bull.body.x + rival.body.x) * 0.5;
        const mz = (bull.body.z + rival.body.z) * 0.5;
        this.noteUltPierce(rival.body);
        if (bullCrushImmune(rival.body)) {
          this.bullHornVfx.clashBurst(mx, rival.body.y, mz);
          continue;
        }
        bull.body.ceremonyTimer = BULL_CEREMONY_SEC;
        this.bullHornVfx.crushBurst(mx, rival.body.y, mz);
        const player = this.player().body;
        this.camShake.trigger(0.72, BULL_CRUSH_SHAKE_SEC, { x: mx, z: mz }, { x: player.x, z: player.z });
        // SFX_HOOK: ult_bull_crush_hit
        if (!this.isNetDriven(rival.body)) {
          applySquashStun(rival.body);
        }
        this.startHitSpin(rival);
        this.playSkillImpact(rival, "bull");
        this.noteCombatSfx(bull.body.id, rival.body);
        if (bull.body.isPlayer) {
          this.skillHitText = "🔥 폭주 충돌! RAM!";
          this.skillHitUntil = this.time + 1.1;
          this.skillHitSeq += 1;
        }
        if (rival.body.isPlayer) {
          this.flashHitVignette(rival.body);
          this.skillHitText = "💥 튕겨남!";
          this.skillHitUntil = this.time + 1.2;
          this.skillHitSeq += 1;
        }
      }
    }
  }

  private tickBullFinish(body: KartBody): void {
    if (!bullFinishActive(body)) return;
    if (body.bullFinishAge < BULL_FINISH_SLAM_AT || body.bullFinishFired) return;
    body.bullFinishFired = true;
    this.bullHornVfx.finishBurst(body.x, body.y, body.z, body.yaw);
    const player = this.player().body;
    this.camShake.trigger(body.isPlayer ? 1.35 : 0.95, BULL_FINISH_SHAKE_SEC, { x: body.x, z: body.z }, { x: player.x, z: player.z });
    if (body.isPlayer) this.bullCamAge = 0;
    for (const rival of this.racers) {
      if (rival.body.id === body.id || rival.body.asleep || rival.body.finished) continue;
      const dx = rival.body.x - body.x;
      const dz = rival.body.z - body.z;
      const dist = Math.hypot(dx, dz);
      if (dist > BULL_FINISH_RADIUS_M) continue;
      if (Math.abs(rival.body.y - body.y) >= 4.2 && !rival.body.loopLocked && !body.loopLocked) continue;
      this.noteUltPierce(rival.body);
      if (bullCrushImmune(rival.body)) {
        this.bullHornVfx.clashBurst(rival.body.x, rival.body.y, rival.body.z);
        continue;
      }
      if (!this.isNetDriven(rival.body)) applyBullFinishWallKnock(rival.body, this.runtime);
      this.startHitSpin(rival);
      this.playSkillImpact(rival, "bull");
      if (rival.body.isPlayer) {
        this.flashHitVignette(rival.body);
        this.skillHitText = "🌋 대지 분쇄!";
        this.skillHitUntil = this.time + 1.2;
        this.skillHitSeq += 1;
      }
    }
    if (body.isPlayer) {
      this.skillHitText = "🌋 대지 분쇄 폭발!";
      this.skillHitUntil = this.time + 1.1;
      this.skillHitSeq += 1;
    }
  }

  private syncBullHornVfx(dt: number): void {
    let mantleN = 0;
    for (const racer of this.racers) {
      if (!ultimateInvuln(racer.body) || racer.body.asleep || !racer.visual.root.visible) continue;
      const age = this.bullMantleAge.get(racer.body.id) ?? Math.max(0, getUltimate("bull").duration - racer.body.ultimateTimer);
      const finishHop = bullFinishActive(racer.body) ? Math.sin(Math.min(1, racer.body.bullFinishAge / BULL_FINISH_SEC) * Math.PI) * 0.55 : 0;
      const slot = this.mantleViews[mantleN] ?? (this.mantleViews[mantleN] = {
        id: racer.body.id, x: racer.body.x, y: racer.body.y, z: racer.body.z, yaw: racer.body.yaw, age, remain: racer.body.ultimateTimer, ceremony: racer.body.ceremonyTimer,
      });
      slot.id = racer.body.id;
      slot.x = racer.body.x;
      slot.y = racer.body.y + finishHop;
      slot.z = racer.body.z;
      slot.yaw = racer.body.yaw;
      slot.age = age;
      slot.remain = Math.max(racer.body.ultimateTimer, racer.body.bullFinishTimer);
      slot.ceremony = racer.body.ceremonyTimer;
      mantleN += 1;
    }
    this.mantleViews.length = mantleN;
    let squashN = 0;
    for (const racer of this.racers) {
      if (racer.body.squashStunTimer <= 0 && racer.body.squashRecover <= 0) continue;
      const slot = this.squashViews[squashN] ?? (this.squashViews[squashN] = {
        id: racer.body.id, x: racer.body.x, y: racer.body.y, z: racer.body.z, yaw: racer.body.yaw, age: racer.body.squashAge, stun: racer.body.squashStunTimer, recover: racer.body.squashRecover,
      });
      slot.id = racer.body.id;
      slot.x = racer.body.x;
      slot.y = racer.body.y;
      slot.z = racer.body.z;
      slot.yaw = racer.body.yaw;
      slot.age = racer.body.squashAge;
      slot.stun = racer.body.squashStunTimer;
      slot.recover = racer.body.squashRecover;
      squashN += 1;
    }
    this.squashViews.length = squashN;
    const mantles = this.mantleViews;
    const squashes = this.squashViews;
    for (const racer of this.racers) {
      if (racer.body.squashRecover > 0 && racer.body.squashRecover <= dt + 0.001) {
        // SFX_HOOK: ult_bull_unsquash
      }
    }
    this.bullHornVfx.sync(mantles, squashes, dt);
  }

  private tickHamsterMeteors(dt: number): void {
    if (this.state !== "RACING" || isPitLocked(this.state) || isPitExpress(this.state) || isPitCutscene(this.state)) {
      if (this.hamsterMeteors.length > 0 || this.hamsterBarrages.length > 0) {
        this.hamsterBarrages = [];
        this.hamsterMeteors = [];
        this.hamsterMeteorVfx.reset();
      }
      return;
    }
    for (const barrage of this.hamsterBarrages) {
      barrage.age += dt;
      if (!this.meteorAuthority(barrage.ownerId)) continue;
      const owner = this.racers.find((racer) => racer.body.id === barrage.ownerId)?.body;
      if (!owner || owner.asleep || owner.finished) continue;
      while (barrage.nextIndex < barrage.schedule.length && barrage.age >= barrage.schedule[barrage.nextIndex].spawn) {
        const slot = barrage.schedule[barrage.nextIndex];
        const prev = barrage.hasLast ? { s: barrage.lastS, d: barrage.lastD } : null;
        const rivals = this.racers.map((racer) => racer.body);
        const finalTarget = slot.kind === "giant" ? pickGiantMeteorTarget(this.runtime, owner, rivals, slot.fall) : null;
        const target = finalTarget ?? pickSmallMeteorTarget(this.runtime, owner, rivals, prev, barrage.bands[barrage.nextIndex] ?? 0);
        const meteor = spawnMeteor(this.runtime, barrage.ownerId, barrage.nextIndex, target.s, target.d, slot.spawn, slot.fall, slot.kind);
        if (finalTarget) meteor.targetId = finalTarget.targetId;
        this.hamsterMeteors.push(meteor);
        barrage.lastS = target.s;
        barrage.lastD = target.d;
        barrage.hasLast = true;
        barrage.nextIndex += 1;
        this.playMeteorFallSfx(meteor.kind);
        if (this.roomCode) {
          this.net?.sendUltMeteor({
            id: owner.isPlayer ? undefined : owner.id,
            index: meteor.index,
            s: meteor.s,
            d: meteor.d,
            spawnAge: meteor.spawnAge,
            fallSec: meteor.fallSec,
            kind: meteor.kind,
          });
        }
      }
    }
    this.hamsterBarrages = this.hamsterBarrages.filter((item) => item.age < 5.4 || item.nextIndex < item.schedule.length);
    for (const meteor of this.hamsterMeteors) {
      meteor.age += dt;
      if (!meteor.impacted && meteor.targetId) {
        trackFinalMeteor(this.runtime, meteor, this.racers.find((racer) => racer.body.id === meteor.targetId)?.body, dt);
      }
      if (!meteor.impacted && meteor.age >= meteor.fallSec) {
        meteor.impacted = true;
        this.onMeteorImpact({
          type: meteor.kind,
          position: { x: meteor.x, y: meteor.y, z: meteor.z },
          radius: meteorHitRadius(meteor.kind),
          casterId: meteor.ownerId,
        });
        // SFX_HOOK: ult_hamster_meteor_impact
        if (isFinalMeteor(meteor)) {
          this.resolveFinalMeteorBlast(meteor);
          continue;
        }
        for (const racer of this.racers) {
          if (this.isNetDriven(racer.body) || !kartHitByMeteor(this.runtime, meteor, racer.body)) continue;
          this.noteUltPierce(racer.body);
          if (this.ultimateBlocked(racer.body)) {
            this.skillVfx.playHit({ kind: "block", targetId: racer.body.id, x: racer.body.x, y: racer.body.y, z: racer.body.z });
            continue;
          }
          if (applyUltMeteorHit(racer.body, meteor.kind)) {
            this.skillVfx.playHit({ kind: "hamster", targetId: racer.body.id, x: racer.body.x, y: racer.body.y, z: racer.body.z });
            this.audio.hamsterConfuseHit();
            this.flashHitVignette(racer.body);
            this.playSkillImpact(racer, "hamster");
            this.noteCombatSfx(meteor.ownerId, racer.body);
            if (racer.body.isPlayer && meteor.kind === "small") this.pushToast("유성 피격! -50%");
          }
        }
      }
      if (meteor.impacted && isFinalMeteor(meteor) && !meteor.blastResolved) this.resolveFinalMeteorBlast(meteor);
    }
    this.hamsterMeteors = this.hamsterMeteors.filter((meteor) => meteor.age < meteor.fallSec + (meteor.kind === "giant" ? 2.5 : 0.95));
  }

  private resolveFinalMeteorBlast(meteor: HamsterMeteor): void {
    meteor.blastResolved = true;
    if (meteor.age > meteor.fallSec + 0.5) return;
    const casterId = meteor.ownerId;
    for (const racer of this.racers) {
      const body = racer.body;
      if (body.id === casterId || meteor.blastVictims.has(body.id)) continue;
      if (this.isNetDriven(body) || body.inPitLane || body.pitPhase !== "none") continue;
      if (!kartInFinalBlast(this.runtime, meteor, body)) continue;
      meteor.blastVictims.add(body.id);
      this.noteUltPierce(body);
      if (this.ultimateBlocked(body)) {
        this.skillVfx.playHit({ kind: "block", targetId: body.id, x: body.x, y: body.y, z: body.z });
        continue;
      }
      const hit = applyUltMeteorHit(body, "giant");
      const lifted = applyMeteorAirborne(body);
      if (!hit && !lifted) continue;
      this.skillVfx.playHit({ kind: "hamster", targetId: body.id, x: body.x, y: body.y, z: body.z });
      this.audio.hamsterConfuseHit();
      this.flashHitVignette(body);
      this.playSkillImpact(racer, "hamster");
      this.noteCombatSfx(casterId, body);
      if (body.isPlayer) {
        this.camShake.trigger(1.85, 0.9);
        if (lifted) this.pushToast("유성 폭발! 에어본 1.5초");
      }
    }
  }

  private spawnBearUltimateSlab(cast: { id: string; x: number; y: number; z: number; yaw: number; s?: number; d?: number }): void {
    const owner = this.racers.find((racer) => racer.body.id === cast.id)?.body;
    if (!owner) return;
    this.bearSlabs = this.bearSlabs.filter((slab) => slab.ownerId !== cast.id);
    const slab = spawnBearSlab(this.runtime, owner);
    if (typeof cast.s === "number") slab.s0 = cast.s + owner.halfLength;
    if (typeof cast.d === "number") slab.centerD = clampSlabCenterD(this.runtime, slab.s0, cast.d, slab.length);
    this.bearSlabs.push(slab);
    owner.bearSlabLane = slab.centerD;
    const player = this.player().body;
    const mid = slab.s0 + slab.length * 0.35;
    const frame = frameAt(this.runtime, mid);
    this.camShake.trigger(0.1, 0.18, { x: frame.x, z: frame.z }, { x: player.x, z: player.z });
    // SFX_HOOK: ult_bear_deploy
  }

  private tickBearSlabs(dt: number): void {
    if (this.state !== "RACING" || isPitLocked(this.state) || isPitExpress(this.state) || isPitCutscene(this.state)) {
      if (this.bearSlabs.length > 0 || this.ultAura > 0) this.clearUltimateStage();
      return;
    }
    for (const slab of this.bearSlabs) {
      const prev = slab.age;
      slab.age += dt;
      const activeEnd = BEAR_SLAB_DEPLOY_SEC + BEAR_SLAB_ACTIVE_SEC;
      if (prev < activeEnd && slab.age >= activeEnd) {
        // SFX_HOOK: ult_bear_slab_end
      }
      if (prev < 0.35 && slab.age >= 0.35) {
        const player = this.player().body;
        const frame = frameAt(this.runtime, slab.s0 + slab.length * 0.18);
        const hit = {
          x: frame.x + frame.nx * slab.centerD,
          y: frame.y + ROAD_SURFACE_LIFT,
          z: frame.z + frame.nz * slab.centerD,
        };
        this.camShake.trigger(0.7, 0.5, hit, { x: player.x, z: player.z });
        const dist = Math.hypot(player.x - hit.x, player.z - hit.z);
        if (slab.ownerId === player.id || dist < 32) this.audio.playSfx("ult_bear_crystal");
        // SFX_HOOK: ult_bear_slam
      }
      if (!slab.slammed && prev < BEAR_SLAB_DEPLOY_SEC && slab.age >= BEAR_SLAB_DEPLOY_SEC) {
        slab.slammed = true;
        // SFX_HOOK: ult_bear_slab_hold
      }
    }
    this.bearSlabs = this.bearSlabs.filter(slabIsLive);
  }

  private applyBearSlabSpeeds(): void {
    for (const racer of this.racers) {
      const body = racer.body;
      const onRivalSlab = this.bearSlabs.some((slab) => slab.ownerId !== body.id && kartOnBearSlab(this.runtime, slab, body) && slabIsActive(slab));
      if (onRivalSlab) this.noteUltPierce(body);
      const immune = pitExitBuffActive(body) || ultimateInvuln(body);
      body.slabSpeedTarget = slabSpeedTarget(this.runtime, this.bearSlabs, body, immune);
      const wasSlowed = body.slabSlowing;
      body.slabSlowing = body.slabSpeedTarget < 0.99;
      if (body.slabSlowing && !wasSlowed) {
        this.flashHitVignette(body);
        this.playSkillImpact(racer, "bear");
        const slab = this.bearSlabs.find((item) => item.ownerId !== body.id && kartOnBearSlab(this.runtime, item, body));
        if (slab) this.noteCombatSfx(slab.ownerId, body);
      }
      if (body.characterId !== "bear" || !ultimateActive(body)) body.bearSlabLane = null;
    }
  }

  private bearCasterViews(): BearSlabCaster[] {
    const views = this.bearCasterScratch;
    let n = 0;
    for (const slab of this.bearSlabs) {
      const racer = this.racers.find((item) => item.body.id === slab.ownerId);
      if (!racer || racer.body.asleep) continue;
      const slot = views[n] ?? (views[n] = {
        id: racer.body.id,
        x: racer.body.x,
        y: racer.body.y,
        z: racer.body.z,
        yaw: racer.body.yaw,
        local: racer.body.id === this.player().body.id,
      });
      slot.id = racer.body.id;
      slot.x = racer.body.x;
      slot.y = racer.body.y;
      slot.z = racer.body.z;
      slot.yaw = racer.body.yaw;
      slot.local = racer.body.id === this.player().body.id;
      n += 1;
    }
    views.length = n;
    return views;
  }

  private readonly slabRingScratch: { id: string; x: number; y: number; z: number; yaw: number; tone: "boost" | "slow" }[] = [];

  private slabRingViews(): { id: string; x: number; y: number; z: number; yaw: number; tone: "boost" | "slow" }[] {
    const views = this.slabRingScratch;
    let n = 0;
    for (const racer of this.racers) {
      if (racer.body.asleep || !racer.visual.root.visible) continue;
      for (const slab of this.bearSlabs) {
        if (!kartOnBearSlab(this.runtime, slab, racer.body)) continue;
        const slot = views[n] ?? (views[n] = {
          id: racer.body.id,
          x: racer.body.x,
          y: racer.body.y,
          z: racer.body.z,
          yaw: racer.body.yaw,
          tone: racer.body.id === slab.ownerId ? "boost" : "slow",
        });
        slot.id = racer.body.id;
        slot.x = racer.body.x;
        slot.y = racer.body.y;
        slot.z = racer.body.z;
        slot.yaw = racer.body.yaw;
        slot.tone = racer.body.id === slab.ownerId ? "boost" : "slow";
        n += 1;
        break;
      }
    }
    views.length = n;
    return views;
  }

  private tickUltAura(dt: number): void {
    const player = this.player().body;
    if (this.ultAuraOwner !== player.id || this.state !== "RACING") {
      this.ultAura = Math.max(0, this.ultAura - dt / Math.max(0.01, ULT_AURA_FADE_SEC));
      return;
    }
    this.ultCastAge += dt;
    const bearSlab = this.bearSlabs.find((slab) => slab.ownerId === player.id);
    const effectLive = player.characterId === "bear"
      ? Boolean(bearSlab && bearSlab.age < BEAR_SLAB_DEPLOY_SEC + BEAR_SLAB_ACTIVE_SEC)
      : ultimateActive(player);
    const auraLead = 0.12;
    if (this.ultCastAge < ULTIMATE_GUARDIAN_SEC - auraLead) {
      this.ultAura = 0;
      return;
    }
    if (this.ultCastAge < ULTIMATE_GUARDIAN_SEC) {
      this.ultAura = (this.ultCastAge - (ULTIMATE_GUARDIAN_SEC - auraLead)) / auraLead;
      return;
    }
    if (effectLive) {
      this.ultAura = 1;
      return;
    }
    this.ultAura = Math.max(0, this.ultAura - dt / Math.max(0.01, ULT_AURA_FADE_SEC));
  }

  private bearAiShouldCast(body: KartBody): boolean {
    const ahead = this.racers.some((rival) => {
      if (rival.body.id === body.id || rival.body.asleep || rival.body.finished) return false;
      const gap = rival.body.s - body.s;
      const wrapped = gap < -this.runtime.length * 0.5 ? gap + this.runtime.length : gap;
      return wrapped > 2 && wrapped < 34;
    });
    if (ahead) return true;
    const here = frameAt(this.runtime, body.s);
    const next = frameAt(this.runtime, body.s + 18);
    const straight = here.tx * next.tx + here.tz * next.tz > 0.985;
    return straight && body.speed > 18;
  }

  private showTech(text: string, tone: "cyan" | "gold" | "magenta" | "lime"): void {
    this.techText = text;
    this.techTone = tone;
    this.techUntil = this.time + TECH_BADGE_SEC;
  }

  private enterFinish(): void {
    this.state = "FINISH";
    if (this.roomCode) this.net?.sendRaceFinished();
    this.restoreUltimateVisuals();
    this.clearUltimateStage();
    this.clearAnimalCast();
    this.itemPick.close();
    this.offerOpen = false;
    this.clearCloverRewards();
    this.clearCloverGraceAll();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const player = this.player().body;
    for (const racer of this.racers) {
      clearKartCharge(racer.body);
      racer.body.meteorSlowTimer = 0;
      racer.body.meteorSlowFactor = 1;
      racer.body.reverseControlTimer = 0;
      racer.body.meteorSpinTimer = 0;
      racer.body.meteorSpinSec = 0;
      racer.body.smallMeteorImmuneTimer = 0;
      clearStormDebuffs(racer.body);
    }
    const place = 1 + this.racers.filter((racer) => !racer.body.asleep && !racer.body.isPlayer && (racer.body.finished ? racer.body.finishTime < player.finishTime : racer.body.travel > player.travel)).length;
    this.audio.stopTransientSfx(0.06);
    this.audio.finish(place);
    this.audio.setBgmDuck(false);
    this.audio.playBgm("results");
    this.ceremonyLeft = CEREMONY_SEC;
    this.resultsShown = false;
    const key = `sprout-kart-best-${this.trackId}`;
    let prev = 0;
    try {
      prev = Number(localStorage.getItem(key) ?? "0");
    } catch {
      prev = 0;
    }
    this.recordFlash = !(prev > 0) || player.finishTime < prev;
    if (this.recordFlash) {
      try {
        localStorage.setItem(key, String(player.finishTime));
      } catch {
        /* ignore */
      }
    }
    this.finishText = this.recordFlash ? "FINISH!  NEW RECORD!" : "FINISH!";
    this.saveGhostIfBest(player.finishTime);
  }

  private showResults(): void {
    this.resultsShown = true;
    this.finishText = "";
    const player = this.player().body;
    const target = this.runtime.def.targetTime;
    const total = player.finishTime;
    const best = this.lapTimes.length > 0 ? Math.min(...this.lapTimes) : null;
    const field = this.racers.filter((racer) => !racer.body.asleep && !racer.body.tutorialDummy && racer.body.x < 4000);
    const dup = this.characterDuplicateMap(field);
    const ranked = [...field].sort((a, b) => {
      if (a.body.finished !== b.body.finished) return a.body.finished ? -1 : 1;
      if (a.body.finished && b.body.finished) return a.body.finishTime - b.body.finishTime;
      return b.body.travel - a.body.travel;
    });
    const rows: ResultRow[] = ranked.map((racer, index) => {
      const ai = !racer.body.isPlayer && (!this.roomCode || racer.body.id.startsWith("ai-") || racer.body.id.startsWith("kart-") || this.departedIds.has(racer.body.id));
      const remain = Math.max(0, this.runtime.def.laps - racer.body.lapsCompleted);
      const pace = Math.max(8, racer.body.speed);
      const estimate = this.raceTime + (remain * this.runtime.length) / pace;
      return {
        position: index + 1,
        name: this.roomCode ? this.mpRaceLabel(racer.body) : racerLabel(racer.body.characterId, racer.body.slotIndex, ai, dup.get(racer.body.characterId) === true),
        time: racer.body.finished ? formatTime(racer.body.finishTime) : `DNF · ${formatTime(estimate)}`,
        isPlayer: racer.body.isPlayer,
        accent: slotPointColor(racer.body.slotIndex),
      };
    });
    const report: RaceReport = {
      success: total <= target,
      totalText: formatTime(total),
      targetText: formatClock(target).replace(/\.0$/, ""),
      deltaText: `${total <= target ? "-" : "+"}${formatTime(Math.abs(total - target))}`,
      characterText: `캐릭터 ${getCharacter(this.startCharacter).name} → ${getCharacter(player.characterId).name}`,
      pitText: `피트 ${this.pitStops}회`,
      bestLapText: best === null ? "베스트 랩 —" : `베스트 랩 ${formatTime(best)}`,
      driftText: `드리프트 ${this.driftCount}회`,
      boostText: `부스터 ${this.boostCount}회`,
      hitText: `벽 충돌 ${this.wallHitCount}회 · 차량 충돌 ${this.kartHitCount}회`,
      cloverText: `클로버 ${this.cloverGot}개`,
      newRecord: this.recordFlash,
      rows,
      multiplayer: Boolean(this.roomCode),
    };
    this.results.show(report);
    this.refreshRematchStatus();
    this.updateHud();
  }

  private resolveRollingHazards(): void {
    if (!this.hazards || this.state !== "RACING" || this.countdown > 0) return;
    if (this.raceTime < START_PACK_SOFT_SEC) return;
    for (const racer of this.contactRacers) {
      const body = racer.body;
      if (body.inPitLane || body.pitExpressing || body.pitStopping || body.pitPhase !== "none") continue;
      if (pitExitBuffActive(body) || body.flying || body.airTime > 0) continue;
      const hit = this.hazards.collide(body.id, body.x, body.y, body.z, body.radius);
      if (!hit) continue;
      this.hazards.breakSlot(hit.id);
      this.itemVfx.burst(hit.x, hit.y, hit.z, "cube");
      if (this.isNetDriven(body)) continue;
      this.startHitSpin(racer);
      body.speed *= HAZARD_SLOW_FACTOR;
      body.hazardSlowTimer = Math.max(body.hazardSlowTimer, HAZARD_SLOW_SEC);
      body.tireHealth = Math.max(0, body.tireHealth - HAZARD_TIRE_DAMAGE);
      refreshTireWear(body, body.isPlayer, this.runtime);
      body.x += hit.nx * 1.55;
      body.z += hit.nz * 1.55;
      body.speedNotes.push({ kind: "slow", percent: 35 });
      if (body.isPlayer) {
        this.audio.wallHit();
        this.pushToast("장애물! 속도 -35% · 타이어 -8%");
      }
    }
  }

  private gatherGifts(): void {
    if (!this.pickups || this.state !== "RACING") return;
    for (const racer of this.contactRacers) {
      if (this.isNetDriven(racer.body)) continue;
      for (const kind of this.pickups.gather(racer.body.id, racer.body.x, racer.body.y, racer.body.z, racer.body.radius, getCloverPickupBonusRadius(racer.body))) {
        if (kind === "clover") {
          this.chargeUltimate(racer.body, ULTIMATE_CHARGE.clover);
          this.itemVfx.burst(racer.body.x, racer.body.y, racer.body.z, "clover");
          grantCloverGrace(racer.body);
          if (racer.body.characterId === "tanuki") this.itemVfx.cloverTrail(racer.body.x, racer.body.y, racer.body.z, racer.body.yaw);
          if (!racer.body.isPlayer) {
            racer.body.cloverCount += 1;
            this.spendCloverRewards(racer, false);
            continue;
          }
          this.clovers += 1;
          racer.body.cloverCount = this.clovers;
          this.cloverGot += 1;
          this.audio.clover(this.clovers);
          this.audio.playLocalClover();
          this.spendCloverRewards(racer, true);
          continue;
        }
        if (ultimateInvuln(racer.body) || racer.body.roseShield > 0 || pitExitBuffActive(racer.body)) {
          this.itemVfx.burst(racer.body.x, racer.body.y, racer.body.z, "cube");
          if (racer.body.isPlayer) this.pushToast(pitExitBuffActive(racer.body) || ultimateInvuln(racer.body) ? "무적!" : "꽃방패!");
          continue;
        }
        if (this.tryGoldShieldBlock(racer.body)) continue;
        this.itemVfx.roseBurst(racer.body.x, racer.body.y, racer.body.z);
        this.triggerHit(racer, false);
        if (racer.body.isPlayer) {
          this.audio.roseHit();
          this.audio.playLocalRose();
        }
        if (racer.body.isPlayer) {
          const before = this.clovers;
          this.clovers = Math.max(0, this.clovers - PICKUP.roseLoss);
          const rosePct = Math.round((1 - roseSlowFactorOf(racer.body)) * 100);
          this.pushToast(before === 0 ? `장미 · 속도 -${rosePct}%` : `장미 -2 · 속도 -${rosePct}%`);
          this.roseVignetteUntil = this.time + ROSE_VIGNETTE_SEC;
          this.splashUntil = this.time + ROSE_SPLASH_SEC;
        }
        racer.body.roseTimer = roseSlowTimeOf(racer.body);
        racer.body.speedNotes.push({ kind: "slow", percent: Math.round((1 - roseSlowFactorOf(racer.body)) * 100) });
      }
    }
  }

  private openOffer(): void {
    if (!this.canOpenTutorialCloverReward()) return;
    if (this.offerOpen) {
      this.pendingOffers += 1;
      return;
    }
    this.offerOpen = true;
    this.itemPick.show(this.rollOffer(), this.playerCloverGoal());
  }

  private chooseItem(id: string): void {
    if (!this.offerOpen) return;
    this.beginRoulette(id);
    this.itemVfx.burst(this.player().body.x, this.player().body.y, this.player().body.z, "cube");
    this.heldItem = id;
    this.tutorialItemChosen = true;
    this.tutorialLesson?.onItemChosen();
    this.heldItemUntil = this.time + 2.2;
    this.applyCloverReward(this.player(), id);
    if (this.isSoloTutorial()) {
      this.pendingOffers = 0;
      this.offerOpen = false;
      this.itemPick.close();
      return;
    }
    if (this.pendingOffers > 0) {
      this.pendingOffers -= 1;
      this.itemPick.show(this.rollOffer(), this.playerCloverGoal());
      return;
    }
    this.offerOpen = false;
    this.itemPick.close();
  }

  private syncPitCinemaHide(): void {
    if (!this.view) return;
    const hide = isPitLocked(this.state);
    for (const obj of this.view.cinemaHide) obj.visible = !hide;
    for (const racer of this.racers) {
      if (this.isLocalKart(racer.body)) {
        racer.visual.root.visible = true;
        racer.visual.tilt.visible = true;
        continue;
      }
      this.restoreRemoteKartPresence(racer, this.netTargets.get(racer.body.id));
    }
  }

  private applyPitHubLook(): void {
    this.scene.fog = null;
    this.scene.background = _pitHubBg.setHex(0x1b2433);
    this.hemi.color.setHex(0x8aa0b8);
    this.hemi.groundColor.setHex(0x1e293b);
    this.hemi.intensity = 0.42;
    this.ambient.color.setHex(0x94a3b8);
    this.ambient.intensity = 0.22;
    this.sun.color.setHex(0xdbe7f3);
    this.sun.intensity = 0.72;
    this.rim.intensity = 0.28;
    this.renderer.toneMappingExposure = 0.92;
    this.pitLookActive = true;
  }

  private restorePitHubLook(): void {
    if (!this.pitLookActive) return;
    this.pitLookActive = false;
    if (this.lastAtmo) this.applyAtmosphere(this.lastAtmo);
    this.camera.far = mobileCameraFar();
    this.camera.updateProjectionMatrix();
  }

  private syncPitIsolationView(): void {
    const inPit = isPitLocked(this.state);
    const hub = this.runtime.pitHub;
    if (this.pitHubInterior) {
      this.pitHubInterior.visible = inPit;
      this.pitHubInterior.userData.pitCheerBoost = inPit && this.state === "PIT_TIRE_ANIM";
    }
    if (this.view) {
      const sky = this.view.sky.object;
      if (inPit && hub) sky.position.set(hub.center.x, 0, hub.center.z);
      else sky.position.set(0, 0, 0);
    }
    for (const crew of this.crews) {
      if (!inPit) crew.group.visible = false;
    }
    if (inPit) {
      this.applyPitHubLook();
      this.camera.far = 240;
      this.camera.updateProjectionMatrix();
    } else {
      this.restorePitHubLook();
    }
  }

  private syncPitCinema(): void {
    const player = this.player();
    const active = isPitLocked(this.state) && this.service && !this.service.done;
    for (const crew of this.crews) crew.group.visible = isPitLocked(this.state) && !active;
    if (!active || !this.service) {
      this.pitAnimals.hide();
      this.pitSwap.hide();
      return;
    }
    const body = player.body;
    const hub = this.runtime.pitHub;
    const bay = hub?.bays.find((item) => item.id === this.activePit);
    const x = hub && bay ? hub.center.x + (bay.x - hub.center.x) : body.x;
    const y = bay?.y ?? body.y;
    const z = hub && bay ? hub.center.z + (bay.z - hub.center.z) : body.z;
    const yaw = bay ? Math.atan2(bay.forwardX, bay.forwardZ) : body.yaw;
    if (this.service.kind === "tire") {
      this.pitSwap.hide();
      this.pitAnimals.syncTire(this.service.time, x, y, z, yaw);
      return;
    }
    this.pitAnimals.hide();
    const next = this.service.pendingId ?? body.characterId;
    const from = this.service.fromId ?? body.characterId;
    this.pitSwap.sync(this.service.time, x, y, z, yaw, from, next);
  }

  private startAnimal(id: AnimalItemId): void {
    const target = this.animalTarget(id);
    this.animalCast = { id, time: 0, applied: false, targetId: target?.id ?? null };
    this.animalView.begin(id);
    this.audio.itemCast();
  }

  private animalTarget(id: AnimalItemId): KartBody | null {
    const player = this.player().body;
    const rivals = this.racingKarts().filter((body) => body !== player);
    if (rivals.length === 0) return null;
    const nearest = [...rivals].sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z));
    if (id === "WOLF_STOP") {
      const ranked = [...this.racingKarts()].sort((a, b) => b.travel - a.travel);
      const leader = ranked[0];
      if (leader && leader !== player) return leader;
      return nearest[0] ?? null;
    }
    if (id === "MONKEY_TRICK" || id === "ELEPHANT_QUAKE") return nearest[0] ?? null;
    return null;
  }

  private tickAnimal(dt: number): void {
    if (!this.animalCast) return;
    if (isPitLocked(this.state) || isPitExpress(this.state) || this.state === "FINISH") {
      this.clearAnimalCast();
      return;
    }
    const cast = this.animalCast;
    cast.time += dt;
    const player = this.player().body;
    const target = this.racers.find((racer) => racer.body.id === cast.targetId)?.body ?? null;
    this.animalView.update(cast.id, cast.time, player, target);
    const spec = ANIMAL_ITEMS.find((item) => item.id === cast.id);
    const left = Math.max(0, ANIMAL_ITEM_CAST_DURATION_SEC - cast.time);
    this.castLabel = spec ? `${spec.name} ${left.toFixed(1)}s` : "";
    if (target && spec?.attack && left <= ITEM_LOCKON_SEC && left > 0) {
      this.itemVfx.lockOn(target.id, target.x, target.y, target.z);
      if (target.isPlayer) {
        this.rearWarnUntil = this.time + REAR_WARN_SEC;
        this.rearWarnIcon = "⚠";
      }
    }
    if (!cast.applied && cast.time >= ANIMAL_ITEM_CAST_DURATION_SEC) {
      cast.applied = true;
      this.applyAnimal(cast.id, target);
    }
    if (cast.time >= ANIMAL_ITEM_CAST_DURATION_SEC + 0.35) {
      this.clearAnimalCast();
      if (this.queuedAnimal) {
        const next = this.queuedAnimal;
        this.queuedAnimal = null;
        this.startAnimal(next);
      }
    }
  }

  private applyAnimal(id: AnimalItemId, target: KartBody | null): void {
    const player = this.player().body;
    if (id === "WOLF_STOP") {
      this.itemVfx.shockRing(player.x, player.y, player.z, 0x8d8f98);
      if (target) {
        applyFreeze(target, WOLF_STUN_SEC);
        target.spinTimer = WOLF_STUN_SEC;
        target.speedNotes.push({ kind: "slow", percent: 100 });
        this.hitBody(target);
      }
      this.pushToast(target ? "늑대 정지!" : "대상 없음");
      return;
    }
    if (id === "EAGLE_RUSH") {
      grantBoost(player, EAGLE_BOOST_MULT, EAGLE_BOOST_SEC);
      player.roseShield = Math.max(player.roseShield, EAGLE_BOOST_SEC);
      player.speedNotes.push({ kind: "fast", percent: Math.round((EAGLE_BOOST_MULT - 1) * 100) });
      this.itemVfx.shockRing(player.x, player.y, player.z, 0xf0c14a);
      this.pushToast("독수리 순풍!");
      return;
    }
    if (id === "FROG_SHIELD") {
      player.roseShield = Math.max(player.roseShield, FROG_SHIELD_SEC);
      this.itemVfx.shockRing(player.x, player.y, player.z, 0x3dba6a);
      this.pushToast("개구리 보호막!");
      return;
    }
    if (id === "ELEPHANT_QUAKE") {
      this.itemVfx.shockRing(player.x, player.y, player.z, 0xb7c4d6);
      const rivals = this.racingKarts()
        .filter((body) => body !== player)
        .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))
        .slice(0, ELEPHANT_MAX_TARGETS);
      for (const rival of rivals) {
        applySlow(rival, ELEPHANT_SLOW_MULT, ELEPHANT_SLOW_SEC);
        rival.slipTimer = ELEPHANT_SLOW_SEC;
        rival.speedNotes.push({ kind: "slow", percent: Math.round((1 - ELEPHANT_SLOW_MULT) * 100) });
        this.hitBody(rival);
      }
      this.pushToast("쿵쿵 감속!");
      return;
    }
    if (target) {
      target.spinTimer = MONKEY_SPIN_SEC;
      scaleTire(target, 1 - MONKEY_TIRE_LOSS);
      target.speedNotes.push({ kind: "slow", percent: Math.round(MONKEY_TIRE_LOSS * 100) });
      this.itemVfx.shockRing(player.x, player.y, player.z, 0xc47a3a);
      this.hitBody(target);
    } else shiftTire(player, FALLBACK_TIRE_HEAL);
    shiftTire(player, MONKEY_TIRE_HEAL);
    player.speedNotes.push({ kind: "fast", percent: Math.round(MONKEY_TIRE_HEAL * 100) });
    this.pushToast("원숭이 장난!");
  }

  private clearAnimalCast(): void {
    this.animalCast = null;
    this.castLabel = "";
    this.animalView.clear();
  }

  private beginRoulette(id: string): void {
    const reward = getCloverReward(id);
    const animal = ANIMAL_ITEMS.find((item) => item.id === id);
    const classic = ITEMS.find((item) => item.id === id);
    this.rouletteIcon = reward?.name ?? animal?.name ?? classic?.name ?? id;
    this.rouletteUntil = this.time + ITEM_ROULETTE_SEC;
    this.rouletteLockUntil = this.rouletteUntil + 0.28;
    this.nextRouletteTick = this.time;
    this.rouletteLockSounded = false;
  }

  private spinIcon(): string {
    const pool = [...ANIMAL_ITEMS.map((item) => item.name), ...ITEMS.map((item) => item.name)];
    return pool[Math.floor(this.time * 18) % pool.length] ?? this.rouletteIcon;
  }

  private kartEmblem(racer: Racer): string {
    if (racer.body.isPlayer && this.animalCast) return this.animalCast.id;
    if (racer.body.isPlayer && this.heldItem && this.time < this.heldItemUntil) return this.heldItem;
    if (racer.body.roseShield > 0) return "shield";
    if (racer.body.bumperTimer > 0) return "bumper";
    if (racer.body.itemBoostTimer > 0) return "boost";
    return "";
  }

  private triggerAwaken(racer: Racer): void {
    grantCloverAwaken(racer.body);
    this.itemVfx.awaken(racer.body.x, racer.body.y, racer.body.z);
    if (racer.body.isPlayer) this.awakenUntil = this.time + CLOVER_AWAKEN_SEC;
  }

  private triggerHit(racer: Racer, attack: boolean): void {
    this.startHitSpin(racer);
    this.itemVfx.hitImpact(racer.body.x, racer.body.y, racer.body.z);
    if (racer.body.isPlayer) {
      this.itemHitStop = ITEM_HITSTOP_SEC;
      this.itemShake = ITEM_HIT_SHAKE_SEC;
      if (attack) this.splashUntil = Math.max(this.splashUntil, this.time + ROSE_SPLASH_SEC);
      this.audio.hitImpact();
    }
  }

  private hitBody(body: KartBody): void {
    const racer = this.racers.find((item) => item.body === body);
    if (racer) this.triggerHit(racer, true);
  }

  private scanRearDanger(): void {
    if (this.state !== "RACING" || this.countdown > 0) return;
    if (this.raceTime < REAR_WARN_START_GRACE_SEC) return;
    const player = this.player().body;
    const fx = Math.sin(player.yaw);
    const fz = Math.cos(player.yaw);
    for (const racer of this.racers) {
      if (racer.body.isPlayer || racer.body.asleep || racer.body.finished) continue;
      const dx = racer.body.x - player.x;
      const dz = racer.body.z - player.z;
      const dist = Math.hypot(dx, dz);
      const behind = dx * fx + dz * fz < -0.4;
      if (behind && dist < 9.5 && racer.body.speed > player.speed * 0.92) {
        this.rearWarnUntil = this.time + REAR_WARN_SEC;
        this.rearWarnIcon = "!";
        return;
      }
    }
  }

  private racingKarts(): KartBody[] {
    this.racingBodies.length = 0;
    for (const racer of this.racers) {
      if (!racer.body.asleep && !racer.body.tutorialDummy && !racer.body.finished) this.racingBodies.push(racer.body);
    }
    return this.racingBodies;
  }

  private rewardContext(body: KartBody): { tireHealth: number; ultimateGauge: number; ultimateActive: boolean; rank: number; solo: boolean } {
    const ranked = this.rankedRacers();
    const rank = Math.max(1, ranked.findIndex((racer) => racer.body.id === body.id) + 1);
    return {
      tireHealth: body.tireHealth,
      ultimateGauge: body.ultimateGauge,
      ultimateActive: body.ultimateTimer > 0,
      rank,
      solo: ranked.length <= 1,
    };
  }

  private rollOffer(): [{ id: string; name: string; detail: string; icon: string; categoryTag: string; accentColor: string }, { id: string; name: string; detail: string; icon: string; categoryTag: string; accentColor: string }] {
    const [first, second] = rollCloverOffer(this.rewardContext(this.player().body));
    const card = (item: typeof first) => ({
      id: item.id,
      name: item.name,
      detail: item.shortHudDesc,
      icon: item.icon,
      categoryTag: item.categoryTag,
      accentColor: item.accentColor,
    });
    return [card(first), card(second)];
  }

  private autoPickAiReward(racer: Racer): void {
    if (racer.body.isPlayer || racer.body.tutorialDummy) return;
    const offer = rollCloverOffer(this.rewardContext(racer.body));
    const pick = pickAiCloverReward(offer, this.rewardContext(racer.body));
    this.applyCloverReward(racer, pick.id);
  }

  private tryGoldShieldBlock(target: KartBody): boolean {
    if (!consumeGoldShield(target)) return false;
    // SFX_HOOK: reward_shield_block
    this.itemVfx.shockRing(target.x, target.y, target.z, 0xf5c542);
    if (target.isPlayer) this.pushToast("🛡️ SHIELD BLOCK!");
    return true;
  }

  private applyCloverReward(racer: Racer, id: string): void {
    const spec = getCloverReward(id);
    if (!spec) return;
    const body = racer.body;
    // SFX_HOOK: reward_pick
    if (id === "hyper_turbo") {
      body.hyperTurboTimer = Math.max(body.hyperTurboTimer, CLOVER_HYPER_SEC);
    } else if (id === "tire_patch") {
      healTirePercent(body, CLOVER_TIRE_PATCH / 100);
      body.tireWearTimer = 0;
    } else if (id === "gold_shield") {
      body.goldShieldTimer = CLOVER_SHIELD_SEC;
      body.goldShieldCharges = 1;
    } else if (id === "skill_overclock") {
      this.skillCd.set(body.id, 0);
      body.skillOverclock = true;
    } else if (id === "ult_pack") {
      if (body.ultimateTimer > 0 || body.ultimateGauge >= 100) {
        grantBoost(body, CLOVER_ULT_FALLBACK_MUL, CLOVER_ULT_FALLBACK_SEC);
      } else {
        addUltimateCharge(body, CLOVER_ULT_PACK);
      }
    } else if (id === "clover_magnet") {
      body.cloverMagnetTimer = CLOVER_MAGNET_SEC;
    } else if (id === "rose_drop") {
      this.dropRewardRoses(body);
    } else if (id === "drift_overdrive") {
      body.driftOverdriveTimer = CLOVER_DRIFT_OVERDRIVE_SEC;
    } else if (id === "tire_cool") {
      body.tireCoolTimer = CLOVER_TIRE_COOL_SEC;
    } else if (id === "slipstream") {
      body.slipstreamTimer = CLOVER_SLIPSTREAM_SEC;
      body.slipstreamWallImmune = true;
      this.refreshSlipstreamMul(body);
    }
    this.itemVfx.shockRing(body.x, body.y, body.z, Number.parseInt(spec.accentColor.slice(1), 16) || 0x2ecc71);
    if (body.isPlayer) this.pushToast(`${spec.icon} ${spec.name} · ${spec.shortHudDesc}`);
  }

  private dropRewardRoses(body: KartBody): void {
    if (!this.pickups) return;
    const back = body.s - kartMeters(CLOVER_ROSE_DROP_BACK_KM);
    const half = Math.min(this.runtime.def.roadHalfWidth * 0.42, kartMeters(1.15));
    const placed = this.pickups.dropRewardRoses(body.id, [
      { s: back, lateral: -half },
      { s: back, lateral: 0 },
      { s: back, lateral: half },
    ]);
    body.roseDropImmuneTimer = CLOVER_ROSE_DROP_IMMUNE_SEC;
    // SFX_HOOK: reward_rose_drop
    if (!this.roomCode || placed.length < 3) return;
    if (!(body.isPlayer || this.hostDrives(body.id))) return;
    this.net?.sendRewardDrop({
      id: body.isPlayer ? undefined : body.id,
      ownerId: this.netKartId(body),
      s0: placed[0]?.s ?? back,
      d0: placed[0]?.lateral ?? -half,
      s1: placed[1]?.s ?? back,
      d1: placed[1]?.lateral ?? 0,
      s2: placed[2]?.s ?? back,
      d2: placed[2]?.lateral ?? half,
    });
  }

  private applyRemoteRewardDrop(drop: NetRewardDrop): void {
    if (!this.pickups) return;
    if (drop.ownerId === this.netSelfId || drop.id === this.netSelfId) return;
    const owner = this.kartByNetId(drop.ownerId) ?? this.kartByNetId(drop.id);
    this.pickups.dropRewardRoses(owner?.id ?? drop.ownerId, [
      { s: drop.s0, lateral: drop.d0 },
      { s: drop.s1, lateral: drop.d1 },
      { s: drop.s2, lateral: drop.d2 },
    ]);
  }

  private refreshSlipstreamMul(body: KartBody): void {
    if (body.slipstreamTimer <= 0) {
      body.slipstreamMul = 1;
      return;
    }
    const ranked = this.rankedRacers();
    const rank = ranked.findIndex((racer) => racer.body.id === body.id) + 1;
    if (rank <= 1) {
      body.slipstreamMul = CLOVER_SLIPSTREAM_LEAD;
      return;
    }
    let chasing = false;
    for (const rival of ranked) {
      if (rival.body.id === body.id) continue;
      const ahead = loopDelta(rival.body.s, body.s, this.runtime.length);
      if (ahead > 0 && ahead <= CLOVER_SLIPSTREAM_RANGE_M) {
        chasing = true;
        break;
      }
    }
    body.slipstreamMul = chasing ? CLOVER_SLIPSTREAM_CATCH : CLOVER_SLIPSTREAM_CHASE;
  }

  private tickCloverRewards(dt: number): void {
    if (!this.pickups || this.state !== "RACING") return;
    for (const racer of this.racers) {
      if (racer.body.asleep || racer.body.finished) continue;
      if (this.isNetDriven(racer.body)) {
        racer.body.goldShieldTimer = Math.max(0, racer.body.goldShieldTimer - dt);
        racer.body.cloverMagnetTimer = Math.max(0, racer.body.cloverMagnetTimer - dt);
        racer.body.tireCoolTimer = Math.max(0, racer.body.tireCoolTimer - dt);
        if (racer.body.goldShieldTimer <= 0) racer.body.goldShieldCharges = 0;
      } else {
        this.refreshSlipstreamMul(racer.body);
      }
      if (racer.body.cloverMagnetTimer > 0 && !this.isNetDriven(racer.body)) {
        this.pickups.pullMagnetClovers(racer.body.x, racer.body.z, dt);
        // SFX_HOOK: reward_magnet
      }
    }
  }

  private readonly rewardBodies: KartBody[] = [];
  private readonly rewardClovers: { x: number; y: number; z: number }[] = [];

  private syncRewardVfx(): void {
    this.rewardBodies.length = 0;
    this.rewardClovers.length = 0;
    for (const racer of this.racers) this.rewardBodies.push(racer.body);
    const gifts = this.pickups?.listActive() ?? [];
    for (const gift of gifts) {
      if (gift.kind !== "clover") continue;
      this.rewardClovers.push(gift);
    }
    this.rewardVfx.sync(this.rewardBodies, this.rewardClovers, this.time);
  }

  private clearCloverRewards(): void {
    for (const racer of this.racers) clearCloverRewardState(racer.body);
    this.pickups?.clearRewardDrops();
    this.rewardVfx.reset();
  }

  private rebuildTrack(): void {
    this.releaseBuiltTrack();
    const runtime = createTrackRuntime(getTrack(this.trackId));
    this.runtime = runtime;
    this.view = buildTrackView(runtime, isLowPowerGpu());
    this.pitHubInterior = this.view.object.getObjectByName("pitHubInterior") ?? null;
    if (this.pitHubInterior) {
      this.pitHubInterior.visible = false;
      this.pitHubInterior.userData.pitCheerBoost = false;
    }
    this.pickups = buildPickups(runtime);
    this.hazards = createRollingHazards(runtime);
    this.crews = buildPitCrews(runtime);
    this.scene.add(this.view.object);
    this.scene.add(this.pickups.object);
    if (this.hazards) this.scene.add(this.hazards.object);
    if (this.trackId === "tutorial") {
      this.tutorialGuides = createTutorialGuides(runtime);
      this.scene.add(this.tutorialGuides.object);
      this.tutorialProps = createTutorialProps(runtime);
      this.scene.add(this.tutorialProps.object);
      this.tutorialHazards = createTutorialHazardDrill(runtime);
      this.scene.add(this.tutorialHazards.object);
    }
    for (const crew of this.crews) {
      crew.group.visible = false;
      this.scene.add(crew.group);
    }
    this.applyAtmosphere(this.view.atmosphere);
    this.protectUnlitVisibility(this.view.object);
    compressSceneTextures(this.scene);
    this.syncKartShadows();
    this.currentBuiltTrackId = this.trackId;
    this.drivingVfx.reset();
    this.itemVfx.reset();
    this.layoutGrid();
    this.applyThermalProfile();
    for (const mesh of new Set(this.view.occluders)) {
      if (mesh.userData.driveSurface && !mesh.userData.loopOccluder) continue;
      const base = mesh.material;
      if (!base || Array.isArray(base)) continue;
      this.fadeTargets.push(mesh);
      if (this.fadePool.has(base)) continue;
      const fade = base.clone();
      fade.transparent = true;
      fade.depthWrite = false;
      this.fadePool.set(base, [fade]);
    }
    for (const racer of this.racers) this.ensurePitBuffFx(racer);
    this.trackWarmPending = true;
    const view = this.view;
    const decor = this.pitHubInterior?.userData.pitHubDecor as PitHubDecor | undefined;
    void decor?.ready.then(() => {
      if (this.view === view) this.trackWarmPending = true;
    });
  }

  private warmupGpu(): void {
    // compile만으로는 숨은 메시의 버퍼가 업로드되지 않는다. 실제 주행과 같은
    // 출력 형식으로 작게 한 번 그린 뒤, 같은 프레임의 본 렌더가 덮어쓴다.
    const renderer = this.renderer;
    const previous = renderer.getRenderTarget();
    const viewport = renderer.getViewport(new THREE.Vector4());
    const hidden: THREE.Object3D[] = [];
    const culled: THREE.Object3D[] = [];
    const empty: THREE.InstancedMesh[] = [];
    let variants: THREE.Group | undefined;
    const show = (obj: THREE.Object3D | null): void => {
      if (obj && !obj.visible) {
        hidden.push(obj);
        obj.visible = true;
      }
    };
    try {
      renderer.setRenderTarget(this.composer?.readBuffer ?? null);
      renderer.setViewport(0, 0, 2, 2);
      if (!this.trackProgramsReady) {
        // 가림막의 불투명/투명 프로그램을 같은 출력·조명 조건에서 한 번에 준비한다.
        variants = new THREE.Group();
        const prepared = new Set<THREE.Material>();
        for (const mesh of this.fadeTargets) {
          const base = this.fadeSources.get(mesh) ?? mesh.material as THREE.Material;
          const fade = this.fadePool.get(base)?.[0];
          if (!fade || prepared.has(base)) continue;
          prepared.add(base);
          const proxy = new THREE.Mesh(mesh.geometry, fade);
          proxy.frustumCulled = false;
          variants.add(proxy);
        }
        this.scene.add(variants);
        renderer.compile(this.scene, this.camera);
        this.trackProgramsReady = true;
      } else if (this.combatWarmPending) {
        renderer.compile(this.combatFx, this.camera, this.scene);
      }
      if (this.trackWarmPending) {
        show(this.pitHubInterior);
        for (const child of this.scene.children) show(child);
        for (const fx of this.pitBuffFx.values()) show(fx.root);
      }
      if (this.combatWarmPending) this.combatFx.traverse((obj) => {
        show(obj);
        if (obj.frustumCulled) {
          culled.push(obj);
          obj.frustumCulled = false;
        }
        if (obj instanceof THREE.InstancedMesh && obj.count === 0 && obj.instanceMatrix.count > 0) {
          empty.push(obj);
          obj.count = 1;
        }
      });
      renderer.render(this.scene, this.camera);
      if (this.trackWarmPending && this.blackhole) renderer.render(this.blackhole.scene, this.blackhole.camera);
    } finally {
      variants?.removeFromParent();
      this.trackWarmPending = false;
      this.combatWarmPending = false;
      for (const obj of hidden) obj.visible = false;
      for (const obj of culled) obj.frustumCulled = true;
      for (const mesh of empty) mesh.count = 0;
      renderer.setRenderTarget(previous);
      renderer.setViewport(viewport);
      renderer.info.reset();
    }
  }

  private releaseBuiltTrack(): void {
    this.trackProgramsReady = false;
    this.cachedSkyUniforms = undefined;
    this.fadeTargets.length = 0;
    for (const [mesh, base] of this.fadeSources) {
      (mesh.material as THREE.Material).dispose();
      mesh.material = base;
    }
    this.fadeSources.clear();
    for (const pool of this.fadePool.values()) for (const fade of pool) fade.dispose();
    this.fadePool.clear();
    this.view?.object.removeFromParent();
    this.pickups?.object.removeFromParent();
    this.hazards?.object.removeFromParent();
    this.tutorialGuides?.object.removeFromParent();
    this.tutorialProps?.object.removeFromParent();
    this.tutorialHazards?.object.removeFromParent();
    for (const crew of this.crews) crew.group.removeFromParent();
    this.view?.dispose();
    this.pickups?.dispose();
    this.hazards?.dispose();
    this.tutorialGuides?.dispose();
    this.tutorialProps?.dispose();
    this.tutorialHazards?.dispose();
    disposePitCrews(this.crews);
    this.view = null;
    this.pitHubInterior = null;
    this.pickups = null;
    this.hazards = null;
    this.tutorialGuides = null;
    this.tutorialProps = null;
    this.tutorialHazards = null;
    this.crews = [];
    this.currentBuiltTrackId = null;
    this.renderer.renderLists.dispose();
  }

  private applyAtmosphere(atmo: TrackView["atmosphere"]): void {
    this.lastAtmo = atmo;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(atmo.fog);
      this.scene.fog.density = atmo.fogDensity * (isMobileGpu() ? 1.45 : 1);
    } else {
      this.scene.fog = new THREE.FogExp2(atmo.fog, atmo.fogDensity * (isMobileGpu() ? 1.45 : 1));
    }
    this.hemi.color.setHex(atmo.hemiSky);
    this.hemi.groundColor.setHex(atmo.hemiGround);
    this.ambient.color.setHex(atmo.ambient);
    this.sun.color.setHex(atmo.sun);
    this.rim.intensity = atmo.sky === "nebula" ? 0.72 : 0.58;
    const hdriPreset = hdriPresetFor(this.trackId);
    if (this.hdriHandle && hdriPreset && this.hdriHandle.trackId === hdriPreset.trackId && !this.pitLookActive) {
      this.applyHdriLook(0);
    } else {
      this.scene.background = this.atmoBg.setHex(atmo.fog);
      this.hemi.intensity = atmo.hemiIntensity;
      this.ambient.intensity = atmo.ambientIntensity;
      this.sun.intensity = atmo.sunIntensity;
      this.renderer.toneMappingExposure = atmo.exposure;
      this.hdriSunDir.set(16, 28, 8).normalize();
      if (this.view) this.view.sky.object.visible = true;
    }
    this.syncHdriForTrack(this.trackId);
  }

  private applyHdriLook(dim: number): void {
    const handle = this.hdriHandle;
    if (!handle) return;
    applyHdriToScene(this.scene, handle, dim);
    this.hemi.intensity = handle.preset.hemiIntensity;
    this.ambient.intensity = handle.preset.ambientIntensity;
    this.sun.intensity = handle.preset.sunIntensity;
    this.renderer.toneMappingExposure = handle.preset.toneMappingExposure;
    this.rim.intensity = handle.preset.mode === "night" ? 0.34 : 0.28;
    this.hdriSunDir.copy(handle.sunDir);
    if (this.view) this.view.sky.object.visible = false;
  }

  private releaseHdri(): void {
    this.hdriLoadGen += 1;
    this.hdriLoadingTrack = null;
    if (this.scene.background === this.hdriHandle?.source) {
      this.scene.background = this.atmoBg;
    }
    if (this.scene.environment === this.hdriHandle?.envMap) {
      this.scene.environment = this.fallbackEnv;
    }
    disposeHdriHandle(this.hdriHandle);
    this.hdriHandle = null;
    clearHdriFromScene(this.scene, this.fallbackEnv);
    this.hdriSunDir.set(16, 28, 8).normalize();
    if (this.view) this.view.sky.object.visible = true;
  }

  private syncHdriForTrack(trackId: TrackId): void {
    const preset = hdriPresetFor(trackId);
    if (!preset) {
      this.releaseHdri();
      return;
    }
    if (this.hdriHandle?.trackId === preset.trackId) {
      if (!this.pitLookActive) this.applyHdriLook(0);
      return;
    }
    if (this.hdriLoadingTrack === preset.trackId) return;
    this.releaseHdri();
    this.hdriLoadingTrack = preset.trackId;
    const gen = this.hdriLoadGen;
    void loadHdriHandle(this.renderer, trackId).then((handle) => {
      if (gen !== this.hdriLoadGen) {
        disposeHdriHandle(handle);
        return;
      }
      this.hdriLoadingTrack = null;
      if (!handle) {
        if (this.lastAtmo) {
          this.scene.background = this.atmoBg.setHex(this.lastAtmo.fog);
          this.hemi.intensity = this.lastAtmo.hemiIntensity;
          this.ambient.intensity = this.lastAtmo.ambientIntensity;
          this.sun.intensity = this.lastAtmo.sunIntensity;
          this.renderer.toneMappingExposure = this.lastAtmo.exposure;
        }
        clearHdriFromScene(this.scene, this.fallbackEnv);
        if (this.view) this.view.sky.object.visible = true;
        return;
      }
      this.hdriHandle = handle;
      if (!this.pitLookActive && this.lastAtmo) this.applyHdriLook(0);
    });
  }

  private protectUnlitVisibility(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      const material = mesh.material;
      if (!material) return;
      const list = Array.isArray(material) ? material : [material];
      for (const entry of list) {
        const basic = entry as THREE.MeshBasicMaterial;
        if (basic.isMeshBasicMaterial && (basic.blending === THREE.AdditiveBlending || basic.transparent || basic.fog === false)) {
          basic.toneMapped = false;
        }
        const shader = entry as THREE.ShaderMaterial;
        if (shader.isShaderMaterial && shader.blending === THREE.AdditiveBlending) shader.toneMapped = false;
        const std = entry as THREE.MeshStandardMaterial;
        if (std.isMeshStandardMaterial && std.emissiveIntensity >= 0.8) std.toneMapped = false;
        if (std.isMeshStandardMaterial && isLowPowerGpu()) {
          std.metalness = Math.min(std.metalness ?? 0, 0.25);
        }
      }
    });
  }

  private syncKartShadows(): void {
    for (const racer of this.racers) {
      racer.visual.root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.frustumCulled = false;
      });
    }
  }

  private isRemoteBody(body: KartBody): boolean {
    return body.id.startsWith("p") || body.id.startsWith("ai-");
  }

  private hostDrives(id: string): boolean {
    return this.roomHost && (id.startsWith("ai-") || this.departedIds.has(id));
  }

  private isNetDriven(body: KartBody): boolean {
    if (!this.roomCode || body.isPlayer) return false;
    if (this.departedIds.has(body.id)) return !this.roomHost;
    if (body.id.startsWith("p")) return true;
    return body.id.startsWith("ai-") && !this.roomHost;
  }

  private handlePeerLeave(id: string): void {
    if (this.isLocalNetId(id)) return;
    this.remoteHumans.delete(id);
    this.lobbyPeers.delete(id);
    if (this.state !== "MENU" && this.state !== "FINISH") {
      this.departedIds.add(id);
      this.netTargets.delete(id);
      this.netMotion.delete(id);
      const racer = this.racers.find((item) => item.body.id === id);
      if (racer) {
        racer.body.isPlayer = false;
        racer.body.asleep = false;
      }
      this.refreshLobbyRoom();
      return;
    }
    this.removeRemote(id);
    this.refreshLobbyRoom();
  }

  private syncPeers(list: NetPeerInfo[]): void {
    const seen = new Set<string>();
    for (const peer of list) {
      if (!peer.id) continue;
      seen.add(peer.id);
      this.lobbyPeers.set(peer.id, mergePeerInfo(this.lobbyPeers.get(peer.id), peer));
      if (peer.host) this.roomHostId = peer.id;
      if (peer.id === this.netSelfId) {
        this.roomHost = peer.host;
        continue;
      }
      this.notePeer(peer);
    }
    for (const id of [...this.lobbyPeers.keys()]) {
      if (!seen.has(id) && id !== this.netSelfId) {
        this.lobbyPeers.delete(id);
        this.remoteHumans.delete(id);
      }
    }
    this.refreshLobbyRoom();
  }

  private refreshLobbyRoom(): void {
    if (!this.roomCode) {
      this.lobby.setRoom(null);
      setAiDifficulty(readStoredAiDifficulty());
      this.lobby.setAiDifficulty(getAiDifficulty(), false);
      return;
    }
    const peers = [...this.lobbyPeers.values()];
    if (!peers.some((peer) => peer.id === this.netSelfId)) {
      peers.push({
        id: this.netSelfId,
        character: this.playerId,
        host: this.roomHost,
        ready: this.localReady,
        slotIndex: peers.length,
        nickname: resolveNickname(readStoredNickname(), peers.length),
      });
    }
    this.lobby.setRoom({
      code: this.roomCode,
      host: this.roomHost,
      selfId: this.netSelfId,
      peers,
    });
    this.lobby.setAiDifficulty(getAiDifficulty(), !this.roomHost);
    this.refreshRematchStatus();
  }

  private notePeer(peer: NetPeerInfo): void {
    if (!peer.id || peer.id === this.netSelfId) return;
    this.remoteHumans.set(peer.id, peer.character);
    this.lobbyPeers.set(peer.id, mergePeerInfo(this.lobbyPeers.get(peer.id), peer));
    if (peer.host) this.roomHostId = peer.id;
    this.refreshLobbyRoom();
  }

  private clearOnlineAi(): void {
    for (let i = this.racers.length - 1; i >= 0; i -= 1) {
      const racer = this.racers[i];
      if (!racer.body.id.startsWith("ai-")) continue;
      this.netTargets.delete(racer.body.id);
      this.netMotion.delete(racer.body.id);
      racer.blob.removeFromParent();
      releaseKartVisual(racer.visual);
      this.racers.splice(i, 1);
    }
  }

  private ensureAiRacer(id: string, character: CharacterId): Racer {
    let racer = this.racers.find((item) => item.body.id === id);
    if (racer) {
      if (racer.body.characterId !== character) {
        racer.body.characterId = character;
        this.rebuildVisual(racer);
      }
      return racer;
    }
    const body = createKartBody(id, character, false, this.racers.length);
    const visual = acquireKartVisual(character);
    this.scene.add(visual.root);
    this.paint(visual);
    racer = { body, visual, visY: 0, visPitch: 0, visRoll: 0, visReady: false, willy: 0, landDip: 0, trickSpin: 0, hitSpin: 0, lastRank: 0, overtakeUntil: 0, blob: this.makeBlob() };
    this.racers.push(racer);
    this.syncKartShadows();
    return racer;
  }

  private onlineHumans(): { id: string; character: CharacterId }[] {
    const humans = [{ id: this.netSelfId || LOCAL_KART_ID, character: this.playerId }];
    for (const [id, character] of this.remoteHumans) {
      if (id === this.netSelfId) continue;
      humans.push({ id, character });
    }
    humans.sort((a, b) => {
      if (a.id === this.roomHostId) return -1;
      if (b.id === this.roomHostId) return 1;
      return a.id.localeCompare(b.id);
    });
    return humans.slice(0, this.raceFieldSize());
  }

  private raceFieldSize(): number {
    return raceFieldSize(Boolean(this.roomCode));
  }

  private spawnSoloField(): void {
    const aiChars = pickAiCharacters(this.playerId, RACE_TOTAL_RACERS - 1, false);
    for (let slot = 0; slot < RACE_TOTAL_RACERS; slot += 1) {
      const player = slot === RACE_TOTAL_RACERS - 1;
      const id = soloKartId(slot);
      const character = player ? this.playerId : aiChars[slot] ?? RACE_ROSTER[slot % RACE_ROSTER.length];
      const body = createKartBody(id, character, player, slot);
      const visual = acquireKartVisual(character);
      this.scene.add(visual.root);
      this.paint(visual);
      this.racers.push({ body, visual, visY: 0, visPitch: 0, visRoll: 0, visReady: false, willy: 0, landDip: 0, trickSpin: 0, hitSpin: 0, lastRank: 0, overtakeUntil: 0, blob: this.makeBlob() });
    }
  }

  private characterDuplicateMap(racers: Racer[]): Map<CharacterId, boolean> {
    this.dupCounts.clear();
    this.dupFlags.clear();
    for (const racer of racers) this.dupCounts.set(racer.body.characterId, (this.dupCounts.get(racer.body.characterId) ?? 0) + 1);
    for (const [id, count] of this.dupCounts) this.dupFlags.set(id, count > 1);
    return this.dupFlags;
  }

  private isSoloTutorial(): boolean {
    return this.trackId === "tutorial" && !this.roomCode;
  }

  private periodicTireWearEnabled(): boolean {
    if (this.state !== "RACING" || this.countdown > 0) return false;
    if (!this.isSoloTutorial()) return true;
    return false;
  }

  private startSoloTutorial(): void {
    if (this.roomCode) return;
    if (this.state !== "MENU" && this.state !== "FINISH") return;
    this.tutorialPrompt?.hide();
    this.tutorialCharSelect?.show();
  }

  private retryTutorialOtherCharacter(): void {
    this.exitToLobby();
    this.tutorialCharSelect?.show();
  }

  private launchSoloTutorial(id: CharacterId): void {
    if (this.roomCode) return;
    this.tutorialCharSelect?.dismiss();
    this.playerId = id;
    if (this.trackId !== "tutorial") this.raceTrackId = this.trackId;
    this.trackId = "tutorial";
    this.rebuildTrack();
    this.restartRace();
  }

  private buildRoster(): NetRosterSlot[] {
    const half = this.runtime.def.roadHalfWidth;
    if (this.isSoloTutorial()) {
      return [{
        id: LOCAL_KART_ID,
        character: this.playerId,
        ai: false,
        travel: 0,
        lat: 0,
        slotIndex: 0,
      }];
    }
    const humans = this.roomCode ? this.onlineHumans() : [{ id: LOCAL_KART_ID, character: this.playerId }];
    const resolved = humans.map((human) => ({ ...human }));
    const field = this.raceFieldSize();
    const aiChars = pickAiCharacters(this.playerId, Math.max(0, field - resolved.length), false);
    const plan = gridPlan(resolved.length, field);
    const slots: NetRosterSlot[] = [];
    aiChars.forEach((character, index) => {
      const slot = plan.ai[index] ?? { row: 0, lane: 0 };
      slots.push({
        id: this.roomCode ? onlineAiId(index) : soloKartId(index),
        character,
        ai: true,
        travel: startGridTravel(slot.row),
        lat: startGridLateral(slot.lane, half, slot.row),
        slotIndex: slots.length,
      });
    });
    resolved.forEach((human, index) => {
      const slot = plan.human[index] ?? { row: 1, lane: 0 };
      slots.push({
        id: human.id,
        character: human.character,
        ai: false,
        travel: startGridTravel(slot.row),
        lat: startGridLateral(slot.lane, half, slot.row),
        slotIndex: slots.length,
      });
    });
    return slots;
  }

  private applyRoster(roster: NetRosterSlot[]): void {
    const localSlot = roster.find((slot) => !slot.ai && (slot.id === this.netSelfId || slot.id === LOCAL_KART_ID || slot.id === this.playerId));
    if (localSlot && localSlot.character !== this.playerId) {
      this.playerId = localSlot.character;
      if (this.trackId !== "tutorial") this.lobby.setSelection(this.playerId, this.trackId);
    }
    const slotById = new Map(roster.map((slot) => [slot.id, slot]));
    for (const racer of this.racers) {
      racer.hitSpin = 0;
      racer.hitSpinSources = 0;
      racer.hitImpact = 0;
      resetRaceState(racer.body);
      if (this.isRemoteBody(racer.body)) {
        racer.body.isPlayer = false;
        continue;
      }
      racer.body.tutorialDummy = false;
      const mine = racer.body.id === LOCAL_KART_ID;
      racer.body.isPlayer = mine;
      const slot = mine ? (localSlot ?? slotById.get(racer.body.id)) : slotById.get(racer.body.id);
      if (!slot) {
        racer.body.asleep = true;
        racer.body.x = 8000;
        racer.body.z = 8000;
        racer.visual.root.visible = false;
        racer.blob.visible = false;
        continue;
      }
      if (racer.body.characterId !== slot.character) {
        racer.body.characterId = slot.character;
        syncBodyStats(racer.body);
        this.rebuildVisual(racer);
      }
      racer.body.slotIndex = slot.slotIndex;
      racer.body.asleep = false;
      racer.visual.root.visible = true;
      racer.blob.visible = true;
      placeKart(racer.body, this.runtime, slot.travel, slot.lat);
    }
    if (this.roomCode) this.clearOnlineAi();
    for (const id of [...this.netTargets.keys()]) {
      if (this.isLocalNetId(id)) this.netTargets.delete(id);
    }
    const localIds = new Set([this.netSelfId, LOCAL_KART_ID].filter(Boolean));
    for (const slot of roster) {
      if (localIds.has(slot.id) || slot.id === LOCAL_KART_ID) continue;
      const racer = this.ensureAiRacer(slot.id, slot.character);
      racer.body.slotIndex = slot.slotIndex;
      racer.body.asleep = false;
      racer.body.isPlayer = false;
      racer.visual.root.visible = true;
      racer.blob.visible = true;
      placeKart(racer.body, this.runtime, slot.travel, slot.lat);
      if (this.roomCode && !this.roomHost && (slot.ai || this.departedIds.has(slot.id))) {
        const seeded = {
          id: slot.id,
          character: slot.character,
          x: racer.body.x,
          y: racer.body.y,
          z: racer.body.z,
          yaw: racer.body.yaw,
          speed: 0,
          lap: 0,
          finished: false,
          finishTime: 0,
        };
        this.rememberNetMotion(seeded);
        this.netTargets.set(slot.id, seeded);
      } else if (!slot.ai) {
        this.netTargets.delete(slot.id);
        this.netMotion.delete(slot.id);
      }
    }
    const player = this.player();
    const slot = localSlot ?? roster.find((item) => !item.ai);
    if (slot) {
      player.body.slotIndex = slot.slotIndex;
      if (player.body.characterId !== slot.character) {
        player.body.characterId = slot.character;
        syncBodyStats(player.body);
        this.rebuildVisual(player);
      }
      placeKart(player.body, this.runtime, slot.travel, slot.lat);
    }
    player.body.pitGrace = 4;
    player.body.pitGraceId = 1;
    player.visual.root.visible = true;
    player.blob.visible = true;
    this.assignAiSpeedSlots();
  }

  private layoutGrid(): void {
    const roster = this.pendingRoster.length === this.raceFieldSize() || (this.isSoloTutorial() && this.pendingRoster.length === 1)
      ? this.pendingRoster
      : this.buildRoster();
    this.applyRoster(roster);
  }

  private joinRoom(code: string, host: boolean): void {
    this.tutorialPrompt?.hide();
    const becameHost = host && this.roomCode === code && !this.roomHost;
    this.roomCode = code;
    this.roomHost = host;
    if (host) this.roomHostId = this.netSelfId;
    this.ghostOn = false;
    this.syncGhostToggle();
    this.hideGhostKart();
    this.net?.sendChar(this.playerId);
    const link = `${location.origin}${location.pathname}?room=${code}`;
    if (host) void navigator.clipboard?.writeText(link).catch(() => undefined);
    this.lobby.setOnline(host ? `방 ${code} · 초대 링크를 복사했어요` : `방 ${code} · 호스트를 기다려요`);
    if (becameHost && this.state !== "MENU") {
      for (const racer of this.racers) {
        if (racer.body.id.startsWith("ai-") || this.departedIds.has(racer.body.id)) {
          this.netTargets.delete(racer.body.id);
          this.netMotion.delete(racer.body.id);
        }
      }
      this.lobby.setOnline(`방 ${code} · 방장 권한을 이어받았어요`);
    }
    this.refreshLobbyRoom();
    if (this.state === "MENU") this.layoutGrid();
  }

  private sendPose(dt: number): void {
    if (!this.roomCode || this.state === "MENU") return;
    this.poseAcc += dt;
    if (this.poseAcc < 1 / NET_POSE_HZ) return;
    this.poseAcc = 0;
    const body = this.player().body;
    const lane = this.runtime.pitLanes.find((item) => item.id === (body.activePitId || this.activePit));
    const bay = this.runtime.pitHub?.bays.find((item) => item.id === (body.activePitId || this.activePit));
    const warp = USE_BLACKHOLE_PIT_TUNNEL && isPitExpress(this.state) && lane;
    const entry = warp ? frameAt(this.runtime, lane.entryTrackT * this.runtime.length) : null;
    const exit = warp ? frameAt(this.runtime, lane.exitTrackT * this.runtime.length) : null;
    const u = Math.max(0, Math.min(1, body.pitProgress));
    const from = this.state === "PIT_EXIT_EXPRESS" ? bay ?? entry : entry;
    const to = this.state === "PIT_EXIT_EXPRESS" ? exit : bay ?? entry;
    const poseX = warp && from && to ? from.x + (to.x - from.x) * u : body.x;
    const poseY = warp && from && to ? from.y + (to.y - from.y) * u : body.y;
    const poseZ = warp && from && to ? from.z + (to.z - from.z) * u : body.z;
    this.net?.sendPose(this.packPose(body, poseX, poseY, poseZ, this.clovers, isPitLocked(this.state) || isPitCutscene(this.state)));
    if (!this.roomHost) return;
    const karts: Array<Omit<NetPose, "id"> & { id: string }> = [];
    for (const racer of this.racers) {
      const hostDriven = racer.body.id.startsWith("ai-") || this.departedIds.has(racer.body.id);
      if (!hostDriven || racer.body.asleep) continue;
      karts.push({ id: racer.body.id, ...this.packPose(racer.body, racer.body.x, racer.body.y, racer.body.z, racer.body.cloverCount, false) });
    }
    if (karts.length > 0) this.net?.sendSnap(karts);
  }

  private packPose(body: KartBody, x: number, y: number, z: number, clover: number, inPit: boolean): Omit<NetPose, "id"> {
    const q2 = (value: number): number => Math.round(value * 100) / 100;
    const q3 = (value: number): number => Math.round(value * 1000) / 1000;
    return {
      character: body.characterId,
      x: q2(Math.max(-20000, Math.min(20000, x))),
      y: q2(Math.max(-500, Math.min(500, y))),
      z: q2(Math.max(-20000, Math.min(20000, z))),
      yaw: q3(Math.max(-1000, Math.min(1000, body.yaw))),
      s: q2(body.s),
      speed: q2(Math.max(-50, Math.min(400, body.speed))),
      lap: body.lapsCompleted,
      finished: body.finished,
      finishTime: q2(body.finishTime),
      clover,
      tireHealth: q2(body.tireHealth),
      tireWearTimer: q2(body.tireWearTimer),
      cloverGrace: body.cloverGraceTimer > 0 ? q2(body.cloverGraceTimer) : undefined,
      cloverGraceCd: body.cloverGraceCooldown > 0 ? q2(body.cloverGraceCooldown) : undefined,
      kartCharge: body.kartChargeTimer > 0 ? q2(body.kartChargeTimer) : undefined,
      kartChargeCd: body.kartChargeCooldown > 0 ? q2(body.kartChargeCooldown) : undefined,
      inPit: inPit ? true : undefined,
      pitExitBuff: pitExitBuffActive(body) ? true : undefined,
      brakeGuard: shieldActive(body) ? true : undefined,
      shieldActive: shieldActive(body) ? true : undefined,
      homingTargetId: body.homingTargetId || undefined,
      bullUlt: ultimateInvuln(body) ? true : undefined,
      goldShield: body.goldShieldTimer > 0 && body.goldShieldCharges > 0 ? true : undefined,
      cloverMagnet: body.cloverMagnetTimer > 0 ? true : undefined,
      tireCool: body.tireCoolTimer > 0 ? true : undefined,
      meteorSlow: body.meteorSlowTimer > 0 ? q2(body.meteorSlowTimer) : undefined,
      meteorSlowFactor: body.meteorSlowTimer > 0 ? q2(body.meteorSlowFactor) : undefined,
      meteorSpin: body.meteorSpinTimer > 0 ? q2(body.meteorSpinTimer) : undefined,
      meteorSpinSec: body.meteorSpinTimer > 0 ? q2(body.meteorSpinSec) : undefined,
      reverseControl: body.reverseControlTimer > 0 ? q2(body.reverseControlTimer) : undefined,
      airborne: body.airborneTimer > 0 ? q2(body.airborneTimer) : undefined,
      airborneH: body.airborneHeight > 0 ? q2(body.airborneHeight) : undefined,
      meteorAir: body.meteorAirborne ? true : undefined,
      bullAir: body.bullAirborne ? true : undefined,
      stormStun: body.stormStunTimer > 0 ? q2(body.stormStunTimer) : undefined,
      ceremony: body.ceremonyTimer > 0 ? q2(body.ceremonyTimer) : undefined,
      squashStun: body.squashStunTimer > 0 ? q2(body.squashStunTimer) : undefined,
      squashAge: body.squashAge > 0 ? q2(body.squashAge) : undefined,
      squashRecover: body.squashRecover > 0 ? q2(body.squashRecover) : undefined,
      badge: body.isPlayer ? this.poseBadge?.percent : undefined,
      badgeKind: body.isPlayer ? this.poseBadge?.kind : undefined,
      badgeSeq: body.isPlayer ? this.poseBadge?.seq : undefined,
    };
  }

  private rememberNetMotion(pose: NetPose): void {
    const now = performance.now();
    const prev = this.netMotion.get(pose.id);
    let vx = 0;
    let vy = 0;
    let vz = 0;
    let vyaw = 0;
    if (prev) {
      const span = Math.max(0.016, (now - prev.receivedAt) / 1000);
      vx = (pose.x - prev.pose.x) / span;
      vy = (pose.y - prev.pose.y) / span;
      vz = (pose.z - prev.pose.z) / span;
      vyaw = wrapAngle(pose.yaw - prev.pose.yaw) / span;
    }
    if (!finite3(vx, vy, vz) || !Number.isFinite(vyaw)) vx = vy = vz = vyaw = 0;
    this.netMotion.set(pose.id, { pose, prevPose: prev?.pose, prevAt: prev?.receivedAt, vx, vy, vz, vyaw, receivedAt: now });
  }

  private sanitizeRemotePose(pose: NetPose, racer?: Racer): NetPose | null {
    const last = this.netMotion.get(pose.id)?.pose;
    if (!finitePose(pose) || !Number.isFinite(pose.speed) || (pose.s !== undefined && !Number.isFinite(pose.s))) {
      if (last && finitePose(last)) {
        return { ...pose, x: last.x, y: last.y, z: last.z, yaw: last.yaw, s: last.s, speed: Number.isFinite(pose.speed) ? pose.speed : last.speed };
      }
      if (racer?.safePose) {
        const saved = racer.safePose;
        return { ...pose, x: saved.x, y: saved.y, z: saved.z, yaw: saved.yaw, s: saved.s, speed: Number.isFinite(pose.speed) ? pose.speed : 0 };
      }
      return null;
    }
    const hintS = Number.isFinite(pose.s) ? pose.s : racer?.body.s;
    const proj = projectNear(this.runtime, pose.x, pose.z, hintS, pose.y, Math.sin(pose.yaw), Math.cos(pose.yaw));
    const pitY = pitSurfaceY(this.runtime, pose.x, pose.z, proj.s, pose.y);
    const half = this.runtime.def.roadHalfWidth;
    const offTrack =
      Math.abs(pose.x) > 4000 ||
      Math.abs(pose.z) > 4000 ||
      pose.y < -40 ||
      pose.y > 80 ||
      (pitY === null && !pose.inPit && Math.abs(proj.lateral) > half + 16);
    if (!offTrack) return { ...pose, s: Number.isFinite(proj.s) ? proj.s : pose.s };
    if (last && finitePose(last)) return { ...pose, x: last.x, y: last.y, z: last.z, yaw: last.yaw, s: last.s };
    if (racer?.safePose) {
      const saved = racer.safePose;
      return { ...pose, x: saved.x, y: saved.y, z: saved.z, yaw: saved.yaw, s: saved.s };
    }
    const frame = frameAt(this.runtime, Number.isFinite(hintS) ? (hintS as number) : proj.s);
    return { ...pose, x: frame.x, y: frame.y, z: frame.z, yaw: Math.atan2(frame.tx, frame.tz), s: frame.s };
  }

  private restoreRemoteKartPresence(racer: Racer, netPose?: NetPose): void {
    if (this.isLocalKart(racer.body)) return;
    const root = racer.visual.root;
    const cinemaHide = isPitLocked(this.state);
    const motion = netPose ? this.netMotion.get(netPose.id) : undefined;
    const poseAge = motion ? (performance.now() - motion.receivedAt) / 1000 : 99;
    const pitHide = Boolean(netPose?.inPit) && poseAge < 0.55;
    const show = !racer.body.asleep && !cinemaHide && !pitHide && racer.body.x < 4000;
    root.visible = show;
    racer.visual.tilt.visible = true;
    if (racer.visual.guard.external) racer.visual.guard.external.visible = true;
    racer.blob.visible = show && !racer.body.loopLocked;
    root.frustumCulled = false;
    racer.visual.tilt.frustumCulled = false;
    if (!finite3(root.scale.x, root.scale.y, root.scale.z) || root.scale.x <= 0.05 || root.scale.y <= 0.05 || root.scale.z <= 0.05) {
      root.scale.set(1, 1, 1);
    }
    root.traverse((obj) => {
      obj.frustumCulled = false;
    });
    if (root.parent !== this.scene) this.scene.add(root);
    if (racer.blob.parent !== this.scene) this.scene.add(racer.blob);
  }

  private stickKartToRoad(body: KartBody, pose: NetPose): void {
    if (body.asleep || body.flying || body.airTime > 0 || body.loopLocked || inIceLoopRail(this.runtime, body.s)) return;
    if (body.squashStunTimer > 0 || body.squashRecover > 0) return;
    const poseProj = projectNear(this.runtime, pose.x, pose.z, body.s, pose.y, Math.sin(pose.yaw), Math.cos(pose.yaw));
    const posePit = pitSurfaceY(this.runtime, pose.x, pose.z, poseProj.s, pose.y);
    const poseRamp = rampSurfaceY(this.runtime, pose.x, pose.z, 0.55);
    const poseRoad = posePit ?? poseRamp ?? poseProj.frame.y;
    if (pose.y > poseRoad + 1.15) return;
    const proj = projectNear(this.runtime, body.x, body.z, body.s, body.y, Math.sin(body.yaw), Math.cos(body.yaw));
    const pitY = pitSurfaceY(this.runtime, body.x, body.z, body.s, body.y);
    const rampY = rampSurfaceY(this.runtime, body.x, body.z, body.rampHold ? 0.55 : 0);
    body.y = pitY ?? rampY ?? proj.frame.y;
    body.pitch = Math.atan2(proj.frame.ty, Math.hypot(proj.frame.tx, proj.frame.tz) || 1);
  }

  private blendRemotePose(body: KartBody, pose: NetPose, dt: number): void {
    if (this.isLocalKart(body) || !finitePose(pose)) return;
    const motion = this.netMotion.get(pose.id);
    const now = performance.now();
    let tx = pose.x;
    let ty = pose.y;
    let tz = pose.z;
    let tyaw = pose.yaw;
    if (motion?.prevPose && motion.prevAt && finitePose(motion.prevPose)) {
      const spanMs = Math.max(16, motion.receivedAt - motion.prevAt);
      const renderAt = now - NET_INTERP_DELAY_SEC * 1000;
      if (renderAt <= motion.receivedAt) {
        const u = Math.max(0, Math.min(1, (renderAt - motion.prevAt) / spanMs));
        tx = motion.prevPose.x + (pose.x - motion.prevPose.x) * u;
        ty = motion.prevPose.y + (pose.y - motion.prevPose.y) * u;
        tz = motion.prevPose.z + (pose.z - motion.prevPose.z) * u;
        tyaw = lerpAngle(motion.prevPose.yaw, pose.yaw, u);
      } else {
        const age = Math.min(NET_EXTRAPOLATE_MAX_SEC, Math.max(0, (now - motion.receivedAt) / 1000));
        tx = pose.x + finiteOrZero(motion.vx) * age;
        ty = pose.y + finiteOrZero(motion.vy) * age;
        tz = pose.z + finiteOrZero(motion.vz) * age;
        tyaw = pose.yaw + finiteOrZero(motion.vyaw) * age;
      }
    } else if (motion) {
      const age = Math.min(NET_EXTRAPOLATE_MAX_SEC, Math.max(0, (now - motion.receivedAt) / 1000));
      tx = pose.x + finiteOrZero(motion.vx) * age;
      ty = pose.y + finiteOrZero(motion.vy) * age;
      tz = pose.z + finiteOrZero(motion.vz) * age;
      tyaw = pose.yaw + finiteOrZero(motion.vyaw) * age;
    }
    if (!finite3(tx, ty, tz) || !Number.isFinite(tyaw)) {
      tx = pose.x;
      ty = pose.y;
      tz = pose.z;
      tyaw = pose.yaw;
    }
    const dist = Math.hypot(tx - body.x, ty - body.y, tz - body.z);
    if (!Number.isFinite(dist) || !Number.isFinite(body.yaw) || dist > 18) {
      body.x = pose.x;
      body.y = pose.y;
      body.z = pose.z;
      body.yaw = pose.yaw;
      return;
    }
    const alpha = 1 - Math.exp(-14 * Math.max(0.001, finiteOrZero(dt)));
    body.x += (tx - body.x) * alpha;
    body.y += (ty - body.y) * alpha;
    body.z += (tz - body.z) * alpha;
    body.yaw = lerpAngle(body.yaw, tyaw, alpha);
    if (!finitePose(body)) {
      body.x = pose.x;
      body.y = pose.y;
      body.z = pose.z;
      body.yaw = pose.yaw;
    }
  }

  private noteAdaptiveDpr(rawDt: number): void {
    if (rawDt <= 0 || this.adaptiveDpr > 0 || (this.heatSave && isMobileGpu())) return;
    if (this.thermalIdleSim() || this.thermalIdleRender()) return;
    const fps = 1 / rawDt;
    this.fpsEma = this.fpsEma * 0.9 + fps * 0.1;
    if (1000 / this.fpsEma >= DPR_ADAPTIVE_FRAME_MS) this.lowFpsSec += rawDt;
    else this.lowFpsSec = Math.max(0, this.lowFpsSec - rawDt * 0.5);
    const floor = isMobileGpu() ? MOBILE_DPR_FLOOR : DPR_ADAPTIVE_FLOOR;
    if (this.lowFpsSec >= DPR_ADAPTIVE_HOLD_SEC && this.adaptiveDpr !== floor) {
      this.adaptiveDpr = floor;
      this.resize();
    }
  }

  private thermalIdleSim(): boolean {
    return this.state === "MENU" || (this.state === "FINISH" && this.resultsShown);
  }

  private thermalIdleRender(): boolean {
    return this.thermalIdleSim() || isPitLocked(this.state) || (this.tutorialHold && !this.offerOpen);
  }

  private syncPageVisibility(forceHide = false): void {
    const hidden = forceHide || document.visibilityState !== "visible";
    if (hidden) {
      this.pageHidden = true;
      this.renderer.setAnimationLoop(null);
      this.audio.setPaused(true);
      this.audio.stopTransientSfx(0.06);
      return;
    }
    if (!this.pageHidden) return;
    this.pageHidden = false;
    this.clock.getDelta();
    this.simPace.t = 0;
    this.renderPace.t = 0;
    this.audio.setPaused(false);
    this.audio.recoverBgm();
    if (!this.contextLost) this.renderer.setAnimationLoop((time) => this.frame(time));
  }

  private restoreGpuAfterContext(): void {
    this.contextLost = false;
    this.fallbackEnv = rebuildFallbackEnv(this.renderer, this.fallbackEnv);
    if (this.hdriHandle && rebuildHdriEnv(this.renderer, this.hdriHandle) && !this.pitLookActive) {
      this.applyHdriLook(0);
    } else {
      this.scene.environment = this.fallbackEnv;
    }
    restoreObjectGpu(this.scene);
    this.hemi.intensity = Math.max(this.hemi.intensity, isMobileGpu() ? 0.72 : this.hemi.intensity);
    this.sun.intensity = Math.max(this.sun.intensity, isMobileGpu() ? 1.35 : this.sun.intensity);
    this.ambient.intensity = Math.max(this.ambient.intensity, isMobileGpu() ? 0.28 : this.ambient.intensity);
    this.renderer.shadowMap.enabled = !isLowPowerGpu();
    this.trackProgramsReady = false;
    this.trackWarmPending = true;
    this.combatWarmPending = this.state !== "MENU";
    this.audio.recoverBgm();
    if (!this.pageHidden && !document.hidden) {
      this.clock.getDelta();
      this.simPace.t = 0;
      this.renderPace.t = 0;
      this.renderer.setAnimationLoop((time) => this.frame(time));
    }
  }

  private chooseHeatSave(on: boolean): void {
    this.heatSave = on;
    writeHeatSave(on);
    this.lobby.setHeatSave(on);
    this.applyThermalProfile();
  }

  private applyThermalProfile(): void {
    const lowPower = isLowPowerGpu();
    this.drivingVfx.setLite(lowPower, this.heatSave);
    this.itemVfx.setLite(lowPower, this.heatSave);
    this.camera.far = mobileCameraFar();
    this.camera.updateProjectionMatrix();
    this.renderer.shadowMap.enabled = !lowPower;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.sun.castShadow = !lowPower;
    this.syncKartShadows();
    this.protectUnlitVisibility(this.scene);
    for (const racer of this.racers) {
      racer.visual.boostLight.visible = !lowPower && racer.body.isPlayer;
      racer.visual.headLight.visible = !lowPower && racer.body.isPlayer;
      if (lowPower) {
        racer.visual.boostLight.intensity = 0;
        racer.visual.headLight.intensity = 0;
      }
    }
    this.resize();
  }

  private applyPose(pose: NetPose): void {
    if (!pose.id || this.isLocalNetId(pose.id)) return;
    const owner = this.racers.find((item) => item.body.id === pose.id);
    const clean = this.sanitizeRemotePose(pose, owner);
    if (!clean) return;
    pose = clean;
    if (!Number.isFinite(pose.speed) || !Number.isFinite(pose.lap) || !Number.isFinite(pose.finishTime)) return;
    if (pose.character !== "bear" && pose.character !== "hamster" && pose.character !== "bull" && pose.character !== "tanuki") return;
    if (owner && this.isLocalKart(owner.body)) return;
    if (this.roomHost && (pose.id.startsWith("ai-") || this.departedIds.has(pose.id))) return;
    if (!pose.id.startsWith("ai-") && !this.departedIds.has(pose.id)) this.remoteHumans.set(pose.id, pose.character);
    this.rememberNetMotion(pose);
    this.netTargets.set(pose.id, pose);
    let racer = owner;
    if (!racer) {
      const body = createKartBody(pose.id, pose.character, false);
      const visual = acquireKartVisual(pose.character);
      visual.root.position.set(pose.x, pose.y, pose.z);
      visual.root.rotation.y = pose.yaw;
      this.scene.add(visual.root);
      this.paint(visual);
      body.x = pose.x;
      body.y = pose.y;
      body.z = pose.z;
      body.yaw = pose.yaw;
      if (typeof pose.s === "number" && Number.isFinite(pose.s)) body.s = pose.s;
      if (typeof pose.tireHealth === "number") {
        body.tireHealth = Math.max(0, Math.min(100, pose.tireHealth));
        refreshTireWear(body, false, this.runtime);
        body.tireSpeedMultiplier = body.tireWearMultiplier;
      }
      if (typeof pose.tireWearTimer === "number") body.tireWearTimer = Math.max(0, pose.tireWearTimer);
      if (typeof pose.clover === "number") body.cloverCount = Math.max(0, pose.clover);
      if (typeof pose.cloverGrace === "number") body.cloverGraceTimer = Math.max(0, pose.cloverGrace);
      if (typeof pose.cloverGraceCd === "number") body.cloverGraceCooldown = Math.max(0, pose.cloverGraceCd);
      this.applyMeteorPose(body, pose);
      this.applyStormPose(body, pose);
      body.kartChargeTimer = typeof pose.kartCharge === "number" ? Math.max(0, pose.kartCharge) : 0;
      body.kartChargeMul = body.kartChargeTimer > 0 ? getCharacter(body.characterId).kartChargeMul : 1;
      body.kartChargeCooldown = typeof pose.kartChargeCd === "number" ? Math.max(0, pose.kartChargeCd) : 0;
      racer = { body, visual, visY: pose.y, visPitch: 0, visRoll: 0, visReady: false, willy: 0, landDip: 0, trickSpin: 0, hitSpin: 0, lastRank: 0, overtakeUntil: 0, blob: this.makeBlob() };
      this.racers.push(racer);
      this.syncKartShadows();
      const slot = this.pendingRoster.find((item) => item.id === pose.id);
      if (slot) {
        body.slotIndex = slot.slotIndex;
        placeKart(body, this.runtime, slot.travel, slot.lat);
      }
      return;
    }
    if (racer.body.characterId !== pose.character) {
      racer.body.characterId = pose.character;
      syncBodyStats(racer.body);
      this.rebuildVisual(racer);
    }
    this.applyMeteorPose(racer.body, pose);
    this.applyStormPose(racer.body, pose);
  }

  private applyMeteorPose(body: KartBody, pose: NetPose): void {
    const nextSpin = typeof pose.meteorSpin === "number" ? Math.max(0, pose.meteorSpin) : 0;
    const nextReverse = typeof pose.reverseControl === "number" ? Math.max(0, pose.reverseControl) : 0;
    const started = (nextSpin > 0 && body.meteorSpinTimer <= 0) || (nextReverse > 0 && body.reverseControlTimer <= 0);
    body.meteorSlowTimer = typeof pose.meteorSlow === "number" ? Math.max(0, pose.meteorSlow) : 0;
    body.meteorSlowFactor = body.meteorSlowTimer > 0 && typeof pose.meteorSlowFactor === "number" ? pose.meteorSlowFactor : 1;
    body.meteorSpinTimer = nextSpin;
    body.meteorSpinSec = nextSpin > 0 && typeof pose.meteorSpinSec === "number" ? pose.meteorSpinSec : 0;
    body.reverseControlTimer = nextReverse;
    if (started) this.audio.hamsterConfuseHit();
  }

  private applyStormPose(body: KartBody, pose: NetPose): void {
    const nextAir = typeof pose.airborne === "number" ? Math.max(0, pose.airborne) : 0;
    const nextStun = typeof pose.stormStun === "number" ? Math.max(0, pose.stormStun) : 0;
    const stunStarted = nextStun > 0 && body.stormStunTimer <= 0;
    body.airborneTimer = nextAir;
    body.meteorAirborne = nextAir > 0 && pose.meteorAir === true;
    body.bullAirborne = nextAir > 0 && pose.bullAir === true && !body.meteorAirborne;
    body.airborneAge = nextAir > 0 ? Math.max(0, (body.bullAirborne ? BULL_FINISH_AIRBORNE_SEC : TANUKI_AIRBORNE_SEC) - nextAir) : 0;
    body.airborneHeight = nextAir > 0 && typeof pose.airborneH === "number" ? Math.max(0, pose.airborneH) : 0;
    body.stormStunTimer = nextStun;
    if (nextAir <= 0 && nextStun <= 0) body.airborneLanded = false;
    if (stunStarted) this.audio.tanukiStunSpin();
  }

  private playMeteorFallSfx(kind: "small" | "giant"): void {
    if (kind === "giant") this.audio.hamsterGiantFall();
    else this.audio.hamsterMeteorWhistle();
  }

  private syncHamsterConfuse(dt: number): void {
    this.confuseViews.length = 0;
    if (this.state === "RACING") {
      for (const racer of this.racers) {
        const stunned = racer.body.stormStunTimer > 0;
        if (racer.body.asleep || (racer.body.reverseControlTimer <= 0 && !stunned)) continue;
        const lift = racer.body.airborneHeight;
        const up = this.stormLiftAxis(racer.body);
        this.confuseViews.push({
          id: racer.body.id,
          x: racer.body.x + up.x * lift,
          y: racer.body.y + up.y * lift,
          z: racer.body.z + up.z * lift,
          remain: stunned ? racer.body.stormStunTimer : racer.body.reverseControlTimer,
        });
      }
    }
    this.hamsterMeteorVfx.syncConfuse(this.confuseViews, this.camera, dt);
  }

  private removeRemote(id: string): void {
    this.netTargets.delete(id);
    this.netMotion.delete(id);
    if (this.isLocalNetId(id)) return;
    const index = this.racers.findIndex((racer) => racer.body.id === id);
    if (index < 0 || this.isLocalKart(this.racers[index].body)) return;
    const [racer] = this.racers.splice(index, 1);
    racer.blob.removeFromParent();
    releaseKartVisual(racer.visual);
  }

  private rebuildVisual(racer: Racer): void {
    const previous = racer.visual;
    const created = acquireKartVisual(racer.body.characterId);
    const home = previous.root.parent ?? this.scene;
    if (finite3(previous.root.position.x, previous.root.position.y, previous.root.position.z)) created.root.position.copy(previous.root.position);
    else created.root.position.set(finiteOrZero(racer.body.x), finiteOrZero(racer.body.y), finiteOrZero(racer.body.z));
    const q = previous.root.quaternion;
    if (finite3(q.x, q.y, q.z) && Number.isFinite(q.w)) created.root.quaternion.copy(q);
    created.root.scale.set(1, 1, 1);
    created.root.visible = this.isLocalKart(racer.body) || !racer.body.asleep;
    home.add(created.root);
    racer.visual = created;
    racer.visReady = false;
    racer.visualFxActive = false;
    const fx = this.pitBuffFx.get(racer.body.id);
    if (fx) created.tilt.add(fx.root);
    releaseKartVisual(previous);
    this.paint(created);
    restoreKartVisual(created);
    this.syncKartShadows();
    if (!this.isLocalKart(racer.body)) this.restoreRemoteKartPresence(racer, this.netTargets.get(racer.body.id));
  }

  private paint(visual: KartVisual): void {
    void loadCharacterImage(visual.id).then((image) => {
      if (visual.root.parent) applyPortrait(visual, image);
    });
  }

  private player(): Racer {
    const found = this.racers.find((racer) => racer.body.isPlayer);
    if (!found) throw new Error("player kart missing");
    return found;
  }

  private isAutopilotDriveActive(): boolean {
    if (this.state !== "RACING" || this.countdown > 0) return false;
    if (isPitLocked(this.state) || isPitExpress(this.state)) return false;
    return !this.player().body.finished;
  }

  private playerDriveInput() {
    const body = this.player().body;
    if (this.tutorialHold) return { left: false, right: false, brake: false, shield: false, drift: false };
    if (this.autopilot.shouldOverride(this.isAutopilotDriveActive())) {
      return this.autopilot.driveInput(body, this.runtime);
    }
    return this.controls.getInput();
  }

  private beginTutorialLesson(): void {
    this.stopTutorialLesson();
    if (!this.isSoloTutorial() || !this.tutorialGuides || !this.pickups || !this.tutorialOverlay) return;
    this.tutorialLesson = createTutorialController({
      track: this.runtime,
      guides: this.tutorialGuides,
      pickups: this.pickups,
      overlay: this.tutorialOverlay,
      player: () => this.player().body,
      input: () => this.controls.getInput(),
      clovers: () => this.clovers,
      offerOpen: () => this.offerOpen,
      itemUsed: () => this.tutorialItemChosen,
      placeAt: (s) => {
        const body = this.player().body;
        placeKart(body, this.runtime, s, 0);
        body.speed = 0;
        this.snapCam = true;
      },
      resetControls: () => this.controls.reset(),
      setHold: (on) => {
        this.tutorialHold = on;
      },
      exitToLobby: () => this.exitToLobby(),
      characterId: () => this.player().body.characterId,
      wearTires: (health) => {
        const body = this.player().body;
        body.tireHealth = Math.max(0, Math.min(100, health));
        body.tireWearTimer = 0;
        body.tireWearPulse = true;
        body.pitUsedThisLap = false;
        body.pitStopsThisLap = 0;
        refreshTireWear(body, true, this.runtime);
        this.lastTireHealth = body.tireHealth;
        this.tireWearPulseUntil = this.time + 0.5;
      },
      pitForkS: () => this.tutorialPitForkS(),
      pitPassedS: () => this.tutorialPitPassedS(),
      pitMissed: () => {
        if (this.state !== "RACING" || this.player().body.pitUsedThisLap) return false;
        const ahead = loopDelta(this.player().body.s, this.tutorialPitPassedS(), this.runtime.length);
        return ahead > 6 && ahead < 180;
      },
      inPitFlow: () => this.state !== "RACING" && this.state !== "MENU" && this.state !== "FINISH",
      pitServiced: () => this.state === "RACING" && this.player().body.pitUsedThisLap && this.player().body.tireHealth >= 99,
      setCloverOfferOpen: (on) => {
        this.tutorialCloverOpen = on;
        if (!on && this.isSoloTutorial()) {
          this.offerOpen = false;
          this.pendingOffers = 0;
          this.itemPick.close();
        }
      },
      showFinale: () => this.tutorialOverlay?.showFinale(() => this.exitToLobby(), () => this.retryTutorialOtherCharacter()),
      hideFinale: () => this.tutorialOverlay?.hideFinale(),
      clearStartCountdown: () => {
        this.countdown = 0;
        this.startPedalHoldSec = 0;
      },
      beginStartCountdown: () => {
        this.countdown = RACE.countdown;
        this.startPedalHoldSec = 0;
        this.startJudged = false;
        this.goTimer = 0;
        this.goSounded = false;
        this.lastCountBeep = 0;
        const body = this.player().body;
        body.startBoostElapsed = 0;
        body.startStunTimer = 0;
        body.speed = 0;
      },
      countdownLeft: () => this.countdown,
      startBoosted: () => this.player().body.startBoostElapsed > 0,
      startResolved: () => this.startJudged && this.countdown <= 0,
      roseHit: () => this.player().body.roseTimer > 0,
      wallHit: () => this.player().body.wallHit,
      kartHit: () => this.player().body.kartHit,
      resetItemProgress: () => {
        this.clovers = 0;
        this.player().body.cloverCount = 0;
        this.tutorialItemChosen = false;
        this.tutorialRewardShown = false;
        this.offerOpen = false;
        this.pendingOffers = 0;
        this.itemPick.close();
        this.pickups?.reset();
      },
      showDrone: (on) => this.tutorialProps?.showDrone(on),
      fireDrone: () => {
        this.tutorialDroneShotSeq += 1;
        this.tutorialProps?.lockAndFire();
      },
      spawnDummies: (behind) => this.spawnTutorialDummy(behind === true),
      dummySkillHit: () => this.tutorialDummyHit,
      hideDummies: () => this.hideTutorialDummy(),
      resetLapRun: () => this.resetTutorialLapRun(),
      ultimateGauge: () => this.player().body.ultimateGauge,
      fillUltimate: () => {
        this.player().body.ultimateGauge = 100;
      },
      readyCombat: () => {
        this.goTimer = Math.max(this.goTimer, UNIQUE_SKILL_START_DELAY_SEC);
        this.skillCd.set(this.player().body.id, 0);
      },
      skillRemain: () => this.playerSkillRemain(),
      ultActive: () => ultimateActive(this.player().body),
      kartCharging: () => this.player().body.kartChargeTimer > 0,
      dummyAlive: () => this.racers.some((racer) => racer.body.tutorialDummy && !racer.body.asleep),
      startHazardDrill: () => {
        this.tutorialHazardHit = false;
        this.tutorialHazards?.spawnAhead(this.player().body.s);
      },
      hazardHit: () => this.tutorialHazardHit,
      hazardPassed: () => this.tutorialHazards?.passed(this.player().body.s) === true,
      clearHazardDrill: () => {
        this.tutorialHazardHit = false;
        this.tutorialHazards?.clear();
      },
      fireDummySkill: () => this.fireTutorialDummySkill(),
      refillShield: () => {
        this.player().body.shieldCharges = SHIELD_MAX_CHARGES;
      },
      shieldCharges: () => this.player().body.shieldCharges,
      shieldBlocked: () => this.tutorialShieldBlock,
      playerSkillHit: () => this.tutorialPlayerSkillHit,
      incomingWarn: () => this.incomingWarnOn,
      resetCombatFlags: () => {
        this.tutorialDummyHit = false;
        this.tutorialShieldBlock = false;
        this.tutorialPlayerSkillHit = false;
        this.tutorialHazardHit = false;
      },
    });
  }

  private tutorialPitLane() {
    const target = 0.85 * this.runtime.length;
    let best = this.runtime.pitLanes[0];
    let bestGap = Number.POSITIVE_INFINITY;
    for (const lane of this.runtime.pitLanes) {
      const gap = Math.abs(loopDelta(lane.entryTrackT * this.runtime.length, target, this.runtime.length));
      if (gap < bestGap) {
        best = lane;
        bestGap = gap;
      }
    }
    return best;
  }

  private tutorialPitForkS(): number {
    const lane = this.tutorialPitLane();
    if (!lane) return Math.max(8, 0.78 * this.runtime.length);
    const mouth = lane.entryTrackT * this.runtime.length - lane.approachLength;
    return ((mouth - 18) % this.runtime.length + this.runtime.length) % this.runtime.length;
  }

  private tutorialPitPassedS(): number {
    const lane = this.tutorialPitLane();
    if (!lane) return 0.9 * this.runtime.length;
    return (lane.entryTrackT * this.runtime.length + 16) % this.runtime.length;
  }

  private resetTutorialLapRun(): void {
    const body = this.player().body;
    body.lapsCompleted = 0;
    body.lapReady = false;
    body.nextCheckpoint = 0;
    body.hasStartedRace = false;
    body.checkpointsPassed = CHECKPOINT_FRACTIONS.map(() => false);
    body.pitUsedThisLap = false;
    body.pitStopsThisLap = 0;
    this.lastLaps = 0;
    placeKart(body, this.runtime, 12, 0);
    body.speed = 0;
    this.snapCam = true;
  }

  private spawnTutorialDummy(behind = false): void {
    const player = this.player().body;
    const dummy = this.racers.find((racer) => !racer.body.isPlayer && !this.isRemoteBody(racer.body));
    if (!dummy) return;
    this.dummyBehind = behind;
    dummy.body.tutorialDummy = true;
    dummy.body.asleep = false;
    dummy.body.finished = false;
    dummy.body.cloverCount = 1;
    dummy.body.isBrakeGuarding = false;
    dummy.body.isPlayer = false;
    dummy.visual.root.visible = true;
    dummy.blob.visible = true;
    if (dummy.body.characterId !== "hamster") {
      dummy.body.characterId = "hamster";
      this.rebuildVisual(dummy);
    }
    const home = dummyHomePose(this.runtime, player, behind, behind ? 18 : player.characterId === "bull" ? 10 : 16);
    this.dummyHomeS = home.s;
    this.dummyHomeLat = home.lat;
    placeDummyOnTrack(dummy.body, this.runtime, home.s, home.lat);
    this.tutorialDummyHit = false;
    this.skillCd.set(dummy.body.id, 0);
    clearSquashState(dummy.body);
  }

  private fireTutorialDummySkill(): boolean {
    const dummy = this.racers.find((racer) => racer.body.tutorialDummy && !racer.body.asleep);
    if (!dummy) return false;
    this.goTimer = Math.max(this.goTimer, UNIQUE_SKILL_START_DELAY_SEC);
    this.skillCd.set(dummy.body.id, 0);
    return this.tryCastUniqueSkill(dummy.body);
  }

  private resolveTutorialHazards(): void {
    if (!this.tutorialHazards?.live() || this.tutorialHold || this.state !== "RACING") return;
    const body = this.player().body;
    if (!this.tutorialHazards.collide(body.x, body.y, body.z, body.radius)) return;
    this.tutorialHazardHit = true;
    this.startHitSpin(this.player());
    body.speed *= HAZARD_SLOW_FACTOR;
    body.hazardSlowTimer = Math.max(body.hazardSlowTimer, HAZARD_SLOW_SEC);
    this.audio.wallHit();
    this.pushToast("장애물! 2초 뒤 다시 도전!");
  }

  private hideTutorialDummy(): void {
    for (const racer of this.racers) {
      if (!racer.body.tutorialDummy) continue;
      racer.body.tutorialDummy = false;
      racer.body.asleep = true;
      racer.body.x = 8000;
      racer.body.z = 8000;
      racer.visual.root.visible = false;
      racer.blob.visible = false;
    }
    this.tutorialDummyHit = false;
    this.tutorialProps?.updateDummy(null, 0, this.time);
  }

  private holdTutorialDummy(body: KartBody): void {
    if (squashLocked(body) || body.squashRecover > 0) return;
    if (this.tanukiStorms.length > 0 || body.tornadoKnockTimer > 0 || body.stormStunTimer > 0) return;
    const player = this.player().body;
    if (Math.abs(loopDelta(player.s, body.s, this.runtime.length)) > 34) {
      const home = dummyHomePose(this.runtime, player, this.dummyBehind, this.dummyBehind ? 18 : player.characterId === "bull" ? 10 : 16);
      this.dummyHomeS = home.s;
      this.dummyHomeLat = home.lat;
    }
    placeDummyOnTrack(body, this.runtime, this.dummyHomeS, this.dummyHomeLat);
  }

  private stopTutorialLesson(): void {
    this.tutorialHold = false;
    this.tutorialLapOpen = false;
    this.tutorialCloverOpen = false;
    this.tutorialRewardShown = false;
    this.tutorialLesson?.dispose();
    this.tutorialLesson = null;
    this.tutorialCharSelect?.hide();
    this.tutorialOverlay?.hideFinale();
    this.tutorialOverlay?.hideAll();
    this.tutorialCodex?.close();
    this.tutorialProps?.showDrone(false);
    this.tutorialProps?.resetShot();
    this.tutorialHazards?.clear();
    this.hideTutorialDummy();
    this.controls?.reset();
  }

  private observeAutopilot(dt: number): void {
    if (!this.autopilot.enabled) return;
    const body = this.player().body;
    this.autopilot.observe(dt, body, this.runtime, {
      driveActive: this.isAutopilotDriveActive(),
      finished: body.finished || this.state === "FINISH",
    });
  }

  private resize = (): void => {
    const width = this.stage.clientWidth;
    const height = this.stage.clientHeight;
    if (width < 2 || height < 2) return;
    this.camera.aspect = width / height;
    this.portraitDashAt = -1;
    this.camera.updateProjectionMatrix();
    const pixelCap = mobilePixelCap(this.heatSave, this.adaptiveDpr > 0);
    const forcedDpr = this.perfOverlay?.dprOverride() ?? null;
    const ratio = this.heatSave && isMobileGpu()
      ? MOBILE_DPR_FLOOR
      : forcedDpr ?? Math.min(window.devicePixelRatio || 1, DPR_HARD_CAP, pixelCap);
    const ratioChanged = this.renderer.getPixelRatio() !== ratio;
    if (ratioChanged) this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    if (this.composer) {
      if (ratioChanged) this.composer.setPixelRatio(ratio);
      this.composer.setSize(width, height);
    }
    this.camera.far = mobileCameraFar();
    this.camera.updateProjectionMatrix();
  };

  private makeBlob(): THREE.Mesh {
    const mesh = new THREE.Mesh(this.blobGeo, this.blobMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 1;
    this.scene.add(mesh);
    return mesh;
  }

  private safeAirLift(body: KartBody): number {
    if (body.meteorAirborne) return meteorAirborneLift(body);
    if (body.bullAirborne) return bullAirborneLift(body);
    return 0;
  }

  private stormLiftAxis(body: KartBody): { x: number; y: number; z: number } {
    if (body.loopLocked) return finite3(body.loopUpX, body.loopUpY, body.loopUpZ) ? { x: body.loopUpX, y: body.loopUpY, z: body.loopUpZ } : { x: 0, y: 1, z: 0 };
    const frame = frameAt(this.runtime, body.s);
    const fx = frame.tx;
    const fy = frame.ty;
    const fz = frame.tz;
    const fl = Math.hypot(fx, fy, fz) || 1;
    const tx = fx / fl;
    const ty = fy / fl;
    const tz = fz / fl;
    let ux = -tx * ty;
    let uy = 1;
    let uz = -tz * ty;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul;
    uy /= ul;
    uz /= ul;
    if (uy < 0) {
      ux = -ux;
      uy = -uy;
      uz = -uz;
    }
    if (!finite3(ux, uy, uz)) return { x: 0, y: 1, z: 0 };
    return { x: ux, y: uy, z: uz };
  }

  private applyLoopKartPose(racer: Racer, roll: number): void {
    const frame = iceLoopFrameAt(this.runtime, racer.body.s);
    const tx = frame?.tx ?? racer.body.loopTx;
    const ty = frame?.ty ?? racer.body.loopTy;
    const tz = frame?.tz ?? racer.body.loopTz;
    const nx = frame?.nx ?? racer.body.loopUpX;
    const ny = frame?.ny ?? racer.body.loopUpY;
    const nz = frame?.nz ?? racer.body.loopUpZ;
    this.loopForward.set(tx, ty, tz).normalize();
    this.loopUp.set(nx, ny, nz).normalize();
    this.loopRight.crossVectors(this.loopUp, this.loopForward).normalize();
    this.loopUp.crossVectors(this.loopForward, this.loopRight).normalize();
    this.loopBasis.makeBasis(this.loopRight, this.loopUp, this.loopForward);
    this.loopKartQuat.setFromRotationMatrix(this.loopBasis);
    this.loopRollQ.setFromAxisAngle(this.loopForward, roll);
    this.loopKartQuat.multiply(this.loopRollQ);
    const target = this.loopKartQuat;
    if (!finite3(target.x, target.y, target.z) || !Number.isFinite(target.w)) return;
    racer.visual.root.quaternion.slerp(target, 0.42);
  }

  private updateLoopCamera(body: KartBody, pose: { x: number; y: number; z: number; yaw: number; pitch: number }, dt: number): void {
    const frame = iceLoopFrameAt(this.runtime, body.s);
    const tx = frame?.tx ?? body.loopTx;
    const ty = frame?.ty ?? body.loopTy;
    const tz = frame?.tz ?? body.loopTz;
    const nx = frame?.nx ?? body.loopUpX;
    const ny = frame?.ny ?? body.loopUpY;
    const nz = frame?.nz ?? body.loopUpZ;
    this.loopUp.set(nx, ny, nz).normalize();
    if (this.loopCamUp.dot(this.loopUp) < 0.15) this.snapCam = true;
    this.loopCamUp.lerp(this.loopUp, this.snapCam ? 1 : 1 - Math.exp(-12 * dt)).normalize();
    const back = CHASE_CAM_DIST;
    const height = CHASE_CAM_HEIGHT;
    this.loopForward.set(tx, ty, tz).normalize();
    this.desired.set(pose.x, pose.y, pose.z);
    this.desired.addScaledVector(this.loopForward, -back);
    this.desired.addScaledVector(this.loopCamUp, height);
    this.look.set(pose.x, pose.y, pose.z);
    this.look.addScaledVector(this.loopForward, CAM_LOOK_FORWARD);
    this.look.addScaledVector(this.loopCamUp, CAM_LOOK_LIFT);
    this.camera.position.copy(this.desired);
    this.lookTarget.copy(this.look);
    this.cameraY = this.camera.position.y;
    this.lookY = this.lookTarget.y;
    this.snapCam = false;
    this.camera.up.copy(this.loopCamUp);
    this.camera.lookAt(this.lookTarget);
    this.fadeOccluders();
    const ultFov = ultimateActive(body) && body.characterId !== "bear" ? CAMERA.fov + ULTIMATE_VFX.fovAdd : CAMERA.fov;
    this.fov = ultFov;
    this.camera.fov = horizontalFov(this.fov, this.camera.aspect);
    this.camera.updateProjectionMatrix();
    if (this.state === "RACING" && this.camera.aspect < 1) this.framePortraitKart(pose.x, pose.y, pose.z, -this.loopForward.x, -this.loopForward.z);
  }

  private syncBlob(racer: Racer, groundY: number): void {
    const height = Math.max(0, racer.body.y - groundY) + this.safeAirLift(racer.body);
    const fade = Math.max(0.18, 1 - height / 4.2);
    racer.blob.visible = !racer.body.asleep && racer.body.x < 4000 && !racer.body.loopLocked;
    racer.blob.position.set(racer.body.x, groundY + 0.05, racer.body.z);
    racer.blob.scale.setScalar(Math.max(0.42, 1 - height * 0.16));
    const material = racer.blob.material as THREE.MeshBasicMaterial;
    material.opacity = 0.72 * fade;
  }

  private enforceChaseRig(pose: { x: number; y: number; z: number; pitch: number }, body: KartBody, dt: number): void {
    this.camera.position.x = pose.x - this.forward.x * CHASE_CAM_DIST;
    this.camera.position.z = pose.z - this.forward.z * CHASE_CAM_DIST;
    const wantY = this.chaseCamHeight(pose.y, this.cameraPitch) + this.safeAirLift(body) * 0.55;
    const follow = this.snapCam ? 1 : 1 - Math.exp(-CAM_Y_FOLLOW_K * dt);
    this.camera.position.y += (wantY - this.camera.position.y) * follow;
    this.clampChaseCameraY(body, dt);
  }

  private guardLookTarget(pose: { x: number; y: number; z: number }): void {
    const gap = Math.hypot(this.camera.position.x - this.lookTarget.x, this.camera.position.z - this.lookTarget.z);
    if (gap >= 0.5) return;
    this.lookTarget.set(pose.x, pose.y + CAM_LOOK_LIFT, pose.z);
    this.lookTarget.addScaledVector(this.forward, CAM_LOOK_FORWARD);
  }

  private clampRearCamera(body: KartBody): void {
    if (body.pitExpressing && body.pitExpressKind && body.activePitId) {
      const lane = this.runtime.pitLanes.find((item) => item.id === body.activePitId);
      if (lane) {
        const length = body.pitExpressKind === "entry" ? lane.entryLength : lane.exitLength;
        const ahead = Math.min(length, body.pitProgress * length + 5.4);
        const sample = body.pitExpressKind === "entry" ? lane.sampleEntry(ahead) : lane.sampleExit(ahead);
        this.desired.set(sample.x, sample.y + 3.4, sample.z);
        if (Math.hypot(this.desired.x - body.x, this.desired.z - body.z) < 3.2) {
          this.desired.set(body.x + this.forward.x * 3.6, body.y + 3.4, body.z + this.forward.z * 3.6);
        }
        return;
      }
    }
    if (body.pitExpressing || body.inPitLane || (!body.flying && pitSurfaceY(this.runtime, body.x, body.z, body.s, body.y) !== null)) {
      this.desired.y = Math.max(this.desired.y, body.y + 2.2);
      return;
    }
    const groundY = body.flying ? frameAt(this.runtime, body.s).y : body.y;
    const proj = projectNear(this.runtime, this.desired.x, this.desired.z, body.s, groundY);
    const bound = boundaryAt(this.runtime, proj.s);
    const half = Math.abs(bound.leftOffset);
    let lat = proj.lateral;
    if (bound.hasLeftWall) lat = Math.min(lat, half - 0.7);
    if (bound.hasRightWall) lat = Math.max(lat, -(half - 0.7));
    this.desired.x = proj.frame.x + proj.frame.nx * lat;
    this.desired.z = proj.frame.z + proj.frame.nz * lat;
    const floor = proj.frame.y + 1.8;
    const ceiling = inTunnel(this.runtime, proj.s) ? proj.frame.y + TUNNEL_CLEARANCE - 0.9 : proj.frame.y + 8.5;
    this.desired.y = Math.min(ceiling, Math.max(floor, this.desired.y));
    const dx = this.desired.x - body.x;
    const dz = this.desired.z - body.z;
    if (Math.hypot(dx, dz) < 3.4) {
      this.desired.x = body.x + this.forward.x * 3.4;
      this.desired.z = body.z + this.forward.z * 3.4;
      this.desired.y = Math.max(this.desired.y, body.y + 2.2);
    }
  }

  private rankRows(): { place: number; name: string; accent: string; me: boolean }[] {
    this.rankField.length = 0;
    for (const racer of this.racers) {
      if (!racer.body.asleep && !racer.body.tutorialDummy && racer.body.x < 4000) this.rankField.push(racer);
    }
    this.rankField.sort((a, b) => {
      if (a.body.finished !== b.body.finished) return a.body.finished ? -1 : 1;
      if (a.body.finished && b.body.finished) return a.body.finishTime - b.body.finishTime;
      return b.body.travel - a.body.travel;
    });
    const dup = this.characterDuplicateMap(this.rankField);
    for (let index = 0; index < this.rankField.length; index += 1) {
      const racer = this.rankField[index];
      const ai = !racer.body.isPlayer && (!this.roomCode || racer.body.id.startsWith("ai-") || racer.body.id.startsWith("kart-") || this.departedIds.has(racer.body.id));
      const slot = this.rankView[index] ?? (this.rankView[index] = { place: 0, name: "", accent: "", me: false });
      slot.place = index + 1;
      slot.name = this.roomCode ? this.mpRaceLabel(racer.body) : racerLabel(racer.body.characterId, racer.body.slotIndex, ai, dup.get(racer.body.characterId) === true);
      slot.accent = slotPointColor(racer.body.slotIndex);
      slot.me = racer.body.isPlayer;
    }
    this.rankView.length = this.rankField.length;
    return this.rankView;
  }

  private playerBoosting(body: KartBody): boolean {
    return (
      body.mode === "DRIFT_BOOST" ||
      body.itemBoostTimer > 0 ||
      body.pitBoostElapsed > 0 ||
      body.pitMergeBoostElapsed > 0 ||
      body.stairBoostTimer > 0 ||
      body.startBoostElapsed > 0 ||
      body.landBoostTimer > 0 ||
      isPitExpress(this.state)
    );
  }

  private recordGhostSample(): void {
    if (this.state !== "RACING" && !isPitExpress(this.state)) return;
    if (this.countdown > 0) return;
    const body = this.player().body;
    this.ghostRecorder.capture(this.raceTime, body.x, body.y, body.z, body.yaw, this.playerBoosting(body));
  }

  private beginGhostRun(): void {
    this.ghostRecorder.reset();
    if (this.trackId === "tutorial") {
      this.ghostRecord = null;
      this.ghostOn = false;
      this.syncGhostToggle();
      this.syncGhostKart();
      return;
    }
    this.ghostRecord = loadGhost(this.trackId);
    this.ghostDelta = "";
    this.ghostDeltaTone = "";
    this.ghostDeltaUntil = 0;
    this.lastGhostSector = 0;
    this.ghostOn = this.roomCode ? false : this.ghostPref;
    this.syncGhostToggle();
    this.syncGhostKart();
  }

  private hideGhostKart(): void {
    this.ghostKart?.setVisible(false);
  }

  private syncGhostKart(): void {
    if (!this.ghostKart) return;
    const racing = this.state === "RACING" || isPitExpress(this.state) || this.state === "FINISH";
    if (!this.ghostOn || !this.ghostRecord || !racing || this.countdown > 0) {
      this.ghostKart.setVisible(false);
      return;
    }
    const pose = sampleGhost(this.ghostRecord.samples, Math.round(this.raceTime * 1000));
    if (!pose) {
      this.ghostKart.setVisible(false);
      return;
    }
    this.ghostKart.setVisible(true);
    this.ghostKart.update(pose, this.time);
  }

  private noteGhostSector(body: KartBody): void {
    if (!this.ghostOn || !this.ghostRecord || this.countdown > 0 || this.state !== "RACING") return;
    const t = body.s / Math.max(1, this.runtime.length);
    const sector = body.lapsCompleted * GHOST_SECTORS_PER_LAP + Math.min(GHOST_SECTORS_PER_LAP - 1, Math.floor(t * GHOST_SECTORS_PER_LAP));
    if (sector <= this.lastGhostSector) return;
    this.lastGhostSector = sector;
    const ghostMs = ghostTimeNear(this.ghostRecord.samples, body.x, body.z);
    if (ghostMs === null) return;
    const delta = this.raceTime - ghostMs / 1000;
    const sign = delta <= 0 ? "-" : "+";
    this.ghostDelta = `${sign}${Math.abs(delta).toFixed(2)}s`;
    this.ghostDeltaTone = delta <= 0 ? "ahead" : "behind";
    this.ghostDeltaUntil = this.time + GHOST_DELTA_SEC;
  }

  private saveGhostIfBest(finishTime: number): void {
    if (this.trackId === "tutorial") return;
    this.recordGhostSample();
    const bestTimeMs = Math.round(finishTime * 1000);
    const prev = this.ghostRecord?.bestTimeMs ?? loadGhost(this.trackId)?.bestTimeMs ?? 0;
    if (prev > 0 && bestTimeMs >= prev) return;
    saveGhost(this.trackId, bestTimeMs, this.ghostRecorder.samples);
  }

  private chooseAiDifficulty(id: string): void {
    if (this.roomCode && !this.roomHost) return;
    setAiDifficulty(id, true);
    this.lobby.setAiDifficulty(getAiDifficulty(), false);
  }

  private toggleGhost(): void {
    this.ghostOn = !this.ghostOn;
    if (!this.roomCode) {
      this.ghostPref = this.ghostOn;
      saveGhostPref(this.ghostPref);
    }
    this.syncGhostToggle();
    this.syncGhostKart();
  }

  private syncGhostToggle(): void {
    this.lobby.setGhost(this.roomCode ? this.ghostOn : this.ghostPref);
  }

  private mapPinsWithGhost(pitBlocked: boolean): MapPin[] {
    const pins = mapPins(this.runtime, this.racers, pitBlocked);
    if (this.ghostOn && this.ghostKart?.object.visible) {
      pins.push({
        x: this.ghostKart.object.position.x,
        z: this.ghostKart.object.position.z,
        yaw: this.ghostKart.object.rotation.y,
        kind: "ghost",
        label: "BEST",
      });
    }
    return pins;
  }

  private clearPitBuffFx(): void {
    for (const fx of this.pitBuffFx.values()) {
      fx.root.removeFromParent();
      fx.root.visible = false;
    }
  }

  private ensurePitBuffFx(racer: { body: KartBody; visual: KartVisual }): PitBuffFx {
    let fx = this.pitBuffFx.get(racer.body.id);
    if (!fx) {
      fx = createPitBuffFx();
      this.pitBuffFx.set(racer.body.id, fx);
    }
    if (fx.root.parent !== racer.visual.tilt) racer.visual.tilt.add(fx.root);
    return fx;
  }

  private updatePitBuffFx(dt: number): void {
    for (const racer of this.racers) {
      const active = pitExitBuffActive(racer.body) && !racer.body.asleep && racer.visual.root.visible;
      const fx = active || this.pitBuffFx.has(racer.body.id) ? this.ensurePitBuffFx(racer) : null;
      if (!fx) continue;
      fx.root.visible = active;
      if (!active) continue;
      const remain = racer.body.pitExitBuffTimer;
      const elapsed = Math.max(0, PIT_EXIT_BUFF_DURATION - remain);
      const blink = remain <= 0.6 ? (Math.sin(this.time * 28) > 0 ? 1 : 0.15) : 1;
      const fade = remain <= 0.6 ? remain / 0.6 : 1;
      const pulse = 1 + Math.sin(this.time * 6) * 0.04;
      fx.shield.scale.set(pulse, 0.92 * pulse, 1.15 * pulse);
      (fx.shield.material as THREE.MeshBasicMaterial).opacity = 0.13 * blink * fade;
      fx.ringA.rotation.y += dt * 1.8;
      fx.ringB.rotation.x += dt * 2.1;
      (fx.ringA.material as THREE.MeshBasicMaterial).opacity = 0.65 * blink * fade;
      (fx.ringB.material as THREE.MeshBasicMaterial).opacity = 0.58 * blink * fade;
      fx.sparks.visible = true;
      const sparkAttr = fx.sparks.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let s = 0; s < sparkAttr.count; s += 1) {
        const ang = this.time * 3.8 + s * ((Math.PI * 2) / sparkAttr.count);
        const rad = 1.05 + (s % 3) * 0.16;
        sparkAttr.setXYZ(s, Math.cos(ang) * rad, 0.45 + Math.sin(this.time * 6 + s) * 0.45, Math.sin(ang) * rad);
      }
      sparkAttr.needsUpdate = true;
      _doveLeft.copy(racer.visual.leftShoulderOffset);
      _doveRight.copy(racer.visual.rightShoulderOffset);
      _doveLeft.x -= 0.18;
      _doveRight.x += 0.18;
      _doveLeft.y += 0.24;
      _doveRight.y += 0.24;
      this.poseDove(fx.doveL, fx.wingL, fx.arcsL, fx.auraL, _doveLeft, elapsed, remain, -1, fx.trail, blink * fade);
      this.poseDove(fx.doveR, fx.wingR, fx.arcsR, fx.auraR, _doveRight, elapsed, remain, 1, fx.trail, blink * fade);
    }
  }

  private poseDove(
    dove: THREE.Group,
    wings: THREE.Mesh[],
    arcs: THREE.Line[],
    aura: THREE.Mesh,
    shoulder: THREE.Vector3,
    elapsed: number,
    remain: number,
    side: number,
    trail: THREE.Points,
    alpha: number,
  ): void {
    const flap = (speed: number, amp: number): void => {
      wings.forEach((wing, index) => {
        const pivot = wing.userData.pivot as THREE.Group;
        pivot.rotation.z = (index === 0 ? -1 : 1) * Math.sin(this.time * speed) * amp;
      });
    };
    // Dynamic Zero-GC purple lightning crackling across each golden dove's wingspan & crest (Image 4)
    const auraPulse = 0.22 + 0.1 * Math.sin(this.time * 16 + side);
    (aura.material as THREE.MeshBasicMaterial).opacity = auraPulse * alpha;
    const seedBase = Math.floor(this.time * 24) * 0.73 + side * 3.1;
    arcs.forEach((arc, arcIdx) => {
      const attr = arc.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < DOVE_ARC_POINTS; i += 1) {
        const u = i / (DOVE_ARC_POINTS - 1);
        const spanX = (u - 0.5) * 0.76;
        const archY = Math.sin(u * Math.PI) * (0.14 + arcIdx * 0.05);
        const jagX = i === 0 || i === DOVE_ARC_POINTS - 1 ? 0 : Math.sin(seedBase * 9.3 + arcIdx * 4.1 + i * 2.8) * 0.065;
        const jagY = i === 0 || i === DOVE_ARC_POINTS - 1 ? 0 : Math.cos(seedBase * 11.7 + arcIdx * 2.9 + i * 3.5) * 0.075;
        const jagZ = Math.sin(seedBase * 7.9 + arcIdx * 5.3 + i * 2.3) * 0.08 + (arcIdx - 1) * 0.06;
        attr.setXYZ(i, spanX + jagX, 0.04 + archY + jagY, jagZ);
      }
      attr.needsUpdate = true;
      (arc.material as THREE.LineBasicMaterial).opacity = (0.78 + 0.22 * Math.sin(this.time * 32 + arcIdx * 2)) * alpha;
    });

    if (elapsed < 0.45) {
      const u = elapsed / 0.45;
      const ease = u * u * (3 - 2 * u);
      _doveStart.set(side * 2.4, 2.3, -2.2);
      _doveMid.set(side * 1.3, 1.9, -0.6);
      _doveLerpA.copy(_doveStart).lerp(_doveMid, ease);
      _doveLerpB.copy(_doveMid).lerp(shoulder, ease);
      dove.position.copy(_doveLerpA.lerp(_doveLerpB, ease));
      dove.scale.setScalar(1.48);
      dove.visible = true;
      flap(22, 0.9);
      const attr = trail.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < 3; i += 1) {
        attr.setXYZ(i + (side > 0 ? 3 : 0), dove.position.x, dove.position.y - i * 0.05, dove.position.z - i * 0.08);
      }
      attr.needsUpdate = true;
      trail.visible = true;
      return;
    }
    trail.visible = false;
    if (remain > 0.4) {
      dove.position.copy(shoulder);
      dove.position.y += Math.sin(this.time * 5 + side) * 0.045;
      dove.rotation.y = side * 0.16;
      dove.scale.setScalar(1.48);
      dove.visible = true;
      flap(8.5, 0.52);
      return;
    }
    const u = Math.min(1, (0.4 - remain) / 0.4);
    dove.position.set(shoulder.x + side * u * 1.8, shoulder.y + u * 1.6, shoulder.z - u * 0.4);
    dove.scale.setScalar(1.48 * (1 - u * 0.7));
    dove.visible = u < 0.98;
    flap(20, 0.85);
  }

}

function tireLift(time: number): number {
  if (time < 0.45) return 0;
  if (time < 0.85) return ((time - 0.45) / 0.4) * 0.36;
  if (time < 2.3) return 0.36;
  if (time < 2.7) {
    const drop = (time - 2.3) / 0.4;
    const bounce = Math.sin(drop * Math.PI) * 0.08;
    return 0.36 * (1 - drop) + bounce;
  }
  return 0;
}

function roadSurface(id: TrackId, t: number, runtime?: TrackRuntime): KartFeel["surface"] {
  if (id === "ice") return "wet";
  const surface = surfaceAt(runtime?.zones ?? [], t);
  if (surface === "dirt" || surface === "stone") return "sand";
  return "asphalt";
}

function mapPins(runtime: TrackRuntime, racers: Racer[], pitUsed: boolean): MapPin[] {
  const pins: MapPin[] = [];
  for (const racer of racers) {
    if (racer.body.asleep || racer.body.x > 4000) continue;
    pins.push({
      x: racer.body.x,
      z: racer.body.z,
      yaw: racer.body.yaw,
      kind: racer.body.isPlayer ? "me" : "ghost",
      color: slotPointColor(racer.body.slotIndex),
    });
  }
  if (runtime.pitLanes.length > 0) {
    for (const lane of runtime.pitLanes) {
      const frame = runtime.samples[Math.min(runtime.samples.length - 1, Math.max(0, Math.round(lane.entryTrackT * (runtime.samples.length - 1))))];
      pins.push({
        x: frame.x,
        z: frame.z,
        kind: pitUsed ? "pit-used" : "pit",
        label: `P${lane.id}`,
      });
    }
    return pins;
  }
  for (const pit of runtime.pits) {
    const index = Math.min(runtime.samples.length - 1, Math.max(0, Math.floor(pit.centerT * (runtime.samples.length - 1))));
    const frame = runtime.samples[index];
    pins.push({
      x: frame.x + frame.nx * pit.lateral,
      z: frame.z + frame.nz * pit.lateral,
      kind: pitUsed ? "pit-used" : "pit",
      label: `P${pit.id}`,
    });
  }
  return pins;
}

function horizontalFov(vertical: number, aspect: number): number {
  if (aspect >= 1) return vertical;
  const verticalRad = THREE.MathUtils.degToRad(vertical);
  const horizontal = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(verticalRad / 2) * aspect));
  const minHorizontal = vertical >= CAMERA.boostFov - 1 ? 84 : 68;
  if (horizontal >= minHorizontal) return vertical;
  const lifted = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(minHorizontal) / 2) / Math.max(aspect, 0.45)));
  return Math.min(lifted, vertical + 16);
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const rest = (seconds - mins * 60).toFixed(2).padStart(5, "0");
  return `${mins}:${rest}`;
}

function formatClock(seconds: number): string {
  const mins = Math.floor(Math.max(0, seconds) / 60);
  const rest = Math.max(0, seconds) - mins * 60;
  return `${String(mins).padStart(2, "0")}:${rest.toFixed(1).padStart(4, "0")}`;
}

export function startGame(root: HTMLElement): { dispose: () => void } {
  const game = new Game(root);
  game.start();
  return game;
}
