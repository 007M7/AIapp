// D7. One role at a time. There is deliberately no API here for saving user input.
const slots = ['morning', 'noon', 'evening'];
const validDay = day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
  && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;

// Used only to decide when to re-query. The date in the GET response is authoritative.
export const roleDayHint = ms => new Date(ms + (8 - 5) * 3600000).toISOString().slice(0, 10);

export function createRoleDiary({post, onChange, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout}) {
  let accountId = '', characterId = '', currentDay = '', lastCheck = -Infinity, serial = 0;
  const days = new Map(), pending = new Map(), errors = new Set(), errorMeta = new Map();
  const currentKey = '@today';
  const active = () => !!accountId && ['meu', 'xiaojing'].includes(characterId);
  const scoped = m => m?.accountId === accountId && m?.characterId === characterId;
  const pendingFor = key => [...pending.values()].some(p => p.key === key);

  function reset() {
    for (const p of pending.values()) clearTimer(p.timer);
    pending.clear();
    days.clear();
    errors.clear();
    errorMeta.clear();
    accountId = characterId = currentDay = '';
    lastCheck = -Infinity;
  }

  function bind(account, role) {
    if (account === accountId && role === characterId) return;
    reset();
    if (!account || ['local', 'device'].includes(account) || !['meu', 'xiaojing'].includes(role)) return;
    accountId = account;
    characterId = role;
    refresh();
  }

  function accept(d, expectedDay) {
    if (!active() || d?.account_id !== accountId || d?.character_id !== characterId
      || !validDay(d.day) || (expectedDay && expectedDay !== d.day)
      || !Number.isSafeInteger(d.revision) || d.revision < 0
      || !Number.isSafeInteger(d.read_revision) || d.read_revision < 0 || d.read_revision > d.revision
      || !Array.isArray(d.pages) || d.pages.length > 3 || (!d.pages.length !== (d.revision === 0))) return false;
    const pages = new Map();
    for (const p of d.pages) {
      if (!slots.includes(p?.slot) || pages.has(p.slot) || typeof p.text !== 'string' || !p.text.trim()) return false;
      const page = {slot:p.slot, text:p.text};
      if (p.id != null) page.id = String(p.id);
      if (Number.isFinite(p.at)) page.at = p.at;
      if (typeof p.source === 'string') page.source = p.source;
      pages.set(p.slot, page);
    }
    const old = days.get(d.day);
    if (!expectedDay && d.day < currentDay) return false;
    if (!expectedDay) currentDay = d.day;
    errors.delete(d.day);
    errorMeta.delete(d.day);
    if (old && d.revision < old.revision) return true;
    const entry = {
      revision: d.revision, read: Math.max(old?.read || 0, d.read_revision),
      pages: slots.filter(slot => pages.has(slot)).map(slot => pages.get(slot)),
      checked: now()
    };
    days.set(d.day, entry);
    onChange(d.day, !old || old.revision !== entry.revision);
    return true;
  }

  function finish(m) {
    const req = pending.get(m?.reqId);
    if (!req || !scoped(m) || m.action !== req.action) return false;
    clearTimer(req.timer);
    pending.delete(m.reqId);
    if (req.action === 'diary-read') {
      const entry = days.get(req.day);
      if (m.ok === true && entry && m.day === req.day && m.revision === req.revision) {
        entry.read = Math.max(entry.read, req.revision);
        onChange(req.day, false);
        return true;
      }
      return false;
    }
    if (m.ok === true && accept(m.diaryDay, req.day)) return true;
    const day = req.day || currentDay || roleDayHint(now());
    errors.add(day);
    errorMeta.set(day, {code: typeof m.code === 'string' ? m.code : '', error: typeof m.error === 'string' ? m.error : ''});
    onChange(day, !days.has(day));
    return false;
  }

  function request(action, day, revision) {
    const key = revision ? 'read:' + day + ':' + revision : day || currentKey;
    if (!active() || pendingFor(key)) return;
    const reqId = 'diary-' + ++serial;
    const msg = {reqId, accountId, characterId};
    if (day) msg.day = day;
    if (revision) msg.revision = revision;
    const fail = () => finish({...msg, action, ok:false});
    pending.set(reqId, {action, day, revision, key, timer:setTimer(fail, 16000)});
    try { if (post(action, msg) === false) fail(); } catch { fail(); }
  }

  function refresh(force = false) {
    if (!active() || pendingFor(currentKey)) return;
    const t = now();
    const elapsed = t - lastCheck;
    if (Number.isFinite(lastCheck) && elapsed >= 0 && elapsed < (force ? 5000 : 600000)
        && roleDayHint(lastCheck) === roleDayHint(t)) return;
    lastCheck = t;
    request('diary-day');
  }
  function fetchDay(day) {
    if (!validDay(day)) return;
    // The previous date becomes a historical lookup even if the new day's response is pending.
    const time = now();
    if (day === roleDayHint(time) && (!currentDay || day === currentDay)) { refresh(true); return; }
    const age = time - (days.get(day)?.checked ?? -Infinity);
    if (age < 0 || age >= 60000) request('diary-day', day);
  }
  function markRead(day, revision) {
    const entry = days.get(day);
    if (!entry || !revision || entry.revision !== revision || entry.read >= revision) return;
    request('diary-read', day, revision);
  }
  return {
    bind, refresh, fetchDay, accept, finish, markRead, reset,
    get currentDay() { return currentDay; },
    get: day => days.get(day),
    failed: day => errors.has(day),
    errorCode: day => errorMeta.get(day)?.code || '',
    errorMessage: day => errorMeta.get(day)?.error || '',
    unread: day => (days.get(day)?.revision || 0) > (days.get(day)?.read || 0)
  };
}
