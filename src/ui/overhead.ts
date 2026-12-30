import * as THREE from "three";
import {
  SPEED_BADGE_DURATION_SEC,
  SPEED_BADGE_FAST_COLOR,
  SPEED_BADGE_MAX_STACK,
  SPEED_BADGE_REPEAT_COOLDOWN_SEC,
  SPEED_BADGE_SCREEN_COOLDOWN_SEC,
  SPEED_BADGE_SCREEN_MAX,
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
  showClover?: boolean;
  tagKind?: "default" | "friend" | "ai";
}

interface Badge {
  text: string;
  kind: "fast" | "slow";
  bornAt: number;
}

interface OverheadNode {
  wrap: HTMLElement;
  stack: HTMLElement;
  clover: HTMLElement;
  tag: HTMLElement;
  note: HTMLElement;
  lastTag: string;
  lastTagColor: string;
  lastTagKind: string;
  lastShowClover: boolean | null;
  lastClover: number;
  lastGoal: number;
  lastOpacity: number;
  noteShown: boolean;
  lastNote: string;
  lastNoteKind: string;
  lastSx: number;
  lastSy: number;
  lastScale: number;
  culled: boolean;
}

export interface OverheadLayer {
  root: HTMLElement;
  emit: (kartId: string, deltaPercent: number, kind: "fast" | "slow", note?: string, player?: boolean) => void;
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
  const badges = new Map<string, Badge>();
  const recent = new Map<string, Badge>();
  const seen = new Set<string>();
  let playerId = "";
  let lastScreenEmit = -Infinity;
  let rootVisible: boolean | null = null;
  let rectAt = -Infinity;
  let dashRect: DOMRect | null = null;
  let techRect: DOMRect | null = null;
  let cloverRect: DOMRect | null = null;
  let alertRect: DOMRect | null = null;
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
      lastTagKind: "",
      lastShowClover: null,
      lastClover: -1,
      lastGoal: -1,
      lastOpacity: -1,
      noteShown: false,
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

  const overlaps = (sx: number, sy: number, w: number, h: number, rect: DOMRect | null, pad: number): boolean => {
    if (!rect) return false;
    return sx - w * 0.5 < rect.right + pad && sx + w * 0.5 > rect.left - pad && sy - h < rect.bottom + pad && sy > rect.top - pad;
  };

  const refreshRects = (now: number): void => {
    if (now - rectAt < 500) return;
    rectAt = now;
    const dash = parent.querySelector<HTMLElement>(".race-dash");
    const tech = document.querySelector<HTMLElement>(".tech-badge:not(.hidden)");
    const cloverHud = document.querySelector<HTMLElement>(".clover-badge:not(.hidden)");
    dashRect = dash && !dash.classList.contains("hidden") ? dash.getBoundingClientRect() : null;
    techRect = tech ? tech.getBoundingClientRect() : null;
    cloverRect = cloverHud ? cloverHud.getBoundingClientRect() : null;
    const alerts = parent.querySelector<HTMLElement>(".hud-alert-stack");
    const alertBox = alerts ? alerts.getBoundingClientRect() : null;
    alertRect = alertBox && alertBox.height > 0 ? alertBox : null;
  };

  const showNote = (node: OverheadNode, shown: boolean): void => {
    if (node.noteShown === shown) return;
    node.noteShown = shown;
    node.note.classList.toggle("hidden", !shown);
  };

  return {
    root,
    emit(kartId, deltaPercent, kind, note, player = false) {
      if (player) playerId = kartId;
      if (note && (note.includes("타이어 마모") || note.includes("최저속도"))) return;
      const raw = note ?? `${formatPercent(deltaPercent)}%${kind === "slow" ? "↓" : "↑"}`;
      const label = raw.startsWith("▲") || raw.startsWith("▼") ? raw : `${kind === "slow" ? "▼" : "▲"} ${raw}`;
      const now = performance.now();
      const prev = recent.get(kartId);
      if (prev && prev.text === label && now - prev.bornAt < SPEED_BADGE_REPEAT_COOLDOWN_SEC * 1000) return;
      if (kartId !== playerId) {
        const node = nodes.get(kartId);
        if (node?.culled) return;
        if (now - lastScreenEmit < SPEED_BADGE_SCREEN_COOLDOWN_SEC * 1000) return;
        if (!badges.has(kartId) && badges.size >= SPEED_BADGE_SCREEN_MAX) return;
        lastScreenEmit = now;
      } else if (!badges.has(kartId) && badges.size >= SPEED_BADGE_SCREEN_MAX) {
        let oldestId = "";
        let oldestAt = Infinity;
        for (const [id, badge] of badges) {
          if (badge.bornAt < oldestAt) {
            oldestAt = badge.bornAt;
            oldestId = id;
          }
        }
        if (oldestId) badges.delete(oldestId);
      }
      const badge: Badge = { text: label, kind, bornAt: now };
      if (SPEED_BADGE_MAX_STACK > 0) badges.set(kartId, badge);
      recent.set(kartId, badge);
    },
    sync(karts, camera, width, height, visible) {
      if (rootVisible !== visible) {
        rootVisible = visible;
        root.classList.toggle("hidden", !visible);
      }
      const now = performance.now();
      for (const [id, badge] of badges) {
        if (now - badge.bornAt >= SPEED_BADGE_DURATION_SEC * 1000) badges.delete(id);
      }
      if (!visible) return;
      refreshRects(now);
      camera.getWorldPosition(camPos);
      seen.clear();
      for (const kart of karts) {
        seen.add(kart.id);
        if (kart.player) playerId = kart.id;
        const node = nodeFor(kart.id);
        const dx = kart.x - camPos.x;
        const dy = kart.y - camPos.y;
        const dz = kart.z - camPos.z;
        const far = !kart.player && dx * dx + dy * dy + dz * dz > CULL_DIST_SQ;
        projected.set(kart.x, kart.y + kart.headHeight + (kart.player ? 1.05 : 0.65), kart.z);
        projected.project(camera);
        const behind = projected.z < -1 || projected.z > 1;
        const sx = Math.round((projected.x * 0.5 + 0.5) * width);
        const sy = Math.round((-projected.y * 0.5 + 0.5) * height);
        const off = sx < -20 || sy < -20 || sx > width + 20 || sy > height + 20;
        const scale = kart.player ? 1 : 0.82;
        const boxW = 96 * scale;
        const boxH = 52 * scale;
        const culled = behind || off || far || overlaps(sx, sy, boxW, boxH, techRect, 8) || overlaps(sx, sy, boxW, boxH, cloverRect, 8) || overlaps(sx, sy, boxW, boxH, alertRect, 6);
        setCulled(node, culled);
        if (culled) continue;
        if (node.lastSx !== sx || node.lastSy !== sy || node.lastScale !== scale) {
          node.lastSx = sx;
          node.lastSy = sy;
          node.lastScale = scale;
          node.wrap.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%) scale(${scale})`;
        }
        const tagKind = kart.tagKind ?? "default";
        if (node.lastTagKind !== tagKind) {
          node.lastTagKind = tagKind;
          node.tag.classList.toggle("is-friend", tagKind === "friend");
          node.tag.classList.toggle("is-ai", tagKind === "ai");
          if (tagKind !== "default") {
            node.tag.style.borderColor = "";
            node.tag.style.color = "";
            node.lastTagColor = "";
          }
        }
        if (node.lastTag !== kart.tag) {
          node.lastTag = kart.tag;
          node.tag.textContent = kart.tag;
        }
        if (tagKind === "default" && node.lastTagColor !== kart.tagColor) {
          node.lastTagColor = kart.tagColor;
          node.tag.style.borderColor = kart.tagColor;
          node.tag.style.color = kart.tagColor;
        }
        const showClover = kart.showClover !== false;
        if (node.lastShowClover !== showClover) {
          node.lastShowClover = showClover;
          node.clover.classList.toggle("hidden", !showClover);
        }
        if (showClover) {
          const goal = Math.max(1, kart.cloverGoal || 7);
          if (node.lastClover !== kart.clovers || node.lastGoal !== goal) {
            node.lastClover = kart.clovers;
            node.lastGoal = goal;
            let dots = "";
            for (let i = 0; i < goal; i += 1) dots += i < kart.clovers ? "●" : "○";
            node.clover.textContent = dots;
            node.clover.classList.toggle("is-full", kart.clovers >= goal);
          }
          const prev = lastClovers.get(kart.id) ?? kart.clovers;
          if (kart.clovers > prev) {
            node.clover.classList.remove("is-pop");
            requestAnimationFrame(() => node.clover.classList.add("is-pop"));
          }
          lastClovers.set(kart.id, kart.clovers);
        }
        const popup = badges.get(kart.id);
        if (!popup) {
          showNote(node, false);
          continue;
        }
        if (node.lastNoteKind !== popup.kind) {
          node.lastNoteKind = popup.kind;
          node.note.classList.toggle("is-slow", popup.kind === "slow");
          node.note.classList.toggle("is-fast", popup.kind !== "slow");
          node.note.style.color = popup.kind === "slow" ? SPEED_BADGE_SLOW_COLOR : SPEED_BADGE_FAST_COLOR;
        }
        if (node.lastNote !== popup.text) {
          node.lastNote = popup.text;
          node.note.textContent = popup.text;
        }
        const age = (now - popup.bornAt) / 1000;
        const fade = age > SPEED_BADGE_DURATION_SEC - 0.2 ? Math.max(0, (SPEED_BADGE_DURATION_SEC - age) / 0.2) : 1;
        const opacity = Math.round(fade * 10);
        if (node.lastOpacity !== opacity) {
          node.lastOpacity = opacity;
          node.note.style.opacity = String(opacity / 10);
        }
        showNote(node, !(kart.player && overlaps(sx, sy - boxH, 120, 24, dashRect, 6)));
      }
      for (const [id, node] of nodes) {
        if (!seen.has(id)) setCulled(node, true);
      }
    },
    clear() {
      badges.clear();
      recent.clear();
      lastClovers.clear();
      lastScreenEmit = -Infinity;
      rectAt = -Infinity;
      playerId = "";
      for (const node of nodes.values()) node.wrap.remove();
      nodes.clear();
    },
  };
}

function formatPercent(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
