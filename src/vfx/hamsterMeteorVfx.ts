import * as THREE from "three";
import { applyVfxNoise, getSmokeTexture, type VfxNoiseMode } from "../utils/vfxNoise";
import {
  HAMSTER_FINAL_BLAST_MARK_SEC,
  HAMSTER_METEOR_AFTERIMAGE_SEC,
  HAMSTER_METEOR_CRATER_SEC,
  HAMSTER_METEOR_GIANT_CRATER_SEC,
  HAMSTER_METEOR_GIANT_FIREBALL_SEC,
  HAMSTER_METEOR_GIANT_SCALE,
  HAMSTER_METEOR_WARN_LEAD,
  KART_METER_M,
  ROAD_SURFACE_LIFT,
} from "../config/constants";
import { finalBlastAxes, HAMSTER_FINAL_BLAST_HALF_L, HAMSTER_FINAL_BLAST_HALF_W, isFinalMeteor, meteorWorld, wrapTrackS, type HamsterMeteor } from "../game/hamsterMeteor";
import type { TrackRuntime } from "../game/tracks/trackData";
import { iceLoopWorldPoint } from "../game/tracks/iceLoop";
import { CIRCLE_ALPHA_MAP, FLAME_ALPHA_MAP } from "./alphaMaps";
import { applyCharacterNoise, CHARACTER_VFX, type CharacterVfxShape } from "./characterVfx";
import { isLowPowerGpu } from "../game/thermal";

const CONFUSE_POOL = 6;
const CONFUSE_HIDE_M = 55;
const POOL = 16;
const SPARK_PER = isLowPowerGpu() ? 8 : 18;
const SPARK_POOL = POOL * SPARK_PER;
const DEBRIS_POOL = 40;
const AFTER_POOL = 16;
const Y_MARK = ROAD_SURFACE_LIFT + 0.07;
const SMALL_SIZE = KART_METER_M * 0.92;

interface ConfuseFx {
  root: THREE.Group;
  ring: THREE.Mesh;
  stars: THREE.Mesh[];
  live: boolean;
  id: string;
}

interface MeteorView {
  root: THREE.Group;
  acorn: THREE.Group;
  body: THREE.Mesh;
  core: THREE.Mesh;
  cap: THREE.Mesh;
  shock: THREE.Mesh;
  coreTrail: THREE.Mesh;
  coreRibbon: THREE.Mesh;
  plasma: THREE.Mesh;
  marker: THREE.Group;
  warnRing: THREE.Mesh;
  warnFill: THREE.Mesh;
  magic: THREE.Group;
  magicRing: THREE.Mesh;
  magicInner: THREE.Mesh;
  crater: THREE.Mesh;
  shockA: THREE.Mesh;
  shockB: THREE.Mesh;
  fireball: THREE.Mesh;
  after: THREE.Mesh;
  live: boolean;
  id: string;
  kind: HamsterMeteor["kind"];
  lastX: number;
  lastY: number;
  lastZ: number;
  afterAge: number;
}

export interface HamsterConfuseView {
  id: string;
  x: number;
  y: number;
  z: number;
  remain: number;
}

export interface HamsterMeteorVfx {
  sync: (track: TrackRuntime, meteors: readonly HamsterMeteor[], camera: THREE.Camera, dt: number) => void;
  syncConfuse: (items: readonly HamsterConfuseView[], camera: THREE.Camera, dt: number) => void;
  reset: () => void;
  dispose: () => void;
}

const dummy = new THREE.Object3D();
const hiddenScale = new THREE.Vector3(0, 0, 0);

function disableShadows(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
    }
  });
}

function additive(color: number, opacity: number, flame = false, mode?: VfxNoiseMode): THREE.MeshBasicMaterial {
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

const BODY_GEO = new THREE.SphereGeometry(SMALL_SIZE * 0.72, 10, 8);
const CORE_GEO = new THREE.SphereGeometry(SMALL_SIZE * 0.38, 8, 6);
const CAP_GEO = new THREE.SphereGeometry(SMALL_SIZE * 0.62, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.52);
const SHOCK_GEO = new THREE.SphereGeometry(SMALL_SIZE * 0.95, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.52);
const TRAIL_GEO = new THREE.ConeGeometry(SMALL_SIZE * 0.42, SMALL_SIZE * 7.4, 6, 1, true);
const RIBBON_GEO = new THREE.PlaneGeometry(SMALL_SIZE * 0.72, SMALL_SIZE * 7.8);
const PLASMA_GEO = new THREE.ConeGeometry(SMALL_SIZE * 0.16, SMALL_SIZE * 12.5, 6, 1, true);
const WARN_RING_GEO = new THREE.RingGeometry(SMALL_SIZE * 0.72, SMALL_SIZE * 0.92, 16);
const WARN_FILL_GEO = new THREE.CircleGeometry(SMALL_SIZE * 0.7, 14);
const MAGIC_RING_GEO = new THREE.RingGeometry(1.6, 2.15, 20);
const MAGIC_INNER_GEO = new THREE.RingGeometry(0.7, 1.05, 16);
const CRATER_GEO = new THREE.CircleGeometry(SMALL_SIZE * 0.7, 14);
const SHOCK_A_GEO = new THREE.RingGeometry(0.28, 0.52, 16);
const SHOCK_B_GEO = new THREE.RingGeometry(0.42, 0.7, 16);
const FIREBALL_GEO = new THREE.SphereGeometry(0.7, 8, 6);
const AFTER_GEO = new THREE.ConeGeometry(SMALL_SIZE * 0.22, SMALL_SIZE * 8.5, 6, 1, true);
for (const geo of [BODY_GEO, CORE_GEO, CAP_GEO, SHOCK_GEO, TRAIL_GEO, RIBBON_GEO, PLASMA_GEO, WARN_RING_GEO, WARN_FILL_GEO, MAGIC_RING_GEO, MAGIC_INNER_GEO, CRATER_GEO, SHOCK_A_GEO, SHOCK_B_GEO, FIREBALL_GEO, AFTER_GEO]) {
  geo.userData.sharedGpu = true;
}

function amber(color: number, opacity: number, flame = false, mode?: VfxNoiseMode, shape?: CharacterVfxShape): THREE.MeshBasicMaterial {
  const kind = shape ?? (mode === "radial" ? "ring" : "shell");
  const core = color === 0xfffde7 || color === 0xff9a2a || color === 0xff7a1a || color === 0xfff1b0 || color === 0xd7f3ff;
  const material = new THREE.MeshBasicMaterial({
    color,
    map: kind === "trail" || kind === "flame" ? null : flame ? FLAME_ALPHA_MAP : CIRCLE_ALPHA_MAP,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  if (isLowPowerGpu()) return material;
  return applyCharacterNoise(material, "hamster", { shape: kind, core, boost: 1.35 });
}

function hideInstance(mesh: THREE.InstancedMesh, index: number): void {
  dummy.position.set(0, -80, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.copy(hiddenScale);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

function makeView(): MeteorView {
  const root = new THREE.Group();
  const acorn = new THREE.Group();
  const bodyMat = new THREE.MeshBasicMaterial({ color: 0xff9800, transparent: true, opacity: 1, depthWrite: false });
  const body = new THREE.Mesh(
    BODY_GEO,
    isLowPowerGpu() ? bodyMat : applyCharacterNoise(bodyMat, "hamster", { strength: 0.45, rim: 0.7 }),
  );
  body.scale.set(0.92, 1.18, 0.92);
  const core = new THREE.Mesh(
    CORE_GEO,
    amber(0xfffde7, 0.95),
  );
  const capMat = new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 1, depthWrite: false });
  const cap = new THREE.Mesh(
    CAP_GEO,
    isLowPowerGpu() ? capMat : applyCharacterNoise(capMat, "hamster", { core: true, strength: 0.3, rim: 0.4 }),
  );
  cap.position.y = SMALL_SIZE * 0.42;
  const shock = new THREE.Mesh(
    SHOCK_GEO,
    amber(0x9ad8ff, 0.34),
  );
  shock.rotation.x = Math.PI / 2;
  shock.position.z = SMALL_SIZE * 0.42;
  const coreTrail = new THREE.Mesh(
    TRAIL_GEO,
    amber(0xffe08a, 0.78, true, undefined, "flame"),
  );
  coreTrail.rotation.x = Math.PI / 2;
  coreTrail.position.z = -SMALL_SIZE * 3.8;
  const coreRibbon = new THREE.Mesh(
    RIBBON_GEO,
    amber(0xffb347, 0.62, true, undefined, "trail"),
  );
  coreRibbon.position.z = -SMALL_SIZE * 3.9;
  const plasma = new THREE.Mesh(
    PLASMA_GEO,
    amber(0xd7f3ff, 0.55, true, undefined, "flame"),
  );
  plasma.rotation.x = Math.PI / 2;
  plasma.position.z = -SMALL_SIZE * 6.4;
  acorn.add(body, core, cap, shock, coreTrail, coreRibbon, plasma);

  const marker = new THREE.Group();
  const warnRing = new THREE.Mesh(WARN_RING_GEO, amber(0xff9a2a, 0.88, false, "radial"));
  const warnFill = new THREE.Mesh(WARN_FILL_GEO, amber(0xffd27a, 0.22, false, "radial"));
  marker.add(warnRing, warnFill);

  const magic = new THREE.Group();
  const magicRing = new THREE.Mesh(MAGIC_RING_GEO, amber(0xffc44a, 0, false, "radial"));
  const magicInner = new THREE.Mesh(MAGIC_INNER_GEO, amber(0xfff1b0, 0, false, "radial"));
  magicRing.visible = false;
  magicInner.visible = false;
  magic.add(magicRing, magicInner);

  const crater = new THREE.Mesh(
    CRATER_GEO,
    new THREE.MeshBasicMaterial({ color: 0x5a2410, map: getSmokeTexture(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
  );
  const shockA = new THREE.Mesh(SHOCK_A_GEO, amber(0xff9a2a, 0, false, "radial"));
  const shockB = new THREE.Mesh(SHOCK_B_GEO, amber(0xffe08a, 0, false, "radial"));
  const fireball = new THREE.Mesh(FIREBALL_GEO, amber(0xffb347, 0));
  const after = new THREE.Mesh(
    AFTER_GEO,
    amber(0xffe7b0, 0, true, undefined, "flame"),
  );
  after.rotation.x = Math.PI / 2;

  root.add(acorn, marker, magic, crater, shockA, shockB, fireball, after);
  if (isLowPowerGpu()) {
    plasma.visible = false;
    coreRibbon.visible = false;
    warnFill.visible = false;
    shock.visible = false;
    shockB.visible = false;
    cap.visible = false;
  }
  root.visible = false;
  disableShadows(root);
  return {
    root, acorn, body, core, cap, shock, coreTrail, coreRibbon, plasma,
    marker, warnRing, warnFill, magic, magicRing, magicInner,
    crater, shockA, shockB, fireball, after,
    live: false, id: "", kind: "small", lastX: 0, lastY: 0, lastZ: 0, afterAge: 99,
  };
}

const alignScratch = {
  pos: new THREE.Vector3(),
  ahead: new THREE.Vector3(),
  tangent: new THREE.Vector3(),
  normal: new THREE.Vector3(),
  binormal: new THREE.Vector3(),
  mat: new THREE.Matrix4(),
};

function alignToTrack(obj: THREE.Object3D, track: TrackRuntime, s: number, d: number, lift: number): void {
  const world = meteorWorld(track, s, d);
  const ahead = meteorWorld(track, wrapTrackS(s + 1.4, track.length), d);
  alignScratch.pos.set(world.x, world.y + lift, world.z);
  alignScratch.ahead.set(ahead.x, ahead.y + lift, ahead.z);
  alignScratch.tangent.subVectors(alignScratch.ahead, alignScratch.pos).normalize();
  alignScratch.normal.set(world.nx, 0, world.nz).normalize();
  alignScratch.binormal.crossVectors(alignScratch.tangent, alignScratch.normal).normalize();
  alignScratch.normal.crossVectors(alignScratch.binormal, alignScratch.tangent).normalize();
  alignScratch.mat.makeBasis(alignScratch.normal, alignScratch.tangent, alignScratch.binormal);
  obj.position.copy(alignScratch.pos);
  obj.quaternion.setFromRotationMatrix(alignScratch.mat);
}

/** 판정과 같은 평면 축에 맞추고, 경사에서도 수평 투영 크기가 판정 영역과 같게 늘린다. */
function alignBlastMark(obj: THREE.Object3D, track: TrackRuntime, meteor: HamsterMeteor, lift: number): void {
  const loop = iceLoopWorldPoint(track, meteor.s, meteor.d, lift);
  if (loop) {
    const f = loop.frame;
    alignScratch.normal.set(f.bx, f.by, f.bz).normalize();
    alignScratch.tangent.set(f.tx, f.ty, f.tz).normalize();
    alignScratch.binormal.crossVectors(alignScratch.normal, alignScratch.tangent).normalize();
    alignScratch.mat.makeBasis(alignScratch.normal, alignScratch.tangent, alignScratch.binormal);
    obj.position.set(loop.x, loop.y, loop.z);
    obj.quaternion.setFromRotationMatrix(alignScratch.mat);
    obj.scale.set(1, 1, 1);
    return;
  }
  const axes = finalBlastAxes(track, meteor);
  const stretch = Math.hypot(1, axes.slope);
  alignScratch.normal.set(axes.rightX, 0, axes.rightZ);
  alignScratch.tangent.set(axes.forwardX, axes.slope, axes.forwardZ).normalize();
  alignScratch.binormal.crossVectors(alignScratch.normal, alignScratch.tangent).normalize();
  alignScratch.mat.makeBasis(alignScratch.normal, alignScratch.tangent, alignScratch.binormal);
  obj.position.set(meteor.x, meteor.y + lift, meteor.z);
  obj.quaternion.setFromRotationMatrix(alignScratch.mat);
  obj.scale.set(1, stretch, 1);
}

function blastFrameGeometry(): THREE.BufferGeometry {
  const w = HAMSTER_FINAL_BLAST_HALF_W;
  const l = HAMSTER_FINAL_BLAST_HALF_L;
  const t = 0.6;
  const outer = new THREE.Shape();
  outer.moveTo(-w, -l);
  outer.lineTo(w, -l);
  outer.lineTo(w, l);
  outer.lineTo(-w, l);
  outer.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-w + t, -l + t);
  hole.lineTo(-w + t, l - t);
  hole.lineTo(w - t, l - t);
  hole.lineTo(w - t, -l + t);
  hole.closePath();
  outer.holes.push(hole);
  return new THREE.ShapeGeometry(outer);
}

function blastMaterial(color: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
}

function meteorScale(kind: HamsterMeteor["kind"]): number {
  return kind === "giant" ? HAMSTER_METEOR_GIANT_SCALE : 1;
}

export function createHamsterMeteorVfx(scene: THREE.Scene): HamsterMeteorVfx {
  const views: MeteorView[] = [];
  for (let i = 0; i < POOL; i += 1) {
    const view = makeView();
    scene.add(view.root);
    views.push(view);
  }

  const sparkMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.06, 0.06, 0.72),
    amber(0xff9a2a, 0.9, true, undefined, "spark"),
    SPARK_POOL,
  );
  sparkMesh.frustumCulled = false;
  sparkMesh.castShadow = false;
  sparkMesh.receiveShadow = false;
  scene.add(sparkMesh);

  const debrisMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.16, 8, 6),
    amber(0xff7a1a, 0.88, false, undefined, "spark"),
    DEBRIS_POOL,
  );
  debrisMesh.frustumCulled = false;
  debrisMesh.castShadow = false;
  debrisMesh.receiveShadow = false;
  scene.add(debrisMesh);

  const afterMesh = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.18, 6.4, 6, 1, true),
    amber(0xffe7b0, 0.28, true, undefined, "flame"),
    AFTER_POOL,
  );
  afterMesh.frustumCulled = false;
  afterMesh.castShadow = false;
  afterMesh.receiveShadow = false;
  scene.add(afterMesh);

  for (let i = 0; i < SPARK_POOL; i += 1) hideInstance(sparkMesh, i);
  for (let i = 0; i < DEBRIS_POOL; i += 1) hideInstance(debrisMesh, i);
  for (let i = 0; i < AFTER_POOL; i += 1) hideInstance(afterMesh, i);
  sparkMesh.instanceMatrix.needsUpdate = true;
  debrisMesh.instanceMatrix.needsUpdate = true;
  afterMesh.instanceMatrix.needsUpdate = true;

  const confuseViews: ConfuseFx[] = [];
  const starGeo = new THREE.SphereGeometry(0.14, 8, 6);
  const ringGeo = new THREE.TorusGeometry(0.62, 0.045, 8, 20);
  const arrowGeo = new THREE.ConeGeometry(0.09, 0.22, 10);
  for (let i = 0; i < CONFUSE_POOL; i += 1) {
    const root = new THREE.Group();
    const ring = new THREE.Mesh(ringGeo, additive(0xc084fc, 0.88));
    ring.rotation.x = Math.PI / 2;
    const left = new THREE.Mesh(arrowGeo, additive(0xfacc15, 0.95));
    const right = new THREE.Mesh(arrowGeo, additive(0xfacc15, 0.95));
    left.position.set(-0.62, 0, 0);
    right.position.set(0.62, 0, 0);
    left.rotation.z = Math.PI / 2;
    right.rotation.z = -Math.PI / 2;
    const stars = [0, 1, 2].map((index) => {
      const star = new THREE.Mesh(starGeo, additive(index === 1 ? 0xfde68a : 0xa855f7, 0.96));
      root.add(star);
      return star;
    });
    root.add(ring, left, right);
    root.visible = false;
    disableShadows(root);
    scene.add(root);
    confuseViews.push({ root, ring, stars, live: false, id: "" });
  }

  const blastFrameGeo = blastFrameGeometry();
  const blastFillGeo = new THREE.PlaneGeometry(HAMSTER_FINAL_BLAST_HALF_W * 2, HAMSTER_FINAL_BLAST_HALF_L * 2);
  const blastMarks = Array.from({ length: 4 }, () => {
    const root = new THREE.Group();
    const fill = new THREE.Mesh(blastFillGeo, applyCharacterNoise(blastMaterial(CHARACTER_VFX.hamster.base), "hamster", { strength: 0.55, rim: 0, boost: 1.3 }));
    const frame = new THREE.Mesh(blastFrameGeo, applyCharacterNoise(blastMaterial(CHARACTER_VFX.hamster.core), "hamster", { core: true, strength: 0.25, rim: 0, boost: 1.4 }));
    const wave = new THREE.Mesh(blastFrameGeo, applyCharacterNoise(blastMaterial(CHARACTER_VFX.hamster.core), "hamster", { core: true, strength: 0.4, rim: 0, boost: 1.4 }));
    frame.position.z = 0.01;
    wave.position.z = 0.02;
    fill.renderOrder = 5;
    frame.renderOrder = 6;
    wave.renderOrder = 6;
    root.add(fill, frame, wave);
    root.visible = false;
    disableShadows(root);
    scene.add(root);
    return { root, fill, frame, wave };
  });

  const hide = (view: MeteorView): void => {
    view.live = false;
    view.id = "";
    view.root.visible = false;
    view.afterAge = 99;
  };

  const resetInstances = (): void => {
    for (let i = 0; i < SPARK_POOL; i += 1) hideInstance(sparkMesh, i);
    for (let i = 0; i < DEBRIS_POOL; i += 1) hideInstance(debrisMesh, i);
    for (let i = 0; i < AFTER_POOL; i += 1) hideInstance(afterMesh, i);
    sparkMesh.instanceMatrix.needsUpdate = true;
    debrisMesh.instanceMatrix.needsUpdate = true;
    afterMesh.instanceMatrix.needsUpdate = true;
  };

  return {
    sync(track, meteors, camera, dt) {
      for (const view of views) {
        if (view.live && !meteors.some((meteor) => meteor.id === view.id)) hide(view);
      }
      resetInstances();
      let sparkCursor = 0;
      let debrisCursor = 0;
      let afterCursor = 0;
      let blastCursor = 0;

      for (const meteor of meteors) {
        const blastAge = meteor.impacted ? meteor.age - meteor.fallSec : -1;
        if (isFinalMeteor(meteor) && blastAge >= 0 && blastAge < HAMSTER_FINAL_BLAST_MARK_SEC && blastCursor < blastMarks.length) {
          const mark = blastMarks[blastCursor];
          blastCursor += 1;
          const u = blastAge / HAMSTER_FINAL_BLAST_MARK_SEC;
          const fade = u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
          alignBlastMark(mark.root, track, meteor, Y_MARK + 0.12);
          mark.root.visible = true;
          mark.fill.material.opacity = (0.38 + 0.3 * Math.max(0, 1 - blastAge / 0.2)) * fade;
          mark.frame.material.opacity = 0.95 * fade;
          const waveU = Math.min(1, blastAge / 0.3);
          mark.wave.scale.setScalar(0.15 + waveU * 0.85);
          mark.wave.material.opacity = 0.9 * (1 - waveU);
        }
        let view = views.find((item) => item.live && item.id === meteor.id);
        if (!view) {
          view = views.find((item) => !item.live);
          if (!view) continue;
          view.live = true;
          view.id = meteor.id;
        }
        view.root.visible = true;
        view.kind = meteor.kind;
        const scale = meteorScale(meteor.kind);
        const world = meteorWorld(track, meteor.s, meteor.d);
        const fallU = Math.min(1, meteor.age / Math.max(0.01, meteor.fallSec));
        const ease = fallU * fallU * (3 - 2 * fallU);
        const back = meteor.kind === "giant" ? 46 : 18;
        const startX = world.x - world.tx * back + world.nx * (meteor.kind === "giant" ? 8 : 3.2);
        const startZ = world.z - world.tz * back + world.nz * (meteor.kind === "giant" ? 8 : 3.2);
        const startY = world.y + meteor.dropH;
        const x = startX + (world.x - startX) * ease;
        const z = startZ + (world.z - startZ) * ease;
        const y = startY + (world.y + Y_MARK + SMALL_SIZE * 0.55 * scale - startY) * ease;
        const falling = !meteor.impacted;
        const warnOn = meteor.age >= Math.max(0, meteor.fallSec - HAMSTER_METEOR_WARN_LEAD) || falling;

        alignToTrack(view.marker, track, meteor.s, meteor.d, Y_MARK);
        alignToTrack(view.magic, track, meteor.s, meteor.d, Y_MARK + 0.01);
        alignToTrack(view.crater, track, meteor.s, meteor.d, Y_MARK - 0.01);
        alignToTrack(view.shockA, track, meteor.s, meteor.d, Y_MARK + 0.02);
        alignToTrack(view.shockB, track, meteor.s, meteor.d, Y_MARK + 0.03);
        view.fireball.position.set(world.x, world.y + 1.2 * scale, world.z);

        view.marker.visible = falling && meteor.kind === "small" && warnOn;
        view.magic.visible = false;
        view.magicRing.visible = false;
        view.magicInner.visible = false;
        view.acorn.visible = falling;
        view.acorn.scale.setScalar(scale);

        if (falling) {
          const fillU = Math.min(1, fallU * 1.08);
          view.warnFill.scale.setScalar(0.2 + fillU * 0.8);
          view.warnRing.rotation.z += dt * 5.2;
          (view.warnRing.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.35 * Math.sin(meteor.age * 16);
          view.magic.visible = false;
          view.magicRing.visible = false;
          view.magicInner.visible = false;
          view.acorn.position.set(x, y, z);
          view.acorn.lookAt(world.x, world.y + 0.4, world.z);
          view.acorn.rotateX(Math.PI / 2);
          view.body.rotation.y += dt * 8;
          view.cap.rotation.y -= dt * 6;
          const camDist = camera.position.distanceTo(view.acorn.position);
          const fade = camDist < 7.5 ? Math.max(0.2, camDist / 7.5) : 1;
          (view.coreTrail.material as THREE.MeshBasicMaterial).opacity = 0.78 * fade;
          if (isLowPowerGpu()) {
            view.coreRibbon.visible = false;
            view.plasma.visible = false;
            view.warnFill.visible = false;
          } else {
            (view.coreRibbon.material as THREE.MeshBasicMaterial).opacity = 0.62 * fade;
            (view.plasma.material as THREE.MeshBasicMaterial).opacity = 0.55 * fade;
          }
          if (!isLowPowerGpu()) (view.shock.material as THREE.MeshBasicMaterial).opacity = 0.34 * fade;
          view.core.scale.setScalar(0.92 + Math.sin(meteor.age * 18) * 0.08);

          const dirX = world.x - startX;
          const dirY = world.y - startY;
          const dirZ = world.z - startZ;
          const dirLen = Math.hypot(dirX, dirY, dirZ) || 1;
          for (let i = 0; i < SPARK_PER && sparkCursor < SPARK_POOL; i += 1) {
            const u = (i / SPARK_PER + meteor.age * 2.4) % 1;
            dummy.position.set(
              x - (dirX / dirLen) * (1.2 + u * 7.5) * scale + Math.sin(i * 1.7 + meteor.age * 9) * 0.18,
              y - (dirY / dirLen) * (1.2 + u * 7.5) * scale + Math.cos(i * 1.3) * 0.12,
              z - (dirZ / dirLen) * (1.2 + u * 7.5) * scale,
            );
            dummy.scale.set(0.7 * (1 - u * 0.6), 0.7 * (1 - u * 0.6), (1.1 + (1 - u) * 1.4) * scale);
            dummy.lookAt(x, y, z);
            dummy.updateMatrix();
            sparkMesh.setMatrixAt(sparkCursor, dummy.matrix);
            sparkCursor += 1;
          }

          view.lastX = x;
          view.lastY = y;
          view.lastZ = z;
          view.afterAge = 0;
        } else {
          view.afterAge += dt;
        }

        if (view.afterAge < HAMSTER_METEOR_AFTERIMAGE_SEC && afterCursor < AFTER_POOL) {
          const fade = 1 - view.afterAge / HAMSTER_METEOR_AFTERIMAGE_SEC;
          dummy.position.set(view.lastX, view.lastY, view.lastZ);
          dummy.scale.set(scale * fade, scale * fade, scale * (1.4 + fade));
          dummy.lookAt(world.x, world.y, world.z);
          dummy.rotateX(Math.PI / 2);
          dummy.updateMatrix();
          afterMesh.setMatrixAt(afterCursor, dummy.matrix);
          afterCursor += 1;
        }

        const craterLife = meteor.kind === "giant" ? HAMSTER_METEOR_GIANT_CRATER_SEC : HAMSTER_METEOR_CRATER_SEC;
        const craterAge = meteor.impacted ? meteor.age - meteor.fallSec : -1;
        const craterLive = craterAge >= 0 && craterAge < craterLife;
        view.crater.visible = craterLive;
        view.shockA.visible = craterLive && craterAge < 0.42;
        view.shockB.visible = !isLowPowerGpu() && meteor.kind === "giant" && craterLive && craterAge < 0.55;
        const fireLife = meteor.kind === "giant" ? HAMSTER_METEOR_GIANT_FIREBALL_SEC : 0.28;
        view.fireball.visible = craterLive && craterAge < fireLife;
        if (craterLive) {
          const cool = craterAge / craterLife;
          (view.crater.material as THREE.MeshBasicMaterial).opacity = (meteor.kind === "giant" ? 0.72 : 0.58) * (1 - cool);
          (view.crater.material as THREE.MeshBasicMaterial).color.setHex(cool < 0.35 ? CHARACTER_VFX.hamster.core : 0x4a1c0c);
          view.crater.scale.setScalar(meteor.kind === "giant" ? 3.4 : 1);
          const shockU = Math.min(1, craterAge / 0.42);
          view.shockA.scale.setScalar((meteor.kind === "giant" ? 2.4 : 1) + shockU * (meteor.kind === "giant" ? 8.5 : 3.4));
          (view.shockA.material as THREE.MeshBasicMaterial).opacity = 0.88 * (1 - shockU);
          if (meteor.kind === "giant") {
            const shockV = Math.min(1, craterAge / 0.55);
            view.shockB.scale.setScalar(1.6 + shockV * 10.5);
            (view.shockB.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - shockV);
          }
          const fireU = Math.min(1, craterAge / fireLife);
          view.fireball.scale.setScalar((meteor.kind === "giant" ? 5.6 : 1.5) * (0.55 + fireU * 0.9));
          (view.fireball.material as THREE.MeshBasicMaterial).opacity = (meteor.kind === "giant" ? 0.72 : 0.8) * (1 - fireU);

          const debrisCount = meteor.kind === "giant" ? 36 : 10;
          for (let i = 0; i < debrisCount && debrisCursor < DEBRIS_POOL; i += 1) {
            const ang = (i / debrisCount) * Math.PI * 2 + meteor.index;
            const dist = (meteor.kind === "giant" ? 1.4 : 0.55) + craterAge * (meteor.kind === "giant" ? 11 : 5.2);
            dummy.position.set(
              world.x + Math.cos(ang) * dist,
              world.y + 0.4 + Math.sin(craterAge * 9 + i) * 0.35 + craterAge * (meteor.kind === "giant" ? 3.2 : 1.6),
              world.z + Math.sin(ang) * dist,
            );
            const shard = Math.max(0.05, (meteor.kind === "giant" ? 0.55 : 0.28) * (1 - cool));
            dummy.scale.set(shard, shard, shard);
            dummy.rotation.set(craterAge * 6 + i, craterAge * 4, i);
            dummy.updateMatrix();
            debrisMesh.setMatrixAt(debrisCursor, dummy.matrix);
            debrisCursor += 1;
          }
        }
      }

      for (let i = blastCursor; i < blastMarks.length; i += 1) blastMarks[i].root.visible = false;
      sparkMesh.instanceMatrix.needsUpdate = true;
      debrisMesh.instanceMatrix.needsUpdate = true;
      afterMesh.instanceMatrix.needsUpdate = true;
    },
    syncConfuse(items, camera, dt) {
      for (const view of confuseViews) {
        if (view.live && !items.some((item) => item.id === view.id && item.remain > 0)) {
          view.live = false;
          view.id = "";
          view.root.visible = false;
        }
      }
      for (const item of items) {
        if (item.remain <= 0) continue;
        let view = confuseViews.find((entry) => entry.live && entry.id === item.id);
        if (!view) view = confuseViews.find((entry) => !entry.live);
        if (!view) continue;
        view.live = true;
        view.id = item.id;
        view.root.position.set(item.x, item.y + 2.35, item.z);
        const hideFar = camera.position.distanceTo(view.root.position) > CONFUSE_HIDE_M;
        view.root.visible = !hideFar;
        view.root.rotation.y += dt * 5.4;
        view.ring.rotation.z += dt * 7.2;
        for (let i = 0; i < view.stars.length; i += 1) {
          const ang = view.root.rotation.y * 1.6 + (i * Math.PI * 2) / view.stars.length;
          view.stars[i].position.set(Math.cos(ang) * 0.58, 0.12 + Math.sin(ang * 2) * 0.08, Math.sin(ang) * 0.58);
          view.stars[i].rotation.y += dt * 8;
        }
        const fade = Math.max(0.25, Math.min(1, item.remain / 0.35));
        (view.ring.material as THREE.MeshBasicMaterial).opacity = 0.88 * fade;
      }
    },
    reset() {
      for (const view of views) hide(view);
      for (const mark of blastMarks) mark.root.visible = false;
      for (const view of confuseViews) {
        view.live = false;
        view.id = "";
        view.root.visible = false;
      }
      resetInstances();
    },
    dispose() {
      this.reset();
      for (const view of confuseViews) {
        view.root.removeFromParent();
      }
      for (const mark of blastMarks) {
        mark.root.removeFromParent();
        mark.fill.material.dispose();
        mark.frame.material.dispose();
        mark.wave.material.dispose();
      }
      blastFrameGeo.dispose();
      blastFillGeo.dispose();
      starGeo.dispose();
      ringGeo.dispose();
      arrowGeo.dispose();
      for (const view of confuseViews) {
        view.root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          const mat = mesh.material as THREE.Material | undefined;
          mat?.dispose();
        });
      }
      for (const view of views) {
        view.root.removeFromParent();
        view.root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry && !mesh.geometry.userData.sharedGpu) mesh.geometry.dispose();
          const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((item) => item.dispose());
          else mat?.dispose();
        });
      }
      sparkMesh.removeFromParent();
      debrisMesh.removeFromParent();
      afterMesh.removeFromParent();
      sparkMesh.geometry.dispose();
      debrisMesh.geometry.dispose();
      afterMesh.geometry.dispose();
      for (const geo of [BODY_GEO, CORE_GEO, CAP_GEO, SHOCK_GEO, TRAIL_GEO, RIBBON_GEO, PLASMA_GEO, WARN_RING_GEO, WARN_FILL_GEO, MAGIC_RING_GEO, MAGIC_INNER_GEO, CRATER_GEO, SHOCK_A_GEO, SHOCK_B_GEO, FIREBALL_GEO, AFTER_GEO]) {
        geo.dispose();
      }
      (sparkMesh.material as THREE.Material).dispose();
      (debrisMesh.material as THREE.Material).dispose();
      (afterMesh.material as THREE.Material).dispose();
    },
  };
}