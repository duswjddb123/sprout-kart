import * as THREE from "three";
import {
  KART_METER_M,
  ROAD_SURFACE_LIFT,
  TANUKI_STEAL_FLY_SEC,
  TANUKI_TORNADO_LENGTH_KM,
  TANUKI_TORNADO_OUTRO_SEC,
  TANUKI_TORNADO_RISE_SEC,
  TANUKI_TORNADO_WIDTH_KM,
  TANUKI_ULT_SEC,
  TUNNEL_CLEARANCE,
} from "../config/constants";
import { tornadoWorld, type TanukiTornado } from "../game/tanukiTornado";
import { inTunnel, type TrackRuntime } from "../game/tracks/trackData";

const STORM_POOL = 2;
const STEAL_POOL = 8;
const CLOVER_ORBIT = 8;
const WIND_COUNT = 36;
const Y_MARK = ROAD_SURFACE_LIFT + 0.07;
const beamUp = new THREE.Vector3(0, 1, 0);
const beamDir = new THREE.Vector3();
const HALF_W = KART_METER_M * TANUKI_TORNADO_WIDTH_KM * 0.5;
const HALF_L = KART_METER_M * TANUKI_TORNADO_LENGTH_KM * 0.5;
const HEIGHT = KART_METER_M * TANUKI_TORNADO_LENGTH_KM;

export interface TanukiStealFx {
  ownerId: string;
  fromId: string;
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  age: number;
  bonus: boolean;
}

export interface TanukiPullView {
  id: string;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
}

export interface TanukiTornadoVfx {
  sync: (track: TrackRuntime, storms: readonly TanukiTornado[], steals: readonly TanukiStealFx[], pulls: readonly TanukiPullView[], dt: number) => void;
  reset: () => void;
  dispose: () => void;
}

interface StormView {
  root: THREE.Group;
  ring: THREE.Mesh;
  ringInner: THREE.Mesh;
  funnelA: THREE.Mesh;
  funnelB: THREE.Mesh;
  funnelC: THREE.Mesh;
  clovers: THREE.Group[];
  wind: THREE.Points;
  windPos: Float32Array;
  live: boolean;
  ownerId: string;
}

interface StealView {
  root: THREE.Group;
  clover: THREE.Group;
  gold: THREE.Group;
  beam: THREE.Mesh;
  live: boolean;
}

interface PullView {
  line: THREE.Line;
  positions: Float32Array;
  live: boolean;
  id: string;
}

function makeSoftSprite(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.55, "rgba(255,255,255,0.45)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function disableShadows(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh || (obj as THREE.Points).isPoints || (obj as THREE.Line).isLine) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    }
  });
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

function makeClover(gold: boolean): THREE.Group {
  const group = new THREE.Group();
  const color = gold ? 0xffd24a : 0x2ecc71;
  const emit = gold ? 0xffb300 : 0x7dffb0;
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: emit,
    emissiveIntensity: 1.15,
    roughness: 0.32,
    metalness: 0.08,
  });
  for (let i = 0; i < 4; i += 1) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat);
    const ang = (i / 4) * Math.PI * 2;
    leaf.position.set(Math.cos(ang) * 0.14, Math.sin(ang) * 0.14, 0);
    leaf.scale.set(1, 0.72, 0.38);
    group.add(leaf);
  }
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.03, 0.22, 5),
    new THREE.MeshStandardMaterial({ color: 0x3f9d45, roughness: 0.5 }),
  );
  stem.position.y = -0.2;
  group.add(stem);
  disableShadows(group);
  return group;
}

function makeFunnel(radiusTop: number, radiusBot: number, height: number, color: number, opacity: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBot, height, 18, 1, true),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

function makeStorm(): StormView {
  const root = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 1, 36),
    new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.scale.set(HALF_W, HALF_L, 1);
  ring.position.y = Y_MARK;
  const ringInner = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.52, 28),
    new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  ringInner.rotation.x = -Math.PI / 2;
  ringInner.scale.set(HALF_W, HALF_L, 1);
  ringInner.position.y = Y_MARK + 0.01;
  const funnelA = makeFunnel(HALF_W * 0.22, HALF_W * 0.92, HEIGHT, 0x22e58b, 0.18);
  funnelA.position.y = HEIGHT * 0.5;
  funnelA.scale.z = HALF_L / HALF_W;
  const funnelB = makeFunnel(HALF_W * 0.16, HALF_W * 0.7, HEIGHT * 0.86, 0x7dffb0, 0.14);
  funnelB.position.y = HEIGHT * 0.46;
  funnelB.scale.z = HALF_L / HALF_W;
  const funnelC = makeFunnel(HALF_W * 0.1, HALF_W * 0.48, HEIGHT * 0.7, 0xeafff2, 0.1);
  funnelC.position.y = HEIGHT * 0.4;
  funnelC.scale.z = HALF_L / HALF_W;
  const clovers = Array.from({ length: CLOVER_ORBIT }, (_, i) => {
    const clover = makeClover(i % 2 === 0);
    root.add(clover);
    return clover;
  });
  const windPos = new Float32Array(WIND_COUNT * 3);
  const windGeo = new THREE.BufferGeometry();
  windGeo.setAttribute("position", new THREE.BufferAttribute(windPos, 3));
  const wind = new THREE.Points(
    windGeo,
    new THREE.PointsMaterial({ color: 0xb8ffd4, map: makeSoftSprite(), size: 0.14, transparent: true, opacity: 0.82, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  wind.frustumCulled = false;
  root.add(ring, ringInner, funnelA, funnelB, funnelC, wind);
  disableShadows(root);
  root.visible = false;
  return { root, ring, ringInner, funnelA, funnelB, funnelC, clovers, wind, windPos, live: false, ownerId: "" };
}

function makeSteal(): StealView {
  const root = new THREE.Group();
  const clover = makeClover(false);
  const gold = makeClover(true);
  gold.visible = false;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.03, 1, 6, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.82, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  beam.frustumCulled = false;
  root.add(clover, gold, beam);
  disableShadows(root);
  root.visible = false;
  return { root, clover, gold, beam, live: false };
}

function makePull(): PullView {
  const positions = new Float32Array(6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const line = new THREE.Line(
    geo,
    new THREE.LineBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  line.frustumCulled = false;
  line.castShadow = false;
  line.receiveShadow = false;
  line.visible = false;
  return { line, positions, live: false, id: "" };
}

export function createTanukiTornadoVfx(scene: THREE.Scene): TanukiTornadoVfx {
  const storms = Array.from({ length: STORM_POOL }, () => {
    const view = makeStorm();
    scene.add(view.root);
    return view;
  });
  const steals = Array.from({ length: STEAL_POOL }, () => {
    const view = makeSteal();
    scene.add(view.root);
    return view;
  });
  const pulls = Array.from({ length: 4 }, () => {
    const view = makePull();
    scene.add(view.line);
    return view;
  });

  return {
    sync(track, stormList, stealList, pullList, dt) {
      const liveStorm = new Set(stormList.map((item) => item.ownerId));
      for (const view of storms) {
        if (view.live && !liveStorm.has(view.ownerId)) {
          view.live = false;
          view.root.visible = false;
        }
      }
      for (const storm of stormList) {
        let view = storms.find((item) => item.live && item.ownerId === storm.ownerId);
        if (!view) {
          view = storms.find((item) => !item.live) ?? storms[0];
          view.live = true;
          view.ownerId = storm.ownerId;
        }
        const world = tornadoWorld(track, storm);
        view.root.visible = true;
        view.root.position.set(world.x, world.y, world.z);
        view.root.rotation.y = world.yaw;
        const riseU = Math.min(1, Math.max(0, (storm.age - 0.3) / Math.max(0.01, TANUKI_TORNADO_RISE_SEC - 0.3)));
        const rise = storm.age < 0.3 ? 0.08 : easeOutBack(riseU);
        const heightMul = inTunnel(track, world.s) ? Math.min(1, (TUNNEL_CLEARANCE - 1.15) / HEIGHT) : 1;
        const outroStart = TANUKI_ULT_SEC - 0.6;
        const outro = storm.age > outroStart ? Math.min(1, (storm.age - outroStart) / (0.6 + TANUKI_TORNADO_OUTRO_SEC)) : 0;
        const fade = 1 - Math.min(1, Math.max(0, (storm.age - TANUKI_ULT_SEC) / TANUKI_TORNADO_OUTRO_SEC));
        const spin = storm.age * (outro > 0 ? 11.2 : 5.4);
        const thin = 1 - outro * 0.62;
        view.funnelA.rotation.y = spin;
        view.funnelB.rotation.y = -spin * 1.25;
        view.funnelC.rotation.y = spin * 1.55;
        view.funnelA.scale.set(rise * thin, rise * heightMul * (1 + outro * 0.18), rise * thin * (HALF_L / HALF_W));
        view.funnelB.scale.set(rise * 0.92 * thin, rise * heightMul * (1 + outro * 0.22), rise * thin * (HALF_L / HALF_W));
        view.funnelC.scale.set(rise * 0.8 * thin, rise * heightMul * (1 + outro * 0.26), rise * thin * (HALF_L / HALF_W));
        view.ring.rotation.z += dt * 2.8;
        view.ringInner.rotation.z -= dt * 3.6;
        const unfold = Math.min(1, storm.age / 0.3);
        const pulling = pullList.length > 0;
        view.ring.scale.set(HALF_W * unfold, HALF_L * unfold, 1);
        view.ringInner.scale.set(HALF_W * unfold, HALF_L * unfold, 1);
        (view.ring.material as THREE.MeshBasicMaterial).opacity = (pulling ? 0.94 : 0.78) * fade;
        (view.ringInner.material as THREE.MeshBasicMaterial).opacity = (pulling ? 0.8 : 0.62) * fade;
        (view.funnelA.material as THREE.MeshBasicMaterial).opacity = 0.18 * fade * rise;
        (view.funnelB.material as THREE.MeshBasicMaterial).opacity = 0.14 * fade * rise;
        (view.funnelC.material as THREE.MeshBasicMaterial).opacity = 0.1 * fade * rise;
        for (let i = 0; i < view.clovers.length; i += 1) {
          const t = storm.age * 1.8 + i * 0.7;
          const climb = ((t * 0.35) % 1);
          view.clovers[i].position.set(Math.cos(t) * HALF_W * (0.42 + climb * 0.38) * thin, 0.35 + climb * HEIGHT * heightMul * 0.88 * rise, Math.sin(t) * HALF_L * (0.42 + climb * 0.38) * thin);
          view.clovers[i].rotation.y = t;
          view.clovers[i].visible = rise > 0.2 && fade > 0.05;
          view.clovers[i].scale.setScalar(0.9 + outro * 0.55);
        }
        const density = pullList.length > 0 ? 1.45 : 1;
        for (let i = 0; i < WIND_COUNT; i += 1) {
          const t = storm.age * 2.2 * density + i * 0.17;
          const climb = ((t * 0.4) % 1);
          view.windPos[i * 3] = Math.cos(t) * HALF_W * (0.18 + climb * 0.62) * thin;
          view.windPos[i * 3 + 1] = 0.18 + climb * HEIGHT * heightMul * rise;
          view.windPos[i * 3 + 2] = Math.sin(t) * HALF_L * (0.18 + climb * 0.62) * thin;
        }
        view.wind.geometry.attributes.position.needsUpdate = true;
        (view.wind.material as THREE.PointsMaterial).opacity = 0.82 * fade;
      }

      for (let i = 0; i < steals.length; i += 1) {
        const view = steals[i];
        const item = stealList[i];
        if (!item || item.age >= TANUKI_STEAL_FLY_SEC) {
          view.live = false;
          view.root.visible = false;
          continue;
        }
        view.live = true;
        view.root.visible = true;
        const u = Math.min(1, item.age / TANUKI_STEAL_FLY_SEC);
        const ease = u * u * (3 - 2 * u);
        const lift = Math.sin(u * Math.PI) * (item.bonus ? 2.05 : 2.65);
        const x = item.fromX + (item.toX - item.fromX) * ease;
        const y = item.fromY + (item.toY - item.fromY) * ease + lift;
        const z = item.fromZ + (item.toZ - item.fromZ) * ease;
        view.clover.visible = !item.bonus;
        view.gold.visible = item.bonus;
        const shown = item.bonus ? view.gold : view.clover;
        shown.position.set(x, y, z);
        shown.rotation.y += dt * 9;
        shown.scale.setScalar(1.15 + Math.sin(u * Math.PI) * 0.25);
        view.beam.position.set((item.fromX + x) * 0.5, (item.fromY + y) * 0.5, (item.fromZ + z) * 0.5);
        (view.beam.material as THREE.MeshBasicMaterial).color.setHex(item.bonus ? 0xffe08a : 0x7dffb0);
        const dx = x - item.fromX;
        const dy = y - item.fromY;
        const dz = z - item.fromZ;
        const len = Math.hypot(dx, dy, dz) || 0.01;
        view.beam.scale.set(1, len, 1);
        beamDir.set(dx / len, dy / len, dz / len);
        view.beam.quaternion.setFromUnitVectors(beamUp, beamDir);
      }

      const livePull = new Set(pullList.map((item) => item.id));
      for (const view of pulls) {
        if (view.live && !livePull.has(view.id)) {
          view.live = false;
          view.line.visible = false;
        }
      }
      for (const item of pullList) {
        let view = pulls.find((entry) => entry.live && entry.id === item.id);
        if (!view) {
          view = pulls.find((entry) => !entry.live) ?? pulls[0];
          view.live = true;
          view.id = item.id;
        }
        view.line.visible = true;
        view.positions[0] = item.x;
        view.positions[1] = item.y + 0.55;
        view.positions[2] = item.z;
        view.positions[3] = item.tx;
        view.positions[4] = item.ty + 0.8;
        view.positions[5] = item.tz;
        view.line.geometry.attributes.position.needsUpdate = true;
      }
    },
    reset() {
      for (const view of storms) {
        view.live = false;
        view.root.visible = false;
      }
      for (const view of steals) {
        view.live = false;
        view.root.visible = false;
      }
      for (const view of pulls) {
        view.live = false;
        view.line.visible = false;
      }
    },
    dispose() {
      this.reset();
      const dump = (root: THREE.Object3D) => {
        root.removeFromParent();
        root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((item) => item.dispose());
          else mat?.dispose();
        });
      };
      for (const view of storms) dump(view.root);
      for (const view of steals) dump(view.root);
      for (const view of pulls) dump(view.line);
    },
  };
}
