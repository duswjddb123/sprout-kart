import * as THREE from "three";
import { DRIFT, DRIVE_SPEED, PIT_EXIT_BOOST_MULT, getCharacter } from "../config/constants";
import type { PitId } from "./tracks/trackData";
import { frameAt, type TrackRuntime } from "./tracks/trackData";
import type { KartBody } from "./physics";

export interface CrewMember {
  root: THREE.Group;
  arm: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
}

export interface PitCrew {
  pitId: PitId;
  group: THREE.Group;
  members: CrewMember[];
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
}

export interface CrewService {
  pitId: PitId;
  progress: number;
  x: number;
  y: number;
  z: number;
}

const CREW = ["cat", "giraffe", "bear", "fox"] as const;

export function buildPitCrews(track: TrackRuntime): PitCrew[] {
  return track.pits.map((pit) => {
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const group = new THREE.Group();
    const members: CrewMember[] = [];
    const bay = track.pitHub?.bays.find((item) => item.id === pit.id);
    const frame = frameAt(track, pit.centerT * track.length);
    const originX = bay?.x ?? frame.x;
    const originY = bay?.y ?? frame.y;
    const originZ = bay?.z ?? frame.z;
    const forwardX = bay?.forwardX ?? frame.tx;
    const forwardZ = bay?.forwardZ ?? frame.tz;
    const leftX = forwardZ;
    const leftZ = -forwardX;
    const yaw = Math.atan2(forwardX, forwardZ);
    for (let i = 0; i < 4; i += 1) {
      const along = -4.2 + i * 2.6;
      const member = makeCrew(geos, mats, CREW[i]);
      member.root.scale.setScalar(1.35);
      member.baseX = originX + leftX * 4.4 + forwardX * along;
      member.baseY = originY;
      member.baseZ = originZ + leftZ * 4.4 + forwardZ * along;
      member.root.position.set(member.baseX, member.baseY, member.baseZ);
      member.root.rotation.y = yaw + (i - 1.5) * 0.12;
      group.add(member.root);
      members.push(member);
    }
    return { pitId: pit.id, group, members, geos, mats };
  });
}

function makeCrew(geos: THREE.BufferGeometry[], mats: THREE.Material[], kind: (typeof CREW)[number]): CrewMember {
  const geo = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => {
    geos.push(geometry);
    return geometry;
  };
  const mat = (material: THREE.Material): THREE.Material => {
    mats.push(material);
    return material;
  };
  const paint = (color: number, roughness = 0.48): THREE.Material =>
    mat(new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.06 }));
  const root = new THREE.Group();
  const fur = kind === "cat" ? 0xffb25a : kind === "giraffe" ? 0xf2c14e : kind === "bear" ? 0xc48a4a : 0xff7a3c;
  const suit = kind === "cat" ? 0x3aa0ff : kind === "giraffe" ? 0xffd24a : kind === "bear" ? 0xff7a3c : 0xff8a3a;
  const body = new THREE.Mesh(geo(new THREE.CapsuleGeometry(kind === "giraffe" ? 0.18 : 0.22, 0.28, 3, 6)), paint(suit));
  body.position.y = kind === "giraffe" ? 0.72 : 0.48;
  body.castShadow = true;
  const head = new THREE.Mesh(geo(new THREE.SphereGeometry(kind === "bear" ? 0.24 : 0.18, 8, 6)), paint(kind === "fox" ? 0xfff1e4 : fur));
  head.position.y = kind === "giraffe" ? 1.45 : 0.95;
  const earGeo = geo(new THREE.ConeGeometry(0.07, kind === "giraffe" ? 0.16 : 0.22, 4));
  const earL = new THREE.Mesh(earGeo, paint(kind === "fox" ? 0x2a2118 : fur));
  const earR = new THREE.Mesh(earGeo, paint(kind === "fox" ? 0x2a2118 : fur));
  earL.position.set(-0.1, head.position.y + 0.16, 0);
  earR.position.set(0.1, head.position.y + 0.16, 0);
  if (kind === "giraffe") {
    earL.scale.set(0.7, 1.4, 0.7);
    earR.scale.set(0.7, 1.4, 0.7);
  }
  const helmet = new THREE.Mesh(geo(new THREE.SphereGeometry(kind === "bear" ? 0.26 : 0.2, 8, 6)), paint(0xf7f8fb, 0.28));
  helmet.position.y = head.position.y + 0.06;
  helmet.scale.set(1.05, 0.62, 1.05);
  const visor = new THREE.Mesh(geo(new THREE.BoxGeometry(0.2, 0.07, 0.06)), paint(0x1a2430, 0.12));
  visor.position.set(0, head.position.y + 0.02, 0.16);
  const arm = new THREE.Group();
  arm.position.set(0.2, kind === "giraffe" ? 0.85 : 0.62, 0.05);
  const limb = new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.05, 0.24, 2, 5)), paint(fur));
  limb.position.y = -0.12;
  arm.add(limb);
  const wrench = monkeyWrench(geo, paint);
  wrench.position.set(0, -0.3, 0.05);
  arm.add(wrench);
  root.add(body, head, helmet, visor, earL, earR, arm);
  if (kind === "bear" || kind === "fox") {
    const spare = new THREE.Mesh(geo(new THREE.TorusGeometry(0.16, 0.05, 6, 10)), paint(0x1a1a1a, 0.6));
    spare.position.set(-0.28, 0.45, 0.05);
    spare.rotation.y = Math.PI / 2;
    root.add(spare);
  }
  if (kind === "fox" || kind === "cat") {
    const tail = new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.06, 0.28, 2, 5)), paint(kind === "fox" ? 0xfff6ea : fur));
    tail.position.set(0, 0.42, -0.28);
    tail.rotation.x = 0.8;
    root.add(tail);
  }
  if (kind === "giraffe") root.scale.setScalar(1.15);
  return { root, arm, baseX: 0, baseY: 0, baseZ: 0 };
}

function monkeyWrench(
  geo: (geometry: THREE.BufferGeometry) => THREE.BufferGeometry,
  paint: (color: number, roughness?: number) => THREE.Material,
): THREE.Object3D {
  const tool = new THREE.Group();
  const metal = paint(0xd7dde6, 0.35);
  const handle = new THREE.Mesh(geo(new THREE.BoxGeometry(0.06, 0.32, 0.06)), metal);
  const head = new THREE.Mesh(geo(new THREE.TorusGeometry(0.09, 0.025, 6, 8, Math.PI)), metal);
  head.position.y = 0.18;
  head.rotation.z = Math.PI;
  tool.add(handle, head);
  tool.rotation.z = 0.5;
  return tool;
}

export function updatePitCrews(crews: PitCrew[], time: number, service: CrewService | null): void {
  for (const crew of crews) {
    const active = service !== null && service.pitId === crew.pitId;
    crew.members.forEach((member, index) => {
      const wave = Math.sin(time * (active ? 14 : 5.5) + index);
      const hop = Math.abs(Math.sin(time * (active ? 8 : 3.2) + index * 0.7));
      member.arm.rotation.z = -0.4 + wave * (active ? 0.85 : 0.55);
      member.arm.rotation.x = active ? wave * 0.3 : 0;
      if (!active || !service) {
        member.root.position.set(member.baseX, member.baseY + hop * 0.08, member.baseZ);
        return;
      }
      const run = Math.min(1, service.progress / 0.22);
      const angle = (index / crew.members.length) * Math.PI * 2 + time * 1.4;
      const ringX = service.x + Math.cos(angle) * 1.85;
      const ringZ = service.z + Math.sin(angle) * 1.85;
      member.root.position.set(
        member.baseX + (ringX - member.baseX) * run,
        member.baseY + hop * 0.16,
        member.baseZ + (ringZ - member.baseZ) * run,
      );
      member.root.rotation.y = Math.atan2(service.x - member.root.position.x, service.z - member.root.position.z);
      member.arm.rotation.x = Math.sin(time * 18 + index) * 0.9;
    });
  }
}

export function disposePitCrews(crews: PitCrew[]): void {
  for (const crew of crews) {
    crew.group.removeFromParent();
    for (const geometry of crew.geos) geometry.dispose();
    for (const material of crew.mats) material.dispose();
  }
}

/** 정비가 끝나면 피트 차선 진행 방향으로 굴려 보내고, 같은 피트 재진입 정차를 3초간 막는다. */
export function resumeFromPit(body: KartBody, track: TrackRuntime, launch: "boost" | "plain"): void {
  const frame = frameAt(track, body.s);
  const stats = getCharacter(body.characterId);
  body.yaw = Math.atan2(frame.tx, frame.tz);
  body.pitch = Math.atan2(frame.ty, 1);
  body.y = frame.y;
  const cruise = DRIVE_SPEED * stats.speed * body.tireSpeedMultiplier;
  body.speed = launch === "boost" ? cruise * PIT_EXIT_BOOST_MULT : cruise * 0.9;
  body.pitStopping = false;
  body.wantPit = null;
  body.pitLock = 0;
  body.pitPhase = "exit";
  if (launch === "boost") {
    body.pitBoostElapsed = 0.001;
    body.pitBoostAnnounce = true;
  }
  body.pitGrace = 0;
  body.mode = "NORMAL";
  body.driftTimer = 0;
  body.boostTimer = 0;
  body.boostCooldown = DRIFT.retriggerCooldown;
  body.steerHold = 0;
  body.steerMul = 1;
}
