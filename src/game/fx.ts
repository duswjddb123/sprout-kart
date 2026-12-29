import * as THREE from "three";
import { applyVfxNoise, createSmokeSprite, getSkidTexture } from "../utils/vfxNoise";

export interface SkidField {
  drop: (x: number, y: number, z: number, yaw: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export function createSkids(scene: THREE.Scene): SkidField {
  const geometry = new THREE.PlaneGeometry(0.16, 0.62);
  geometry.rotateX(-Math.PI / 2);
  const marks: { mesh: THREE.Mesh; life: number }[] = [];
  for (let i = 0; i < 56; i += 1) {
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
  return {
    set(on, intensity = 1) {
      const active = on || impactLeft > 0;
      node.classList.toggle("is-on", active);
      node.style.opacity = active ? String(Math.max(0.12, Math.min(0.42, 0.16 + intensity * 0.26))) : "0";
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
  const sparks: { mesh: THREE.Mesh; life: number; vx: number; vy: number; vz: number }[] = [];
  const dust: { mesh: THREE.Sprite; life: number; vx: number; vy: number; vz: number }[] = [];
  const sparkGeo = new THREE.SphereGeometry(0.08, 6, 6);
  for (let i = 0; i < 28; i += 1) {
    const spark = new THREE.Mesh(sparkGeo, applyVfxNoise(new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xffb347 : 0xfff1a8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }), "swirl", { strength: 0.4 }));
    spark.visible = false;
    scene.add(spark);
    sparks.push({ mesh: spark, life: 0, vx: 0, vy: 0, vz: 0 });
    const puff = createSmokeSprite(0xd8c3a0, 0.4);
    scene.add(puff);
    dust.push({ mesh: puff, life: 0, vx: 0, vy: 0, vz: 0 });
  }
  let sparkCursor = 0;
  let dustCursor = 0;
  return {
    burst(x, y, z, nx, nz) {
      for (let i = 0; i < 8; i += 1) {
        const spark = sparks[sparkCursor];
        sparkCursor = (sparkCursor + 1) % sparks.length;
        spark.mesh.visible = true;
        spark.mesh.position.set(x, y + 0.35, z);
        spark.life = 0.28;
        spark.vx = nx * (1.4 + Math.random() * 2.2) + (Math.random() - 0.5) * 2.4;
        spark.vy = 1.6 + Math.random() * 2.2;
        spark.vz = nz * (1.4 + Math.random() * 2.2) + (Math.random() - 0.5) * 2.4;
      }
      for (let i = 0; i < 5; i += 1) {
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
      for (const spark of sparks) {
        if (spark.life <= 0) continue;
        spark.life -= dt;
        spark.mesh.position.x += spark.vx * dt;
        spark.mesh.position.y += spark.vy * dt;
        spark.mesh.position.z += spark.vz * dt;
        spark.vy -= 8 * dt;
        (spark.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, spark.life / 0.28);
        if (spark.life <= 0) spark.mesh.visible = false;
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
      for (const spark of sparks) {
        (spark.mesh.material as THREE.Material).dispose();
        scene.remove(spark.mesh);
      }
      for (const puff of dust) {
        (puff.mesh.material as THREE.Material).dispose();
        scene.remove(puff.mesh);
      }
    },
  };
}
