/**
 * Role-diary day adapter (Aimeu P5) — normalizes the expected server response for one diary day
 * into the local book model used by diary-rules.mjs, and derives the v2 read-key revision.
 *
 * The real endpoint/fields are still a recorded server gap (no production server is touched here).
 * This adapter is deliberately tolerant of the shapes a future endpoint may return:
 *   { day, revision | update_seq | updatedSeq | seq, pages: [{ id | page_id, slot, text, at | created_at, source }] }
 * and reports every page that violates the confirmed rules (missing/unknown slot, duplicate slot,
 * 80-200 characters, >1 page per slot / 3 per day) instead of silently dropping content.
 */
import { dailyReadRevision, makeDailyReadKey, normalizeAccountId, normalizeCharacterId, normalizeDay } from './diary-read-key.mjs';
import {
  DIARY_RULES, DIARY_SLOTS, makeDiaryBook, makeDiaryBookKey,
  slotOfLocalTime, textLength, validateDiaryPageText,
} from './diary-rules.mjs';

/** Slot of a server page: explicit valid slot wins, else derived from its local timestamp. */
export function resolveSlot(page) {
  const s = page && typeof page.slot === 'string' ? page.slot.trim().toLowerCase() : '';
  if (DIARY_SLOTS.includes(s)) return s;
  const stamp = page && (page.at ?? page.created_at ?? page.createdAt);
  if (stamp) {
    const dt = new Date(stamp);
    if (!Number.isNaN(dt.getTime())) {
      const derived = slotOfLocalTime(dt);
      if (DIARY_SLOTS.includes(derived)) return derived;
    }
  }
  return '';
}

/** Revision of the day (used for the v2 read-key); falls back to `fallback` when absent/invalid. */
export function readRevisionOf(payload, fallback = 1) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const raw = p.revision ?? p.update_seq ?? p.updatedSeq ?? p.rev ?? p.seq;
  if (raw === null || raw === undefined || raw === '') return dailyReadRevision({}, fallback);
  const n = Number(raw);
  if (Number.isFinite(n) && n <= 0) return dailyReadRevision({}, fallback); // 0 / negative seq is not a revision
  return dailyReadRevision({ revision: raw }, fallback);
}

/** v2 read-key for this server day payload: account + character + day + revision. */
export function diaryReadKeyForDay(payload, ctx = {}) {
  const day = normalizeDay(ctx.day);
  if (!day) return '';
  return makeDailyReadKey({
    accountId: normalizeAccountId(ctx.accountId),
    characterId: normalizeCharacterId(ctx.characterId),
    day,
    revision: readRevisionOf(payload, ctx.revision ?? 1),
  });
}

/**
 * Normalize one server diary day.
 * ctx: { accountId, characterId, day }
 * Returns { ok, reason, book, revision, readKey, pages, issues } where:
 *  - ok: payload is an object (even an empty day); false when payload is null / not an object
 *  - book: makeDiaryBook() with only the valid pages (book.pages)
 *  - pages: every page found (valid or not), each with { id, slot, text, length, at, valid, issue, source }
 *  - issues: [{ id, issue }] for pages that violate the rules
 */
export function normalizeDiaryDay(payload, ctx = {}) {
  const day = normalizeDay(ctx.day);
  const base = {
    accountId: normalizeAccountId(ctx.accountId),
    characterId: normalizeCharacterId(ctx.characterId),
    day,
  };
  if (!payload || typeof payload !== 'object') {
    const book = day ? makeDiaryBook({ ...base, pages: [] }) : null;
    return { ok: false, reason: 'no_payload', book, revision: readRevisionOf(null, ctx.revision ?? 1), readKey: diaryReadKeyForDay(null, ctx), pages: [], issues: [] };
  }
  const revision = readRevisionOf(payload, ctx.revision ?? 1);
  if (!day) {
    return { ok: false, reason: 'bad_day', book: null, revision, readKey: '', pages: [], issues: [] };
  }
  const rawPages = Array.isArray(payload.pages) ? payload.pages : (Array.isArray(payload.turns) ? [] : []);
  const pages = [];
  const issues = [];
  const usedSlots = new Set();
  for (const p of rawPages) {
    const id = String((p && (p.id ?? p.page_id ?? p.pageId)) ?? `page-${pages.length + 1}`);
    const slot = resolveSlot(p);
    const text = p && typeof p.text === 'string' ? p.text.trim() : '';
    const length = textLength(text);
    const check = validateDiaryPageText(text);
    let issue = '';
    if (!slot) issue = 'missing_slot';
    else if (usedSlots.has(slot)) issue = 'slot_filled';
    else if (!check.ok) issue = check.reason;
    if (slot && !issue) usedSlots.add(slot);
    const valid = !issue;
    const rec = {
      id, slot, text, length,
      at: String((p && (p.at ?? p.created_at ?? p.createdAt)) ?? ''),
      source: String((p && p.source) ?? 'generated'),
      valid, issue,
    };
    pages.push(rec);
    if (!valid) issues.push({ id, issue });
  }
  const validPages = pages.filter((p) => p.valid).map((p) => ({ id: p.id, slot: p.slot, text: p.text, length: p.length, at: p.at, source: p.source }));
  const book = makeDiaryBook({ ...base, pages: validPages });
  return { ok: true, reason: '', book, revision, readKey: diaryReadKeyForDay(payload, ctx), pages, issues };
}

/** Remaining page allowance for the day implied by the server book (3/day, 1/slot). */
export function remainingForNormalized(normalized) {
  const used = normalized && normalized.book && Array.isArray(normalized.book.pages) ? normalized.book.pages.length : 0;
  return Math.max(0, DIARY_RULES.pagesPerDay - used);
}

export { makeDiaryBookKey };

// The v2.3 transport preserves short server pages and the wire slot "noon".
// Above, the artwork editor's local text-length and afternoon rules remain separate.
export {createRoleDiary} from './role-diary-sync.mjs';
