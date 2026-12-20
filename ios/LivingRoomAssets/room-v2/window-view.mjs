import {weatherLabel} from '../weather.mjs';

// R14 window close-up: shows the room's current (simulated) clock / weather / decor as the
// "look closer at the window" view. No weather service or location is accessed; values come
// from window.__s6State (set by scene.js) and are only rendered — never fabricated.

const EN_WEATHER = Object.freeze({
  clear: 'Clear', cloudy: 'Cloudy', drizzle: 'Drizzle', rain: 'Rain', heavy: 'Heavy rain',
  storm: 'Thunderstorm', snow: 'Snow', fog: 'Fog', wind: 'Windy',
});

/** "HH:MM" for a minute-of-day number (0..1439, wraps); invalid/missing input -> "--:--". */
export function formatClock(minute) {
  if (minute === null || minute === undefined || minute === '') return '--:--';
  const n = Number(minute);
  if (!Number.isFinite(n)) return '--:--';
  const m = ((Math.trunc(n) % 1440) + 1440) % 1440;
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}

/** Localized weather name for a weather.mjs code; unknown codes fall back to clear/晴. */
export function weatherName(code, isEn = false) {
  if (isEn) return EN_WEATHER[code] || EN_WEATHER.clear;
  return weatherLabel(code);
}

/** Summary shown by the window view: { time, weather, decor }. Missing state -> placeholders. */
export function windowSummary(state, isEn = false) {
  const s = state || {};
  const rawClock = s.minute;
  const hasClock = rawClock !== null && rawClock !== undefined && rawClock !== '' && Number.isFinite(Number(rawClock));
  return {
    time: hasClock ? formatClock(s.minute) : '--:--',
    weather: weatherName(s.weather, isEn),
    decor: s.decor === 'christmas' ? (isEn ? 'Christmas' : '圣诞节') : (isEn ? 'Daily' : '日常'),
  };
}

export function mountWindowView(stage, plane, isEn = false) {
  const t = (zh, en) => (isEn ? en : zh);
  const opener = document.createElement('button');
  opener.type = 'button';
  opener.className = 'window-open';
  opener.setAttribute('aria-label', t('看窗外时间与天气', 'Window: time and weather'));
  opener.setAttribute('aria-haspopup', 'dialog');
  opener.setAttribute('aria-controls', 'window-detail');
  opener.setAttribute('aria-expanded', 'false');
  plane.append(opener);

  const layer = document.createElement('section');
  layer.hidden = true;
  layer.id = 'window-detail';
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', t('窗外时间与天气', 'Window: time and weather'));
  layer.dataset.weather = 'clear';
  layer.innerHTML = `
    <div class="window-card">
      <div class="window-sky" aria-hidden="true">
        <span class="window-sun"></span>
        <span class="window-cloud a"></span>
        <span class="window-cloud b"></span>
        <span class="window-rain"></span>
        <span class="window-sea"></span>
        <span class="window-snow"></span>
      </div>
      <div class="window-info">
        <div class="window-clock" data-k="time">--:--</div>
        <div class="window-weather" data-k="weather"></div>
        <div class="window-decor" data-k="decor"></div>
        <p class="window-note">${t('取自当前房间状态（预览模拟，不连接气象服务、不读取定位）。R14 基线为静态全景，窗外画面在这里随天气示意。', 'Taken from the current room state (preview simulation; no weather service, no location). The R14 base is a static panorama; this view illustrates the weather.')}</p>
      </div>
      <button type="button" class="window-back">
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M12 4 6 10l6 6" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2"/></svg>
        ${t('客厅', 'Home')}
      </button>
    </div>`;
  stage.append(layer);
  const back = layer.querySelector('.window-back');
  const panel = stage.querySelector('#diary-panel');

  function render() {
    const state = window.__s6State || {};
    const summary = windowSummary(state, isEn);
    layer.querySelector('[data-k="time"]').textContent = summary.time;
    layer.querySelector('[data-k="weather"]').textContent = summary.weather;
    layer.querySelector('[data-k="decor"]').textContent = summary.decor;
    layer.dataset.weather = String(state.weather || 'clear');
    layer.dataset.decor = state.decor === 'christmas' ? 'christmas' : 'daily';
  }

  function show(open) {
    if (open) {
      const shelf = document.getElementById('shelf-detail');
      if (panel && !panel.hidden) return;          // diary panel has focus
      if (shelf && !shelf.hidden) return;          // bookshelf close-up is open
      render();
      layer.hidden = false;
      plane.inert = true;
      stage.classList.add('at-window');
      opener.setAttribute('aria-expanded', 'true');
      back.focus({ preventScroll: true });
    } else {
      layer.hidden = true;
      plane.inert = false;
      stage.classList.remove('at-window');
      opener.setAttribute('aria-expanded', 'false');
      opener.focus({ preventScroll: true });
    }
  }
  opener.onclick = () => show(true);
  back.onclick = () => show(false);
  layer.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented) show(false);
  });
  return { visible: () => !layer.hidden, refresh: render };
}
