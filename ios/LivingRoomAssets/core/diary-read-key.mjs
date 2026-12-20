/**
 * Daily-card read markers (Aimeu P5).
 *
 * Read-key shape (v2): aimeu.daily.v2.<account>.<character>.<day>.rev.<revision>
 *   - account:   account_id from the native session (URL ?account=...); 'local' when absent.
 *   - character: 'meu' | 'xiaojing' (character_id, never display name)
 *   - day:       local YYYY-MM-DD
 *   - revision:  diary/card update sequence for that day (bumped when the entry is updated);
 *                a bumped revision becomes unread again without touching another account,
 *                character or date.
 * Legacy v1 keys (aimeu.daily.v1.<character>.<day>) stay readable for old builds, but only
 * when the account is unknown ('local') so one account's marker can never leak to another.
 */

export const DAILY_READ_KEY_VERSION = 'v2';

export function normalizeAccountId(raw) {
  const s = (raw ?? '').toString().trim();
  return s || 'local';
}

export function normalizeCharacterId(raw) {
  return raw === 'xiaojing' ? 'xiaojing' : 'meu';
}

export function normalizeDay(raw) {
  const s = (raw ?? '').toString().trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? s : '';
}

export function dailyReadRevision(card, catalogRevision = 1) {
  const rev = card?.revision ?? card?.updated ?? card?.updatedSeq ?? card?.seq ?? catalogRevision ?? 1;
  const n = Number(rev);
  if (Number.isFinite(n) && n > 0) return String(Math.trunc(n));
  const s = String(rev ?? '').trim();
  return s || '1';
}

export function legacyDailyReadKey(characterId, day) {
  return `aimeu.daily.v1.${normalizeCharacterId(characterId)}.${normalizeDay(day)}`;
}

export function makeDailyReadKey({ accountId, characterId, day, revision = 1 } = {}) {
  const d = normalizeDay(day);
  if (!d) return '';
  const acc = normalizeAccountId(accountId);
  const cid = normalizeCharacterId(characterId);
  const rev = dailyReadRevision({ revision }, 1);
  return `aimeu.daily.${DAILY_READ_KEY_VERSION}.${encodeURIComponent(acc)}.${cid}.${d}.rev.${rev}`;
}

/** True when this account+character+day+revision has already been read. Never throws. */
export function isDailyCardRead(storage, { accountId, characterId, day, revision = 1 } = {}) {
  const d = normalizeDay(day);
  if (!d) return false;
  const key = makeDailyReadKey({ accountId, characterId, day: d, revision });
  try {
    if (storage.getItem(key) === '1') return true;
    if (normalizeAccountId(accountId) === 'local') {
      // Old build had no account scope; keep the v1 marker readable without rewriting it.
      if (storage.getItem(legacyDailyReadKey(characterId, d)) === '1') return true;
    }
  } catch {
    // Unavailable storage: treat as unread so the UI can still show the card.
  }
  return false;
}

/** Writes the v2 marker. Returns false when storage is unavailable (never blocks the UI). */
export function markDailyCardRead(storage, { accountId, characterId, day, revision = 1 } = {}) {
  const key = makeDailyReadKey({ accountId, characterId, day, revision });
  if (!key) return false;
  try {
    storage.setItem(key, '1');
    return true;
  } catch {
    return false;
  }
}
