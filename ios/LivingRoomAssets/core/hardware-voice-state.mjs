/**
 * Pure state machine & unknown-safe display formatters for Aimeu v2 hardware
 * push-to-talk + interrupt interactions, returning-user fast entry, and
 * separated quota / device battery views.
 *
 * Strictly zero timers: state transitions ONLY occur on explicit confirmable
 * hardware/service receipt events (`hold_start`, `release_wait`, `play_start`,
 * `play_end`, `short_press`, `missing_receipt`, `reset`).
 */

export const MISSING_RECEIPTS_CATALOG = Object.freeze([
  'BLE 状态变更主动推送 (Notify)：目前仅有 1.5s 轮询，按住/松开瞬态可能漏帧',
  '短按误触回执码：需明确上报 short_press_ignored 区分“有效短录”与“误触提示音”',
  'BLE 侧实体打断事件回执：PLAY 态再次按住按键需显式上报 physical_interrupted',
  '云端语音就绪实时推送：需补充设备上线/语音服务就绪状态确认与绑定接口',
]);

export function createHardwareVoiceState() {
  return {
    phase: 'idle', // 'idle' | 'rec' | 'wait' | 'play' | 'unconfirmed'
    turnSeq: 0,
    interruptedCount: 0,
    shortPressCount: 0,
    firstTurnCompleted: false,
    lastReceiptSource: 'none',
    notice: '按住手办上的按键说话，松开听回答',
    missingReceipts: [],
  };
}

export function applyHardwareReceipt(state, event = {}) {
  const prev = state || createHardwareVoiceState();
  const type = event.type;
  const receiptSource = event.receiptSource || 'simulated_receipt';

  if (type === 'reset') {
    return {
      state: createHardwareVoiceState(),
      interrupted: false,
      appendTurn: null,
    };
  }

  if (type === 'hold_start') {
    if (prev.phase === 'play') {
      return {
        state: {
          ...prev,
          phase: 'rec',
          turnSeq: prev.turnSeq + 1,
          interruptedCount: prev.interruptedCount + 1,
          lastReceiptSource: receiptSource,
          notice: '已打断当前播报，开始新一轮收音（手办正在收音）',
          missingReceipts: [],
        },
        interrupted: true,
        appendTurn: null,
      };
    }
    return {
      state: {
        ...prev,
        phase: 'rec',
        turnSeq: prev.turnSeq + 1,
        lastReceiptSource: receiptSource,
        notice: '按住收音中…（松开手办按键结束说话）',
        missingReceipts: [],
      },
      interrupted: false,
      appendTurn: null,
    };
  }

  if (type === 'release_wait') {
    if (prev.phase !== 'rec') {
      return {
        state: {
          ...prev,
          lastReceiptSource: receiptSource,
          notice: '需先收到 REC 收音状态，再接收松开等待回执',
        },
        interrupted: false,
        appendTurn: null,
      };
    }
    return {
      state: {
        ...prev,
        phase: 'wait',
        lastReceiptSource: receiptSource,
        notice: '已松开 · 等待手办响应（未就绪前绝不跳过）',
        missingReceipts: [],
      },
      interrupted: false,
      appendTurn: null,
    };
  }

  if (type === 'play_start') {
    if (prev.phase !== 'wait') {
      return {
        state: {
          ...prev,
          lastReceiptSource: receiptSource,
          notice: '需先处于 WAIT 处理中状态才可进入 PLAY 播放',
        },
        interrupted: false,
        appendTurn: null,
      };
    }
    return {
      state: {
        ...prev,
        phase: 'play',
        lastReceiptSource: receiptSource,
        notice: '手办正在播放回答（播放时再次按住手办按键可立即打断）',
        missingReceipts: [],
      },
      interrupted: false,
      appendTurn: null,
    };
  }

  if (type === 'play_end') {
    if (prev.phase !== 'play') {
      return {
        state: {
          ...prev,
          lastReceiptSource: receiptSource,
          notice: '当前不在 PLAY 播放态，忽略播完回执',
        },
        interrupted: false,
        appendTurn: null,
      };
    }
    const uText = typeof event.userText === 'string' ? event.userText.trim() : '';
    const aText = typeof event.assistantText === 'string' ? event.assistantText.trim() : '';
    const hasContent = Boolean(uText || aText);
    return {
      state: {
        ...prev,
        phase: 'idle',
        firstTurnCompleted: true,
        lastReceiptSource: receiptSource,
        notice: '播完恢复可用 · 无需每轮打开 App',
        missingReceipts: [],
      },
      interrupted: false,
      appendTurn: hasContent
        ? {
            source: 'board_voice',
            turnSeq: prev.turnSeq,
            userText: uText || '(语音转写)',
            assistantText: aText || '(手办已回复)',
          }
        : null,
    };
  }

  if (type === 'short_press') {
    return {
      state: {
        ...prev,
        phase: 'idle',
        shortPressCount: prev.shortPressCount + 1,
        lastReceiptSource: receiptSource,
        notice: '短按误触 · 沿用手办提示音（已拦截，未生成空消息）',
        missingReceipts: [],
      },
      interrupted: false,
      appendTurn: null,
    };
  }

  if (type === 'missing_receipt') {
    const missing = Array.isArray(event.missing) && event.missing.length
      ? [...event.missing]
      : [...MISSING_RECEIPTS_CATALOG];
    return {
      state: {
        ...prev,
        phase: 'unconfirmed',
        lastReceiptSource: 'missing',
        notice: '未收到可确认的设备回执（不使用计时器模拟成功）',
        missingReceipts: missing,
      },
      interrupted: false,
      appendTurn: null,
    };
  }

  return { state: prev, interrupted: false, appendTurn: null };
}

export function formatQuotaDisplay(usage) {
  if (!usage || typeof usage.left_ratio !== 'number' || Number.isNaN(usage.left_ratio)) {
    return {
      widthPct: 0,
      text: '待接口回执',
      detail: '同账号跨入口（App + 手办）合并计算 · 未知值不填满',
      isKnown: false,
    };
  }
  const pct = Math.round(Math.min(1, Math.max(0, usage.left_ratio)) * 100);
  return {
    widthPct: pct,
    text: `${pct}%`,
    detail: '同账号跨入口（App + 手办）合并计算',
    isKnown: true,
  };
}

export function formatBatteryDisplay(device) {
  if (!device) {
    return {
      visible: false,
      widthPct: 0,
      text: '--',
      isKnown: false,
    };
  }
  if (typeof device.battery_pct !== 'number' || Number.isNaN(device.battery_pct)) {
    return {
      visible: true,
      widthPct: 0,
      text: '--（待设备回执）',
      isKnown: false,
    };
  }
  const pct = Math.round(Math.min(100, Math.max(0, device.battery_pct)));
  return {
    visible: true,
    widthPct: pct,
    text: `${pct}%`,
    isKnown: true,
  };
}

export function resolveOnboardingEntry({ profileComplete = false, devices = [] } = {}) {
  const list = Array.isArray(devices) ? devices : [];
  const boundOnline = list.find((d) => d && d.serverBound && d.online);
  if (profileComplete && boundOnline) {
    return {
      step: 's6',
      activeCharacterId: boundOnline.character_id || 'xiaojing',
      skipProfileAndPairing: true,
    };
  }
  return {
    step: profileComplete ? 'branch' : 's1',
    activeCharacterId: 'meu',
    skipProfileAndPairing: false,
  };
}
