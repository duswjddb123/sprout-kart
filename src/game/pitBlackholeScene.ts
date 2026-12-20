import * as THREE from "three";
import {
  BLACKHOLE_CAM_MAX_ROLL_DEG,
  BLACKHOLE_SPIRAL_PARTICLE_COUNT,
  BLACKHOLE_STAR_STREAK_COUNT,
  PIT_BLACKHOLE_BLACKOUT_HOLD_SEC,
  PIT_BLACKHOLE_FADEIN_SEC,
  PIT_BLACKHOLE_TOTAL_SEC,
  PIT_EXIT_WARP_SEC,
} from "../config/constants";

const RAIL_LENGTH = 145;
const RAIL_WIDTH = 13;

export interface BlackholeFrame {
  progress: number;
  fov: number;
  roll: number;
  scaleZ: number;
  blackout: number;
  fade: number;
  hideHud: boolean;
}

export interface PitBlackholeScene {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  kartAnchor: THREE.Group;
  reset: () => void;
  update: (time: number, elapsed: number, mode: "entry" | "exit") => BlackholeFrame;
  dispose: () => void;
}

function shaderPrecision(): string {
  return `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
}

function railPoint(u: number): { x: number; y: number; z: number; bank: number; tx: number; tz: number } {
  const s = Math.max(0, Math.min(1, u));
  const x = Math.sin(s * Math.PI * 2) * 18;
  const y = 7.2 * (1 - s);
  const z = s * RAIL_LENGTH;
  const dx = Math.cos(s * Math.PI * 2) * 18 * Math.PI * 2;
  const dz = RAIL_LENGTH;
  const len = Math.hypot(dx, dz) || 1;
  return { x, y, z, bank: Math.sin(s * Math.PI * 2) * (14 * Math.PI / 180), tx: dx / len, tz: dz / len };
}

function buildRibbon(): THREE.BufferGeometry {
  const steps = 80;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const point = railPoint(i / steps);
    const nx = point.tz;
    const nz = -point.tx;
    const half = RAIL_WIDTH * 0.5;
    const lift = Math.sin(point.bank);
    positions.push(point.x - nx * half, point.y - lift, point.z - nz * half);
    positions.push(point.x + nx * half, point.y + lift, point.z + nz * half);
  }
  for (let i = 0; i < steps; i += 1) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

let cached: PitBlackholeScene | null = null;

export function createPitBlackholeScene(): PitBlackholeScene {
  if (cached) return cached;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030408);
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 400);
  const kartAnchor = new THREE.Group();
  scene.add(kartAnchor);
  scene.add(new THREE.AmbientLight(0xc8d4e4, 0.45));
  const key = new THREE.DirectionalLight(0xfff1c8, 1.1);
  key.position.set(8, 18, -12);
  scene.add(key);

  const ribbon = new THREE.Mesh(
    buildRibbon(),
    new THREE.MeshStandardMaterial({ color: 0x323947, roughness: 0.82, metalness: 0.04 }),
  );
  scene.add(ribbon);
  const curb = new THREE.Mesh(
    buildRibbon(),
    new THREE.MeshStandardMaterial({ color: 0xd9e2ec, roughness: 0.5 }),
  );
  curb.scale.set(1.04, 1, 1);
  curb.position.y = -0.04;
  scene.add(curb);
  const railGold = new THREE.Mesh(buildRibbon(), new THREE.MeshStandardMaterial({ color: 0xffb830, emissive: 0xffb830, emissiveIntensity: 0.8 }));
  railGold.scale.set(1.08, 1, 1);
  railGold.position.y = 0.18;
  scene.add(railGold);
  const railCyan = new THREE.Mesh(buildRibbon(), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 0.7 }));
  railCyan.scale.set(1.12, 1, 1);
  railCyan.position.y = -0.08;
  scene.add(railCyan);

  const pads: THREE.Mesh[] = [];
  for (let pair = 0; pair < 3; pair += 1) {
    for (const side of [-1, 1]) {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.08, 4.2),
        new THREE.MeshStandardMaterial({ color: side < 0 ? 0x38bdf8 : 0xfb923c, emissive: side < 0 ? 0x38bdf8 : 0xfb923c, emissiveIntensity: 0.9 }),
      );
      const u = 0.18 + pair * 0.16;
      const point = railPoint(u);
      pad.position.set(point.x + point.tz * side * 2.2, point.y + 0.08, point.z - point.tx * side * 2.2);
      pad.rotation.y = Math.atan2(point.tx, point.tz);
      scene.add(pad);
      pads.push(pad);
    }
  }
  const arrows: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i += 1) {
    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.7, 1.6, 3),
      new THREE.MeshStandardMaterial({ color: 0xffd600, emissive: 0xffd600, emissiveIntensity: 1.2 }),
    );
    arrow.rotation.x = Math.PI / 2;
    const point = railPoint(0.78 + i * 0.05);
    arrow.position.set(point.x, point.y + 2.4 + i * 0.35, point.z);
    scene.add(arrow);
    arrows.push(arrow);
  }

  const rings: { mesh: THREE.Mesh; speed: number }[] = [];
  const labels = ["교체", "새싹", "↓"];
  [22, 19, 15].forEach((radius, index) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.35, 8, 28),
      new THREE.MeshStandardMaterial({ color: 0xc89b3c, metalness: 0.7, roughness: 0.3, emissive: 0x8a6420, emissiveIntensity: 0.3 }),
    );
    ring.position.set(0, 2.2, RAIL_LENGTH + 2);
    scene.add(ring);
    rings.push({ mesh: ring, speed: index % 2 === 0 ? 10 : -10 });
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.8),
      new THREE.MeshBasicMaterial({ color: index === 2 ? 0xff5a52 : 0x22d3ee }),
    );
    plate.position.set(0, radius * 0.55, 0.4);
    ring.add(plate);
    plate.userData.label = labels[index];
  });

  const domeUniforms = { uTime: { value: 0 }, uProgress: { value: 0 } };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(90, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: domeUniforms,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `${shaderPrecision()}
        uniform float uTime; uniform float uProgress; varying vec3 vPos;
        void main(){
          vec3 dir = normalize(vPos);
          float nebula = 0.5 + 0.5 * sin(dir.x * 4.0 + uTime) * cos(dir.y * 3.0 - uTime * 0.4);
          vec3 neb = mix(vec3(0.114,0.153,0.220), mix(vec3(0.561,0.643,0.745), vec3(0.784,0.710,0.596), nebula), nebula);
          float spiral = 0.5 + 0.5 * sin(atan(dir.y, dir.x) * 6.0 + length(dir.xz) * 8.0 - uTime * 2.2);
          vec3 swirl = mix(vec3(0.910,0.933,0.961), mix(vec3(0.290,0.396,0.541), vec3(0.875,0.745,0.510), spiral), spiral);
          vec3 color = mix(neb, swirl, smoothstep(0.16, 0.62, uProgress));
          gl_FragColor = vec4(color, 0.85);
        }`,
    }),
  );
  scene.add(dome);

  const holeUniforms = { uTime: { value: 0 }, uProgress: { value: 0 }, uPulse: { value: 0 } };
  const hole = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 32, 24),
    new THREE.ShaderMaterial({
      uniforms: holeUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vN; varying vec3 vPos; void main(){ vN = normalize(normal); vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `${shaderPrecision()}
        uniform float uTime; uniform float uProgress; uniform float uPulse; varying vec3 vN; varying vec3 vPos;
        void main(){
          float rim = pow(1.0 - abs(vN.z), 2.2);
          float lobes = 0.5 + 0.5 * sin(atan(vPos.y, vPos.x) * 6.0 + uTime * 3.0);
          vec3 edge = mix(vec3(1.0), vec3(0.949, 0.824, 0.608), rim);
          float core = smoothstep(0.82, 0.2, rim);
          vec3 color = edge * rim * (1.0 + uPulse * lobes) + vec3(0.0) * core;
          gl_FragColor = vec4(color, clamp(rim + 0.15, 0.0, 1.0));
        }`,
    }),
  );
  hole.position.set(0, 2.2, RAIL_LENGTH + 2);
  scene.add(hole);
  const core = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  core.position.copy(hole.position);
  scene.add(core);

  const streakGeo = new THREE.BufferGeometry();
  const streakPos = new Float32Array(BLACKHOLE_STAR_STREAK_COUNT * 3);
  for (let i = 0; i < BLACKHOLE_STAR_STREAK_COUNT; i += 1) {
    const angle = (i / BLACKHOLE_STAR_STREAK_COUNT) * Math.PI * 2;
    const radius = 6 + (i % 17) * 1.4;
    streakPos[i * 3] = Math.cos(angle) * radius;
    streakPos[i * 3 + 1] = Math.sin(angle * 2) * 8;
    streakPos[i * 3 + 2] = 20 + (i % 40);
  }
  streakGeo.setAttribute("position", new THREE.BufferAttribute(streakPos, 3));
  const streaks = new THREE.Points(streakGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(streaks);

  const spiralGeo = new THREE.BufferGeometry();
  const spiralPos = new Float32Array(BLACKHOLE_SPIRAL_PARTICLE_COUNT * 3);
  const spiralCol = new Float32Array(BLACKHOLE_SPIRAL_PARTICLE_COUNT * 3);
  for (let i = 0; i < BLACKHOLE_SPIRAL_PARTICLE_COUNT; i += 1) {
    const u = i / BLACKHOLE_SPIRAL_PARTICLE_COUNT;
    const angle = u * Math.PI * 10;
    const radius = 16 * (1 - u);
    spiralPos[i * 3] = Math.cos(angle) * radius;
    spiralPos[i * 3 + 1] = 2 + Math.sin(angle) * radius * 0.35;
    spiralPos[i * 3 + 2] = RAIL_LENGTH - u * 30;
    const gold = i % 2 === 0;
    spiralCol[i * 3] = gold ? 1 : 0.878;
    spiralCol[i * 3 + 1] = gold ? 0.851 : 0.949;
    spiralCol[i * 3 + 2] = gold ? 0.541 : 0.996;
  }
  spiralGeo.setAttribute("position", new THREE.BufferAttribute(spiralPos, 3));
  spiralGeo.setAttribute("color", new THREE.BufferAttribute(spiralCol, 3));
  const spiral = new THREE.Points(spiralGeo, new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(spiral);

  const audio = createWarpAudio();

  const view: PitBlackholeScene = {
    scene,
    camera,
    kartAnchor,
    reset() {
      domeUniforms.uTime.value = 0;
      domeUniforms.uProgress.value = 0;
      holeUniforms.uProgress.value = 0;
      holeUniforms.uPulse.value = 0;
      camera.rotation.set(0, 0, 0);
      kartAnchor.scale.set(1, 1, 1);
      kartAnchor.position.set(0, 0, 0);
      audio.stop();
    },
    update(time, elapsed, mode) {
      const total = mode === "entry" ? PIT_BLACKHOLE_TOTAL_SEC : PIT_EXIT_WARP_SEC;
      const local = Math.max(0, Math.min(total, elapsed));
      const progress = mode === "entry" ? local / PIT_BLACKHOLE_TOTAL_SEC : 1 - local / PIT_EXIT_WARP_SEC;
      domeUniforms.uTime.value = time;
      domeUniforms.uProgress.value = progress;
      holeUniforms.uTime.value = time;
      holeUniforms.uProgress.value = progress;
      const pulse = local >= 1.05 && local <= 1.75 ? 1 : 0;
      holeUniforms.uPulse.value = mode === "entry" ? pulse : 0;
      const grow = mode === "entry" && local >= 1.75 ? Math.min(1, (local - 1.75) / 0.7) : 0;
      const holeScale = 1 + grow * (0.92 / 0.18 - 1) * 0.18;
      hole.scale.setScalar(Math.max(0.2, holeScale));
      core.scale.setScalar(Math.max(0.2, holeScale));
      streaks.rotation.z = time * (mode === "entry" ? 0.8 : -0.6);
      spiral.rotation.z = time * (mode === "entry" ? 0.55 : -0.4);
      for (const ring of rings) ring.mesh.rotation.z = time * (ring.speed * Math.PI / 180);
      for (const pad of pads) {
        const material = pad.material as THREE.MeshStandardMaterial;
        material.emissiveIntensity = 0.5 + Math.sin(time * 8 + pad.position.z) * 0.4;
      }
      const ride = railPoint(Math.min(0.92, progress * 0.9));
      kartAnchor.position.set(ride.x, ride.y + 0.4, ride.z);
      kartAnchor.rotation.y = Math.atan2(ride.tx, ride.tz);
      kartAnchor.rotation.z = ride.bank;
      const back = 6.2;
      camera.position.set(ride.x - ride.tx * back, ride.y + 2.6, ride.z - ride.tz * back);
      camera.up.set(0, 1, 0);
      camera.lookAt(ride.x + ride.tx * 8, ride.y + 1.1, ride.z + ride.tz * 8);
      let fov = 58;
      let roll = 0;
      let scaleZ = 1;
      if (mode === "entry") {
        if (local < 0.45) fov = 66;
        else if (local < 1.05) fov = 72;
        else if (local < 1.75) {
          fov = 78;
          roll = Math.sin(local * 9) * (BLACKHOLE_CAM_MAX_ROLL_DEG * Math.PI / 180);
          camera.position.x += Math.sin(time * 47) * 0.08;
          camera.position.y += Math.cos(time * 43) * 0.08;
        } else if (local < 2.45) {
          fov = 78;
          scaleZ = 1 + ((local - 1.75) / 0.7) * 0.18;
        }
      }
      camera.rotateZ(roll);
      kartAnchor.scale.set(1, 1, scaleZ);
      const blackout = mode === "entry" && local >= 2.45 && local < 2.45 + PIT_BLACKHOLE_BLACKOUT_HOLD_SEC ? 1 : mode === "exit" && local < 0.18 ? 0.65 : 0;
      const fade = mode === "entry" && local >= 2.45 + PIT_BLACKHOLE_BLACKOUT_HOLD_SEC
        ? Math.max(0, 1 - (local - 2.45 - PIT_BLACKHOLE_BLACKOUT_HOLD_SEC) / PIT_BLACKHOLE_FADEIN_SEC)
        : 0;
      audio.play(local, mode);
      return { progress, fov, roll, scaleZ, blackout, fade, hideHud: mode === "entry" && local < 0.35 };
    },
    dispose() {
      audio.stop();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material?.dispose();
      });
      cached = null;
    },
  };
  cached = view;
  return view;
}

function createWarpAudio(): { play: (elapsed: number, mode: "entry" | "exit") => void; stop: () => void } {
  let context: AudioContext | null = null;
  let started = false;
  const unlock = (): void => {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!context) context = new Ctx();
    if (context.state === "suspended") void context.resume();
  };
  window.addEventListener("pointerdown", unlock, { once: true });
  return {
    play(elapsed, mode) {
      unlock();
      if (!context || started) return;
      started = true;
      const now = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(mode === "entry" ? 55 : 48, now);
      osc.frequency.linearRampToValueAtTime(32, now + (mode === "entry" ? 2.45 : 1.1));
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (mode === "entry" ? 2.45 : 1.1));
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(now);
      osc.stop(now + (mode === "entry" ? 2.5 : 1.15));
      const noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = noiseBuffer;
      const filter = context.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 900;
      const noiseGain = context.createGain();
      noiseGain.gain.setValueAtTime(0.03, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(2.45, elapsed + 1.2));
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(context.destination);
      noise.start(now);
      noise.stop(now + 1.2);
      if (mode === "entry") {
        const chime = context.createOscillator();
        const chimeGain = context.createGain();
        chime.frequency.setValueAtTime(523, now + 2.5);
        chime.frequency.linearRampToValueAtTime(659, now + 2.75);
        chimeGain.gain.setValueAtTime(0.0001, now + 2.5);
        chimeGain.gain.exponentialRampToValueAtTime(0.06, now + 2.55);
        chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
        chime.connect(chimeGain);
        chimeGain.connect(context.destination);
        chime.start(now + 2.5);
        chime.stop(now + 2.85);
      }
    },
    stop() {
      started = false;
    },
  };
}
