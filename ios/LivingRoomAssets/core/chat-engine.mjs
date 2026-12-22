/**
 * Pure headless chat state engine for Aimeu Scheme B (continuous messaging).
 * Zero DOM, zero CSS — ready for Codex's chat-air UI to bind directly.
 */

function defaultMakeIdem() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID().toLowerCase();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function scopeKeyOf(accountId, characterId) {
  return `${String(accountId || 'local').trim()}::${String(characterId || 'meu').trim()}`;
}

function createEmptySession(accountId, characterId) {
  return {
    accountId: String(accountId || 'local').trim(),
    characterId: String(characterId || 'meu').trim(),
    readOnly: false,
    draft: '',
    quote: null,
    readAnchor: null,
    cursor: null,
    hasOlder: false,
    thinking: false,
    turns: [],
    outbox: [],
    pendingBurstIds: [],
    burstStartedAt: null,
    composerFocused: false,
    composerHasText: false,
    composerComposing: false,
    activeReply: null, // { turnId, sentences, displayedCount, truncated }
    reactionPending: null, // single coalesced living-room reaction
  };
}

export function createChatEngine({
  debounceMs = 2500,
  maxWaitMs = 12000,
  now = () => Date.now(),
  makeIdem = defaultMakeIdem,
  onFlush = null,
  onChange = null,
  schedule = (fn, ms) => setTimeout(fn, ms),
  cancelSchedule = (id) => clearTimeout(id),
} = {}) {
  const sessions = new Map();
  let activeKey = scopeKeyOf('local', 'meu');
  let debounceTimer = null;
  let maxWaitTimer = null;

  function ensureSession(accountId, characterId) {
    const key = scopeKeyOf(accountId, characterId);
    let sess = sessions.get(key);
    if (!sess) {
      sess = createEmptySession(accountId, characterId);
      sessions.set(key, sess);
    }
    return { key, sess };
  }

  function current() {
    let sess = sessions.get(activeKey);
    if (!sess) {
      const [aid, cid] = activeKey.split('::');
      sess = createEmptySession(aid, cid);
      sessions.set(activeKey, sess);
    }
    return sess;
  }

  function clearTimers() {
    if (debounceTimer !== null) {
      cancelSchedule(debounceTimer);
      debounceTimer = null;
    }
    if (maxWaitTimer !== null) {
      cancelSchedule(maxWaitTimer);
      maxWaitTimer = null;
    }
  }

  function notify() {
    onChange?.(getSnapshot());
  }

  function setScope({ accountId, characterId, readOnly = false }) {
    const { key, sess } = ensureSession(accountId, characterId);
    if (key !== activeKey) {
      clearTimers();
      activeKey = key;
    }
    sess.readOnly = Boolean(readOnly);
    notify();
    return getSnapshot();
  }

  function setDraft(text) {
    current().draft = String(text ?? '');
  }

  function setQuote(quote) {
    current().quote = quote ? { id: String(quote.id || ''), text: String(quote.text || '') } : null;
    notify();
  }

  function setReadAnchor(anchor) {
    current().readAnchor = anchor ?? null;
  }

  function flushBurst() {
    clearTimers();
    const sess = current();
    if (!sess.pendingBurstIds.length) return null;

    const batchIds = [...sess.pendingBurstIds];
    sess.pendingBurstIds = [];
    sess.burstStartedAt = null;

    const items = batchIds
      .map((id) => sess.outbox.find((m) => m.idem === id))
      .filter((m) => m && m.status === 'queued');

    if (!items.length) return null;

    for (const item of items) {
      item.status = 'sending';
      item.sentAt = now();
    }

    const firstWithQuote = items.find((m) => m.replyToId);
    const lastWithSticker = [...items].reverse().find((m) => m.stickerId);
    const combinedText = items
      .map((m) => m.text)
      .filter(Boolean)
      .join('\n');

    const batch = {
      accountId: sess.accountId,
      characterId: sess.characterId,
      primaryIdem: items[items.length - 1].idem,
      idems: items.map((m) => m.idem),
      messages: items.map((m) => ({
        idem: m.idem,
        text: m.text,
        stickerId: m.stickerId || null,
        replyToId: m.replyToId || null,
        at: m.at,
      })),
      combinedText,
      replyToId: firstWithQuote?.replyToId || null,
      stickerId: lastWithSticker?.stickerId || null,
    };

    sess.thinking = true;
    onFlush?.(batch);
    notify();
    return batch;
  }

  function scheduleBurstFlush() {
    const sess = current();
    if (sess.burstStartedAt === null) {
      sess.burstStartedAt = now();
      if (maxWaitTimer !== null) cancelSchedule(maxWaitTimer);
      maxWaitTimer = schedule(() => flushBurst(), maxWaitMs);
    }
    const elapsed = Math.max(0, now() - sess.burstStartedAt);
    const remainingCap = Math.max(0, maxWaitMs - elapsed);
    if (remainingCap === 0) {
      flushBurst();
      return;
    }
    if (debounceTimer !== null) cancelSchedule(debounceTimer);
    debounceTimer = schedule(() => flushBurst(), Math.min(debounceMs, remainingCap));
  }

  function notifyTypingActivity({ focused, hasText, composing, typed = false } = {}) {
    const sess = current();
    if (typeof focused === 'boolean') sess.composerFocused = focused;
    if (typeof hasText === 'boolean') sess.composerHasText = hasText;
    if (typeof composing === 'boolean') sess.composerComposing = composing;
    if (!sess.pendingBurstIds.length) {
      return { pending: false, renewed: false, nextDelayMs: 0 };
    }
    const elapsed = Math.max(0, now() - (sess.burstStartedAt ?? now()));
    const remainingCap = Math.max(0, maxWaitMs - elapsed);
    if (remainingCap === 0) {
      flushBurst();
      return { pending: false, renewed: false, flushed: true, nextDelayMs: 0 };
    }
    const activelyTyping = Boolean(typed || sess.composerComposing || (sess.composerFocused && sess.composerHasText));
    const nextDelayMs = Math.min(debounceMs, remainingCap);
    if (debounceTimer !== null) cancelSchedule(debounceTimer);
    debounceTimer = schedule(() => flushBurst(), nextDelayMs);
    return { pending: true, renewed: activelyTyping, nextDelayMs };
  }

  function enqueueUserMessage({ text = '', stickerId = '', replyToId = '' } = {}) {
    const sess = current();
    if (sess.readOnly) {
      return { ok: false, error: 'figure_unbound' };
    }
    const cleanText = String(text ?? '').trim();
    const cleanSticker = String(stickerId ?? '').trim();
    if (!cleanText && !cleanSticker) {
      return { ok: false, error: 'empty' };
    }

    const cleanReply = String(replyToId || sess.quote?.id || '').trim();
    let interruptedBeforeFirstSentence = false;
    let truncatedReply = null;

    if (sess.activeReply) {
      if (sess.activeReply.displayedCount === 0) {
        interruptedBeforeFirstSentence = true;
        sess.activeReply = null;
      } else {
        // Freeze displayed sentences, discard remaining unsent sentences.
        sess.activeReply.sentences = sess.activeReply.sentences.slice(0, sess.activeReply.displayedCount);
        sess.activeReply.truncated = true;
        truncatedReply = { ...sess.activeReply };
        sess.activeReply = null;
      }
    } else if (sess.thinking) {
      interruptedBeforeFirstSentence = true;
    }

    const item = {
      idem: makeIdem(),
      accountId: sess.accountId,
      characterId: sess.characterId,
      text: cleanText,
      stickerId: cleanSticker || null,
      replyToId: cleanReply || null,
      source: 'app_text',
      at: now(),
      status: 'queued',
      turnId: null,
      error: null,
      code: null,
      retryable: false,
    };

    sess.outbox.push(item);
    sess.pendingBurstIds.push(item.idem);
    sess.quote = null;
    if (cleanText) sess.draft = '';
    scheduleBurstFlush();
    notify();

    return {
      ok: true,
      item,
      interruptedBeforeFirstSentence,
      truncatedReply,
    };
  }

  function beginAssistantReply({ turnId, sentences = [] }) {
    const sess = current();
    sess.thinking = false;
    sess.activeReply = {
      turnId: String(turnId || ''),
      sentences: Array.isArray(sentences) ? [...sentences] : [],
      displayedCount: 0,
      truncated: false,
    };
    notify();
    return sess.activeReply;
  }

  function revealNextSentence() {
    const sess = current();
    const reply = sess.activeReply;
    if (!reply || reply.displayedCount >= reply.sentences.length) return null;
    const text = reply.sentences[reply.displayedCount];
    reply.displayedCount += 1;
    if (reply.displayedCount >= reply.sentences.length) {
      sess.activeReply = null;
    }
    notify();
    return text;
  }

  function onSendResult(res) {
    if (!res || typeof res !== 'object') return false;
    const key = scopeKeyOf(res.accountId, res.characterId);
    if (key !== activeKey) return false; // drop late cross-account / cross-character receipt

    const sess = current();
    const item = sess.outbox.find((m) => m.idem === res.idem);
    if (!item) return false;

    if (res.ok) {
      item.status = 'sent';
      item.turnId = res.turnId || item.turnId;
      item.error = null;
      item.code = null;
      item.retryable = false;
      sess.thinking = false;
    } else if (res.retryable || res.code === 'talk_in_progress' || res.code === 'talk_unavailable' || res.code === 'network') {
      // Never auto-resend when delivery is uncertain; retain identical idem for manual retry or reconcile.
      item.status = 'uncertain';
      item.error = res.error || '送达未确认';
      item.code = res.code || 'uncertain';
      item.retryable = true;
      sess.thinking = false;
    } else {
      item.status = 'failed';
      item.error = res.error || '发送失败';
      item.code = res.code || 'error';
      item.retryable = false;
      sess.thinking = false;
    }
    notify();
    return true;
  }

  function reconcileServerTurns(serverTurns, { accountId, characterId, cursor = undefined, hasOlder = undefined } = {}) {
    if (scopeKeyOf(accountId, characterId) !== activeKey) return false; // ignore stale scope payload
    const sess = current();
    const incoming = Array.isArray(serverTurns) ? serverTurns : [];
    const byId = new Map();
    for (const t of incoming) {
      if (!t || !t.turn_id) continue;
      if (t.character_id && t.character_id !== sess.characterId) continue;
      if (!t.character_id && sess.characterId !== 'xiaojing') continue;
      byId.set(t.turn_id, t);
    }
    sess.turns = [...byId.values()].sort((a, b) => {
      const dt = (Number(a.at) || 0) - (Number(b.at) || 0);
      if (dt !== 0) return dt;
      return String(a.turn_id).localeCompare(String(b.turn_id));
    });

    // Clear outbox items confirmed by server history (by turnId or matching idem).
    sess.outbox = sess.outbox.filter((m) => {
      if (m.status === 'queued' || m.status === 'failed') return true;
      const matched = sess.turns.some((t) => (m.turnId && t.turn_id === m.turnId) || (t.idem && t.idem === m.idem));
      return !matched;
    });

    if (cursor !== undefined) sess.cursor = cursor;
    if (hasOlder !== undefined) sess.hasOlder = Boolean(hasOlder);
    notify();
    return true;
  }

  function onHistoryDeleteResult(res, refreshedTurns = null) {
    if (!res || typeof res !== 'object') return false;
    if (scopeKeyOf(res.accountId, res.characterId) !== activeKey) return false;
    if (!res.ok) return false; // C01: never clear on failure / timeout / pending acceptance

    const sess = current();
    if (Array.isArray(refreshedTurns)) {
      reconcileServerTurns(refreshedTurns, { accountId: sess.accountId, characterId: sess.characterId });
    } else {
      // Fallback: remove ONLY app_text entries while preserving all board_voice entries.
      sess.turns = sess.turns.filter((t) => t.source === 'board_voice');
      sess.outbox = [];
      notify();
    }
    return true;
  }

  function resolveQuote(replyToId) {
    const id = String(replyToId || '').trim();
    if (!id) return null;
    const sess = current();
    const turn = sess.turns.find((t) => t.turn_id === id);
    if (turn) {
      return { unavailable: false, id, text: turn.user_text || turn.assistant_text || '' };
    }
    const local = sess.outbox.find((m) => m.idem === id || m.turnId === id);
    if (local) {
      return { unavailable: false, id, text: local.text || '' };
    }
    return { unavailable: true, id, text: '原消息不可用' };
  }

  function noteStickerExchange({ characterId, stickerId, actionId = null }) {
    const sess = current();
    const cid = String(characterId || sess.characterId);
    if (cid !== sess.characterId) return false; // never cross characters
    if (!actionId) return false; // no matching animation -> keep sticker only in chat
    // Coalesce: replace any previous pending reaction (at most one reaction upon returning to living room).
    sess.reactionPending = { characterId: cid, stickerId: String(stickerId || ''), actionId: String(actionId) };
    return true;
  }

  function consumeLivingRoomReaction(characterId) {
    const sess = current();
    const cid = String(characterId || sess.characterId);
    if (!sess.reactionPending || sess.reactionPending.characterId !== cid) return null;
    const out = sess.reactionPending;
    sess.reactionPending = null;
    return out;
  }

  function getSnapshot() {
    const sess = current();
    return {
      accountId: sess.accountId,
      characterId: sess.characterId,
      readOnly: sess.readOnly,
      draft: sess.draft,
      quote: sess.quote ? { ...sess.quote } : null,
      readAnchor: sess.readAnchor,
      cursor: sess.cursor,
      hasOlder: sess.hasOlder,
      thinking: sess.thinking,
      waitingBurst: sess.pendingBurstIds.length > 0,
      turns: sess.turns.map((t) => ({ ...t })),
      outbox: sess.outbox.map((m) => ({ ...m })),
      activeReply: sess.activeReply ? { ...sess.activeReply, sentences: [...sess.activeReply.sentences] } : null,
      hasPendingReaction: Boolean(sess.reactionPending),
    };
  }

  function destroy() {
    clearTimers();
  }

  return {
    setScope,
    setDraft,
    setQuote,
    setReadAnchor,
    enqueueUserMessage,
    notifyTypingActivity,
    flushBurst,
    beginAssistantReply,
    revealNextSentence,
    onSendResult,
    reconcileServerTurns,
    onHistoryDeleteResult,
    resolveQuote,
    noteStickerExchange,
    consumeLivingRoomReaction,
    getSnapshot,
    destroy,
  };
}
