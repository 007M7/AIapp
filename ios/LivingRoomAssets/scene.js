import { WeatherRenderer, WEATHER, daylight } from './weather.mjs';
import { roomLighting } from './lighting.mjs';
import { initDiary } from './diary-ui.mjs?v=20261215a';
import { createStageBridge, CONFIRMED_HOLIDAYS, normalizeHoliday } from './core/stage-bridge.mjs?v=20261220a';

const stage = document.querySelector('.stage');
const roomImg = document.querySelector('.room');
const canvas = document.querySelector('#outdoors');
const slider = document.querySelector('#time');
const clock = document.querySelector('#time-value');
const girl = document.querySelector('#s6-girl');
const decorChristmas = document.querySelector('#decor-christmas');

const params = new URLSearchParams(location.search);
const isEn = params.get('lang') === 'en';
const isEmbed = params.get('embed') === '1';
const studioSafeTop = Math.max(0, Math.min(80, Number(params.get('safeTop')) || 0));
if (studioSafeTop > 0) {
  document.documentElement.style.setProperty('--studio-safe-top', `${studioSafeTop}px`);
}
const isNative = window.nativePilot === true;
const reviewPanorama = params.get('room') === 'r14';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// meu-first default: ?character=xiaojing is the figure theme; every other / missing value is meu.
const characterId = params.get('character') === 'xiaojing' ? 'xiaojing' : 'meu';

if (isEn) {
  document.documentElement.lang = 'en';
  document.title = "Xiaojing's Living Room";
  const hero = document.querySelector('#s6-girl');
  if (hero) hero.setAttribute('aria-label', 'Xiaojing standing on the whale rug');
  const wallTools = document.querySelector('.wall-tools');
  if (wallTools) wallTools.setAttribute('aria-label', 'Wall ornaments');
  const statusEl = document.querySelector('.figure-status');
  if (statusEl) {
    statusEl.setAttribute('aria-label', 'Figure status');
    const avatarBtn = statusEl.querySelector('.status-avatar');
    if (avatarBtn) avatarBtn.setAttribute('aria-label', 'Collapse status');
    const statusImg = statusEl.querySelector('.status-avatar img');
    if (statusImg) statusImg.alt = 'Xiaojing';
    const homeStatus = statusEl.querySelector('.pilot-home-status');
    if (homeStatus && homeStatus.textContent === '未连接') homeStatus.textContent = 'Disconnected';
    const [batName, engName] = statusEl.querySelectorAll('.status-name');
    if (batName) batName.textContent = 'Battery';
    if (engName) engName.textContent = 'Energy';
  }
  const dockNav = document.querySelector('.dock');
  if (dockNav) dockNav.setAttribute('aria-label', 'Bottom navigation');
  const chatBtn = document.querySelector('[data-dock="chat"]');
  if (chatBtn) {
    chatBtn.setAttribute('aria-label', 'Chat');
    const lbl = chatBtn.querySelector('span');
    if (lbl) lbl.textContent = 'Chat';
  }
  const settingsBtn = document.querySelector('[data-dock="settings"]');
  if (settingsBtn) {
    settingsBtn.setAttribute('aria-label', 'Settings');
    const lbl = settingsBtn.querySelector('span');
    if (lbl) lbl.textContent = 'Settings';
  }
  const diaryTitle = document.querySelector('#diary-title');
  if (diaryTitle) diaryTitle.textContent = "Xiaojing's Diary";
  const diaryClose = document.querySelector('#diary-close');
  if (diaryClose) diaryClose.setAttribute('aria-label', 'Close diary');
}

function syncStageAspect() {
  if (!stage) return;
  const w = stage.clientWidth || window.innerWidth;
  const h = Math.max(1, stage.clientHeight || window.innerHeight);
  const isWide = (w / h) > 0.68;
  const mode = isWide ? 'wide' : 'portrait';
  if (stage.dataset.layout !== mode) {
    stage.dataset.layout = mode;
  }
  if (roomImg) {
    const targetSrc = characterId === 'meu'
      ? (isWide ? 'assets/meu-room-shell-wide.png' : 'assets/meu-room-shell.png')
      : (isWide ? 'assets/s6-room-shell-wide.png' : 'assets/s6-room-shell.png');
    if (roomImg.getAttribute('src') !== targetSrc) {
      roomImg.setAttribute('src', targetSrc);
    }
  }
}

// meu-first: the brand companion has no figure sprite — the room renders meu's own shell and
// static porcelain body. Only accounts that selected the Xiaojing figure theme see Xiaojing art.
function applyCharacterTheme() {
  document.body.dataset.character = characterId;
  if (stage) stage.dataset.character = characterId;
  if (characterId !== 'meu') return;
  document.title = isEn ? "meu's Living Room" : 'meu 客厅';
  if (girl) girl.setAttribute('aria-hidden', 'true');
  const diaryLabel = isEn ? "meu's Notes" : 'meu 的手记';
  const diaryBtn = document.querySelector('#wall-diary');
  if (diaryBtn) { diaryBtn.setAttribute('aria-label', diaryLabel); diaryBtn.title = diaryLabel; }
  const diaryTitle = document.querySelector('#diary-title');
  if (diaryTitle) diaryTitle.textContent = diaryLabel;
  const hero = document.querySelector('#meu-hero');
  if (hero) hero.alt = 'meu';
  // meu has no physical figure: hide the figure status card (battery/energy), and replace the
  // mic/whale dock toggle icon with a neutral menu glyph (no phone voice key on screen).
  const dockToggle = document.querySelector('.dock-toggle .mic-glass');
  if (dockToggle) {
    dockToggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:34px;height:34px"><circle cx="6" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="18" cy="12" r="1.8" fill="currentColor"/></svg>';
  }
}
applyCharacterTheme();

function syncLayoutMode() {
  if (isEmbed) {
    document.body.classList.add('ios-preview', 's6-embed');
    syncStageAspect();
    return;
  }
  if (isNative || params.get('ios') === '1' || window.innerWidth < 720) {
    document.body.classList.add('ios-preview');
  } else {
    document.body.classList.remove('ios-preview');
  }
  syncStageAspect();
}
syncLayoutMode();
window.addEventListener('resize', syncLayoutMode);

if (!isNative && params.has('connected')) {
  const isConn = params.get('connected') === '1';
  const statusEl = document.querySelector('.figure-status');
  const homeStatus = document.querySelector('.pilot-home-status');
  const batFill = document.querySelector('.status-track.battery .status-fill');
  const batVal = batFill?.parentElement?.nextElementSibling;
  const engFill = document.querySelector('.status-track.energy .status-fill');
  const engVal = engFill?.parentElement?.nextElementSibling;
  if (statusEl && homeStatus) {
    statusEl.classList.toggle('is-connected', isConn);
    homeStatus.textContent = isConn ? (isEn ? 'Connected' : '已连接 · 待机中') : (isEn ? 'Disconnected' : '未连接');
    // Browser-preview branch only (nativePilot never reaches here): never fabricate battery or
    // quota numbers — a preview has no device/API receipt, so show explicit unknown states.
    if (batFill && batVal) {
      batFill.style.width = '0%';
      batVal.textContent = '--';
    }
    if (engFill && engVal) {
      engFill.style.width = '0%';
      engVal.textContent = isEn ? 'Pending receipt' : '待接口回执';
    }
  }
}

const initialTime = new Date();
const state = {
  minute: initialTime.getHours() * 60 + initialTime.getMinutes(),
  weather: params.get('weather') || 'clear',
  action: 'idle',
  decor: normalizeHoliday(params.get('decor') || 'none'),
  cycle: false,
  followClock: true,
  lamp: false
};

const stageBridge = createStageBridge({
  characterId,
  weather: state.weather,
  minute: state.minute,
  holiday: state.decor,
  roomLampOn: state.lamp,
  reducedMotion,
});
stageBridge.attachStage(stage);
window.aimeuStageBridge = stageBridge;
window.setLivingRoomStageState = (patch) => stageBridge.setState(patch);
window.registerStageRenderer = (adapter) => stageBridge.registerRenderer(adapter);

let last = 0;
let lastClockMinute = -1;
const weatherRenderer = new WeatherRenderer(canvas);
const handheld = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, baseBeta: null, hasSensor: false };

function syncDecorUI() {
  if (decorChristmas) decorChristmas.hidden = true;
  stage.dataset.decor = state.decor;
  stage.dataset.holiday = state.decor;
  for (const btn of document.querySelectorAll('[data-decor]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.decor === state.decor));
  }
}

function updateUI() {
  slider.value = Math.round(state.minute);
  const minute = Math.round(state.minute) % 1440;
  clock.textContent = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
  const day = daylight(minute);
  const dim = (WEATHER[state.weather] ?? WEATHER.clear).dim;
  const lighting = roomLighting(day, dim, state.lamp);
  stage.style.setProperty('--light', lighting.brightness.toFixed(3));
  stage.style.setProperty('--warm', (state.lamp ? 0.16 : day * (minute < 540 || minute > 1020) ? 0.18 : 0.03).toFixed(3));
  stage.style.setProperty('--sun', (day * (state.weather === 'clear' ? 0.22 : 0)).toFixed(3));
  stage.style.setProperty('--lamp-glow', lighting.lampGlow.toFixed(3));
  stage.dataset.lamp = state.lamp ? 'on' : 'off';

  const lamp = document.querySelector('#wall-lamp');
  lamp.setAttribute('aria-pressed', String(state.lamp));
  lamp.setAttribute('aria-label', state.lamp ? (isEn ? 'Lamp Off' : '关灯') : (isEn ? 'Lamp On' : '开灯'));
  lamp.title = state.lamp ? (isEn ? 'Lamp Off' : '关灯') : (isEn ? 'Lamp On' : '开灯');
  syncDecorUI();
}

function setWeather(next) {
  state.weather = WEATHER[next] ? next : 'clear';
  for (const x of document.querySelectorAll('[data-weather]')) {
    x.setAttribute('aria-pressed', String(x.dataset.weather === state.weather));
  }
  stageBridge.setState({ weather: state.weather });
  updateUI();
}

function setDecor(next) {
  state.decor = CONFIRMED_HOLIDAYS.includes(next) ? next : normalizeHoliday(next);
  stageBridge.setState({ holiday: state.decor });
  updateUI();
}

window.setLivingRoomEnvironment = ({ weather, minute, decor, followClock } = {}) => {
  if (typeof followClock === 'boolean') {
    state.followClock = followClock;
    state.cycle = false;
    lastClockMinute = -1;
    document.querySelector('#local')?.setAttribute('aria-pressed', String(followClock));
  }
  if (Number.isFinite(Number(minute))) {
    state.followClock = false;
    state.cycle = false;
    state.minute = ((Number(minute) % 1440) + 1440) % 1440;
    document.querySelector('#local')?.setAttribute('aria-pressed', 'false');
  }
  if (weather && WEATHER[weather]) setWeather(weather);
  if (decor !== undefined) setDecor(decor);
  updateUI();
};

window.setHandheldTilt = (nx, ny, lift = 0) => {
  handheld.hasSensor = true;
  handheld.tx = Math.max(-1, Math.min(1, Number(nx) || 0));
  handheld.ty = Math.max(-1, Math.min(1, Number(ny) || 0));
  handheld.tz = Math.max(-1, Math.min(1, Number(lift) || 0));
  stageBridge.setTilt(handheld.tx, handheld.ty, handheld.tz);
};

window.addEventListener('deviceorientation', (e) => {
  if (reviewPanorama) return;
  if (e.gamma == null || e.beta == null) return;
  handheld.hasSensor = true;
  if (handheld.baseBeta === null) handheld.baseBeta = e.beta;
  else handheld.baseBeta += (e.beta - handheld.baseBeta) * 0.015;
  handheld.tx = Math.max(-1, Math.min(1, e.gamma / 22));
  handheld.ty = Math.max(-1, Math.min(1, (e.beta - handheld.baseBeta) / 18));
}, { passive: true });

window.addEventListener('devicemotion', (e) => {
  if (reviewPanorama) return;
  const acc = e.acceleration;
  if (!acc || acc.z == null) return;
  const pulse = Math.max(-1, Math.min(1, acc.z / 6.5));
  handheld.tz = Math.max(-1, Math.min(1, handheld.tz * 0.85 + pulse * 0.35));
}, { passive: true });

stage.addEventListener('pointermove', (e) => {
  if (reviewPanorama) return;
  if (handheld.hasSensor || e.pointerType === 'touch') return;
  const r = stage.getBoundingClientRect();
  if (!r.width || !r.height) return;
  handheld.tx = Math.max(-1, Math.min(1, (((e.clientX - r.left) / r.width) * 2 - 1) * 0.72));
  handheld.ty = Math.max(-1, Math.min(1, (((e.clientY - r.top) / r.height) * 2 - 1) * 0.72));
}, { passive: true });

stage.addEventListener('pointerleave', () => {
  if (handheld.hasSensor) return;
  handheld.tx = 0;
  handheld.ty = 0;
  handheld.tz = 0;
}, { passive: true });

new ResizeObserver(() => {
  syncStageAspect();
  weatherRenderer.resize();
}).observe(stage);
syncStageAspect();
weatherRenderer.resize();

function render(t) {
  if (last && state.cycle) {
    state.minute = (state.minute + Math.min(t - last, 100) * 0.08) % 1440;
    updateUI();
  } else if (state.followClock) {
    const d = new Date();
    const minute = d.getHours() * 60 + d.getMinutes();
    if (minute !== lastClockMinute) {
      lastClockMinute = minute;
      state.minute = minute;
      updateUI();
    }
  }
  last = t;

  if (!reducedMotion) {
    handheld.x += (handheld.tx - handheld.x) * 0.06;
    handheld.y += (handheld.ty - handheld.y) * 0.06;
    handheld.z += (handheld.tz - handheld.z) * 0.06;
    handheld.tz *= 0.94;
    stage.style.setProperty('--hx', handheld.x.toFixed(4));
    stage.style.setProperty('--hy', handheld.y.toFixed(4));
    stage.style.setProperty('--hz', handheld.z.toFixed(4));
  }

  if (!document.hidden) weatherRenderer.draw(t, state);
  requestAnimationFrame(render);
}

slider.addEventListener('input', () => {
  state.followClock = false;
  state.cycle = false;
  document.querySelector('#local').setAttribute('aria-pressed', 'false');
  document.querySelector('#cycle').textContent = '播放全天';
  state.minute = Number(slider.value);
  updateUI();
});

document.querySelector('#local').onclick = (e) => {
  state.followClock = true;
  state.cycle = false;
  lastClockMinute = -1;
  e.target.setAttribute('aria-pressed', 'true');
  document.querySelector('#cycle').textContent = '播放全天';
  updateUI();
};

document.querySelector('#cycle').onclick = (e) => {
  state.followClock = false;
  state.cycle = !state.cycle;
  document.querySelector('#local').setAttribute('aria-pressed', 'false');
  e.target.textContent = state.cycle ? '停止播放' : '播放全天';
};
document.querySelector('#local').setAttribute('aria-pressed', 'true');

for (const b of document.querySelectorAll('[data-weather]')) {
  b.addEventListener('click', () => setWeather(b.dataset.weather));
}
for (const b of document.querySelectorAll('[data-decor]')) {
  b.addEventListener('click', () => setDecor(b.dataset.decor));
}
for (const b of document.querySelectorAll('[data-action]')) {
  b.addEventListener('click', () => {
    state.action = b.dataset.action;
    if (girl) girl.dataset.action = state.action;
    for (const x of document.querySelectorAll('[data-action]')) {
      x.setAttribute('aria-pressed', String(x === b));
    }
  });
}

if (girl) {
  girl.dataset.action = 'idle';
  let tapTimer = null;
  girl.addEventListener('click', () => {
    clearTimeout(tapTimer);
    girl.dataset.action = 'talk';
    tapTimer = setTimeout(() => {
      girl.dataset.action = state.action || 'idle';
    }, 1200);
  });
}
document.querySelector('#wall-lamp').addEventListener('click', () => {
  state.lamp = !state.lamp;
  stageBridge.setState({ roomLampOn: state.lamp });
  updateUI();
});

updateUI();
initDiary();
window.__s6State = state;
if (reviewPanorama) {
  import('./room-v2/room.mjs?v=window1')
    .then(({ mountRoom }) => mountRoom(stage, { isEn, native: isNative }))
    .catch(error => {
      console.warn('R14 panorama unavailable, using the bundled room', error);
      requestAnimationFrame(render);
    });
} else {
  requestAnimationFrame(render);
}
