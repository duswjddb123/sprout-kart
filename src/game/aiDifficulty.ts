import {
  AI_DIFFICULTY_DEFAULT,
  AI_DIFFICULTY_PRESETS,
  AI_DIFFICULTY_STORAGE_KEY,
  parseAiDifficulty,
  type AiDifficultyId,
  type AiDifficultyPreset,
} from "../config/constants";

let current: AiDifficultyId = readStoredAiDifficulty();

export function readStoredAiDifficulty(): AiDifficultyId {
  try {
    return parseAiDifficulty(localStorage.getItem(AI_DIFFICULTY_STORAGE_KEY));
  } catch {
    return AI_DIFFICULTY_DEFAULT;
  }
}

export function getAiDifficulty(): AiDifficultyId {
  return current;
}

export function aiDifficultyPreset(): AiDifficultyPreset {
  return AI_DIFFICULTY_PRESETS[current];
}

export function setAiDifficulty(id: unknown, persist = false): AiDifficultyId {
  current = parseAiDifficulty(id);
  if (persist) {
    try {
      localStorage.setItem(AI_DIFFICULTY_STORAGE_KEY, current);
    } catch {
      /* 저장소가 막혀도 이번 판 난이도는 유지한다. */
    }
  }
  return current;
}
