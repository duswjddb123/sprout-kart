import { isLowPowerGpu } from "./thermal";
import * as THREE from "three";
import { BRAKE_GUARD_SPARK_SEC, BULL_A_HALF_M, KART_BODY_WIDTH, SKILL_MUZZLE_SEC, SKILL_SIDE_FORWARD, SKILL_SIDE_OUTSET, SKILL_SIDE_Y, SKILL_VFX, ULTIMATE_VFX, getUltimate, getUniqueSkill, type CharacterId } from "../config/constants";
import { CIRCLE_ALPHA_MAP, FLAME_ALPHA_MAP } from "../vfx/alphaMaps";
import { applyEmissiveNoise, applyVfxNoise, getSparkTexture, type VfxNoiseMode } from "../utils/vfxNoise";
import { applyCharacterNoise, characterNoiseOf, styleCharacterVfx } from "../vfx/characterVfx";
import { createSkillImpactVfx } from "../vfx/skillImpactVfx";
import { sharedGeometry } from "./gpuResources";

export interface SkillCastPose {
  id: string;
  characterId: CharacterId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  dx?: number;
  dz?: number;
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
  approach?: number;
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
  kind: CharacterId | "block" | "spark" | "guard";
  tint?: CharacterId;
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

export interface SkillTelegraphView {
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
}

interface TelegraphFx {
  characterId: CharacterId;
  casterRoot: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  chargeCore: THREE.Mesh;
  chargeShell: THREE.Mesh;
  beam: THREE.Mesh;
  arcs: THREE.Line[];
  targetRoot: THREE.Group;
  targetRing: THREE.Mesh;
  targetCross: THREE.Group;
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

const zigzagScratch = Array.from({ length: 12 }, () => new THREE.Vector3());
const skyBranchScratch = Array.from({ length: 4 }, () => new THREE.Vector3());

function zigzagPoints(height: number, seed: number): THREE.Vector3[] {
  const points = zigzagScratch;
  const steps = 11;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const y = height * (1 - t);
    const wobble = i === 0 || i === steps ? 0 : Math.sin(seed * 7.1 + i * 1.7) * 0.72;
    const depth = i === 0 || i === steps ? 0 : Math.cos(seed * 5.3 + i * 1.3) * 0.48;
    points[i].set(wobble, y, depth);
  }
  return points;
}

function skyBranchPoints(side: number, seed: number): THREE.Vector3[] {
  const x0 = side * (12 + (seed % 3) * 2);
  skyBranchScratch[0].set(x0, 16.5, -3.2);
  skyBranchScratch[1].set(x0 + side * 1.4, 13.2, -1.6);
  skyBranchScratch[2].set(x0 - side * 0.8, 10.4, -2.4);
  skyBranchScratch[3].set(x0 + side * 1.1, 7.6, -1.1);
  return skyBranchScratch;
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

function skillGeo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  return sharedGeometry(`skill:${key}`, make);
}

function releaseFx(root: THREE.Object3D): void {
  root.removeFromParent();
  root.visible = false;
}

function hdrColor(hex: string, boost = 2.6): THREE.Color {
  return new THREE.Color(hex).multiplyScalar(boost);
}

function makeFadeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 4, 32, 32, 31);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.55, "rgba(255,255,255,0.55)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

const SKILL_FADE_MAP = makeFadeTexture();

function additiveMat(color: THREE.Color, opacity: number, flame = false, mode?: VfxNoiseMode): THREE.MeshBasicMaterial {
  return applyVfxNoise(new THREE.MeshBasicMaterial({
    color,
    map: flame ? FLAME_ALPHA_MAP : CIRCLE_ALPHA_MAP,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  }), mode ?? (flame ? "flow" : "swirl"));
}

function additivePlaneMat(color: THREE.Color, opacity: number, flame = false): THREE.MeshBasicMaterial {
  return applyVfxNoise(new THREE.MeshBasicMaterial({
    color,
    map: flame ? FLAME_ALPHA_MAP : SKILL_FADE_MAP,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  }), "flow");
}

const ARC_SEGMENTS = 9;

function makeArcLine(color: THREE.Color, opacity = 0.95): THREE.Line {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ARC_SEGMENTS * 3), 3));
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
  return line;
}

function updateTailArc(line: THREE.Line, length: number, spread: number, seed: number): void {
  const attr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < ARC_SEGMENTS; i += 1) {
    const u = i / (ARC_SEGMENTS - 1);
    const amp = i === 0 ? 0 : spread * (0.35 + u * 0.85);
    const jx = Math.sin(seed * 13.7 + i * 2.9) * amp;
    const jy = Math.cos(seed * 11.3 + i * 3.4) * amp * 0.75;
    attr.setXYZ(i, jx, jy, -u * length);
  }
  attr.needsUpdate = true;
}

function updateHelixArc(line: THREE.Line, radius0: number, radius1: number, height: number, turns: number, phase: number): void {
  const attr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < ARC_SEGMENTS; i += 1) {
    const u = i / (ARC_SEGMENTS - 1);
    const r = radius0 + (radius1 - radius0) * u;
    const ang = phase + u * Math.PI * 2 * turns;
    const jag = i === 0 || i === ARC_SEGMENTS - 1 ? 0 : Math.sin(phase * 3.7 + i * 4.1) * 0.16;
    attr.setXYZ(i, Math.cos(ang) * (r + jag), u * height, Math.sin(ang) * (r + jag));
  }
  attr.needsUpdate = true;
}

function updateCageArc(line: THREE.Line, radius: number, axis: number, seed: number): void {
  const attr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < ARC_SEGMENTS; i += 1) {
    const ang = (i / (ARC_SEGMENTS - 1)) * Math.PI * 2 + seed * 2.4;
    const jag = 1 + Math.sin(seed * 17 + i * 3.3) * 0.22;
    const c = Math.cos(ang) * radius * jag;
    const s = Math.sin(ang) * radius * jag;
    if (axis === 0) attr.setXYZ(i, c, s, Math.sin(ang * 2 + seed) * 0.18);
    else if (axis === 1) attr.setXYZ(i, c, Math.cos(ang * 2 + seed) * 0.18, s);
    else attr.setXYZ(i, Math.sin(ang * 2 + seed) * 0.18, c, s);
  }
  attr.needsUpdate = true;
}

function createCinematic(): CinematicSet {
  const root = new THREE.Group();
  const color = new THREE.Color("#ffffff");
  const boltCore = makeBoltLine(new THREE.Color("#ffffff"), 0);
  const boltGlow = makeBoltLine(color, 0);
  const spikes = Array.from({ length: 6 }, (_, index) => {
    const spike = new THREE.Mesh(skillGeo("PlaneGeometry:0.42,1.8", () => new THREE.PlaneGeometry(0.42, 1.8)), additivePlaneMat(color, 0, true));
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
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    line.frustumCulled = false;
    writeLinePoints(line, skyBranchPoints(index === 1 ? -1 : 1, index + 1), SKY_BOLT_POINT_COUNT);
    return line;
  });
  const toruses = [2.35, 3.55].map((radius) => {
    const torus = new THREE.Mesh(skillGeo(`TorusGeometry:${radius},0.07,6,32`, () => new THREE.TorusGeometry(radius, 0.07, 6, 32)), additiveMat(color, 0));
    torus.rotation.x = Math.PI / 2;
    torus.frustumCulled = false;
    return torus;
  });
  const exhaustL = new THREE.Mesh(skillGeo("PlaneGeometry:0.22,4.6", () => new THREE.PlaneGeometry(0.22, 4.6)), additivePlaneMat(color, 0));
  const exhaustR = new THREE.Mesh(skillGeo("PlaneGeometry:0.22,4.6", () => new THREE.PlaneGeometry(0.22, 4.6)), additivePlaneMat(color, 0));
  exhaustL.frustumCulled = false;
  exhaustR.frustumCulled = false;
  const riseGeo = new THREE.BufferGeometry();
  const risePos = new Float32Array(28 * 3);
  riseGeo.setAttribute("position", new THREE.BufferAttribute(risePos, 3));
  const rise = new THREE.Points(
    riseGeo,
    new THREE.PointsMaterial({
      color,
      map: getSparkTexture(),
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
  const billboard = new THREE.Mesh(skillGeo("PlaneGeometry:SKILL_VFX.guardianWidth,SKILL_VFX.guardianWidth*1.12", () => new THREE.PlaneGeometry(SKILL_VFX.guardianWidth, SKILL_VFX.guardianWidth * 1.12)), material);
  billboard.frustumCulled = false;
  billboard.visible = false;
  const goldRing = new THREE.Mesh(skillGeo("TorusGeometry:2.6,0.08,8,36", () => new THREE.TorusGeometry(2.6, 0.08, 8, 36)), additiveMat(new THREE.Color("#ffe14a"), 0));
  const themeRing = new THREE.Mesh(skillGeo("TorusGeometry:3.05,0.07,8,36", () => new THREE.TorusGeometry(3.05, 0.07, 8, 36)), additiveMat(color, 0));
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
  kind: CharacterId | "block" | "spark" | "guard";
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

function makeClover(scale = 1): THREE.Group {
  const clover = new THREE.Group();
  const leafMat = additiveMat(hdrColor("#28ff96", 2.5), 0.95);
  const coreMat = additiveMat(hdrColor("#e8fff2", 3.0), 0.95);
  for (let i = 0; i < 4; i += 1) {
    const lobe = new THREE.Mesh(skillGeo(`SphereGeometry:clover-lobe:${scale}`, () => new THREE.SphereGeometry(0.22 * scale, 8, 6)), leafMat);
    lobe.scale.set(1.1, 0.38, 1.1);
    const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    lobe.position.set(Math.cos(ang) * 0.21 * scale, 0, Math.sin(ang) * 0.21 * scale);
    clover.add(lobe);
  }
  const center = new THREE.Mesh(skillGeo(`OctahedronGeometry:clover-core:${scale}`, () => new THREE.OctahedronGeometry(0.11 * scale, 0)), coreMat);
  clover.add(center);
  return clover;
}

function makeAttackShot(kind: CharacterId): AttackShot {
  const root = new THREE.Group();
  root.visible = false;
  if (kind === "bear") {
    // 3.6m Giant HDR Blue Ice Spear + Blinding White Core + Frost Ground Wave + Spiral Cold Lightning
    const spear = new THREE.Mesh(skillGeo("ConeGeometry:0.72,4.2,14", () => new THREE.ConeGeometry(0.72, 4.2, 14)), additiveMat(hdrColor("#52e0ff", 2.5), 0.94, true));
    spear.rotation.x = Math.PI / 2;
    spear.position.z = 0.35;
    const innerCore = new THREE.Mesh(skillGeo("ConeGeometry:0.28,3.2,12", () => new THREE.ConeGeometry(0.28, 3.2, 12)), additiveMat(hdrColor("#ffffff", 3.4), 0.98, true));
    innerCore.rotation.x = Math.PI / 2;
    innerCore.position.z = 0.42;
    const ring = new THREE.Mesh(skillGeo("TorusGeometry:0.88,0.09,8,24", () => new THREE.TorusGeometry(0.88, 0.09, 8, 24)), additiveMat(hdrColor("#baf4ff", 2.8), 0.92));
    const ringB = new THREE.Mesh(skillGeo("TorusGeometry:1.18,0.06,8,24", () => new THREE.TorusGeometry(1.18, 0.06, 8, 24)), additiveMat(hdrColor("#38d9ff", 2.5), 0.85));
    ringB.rotation.x = Math.PI / 3;
    const trail = new THREE.Mesh(skillGeo("PlaneGeometry:1.65,5.2", () => new THREE.PlaneGeometry(1.65, 5.2)), additivePlaneMat(hdrColor("#38d9ff", 2.3), 0.72));
    trail.rotation.x = -Math.PI / 2;
    trail.position.set(0, -0.68, -2.1);
    const arcs = new THREE.Group();
    arcs.add(makeArcLine(hdrColor("#ffffff", 3.3), 0.95), makeArcLine(hdrColor("#4fe3ff", 2.8), 0.92));
    const fins = new THREE.Group();
    for (let i = 0; i < 4; i += 1) {
      const fin = new THREE.Mesh(skillGeo("SphereGeometry:0.22,10,8", () => new THREE.SphereGeometry(0.22, 10, 8)), additiveMat(hdrColor("#dffaff", 2.8), 0.9));
      const ang = (i / 4) * Math.PI * 2;
      fin.scale.set(0.45, 0.45, 1.9);
      fin.position.set(Math.cos(ang) * 0.55, Math.sin(ang) * 0.55, -0.6);
      fins.add(fin);
    }
    root.add(spear, innerCore, ring, trail, ringB, arcs, fins);
  } else if (kind === "bull") {
    // Expanding HDR Magma Hemisphere Dome (1m -> 12m) + Dual Flame Rings + Giant Twin Horns + Lava Lightning & Sparks
    const dome = new THREE.Mesh(
      skillGeo("SphereGeometry:1,24,14,0,Math.PI*2,0,Math.PI/2", () => new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2)),
      additiveMat(hdrColor("#ff3318", 2.4), 0.68),
    );
    const ringA = new THREE.Mesh(skillGeo("RingGeometry:0.8,1.08,40", () => new THREE.RingGeometry(0.8, 1.08, 40)), additiveMat(hdrColor("#ff9a22", 2.9), 0.94, false, "radial"));
    const ringB = new THREE.Mesh(skillGeo("RingGeometry:1.04,1.34,40", () => new THREE.RingGeometry(1.04, 1.34, 40)), additiveMat(hdrColor("#fff27a", 3.2), 0.9, false, "radial"));
    ringA.rotation.x = -Math.PI / 2;
    ringB.rotation.x = -Math.PI / 2;
    const horns = new THREE.Group();
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(skillGeo("ConeGeometry:0.44,3.2,14", () => new THREE.ConeGeometry(0.44, 3.2, 14)), additiveMat(hdrColor("#ff4d26", 2.8), 0.95, true));
      horn.rotation.x = Math.PI / 2.35;
      horn.rotation.z = side * 0.52;
      horn.position.set(side * 1.05, 1.15, 1.65);
      const hornCore = new THREE.Mesh(skillGeo("ConeGeometry:0.2,2.7,12", () => new THREE.ConeGeometry(0.2, 2.7, 12)), additiveMat(hdrColor("#fff0b8", 3.3), 0.95, true));
      hornCore.rotation.copy(horn.rotation);
      hornCore.position.copy(horn.position);
      horns.add(horn, hornCore);
    }
    const debris = new THREE.Group();
    for (let i = 0; i < 16; i += 1) {
      const bit = new THREE.Mesh(
        skillGeo("SphereGeometry:0.22,8,6", () => new THREE.SphereGeometry(0.22, 8, 6)),
        additiveMat(hdrColor(i % 2 ? "#ffd04d" : "#ff451f", 2.8), 0.95),
      );
      debris.add(bit);
    }
    const flashCore = new THREE.Mesh(
      skillGeo("SphereGeometry:0.55,16,12,0,Math.PI*2,0,Math.PI/2", () => new THREE.SphereGeometry(0.55, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
      additiveMat(hdrColor("#fff6cc", 3.5), 0.9),
    );
    const arcs = new THREE.Group();
    for (let i = 0; i < 6; i += 1) {
      arcs.add(makeArcLine(hdrColor(i % 2 === 0 ? "#fff3a8" : "#ff6b2b", 3.1), 0.95));
    }
    const wings = new THREE.Group();
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(
        skillGeo("TorusGeometry:1.15,0.11,8,22,Math.PI*0.92", () => new THREE.TorusGeometry(1.15, 0.11, 8, 22, Math.PI * 0.92)),
        additiveMat(hdrColor(side < 0 ? "#ff4d2e" : "#ffb347", 2.9), 0.92),
      );
      wing.rotation.x = Math.PI / 2;
      wing.rotation.z = side * 0.85;
      wing.position.set(side * 1.55, 0.55, 0.35);
      const stream = new THREE.Mesh(
        skillGeo("ConeGeometry:0.28,2.4,14", () => new THREE.ConeGeometry(0.28, 2.4, 14)),
        additiveMat(hdrColor("#ff6a2a", 2.7), 0.88, true),
      );
      stream.rotation.z = side * (Math.PI / 2);
      stream.position.set(side * 1.85, 0.62, 0.2);
      wings.add(wing, stream);
    }
    const square = new THREE.Mesh(
      skillGeo("RingGeometry:0.92,1.02,4", () => new THREE.RingGeometry(0.92, 1.02, 4)),
      additiveMat(hdrColor("#ff7a2a", 3.0), 0.92, false, "radial"),
    );
    square.rotation.x = -Math.PI / 2;
    square.rotation.z = Math.PI / 4;
    square.position.y = 0.08;
    root.add(dome, ringA, ringB, horns, debris, flashCore, arcs, wings, square);
  } else if (kind === "tanuki") {
    // Vivid 3.5m 3D Emerald Mini-Tornado + Bright White-Mint Inner Vortex + 6 Large 4-Leaf Clovers + Helical Wind Arcs
    const cone = new THREE.Mesh(skillGeo("ConeGeometry:2.15,3.8,16,1,true", () => new THREE.ConeGeometry(2.15, 3.8, 16, 1, true)), additiveMat(hdrColor("#18f295", 2.4), 0.78, false, "vortex"));
    cone.position.y = 1.75;
    const bands = new THREE.Group();
    for (let i = 0; i < 4; i += 1) {
      const band = new THREE.Mesh(
        skillGeo(`TorusGeometry:tanuki-band:${i}`, () => new THREE.TorusGeometry(0.68 + i * 0.34, 0.09, 8, 26)),
        additiveMat(hdrColor(i % 2 === 0 ? "#b8ffe0" : "#34ff9e", 2.8), 0.92),
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.45 + i * 0.78;
      bands.add(band);
    }
    const leaves = new THREE.Group();
    for (let i = 0; i < 6; i += 1) leaves.add(makeClover(1.75));
    const innerCone = new THREE.Mesh(skillGeo("ConeGeometry:0.95,3.3,14,1,true", () => new THREE.ConeGeometry(0.95, 3.3, 14, 1, true)), additiveMat(hdrColor("#e2fff0", 3.1), 0.74, false, "vortex"));
    innerCone.position.y = 1.72;
    const arcs = new THREE.Group();
    arcs.add(makeArcLine(hdrColor("#ffffff", 3.2), 0.95), makeArcLine(hdrColor("#5effb3", 2.9), 0.92));
    const trail = new THREE.Mesh(skillGeo("PlaneGeometry:1.15,4.6", () => new THREE.PlaneGeometry(1.15, 4.6)), additivePlaneMat(hdrColor("#34ff9e", 2.5), 0.78));
    trail.rotation.x = Math.PI / 2;
    trail.position.set(0, 0.55, -2.15);
    root.add(cone, bands, leaves, innerCone, arcs, trail);
  } else {
    // Large 3D Golden Acorn (Brown Cap + HDR Gold Body + White Core + Crossed Plasma Rings + 3 Crackling Orange Lightning Tails)
    const body = new THREE.Mesh(skillGeo("SphereGeometry:0.82,16,12", () => new THREE.SphereGeometry(0.82, 16, 12)), additiveMat(hdrColor("#ffb800", 2.6), 0.96));
    body.scale.set(1, 1.16, 1);
    const cap = new THREE.Mesh(
      skillGeo("SphereGeometry:0.62,14,10,0,Math.PI*2,0,Math.PI*0.52", () => new THREE.SphereGeometry(0.62, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)),
      applyEmissiveNoise(new THREE.MeshStandardMaterial({ color: 0x7c3f12, emissive: 0x4a2206, emissiveIntensity: 0.75, roughness: 0.42, metalness: 0.2 }), 0xffa040, 0.25, 1.2, 4),
    );
    cap.position.y = 0.4;
    const stem = new THREE.Mesh(
      skillGeo("CylinderGeometry:0.08,0.11,0.38,10", () => new THREE.CylinderGeometry(0.08, 0.11, 0.38, 10)),
      new THREE.MeshStandardMaterial({ color: 0x5a2d0c, emissive: 0x3b1b05, emissiveIntensity: 0.6, roughness: 0.5, transparent: true, depthWrite: false }),
    );
    stem.position.y = 0.92;
    const ring = new THREE.Mesh(skillGeo("TorusGeometry:0.96,0.08,8,22", () => new THREE.TorusGeometry(0.96, 0.08, 8, 22)), additiveMat(hdrColor("#fff08a", 3.0), 0.94));
    const trail = new THREE.Mesh(skillGeo("PlaneGeometry:0.76,4.4", () => new THREE.PlaneGeometry(0.76, 4.4)), additivePlaneMat(hdrColor("#ff8811", 2.6), 0.84));
    trail.rotation.x = Math.PI / 2;
    trail.position.z = -2.25;
    const whiteCore = new THREE.Mesh(skillGeo("SphereGeometry:0.42,12,10", () => new THREE.SphereGeometry(0.42, 12, 10)), additiveMat(hdrColor("#ffffff", 3.5), 0.98));
    const ringCross = new THREE.Mesh(skillGeo("TorusGeometry:1.08,0.06,8,22", () => new THREE.TorusGeometry(1.08, 0.06, 8, 22)), additiveMat(hdrColor("#ff9922", 2.8), 0.88));
    ringCross.rotation.y = Math.PI / 2.6;
    const arcs = new THREE.Group();
    arcs.add(
      makeArcLine(hdrColor("#fff6b8", 3.3), 0.98),
      makeArcLine(hdrColor("#ff8c1a", 3.0), 0.95),
      makeArcLine(hdrColor("#ffd24d", 2.9), 0.92),
    );
    root.add(body, cap, stem, ring, trail, whiteCore, ringCross, arcs);
  }
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) mesh.frustumCulled = false;
  });
  disableShadows(root);
  styleCharacterVfx(root, kind);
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

function particleGeo(radius: number): THREE.SphereGeometry {
  return skillGeo(`particle:${radius}`, () => new THREE.SphereGeometry(radius, 6, 4));
}
const SKILL_LITE = isLowPowerGpu();
function particleCount(full: number): number {
  return SKILL_LITE ? Math.max(4, Math.ceil(full * 0.5)) : full;
}

function makeSideMuzzle(): {
  root: THREE.Group;
  ring: THREE.Mesh;
  sparks: THREE.Mesh[];
  age: number;
  active: boolean;
} {
  const root = new THREE.Group();
  root.visible = false;
  const ring = new THREE.Mesh(skillGeo("TorusGeometry:0.42,0.07,8,20", () => new THREE.TorusGeometry(0.42, 0.07, 8, 20)), applyCharacterNoise(additiveMat(hdrColor("#ffffff", 3.1), 0.95), "bear"));
  ring.rotation.x = Math.PI / 2;
  root.add(ring);
  const sparks: THREE.Mesh[] = [];
  const sparkMats = [
    applyCharacterNoise(additiveMat(hdrColor("#ffffff", 3.2), 0.96), "bear", { core: true }),
    applyCharacterNoise(additiveMat(hdrColor("#ffffff", 3.2), 0.96), "bear"),
  ];
  for (let i = 0; i < particleCount(6); i += 1) {
    const spark = new THREE.Mesh(particleGeo(0.12), sparkMats[i % 2]);
    sparks.push(spark);
    root.add(spark);
  }
  disableShadows(root);
  return { root, ring, sparks, age: 0, active: false };
}

function makeHitBurst(kind: CharacterId | "block" | "spark" | "guard"): HitBurst {
  const root = new THREE.Group();
  root.visible = false;
  const color = kind === "bear" ? "#52e0ff" : kind === "hamster" ? "#FFD84D" : kind === "bull" ? "#FF4D2E" : kind === "tanuki" ? "#22E58B" : kind === "block" ? "#ffe14a" : kind === "guard" ? "#7af0ff" : "#ffffff";
  if (kind === "bear") {
    // 6 Tall Sharp 3D Ice Pillars erupting from ground + HDR frost flash ring
    for (let i = 0; i < 6; i += 1) {
      const pillar = new THREE.Mesh(
        skillGeo("ConeGeometry:0.38,2.9,12", () => new THREE.ConeGeometry(0.38, 2.9, 12)),
        additiveMat(hdrColor(i % 2 === 0 ? "#8ef0ff" : "#ffffff", 2.9), 0.95, true),
      );
      root.add(pillar);
    }
    const frostRing = new THREE.Mesh(skillGeo("TorusGeometry:1.6,0.14,8,28", () => new THREE.TorusGeometry(1.6, 0.14, 8, 28)), additiveMat(hdrColor("#38d9ff", 2.8), 0.95));
    frostRing.rotation.x = Math.PI / 2;
    frostRing.userData.flashRing = true;
    root.add(frostRing);
  } else if (kind === "hamster") {
    // Golden shards + bright 3D stars + flash ring explosion
    const shardMat = additiveMat(hdrColor("#ffc400", 2.9), 0.96);
    const starMat = additiveMat(hdrColor("#fff9c4", 3.4), 0.98);
    for (let i = 0; i < particleCount(10); i += 1) root.add(new THREE.Mesh(particleGeo(0.2), shardMat));
    for (let i = 0; i < particleCount(6); i += 1) root.add(new THREE.Mesh(particleGeo(0.24), starMat));
    const goldRing = new THREE.Mesh(skillGeo("TorusGeometry:1.4,0.12,8,26", () => new THREE.TorusGeometry(1.4, 0.12, 8, 26)), additiveMat(hdrColor("#ffe14a", 3.0), 0.95));
    goldRing.rotation.x = Math.PI / 2;
    goldRing.userData.flashRing = true;
    root.add(goldRing);
  } else if (kind === "tanuki") {
    const cone = new THREE.Mesh(skillGeo("ConeGeometry:1.9,3.4,14,1,true", () => new THREE.ConeGeometry(1.9, 3.4, 14, 1, true)), additiveMat(hdrColor(color, 2.5), 0.76, false, "vortex"));
    cone.position.y = 1.7;
    root.add(cone);
    for (let i = 0; i < 6; i += 1) root.add(makeClover(1.65));
  } else if (kind === "block") {
    const blockMat = additiveMat(hdrColor("#ffe14a", 2.8), 0.95);
    for (let i = 0; i < particleCount(12); i += 1) root.add(new THREE.Mesh(particleGeo(0.16), blockMat));
  } else if (kind === "guard") {
    const guardMats = [additiveMat(hdrColor("#7af0ff", 3.1), 0.96), additiveMat(hdrColor("#ffffff", 3.1), 0.96)];
    for (let i = 0; i < particleCount(14); i += 1) root.add(new THREE.Mesh(particleGeo(0.13), guardMats[i % 2]));
  } else {
    const count = particleCount(kind === "spark" ? 10 : 16);
    const burstMat = additiveMat(hdrColor(color, 3.0), 0.96);
    for (let i = 0; i < count; i += 1) root.add(new THREE.Mesh(particleGeo(0.18), burstMat));
    if (kind === "bull") {
      const fireRing = new THREE.Mesh(skillGeo("TorusGeometry:1.6,0.15,8,26", () => new THREE.TorusGeometry(1.6, 0.15, 8, 26)), additiveMat(hdrColor("#ff7b29", 3.1), 0.95));
      fireRing.rotation.x = Math.PI / 2;
      fireRing.userData.flashRing = true;
      root.add(fireRing);
    }
  }
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) mesh.frustumCulled = false;
  });
  if (kind === "bear" || kind === "hamster" || kind === "tanuki" || kind === "bull") {
    const flash = new THREE.Mesh(
      skillGeo("SphereGeometry:1.15,14,10", () => new THREE.SphereGeometry(1.15, 14, 10)),
      additiveMat(hdrColor(color, 3.4), 0.92),
    );
    flash.userData.flashSphere = true;
    flash.position.y = 0.7;
    root.add(flash);
  }
  disableShadows(root);
  if (kind === "spark") applyCharacterNoise((root.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial, "bear", { shape: "spark" });
  else if (kind !== "block" && kind !== "guard") styleCharacterVfx(root, kind);
  return { root, kind, age: 0, life: kind === "tanuki" ? 1.3 : kind === "bear" ? 0.75 : 0.52, active: false, targetId: "" };
}

function makeDebuff(kind: "ice" | "leaf"): DebuffFx {
  const root = new THREE.Group();
  root.visible = false;
  if (kind === "ice") {
    // Crisp HDR wheel frost crystal ring
    const ring = new THREE.Mesh(skillGeo("TorusGeometry:1.42,0.12,8,30", () => new THREE.TorusGeometry(1.42, 0.12, 8, 30)), additiveMat(hdrColor("#62e8ff", 2.7), 0.94));
    ring.rotation.x = Math.PI / 2;
    root.add(ring);
    for (let i = 0; i < 8; i += 1) {
      const crystal = new THREE.Mesh(skillGeo("SphereGeometry:0.2,8,6", () => new THREE.SphereGeometry(0.2, 8, 6)), additiveMat(hdrColor("#e4fbff", 3.0), 0.95));
      crystal.scale.set(0.75, 1.45, 0.75);
      root.add(crystal);
    }
  } else {
    // 1.3s Emerald Cyclone wrapping rival kart
    const cone = new THREE.Mesh(skillGeo("ConeGeometry:1.85,3.3,16,1,true", () => new THREE.ConeGeometry(1.85, 3.3, 16, 1, true)), additiveMat(hdrColor("#22e58b", 2.4), 0.72, false, "vortex"));
    cone.position.y = 1.65;
    root.add(cone);
    for (let i = 0; i < 6; i += 1) root.add(makeClover(1.6));
  }
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) mesh.frustumCulled = false;
  });
  disableShadows(root);
  styleCharacterVfx(root, kind === "ice" ? "bear" : "tanuki");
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
  const core = new THREE.Mesh(skillGeo("SphereGeometry:0.88,16,12", () => new THREE.SphereGeometry(0.88, 16, 12)), additiveMat(hdrColor("#ffb300", 2.7), 0.98));
  core.scale.set(1, 1.15, 1);
  const cap = new THREE.Mesh(
    skillGeo("SphereGeometry:0.78,12,8,0,Math.PI*2,0,Math.PI*0.52", () => new THREE.SphereGeometry(0.78, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    applyEmissiveNoise(new THREE.MeshStandardMaterial({ color: 0x7a3b10, emissive: 0x5c2604, emissiveIntensity: 0.85, roughness: 0.4 }), 0xffa040, 0.25, 1.2, 4),
  );
  cap.position.y = 0.52;
    const flame = new THREE.Mesh(skillGeo("ConeGeometry:0.78,2.6,14,1,true", () => new THREE.ConeGeometry(0.78, 2.6, 14, 1, true)), additiveMat(hdrColor("#ff5912", 2.7), 0.86, true));
  flame.rotation.x = Math.PI / 2;
  flame.position.z = -1.45;
  const ring = new THREE.Mesh(skillGeo("TorusGeometry:1.22,0.09,8,22", () => new THREE.TorusGeometry(1.22, 0.09, 8, 22)), additiveMat(hdrColor("#fff27a", 3.1), 0.94));
  const ribbon = new THREE.Mesh(skillGeo("PlaneGeometry:0.95,5.4", () => new THREE.PlaneGeometry(0.95, 5.4)), additivePlaneMat(hdrColor("#ff991f", 2.6), 0.86));
  ribbon.rotation.x = Math.PI / 2;
  ribbon.position.z = -2.8;
  const whiteHot = new THREE.Mesh(skillGeo("SphereGeometry:0.54,12,10", () => new THREE.SphereGeometry(0.54, 12, 10)), additiveMat(hdrColor("#ffffff", 3.5), 0.98));
  // Orbiting Electric Lightning Sphere Cage
  const cage = new THREE.Group();
  cage.userData.electricCage = true;
  cage.add(
    makeArcLine(hdrColor("#ffffff", 3.4), 0.96),
    makeArcLine(hdrColor("#ffe066", 3.1), 0.94),
    makeArcLine(hdrColor("#ff7b1c", 2.9), 0.92),
  );
  root.add(core, cap, flame, ring, ribbon, whiteHot, cage);
  disableShadows(root);
  styleCharacterVfx(root, "hamster");
  return { root, core, ribbon };
}

export interface SkillVfx {
  prepareRace: (racers: readonly { id: string; characterId: CharacterId }[]) => void;
  unlockVideos: () => void;
  playCast: (pose: SkillCastPose, isLocalCaster: boolean) => void;
  playSideMuzzle: (pose: SkillCastPose) => void;
  playUltimate: (pose: SkillCastPose, isLocalCaster: boolean, duration: number) => void;
  playAttack: (cast: SkillAttackCast) => void;
  playHit: (hit: SkillHitFx) => void;
  playImpact: (attacker: CharacterId, target: THREE.Object3D) => void;
  syncAcorns: (shots: SkillAcornView[]) => void;
  syncProjectiles: (shots: SkillProjectileView[]) => void;
  syncDebuffs: (items: SkillDebuffView[]) => void;
  syncUltFx: (items: UltFxView[]) => void;
  syncBrakeGuards: (items: { id: string; x: number; y: number; z: number; yaw: number }[]) => void;
  syncLockMarks: (items: { id: string; x: number; y: number; z: number }[]) => void;
  syncIncomingWarn: (item: { x: number; y: number; z: number; hot: boolean; ratio: number } | null) => void;
  syncMeteors: (shots: SkillAcornView[]) => void;
  syncTelegraphs: (items: SkillTelegraphView[]) => void;
  update: (dt: number, camera: THREE.Camera, poseOf: (id: string) => SkillCastPose | null) => void;
  reset: () => void;
  dispose: () => void;
}

export function createSkillVfx(scene: THREE.Scene): SkillVfx {
  const poolHost = document.getElementById("skill-video-pool") ?? document.body;
  const videos = new Map<CharacterId, VideoSlot>();
  const acorns = new Map<string, AcornFx>();
  const acornPool: AcornFx[] = [];
  const bolts = new Map<string, AttackShot>();
  const meteors = new Map<string, AcornFx>();
  const meteorPool: AcornFx[] = [];
  const ultFx = new Map<string, THREE.Group>();
  const brakeShields = new Map<string, THREE.Group>();
  const lockMarks = new Map<string, THREE.Group>();
  const incomingRing = new THREE.Group();
  incomingRing.visible = false;
  const incomingOuter = new THREE.Mesh(
    skillGeo("TorusGeometry:1.72,0.07,8,28", () => new THREE.TorusGeometry(1.72, 0.07, 8, 28)),
    new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  incomingOuter.rotation.x = Math.PI / 2;
  const incomingInner = new THREE.Mesh(
    skillGeo("TorusGeometry:1.18,0.05,8,24", () => new THREE.TorusGeometry(1.18, 0.05, 8, 24)),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.88, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  incomingInner.rotation.x = Math.PI / 2;
  incomingRing.add(incomingOuter, incomingInner);
  incomingRing.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    }
  });
  scene.add(incomingRing);
  const telegraphs = new Map<string, TelegraphFx>();
  const shots: AttackShot[] = [];
  const hits: HitBurst[] = [];
  const debuffs = new Map<string, DebuffFx>();
  const cinematic = createCinematic();
  scene.add(cinematic.root);
  const flashes: RemoteFlash[] = [];
  const muzzles: Array<{
    root: THREE.Group;
    ring: THREE.Mesh;
    sparks: THREE.Mesh[];
    age: number;
    active: boolean;
  }> = [];
  const live = new Set<string>();
  const markLive = (items: readonly { id: string }[]): Set<string> => {
    live.clear();
    for (const item of items) live.add(item.id);
    return live;
  };
  const boltPool: AttackShot[] = [];
  const telegraphPool: TelegraphFx[] = [];
  const hitCapPerKind = SKILL_LITE ? 2 : 4;
  const muzzleCap = SKILL_LITE ? 4 : 8;
  const impact = createSkillImpactVfx(scene, SKILL_LITE ? 4 : 6, SKILL_LITE ? 8 : 14);
  const boltWarm: Record<CharacterId, number> = SKILL_LITE
    ? { bear: 1, hamster: 3, bull: 1, tanuki: 1 }
    : { bear: 2, hamster: 3, bull: 2, tanuki: 2 };
  const kinds = ["bear", "hamster", "bull", "tanuki"] as const;
  for (const kind of kinds) {
    for (let i = 0; i < boltWarm[kind]; i += 1) {
      const shot = makeAttackShot(kind);
      scene.add(shot.root);
      boltPool.push(shot);
    }
  }
  for (const kind of [...kinds, "spark", "block", "guard"] as const) {
    for (let i = 0; i < hitCapPerKind; i += 1) {
      const burst = makeHitBurst(kind);
      scene.add(burst.root);
      hits.push(burst);
    }
  }
  for (let i = 0; i < muzzleCap; i += 1) {
    const muzzle = makeSideMuzzle();
    scene.add(muzzle.root);
    muzzles.push(muzzle);
  }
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
    texture.generateMipmaps = false;
    // Disable per-frame auto-upload so our 36ms (~28fps) manual upload throttle actually saves mobile bandwidth.
    texture.update = () => {};
    const slot = { characterId, video, texture, busy: false };
    videos.set(characterId, slot);
    return slot;
  };

  if (!isLowPowerGpu()) {
    (["bear", "hamster", "bull", "tanuki"] as const).forEach((id) => ensureVideo(id));
  }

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
    slot.texture.needsUpdate = true;
    lastVideoUpload = performance.now();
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
      skillGeo("RingGeometry:0.55,0.92,28", () => new THREE.RingGeometry(0.55, 0.92, 28)),
      additiveMat(new THREE.Color("#ffffff"), 0, false, "radial"),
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
    prepareRace(racers) {
      // 같은 캐릭터의 동시 시전과 피트 교체 후 첫 시전을 모두 준비한다.
      const poses = racers.map(({ id, characterId }) => ({ id, characterId, x: 0, y: 0, z: 0, yaw: 0 }));
      // 온라인 재입장으로 ID만 바뀌어도 이전 레이스의 비활성 슬롯을 재사용한다.
      const ids = new Set(poses.map((pose) => pose.id));
      const spare = flashes.filter((flash) => !ids.has(flash.kartId));
      const rebind = <T>(pool: Map<string, T>, from: string, to: string): void => {
        const fx = pool.get(from);
        if (!fx) return;
        pool.delete(from);
        pool.set(to, fx);
      };
      for (const { id } of poses) {
        if (flashes.some((flash) => flash.kartId === id)) continue;
        const slot = spare.shift();
        if (!slot) {
          ensureFlash(id);
          continue;
        }
        const old = slot.kartId;
        slot.kartId = id;
        rebind(brakeShields, old, id);
        rebind(lockMarks, `lock-${old}`, `lock-${id}`);
        rebind(debuffs, `ice:${old}`, `ice:${id}`);
        rebind(debuffs, `leaf:${old}`, `leaf:${id}`);
        rebind(ultFx, old, id);
      }
      const casts: SkillTelegraphView[] = [];
      for (const characterId of kinds) {
        const count = Math.max(1, poses.filter((pose) => pose.characterId === characterId).length);
        const needed = count * (characterId === "hamster" ? 3 : 1);
        for (let i = boltPool.filter((shot) => shot.kind === characterId).length; i < needed; i += 1) {
          const shot = makeAttackShot(characterId);
          scene.add(shot.root);
          boltPool.push(shot);
        }
        for (let i = 0; i < count; i += 1) {
          casts.push({
            id: `${characterId}-${i}`, characterId, x: 0, y: 0, z: 0, yaw: 0,
            progress: 0, hasTarget: true, tx: 0, ty: 0, tz: 0,
          });
        }
      }
      // 실제 동기화 경로로 생성한 뒤 풀에 돌려놓는다. 영상·사운드·판정은 실행하지 않는다.
      this.syncTelegraphs(casts);
      this.syncBrakeGuards(poses);
      this.syncLockMarks(poses.map((pose) => ({ ...pose, id: `lock-${pose.id}` })));
      this.syncDebuffs(poses.flatMap((pose) => [
        { ...pose, kind: "ice" as const }, { ...pose, kind: "leaf" as const },
      ]));
      this.syncUltFx(poses);
      this.reset();
    },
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
      const spawn = (kind: CharacterId | "block" | "spark" | "guard", life: number): void => {
        let burst = hits.find((item) => !item.active && item.kind === kind);
        if (!burst) {
          let same = 0;
          let oldest: HitBurst | undefined;
          for (const item of hits) {
            if (item.kind !== kind) continue;
            same += 1;
            if (!oldest || item.age > oldest.age) oldest = item;
          }
          if (same >= hitCapPerKind) burst = oldest;
        }
        if (!burst) {
          burst = makeHitBurst(kind);
          scene.add(burst.root);
          hits.push(burst);
        }
        if (kind === "spark") {
          const sparkMat = (burst.root.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
          const tint = hit.tint ?? hit.kind;
          if (tint === "spark") sparkMat.color.setRGB(3, 3, 3);
          else if (tint !== "block" && tint !== "guard") characterNoiseOf(sparkMat)?.setCharacter(tint);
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
      if (hit.kind === "guard") {
        spawn("guard", BRAKE_GUARD_SPARK_SEC);
        return;
      }
      spawn("spark", 0.35);
      if (hit.kind !== "spark") spawn(hit.kind, hit.kind === "bear" ? 0.6 : hit.kind === "tanuki" ? 1.3 : 0.45);
    },
    playImpact(attacker, target) {
      impact.burst(attacker, target);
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
      cinematic.ultLife = SKILL_VFX.total;
      void duration;
      cinematic.boltStamp = -1;
      cinematic.root.visible = true;
      cinematic.root.position.set(pose.x, pose.y, pose.z);
      cinematic.root.rotation.y = pose.yaw;
      tintMesh(cinematic.themeRing, cinematic.color);
      tryPlayGuardian(pose.characterId);
    },
    playSideMuzzle(pose) {
      const half = KART_BODY_WIDTH * 0.5;
      const mag = Math.hypot(pose.dx ?? 0, pose.dz ?? 0);
      const fx = mag > 0.05 ? (pose.dx ?? 0) / mag : Math.sin(pose.yaw);
      const fz = mag > 0.05 ? (pose.dz ?? 0) / mag : Math.cos(pose.yaw);
      const rx = Math.cos(pose.yaw);
      const rz = -Math.sin(pose.yaw);
      for (const side of [-1, 1] as const) {
        let muzzle = muzzles.find((item) => !item.active);
        if (!muzzle && muzzles.length >= muzzleCap) {
          muzzle = muzzles.reduce((a, b) => (b.age > a.age ? b : a));
        }
        if (!muzzle) {
          muzzle = makeSideMuzzle();
          scene.add(muzzle.root);
          muzzles.push(muzzle);
        }
        muzzle.active = true;
        muzzle.age = 0;
        muzzle.root.visible = true;
        muzzle.root.position.set(
          pose.x + rx * side * (half + SKILL_SIDE_OUTSET) + fx * SKILL_SIDE_FORWARD,
          pose.y + SKILL_SIDE_Y,
          pose.z + rz * side * (half + SKILL_SIDE_OUTSET) + fz * SKILL_SIDE_FORWARD,
        );
        muzzle.root.rotation.y = Math.atan2(fx, fz);
        characterNoiseOf(muzzle.ring.material as THREE.Material)?.setCharacter(pose.characterId);
        for (let index = 0; index < Math.min(2, muzzle.sparks.length); index += 1) {
          characterNoiseOf(muzzle.sparks[index].material as THREE.Material)?.setCharacter(pose.characterId);
        }
      }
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
      markLive(nextShots);
      for (const [id, fx] of acorns) {
        if (live.has(id)) continue;
        fx.root.visible = false;
        acorns.delete(id);
        acornPool.push(fx);
      }
      for (const shot of nextShots) {
        let fx = acorns.get(shot.id);
        if (!fx) {
          fx = acornPool.pop() ?? makeAcornFx();
          if (!fx.root.parent) scene.add(fx.root);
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
      markLive(nextShots);
      for (const [id, fx] of bolts) {
        if (live.has(id)) continue;
        fx.active = false;
        fx.root.visible = false;
        bolts.delete(id);
        boltPool.push(fx);
      }
      for (const shot of nextShots) {
        let fx = bolts.get(shot.id);
        if (!fx || fx.kind !== shot.kind) {
          if (fx) {
            fx.active = false;
            fx.root.visible = false;
            boltPool.push(fx);
          }
          const pooled = boltPool.findIndex((item) => item.kind === shot.kind);
          if (pooled >= 0) fx = boltPool.splice(pooled, 1)[0];
          else {
            fx = makeAttackShot(shot.kind);
            scene.add(fx.root);
          }
          bolts.set(shot.id, fx);
        }
        fx.active = true;
        fx.age = shot.age;
        fx.root.visible = true;
        fx.root.position.set(shot.x, shot.y, shot.z);
        fx.root.rotation.y = Math.atan2(shot.dx, shot.dz);
        if (shot.kind === "bull") {
          const radius = Math.max(1.2, Math.min(BULL_A_HALF_M, shot.radius));
          fx.root.children[0].scale.setScalar(radius);
          fx.root.children[1].scale.setScalar(radius);
          fx.root.children[2].scale.setScalar(radius * 0.98);
          const fade = Math.max(0, 1 - shot.age / 0.52);
          ((fx.root.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.7 * fade;
          ((fx.root.children[1] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.95 * fade;
          ((fx.root.children[2] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.88 * fade;
          fx.root.children[3].visible = shot.age < 0.46;
          fx.root.children[3].scale.setScalar(1 + shot.age * 0.55);
          const debris = fx.root.children[4];
          debris.children.forEach((child, index) => {
            const ang = (index / debris.children.length) * Math.PI * 2 + shot.age * 3.4;
            const dist = 0.7 + (radius - 1.2) * 0.92;
            child.position.set(Math.cos(ang) * dist, 0.45 + Math.sin(shot.age * 11 + index) * 1.25, Math.sin(ang) * dist);
            child.rotation.x += 0.25;
            child.rotation.y += 0.3;
          });
          const flashCore = fx.root.children[5] as THREE.Mesh | undefined;
          if (flashCore) {
            flashCore.scale.setScalar(Math.max(1, radius * 0.45));
            (flashCore.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade * fade;
          }
          const arcs = fx.root.children[6] as THREE.Group | undefined;
          arcs?.children.forEach((arc, idx) => {
            const line = arc as THREE.Line;
            const attr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
            const baseAng = (idx / 6) * Math.PI * 2 + shot.age * 2.2;
            for (let p = 0; p < ARC_SEGMENTS; p += 1) {
              const u = p / (ARC_SEGMENTS - 1);
              const r = 0.5 + u * radius * 0.98;
              const jag = p === 0 ? 0 : Math.sin(shot.age * 24 + idx * 3.1 + p * 2.7) * 0.35;
              attr.setXYZ(p, Math.cos(baseAng + jag * 0.25) * r, 0.35 + Math.sin(u * Math.PI) * radius * 0.42 + jag * 0.4, Math.sin(baseAng + jag * 0.25) * r);
            }
            attr.needsUpdate = true;
            (line.material as THREE.LineBasicMaterial).opacity = 0.95 * fade;
          });
          const square = fx.root.children[8] as THREE.Mesh | undefined;
          if (square) {
            square.scale.setScalar(radius * 1.12);
            (square.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;
          }
          const wings = fx.root.children[7] as THREE.Group | undefined;
          if (wings) {
            wings.visible = shot.age < 0.5;
            wings.scale.setScalar(1 + shot.age * 2.4);
            wings.children.forEach((child, index) => {
              const mesh = child as THREE.Mesh;
              if (mesh.material && "opacity" in mesh.material) {
                (mesh.material as THREE.MeshBasicMaterial).opacity = 0.92 * fade;
              }
              mesh.rotation.y += index % 2 === 0 ? 0.18 : 0.08;
            });
          }
        } else if (shot.kind === "bear") {
          fx.root.position.y = shot.y + 0.88;
          fx.root.children[2].rotation.z += 0.38;
          if (fx.root.children[4]) fx.root.children[4].rotation.y += 0.32;
          const arcs = fx.root.children[5] as THREE.Group | undefined;
          if (arcs) {
            arcs.rotation.x = Math.PI / 2;
            arcs.position.z = -1.6;
            arcs.children.forEach((arc, idx) => {
              updateHelixArc(arc as THREE.Line, 0.55, 0.22, 3.5, 2.2, shot.age * 16 + idx * Math.PI);
            });
          }
          if (fx.root.children[6]) fx.root.children[6].rotation.z -= 0.22;
          if (fx.root.children[3]) {
            const trail = fx.root.children[3] as THREE.Mesh;
            const glow = 1 + (shot.approach ?? 0) * 1.35;
            trail.scale.set(1.15 * glow, 1.25 + Math.min(0.8, shot.age * 1.4) + (shot.approach ?? 0) * 1.6, 1);
            const trailMat = trail.material as THREE.MeshBasicMaterial;
            if (trailMat) trailMat.opacity = 0.55 + (shot.approach ?? 0) * 0.4;
          }
        } else if (shot.kind === "tanuki") {
          fx.root.rotation.y += shot.age * 9.5;
          const bands = fx.root.children[1];
          bands.rotation.y += 0.32;
          const leaves = fx.root.children[2];
          leaves.children.forEach((leaf, index) => {
            const ang = shot.age * 8.5 + index * ((Math.PI * 2) / 6);
            leaf.position.set(Math.cos(ang) * 1.65, 0.65 + (index % 3) * 0.72, Math.sin(ang) * 1.65);
            leaf.rotation.y = ang * 1.5;
            leaf.rotation.x = 0.35 * Math.sin(ang);
          });
          if (fx.root.children[3]) fx.root.children[3].rotation.y -= 0.45;
          const arcs = fx.root.children[4] as THREE.Group | undefined;
          arcs?.children.forEach((arc, idx) => {
            updateHelixArc(arc as THREE.Line, 0.55, 1.85, 3.35, 2.4, shot.age * 14 + idx * Math.PI);
          });
          if (fx.root.children[5]) {
            const trail = fx.root.children[5] as THREE.Mesh;
            const glow = 1 + (shot.approach ?? 0) * 1.35;
            trail.rotation.z = shot.age * 6;
            trail.scale.set(1.1 * glow, 1.2 + Math.min(0.7, shot.age * 1.6) + (shot.approach ?? 0) * 1.5, 1);
            const trailMat = trail.material as THREE.MeshBasicMaterial;
            if (trailMat) trailMat.opacity = 0.55 + (shot.approach ?? 0) * 0.4;
          }
        } else {
          fx.root.position.y = shot.y + 0.12;
          fx.root.children[3].rotation.z += 0.45;
          if (fx.root.children[6]) fx.root.children[6].rotation.x += 0.42;
          const arcs = fx.root.children[7] as THREE.Group | undefined;
          arcs?.children.forEach((arc, idx) => {
            updateTailArc(arc as THREE.Line, 3.8 + idx * 0.4, 0.42, shot.age * 18 + idx * 2.1);
          });
          if (fx.root.children[4]) {
            const trail = fx.root.children[4] as THREE.Mesh;
            const glow = 1 + (shot.approach ?? 0) * 1.4;
            trail.scale.set(1.2 * glow, 1.35 + Math.min(0.9, shot.age * 1.8) + (shot.approach ?? 0) * 1.7, 1);
            const trailMat = trail.material as THREE.MeshBasicMaterial;
            if (trailMat) trailMat.opacity = 0.58 + (shot.approach ?? 0) * 0.38;
          }
        }
      }
    },
    syncMeteors(nextShots) {
      markLive(nextShots);
      for (const [id, fx] of meteors) {
        if (live.has(id)) continue;
        fx.root.visible = false;
        meteors.delete(id);
        meteorPool.push(fx);
      }
      for (const shot of nextShots) {
        let fx = meteors.get(shot.id);
        if (!fx) {
          fx = meteorPool.pop() ?? makeMeteorFx();
          if (!fx.root.parent) scene.add(fx.root);
          meteors.set(shot.id, fx);
        }
        fx.root.visible = true;
        fx.root.position.set(shot.x, shot.y + 0.18, shot.z);
        fx.root.rotation.y = Math.atan2(shot.dx ?? 0, shot.dz ?? 1);
        fx.core.rotation.y += 0.28;
        fx.root.children[3].rotation.z += 0.42;
        fx.ribbon.position.set(0, 0, -2.8);
        fx.ribbon.rotation.x = Math.PI / 2;
        const cage = fx.root.children[6] as THREE.Group | undefined;
        if (cage?.userData.electricCage) {
          const nowSeed = performance.now() * 0.008;
          cage.children.forEach((arc, idx) => {
            updateCageArc(arc as THREE.Line, 1.28, idx, nowSeed + idx * 1.9);
          });
        }
      }
    },
    syncTelegraphs(items) {
      markLive(items);
      for (const [id, fx] of telegraphs) {
        if (live.has(id)) continue;
        fx.casterRoot.visible = false;
        fx.targetRoot.visible = false;
        telegraphs.delete(id);
        telegraphPool.push(fx);
      }
      for (const item of items) {
        let fx = telegraphs.get(item.id);
        if (fx && fx.characterId !== item.characterId) {
          fx.casterRoot.visible = false;
          fx.targetRoot.visible = false;
          telegraphPool.push(fx);
          telegraphs.delete(item.id);
          fx = undefined;
        }
        if (!fx) {
          const pooled = telegraphPool.findIndex((entry) => entry.characterId === item.characterId);
          if (pooled >= 0) {
            fx = telegraphPool.splice(pooled, 1)[0];
            telegraphs.set(item.id, fx);
          }
        }
        if (!fx) {
          const spec = getUniqueSkill(item.characterId);
          const theme = spec.theme;
          const casterRoot = new THREE.Group();
          const outerRing = new THREE.Mesh(
            skillGeo("RingGeometry:1.95,2.35,36", () => new THREE.RingGeometry(1.95, 2.35, 36)),
            additiveMat(hdrColor(theme, 2.9), 0.92, false, "radial"),
          );
          outerRing.rotation.x = -Math.PI / 2;
          outerRing.position.y = 0.12;
          const innerRing = new THREE.Mesh(
            skillGeo("TorusGeometry:1.15,0.11,8,28", () => new THREE.TorusGeometry(1.15, 0.11, 8, 28)),
            additiveMat(hdrColor("#ffffff", 3.2), 0.94),
          );
          innerRing.rotation.x = Math.PI / 2;
          innerRing.position.y = 0.25;
          const chargeCore = new THREE.Mesh(
            skillGeo("SphereGeometry:0.42,14,12", () => new THREE.SphereGeometry(0.42, 14, 12)),
            additiveMat(hdrColor("#ffffff", 3.4), 0.98),
          );
          const chargeShell = new THREE.Mesh(
            skillGeo("SphereGeometry:0.76,14,12", () => new THREE.SphereGeometry(0.76, 14, 12)),
            additiveMat(hdrColor(theme, 2.8), 0.62),
          );
          const beam = new THREE.Mesh(
            skillGeo("CylinderGeometry:0.28,0.85,4.6,14,1,true", () => new THREE.CylinderGeometry(0.28, 0.85, 4.6, 14, 1, true)),
            additiveMat(hdrColor(theme, 2.4), 0.48, false, "vortex"),
          );
          beam.position.y = 2.3;
          const arcs: THREE.Line[] = [];
          for (let a = 0; a < 3; a += 1) {
            const line = makeArcLine(hdrColor(a === 0 ? "#ffffff" : theme, 3.1), 0.95);
            casterRoot.add(line);
            arcs.push(line);
          }
          casterRoot.add(outerRing, innerRing, chargeCore, chargeShell, beam);
          disableShadows(casterRoot);
          styleCharacterVfx(casterRoot, item.characterId);
          scene.add(casterRoot);

          const targetRoot = new THREE.Group();
          const targetRing = new THREE.Mesh(
            skillGeo("RingGeometry:1.55,1.92,36", () => new THREE.RingGeometry(1.55, 1.92, 36)),
            additiveMat(hdrColor(item.characterId === "bull" ? "#ff4d2a" : theme, 2.8), 0.88, false, "radial"),
          );
          targetRing.rotation.x = -Math.PI / 2;
          targetRing.position.y = 0.11;
          const targetCross = new THREE.Group();
          for (let c = 0; c < 4; c += 1) {
            const bar = new THREE.Mesh(
              skillGeo("SphereGeometry:0.16,8,6", () => new THREE.SphereGeometry(0.16, 8, 6)),
              additiveMat(hdrColor("#ffffff", 3.0), 0.9),
            );
            const ang = (c / 4) * Math.PI * 2;
            bar.position.set(Math.cos(ang) * 1.45, 0.14, Math.sin(ang) * 1.45);
            bar.rotation.y = -ang;
            targetCross.add(bar);
          }
          targetRoot.add(targetRing, targetCross);
          disableShadows(targetRoot);
          styleCharacterVfx(targetRoot, item.characterId);
          scene.add(targetRoot);

          fx = {
            characterId: item.characterId,
            casterRoot,
            outerRing,
            innerRing,
            chargeCore,
            chargeShell,
            beam,
            arcs,
            targetRoot,
            targetRing,
            targetCross,
          };
          telegraphs.set(item.id, fx);
        }

        const u = Math.max(0, Math.min(1, item.progress));
        const pulse = 0.85 + 0.25 * Math.sin(u * Math.PI * 6);
        fx.casterRoot.visible = true;
        fx.casterRoot.position.set(item.x, item.y, item.z);
        fx.casterRoot.rotation.y = item.yaw;
        fx.outerRing.scale.setScalar(1.42 - u * 0.58);
        fx.outerRing.rotation.z = u * Math.PI * 2.4;
        fx.innerRing.scale.setScalar(0.65 + u * 0.85);
        fx.innerRing.rotation.z = -u * Math.PI * 3.2;
        const orbY = 1.15 + u * 0.55;
        const orbZ = item.characterId === "bull" ? 0 : 1.05;
        const orbScale = (0.38 + u * 0.98) * pulse;
        fx.chargeCore.position.set(0, orbY, orbZ);
        fx.chargeShell.position.set(0, orbY, orbZ);
        fx.chargeCore.scale.setScalar(orbScale);
        fx.chargeShell.scale.setScalar(orbScale * 1.24);
        fx.beam.scale.set(0.55 + u * 0.75, 0.45 + u * 0.95, 0.55 + u * 0.75);
        (fx.beam.material as THREE.MeshBasicMaterial).opacity = 0.22 + u * 0.52;

        const seed = u * 22;
        fx.arcs.forEach((line, idx) => {
          const attr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
          const baseAng = (idx / 3) * Math.PI * 2 + u * 7.5;
          const outerR = (1.42 - u * 0.58) * 2.05;
          for (let p = 0; p < ARC_SEGMENTS; p += 1) {
            const t = p / (ARC_SEGMENTS - 1);
            const r = outerR * (1 - t);
            const ang = baseAng + t * 2.4;
            const jag = p === 0 || p === ARC_SEGMENTS - 1 ? 0 : Math.sin(seed + idx * 2.3 + p * 3.1) * 0.22;
            attr.setXYZ(
              p,
              Math.cos(ang) * r + jag,
              0.15 + t * (orbY - 0.15) + jag * 0.45,
              Math.sin(ang) * r + orbZ * t,
            );
          }
          attr.needsUpdate = true;
        });

        if (item.characterId === "bull") {
          fx.targetRoot.visible = true;
          fx.targetRoot.position.set(item.x, item.y, item.z);
          const aoeScale = (1.8 + u * 10.2) / 1.92;
          fx.targetRing.scale.setScalar(aoeScale);
          fx.targetCross.visible = false;
          (fx.targetRing.material as THREE.MeshBasicMaterial).opacity = 0.35 + u * 0.5;
        } else if (item.hasTarget) {
          fx.targetRoot.visible = true;
          fx.targetRoot.position.set(item.tx, item.ty, item.tz);
          fx.targetCross.visible = true;
          const lockScale = 1.28 - u * 0.32;
          fx.targetRing.scale.setScalar(lockScale);
          fx.targetCross.scale.setScalar(lockScale);
          fx.targetCross.rotation.y = u * Math.PI * 2.6;
          (fx.targetRing.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.38 * Math.sin(u * Math.PI * 5);
        } else {
          fx.targetRoot.visible = false;
        }
      }
    },
    syncBrakeGuards(items) {
      markLive(items);
      for (const [id, group] of brakeShields) {
        if (live.has(id)) continue;
        group.visible = false;
      }
      for (const item of items) {
        let group = brakeShields.get(item.id);
        if (!group) {
          group = new THREE.Group();
          const hex = new THREE.Mesh(
            skillGeo("CylinderGeometry:1.48,1.48,1.72,6,1,true", () => new THREE.CylinderGeometry(1.48, 1.48, 1.72, 6, 1, true)),
            new THREE.MeshBasicMaterial({
              color: 0x67e8f9,
              transparent: true,
              opacity: 0.22,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          );
          hex.position.y = 0.86;
          (hex.material as THREE.MeshBasicMaterial).map = CIRCLE_ALPHA_MAP;
          (hex.material as THREE.MeshBasicMaterial).blending = THREE.AdditiveBlending;
          applyVfxNoise(hex.material as THREE.MeshBasicMaterial, "vortex", { speed: 1.2 });
          const dome = new THREE.Mesh(
            skillGeo("SphereGeometry:1.52,12,8,0,Math.PI*2,0,Math.PI*0.58", () => new THREE.SphereGeometry(1.52, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
            new THREE.MeshBasicMaterial({
              color: 0xfacc15,
              transparent: true,
              opacity: 0.16,
              side: THREE.DoubleSide,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            }),
          );
          dome.position.y = 0.18;
          const ring = new THREE.Mesh(
            skillGeo("TorusGeometry:1.42,0.05,8,6", () => new THREE.TorusGeometry(1.42, 0.05, 8, 6)),
            applyVfxNoise(new THREE.MeshBasicMaterial({
              color: 0xfde68a,
              map: CIRCLE_ALPHA_MAP,
              transparent: true,
              opacity: 0.62,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            }), "vortex"),
          );
          ring.rotation.x = Math.PI / 2;
          ring.position.y = 0.12;
          group.add(hex, dome, ring);
          scene.add(group);
          brakeShields.set(item.id, group);
        }
        group.visible = true;
        group.position.set(item.x, item.y, item.z);
        group.rotation.y = item.yaw + performance.now() * 0.0018;
      }
    },
    syncLockMarks(items) {
      markLive(items);
      for (const [id, group] of lockMarks) {
        if (live.has(id)) continue;
        group.visible = false;
      }
      for (const item of items) {
        let group = lockMarks.get(item.id);
        if (!group) {
          group = new THREE.Group();
          const ring = new THREE.Mesh(
            skillGeo("TorusGeometry:0.42,0.035,8,18", () => new THREE.TorusGeometry(0.42, 0.035, 8, 18)),
            new THREE.MeshBasicMaterial({ color: 0xff4d4d, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending }),
          );
          ring.rotation.x = Math.PI / 2;
          const pip = new THREE.Mesh(
            skillGeo("OctahedronGeometry:0.16,0", () => new THREE.OctahedronGeometry(0.16, 0)),
            new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }),
          );
          pip.position.y = 0.28;
          group.add(ring, pip);
          group.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (mesh.isMesh) {
              mesh.frustumCulled = false;
              mesh.castShadow = false;
              mesh.receiveShadow = false;
            }
          });
          scene.add(group);
          lockMarks.set(item.id, group);
        }
        group.visible = true;
        group.position.set(item.x, item.y + 2.15, item.z);
        group.rotation.y += 0.12;
      }
    },
    syncIncomingWarn(item) {
      if (!item) {
        incomingRing.visible = false;
        return;
      }
      incomingRing.visible = true;
      incomingRing.position.set(item.x, item.y + 0.08, item.z);
      const pulse = 0.82 + Math.sin(performance.now() * (item.hot ? 0.028 : 0.016)) * 0.18;
      const tighten = 1.18 - (1 - item.ratio) * 0.28;
      incomingOuter.scale.setScalar(tighten * pulse);
      incomingInner.scale.setScalar((0.92 - (1 - item.ratio) * 0.22) * pulse);
      (incomingOuter.material as THREE.MeshBasicMaterial).opacity = item.hot ? 0.98 : 0.78;
      (incomingInner.material as THREE.MeshBasicMaterial).color.set(item.hot ? 0xff3b3b : 0xfacc15);
    },
    syncUltFx(items) {
      markLive(items);
      for (const [id, group] of ultFx) {
        if (live.has(id)) continue;
        group.visible = false;
      }
      for (const item of items) {
        let group = ultFx.get(item.id);
        if (group && group.userData.characterId !== item.characterId) {
          releaseFx(group);
          ultFx.delete(item.id);
          group = undefined;
        }
        if (!group) {
          group = new THREE.Group();
          group.userData.characterId = item.characterId;
          const theme = getUltimate(item.characterId).theme;
          if (item.characterId === "bear") {
            const trail = new THREE.Mesh(skillGeo("PlaneGeometry:1.35,3.4", () => new THREE.PlaneGeometry(1.35, 3.4)), additivePlaneMat(hdrColor("#9af6ff", 2.1), 0.55));
            trail.rotation.x = -Math.PI / 2;
            trail.position.set(0, 0.07, -1.7);
            group.add(trail);
          } else if (item.characterId === "hamster" || item.characterId === "bull" || item.characterId === "tanuki") {
            group.visible = false;
          } else {
            const cone = new THREE.Mesh(skillGeo("ConeGeometry:3.8,6.4,18,1,true", () => new THREE.ConeGeometry(3.8, 6.4, 18, 1, true)), additiveMat(hdrColor(theme, 2.3), 0.76));
            cone.position.y = 2.6;
            group.add(cone);
            for (let i = 0; i < 6; i += 1) {
              const clover = makeClover(1.85);
              const ang = (i / 6) * Math.PI * 2;
              clover.position.set(Math.cos(ang) * 3.1, 1.35 + (i % 2) * 0.75, Math.sin(ang) * 3.1);
              group.add(clover);
            }
            for (let i = 0; i < 8; i += 1) {
              const comet = new THREE.Mesh(skillGeo("PlaneGeometry:0.32,4.4", () => new THREE.PlaneGeometry(0.32, 4.4)), additivePlaneMat(hdrColor("#9effc8", 2.8), 0.88));
              const ang = (i / 8) * Math.PI * 2;
              comet.position.set(Math.cos(ang) * 3.6, 1.2, Math.sin(ang) * 3.6);
              comet.rotation.y = ang;
              comet.rotation.z = 0.42;
              group.add(comet);
            }
          }
          group.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (mesh.isMesh) mesh.frustumCulled = false;
          });
          disableShadows(group);
          styleCharacterVfx(group, item.characterId);
          scene.add(group);
          ultFx.set(item.id, group);
        }
        group.visible = item.characterId !== "tanuki";
        group.position.set(item.x, item.y, item.z);
        group.rotation.y = item.yaw;
        group.rotation.y += item.characterId === "hamster" ? performance.now() * 0.004 : 0;
      }
    },
    syncDebuffs(items) {
      live.clear();
      for (const item of items) live.add(`${item.kind}:${item.id}`);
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
      impact.update(dt);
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
          const radius = Math.min(12.5, 1 + u * 9);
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
          if (child.userData.flashRing) {
            child.position.set(0, 0.22, 0);
            child.scale.setScalar(0.6 + u * 2.6);
            const ringMesh = child as THREE.Mesh;
            if (ringMesh.material && "opacity" in ringMesh.material) {
              (ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - u);
            }
            return;
          }
          if (child.userData.flashSphere) {
            child.position.set(0, 0.72, 0);
            child.scale.setScalar(0.45 + u * 2.8);
            const sphere = child as THREE.Mesh;
            if (sphere.material && "opacity" in sphere.material) {
              (sphere.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - u);
            }
            return;
          }
          const ang = (index / Math.max(1, burst.root.children.length)) * Math.PI * 2 + burst.age * 5.2;
          if (burst.kind === "bear") {
            // 6 sharp 3D ice pillars erupt straight out of the ground and fan outward slightly
            const pop = Math.min(1, u * 3.2);
            const dist = 1.05 + (index % 2) * 0.35;
            child.position.set(Math.cos(ang) * dist, -0.4 + pop * 1.65, Math.sin(ang) * dist);
            child.rotation.z = -Math.cos(ang) * 0.26;
            child.rotation.x = Math.sin(ang) * 0.26;
          } else if (burst.kind === "tanuki" && index === 0) {
            child.rotation.y += dt * 11;
          } else {
            const dist = 0.35 + u * (burst.kind === "tanuki" ? 1.85 : 2.6);
            child.position.set(Math.cos(ang) * dist, 0.5 + Math.sin(u * Math.PI) * 1.5, Math.sin(ang) * dist);
            child.rotation.x += dt * 9;
            child.rotation.y += dt * 11;
          }
          const mesh = child as THREE.Mesh;
          if (mesh.material && "opacity" in mesh.material) (mesh.material as THREE.MeshBasicMaterial).opacity = 0.96 * (1 - u * u);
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
      for (const muzzle of muzzles) {
        if (!muzzle.active) continue;
        muzzle.age += dt;
        const u = Math.min(1, muzzle.age / SKILL_MUZZLE_SEC);
        muzzle.ring.scale.setScalar(0.7 + u * 1.8);
        (muzzle.ring.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - u);
        muzzle.sparks.forEach((spark, index) => {
          const ang = (index / muzzle.sparks.length) * Math.PI * 2 + muzzle.age * 14;
          spark.position.set(Math.cos(ang) * (0.18 + u * 0.72), 0.08 + Math.sin(u * Math.PI) * 0.28, Math.sin(ang) * (0.18 + u * 0.72));
          (spark.material as THREE.MeshBasicMaterial).opacity = 0.96 * (1 - u);
        });
        if (muzzle.age >= SKILL_MUZZLE_SEC) {
          muzzle.active = false;
          muzzle.root.visible = false;
        }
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
      const holdEnd = SKILL_VFX.holdEnd;
      const total = SKILL_VFX.total;
      const fade = t < holdEnd ? 1 : Math.max(0, 1 - (t - holdEnd) / Math.max(0.01, total - holdEnd));
      cinematic.goldRing.rotation.z += dt * 4.2;
      cinematic.themeRing.rotation.z -= dt * 3.4;
      cinematic.goldRing.position.y = cinematic.ult ? 2.4 : 0;
      cinematic.themeRing.position.y = cinematic.ult ? 2.7 : 0;
      const hamsterUlt = cinematic.ult && cinematic.characterId === "hamster";
      const goldOpacity = cinematic.ult && !hamsterUlt ? 0.85 * fade : 0;
      const themeOpacity = cinematic.ult && !hamsterUlt ? 0.75 * fade : 0;
      (cinematic.goldRing.material as THREE.MeshBasicMaterial).opacity = goldOpacity;
      (cinematic.themeRing.material as THREE.MeshBasicMaterial).opacity = themeOpacity;
      cinematic.goldRing.visible = goldOpacity > 0.01;
      cinematic.themeRing.visible = themeOpacity > 0.01;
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
        const spikeOpacity = spikeOn ? 0.88 * (1 - spikeU) : 0;
        (spike.material as THREE.MeshBasicMaterial).opacity = spikeOpacity;
        spike.visible = spikeOpacity > 0.01;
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
      const torusA = whirl ? 0.8 * fade : 0;
      const torusB = whirl ? 0.62 * fade : 0;
      (cinematic.toruses[0].material as THREE.MeshBasicMaterial).opacity = torusA;
      (cinematic.toruses[1].material as THREE.MeshBasicMaterial).opacity = torusB;
      cinematic.toruses[0].visible = torusA > 0.01;
      cinematic.toruses[1].visible = torusB > 0.01;

      cinematic.exhaustL.position.set(-0.62, 0.28, -2.85);
      cinematic.exhaustR.position.set(0.62, 0.28, -2.85);
      cinematic.exhaustL.rotation.x = Math.PI / 2.15;
      cinematic.exhaustR.rotation.x = Math.PI / 2.15;
      (cinematic.exhaustL.material as THREE.MeshBasicMaterial).opacity = whirl ? 0.78 * fade : 0;
      (cinematic.exhaustR.material as THREE.MeshBasicMaterial).opacity = whirl ? 0.78 * fade : 0;
      cinematic.exhaustL.visible = whirl;
      cinematic.exhaustR.visible = whirl;

      const riseAttr = cinematic.rise.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < 28; i += 1) {
        const u = (t * 0.85 + i * 0.07) % 1;
        const ang = i * 0.9;
        riseAttr.setXYZ(i, Math.cos(ang) * 0.35 * (1 - u), 0.4 + u * (SKILL_VFX.guardianY - 0.2), Math.sin(ang) * 0.35 * (1 - u));
      }
      riseAttr.needsUpdate = true;
      (cinematic.rise.material as THREE.PointsMaterial).opacity = whirl ? 0.7 * fade : 0;

      const showGuardian = Boolean(cinematic.video) && Boolean(cinematic.material.uniforms.map.value) && t >= SKILL_VFX.guardianStart;
      cinematic.billboard.visible = showGuardian;
      if (showGuardian) {
        let scale = 1;
        if (t < SKILL_VFX.guardianPopEnd) {
          const u = (t - SKILL_VFX.guardianStart) / (SKILL_VFX.guardianPopEnd - SKILL_VFX.guardianStart);
          scale = u < 0.7 ? 0.2 + (1.12 - 0.2) * (u / 0.7) : 1.12 - 0.12 * ((u - 0.7) / 0.3);
        }
        const rise = t > SKILL_VFX.holdEnd ? (t - SKILL_VFX.holdEnd) * 1.6 : 0;
        const widthScale = cinematic.ult ? ULTIMATE_VFX.guardianWidth / SKILL_VFX.guardianWidth : 1;
        cinematic.billboard.scale.setScalar(Math.max(0.01, Math.min(1.45, scale * widthScale)));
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
      impact.reset();
      for (const flash of flashes) {
        flash.active = false;
        flash.mesh.visible = false;
      }
      for (const muzzle of muzzles) {
        muzzle.active = false;
        muzzle.root.visible = false;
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
      this.syncBrakeGuards([]);
      this.syncLockMarks([]);
      this.syncIncomingWarn(null);
      this.syncTelegraphs([]);
    },
    dispose() {
      this.reset();
      impact.dispose();
      cinematic.root.removeFromParent();
      cinematic.material.dispose();
      for (const flash of flashes) {
        flash.mesh.removeFromParent();
        flash.mesh.geometry.dispose();
        (flash.mesh.material as THREE.Material).dispose();
      }
      flashes.length = 0;
      for (const muzzle of muzzles) releaseFx(muzzle.root);
      muzzles.length = 0;
      for (const shot of shots) releaseFx(shot.root);
      shots.length = 0;
      for (const burst of hits) releaseFx(burst.root);
      hits.length = 0;
      for (const fx of acorns.values()) releaseFx(fx.root);
      acorns.clear();
      for (const fx of acornPool) releaseFx(fx.root);
      acornPool.length = 0;
      for (const fx of bolts.values()) releaseFx(fx.root);
      bolts.clear();
      for (const fx of boltPool) releaseFx(fx.root);
      boltPool.length = 0;
      for (const fx of meteors.values()) releaseFx(fx.root);
      meteors.clear();
      for (const fx of meteorPool) releaseFx(fx.root);
      meteorPool.length = 0;
      for (const group of ultFx.values()) releaseFx(group);
      ultFx.clear();
      for (const group of brakeShields.values()) releaseFx(group);
      brakeShields.clear();
      for (const group of lockMarks.values()) releaseFx(group);
      lockMarks.clear();
      incomingRing.removeFromParent();
      releaseFx(incomingRing);
      for (const fx of telegraphs.values()) {
        releaseFx(fx.casterRoot);
        releaseFx(fx.targetRoot);
      }
      telegraphs.clear();
      for (const fx of telegraphPool) {
        releaseFx(fx.casterRoot);
        releaseFx(fx.targetRoot);
      }
      telegraphPool.length = 0;
      for (const fx of debuffs.values()) releaseFx(fx.root);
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
