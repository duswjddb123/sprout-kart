import * as THREE from "three";

type Role = "beaver" | "meerkat" | "squirrel" | "rabbit" | "otter" | "panda" | "penguin";

interface Actor {
  role: Role;
  root: THREE.Group;
  head: THREE.Object3D;
  extra: THREE.Object3D | null;
  sign: THREE.Mesh | null;
}

export interface PitAnimalShow {
  object: THREE.Group;
  syncTire: (time: number, x: number, y: number, z: number, yaw: number) => void;
  hide: () => void;
  dispose: () => void;
}

export function createPitAnimalShow(): PitAnimalShow {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const object = new THREE.Group();
  object.visible = false;
  const actors: Actor[] = [
    makeBeaver(geos, mats),
    makeMeerkat(geos, mats),
    makeSquirrel(geos, mats),
    makeRabbit(geos, mats),
    makeOtter(geos, mats),
    makePanda(geos, mats),
    makePenguin(geos, mats),
  ];
  for (const actor of actors) object.add(actor.root);
  const spares = [0, 1, 2, 3].map(() => {
    const tire = new THREE.Mesh(keep(geos, new THREE.TorusGeometry(0.28, 0.09, 6, 10)), keepMat(mats, 0x16361f, 0.7));
    const band = new THREE.Mesh(keep(geos, new THREE.TorusGeometry(0.28, 0.03, 6, 10)), keepMat(mats, 0x49c07a, 0.4));
    tire.add(band);
    object.add(tire);
    return tire;
  });

  return {
    object,
    syncTire(time, x, y, z, yaw) {
      object.visible = true;
      object.position.set(x, y, z);
      object.rotation.y = yaw;
      const t = Math.max(0, Math.min(3, time));
      poseCrew(actors, t);
      poseSpares(spares, t);
    },
    hide() {
      object.visible = false;
    },
    dispose() {
      object.removeFromParent();
      for (const geometry of geos) geometry.dispose();
      for (const material of mats) material.dispose();
    },
  };
}

function poseCrew(actors: Actor[], t: number): void {
  const home = new Map<Role, [number, number, number]>([
    ["beaver", [0, 0, 1.15]],
    ["meerkat", [0, 0, -1.15]],
    ["squirrel", [-0.85, 0, 0.55]],
    ["rabbit", [0.85, 0, 0.55]],
    ["otter", [-0.9, 0, -0.55]],
    ["panda", [0.9, 0, -0.55]],
    ["penguin", [1.15, 0, 1.35]],
  ]);
  const bench = new Map<Role, [number, number, number]>([
    ["beaver", [-2.4, 0, 2.2]],
    ["meerkat", [2.4, 0, -2.2]],
    ["squirrel", [-2.6, 0, 0.4]],
    ["rabbit", [2.6, 0, 0.4]],
    ["otter", [-2.8, 0, -1.4]],
    ["panda", [2.8, 0, -1.4]],
    ["penguin", [2.2, 0, 2.4]],
  ]);
  for (const actor of actors) {
    const from = bench.get(actor.role) ?? [0, 0, 0];
    const to = home.get(actor.role) ?? [0, 0, 0];
    const enter = smooth(t / 0.45);
    const leave = t < 2.7 ? 0 : smooth((t - 2.7) / 0.3);
    const mix = enter * (1 - leave);
    const hop = t < 0.45 || t > 2.7 ? Math.abs(Math.sin(t * 16)) * 0.18 : 0;
    actor.root.position.set(
      from[0] + (to[0] - from[0]) * mix,
      hop + (t > 2.7 ? Math.abs(Math.sin(t * 18)) * 0.28 : 0),
      from[2] + (to[2] - from[2]) * mix,
    );
    actor.head.rotation.y = actor.role === "meerkat" ? Math.sin(t * 9) * 0.7 : Math.sin(t * 4) * 0.15;
    if (actor.extra) {
      const working = t > 0.85 && t < 2.3;
      actor.extra.rotation.z = working ? Math.sin(t * 42) * 0.5 : 0;
      if (actor.role === "rabbit") actor.extra.rotation.x = Math.sin(t * 10) * 0.4;
    }
    if (actor.sign) {
      actor.sign.rotation.y = t >= 2.7 ? Math.PI : 0;
      actor.sign.position.y = t >= 2.7 ? 1.15 : 0.85;
    }
  }
}

function poseSpares(spares: THREE.Mesh[], t: number): void {
  const seats: [number, number, number][] = [
    [-0.55, 0.32, 0.58],
    [0.55, 0.32, 0.58],
    [-0.55, 0.32, -0.58],
    [0.55, 0.32, -0.58],
  ];
  spares.forEach((tire, index) => {
    const seat = seats[index] ?? seats[0];
    const roll = t < 0.85 ? 0 : t < 1.45 ? (t - 0.85) / 0.6 : 1;
    tire.visible = t > 0.7 && t < 2.4;
    tire.position.set(-1.8 + (seat[0] + 1.8) * roll, 0.32 + Math.sin(roll * Math.PI) * 0.25, seat[2]);
    tire.rotation.z = roll * 6;
  });
}

function smooth(value: number): number {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function keep(geos: THREE.BufferGeometry[], geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geos.push(geometry);
  return geometry;
}

function keepMat(mats: THREE.Material[], color: number, roughness = 0.72): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04 });
  mats.push(material);
  return material;
}

function part(geos: THREE.BufferGeometry[], mats: THREE.Material[], geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(keep(geos, geometry), keepMat(mats, color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

function actor(role: Role, root: THREE.Group, head: THREE.Object3D, extra: THREE.Object3D | null, sign: THREE.Mesh | null): Actor {
  return { role, root, head, extra, sign };
}

function makeBeaver(geos: THREE.BufferGeometry[], mats: THREE.Material[]): Actor {
  const root = new THREE.Group();
  const head = new THREE.Group();
  root.add(part(geos, mats, new THREE.CapsuleGeometry(0.18, 0.22, 3, 6), 0x8a5a32, 0, 0.42, 0));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.16, 8, 6), 0xc48a4a, 0, 0, 0));
  head.add(part(geos, mats, new THREE.BoxGeometry(0.05, 0.08, 0.04), 0xf4f1ea, -0.04, -0.02, 0.14));
  head.add(part(geos, mats, new THREE.BoxGeometry(0.05, 0.08, 0.04), 0xf4f1ea, 0.04, -0.02, 0.14));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.12, 8, 6), 0xf0c14a, 0, 0.12, 0));
  head.position.set(0, 0.78, 0);
  const tail = part(geos, mats, new THREE.SphereGeometry(0.14, 8, 6), 0x6b4423, 0, 0.28, -0.22);
  tail.scale.set(1.4, 0.35, 1);
  const jack = part(geos, mats, new THREE.BoxGeometry(0.12, 0.28, 0.12), 0xd7dde6, 0.22, 0.24, 0.2);
  const overall = part(geos, mats, new THREE.BoxGeometry(0.28, 0.22, 0.16), 0x6b4423, 0, 0.4, 0.02);
  root.add(head, tail, jack, overall);
  return actor("beaver", root, head, jack, null);
}

function makeMeerkat(geos: THREE.BufferGeometry[], mats: THREE.Material[]): Actor {
  const root = new THREE.Group();
  const head = new THREE.Group();
  const body = part(geos, mats, new THREE.CapsuleGeometry(0.12, 0.46, 3, 6), 0xe0a15a, 0, 0.48, 0);
  head.add(part(geos, mats, new THREE.SphereGeometry(0.12, 8, 6), 0xf2c48a, 0, 0, 0));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.035, 6, 5), 0x2b211c, -0.04, 0.02, 0.1));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.035, 6, 5), 0x2b211c, 0.04, 0.02, 0.1));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.04, 6, 5), 0xc48a4a, -0.1, 0.04, 0));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.04, 6, 5), 0xc48a4a, 0.1, 0.04, 0));
  head.position.set(0, 0.92, 0);
  const vest = part(geos, mats, new THREE.BoxGeometry(0.22, 0.28, 0.12), 0xff7a1a, 0, 0.5, 0.04);
  const jack = part(geos, mats, new THREE.BoxGeometry(0.1, 0.26, 0.1), 0xc5ced6, 0.18, 0.22, 0.16);
  root.add(body, head, vest, jack);
  return actor("meerkat", root, head, jack, null);
}

function makeSquirrel(geos: THREE.BufferGeometry[], mats: THREE.Material[]): Actor {
  const root = new THREE.Group();
  const head = new THREE.Group();
  root.add(part(geos, mats, new THREE.SphereGeometry(0.16, 8, 6), 0xc47a3a, 0, 0.36, 0));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.13, 8, 6), 0xe09a55, 0, 0, 0));
  const headset = part(geos, mats, new THREE.TorusGeometry(0.11, 0.025, 6, 10), 0xd23b3b, 0, 0, 0);
  headset.rotation.y = Math.PI / 2;
  head.add(headset);
  head.position.set(0, 0.66, 0);
  const tail = part(geos, mats, new THREE.SphereGeometry(0.16, 8, 6), 0xd8a15a, 0, 0.55, -0.22);
  tail.scale.set(0.7, 1.3, 0.7);
  const wrench = part(geos, mats, new THREE.BoxGeometry(0.08, 0.22, 0.08), 0xf0c14a, 0.2, 0.28, 0.12);
  root.add(head, tail, wrench);
  return actor("squirrel", root, head, wrench, null);
}

function makeRabbit(geos: THREE.BufferGeometry[], mats: THREE.Material[]): Actor {
  const root = new THREE.Group();
  const head = new THREE.Group();
  root.add(part(geos, mats, new THREE.CapsuleGeometry(0.14, 0.24, 3, 6), 0x8ee0c8, 0, 0.4, 0));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.13, 8, 6), 0xfff6ea, 0, 0, 0));
  const earL = part(geos, mats, new THREE.CapsuleGeometry(0.03, 0.18, 3, 5), 0xfff6ea, -0.06, 0.2, 0);
  const earR = part(geos, mats, new THREE.CapsuleGeometry(0.03, 0.18, 3, 5), 0xfff6ea, 0.06, 0.2, 0);
  head.add(earL, earR);
  head.position.set(0, 0.72, 0);
  const wrench = part(geos, mats, new THREE.BoxGeometry(0.08, 0.22, 0.08), 0x3aa0ff, -0.2, 0.28, 0.12);
  root.add(head, wrench);
  return actor("rabbit", root, head, earL, null);
}

function makeOtter(geos: THREE.BufferGeometry[], mats: THREE.Material[]): Actor {
  const root = new THREE.Group();
  const head = new THREE.Group();
  root.add(part(geos, mats, new THREE.CapsuleGeometry(0.15, 0.28, 3, 6), 0x8d6a4a, 0, 0.4, 0));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.13, 8, 6), 0xc49a6c, 0, 0, 0));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.04, 6, 5), 0x2b211c, 0, -0.02, 0.12));
  head.add(part(geos, mats, new THREE.BoxGeometry(0.16, 0.01, 0.01), 0xf4efe6, 0, -0.02, 0.12));
  head.position.set(0, 0.72, 0);
  const band = part(geos, mats, new THREE.TorusGeometry(0.1, 0.02, 6, 8), 0x7ecbff, 0, 0.78, 0);
  const tail = part(geos, mats, new THREE.CapsuleGeometry(0.05, 0.22, 3, 5), 0x6b4a32, 0, 0.28, -0.24);
  tail.rotation.x = 0.8;
  root.add(head, band, tail);
  return actor("otter", root, head, tail, null);
}

function makePanda(geos: THREE.BufferGeometry[], mats: THREE.Material[]): Actor {
  const root = new THREE.Group();
  const head = new THREE.Group();
  root.add(part(geos, mats, new THREE.SphereGeometry(0.2, 8, 6), 0xf7f7f7, 0, 0.36, 0));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.15, 8, 6), 0xf7f7f7, 0, 0, 0));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.06, 6, 5), 0x1b1b1b, -0.08, 0.04, 0.08));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.06, 6, 5), 0x1b1b1b, 0.08, 0.04, 0.08));
  head.position.set(0, 0.7, 0);
  const belt = part(geos, mats, new THREE.TorusGeometry(0.16, 0.025, 6, 10), 0xd23b3b, 0, 0.32, 0);
  belt.rotation.x = Math.PI / 2;
  const pawL = part(geos, mats, new THREE.SphereGeometry(0.06, 6, 5), 0x1b1b1b, -0.16, 0.42, 0.12);
  const pawR = part(geos, mats, new THREE.SphereGeometry(0.06, 6, 5), 0x1b1b1b, 0.16, 0.42, 0.12);
  root.add(head, belt, pawL, pawR);
  return actor("panda", root, head, pawL, null);
}

function makePenguin(geos: THREE.BufferGeometry[], mats: THREE.Material[]): Actor {
  const root = new THREE.Group();
  const head = new THREE.Group();
  root.add(part(geos, mats, new THREE.CapsuleGeometry(0.16, 0.22, 3, 6), 0x1d2430, 0, 0.4, 0));
  root.add(part(geos, mats, new THREE.SphereGeometry(0.1, 8, 6), 0xf7f7f7, 0, 0.38, 0.08));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.12, 8, 6), 0x1d2430, 0, 0, 0));
  head.add(part(geos, mats, new THREE.ConeGeometry(0.04, 0.1, 5), 0xe23b3b, 0, -0.02, 0.12));
  head.add(part(geos, mats, new THREE.SphereGeometry(0.1, 8, 6), 0x3aa0ff, 0, 0.08, 0));
  head.position.set(0, 0.74, 0);
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#d23b3b";
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = "#2f9e44";
    ctx.fillRect(64, 0, 64, 64);
    ctx.fillStyle = "#fff";
    ctx.font = "700 18px Arial";
    ctx.fillText("STOP", 8, 38);
    ctx.fillText("GO!", 78, 38);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const signMat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.5 });
  mats.push(signMat);
  const sign = new THREE.Mesh(keep(geos, new THREE.PlaneGeometry(0.42, 0.22)), signMat);
  sign.position.set(0.16, 0.85, 0.12);
  root.add(head, sign);
  return actor("penguin", root, head, null, sign);
}
