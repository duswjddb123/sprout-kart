import * as THREE from "three";
import { applySmokePoints, getSparkTexture, vfxTime } from "../utils/vfxNoise";
import { applyCharacterNoise, applyCharacterPoints, CHARACTER_VFX, characterNoiseTexture } from "./characterVfx";
import {
  BEAR_SLAB_ACTIVE_SEC,
  BEAR_SLAB_DEPLOY_SEC,
  BEAR_SLAB_OUTRO_SEC,
  BEAR_SLAB_SEGMENTS,
  BEAR_SLAB_WARN_SEC,
  ROAD_SURFACE_LIFT,
  SIDE_FENCE_HEIGHT,
} from "../config/constants";
import {
  BEAR_SLAB_HALF_W,
  clampLatToCorridor,
  slabFenceD,
  slabIsLive,
  slabSample,
  type BearSlab,
} from "../game/bearSlab";
import type { TrackRuntime } from "../game/tracks/trackData";
import { CIRCLE_ALPHA_MAP, FLAME_ALPHA_MAP } from "./alphaMaps";

const POOL = 4;
const ICE = CHARACTER_VFX.bear.base;
const ICE_CORE = CHARACTER_VFX.bear.core;
const FROST_COUNT = 36;
const SPIKE_COUNT = 40;
const SPIKE_PER_SIDE = 20;
const SHARD_COUNT = 24;
const SMOKE_COUNT = 16;
const BOLT_COUNT = 3;
const BOLT_POINTS = 8;
const SLAM_SEC = 0.35;
const SPIKE_START_SEC = 0.45;
const SPIKE_RISE_SEC = 0.25;
const Y_LIFT = ROAD_SURFACE_LIFT + 0.07;
const ROAD_Y = ROAD_SURFACE_LIFT;

interface HalfMesh {
  mesh: THREE.Mesh;
  rim: THREE.LineSegments;
  positions: Float32Array;
  uvs: Float32Array;
}

interface SlabView {
  root: THREE.Group;
  left: HalfMesh;
  right: HalfMesh;
  cracks: THREE.Line[];
  frost: THREE.Points;
  frostPos: Float32Array;
  spikes: THREE.InstancedMesh;
  ownerId: string;
  live: boolean;
  lastAge: number;
}

export interface BearSlabCaster {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  local: boolean;
}

export interface BearSlabVfx {
  sync: (track: TrackRuntime, slabs: readonly BearSlab[], dt: number, casters?: readonly BearSlabCaster[]) => void;
  slamBurst: (points: { x: number; y: number; z: number }[]) => void;
  syncKartRings: (items: { id: string; x: number; y: number; z: number; yaw: number; tone: "boost" | "slow" }[]) => void;
  reset: () => void;
  dispose: () => void;
}

const dummy = new THREE.Object3D();
const spikeUp = new THREE.Vector3(0, 1, 0);
const spikeNormal = new THREE.Vector3();

function easeOutBack(t: number): number {
  const c = 1.70158;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

function easeInCubic(t: number): number {
  return t * t * t;
}

function easeOutCubic(t: number): number {
  const u = 1 - t;
  return 1 - u * u * u;
}

function makeIceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const wash = ctx.createLinearGradient(0, 0, 0, 512);
    wash.addColorStop(0, "#38BDF8");
    wash.addColorStop(0.45, "#E0F2FE");
    wash.addColorStop(1, "#38BDF8");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 90; i += 1) {
      ctx.fillStyle = `rgba(255,255,255,${0.05 + (i % 6) * 0.03})`;
      ctx.fillRect((i * 53) % 256, (i * 97) % 512, 22, 7);
    }
    const crack = (seed: number, color: string, width: number): void => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      let x = 24 + (seed * 37) % 200;
      let y = 8;
      ctx.moveTo(x, y);
      for (let i = 0; i < 18; i += 1) {
        x = 12 + ((x * 5 + seed * 19 + i * 31) % 232);
        y += 28;
        ctx.lineTo(x, y);
        if (i % 3 === 0) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + ((i % 2) * 2 - 1) * 28, y + 16);
          ctx.moveTo(x, y);
        }
      }
      ctx.stroke();
    };
    crack(1, "rgba(230,252,255,0.92)", 2.4);
    crack(4, "rgba(120,214,255,0.78)", 1.6);
    crack(8, "rgba(255,255,255,0.7)", 1.2);
    ctx.strokeStyle = "rgba(236,255,255,0.96)";
    ctx.lineWidth = 16;
    ctx.strokeRect(7, 7, 242, 498);
    ctx.strokeStyle = "rgba(90,200,255,0.55)";
    ctx.lineWidth = 7;
    ctx.strokeRect(18, 18, 220, 476);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeIceMaterial(map: THREE.CanvasTexture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uMap: { value: map },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uWarn: { value: 0 },
      uFlow: { value: 0 },
      uVfxTime: vfxTime,
      uFrost: { value: characterNoiseTexture() },
      uIce: { value: new THREE.Color(ICE) },
      uIceCore: { value: new THREE.Color(ICE_CORE) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uWarn;
      uniform float uFlow;
      uniform float uVfxTime;
      varying vec2 vUv;
      varying vec3 vWorld;
      uniform sampler2D uFrost;
      uniform vec3 uIce;
      uniform vec3 uIceCore;
      void main() {
        vec2 uv = vUv;
        vec2 frostP = vec2(uv.x * 1.0 + uVfxTime * 0.02, uv.y * 6.0 - uVfxTime * 0.12);
        float frostN = texture2D(uFrost, frostP).r;
        float frostM = texture2D(uFrost, frostP * 2.0 + vec2(0.31, -uVfxTime * 0.08)).r;
        float frostK = smoothstep(0.35, 0.8, frostN * 0.7 + frostM * 0.4);
        vec3 tex = texture2D(uMap, vec2(uv.x, fract(uv.y * 1.6 + uFlow * 0.02))).rgb;
        float flow = fract(uv.y * 3.4 - uTime * 0.55 - uFlow + frostN * 0.35);
        float vein = smoothstep(0.78, 0.98, sin((uv.x * 18.0 + flow * 6.0) * 3.1415) * 0.5 + 0.5);
        float crack = smoothstep(0.86, 0.99, abs(sin((uv.x * 7.0 - uv.y * 11.0 + uTime * 0.2) * 3.1415)));
        float rim = smoothstep(0.0, 0.08, uv.x) * smoothstep(0.0, 0.08, 1.0 - uv.x);
        rim *= smoothstep(0.0, 0.05, uv.y) * smoothstep(0.0, 0.05, 1.0 - uv.y);
        vec3 ice = mix(uIce, uIceCore, flow * 0.6);
        ice = mix(ice, tex, 0.6);
        ice += uIce * vein * 0.35;
        ice += uIceCore * crack * 0.22;
        ice = mix(ice * (0.82 + frostK * 0.3), uIceCore, frostK * 0.45);
        float edge = 1.0 - rim;
        ice += mix(uIce, uIceCore, frostK) * edge * 0.6;
        float blink = 0.55 + 0.45 * sin(uTime * 18.0);
        ice = mix(ice, uIceCore, uWarn * blink * 0.55);
        float alpha = uOpacity * (0.6 + frostK * 0.14 + edge * 0.22 + vein * 0.08 + crack * 0.06);
        gl_FragColor = vec4(ice, alpha);
      }
    `,
  });
}

function makeHalf(map: THREE.CanvasTexture): HalfMesh {
  const cols = 3;
  const rows = BEAR_SLAB_SEGMENTS + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices: number[] = [];
  for (let r = 0; r < BEAR_SLAB_SEGMENTS; r += 1) {
    for (let c = 0; c < cols - 1; c += 1) {
      const i = r * cols + c;
      indices.push(i, i + cols, i + 1, i + 1, i + cols, i + cols + 1);
    }
  }
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const ui = (r * cols + c) * 2;
      uvs[ui] = c / (cols - 1);
      uvs[ui + 1] = r / BEAR_SLAB_SEGMENTS;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const mesh = new THREE.Mesh(geo, makeIceMaterial(map));
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((BEAR_SLAB_SEGMENTS * 2 + 4) * 3), 3));
  const rim = new THREE.LineSegments(
    rimGeo,
    new THREE.LineBasicMaterial({ color: ICE_CORE, transparent: true, opacity: 0.0, depthWrite: false }),
  );
  rim.frustumCulled = false;
  return { mesh, rim, positions, uvs };
}

function writeVertex(target: Float32Array, index: number, x: number, y: number, z: number): void {
  const i = index * 3;
  target[i] = x;
  target[i + 1] = y;
  target[i + 2] = z;
}

function deployPose(
  track: TrackRuntime,
  slab: BearSlab,
  u: number,
  side: -1 | 1,
  lat01: number,
  age: number,
): { x: number; y: number; z: number } {
  const sample = slabSample(track, slab, u);
  const fenceD = slabFenceD(track, sample.s, side);
  const innerD = slab.centerD;
  const outerD = slab.centerD + side * BEAR_SLAB_HALF_W;
  const fallenD = clampLatToCorridor(track, sample.s, innerD + (outerD - innerD) * lat01);
  const standH = Math.min(SIDE_FENCE_HEIGHT * 1.08, BEAR_SLAB_HALF_W * 0.96);
  const free = 1 - lat01;
  const riseEnd = 0.3;
  const hangEnd = 0.38;
  let d = fenceD;
  let h = ROAD_Y;
  if (age < 0.15) {
    d = fenceD;
    h = ROAD_Y;
  } else if (age < riseEnd) {
    const t = Math.max(0, easeOutBack((age - 0.15) / 0.15));
    d = fenceD;
    h = ROAD_Y + standH * free * t;
  } else if (age < hangEnd) {
    d = fenceD + Math.sin(age * 42) * 0.025 * free;
    h = ROAD_Y + standH * free + Math.sin(age * 28) * 0.04 * free;
  } else if (age < BEAR_SLAB_DEPLOY_SEC) {
    const t = easeInCubic((age - hangEnd) / (BEAR_SLAB_DEPLOY_SEC - hangEnd));
    const reach = Math.abs(fallenD - fenceD);
    d = fenceD + (fallenD - fenceD) * t;
    const upright = standH * free * Math.cos(t * Math.PI * 0.5);
    const arc = Math.sin(t * Math.PI) * (0.48 + reach * 0.07) * free;
    h = ROAD_Y + upright + (Y_LIFT - ROAD_Y) * t + arc;
  } else {
    const outroStart = BEAR_SLAB_DEPLOY_SEC + BEAR_SLAB_ACTIVE_SEC;
    const sink = age > outroStart ? Math.min(1, (age - outroStart) / BEAR_SLAB_OUTRO_SEC) : 0;
    d = fallenD;
    h = Y_LIFT - sink * 0.22;
  }
  return {
    x: sample.x + sample.bx * d + sample.ux * h,
    y: sample.y + sample.by * d + sample.uy * h,
    z: sample.z + sample.bz * d + sample.uz * h,
  };
}

function updateHalf(track: TrackRuntime, slab: BearSlab, half: HalfMesh, side: -1 | 1, opacity: number, warn: number, time: number): void {
  const cols = 3;
  const rows = BEAR_SLAB_SEGMENTS + 1;
  for (let r = 0; r < rows; r += 1) {
    const u = r / BEAR_SLAB_SEGMENTS;
    for (let c = 0; c < cols; c += 1) {
      const lat01 = c / (cols - 1);
      const p = deployPose(track, slab, u, side, lat01, slab.age);
      writeVertex(half.positions, r * cols + c, p.x, p.y, p.z);
    }
  }
  const pos = half.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
  pos.needsUpdate = true;
  const mat = half.mesh.material as THREE.ShaderMaterial;
  mat.uniforms.uTime.value = time;
  mat.uniforms.uOpacity.value = opacity;
  mat.uniforms.uWarn.value = warn;
  mat.uniforms.uFlow.value = slab.s0 * 0.01;
  half.mesh.visible = opacity > 0.02;
  const rimPos = half.rim.geometry.getAttribute("position") as THREE.BufferAttribute;
  let w = 0;
  for (let r = 0; r < BEAR_SLAB_SEGMENTS; r += 1) {
    const a = r * cols;
    const b = (r + 1) * cols;
    rimPos.setXYZ(w++, half.positions[a * 3], half.positions[a * 3 + 1] + 0.02, half.positions[a * 3 + 2]);
    rimPos.setXYZ(w++, half.positions[b * 3], half.positions[b * 3 + 1] + 0.02, half.positions[b * 3 + 2]);
    const ao = a + 2;
    const bo = b + 2;
    rimPos.setXYZ(w++, half.positions[ao * 3], half.positions[ao * 3 + 1] + 0.02, half.positions[ao * 3 + 2]);
    rimPos.setXYZ(w++, half.positions[bo * 3], half.positions[bo * 3 + 1] + 0.02, half.positions[bo * 3 + 2]);
  }
  const last = BEAR_SLAB_SEGMENTS * cols;
  rimPos.setXYZ(w++, half.positions[0], half.positions[1] + 0.02, half.positions[2]);
  rimPos.setXYZ(w++, half.positions[2 * 3], half.positions[2 * 3 + 1] + 0.02, half.positions[2 * 3 + 2]);
  rimPos.setXYZ(w++, half.positions[last * 3], half.positions[last * 3 + 1] + 0.02, half.positions[last * 3 + 2]);
  rimPos.setXYZ(w++, half.positions[(last + 2) * 3], half.positions[(last + 2) * 3 + 1] + 0.02, half.positions[(last + 2) * 3 + 2]);
  rimPos.needsUpdate = true;
  (half.rim.material as THREE.LineBasicMaterial).opacity = opacity * 0.95;
  half.rim.visible = opacity > 0.02;
}

function updateCracks(track: TrackRuntime, slab: BearSlab, cracks: THREE.Line[], opacity: number): void {
  for (let sideIndex = 0; sideIndex < 2; sideIndex += 1) {
    const side = sideIndex === 0 ? -1 : 1;
    const line = cracks[sideIndex];
    const attr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let r = 0; r <= BEAR_SLAB_SEGMENTS; r += 1) {
      const sample = slabSample(track, slab, r / BEAR_SLAB_SEGMENTS);
      const d = slabFenceD(track, sample.s, side);
      attr.setXYZ(
        r,
        sample.x + sample.bx * d + sample.ux * (ROAD_SURFACE_LIFT + 0.04),
        sample.y + sample.by * d + sample.uy * (ROAD_SURFACE_LIFT + 0.04),
        sample.z + sample.bz * d + sample.uz * (ROAD_SURFACE_LIFT + 0.04),
      );
    }
    attr.needsUpdate = true;
    (line.material as THREE.LineBasicMaterial).opacity = opacity;
    line.visible = opacity > 0.02;
  }
}

function updateSpikes(track: TrackRuntime, slab: BearSlab, spikes: THREE.InstancedMesh): void {
  const activeEnd = BEAR_SLAB_DEPLOY_SEC + BEAR_SLAB_ACTIVE_SEC;
  const outro = slab.age > activeEnd ? Math.min(1, (slab.age - activeEnd) / BEAR_SLAB_OUTRO_SEC) : 0;
  const show = slab.age >= SPIKE_START_SEC && outro < 1;
  spikes.visible = show;
  if (!show) return;
  for (let i = 0; i < SPIKE_COUNT; i += 1) {
    const side: -1 | 1 = i < SPIKE_PER_SIDE ? -1 : 1;
    const slot = i % SPIKE_PER_SIDE;
    const u = slot / (SPIKE_PER_SIDE - 1);
    const delay = SPIKE_START_SEC + u * 0.48;
    const rise = easeOutCubic(Math.max(0, Math.min(1, (slab.age - delay) / SPIKE_RISE_SEC))) * (1 - outro);
    const sample = slabSample(track, slab, u);
    const edgeD = clampLatToCorridor(track, sample.s, slab.centerD + side * (slab.halfW + 0.62));
    if (Math.abs(edgeD - slab.centerD) < slab.halfW * 0.62) {
      dummy.position.set(0, -40, 0);
      dummy.scale.set(0, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      spikes.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const yaw = Math.atan2(sample.tx, sample.tz);
    dummy.position.set(
      sample.x + sample.bx * edgeD + sample.ux * (ROAD_Y + 0.02),
      sample.y + sample.by * edgeD + sample.uy * (ROAD_Y + 0.02),
      sample.z + sample.bz * edgeD + sample.uz * (ROAD_Y + 0.02),
    );
    if (sample.uy < 0.999) {
      dummy.quaternion.setFromUnitVectors(spikeUp, spikeNormal.set(sample.ux, sample.uy, sample.uz));
      dummy.rotateY(yaw);
      dummy.rotateZ(side * 0.48);
    } else {
      dummy.rotation.set(0, yaw, side * 0.48);
    }
    const tall = 0.78 + (slot % 4) * 0.16;
    dummy.scale.set(0.72 + (slot % 3) * 0.08, Math.max(0.001, rise * tall), 0.72 + (slot % 3) * 0.08);
    dummy.updateMatrix();
    spikes.setMatrixAt(i, dummy.matrix);
  }
  spikes.instanceMatrix.needsUpdate = true;
  dummy.quaternion.identity();
  dummy.rotation.set(0, 0, 0);
}

export function createBearSlabVfx(scene: THREE.Scene): BearSlabVfx {
  const iceTexture = makeIceTexture();
  const spikeGeo = new THREE.ConeGeometry(0.28, 1.55, 12);
  spikeGeo.translate(0, 0.775, 0);
  const spikeMat = new THREE.MeshBasicMaterial({
    color: 0xb7f4ff,
    map: FLAME_ALPHA_MAP,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  spikeMat.toneMapped = false;
  applyCharacterNoise(spikeMat, "bear", { strength: 0.7, rim: 0.8 });
  const shardGeo = new THREE.SphereGeometry(0.18, 8, 6);
  const shardMat = new THREE.MeshBasicMaterial({
    color: 0xd7fbff,
    map: CIRCLE_ALPHA_MAP,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  shardMat.toneMapped = false;
  applyCharacterNoise(shardMat, "bear", { shape: "spark", core: true, strength: 0.6 });

  const views: SlabView[] = [];
  for (let i = 0; i < POOL; i += 1) {
    const root = new THREE.Group();
    const left = makeHalf(iceTexture);
    const right = makeHalf(iceTexture);
    root.add(left.mesh, left.rim, right.mesh, right.rim);
    const cracks: THREE.Line[] = [];
    for (let s = 0; s < 2; s += 1) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((BEAR_SLAB_SEGMENTS + 1) * 3), 3));
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: s === 0 ? ICE : ICE_CORE, transparent: true, opacity: 0, depthWrite: false }));
      line.frustumCulled = false;
      cracks.push(line);
      root.add(line);
    }
    const frostPos = new Float32Array(FROST_COUNT * 3);
    const frostGeo = new THREE.BufferGeometry();
    frostGeo.setAttribute("position", new THREE.BufferAttribute(frostPos, 3));
    const frost = new THREE.Points(
      frostGeo,
      applyCharacterPoints(new THREE.PointsMaterial({ color: ICE_CORE, map: getSparkTexture(), size: 0.16, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), "bear", true),
    );
    frost.frustumCulled = false;
    root.add(frost);
    const spikes = new THREE.InstancedMesh(spikeGeo, spikeMat, SPIKE_COUNT);
    spikes.castShadow = false;
    spikes.receiveShadow = false;
    spikes.frustumCulled = false;
    spikes.visible = false;
    for (let spike = 0; spike < SPIKE_COUNT; spike += 1) {
      dummy.position.set(0, -40, 0);
      dummy.scale.set(0, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      spikes.setMatrixAt(spike, dummy.matrix);
    }
    spikes.instanceMatrix.needsUpdate = true;
    root.add(spikes);
    root.visible = false;
    scene.add(root);
    views.push({ root, left, right, cracks, frost, frostPos, spikes, ownerId: "", live: false, lastAge: 0 });
  }

  const bolts: THREE.Line[] = [];
  for (let i = 0; i < BOLT_COUNT; i += 1) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(BOLT_POINTS * 3), 3));
    const line = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({
        color: i === 1 ? ICE_CORE : ICE,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    line.frustumCulled = false;
    line.visible = false;
    scene.add(line);
    bolts.push(line);
  }
  let boltStamp = -1;

  const whirl = new THREE.Group();
  const whirlRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i += 1) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.35 + i * 0.42, 0.07 + i * 0.015, 8, 28),
      applyCharacterNoise(new THREE.MeshBasicMaterial({
        color: ICE,
        map: CIRCLE_ALPHA_MAP,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }), "bear", { core: i === 2, boost: 1.3 }),
    );
    ring.rotation.x = Math.PI / 2 + (i - 1) * 0.42;
    ring.castShadow = false;
    ring.receiveShadow = false;
    whirlRings.push(ring);
    whirl.add(ring);
  }
  whirl.visible = false;
  scene.add(whirl);

  const shock = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 2.15, 40),
    applyCharacterNoise(new THREE.MeshBasicMaterial({
      color: ICE,
      map: CIRCLE_ALPHA_MAP,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }), "bear", { shape: "ring", boost: 1.3 }),
  );
  shock.rotation.x = -Math.PI / 2;
  shock.visible = false;
  shock.castShadow = false;
  scene.add(shock);
  let shockLife = 0;

  const smokePos = new Float32Array(SMOKE_COUNT * 3);
  const smokeVel = new Float32Array(SMOKE_COUNT * 3);
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute("position", new THREE.BufferAttribute(smokePos, 3));
  const smoke = new THREE.Points(
    smokeGeo,
    new THREE.PointsMaterial({
      color: ICE_CORE,
      size: 0.85,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const smokePuffs = applySmokePoints(smoke, SMOKE_COUNT);
  smoke.frustumCulled = false;
  smoke.visible = false;
  scene.add(smoke);
  let smokeLife = 0;

  const shards = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT);
  shards.castShadow = false;
  shards.receiveShadow = false;
  shards.frustumCulled = false;
  shards.visible = false;
  for (let shard = 0; shard < SHARD_COUNT; shard += 1) {
    dummy.position.set(0, -40, 0);
    dummy.scale.set(0, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    shards.setMatrixAt(shard, dummy.matrix);
  }
  shards.instanceMatrix.needsUpdate = true;
  scene.add(shards);
  const shardState = Array.from({ length: SHARD_COUNT }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, life: 0, ground: 0,
  }));

  const exhaustL = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 1.35, 12),
    applyCharacterNoise(
      new THREE.MeshBasicMaterial({ color: ICE, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
      "bear",
      { shape: "flame", boost: 1.4 },
    ),
  );
  const exhaustR = exhaustL.clone();
  exhaustL.castShadow = false;
  exhaustR.castShadow = false;
  exhaustL.visible = false;
  exhaustR.visible = false;
  scene.add(exhaustL, exhaustR);

  const writeBolt = (line: THREE.Line, seed: number, caster: BearSlabCaster, side: number): void => {
    const attr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
    const fwdX = Math.sin(caster.yaw);
    const fwdZ = Math.cos(caster.yaw);
    const rightX = Math.cos(caster.yaw);
    const rightZ = -Math.sin(caster.yaw);
    for (let s = 0; s < BOLT_POINTS; s += 1) {
      const u = s / (BOLT_POINTS - 1);
      const jitter = Math.sin(seed * 11.7 + s * 2.4) * (1 - u) * 1.8;
      const along = 1.8 + u * 0.55;
      attr.setXYZ(
        s,
        caster.x + fwdX * along + rightX * (side * 0.7 + jitter),
        caster.y + 35 * (1 - u) + 0.05,
        caster.z + fwdZ * along + rightZ * (side * 0.7 + jitter),
      );
    }
    attr.needsUpdate = true;
  };

  const fireSlam = (point: { x: number; y: number; z: number }): void => {
    shockLife = 0.55;
    shock.visible = true;
    shock.position.set(point.x, point.y + 0.08, point.z);
    shock.scale.setScalar(0.7);
    (shock.material as THREE.MeshBasicMaterial).opacity = 0.95;
    smokeLife = 0.7;
    smoke.visible = true;
    (smoke.material as THREE.PointsMaterial).opacity = 0.72;
    for (let i = 0; i < SMOKE_COUNT; i += 1) {
      const ang = (i / SMOKE_COUNT) * Math.PI * 2;
      const speed = 3.2 + (i % 4) * 0.7;
      smokePuffs.data[i * 2] = Math.random() * Math.PI * 2;
      smokePuffs.data[i * 2 + 1] = 1;
      smokePos[i * 3] = point.x;
      smokePos[i * 3 + 1] = point.y + 0.2;
      smokePos[i * 3 + 2] = point.z;
      smokeVel[i * 3] = Math.cos(ang) * speed;
      smokeVel[i * 3 + 1] = 0.8 + (i % 3) * 0.35;
      smokeVel[i * 3 + 2] = Math.sin(ang) * speed;
    }
    (smoke.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    smokePuffs.attribute.needsUpdate = true;
    shards.visible = true;
    for (let i = 0; i < SHARD_COUNT; i += 1) {
      const shard = shardState[i];
      const ang = (i / SHARD_COUNT) * Math.PI * 2 + (i % 3) * 0.2;
      const speed = 4.5 + (i % 5) * 0.85;
      shard.x = point.x + Math.cos(ang) * 0.4;
      shard.y = point.y + 0.3;
      shard.z = point.z + Math.sin(ang) * 0.4;
      shard.vx = Math.cos(ang) * speed;
      shard.vy = 5.2 + (i % 4) * 0.9;
      shard.vz = Math.sin(ang) * speed;
      shard.spin = 6 + (i % 5);
      shard.life = 0.72;
      shard.ground = point.y + 0.08;
    }
  };

  const hideView = (view: SlabView): void => {
    view.live = false;
    view.ownerId = "";
    view.lastAge = 0;
    view.root.visible = false;
    view.spikes.visible = false;
  };

  const hideSpectacle = (): void => {
    for (const bolt of bolts) bolt.visible = false;
    whirl.visible = false;
    shock.visible = false;
    shockLife = 0;
    smoke.visible = false;
    smokeLife = 0;
    shards.visible = false;
    for (const shard of shardState) shard.life = 0;
    exhaustL.visible = false;
    exhaustR.visible = false;
    boltStamp = -1;
  };

  return {
    sync(track, slabs, dt, casters = []) {
      const liveIds = new Set(slabs.filter(slabIsLive).map((slab) => slab.ownerId));
      for (const view of views) {
        if (view.live && !liveIds.has(view.ownerId)) hideView(view);
      }
      let spectacle: BearSlab | null = null;
      for (const slab of slabs) {
        if (!slabIsLive(slab)) continue;
        let view = views.find((item) => item.live && item.ownerId === slab.ownerId);
        if (!view) {
          view = views.find((item) => !item.live);
          if (!view) continue;
          view.live = true;
          view.ownerId = slab.ownerId;
          view.lastAge = 0;
        }
        if (view.lastAge < SLAM_SEC && slab.age >= SLAM_SEC) {
          const sample = slabSample(track, slab, 0.18);
          fireSlam({
            x: sample.x + sample.bx * slab.centerD + sample.ux * ROAD_Y,
            y: sample.y + sample.by * slab.centerD + sample.uy * ROAD_Y,
            z: sample.z + sample.bz * slab.centerD + sample.uz * ROAD_Y,
          });
        }
        view.lastAge = slab.age;
        if (!spectacle || slab.age < spectacle.age) spectacle = slab;
        view.root.visible = true;
        const activeEnd = BEAR_SLAB_DEPLOY_SEC + BEAR_SLAB_ACTIVE_SEC;
        const warnStart = activeEnd - BEAR_SLAB_WARN_SEC;
        let opacity = 0;
        if (slab.age < 0.15) opacity = 0;
        else if (slab.age < BEAR_SLAB_DEPLOY_SEC) opacity = 0.62 + 0.32 * ((slab.age - 0.15) / 0.4);
        else if (slab.age < activeEnd) opacity = 0.96;
        else opacity = 0.96 * (1 - (slab.age - activeEnd) / BEAR_SLAB_OUTRO_SEC);
        const warn = slab.age >= warnStart && slab.age < activeEnd ? 1 : 0;
        const crackOp = slab.age < 0.2 ? Math.min(1, slab.age / 0.08) * (1 - Math.max(0, slab.age - 0.15) / 0.12) : 0;
        updateCracks(track, slab, view.cracks, crackOp);
        if (slab.age >= 0.15) {
          updateHalf(track, slab, view.left, 1, opacity, warn, slab.age);
          updateHalf(track, slab, view.right, -1, opacity, warn, slab.age);
        } else {
          view.left.mesh.visible = false;
          view.right.mesh.visible = false;
          view.left.rim.visible = false;
          view.right.rim.visible = false;
        }
        updateSpikes(track, slab, view.spikes);
        const frostOn = slab.age >= BEAR_SLAB_DEPLOY_SEC && slab.age < activeEnd + 0.1;
        const frostMat = view.frost.material as THREE.PointsMaterial;
        frostMat.opacity = frostOn ? 0.72 : 0;
        view.frost.visible = frostOn;
        if (frostOn) {
          for (let i = 0; i < FROST_COUNT; i += 1) {
            const u = (i / FROST_COUNT + slab.age * 0.08) % 1;
            const sample = slabSample(track, slab, u);
            const wobble = Math.sin(slab.age * 3.1 + i) * slab.halfW * 0.72;
            const d = clampLatToCorridor(track, sample.s, slab.centerD + wobble);
            const frostH = Y_LIFT + 0.18 + (i % 5) * 0.07 + Math.sin(slab.age * 4 + i) * 0.05;
            view.frostPos[i * 3] = sample.x + sample.bx * d + sample.ux * frostH;
            view.frostPos[i * 3 + 1] = sample.y + sample.by * d + sample.uy * frostH;
            view.frostPos[i * 3 + 2] = sample.z + sample.bz * d + sample.uz * frostH;
          }
          (view.frost.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
        }
      }

      const caster = spectacle ? casters.find((item) => item.id === spectacle?.ownerId) : undefined;
      const age = spectacle?.age ?? 0;
      const localBolt = Boolean(caster?.local) && age < SLAM_SEC;
      if (localBolt && caster) {
        const stamp = Math.floor(age / 0.05);
        if (stamp !== boltStamp) {
          boltStamp = stamp;
          bolts.forEach((bolt, index) => writeBolt(bolt, stamp + index * 1.7, caster, index - 1));
        }
        bolts.forEach((bolt, index) => {
          const flicker = (stamp + index) % 2 === 0 ? 0.95 : 0.28;
          (bolt.material as THREE.LineBasicMaterial).opacity = flicker * (1 - age / SLAM_SEC);
          bolt.visible = true;
        });
      } else {
        for (const bolt of bolts) bolt.visible = false;
      }

      if (caster && age < 0.9) {
        whirl.visible = true;
        whirl.position.set(caster.x, caster.y + 0.12, caster.z);
        whirl.rotation.y = caster.yaw;
        const fade = age > 0.7 ? 1 - (age - 0.7) / 0.2 : 1;
        whirlRings.forEach((ring, index) => {
          ring.rotation.z += dt * (5.2 + index * 1.4) * (index % 2 === 0 ? 1 : -1);
          (ring.material as THREE.MeshBasicMaterial).opacity = (0.82 - index * 0.12) * fade;
        });
      } else {
        whirl.visible = false;
      }

      if (caster && age >= SLAM_SEC && age < 0.85) {
        const pulse = 0.85 + Math.sin(age * 28) * 0.15;
        const backX = -Math.sin(caster.yaw);
        const backZ = -Math.cos(caster.yaw);
        const rightX = Math.cos(caster.yaw);
        const rightZ = -Math.sin(caster.yaw);
        const place = (mesh: THREE.Mesh, side: number): void => {
          mesh.visible = true;
          mesh.position.set(
            caster.x + backX * 1.55 + rightX * side * 0.55,
            caster.y + 0.28,
            caster.z + backZ * 1.55 + rightZ * side * 0.55,
          );
          mesh.rotation.set(Math.PI / 2, caster.yaw, 0);
          mesh.scale.setScalar(pulse);
          (mesh.material as THREE.MeshBasicMaterial).opacity = 0.88 * (1 - (age - SLAM_SEC) / 0.5);
        };
        place(exhaustL, -1);
        place(exhaustR, 1);
      } else {
        exhaustL.visible = false;
        exhaustR.visible = false;
      }

      if (shockLife > 0) {
        shockLife -= dt;
        const u = 1 - Math.max(0, shockLife) / 0.55;
        shock.scale.setScalar(0.7 + u * 11);
        (shock.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.95 * (1 - u));
        if (shockLife <= 0) shock.visible = false;
      }
      if (smokeLife > 0) {
        smokeLife -= dt;
        for (let i = 0; i < SMOKE_COUNT; i += 1) {
          smokeVel[i * 3] *= 0.96;
          smokeVel[i * 3 + 1] -= 1.4 * dt;
          smokeVel[i * 3 + 2] *= 0.96;
          const puffLeft = Math.max(0, smokeLife / 0.7);
          smokePuffs.data[i * 2] += dt * 0.8;
          smokePuffs.data[i * 2 + 1] = puffLeft * puffLeft * (3 - 2 * puffLeft);
          smokePos[i * 3] += smokeVel[i * 3] * dt;
          smokePos[i * 3 + 1] += smokeVel[i * 3 + 1] * dt;
          smokePos[i * 3 + 2] += smokeVel[i * 3 + 2] * dt;
        }
        (smoke.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    smokePuffs.attribute.needsUpdate = true;
        (smoke.material as THREE.PointsMaterial).opacity = 0.72;
        if (smokeLife <= 0) smoke.visible = false;
      }
      let anyShard = false;
      for (let i = 0; i < SHARD_COUNT; i += 1) {
        const shard = shardState[i];
        if (shard.life <= 0) {
          dummy.position.set(0, -40, 0);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          shards.setMatrixAt(i, dummy.matrix);
          continue;
        }
        anyShard = true;
        shard.life -= dt;
        shard.vy -= 18 * dt;
        shard.x += shard.vx * dt;
        shard.y += shard.vy * dt;
        shard.z += shard.vz * dt;
        if (shard.y < shard.ground) {
          shard.y = shard.ground;
          shard.vy *= -0.22;
          shard.vx *= 0.72;
          shard.vz *= 0.72;
        }
        dummy.position.set(shard.x, shard.y, shard.z);
        dummy.rotation.set(shard.life * shard.spin, shard.spin, shard.life * 3);
        dummy.scale.setScalar(0.7 + (i % 4) * 0.12);
        dummy.updateMatrix();
        shards.setMatrixAt(i, dummy.matrix);
      }
      shards.instanceMatrix.needsUpdate = true;
      shards.visible = anyShard;
    },
    slamBurst(points) {
      const point = points[0];
      if (point) fireSlam(point);
    },
    syncKartRings() {
      /* thin kart rings removed; slab hit feedback stays in speed/VFX */
    },
    reset() {
      for (const view of views) hideView(view);
      hideSpectacle();
    },
    dispose() {
      this.reset();
      for (const view of views) {
        view.root.removeFromParent();
        view.left.mesh.geometry.dispose();
        (view.left.mesh.material as THREE.Material).dispose();
        view.right.mesh.geometry.dispose();
        (view.right.mesh.material as THREE.Material).dispose();
        view.left.rim.geometry.dispose();
        (view.left.rim.material as THREE.Material).dispose();
        view.right.rim.geometry.dispose();
        (view.right.rim.material as THREE.Material).dispose();
        for (const crack of view.cracks) {
          crack.geometry.dispose();
          (crack.material as THREE.Material).dispose();
        }
        view.frost.geometry.dispose();
        (view.frost.material as THREE.Material).dispose();
        view.spikes.dispose();
      }
      iceTexture.dispose();
      spikeGeo.dispose();
      spikeMat.dispose();
      shardGeo.dispose();
      shardMat.dispose();
      for (const bolt of bolts) {
        bolt.removeFromParent();
        bolt.geometry.dispose();
        (bolt.material as THREE.Material).dispose();
      }
      whirl.removeFromParent();
      for (const ring of whirlRings) {
        ring.geometry.dispose();
        (ring.material as THREE.Material).dispose();
      }
      shock.removeFromParent();
      shock.geometry.dispose();
      (shock.material as THREE.Material).dispose();
      smoke.removeFromParent();
      smoke.geometry.dispose();
      (smoke.material as THREE.Material).dispose();
      shards.removeFromParent();
      shards.dispose();
      exhaustL.removeFromParent();
      exhaustR.removeFromParent();
      exhaustL.geometry.dispose();
      (exhaustL.material as THREE.Material).dispose();
      (exhaustR.material as THREE.Material).dispose();
    },
  };
}
