/**
 * Role diary page rules (Aimeu P5) — pure, storage-free helpers shared by the WebView UI and tests.
 *
 * Product rules (handover 2026-12-15 §2):
 *   - one book per account + character + local day (`makeDiaryBookKey`)
 *   - three time slots per local day: morning / afternoon / evening
 *       morning   05:00–11:59
 *       afternoon 12:00–17:59
 *       evening   18:00–04:59 (next calendar day)
 *     (slot boundaries are a client-side convention until the server returns its own slot id)
 *   - at most one page per slot, i.e. at most three pages per day; the first page of the day already
 *     counts as one of the three (`remainingPages` / `canAddPage`)
 *   - a page body is 80–200 characters after trimming (Unicode code points, so emoji count as one)
 *   - memories and pages are scoped by account + character and never read across them
 *   - deleting a page removes only that page (the rest of the book stays readable)
 *
 * The server remains the source of truth for the generated diary; these helpers let the client
 * pre-validate / display the same limits without pretending the missing server endpoint exists.
 */
import { normalizeAccountId, normalizeCharacterId, normalizeDay } from './diary-read-key.mjs';

export const DIARY_RULES = Object.freeze({
  slotsPerDay: 3,
  pagesPerSlot: 1,
  pagesPerDay: 3,
  minChars: 80,
  maxChars: 200,
});

export const DIARY_SLOTS = Object.freeze(['morning', 'afternoon', 'evening']);

/** Slot for a local hour (0–23). */
export function slotOfHour(hour) {
  const h = Math.trunc(Number(hour));
  if (!Number.isFinite(h) || h < 0 || h > 23) return '';
  if (h >= 5 && h <= 11) return 'morning';
  if (h >= 12 && h <= 17) return 'afternoon';
  return 'evening';
}

/** Slot for a local Date (or epoch ms). */
export function slotOfLocalTime(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return Number.isNaN(d.getTime()) ? '' : slotOfHour(d.getHours());
}

/** Book key: aimeu.diary.v1.<account>.<character>.<day>. Empty string for an invalid day. */
export function makeDiaryBookKey({ accountId, characterId, day } = {}) {
  const d = normalizeDay(day);
  if (!d) return '';
  return `aimeu.diary.v1.${encodeURIComponent(normalizeAccountId(accountId))}.${normalizeCharacterId(characterId)}.${d}`;
}

/** Creates an empty book (pages: []). `pages` may be passed to rehydrate an existing book. */
export function makeDiaryBook({ accountId, characterId, day, pages = [] } = {}) {
  const d = normalizeDay(day);
  if (!d) return null;
  return {
    key: makeDiaryBookKey({ accountId, characterId, day: d }),
    accountId: normalizeAccountId(accountId),
    characterId: normalizeCharacterId(characterId),
    day: d,
    pages: Array.isArray(pages) ? pages.map((p) => ({ ...p })) : [],
  };
}

/** Length of the trimmed body in Unicode code points. Non-strings have length 0. */
export function textLength(text) {
  if (typeof text !== 'string') return 0;
  return Array.from(text.trim()).length;
}

/** { ok, length, reason } — reason is '' | 'not_text' | 'text_too_short' | 'text_too_long'. */
export function validateDiaryPageText(text) {
  if (typeof text !== 'string') return { ok: false, length: 0, reason: 'not_text' };
  const length = textLength(text);
  if (length < DIARY_RULES.minChars) return { ok: false, length, reason: 'text_too_short' };
  if (length > DIARY_RULES.maxChars) return { ok: false, length, reason: 'text_too_long' };
  return { ok: true, length, reason: '' };
}

function pagesOf(book) {
  return book && Array.isArray(book.pages) ? book.pages : [];
}

/** Pages already written in this day's book for one slot. */
export function pagesForSlot(book, slot) {
  return pagesOf(book).filter((p) => p && p.slot === slot);
}

/** Remaining pages for the day (first page already consumes one of the 3). */
export function remainingPages(book) {
  return Math.max(0, DIARY_RULES.pagesPerDay - pagesOf(book).length);
}

/** { ok, reason } — reason is '' | 'no_book' | 'bad_slot' | 'slot_filled' | 'daily_limit'. */
export function canAddPage(book, { slot } = {}) {
  if (!book) return { ok: false, reason: 'no_book' };
  if (!DIARY_SLOTS.includes(slot)) return { ok: false, reason: 'bad_slot' };
  if (pagesForSlot(book, slot).length >= DIARY_RULES.pagesPerSlot) return { ok: false, reason: 'slot_filled' };
  if (pagesOf(book).length >= DIARY_RULES.pagesPerDay) return { ok: false, reason: 'daily_limit' };
  return { ok: true, reason: '' };
}

/**
 * Adds one page to a copy of the book.
 * Returns { book, added, reason, page } where reason is the first failing check:
 *   '' | 'no_book' | 'bad_slot' | 'slot_filled' | 'daily_limit' | 'not_text' | 'text_too_short' | 'text_too_long' | 'duplicate_id'
 */
export function addDiaryPage(book, { id = '', slot = '', text = '', at = '', source = 'generated' } = {}) {
  if (!book) return { book: null, added: false, reason: 'no_book', page: null };
  const gate = canAddPage(book, { slot });
  if (!gate.ok) return { book, added: false, reason: gate.reason, page: null };
  const check = validateDiaryPageText(text);
  if (!check.ok) return { book, added: false, reason: check.reason, page: null };
  const pid = String(id || '');
  if (pid && pagesOf(book).some((p) => p && p.id === pid)) {
    return { book, added: false, reason: 'duplicate_id', page: null };
  }
  const page = { id: pid || `page-${slot}`, slot, text: text.trim(), length: check.length, at: String(at || ''), source: String(source || 'generated') };
  return { book: { ...book, pages: [...pagesOf(book).map((p) => ({ ...p })), page] }, added: true, reason: '', page };
}

/** Removes only the page with the given id. Returns { book, removed }. */
export function removeDiaryPage(book, pageId) {
  if (!book) return { book: null, removed: false };
  const pages = pagesOf(book);
  const keep = pages.filter((p) => !(p && p.id === pageId));
  if (keep.length === pages.length) return { book, removed: false };
  return { book: { ...book, pages: keep.map((p) => ({ ...p })) }, removed: true };
}

/** Per-slot occupancy for the calendar / book UI. */
export function slotSummary(book) {
  return DIARY_SLOTS.map((slot) => {
    const page = pagesForSlot(book, slot)[0] || null;
    return { slot, filled: !!page, pageId: page ? page.id : '' };
  });
}

/** Memory scope key: pages and long-term memories never cross account or character. */
export function memoryScopeKey({ accountId, characterId } = {}) {
  return `aimeu.memory.v1.${encodeURIComponent(normalizeAccountId(accountId))}.${normalizeCharacterId(characterId)}`;
}

/** True only when the requester's scope equals the record's owner scope. */
export function canReadMemory(owner = {}, requester = {}) {
  if (!owner || !requester) return false;
  return memoryScopeKey(owner) === memoryScopeKey(requester);
}

/** True only when the book belongs to the requesting account + character + day. */
export function canAccessBook(book, { accountId, characterId, day } = {}) {
  if (!book) return false;
  const d = normalizeDay(day);
  if (!d) return false;
  return book.key === makeDiaryBookKey({ accountId, characterId, day: d });
}
