import {formatBatteryDisplay, formatQuotaDisplay} from './hardware-voice-state.mjs';

// Never combine one figure's name or connectivity with another one's charge.
export function selectedFigure(figures, activeId) {
  if (activeId) return figures.find(f => f.id === activeId) || null;
  return figures.find(f => f.online || f.reportedOnline) || figures[0] || null;
}

export function batteryGauge(figure) {
  const online = figure?.online === true || figure?.reportedOnline === true;
  let pct = figure?.battery_pct;
  // The native bridge sends a number. Older reviews used a formatted percentage.
  if (pct == null && /^\d+(?:\.\d+)?%$/.test(figure?.batteryText)) {
    pct = Number(figure.batteryText.slice(0, -1));
  }
  const valid = online && Number.isFinite(pct) && pct >= 0 && pct <= 100;
  const reading = formatBatteryDisplay(figure && {battery_pct: valid ? pct : null});
  return {...reading, online, text: reading.isKnown ? reading.text : '--'};
}

export function accountGauge(usage, keyLabel = '自有 Key') {
  if (usage.byokActive) return {isKnown:false, widthPct:0, text:keyLabel, mode:'key'};
  const ratio = usage.grade === 'blocked' ? 0 : usage.leftRatio;
  const reading = formatQuotaDisplay({left_ratio:Number.isFinite(ratio) ? ratio : null});
  return {isKnown:reading.isKnown, widthPct:reading.widthPct,
    text:reading.isKnown ? reading.text : '--', mode:reading.isKnown ? 'platform' : 'unknown'};
}

function renderRow(root, kind, reading, label, value) {
  const track = root.querySelector('.status-track.'+kind);
  if (!track) return;
  const row = track.closest('.status-row');
  row.hidden = reading.visible === false;
  row.querySelector('.status-name').textContent = label;
  row.querySelector('.status-value').textContent = value;
  track.hidden = reading.mode === 'key';
  const fill = track.querySelector('.status-fill');
  fill.style.width = reading.widthPct+'%';
  fill.dataset.grade = reading.isKnown ? 'known' : reading.mode || 'unknown';
}

export function paintCompanionStatus(root, figure, usage, en, keyLabel, roleName) {
  if (!root) return;
  const battery = batteryGauge(figure), quota = accountGauge(usage, keyLabel);
  const offline = en ? 'Offline' : '离线';
  const value = battery.online ? battery.text : offline;
  const chip = root.querySelector('.battery-badge');
  if (chip) {
    chip.hidden = !battery.visible;
    chip.dataset.state = !battery.online ? 'offline' : !battery.isKnown ? 'unknown'
      : battery.widthPct <= 20 ? 'low' : 'normal';
    chip.style.setProperty('--level',battery.widthPct+'%');
    chip.querySelector('.battery-amount').textContent = value;
    const desc = root.querySelector('.companion-device');
    desc.hidden = !battery.visible;
    const name = figure?.name || (en ? 'Figure' : '手办');
    desc.textContent = name === roleName
      ? (battery.online ? (en ? 'Figure online' : '手办在线') : (en ? 'Figure offline' : '手办离线'))
      : (en ? 'Figure · ' : '手办 · ') + name;
    desc.title = name;
    const avatar = root.querySelector('.status-avatar');
    if (battery.visible) avatar.setAttribute('aria-describedby',chip.id);
    else avatar.removeAttribute('aria-describedby');
    chip.setAttribute('aria-label', name + (en ? ' battery ' : ' 电量 ') +
      (battery.online && !battery.isKnown ? (en ? 'Unavailable' : '暂无数据') : value));
  }
  renderRow(root,'battery',battery,en?'Battery':'电量',value);
  renderRow(root,'energy',quota,en?'Quota':'今日额度',quota.text);
}
