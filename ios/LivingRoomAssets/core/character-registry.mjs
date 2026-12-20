/**
 * CharacterRegistry (v2.0 · meu-first decoupled architecture)
 *
 * Single cross-platform manifest schema mirrored in Swift (`CharacterRegistry.swift` in Stage 2).
 * Primary key is ALWAYS `character_id` (never display name or hardware device name).
 *
 * Asset paths resolve relative to `apps/ios/LivingRoomAssets/`.
 */

export const MEU_CONCEPTS = {
  v1: {
    id: 'v1',
    code: 'Concept 1',
    nameZh: '方案一 · 苹果高亮釉瓷版',
    nameEn: 'Concept 1 · AirPods Gloss Ceramic',
    subtitleZh: '1:1 严格还原图标轮廓 · 类 AirPods 洁白高光聚碳酸酯/釉瓷壳体',
    subtitleEn: '1:1 icon silhouette · high-gloss snow-white AirPods-grade ceramic finish',
    cavityNotesZh: '前壳一体无接缝（合模线藏于底/背部），零屏幕，固定镶嵌高光深海蓝 `#09214A` 静态眼眸，底面三足稳固落座',
    cavityNotesEn: 'Seamless front monocoque (rear/bottom hidden cavity closure), static glossy inlaid eyes, zero screen',
    portabilityZh: '掌心体量 · 3:2:3 紧凑图标廓形 · 纯净耐刮高光，桌面与口袋随携皆宜',
    portabilityEn: 'Palm-sized compact M-arch · crisp glossy durability · easy pocket carry',
    image: '../core/assets/meu-concept-1.png?v=2',
    cardImage: '../core/assets/meu-concept-1-card.png?v=2',
  },
  v2: {
    id: 'v2',
    code: 'Concept 2',
    nameZh: '方案二 · 温润暖白珠光瓷版',
    nameEn: 'Concept 2 · Warm Pearlescent Bone China',
    subtitleZh: '1:1 同形轮廓 · 细骨瓷暖象牙白珠光釉（Apple Watch Edition Ceramic 质感）',
    subtitleEn: '1:1 icon silhouette · warm gallery bone-porcelain pearlescent glaze',
    cavityNotesZh: '无正面合模缝，一体光洁壳体内藏声学单腔，固定深蓝嵌件眼，比冷白多一分温暖家居工艺感',
    cavityNotesEn: 'Seamless monocoque pearlescent ceramic shell housing single acoustic cavity; static inlaid eyes',
    portabilityZh: '紧凑稳重 · 温和反光不刺眼 · 兼具桌面摆件质感与随身便携度',
    portabilityEn: 'Compact pebble profile · warm glare-free specular polish · art-object presence',
    image: '../core/assets/meu-concept-2.png?v=2',
    cardImage: '../core/assets/meu-concept-2-card.png?v=2',
  },
  v3: {
    id: 'v3',
    code: 'Concept 3',
    nameZh: '方案三 · 冰釉微透高光版',
    nameEn: 'Concept 3 · Clear-Coat Ice Glaze',
    subtitleZh: '1:1 同形轮廓 · 纯白亮瓷内核叠加透明清漆/冰透边缘折射层',
    subtitleEn: '1:1 icon silhouette · pure white core under optical clear-coat ice-rim glaze',
    cavityNotesZh: '双料套层高光清漆工艺（成本可控、零面部屏幕），纯白正面+边缘冰蓝清透折射与静态深海蓝眼眸形成通透层次',
    cavityNotesEn: 'Double-shot clear-over-white glossy coat with subtle ice-blue rim depth; zero screen',
    portabilityZh: '外层高硬度耐指纹清漆 · 圆润无棱角 · 光线下极具辨识度',
    portabilityEn: 'Hard-coat optical polish · fingerprint resistant · unmistakable translucent rim depth',
    image: '../core/assets/meu-concept-3.png?v=2',
    cardImage: '../core/assets/meu-concept-3-card.png?v=2',
  },
};

const MEU_LAMP_SVG = `<svg viewBox="0 0 60 60" aria-hidden="true"><rect x="18" y="13" width="24" height="24" rx="12" fill="#e6f2fd" stroke="#8ec0f5" stroke-width="1.8"/><path d="M18 30c0-5 4-9 8-9 2.5 0 4 1.6 4 3.4 0-1.8 1.6-3.4 4-3.4 4 0 8 4 8 9" fill="#ffffff" stroke="#5b9ce8" stroke-width="1.6" stroke-linecap="round"/><rect x="24" y="38" width="12" height="5" rx="2.5" fill="#5488c5"/><path d="M27 46h6" stroke="#84bbdf" stroke-width="2.2" stroke-linecap="round"/></svg>`;

const MEU_DIARY_SVG = `<svg viewBox="0 0 60 60" aria-hidden="true"><rect x="14" y="8" width="32" height="43" rx="4" fill="#eef4fc" stroke="none"/><path d="M12 12a4 4 0 0 1 4-4h27v39H16a4 4 0 0 0-4 4Z" fill="#3a7fd9" stroke="none"/><path d="M17 10v37" stroke="#c3def7" stroke-width="1.4" fill="none"/><path d="M21 29c0-5 3.6-8.5 6.8-8.5 2.1 0 3.2 1.4 3.2 2.9 0-1.5 1.1-2.9 3.2-2.9 3.2 0 6.8 3.5 6.8 8.5 0 2.6-1.8 4-3.6 4-1.4 0-2.5-.9-3.2-2-.8 1.2-1.9 2-3.2 2s-2.4-.8-3.2-2c-.7 1.1-1.8 2-3.2 2-1.8 0-3.6-1.4-3.6-4Z" fill="#ffffff" stroke="none"/><circle cx="28" cy="27.5" r="1.15" fill="#102d59"/><circle cx="34" cy="27.5" r="1.15" fill="#102d59"/></svg>`;

const WHALE_LAMP_SVG = `<svg viewBox="0 0 60 60" aria-hidden="true"><path fill="#81b8e5" stroke="none" d="M12 33c2-7 8-11 17-11 8 0 13 4 16 9l9-5-2 8 3 7-10-3c-3 6-9 9-17 9-11 0-18-5-16-14Z"/><path fill="#d7ecfa" stroke="none" d="M15 37c4 4 9 5 15 5 6 0 10-1 13-4-1 7-8 9-15 9-7 0-12-3-13-10Z"/><circle cx="25" cy="31" r="1.7" fill="#245180" stroke="none"/><path d="M30 18c-2-3-1-5 1-7m2 7c1-3 3-4 5-4" fill="none" stroke="#84bbdf" stroke-width="2.2" stroke-linecap="round"/></svg>`;

const WHALE_DIARY_SVG = `<svg viewBox="0 0 60 60" aria-hidden="true"><rect x="14" y="8" width="32" height="43" rx="4" fill="#e8eff8" stroke="none"/><path d="M12 12a4 4 0 0 1 4-4h27v39H16a4 4 0 0 0-4 4Z" fill="#5488c5" stroke="none"/><path d="M17 10v37" stroke="#b8d6ed" stroke-width="1.4" fill="none"/><path fill="#e8f6ff" stroke="none" d="M20 28c1-4 5-6 10-6 4 0 7 2 8 5l5-2-1 4 1 4-5-1c-2 3-5 5-9 5-6 0-10-3-9-9Z"/><circle cx="27" cy="27.5" r="1" fill="#5488c5" stroke="none"/><path d="M29 20c-1-2 0-3 1-4m2 4c1-2 2-2 3-2" stroke="#e8f6ff" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>`;

export const CHARACTER_MANIFESTS = {
  meu: {
    id: 'meu',
    kind: 'brand_companion',
    isThirdPartyFanPack: false,
    requiresHardware: false,
    defaultName: { zh: 'meu', en: 'meu' },
    roleBadge: { zh: '数字伙伴 · 默认出场', en: 'Digital Companion' },
    personalityHint: {
      zh: '温柔克制、认真倾听、带有一点松弛的治愈感',
      en: 'Warm, attentive, unhurried daily listener',
    },
    roomAssets: {
      portrait: '../core/assets/meu-room-shell.png',
      wide: '../core/assets/meu-room-shell-wide.png',
    },
    avatarAsset: '../assets/aimeu-icon-1024.png',
    stageType: 'meu_porcelain',
    wallLampSvg: MEU_LAMP_SVG,
    wallDiarySvg: MEU_DIARY_SVG,
    diaryTitle: { zh: 'meu 的手记', en: "meu's Notes" },
    diaryPromptNote: {
      zh: '暂无手记内容；当真实服务接入后，meu 会为你记下每天的小事。',
      en: 'No notes yet. Once synced with backend memory, meu keeps gentle daily notes here.',
    },
    greetingSamples: {
      zh: [
        '我在呢，今天过得怎么样？不管有没有手办，都可以随时找我聊两句。',
        '窗外的天色很舒服，刚才发生什么有趣或者烦心的事了吗？',
      ],
      en: [
        "I'm right here. How has your day been? We can always talk right here in the living room.",
        'The daylight outside looks gentle today. Anything on your mind?',
      ],
    },
    resetLabel: { zh: '重新认识 meu', en: 'Reset meu Memory' },
    storagePrefix: 'aimeu.char.meu',
    legacyStoragePrefix: null,
  },
  xiaojing: {
    id: 'xiaojing',
    kind: 'figure_pilot',
    isThirdPartyFanPack: true,
    requiresHardware: true,
    defaultName: { zh: '小鲸', en: 'Xiaojing' },
    roleBadge: { zh: '限定手办角色 · 首批 20 台内测', en: 'Figure Companion · 20-Unit Pilot' },
    personalityHint: {
      zh: '陪伴在侧的手办伙伴，手机文字与手办语音共用同账号记忆',
      en: 'Physical figure companion with shared voice & app text memory',
    },
    roomAssets: {
      portrait: '../assets/s6-room-shell.png',
      wide: '../assets/s6-room-shell-wide.png',
    },
    avatarAsset: '../assets/dock-avatar-2.png',
    stageType: 'sprite_sheet',
    stageSprite: '../assets/xiaojing-s3-sheet.png',
    revealCardSprite: '../assets/xiaojing-s3-peek-sheet.png',
    wallLampSvg: WHALE_LAMP_SVG,
    wallDiarySvg: WHALE_DIARY_SVG,
    diaryTitle: { zh: '小鲸的日记', en: "Xiaojing's Diary" },
    diaryPromptNote: {
      zh: '暂无新日记；按住手办说话或在聊天页发文字，都会合并到她的回忆里。',
      en: 'No diary entry yet. Both figure voice and app text sync into her timeline.',
    },
    greetingSamples: {
      zh: [
        '收到啦！我已经记住你们刚绑定好，以后手办语音和手机文字都会接在同一条时间线上。',
        '今天也一直放在桌边陪着你呢，想随时按头跟我说话，或者在这里打字都可以。',
      ],
      en: [
        "Got it! Your figure and app text are linked on the same timeline now.",
        "I'm right here on your desk—press my head to talk or text me anytime.",
      ],
    },
    resetLabel: { zh: '重新认识小鲸', en: 'Reset Xiaojing Memory' },
    storagePrefix: 'aimeu.char.xiaojing',
    legacyStoragePrefix: 'xiaojing',
  },
};

export function getCharacterManifest(characterId, meuConceptId = 'v3') {
  const manifest = CHARACTER_MANIFESTS[characterId] || CHARACTER_MANIFESTS.meu;
  if (manifest.id !== 'meu') return manifest;
  const concept = MEU_CONCEPTS[meuConceptId] || MEU_CONCEPTS.v3;
  return {
    ...manifest,
    concept,
    conceptImage: concept.image,
    conceptCardImage: concept.cardImage,
  };
}

/**
 * Resolve which character the user lands on after sign-in / cold start.
 * Protects legacy accounts from silently losing Xiaojing continuity when upgrading to v2.
 */
export function resolveInitialCharacter({ savedCharacterId, devices = [], hasLegacyXiaojingHistory = false } = {}) {
  if (savedCharacterId && CHARACTER_MANIFESTS[savedCharacterId]) {
    if (savedCharacterId === 'meu' || !CHARACTER_MANIFESTS[savedCharacterId].requiresHardware) {
      return savedCharacterId;
    }
    const stillBound = devices.some((d) => (d.character_id || d.characterId) === savedCharacterId);
    if (stillBound || hasLegacyXiaojingHistory) {
      return savedCharacterId;
    }
  }
  const boundFigure = devices.find((d) => {
    const cid = d.character_id || d.characterId;
    return cid && CHARACTER_MANIFESTS[cid];
  });
  if (boundFigure) {
    return boundFigure.character_id || boundFigure.characterId;
  }
  if (hasLegacyXiaojingHistory) {
    return 'xiaojing';
  }
  return 'meu';
}

export function getUnlockedCharacters({ devices = [], hasLegacyXiaojingHistory = false } = {}) {
  const ids = ['meu'];
  for (const dev of devices) {
    const cid = dev.character_id || dev.characterId;
    if (cid && CHARACTER_MANIFESTS[cid] && !ids.includes(cid)) {
      ids.push(cid);
    }
  }
  if (hasLegacyXiaojingHistory && !ids.includes('xiaojing')) {
    ids.push('xiaojing');
  }
  return ids;
}

export function characterStorageKey(characterId, domain) {
  const cid = CHARACTER_MANIFESTS[characterId] ? characterId : 'meu';
  return `${CHARACTER_MANIFESTS[cid].storagePrefix}.${domain}.v2`;
}

export function readScopedStorage(storage, characterId, domain) {
  const key = characterStorageKey(characterId, domain);
  const raw = storage.getItem(key);
  if (raw !== null && raw !== undefined) return raw;
  const manifest = CHARACTER_MANIFESTS[characterId];
  if (manifest?.legacyStoragePrefix) {
    const legacyKey = `${manifest.legacyStoragePrefix}.${domain}.demo.v1`;
    const legacyVal = storage.getItem(legacyKey);
    if (legacyVal !== null && legacyVal !== undefined) return legacyVal;
  }
  return null;
}

export function writeScopedStorage(storage, characterId, domain, value) {
  const key = characterStorageKey(characterId, domain);
  storage.setItem(key, value);
  return key;
}
