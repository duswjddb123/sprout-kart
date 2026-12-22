import * as THREE from "three";
import { SKILL_VFX, getUniqueSkill, type CharacterId } from "../config/constants";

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
}

interface VideoSlot {
  characterId: CharacterId;
  video: HTMLVideoElement;
  texture: THREE.VideoTexture;
  busy: boolean;
}

interface FxSet {
  root: THREE.Group;
  lightning: THREE.Mesh;
  shock: THREE.Mesh;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  orbs: THREE.Mesh[];
  trailL: THREE.Mesh;
  trailR: THREE.Mesh;
  sparkL: THREE.Line;
  sparkR: THREE.Line;
  billboard: THREE.Mesh;
  material: THREE.ShaderMaterial;
  characterId: CharacterId;
  kartId: string;
  age: number;
  active: boolean;
  video: VideoSlot | null;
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
  float alpha = min(0.88, body * edgeFade * cornerMask * opacity);
  if (alpha < 0.01) discard;
  vec3 rgb = texel.rgb * boost;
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

function zigzagPoints(height: number): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  const steps = 9;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const y = height * (1 - t);
    const wobble = i === 0 || i === steps ? 0 : (i % 2 === 0 ? 0.55 : -0.62);
    points.push(new THREE.Vector3(wobble, y, (i % 3 === 0 ? 0.28 : -0.22) * (i === steps ? 0 : 1)));
  }
  return points;
}

function makeLightning(color: THREE.Color): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(zigzagPoints(SKILL_VFX.lightningHeight));
  const geo = new THREE.TubeGeometry(curve, 28, 0.09, 6, false);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

function makeRing(inner: number, outer: number, color: THREE.Color, opacity: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(inner, outer, 36),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.frustumCulled = false;
  return mesh;
}

function makeTrail(color: THREE.Color): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 4.6),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

function makeSpark(color: THREE.Color): THREE.Line {
  const geo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-7, 11, -4),
    new THREE.Vector3(-4.2, 8.4, -2.2),
    new THREE.Vector3(-5.6, 6.2, -3.4),
  ]);
  const line = new THREE.Line(
    geo,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0 }),
  );
  line.frustumCulled = false;
  return line;
}

function createFxSet(): FxSet {
  const root = new THREE.Group();
  const color = new THREE.Color("#ffffff");
  const lightning = makeLightning(color);
  const shock = makeRing(0.4, 1.15, color, 0);
  const ringA = makeRing(1.35, 1.72, color, 0);
  const ringB = makeRing(1.85, 2.18, color, 0);
  const orbs = [0, 1, 2].map(() => {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    orb.frustumCulled = false;
    return orb;
  });
  const trailL = makeTrail(color);
  const trailR = makeTrail(color);
  const sparkL = makeSpark(color);
  const sparkR = makeSpark(color);
  sparkR.scale.x = -1;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: null },
      opacity: { value: 0 },
      boost: { value: 1.12 },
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
  root.add(lightning, shock, ringA, ringB, trailL, trailR, sparkL, sparkR, billboard, ...orbs);
  root.visible = false;
  return {
    root,
    lightning,
    shock,
    ringA,
    ringB,
    orbs,
    trailL,
    trailR,
    sparkL,
    sparkR,
    billboard,
    material,
    characterId: "bear",
    kartId: "",
    age: 0,
    active: false,
    video: null,
    color,
  };
}

function tint(mesh: THREE.Mesh | THREE.Line, color: THREE.Color): void {
  const material = mesh.material as THREE.MeshBasicMaterial | THREE.LineBasicMaterial;
  material.color.copy(color);
}

export interface SkillVfx {
  unlockVideos: () => void;
  setLite: (lite: boolean) => void;
  playCast: (pose: SkillCastPose) => void;
  syncAcorns: (shots: SkillAcornView[]) => void;
  update: (dt: number, camera: THREE.Camera, poseOf: (id: string) => SkillCastPose | null) => void;
  reset: () => void;
  dispose: () => void;
}

export function createSkillVfx(scene: THREE.Scene): SkillVfx {
  const poolHost = document.getElementById("skill-video-pool") ?? document.body;
  const videos = new Map<CharacterId, VideoSlot>();
  const sets = new Map<string, FxSet>();
  const acorns = new Map<string, THREE.Mesh>();
  let lite = false;
  let unlocked = false;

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

  const ensureSet = (id: string): FxSet => {
    const existing = sets.get(id);
    if (existing) return existing;
    const set = createFxSet();
    scene.add(set.root);
    sets.set(id, set);
    return set;
  };

  const releaseVideo = (set: FxSet): void => {
    if (!set.video) return;
    set.video.busy = false;
    try {
      set.video.video.pause();
      set.video.video.currentTime = 0;
    } catch {
      /* 재생이 막혀도 이펙트는 계속한다. */
    }
    set.video = null;
    set.material.uniforms.map.value = null;
    set.billboard.visible = false;
  };

  const stopSet = (set: FxSet): void => {
    set.active = false;
    set.age = 0;
    set.root.visible = false;
    releaseVideo(set);
  };

  const tryPlayGuardian = (set: FxSet, characterId: CharacterId): void => {
    if (lite) return;
    const slot = ensureVideo(characterId);
    if (slot.busy) return;
    slot.busy = true;
    set.video = slot;
    set.material.uniforms.map.value = slot.texture;
    try {
      slot.video.currentTime = 0;
    } catch {
      /* 시크가 실패해도 폴백 이펙트는 유지한다. */
    }
    const play = slot.video.play();
    if (play) {
      void play.catch(() => {
        releaseVideo(set);
      });
    }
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
    setLite(next) {
      lite = next;
    },
    playCast(pose) {
      const set = ensureSet(pose.id);
      stopSet(set);
      const spec = getUniqueSkill(pose.characterId);
      set.characterId = pose.characterId;
      set.kartId = pose.id;
      set.color.set(spec.theme);
      set.age = 0;
      set.active = true;
      set.root.visible = true;
      set.root.position.set(pose.x, pose.y, pose.z);
      set.root.rotation.y = pose.yaw;
      tint(set.lightning, set.color);
      tint(set.shock, set.color);
      tint(set.ringA, set.color);
      tint(set.ringB, set.color);
      tint(set.trailL, set.color);
      tint(set.trailR, set.color);
      tint(set.sparkL, set.color);
      tint(set.sparkR, set.color);
      for (const orb of set.orbs) tint(orb, set.color);
      tryPlayGuardian(set, pose.characterId);
    },
    syncAcorns(shots) {
      const live = new Set(shots.map((shot) => shot.id));
      for (const [id, mesh] of acorns) {
        if (live.has(id)) continue;
        mesh.removeFromParent();
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        acorns.delete(id);
      }
      for (const shot of shots) {
        let mesh = acorns.get(shot.id);
        if (!mesh) {
          mesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.28, 10, 8),
            new THREE.MeshBasicMaterial({ color: 0xffd84d, transparent: true, opacity: 0.95 }),
          );
          mesh.frustumCulled = false;
          scene.add(mesh);
          acorns.set(shot.id, mesh);
        }
        mesh.position.set(shot.x, shot.y + 0.7, shot.z);
      }
    },
    update(dt, camera, poseOf) {
      for (const set of sets.values()) {
        if (!set.active) continue;
        const pose = poseOf(set.kartId);
        set.age += dt;
        if (pose) {
          set.root.position.set(pose.x, pose.y, pose.z);
          set.root.rotation.y = pose.yaw;
        }
        const t = set.age;
        const fade = t < SKILL_VFX.holdEnd ? 1 : Math.max(0, 1 - (t - SKILL_VFX.holdEnd) / (SKILL_VFX.total - SKILL_VFX.holdEnd));
        const boltOn = t <= SKILL_VFX.lightningEnd;
        (set.lightning.material as THREE.MeshBasicMaterial).opacity = boltOn ? 0.95 * (1 - t / SKILL_VFX.lightningEnd) : 0;
        const shockU = Math.min(1, t / 0.28);
        set.shock.scale.setScalar(0.6 + shockU * 7.4);
        (set.shock.material as THREE.MeshBasicMaterial).opacity = t < 0.42 ? 0.72 * (1 - shockU) : 0;
        const whirl = t >= SKILL_VFX.whirlStart && t <= SKILL_VFX.total;
        const whirlOpacity = whirl ? 0.55 * fade : 0;
        set.ringA.rotation.z += dt * 7.4;
        set.ringB.rotation.z -= dt * 5.6;
        set.ringA.position.y = 0.18;
        set.ringB.position.y = 0.28;
        (set.ringA.material as THREE.MeshBasicMaterial).opacity = whirlOpacity;
        (set.ringB.material as THREE.MeshBasicMaterial).opacity = whirlOpacity * 0.72;
        set.orbs.forEach((orb, index) => {
          const ang = t * (2.4 + index * 0.35) + index * 2.1;
          orb.position.set(Math.cos(ang) * (1.7 + index * 0.18), 1.55 + Math.sin(t * 3 + index) * 0.28, Math.sin(ang) * (1.7 + index * 0.18));
          (orb.material as THREE.MeshBasicMaterial).opacity = whirl ? 0.9 * fade : 0;
        });
        set.trailL.position.set(-0.62, 0.28, -2.4);
        set.trailR.position.set(0.62, 0.28, -2.4);
        set.trailL.rotation.x = Math.PI / 2.4;
        set.trailR.rotation.x = Math.PI / 2.4;
        (set.trailL.material as THREE.MeshBasicMaterial).opacity = whirl ? 0.62 * fade : 0;
        (set.trailR.material as THREE.MeshBasicMaterial).opacity = whirl ? 0.62 * fade : 0;
        const sparkFlash = whirl && ((t > 0.55 && t < 0.68) || (t > 1.12 && t < 1.24));
        (set.sparkL.material as THREE.LineBasicMaterial).opacity = sparkFlash ? 0.85 : 0;
        (set.sparkR.material as THREE.LineBasicMaterial).opacity = sparkFlash ? 0.7 : 0;

        const showGuardian = Boolean(set.video) && t >= SKILL_VFX.guardianStart;
        set.billboard.visible = showGuardian;
        if (showGuardian) {
          let scale = 1;
          if (t < SKILL_VFX.guardianPopEnd) {
            const u = (t - SKILL_VFX.guardianStart) / (SKILL_VFX.guardianPopEnd - SKILL_VFX.guardianStart);
            scale = u < 0.7 ? 0.2 + (1.12 - 0.2) * (u / 0.7) : 1.12 - 0.12 * ((u - 0.7) / 0.3);
          }
          const rise = t > SKILL_VFX.holdEnd ? (t - SKILL_VFX.holdEnd) * 1.4 : 0;
          set.billboard.scale.setScalar(Math.max(0.01, scale));
          set.billboard.position.set(0, SKILL_VFX.guardianY + rise, 0);
          set.billboard.lookAt(camera.position);
          const opacity = t < SKILL_VFX.holdEnd ? SKILL_VFX.guardianMaxOpacity : SKILL_VFX.guardianMaxOpacity * fade;
          set.material.uniforms.opacity.value = opacity;
          if (set.video) set.video.texture.needsUpdate = true;
        }
        if (t >= SKILL_VFX.total) stopSet(set);
      }
    },
    reset() {
      for (const set of sets.values()) stopSet(set);
      this.syncAcorns([]);
    },
    dispose() {
      this.reset();
      for (const set of sets.values()) {
        set.root.removeFromParent();
        set.material.dispose();
      }
      sets.clear();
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
