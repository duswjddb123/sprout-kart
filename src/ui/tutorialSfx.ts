export type TutorialSfxKind =
  | "step_clear"
  | "banner"
  | "dialog"
  | "drone_lock"
  | "drone_fire"
  | "finish";

let handler: ((kind: TutorialSfxKind) => void) | null = null;

/** Phase 3 BGM·SFX 연결용. 지금은 훅만 두고 호출 지점을 고정한다. */
export function setTutorialSfxHandler(next: ((kind: TutorialSfxKind) => void) | null): void {
  handler = next;
}

export function playTutorialSfx(kind: TutorialSfxKind): void {
  handler?.(kind);
}
