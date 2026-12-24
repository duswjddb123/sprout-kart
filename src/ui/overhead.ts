import * as THREE from "three";
import {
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
  cloverGoal: number;
  player: boolean;
  tag: string;
  tagColor: string;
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
    const tag = document.createElement("div");
    tag.className = "kart-tag";
    wrap.append(stack, clover, tag);
    root.append(wrap);
    nodes.set(id, wrap);
    return wrap;
  };

  return {
    root,
    emit(kartId, deltaPercent, kind, note) {
      if (note && (note.includes("타이어 마모") || note.includes("최저속도"))) return;
      const raw = note ?? `${formatPercent(deltaPercent)}%${kind === "slow" ? "↓" : "↑"}`;
      const label = raw.startsWith("▲") || raw.startsWith("▼") ? raw : `${kind === "slow" ? "▼" : "▲"} ${raw}`;
      badges.set(kartId, [{ text: label, kind, age: 0 }].slice(0, SPEED_BADGE_MAX_STACK));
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
        const list = badges.get(kart.id) ?? [];
        const popup = list[0];
        const tag = wrap.querySelector(".kart-tag") as HTMLElement | null;
        if (tag) {
          tag.textContent = kart.tag;
          tag.style.borderColor = kart.tagColor;
          tag.style.color = kart.tagColor;
        }
        const clover = wrap.querySelector(".clover-head");
        if (clover) {
          const goal = Math.max(1, kart.cloverGoal || 7);
          const dots = Array.from({ length: goal }, (_, i) => (i < kart.clovers ? "●" : "○")).join("");
          clover.textContent = dots;
          clover.classList.toggle("is-full", kart.clovers >= goal);
          clover.classList.toggle("hidden", Boolean(popup));
          const prev = lastClovers.get(kart.id) ?? kart.clovers;
          if (kart.clovers > prev) {
            clover.classList.remove("is-pop");
            void (clover as HTMLElement).offsetWidth;
            clover.classList.add("is-pop");
          }
          lastClovers.set(kart.id, kart.clovers);
        }
        const stack = wrap.querySelector(".speed-stack");
        if (stack) {
          stack.replaceChildren();
          if (popup) {
            const item = document.createElement("div");
            item.className = `speed-note ${popup.kind === "slow" ? "is-slow" : "is-fast"}`;
            item.textContent = popup.text;
            item.style.color = popup.kind === "slow" ? SPEED_BADGE_SLOW_COLOR : SPEED_BADGE_FAST_COLOR;
            const fade = popup.age > SPEED_BADGE_DURATION_SEC - 0.2 ? (SPEED_BADGE_DURATION_SEC - popup.age) / 0.2 : 1;
            item.style.opacity = String(Math.max(0, fade));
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
          .filter((badge) => badge.age < SPEED_BADGE_DURATION_SEC)
          .slice(0, SPEED_BADGE_MAX_STACK);
        badges.set(id, next);
      }
    },
    clear() {
      badges.clear();
      lastClovers.clear();
      for (const wrap of nodes.values()) wrap.remove();
      nodes.clear();
    },
  };
}

function formatPercent(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
