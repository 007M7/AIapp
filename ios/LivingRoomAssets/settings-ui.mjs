const COPY = {
  zh: {
    backRoom: '返回客厅',
    backSettings: '返回设置',
    settings: '设置',
    profileTitle: '个人与小鲸资料',
    lblUserName: '我的称呼',
    lblHerName: '小鲸昵称',
    lblEmail: '绑定邮箱',
    lblBirth: '生日',
    badName: '请输入 1–10 个字符',
    save: '保存',
    saved: '已保存',
    gFigure: '我的手办',
    connectTitle: '连接小鲸',
    connectSub: '按头配对 · 选择网络',
    addFigure: '+ 添加新手办',
    disconnected: '未连接',
    connected: '已连接',
    batteryShort: '电量',
    gChat: '对话设置',
    webSearch: '联网搜索',
    gQuota: '对话额度与 API Key',
    quotaLeft: (p) => `今日剩余 ${p}%`,
    usingByok: '正在使用你的 Key',
    gAccount: '账号',
    resetRel: '重新认识小鲸',
    switchAccount: '切换账号',
    switchAccTitle: '切换账号',
    addOtherAccount: '+ 登录其他账号',
    logout: '退出登录',
    loggedOutTip: '已退出当前内测会话',
    pairTitle: '连接小鲸',
    pair1Title: '按一下小鲸的头部',
    pair1Sub: '听到提示音后点下一步',
    bleScanning: '正在搜寻小鲸…',
    bleScanningPill: '扫描中',
    bleFound: '已找到小鲸 · Aimeu',
    bleFoundPill: '已发现',
    next: '下一步',
    pair2Title: '选择附近的网络',
    pair2Sub: '选好网络后输入密码连接',
    wifiScanLabel: '附近网络',
    wifiScanning: '正在扫描附近网络…',
    wifiRescan: '重新扫描',
    wifiHotspot: 'iPhone 热点',
    wifiPassLabel: '密码',
    wifiPassPh: '输入网络密码',
    badWifiPass: '请输入网络密码',
    connectBtn: '连接',
    pair3Title: '小鲸连好啦',
    pair3Sub: '按住小鲸头部就能和她对话',
    done: '完成',
    deviceTitle: '手办与网络管理',
    deviceConn: '连接状态',
    deviceWifi: '当前网络',
    deviceBattery: '手办电量',
    deviceFw: '固件版本',
    switchWifi: '切换 Wi-Fi / 个人热点',
    unbind: '解除绑定手办',
    unbindConfirm: '确认解绑',
    byokTitle: '对话额度与 API Key',
    byokBarLabel: '今日平台可用额度',
    byokActiveLabel: '已启用自有 API Key（不扣平台额度）',
    byokToggle: '使用自有 API Key（BYOK）',
    byokKeyLabel: 'API Key',
    byokKeyPh: '输入以 sk- 开头的密钥',
    badKey: 'API Key 格式不正确（需以 sk- 开头）',
    byokSave: '保存并启用',
    byokUsePlatform: '改用平台额度',
    byokSaved: '已切换为使用你的 Key',
    resetTitle: '重新认识小鲸',
    sendCode: '发送邮箱验证码',
    codeSent: '验证码已发送（预览码 123456）',
    codePh: '输入 6 位验证码',
    badCode: '请输入 6 位有效验证码',
    confirmReset: '确认清记忆',
    resetDone: '已提交重新认识任务，记忆将重置',
    yourKeyTag: '自有 Key',
    connectedIdle: '已连接 · 待机中',
  },
  en: {
    backRoom: 'Back to living room',
    backSettings: 'Back to settings',
    settings: 'Settings',
    profileTitle: 'Profile & Companion',
    lblUserName: 'Your Name',
    lblHerName: 'Companion Name',
    lblEmail: 'Email',
    lblBirth: 'Birthday',
    badName: 'Enter 1–10 characters',
    save: 'Save',
    saved: 'Saved',
    gFigure: 'My Figures',
    connectTitle: 'Connect Xiaojing',
    connectSub: 'Press head · Join Wi-Fi',
    addFigure: '+ Add New Figure',
    disconnected: 'Disconnected',
    connected: 'Connected',
    batteryShort: 'Battery',
    gChat: 'Chat Preferences',
    webSearch: 'Web Search',
    gQuota: 'Usage & API Key',
    quotaLeft: (p) => `${p}% left today`,
    usingByok: 'Using your API Key',
    gAccount: 'Account',
    resetRel: 'Reset Relationship',
    switchAccount: 'Switch Account',
    switchAccTitle: 'Switch Account',
    addOtherAccount: '+ Sign In Another Account',
    logout: 'Log Out',
    loggedOutTip: 'Signed out of beta preview session',
    pairTitle: 'Connect Xiaojing',
    pair1Title: "Press Xiaojing's head once",
    pair1Sub: 'Tap Next after the chime',
    bleScanning: 'Looking for Xiaojing…',
    bleScanningPill: 'Scanning',
    bleFound: 'Found Xiaojing · Aimeu',
    bleFoundPill: 'Ready',
    next: 'Next',
    pair2Title: 'Choose a Wi-Fi network',
    pair2Sub: 'Select a network and enter its password',
    wifiScanLabel: 'Nearby networks',
    wifiScanning: 'Scanning nearby networks…',
    wifiRescan: 'Rescan',
    wifiHotspot: 'iPhone Hotspot',
    wifiPassLabel: 'Password',
    wifiPassPh: 'Enter Wi-Fi password',
    badWifiPass: 'Please enter the Wi-Fi password',
    connectBtn: 'Connect',
    pair3Title: 'Xiaojing is ready',
    pair3Sub: "Hold Xiaojing's head to talk with her",
    done: 'Done',
    deviceTitle: 'Figure & Wi-Fi',
    deviceConn: 'Status',
    deviceWifi: 'Wi-Fi Network',
    deviceBattery: 'Battery',
    deviceFw: 'Firmware',
    switchWifi: 'Switch Wi-Fi / Hotspot',
    unbind: 'Unbind Figure',
    unbindConfirm: 'Confirm Unbind',
    byokTitle: 'Usage & API Key',
    byokBarLabel: 'Daily platform quota remaining',
    byokActiveLabel: 'Own API Key active (platform quota untouched)',
    byokToggle: 'Use Own API Key (BYOK)',
    byokKeyLabel: 'API Key',
    byokKeyPh: 'Enter key starting with sk-',
    badKey: 'API Key must start with sk-',
    byokSave: 'Save & Enable',
    byokUsePlatform: 'Use Platform Quota',
    byokSaved: 'Switched to your API Key',
    resetTitle: 'Reset Relationship',
    sendCode: 'Send Email Code',
    codeSent: 'Verification code sent (demo: 123456)',
    codePh: '6-digit verification code',
    badCode: 'Enter a valid 6-digit code',
    confirmReset: 'Confirm Reset',
    resetDone: 'Relationship reset queued',
    yourKeyTag: 'Your Key',
    connectedIdle: 'Connected',
  },
};

function maskEmail(raw) {
  const clean = (raw || '').trim();
  if (!clean.includes('@')) return 'b***@aimeu.app';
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

export function initSettings({ stage, dock, toggle, isEn, setExpanded, motion }) {
  const t = isEn ? COPY.en : COPY.zh;
  const params = new URLSearchParams(location.search);
  const isNative = window.nativePilot === true;
  const nativeSend = (type, extras = {}) => {
    if (isNative) window.webkit?.messageHandlers?.pilot?.postMessage({ type, ...extras });
  };

  const defaultFigureName = isEn ? 'Xiaojing' : '小鲸';
  const initialConnected = params.get('connected') === '1';
  const rawEmail = (params.get('email') || '').trim() || 'beta@aimeu.app';
  const initUserName = (params.get('name') || '').trim() || (isEn ? 'Friend' : '小明');
  const altEmail = rawEmail === 'work@aimeu.app' ? 'home@aimeu.app' : 'work@aimeu.app';
  const state = {
    herName: defaultFigureName,
    userName: initUserName,
    email: maskEmail(rawEmail),
    birth: (params.get('birth') || '').trim() || '2000-01-01',
    accounts: [
      { email: rawEmail, name: initUserName, active: true },
      { email: altEmail, name: isEn ? 'Star' : '小星', active: false },
    ],
    figures: initialConnected
      ? [{ id: 'AIFIG-01', name: defaultFigureName, wifiSsid: 'Home-WiFi', batteryText: '92%', firmware: '0.5.20', online: true }]
      : [],
    webSearch: true,
    usage: { leftRatio: 0.92, grade: 'full', byokActive: false, byokKey: '' },
    activeView: 'main',
    pairStep: 1,
    pairMode: 'add',
    editingFigureId: null,
    bleFound: false,
  };

  const activeFigure = () => state.figures[0] || null;
  const isAnyConnected = () => state.figures.some((f) => f.online);
  const findFigure = (id) => state.figures.find((f) => f.id === id) || null;

  const settingsPage = el('section', 'pilot-settings');
  settingsPage.hidden = true;
  settingsPage.setAttribute('aria-label', t.settings);

  const topHeader = el('div', 'pilot-settings-top');
  const backBtn = el('button', 'pilot-settings-back', '‹');
  backBtn.type = 'button';
  backBtn.setAttribute('aria-label', t.backRoom);
  topHeader.append(backBtn, el('strong', '', t.settings), el('span'));

  const scrollBody = el('div', 'settings-scroll');
  const subOverlay = el('section', 'settings-subpage');
  subOverlay.hidden = true;
  settingsPage.append(topHeader, scrollBody, subOverlay);
  stage.append(settingsPage);

  function syncLivingRoom() {
    const first = activeFigure();
    const online = isAnyConnected();
    const statusEl = document.querySelector('.figure-status');
    const homeStatus = document.querySelector('.pilot-home-status');
    const batFill = document.querySelector('.status-track.battery .status-fill');
    const batVal = batFill?.parentElement?.nextElementSibling;
    const engFill = document.querySelector('.status-track.energy .status-fill');
    const engVal = engFill?.parentElement?.nextElementSibling;
    if (!isNative && statusEl && homeStatus) {
      statusEl.classList.toggle('is-connected', online);
      homeStatus.textContent = online ? t.connectedIdle : t.disconnected;
      if (batFill && batVal) {
        const batText = first ? first.batteryText : '--';
        batFill.style.width = online ? batText : '0%';
        batVal.textContent = online ? batText : '--';
      }
    }
    if (engFill && engVal) {
      if (state.usage.byokActive) {
        engFill.style.width = '100%';
        engVal.textContent = t.yourKeyTag;
        engFill.dataset.grade = 'byok';
      } else {
        const pct = Math.max(0, Math.min(100, Math.round((Number(state.usage.leftRatio) || 0) * 100)));
        engFill.style.width = `${pct}%`;
        engVal.textContent = state.usage.grade === 'blocked' ? '0%' : `${pct}%`;
        engFill.dataset.grade = state.usage.grade || 'full';
      }
    }
    const chatStrong = document.querySelector('.chat-person strong');
    if (chatStrong && !isNative) chatStrong.textContent = state.herName;
    const liveBadge = settingsPage.querySelector('.live-device-state');
    if (liveBadge) liveBadge.textContent = online ? t.connected : t.disconnected;
  }

  let bleTimer = null;
  let wifiTimer = null;

  function makeSubHeader(titleText, onBack) {
    const bar = el('div', 'sub-top');
    const btn = el('button', 'pilot-settings-back', '‹');
    btn.type = 'button';
    btn.setAttribute('aria-label', t.backSettings);
    btn.addEventListener('click', onBack);
    bar.append(btn, el('strong', '', titleText), el('span'));
    return bar;
  }

  function closeSubPage() {
    clearTimeout(bleTimer);
    clearTimeout(wifiTimer);
    state.activeView = 'main';
    state.editingFigureId = null;
    subOverlay.hidden = true;
    subOverlay.replaceChildren();
    renderMain();
  }

  function openProfileSub() {
    state.activeView = 'profile';
    subOverlay.hidden = false;
    subOverlay.replaceChildren();
    subOverlay.append(makeSubHeader(t.profileTitle, closeSubPage));

    const body = el('div', 'settings-scroll');
    const card = el('div', 'settings-card settings-form-card');

    const uWrap = el('label', 'settings-field');
    uWrap.append(el('span', 'settings-field-lbl', t.lblUserName));
    const uInp = document.createElement('input');
    uInp.type = 'text';
    uInp.maxLength = 10;
    uInp.value = state.userName;
    uWrap.append(uInp);

    const hWrap = el('label', 'settings-field');
    hWrap.append(el('span', 'settings-field-lbl', t.lblHerName));
    const hInp = document.createElement('input');
    hInp.type = 'text';
    hInp.maxLength = 10;
    hInp.value = state.herName;
    hWrap.append(hInp);

    const emailRow = el('div', 'settings-row static');
    emailRow.append(el('span', 'settings-row-title', t.lblEmail), el('span', 'settings-row-val', state.email));

    const birthRow = el('div', 'settings-row static');
    birthRow.append(el('span', 'settings-row-title', t.lblBirth), el('span', 'settings-row-val', state.birth));

    card.append(uWrap, hWrap, emailRow, birthRow);
    body.append(card);

    const statusMsg = el('p', 'settings-status');
    statusMsg.setAttribute('role', 'status');
    const saveBtn = el('button', 'btn-glass-ios', t.save);
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', () => {
      const nu = uInp.value.trim();
      const nh = hInp.value.trim();
      if (!nu || nu.length > 10 || !nh || nh.length > 10) {
        statusMsg.classList.add('err');
        statusMsg.textContent = t.badName;
        return;
      }
      state.userName = nu;
      state.herName = nh;
      if (state.figures[0]) state.figures[0].name = nh;
      nativeSend('settings-patch', { user_name: nu, her_name: nh });
      syncLivingRoom();
      statusMsg.classList.remove('err');
      statusMsg.textContent = t.saved;
      setTimeout(() => {
        if (state.activeView === 'profile') closeSubPage();
      }, 280);
    });
    body.append(statusMsg, saveBtn);
    subOverlay.append(body);
    uInp.focus();
  }

  function openPairSub(startStep = 1, mode = 'add', targetId = null) {
    state.activeView = 'pair';
    state.pairStep = startStep;
    state.pairMode = mode;
    state.editingFigureId = targetId;
    state.bleFound = startStep > 1;
    subOverlay.hidden = false;
    renderPairSub();
  }

  function renderPairSub() {
    clearTimeout(bleTimer);
    clearTimeout(wifiTimer);
    subOverlay.replaceChildren();
    const editingFig = state.editingFigureId ? findFigure(state.editingFigureId) : null;
    const backFn = state.pairMode === 'switchWifi' && editingFig ? () => openDeviceSub(editingFig.id) : closeSubPage;
    subOverlay.append(makeSubHeader(state.pairMode === 'switchWifi' ? t.switchWifi : t.pairTitle, backFn));

    const body = el('div', 'settings-scroll pair-flow');
    if (state.pairStep === 1) {
      const hero = el('div', 'pair-hero');
      const img = document.createElement('img');
      img.src = 'assets/xiaojing-s5-fists-hd.png';
      img.alt = '';
      hero.append(img);

      const bleCard = el('button', 's-ble-card');
      bleCard.type = 'button';
      const bleId = el('span', 's-ble-id', state.bleFound ? t.bleFound : t.bleScanning);
      const blePill = el('span', `s-ble-pill${state.bleFound ? ' found' : ''}`, state.bleFound ? t.bleFoundPill : t.bleScanningPill);
      bleCard.append(bleId, blePill);

      const nextBtn = el('button', 'btn-glass-ios', t.next);
      nextBtn.type = 'button';
      nextBtn.disabled = !state.bleFound;

      const markFound = () => {
        state.bleFound = true;
        bleId.textContent = t.bleFound;
        blePill.textContent = t.bleFoundPill;
        blePill.classList.add('found');
        nextBtn.disabled = false;
      };
      bleCard.addEventListener('click', markFound);
      if (!state.bleFound) bleTimer = setTimeout(markFound, motion.matches ? 80 : 650);

      nextBtn.addEventListener('click', () => {
        state.pairStep = 2;
        renderPairSub();
      });
      body.append(hero, el('h2', 'pair-title', t.pair1Title), el('p', 'pair-sub', t.pair1Sub), bleCard, nextBtn);
    } else if (state.pairStep === 2) {
      const scanHead = el('div', 's-wifi-head');
      const scanLbl = el('span', '', t.wifiScanLabel);
      const rescanBtn = el('button', 's-wifi-rescan', t.wifiRescan);
      rescanBtn.type = 'button';
      rescanBtn.addEventListener('click', () => {
        clearTimeout(wifiTimer);
        scanLbl.textContent = t.wifiScanning;
        wifiTimer = setTimeout(() => { scanLbl.textContent = t.wifiScanLabel; }, motion.matches ? 60 : 450);
      });
      scanHead.append(scanLbl, rescanBtn);

      let chosenSsid = editingFig?.wifiSsid || 'Home-WiFi';
      const list = el('div', 's-wifi-list');
      list.setAttribute('role', 'listbox');
      const networks = [
        { ssid: 'Home-WiFi', label: 'Home-WiFi' },
        { ssid: 'Study-Net', label: 'Study-Net' },
        { ssid: 'iPhone', label: t.wifiHotspot },
      ];
      const rows = [];
      for (const net of networks) {
        const row = el('button', `s-wifi-row${chosenSsid === net.ssid ? ' selected' : ''}`);
        row.type = 'button';
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', String(chosenSsid === net.ssid));
        row.innerHTML = `<span class="s-wifi-name"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5a11 11 0 0 1 14 0M8.5 16a6 6 0 0 1 7 0M12 19.5h.01"/></svg>`;
        row.querySelector('.s-wifi-name').textContent = net.label;
        row.addEventListener('click', () => {
          chosenSsid = net.ssid;
          for (const r of rows) {
            const active = r === row;
            r.classList.toggle('selected', active);
            r.setAttribute('aria-selected', String(active));
          }
        });
        rows.push(row);
        list.append(row);
      }

      const passCard = el('div', 'settings-card settings-form-card');
      const passWrap = el('label', 'settings-field');
      passWrap.append(el('span', 'settings-field-lbl', t.wifiPassLabel));
      const passInp = document.createElement('input');
      passInp.type = 'password';
      passInp.value = '••••••••';
      passInp.placeholder = t.wifiPassPh;
      passWrap.append(passInp);
      passCard.append(passWrap);

      const err = el('p', 'settings-status err');
      err.setAttribute('role', 'status');
      const connBtn = el('button', 'btn-glass-ios', t.connectBtn);
      connBtn.type = 'button';
      connBtn.addEventListener('click', () => {
        if (!passInp.value.trim()) {
          err.textContent = t.badWifiPass;
          return;
        }
        if (state.pairMode === 'switchWifi' && editingFig) {
          editingFig.wifiSsid = chosenSsid;
          editingFig.online = true;
          nativeSend('settings', { deviceId: editingFig.id, ssid: chosenSsid });
          syncLivingRoom();
          openDeviceSub(editingFig.id);
          return;
        }
        const idx = state.figures.length;
        const newFig = {
          id: `AIFIG-0${idx + 1}`,
          name: idx === 0 ? state.herName : `${state.herName} #${idx + 1}`,
          wifiSsid: chosenSsid,
          batteryText: idx === 0 ? '92%' : '88%',
          firmware: '0.5.20',
          online: true,
        };
        state.figures.push(newFig);
        nativeSend('settings', { deviceId: newFig.id, ssid: chosenSsid });
        syncLivingRoom();
        state.pairStep = 3;
        renderPairSub();
      });
      body.append(el('h2', 'pair-title', t.pair2Title), el('p', 'pair-sub', t.pair2Sub), scanHead, list, passCard, err, connBtn);
    } else {
      const ready = el('div', 'pair-ready');
      const badge = el('div', 'pair-ready-badge');
      const av = document.createElement('img');
      av.src = 'assets/dock-avatar-2.png';
      av.alt = '';
      const ok = el('span', 'pair-ready-ok', '✓');
      badge.append(av, ok);
      const doneBtn = el('button', 'btn-glass-ios', t.done);
      doneBtn.type = 'button';
      doneBtn.addEventListener('click', closeSubPage);
      ready.append(badge, el('h2', 'pair-title', t.pair3Title), el('p', 'pair-sub', t.pair3Sub));
      body.append(ready, doneBtn);
    }
    subOverlay.append(body);
  }

  function openDeviceSub(figId) {
    const fig = findFigure(figId) || activeFigure();
    if (!fig) { closeSubPage(); return; }
    state.activeView = 'device';
    state.editingFigureId = fig.id;
    subOverlay.hidden = false;
    subOverlay.replaceChildren();
    subOverlay.append(makeSubHeader(`${t.deviceTitle}`, closeSubPage));

    const body = el('div', 'settings-scroll');
    const card = el('div', 'settings-card');
    const addKv = (k, v) => {
      const row = el('div', 'settings-row static');
      row.append(el('span', 'settings-row-title', k), el('span', 'settings-row-val', v));
      card.append(row);
    };
    addKv(t.lblHerName, fig.name);
    addKv(t.deviceConn, fig.online ? t.connected : t.disconnected);
    addKv(t.deviceWifi, fig.wifiSsid === 'iPhone' ? t.wifiHotspot : fig.wifiSsid);
    addKv(t.deviceBattery, fig.batteryText);
    addKv(t.deviceFw, fig.firmware);

    const actionCard = el('div', 'settings-card settings-actions-card');
    const switchBtn = el('button', 'settings-row');
    switchBtn.type = 'button';
    switchBtn.append(el('span', 'settings-row-title', t.switchWifi), el('span', 'settings-chevron', '›'));
    switchBtn.addEventListener('click', () => openPairSub(2, 'switchWifi', fig.id));

    let unbindArmed = false;
    const unbindBtn = el('button', 'settings-row danger');
    unbindBtn.type = 'button';
    const unbindLbl = el('span', 'settings-row-title', t.unbind);
    unbindBtn.append(unbindLbl);
    unbindBtn.addEventListener('click', () => {
      if (!unbindArmed) {
        unbindArmed = true;
        unbindLbl.textContent = t.unbindConfirm;
        return;
      }
      state.figures = state.figures.filter((f) => f.id !== fig.id);
      nativeSend('device-unbind', { deviceId: fig.id });
      syncLivingRoom();
      closeSubPage();
    });

    actionCard.append(switchBtn, unbindBtn);
    body.append(card, actionCard);
    subOverlay.append(body);
  }

  function openByokSub() {
    state.activeView = 'byok';
    subOverlay.hidden = false;
    subOverlay.replaceChildren();
    subOverlay.append(makeSubHeader(t.byokTitle, closeSubPage));

    const body = el('div', 'settings-scroll');
    const pct = state.usage.byokActive ? 100 : Math.max(0, Math.min(100, Math.round(state.usage.leftRatio * 100)));

    const quotaCard = el('div', 'settings-card settings-quota-card');
    const qHead = el('div', 'settings-quota-head');
    qHead.append(
      el('span', '', state.usage.byokActive ? t.byokActiveLabel : t.byokBarLabel),
      el('strong', '', state.usage.byokActive ? t.yourKeyTag : `${pct}%`),
    );
    const barTrack = el('div', 'settings-quota-track');
    const barFill = el('span', 'settings-quota-fill');
    barFill.style.width = `${pct}%`;
    barTrack.append(barFill);
    quotaCard.append(qHead, barTrack);

    const keyCard = el('div', 'settings-card settings-form-card');
    const toggleRow = el('div', 'settings-row static');
    const keyInp = document.createElement('input');
    const sw = makeSwitch(state.usage.byokActive, t.byokToggle, (checked) => {
      if (!checked) {
        state.usage.byokActive = false;
        nativeSend('byok-disable');
        syncLivingRoom();
        openByokSub();
      } else {
        keyInp.focus();
      }
    });
    const byokSwitch = sw.querySelector('input');
    toggleRow.append(el('span', 'settings-row-title', t.byokToggle), sw);

    const kWrap = el('label', 'settings-field');
    kWrap.append(el('span', 'settings-field-lbl', t.byokKeyLabel));
    keyInp.type = 'text';
    keyInp.autocomplete = 'off';
    keyInp.placeholder = t.byokKeyPh;
    keyInp.value = state.usage.byokKey || '';
    kWrap.append(keyInp);
    keyCard.append(toggleRow, kWrap);

    const statusMsg = el('p', 'settings-status');
    statusMsg.setAttribute('role', 'status');

    const saveBtn = el('button', 'btn-glass-ios', t.byokSave);
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', () => {
      const val = keyInp.value.trim();
      if (!val.startsWith('sk-') || val.length < 6) {
        statusMsg.classList.add('err');
        statusMsg.textContent = t.badKey;
        if (byokSwitch) byokSwitch.checked = state.usage.byokActive;
        return;
      }
      state.usage.byokKey = val;
      state.usage.byokActive = true;
      nativeSend('byok-save', { key: val });
      syncLivingRoom();
      openByokSub();
    });

    body.append(quotaCard, keyCard, statusMsg, saveBtn);
    if (state.usage.byokActive) {
      const platBtn = el('button', 'btn-link-muted center', t.byokUsePlatform);
      platBtn.type = 'button';
      platBtn.addEventListener('click', () => {
        state.usage.byokActive = false;
        nativeSend('byok-disable');
        syncLivingRoom();
        openByokSub();
      });
      body.append(platBtn);
    }
    subOverlay.append(body);
  }

  function openResetSub() {
    state.activeView = 'reset';
    subOverlay.hidden = false;
    subOverlay.replaceChildren();
    subOverlay.append(makeSubHeader(t.resetTitle, closeSubPage));

    const body = el('div', 'settings-scroll');
    const vCard = el('div', 'settings-card settings-form-card');
    const sendRow = el('div', 'settings-verify-head');
    const sendBtn = el('button', 's-wifi-rescan', t.sendCode);
    sendBtn.type = 'button';
    const codeStatus = el('p', 'settings-status');
    codeStatus.setAttribute('role', 'status');
    sendBtn.addEventListener('click', () => {
      nativeSend('confirm-code', { purpose: 'reset_confirm' });
      codeStatus.classList.remove('err');
      codeStatus.textContent = t.codeSent;
    });
    sendRow.append(el('strong', '', t.resetTitle), sendBtn);

    const cInp = document.createElement('input');
    cInp.type = 'text';
    cInp.inputMode = 'numeric';
    cInp.maxLength = 6;
    cInp.placeholder = t.codePh;

    const confirmBtn = el('button', 'btn-glass-ios danger', t.confirmReset);
    confirmBtn.type = 'button';
    confirmBtn.addEventListener('click', () => {
      const code = cInp.value.trim();
      if (!/^\d{6}$/.test(code)) {
        codeStatus.classList.add('err');
        codeStatus.textContent = t.badCode;
        return;
      }
      nativeSend('reset-relationship', { code });
      codeStatus.classList.remove('err');
      codeStatus.textContent = t.resetDone;
    });
    vCard.append(sendRow, cInp, codeStatus, confirmBtn);
    body.append(vCard);
    subOverlay.append(body);
  }

  function openSwitchAccountSub() {
    state.activeView = 'switchAccount';
    subOverlay.hidden = false;
    subOverlay.replaceChildren();
    subOverlay.append(makeSubHeader(t.switchAccTitle, closeSubPage));

    const body = el('div', 'settings-scroll');
    const card = el('div', 'settings-card');
    for (const acc of state.accounts) {
      const row = el('button', `settings-row acc-row${acc.active ? ' active' : ''}`);
      row.type = 'button';
      const av = el('span', 'acc-avatar', (acc.name || acc.email || 'U').slice(0, 1).toUpperCase());
      const copy = el('span', 'acc-copy');
      copy.append(el('strong', '', acc.name), el('small', '', maskEmail(acc.email)));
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
        closeSubPage();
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
    body.append(card, otherBtn);
    subOverlay.append(body);
  }

  function renderMain() {
    scrollBody.replaceChildren();

    // Top Profile Card (no adult badge)
    const profileBtn = el('button', 'settings-profile-card');
    profileBtn.type = 'button';
    const av = document.createElement('img');
    av.src = 'assets/dock-avatar.png';
    av.alt = '';
    const pCopy = el('div', 'settings-profile-copy');
    pCopy.append(
      el('strong', '', state.herName),
      el('span', '', `${state.userName} · ${state.email}`),
    );
    profileBtn.append(av, pCopy, el('span', 'settings-chevron', '›'));
    profileBtn.addEventListener('click', openProfileSub);
    scrollBody.append(profileBtn);

    // Group 1: My Figures (1 figure -> 1 account, 1 account -> N figures)
    scrollBody.append(el('div', 'settings-group-label', t.gFigure));
    const figureCard = el('div', 'settings-card');
    if (state.figures.length === 0) {
      const connectBtn = el('button', 'pilot-connect');
      connectBtn.type = 'button';
      const iconBox = el('span', 'settings-device-icon');
      iconBox.setAttribute('aria-hidden', 'true');
      iconBox.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18l6-5-12-9m0 10 12-9-6-5"/></svg>`;
      const devCopy = el('span', 'settings-device-copy');
      devCopy.append(el('strong', '', t.connectTitle), el('small', '', t.connectSub));
      const liveBadge = el('span', 'live-device-state', t.disconnected);
      connectBtn.append(iconBox, devCopy, liveBadge, el('span', 'settings-chevron', '›'));
      connectBtn.addEventListener('click', () => openPairSub(1, 'add'));
      figureCard.append(connectBtn);
    } else {
      state.figures.forEach((fig, idx) => {
        const figBtn = el('button', idx === 0 ? 'pilot-connect' : 'settings-row fig-item');
        figBtn.type = 'button';
        const iconBox = el('span', 'settings-device-icon');
        iconBox.setAttribute('aria-hidden', 'true');
        iconBox.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18l6-5-12-9m0 10 12-9-6-5"/></svg>`;
        const devCopy = el('span', 'settings-device-copy');
        const netLabel = fig.wifiSsid === 'iPhone' ? t.wifiHotspot : fig.wifiSsid;
        devCopy.append(el('strong', '', fig.name), el('small', '', `${netLabel} · ${t.batteryShort} ${fig.batteryText}`));
        const stateLbl = el('span', `${idx === 0 ? 'live-device-state' : 'settings-row-val'}${fig.online ? ' is-on' : ''}`, fig.online ? t.connected : t.disconnected);
        figBtn.append(iconBox, devCopy, stateLbl, el('span', 'settings-chevron', '›'));
        figBtn.addEventListener('click', () => openDeviceSub(fig.id));
        figureCard.append(figBtn);
      });
      const addRow = el('button', 'settings-row settings-add-figure', t.addFigure);
      addRow.type = 'button';
      addRow.addEventListener('click', () => openPairSub(1, 'add'));
      figureCard.append(addRow);
    }
    scrollBody.append(figureCard);

    // Group 2: Chat Preferences (Web Search only)
    scrollBody.append(el('div', 'settings-group-label', t.gChat));
    const chatCard = el('div', 'settings-card');
    const wRow = el('div', 'settings-row static');
    wRow.append(el('span', 'settings-row-title', t.webSearch), makeSwitch(state.webSearch, t.webSearch, (v) => {
      state.webSearch = v;
      nativeSend('settings-patch', { web_search: v });
    }));
    chatCard.append(wRow);
    scrollBody.append(chatCard);

    // Group 3: Usage & API Key
    scrollBody.append(el('div', 'settings-group-label', t.gQuota));
    const quotaCard = el('div', 'settings-card');
    const quotaRow = el('button', 'settings-row');
    quotaRow.type = 'button';
    const qPct = Math.max(0, Math.min(100, Math.round(state.usage.leftRatio * 100)));
    quotaRow.append(
      el('span', 'settings-row-title', state.usage.byokActive ? t.usingByok : t.quotaLeft(qPct)),
      el('span', 'settings-chevron', '›'),
    );
    quotaRow.addEventListener('click', openByokSub);
    quotaCard.append(quotaRow);
    scrollBody.append(quotaCard);

    // Group 4: Account (Reset Relationship / Switch Account / Log Out)
    scrollBody.append(el('div', 'settings-group-label', t.gAccount));
    const accCard = el('div', 'settings-card');

    const resetRow = el('button', 'settings-row');
    resetRow.type = 'button';
    resetRow.append(el('span', 'settings-row-title', t.resetRel), el('span', 'settings-chevron', '›'));
    resetRow.addEventListener('click', openResetSub);

    const accTip = el('p', 'settings-status center');
    accTip.setAttribute('role', 'status');

    const switchRow = el('button', 'settings-row');
    switchRow.type = 'button';
    switchRow.append(el('span', 'settings-row-title', t.switchAccount), el('span', 'settings-chevron', '›'));
    switchRow.addEventListener('click', openSwitchAccountSub);

    const logoutRow = el('button', 'settings-row danger');
    logoutRow.type = 'button';
    logoutRow.append(el('span', 'settings-row-title', t.logout), el('span', 'settings-chevron', '›'));
    logoutRow.addEventListener('click', () => {
      nativeSend('logout');
      if (window.parent && window.parent !== window) {
        closeAll();
        window.parent.postMessage({ type: 'aimeu-auth', action: 'logout' }, '*');
      } else {
        accTip.textContent = t.loggedOutTip;
      }
    });

    accCard.append(resetRow, switchRow, logoutRow);
    scrollBody.append(accCard, accTip);
  }

  window.syncSettingsFromPilot = (data) => {
    if (!data || typeof data !== 'object') return;
    if (data.herName) state.herName = data.herName;
    if (data.userName) state.userName = data.userName;
    if (data.birth) state.birth = data.birth;
    if (Array.isArray(data.figures)) {
      state.figures = data.figures;
    } else if (typeof data.connected === 'boolean') {
      if (data.connected && state.figures.length === 0) {
        state.figures.push({
          id: 'AIFIG-01',
          name: state.herName,
          wifiSsid: data.wifiSsid || 'Home-WiFi',
          batteryText: data.batteryText || '92%',
          firmware: '0.5.20',
          online: true,
        });
      } else if (state.figures[0]) {
        state.figures[0].online = data.connected;
        if (data.batteryText) state.figures[0].batteryText = data.batteryText;
        if (data.wifiSsid) state.figures[0].wifiSsid = data.wifiSsid;
      }
    }
    if (data.usage) {
      if (typeof data.usage.byok_active === 'boolean') state.usage.byokActive = data.usage.byok_active;
      if (Number.isFinite(Number(data.usage.left_ratio))) state.usage.leftRatio = Number(data.usage.left_ratio);
      if (data.usage.grade) state.usage.grade = data.usage.grade;
    }
    if (data.settings && typeof data.settings.web_search === 'boolean') {
      state.webSearch = data.settings.web_search;
    }
    syncLivingRoom();
    if (!settingsPage.hidden && state.activeView === 'main') renderMain();
  };

  function closeAll() {
    clearTimeout(bleTimer);
    clearTimeout(wifiTimer);
    state.activeView = 'main';
    state.editingFigureId = null;
    subOverlay.hidden = true;
    settingsPage.hidden = true;
    toggle.focus();
  }

  backBtn.addEventListener('click', closeAll);
  settingsPage.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!subOverlay.hidden) {
        if (state.pairMode === 'switchWifi' && state.activeView === 'pair' && state.editingFigureId) {
          openDeviceSub(state.editingFigureId);
        } else {
          closeSubPage();
        }
      } else {
        closeAll();
      }
    }
  });

  dock.querySelector('[data-dock="settings"],[aria-label="设置"]').addEventListener('click', () => {
    setTimeout(() => {
      renderMain();
      settingsPage.hidden = false;
      setExpanded(false);
      backBtn.focus();
    }, motion.matches ? 0 : 300);
  });

  renderMain();
  syncLivingRoom();
}
