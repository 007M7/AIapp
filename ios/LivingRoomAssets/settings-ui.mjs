import {createProfileAvatar} from './profile-avatar.mjs';
import {accountGauge, batteryGauge, paintCompanionStatus, selectedFigure} from './core/companion-status.mjs';
import {attachEdgeSwipeBack} from './core/edge-swipe-back.mjs';

const COPY = {
  zh: {
    backRoom: '返回客厅',
    backSettings: '返回',
    settings: '设置',
    accountTitle: '账号',
    characterNameTitle: '角色称呼',
    lblUserName: '我的称呼',
    lblHerName: '角色称呼',
    lblEmail: '登录邮箱',
    lblBirth: '生日',
    badName: '请输入 1–10 个字符',
    save: '保存',
    saving: '保存中…',
    saved: '已保存',
    timeoutErr: '请求超时，请重试',
    saveFailed: '保存失败，请重试',
    gFigure: '我的手办',
    syncingDevices: '同步中…',
    connectTitle: '连接手办',
    addFigure: '添加新手办',
    setCurrentFigure: '设为当前手办',
    currentTag: '当前',
    figuresCount: (n) => `${n} 台`,
    figuresListTitle: '我的手办',
    disconnected: '未连接',
    connected: '已连接',
    batteryShort: '电量',
    gChat: '对话与额度',
    webSearch: '联网搜索',
    quotaLabel: '今日额度',
    quotaLeft: (p) => `今日剩余 ${p}%`,
    demoPreviewNote: '浏览器预览 · 以下为演示数据（非真实设备/接口回执）',
    demoSuffix: '（演示）',
    usingByok: '自有 Key',
    switchAccount: '切换账号',
    switchAccTitle: '切换账号',
    addOtherAccount: '登录其他账号',
    logout: '退出登录',
    loggedOutTip: '已退出当前会话',
    pairTitle: '连接手办',
    pair1Title: '按一下手办头部',
    pair1Sub: '听到提示音后继续',
    searchFigure: '搜索附近手办',
    bleScanning: '正在搜索…',
    bleScanningPill: '搜索中',
    bleFound: '已发现手办',
    bleFoundPill: '已发现',
    bleConnectedPill: '已连接',
    bleSkipNet: '跳过配网',
    next: '下一步',
    pair2Title: '连接网络',
    pair2Sub: '仅支持 2.4 GHz Wi-Fi 或个人热点',
    wifiPassLabel: '密码',
    wifiPassPh: '输入密码',
    ssidPh: '输入网络名称',
    badWifiSsid: '请输入网络名称',
    badWifiPass: '请输入密码',
    connectBtn: '连接',
    pair3Title: '连接完成',
    pairPendingTitle: '连接中',
    pairRetry: '重试',
    done: '完成',
    deviceTitle: '手办详情',
    deviceConn: '状态',
    deviceWifi: '网络',
    deviceBattery: '电量',
    deviceFw: '固件',
    switchWifi: '切换网络',
    unbind: '解除绑定',
    unbindDialogTitle: (name) => `解除绑定「${name}」？`,
    unbindLastBody: '解绑后将回到 meu，过往对话仍可查看。',
    unbindKeepBody: '解绑后将断开与当前账号的连接。',
    unbindCancel: '取消',
    unbindConfirm: '解除绑定',
    unbinding: '解绑中…',
    unbindFailed: '解绑失败，请重试',
    byokTitle: '对话与额度',
    byokActiveLabel: '已启用',
    byokModeTitle: '当前对话模式',
    byokPlatformMode: '平台额度',
    byokToggle: '自有 API Key',
    byokBaseUrlLabel: 'Base URL',
    byokBaseUrlPh: 'https://api.example.com/v1',
    byokFormatLabel: 'API 格式',
    byokKeyLabel: 'API Key',
    byokKeyPh: '输入 sk- 开头的密钥',
    byokKeySavedPh: '已保存，留空沿用',
    byokShowKey: '显示 API Key',
    byokHideKey: '隐藏 API Key',
    byokModelsLabel: '模型列表',
    byokAddModel: '添加模型',
    byokModelPh: '输入模型 ID，如 gpt-4o',
    byokAddConfirm: '添加',
    byokModelsEmpty: '当前没有配置模型，添加模型后可在聊天中使用。',
    byokRemoveModel: '移除模型',
    badBaseUrl: 'Base URL 需以 http:// 或 https:// 开头',
    badKey: '请检查 DeepSeek Key 是否完整',
    byokSave: '验证并启用',
    byokChecking: '验证中…',
    byokUsePlatform: '改用平台额度',
    byokFailed: '配置验证失败，请检查后重试',
    yourKeyTag: '自有 Key',
    connectedIdle: '已连接 · 待机中',
    notSet: '未设置',
  },
  en: {
    backRoom: 'Back to living room',
    backSettings: 'Back',
    settings: 'Settings',
    accountTitle: 'Account',
    characterNameTitle: 'Companion Name',
    lblUserName: 'Your Name',
    lblHerName: 'Companion Name',
    lblEmail: 'Email',
    lblBirth: 'Birthday',
    badName: 'Enter 1–10 characters',
    save: 'Save',
    saving: 'Saving…',
    saved: 'Saved',
    timeoutErr: 'Timed out. Please retry.',
    saveFailed: 'Save failed. Please retry.',
    gFigure: 'My Figures',
    syncingDevices: 'Syncing…',
    connectTitle: 'Connect Figure',
    addFigure: 'Add New Figure',
    setCurrentFigure: 'Set as Current',
    currentTag: 'Current',
    figuresCount: (n) => `${n} bound`,
    figuresListTitle: 'My Figures',
    disconnected: 'Disconnected',
    connected: 'Connected',
    batteryShort: 'Battery',
    gChat: 'Chat & Usage',
    webSearch: 'Web Search',
    quotaLabel: 'Daily Quota',
    quotaLeft: (p) => `${p}% left today`,
    demoPreviewNote: 'Browser preview · demo data only (not real device/API receipts)',
    demoSuffix: ' · demo',
    usingByok: 'Your Key',
    switchAccount: 'Switch Account',
    switchAccTitle: 'Switch Account',
    addOtherAccount: 'Sign In Another Account',
    logout: 'Log Out',
    loggedOutTip: 'Signed out',
    pairTitle: 'Connect Figure',
    pair1Title: "Press the figure's head",
    pair1Sub: 'Continue after the chime',
    searchFigure: 'Find Nearby Figure',
    bleScanning: 'Searching…',
    bleScanningPill: 'Searching',
    bleFound: 'Figure Found',
    bleFoundPill: 'Found',
    bleConnectedPill: 'Connected',
    bleSkipNet: 'Skip Wi-Fi Setup',
    next: 'Next',
    pair2Title: 'Connect Wi-Fi',
    pair2Sub: '2.4 GHz Wi-Fi or personal hotspot only',
    wifiPassLabel: 'Password',
    wifiPassPh: 'Enter password',
    ssidPh: 'Network name',
    badWifiSsid: 'Enter network name',
    badWifiPass: 'Enter password',
    connectBtn: 'Connect',
    pair3Title: 'Connected',
    pairPendingTitle: 'Connecting',
    pairRetry: 'Retry',
    done: 'Done',
    deviceTitle: 'Figure Details',
    deviceConn: 'Status',
    deviceWifi: 'Wi-Fi',
    deviceBattery: 'Battery',
    deviceFw: 'Firmware',
    switchWifi: 'Switch Wi-Fi',
    unbind: 'Unbind',
    unbindDialogTitle: (name) => `Unbind "${name}"?`,
    unbindLastBody: 'The room will return to meu. Past chats stay readable.',
    unbindKeepBody: 'This figure will be disconnected from your account.',
    unbindCancel: 'Cancel',
    unbindConfirm: 'Unbind',
    unbinding: 'Unbinding…',
    unbindFailed: 'Unbind failed. Please retry.',
    byokTitle: 'Chat & Usage',
    byokActiveLabel: 'Active',
    byokModeTitle: 'Current Mode',
    byokPlatformMode: 'Platform',
    byokToggle: 'Own API Key',
    byokBaseUrlLabel: 'Base URL',
    byokBaseUrlPh: 'https://api.example.com/v1',
    byokFormatLabel: 'API Format',
    byokKeyLabel: 'API Key',
    byokKeyPh: 'Enter key (sk-…)',
    byokKeySavedPh: 'Saved on this phone',
    byokShowKey: 'Show API Key',
    byokHideKey: 'Hide API Key',
    byokModelsLabel: 'Models',
    byokAddModel: 'Add Model',
    byokModelPh: 'Model ID, e.g. gpt-4o',
    byokAddConfirm: 'Add',
    byokModelsEmpty: 'No models configured. Add a model to use in chat.',
    byokRemoveModel: 'Remove model',
    badBaseUrl: 'Base URL must start with http:// or https://',
    badKey: 'Check your DeepSeek key and try again',
    byokSave: 'Verify and enable',
    byokChecking: 'Verifying…',
    byokUsePlatform: 'Use Platform Quota',
    byokFailed: 'Verification failed. Please retry.',
    yourKeyTag: 'Your Key',
    connectedIdle: 'Connected',
    notSet: 'Not set',
  },
};

// D1. P2 controls remain available in source but cannot be enabled by an account payload.
const multiProvider = false;
const deepSeekKey = /^sk-[A-Za-z0-9]{20,100}$/;
const BYOK_FORMATS = [
  { value: 'openai-chat', label: 'OpenAI Chat (/v1/chat/completions)' },
  { value: 'anthropic-messages', label: 'Anthropic Messages (/v1/messages)' },
  { value: 'openai-responses', label: 'OpenAI Responses (/v1/responses)' },
  { value: 'gemini', label: 'Google Gemini (/v1beta/models)' },
];

// Unified stroke icons matching preview/chat-air/icons.mjs.
const ICONS = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15.2 4.2-7.8 7.8 7.8 7.8"/></svg>',
  chev: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7.5 4.5 5.5 5.5-5.5 5.5"/></svg>',
  chevDown: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 7.5 5 5 5-5"/></svg>',
  // Friendly rounded meu silhouette for "我的手办 / 连接手办"
  figure: '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 7.05c-2.8-2.35-6.25-1.96-8.44.5C3.85 10.6 2.4 15.24 2.28 19.5c-.15 5.36 6.13 6.7 8.34 1.55.64-.26.72 3.49 4.3 3.49 3.8 0 3.94-3.75 4.55-3.5 2.26 5.12 8.67 3.9 8.2-1.85-.38-4.5-1.6-8.61-4.3-11.65C21.05 5.03 17.72 4.81 15 7.05Z"/><g fill="currentColor" stroke="none"><ellipse cx="11.86" cy="14.5" rx="1.4" ry="2.05"/><ellipse cx="18.25" cy="14.5" rx="1.4" ry="2.05"/></g></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5c1.25 4.25 4.25 7.25 8.5 8.5-4.25 1.25-7.25 4.25-8.5 8.5-1.25-4.25-4.25-7.25-8.5-8.5 4.25-1.25 7.25-4.25 8.5-8.5Z"/></svg>',
  sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 6h13a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 3v-3H5.5A2.5 2.5 0 0 1 3 15.5v-7A2.5 2.5 0 0 1 5.5 6Z"/><path d="M8.5 11.2h7M8.5 14.2h4.2"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.9 5.8A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17.2 17.2 0 0 1-3.1 3.9M6.2 7.5A17.8 17.8 0 0 0 2.5 12S6 18.5 12 18.5c1.5 0 2.9-.35 4.1-.95"/><path d="M10.1 10.1a2.8 2.8 0 0 0 3.8 3.8"/><path d="m3.5 3.5 17 17"/></svg>',
  plus: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 4.5v11M4.5 10h11"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg>',
  check: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4.5 10.2 3.7 3.7 7.3-7.4"/></svg>',
  close: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m5.5 5.5 9 9m0-9-9 9"/></svg>',
};

function maskEmail(raw) {
  const clean = (raw || '').trim();
  if (!clean.includes('@')) return clean || '--';
  const [local, domain] = clean.split('@');
  const head = local.slice(0, 1) || 'u';
  return `${head}***@${domain || 'aimeu.app'}`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icoCircle(key) {
  const span = el('span', 'settings-ico-circle');
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = ICONS[key] || '';
  return span;
}

function chevron() {
  const span = el('span', 'settings-chevron');
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = ICONS.chev;
  return span;
}

function makeSwitch(checked, labelText, onChange) {
  const wrap = el('label', 'ios-switch');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = !!checked;
  input.setAttribute('aria-label', labelText);
  const track = el('span', 'ios-switch-track');
  input.addEventListener('change', () => onChange(input.checked, input));
  wrap.append(input, track);
  return wrap;
}

let reqSeq = 0;
function nextReqId(prefix) {
  reqSeq += 1;
  return `${prefix}-${Date.now()}-${reqSeq}`;
}

function resolveCharOfFigure(fig) {
  const cid = String(fig?.characterId || fig?.character_id || '').trim();
  if (cid === 'meu' || cid === 'xiaojing') return cid;
  return 'xiaojing';
}

function sanitizeModelsList(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const clean = String(item || '').trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

export function initSettings({ stage, dock, toggle, isEn, setExpanded, motion }) {
  const t = isEn ? COPY.en : COPY.zh;
  const params = new URLSearchParams(location.search);
  const isNative = window.nativePilot === true;
  const nativeSend = (type, extras = {}) => {
    if (isNative) window.webkit?.messageHandlers?.pilot?.postMessage({ type, ...extras });
  };

  // Demo/preview values are ONLY for the standalone HTML preview (`nativePilot !== true`).
  const demo = !isNative;
  const demoSuffix = demo ? t.demoSuffix : '';
  const rawCharacterId = (params.get('character') || '').trim();
  const initialCharacterId = rawCharacterId === 'xiaojing' ? 'xiaojing' : 'meu';
  const defaultFigureName = initialCharacterId === 'xiaojing' ? (isEn ? 'Xiaojing' : '小鲸') : 'meu';
  const rawEmail = (params.get('email') || '').trim();
  const initUserName = (params.get('name') || '').trim();
  const demoEmail = demo ? rawEmail || 'beta@aimeu.app' : rawEmail;
  const demoUser = demo ? initUserName || (isEn ? 'Friend' : '小明') : initUserName;
  const demoBirth = demo ? (params.get('birth') || '').trim() || '2000-01-01' : (params.get('birth') || '').trim();
  const state = {
    accountId: demo ? 'preview' : '',
    characterId: initialCharacterId,
    activeFigureId: null,
    herName: defaultFigureName,
    userName: demoUser,
    email: maskEmail(demoEmail),
    birth: demoBirth,
    devicesLoading: false,
    accounts: demo
      ? [
          { email: demoEmail, name: demoUser, active: true },
          { email: demoEmail === 'work@aimeu.app' ? 'home@aimeu.app' : 'work@aimeu.app', name: isEn ? 'Star' : '小星', active: false },
        ]
      : [{ email: demoEmail, name: demoUser, active: true }],
    figures: demo && params.get('connected') === '1'
      ? [{ id: 'AIFIG-01', name: defaultFigureName, characterId: 'xiaojing', wifiSsid: 'Home-WiFi', batteryText: '92%', firmware: '0.5.20', online: true, demo: true }]
      : [],
    webSearch: true,
    usage: demo
      ? { leftRatio: 0.92, grade: 'full', byokActive: false, byokHasKey: false, byokBaseUrl: '', byokFormat: 'openai-chat', byokModels: [], byokActiveModel: '' }
      : { leftRatio: null, grade: null, byokActive: false, byokHasKey: false, byokBaseUrl: '', byokFormat: 'openai-chat', byokModels: [], byokActiveModel: '' },
    pairing: { bleConnected: false, scanning: false, found: [], deviceName: '', ssid: '', wifiReady: false, accountBound: false, serviceReady: false, firmware: '', message: '', pendingSsid: '' },
    activeView: 'main',
    pairStep: 1,
    pairMode: 'add',
    editingFigureId: null,
    bleFound: false,
  };

  const pending = new Map();
  function waitForReceipt(action, reqId, onResult, timeoutMs = 25000) {
    const timer = setTimeout(() => {
      if (!pending.has(reqId)) return;
      pending.delete(reqId);
      onResult({ ok: false, action, reqId, error: t.timeoutErr, timeout: true });
    }, timeoutMs);
    pending.set(reqId, { action, timer, onResult });
  }
  function clearAllPending() {
    for (const entry of pending.values()) clearTimeout(entry.timer);
    pending.clear();
  }

  window.receiveSettingsActionResult = (res) => {
    if (!res || typeof res !== 'object') return;
    const reqId = String(res.reqId || '');
    const entry = reqId ? pending.get(reqId) : null;
    if (!entry || (res.action && res.action !== entry.action)) return;
    clearTimeout(entry.timer);
    pending.delete(reqId);
    entry.onResult(res);
  };

  const quotaPct = () => {
    const reading = accountGauge(state.usage);
    return reading.isKnown ? reading.widthPct : null;
  };
  const quotaText = () => {
    if (state.usage.byokActive) return t.yourKeyTag;
    const p = quotaPct();
    if (p === null) return '--';
    const pctText = state.usage.grade === 'blocked' ? '0%' : `${p}%`;
    return demo ? `${pctText}${demoSuffix}` : pctText;
  };
  const batteryTextOf = fig => batteryGauge(fig).text;
  const figureState = fig => fig?.online ? t.connected : fig?.reportedOnline ? (isEn ? 'Online' : '在线') : t.disconnected;
  const figureSummary = fig => {
    const battery = batteryGauge(fig);
    return figureState(fig) + (battery.isKnown ? ' · ' + battery.text + (fig.demo ? demoSuffix : '') : '');
  };
  const findFigure = (id) => state.figures.find((f) => f.id === id) || null;
  const activeFigure = () => selectedFigure(state.figures, state.activeFigureId);
  const isAnyConnected = () => state.figures.some((f) => f.online || f.reportedOnline);
  const countSameCharFigures = (fig) => {
    const cid = resolveCharOfFigure(fig);
    return state.figures.filter((f) => resolveCharOfFigure(f) === cid).length;
  };
  // When multiple figures are bound and the active companion is a figure, show that figure's own nickname.
  const activeDisplayName = () => {
    if (state.characterId === 'xiaojing') {
      const fig = activeFigure();
      if (fig?.name) return fig.name;
    }
    return state.herName;
  };

  const assetBase = new URL('./', import.meta.url).href;
  const assetUrl = (rel) => new URL(rel, assetBase).href;

  function companionFace(charId, sizeCls = 'sm', onlineState = null) {
    const isMeu = charId === 'meu';
    const wrap = el('span', `settings-face ${sizeCls} ${isMeu ? 'is-meu' : 'is-figure'}`);
    wrap.setAttribute('aria-hidden', 'true');
    const clip = el('span', 'settings-face-clip');
    const img = document.createElement('img');
    img.src = assetUrl(isMeu ? 'meu/room/000.webp' : 'media/express/000.webp');
    img.alt = '';
    clip.append(img);
    wrap.append(clip);
    if (onlineState !== null) {
      wrap.append(el('span', `settings-face-dot${onlineState ? ' is-on' : ''}`));
    }
    return wrap;
  }

  const settingsPage = el('section', 'pilot-settings');
  settingsPage.hidden = true;
  settingsPage.setAttribute('aria-label', t.settings);

  const topHeader = el('div', 'pilot-settings-top');
  const backBtn = el('button', 'pilot-settings-back');
  backBtn.type = 'button';
  backBtn.innerHTML = ICONS.back;
  backBtn.setAttribute('aria-label', t.backRoom);
  topHeader.append(backBtn, el('strong', '', t.settings), el('span'));

  const scrollBody = el('div', 'settings-scroll');
  const subOverlay = el('section', 'settings-subpage');
  subOverlay.hidden = true;
  const dialogLayer = el('div', 'settings-dialog-layer');
  dialogLayer.hidden = true;
  settingsPage.append(topHeader, scrollBody, subOverlay, dialogLayer);
  stage.append(settingsPage);
  const portrait = createProfileAvatar({stage, settingsPage, isEn});
  const portraitAccount = () => demo ? 'preview:' + Math.max(0, state.accounts.findIndex(a => a.active)) : state.accountId;
  portrait.selectAccount(portraitAccount());

  function closeDialog() {
    portrait.close();
    dialogLayer.hidden = true;
    dialogLayer.replaceChildren();
  }

  function openUnbindDialog(fig, onRemoved) {
    dialogLayer.replaceChildren();
    const dim = el('div', 'settings-dialog-dim');
    const alert = el('div', 'settings-alert');
    alert.setAttribute('role', 'alertdialog');
    alert.setAttribute('aria-modal', 'true');
    const titleId = 'unbind-dialog-title';
    const title = el('h2', '', t.unbindDialogTitle(fig.name));
    title.id = titleId;
    alert.setAttribute('aria-labelledby', titleId);

    const isLastOfChar = countSameCharFigures(fig) <= 1;
    const desc = el('p', '', isLastOfChar ? t.unbindLastBody : t.unbindKeepBody);
    const status = el('p', 'settings-status err');
    status.setAttribute('role', 'status');
    status.hidden = true;

    const choices = el('div', 'settings-dialog-choices');
    const cancelBtn = el('button', '', t.unbindCancel);
    cancelBtn.type = 'button';
    const confirmBtn = el('button', 'danger', t.unbindConfirm);
    confirmBtn.type = 'button';

    let inFlight = false;
    cancelBtn.addEventListener('click', () => { if (!inFlight) closeDialog(); });
    dim.addEventListener('click', () => { if (!inFlight) closeDialog(); });
    confirmBtn.addEventListener('click', () => {
      if (inFlight) return;
      if (!isNative) {
        state.figures = state.figures.filter((f) => f.id !== fig.id);
        closeDialog();
        syncLivingRoom();
        onRemoved?.();
        return;
      }
      inFlight = true;
      status.hidden = true;
      confirmBtn.disabled = true;
      cancelBtn.disabled = true;
      confirmBtn.textContent = t.unbinding;
      const reqId = nextReqId('unbind');
      waitForReceipt('device-unbind', reqId, (res) => {
        inFlight = false;
        confirmBtn.disabled = false;
        cancelBtn.disabled = false;
        confirmBtn.textContent = t.unbindConfirm;
        if (res.ok) {
          closeDialog();
          syncLivingRoom();
          onRemoved?.();
        } else {
          status.hidden = false;
          status.textContent = res.error || t.unbindFailed;
        }
      });
      nativeSend('device-unbind', { reqId, deviceId: fig.id });
    });

    choices.append(cancelBtn, confirmBtn);
    alert.append(title, desc, status, choices);
    dialogLayer.append(dim, alert);
    dialogLayer.hidden = false;
    cancelBtn.focus();
  }

  function syncLivingRoom() {
    portrait.selectAccount(portraitAccount());
    const first = activeFigure();
    const online = isAnyConnected();
    const statusEl = document.querySelector('.figure-status');
    const homeStatus = document.querySelector('.pilot-home-status');
    if (!isNative && statusEl && homeStatus) {
      statusEl.classList.toggle('is-connected', online);
      homeStatus.textContent = online ? t.connectedIdle : t.disconnected;
    }
    paintCompanionStatus(statusEl, first, state.usage, isEn, t.yourKeyTag, state.herName);
    const chatStrong = document.querySelector('.chat-person strong');
    if (chatStrong && !isNative) chatStrong.textContent = activeDisplayName();
    const liveBadge = settingsPage.querySelector('.live-device-state');
    if (liveBadge && state.figures.length <= 1) {
      liveBadge.textContent = figureSummary(first);
    }
  }

  // Opening the panel requests a fresh list, without negotiating a BLE connection.
  let lastRefresh = -Infinity;
  function refreshBoundDevices() {
    if (isNative && state.figures.length && performance.now() - lastRefresh >= 15000) {
      lastRefresh = performance.now();
      nativeSend('refresh-devices', { passive: true });
    }
  }
  stage.querySelector('.status-avatar')?.addEventListener('click', e => {
    if (e.currentTarget.getAttribute('aria-expanded') === 'true') refreshBoundDevices();
  });

  let bleTimer = null;
  let wifiTimer = null;

  function makeSubHeader(titleText, onBack) {
    const bar = el('div', 'sub-top');
    const btn = el('button', 'pilot-settings-back');
    btn.type = 'button';
    btn.innerHTML = ICONS.back;
    btn.setAttribute('aria-label', t.backSettings);
    btn.addEventListener('click', onBack);
    bar.append(btn, el('strong', '', titleText), el('span'));
    return bar;
  }

  function makeSubContainer() {
    const scroll = el('div', 'settings-scroll');
    const inner = el('div', 'settings-inner');
    scroll.append(inner);
    return { scroll, inner };
  }

  function closeSubPage() {
    clearTimeout(bleTimer);
    clearTimeout(wifiTimer);
    closeDialog();
    state.activeView = 'main';
    state.editingFigureId = null;
    subOverlay.hidden = true;
    subOverlay.replaceChildren();
    renderMain();
  }

  // Top Account Interactive Card -> converges user name, email, birthday, switch account, logout.
  function openAccountSub() {
    state.activeView = 'account';
    subOverlay.hidden = false;
    subOverlay.replaceChildren();
    subOverlay.append(makeSubHeader(t.accountTitle, closeSubPage));

    const { scroll, inner } = makeSubContainer();
    const hero = el('div', 'settings-sub-hero');
    const initial = (state.userName || state.email || 'U').trim().slice(0, 1).toUpperCase();
    hero.append(
      portrait.avatarButton(initial, true),
      el('strong', '', state.userName || t.notSet),
      el('small', '', state.email || '--'),
    );

    const card = el('div', 'settings-card');

    const uWrap = el('label', 'settings-field');
    uWrap.append(el('span', 'settings-field-lbl', t.lblUserName));
    const uInp = document.createElement('input');
    uInp.type = 'text';
    uInp.maxLength = 10;
    uInp.value = state.userName;
    uWrap.append(uInp);

    const emailRow = el('div', 'settings-row static');
    emailRow.append(el('span', 'settings-row-title', t.lblEmail), el('span', 'settings-row-val', state.email || '--'));

    const birthRow = el('div', 'settings-row static');
    birthRow.append(el('span', 'settings-row-title', t.lblBirth), el('span', 'settings-row-val', state.birth || '--'));

    card.append(uWrap, emailRow, birthRow);

    const statusMsg = el('p', 'settings-status');
    statusMsg.setAttribute('role', 'status');
    statusMsg.hidden = true;

    const saveBtn = el('button', 'btn-glass-ios', t.save);
    saveBtn.type = 'button';
    let saving = false;
    saveBtn.addEventListener('click', () => {
      if (saving) return;
      const nu = uInp.value.trim();
      if (!nu || nu.length > 10) {
        statusMsg.hidden = false;
        statusMsg.className = 'settings-status err';
        statusMsg.textContent = t.badName;
        return;
      }
      if (!isNative) {
        state.userName = nu;
        syncLivingRoom();
        statusMsg.hidden = false;
        statusMsg.className = 'settings-status';
        statusMsg.textContent = t.saved;
        setTimeout(() => { if (state.activeView === 'account') closeSubPage(); }, 260);
        return;
      }
      saving = true;
      uInp.disabled = true;
      saveBtn.disabled = true;
      saveBtn.textContent = t.saving;
      statusMsg.hidden = true;
      const reqId = nextReqId('profile');
      waitForReceipt('settings-patch', reqId, (res) => {
        saving = false;
        uInp.disabled = false;
        saveBtn.disabled = false;
        saveBtn.textContent = t.save;
        if (res.ok) {
          state.userName = nu;
          syncLivingRoom();
          statusMsg.hidden = false;
          statusMsg.className = 'settings-status';
          statusMsg.textContent = t.saved;
          setTimeout(() => { if (state.activeView === 'account') closeSubPage(); }, 260);
        } else {
          statusMsg.hidden = false;
          statusMsg.className = 'settings-status err';
          statusMsg.textContent = res.error || t.saveFailed;
        }
      });
      nativeSend('settings-patch', { reqId, user_name: nu });
    });

    const accActions = el('div', 'settings-card');
    const switchRow = el('button', 'settings-row');
    switchRow.type = 'button';
    switchRow.append(el('span', 'settings-row-title', t.switchAccount), chevron());
    switchRow.addEventListener('click', openSwitchAccountSub);

    const logoutRow = el('button', 'settings-row danger');
    logoutRow.type = 'button';
    logoutRow.append(el('span', 'settings-row-title', t.logout));
    logoutRow.addEventListener('click', () => {
      nativeSend('logout');
      if (window.parent && window.parent !== window) {
        closeAll();
        window.parent.postMessage({ type: 'aimeu-auth', action: 'logout' }, '*');
      } else {
        statusMsg.hidden = false;
        statusMsg.className = 'settings-status info center';
        statusMsg.textContent = t.loggedOutTip;
      }
    });
    accActions.append(switchRow, logoutRow);

    inner.append(hero, card, statusMsg, saveBtn, accActions);
    subOverlay.append(scroll);
  }

  // Independent nickname editor — supports per-figure renaming when `target.deviceId` is provided.
  function openCharacterNameSub(target = null) {
    const isFigTarget = Boolean(target?.deviceId);
    const targetDeviceId = isFigTarget ? target.deviceId : (state.characterId === 'xiaojing' ? (activeFigure()?.id || null) : null);
    const targetChar = target?.characterId || state.characterId;
    const initialVal = target?.currentName || activeDisplayName();
    const backFn = isFigTarget ? () => openDeviceSub(target.deviceId) : closeSubPage;

    state.activeView = 'characterName';
    subOverlay.hidden = false;
    subOverlay.replaceChildren();
    subOverlay.append(makeSubHeader(t.characterNameTitle, backFn));

    const { scroll, inner } = makeSubContainer();
    const hero = el('div', 'settings-sub-hero');
    hero.append(companionFace(targetChar, 'xl'), el('strong', '', initialVal));

    const card = el('div', 'settings-card');
    const hWrap = el('label', 'settings-field');
    hWrap.append(el('span', 'settings-field-lbl', t.lblHerName));
    const hInp = document.createElement('input');
    hInp.type = 'text';
    hInp.maxLength = 10;
    hInp.value = initialVal;
    hWrap.append(hInp);
    card.append(hWrap);

    const statusMsg = el('p', 'settings-status');
    statusMsg.setAttribute('role', 'status');
    statusMsg.hidden = true;

    const saveBtn = el('button', 'btn-glass-ios', t.save);
    saveBtn.type = 'button';
    let saving = false;
    saveBtn.addEventListener('click', () => {
      if (saving) return;
      const nh = hInp.value.trim();
      if (!nh || nh.length > 10) {
        statusMsg.hidden = false;
        statusMsg.className = 'settings-status err';
        statusMsg.textContent = t.badName;
        return;
      }
      if (!isNative) {
        if (targetDeviceId) {
          state.figures = state.figures.map((f) => (f.id === targetDeviceId ? { ...f, name: nh } : f));
        } else {
          state.herName = nh;
        }
        syncLivingRoom();
        statusMsg.hidden = false;
        statusMsg.className = 'settings-status';
        statusMsg.textContent = t.saved;
        setTimeout(() => { if (state.activeView === 'characterName') backFn(); }, 260);
        return;
      }
      saving = true;
      hInp.disabled = true;
      saveBtn.disabled = true;
      saveBtn.textContent = t.saving;
      statusMsg.hidden = true;
      const reqId = nextReqId('char-name');
      waitForReceipt('settings-patch', reqId, (res) => {
        saving = false;
        hInp.disabled = false;
        saveBtn.disabled = false;
        saveBtn.textContent = t.save;
        if (res.ok) {
          if (targetDeviceId) {
            state.figures = state.figures.map((f) => (f.id === targetDeviceId ? { ...f, name: nh } : f));
          } else if (state.characterId === targetChar) {
            state.herName = nh;
          }
          syncLivingRoom();
          statusMsg.hidden = false;
          statusMsg.className = 'settings-status';
          statusMsg.textContent = t.saved;
          setTimeout(() => { if (state.activeView === 'characterName') backFn(); }, 260);
        } else {
          statusMsg.hidden = false;
          statusMsg.className = 'settings-status err';
          statusMsg.textContent = res.error || t.saveFailed;
        }
      });
      const payload = { reqId, character_id: targetChar, her_name: nh };
      if (targetDeviceId) payload.device_id = targetDeviceId;
      nativeSend('settings-patch', payload);
    });

    inner.append(hero, card, statusMsg, saveBtn);
    subOverlay.append(scroll);
    hInp.focus();
  }

  function openFiguresListSub() {
    state.activeView = 'figuresList';
    subOverlay.hidden = false;
    subOverlay.replaceChildren();
    subOverlay.append(makeSubHeader(t.figuresListTitle, closeSubPage));

    const current = activeFigure();
    const { scroll, inner } = makeSubContainer();
    const card = el('div', 'settings-card');
    state.figures.forEach((fig) => {
      const btn = el('button', 'fig-item');
      btn.type = 'button';
      const face = companionFace(resolveCharOfFigure(fig), 'lg', batteryGauge(fig).online);
      const copy = el('span', 'settings-device-copy');
      const netLabel = fig.wifiSsid ? (fig.wifiSsid === 'iPhone' ? 'iPhone' : fig.wifiSsid) : '--';
      copy.append(
        el('strong', '', fig.name),
        el('small', '', `${netLabel} · ${t.batteryShort} ${batteryTextOf(fig)}${fig.demo ? demoSuffix : ''}`),
      );
      btn.append(face, copy);
      if (current && fig.id === current.id) {
        btn.append(el('span', 'settings-pill is-cur', t.currentTag));
      }
      const statePill = el('span', `settings-pill${batteryGauge(fig).online ? ' is-ok' : ''}`, figureState(fig));
      btn.append(statePill, chevron());
      btn.addEventListener('click', () => openDeviceSub(fig.id));
      card.append(btn);
    });

    const addBtn = el('button', 'btn-glass-ios secondary', t.addFigure);
    addBtn.type = 'button';
    addBtn.addEventListener('click', () => openPairSub(1, 'add'));

    inner.append(card, addBtn);
    subOverlay.append(scroll);
  }

  function openPairSub(startStep = 1, mode = 'add', targetId = null) {
    state.activeView = 'pair';
    state.pairStep = startStep;
    state.pairMode = mode;
    state.editingFigureId = targetId;
    state.bleFound = state.pairing.bleConnected || startStep > 1;
    subOverlay.hidden = false;
    renderPairSub();
  }

  function renderPairSub() {
    clearTimeout(bleTimer);
    clearTimeout(wifiTimer);
    const pw0 = state.pairing;
    state.pairSig = JSON.stringify([state.pairStep, pw0.bleConnected, pw0.scanning, pw0.found, pw0.ssid, pw0.wifiReady, pw0.message, pw0.firmware, pw0.serviceReady]);
    subOverlay.replaceChildren();
    const editingFig = state.editingFigureId ? findFigure(state.editingFigureId) : null;
    const backFn = state.pairMode === 'switchWifi' && editingFig
      ? () => openDeviceSub(editingFig.id)
      : (state.pairMode === 'add' && state.figures.length > 1 ? openFiguresListSub : closeSubPage);
    subOverlay.append(makeSubHeader(state.pairMode === 'switchWifi' ? t.switchWifi : t.pairTitle, backFn));
    const L = (zh, en) => (isEn ? en : zh);
    const pairing = state.pairing;

    const { scroll, inner } = makeSubContainer();
    if (state.pairStep === 1) {
      const hero = el('div', 'pair-hero');
      const img = document.createElement('img');
      img.src = assetUrl('assets/xiaojing-s5-fists-hd.png');
      img.alt = '';
      hero.append(img);

      const found = pairing.bleConnected || state.bleFound;
      const bleCard = el('button', 's-ble-card');
      bleCard.type = 'button';
      const bleId = el('span', '', pairing.bleConnected
        ? (pairing.deviceName || t.bleFound)
        : (found ? t.bleFound : (pairing.scanning ? t.bleScanning : t.searchFigure)));
      const blePill = el('span', `s-ble-pill${found ? ' found' : ''}`, pairing.bleConnected ? t.bleConnectedPill : (found ? t.bleFoundPill : (pairing.scanning ? t.bleScanningPill : L('搜索', 'Search'))));
      bleCard.append(bleId, blePill);

      const nextBtn = el('button', 'btn-glass-ios', t.next);
      nextBtn.type = 'button';
      nextBtn.disabled = isNative ? !pairing.bleConnected : !found;

      const markFound = () => {
        state.bleFound = true;
        bleId.textContent = t.bleFound;
        blePill.textContent = t.bleFoundPill;
        blePill.classList.add('found');
        nextBtn.disabled = false;
      };
      bleCard.addEventListener('click', () => {
        if (isNative) { nativeSend('ble-scan'); return; }
        if (!state.bleFound) bleTimer = setTimeout(markFound, motion.matches ? 80 : 500);
      });

      const foundList = el('div', 's-wifi-list');
      const discovered = Array.isArray(pairing.found) ? pairing.found : [];
      if (isNative && !pairing.bleConnected && discovered.length > 0) {
        discovered.forEach((dev) => {
          const row = el('button', 's-wifi-row');
          row.type = 'button';
          row.append(el('span', '', dev.name || L('手办', 'Figure')), el('span', 'settings-pill', L('连接', 'Connect')));
          row.addEventListener('click', () => nativeSend('ble-connect', { id: dev.id }));
          foundList.append(row);
        });
      } else {
        foundList.hidden = true;
      }

      nextBtn.addEventListener('click', () => {
        if (isNative && !pairing.bleConnected) return;
        state.pairStep = (state.pairMode === 'add' && pairing.bleConnected && pairing.wifiReady) ? 3 : 2;
        renderPairSub();
      });

      inner.append(hero, el('h2', 'pair-title', t.pair1Title), el('p', 'pair-sub', t.pair1Sub), bleCard, foundList, nextBtn);
      if (pairing.bleConnected && pairing.wifiReady && state.pairMode === 'add') {
        const skipBtn = el('button', 'btn-link-muted', t.bleSkipNet);
        skipBtn.type = 'button';
        skipBtn.addEventListener('click', () => { state.pairStep = 3; renderPairSub(); });
        inner.append(skipBtn);
      }
    } else if (state.pairStep === 2) {
      const passCard = el('div', 'settings-card');
      const ssidWrap = el('label', 'settings-field');
      ssidWrap.append(el('span', 'settings-field-lbl', L('网络名称', 'Network')));
      const ssidInp = document.createElement('input');
      ssidInp.type = 'text';
      ssidInp.autocomplete = 'off';
      ssidInp.placeholder = t.ssidPh;
      ssidInp.value = isNative ? (editingFig?.wifiSsid && /^[\x20-\x7e]+$/.test(editingFig.wifiSsid) ? editingFig.wifiSsid : '') : (editingFig?.wifiSsid || 'Home-WiFi');
      ssidWrap.append(ssidInp);

      const passWrap = el('label', 'settings-field');
      passWrap.append(el('span', 'settings-field-lbl', t.wifiPassLabel));
      const passInp = document.createElement('input');
      passInp.type = 'password';
      passInp.value = isNative ? '' : '••••••••';
      passInp.placeholder = t.wifiPassPh;
      passWrap.append(passInp);
      passCard.append(ssidWrap, passWrap);

      const err = el('p', 'settings-status');
      err.setAttribute('role', 'status');
      err.hidden = true;
      const connBtn = el('button', 'btn-glass-ios', t.connectBtn);
      connBtn.type = 'button';
      connBtn.addEventListener('click', () => {
        const ssid = ssidInp.value.trim();
        const pwd = passInp.value;
        if (!ssid) {
          err.hidden = false; err.className = 'settings-status err'; err.textContent = t.badWifiSsid; return;
        }
        if (!pwd.trim()) {
          err.hidden = false; err.className = 'settings-status err'; err.textContent = t.badWifiPass; return;
        }
        if (!isNative) {
          if (state.pairMode === 'switchWifi' && editingFig) {
            state.figures = state.figures.map((f) => (f.id === editingFig.id ? { ...f, wifiSsid: ssid, online: true } : f));
            syncLivingRoom();
            openDeviceSub(editingFig.id);
            return;
          }
          state.figures.push({ id: `DEMO-${state.figures.length + 1}`, name: state.herName, characterId: 'xiaojing', wifiSsid: ssid, batteryText: '--', firmware: '--', online: true });
          syncLivingRoom();
          state.pairStep = 3;
          renderPairSub();
          return;
        }
        err.hidden = false; err.className = 'settings-status info'; err.textContent = L('连接中…', 'Connecting…');
        state.pairing.pendingSsid = ssid;
        nativeSend('wifi-connect', { deviceId: editingFig?.id || state.figures[0]?.id || '', ssid, password: pwd });
      });
      inner.append(el('h2', 'pair-title', t.pair2Title), el('p', 'pair-sub', t.pair2Sub), passCard, err, connBtn);
    } else {
      const bleOk = isNative ? pairing.bleConnected : true;
      const wifiOk = isNative ? pairing.wifiReady : true;
      const boundOk = state.figures.length > 0;
      const svcOk = isNative ? pairing.serviceReady === true : true;
      const okAll = bleOk && wifiOk && boundOk && svcOk;

      const ready = el('div', 'pair-ready');
      const badge = el('div', 'pair-ready-badge');
      const av = document.createElement('img');
      av.src = assetUrl('assets/dock-avatar-2.png');
      av.alt = '';
      badge.append(av, el('span', `pair-ready-ok${okAll ? '' : ' pending'}`, okAll ? '✓' : '…'));
      ready.append(badge, el('h2', 'pair-title', okAll ? t.pair3Title : t.pairPendingTitle));
      inner.append(ready);

      const list = el('div', 'settings-card');
      const addCheck = (label, okFlag, okText, pendingText) => {
        const row = el('div', 'settings-row static');
        row.append(
          el('span', 'settings-row-title', label),
          el('span', `settings-pill${okFlag ? ' is-ok' : ' is-warn'}`, okFlag ? okText : pendingText),
        );
        list.append(row);
      };
      addCheck(L('蓝牙', 'Bluetooth'), bleOk, L('已连接', 'Connected'), L('未连接', 'Disconnected'));
      addCheck(L('网络', 'Wi-Fi'), wifiOk, pairing.ssid || L('已连接', 'Connected'), L('连接中', 'Pending'));
      addCheck(L('账号', 'Account'), boundOk, L('已绑定', 'Bound'), L('未绑定', 'Unbound'));
      addCheck(L('语音', 'Voice'), svcOk, L('已就绪', 'Ready'), L('连接中', 'Pending'));
      inner.append(list);

      if (!okAll) {
        const retryBtn = el('button', 'btn-glass-ios secondary', t.pairRetry);
        retryBtn.type = 'button';
        retryBtn.addEventListener('click', () => {
          if (!bleOk) { state.pairStep = 1; renderPairSub(); }
          else if (!wifiOk) { state.pairStep = 2; renderPairSub(); }
          else if (isNative) nativeSend('refresh-devices');
        });
        inner.append(retryBtn);
      }

      const doneBtn = el('button', 'btn-glass-ios', t.done);
      doneBtn.type = 'button';
      doneBtn.addEventListener('click', () => {
        if (isNative) nativeSend('refresh-devices');
        closeSubPage();
      });
      inner.append(doneBtn);
    }
    subOverlay.append(scroll);
  }

  function openDeviceSub(figId) {
    const fig = findFigure(figId) || activeFigure();
    if (!fig) { closeSubPage(); return; }
    state.activeView = 'device';
    state.editingFigureId = fig.id;
    subOverlay.hidden = false;
    subOverlay.replaceChildren();
    const backTarget = state.figures.length > 1 ? openFiguresListSub : closeSubPage;
    subOverlay.append(makeSubHeader(t.deviceTitle, backTarget));

    const { scroll, inner } = makeSubContainer();
    const demoMark = (v) => (fig.demo ? `${v}${demoSuffix}` : v);

    // Visual Figure Hero Header
    const hero = el('div', 'settings-sub-hero');
    hero.append(companionFace(resolveCharOfFigure(fig), 'xl', batteryGauge(fig).online), el('strong', '', fig.name));
    const chips = el('div', 'settings-chip-row');
    const stChip = el('span', `settings-chip${batteryGauge(fig).online ? ' is-on' : ''}`);
    stChip.append(el('span', `settings-dot${batteryGauge(fig).online ? ' is-on' : ''}`), el('span', '', demoMark(figureState(fig))));
    chips.append(
      stChip,
      el('span', 'settings-chip', `${t.batteryShort} ${demoMark(batteryTextOf(fig))}`),
      el('span', 'settings-chip', demoMark(fig.wifiSsid || '--')),
    );
    hero.append(chips);

    const card = el('div', 'settings-card');

    // Each bound figure has its own independent nickname.
    const nameRow = el('button', 'settings-row');
    nameRow.type = 'button';
    nameRow.append(el('span', 'settings-row-title', t.lblHerName), el('span', 'settings-row-val', fig.name), chevron());
    nameRow.addEventListener('click', () => {
      openCharacterNameSub({ deviceId: fig.id, characterId: resolveCharOfFigure(fig), currentName: fig.name });
    });
    card.append(nameRow);

    const addKv = (k, v, cls = '') => {
      const row = el('div', 'settings-row static');
      row.append(el('span', 'settings-row-title', k), el('span', `settings-row-val${cls ? ' ' + cls : ''}`, v));
      card.append(row);
    };
    addKv(t.deviceConn, demoMark(figureState(fig)), batteryGauge(fig).online ? 'is-on' : '');
    addKv(t.deviceWifi, demoMark(fig.wifiSsid || '--'));
    addKv(t.deviceBattery, demoMark(batteryTextOf(fig)));
    addKv(t.deviceFw, demoMark(fig.firmware || '--'));

    const actionCard = el('div', 'settings-card');
    if (state.figures.length > 1 && activeFigure()?.id !== fig.id) {
      const curBtn = el('button', 'settings-row accent');
      curBtn.type = 'button';
      curBtn.append(el('span', 'settings-row-title', t.setCurrentFigure));
      curBtn.addEventListener('click', () => {
        state.activeFigureId = fig.id;
        nativeSend('select-figure', { deviceId: fig.id });
        syncLivingRoom();
        openDeviceSub(fig.id);
      });
      actionCard.append(curBtn);
    }

    const switchBtn = el('button', 'settings-row');
    switchBtn.type = 'button';
    switchBtn.append(el('span', 'settings-row-title', t.switchWifi), chevron());
    switchBtn.addEventListener('click', () => openPairSub(2, 'switchWifi', fig.id));
    actionCard.append(switchBtn);

    if (state.figures.length === 1) {
      const addRow = el('button', 'settings-row accent');
      addRow.type = 'button';
      addRow.append(el('span', 'settings-row-title', t.addFigure), chevron());
      addRow.addEventListener('click', () => openPairSub(1, 'add'));
      actionCard.append(addRow);
    }

    const unbindBtn = el('button', 'settings-row danger');
    unbindBtn.type = 'button';
    unbindBtn.append(el('span', 'settings-row-title', t.unbind));
    unbindBtn.addEventListener('click', () => {
      openUnbindDialog(fig, () => {
        if (state.figures.length > 1) openFiguresListSub();
        else closeSubPage();
      });
    });
    actionCard.append(unbindBtn);

    inner.append(hero, card, actionCard);
    subOverlay.append(scroll);
  }

  function openByokSub() {
    state.activeView = 'byok';
    subOverlay.hidden = false;
    subOverlay.replaceChildren();
    subOverlay.append(makeSubHeader(t.byokTitle, closeSubPage));

    const { scroll, inner } = makeSubContainer();
    const pct = quotaPct();

    // Rich Quota Hero Card
    const quotaCard = el('div', 'settings-card settings-quota-card');
    const qHead = el('div', 'settings-quota-head');
    const qLabel = el('div', 'settings-quota-label');
    const qBadge = el('span', `settings-quota-badge${state.usage.byokActive ? ' is-byok' : ''}`, state.usage.byokActive ? t.byokActiveLabel : t.byokPlatformMode);
    const qTitleText = state.usage.byokActive
      ? (multiProvider ? state.usage.byokActiveModel || t.byokModeTitle : 'DeepSeek')
      : t.quotaLabel;
    qLabel.append(qBadge, el('span', 'q-title', qTitleText));
    qHead.append(qLabel, el('strong', '', quotaText()));
    const barTrack = el('div', 'settings-quota-track');
    const barFill = el('span', 'settings-quota-fill');
    barTrack.hidden = pct === null;
    barFill.style.width = `${pct ?? 0}%`;
    barTrack.append(barFill);
    quotaCard.append(qHead, barTrack);

    // Web Search Card
    const webCard = el('div', 'settings-card');
    const webMsg = el('p', 'settings-status');
    webMsg.setAttribute('role', 'status');
    webMsg.hidden = true;

    const webRow = el('div', 'settings-row static');
    webRow.append(el('span', 'settings-row-title', t.webSearch), makeSwitch(state.webSearch, t.webSearch, (checked, inp) => {
      const prior = state.webSearch;
      if (!isNative) { state.webSearch = checked; return; }
      inp.disabled = true;
      webMsg.hidden = true;
      const reqId = nextReqId('web');
      waitForReceipt('settings-patch', reqId, (res) => {
        inp.disabled = false;
        if (res.ok) { state.webSearch = checked; webMsg.hidden = true; }
        else { inp.checked = prior; webMsg.hidden = false; webMsg.className = 'settings-status err'; webMsg.textContent = res.error || t.saveFailed; }
      });
      nativeSend('settings-patch', { reqId, web_search: checked });
    }));
    webCard.append(webRow);

    // Standard BYOK Configuration Card (Base URL / API Format / API Key + eye / Models list)
    const byokCard = el('div', 'settings-card');
    let draftModels = sanitizeModelsList(state.usage.byokModels);
    let draftActiveModel = draftModels.includes(state.usage.byokActiveModel) ? state.usage.byokActiveModel : (draftModels[0] || '');
    let adderOpen = false;
    let keyVisible = false;

    // 1. Base URL
    const urlField = el('label', 'settings-field');
    urlField.append(el('span', 'settings-field-lbl', t.byokBaseUrlLabel));
    const urlInp = document.createElement('input');
    urlInp.type = 'url';
    urlInp.autocomplete = 'off';
    urlInp.spellcheck = false;
    urlInp.inputMode = 'url';
    urlInp.placeholder = t.byokBaseUrlPh;
    urlInp.value = state.usage.byokBaseUrl || '';
    urlField.append(urlInp);

    // 2. API Format dropdown
    const fmtField = el('label', 'settings-field');
    fmtField.append(el('span', 'settings-field-lbl', t.byokFormatLabel));
    const fmtWrap = el('div', 'settings-select-wrap');
    const fmtSel = document.createElement('select');
    fmtSel.setAttribute('aria-label', t.byokFormatLabel);
    for (const opt of BYOK_FORMATS) {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      fmtSel.append(o);
    }
    const initFmt = BYOK_FORMATS.some((f) => f.value === state.usage.byokFormat) ? state.usage.byokFormat : BYOK_FORMATS[0].value;
    fmtSel.value = initFmt;
    const fmtChev = el('span', 'settings-select-chev');
    fmtChev.innerHTML = ICONS.chevDown;
    fmtWrap.append(fmtSel, fmtChev);
    fmtField.append(fmtWrap);

    // 3. API Key with eye visibility toggle
    const keyField = el('div', 'settings-field');
    const keyLbl = el('label', 'settings-field-lbl', multiProvider ? t.byokKeyLabel : 'DeepSeek API Key');
    keyLbl.htmlFor = 'settings-byok-key-input';
    const keyWrap = el('div', 'settings-input-wrap');
    const keyInp = document.createElement('input');
    keyInp.id = 'settings-byok-key-input';
    keyInp.type = 'password';
    keyInp.spellcheck = false;
    keyInp.placeholder = state.usage.byokHasKey ? t.byokKeySavedPh : t.byokKeyPh;
    keyInp.autocapitalize = 'none';
    keyInp.autocomplete = 'off';
    keyInp.setAttribute('autocorrect', 'off');
    keyInp.setAttribute('enterkeyhint', 'done');
    keyInp.value = '';
    keyInp.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); saveBtn.click(); }
    });
    const eyeBtn = el('button', 'settings-eye-btn');
    eyeBtn.type = 'button';
    eyeBtn.innerHTML = ICONS.eye;
    eyeBtn.setAttribute('aria-label', t.byokShowKey);
    eyeBtn.setAttribute('aria-pressed', 'false');
    eyeBtn.addEventListener('click', () => {
      keyVisible = !keyVisible;
      keyInp.type = keyVisible ? 'text' : 'password';
      eyeBtn.innerHTML = keyVisible ? ICONS.eyeOff : ICONS.eye;
      eyeBtn.setAttribute('aria-label', keyVisible ? t.byokHideKey : t.byokShowKey);
      eyeBtn.setAttribute('aria-pressed', String(keyVisible));
    });
    keyWrap.append(keyInp, eyeBtn);
    keyField.append(keyLbl, keyWrap);

    // 4. Models List with "+ 添加模型" & empty state
    const modelsSec = el('div', 'settings-models-section');
    const modelsHead = el('div', 'settings-models-head');
    modelsHead.append(el('span', 'settings-field-lbl', t.byokModelsLabel));
    const addModelBtn = el('button', 'settings-add-model-btn');
    addModelBtn.type = 'button';
    addModelBtn.innerHTML = `${ICONS.plus}<span>${t.byokAddModel}</span>`;
    modelsHead.append(addModelBtn);

    const adderRow = el('div', 'settings-model-adder');
    adderRow.hidden = true;
    const modelInp = document.createElement('input');
    modelInp.type = 'text';
    modelInp.autocomplete = 'off';
    modelInp.spellcheck = false;
    modelInp.placeholder = t.byokModelPh;
    modelInp.setAttribute('aria-label', t.byokModelPh);
    const modelOkBtn = el('button', 'settings-model-add-ok', t.byokAddConfirm);
    modelOkBtn.type = 'button';
    adderRow.append(modelInp, modelOkBtn);

    const modelsContainer = el('div');

    let checking = false;
    function renderModels() {
      modelsContainer.replaceChildren();
      if (draftModels.length === 0) {
        const empty = el('div', 'settings-models-empty');
        empty.insertAdjacentHTML('beforeend', ICONS.info);
        empty.append(el('span', '', t.byokModelsEmpty));
        modelsContainer.append(empty);
        return;
      }
      const list = el('div', 'settings-model-list');
      draftModels.forEach((id) => {
        const isAct = id === draftActiveModel;
        const item = el('div', `settings-model-item${isAct ? ' is-active' : ''}`);
        const pickBtn = el('button', 'settings-model-pick');
        pickBtn.type = 'button';
        pickBtn.disabled = checking;
        pickBtn.setAttribute('aria-pressed', String(isAct));
        const chk = el('span', 'settings-model-check');
        chk.innerHTML = ICONS.check;
        pickBtn.append(chk, el('span', 'settings-model-name', id));
        pickBtn.addEventListener('click', () => {
          draftActiveModel = id;
          renderModels();
        });
        const delBtn = el('button', 'settings-model-del');
        delBtn.type = 'button';
        delBtn.disabled = checking;
        delBtn.innerHTML = ICONS.close;
        delBtn.setAttribute('aria-label', `${t.byokRemoveModel} ${id}`);
        delBtn.addEventListener('click', () => {
          draftModels = draftModels.filter((m) => m !== id);
          if (draftActiveModel === id) draftActiveModel = draftModels[0] || '';
          renderModels();
        });
        item.append(pickBtn, delBtn);
        list.append(item);
      });
      modelsContainer.append(list);
    }

    function commitModelAdd() {
      const val = modelInp.value.trim();
      if (!val) return;
      if (!draftModels.includes(val)) {
        draftModels.push(val);
      }
      if (!draftActiveModel) draftActiveModel = val;
      modelInp.value = '';
      adderOpen = false;
      adderRow.hidden = true;
      renderModels();
    }

    addModelBtn.addEventListener('click', () => {
      if (checking) return;
      adderOpen = !adderOpen;
      adderRow.hidden = !adderOpen;
      if (adderOpen) modelInp.focus();
    });
    modelOkBtn.addEventListener('click', commitModelAdd);
    modelInp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitModelAdd();
      }
    });

    renderModels();
    modelsSec.append(modelsHead, adderRow, modelsContainer);

    const sw = makeSwitch(state.usage.byokActive, t.byokToggle, (checked) => {
      if (!checked) {
        state.usage.byokActive = false;
        nativeSend('byok-disable');
        syncLivingRoom();
        openByokSub();
      } else {
        (multiProvider ? urlInp : keyInp).focus();
      }
    });
    const byokSwitch = sw.querySelector('input');
    const byokRow = el('div', 'settings-row static');
    byokRow.append(el('span', 'settings-row-title', t.byokToggle), sw);

    if (multiProvider) byokCard.append(byokRow, urlField, fmtField, keyField, modelsSec);
    else byokCard.append(keyField);

    const statusMsg = el('p', 'settings-status');
    statusMsg.setAttribute('role', 'status');
    statusMsg.hidden = true;

    const saveBtn = el('button', 'btn-glass-ios', t.byokSave);
    saveBtn.type = 'button';

    function setFormDisabled(dis) {
      urlInp.disabled = dis;
      fmtSel.disabled = dis;
      keyInp.disabled = dis;
      eyeBtn.disabled = dis;
      addModelBtn.disabled = dis;
      modelInp.disabled = dis;
      modelOkBtn.disabled = dis;
      saveBtn.disabled = dis;
      renderModels();
    }

    saveBtn.addEventListener('click', () => {
      if (checking) return;
      const baseUrlVal = multiProvider ? urlInp.value.trim() : '';
      const formatVal = multiProvider ? fmtSel.value : '';
      const keyVal = keyInp.value.trim();

      if (baseUrlVal && !/^https?:\/\/\S+$/i.test(baseUrlVal)) {
        statusMsg.hidden = false;
        statusMsg.className = 'settings-status err';
        statusMsg.textContent = t.badBaseUrl;
        if (byokSwitch) byokSwitch.checked = state.usage.byokActive;
        return;
      }
      if (!keyVal && !state.usage.byokHasKey) {
        statusMsg.hidden = false;
        statusMsg.className = 'settings-status err';
        statusMsg.textContent = t.badKey;
        if (byokSwitch) byokSwitch.checked = state.usage.byokActive;
        return;
      }
      if (keyVal && (multiProvider ? keyVal.length < 6 : !deepSeekKey.test(keyVal))) {
        statusMsg.hidden = false;
        statusMsg.className = 'settings-status err';
        statusMsg.textContent = t.badKey;
        if (byokSwitch) byokSwitch.checked = state.usage.byokActive;
        return;
      }

      const activeModelVal = draftModels.includes(draftActiveModel) ? draftActiveModel : (draftModels[0] || '');
      if (!isNative) {
        if (keyVal) {
          keyInp.value = '';
          state.usage.byokHasKey = true;
        }
        state.usage.byokBaseUrl = baseUrlVal;
        state.usage.byokFormat = formatVal;
        state.usage.byokModels = [...draftModels];
        state.usage.byokActiveModel = activeModelVal;
        state.usage.byokActive = true;
        syncLivingRoom();
        openByokSub();
        return;
      }
      checking = true;
      setFormDisabled(true);
      saveBtn.textContent = t.byokChecking;
      statusMsg.hidden = true;
      const reqId = nextReqId('byok');
      waitForReceipt('byok-save', reqId, (res) => {
        if (!subOverlay.contains(keyInp) || state.activeView !== 'byok') return;
        checking = false;
        setFormDisabled(false);
        saveBtn.textContent = !multiProvider && state.usage.byokActive ? (isEn ? 'Update key' : '更新密钥') : t.byokSave;
        if (res.ok) {
          if (keyVal) {
            keyInp.value = '';
            state.usage.byokHasKey = true;
          }
          state.usage.byokBaseUrl = baseUrlVal;
          state.usage.byokFormat = formatVal;
          state.usage.byokModels = [...draftModels];
          state.usage.byokActiveModel = activeModelVal;
          state.usage.byokActive = true;
          syncLivingRoom();
          openByokSub();
        } else {
          if (byokSwitch) byokSwitch.checked = state.usage.byokActive;
          statusMsg.hidden = false;
          statusMsg.className = 'settings-status err';
          statusMsg.textContent = res.error || t.byokFailed;
        }
      });
      const payload = { reqId, key: keyVal };
      if (multiProvider) Object.assign(payload, {
        base_url: baseUrlVal, api_format: formatVal,
        models: [...draftModels], active_model: activeModelVal,
      });
      nativeSend('byok-save', payload);
    });

    inner.append(quotaCard, webCard, webMsg, byokCard);
    if (!multiProvider) {
      const hint = el('p', 'settings-key-note', isEn ? 'Only for text chats on this phone.' : '仅用于本机的文字聊天。');
      inner.append(hint);
      if (state.usage.byokActive) {
        saveBtn.textContent = isEn ? 'Update key' : '更新密钥';
        saveBtn.disabled = true;
        keyInp.addEventListener('input', () => { saveBtn.disabled = checking || !keyInp.value.trim(); });
      }
    }
    inner.append(statusMsg, saveBtn);
    if (state.usage.byokActive) {
      const platBtn = el('button', 'btn-link-muted', t.byokUsePlatform);
      platBtn.type = 'button';
      platBtn.addEventListener('click', () => {
        state.usage.byokActive = false;
        nativeSend('byok-disable');
        syncLivingRoom();
        openByokSub();
      });
      inner.append(platBtn);
    }
    subOverlay.append(scroll);
  }

  function openSwitchAccountSub() {
    state.activeView = 'switchAccount';
    subOverlay.hidden = false;
    subOverlay.replaceChildren();
    subOverlay.append(makeSubHeader(t.switchAccTitle, openAccountSub));

    const { scroll, inner } = makeSubContainer();
    const card = el('div', 'settings-card');
    for (const acc of state.accounts) {
      const row = el('button', `settings-row acc-row${acc.active ? ' active' : ''}`);
      row.type = 'button';
      const av = el('span', 'acc-avatar', (acc.name || acc.email || 'U').slice(0, 1).toUpperCase());
      if (acc.active) av.classList.add('user-photo');
      const copy = el('span', 'acc-copy');
      copy.append(el('strong', '', acc.name || t.notSet), el('small', '', maskEmail(acc.email)));
      row.append(av, copy);
      if (acc.active) row.append(el('span', 'acc-check', '✓'));
      row.addEventListener('click', () => {
        if (!acc.active) {
          for (const item of state.accounts) item.active = item === acc;
          state.userName = acc.name;
          state.email = maskEmail(acc.email);
          nativeSend('switch-account', { email: acc.email });
          syncLivingRoom();
        }
        openAccountSub();
      });
      card.append(row);
    }

    const otherBtn = el('button', 'btn-glass-ios', t.addOtherAccount);
    otherBtn.type = 'button';
    otherBtn.addEventListener('click', () => {
      nativeSend('switch-account');
      if (window.parent && window.parent !== window) {
        closeAll();
        window.parent.postMessage({ type: 'aimeu-auth', action: 'login-to-s6' }, '*');
      }
    });
    inner.append(card, otherBtn);
    subOverlay.append(scroll);
  }

  function buildMainRowsCard() {
    const card = el('div', 'settings-card has-icons');

    const makeFigureRow = () => {
      if (state.devicesLoading) {
        const loading = el('div', 'settings-loading-row');
        loading.append(el('span', 'settings-spinner'), el('span', '', t.syncingDevices));
        return loading;
      }
      if (state.figures.length > 0) {
        const btn = el('button', 'pilot-connect');
        btn.type = 'button';
        const cur = activeFigure();
        const trail = el('span', 'settings-row-trail');
        if (state.figures.length === 1) {
          const isOn = batteryGauge(cur).online;
          const chip = el('span', `settings-state-chip${isOn ? ' is-on' : ''}`);
          chip.append(
            el('span', `settings-dot${isOn ? ' is-on' : ''}`),
            el('span', 'live-device-state', figureSummary(cur)),
          );
          if (batteryGauge(cur).isKnown) chip.setAttribute('aria-label', figureState(cur) + ' · ' + t.batteryShort + ' ' + batteryTextOf(cur));
          trail.append(chip);
        } else {
          const stack = el('span', 'settings-face-stack');
          state.figures.slice(0, 2).forEach((f) => {
            stack.append(companionFace(resolveCharOfFigure(f), 'sm', batteryGauge(f).online));
          });
          const isOn = isAnyConnected();
          trail.append(stack, el('span', `live-device-state${isOn ? ' is-on' : ''}`, t.figuresCount(state.figures.length)));
        }
        btn.append(icoCircle('figure'), el('span', 'settings-row-title', t.gFigure), trail, chevron());
        btn.addEventListener('click', () => {
          if (state.figures.length === 1 && cur) openDeviceSub(cur.id);
          else openFiguresListSub();
        });
        return btn;
      }
      const btn = el('button', 'pilot-connect');
      btn.type = 'button';
      const trail = el('span', 'settings-row-trail');
      trail.append(el('span', 'live-device-state', t.disconnected));
      btn.append(icoCircle('figure'), el('span', 'settings-row-title', t.connectTitle), trail, chevron());
      btn.addEventListener('click', () => openPairSub(1, 'add'));
      return btn;
    };

    const makeNameRow = () => {
      const row = el('button', 'settings-row');
      row.type = 'button';
      const trail = el('span', 'settings-row-trail');
      trail.append(companionFace(state.characterId, 'sm'), el('span', 'settings-row-val', activeDisplayName()));
      row.append(icoCircle('spark'), el('span', 'settings-row-title', t.lblHerName), trail, chevron());
      row.addEventListener('click', () => openCharacterNameSub());
      return row;
    };

    const makeQuotaRow = () => {
      const row = el('button', 'settings-row');
      row.type = 'button';
      const qPct = quotaPct();
      const trail = el('span', 'settings-row-trail');
      if (state.usage.byokActive) {
        trail.append(el('span', 'settings-byok-badge', t.usingByok));
      } else {
        const rightVal = qPct === null ? '--' : `${qPct}%${demo ? demoSuffix : ''}`;
        if (qPct !== null) trail.setAttribute('aria-label', `${t.quotaLeft(qPct)}${demo ? demoSuffix : ''}`);
        trail.append(el('span', 'settings-row-val', rightVal));
        if (qPct !== null) {
          const meter = el('span', 'settings-mini-meter');
          meter.setAttribute('aria-hidden', 'true');
          const fill = document.createElement('i');
          fill.style.width = `${state.usage.grade === 'blocked' ? 0 : qPct}%`;
          meter.append(fill);
          trail.append(meter);
        }
      }
      row.append(icoCircle('sliders'), el('span', 'settings-row-title', t.gChat), trail, chevron());
      row.addEventListener('click', openByokSub);
      return row;
    };

    // Frozen clean IA (strictly 3 rows):
    // Bound: My Figures -> Companion Name -> Chat & Usage
    // Unbound: Companion Name -> Connect Figure -> Chat & Usage
    if (state.figures.length > 0) {
      card.append(makeFigureRow(), makeNameRow(), makeQuotaRow());
    } else {
      card.append(makeNameRow(), makeFigureRow(), makeQuotaRow());
    }
    return card;
  }

  function renderMain() {
    scrollBody.replaceChildren();
    const inner = el('div', 'settings-inner');

    // Top Account Card: converges email, profile, switch account & logout.
    const profileCard = el('div', 'settings-profile-card');
    const profileBtn = el('button', 'settings-profile-link');
    profileBtn.type = 'button';
    const initial = (state.userName || state.email || 'U').trim().slice(0, 1).toUpperCase();
    const av = portrait.avatarButton(initial);
    const pCopy = el('div', 'settings-profile-copy');
    pCopy.append(
      el('strong', '', state.userName || t.notSet),
      el('span', '', state.email || '--'),
    );
    profileBtn.append(pCopy, chevron());
    profileBtn.addEventListener('click', openAccountSub);
    profileCard.append(av, profileBtn);
    inner.append(profileCard);

    if (demo) {
      const demoNote = el('p', 'settings-status center', t.demoPreviewNote);
      demoNote.setAttribute('role', 'note');
      demoNote.id = 'settings-demo-note';
      inner.append(demoNote);
    }

    inner.append(buildMainRowsCard());

    // Tasteful Aimeu brand vignette & signature footer (mirrors residence.html wordmark)
    const brand = el('div', 'settings-brand-stage');
    brand.setAttribute('aria-hidden', 'true');
    const vig = el('div', `settings-companion-vignette${state.characterId === 'xiaojing' ? '' : ' is-meu'}`);
    const vigImg = document.createElement('img');
    vigImg.src = assetUrl(state.characterId === 'xiaojing' ? 'media/express/000.webp' : 'meu/room/000.webp');
    vigImg.alt = '';
    vig.append(vigImg);

    const wm = el('div', 'settings-wordmark');
    const wmIcon = document.createElement('img');
    wmIcon.className = 'wm-icon';
    wmIcon.src = assetUrl('assets/aimeu-appicon-1024.png');
    wmIcon.alt = '';
    const wmSig = document.createElement('img');
    wmSig.className = 'wm-sig';
    wmSig.src = assetUrl('assets/aimeu-meu-lettering-tight.png');
    wmSig.alt = '';
    wm.append(wmIcon, el('span', '', 'Ai'), wmSig);

    brand.append(vig, wm);
    inner.append(brand);

    scrollBody.append(inner);
  }

  window.syncSettingsFromPilot = (data) => {
    if (!data || typeof data !== 'object') return;
    if (typeof data.accountId === 'string' && data.accountId && state.accountId && data.accountId !== state.accountId) {
      clearAllPending();
      state.figures = [];
      lastRefresh = -Infinity;
      state.activeFigureId = null;
      state.usage = { leftRatio: null, grade: null, byokActive: false, byokHasKey: false, byokBaseUrl: '', byokFormat: 'openai-chat', byokModels: [], byokActiveModel: '' };
      state.pairing = { bleConnected: false, scanning: false, found: [], deviceName: '', ssid: '', wifiReady: false, accountBound: false, serviceReady: false, firmware: '', message: '', pendingSsid: '' };
      state.userName = '';
      state.accounts = [];
      state.herName = '';
      state.email = '';
      state.birth = '';
      state.devicesLoading = true;
      closeSubPage();
    }
    if (typeof data.accountId === 'string' && data.accountId) state.accountId = data.accountId;
    if (data.characterId === 'xiaojing' || data.characterId === 'meu') {
      state.characterId = data.characterId;
    }
    if (typeof data.activeFigureId === 'string') state.activeFigureId = data.activeFigureId || null;
    if (typeof data.herName === 'string' && data.herName) state.herName = data.herName;
    if (typeof data.userName === 'string' && data.userName) state.userName = data.userName;
    if (typeof data.email === 'string' && data.email) {
      state.email = maskEmail(data.email);
      state.accounts = [{ email: data.email, name: state.userName, active: true }];
    }
    if (typeof data.birth === 'string' && data.birth) state.birth = data.birth;
    if (typeof data.devicesLoading === 'boolean') state.devicesLoading = data.devicesLoading;
    const previousFigure = state.activeView === 'device' ? findFigure(state.editingFigureId) : null;
    if (Array.isArray(data.figures)) {
      state.figures = data.figures.map((f) => ({
        id: String(f.id || f.deviceId || f.device_id || ''),
        name: f.name || state.herName,
        characterId: resolveCharOfFigure(f),
        wifiSsid: f.wifiSsid || '',
        batteryText: f.batteryText || '',
        battery_pct: typeof f.battery_pct === 'number' ? f.battery_pct : undefined,
        firmware: (typeof f.firmware === 'string' && f.firmware.trim()) ? f.firmware.trim() : null,
        serviceReady: typeof f.serviceReady === 'boolean' ? f.serviceReady : null,
        online: f.online === true,
        reportedOnline: f.reportedOnline === true,
        demo: f.demo === true,
      }));
      if (state.activeFigureId && !state.figures.some((f) => f.id === state.activeFigureId)) {
        state.activeFigureId = null;
      }
    }
    if (data.pairing && typeof data.pairing === 'object') {
      state.pairing = { ...state.pairing, ...data.pairing };
      state.bleFound = state.pairing.bleConnected === true;
      if (!settingsPage.hidden && state.activeView === 'pair') {
        const pw = state.pairing;
        let nextStep = state.pairStep;
        if (state.pairStep === 1 && pw.bleConnected) nextStep = (state.pairMode === 'add' && pw.wifiReady) ? 3 : 2;
        if (state.pairStep === 2 && pw.wifiReady && (!pw.pendingSsid || pw.ssid === pw.pendingSsid) && isNative) {
          state.pairing.pendingSsid = '';
          nextStep = 3;
        }
        const sig = JSON.stringify([nextStep, pw.bleConnected, pw.scanning, pw.found, pw.ssid, pw.wifiReady, pw.message, pw.firmware, pw.serviceReady]);
        if (nextStep !== state.pairStep || sig !== state.pairSig) {
          state.pairStep = nextStep;
          renderPairSub();
        }
      }
    }
    if (data.usage) {
      if (typeof data.usage.byok_active === 'boolean') state.usage.byokActive = data.usage.byok_active;
      if (data.usage.left_ratio === null) state.usage.leftRatio = null;
      else if (typeof data.usage.left_ratio === 'number' && Number.isFinite(data.usage.left_ratio)) state.usage.leftRatio = data.usage.left_ratio;
      if (data.usage.grade === null) state.usage.grade = null;
      else if (data.usage.grade) state.usage.grade = data.usage.grade;
      else if ('left_ratio' in data.usage) state.usage.grade = null;
      if (data.usage.byok_config && typeof data.usage.byok_config === 'object') {
        const cfg = data.usage.byok_config;
        if (multiProvider && typeof cfg.base_url === 'string') state.usage.byokBaseUrl = cfg.base_url;
        if (multiProvider && typeof cfg.api_format === 'string' && cfg.api_format) state.usage.byokFormat = cfg.api_format;
        if (multiProvider && Array.isArray(cfg.models)) state.usage.byokModels = sanitizeModelsList(cfg.models);
        if (multiProvider && typeof cfg.active_model === 'string') state.usage.byokActiveModel = cfg.active_model;
        if (typeof cfg.has_key === 'boolean') state.usage.byokHasKey = cfg.has_key;
      }
    }
    if (data.settings && typeof data.settings.web_search === 'boolean') {
      state.webSearch = data.settings.web_search;
    }
    syncLivingRoom();
    if (!settingsPage.hidden && !settingsPage.querySelector('.portrait-dialog[open]')) {
      if (state.activeView === 'main') renderMain();
      else if (state.activeView === 'figuresList') openFiguresListSub();
      else if (state.activeView === 'device' && dialogLayer.hidden && previousFigure) {
        const current = findFigure(state.editingFigureId);
        if (!current) closeSubPage();
        else if (JSON.stringify(previousFigure) !== JSON.stringify(current)) {
          const position = subOverlay.querySelector('.settings-scroll')?.scrollTop || 0;
          openDeviceSub(current.id);
          subOverlay.querySelector('.settings-scroll').scrollTop = position;
        }
      }
    }
  };

  function closeAll() {
    clearTimeout(bleTimer);
    clearTimeout(wifiTimer);
    closeDialog();
    state.activeView = 'main';
    state.editingFigureId = null;
    subOverlay.hidden = true;
    subOverlay.replaceChildren();
    settingsPage.hidden = true;
    toggle?.focus?.();
  }

  function stepBack() {
    if (!dialogLayer.hidden) {
      closeDialog();
    } else if (!subOverlay.hidden) {
      if (state.activeView === 'switchAccount') openAccountSub();
      else if (state.pairMode === 'switchWifi' && state.activeView === 'pair' && state.editingFigureId) openDeviceSub(state.editingFigureId);
      else if ((state.activeView === 'device' || (state.activeView === 'pair' && state.pairMode === 'add')) && state.figures.length > 1) openFiguresListSub();
      else closeSubPage();
    } else {
      closeAll();
    }
  }

  backBtn.addEventListener('click', closeAll);
  attachEdgeSwipeBack(settingsPage, {
    canStart: () => !settingsPage.hidden && dialogLayer.hidden && !settingsPage.querySelector('.portrait-dialog[open]'),
    getTarget: () => (!subOverlay.hidden ? subOverlay : settingsPage),
    onCommit: stepBack,
  });
  settingsPage.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.preventDefault();
      stepBack();
    }
  });

  dock?.querySelector('[data-dock="settings"],[aria-label="设置"]')?.addEventListener('click', () => {
    setTimeout(() => {
      renderMain();
      settingsPage.hidden = false;
      setExpanded?.(false);
      refreshBoundDevices();
      backBtn.focus();
    }, motion.matches ? 0 : 300);
  });

  renderMain();
  syncLivingRoom();
}
