/**
 * Aimeu RoomV2 Stage Bridge (v1.0 · 2026-12-20)
 *
 * Pure JS state & adapter contract decoupling the App shell (SwiftUI / WKWebView,
 * chat, settings, diary, character switcher) from the Codex offline cel-shaded
 * 2.5D scene renderer (`outputs/roomv2-sample-20261217`).
 *
 * Zero external dependencies — runs identically in Node unit tests and WKWebView.
 *
 * Confirmed product rulings encoded here (2026-12-20):
 *  - Default character is `meu` (`roomSet: 'bay'`); `xiaojing` maps to `roomSet: 'whale'`.
 *  - Four confirmed festivals: `newyear` (元旦/跨年), `eve` (除夕), `spring` (春节), `lantern` (元宵).
 *    `christmas` is cancelled for v1 and normalized to `none`.
 *  - Bedroom bedside lamp-off switches `bed` -> `sleep`; lamp-on switches `sleep` -> `bed`.
 *  - Eight confirmed weathers: clear / cloudy / overcast / fog / drizzle / rain / storm / snow.
 */

export const STAGE_SCENES = Object.freeze(['room', 'sofa', 'bed']);
export const CONFIRMED_HOLIDAYS = Object.freeze(['none', 'newyear', 'eve', 'spring', 'lantern']);
export const CONFIRMED_WEATHERS = Object.freeze([
  'clear',
  'cloudy',
  'overcast',
  'fog',
  'drizzle',
  'rain',
  'storm',
  'snow',
]);

const LEGACY_WEATHER_MAP = Object.freeze({
  heavy: 'rain',
  wind: 'cloudy',
});

export function normalizeCharacterId(value) {
  return value === 'xiaojing' ? 'xiaojing' : 'meu';
}

export function defaultRoomSetForCharacter(characterId) {
  return normalizeCharacterId(characterId) === 'xiaojing' ? 'whale' : 'bay';
}

export function normalizeRoomSet(value, characterId = 'meu') {
  if (value === 'bay' || value === 'whale' || value === 'classic') return value;
  return defaultRoomSetForCharacter(characterId);
}

export function normalizeSceneMode(value) {
  if (value === 'sleep') return 'bed';
  return STAGE_SCENES.includes(value) ? value : 'room';
}

export function scheduleSlotForMinute(minute) {
  const m = normalizeMinute(minute) ?? 720;
  if (m < 480) return 'night_bed';      // 00:00-07:59 fixed bed
  if (m < 1200) return 'day_living';    // 08:00-19:59 room or sofa
  return 'evening_any';                 // 20:00-23:59 room, sofa, or bed
}

export function allowedScenesForMinute(minute) {
  const slot = scheduleSlotForMinute(minute);
  if (slot === 'night_bed') return Object.freeze(['bed']);
  if (slot === 'day_living') return Object.freeze(['room', 'sofa']);
  return Object.freeze(['room', 'sofa', 'bed']);
}

export function pickScheduledScene(minute, rand = Math.random) {
  const pool = allowedScenesForMinute(minute);
  if (pool.length === 1) return pool[0];
  const r = Number(rand());
  const clamped = Number.isFinite(r) ? Math.min(0.999999, Math.max(0, r)) : 0;
  return pool[Math.floor(clamped * pool.length)];
}

export function normalizeHoliday(value) {
  const key = String(value ?? 'none').trim().toLowerCase();
  if (!key || key === 'christmas') return 'none';
  return CONFIRMED_HOLIDAYS.includes(key) ? key : 'none';
}

export function normalizeWeather(value) {
  const key = String(value ?? 'clear').trim().toLowerCase();
  if (CONFIRMED_WEATHERS.includes(key)) return key;
  if (LEGACY_WEATHER_MAP[key]) return LEGACY_WEATHER_MAP[key];
  return 'clear';
}

export function normalizeMinute(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return ((Math.round(n) % 1440) + 1440) % 1440;
}

export function createStageBridge(initial = {}) {
  const characterId = normalizeCharacterId(initial.characterId);
  let state = Object.freeze({
    characterId,
    roomSet: normalizeRoomSet(initial.roomSet, characterId),
    sceneMode: normalizeSceneMode(initial.sceneMode),
    holiday: normalizeHoliday(initial.holiday ?? initial.decor),
    weather: normalizeWeather(initial.weather),
    minute: normalizeMinute(initial.minute) ?? 720,
    roomLampOn: typeof initial.roomLampOn === 'boolean' ? initial.roomLampOn : false,
    bedLampOn: typeof initial.bedLampOn === 'boolean' ? initial.bedLampOn : true,
    reducedMotion: Boolean(initial.reducedMotion),
  });

  const listeners = new Set();
  let renderer = null;
  let mountStageEl = null;

  function notify(patch) {
    for (const fn of listeners) {
      try { fn(state, patch); } catch {}
    }
    if (renderer && typeof renderer.applyState === 'function') {
      try { renderer.applyState(state, patch); } catch {}
    }
  }

  function setState(rawPatch = {}) {
    if (!rawPatch || typeof rawPatch !== 'object') return state;
    const nextChar = rawPatch.characterId !== undefined
      ? normalizeCharacterId(rawPatch.characterId)
      : state.characterId;

    let nextRoomSet = state.roomSet;
    if (rawPatch.roomSet !== undefined) {
      nextRoomSet = normalizeRoomSet(rawPatch.roomSet, nextChar);
    } else if (rawPatch.characterId !== undefined && nextChar !== state.characterId) {
      nextRoomSet = defaultRoomSetForCharacter(nextChar);
    }

    const nextScene = rawPatch.sceneMode !== undefined
      ? normalizeSceneMode(rawPatch.sceneMode)
      : state.sceneMode;

    const nextHoliday = (rawPatch.holiday !== undefined || rawPatch.decor !== undefined)
      ? normalizeHoliday(rawPatch.holiday ?? rawPatch.decor)
      : state.holiday;

    const nextWeather = rawPatch.weather !== undefined
      ? normalizeWeather(rawPatch.weather)
      : state.weather;

    const nextMinute = rawPatch.minute !== undefined
      ? (normalizeMinute(rawPatch.minute) ?? state.minute)
      : state.minute;

    const nextRoomLampOn = typeof rawPatch.roomLampOn === 'boolean'
      ? rawPatch.roomLampOn
      : state.roomLampOn;

    const nextBedLampOn = typeof rawPatch.bedLampOn === 'boolean'
      ? rawPatch.bedLampOn
      : state.bedLampOn;

    const nextReduced = typeof rawPatch.reducedMotion === 'boolean'
      ? rawPatch.reducedMotion
      : state.reducedMotion;

    const next = Object.freeze({
      characterId: nextChar,
      roomSet: nextRoomSet,
      sceneMode: nextScene,
      holiday: nextHoliday,
      weather: nextWeather,
      minute: nextMinute,
      roomLampOn: nextRoomLampOn,
      bedLampOn: nextBedLampOn,
      reducedMotion: nextReduced,
    });

    const patch = {};
    for (const k of Object.keys(next)) {
      if (next[k] !== state[k]) patch[k] = next[k];
    }
    if (Object.keys(patch).length === 0) return state;

    state = next;
    notify(patch);
    return state;
  }

  function setBedLamp(on) {
    return setState({ bedLampOn: Boolean(on) });
  }

  function setTilt(nx, ny, lift = 0) {
    if (!renderer || typeof renderer.setTilt !== 'function') return false;
    const clamp = (v) => Math.max(-1, Math.min(1, Number(v) || 0));
    renderer.setTilt(clamp(nx), clamp(ny), clamp(lift));
    return true;
  }

  function attachStage(el) {
    mountStageEl = el || null;
    if (mountStageEl && renderer && typeof renderer.mount === 'function') {
      renderer.mount(mountStageEl, state);
    }
  }

  function registerRenderer(adapter) {
    if (renderer && typeof renderer.destroy === 'function') {
      try { renderer.destroy(); } catch {}
    }
    if (!adapter || typeof adapter !== 'object' || !adapter.id) {
      renderer = null;
      return null;
    }
    renderer = adapter;
    if (mountStageEl && typeof renderer.mount === 'function') {
      renderer.mount(mountStageEl, state);
    }
    if (typeof renderer.applyState === 'function') {
      renderer.applyState(state, { ...state });
    }
    return renderer;
  }

  function subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return Object.freeze({
    getState: () => state,
    getRendererId: () => renderer?.id ?? null,
    setState,
    setBedLamp,
    setTilt,
    attachStage,
    registerRenderer,
    subscribe,
  });
}
