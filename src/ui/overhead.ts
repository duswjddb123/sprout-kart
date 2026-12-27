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

interface OverheadNode {
  wrap: HTMLElement;
  stack: HTMLElement;
  clover: HTMLElement;
  tag: HTMLElement;
  note: HTMLElement;
  lastTag: string;
  lastTagColor: string;
  lastClover: string;
  lastNote: string;
  lastNoteKind: string;
  lastSx: number;
  lastSy: number;
  lastScale: number;
  culled: boolean;
}

export interface OverheadLayer {
  root: HTMLElement;
  emit: (kartId: string, deltaPercent: number, kind: "fast" | "slow", note?: string) => void;
  sync: (karts: OverheadKart[], camera: THREE.Camera, width: number, height: number, visible: boolean) => void;
  clear: () => void;
}

const CULL_DIST_M = 55;
const CULL_DIST_SQ = CULL_DIST_M * CULL_DIST_M;

export function createOverheadLayer(parent: HTMLElement): OverheadLayer {
  const root = document.createElement("div");
  root.className = "overhead-layer";
  root.dataset.testid = "overhead";
  parent.append(root);
  const badges = new Map<string, Badge[]>();
  const nodes = new Map<string, OverheadNode>();
  const lastClovers = new Map<string, number>();
  const projected = new THREE.Vector3();
  const camPos = new THREE.Vector3();

  const nodeFor = (id: string): OverheadNode => {
    const existing = nodes.get(id);
    if (existing) return existing;
    const wrap = document.createElement("div");
    wrap.className = "overhead-kart";
    wrap.dataset.kart = id;
    const stack = document.createElement("div");
    stack.className = "speed-stack";
    const note = document.createElement("div");
    note.className = "speed-note hidden";
    stack.append(note);
    const clover = document.createElement("div");
    clover.className = "clover-head";
    const tag = document.createElement("div");
    tag.className = "kart-tag";
    wrap.append(stack, clover, tag);
    root.append(wrap);
    const created: OverheadNode = {
      wrap,
      stack,
      clover,
      tag,
      note,
      lastTag: "",
      lastTagColor: "",
      lastClover: "",
      lastNote: "",
      lastNoteKind: "",
      lastSx: Number.NaN,
      lastSy: Number.NaN,
      lastScale: Number.NaN,
      culled: false,
    };
    nodes.set(id, created);
    return created;
  };

  const setCulled = (node: OverheadNode, culled: boolean): void => {
    if (node.culled === culled) return;
    node.culled = culled;
    node.wrap.classList.toggle("is-culled", culled);
    node.wrap.style.visibility = culled ? "hidden" : "visible";
  };

  const rectsOverlap = (a: DOMRect, b: DOMRect, pad: number): boolean =>
    a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;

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
      camera.getWorldPosition(camPos);
      const seen = new Set<string>();
      const dash = parent.querySelector<HTMLElement>(".race-dash");
      const tech = document.querySelector<HTMLElement>(".tech-badge:not(.hidden)");
      const cloverHud = document.querySelector<HTMLElement>(".clover-badge:not(.hidden)");
      const dashRect = dash && !dash.classList.contains("hidden") ? dash.getBoundingClientRect() : null;
      const techRect = tech ? tech.getBoundingClientRect() : null;
      const cloverRect = cloverHud ? cloverHud.getBoundingClientRect() : null;
      for (const kart of karts) {
        seen.add(kart.id);
        const node = nodeFor(kart.id);
        const dx = kart.x - camPos.x;
        const dy = kart.y - camPos.y;
        const dz = kart.z - camPos.z;
        const far = !kart.player && dx * dx + dy * dy + dz * dz > CULL_DIST_SQ;
        projected.set(kart.x, kart.y + kart.headHeight + (kart.player ? 1.05 : 0.65), kart.z);
        projected.project(camera);
        const behind = projected.z < -1 || projected.z > 1;
        const sx = (projected.x * 0.5 + 0.5) * width;
        const sy = (-projected.y * 0.5 + 0.5) * height;
        const off = sx < -20 || sy < -20 || sx > width + 20 || sy > height + 20;
        const culled = !visible || behind || off || far;
        setCulled(node, culled);
        if (culled) continue;
        const scale = kart.player ? 1 : 0.82;
        if (node.lastSx !== sx || node.lastSy !== sy || node.lastScale !== scale) {
          node.lastSx = sx;
          node.lastSy = sy;
          node.lastScale = scale;
          node.wrap.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%) scale(${scale})`;
        }
        if (techRect && rectsOverlap(node.wrap.getBoundingClientRect(), techRect, 8)) {
          setCulled(node, true);
          continue;
        }
        if (cloverRect && rectsOverlap(node.wrap.getBoundingClientRect(), cloverRect, 8)) {
          setCulled(node, true);
          continue;
        }
        if (node.lastTag !== kart.tag) {
          node.lastTag = kart.tag;
          node.tag.textContent = kart.tag;
        }
        if (node.lastTagColor !== kart.tagColor) {
          node.lastTagColor = kart.tagColor;
          node.tag.style.borderColor = kart.tagColor;
          node.tag.style.color = kart.tagColor;
        }
        const goal = Math.max(1, kart.cloverGoal || 7);
        let dots = "";
        for (let i = 0; i < goal; i += 1) dots += i < kart.clovers ? "●" : "○";
        if (node.lastClover !== dots) {
          node.lastClover = dots;
          node.clover.textContent = dots;
          node.clover.classList.toggle("is-full", kart.clovers >= goal);
        }
        const prev = lastClovers.get(kart.id) ?? kart.clovers;
        if (kart.clovers > prev) {
          node.clover.classList.remove("is-pop");
          void node.clover.offsetWidth;
          node.clover.classList.add("is-pop");
        }
        lastClovers.set(kart.id, kart.clovers);
        const list = badges.get(kart.id) ?? [];
        const popup = list[0];
        if (!popup) {
          if (node.lastNote !== "") {
            node.lastNote = "";
            node.note.classList.add("hidden");
            node.note.textContent = "";
          }
        } else {
          if (node.lastNote !== popup.text) {
            node.lastNote = popup.text;
            node.note.textContent = popup.text;
          }
          if (node.lastNoteKind !== popup.kind) {
            node.lastNoteKind = popup.kind;
            node.note.className = `speed-note ${popup.kind === "slow" ? "is-slow" : "is-fast"}`;
            node.note.style.color = popup.kind === "slow" ? SPEED_BADGE_SLOW_COLOR : SPEED_BADGE_FAST_COLOR;
          }
          const fade = popup.age > SPEED_BADGE_DURATION_SEC - 0.2 ? (SPEED_BADGE_DURATION_SEC - popup.age) / 0.2 : 1;
          node.note.style.opacity = String(Math.max(0, fade));
          node.note.classList.remove("hidden");
          if (kart.player && dashRect && rectsOverlap(node.note.getBoundingClientRect(), dashRect, 6)) {
            node.note.classList.add("hidden");
          }
        }
      }
      for (const [id, node] of nodes) {
        if (!seen.has(id)) setCulled(node, true);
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
      for (const node of nodes.values()) node.wrap.remove();
      nodes.clear();
    },
  };
}

function formatPercent(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
