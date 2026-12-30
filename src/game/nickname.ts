export const NICKNAME_STORAGE_KEY = "lucky_sprout_nickname";
export const NICKNAME_MAX_LEN = 8;

function isNicknameChar(ch: string): boolean {
  const code = ch.codePointAt(0) ?? 0;
  if (code === 0x20) return true;
  if (code >= 0x30 && code <= 0x39) return true;
  if (code >= 0x41 && code <= 0x5a) return true;
  if (code >= 0x61 && code <= 0x7a) return true;
  if (code >= 0xac00 && code <= 0xd7a3) return true;
  if (code >= 0x1100 && code <= 0x11ff) return true;
  if (code >= 0x3130 && code <= 0x318f) return true;
  if (code >= 0xa960 && code <= 0xa97f) return true;
  if (code >= 0xd7b0 && code <= 0xd7ff) return true;
  return false;
}

export function sanitizeNickname(raw: string): string {
  const trimmed = String(raw ?? "").trim();
  let out = "";
  let count = 0;
  for (const ch of trimmed) {
    if (!isNicknameChar(ch)) continue;
    out += ch;
    count += 1;
    if (count >= NICKNAME_MAX_LEN) break;
  }
  return out.trim();
}

export function defaultNickname(slotIndex: number): string {
  const slot = Number.isInteger(slotIndex) ? Math.max(0, Math.min(5, slotIndex)) : 0;
  return `플레이어 ${slot + 1}`;
}

export function resolveNickname(raw: string | undefined, slotIndex: number): string {
  const nick = sanitizeNickname(raw ?? "");
  return nick || defaultNickname(slotIndex);
}

export function readStoredNickname(): string {
  try {
    return sanitizeNickname(localStorage.getItem(NICKNAME_STORAGE_KEY) ?? "");
  } catch {
    return "";
  }
}

export function storeNickname(raw: string): string {
  const nick = sanitizeNickname(raw);
  try {
    if (nick) localStorage.setItem(NICKNAME_STORAGE_KEY, nick);
    else localStorage.removeItem(NICKNAME_STORAGE_KEY);
  } catch {
    /* 시크릿 모드 등 localStorage 불가 */
  }
  return nick;
}
