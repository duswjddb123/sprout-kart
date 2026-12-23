export interface ShakeOffset {
  x: number;
  y: number;
  z: number;
}

interface ShakeVoice {
  intensity: number;
  duration: number;
  age: number;
  seed: number;
}

const MAX_VOICES = 4;

/** 카메라 추적 좌표를 영구 왜곡하지 않는 가산 오프셋 지진 셰이크. */
export class CameraShake {
  private readonly voices: ShakeVoice[] = [];
  private readonly offset: ShakeOffset = { x: 0, y: 0, z: 0 };

  trigger(
    intensity: number,
    duration: number,
    sourcePos?: { x: number; z: number },
    listenerPos?: { x: number; z: number },
  ): void {
    const distanceM = sourcePos && listenerPos
      ? Math.hypot(listenerPos.x - sourcePos.x, listenerPos.z - sourcePos.z)
      : 0;
    const falloff = 1 / (1 + Math.max(0, distanceM) / 18);
    const amp = Math.max(0, intensity) * falloff;
    if (amp < 0.012 || duration <= 0) return;
    if (this.voices.length >= MAX_VOICES) this.voices.shift();
    this.voices.push({
      intensity: amp,
      duration,
      age: 0,
      seed: (this.voices.length + 1) * 1.73 + amp * 9.1,
    });
  }

  update(dt: number): ShakeOffset {
    this.offset.x = 0;
    this.offset.y = 0;
    this.offset.z = 0;
    for (let i = this.voices.length - 1; i >= 0; i -= 1) {
      const voice = this.voices[i];
      voice.age += dt;
      if (voice.age >= voice.duration) {
        this.voices.splice(i, 1);
        continue;
      }
      const u = voice.age / voice.duration;
      const damp = (1 - u) * (1 - u);
      const t = voice.age;
      const amp = voice.intensity * damp;
      this.offset.x += Math.sin(t * 47 + voice.seed) * amp + Math.sin(t * 79 + voice.seed * 1.7) * amp * 0.42;
      this.offset.y += Math.cos(t * 53 + voice.seed * 0.8) * amp * 0.72 + Math.sin(t * 91 + voice.seed) * amp * 0.28;
      this.offset.z += Math.sin(t * 41 + voice.seed * 1.3) * amp * 0.55;
    }
    return this.offset;
  }

  reset(): void {
    this.voices.length = 0;
    this.offset.x = 0;
    this.offset.y = 0;
    this.offset.z = 0;
  }
}
