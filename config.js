/**
 * 遊戲核心設定與角色資料
 * 若要替換角色圖片，請將圖檔放到專案資料夾（例如 ./assets/winnie.png），
 * 並將下方對應角色的 imageUrl 填入圖片路徑即可。
 * 若 imageUrl 為空字串（""）或圖片載入失敗，遊戲會自動渲染圓形徽章與文字代號。
 */

export const GAME_CONFIG = {
  boardSize: 8,
  basePointsPerTile: 35,
  extraTileBonus: 20, // 單次消除超過 3 顆時，每多 1 顆額外加分
  specialCreateBonus: 80,
  specialTriggerBonus: 110,
  comboSwapBonus: 260,
  swipeThresholdPx: 22,
  timings: {
    swapMs: 115,
    matchMs: 165,
    fallBaseMs: 85,
    fallPerRowMs: 26,
    cascadePauseMs: 35,
    idleHintMs: 4000,
    fxMs: 260,
    shuffleNoticeMs: 360,
    shuffleMoveMs: 300,
  },
};

export const BLITZ_CONFIG = {
  durationSeconds: 90,
  warningThresholdSec: 10,
  timeBonusSeconds: 3,
  timeBonusSpawnChance: 0.068,
  maxTimeBonusOnBoard: 3,
  initialTimeBonusCount: 1,
  feverDurationMs: 10000,
  feverMultiplier: 2,
  feverEnergyPerTile: 2.9,
  feverComboBonus: 3.5,
  feverSpecialBonus: 7.5,
  feverDecayPerSec: 3.4,
  feverDecayDelayMs: 2600,
  comboWindowMs: 2400,
  leaderboardKey: 'cindy_trash_blitz_top5_v1',
  leaderboardLimit: 5,
  specialRates: {
    initialSeedCount: 2,
    match3BonusChance: 0.18,
    match3BonusChanceFever: 0.30,
    refillSpecialChance: 0.045,
    refillSpecialChanceFever: 0.075,
  },
};

/**
 * 角色設定：只要在陣列中新增一筆設定即可擴充新角色
 * - imageUrl：圖片路徑（支援中文檔名），留空則自動顯示文字徽章
 * - imagePosition / imageScale / imageOrigin（選填）：微調頭像焦點，預設為置中偏上 (50% 30%)
 */
export const CHARACTERS = [
  {
    id: 'comomo',
    name: 'Comomo',
    label: 'Comomo',
    bgStart: '#7DD3FC',
    bgEnd: '#38BDF8',
    borderColor: '#0284C7',
    textColor: '#0C4A6E',
    imageUrl: './assets/comomo.jpg',
    imagePosition: '50% 45%',
    imageScale: 1,
    imageOrigin: '50% 50%',
  },
  {
    id: 'winnie',
    name: '小熊維尼',
    label: '小熊維尼',
    bgStart: '#FFD95A',
    bgEnd: '#F59E0B',
    borderColor: '#D97706',
    textColor: '#5A3200',
    imageUrl: './assets/小熊維尼.jpg',
    imagePosition: '76% 32%',
    imageScale: 1.28,
    imageOrigin: '64% 38%',
  },
  {
    id: 'alin',
    name: '阿琳2',
    label: '阿琳',
    bgStart: '#FF5A5F',
    bgEnd: '#DC143C',
    borderColor: '#9B0B24',
    textColor: '#FFFFFF',
    imageUrl: './assets/阿琳2.jpg',
    imagePosition: '50% 40%',
    imageScale: 1,
    imageOrigin: '50% 50%',
  },
  {
    id: 'donald',
    name: '唐老鴨',
    label: '唐老鴨',
    bgStart: '#60A5FA',
    bgEnd: '#2563EB',
    borderColor: '#1D4ED8',
    textColor: '#FFFFFF',
    imageUrl: './assets/唐老鴨.jpg',
    imagePosition: '48% 66%',
    imageScale: 1,
    imageOrigin: '50% 50%',
  },
  {
    id: 'momo',
    name: 'Momo熊',
    label: 'Momo熊',
    bgStart: '#FF85B8',
    bgEnd: '#EC4899',
    borderColor: '#BE185D',
    textColor: '#FFFFFF',
    imageUrl: './assets/momo熊.jpg',
    imagePosition: '46% 42%',
    imageScale: 1,
    imageOrigin: '50% 50%',
  },
  {
    id: 'arui',
    name: '阿叡',
    label: '阿叡',
    bgStart: '#6EE7B7',
    bgEnd: '#10B981',
    borderColor: '#047857',
    textColor: '#064E3B',
    imageUrl: './assets/阿叡.jpg',
    imagePosition: '50% 35%',
    imageScale: 1.05,
    imageOrigin: '50% 38%',
  },
];

export const COMBO_CALLOUTS = {
  2: { text: 'Sweet!', tier: 'sweet' },
  3: { text: 'Delicious!', tier: 'delicious' },
  4: { text: 'Amazing!', tier: 'amazing' },
  5: { text: 'Divine!!', tier: 'divine' },
};

/**
 * 彩虹球彩蛋（每張每局最多觸發一次；顯示 2 秒、不擋操作）
 * 優先順序：本局第 1 次彩虹球 → 阿叡2；之後依序檢查 白袍 → 維尼 → 睡著 → 烤肉讚 → 麵包超人
 */
export const RAINBOW_EASTER_EGGS = {
  durationMs: 2000,
  first: { id: 'arui2', imageUrl: './assets/阿叡2.jpg', caption: '尼好厲害ㄛ~' },
  rules: [
    { id: 'whitecoat', imageUrl: './assets/阿叡_白袍.jpg', caption: '時間快到了 我看你也不過如此嘛', maxTimeSec: 30 },
    { id: 'winnie', imageUrl: './assets/阿叡_維尼.jpg', caption: '你是不是消了很多維尼', minScore: 200000, targetCharId: 'winnie' },
    { id: 'sleep', imageUrl: './assets/阿叡_睡著.jpg', caption: '你這局打這麼久我都快睡著了', minScore: 1000000 },
    { id: 'skewer', imageUrl: './assets/阿叡_烤肉讚.jpg', caption: '尼真棒 給你一個讚', minScore: 500000 },
    { id: 'anpanman', imageUrl: './assets/阿叡_麵包超人.jpg', caption: '哇塞你該不會是玩遊戲的天才吧', minScore: 300000 },
  ],
};

/** 剩餘時間加到超過 120 秒：扣 30 秒、加 1,000,000 分 */
export const TIME_JACKPOT_EASTER_EGG = {
  id: 'timejackpot',
  imageUrl: './assets/時間太多彩蛋.jpg',
  caption: '被鴨子發現你時間太多了捏',
  badge: '-30秒  +1,000,000分！',
  durationMs: 2200,
  thresholdSec: 120,
  penaltySec: 30,
  bonusScore: 1000000,
  cooldownMs: 1500,
};

/**
 * v3 高爽度機制設定
 * - 限時小任務：開局約 10–12 秒出現第一個，之後每隔約 20–24 秒一個，每個持續 15 秒
 * - 黃金角色：開局約 18 秒第一次，之後每隔約 26–30 秒，持續 10 秒、該角色分數 ×3
 * - 最後衝刺：剩餘時間 <= 15 秒時所有消除分數 ×2
 */
export const V3_CONFIG = {
  mission: {
    durationMs: 15000,
    firstDelayMs: [10000, 12000],
    intervalMs: [20000, 24000],
    resultHoldMs: 1500,
    characterGoal: 10,
    comboGoal: 3,
    specialGoal: 1,
  },
  golden: {
    durationMs: 10000,
    firstDelayMs: [17000, 19000],
    intervalMs: [26000, 30000],
    multiplier: 3,
  },
  lastSpurt: {
    thresholdSec: 15,
    multiplier: 2,
    heartbeatFromSec: 10,
    calloutCooldownMs: 4000,
  },
};
