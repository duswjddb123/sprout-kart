import * as THREE from "three";
import { ROAD_SURFACE_LIFT } from "../config/constants";
import { frameAt, projectNear, tInRange, type TrackRuntime } from "./tracks/trackData";
import { resolveTutorialZones, type TutorialZone } from "./tracks/tutorialLayout";

const GUIDE_LIFT = ROAD_SURFACE_LIFT + 0.07;
const CHEVRON_HALF_W = 1.15;
const ZONE_INSET = 0.55;
const SAMPLE_STEP_M = 1.7;

export interface TutorialGuideKart {
  x: number;
  z: number;
  s: number;
  y: number;
}

export interface TutorialGuideSystem {
  object: THREE.Group;
  zones: TutorialZone[];
  update: (time: number, kart?: TutorialGuideKart) => void;
  setChevronVisible: (on: boolean) => void;
  setChevronRange: (t0: number, t1: number, on: boolean) => void;
  setCheckpoint: (id: string, on: boolean) => void;
  setDriftZone: (index: 0 | 1, on: boolean) => void;
  setAllZonesVisible: (on: boolean) => void;
  kartInZone: (id: string, kart: TutorialGuideKart) => boolean;
  kartInCheckpoint: (id: string, kart: TutorialGuideKart) => boolean;
  kartInDriftZone: (index: 0 | 1, kart: TutorialGuideKart) => boolean;
  pulseCheckpoint: (id: string) => void;
  dispose: () => void;
}

interface ChevronChunk {
  t0: number;
  t1: number;
  mesh: THREE.Mesh;
}

interface ZoneVisual {
  id: string;
  group: THREE.Group;
  fill: THREE.Mesh;
  extras: THREE.Mesh[];
  pulse: number;
}

function stampVisual(mesh: THREE.Mesh): void {
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData.visualOnly = true;
  mesh.userData.tutorialGuide = true;
  mesh.frustumCulled = false;
}

function makeChevronTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 256, 64);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (let i = 0; i < 4; i += 1) {
      const x = 18 + i * 60;
      ctx.beginPath();
      ctx.moveTo(x, 12);
      ctx.lineTo(x + 28, 32);
      ctx.lineTo(x, 52);
      ctx.strokeStyle = i % 2 === 0 ? "#38BDF8" : "#22D3EE";
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 8;
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

function makeFillTexture(tint: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 64);
    gradient.addColorStop(0, "rgba(255,255,255,0.08)");
    gradient.addColorStop(0.5, tint);
    gradient.addColorStop(1, "rgba(255,255,255,0.08)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function makeTurnArrowTexture(turn: "left" | "right"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.translate(64, 64);
    if (turn === "left") ctx.scale(-1, 1);
    ctx.fillStyle = "#7DD3FC";
    ctx.strokeStyle = "#E0F2FE";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-28, 36);
    ctx.quadraticCurveTo(-28, -8, 8, -18);
    ctx.lineTo(8, -36);
    ctx.lineTo(40, -8);
    ctx.lineTo(8, 20);
    ctx.lineTo(8, 0);
    ctx.quadraticCurveTo(-8, 6, -8, 36);
    ctx.closePath();
    ctx.globalAlpha = 0.9;
    ctx.fill();
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function sampleSpan(track: TrackRuntime, t0: number, t1: number): { s: number; t: number }[] {
  const length = track.length;
  const start = t0 * length;
  let span = (t1 - t0) * length;
  if (t1 < t0) span = (1 - t0 + t1) * length;
  const count = Math.max(2, Math.ceil(span / SAMPLE_STEP_M));
  const frames: { s: number; t: number }[] = [];
  for (let i = 0; i <= count; i += 1) {
    const s = start + (span * i) / count;
    frames.push({ s, t: ((s / length) % 1 + 1) % 1 });
  }
  return frames;
}

function ribbonGeometry(
  track: TrackRuntime,
  t0: number,
  t1: number,
  halfWidth: number,
  lift: number,
  uvScale: number,
): THREE.BufferGeometry {
  const samples = sampleSpan(track, t0, t1);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let dist = 0;
  let prevX = 0;
  let prevZ = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const frame = frameAt(track, samples[i].s);
    if (i > 0) dist += Math.hypot(frame.x - prevX, frame.z - prevZ);
    prevX = frame.x;
    prevZ = frame.z;
    const y = frame.y + lift;
    positions.push(frame.x + frame.nx * halfWidth, y, frame.z + frame.nz * halfWidth);
    positions.push(frame.x - frame.nx * halfWidth, y, frame.z - frame.nz * halfWidth);
    uvs.push(dist / uvScale, 1, dist / uvScale, 0);
  }
  for (let i = 0; i < samples.length - 1; i += 1) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function gateGeometry(track: TrackRuntime, t: number, halfWidth: number, height: number): THREE.BufferGeometry {
  const frame = frameAt(track, t * track.length);
  const y0 = frame.y + GUIDE_LIFT;
  const y1 = y0 + height;
  const lx = frame.x + frame.nx * halfWidth;
  const lz = frame.z + frame.nz * halfWidth;
  const rx = frame.x - frame.nx * halfWidth;
  const rz = frame.z - frame.nz * halfWidth;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([
    lx, y0, lz, rx, y0, rz, lx, y1, lz,
    rx, y0, rz, rx, y1, rz, lx, y1, lz,
  ], 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1], 2));
  geometry.computeVertexNormals();
  return geometry;
}

function pillarMesh(material: THREE.Material, radius: number, height: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.15, height, 10, 1, true), material);
  stampVisual(mesh);
  return mesh;
}

export function createTutorialGuides(track: TrackRuntime): TutorialGuideSystem {
  const zones = resolveTutorialZones(track.length);
  const root = new THREE.Group();
  root.name = "tutorial-guides";
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const keepGeo = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => {
    geos.push(geometry);
    return geometry;
  };
  const keepMat = <T extends THREE.Material>(material: T): T => {
    mats.push(material);
    return material;
  };
  const keepTex = <T extends THREE.Texture>(texture: T): T => {
    texs.push(texture);
    return texture;
  };

  const chevronMap = keepTex(makeChevronTexture());
  const chevronMat = keepMat(new THREE.MeshBasicMaterial({
    map: chevronMap,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  }));

  const chunks: ChevronChunk[] = [];
  const chunkCount = 24;
  for (let i = 0; i < chunkCount; i += 1) {
    const t0 = i / chunkCount;
    const t1 = (i + 1) / chunkCount;
    const mesh = new THREE.Mesh(keepGeo(ribbonGeometry(track, t0, t1, CHEVRON_HALF_W, GUIDE_LIFT, 3.6)), chevronMat);
    stampVisual(mesh);
    mesh.renderOrder = 3;
    root.add(mesh);
    chunks.push({ t0, t1, mesh });
  }

  const fillMap = keepTex(makeFillTexture("rgba(56, 189, 248, 0.42)"));
  const driftMap = keepTex(makeFillTexture("rgba(34, 211, 238, 0.4)"));
  const checkpointMat = keepMat(new THREE.MeshBasicMaterial({
    map: fillMap,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  }));
  const driftMat = keepMat(new THREE.MeshBasicMaterial({
    map: driftMap,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  }));
  const gateMat = keepMat(new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  const pillarMat = keepMat(new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  const leftArrowMap = keepTex(makeTurnArrowTexture("left"));
  const rightArrowMap = keepTex(makeTurnArrowTexture("right"));
  const leftArrowMat = keepMat(new THREE.MeshBasicMaterial({
    map: leftArrowMap,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  }));
  const rightArrowMat = keepMat(new THREE.MeshBasicMaterial({
    map: rightArrowMap,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  }));

  const zoneHalf = Math.max(2.4, track.def.roadHalfWidth - ZONE_INSET);
  const visuals = new Map<string, ZoneVisual>();

  const addZone = (zone: TutorialZone, material: THREE.Material, withGate: boolean): ZoneVisual => {
    const group = new THREE.Group();
    const fillMat = keepMat((material as THREE.MeshBasicMaterial).clone());
    const fill = new THREE.Mesh(keepGeo(ribbonGeometry(track, zone.t0, zone.t1, zoneHalf, GUIDE_LIFT - 0.01, 8)), fillMat);
    stampVisual(fill);
    fill.renderOrder = 2;
    group.add(fill);
    const extras: THREE.Mesh[] = [];
    if (withGate) {
      const gate = new THREE.Mesh(keepGeo(gateGeometry(track, zone.t1, zoneHalf, 3.6)), gateMat);
      stampVisual(gate);
      group.add(gate);
      extras.push(gate);
      for (const side of [-1, 1] as const) {
        const frame = frameAt(track, zone.t0 * track.length);
        const pillar = pillarMesh(pillarMat, 0.18, 4.1);
        pillar.position.set(
          frame.x + frame.nx * side * (zoneHalf + 0.35),
          frame.y + GUIDE_LIFT + 2.05,
          frame.z + frame.nz * side * (zoneHalf + 0.35),
        );
        group.add(pillar);
        extras.push(pillar);
      }
    }
    if (zone.kind === "drift") {
      const arrowMat = zone.turn === "right" ? rightArrowMat : leftArrowMat;
      const arrow = new THREE.Mesh(keepGeo(new THREE.PlaneGeometry(5.4, 5.4)), arrowMat);
      stampVisual(arrow);
      const frame = frameAt(track, zone.t0 * track.length + 4);
      arrow.rotation.order = "YXZ";
      arrow.rotation.y = Math.atan2(frame.tx, frame.tz) + Math.PI;
      arrow.rotation.x = -Math.PI / 2;
      arrow.position.set(frame.x, frame.y + GUIDE_LIFT + 0.01, frame.z);
      group.add(arrow);
      extras.push(arrow);
    }
    root.add(group);
    const visual: ZoneVisual = { id: zone.id, group, fill, extras, pulse: 0 };
    visuals.set(zone.id, visual);
    return visual;
  };

  for (const zone of zones) {
    if (zone.kind === "checkpoint") addZone(zone, checkpointMat, true);
    if (zone.kind === "drift") addZone(zone, driftMat, false);
  }

  const zoneById = (id: string): TutorialZone | undefined => zones.find((zone) => zone.id === id);

  const kartT = (kart: TutorialGuideKart): { t: number; lat: number } => {
    const proj = projectNear(track, kart.x, kart.z, kart.s, kart.y);
    return { t: proj.s / track.length, lat: proj.lateral };
  };

  const inside = (zone: TutorialZone, kart: TutorialGuideKart): boolean => {
    const { t, lat } = kartT(kart);
    return tInRange(t, zone.t0, zone.t1) && Math.abs(lat) <= track.def.roadHalfWidth + 0.4;
  };

  let lastKartT = 0;
  const passed = new Set<string>();

  const api: TutorialGuideSystem = {
    object: root,
    zones,
    update: (time, kart) => {
      chevronMap.offset.x = -time * 0.58;
      fillMap.offset.y = time * 0.12;
      driftMap.offset.y = time * 0.1;
      if (kart) {
        const t = kartT(kart).t;
        for (const zone of zones) {
          if (zone.kind !== "checkpoint") continue;
          const wasBefore = !tInRange(lastKartT, zone.t0, zone.t1);
          if (wasBefore && inside(zone, kart) && !passed.has(zone.id)) {
            passed.add(zone.id);
            api.pulseCheckpoint(zone.id);
          }
        }
        lastKartT = t;
      }
      for (const visual of visuals.values()) {
        if (visual.pulse <= 0) continue;
        visual.pulse = Math.max(0, visual.pulse - 0.045);
        const wave = visual.pulse;
        const mat = visual.fill.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.5 + wave * 0.4;
        for (const extra of visual.extras) {
          extra.scale.setScalar(1 + wave * 0.18);
        }
      }
    },
    setChevronVisible: (on) => {
      for (const chunk of chunks) chunk.mesh.visible = on;
    },
    setChevronRange: (t0, t1, on) => {
      for (const chunk of chunks) {
        const mid = (chunk.t0 + chunk.t1) * 0.5;
        if (tInRange(mid, t0, t1)) chunk.mesh.visible = on;
      }
    },
    setCheckpoint: (id, on) => {
      const visual = visuals.get(id);
      if (visual) visual.group.visible = on;
    },
    setDriftZone: (index, on) => {
      const zone = zones.find((item) => item.kind === "drift" && item.driftIndex === index);
      if (!zone) return;
      const visual = visuals.get(zone.id);
      if (visual) visual.group.visible = on;
    },
    setAllZonesVisible: (on) => {
      for (const visual of visuals.values()) visual.group.visible = on;
    },
    kartInZone: (id, kart) => {
      const zone = zoneById(id);
      return zone ? inside(zone, kart) : false;
    },
    kartInCheckpoint: (id, kart) => api.kartInZone(id, kart),
    kartInDriftZone: (index, kart) => {
      const zone = zones.find((item) => item.kind === "drift" && item.driftIndex === index);
      return zone ? inside(zone, kart) : false;
    },
    pulseCheckpoint: (id) => {
      const visual = visuals.get(id);
      if (visual) visual.pulse = 1;
    },
    dispose: () => {
      root.removeFromParent();
      for (const geometry of geos) geometry.dispose();
      for (const material of mats) material.dispose();
      for (const texture of texs) texture.dispose();
      visuals.clear();
      chunks.length = 0;
    },
  };

  return api;
}
