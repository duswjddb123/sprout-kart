import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {
  CHASE_CAM_DIST,
  CHASE_CAM_HEIGHT,
  CAM_COLLISION_MAX_YAW_RATE_DEG,
  CAM_COLLISION_YAW_LOCK_SEC,
  CAM_FOLLOW_K,
  CAM_LOOK_K,
  CAM_NORMAL_YAW_RATE_DEG,
  SPEED_LINES_IMPACT_SEC,
  REAR_CAM_DIST,
  REAR_CAM_HEIGHT,
  REAR_LOOK_AHEAD,
  ANIMAL_ITEM_CAST_DURATION_SEC,
  CAMERA,
  CAM_BASE_FOV,
  CHARACTERS,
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
  SOFTLOCK_LEAVE_SEC,
  DRIVE_SPEED,
  PIT_TUNNEL_SIDE,
  WOLF_STUN_SEC,
  ITEMS,
  JUMP,
  PICKUP,
  PIT,
  RACE,
  TIMESTEP,
  getCharacter,
  getTrack,
  isPitExpress,
  isPitLocked,
  USE_BLACKHOLE_PIT_TUNNEL,
  CAM_LOOK_FORWARD,
  CAM_LOOK_LIFT,
  CAM_MIN_BACK_DIST,
  CAM_MIN_HEIGHT,
  CAM_MAX_HEIGHT,
  CAM_MIN_BACK,
  CAM_MAX_BACK,
  ROAD_SURFACE_LIFT,
  START_BOOST_MULT,
  START_STUN_SEC,
  SHOW_START_PEDAL_GUIDE,
  TUNNEL_CLEARANCE,
  OCCLUDER_FADE_OPACITY,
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
  applyPortrait,
  createCharacterKart,
  disposeKartVisual,
  loadCharacterImage,
  updateKartVisual,
  type KartFeel,
  type KartVisual,
} from "./characters";
import { ANIMAL_ITEMS, createAnimalCastView, type AnimalCastView, type AnimalItemId } from "./animalItems";
import { createImpacts, createSkids, createSpeedLines, type ImpactField, type SkidField, type SpeedLines } from "./fx";
import { createPitAnimalShow, type PitAnimalShow } from "./pitCrewAnimals";
import { createPitSwapShow, type PitSwapShow } from "./pitSwapShow";
import { clamp, damp, lerpAngle, wrapAngle } from "./math";
import { connectRaceNet, type NetPose, type RaceNet } from "./net";
import { buildPickups, type PickupField } from "./pickups";
import { buildPitCrews, disposePitCrews, updatePitCrews, type CrewService, type PitCrew } from "./pit";
import {
  beginPitExpress,
  detectPitGate,
  kartCrossedGate,
  pitUsedThisLap,
  returnKartToMain,
  snapToBay,
  stepPitExpress,
} from "./pitExpress";
import { pitSurfaceY, setPitPortalSpent } from "./pitHub";
import { createPitBlackholeScene, type PitBlackholeScene } from "./pitBlackholeScene";
import {
  aiDriveInput,
  applyFreeze,
  applySlow,
  clearStepFlags,
  createKartBody,
  grantBoost,
  judgeStartPedal,
  placeKart,
  tickUnstuck,
  replaceTires,
  scaleTire,
  shiftTire,
  resetRaceState,
  resolveKartCollisions,
  resolveKartWalls,
  shoveKart,
  speedFactors,
  stepKart,
  switchCharacter,
  syncBodyStats,
  tireView,
  type KartBody,
} from "./physics";
import { buildTrackView, type TrackView } from "./tracks/trackBuilder";
import { boundaryAt, createTrackRuntime, frameAt, inTunnel, pitApproach, projectNear, type PitId, type TrackRuntime } from "./tracks/trackData";
import { auditDeadEndsAndLap } from "./deadEndAudit";
import { createAutopilot, snapshotKart, type AutopilotController } from "./autopilot";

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
}

const AI_SLOTS = [
  { travel: 6, lat: 2.4 },
  { travel: 2.2, lat: -2.2 },
  { travel: 10, lat: 0.2 },
];

class Game {
  private readonly stage: HTMLDivElement;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly rim: THREE.DirectionalLight;
  private quality: "high" | "lite";
  private fov: number = CAMERA.fov;
  private readonly clock = new THREE.Clock();
  private readonly sun: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly ambient: THREE.AmbientLight;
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
  private runtime: TrackRuntime;
  private view: TrackView | null = null;
  private state: GameState = "MENU";
  private playerId: CharacterId = "bear";
  private trackId: TrackId = "village";
  private net: RaceNet | null = null;
  private roomCode: string | null = null;
  private roomHost = false;
  private poseAcc = 0;
  private poseBadgeSeq = 0;
  private poseBadge: { percent: number; kind: "fast" | "slow"; seq: number } | null = null;
  private readonly remoteBadgeSeq = new Map<string, number>();
  private readonly netTargets = new Map<string, NetPose>();
  private acc = 0;
  private time = 0;
  private raceTime = 0;
  private countdown = 0;
  private goTimer = 0;
  private startPedalHoldSec = 0;
  private startJudged = false;
  private overhead: OverheadLayer | null = null;
  private snapCam = true;
  private paused = false;
  private pitStops = 0;
  private startCharacter: CharacterId = "bear";
  private lapTimes: number[] = [];
  private lastLapMark = 0;
  private lastLaps = 0;
  private toast = "";
  private toastUntil = 0;
  private sawSteer = false;
  private pitHint = false;
  private service: { kind: "tire" | "character"; time: number; duration: number; done: boolean; pendingId: CharacterId | null; fromId: CharacterId | null; swapped: boolean } | null = null;
  private launchDelay = 0;
  private crews: PitCrew[] = [];
  private crewService: CrewService | null = null;
  private activePit: PitId = 1;
  private usedCharacterIds = new Set<CharacterId>();
  private tireSwapUsed: Record<CharacterId, boolean> = { bear: false, hamster: false, bull: false, tanuki: false };
  private softLockLeft = 0;
  private hitStopLeft = 0;
  private highFiveShown = false;
  private animalCast: { id: AnimalItemId; time: number; applied: boolean; targetId: string | null } | null = null;
  private queuedAnimal: AnimalItemId | null = null;
  private castLabel = "";
  private animalView: AnimalCastView;
  private pitAnimals: PitAnimalShow;
  private pitSwap: PitSwapShow;
  private pickups: PickupField | null = null;
  private clovers = 0;
  private blackhole: PitBlackholeScene | null = null;
  private blackholeHome: THREE.Object3D | null = null;
  private flightShadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 18),
    new THREE.MeshBasicMaterial({ color: 0x1a120c, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  private skidTimer = 0;
  private skids: SkidField;
  private impacts: ImpactField;
  private speedLines: SpeedLines;
  private cameraYaw = 0;
  private cameraLock = 0;
  private cameraRecover = false;
  private impactContact = false;
  private pendingOffers = 0;
  private offerOpen = false;
  private readonly autopilot: AutopilotController;

  constructor(root: HTMLElement) {
    root.replaceChildren();
    this.stage = document.createElement("div");
    this.stage.className = "stage";
    this.stage.addEventListener("scroll", () => {
      this.stage.scrollTop = 0;
      this.stage.scrollLeft = 0;
    });
    root.append(this.stage);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.stage.append(this.renderer.domElement);
    this.speedLines = createSpeedLines(this.stage);
    this.skids = createSkids(this.scene);
    this.impacts = createImpacts(this.scene);
    this.animalView = createAnimalCastView();
    this.pitAnimals = createPitAnimalShow();
    this.pitSwap = createPitSwapShow();
    this.flightShadow.rotation.x = -Math.PI / 2;
    this.flightShadow.visible = false;
    this.scene.add(this.flightShadow);
    this.scene.add(this.animalView.object, this.pitAnimals.object, this.pitSwap.object);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, 16 / 9, 0.1, 2800);
    this.scene.background = new THREE.Color(0xffc48a);
    this.scene.fog = new THREE.FogExp2(0xffc48a, 0.0012);

    this.hemi = new THREE.HemisphereLight(0x9fd8ff, 0xf2c48a, 0.95);
    this.ambient = new THREE.AmbientLight(0xfff0dc, 0.2);
    this.sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.00025;
    this.sun.shadow.normalBias = 0.04;
    const shadow = 22;
    this.sun.shadow.camera.left = -shadow;
    this.sun.shadow.camera.right = shadow;
    this.sun.shadow.camera.top = shadow;
    this.sun.shadow.camera.bottom = -shadow;
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 80;
    this.rim = new THREE.DirectionalLight(0xc5e4ff, 0.5);
    this.scene.add(this.hemi, this.ambient, this.sun, this.sun.target, this.rim, this.rim.target);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // HDR buffer (before ACES). ~2.2 linear is the bright end of sunlit surfaces,
    // so only the sun disk, lamps, headlights, and clover glow pass the cutoff.
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.28, 0.4, 2.2);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.quality = prefersLite() ? "lite" : "high";

    this.audio = createAudio();
    for (const character of CHARACTERS) {
      const body = createKartBody(character.id, character.id, character.id === this.playerId);
      const visual = createCharacterKart(character.id);
      this.scene.add(visual.root);
      this.paint(visual);
      this.racers.push({ body, visual });
    }

    this.runtime = createTrackRuntime(getTrack(this.trackId));
    this.rebuildTrack();
    this.autopilot = import.meta.env.DEV
      ? createAutopilot(() => {
          const body = this.racers.find((racer) => racer.body.isPlayer)?.body;
          if (!body) return null;
          return snapshotKart(body, this.runtime);
        })
      : createIdleAutopilot();

    this.lobby = createLobby({
      onCharacter: (id) => this.setCharacter(id),
      onTrack: (id) => this.setTrack(id),
      onStart: () => this.startRace(),
      onCreateRoom: () => this.net?.createRoom(),
      onJoinRoom: (code) => this.net?.joinRoom(code),
    });
    this.net = connectRaceNet({
      onStatus: (text) => this.lobby.setOnline(text),
      onRoom: (code, host) => this.joinRoom(code, host),
      onTrack: (id) => this.setTrack(id, false),
      onStart: (id) => {
        if (this.trackId !== id && this.state === "MENU") this.setTrack(id, false);
        this.startRace(true);
      },
      onPose: (pose) => this.applyPose(pose),
      onBye: (id) => this.removeRemote(id),
    });
    const pendingRoom = new URLSearchParams(location.search).get("room");
    if (pendingRoom) this.net.joinRoom(pendingRoom);
    this.hud = createHud({
      onPause: () => this.togglePause(),
      onRestart: () => this.restartRace(),
    });
    this.controls = createControls(this.stage);
    this.overhead = createOverheadLayer(this.stage);
    this.pitUi = createPitUi({
      onTire: () => this.beginTireService(),
      onBrowse: () => {
        if (!this.pitChoiceState().swapEnabled) {
          this.pushToast("남은 교체 횟수 없음");
          return;
        }
        this.pitUi.showRoster(this.player().body.characterId, this.usedCharacterIds);
      },
      onCharacter: (id) => this.beginCharacterService(id),
      onLeave: () => this.leavePit(),
    });
    this.results = createResults({
      onAgain: () => this.startRace(),
      onLobby: () => this.toLobby(),
    });
    this.itemPick = createItemPick((id) => this.chooseItem(id));
    const qualityButton = document.createElement("button");
    qualityButton.type = "button";
    qualityButton.className = "quality-btn";
    qualityButton.dataset.testid = "quality";
    qualityButton.addEventListener("click", () => this.setQuality(this.quality === "high" ? "lite" : "high"));
    this.stage.append(this.lobby.root, this.hud.root, this.pitUi.root, this.results.root, this.itemPick.root, qualityButton);
    this.lobby.qualitySlot.append(qualityButton);
    this.syncQualityLabel();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.stage);
    this.resize();
    this.updateCamera(1 / 60);
  }

  start(): void {
    this.resize();
    this.clock.getDelta();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.autopilot.dispose();
    this.controls.dispose();
    this.audio.dispose();
    this.net?.close();
    this.view?.dispose();
    this.pickups?.dispose();
    this.skids.dispose();
    this.impacts.dispose();
    this.speedLines.dispose();
    this.animalView.dispose();
    this.pitAnimals.dispose();
    this.pitSwap.dispose();
    disposePitCrews(this.crews);
    for (const racer of this.racers) disposeKartVisual(racer.visual);
    this.composer.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.stage.remove();
  }

  private frame(): void {
    const dt = Math.min(this.clock.getDelta(), TIMESTEP.maxDt);
    if (!this.paused) {
      this.acc += dt;
      let guard = 0;
      while (this.acc >= TIMESTEP.fixed && guard < 5) {
        this.fixedUpdate(TIMESTEP.fixed);
        this.acc -= TIMESTEP.fixed;
        guard += 1;
      }
    }
    this.syncVisuals(dt);
    this.sendPose(dt);
    this.updateCamera(dt);
    this.updateHud();
    this.bloom.strength = isPitLocked(this.state) ? 0 : 0.28;
    const warp = USE_BLACKHOLE_PIT_TUNNEL && isPitExpress(this.state) && this.blackhole;
    if (warp && this.blackhole) this.renderer.render(this.blackhole.scene, this.blackhole.camera);
    else if (this.quality === "high") this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    if (import.meta.env.DEV) {
      const body = this.racers.find((racer) => racer.body.isPlayer)?.body;
      if (body) {
        const projected = new THREE.Vector3(body.x, body.y + 0.6, body.z).project(this.camera);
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
          rear: this.controls.rearCamHeld(),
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

  private fixedUpdate(dt: number): void {
    if (this.state === "MENU" || this.state === "FINISH") return;
    if (isPitLocked(this.state)) this.tickService(dt);
    if (this.state === "RACING" && this.countdown > 0) {
      if (this.controls.accelHeld()) this.startPedalHoldSec += dt;
      this.countdown = Math.max(0, this.countdown - dt);
      if (this.countdown <= 0 && !this.startJudged) this.applyStartPedal();
      return;
    }
    if (this.state === "RACING") this.goTimer += dt;
    if (!isPitLocked(this.state)) this.raceTime += dt;
    const pitting = isPitLocked(this.state);
    const expressing = isPitExpress(this.state);
    const penaltyLocked = this.countdown > 0 || pitting || expressing;
    for (const racer of this.racers) {
      racer.body.collisionPenaltyLocked = penaltyLocked || (racer.body.isPlayer && expressing);
      clearStepFlags(racer.body);
      if (racer.body.asleep || racer.body.id.startsWith("p")) continue;
      if (racer.body.isPlayer && (pitting || expressing)) continue;
      const input = racer.body.isPlayer
        ? this.playerDriveInput()
        : aiDriveInput(racer.body, this.runtime, this.racers.map((item) => item.body));
      stepKart(racer.body, input, this.runtime, dt);
      const canUnstuck = this.state === "RACING" && this.countdown <= 0 && !pitting && !expressing && racer.body.startStunTimer <= 0;
      if (racer.body.isPlayer) this.autopilot.noteUnstuckImminent(racer.body, this.runtime, canUnstuck, dt);
      if (tickUnstuck(racer.body, this.runtime, dt, canUnstuck)) {
        if (racer.body.isPlayer) {
          this.autopilot.noteUnstuck(racer.body, this.runtime);
          this.cameraYaw = racer.body.yaw;
          this.pushToast("코스 자동 복귀!");
        }
      }
      if (!racer.body.isPlayer) continue;
      if (racer.body.driftStarted) this.audio.drift();
      if (racer.body.boostStarted) this.audio.boost();
      if (racer.body.wallHit || racer.body.kartHit) {
        this.audio.hit();
      }
    }
    if (expressing) this.tickPitExpress(dt);
    else if (this.state === "RACING") this.tryPitEntry();
    const pack = this.racers.map((racer) => racer.body);
    const locked = (body: KartBody) => ((pitting || expressing) && body.isPlayer) || body.asleep || body.id.startsWith("p");
    for (let pass = 0; pass < 3; pass += 1) {
      resolveKartCollisions(pack, locked);
      resolveKartWalls(pack, this.runtime, locked);
    }
    const playerBody = this.player().body;
    const impacting = playerBody.wallHit || playerBody.kartHit;
    if (impacting && !this.impactContact) this.noteImpact(playerBody);
    this.impactContact = impacting;
    const player = this.player();
    const engineMax = Math.max(1, DRIVE_SPEED * getCharacter(player.body.characterId).speed * this.runtime.def.speedMul);
    this.audio.engine(player.body.speed / engineMax, player.body.mode === "DRIFTING", player.body.mode === "DRIFT_BOOST");
    this.gatherGifts();
    this.tickAnimal(dt);
    this.checkRaceEvents();
    this.observeAutopilot(dt);
  }

  private checkRaceEvents(): void {
    const finishAt = this.runtime.def.laps;
    for (const racer of this.racers) {
      if (!racer.body.finished && racer.body.lapsCompleted >= finishAt) {
        racer.body.finished = true;
        racer.body.finishTime = this.raceTime;
      }
    }
    const player = this.player();
    if (player.body.lapsCompleted > this.lastLaps) {
      this.lapTimes.push(this.raceTime - this.lastLapMark);
      this.lastLapMark = this.raceTime;
      this.lastLaps = player.body.lapsCompleted;
    }
    if (player.body.kartHit) this.pushToast("BUMP -10%");
    if (player.body.driftStarted) this.pushToast("DRIFT -20%");
    if (player.body.boostStarted) {
      const bonus = Math.round((getCharacter(player.body.characterId).boostMax - 1) * 100);
      this.pushToast(`BOOST +${bonus}%`);
    }
    const penalized = speedFactors(player.body).steer < 0.96;
    if (penalized && !this.sawSteer) this.pushToast("STEER -10%");
    this.sawSteer = penalized;
    if (player.body.pitBoostAnnounce) {
      player.body.pitBoostAnnounce = false;
      this.pushToast("PIT BOOST +40%!");
      player.body.speedNotes.push({ kind: "fast", percent: 40 });
    }
    if (player.body.pitFlybyAnnounce) {
      player.body.pitFlybyAnnounce = false;
      this.pushToast("이번 랩 피트 완료 — 통과!");
    }
    if (player.body.tireDecayStarted) {
      const loss = getCharacter(player.body.characterId).tireDecay * 100;
      const label = Number.isInteger(loss) ? `${loss}` : loss.toFixed(1);
      this.pushToast(`속도 -${label}% (타이어 마모!)`);
    }
    const ahead = this.state === "RACING" && this.countdown <= 0 && pitApproach(this.runtime, player.body.s);
    if (ahead && !this.pitHint) this.pushToast(PIT_TUNNEL_SIDE === "left" ? "앞에 피트 있음 ←" : "앞에 피트 있음 →");
    this.pitHint = ahead;
    if (this.state === "RACING" && player.body.finished) {
      this.enterFinish();
      return;
    }
  }

  private tryPitEntry(): void {
    const player = this.player().body;
    if (this.countdown > 0 || player.finished) return;
    player.pitGateBlockTimer = Math.max(0, player.pitGateBlockTimer - TIMESTEP.fixed);
    const input = this.playerDriveInput();
    const lane = detectPitGate(player, this.runtime, input);
    const crossed = kartCrossedGate(player, this.runtime);
    const proj = projectNear(this.runtime, player.x, player.z, player.s, player.y, Math.sin(player.yaw), Math.cos(player.yaw));
    const onPit = pitSurfaceY(this.runtime, player.x, player.z) !== null && Math.abs(proj.lateral) > this.runtime.def.roadHalfWidth + 0.15;
    if (pitUsedThisLap(player)) {
      if (onPit && Math.abs(proj.lateral) > this.runtime.def.roadHalfWidth + 6) {
        this.pushToast("이번 랩 완료 - 통과!");
        const pitId = (lane?.id ?? player.activePitId) || 1;
        player.activePitId = pitId;
        snapToBay(player, this.runtime, pitId);
        this.startExitExpress(true);
        return;
      }
      if (crossed || onPit) {
        returnKartToMain(player, this.runtime);
        if (player.pitGateBlockTimer <= 0) {
          this.pushToast("이번 랩 피트 완료!");
          player.pitGateBlockTimer = 1.2;
        }
      }
      return;
    }
    if (lane && crossed) {
      this.startEntryExpress(lane.id, false);
      return;
    }
    if (crossed || onPit) returnKartToMain(player, this.runtime);
  }

  private startEntryExpress(pitId: PitId, passThrough: boolean): void {
    const player = this.player().body;
    const percent = beginPitExpress(player, this.runtime, pitId, "entry", passThrough);
    this.activePit = pitId;
    this.state = "PIT_ENTRY_EXPRESS";
    this.armBlackhole("entry");
    this.pushToast("피트 급행 진입! (가속 버프)");
    player.speedNotes.push({ kind: "fast", percent, note: `+${percent}%↑` });
    this.audio.boost();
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
    this.softLockLeft = 0;
    this.crewService = null;
    this.pitAnimals.hide();
    this.pitSwap.hide();
    for (const crew of this.crews) crew.group.visible = true;
    this.pitUi.close();
    this.snapCam = true;
    if (!passThrough) this.pushToast("트랙 급행 복귀! (가속 버프)");
    player.speedNotes.push({ kind: "fast", percent, note: `+${percent}%↑` });
    this.audio.boost();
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
    const visual = this.player().visual.root;
    if (this.blackholeHome && visual.parent === this.blackhole?.kartAnchor) this.blackholeHome.add(visual);
    visual.scale.set(1, 1, 1);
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
    if (this.softLockLeft > 0 && !this.service) {
      this.softLockLeft = Math.max(0, this.softLockLeft - dt);
      if (this.softLockLeft === 0) this.leavePit();
      return;
    }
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
      const oldTire = player.tireSpeedMultiplier;
      replaceTires(player);
      if (oldTire < 0.995) player.speedNotes.push({ kind: "fast", percent: Math.round((1 / oldTire - 1) * 100) });
      this.tireSwapUsed[player.characterId] = true;
    }
    this.pitStops += 1;
    this.player().body.pitStopsThisLap += 1;
    this.pitUi.showGo();
    this.launchDelay = 0.45;
    this.audio.ui();
  }

  private syncVisuals(dt: number): void {
    this.time += dt;
    const lift = this.service?.kind === "tire" && !this.service.done ? tireLift(this.service.time) : 0;
    for (const racer of this.racers) {
      const pose = this.netTargets.get(racer.body.id);
      if (pose) {
        racer.body.x += (pose.x - racer.body.x) * 0.4;
        racer.body.y += (pose.y - racer.body.y) * 0.4;
        racer.body.z += (pose.z - racer.body.z) * 0.4;
        racer.body.yaw = lerpAngle(racer.body.yaw, pose.yaw, 0.4);
        racer.body.speed = pose.speed;
        racer.body.lapsCompleted = pose.lap;
        racer.body.finished = pose.finished;
        racer.body.finishTime = pose.finishTime;
        if (typeof pose.clover === "number") racer.body.cloverCount = pose.clover;
        if (typeof pose.badgeSeq === "number" && pose.badgeSeq !== this.remoteBadgeSeq.get(pose.id) && typeof pose.badge === "number" && (pose.badgeKind === "fast" || pose.badgeKind === "slow")) {
          this.remoteBadgeSeq.set(pose.id, pose.badgeSeq);
          this.overhead?.emit(pose.id, pose.badge, pose.badgeKind, pose.badgeKind === "fast" ? `+${pose.badge}%↑` : undefined);
        }
      }
      const raised = racer.body.isPlayer ? lift : 0;
      const hop = racer.body.airTime > 0 ? Math.sin((1 - racer.body.airTime / JUMP.airTime) * Math.PI) * 1.35 : 0;
      const parked = USE_BLACKHOLE_PIT_TUNNEL && racer.body.isPlayer && isPitExpress(this.state);
      const surfaceLift = racer.body.flying || racer.body.airTime > 0 ? 0 : ROAD_SURFACE_LIFT;
      if (!parked) racer.visual.root.position.set(racer.body.x, racer.body.y + raised + hop + surfaceLift, racer.body.z);
      if (racer.body.isPlayer) {
        this.flightShadow.visible = racer.body.flying;
        if (racer.body.flying) {
          const ground = frameAt(this.runtime, racer.body.s);
          this.flightShadow.position.set(racer.body.x, ground.y + 0.06, racer.body.z);
        }
      }
      if (!parked) {
        racer.visual.root.rotation.y = racer.body.yaw;
        racer.visual.root.rotation.x = racer.body.pitch;
      }
      const glow = racer.body.isPlayer && inTunnel(this.runtime, racer.body.s);
      racer.visual.headLight.intensity = glow ? 7 : 0;
      for (const bulb of racer.visual.headBulbs) {
        const material = bulb.material as THREE.MeshStandardMaterial;
        material.emissiveIntensity = glow ? 2.6 : 0.05;
      }
      const tire = tireView(racer.body);
      const feel: KartFeel = {
        tirePercent: tire.tireConditionPercent,
        boosting: racer.body.mode === "DRIFT_BOOST" || racer.body.itemBoostTimer > 0 || racer.body.pitBoostElapsed > 0 || racer.body.pitMergeBoostElapsed > 0 || racer.body.stairBoostTimer > 0,
        express: racer.body.isPlayer && isPitExpress(this.state),
        surface: roadSurface(this.trackId, racer.body.s / this.runtime.length),
        rose: racer.body.roseTimer > 0,
        driftLeft: racer.body.driftTimer,
        impactHop: 0,
        impactRoll: 0,
        impactWobble: 0,
        flying: racer.body.flying,
      };
      const tireService = this.service?.kind === "tire" ? this.service.time : -1;
      if (racer.body.isPlayer) {
        for (const spin of racer.visual.spins) spin.visible = !(tireService >= 0.85 && tireService < 1.45);
      }
      updateKartVisual(
        racer.visual,
        dt,
        racer.body.steerVisual,
        racer.body.speed,
        racer.body.mode,
        racer.body.scrape,
        this.time,
        tire.tone === "bad",
        racer.body.airTime > 0 ? 1 : 0,
        feel,
      );
    }
    this.syncPitCinema();
    this.syncPitCinemaHide();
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
    setPitPortalSpent(pitUsedThisLap(this.player().body));
    this.view.update(this.time);
    this.pickups?.update(this.time, dt);
    this.updateLamps();
    const player = this.player();
    this.sun.position.set(player.body.x + 16, player.body.y + 28, player.body.z + 8);
    this.sun.target.position.set(player.body.x, player.body.y + 0.6, player.body.z);
    this.sun.target.updateMatrixWorld();
    this.rim.position.set(player.body.x - 12, player.body.y + 7, player.body.z - 14);
    this.rim.target.position.set(player.body.x, player.body.y + 0.8, player.body.z);
    this.rim.target.updateMatrixWorld();
  }

  private dropSkids(dt: number): void {
    const body = this.player().body;
    const sliding = body.mode === "DRIFTING" || (Math.abs(body.steerVisual) > 0.72 && body.speed > 10);
    this.skidTimer -= dt;
    if (this.state === "RACING" && sliding && this.skidTimer <= 0) {
      this.skidTimer = 0.07;
      const fx = Math.sin(body.yaw);
      const fz = Math.cos(body.yaw);
      const lx = fz;
      const lz = -fx;
      this.skids.drop(body.x - fx * 0.72 + lx * 0.48, body.y, body.z - fz * 0.72 + lz * 0.48, body.yaw);
      this.skids.drop(body.x - fx * 0.72 - lx * 0.48, body.y, body.z - fz * 0.72 - lz * 0.48, body.yaw);
    }
    this.skids.update(dt);
    this.impacts.update(dt);
    this.speedLines.update(dt);
  }

  private noteImpact(body: KartBody): void {
    this.cameraLock = CAM_COLLISION_YAW_LOCK_SEC;
    this.cameraRecover = true;
    this.impacts.burst(body.impactX || body.x, body.y, body.impactZ || body.z, Math.sin(body.yaw), Math.cos(body.yaw));
    if (body.impactStrength >= 0.55) this.speedLines.impact(SPEED_LINES_IMPACT_SEC);
  }

  private followCameraYaw(body: KartBody, dt: number): void {
    if (this.snapCam) {
      this.cameraYaw = body.yaw;
      this.cameraLock = 0;
      this.cameraRecover = false;
      this.impactContact = false;
      return;
    }
    if (body.spinTimer > 0) this.cameraLock = Math.max(this.cameraLock, dt);
    if (this.cameraLock > 0) {
      this.cameraLock = Math.max(0, this.cameraLock - dt);
      return;
    }
    const follow = 1 - Math.exp(-CAM_FOLLOW_K * dt);
    const delta = wrapAngle(body.yaw - this.cameraYaw);
    const rateDeg = this.cameraRecover ? CAM_COLLISION_MAX_YAW_RATE_DEG : CAM_NORMAL_YAW_RATE_DEG;
    const maxStep = (rateDeg * Math.PI / 180) * dt;
    const stepped = clamp(delta * follow, -maxStep, maxStep);
    this.cameraYaw = wrapAngle(this.cameraYaw + stepped);
    if (this.cameraRecover && Math.abs(wrapAngle(body.yaw - this.cameraYaw)) < 0.04) this.cameraRecover = false;
  }

  private updateCamera(dt: number): void {
    const body = this.player().body;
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
    this.camera.up.set(0, 1, 0);
    this.followCameraYaw(body, dt);
    const rear = this.controls.rearCamHeld() && this.state !== "MENU" && !(USE_BLACKHOLE_PIT_TUNNEL && isPitExpress(this.state));
    const viewYaw = rear ? body.yaw : this.cameraYaw;
    this.forward.set(Math.sin(viewYaw), 0, Math.cos(viewYaw));
    this.left.set(this.forward.z, 0, -this.forward.x);
    if (pitting) {
      const bay = this.runtime.pitHub?.bays.find((item) => item.id === this.activePit);
      const fx = bay?.forwardX ?? Math.sin(body.yaw);
      const fz = bay?.forwardZ ?? Math.cos(body.yaw);
      const sx = fz;
      const sz = -fx;
      const side = this.service?.kind === "character" ? 2.4 : 2.7;
      const ahead = this.service?.kind === "tire" ? 5.4 : 5.8;
      const x = bay?.x ?? body.x;
      const y = bay?.y ?? body.y;
      const z = bay?.z ?? body.z;
      this.desired.set(x + fx * ahead + sx * side, y + 3.35, z + fz * ahead + sz * side);
      this.look.set(x, y + 0.15, z);
      if (this.service?.kind === "character") {
        this.look.x += sx * 0.35;
        this.look.z += sz * 0.35;
        if (this.service.time > 1.15 && this.service.time < 1.4) {
          this.fov = Math.min(this.fov, CAM_BASE_FOV - 4);
        }
      }
    } else if (this.controls.rearCamHeld() && this.state !== "MENU") {
      this.desired.set(body.x, body.y + REAR_CAM_HEIGHT, body.z);
      this.desired.addScaledVector(this.forward, REAR_CAM_DIST);
      this.clampRearCamera(body);
      this.retractChaseCamera(body, REAR_CAM_HEIGHT);
      this.look.set(body.x, body.y + 1.1, body.z);
      this.look.addScaledVector(this.forward, -REAR_LOOK_AHEAD);
      this.camera.position.copy(this.desired);
      this.lookTarget.copy(this.look);
      this.snapCam = false;
    } else {
      const back = Math.max(CAM_MIN_BACK, Math.min(CAM_MAX_BACK, CHASE_CAM_DIST));
      const height = Math.max(CAM_MIN_HEIGHT, Math.min(CAM_MAX_HEIGHT, CHASE_CAM_HEIGHT));
      this.desired.set(body.x, body.y + height, body.z);
      this.desired.addScaledVector(this.forward, -back);
      this.look.set(body.x, body.y + CAM_LOOK_LIFT, body.z);
      this.look.addScaledVector(this.forward, CAM_LOOK_FORWARD);
      this.retractChaseCamera(body, height);
      if (this.snapCam) {
        this.camera.position.copy(this.desired);
        this.lookTarget.copy(this.look);
        this.snapCam = false;
      } else {
        const follow = 1 - Math.exp(-CAM_FOLLOW_K * dt);
        const lookFollow = 1 - Math.exp(-CAM_LOOK_K * dt);
        this.camera.position.lerp(this.desired, follow);
        this.lookTarget.lerp(this.look, lookFollow);
      }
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
    if (!pitting && !this.controls.rearCamHeld()) this.enforceChaseRig(body);
    this.guardLookTarget(body);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.lookTarget);
    this.fadeOccluders();
    const expressing = isPitExpress(this.state);
    const boosting = body.mode === "DRIFT_BOOST" || body.itemBoostTimer > 0 || body.pitBoostElapsed > 0 || body.pitMergeBoostElapsed > 0 || body.stairBoostTimer > 0 || expressing;
    const punch = pitting && this.service?.kind === "character" && this.service.time > 1.15 && this.service.time < 1.4;
    const expressFov = CAMERA.fov + 9;
    const speedRatio = Math.max(0, Math.min(1.35, body.speed / Math.max(1, DRIVE_SPEED * getCharacter(body.characterId).speed)));
    const cruiseFov = CAMERA.fov + speedRatio * 3.2;
    this.fov = damp(this.fov, punch ? CAM_BASE_FOV - 4 : expressing ? expressFov : boosting ? CAMERA.boostFov : cruiseFov, 5.5, dt);
    this.camera.fov = horizontalFov(this.fov, this.camera.aspect);
    this.camera.updateProjectionMatrix();
  }

  private updateHud(): void {
    const body = this.player().body;
    const laps = this.runtime.def.laps;
    const lap = Math.min(laps, body.lapsCompleted + 1);
    const tire = tireView(body);
    const kmh = Math.round(body.speed * HUD_KMH_PER_MPS);
    const expressing = isPitExpress(this.state);
    const boosting = body.mode === "DRIFT_BOOST" || body.itemBoostTimer > 0 || body.pitBoostElapsed > 0 || body.pitMergeBoostElapsed > 0 || body.stairBoostTimer > 0 || expressing;
    let countdown = "";
    if (this.state === "RACING" && this.countdown > 0) countdown = String(Math.ceil(this.countdown - 1e-4));
    else if (this.state === "RACING" && this.goTimer < RACE.goBanner) countdown = "GO!";
    if (this.time > this.toastUntil) this.toast = "";
    this.hud.update({
      visible: this.state !== "MENU",
      speedText: `${kmh}`,
      boosting,
      hot: body.speed / Math.max(1, DRIVE_SPEED * getCharacter(body.characterId).speed) >= 1.02 || boosting,
      cloverText: `클로버 ${this.clovers}/${PICKUP.goal}`,
      tireText: `${tire.tireConditionPercent}%`,
      tireRatio: tire.tireConditionPercent,
      tireTone: tire.tone,
      tireHint: tire.tone !== "good",
      lapText: `LAP ${lap}/${laps}`,
      remainText: "",
      timeText: formatClock(this.raceTime),
      toast: this.toast,
      pitBanner: expressing && this.countdown <= 0,
      paused: this.paused,
      countdown,
      wrongWay: this.state === "RACING" && this.countdown <= 0 && body.wrongWay,
      castText: this.castLabel,
      damageText: "",
      warpHide: USE_BLACKHOLE_PIT_TUNNEL && isPitExpress(this.state) && body.pitTransitTimer < 0.35,
      blackout: USE_BLACKHOLE_PIT_TUNNEL && this.state === "PIT_ENTRY_EXPRESS" && body.pitTransitTimer >= 2.45 && body.pitTransitTimer < 2.6
        ? 1
        : USE_BLACKHOLE_PIT_TUNNEL && this.state === "PIT_ENTRY_EXPRESS" && body.pitTransitTimer >= 2.6
          ? Math.max(0, 1 - (body.pitTransitTimer - 2.6) / 0.2)
          : 0,
    });
    const counting = this.state === "RACING" && this.countdown > 0;
    this.controls.setCountdown(counting && SHOW_START_PEDAL_GUIDE, this.startPedalHoldSec);
    this.syncOverhead();
    this.flushSpeedNotes();
    const warpDrive = USE_BLACKHOLE_PIT_TUNNEL && expressing;
    this.controls.setVisible((this.state === "RACING" || (expressing && !warpDrive)) && !this.paused);
    this.controls.setEnabled((this.state === "RACING" || (expressing && !warpDrive)) && !this.paused);
    this.placeQuality();
    const cruise = DRIVE_SPEED * getCharacter(body.characterId).speed;
    this.speedLines.set((this.state === "RACING" || expressing) && (body.speed / Math.max(1, cruise) >= 1.15 || boosting || body.flying));
    const pitBlocked = MAX_PIT_STOPS_PER_LAP > 0 && body.pitStopsThisLap >= MAX_PIT_STOPS_PER_LAP;
    this.hud.drawMap(this.runtime.samples, mapPins(this.runtime, this.racers, pitBlocked), {
      shortcut: this.runtime.shortcut?.samples,
      crossings: this.runtime.crossings,
      pitEntry: this.runtime.pitLanes.map((lane) => lane.entrySamples),
      pitExit: this.runtime.pitLanes.map((lane) => lane.exitSamples),
      hub: this.runtime.pitHub ? { x: this.runtime.pitHub.center.x, z: this.runtime.pitHub.center.z, radius: this.runtime.pitHub.radius } : undefined,
    });
  }

  private fadeOccluders(): void {
    if (!this.view) return;
    const body = this.player().body;
    const origin = this.camera.position;
    const target = new THREE.Vector3(body.x, body.y + 0.8, body.z);
    const dir = target.clone().sub(origin);
    const dist = dir.length();
    dir.normalize();
    const ray = new THREE.Raycaster(origin, dir, 0.2, Math.max(0.4, dist - 0.4));
    const hits = ray.intersectObjects(this.view.occluders, false);
    const blocked = new Set(hits.map((hit) => hit.object));
    for (const mesh of this.view.occluders) {
      const material = mesh.material as THREE.MeshStandardMaterial;
      if (mesh.userData.driveSurface) {
        material.transparent = false;
        material.opacity = 1;
        material.depthWrite = true;
        continue;
      }
      const want = blocked.has(mesh) ? OCCLUDER_FADE_OPACITY : mesh.userData.baseOpacity ?? material.opacity;
      if (mesh.userData.baseOpacity === undefined) mesh.userData.baseOpacity = material.opacity;
      material.opacity += (want - material.opacity) * 0.18;
      if (!blocked.has(mesh) && material.opacity > 0.98) {
        material.opacity = 1;
        material.transparent = (mesh.userData.baseOpacity ?? 1) < 1;
        material.depthWrite = true;
      } else {
        material.transparent = true;
      }
    }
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
    this.layoutGrid();
    this.snapCam = true;
  }

  private setTrack(id: TrackId, broadcast = true): void {
    if (this.state !== "MENU" || id === this.trackId) return;
    this.trackId = id;
    this.rebuildTrack();
    this.snapCam = true;
    if (broadcast && this.roomCode) this.net?.sendTrack(id);
  }

  private startRace(fromNet = false): void {
    if (this.state !== "MENU" && this.state !== "FINISH") return;
    if (this.roomCode && !this.roomHost && !fromNet) {
      this.lobby.setOnline("호스트가 시작하면 같이 달려요");
      return;
    }
    if (!fromNet && this.roomCode && this.roomHost) this.net?.sendStart(this.trackId);
    this.restartRace();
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
    this.lobby.show(false);
    this.layoutGrid();
    this.state = "RACING";
    this.paused = false;
    this.countdown = RACE.countdown;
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
    this.toast = "";
    this.toastUntil = 0;
    this.sawSteer = false;
    this.pitHint = false;
    this.service = null;
    this.launchDelay = 0;
    this.softLockLeft = 0;
    this.usedCharacterIds = new Set([this.player().body.characterId]);
    this.tireSwapUsed = { bear: false, hamster: false, bull: false, tanuki: false };
    this.clearAnimalCast();
    this.crewService = null;
    this.snapCam = true;
    this.cameraLock = 0;
    this.cameraRecover = false;
    this.impactContact = false;
    this.autopilot.resetMonitor();
    this.audio.unlock();
    this.audio.startRace();
  }

  private togglePause(): void {
    if (this.state === "MENU" || this.state === "FINISH") return;
    this.paused = !this.paused;
  }

  private toLobby(): void {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.results.hide();
    this.pitUi.close();
    this.itemPick.close();
    this.offerOpen = false;
    this.paused = false;
    this.state = "MENU";
    this.countdown = 0;
    this.layoutGrid();
    this.lobby.show(true);
    this.lobby.setSelection(this.playerId, this.trackId);
    this.snapCam = true;
    this.autopilot.resetMonitor();
  }

  private enterPit(): void {
    const player = this.player();
    player.body.speed = 0;
    player.body.wantPit = null;
    player.body.pitStopping = false;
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
    this.clearAnimalCast();
    const state = this.pitChoiceState();
    this.softLockLeft = state.softLock ? SOFTLOCK_LEAVE_SEC : 0;
    this.pitUi.openChoices(state);
    if (state.softLock) this.pushToast("남은 교체 횟수 없음");
    this.audio.ui();
  }

  private pitChoiceState(): { tireEnabled: boolean; tireLabel: string; swapEnabled: boolean; softLock: boolean } {
    const id = this.player().body.characterId;
    const tireEnabled = !this.tireSwapUsed[id];
    const swapEnabled = CHARACTERS.some((character) => character.id !== id && !this.usedCharacterIds.has(character.id));
    return {
      tireEnabled,
      tireLabel: tireEnabled ? "1/1" : "0/1 완료",
      swapEnabled,
      softLock: !tireEnabled && !swapEnabled,
    };
  }

  private beginTireService(): void {
    if (this.state !== "PIT_MENU" || this.service) return;
    const id = this.player().body.characterId;
    if (this.tireSwapUsed[id]) return;
    this.softLockLeft = 0;
    this.state = "PIT_TIRE_ANIM";
    this.service = { kind: "tire", time: 0, duration: PIT.tireService, done: false, pendingId: null, fromId: null, swapped: false };
    this.pitUi.startService("타이어 교체 중...", "7인의 동물 피트크루 정비 중!");
    this.audio.ui();
  }

  private beginCharacterService(id: CharacterId): void {
    if (this.state !== "PIT_MENU" || this.service) return;
    const player = this.player();
    if (player.body.characterId === id || this.usedCharacterIds.has(id)) return;
    this.softLockLeft = 0;
    this.state = "PIT_CHAR_ANIM";
    this.hitStopLeft = 0;
    this.highFiveShown = false;
    this.service = { kind: "character", time: 0, duration: PIT.characterService, done: false, pendingId: id, fromId: player.body.characterId, swapped: false };
    this.pitUi.startService("바톤 터치 중...", "HIGH-FIVE! 바톤 터치!");
    this.audio.ui();
  }

  private applyCharacterSwap(id: CharacterId): void {
    const player = this.player();
    const other = switchCharacter(
      player.body,
      id,
      this.racers.filter((racer) => !racer.body.id.startsWith("p")).map((racer) => racer.body),
      true,
    );
    this.rebuildVisual(player);
    if (other) {
      const swapped = this.racers.find((racer) => racer.body === other);
      if (swapped) this.rebuildVisual(swapped);
    }
    this.playerId = player.body.characterId;
    this.usedCharacterIds.add(id);
  }

  private leavePit(): void {
    this.startExitExpress(false);
  }

  private applyStartPedal(): void {
    this.startJudged = true;
    const player = this.player().body;
    const verdict = judgeStartPedal(this.startPedalHoldSec);
    if (verdict === "boost") {
      player.startBoostElapsed = 0.001;
      this.pushToast("START BOOST +40%!");
      this.overhead?.emit(player.id, Math.round((START_BOOST_MULT - 1) * 100), "fast");
    } else if (verdict === "stun") {
      player.startStunTimer = START_STUN_SEC;
      player.speed = 0;
      this.pushToast("과열 폭발! 기절!");
      this.overhead?.emit(player.id, 100, "slow", "100%↓");
    }
  }

  private flushSpeedNotes(): void {
    for (const racer of this.racers) {
      for (const note of racer.body.speedNotes) {
        this.overhead?.emit(racer.body.id, note.percent, note.kind, note.note);
        if (racer.body.isPlayer) {
          this.poseBadgeSeq += 1;
          this.poseBadge = { percent: note.percent, kind: note.kind, seq: this.poseBadgeSeq };
        }
      }
      racer.body.speedNotes = [];
    }
  }

  private syncOverhead(): void {
    if (!this.overhead) return;
    const show = this.state === "RACING" || this.state === "PIT_MENU" || this.state === "PIT_ENTRY_EXPRESS" || this.state === "PIT_EXIT_EXPRESS" || this.state === "PIT_TIRE_ANIM" || this.state === "PIT_CHAR_ANIM";
    const karts = this.racers
      .filter((racer) => !racer.body.asleep)
      .map((racer) => ({
        id: racer.body.id,
        x: racer.body.isPlayer && this.blackhole && isPitExpress(this.state) ? racer.visual.root.getWorldPosition(this.look).x : racer.body.x,
        y: racer.body.isPlayer && this.blackhole && isPitExpress(this.state) ? this.look.y : racer.body.y,
        z: racer.body.isPlayer && this.blackhole && isPitExpress(this.state) ? this.look.z : racer.body.z,
        headHeight: 1.35 * getCharacter(racer.body.characterId).scale,
        clovers: racer.body.isPlayer ? this.clovers : racer.body.cloverCount,
        player: racer.body.isPlayer,
      }));
    this.overhead.sync(karts, this.camera, this.stage.clientWidth, this.stage.clientHeight, show);
  }

  private pushToast(text: string): void {
    this.toast = text;
    this.toastUntil = this.time + 1.4;
  }

  private enterFinish(): void {
    this.state = "FINISH";
    this.clearAnimalCast();
    this.itemPick.close();
    this.offerOpen = false;
    this.paused = false;
    this.audio.finish();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const player = this.player().body;
    const target = this.runtime.def.targetTime;
    const total = player.finishTime;
    const best = this.lapTimes.length > 0 ? Math.min(...this.lapTimes) : null;
    const ghosts = [
      { name: "페이스 메이커", time: target * 0.98, accent: "#8fd0ff", isPlayer: false },
      { name: "페이스 메이커 2", time: target * 1.06, accent: "#ffd08a", isPlayer: false },
    ];
    const racers = this.racers
      .filter((racer) => racer.body.finished)
      .map((racer) => {
        const stats = getCharacter(racer.body.characterId);
        return { name: stats.name, time: racer.body.finishTime, accent: stats.accent, isPlayer: racer.body.isPlayer };
      });
    const ranked = [...racers, ...ghosts].sort((a, b) => a.time - b.time);
    const rows: ResultRow[] = ranked.map((row, index) => ({
      position: index + 1,
      name: row.name,
      time: formatTime(row.time),
      isPlayer: row.isPlayer,
      accent: row.accent,
    }));
    const report: RaceReport = {
      success: total <= target,
      totalText: formatTime(total),
      targetText: formatClock(target).replace(/\.0$/, ""),
      deltaText: `${total <= target ? "-" : "+"}${formatTime(Math.abs(total - target))}`,
      characterText: `캐릭터 ${getCharacter(this.startCharacter).name} → ${getCharacter(player.characterId).name}`,
      pitText: `피트 ${this.pitStops}회`,
      bestLapText: best === null ? "베스트 랩 —" : `베스트 랩 ${formatTime(best)}`,
      rows,
    };
    this.results.show(report);
  }

  private gatherGifts(): void {
    if (!this.pickups || this.state !== "RACING") return;
    const racers = this.racers.filter((racer) => !racer.body.asleep && !racer.body.finished && racer.body.x < 4000);
    const ordered = [...racers.filter((racer) => racer.body.isPlayer), ...racers.filter((racer) => !racer.body.isPlayer)];
    for (const racer of ordered) {
      for (const kind of this.pickups.gather(racer.body.id, racer.body.x, racer.body.y, racer.body.z)) {
        if (kind === "clover") {
          racer.body.cloverCount = Math.min(PICKUP.goal, racer.body.cloverCount + 1);
          if (!racer.body.isPlayer) continue;
          this.clovers += 1;
          if (this.clovers >= PICKUP.goal) {
            this.clovers = 0;
            racer.body.cloverCount = 0;
            this.openOffer();
            this.pushToast("클로버 7개!");
          }
          continue;
        }
        if (racer.body.roseShield > 0) {
          if (racer.body.isPlayer) this.pushToast("꽃방패!");
          continue;
        }
        if (racer.body.isPlayer) {
          const before = this.clovers;
          this.clovers = Math.max(0, this.clovers - PICKUP.roseLoss);
          this.pushToast(before === 0 ? "장미 · 속도 -10%" : "장미 -2 · 속도 -10%");
        }
        racer.body.roseTimer = PICKUP.roseSlowTime;
        racer.body.speedNotes.push({ kind: "slow", percent: Math.round((1 - PICKUP.roseSlow) * 100) });
      }
    }
  }

  private openOffer(): void {
    if (this.offerOpen) {
      this.pendingOffers += 1;
      return;
    }
    this.offerOpen = true;
    this.itemPick.show(this.rollOffer());
  }

  private chooseItem(id: string): void {
    if (this.isAnimalItem(id)) {
      this.queueAnimal(id);
      if (this.pendingOffers > 0) {
        this.pendingOffers -= 1;
        this.itemPick.show(this.rollOffer());
        return;
      }
      this.offerOpen = false;
      this.itemPick.close();
      return;
    }
    const body = this.player().body;
    let note: string | null = null;
    if (id === "gust") grantBoost(body, PICKUP.gust, PICKUP.gustTime);
    else if (id === "dash") grantBoost(body, PICKUP.dash, PICKUP.dashTime);
    else if (id === "shield") body.roseShield = PICKUP.shieldTime;
    else if (id === "bumper") body.bumperTimer = PICKUP.bumperTime;
    else if (id === "tires") replaceTires(body);
    else if (id === "grip") body.steerGuard = PICKUP.gripTime;
    else if (id === "snare") note = this.snareAhead(body);
    else if (id === "freeze") note = this.freezeLeader(body);
    else if (id === "bloom") note = this.bloomAround(body);
    else note = this.mistRivals(body);
    const name = ITEMS.find((item) => item.id === id)?.name ?? id;
    this.pushToast(note ?? name);
    if (this.pendingOffers > 0) {
      this.pendingOffers -= 1;
      this.itemPick.show(this.rollOffer());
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
      if (racer.body.isPlayer) {
        racer.visual.root.visible = true;
        continue;
      }
      racer.visual.root.visible = !hide && !racer.body.asleep;
    }
  }

  private syncPitCinema(): void {
    const player = this.player();
    const active = isPitLocked(this.state) && this.service && !this.service.done;
    for (const crew of this.crews) crew.group.visible = !active;
    if (!active || !this.service) {
      this.pitAnimals.hide();
      this.pitSwap.hide();
      return;
    }
    const body = player.body;
    const bay = this.runtime.pitHub?.bays.find((item) => item.id === this.activePit);
    const x = bay?.x ?? body.x;
    const y = bay?.y ?? body.y;
    const z = bay?.z ?? body.z;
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

  private isAnimalItem(id: string): id is AnimalItemId {
    return ANIMAL_ITEMS.some((item) => item.id === id);
  }

  private queueAnimal(id: AnimalItemId): void {
    if (this.animalCast) {
      this.queuedAnimal = id;
      return;
    }
    this.startAnimal(id);
  }

  private startAnimal(id: AnimalItemId): void {
    const target = this.animalTarget(id);
    this.animalCast = { id, time: 0, applied: false, targetId: target?.id ?? null };
    this.animalView.begin(id);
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
      if (target) {
        applyFreeze(target, WOLF_STUN_SEC);
        target.spinTimer = WOLF_STUN_SEC;
        target.speedNotes.push({ kind: "slow", percent: 100 });
      }
      this.pushToast(target ? "늑대 정지!" : "대상 없음");
      return;
    }
    if (id === "EAGLE_RUSH") {
      grantBoost(player, EAGLE_BOOST_MULT, EAGLE_BOOST_SEC);
      player.roseShield = Math.max(player.roseShield, EAGLE_BOOST_SEC);
      player.speedNotes.push({ kind: "fast", percent: Math.round((EAGLE_BOOST_MULT - 1) * 100) });
      this.pushToast("독수리 순풍!");
      return;
    }
    if (id === "FROG_SHIELD") {
      player.roseShield = Math.max(player.roseShield, FROG_SHIELD_SEC);
      this.pushToast("개구리 보호막!");
      return;
    }
    if (id === "ELEPHANT_QUAKE") {
      const rivals = this.racingKarts()
        .filter((body) => body !== player)
        .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))
        .slice(0, ELEPHANT_MAX_TARGETS);
      for (const rival of rivals) {
        applySlow(rival, ELEPHANT_SLOW_MULT, ELEPHANT_SLOW_SEC);
        rival.slipTimer = ELEPHANT_SLOW_SEC;
        rival.speedNotes.push({ kind: "slow", percent: Math.round((1 - ELEPHANT_SLOW_MULT) * 100) });
      }
      this.pushToast("쿵쿵 감속!");
      return;
    }
    if (target) {
      target.spinTimer = MONKEY_SPIN_SEC;
      scaleTire(target, 1 - MONKEY_TIRE_LOSS);
      target.speedNotes.push({ kind: "slow", percent: Math.round(MONKEY_TIRE_LOSS * 100) });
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

  private racingKarts(): KartBody[] {
    return this.racers.map((racer) => racer.body).filter((body) => !body.asleep && !body.finished);
  }

  private snareAhead(body: KartBody): string | null {
    const ranked = this.racingKarts().sort((a, b) => b.travel - a.travel);
    const index = ranked.findIndex((racer) => racer === body);
    const ahead = index > 0 ? ranked[index - 1] : null;
    if (!ahead) return "앞에 카트가 없어요";
    if (!applySlow(ahead, PICKUP.snare, PICKUP.snareTime)) return "꽃방패에 막혔어요";
    return null;
  }

  private freezeLeader(body: KartBody): string | null {
    const ranked = this.racingKarts().sort((a, b) => b.travel - a.travel);
    const target = ranked[0] === body ? ranked[1] : ranked[0];
    if (!target) return "멈출 카트가 없어요";
    if (!applyFreeze(target, PICKUP.freezeTime)) return "꽃방패에 막혔어요";
    return null;
  }

  private bloomAround(body: KartBody): string | null {
    let hit = 0;
    for (const other of this.racingKarts()) {
      if (other === body) continue;
      const dx = other.x - body.x;
      const dz = other.z - body.z;
      const dist = Math.hypot(dx, dz);
      if (dist > PICKUP.bloomRadius || dist < 0.001) continue;
      const shoved = shoveKart(other, dx / dist, dz / dist);
      const slowed = applySlow(other, PICKUP.bloom, PICKUP.bloomTime);
      if (shoved || slowed) hit += 1;
    }
    return hit === 0 ? "주변에 카트가 없어요" : null;
  }

  private mistRivals(body: KartBody): string | null {
    let hit = 0;
    for (const other of this.racingKarts()) {
      if (other === body) continue;
      if (applySlow(other, PICKUP.mist, PICKUP.mistTime)) hit += 1;
    }
    return hit === 0 ? "안개가 막혔어요" : null;
  }

  private rollOffer(): [{ id: string; name: string; detail: string }, { id: string; name: string; detail: string }] {
    const rivals = this.racingKarts().filter((body) => !body.isPlayer);
    const pool = rivals.length > 0 ? ANIMAL_ITEMS : ANIMAL_ITEMS.filter((item) => !item.attack);
    const first = pool[Math.floor(Math.random() * pool.length)] ?? ANIMAL_ITEMS[1];
    let second = pool[Math.floor(Math.random() * pool.length)] ?? ANIMAL_ITEMS[2];
    let guard = 0;
    while (second.id === first.id && guard < 6) {
      second = pool[Math.floor(Math.random() * pool.length)] ?? ANIMAL_ITEMS[2];
      guard += 1;
    }
    if (second.id === first.id) {
      const other = ANIMAL_ITEMS.find((item) => item.id !== first.id && (rivals.length > 0 || !item.attack)) ?? first;
      second = other;
    }
    return [first, second];
  }

  private rebuildTrack(): void {
    this.view?.dispose();
    this.pickups?.dispose();
    this.runtime = createTrackRuntime(getTrack(this.trackId));
    if (import.meta.env.DEV) auditDeadEndsAndLap(this.runtime, true);
    disposePitCrews(this.crews);
    this.crews = buildPitCrews(this.runtime);
    for (const crew of this.crews) this.scene.add(crew.group);
    this.view = buildTrackView(this.runtime);
    this.scene.add(this.view.object);
    this.pickups = buildPickups(this.runtime);
    this.scene.add(this.pickups.object);
    this.applyAtmosphere(this.view.atmosphere);
    this.layoutGrid();
  }

  private applyAtmosphere(atmo: TrackView["atmosphere"]): void {
    this.scene.background = new THREE.Color(atmo.fog);
    this.scene.fog = new THREE.FogExp2(atmo.fog, atmo.fogDensity);
    this.hemi.color.setHex(atmo.sky === "nebula" ? 0x6d78c4 : 0x9fd8ff);
    this.hemi.groundColor.setHex(atmo.sky === "nebula" ? 0xc48a6a : 0xf2c48a);
    this.hemi.intensity = 0.95;
    this.ambient.color.setHex(0xfff0dc);
    this.ambient.intensity = 0.2;
    this.sun.color.setHex(0xfff1d6);
    this.sun.intensity = 2.2;
    this.renderer.toneMappingExposure = 1.08;
  }

  private layoutGrid(): void {
    const ai = (["bull", "tanuki", "hamster", "bear"] as const).filter((id) => id !== this.playerId);
    for (const racer of this.racers) {
      if (racer.body.id.startsWith("p")) {
        racer.body.isPlayer = false;
        continue;
      }
      racer.body.isPlayer = racer.body.characterId === this.playerId;
      resetRaceState(racer.body);
    }
    const playerBody = this.player().body;
    placeKart(playerBody, this.runtime, 64, 0);
    playerBody.pitGrace = 4;
    playerBody.pitGraceId = 1;
    ai.forEach((id, index) => {
      const slot = AI_SLOTS[index];
      const racer = this.racers.find((item) => item.body.characterId === id && !item.body.id.startsWith("p"));
      if (!racer || !slot) return;
      if (this.roomCode) {
        racer.body.asleep = true;
        racer.body.x = 8000 + index * 4;
        racer.body.z = 8000;
        racer.visual.root.visible = false;
        return;
      }
      racer.body.asleep = false;
      racer.visual.root.visible = true;
      placeKart(racer.body, this.runtime, slot.travel, slot.lat);
    });
  }

  private joinRoom(code: string, host: boolean): void {
    this.roomCode = code;
    this.roomHost = host;
    const link = `${location.origin}${location.pathname}?room=${code}`;
    if (host) void navigator.clipboard?.writeText(link).catch(() => undefined);
    this.lobby.setOnline(host ? `방 ${code} · 초대 링크를 복사했어요` : `방 ${code} · 호스트를 기다려요`);
    if (this.state === "MENU") this.layoutGrid();
  }

  private sendPose(dt: number): void {
    if (!this.roomCode || this.state === "MENU") return;
    this.poseAcc += dt;
    if (this.poseAcc < 0.1) return;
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
    this.net?.sendPose({
      character: body.characterId,
      x: Math.max(-20000, Math.min(20000, poseX)),
      y: Math.max(-500, Math.min(500, poseY)),
      z: Math.max(-20000, Math.min(20000, poseZ)),
      yaw: Math.max(-1000, Math.min(1000, body.yaw)),
      speed: Math.max(-50, Math.min(400, body.speed)),
      lap: body.lapsCompleted,
      finished: body.finished,
      finishTime: body.finishTime,
      clover: this.clovers,
      badge: this.poseBadge?.percent,
      badgeKind: this.poseBadge?.kind,
      badgeSeq: this.poseBadge?.seq,
    });
  }

  private applyPose(pose: NetPose): void {
    this.netTargets.set(pose.id, pose);
    let racer = this.racers.find((item) => item.body.id === pose.id);
    if (!racer) {
      const body = createKartBody(pose.id, pose.character, false);
      const visual = createCharacterKart(pose.character);
      this.scene.add(visual.root);
      this.paint(visual);
      body.x = pose.x;
      body.y = pose.y;
      body.z = pose.z;
      body.yaw = pose.yaw;
      racer = { body, visual };
      this.racers.push(racer);
      return;
    }
    if (racer.body.characterId !== pose.character) {
      racer.body.characterId = pose.character;
      syncBodyStats(racer.body);
      this.rebuildVisual(racer);
    }
  }

  private removeRemote(id: string): void {
    this.netTargets.delete(id);
    const index = this.racers.findIndex((racer) => racer.body.id === id);
    if (index < 0) return;
    const [racer] = this.racers.splice(index, 1);
    disposeKartVisual(racer.visual);
  }

  private rebuildVisual(racer: Racer): void {
    const previous = racer.visual;
    const created = createCharacterKart(racer.body.characterId);
    this.scene.add(created.root);
    racer.visual = created;
    disposeKartVisual(previous);
    this.paint(created);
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
    if (this.autopilot.shouldOverride(this.isAutopilotDriveActive())) {
      return this.autopilot.driveInput(body, this.runtime);
    }
    return this.controls.getInput();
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
    this.camera.updateProjectionMatrix();
    const cap = this.quality === "high" ? 2 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    this.composer.setSize(width, height);
  };

  private setQuality(next: "high" | "lite"): void {
    this.quality = next;
    const size = next === "high" ? 2048 : 1024;
    this.sun.shadow.mapSize.set(size, size);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.syncQualityLabel();
    this.resize();
  }

  private retractChaseCamera(body: KartBody, height: number): void {
    this.desired.y = body.y + height;
    if (!this.view) return;
    const origin = new THREE.Vector3(body.x, body.y + 1.2, body.z);
    const dir = this.desired.clone().sub(origin);
    const dist = dir.length();
    if (dist < 0.6) return;
    dir.multiplyScalar(1 / dist);
    const ray = new THREE.Raycaster(origin, dir, 0.2, dist);
    const hits = ray.intersectObject(this.view.object, true);
    for (const hit of hits) {
      const mesh = hit.object as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.driveSurface || hit.distance < 1.2) continue;
      const pull = Math.max(CAM_MIN_BACK_DIST, hit.distance - 0.45);
      this.desired.copy(origin).addScaledVector(dir, pull);
      this.desired.y = body.y + height;
      return;
    }
  }

  private enforceChaseRig(body: KartBody): void {
    const backX = this.camera.position.x - body.x;
    const backZ = this.camera.position.z - body.z;
    const behind = -(backX * this.forward.x + backZ * this.forward.z);
    const dist = Math.hypot(backX, backZ);
    if (behind < CAM_MIN_BACK_DIST || dist < CAM_MIN_BACK_DIST) {
      this.camera.position.x = body.x - this.forward.x * CAM_MIN_BACK_DIST;
      this.camera.position.z = body.z - this.forward.z * CAM_MIN_BACK_DIST;
    } else if (dist > CAM_MAX_BACK + 0.4) {
      const scale = CAM_MAX_BACK / dist;
      this.camera.position.x = body.x + backX * scale;
      this.camera.position.z = body.z + backZ * scale;
    }
    this.camera.position.y = Math.max(body.y + CAM_MIN_HEIGHT, Math.min(body.y + CAM_MAX_HEIGHT, this.camera.position.y));
  }

  private guardLookTarget(body: KartBody): void {
    const gap = Math.hypot(this.camera.position.x - this.lookTarget.x, this.camera.position.z - this.lookTarget.z);
    if (gap >= 0.5) return;
    this.lookTarget.set(body.x, body.y + CAM_LOOK_LIFT, body.z);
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
    if (body.pitExpressing || body.inPitLane || pitSurfaceY(this.runtime, body.x, body.z) !== null) {
      this.desired.y = Math.max(this.desired.y, body.y + 2.2);
      return;
    }
    const proj = projectNear(this.runtime, this.desired.x, this.desired.z, body.s, body.y);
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

  private placeQuality(): void {
    const button = this.stage.querySelector<HTMLButtonElement>("[data-testid=quality]");
    if (!button) return;
    if (this.state === "MENU") this.lobby.qualitySlot.append(button);
    else {
      const left = this.hud.root.querySelector(".hud-left");
      const damage = left?.querySelector(".damage-badge");
      if (damage) damage.after(button);
      else left?.append(button);
    }
  }

  private syncQualityLabel(): void {
    const button = this.stage.querySelector<HTMLButtonElement>("[data-testid=quality]");
    if (!button) return;
    button.textContent = this.quality === "high" ? "화질 높음" : "화질 절약";
    button.setAttribute("aria-pressed", this.quality === "high" ? "true" : "false");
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

function roadSurface(id: TrackId, t: number): KartFeel["surface"] {
  if (id === "ice") return "wet";
  if (id === "village" && t > 0.4 && t < 0.66) return "sand";
  if (id === "forest" && t > 0.42 && t < 0.7) return "sand";
  return "asphalt";
}

function mapPins(runtime: TrackRuntime, racers: Racer[], pitUsed: boolean): MapPin[] {
  const pins: MapPin[] = [];
  for (const racer of racers) {
    if (racer.body.asleep || racer.body.x > 4000) continue;
    pins.push({ x: racer.body.x, z: racer.body.z, yaw: racer.body.yaw, kind: racer.body.isPlayer ? "me" : "ghost" });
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

function prefersLite(): boolean {
  const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  return coarse || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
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
