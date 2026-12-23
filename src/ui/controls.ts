import { REAR_CAM_HOLD_KEY } from "../config/constants";
import type { DriveInput } from "../game/physics";
import { el } from "./dom";

interface HoldState {
  left: boolean;
  right: boolean;
  brake: boolean;
  drift: boolean;
}

export interface ControlsController {
  root: HTMLElement;
  getInput: () => DriveInput;
  accelHeld: () => boolean;
  rearCamHeld: () => boolean;
  setVisible: (on: boolean) => void;
  setEnabled: (on: boolean) => void;
  setCountdown: (on: boolean, holdSec: number) => void;
  reset: () => void;
  dispose: () => void;
}

export function createControls(parent: HTMLElement): ControlsController {
  const root = el("div", "controls");
  const steer = el("div", "steer-pad");
  const left = el("button", "ctrl-btn", "◀");
  const right = el("button", "ctrl-btn", "▶");
  const drift = el("button", "ctrl-btn drift-btn", "DRIFT");
  const brake = el("button", "ctrl-btn brake-btn", "BRAKE");
  left.type = "button";
  right.type = "button";
  drift.type = "button";
  brake.type = "button";
  left.dataset.testid = "btn-left";
  right.dataset.testid = "btn-right";
  drift.dataset.testid = "btn-drift";
  brake.dataset.testid = "btn-brake";
  left.setAttribute("aria-label", "좌회전");
  right.setAttribute("aria-label", "우회전");
  drift.setAttribute("aria-label", "드리프트");
  brake.setAttribute("aria-label", "브레이크");
  left.append(el("small", undefined, "A"));
  right.append(el("small", undefined, "D"));
  drift.append(el("small", undefined, "Shift"));
  brake.append(el("small", undefined, "S"));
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
  brakeStack.append(drift, brake, accel);
  steer.append(left, right);
  root.append(steer, brakeStack, gauge, rear);
  parent.append(root);

  const key: HoldState = { left: false, right: false, brake: false, drift: false };
  const ptr: HoldState = { left: false, right: false, brake: false, drift: false };
  let accelKey = false;
  let accelPtr = false;
  let rearKey = false;
  const rearPointers = new Set<number>();
  const bindHold = (button: HTMLButtonElement, setDown: (down: boolean) => void): void => {
    const held = new Set<number>();
    const down = (event: PointerEvent): void => {
      event.preventDefault();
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
    const onTouchEnd = (): void => {
      held.clear();
      setDown(false);
      button.classList.remove("is-down");
    };
    button.addEventListener("pointerdown", down);
    button.addEventListener("pointerup", up);
    button.addEventListener("pointercancel", up);
    button.addEventListener("lostpointercapture", up);
    button.addEventListener("touchend", onTouchEnd);
    button.addEventListener("touchcancel", onTouchEnd);
  };

  bindHold(left, (down) => {
    ptr.left = down;
  });
  bindHold(right, (down) => {
    ptr.right = down;
  });
  bindHold(drift, (down) => {
    ptr.drift = down;
  });
  bindHold(brake, (down) => {
    ptr.brake = down;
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
  rear.addEventListener("pointerleave", releaseRear);

  const onKey = (event: KeyboardEvent, down: boolean): void => {
    if (event.repeat) return;
    let handled = false;
    if (event.code === "ArrowLeft" || event.code === "KeyA") {
      key.left = down;
      handled = true;
      left.classList.toggle("is-down", down || ptr.left);
    } else if (event.code === "ArrowRight" || event.code === "KeyD") {
      key.right = down;
      handled = true;
      right.classList.toggle("is-down", down || ptr.right);
    } else if (event.code === "ShiftLeft" || event.code === "ShiftRight" || event.code === "Space") {
      key.drift = down;
      handled = true;
      drift.classList.toggle("is-down", down || ptr.drift);
    } else if (event.code === "ArrowDown" || event.code === "KeyS") {
      key.brake = down;
      handled = true;
      brake.classList.toggle("is-down", down || ptr.brake);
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
    ptr.brake = false;
    ptr.drift = false;
    accelPtr = false;
    rearPointers.clear();
    left.classList.toggle("is-down", key.left);
    right.classList.toggle("is-down", key.right);
    drift.classList.toggle("is-down", key.drift);
    brake.classList.toggle("is-down", key.brake);
    accel.classList.toggle("is-down", accelKey);
    rear.classList.toggle("is-down", rearKey);
  };
  const onBlur = (): void => {
    key.left = false;
    key.right = false;
    key.brake = false;
    key.drift = false;
    accelKey = false;
    rearKey = false;
    releasePointers();
    rear.classList.remove("is-down");
    left.classList.remove("is-down");
    right.classList.remove("is-down");
    drift.classList.remove("is-down");
    brake.classList.remove("is-down");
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
  window.addEventListener("touchend", onGlobalTouchEnd);
  window.addEventListener("touchcancel", releasePointers);

  return {
    root,
    getInput: () => ({
      left: key.left || ptr.left,
      right: key.right || ptr.right,
      brake: key.brake || ptr.brake,
      drift: key.drift || ptr.drift,
    }),
    accelHeld: () => accelKey || accelPtr,
    rearCamHeld: () => rearKey || rearPointers.size > 0,
    setCountdown(on, holdSec) {
      drift.classList.toggle("hidden", on);
      brake.classList.toggle("hidden", on);
      rear.classList.toggle("hidden", on);
      accel.classList.toggle("hidden", !on);
      gauge.classList.toggle("hidden", !on);
      const ratio = Math.max(0, Math.min(1, holdSec / 2));
      gaugeFill.style.width = `${Math.round(ratio * 100)}%`;
      gauge.dataset.zone = holdSec >= 1.5 ? "danger" : holdSec > 1 ? "boost" : "normal";
    },
    setVisible(on) {
      root.classList.toggle("hidden", !on);
    },
    setEnabled(on) {
      root.classList.toggle("is-disabled", !on);
    },
    reset() {
      onBlur();
    },
    dispose() {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("touchend", onGlobalTouchEnd);
      window.removeEventListener("touchcancel", releasePointers);
      root.remove();
    },
  };
}
