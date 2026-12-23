import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { getCharacter, type CharacterId, type DriveMode } from "../config/constants";

interface Bag {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  textures: THREE.Texture[];
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

export interface KartVisual {
  id: CharacterId;
  root: THREE.Group;
  tilt: THREE.Group;
  head: THREE.Group;
  leftShoulderOffset: THREE.Vector3;
  rightShoulderOffset: THREE.Vector3;
  scarf: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  wheelFL: THREE.Group;
  wheelFR: THREE.Group;
  spins: THREE.Object3D[];
  sparks: THREE.Points;
  smoke: THREE.Points;
  sparkParts: Particle[];
  smokeParts: Particle[];
  boostLight: THREE.PointLight;
  headLight: THREE.PointLight;
  headBulbs: THREE.Mesh[];
  plates: THREE.Mesh[];
  rings: THREE.MeshStandardMaterial[];
  flames: THREE.Object3D;
  shock: THREE.Mesh;
  halo: THREE.Mesh;
  gliderL: THREE.Mesh;
  gliderR: THREE.Mesh;
  portrait: THREE.Texture | null;
  bag: Bag;
  wheelSpin: number;
  lean: number;
  shockLife: number;
  prevMode: DriveMode;
  unscaledHeightM: number;
  unscaledMinY: number;
}

const imageCache = new Map<CharacterId, Promise<HTMLImageElement | null>>();

export function loadCharacterImage(id: CharacterId): Promise<HTMLImageElement | null> {
  const cached = imageCache.get(id);
  if (cached) return cached;
  const pending = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `${import.meta.env.BASE_URL}assets/characters/${id}.png`;
  });
  imageCache.set(id, pending);
  return pending;
}

export function drawCharacterIcon(id: CharacterId, size: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext("2d");
  if (!g) return canvas;
  const spec = getCharacter(id);
  const palette: Record<CharacterId, { bg: string; face: string; extra: string }> = {
    bear: { bg: "#7ec8f2", face: "#fff6ea", extra: "#ffd24a" },
    hamster: { bg: "#3ec6c3", face: "#f6c56e", extra: "#f15b5b" },
    bull: { bg: "#e8832a", face: "#c68642", extra: "#f3e2c4" },
    tanuki: { bg: "#e6c39a", face: "#f0d7c2", extra: "#5cbf6a" },
  };
  const color = palette[id];
  g.fillStyle = color.bg;
  g.beginPath();
  g.arc(size / 2, size / 2, size * 0.48, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = color.face;
  g.beginPath();
  g.arc(size / 2, size * 0.56, size * 0.28, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#3a2a22";
  g.beginPath();
  g.arc(size * 0.42, size * 0.52, size * 0.045, 0, Math.PI * 2);
  g.arc(size * 0.58, size * 0.52, size * 0.045, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = color.extra;
  g.beginPath();
  g.arc(size / 2, size * 0.18, size * 0.08, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.font = `700 ${Math.floor(size * 0.22)}px Nunito, Arial`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(spec.number, size / 2, size * 0.78);
  return canvas;
}

export function fillPortrait(el: HTMLElement, id: CharacterId): void {
  el.replaceChildren();
  const img = new Image();
  img.alt = getCharacter(id).name;
  img.draggable = false;
  img.src = `${import.meta.env.BASE_URL}assets/characters/${id}.png`;
  img.addEventListener("error", () => {
    el.replaceChildren(drawCharacterIcon(id, 160));
  });
  el.appendChild(img);
}

function contactShadow(store: Bag): THREE.Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    gradient.addColorStop(0, "rgba(42, 28, 18, 0.72)");
    gradient.addColorStop(0.55, "rgba(42, 28, 18, 0.28)");
    gradient.addColorStop(1, "rgba(42, 28, 18, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const material = mat(store, new THREE.MeshBasicMaterial({ map: texture, color: 0x3a2418, transparent: true, depthWrite: false }));
  const shadow = new THREE.Mesh(geo(store, new THREE.CircleGeometry(1.15, 20)), material);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  shadow.renderOrder = 2;
  shadow.userData.ignoreBounds = true;
  return shadow;
}

function bag(): Bag {
  return { geos: [], mats: [], textures: [] };
}

function geo<T extends THREE.BufferGeometry>(store: Bag, geometry: T): T {
  store.geos.push(geometry);
  return geometry;
}

function mat<T extends THREE.Material>(store: Bag, material: T): T {
  store.mats.push(material);
  return material;
}

function paint(store: Bag, color: number, roughness = 0.9): THREE.MeshStandardMaterial {
  return mat(store, new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, envMapIntensity: 0.25, transparent: false, opacity: 1, depthWrite: true }));
}

function coat(store: Bag, color: number): THREE.MeshPhysicalMaterial {
  return mat(
    store,
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.28,
      metalness: 0.14,
      clearcoat: 0.85,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.9,
      transparent: false,
      opacity: 1,
      depthWrite: true,
    }),
  );
}

function shine(store: Bag, color: number): THREE.MeshStandardMaterial {
  return mat(store, new THREE.MeshStandardMaterial({ color, roughness: 0.18, metalness: 0.42, envMapIntensity: 1, transparent: false, opacity: 1, depthWrite: true }));
}

function metal(store: Bag, color: number): THREE.MeshStandardMaterial {
  return mat(store, new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.82, envMapIntensity: 1, transparent: false, opacity: 1, depthWrite: true }));
}

function box(
  store: Bag,
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  color: number,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo(store, new THREE.BoxGeometry(w, h, d)), paint(store, color));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function sphere(
  store: Bag,
  parent: THREE.Object3D,
  r: number,
  color: number,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo(store, new THREE.SphereGeometry(r, 8, 6)), paint(store, color));
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  parent.add(mesh);
  return mesh;
}

function cone(
  store: Bag,
  parent: THREE.Object3D,
  r: number,
  h: number,
  color: number,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo(store, new THREE.ConeGeometry(r, h, 6)), paint(store, color));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function canvasTex(store: Bag, width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  store.textures.push(texture);
  return texture;
}

function treadMap(store: Bag): THREE.CanvasTexture {
  return canvasTex(store, 128, 64, (ctx) => {
    ctx.fillStyle = "#1a1c20";
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = "#3a3e46";
    for (let i = 0; i < 8; i += 1) ctx.fillRect(4 + i * 16, 6, 8, 52);
    ctx.fillStyle = "#111";
    for (let i = 0; i < 8; i += 1) ctx.fillRect(10 + i * 16, 8, 3, 48);
  });
}

function spokeMap(store: Bag): THREE.CanvasTexture {
  return canvasTex(store, 128, 128, (ctx) => {
    ctx.fillStyle = "#c5ccd4";
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "#6d767f";
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.moveTo(64, 64);
      ctx.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58);
    }
    ctx.stroke();
    ctx.fillStyle = "#f4f7fb";
    ctx.beginPath();
    ctx.arc(64, 64, 16, 0, Math.PI * 2);
    ctx.fill();
  });
}

function decalMap(store: Bag, stripe: string, number: string): THREE.CanvasTexture {
  return canvasTex(store, 256, 128, (ctx) => {
    ctx.clearRect(0, 0, 256, 128);
    ctx.fillStyle = stripe;
    ctx.fillRect(108, 0, 40, 128);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(118, 0, 8, 128);
    ctx.fillRect(130, 0, 8, 128);
    ctx.fillStyle = "#1b2430";
    ctx.font = "800 54px Nunito, Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(number, 128, 64);
  });
}

function roundPlate(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.absarc(x + width - radius, y + radius, radius, -Math.PI / 2, 0, false);
  shape.lineTo(x + width, y + height - radius);
  shape.absarc(x + width - radius, y + height - radius, radius, 0, Math.PI / 2, false);
  shape.lineTo(x + radius, y + height);
  shape.absarc(x + radius, y + height - radius, radius, Math.PI / 2, Math.PI, false);
  shape.lineTo(x, y + radius);
  shape.absarc(x + radius, y + radius, radius, Math.PI, Math.PI * 1.5, false);
  return shape;
}

function addWheel(store: Bag, parent: THREE.Object3D, x: number, z: number, wide: boolean): { pivot: THREE.Group; spin: THREE.Group; ring: THREE.MeshStandardMaterial } {
  const pivot = new THREE.Group();
  pivot.position.set(x, 0.32, z);
  parent.add(pivot);
  const spin = new THREE.Group();
  pivot.add(spin);
  const width = wide ? 0.3 : 0.2;
  const tireMat = mat(store, new THREE.MeshStandardMaterial({ map: treadMap(store), color: 0x22262c, roughness: 0.85, metalness: 0.02 }));
  const tire = new THREE.Mesh(geo(store, new THREE.CylinderGeometry(0.32, 0.32, width, 16)), tireMat);
  tire.rotation.z = Math.PI / 2;
  spin.add(tire);
  const rimMat = mat(store, new THREE.MeshStandardMaterial({ map: spokeMap(store), color: 0xd5dde6, metalness: 0.8, roughness: 0.25, envMapIntensity: 0.9 }));
  const hub = new THREE.Mesh(geo(store, new THREE.CylinderGeometry(0.16, 0.16, width + 0.03, 12)), rimMat);
  hub.rotation.z = Math.PI / 2;
  spin.add(hub);
  const ringMat = mat(store, new THREE.MeshStandardMaterial({ color: 0x49c07a, emissive: 0x49c07a, emissiveIntensity: 0.45, roughness: 0.35 }));
  const ring = new THREE.Mesh(geo(store, new THREE.TorusGeometry(0.32, 0.025, 6, 16)), ringMat);
  ring.rotation.y = Math.PI / 2;
  ring.userData.role = "tire-ring";
  spin.add(ring);
  return { pivot, spin, ring: ringMat };
}

function addSportBody(
  store: Bag,
  tilt: THREE.Group,
  look: { paint: number; stripe: string; number: string; wing: number; wide?: boolean; sleek?: boolean; boosters?: boolean },
): { fl: THREE.Group; fr: THREE.Group; spins: THREE.Object3D[] } {
  const points = [
    new THREE.Vector2(0.1, -0.82),
    new THREE.Vector2(0.38, -0.72),
    new THREE.Vector2(0.55, -0.28),
    new THREE.Vector2(0.58, 0.08),
    new THREE.Vector2(0.4, 0.3),
    new THREE.Vector2(0.16, 0.38),
  ];
  const shellGeo = geo(store, new THREE.LatheGeometry(points, 22));
  shellGeo.rotateX(Math.PI / 2);
  const shell = new THREE.Mesh(shellGeo, coat(store, look.paint));
  shell.scale.set(look.wide ? 1.16 : look.sleek ? 0.92 : 1, 0.78, look.sleek ? 1.16 : 1.05);
  shell.position.y = 0.48;
  tilt.add(shell);
  const bumperGeo = geo(store, new THREE.ExtrudeGeometry(roundPlate(look.wide ? 1.15 : 0.96, 0.28, 0.1), { depth: 0.18, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 }));
  const bumper = new THREE.Mesh(bumperGeo, coat(store, look.paint));
  bumper.rotation.x = Math.PI / 2;
  bumper.position.set(0, 0.36, 0.78);
  tilt.add(bumper);
  if (look.wide) {
    const guard = new THREE.Mesh(geo(store, new THREE.TorusGeometry(0.22, 0.05, 6, 10, Math.PI)), metal(store, 0xd4a24a));
    guard.position.set(0, 0.4, 0.92);
    tilt.add(guard);
  }
  const lampMat = mat(store, new THREE.MeshPhysicalMaterial({ color: 0xf7fbff, roughness: 0.05, transmission: 0, thickness: 0.2, transparent: false, opacity: 1, depthWrite: true, emissive: 0xd7ecff, emissiveIntensity: 0.35 }));
  for (const x of [-0.24, 0.24]) {
    const bulb = new THREE.Mesh(geo(store, new THREE.SphereGeometry(0.09, 12, 8)), lampMat);
    bulb.position.set(x, 0.42, 0.9);
    bulb.scale.z = 0.7;
    tilt.add(bulb);
  }
  const pipeGeo = geo(store, new THREE.CylinderGeometry(look.boosters ? 0.09 : 0.055, look.boosters ? 0.11 : 0.07, look.boosters ? 0.42 : 0.28, 10));
  pipeGeo.rotateX(Math.PI / 2);
  for (const x of [-0.22, 0.22]) {
    const pipe = new THREE.Mesh(pipeGeo, metal(store, 0xb7c0c8));
    pipe.position.set(x, 0.34, look.sleek ? -1.02 : -0.9);
    tilt.add(pipe);
  }
  const wingGeo = geo(store, new THREE.ExtrudeGeometry(roundPlate(look.wide ? 1.2 : 0.92, 0.16, 0.06), { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }));
  const wing = new THREE.Mesh(wingGeo, coat(store, look.wing));
  wing.position.set(0, 0.98, -0.78);
  wing.rotation.x = -0.42;
  wing.scale.x = look.wide ? 1.15 : 1.2;
  tilt.add(wing);
  const decal = decalMap(store, look.stripe, look.number);
  const sticker = new THREE.Mesh(
    geo(store, new THREE.PlaneGeometry(0.7, 0.36)),
    mat(store, new THREE.MeshStandardMaterial({ map: decal, transparent: true, roughness: 0.35, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })),
  );
  sticker.position.set(0, 0.72, 0.18);
  sticker.rotation.x = -0.7;
  tilt.add(sticker);
  const wingSticker = sticker.clone();
  wingSticker.position.set(0, 0.84, -0.62);
  wingSticker.rotation.x = -0.4;
  tilt.add(wingSticker);
  const track = look.wide ? 0.62 : 0.52;
  const fl = addWheel(store, tilt, -track, 0.58, !!look.wide);
  const fr = addWheel(store, tilt, track, 0.58, !!look.wide);
  const rl = addWheel(store, tilt, -track, -0.58, !!look.wide);
  const rr = addWheel(store, tilt, track, -0.58, !!look.wide);
  const flames = new THREE.Group();
  flames.userData.role = "flames";
  const flameMat = mat(store, new THREE.MeshStandardMaterial({ color: 0xfff6d0, emissive: 0xfff1a8, emissiveIntensity: 3.2, roughness: 0.3, transparent: true, opacity: 0.92, depthWrite: false }));
  for (const x of [-0.22, 0.22]) {
    const flame = new THREE.Mesh(geo(store, new THREE.SphereGeometry(0.12, 8, 6)), flameMat);
    flame.position.set(x, 0.34, -1.05);
    flame.scale.set(1, 1, 2.4);
    flames.add(flame);
  }
  flames.visible = false;
  tilt.add(flames);
  return { fl: fl.pivot, fr: fr.pivot, spins: [fl.spin, fr.spin, rl.spin, rr.spin] };
}

function addSprout(store: Bag, parent: THREE.Object3D, y: number): void {
  const stem = new THREE.Mesh(geo(store, new THREE.CylinderGeometry(0.025, 0.03, 0.16, 5)), paint(store, 0x3f9d45));
  stem.position.set(0, y, 0);
  parent.add(stem);
  const leafL = sphere(store, parent, 0.07, 0x67c85a, -0.06, y + 0.08, 0.02, 1.3, 0.45, 0.8);
  leafL.rotation.z = 0.6;
  const leafR = sphere(store, parent, 0.07, 0x7ed56a, 0.06, y + 0.07, 0.01, 1.2, 0.4, 0.75);
  leafR.rotation.z = -0.5;
}

function addFace(store: Bag, head: THREE.Object3D, skin: number, wink: boolean): void {
  sphere(store, head, 0.22, skin, 0, -0.02, 0.12, 1, 0.92, 0.72);
  const eyeWhite = shine(store, 0xfffdf8);
  const pupil = shine(store, 0x2b211c);
  const leftEye = new THREE.Mesh(geo(store, new THREE.SphereGeometry(0.045, 8, 6)), eyeWhite);
  leftEye.position.set(-0.08, 0.04, 0.28);
  head.add(leftEye);
  const leftPupil = new THREE.Mesh(geo(store, new THREE.SphereGeometry(0.022, 6, 5)), pupil);
  leftPupil.position.set(-0.08, 0.03, 0.318);
  head.add(leftPupil);
  if (wink) {
    box(store, head, 0.09, 0.018, 0.02, 0x2b211c, 0.08, 0.045, 0.3);
  } else {
    const rightEye = new THREE.Mesh(geo(store, new THREE.SphereGeometry(0.045, 8, 6)), eyeWhite);
    rightEye.position.set(0.08, 0.04, 0.28);
    head.add(rightEye);
    const rightPupil = new THREE.Mesh(geo(store, new THREE.SphereGeometry(0.022, 6, 5)), pupil);
    rightPupil.position.set(0.08, 0.03, 0.318);
    head.add(rightPupil);
  }
  sphere(store, head, 0.035, 0xff8aa3, -0.14, -0.04, 0.24, 1, 0.65, 0.5);
  sphere(store, head, 0.035, 0xff8aa3, 0.14, -0.04, 0.24, 1, 0.65, 0.5);
}

function addScarfTails(store: Bag, scarf: THREE.Group, color: number, stripe: number): void {
  box(store, scarf, 0.36, 0.1, 0.12, color, 0, 0.02, 0.02);
  box(store, scarf, 0.1, 0.28, 0.08, color, -0.16, -0.16, -0.08);
  box(store, scarf, 0.1, 0.24, 0.08, color, 0.16, -0.14, -0.1);
  box(store, scarf, 0.1, 0.06, 0.085, stripe, -0.16, -0.08, -0.08);
  box(store, scarf, 0.1, 0.05, 0.085, stripe, 0.16, -0.06, -0.1);
}

function pointCloud(store: Bag, parent: THREE.Object3D, count: number, color: number, size: number, opacity: number): { points: THREE.Points; parts: Particle[] } {
  const positions = new Float32Array(count * 3);
  const geometry = geo(store, new THREE.BufferGeometry());
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = mat(
    store,
    new THREE.PointsMaterial({
      color,
      size,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  const points = new THREE.Points(geometry, material);
  points.visible = false;
  points.frustumCulled = false;
  parent.add(points);
  const parts: Particle[] = [];
  for (let i = 0; i < count; i += 1) parts.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0 });
  return { points, parts };
}

function raiseArm(store: Bag, parent: THREE.Group, side: number, bull = false): THREE.Group {
  const arm = new THREE.Group();
  if (bull) {
    arm.position.set(side * 0.54, 0.92, 0.04);
    sphere(store, arm, 0.11, 0xc68642, 0, 0, 0, 1.05, 0.92, 1);
    box(store, arm, 0.18, 0.42, 0.18, 0xc68642, 0, -0.22, 0.01);
    box(store, arm, 0.16, 0.28, 0.16, 0xb57438, 0, -0.52, 0.04);
    sphere(store, arm, 0.13, 0xf0c097, 0, -0.7, 0.06, 1.05, 0.92, 1.1);
    arm.rotation.z = side * 0.42;
    arm.rotation.x = 0.18;
  } else {
    arm.position.set(side * 0.48, 0.8, 0.02);
    box(store, arm, 0.12, 0.36, 0.12, 0xffe0c4, 0, -0.16, 0);
  }
  parent.add(arm);
  return arm;
}

const kartBoundBox = new THREE.Box3();
const kartBoundSize = new THREE.Vector3();

export function measureKartBounds(visual: KartVisual): void {
  const prevScale = visual.root.scale.clone();
  const prevRot = visual.root.rotation.clone();
  const prevPos = visual.root.position.clone();
  visual.root.scale.set(1, 1, 1);
  visual.root.rotation.set(0, 0, 0);
  visual.root.position.set(0, 0, 0);
  visual.root.updateMatrixWorld(true);
  kartBoundBox.makeEmpty();
  visual.root.traverse((obj) => {
    if (obj.userData.ignoreBounds) return;
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible || !mesh.geometry) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    if (!mesh.geometry.boundingBox) return;
    kartBoundBox.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
  });
  visual.root.scale.copy(prevScale);
  visual.root.rotation.copy(prevRot);
  visual.root.position.copy(prevPos);
  visual.root.updateMatrixWorld(true);
  if (kartBoundBox.isEmpty()) {
    visual.unscaledMinY = 0;
    visual.unscaledHeightM = 1.53;
    return;
  }
  kartBoundBox.getSize(kartBoundSize);
  visual.unscaledMinY = kartBoundBox.min.y;
  visual.unscaledHeightM = Math.max(0.4, kartBoundSize.y);
}

export function squashScaleY(visual: KartVisual, targetHeightM: number): number {
  const height = Math.max(0.4, visual.unscaledHeightM);
  return Math.max(0.12, Math.min(1, targetHeightM / height));
}

export function squashGroundLift(visual: KartVisual, scaleY: number): number {
  return visual.unscaledMinY * (1 - scaleY);
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

export function bullCeremonyRaise(age: number, duration = 0.85): number {
  if (age <= 0 || age >= duration) return 0;
  if (age < 0.15) return easeOutBack(age / 0.15);
  if (age < 0.6) return 1;
  const u = (age - 0.6) / 0.25;
  return 1 - u * u * (3 - 2 * u);
}

function finishRig(store: Bag, id: CharacterId, root: THREE.Group, tilt: THREE.Group, head: THREE.Group, scarf: THREE.Group, wheelFL: THREE.Group, wheelFR: THREE.Group, spins: THREE.Object3D[]): KartVisual {
  const sparks = pointCloud(store, tilt, 36, 0xffe7a0, 0.42, 0.95);
  const smoke = pointCloud(store, tilt, 28, 0xd5dde6, 0.7, 0.45);
  const boostLight = new THREE.PointLight(0xffd27a, 0, 5, 2);
  boostLight.position.set(0, 0.45, -0.8);
  tilt.add(boostLight);
  const headLight = new THREE.PointLight(0xd7ecff, 0, 16, 2);
  headLight.position.set(0, 0.55, 1.15);
  tilt.add(headLight);
  const bulbMat = mat(
    store,
    new THREE.MeshStandardMaterial({ color: 0xf4fbff, emissive: 0xf7fbff, emissiveIntensity: 3.2, roughness: 0.25 }),
  );
  const bulbGeo = geo(store, new THREE.SphereGeometry(0.07, 8, 6));
  const headBulbs = [-0.28, 0.28].map((x) => {
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(x, 0.42, 1.05);
    bulb.castShadow = false;
    tilt.add(bulb);
    return bulb;
  });
  root.rotation.order = "YXZ";
  const plateMat = mat(
    store,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.62,
      metalness: 0.02,
    }),
  );
  const plate = new THREE.Mesh(geo(store, new THREE.PlaneGeometry(0.5, 0.5)), plateMat);
  plate.position.set(0, 0.4, -1.05);
  plate.rotation.y = Math.PI;
  plate.rotation.x = -0.42;
  tilt.add(plate);
  root.scale.setScalar(getCharacter(id).scale);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.receiveShadow = true;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    mesh.castShadow = (mesh.geometry.boundingSphere?.radius ?? 0) > 0.18;
  });
  sparks.points.castShadow = false;
  smoke.points.castShadow = false;
  const rings: THREE.MeshStandardMaterial[] = [];
  let flames: THREE.Object3D = new THREE.Group();
  tilt.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.userData.role === "tire-ring") rings.push(mesh.material as THREE.MeshStandardMaterial);
    if (mesh.userData.role === "flames") flames = mesh;
  });
  const shock = new THREE.Mesh(
    geo(store, new THREE.TorusGeometry(0.45, 0.05, 6, 18)),
    mat(store, new THREE.MeshBasicMaterial({ color: 0xfff4c8, transparent: true, opacity: 0, depthWrite: false })),
  );
  shock.rotation.x = Math.PI / 2;
  shock.position.y = 0.08;
  shock.visible = false;
  tilt.add(shock);
  const halo = new THREE.Mesh(
    geo(store, new THREE.TorusGeometry(0.55, 0.035, 6, 16)),
    mat(store, new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: 0, depthWrite: false })),
  );
  halo.position.set(0, 1.35, 0);
  halo.visible = false;
  tilt.add(halo);
  const gliderMat = mat(store, new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.35, metalness: 0.05, side: THREE.DoubleSide }));
  const gliderGeo = geo(store, new THREE.PlaneGeometry(1.7, 0.72));
  const gliderL = new THREE.Mesh(gliderGeo, gliderMat);
  const gliderR = new THREE.Mesh(gliderGeo, gliderMat);
  gliderL.position.set(-1.15, 0.92, -0.05);
  gliderR.position.set(1.15, 0.92, -0.05);
  gliderL.rotation.z = 0.18;
  gliderR.rotation.z = -0.18;
  gliderL.visible = false;
  gliderR.visible = false;
  tilt.add(gliderL);
  tilt.add(gliderR);
  const bull = id === "bull";
  const armParent = bull ? root : tilt;
  const armL = raiseArm(store, armParent, -1, bull);
  const armR = raiseArm(store, armParent, 1, bull);
  const shoulder = driverShoulderOffsets(id, head.position.y);
  const visual: KartVisual = {
    id,
    root,
    tilt,
    head,
    leftShoulderOffset: shoulder.left,
    rightShoulderOffset: shoulder.right,
    scarf,
    armL,
    armR,
    wheelFL,
    wheelFR,
    spins,
    sparks: sparks.points,
    smoke: smoke.points,
    sparkParts: sparks.parts,
    smokeParts: smoke.parts,
    boostLight,
    headLight,
    headBulbs,
    plates: [plate],
    rings,
    flames,
    shock,
    halo,
    gliderL,
    gliderR,
    portrait: null,
    bag: store,
    wheelSpin: 0,
    lean: 0,
    shockLife: 0,
    prevMode: "NORMAL",
    unscaledHeightM: 1.53,
    unscaledMinY: 0,
  };
  applyPortrait(visual, null);
  measureKartBounds(visual);
  return visual;
}

export function driverShoulderOffsets(id: CharacterId, headY: number): { left: THREE.Vector3; right: THREE.Vector3 } {
  const wide = id === "bull" ? 0.4 : id === "hamster" ? 0.28 : id === "tanuki" ? 0.34 : 0.33;
  const y = Math.max(0.78, headY - 0.2);
  return {
    left: new THREE.Vector3(-wide, y, 0.02),
    right: new THREE.Vector3(wide, y, 0.02),
  };
}

function emptyRig(): { store: Bag; root: THREE.Group; tilt: THREE.Group; head: THREE.Group; scarf: THREE.Group } {
  const store = bag();
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  root.add(contactShadow(store));
  root.add(tilt);
  const head = new THREE.Group();
  const scarf = new THREE.Group();
  tilt.add(head);
  tilt.add(scarf);
  return { store, root, tilt, head, scarf };
}

function buildBear(store: Bag, tilt: THREE.Group, head: THREE.Group, scarf: THREE.Group): { fl: THREE.Group; fr: THREE.Group; spins: THREE.Object3D[] } {
  const wheels = addSportBody(store, tilt, { paint: 0x7ec8f2, stripe: "#fff3d8", number: "01", wing: 0x4ea2db });
  const star = new THREE.Mesh(geo(store, new THREE.OctahedronGeometry(0.1, 0)), shine(store, 0xffd24a));
  star.position.set(0.34, 0.7, 0.25);
  tilt.add(star);
  head.position.set(0, 1.02, -0.02);
  sphere(store, head, 0.34, 0x79c7f2, 0, 0, 0, 1.05, 0.96, 1);
  sphere(store, head, 0.12, 0x79c7f2, -0.24, 0.24, 0, 1, 1, 0.7);
  sphere(store, head, 0.12, 0x79c7f2, 0.24, 0.24, 0, 1, 1, 0.7);
  sphere(store, head, 0.06, 0xffb7c8, -0.24, 0.22, 0.04, 1, 1, 0.5);
  sphere(store, head, 0.06, 0xffb7c8, 0.24, 0.22, 0.04, 1, 1, 0.5);
  addSprout(store, head, 0.36);
  const pin = new THREE.Mesh(geo(store, new THREE.OctahedronGeometry(0.06, 0)), shine(store, 0xffd24a));
  pin.position.set(0.22, 0.18, 0.12);
  head.add(pin);
  addFace(store, head, 0xfff6ea, false);
  scarf.position.set(0, 0.78, -0.08);
  addScarfTails(store, scarf, 0xffd56a, 0xfff7df);
  return wheels;
}

function buildHamster(store: Bag, tilt: THREE.Group, head: THREE.Group, scarf: THREE.Group): { fl: THREE.Group; fr: THREE.Group; spins: THREE.Object3D[] } {
  const wheels = addSportBody(store, tilt, { paint: 0x3ec6c3, stripe: "#f15b5b", number: "02", wing: 0xf2c14d, sleek: true, boosters: true });
  head.position.set(0, 1.0, 0);
  sphere(store, head, 0.3, 0xf6c56e, 0, -0.02, 0.02);
  sphere(store, head, 0.11, 0xe0a84a, -0.22, 0.16, 0, 0.7, 1, 0.55);
  sphere(store, head, 0.11, 0xe0a84a, 0.22, 0.16, 0, 0.7, 1, 0.55);
  sphere(store, head, 0.2, 0x3ec6c3, 0, 0.12, -0.02, 1.05, 0.72, 1);
  addSprout(store, head, 0.34);
  addFace(store, head, 0xffe1b0, true);
  scarf.position.set(0, 0.76, -0.06);
  addScarfTails(store, scarf, 0xf15b5b, 0xffd0c8);
  sphere(store, tilt, 0.1, 0xc68642, 0.28, 0.72, -0.48);
  sphere(store, tilt, 0.07, 0x8d5a32, 0.28, 0.8, -0.48, 1.1, 0.6, 1);
  return wheels;
}

function buildBull(store: Bag, tilt: THREE.Group, head: THREE.Group, scarf: THREE.Group): { fl: THREE.Group; fr: THREE.Group; spins: THREE.Object3D[] } {
  const wheels = addSportBody(store, tilt, { paint: 0xe8832a, stripe: "#f3e2c4", number: "03", wing: 0x8d4e16, wide: true });
  head.position.set(0, 1.04, 0.02);
  sphere(store, head, 0.3, 0xc68642, 0, 0, 0, 1.05, 0.95, 0.95);
  sphere(store, head, 0.16, 0xa86b34, 0, 0.16, -0.06, 1.1, 0.7, 0.9);
  cone(store, head, 0.07, 0.28, 0xf3e2c4, -0.16, 0.32, 0.02).rotation.z = 0.45;
  cone(store, head, 0.07, 0.28, 0xf3e2c4, 0.16, 0.32, 0.02).rotation.z = -0.45;
  sphere(store, head, 0.1, 0xf2b199, 0, -0.04, 0.24, 1.1, 0.8, 0.8);
  box(store, head, 0.12, 0.05, 0.02, 0xfff8ef, 0.08, -0.02, 0.32);
  box(store, head, 0.05, 0.012, 0.012, 0xe07a8a, 0.08, -0.02, 0.332);
  addFace(store, head, 0xf0c097, true);
  box(store, tilt, 0.46, 0.28, 0.2, 0xd7a15e, 0, 0.78, 0.08);
  box(store, tilt, 0.16, 0.16, 0.16, 0x4d79b8, -0.1, 0.62, 0.16);
  box(store, tilt, 0.16, 0.16, 0.16, 0x4d79b8, 0.1, 0.62, 0.16);
  scarf.position.set(0, 0.8, -0.02);
  addScarfTails(store, scarf, 0xd94b4b, 0xffe1a8);
  return wheels;
}

function buildTanuki(store: Bag, tilt: THREE.Group, head: THREE.Group, scarf: THREE.Group): { fl: THREE.Group; fr: THREE.Group; spins: THREE.Object3D[] } {
  const wheels = addSportBody(store, tilt, { paint: 0xe6c39a, stripe: "#5cbf6a", number: "04", wing: 0x6fbf55 });
  const clover = new THREE.Mesh(geo(store, new THREE.CircleGeometry(0.1, 8)), shine(store, 0x5cbf6a));
  clover.position.set(0, 0.66, 0.78);
  tilt.add(clover);
  head.position.set(0, 1.0, -0.02);
  sphere(store, head, 0.32, 0xe6c39a, 0, 0, 0, 1.04, 0.96, 1);
  sphere(store, head, 0.1, 0xc9a27a, -0.22, 0.2, 0, 0.75, 1, 0.5);
  sphere(store, head, 0.1, 0xc9a27a, 0.22, 0.2, 0, 0.75, 1, 0.5);
  sphere(store, head, 0.1, 0x8d6a52, -0.1, 0.02, 0.22, 1, 0.7, 0.45);
  sphere(store, head, 0.1, 0x8d6a52, 0.1, 0.02, 0.22, 1, 0.7, 0.45);
  addSprout(store, head, 0.34);
  const pin = new THREE.Mesh(geo(store, new THREE.OctahedronGeometry(0.055, 0)), shine(store, 0xffd24a));
  pin.position.set(0.2, 0.16, 0.1);
  head.add(pin);
  addFace(store, head, 0xf0d7c2, false);
  scarf.position.set(0, 0.76, -0.06);
  addScarfTails(store, scarf, 0x7eb6e8, 0xfff4ea);
  sphere(store, scarf, 0.05, 0xd7ecff, -0.16, -0.3, -0.08);
  sphere(store, scarf, 0.05, 0xd7ecff, 0.16, -0.26, -0.1);
  sphere(store, tilt, 0.1, 0x8d6a52, 0, 0.7, -0.62, 0.8, 0.8, 1.3);
  sphere(store, tilt, 0.09, 0xf0d7c2, 0, 0.66, -0.78, 0.85, 0.75, 1);
  sphere(store, tilt, 0.08, 0x6b4a32, 0, 0.62, -0.92, 0.8, 0.7, 1);
  return wheels;
}

export function createCharacterKart(id: CharacterId): KartVisual {
  const rig = emptyRig();
  const built =
    id === "bear"
      ? buildBear(rig.store, rig.tilt, rig.head, rig.scarf)
      : id === "hamster"
        ? buildHamster(rig.store, rig.tilt, rig.head, rig.scarf)
        : id === "bull"
          ? buildBull(rig.store, rig.tilt, rig.head, rig.scarf)
          : buildTanuki(rig.store, rig.tilt, rig.head, rig.scarf);
  const visual = finishRig(rig.store, id, rig.root, rig.tilt, rig.head, rig.scarf, built.fl, built.fr, built.spins);
  mountExternalModel(visual);
  return visual;
}

function mountExternalModel(visual: KartVisual): void {
  const loader = new GLTFLoader();
  loader.load(
    `${import.meta.env.BASE_URL}assets/models/${visual.id}.glb`,
    (gltf) => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const span = Math.max(size.x, size.z, 0.001);
      model.scale.multiplyScalar(1.75 / span);
      model.position.copy(center).multiplyScalar(-1.75 / span);
      const spins: THREE.Object3D[] = [];
      model.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
        const name = obj.name.toLowerCase();
        if (name.includes("wheelfl")) visual.wheelFL = obj as THREE.Group;
        if (name.includes("wheelfr")) visual.wheelFR = obj as THREE.Group;
        if (name.includes("spin") || name.includes("wheel")) spins.push(obj);
      });
      if (spins.length > 0) visual.spins = spins;
      visual.tilt.visible = false;
      visual.root.add(model);
      measureKartBounds(visual);
    },
    undefined,
    () => undefined,
  );
}

export function applyPortrait(visual: KartVisual, image: HTMLImageElement | null): void {
  const source = image ?? drawCharacterIcon(visual.id, 256);
  const texture = new THREE.Texture(source);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  if (visual.portrait) visual.portrait.dispose();
  visual.portrait = texture;
  for (const plate of visual.plates) {
    const material = plate.material as THREE.MeshStandardMaterial;
    material.map = texture;
    material.needsUpdate = true;
  }
}

export function disposeKartVisual(visual: KartVisual): void {
  visual.root.removeFromParent();
  visual.portrait?.dispose();
  for (const texture of visual.bag.textures) texture.dispose();
  for (const geometry of visual.bag.geos) geometry.dispose();
  for (const material of visual.bag.mats) {
    const mapped = material as THREE.MeshBasicMaterial;
    mapped.map?.dispose();
    material.dispose();
  }
}

function respawn(part: Particle, smoke: boolean): void {
  const side = Math.random() < 0.5 ? -1 : 1;
  part.x = side * 0.48 + (Math.random() - 0.5) * 0.08;
  part.y = 0.18 + Math.random() * 0.05;
  part.z = -0.78;
  part.vx = side * (smoke ? 0.25 : 0.7);
  part.vy = smoke ? 0.45 + Math.random() * 0.3 : 0.8 + Math.random() * 0.8;
  part.vz = -0.3 - Math.random() * (smoke ? 0.4 : 1.1);
  part.life = smoke ? 0.35 + Math.random() * 0.25 : 0.18 + Math.random() * 0.16;
}

function simParticles(parts: Particle[], points: THREE.Points, dt: number, emit: boolean, smoke: boolean, chance = 1): void {
  const attr = points.geometry.getAttribute("position") as THREE.BufferAttribute;
  let alive = false;
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    part.life -= dt;
    if (part.life <= 0 && emit && Math.random() < chance) respawn(part, smoke);
    if (part.life > 0) {
      alive = true;
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.z += part.vz * dt;
    }
    attr.setXYZ(i, part.x, part.life > 0 ? part.y : -10, part.z);
  }
  attr.needsUpdate = true;
  points.visible = alive;
}

export interface KartFeel {
  tirePercent: number;
  boosting: boolean;
  surface: "sand" | "asphalt" | "wet";
  rose: boolean;
  driftLeft: number;
  driftChargeTier?: 0 | 1 | 2 | 3;
  express?: boolean;
  impactHop?: number;
  impactRoll?: number;
  impactWobble?: number;
  flying?: boolean;
  overtake?: boolean;
  jumped?: boolean;
  ceremony?: number;
}

export function updateKartVisual(
  visual: KartVisual,
  dt: number,
  steer: number,
  speed: number,
  mode: DriveMode,
  scrape: number,
  time: number,
  worn = false,
  cheer = 0,
  feel?: KartFeel,
): void {
  const drifting = mode === "DRIFTING";
  const express = feel?.express === true;
  const boosting = mode === "DRIFT_BOOST" || feel?.boosting === true || express;
  const squash = Math.min(0.22, scrape * 0.45);
  const hop = feel?.impactHop ?? 0;
  const roll = feel?.impactRoll ?? 0;
  const wobble = feel?.impactWobble ?? 0;
  const flying = feel?.flying === true;
  const overtake = feel?.overtake === true;
  const jumped = feel?.jumped === true || flying;
  const ceremony = Math.max(0, Math.min(1, feel?.ceremony ?? 0));
  const poseCheer = Math.max(cheer, overtake ? 0.85 : 0, jumped ? 0.55 : 0, ceremony);
  visual.gliderL.visible = flying;
  visual.gliderR.visible = flying;
  visual.tilt.position.y = (boosting ? -0.045 : 0) + hop;
  visual.tilt.scale.set(1 + squash, 1 - squash * 1.15, 1 + squash * 0.4);
  visual.tilt.rotation.z = steer * (drifting ? 0.34 : 0.12) + Math.sin(time * 17) * 0.46 * poseCheer + roll + Math.sin(time * 22) * wobble;
  visual.tilt.rotation.y = Math.sin(time * 11.5) * 0.62 * poseCheer + Math.sin(time * 28) * wobble;
  visual.tilt.rotation.x = (flying ? -0.16 : boosting ? -0.16 : drifting ? -0.05 : 0) + Math.sin(time * 9) * 0.12 * poseCheer + hop * 0.35;
  if (flying) visual.tilt.rotation.z += Math.sin(time * 2.2) * 0.06;
  const bullArms = visual.id === "bull";
  const restZ = bullArms ? 0.42 : 0.15;
  const raiseZ = bullArms ? 2.88 : 2.35;
  const shake = Math.sin(time * 16) * (bullArms ? 0.22 : 0.18) * poseCheer;
  visual.armL.rotation.z = -restZ - poseCheer * raiseZ + shake;
  visual.armR.rotation.z = restZ + poseCheer * raiseZ + Math.sin(time * 16 + 1) * (bullArms ? 0.22 : 0.18) * poseCheer;
  visual.armL.rotation.x = bullArms ? 0.18 - ceremony * 0.55 : 0;
  visual.armR.rotation.x = bullArms ? 0.18 - ceremony * 0.55 : 0;
  visual.armL.rotation.y = bullArms ? ceremony * 0.18 : 0;
  visual.armR.rotation.y = bullArms ? -ceremony * 0.18 : 0;
  visual.lean += (-steer * 0.48 - visual.lean) * Math.min(1, dt * 7);
  visual.head.rotation.z = visual.lean + Math.sin(time * 19) * 0.28 * poseCheer + Math.sin(time * 26) * wobble * 0.8;
  visual.head.rotation.x = boosting ? -0.18 : jumped ? 0.16 + Math.sin(time * 10) * 0.08 : overtake ? 0.12 : 0;
  visual.scarf.rotation.z = visual.lean * 0.8 + (drifting ? 0.12 : 0.04);
  visual.scarf.rotation.x = 0.12 + Math.abs(steer) * 0.12;
  visual.wheelFL.rotation.y = steer * 0.55;
  visual.wheelFR.rotation.y = steer * 0.55;
  visual.wheelSpin += speed * dt * 3.1;
  for (const spin of visual.spins) spin.rotation.x = visual.wheelSpin;
  const percent = feel?.tirePercent ?? (worn ? 40 : 100);
  const blink = percent <= 44 && Math.sin(time * 10) > 0;
  const ringColor = percent >= 70 ? 0x49c07a : percent >= 45 ? 0xf0c14a : blink ? 0xff4d4d : 0x8a2222;
  for (const ring of visual.rings) {
    ring.color.setHex(ringColor);
    ring.emissive.setHex(ringColor);
  }
  const emit = drifting || scrape > 0;
  const thinSmoke = percent <= 45 && !emit;
  const smokeMat = visual.smoke.material as THREE.PointsMaterial;
  if (feel?.surface === "sand") smokeMat.color.setHex(0xd2a15a);
  else if (feel?.surface === "wet") smokeMat.color.setHex(0xd7f4ff);
  else smokeMat.color.setHex(thinSmoke ? 0xb7bdc6 : 0xf4f7fb);
  const sparkMat = visual.sparks.material as THREE.PointsMaterial;
  const tier = feel?.driftChargeTier ?? 0;
  sparkMat.color.setHex(tier >= 3 ? 0xd946ef : tier === 2 ? 0xff9f1c : 0x00e5ff);
  simParticles(visual.sparkParts, visual.sparks, dt, emit || boosting, false, boosting ? 0.7 : 1);
  simParticles(visual.smokeParts, visual.smoke, dt, emit || thinSmoke || boosting, true, thinSmoke ? 0.28 : 1);
  visual.flames.visible = boosting;
  visual.flames.scale.set(1, 1, boosting ? (express ? 1.8 : 1.4) + Math.sin(time * 28) * 0.25 : 1);
  visual.flames.traverse((node) => {
    const mesh = node as THREE.Mesh;
    const material = mesh.material as THREE.MeshStandardMaterial | undefined;
    if (!material || !("emissive" in material)) return;
    material.color.setHex(express ? 0x7af0ff : 0xfff6d0);
    material.emissive.setHex(express ? 0x22d3ff : 0xfff1a8);
  });
  if (mode === "DRIFT_BOOST" && visual.prevMode === "DRIFTING") visual.shockLife = 0;
  if (scrape > 0.2 || feel?.rose) visual.shockLife = Math.max(visual.shockLife, 0.28);
  visual.prevMode = mode;
  visual.shockLife = Math.max(0, visual.shockLife - dt);
  const shockMat = visual.shock.material as THREE.MeshBasicMaterial;
  visual.shock.visible = visual.shockLife > 0;
  visual.shock.scale.setScalar(1 + (0.32 - visual.shockLife) * 6);
  shockMat.opacity = visual.shockLife * 2.2;
  const haloMat = visual.halo.material as THREE.MeshBasicMaterial;
  visual.halo.visible = scrape > 0.05 || feel?.rose === true;
  visual.halo.rotation.y += dt * 6;
  haloMat.opacity = visual.halo.visible ? 0.85 : 0;
  visual.boostLight.color.setHex(express ? 0x33ddff : 0xffd27a);
  visual.boostLight.intensity = boosting ? (express ? 3.1 : 2.4) : drifting ? 0.65 : 0;
}
