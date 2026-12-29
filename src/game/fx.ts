import * as THREE from "three";
import { createSmokeSprite, getSkidTexture } from "../utils/vfxNoise";
import { isLowPowerGpu } from "./thermal";

export interface SkidField {
  drop: (x: number, y: number, z: number, yaw: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export function createSkids(scene: THREE.Scene): SkidField {
  const geometry = new THREE.PlaneGeometry(0.16, 0.62);
  geometry.rotateX(-Math.PI / 2);
  const marks: { mesh: THREE.Mesh; life: number }[] = [];
  const markCap = isLowPowerGpu() ? 24 : 40;
  for (let i = 0; i < markCap; i += 1) {
    const material = new THREE.MeshBasicMaterial({ color: 0x242424, map: getSkidTexture(), transparent: true, opacity: 0, depthWrite: false });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    mesh.renderOrder = 2;
    scene.add(mesh);
    marks.push({ mesh, life: 0 });
  }
  let cursor = 0;
  return {
    drop(x, y, z, yaw) {
      const mark = marks[cursor];
      cursor = (cursor + 1) % marks.length;
      mark.mesh.visible = true;
      mark.mesh.position.set(x, y + 0.03, z);
      mark.mesh.rotation.y = yaw;
      mark.life = 1.5;
      (mark.mesh.material as THREE.MeshBasicMaterial).opacity = 0.5;
    },
    update(dt) {
      for (const mark of marks) {
        if (mark.life <= 0) continue;
        mark.life -= dt;
        (mark.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, mark.life / 1.5) * 0.5;
        if (mark.life <= 0) mark.mesh.visible = false;
      }
    },
    dispose() {
      geometry.dispose();
      for (const mark of marks) {
        (mark.mesh.material as THREE.Material).dispose();
        scene.remove(mark.mesh);
      }
    },
  };
}

export interface SpeedLines {
  set: (on: boolean, intensity?: number) => void;
  impact: (seconds: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export function createSpeedLines(parent: HTMLElement): SpeedLines {
  const node = document.createElement("div");
  node.className = "speed-lines";
  parent.append(node);
  let impactLeft = 0;
  let lastOn: boolean | null = null;
  let lastOpacity = "";
  return {
    set(on, intensity = 1) {
      const active = on || impactLeft > 0;
      if (active !== lastOn) {
        lastOn = active;
        node.classList.toggle("is-on", active);
      }
      const opacity = active ? Math.max(0.12, Math.min(0.42, 0.16 + intensity * 0.26)).toFixed(2) : "0";
      if (opacity !== lastOpacity) {
        lastOpacity = opacity;
        node.style.opacity = opacity;
      }
    },
    impact(seconds) {
      impactLeft = Math.max(impactLeft, seconds);
      node.classList.add("is-on", "is-impact");
    },
    update(dt) {
      if (impactLeft <= 0) return;
      impactLeft = Math.max(0, impactLeft - dt);
      if (impactLeft <= 0) node.classList.remove("is-impact");
    },
    dispose() {
      node.remove();
    },
  };
}

export interface ImpactField {
  burst: (x: number, y: number, z: number, nx: number, nz: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export function createImpacts(scene: THREE.Scene): ImpactField {
  const lite = isLowPowerGpu();
  const sparkCap = lite ? 12 : 20;
  const dustCap = lite ? 6 : 12;
  const sparks: { x: number; y: number; z: number; life: number; vx: number; vy: number; vz: number; color: THREE.Color }[] = [];
  const dust: { mesh: THREE.Sprite; life: number; vx: number; vy: number; vz: number }[] = [];
  const sparkGeo = new THREE.SphereGeometry(0.08, 5, 4);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCap);
  sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparkMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(sparkCap * 3), 3);
  sparkMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  sparkMesh.count = 0;
  sparkMesh.visible = false;
  sparkMesh.frustumCulled = false;
  scene.add(sparkMesh);
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  for (let i = 0; i < sparkCap; i += 1) {
    sparks.push({ x: 0, y: 0, z: 0, life: 0, vx: 0, vy: 0, vz: 0, color: new THREE.Color(i % 2 === 0 ? 0xffb347 : 0xfff1a8) });
  }
  for (let i = 0; i < dustCap; i += 1) {
    const puff = createSmokeSprite(0xd8c3a0, 0.4);
    scene.add(puff);
    dust.push({ mesh: puff, life: 0, vx: 0, vy: 0, vz: 0 });
  }
  let sparkCursor = 0;
  let dustCursor = 0;
  return {
    burst(x, y, z, nx, nz) {
      const sparkCount = lite ? 4 : 8;
      for (let i = 0; i < sparkCount; i += 1) {
        const spark = sparks[sparkCursor];
        sparkCursor = (sparkCursor + 1) % sparks.length;
        spark.x = x;
        spark.y = y + 0.35;
        spark.z = z;
        spark.life = 0.28;
        spark.vx = nx * (1.4 + Math.random() * 2.2) + (Math.random() - 0.5) * 2.4;
        spark.vy = 1.6 + Math.random() * 2.2;
        spark.vz = nz * (1.4 + Math.random() * 2.2) + (Math.random() - 0.5) * 2.4;
      }
      const dustCount = lite ? 2 : 4;
      for (let i = 0; i < dustCount; i += 1) {
        const puff = dust[dustCursor];
        dustCursor = (dustCursor + 1) % dust.length;
        puff.mesh.visible = true;
        puff.mesh.position.set(x, y + 0.18, z);
        puff.life = 0.36;
        puff.mesh.material.rotation = Math.random() * Math.PI * 2;
        puff.vx = nx * 0.8 + (Math.random() - 0.5) * 1.4;
        puff.vy = 0.6 + Math.random();
        puff.vz = nz * 0.8 + (Math.random() - 0.5) * 1.4;
      }
    },
    update(dt) {
      let live = 0;
      for (const spark of sparks) {
        if (spark.life <= 0) continue;
        spark.life -= dt;
        if (spark.life <= 0) continue;
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        spark.z += spark.vz * dt;
        spark.vy -= 8 * dt;
        sparkMesh.setMatrixAt(live, matrix.makeTranslation(spark.x, spark.y, spark.z));
        sparkMesh.setColorAt(live, tint.copy(spark.color).multiplyScalar(spark.life / 0.28));
        live += 1;
      }
      sparkMesh.count = live;
      sparkMesh.visible = live > 0;
      if (live > 0) {
        sparkMesh.instanceMatrix.needsUpdate = true;
        if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
      }
      for (const puff of dust) {
        if (puff.life <= 0) continue;
        puff.life -= dt;
        puff.mesh.position.x += puff.vx * dt;
        puff.mesh.position.y += puff.vy * dt;
        puff.mesh.position.z += puff.vz * dt;
        const left = Math.max(0, puff.life / 0.36);
        puff.mesh.scale.setScalar(0.4 + (1 - left) * 0.4);
        puff.mesh.material.rotation += dt * 0.9;
        puff.mesh.material.opacity = left * left * (3 - 2 * left) * 0.6;
        if (puff.life <= 0) puff.mesh.visible = false;
      }
    },
    dispose() {
      sparkGeo.dispose();
      sparkMat.dispose();
      sparkMesh.dispose();
      scene.remove(sparkMesh);
      for (const puff of dust) {
        (puff.mesh.material as THREE.Material).dispose();
        scene.remove(puff.mesh);
      }
    },
  };
}
