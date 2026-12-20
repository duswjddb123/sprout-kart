import * as THREE from "three";
import type { KartBody } from "./physics";

export type AnimalItemId = "WOLF_STOP" | "EAGLE_RUSH" | "FROG_SHIELD" | "ELEPHANT_QUAKE" | "MONKEY_TRICK";

export const ANIMAL_ITEMS: readonly { id: AnimalItemId; name: string; detail: string; attack: boolean }[] = [
  { id: "WOLF_STOP", name: "늑대 떼몰이", detail: "2초 추격 후 대상 2.5초 정지", attack: true },
  { id: "EAGLE_RUSH", name: "독수리 급강하", detail: "2초 호위 후 3.5초 가속과 무적", attack: false },
  { id: "FROG_SHIELD", name: "개구리 합창", detail: "2초 춤 후 5초 장미 면역", attack: false },
  { id: "ELEPHANT_QUAKE", name: "코끼리 쿵쿵", detail: "2초 발구르기 후 주변 감속", attack: true },
  { id: "MONKEY_TRICK", name: "원숭이 장난", detail: "2초 투척 후 라이벌 스핀, 내 타이어 회복", attack: true },
];

export interface AnimalCastView {
  object: THREE.Group;
  begin: (id: AnimalItemId) => void;
  update: (id: AnimalItemId, time: number, player: KartBody, target: KartBody | null) => void;
  clear: () => void;
  dispose: () => void;
}

export function createAnimalCastView(): AnimalCastView {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const object = new THREE.Group();
  const wolves = [0, 1, 2].map(() => beast(geos, mats, 0x8d8f98, 0.22));
  const eagle = beast(geos, mats, 0xf0c14a, 0.28);
  const birds = [beast(geos, mats, 0xfff1c2, 0.12), beast(geos, mats, 0xfff1c2, 0.12)];
  const frogs = [0, 1, 2, 3].map(() => beast(geos, mats, 0x3dba6a, 0.16));
  const elephants = [beast(geos, mats, 0xb7c4d6, 0.32), beast(geos, mats, 0x9aabbf, 0.28)];
  const monkeys = [beast(geos, mats, 0xc47a3a, 0.18), beast(geos, mats, 0xa86432, 0.16)];
  const packs = { wolves, eagle, birds, frogs, elephants, monkeys };
  for (const list of [wolves, [eagle], birds, frogs, elephants, monkeys]) {
    for (const mesh of list) object.add(mesh);
  }
  object.visible = false;

  return {
    object,
    begin() {
      object.visible = true;
    },
    update(id, time, player, target) {
      object.visible = true;
      hideAll(packs);
      const aim = target ?? player;
      if (id === "WOLF_STOP") runPack(wolves, time, player, aim, 2.2);
      else if (id === "EAGLE_RUSH") escort(eagle, birds, time, player);
      else if (id === "FROG_SHIELD") hopRing(frogs, time, player);
      else if (id === "ELEPHANT_QUAKE") stomp(elephants, time, player);
      else toss(monkeys, time, player, aim);
    },
    clear() {
      object.visible = false;
      hideAll(packs);
    },
    dispose() {
      object.removeFromParent();
      for (const geometry of geos) geometry.dispose();
      for (const material of mats) material.dispose();
    },
  };
}

function hideAll(packs: { wolves: THREE.Group[]; eagle: THREE.Group; birds: THREE.Group[]; frogs: THREE.Group[]; elephants: THREE.Group[]; monkeys: THREE.Group[] }): void {
  for (const list of [packs.wolves, [packs.eagle], packs.birds, packs.frogs, packs.elephants, packs.monkeys]) {
    for (const mesh of list) mesh.visible = false;
  }
}

function beast(geos: THREE.BufferGeometry[], mats: THREE.Material[], color: number, size: number): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.62 });
  mats.push(mat);
  const body = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 6), mat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(size * 0.62, 8, 6), mat);
  head.position.set(0, size * 0.35, size * 0.8);
  const ear = new THREE.Mesh(new THREE.ConeGeometry(size * 0.18, size * 0.45, 4), mat);
  ear.position.set(0, size * 0.7, size * 0.5);
  geos.push(body.geometry, head.geometry, ear.geometry);
  group.add(body, head, ear);
  group.visible = false;
  return group;
}

function place(group: THREE.Group, x: number, y: number, z: number, yaw: number): void {
  group.visible = true;
  group.position.set(x, y, z);
  group.rotation.y = yaw;
}

function runPack(wolves: THREE.Group[], time: number, from: KartBody, to: KartBody, radius: number): void {
  const k = Math.max(0, Math.min(1, time / 2));
  wolves.forEach((wolf, index) => {
    const angle = index * 2.1 + time * 6;
    const x = from.x + (to.x - from.x) * k + Math.cos(angle) * radius * k;
    const z = from.z + (to.z - from.z) * k + Math.sin(angle) * radius * k;
    place(wolf, x, from.y + 0.35 + Math.abs(Math.sin(time * 14 + index)) * 0.25, z, Math.atan2(to.x - x, to.z - z));
  });
}

function escort(eagle: THREE.Group, birds: THREE.Group[], time: number, player: KartBody): void {
  place(eagle, player.x, player.y + 2.2 + Math.sin(time * 6) * 0.25, player.z + 0.4, player.yaw);
  birds.forEach((bird, index) => {
    const side = index === 0 ? -1 : 1;
    place(bird, player.x + Math.cos(player.yaw) * side * 1.1, player.y + 1.5, player.z - Math.sin(player.yaw) * side * 1.1, player.yaw);
  });
}

function hopRing(frogs: THREE.Group[], time: number, player: KartBody): void {
  frogs.forEach((frog, index) => {
    const angle = (index / frogs.length) * Math.PI * 2 + time * 3;
    place(frog, player.x + Math.cos(angle) * 1.3, player.y + Math.abs(Math.sin(time * 10 + index)) * 0.45, player.z + Math.sin(angle) * 1.3, angle);
  });
}

function stomp(elephants: THREE.Group[], time: number, player: KartBody): void {
  elephants.forEach((elephant, index) => {
    const side = index === 0 ? -1.2 : 1.2;
    const hop = Math.abs(Math.sin(time * 8)) * 0.2;
    place(elephant, player.x + Math.cos(player.yaw) * side, player.y + hop, player.z + Math.sin(player.yaw) * 1.4, player.yaw);
  });
}

function toss(monkeys: THREE.Group[], time: number, player: KartBody, target: KartBody): void {
  const k = Math.max(0, Math.min(1, time / 2));
  monkeys.forEach((monkey, index) => {
    const x = player.x + (target.x - player.x) * k + (index === 0 ? -0.3 : 0.3);
    const z = player.z + (target.z - player.z) * k;
    place(monkey, x, player.y + 1.1 + Math.sin(k * Math.PI) * 1.4, z, player.yaw);
  });
}
