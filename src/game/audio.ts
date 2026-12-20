/** 추후 엔진음·드리프트·충돌 사운드를 연결할 빈 훅. */
export interface RaceAudio {
  unlock(): void;
  startRace(): void;
  engine(speed: number, drifting: boolean, boosting: boolean): void;
  drift(): void;
  boost(): void;
  hit(): void;
  ui(): void;
  finish(): void;
  dispose(): void;
}

export function createAudio(): RaceAudio {
  return {
    unlock() {},
    startRace() {},
    engine() {},
    drift() {},
    boost() {},
    hit() {},
    ui() {},
    finish() {},
    dispose() {},
  };
}
