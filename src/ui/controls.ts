import { REAR_CAM_HOLD_KEY, SHIELD_MAX_CHARGES, SWIPE_STEER_BOOL_MIN, SWIPE_STEER_DEADZONE_PX, SWIPE_STEER_MAX_PX } from "../config/constants";
import type { DriveInput } from "../game/physics";
import { el } from "./dom";

interface HoldState {
  left: boolean;
  right: boolean;
  shield: boolean;
  drift: boolean;
}

export interface ControlsController {
  root: HTMLElement;
  mountSkillPad: (pad: HTMLElement) => void;
  flushSwipe: () => void;
  getInput: () => DriveInput;
  accelHeld: () => boolean;
  rearCamHeld: () => boolean;
  setVisible: (on: boolean) => void;
  setEnabled: (on: boolean) => void;
  setCountdown: (on: boolean, holdSec: number) => void;
  setShield: (charges: number, active: boolean) => void;
  reset: () => void;
  dispose: () => void;
}

function analogFromDx(dx: number): number {
  const mag = Math.abs(dx);
  if (mag <= SWIPE_STEER_DEADZONE_PX) return 0;
  const span = Math.max(1, SWIPE_STEER_MAX_PX - SWIPE_STEER_DEADZONE_PX);
  const unit = Math.min(1, (mag - SWIPE_STEER_DEADZONE_PX) / span);
  return dx < 0 ? unit : -unit;
}

export function createControls(parent: HTMLElement): ControlsController {
  const root = el("div", "controls");
  const steer = el("div", "steer-pad");
  steer.dataset.testid = "btn-steer";
  steer.setAttribute("role", "slider");
  steer.setAttribute("aria-label", "좌우 스와이프 조향");
  steer.setAttribute("aria-valuemin", "-1");
  steer.setAttribute("aria-valuemax", "1");
  steer.setAttribute("aria-valuenow", "0");
  const rail = el("div", "steer-rail");
  const knob = el("div", "steer-knob");
  const hint = el("small", "steer-hint", "스와이프");
  rail.append(knob);
  steer.append(rail, hint);
  const drift = el("button", "ctrl-btn drift-btn", "DRIFT");
  const shield = el("button", "ctrl-btn brake-btn shield-btn", "방어막");
  const shieldCount = el("em", "shield-count", `${SHIELD_MAX_CHARGES}/${SHIELD_MAX_CHARGES}`);
  drift.type = "button";
  shield.type = "button";
  drift.dataset.testid = "btn-drift";
  shield.dataset.testid = "btn-brake";
  drift.setAttribute("aria-label", "드리프트");
  shield.setAttribute("aria-label", "방어막");
  drift.append(el("small", undefined, "Shift"));
  shield.append(shieldCount, el("small", undefined, "S"));
  const accel = el("button", "ctrl-btn accel-btn", "ACCEL");
  accel.type = "button";
  accel.dataset.testid = "btn-accel";
  accel.setAttribute("aria-label", "가속 페달");
  accel.append(el("small", undefined, "W"));
  const gauge = el("div", "pedal-gauge");
  gauge.dataset.testid = "pedal-gauge";
  const gaugeFill = el("i");
  gauge.append(gaugeFill);
  const rear = el("button", "rear-btn", "R");
  rear.type = "button";
  rear.dataset.testid = "btn-rear";
  rear.setAttribute("aria-label", "후방 카메라");
  const brakeStack = el("div", "brake-stack");
  brakeStack.append(drift, shield, accel);
  const actionCluster = el("div", "action-cluster");
  actionCluster.dataset.testid = "action-cluster";
  actionCluster.append(gauge, brakeStack);
  root.append(steer, actionCluster, rear);
  parent.append(root);

  const key: HoldState = { left: false, right: false, shield: false, drift: false };
  const ptr: HoldState = { left: false, right: false, shield: false, drift: false };
  let accelKey = false;
  let accelPtr = false;
  let rearKey = false;
  let swipePointerId: number | null = null;
  let swipeStartX = 0;
  let swipeTravel = 0;
  let pendingSwipeX: number | null = null;
  let swipeSteer = 0;
  let shieldCharges = SHIELD_MAX_CHARGES;
  let shieldLive = false;
  const rearPointers = new Set<number>();

  const paintSwipe = (value: number): void => {
    swipeSteer = value;
    knob.style.transform = `translate3d(${(-value * swipeTravel).toFixed(1)}px, 0, 0)`;
    steer.classList.toggle("is-down", swipePointerId !== null);
    steer.classList.toggle("is-left", value > SWIPE_STEER_BOOL_MIN);
    steer.classList.toggle("is-right", value < -SWIPE_STEER_BOOL_MIN);
    steer.setAttribute("aria-valuenow", value.toFixed(2));
  };

  const onSwipeMove = (event: PointerEvent): void => {
    if (event.pointerId === swipePointerId) pendingSwipeX = event.clientX;
  };

  const releaseSwipe = (pointerId?: number): void => {
    if (swipePointerId === null || (pointerId !== undefined && swipePointerId !== pointerId)) return;
    window.removeEventListener("pointermove", onSwipeMove);
    pendingSwipeX = null;
    swipePointerId = null;
    swipeStartX = 0;
    paintSwipe(0);
  };

  const shieldReady = (): boolean => shieldCharges > 0 && !shield.disabled;

  const paintShield = (): void => {
    shieldCount.textContent = `${Math.max(0, shieldCharges)}/${SHIELD_MAX_CHARGES}`;
    const empty = shieldCharges <= 0;
    shield.disabled = empty;
    shield.classList.toggle("is-empty", empty);
    shield.classList.toggle("is-active", shieldLive);
    shield.setAttribute("aria-disabled", empty ? "true" : "false");
  };

  const onSwipeDown = (event: PointerEvent): void => {
    event.preventDefault();
    if (swipePointerId !== null) return;
    swipePointerId = event.pointerId;
    swipeStartX = event.clientX;
    swipeTravel = Math.max(18, Math.min(rail.clientWidth * 0.38, SWIPE_STEER_MAX_PX));
    // touch-action: none인 패드에서 시작한 드래그만 추적한다. 캡처 실패 시에도 창에서 수신한다.
    window.addEventListener("pointermove", onSwipeMove, { passive: true });
    try {
      steer.setPointerCapture(event.pointerId);
    } catch {
      /* 캡처가 거절돼도 해당 pointerId 이동은 계속 추적한다. */
    }
    paintSwipe(0);
  };
  const onSwipeUp = (event: PointerEvent): void => {
    if (event.type === "lostpointercapture" && swipePointerId !== event.pointerId) return;
    releaseSwipe(event.pointerId);
  };
  steer.addEventListener("touchstart", (event) => {
    event.preventDefault();
  }, { passive: false });
  steer.addEventListener("pointerdown", onSwipeDown);
  steer.addEventListener("pointerup", onSwipeUp);
  steer.addEventListener("pointercancel", onSwipeUp);
  steer.addEventListener("lostpointercapture", onSwipeUp);
  window.addEventListener("pointerup", onSwipeUp);
  window.addEventListener("pointercancel", onSwipeUp);

  const bindHold = (button: HTMLButtonElement, setDown: (down: boolean) => void): void => {
    const held = new Set<number>();
    const down = (event: PointerEvent): void => {
      event.preventDefault();
      if (button.disabled) return;
      try {
        button.setPointerCapture(event.pointerId);
      } catch {
        /* 합성 포인터나 이미 해제된 포인터는 캡처 없이 누름 상태만 유지한다. */
      }
      held.add(event.pointerId);
      setDown(true);
      button.classList.add("is-down");
    };
    const up = (event?: Event): void => {
      if (event && "pointerId" in event) {
        const pointerId = (event as PointerEvent).pointerId;
        if (event.type === "lostpointercapture" && !held.has(pointerId)) return;
        held.delete(pointerId);
      } else held.clear();
      if (held.size > 0) return;
      setDown(false);
      button.classList.remove("is-down");
    };
    button.addEventListener("pointerdown", down);
    button.addEventListener("pointerup", up);
    button.addEventListener("pointercancel", up);
    button.addEventListener("lostpointercapture", up);
  };

  bindHold(drift, (down) => {
    ptr.drift = down;
  });
  bindHold(shield, (down) => {
    ptr.shield = down && shieldReady();
  });
  bindHold(accel, (down) => {
    accelPtr = down;
  });
  rear.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    try {
      rear.setPointerCapture(event.pointerId);
    } catch {
      /* 캡처가 거절돼도 후방 보기 누름은 유지한다. */
    }
    rearPointers.add(event.pointerId);
    rear.classList.add("is-down");
  });
  const releaseRear = (event: PointerEvent): void => {
    rearPointers.delete(event.pointerId);
    if (rearPointers.size === 0 && !rearKey) rear.classList.remove("is-down");
  };
  rear.addEventListener("pointerup", releaseRear);
  rear.addEventListener("pointercancel", releaseRear);
  rear.addEventListener("lostpointercapture", releaseRear);

  const onKey = (event: KeyboardEvent, down: boolean): void => {
    if (event.repeat) return;
    let handled = false;
    if (event.code === "ArrowLeft" || event.code === "KeyA") {
      key.left = down;
      handled = true;
    } else if (event.code === "ArrowRight" || event.code === "KeyD") {
      key.right = down;
      handled = true;
    } else if (event.code === "ShiftLeft" || event.code === "ShiftRight" || event.code === "Space") {
      key.drift = down;
      handled = true;
      drift.classList.toggle("is-down", down || ptr.drift);
    } else if (event.code === "KeyS") {
      key.shield = down && (down ? shieldReady() || shieldLive : false);
      if (!down) key.shield = false;
      handled = true;
      shield.classList.toggle("is-down", (down && shieldReady()) || ptr.shield);
    } else if (event.code === "KeyC" || event.code === `Key${REAR_CAM_HOLD_KEY.toUpperCase()}` || event.code === "KeyR") {
      rearKey = down;
      handled = true;
      rear.classList.toggle("is-down", down || rearPointers.size > 0);
    } else if (event.code === "KeyW" || event.code === "ArrowUp") {
      accelKey = down;
      handled = true;
      accel.classList.toggle("is-down", down || accelPtr);
    }
    if (handled) event.preventDefault();
  };
  const onDown = (event: KeyboardEvent): void => onKey(event, true);
  const onUp = (event: KeyboardEvent): void => onKey(event, false);
  const releasePointers = (): void => {
    ptr.left = false;
    ptr.right = false;
    ptr.shield = false;
    ptr.drift = false;
    accelPtr = false;
    rearPointers.clear();
    releaseSwipe();
    drift.classList.toggle("is-down", key.drift);
    shield.classList.toggle("is-down", key.shield);
    accel.classList.toggle("is-down", accelKey);
    rear.classList.toggle("is-down", rearKey);
  };
  const onBlur = (): void => {
    key.left = false;
    key.right = false;
    key.shield = false;
    key.drift = false;
    accelKey = false;
    rearKey = false;
    releasePointers();
    rear.classList.remove("is-down");
    drift.classList.remove("is-down");
    shield.classList.remove("is-down");
    accel.classList.remove("is-down");
  };
  window.addEventListener("keydown", onDown);
  window.addEventListener("keyup", onUp);
  window.addEventListener("blur", onBlur);
  const onHide = (): void => {
    if (document.visibilityState !== "visible") onBlur();
  };
  document.addEventListener("visibilitychange", onHide);
  const onGlobalTouchEnd = (event: TouchEvent): void => {
    if (event.touches.length === 0) releasePointers();
  };
  const onGlobalTouchCancel = (event: TouchEvent): void => {
    if (swipePointerId !== null) {
      let swipeAlive = false;
      for (let i = 0; i < event.touches.length; i += 1) {
        if (event.touches[i]?.identifier === swipePointerId) swipeAlive = true;
      }
      if (!swipeAlive) releaseSwipe();
    }
    if (event.touches.length === 0) releasePointers();
  };
  window.addEventListener("touchend", onGlobalTouchEnd);
  window.addEventListener("touchcancel", onGlobalTouchCancel);

  const currentSteer = (): number => {
    const keyAxis = (key.left ? 1 : 0) - (key.right ? 1 : 0);
    if (keyAxis !== 0) return keyAxis;
    return swipeSteer;
  };

  let lastCountdownOn: boolean | null = null;
  let lastGaugePct = -1;
  let lastZone = "";
  let lastVisible: boolean | null = null;
  let lastEnabled: boolean | null = null;

  paintShield();

  return {
    root,
    flushSwipe() {
      if (pendingSwipeX === null) return;
      const value = analogFromDx(pendingSwipeX - swipeStartX);
      pendingSwipeX = null;
      if (value !== swipeSteer) paintSwipe(value);
    },
    getInput: () => {
      const steerValue = currentSteer();
      const shieldHeld = (key.shield || ptr.shield) && shieldCharges > 0;
      return {
        left: steerValue > SWIPE_STEER_BOOL_MIN,
        right: steerValue < -SWIPE_STEER_BOOL_MIN,
        brake: false,
        shield: shieldHeld,
        drift: key.drift || ptr.drift,
        steer: steerValue,
      };
    },
    mountSkillPad(pad) {
      actionCluster.prepend(pad);
    },
    accelHeld: () => accelKey || accelPtr,
    rearCamHeld: () => rearKey || rearPointers.size > 0,
    setCountdown(on, holdSec) {
      if (on !== lastCountdownOn) {
        lastCountdownOn = on;
        drift.classList.toggle("hidden", on);
        shield.classList.toggle("hidden", on);
        rear.classList.toggle("hidden", on);
        accel.classList.toggle("hidden", !on);
        gauge.classList.toggle("hidden", !on);
      }
      if (!on) return;
      const pct = Math.round(Math.max(0, Math.min(1, holdSec / 2)) * 100);
      if (pct !== lastGaugePct) {
        lastGaugePct = pct;
        gaugeFill.style.width = `${pct}%`;
      }
      const zone = holdSec >= 1.5 ? "danger" : holdSec > 1 ? "boost" : "normal";
      if (zone !== lastZone) {
        lastZone = zone;
        gauge.dataset.zone = zone;
      }
    },
    setVisible(on) {
      if (on === lastVisible) return;
      lastVisible = on;
      root.classList.toggle("hidden", !on);
    },
    setEnabled(on) {
      if (on === lastEnabled) return;
      lastEnabled = on;
      root.classList.toggle("is-disabled", !on);
    },
    setShield(charges, active) {
      const next = Math.max(0, Math.min(SHIELD_MAX_CHARGES, Math.round(charges)));
      if (next <= 0) {
        key.shield = false;
        ptr.shield = false;
      }
      if (shieldCharges === next && shieldLive === active) return;
      shieldCharges = next;
      shieldLive = active;
      paintShield();
    },
    reset() {
      onBlur();
    },
    dispose() {
      releaseSwipe();
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("touchend", onGlobalTouchEnd);
      window.removeEventListener("touchcancel", onGlobalTouchCancel);
      window.removeEventListener("pointerup", onSwipeUp);
      window.removeEventListener("pointercancel", onSwipeUp);
      root.remove();
    },
  };
}
