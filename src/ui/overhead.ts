import * as THREE from "three";
import {
  CLOVER_GOAL_COUNT,
  SPEED_BADGE_DURATION_SEC,
  SPEED_BADGE_FAST_COLOR,
  SPEED_BADGE_MAX_STACK,
  SPEED_BADGE_SLOW_COLOR,
} from "../config/constants";

export interface OverheadKart {
  id: string;
  x: number;
  y: number;
  z: number;
  headHeight: number;
  clovers: number;
  player: boolean;
}

interface Badge {
  text: string;
  kind: "fast" | "slow";
  age: number;
}

export interface OverheadLayer {
  root: HTMLElement;
  emit: (kartId: string, deltaPercent: number, kind: "fast" | "slow", note?: string) => void;
  sync: (karts: OverheadKart[], camera: THREE.Camera, width: number, height: number, visible: boolean) => void;
  clear: () => void;
}

export function createOverheadLayer(parent: HTMLElement): OverheadLayer {
  const root = document.createElement("div");
  root.className = "overhead-layer";
  root.dataset.testid = "overhead";
  parent.append(root);
  const badges = new Map<string, Badge[]>();
  const nodes = new Map<string, HTMLElement>();
  const lastClovers = new Map<string, number>();
  const projected = new THREE.Vector3();

  const nodeFor = (id: string): HTMLElement => {
    const existing = nodes.get(id);
    if (existing) return existing;
    const wrap = document.createElement("div");
    wrap.className = "overhead-kart";
    wrap.dataset.kart = id;
    const stack = document.createElement("div");
    stack.className = "speed-stack";
    const clover = document.createElement("div");
    clover.className = "clover-head";
    wrap.append(stack, clover);
    root.append(wrap);
    nodes.set(id, wrap);
    return wrap;
  };

  return {
    root,
    emit(kartId, deltaPercent, kind, note) {
      const list = badges.get(kartId) ?? [];
      const label = note ?? `${formatPercent(deltaPercent)}%${kind === "slow" ? "↓" : "↑"}`;
      list.push({ text: label, kind, age: 0 });
      while (list.length > SPEED_BADGE_MAX_STACK) list.shift();
      badges.set(kartId, list);
    },
    sync(karts, camera, width, height, visible) {
      root.classList.toggle("hidden", !visible);
      const seen = new Set<string>();
      for (const kart of karts) {
        seen.add(kart.id);
        const wrap = nodeFor(kart.id);
        projected.set(kart.x, kart.y + kart.headHeight + 0.65, kart.z);
        projected.project(camera);
        const behind = projected.z < -1 || projected.z > 1;
        const sx = (projected.x * 0.5 + 0.5) * width;
        const sy = (-projected.y * 0.5 + 0.5) * height;
        const off = sx < -20 || sy < -20 || sx > width + 20 || sy > height + 20;
        wrap.classList.toggle("hidden", !visible || behind || off);
        wrap.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%) scale(${kart.player ? 1 : 0.82})`;
        const clover = wrap.querySelector(".clover-head");
        if (clover) {
          clover.textContent = `(${kart.clovers}/${CLOVER_GOAL_COUNT})`;
          clover.classList.toggle("is-full", kart.clovers >= CLOVER_GOAL_COUNT);
          const prev = lastClovers.get(kart.id) ?? kart.clovers;
          if (kart.clovers > prev) {
            clover.classList.remove("is-pop");
            void (clover as HTMLElement).offsetWidth;
            clover.classList.add("is-pop");
          }
          lastClovers.set(kart.id, kart.clovers);
        }
        const stack = wrap.querySelector(".speed-stack");
        const list = badges.get(kart.id) ?? [];
        if (stack) {
          stack.replaceChildren();
          const ordered = [...list].sort((a, b) => Number(b.text.includes("타이어")) - Number(a.text.includes("타이어")));
          for (const badge of ordered) {
            const item = document.createElement("div");
            item.className = `speed-note ${badge.kind === "slow" ? "is-slow" : "is-fast"}`;
            item.textContent = badge.text;
            item.style.color = badge.kind === "slow" ? SPEED_BADGE_SLOW_COLOR : SPEED_BADGE_FAST_COLOR;
            const fade = badge.age > SPEED_BADGE_DURATION_SEC - 0.25 ? (SPEED_BADGE_DURATION_SEC - badge.age) / 0.25 : 1;
            item.style.opacity = String(Math.max(0, fade));
            item.style.transform = "none";
            stack.append(item);
          }
        }
      }
      for (const [id, wrap] of nodes) {
        if (!seen.has(id)) wrap.classList.add("hidden");
      }
      for (const [id, list] of badges) {
        const next = list
          .map((badge) => ({ ...badge, age: badge.age + 1 / 60 }))
          .filter((badge) => badge.age < SPEED_BADGE_DURATION_SEC);
        badges.set(id, next);
      }
    },
    clear() {
      badges.clear();
      for (const wrap of nodes.values()) wrap.remove();
      nodes.clear();
    },
  };
}

function formatPercent(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
