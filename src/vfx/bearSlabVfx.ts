import * as THREE from "three";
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

const POOL = 4;
const FROST_COUNT = 36;
const RING_POOL = 6;
const KART_RING_POOL = 4;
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
  ownerId: string;
  live: boolean;
}

export interface BearSlabVfx {
  sync: (track: TrackRuntime, slabs: readonly BearSlab[], dt: number) => void;
  slamBurst: (points: { x: number; y: number; z: number }[]) => void;
  syncKartRings: (items: { id: string; x: number; y: number; z: number; yaw: number; tone: "boost" | "slow" }[]) => void;
  reset: () => void;
  dispose: () => void;
}

const scratch = {
  a: new THREE.Vector3(),
  b: new THREE.Vector3(),
};

function easeOutBack(t: number): number {
  const c = 1.70158;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

function easeInCubic(t: number): number {
  return t * t * t;
}

function makeIceMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uWarn: { value: 0 },
      uFlow: { value: 0 },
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
      uniform float uTime;
      uniform float uOpacity;
      uniform float uWarn;
      uniform float uFlow;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vec2 uv = vUv;
        float flow = fract(uv.y * 3.4 - uTime * 0.55 - uFlow);
        float clover = smoothstep(0.62, 0.92, sin(uv.x * 12.56 + uTime * 0.35) * sin(uv.y * 18.84 - uTime * 0.8));
        float sprout = smoothstep(0.42, 0.5, abs(sin((uv.x * 9.0 + uv.y * 4.0 + uTime * 0.4) * 3.1415)));
        float vein = smoothstep(0.78, 0.98, sin((uv.x * 18.0 + flow * 6.0) * 3.1415) * 0.5 + 0.5);
        float crack = smoothstep(0.86, 0.99, abs(sin((uv.x * 7.0 - uv.y * 11.0 + uTime * 0.2) * 3.1415)));
        float rim = smoothstep(0.0, 0.08, uv.x) * smoothstep(0.0, 0.08, 1.0 - uv.x);
        rim *= smoothstep(0.0, 0.05, uv.y) * smoothstep(0.0, 0.05, 1.0 - uv.y);
        vec3 ice = mix(vec3(0.42, 0.86, 0.98), vec3(0.78, 0.96, 1.0), flow);
        ice = mix(ice, vec3(0.55, 0.95, 0.72), max(sprout * 0.28, clover * 0.34));
        ice += vec3(0.18, 0.72, 0.95) * vein * 0.45;
        ice += vec3(0.72, 0.96, 1.0) * crack * 0.28;
        float edge = 1.0 - rim;
        ice += vec3(0.35, 0.95, 1.0) * edge * 0.85;
        float blink = 0.55 + 0.45 * sin(uTime * 18.0);
        ice = mix(ice, vec3(0.85, 0.98, 1.0), uWarn * blink * 0.55);
        float alpha = uOpacity * (0.38 + edge * 0.4 + vein * 0.12 + crack * 0.08);
        gl_FragColor = vec4(ice, alpha);
      }
    `,
  });
}

function makeHalf(): HalfMesh {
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
  const mesh = new THREE.Mesh(geo, makeIceMaterial());
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((BEAR_SLAB_SEGMENTS * 2 + 4) * 3), 3));
  const rim = new THREE.LineSegments(
    rimGeo,
    new THREE.LineBasicMaterial({ color: 0x9af6ff, transparent: true, opacity: 0.0, depthWrite: false }),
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
    x: sample.x + sample.nx * d,
    y: sample.y + h,
    z: sample.z + sample.nz * d,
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
  (half.rim.material as THREE.LineBasicMaterial).opacity = opacity * 0.9;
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
      attr.setXYZ(r, sample.x + sample.nx * d, sample.y + ROAD_SURFACE_LIFT + 0.04, sample.z + sample.nz * d);
    }
    attr.needsUpdate = true;
    (line.material as THREE.LineBasicMaterial).opacity = opacity;
    line.visible = opacity > 0.02;
  }
}

export function createBearSlabVfx(scene: THREE.Scene): BearSlabVfx {
  const views: SlabView[] = [];
  for (let i = 0; i < POOL; i += 1) {
    const root = new THREE.Group();
    const left = makeHalf();
    const right = makeHalf();
    root.add(left.mesh, left.rim, right.mesh, right.rim);
    const cracks: THREE.Line[] = [];
    for (let s = 0; s < 2; s += 1) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((BEAR_SLAB_SEGMENTS + 1) * 3), 3));
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: s === 0 ? 0x7af0ff : 0xd8fbff, transparent: true, opacity: 0, depthWrite: false }));
      line.frustumCulled = false;
      cracks.push(line);
      root.add(line);
    }
    const frostPos = new Float32Array(FROST_COUNT * 3);
    const frostGeo = new THREE.BufferGeometry();
    frostGeo.setAttribute("position", new THREE.BufferAttribute(frostPos, 3));
    const frost = new THREE.Points(
      frostGeo,
      new THREE.PointsMaterial({ color: 0xd7fbff, size: 0.16, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    frost.frustumCulled = false;
    root.add(frost);
    root.visible = false;
    scene.add(root);
    views.push({ root, left, right, cracks, frost, frostPos, ownerId: "", live: false });
  }

  const rings: { mesh: THREE.Mesh; life: number; maxLife: number }[] = [];
  for (let i = 0; i < RING_POOL; i += 1) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.82, 28),
      new THREE.MeshBasicMaterial({ color: 0x9af6ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    scene.add(mesh);
    rings.push({ mesh, life: 0, maxLife: 0.42 });
  }
  let ringCursor = 0;

  const kartRings: THREE.Mesh[] = [];
  for (let i = 0; i < KART_RING_POOL; i += 1) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 1.05, 24),
      new THREE.MeshBasicMaterial({ color: 0x7af0ff, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    mesh.castShadow = false;
    scene.add(mesh);
    kartRings.push(mesh);
  }

  const hideView = (view: SlabView): void => {
    view.live = false;
    view.ownerId = "";
    view.root.visible = false;
  };

  return {
    sync(track, slabs, dt) {
      const liveIds = new Set(slabs.filter(slabIsLive).map((slab) => slab.ownerId));
      for (const view of views) {
        if (view.live && !liveIds.has(view.ownerId)) hideView(view);
      }
      for (const slab of slabs) {
        if (!slabIsLive(slab)) continue;
        let view = views.find((item) => item.live && item.ownerId === slab.ownerId);
        if (!view) {
          view = views.find((item) => !item.live);
          if (!view) continue;
          view.live = true;
          view.ownerId = slab.ownerId;
        }
        view.root.visible = true;
        const activeEnd = BEAR_SLAB_DEPLOY_SEC + BEAR_SLAB_ACTIVE_SEC;
        const warnStart = activeEnd - BEAR_SLAB_WARN_SEC;
        let opacity = 0;
        if (slab.age < 0.15) opacity = 0;
        else if (slab.age < BEAR_SLAB_DEPLOY_SEC) opacity = 0.55 + 0.35 * ((slab.age - 0.15) / 0.4);
        else if (slab.age < activeEnd) opacity = 0.92;
        else opacity = 0.92 * (1 - (slab.age - activeEnd) / BEAR_SLAB_OUTRO_SEC);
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
            view.frostPos[i * 3] = sample.x + sample.nx * d;
            view.frostPos[i * 3 + 1] = sample.y + Y_LIFT + 0.18 + (i % 5) * 0.07 + Math.sin(slab.age * 4 + i) * 0.05;
            view.frostPos[i * 3 + 2] = sample.z + sample.nz * d;
          }
          (view.frost.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
        }
      }
      for (const ring of rings) {
        if (ring.life <= 0) continue;
        ring.life -= dt;
        const u = 1 - Math.max(0, ring.life) / ring.maxLife;
        ring.mesh.scale.setScalar(1 + u * 7.5);
        (ring.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - u));
        if (ring.life <= 0) ring.mesh.visible = false;
      }
    },
    slamBurst(points) {
      for (let p = 0; p < points.length; p += 1) {
        const point = points[p];
        const ring = rings[ringCursor % RING_POOL];
        ringCursor += 1;
        ring.life = ring.maxLife;
        ring.mesh.visible = true;
        ring.mesh.position.set(point.x, point.y + 0.1, point.z);
        ring.mesh.scale.setScalar(0.85 + p * 0.22);
        (ring.mesh.material as THREE.MeshBasicMaterial).opacity = 0.92;
      }
      if (points[0]) {
        scratch.a.set(points[0].x, points[0].y, points[0].z);
        scratch.b.set(0, 1, 0);
      }
    },
    syncKartRings(items) {
      for (let i = 0; i < kartRings.length; i += 1) {
        const mesh = kartRings[i];
        const item = items[i];
        if (!item) {
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;
        mesh.position.set(item.x, item.y + 0.07, item.z);
        mesh.rotation.set(-Math.PI / 2, item.yaw, 0);
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.color.setHex(item.tone === "boost" ? 0x7af0ff : 0xb9f3ff);
        mat.opacity = item.tone === "boost" ? 0.7 : 0.55;
        mesh.scale.setScalar(item.tone === "boost" ? 1.05 : 1.18);
      }
    },
    reset() {
      for (const view of views) hideView(view);
      for (const ring of rings) {
        ring.life = 0;
        ring.mesh.visible = false;
      }
      for (const mesh of kartRings) mesh.visible = false;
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
      }
      for (const ring of rings) {
        ring.mesh.removeFromParent();
        ring.mesh.geometry.dispose();
        (ring.mesh.material as THREE.Material).dispose();
      }
      for (const mesh of kartRings) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
    },
  };
}
