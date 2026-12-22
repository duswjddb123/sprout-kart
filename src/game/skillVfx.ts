import * as THREE from "three";
import { SKILL_VFX, ULTIMATE_VFX, getUltimate, getUniqueSkill, type CharacterId } from "../config/constants";

export interface SkillCastPose {
  id: string;
  characterId: CharacterId;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface SkillAcornView {
  id: string;
  x: number;
  y: number;
  z: number;
  dx?: number;
  dz?: number;
}

export interface SkillProjectileView {
  id: string;
  kind: CharacterId;
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  age: number;
  radius: number;
}

export interface SkillAttackCast {
  characterId: CharacterId;
  casterId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  targetId: string;
  tx: number;
  ty: number;
  tz: number;
  dx: number;
  dz: number;
}

export interface SkillHitFx {
  kind: CharacterId | "block" | "spark";
  targetId: string;
  x: number;
  y: number;
  z: number;
}

export interface SkillDebuffView {
  id: string;
  kind: "ice" | "leaf";
  x: number;
  y: number;
  z: number;
}

export interface UltFxView {
  id: string;
  characterId: CharacterId;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

interface VideoSlot {
  characterId: CharacterId;
  video: HTMLVideoElement;
  texture: THREE.VideoTexture;
  busy: boolean;
}

interface CinematicSet {
  root: THREE.Group;
  boltCore: THREE.Line;
  boltGlow: THREE.Line;
  spikes: THREE.Mesh[];
  skyBolts: THREE.Line[];
  toruses: THREE.Mesh[];
  exhaustL: THREE.Mesh;
  exhaustR: THREE.Mesh;
  rise: THREE.Points;
  billboard: THREE.Mesh;
  material: THREE.ShaderMaterial;
  characterId: CharacterId;
  kartId: string;
  age: number;
  active: boolean;
  video: VideoSlot | null;
  color: THREE.Color;
  boltStamp: number;
  ult: boolean;
  ultLife: number;
  goldRing: THREE.Mesh;
  themeRing: THREE.Mesh;
}

interface RemoteFlash {
  mesh: THREE.Mesh;
  kartId: string;
  age: number;
  active: boolean;
  color: THREE.Color;
}

const GUARDIAN_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const GUARDIAN_FRAG = `
uniform sampler2D map;
uniform float opacity;
uniform float boost;
varying vec2 vUv;
void main() {
  vec4 texel = texture2D(map, vUv);
  float luma = max(texel.r, max(texel.g, texel.b));
  float body = luma < 0.08 ? 0.0 : smoothstep(0.06, 0.24, luma);
  float d = length((vUv - 0.5) * vec2(2.0, 2.05));
  float edgeFade = 1.0 - smoothstep(0.68, 0.96, d);
  float cornerX = smoothstep(0.82, 0.94, vUv.x);
  float cornerY = 1.0 - smoothstep(0.08, 0.20, vUv.y);
  float cornerMask = 1.0 - cornerX * cornerY;
  float alpha = min(0.90, body * edgeFade * cornerMask * opacity);
  if (alpha < 0.01) discard;
  vec3 rgb = texel.rgb;
  float gray = dot(rgb, vec3(0.299, 0.587, 0.114));
  rgb = mix(vec3(gray), rgb, 1.22);
  rgb = (rgb - 0.5) * 1.16 + 0.5;
  rgb *= boost;
  gl_FragColor = vec4(rgb, alpha);
}
`;

function skillVideoUrl(characterId: CharacterId): string {
  return `${import.meta.env.BASE_URL}skills/${getUniqueSkill(characterId).video}`;
}

function makeVideo(characterId: CharacterId): HTMLVideoElement {
  const video = document.createElement("video");
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.loop = true;
  video.preload = "auto";
  video.setAttribute("muted", "");
  video.setAttribute("playsinline", "");
  video.setAttribute("webkit-playsinline", "");
  video.setAttribute("loop", "");
  video.crossOrigin = "anonymous";
  video.src = skillVideoUrl(characterId);
  video.load();
  return video;
}

function zigzagPoints(height: number, seed: number): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  const steps = 11;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const y = height * (1 - t);
    const wobble = i === 0 || i === steps ? 0 : Math.sin(seed * 7.1 + i * 1.7) * 0.72;
    const depth = i === 0 || i === steps ? 0 : Math.cos(seed * 5.3 + i * 1.3) * 0.48;
    points.push(new THREE.Vector3(wobble, y, depth));
  }
  return points;
}

function skyBranchPoints(side: number, seed: number): THREE.Vector3[] {
  const x0 = side * (12 + (seed % 3) * 2);
  return [
    new THREE.Vector3(x0, 16.5, -3.2),
    new THREE.Vector3(x0 + side * 1.4, 13.2, -1.6),
    new THREE.Vector3(x0 - side * 0.8, 10.4, -2.4),
    new THREE.Vector3(x0 + side * 1.1, 7.6, -1.1),
  ];
}

const BOLT_POINT_COUNT = 12;
const SKY_BOLT_POINT_COUNT = 4;

function makeBoltLine(color: THREE.Color, opacity: number): THREE.Line {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(BOLT_POINT_COUNT * 3), 3));
  const line = new THREE.Line(
    geometry,
    new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  line.frustumCulled = false;
  line.castShadow = false;
  line.receiveShadow = false;
  writeLinePoints(line, zigzagPoints(SKILL_VFX.lightningHeight, 1), BOLT_POINT_COUNT);
  return line;
}

function writeLinePoints(line: THREE.Line, points: THREE.Vector3[], count: number): void {
  const attr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < count; i += 1) {
    const point = points[i] ?? points[points.length - 1];
    attr.setXYZ(i, point?.x ?? 0, point?.y ?? 0, point?.z ?? 0);
  }
  attr.needsUpdate = true;
}

function disableShadows(root: THREE.Object3D): void {
  root.traverse((obj) => {
    obj.castShadow = false;
    obj.receiveShadow = false;
  });
}

function additiveMat(color: THREE.Color, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function createCinematic(): CinematicSet {
  const root = new THREE.Group();
  const color = new THREE.Color("#ffffff");
  const boltCore = makeBoltLine(new THREE.Color("#ffffff"), 0);
  const boltGlow = makeBoltLine(color, 0);
  const spikes = Array.from({ length: 6 }, (_, index) => {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.8, 5), additiveMat(color, 0));
    spike.frustumCulled = false;
    spike.rotation.z = Math.PI / 2;
    spike.rotation.y = (index / 6) * Math.PI * 2;
    return spike;
  });
  const skyBolts = [0, 1].map((index) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SKY_BOLT_POINT_COUNT * 3), 3));
    const line = new THREE.Line(
      geometry,
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending }),
    );
    line.frustumCulled = false;
    writeLinePoints(line, skyBranchPoints(index === 1 ? -1 : 1, index + 1), SKY_BOLT_POINT_COUNT);
    return line;
  });
  const toruses = [2.35, 3.55].map((radius) => {
    const torus = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.07, 6, 32), additiveMat(color, 0));
    torus.rotation.x = Math.PI / 2;
    torus.frustumCulled = false;
    return torus;
  });
  const exhaustL = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 4.6), additiveMat(color, 0));
  const exhaustR = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 4.6), additiveMat(color, 0));
  exhaustL.frustumCulled = false;
  exhaustR.frustumCulled = false;
  const riseGeo = new THREE.BufferGeometry();
  const risePos = new Float32Array(28 * 3);
  riseGeo.setAttribute("position", new THREE.BufferAttribute(risePos, 3));
  const rise = new THREE.Points(
    riseGeo,
    new THREE.PointsMaterial({
      color,
      size: 0.16,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  rise.frustumCulled = false;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: null },
      opacity: { value: 0 },
      boost: { value: 1.22 },
    },
    vertexShader: GUARDIAN_VERT,
    fragmentShader: GUARDIAN_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  });
  const billboard = new THREE.Mesh(new THREE.PlaneGeometry(SKILL_VFX.guardianWidth, SKILL_VFX.guardianWidth * 1.12), material);
  billboard.frustumCulled = false;
  billboard.visible = false;
  const goldRing = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.08, 8, 36), additiveMat(new THREE.Color("#ffe14a"), 0));
  const themeRing = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.07, 8, 36), additiveMat(color, 0));
  goldRing.rotation.x = Math.PI / 2.4;
  themeRing.rotation.x = Math.PI / 1.8;
  goldRing.frustumCulled = false;
  themeRing.frustumCulled = false;
  root.add(
    boltCore,
    boltGlow,
    ...spikes,
    ...skyBolts,
    ...toruses,
    exhaustL,
    exhaustR,
    rise,
    billboard,
    goldRing,
    themeRing,
  );
  disableShadows(root);
  root.visible = false;
  return {
    root,
    boltCore,
    boltGlow,
    spikes,
    skyBolts,
    toruses,
    exhaustL,
    exhaustR,
    rise,
    billboard,
    material,
    characterId: "bear",
    kartId: "",
    age: 0,
    active: false,
    video: null,
    color,
    boltStamp: -1,
    ult: false,
    ultLife: SKILL_VFX.total,
    goldRing,
    themeRing,
  };
}

function tintMesh(mesh: THREE.Mesh | THREE.Line | THREE.Points, color: THREE.Color): void {
  const material = mesh.material as THREE.MeshBasicMaterial | THREE.LineBasicMaterial | THREE.PointsMaterial;
  material.color.copy(color);
}

interface AttackShot {
  root: THREE.Group;
  kind: CharacterId;
  age: number;
  life: number;
  active: boolean;
  casterId: string;
  targetId: string;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  dx: number;
  dz: number;
}

interface HitBurst {
  root: THREE.Group;
  kind: CharacterId | "block" | "spark";
  age: number;
  life: number;
  active: boolean;
  targetId: string;
}

interface DebuffFx {
  root: THREE.Group;
  kind: "ice" | "leaf";
  id: string;
  active: boolean;
}

interface AcornFx {
  root: THREE.Group;
  core: THREE.Mesh;
  ribbon: THREE.Mesh;
}

function makeClover(): THREE.Group {
  const clover = new THREE.Group();
  for (let i = 0; i < 4; i += 1) {
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), additiveMat(new THREE.Color("#3dff9a"), 0.92));
    const ang = (i / 4) * Math.PI * 2;
    lobe.position.set(Math.cos(ang) * 0.16, 0, Math.sin(ang) * 0.16);
    clover.add(lobe);
  }
  return clover;
}

function makeAttackShot(kind: CharacterId): AttackShot {
  const root = new THREE.Group();
  root.visible = false;
  if (kind === "bear") {
    const spear = new THREE.Mesh(new THREE.ConeGeometry(0.4, 3.2, 6), additiveMat(new THREE.Color("#d8f7ff"), 0.95));
    spear.rotation.x = Math.PI / 2;
    spear.position.z = 0.2;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), additiveMat(new THREE.Color("#38D9FF"), 0.9));
    core.scale.set(1, 1, 2.4);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.06, 8, 20), additiveMat(new THREE.Color("#7ae7ff"), 0.88));
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 3.6), additiveMat(new THREE.Color("#38D9FF"), 0.55));
    trail.rotation.x = -Math.PI / 2;
    trail.position.set(0, -0.55, -1.9);
    root.add(spear, core, ring, trail);
  } else if (kind === "bull") {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      additiveMat(new THREE.Color("#9b1020"), 0.58),
    );
    const ringA = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.05, 36), additiveMat(new THREE.Color("#ffb347"), 0.88));
    const ringB = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.28, 36), additiveMat(new THREE.Color("#ffe14a"), 0.8));
    ringA.rotation.x = -Math.PI / 2;
    ringB.rotation.x = -Math.PI / 2;
    const horns = new THREE.Group();
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.2, 7), additiveMat(new THREE.Color("#ff6a4a"), 0.92));
      horn.rotation.x = Math.PI / 2.4;
      horn.rotation.z = side * 0.55;
      horn.position.set(side * 0.7, 0.85, 1.35);
      horns.add(horn);
    }
    const debris = new THREE.Group();
    for (let i = 0; i < 12; i += 1) {
      const bit = new THREE.Mesh(new THREE.TetrahedronGeometry(0.2, 0), additiveMat(new THREE.Color(i % 2 ? "#ffb347" : "#FF4D2E"), 0.92));
      debris.add(bit);
    }
    root.add(dome, ringA, ringB, horns, debris);
  } else if (kind === "tanuki") {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 12, 1, true), additiveMat(new THREE.Color("#22E58B"), 0.7));
    cone.position.y = 1.3;
    const bands = new THREE.Group();
    for (let i = 0; i < 3; i += 1) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.55 + i * 0.28, 0.07, 8, 22), additiveMat(new THREE.Color("#7dffb0"), 0.86));
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.45 + i * 0.7;
      bands.add(band);
    }
    const leaves = new THREE.Group();
    for (let i = 0; i < 6; i += 1) leaves.add(makeClover());
    root.add(cone, bands, leaves);
  } else {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), additiveMat(new THREE.Color("#FFAA00"), 0.98));
    body.scale.set(1, 1.12, 1);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), additiveMat(new THREE.Color("#8a4b16"), 0.95));
    cap.position.y = 0.28;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.28, 6), additiveMat(new THREE.Color("#5a3010"), 0.95));
    stem.position.y = 0.62;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 18), additiveMat(new THREE.Color("#ffe14a"), 0.9));
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 3.5), additiveMat(new THREE.Color("#ffb347"), 0.72));
    trail.rotation.x = Math.PI / 2;
    trail.position.z = -1.85;
    root.add(body, cap, stem, ring, trail);
  }
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) mesh.frustumCulled = false;
  });
  disableShadows(root);
  return {
    root,
    kind,
    age: 0,
    life: 0.4,
    active: false,
    casterId: "",
    targetId: "",
    x: 0,
    y: 0,
    z: 0,
    tx: 0,
    ty: 0,
    tz: 0,
    dx: 0,
    dz: 1,
  };
}

function makeHitBurst(kind: CharacterId | "block" | "spark"): HitBurst {
  const root = new THREE.Group();
  root.visible = false;
  const color = kind === "bear" ? "#7ae7ff" : kind === "hamster" ? "#FFD84D" : kind === "bull" ? "#FF4D2E" : kind === "tanuki" ? "#22E58B" : kind === "block" ? "#ffe14a" : "#ffffff";
  if (kind === "bear") {
    for (let i = 0; i < 6; i += 1) {
      const pillar = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.7, 5), additiveMat(new THREE.Color("#7ae7ff"), 0.92));
      root.add(pillar);
    }
  } else if (kind === "hamster") {
    for (let i = 0; i < 8; i += 1) {
      root.add(new THREE.Mesh(new THREE.TetrahedronGeometry(0.16, 0), additiveMat(new THREE.Color("#FFD84D"), 0.95)));
    }
    for (let i = 0; i < 3; i += 1) {
      root.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), additiveMat(new THREE.Color("#fff4b0"), 0.95)));
    }
  } else if (kind === "tanuki") {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 12, 1, true), additiveMat(new THREE.Color(color), 0.62));
    cone.position.y = 1.3;
    root.add(cone);
    for (let i = 0; i < 6; i += 1) root.add(makeClover());
  } else if (kind === "block") {
    for (let i = 0; i < 10; i += 1) {
      root.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), additiveMat(new THREE.Color("#ffe14a"), 0.95)));
    }
  } else {
    const count = kind === "spark" ? 8 : 12;
    for (let i = 0; i < count; i += 1) {
      root.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), additiveMat(new THREE.Color(color), 0.95)));
    }
  }
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) mesh.frustumCulled = false;
  });
  disableShadows(root);
  return { root, kind, age: 0, life: kind === "tanuki" ? 1.3 : 0.4, active: false, targetId: "" };
}

function makeDebuff(kind: "ice" | "leaf"): DebuffFx {
  const root = new THREE.Group();
  root.visible = false;
  if (kind === "ice") {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.09, 8, 28), additiveMat(new THREE.Color("#7ae7ff"), 0.9));
    ring.rotation.x = Math.PI / 2;
    root.add(ring);
    for (let i = 0; i < 6; i += 1) {
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), additiveMat(new THREE.Color("#d8f7ff"), 0.92));
      root.add(crystal);
    }
  } else {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 12, 1, true), additiveMat(new THREE.Color("#22E58B"), 0.58));
    cone.position.y = 1.3;
    root.add(cone);
    for (let i = 0; i < 6; i += 1) root.add(makeClover());
  }
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) mesh.frustumCulled = false;
  });
  disableShadows(root);
  return { root, kind, id: "", active: false };
}

function makeAcornFx(): AcornFx {
  const shot = makeAttackShot("hamster");
  const core = shot.root.children[0] as THREE.Mesh;
  const ribbon = shot.root.children[4] as THREE.Mesh;
  return { root: shot.root, core, ribbon };
}

function makeMeteorFx(): AcornFx {
  const root = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.6, 14, 12), additiveMat(new THREE.Color("#FFAA00"), 0.98));
  core.scale.set(1, 1.15, 1);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.52, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), additiveMat(new THREE.Color("#8a4b16"), 0.95));
  cap.position.y = 0.38;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 8, 1, true), additiveMat(new THREE.Color("#ff6a1a"), 0.78));
  flame.rotation.x = Math.PI / 2;
  flame.position.z = -0.95;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.06, 8, 18), additiveMat(new THREE.Color("#ffe14a"), 0.92));
  const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 4.4), additiveMat(new THREE.Color("#ffb347"), 0.8));
  ribbon.rotation.x = Math.PI / 2;
  ribbon.position.z = -2.3;
  root.add(core, cap, flame, ring, ribbon);
  disableShadows(root);
  return { root, core, ribbon };
}

export interface SkillVfx {
  unlockVideos: () => void;
  playCast: (pose: SkillCastPose, isLocalCaster: boolean) => void;
  playUltimate: (pose: SkillCastPose, isLocalCaster: boolean, duration: number) => void;
  playAttack: (cast: SkillAttackCast) => void;
  playHit: (hit: SkillHitFx) => void;
  syncAcorns: (shots: SkillAcornView[]) => void;
  syncProjectiles: (shots: SkillProjectileView[]) => void;
  syncDebuffs: (items: SkillDebuffView[]) => void;
  syncUltFx: (items: UltFxView[]) => void;
  syncMeteors: (shots: SkillAcornView[]) => void;
  update: (dt: number, camera: THREE.Camera, poseOf: (id: string) => SkillCastPose | null) => void;
  reset: () => void;
  dispose: () => void;
}

export function createSkillVfx(scene: THREE.Scene): SkillVfx {
  const poolHost = document.getElementById("skill-video-pool") ?? document.body;
  const videos = new Map<CharacterId, VideoSlot>();
  const acorns = new Map<string, AcornFx>();
  const bolts = new Map<string, AttackShot>();
  const meteors = new Map<string, AcornFx>();
  const ultFx = new Map<string, THREE.Group>();
  const shots: AttackShot[] = [];
  const hits: HitBurst[] = [];
  const debuffs = new Map<string, DebuffFx>();
  const cinematic = createCinematic();
  scene.add(cinematic.root);
  const flashes: RemoteFlash[] = [];
  let unlocked = false;
  let decoding: VideoSlot | null = null;
  let lastVideoUpload = 0;

  const ensureVideo = (characterId: CharacterId): VideoSlot => {
    const existing = videos.get(characterId);
    if (existing) return existing;
    const video = makeVideo(characterId);
    poolHost.append(video);
    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    const slot = { characterId, video, texture, busy: false };
    videos.set(characterId, slot);
    return slot;
  };

  (["bear", "hamster", "bull", "tanuki"] as const).forEach((id) => ensureVideo(id));

  const stopVideo = (slot: VideoSlot): void => {
    slot.busy = false;
    try {
      slot.video.pause();
      slot.video.currentTime = 0;
    } catch {
      /* 재생이 막혀도 이펙트는 계속한다. */
    }
  };

  const releaseVideo = (): void => {
    if (!cinematic.video) return;
    stopVideo(cinematic.video);
    cinematic.video = null;
    cinematic.material.uniforms.map.value = null;
    cinematic.billboard.visible = false;
    decoding = null;
  };

  const stopCinematic = (): void => {
    cinematic.active = false;
    cinematic.age = 0;
    cinematic.root.visible = false;
    releaseVideo();
  };

  const pauseIdleVideos = (keep: VideoSlot | null): void => {
    for (const slot of videos.values()) {
      if (keep && slot === keep) continue;
      if (!slot.video.paused) stopVideo(slot);
    }
  };

  const tryPlayGuardian = (characterId: CharacterId): void => {
    const slot = ensureVideo(characterId);
    pauseIdleVideos(slot);
    if (decoding && decoding !== slot) stopVideo(decoding);
    slot.busy = true;
    cinematic.video = slot;
    decoding = slot;
    cinematic.material.uniforms.map.value = slot.texture;
    try {
      slot.video.currentTime = 0;
    } catch {
      /* 시크가 실패해도 폴백 이펙트는 유지한다. */
    }
    const play = slot.video.play();
    if (play) {
      void play.catch(() => {
        releaseVideo();
      });
    }
  };

  const ensureFlash = (kartId: string): RemoteFlash => {
    const existing = flashes.find((flash) => flash.kartId === kartId);
    if (existing) return existing;
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.92, 28),
      additiveMat(new THREE.Color("#ffffff"), 0),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.visible = false;
    scene.add(mesh);
    const flash: RemoteFlash = { mesh, kartId, age: 0, active: false, color: new THREE.Color("#ffffff") };
    flashes.push(flash);
    return flash;
  };

  const refreshBolts = (seed: number): void => {
    const points = zigzagPoints(SKILL_VFX.lightningHeight, seed);
    writeLinePoints(cinematic.boltCore, points, BOLT_POINT_COUNT);
    writeLinePoints(cinematic.boltGlow, points, BOLT_POINT_COUNT);
    cinematic.skyBolts.forEach((line, index) => {
      const side = index === 1 ? -1 : 1;
      writeLinePoints(line, skyBranchPoints(side, seed + index), SKY_BOLT_POINT_COUNT);
    });
  };

  return {
    unlockVideos() {
      if (unlocked) return;
      unlocked = true;
      for (const slot of videos.values()) {
        const play = slot.video.play();
        if (!play) continue;
        void play.then(() => {
          slot.video.pause();
          try {
            slot.video.currentTime = 0;
          } catch {
            /* 잠금 해제 후 처음으로 되돌리지 못해도 레이스는 진행한다. */
          }
        }).catch(() => {
          unlocked = false;
        });
      }
    },
    playAttack(cast) {
      if (cast.characterId === "hamster") return;
      let shot = shots.find((item) => !item.active && item.kind === cast.characterId);
      if (!shot) {
        shot = makeAttackShot(cast.characterId);
        scene.add(shot.root);
        shots.push(shot);
      }
      shot.active = true;
      shot.age = 0;
      shot.life = cast.characterId === "bull" ? 0.55 : cast.characterId === "tanuki" ? 0.6 : 0.32;
      shot.casterId = cast.casterId;
      shot.targetId = cast.targetId;
      shot.x = cast.x;
      shot.y = cast.y;
      shot.z = cast.z;
      shot.tx = cast.tx;
      shot.ty = cast.ty;
      shot.tz = cast.tz;
      shot.dx = cast.dx;
      shot.dz = cast.dz;
      shot.root.visible = true;
      shot.root.position.set(cast.x, cast.y, cast.z);
      shot.root.rotation.y = Math.atan2(cast.dx, cast.dz);
    },
    playHit(hit) {
      const spawn = (kind: CharacterId | "block" | "spark", life: number): void => {
        let burst = hits.find((item) => !item.active && item.kind === kind);
        if (!burst) {
          burst = makeHitBurst(kind);
          scene.add(burst.root);
          hits.push(burst);
        }
        burst.active = true;
        burst.age = 0;
        burst.life = life;
        burst.targetId = hit.targetId;
        burst.root.visible = true;
        burst.root.position.set(hit.x, hit.y, hit.z);
      };
      if (hit.kind === "block") {
        spawn("block", 0.4);
        return;
      }
      spawn("spark", 0.35);
      if (hit.kind !== "spark") spawn(hit.kind, hit.kind === "bear" ? 0.6 : hit.kind === "tanuki" ? 1.3 : 0.45);
    },
    playUltimate(pose, isLocalCaster, duration) {
      if (!isLocalCaster) return;
      stopCinematic();
      const spec = getUltimate(pose.characterId);
      cinematic.characterId = pose.characterId;
      cinematic.kartId = pose.id;
      cinematic.color.set(spec.theme);
      cinematic.age = 0;
      cinematic.active = true;
      cinematic.ult = true;
      cinematic.ultLife = duration + ULTIMATE_VFX.fadeSec;
      cinematic.boltStamp = -1;
      cinematic.root.visible = true;
      cinematic.root.position.set(pose.x, pose.y, pose.z);
      cinematic.root.rotation.y = pose.yaw;
      tintMesh(cinematic.themeRing, cinematic.color);
      tryPlayGuardian(pose.characterId);
    },
    playCast(pose, isLocalCaster) {
      const spec = getUniqueSkill(pose.characterId);
      cinematic.ult = false;
      cinematic.ultLife = SKILL_VFX.total;
      if (!isLocalCaster) {
        const flash = ensureFlash(pose.id);
        flash.age = 0;
        flash.active = true;
        flash.color.set(spec.theme);
        flash.mesh.visible = true;
        flash.mesh.position.set(pose.x, pose.y + 0.18, pose.z);
        (flash.mesh.material as THREE.MeshBasicMaterial).color.copy(flash.color);
        return;
      }
      stopCinematic();
      cinematic.characterId = pose.characterId;
      cinematic.kartId = pose.id;
      cinematic.color.set(spec.theme);
      cinematic.age = 0;
      cinematic.active = true;
      cinematic.boltStamp = -1;
      cinematic.root.visible = true;
      cinematic.root.position.set(pose.x, pose.y, pose.z);
      cinematic.root.rotation.y = pose.yaw;
      tintMesh(cinematic.boltGlow, cinematic.color);
      for (const spike of cinematic.spikes) tintMesh(spike, cinematic.color);
      for (const bolt of cinematic.skyBolts) tintMesh(bolt, cinematic.color);
      for (const torus of cinematic.toruses) tintMesh(torus, cinematic.color);
      tintMesh(cinematic.exhaustL, cinematic.color);
      tintMesh(cinematic.exhaustR, cinematic.color);
      tintMesh(cinematic.rise, cinematic.color);
      tryPlayGuardian(pose.characterId);
    },
    syncAcorns(nextShots) {
      const live = new Set(nextShots.map((shot) => shot.id));
      for (const [id, fx] of acorns) {
        if (live.has(id)) continue;
        fx.root.visible = false;
      }
      for (const shot of nextShots) {
        let fx = acorns.get(shot.id);
        if (!fx) {
          fx = makeAcornFx();
          scene.add(fx.root);
          acorns.set(shot.id, fx);
        }
        fx.root.visible = true;
        fx.root.position.set(shot.x, shot.y + 0.72, shot.z);
        const dx = shot.dx ?? 0;
        const dz = shot.dz ?? 1;
        fx.root.rotation.y = Math.atan2(dx, dz);
        fx.ribbon.position.set(0, 0, -1.5);
        fx.ribbon.rotation.x = Math.PI / 2;
        fx.core.rotation.y += 0.2;
      }
    },
    syncProjectiles(nextShots) {
      const live = new Set(nextShots.map((shot) => shot.id));
      for (const [id, fx] of bolts) {
        if (live.has(id)) continue;
        fx.active = false;
        fx.root.visible = false;
      }
      for (const shot of nextShots) {
        let fx = bolts.get(shot.id);
        if (!fx || fx.kind !== shot.kind) {
          if (fx) fx.root.removeFromParent();
          fx = makeAttackShot(shot.kind);
          scene.add(fx.root);
          bolts.set(shot.id, fx);
        }
        fx.active = true;
        fx.age = shot.age;
        fx.root.visible = true;
        fx.root.position.set(shot.x, shot.y, shot.z);
        fx.root.rotation.y = Math.atan2(shot.dx, shot.dz);
        if (shot.kind === "bull") {
          const radius = Math.max(1.2, shot.radius);
          fx.root.children[0].scale.setScalar(radius);
          fx.root.children[1].scale.setScalar(radius);
          fx.root.children[2].scale.setScalar(radius * 0.96);
          const fade = Math.max(0, 1 - shot.age / 0.5);
          ((fx.root.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.62 * fade;
          ((fx.root.children[1] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.88 * fade;
          ((fx.root.children[2] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.8 * fade;
          fx.root.children[3].visible = shot.age < 0.45;
          const debris = fx.root.children[4];
          debris.children.forEach((child, index) => {
            const ang = (index / 12) * Math.PI * 2 + shot.age * 3;
            const dist = 0.5 + (radius - 1.2) * 0.85;
            child.position.set(Math.cos(ang) * dist, 0.35 + Math.sin(shot.age * 10 + index) * 1.1, Math.sin(ang) * dist);
          });
        } else if (shot.kind === "bear") {
          fx.root.position.y = shot.y + 0.85;
          fx.root.children[2].rotation.z += 0.35;
        } else if (shot.kind === "tanuki") {
          fx.root.rotation.y += shot.age * 8;
          const bands = fx.root.children[1];
          bands.rotation.y += 0.28;
          const leaves = fx.root.children[2];
          leaves.children.forEach((leaf, index) => {
            const ang = shot.age * 7 + index * ((Math.PI * 2) / 6);
            leaf.position.set(Math.cos(ang) * 1.35, 0.55 + (index % 3) * 0.55, Math.sin(ang) * 1.35);
            leaf.rotation.y = ang;
          });
        } else {
          fx.root.position.y = shot.y;
          fx.root.children[3].rotation.z += 0.4;
        }
      }
    },
    syncMeteors(nextShots) {
      const live = new Set(nextShots.map((shot) => shot.id));
      for (const [id, fx] of meteors) {
        if (live.has(id)) continue;
        fx.root.visible = false;
      }
      for (const shot of nextShots) {
        let fx = meteors.get(shot.id);
        if (!fx) {
          fx = makeMeteorFx();
          scene.add(fx.root);
          meteors.set(shot.id, fx);
        }
        fx.root.visible = true;
        fx.root.position.set(shot.x, shot.y, shot.z);
        fx.root.rotation.y = Math.atan2(shot.dx ?? 0, shot.dz ?? 1);
        fx.core.rotation.y += 0.25;
        fx.ribbon.position.set(0, 0, -2.3);
        fx.ribbon.rotation.x = Math.PI / 2;
      }
    },
    syncUltFx(items) {
      const live = new Set(items.map((item) => item.id));
      for (const [id, group] of ultFx) {
        if (live.has(id)) continue;
        group.visible = false;
      }
      for (const item of items) {
        let group = ultFx.get(item.id);
        if (group && group.userData.characterId !== item.characterId) {
          group.removeFromParent();
          ultFx.delete(item.id);
          group = undefined;
        }
        if (!group) {
          group = new THREE.Group();
          group.userData.characterId = item.characterId;
          const theme = getUltimate(item.characterId).theme;
          if (item.characterId === "bear") {
            const trail = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 10.5), additiveMat(new THREE.Color(theme), 0.78));
            trail.rotation.x = -Math.PI / 2;
            trail.position.z = -4.4;
            group.add(trail);
            for (let i = 0; i < 6; i += 1) {
              const shard = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.3, 5), additiveMat(new THREE.Color("#d8f7ff"), 0.88));
              const ang = (i / 6) * Math.PI * 2;
              shard.position.set(Math.cos(ang) * 1.5, 0.7, Math.sin(ang) * 1.5);
              group.add(shard);
            }
            const snowGeo = new THREE.BufferGeometry();
            const snowPos = new Float32Array(36 * 3);
            for (let i = 0; i < 36; i += 1) snowPos.set([(i % 6) * 0.35 - 0.9, 0.3 + (i % 5) * 0.22, -1.2 - (i % 7) * 0.45], i * 3);
            snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
            group.add(new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: theme, size: 0.2, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })));
          } else if (item.characterId === "hamster") {
            const wheel = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.16, 10, 32), additiveMat(new THREE.Color("#FFD84D"), 0.95));
            wheel.rotation.x = Math.PI / 2;
            wheel.position.y = 0.55;
            group.add(wheel);
            for (let i = 0; i < 8; i += 1) {
              const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.7), additiveMat(new THREE.Color("#fff4b0"), 0.9));
              const ang = (i / 8) * Math.PI * 2;
              spoke.position.set(Math.cos(ang) * 0.85, 0.55, Math.sin(ang) * 0.85);
              spoke.rotation.y = ang;
              group.add(spoke);
            }
            const sparkGeo = new THREE.BufferGeometry();
            const sparkPos = new Float32Array(24 * 3);
            for (let i = 0; i < 24; i += 1) {
              const ang = (i / 24) * Math.PI * 2;
              sparkPos.set([Math.cos(ang) * 1.9, 0.7 + (i % 3) * 0.25, Math.sin(ang) * 1.9], i * 3);
            }
            sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
            group.add(new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: "#fff4b0", size: 0.18, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })));
          } else if (item.characterId === "bull") {
            const lava = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 8.6), additiveMat(new THREE.Color("#FF4D2E"), 0.82));
            lava.rotation.x = -Math.PI / 2;
            lava.position.z = -3.6;
            group.add(lava);
            for (const side of [-1, 1]) {
              const horn = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.1, 7), additiveMat(new THREE.Color("#ff8a3a"), 0.9));
              horn.rotation.x = Math.PI / 2.3;
              horn.position.set(side * 0.75, 0.9, 1.5);
              group.add(horn);
            }
          } else {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(3.1, 5.4, 16, 1, true), additiveMat(new THREE.Color(theme), 0.7));
            cone.position.y = 2.2;
            group.add(cone);
            for (let i = 0; i < 6; i += 1) {
              const clover = makeClover();
              const ang = (i / 6) * Math.PI * 2;
              clover.position.set(Math.cos(ang) * 2.5, 1.2, Math.sin(ang) * 2.5);
              clover.scale.setScalar(1.35);
              group.add(clover);
            }
            for (let i = 0; i < 6; i += 1) {
              const comet = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 3.1), additiveMat(new THREE.Color("#7dffb4"), 0.82));
              const ang = (i / 6) * Math.PI * 2;
              comet.position.set(Math.cos(ang) * 2.8, 1.2, Math.sin(ang) * 2.8);
              comet.rotation.y = ang;
              group.add(comet);
            }
          }
          group.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (mesh.isMesh) mesh.frustumCulled = false;
          });
          disableShadows(group);
          scene.add(group);
          ultFx.set(item.id, group);
        }
        group.visible = true;
        group.position.set(item.x, item.y, item.z);
        group.rotation.y = item.yaw;
        group.rotation.y += item.characterId === "hamster" || item.characterId === "tanuki" ? performance.now() * 0.004 : 0;
      }
    },
    syncDebuffs(items) {
      const live = new Set(items.map((item) => `${item.kind}:${item.id}`));
      for (const [key, fx] of debuffs) {
        if (live.has(key)) continue;
        fx.active = false;
        fx.root.visible = false;
      }
      for (const item of items) {
        const key = `${item.kind}:${item.id}`;
        let fx = debuffs.get(key);
        if (!fx) {
          fx = makeDebuff(item.kind);
          scene.add(fx.root);
          debuffs.set(key, fx);
        }
        fx.active = true;
        fx.id = item.id;
        fx.root.visible = true;
        fx.root.position.set(item.x, item.y, item.z);
      }
    },
    update(dt, camera, poseOf) {
      for (const shot of shots) {
        if (!shot.active) continue;
        shot.age += dt;
        const u = Math.min(1, shot.age / Math.max(0.01, shot.life));
        if (shot.kind === "bear") {
          const x = shot.x + (shot.tx - shot.x) * u;
          const z = shot.z + (shot.tz - shot.z) * u;
          shot.root.position.set(x, shot.y + 0.7, z);
          shot.root.rotation.y = Math.atan2(shot.tx - shot.x, shot.tz - shot.z);
          shot.root.rotation.z += dt * 10;
        } else if (shot.kind === "bull") {
          const caster = poseOf(shot.casterId);
          if (caster) shot.root.position.set(caster.x, caster.y, caster.z);
          const radius = 1 + u * 9;
          shot.root.children[0].scale.setScalar(radius);
          shot.root.children[1].scale.setScalar(radius);
          shot.root.children[2].scale.setScalar(radius * 0.92);
          (shot.root.children[0] as THREE.Mesh).material = (shot.root.children[0] as THREE.Mesh).material;
          ((shot.root.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.62 * (1 - u);
          ((shot.root.children[1] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - u);
          ((shot.root.children[2] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - u);
          ((shot.root.children[3] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = shot.age < 0.18 ? 0.9 : 0;
          const debris = shot.root.children[4];
          debris.children.forEach((child, index) => {
            const ang = (index / 16) * Math.PI * 2;
            const dist = 0.6 + u * 8.4;
            child.position.set(Math.cos(ang) * dist, 0.3 + Math.sin(u * Math.PI) * (1.4 + (index % 3) * 0.3), Math.sin(ang) * dist);
          });
        } else {
          const target = shot.targetId ? poseOf(shot.targetId) : null;
          const tx = target?.x ?? shot.tx;
          const ty = target?.y ?? shot.ty;
          const tz = target?.z ?? shot.tz;
          const x = shot.x + (tx - shot.x) * u;
          const z = shot.z + (tz - shot.z) * u;
          const y = shot.y + (ty - shot.y) * u + Math.sin(u * Math.PI) * 2.4;
          shot.root.position.set(x, y, z);
          shot.root.rotation.y += dt * 9;
          shot.root.children[2]?.children.forEach((leaf, index) => {
            const ang = shot.age * 8 + index;
            leaf.position.set(Math.cos(ang) * 1.1, 0.6 + (index % 3) * 0.4, Math.sin(ang) * 1.1);
          });
        }
        if (shot.age >= shot.life) {
          shot.active = false;
          shot.root.visible = false;
        }
      }
      for (const burst of hits) {
        if (!burst.active) continue;
        burst.age += dt;
        const pose = burst.targetId ? poseOf(burst.targetId) : null;
        if (pose) burst.root.position.set(pose.x, pose.y, pose.z);
        const u = Math.min(1, burst.age / burst.life);
        burst.root.children.forEach((child, index) => {
          const ang = (index / Math.max(1, burst.root.children.length)) * Math.PI * 2 + burst.age * 6;
          if (burst.kind === "bear") {
            const dist = 0.55 + (index % 3) * 0.22;
            child.position.set(Math.cos(ang) * dist, 0.2 + u * 1.7, Math.sin(ang) * dist);
          } else if (burst.kind === "tanuki" && index === 0) {
            child.rotation.y += dt * 8;
          } else {
            const dist = 0.3 + u * (burst.kind === "tanuki" ? 1.6 : 1.8);
            child.position.set(Math.cos(ang) * dist, 0.4 + u * 1.1, Math.sin(ang) * dist);
          }
          const mesh = child as THREE.Mesh;
          if (mesh.material && "opacity" in mesh.material) (mesh.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - u);
        });
        if (burst.age >= burst.life) {
          burst.active = false;
          burst.root.visible = false;
        }
      }
      for (const fx of debuffs.values()) {
        if (!fx.active) continue;
        fx.root.rotation.y += dt * (fx.kind === "ice" ? 5.5 : 7.2);
        fx.root.children.forEach((child, index) => {
          if (index === 0) return;
          const ang = fx.root.rotation.y * 1.4 + index;
          child.position.set(Math.cos(ang) * 1.15, fx.kind === "ice" ? 0.28 : 0.7 + (index % 3) * 0.35, Math.sin(ang) * 1.15);
        });
      }
      for (const flash of flashes) {
        if (!flash.active) continue;
        flash.age += dt;
        const pose = poseOf(flash.kartId);
        if (pose) flash.mesh.position.set(pose.x, pose.y + 0.18, pose.z);
        const u = Math.min(1, flash.age / SKILL_VFX.remoteFlash);
        flash.mesh.scale.setScalar(0.7 + u * 2.4);
        (flash.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - u);
        if (flash.age >= SKILL_VFX.remoteFlash) {
          flash.active = false;
          flash.mesh.visible = false;
        }
      }

      if (!cinematic.active) return;
      const pose = poseOf(cinematic.kartId);
      cinematic.age += dt;
      if (pose) {
        cinematic.root.position.set(pose.x, pose.y, pose.z);
        cinematic.root.rotation.y = pose.yaw;
      }
      const t = cinematic.age;
      const holdEnd = cinematic.ult ? Math.max(0.2, cinematic.ultLife - ULTIMATE_VFX.fadeSec) : SKILL_VFX.holdEnd;
      const total = cinematic.ult ? cinematic.ultLife : SKILL_VFX.total;
      const fade = t < holdEnd ? 1 : Math.max(0, 1 - (t - holdEnd) / Math.max(0.01, total - holdEnd));
      cinematic.goldRing.rotation.z += dt * 4.2;
      cinematic.themeRing.rotation.z -= dt * 3.4;
      cinematic.goldRing.position.y = cinematic.ult ? 2.4 : 0;
      cinematic.themeRing.position.y = cinematic.ult ? 2.7 : 0;
      (cinematic.goldRing.material as THREE.MeshBasicMaterial).opacity = cinematic.ult ? 0.85 * fade : 0;
      (cinematic.themeRing.material as THREE.MeshBasicMaterial).opacity = cinematic.ult ? 0.75 * fade : 0;
      const boltOn = t <= SKILL_VFX.lightningEnd;
      if (boltOn) {
        const stamp = Math.floor(t / SKILL_VFX.lightningRefresh);
        if (stamp !== cinematic.boltStamp) {
          cinematic.boltStamp = stamp;
          refreshBolts(stamp + 1.7);
        }
      }
      const boltFade = boltOn ? 1 - t / SKILL_VFX.lightningEnd : 0;
      (cinematic.boltCore.material as THREE.LineBasicMaterial).opacity = boltOn ? 0.98 * boltFade : 0;
      (cinematic.boltGlow.material as THREE.LineBasicMaterial).opacity = boltOn ? 0.82 * boltFade : 0;

      const spikeOn = t <= SKILL_VFX.spikeEnd;
      const spikeU = Math.min(1, t / SKILL_VFX.spikeEnd);
      cinematic.spikes.forEach((spike, index) => {
        const reach = 0.6 + spikeU * 3.4;
        const ang = (index / cinematic.spikes.length) * Math.PI * 2;
        spike.position.set(Math.cos(ang) * reach, 0.22, Math.sin(ang) * reach);
        spike.scale.set(1, 0.45 + spikeU * 1.15, 1);
        (spike.material as THREE.MeshBasicMaterial).opacity = spikeOn ? 0.88 * (1 - spikeU) : 0;
      });

      const skyFlash = (t >= 0.15 && t <= 0.28) || (t >= 0.55 && t <= 0.68);
      cinematic.skyBolts.forEach((line, index) => {
        (line.material as THREE.LineBasicMaterial).opacity = skyFlash ? (index === 1 ? 0.55 : 0.82) : 0;
      });

      const whirl = t >= SKILL_VFX.whirlStart && t <= SKILL_VFX.total;
      cinematic.toruses[0].rotation.z += dt * 5.8;
      cinematic.toruses[1].rotation.z -= dt * 4.4;
      cinematic.toruses[0].position.y = 0.16;
      cinematic.toruses[1].position.y = 0.26;
      (cinematic.toruses[0].material as THREE.MeshBasicMaterial).opacity = whirl ? 0.8 * fade : 0;
      (cinematic.toruses[1].material as THREE.MeshBasicMaterial).opacity = whirl ? 0.62 * fade : 0;

      cinematic.exhaustL.position.set(-0.62, 0.28, -2.85);
      cinematic.exhaustR.position.set(0.62, 0.28, -2.85);
      cinematic.exhaustL.rotation.x = Math.PI / 2.15;
      cinematic.exhaustR.rotation.x = Math.PI / 2.15;
      (cinematic.exhaustL.material as THREE.MeshBasicMaterial).opacity = whirl ? 0.78 * fade : 0;
      (cinematic.exhaustR.material as THREE.MeshBasicMaterial).opacity = whirl ? 0.78 * fade : 0;

      const riseAttr = cinematic.rise.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < 28; i += 1) {
        const u = (t * 0.85 + i * 0.07) % 1;
        const ang = i * 0.9;
        riseAttr.setXYZ(i, Math.cos(ang) * 0.35 * (1 - u), 0.4 + u * (SKILL_VFX.guardianY - 0.2), Math.sin(ang) * 0.35 * (1 - u));
      }
      riseAttr.needsUpdate = true;
      (cinematic.rise.material as THREE.PointsMaterial).opacity = whirl ? 0.7 * fade : 0;

      const showGuardian = Boolean(cinematic.video) && t >= SKILL_VFX.guardianStart;
      cinematic.billboard.visible = showGuardian;
      if (showGuardian) {
        let scale = 1;
        if (t < SKILL_VFX.guardianPopEnd) {
          const u = (t - SKILL_VFX.guardianStart) / (SKILL_VFX.guardianPopEnd - SKILL_VFX.guardianStart);
          scale = u < 0.7 ? 0.2 + (1.12 - 0.2) * (u / 0.7) : 1.12 - 0.12 * ((u - 0.7) / 0.3);
        }
        const rise = t > SKILL_VFX.holdEnd ? (t - SKILL_VFX.holdEnd) * 1.6 : 0;
        const widthScale = cinematic.ult ? ULTIMATE_VFX.guardianWidth / SKILL_VFX.guardianWidth : 1;
        cinematic.billboard.scale.setScalar(Math.max(0.01, scale * widthScale));
        cinematic.billboard.position.set(0, (cinematic.ult ? ULTIMATE_VFX.guardianY : SKILL_VFX.guardianY) + rise, 0);
        cinematic.billboard.lookAt(camera.position);
        const opacity = t < SKILL_VFX.holdEnd ? SKILL_VFX.guardianMaxOpacity : SKILL_VFX.guardianMaxOpacity * fade;
        cinematic.material.uniforms.opacity.value = opacity;
        if (cinematic.video) {
          if (cinematic.video.video.paused) {
            const play = cinematic.video.video.play();
            if (play) void play.catch(() => undefined);
          }
          const now = performance.now();
          if (now - lastVideoUpload >= 36) {
            cinematic.video.texture.needsUpdate = true;
            lastVideoUpload = now;
          }
        }
      } else if (t >= total && cinematic.video && !cinematic.video.video.paused) {
        cinematic.video.video.pause();
      }
      if (t >= total) stopCinematic();
    },
    reset() {
      stopCinematic();
      for (const flash of flashes) {
        flash.active = false;
        flash.mesh.visible = false;
      }
      for (const shot of shots) {
        shot.active = false;
        shot.root.visible = false;
      }
      for (const burst of hits) {
        burst.active = false;
        burst.root.visible = false;
      }
      for (const fx of debuffs.values()) {
        fx.active = false;
        fx.root.visible = false;
      }
      this.syncAcorns([]);
      this.syncProjectiles([]);
      this.syncMeteors([]);
      this.syncUltFx([]);
    },
    dispose() {
      this.reset();
      cinematic.root.removeFromParent();
      cinematic.material.dispose();
      for (const flash of flashes) {
        flash.mesh.removeFromParent();
        flash.mesh.geometry.dispose();
        (flash.mesh.material as THREE.Material).dispose();
      }
      flashes.length = 0;
      for (const shot of shots) shot.root.removeFromParent();
      shots.length = 0;
      for (const burst of hits) burst.root.removeFromParent();
      hits.length = 0;
      for (const fx of acorns.values()) fx.root.removeFromParent();
      acorns.clear();
      for (const fx of bolts.values()) fx.root.removeFromParent();
      bolts.clear();
      for (const fx of meteors.values()) fx.root.removeFromParent();
      meteors.clear();
      for (const group of ultFx.values()) group.removeFromParent();
      ultFx.clear();
      for (const fx of debuffs.values()) fx.root.removeFromParent();
      debuffs.clear();
      for (const slot of videos.values()) {
        slot.texture.dispose();
        slot.video.pause();
        slot.video.removeAttribute("src");
        slot.video.load();
        slot.video.remove();
      }
      videos.clear();
    },
  };
}
