/**
 * Web Audio API 合成音效模組（無需外部音檔）
 */

const COMBO_SCALE_FREQS = [
  523.25,
  587.33,
  659.25,
  698.46,
  783.99,
  880.0,
  987.77,
  1046.5,
  1174.66,
  1318.51,
];

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensureContext() {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock() {
    this._ensureContext();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.muted) {
      this.unlock();
      this.playSelect();
    }
    return this.muted;
  }

  isMuted() {
    return this.muted;
  }

  _playTone({
    type = 'sine',
    freqStart = 440,
    freqEnd = null,
    startOffset = 0,
    duration = 0.1,
    peakGain = 0.12,
  }) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + startOffset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== null && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.012, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.015);
    } catch {
      // 忽略無音訊裝置環境的錯誤
    }
  }

  playSelect() {
    this._playTone({
      type: 'sine',
      freqStart: 660,
      freqEnd: 820,
      duration: 0.06,
      peakGain: 0.08,
    });
  }

  playSwap() {
    this._playTone({
      type: 'triangle',
      freqStart: 380,
      freqEnd: 620,
      duration: 0.11,
      peakGain: 0.09,
    });
  }

  playInvalid() {
    this._playTone({
      type: 'triangle',
      freqStart: 320,
      freqEnd: 260,
      startOffset: 0,
      duration: 0.08,
      peakGain: 0.1,
    });
    this._playTone({
      type: 'triangle',
      freqStart: 250,
      freqEnd: 205,
      startOffset: 0.08,
      duration: 0.1,
      peakGain: 0.09,
    });
  }

  playMatch(combo = 1) {
    const idx = Math.min(Math.max(1, combo), COMBO_SCALE_FREQS.length) - 1;
    const base = COMBO_SCALE_FREQS[idx];

    this._playTone({
      type: 'sine',
      freqStart: base,
      freqEnd: base * 1.02,
      startOffset: 0,
      duration: 0.14,
      peakGain: 0.11,
    });
    this._playTone({
      type: 'triangle',
      freqStart: base * 1.25,
      freqEnd: base * 1.27,
      startOffset: 0.045,
      duration: 0.16,
      peakGain: 0.09,
    });
    this._playTone({
      type: 'sine',
      freqStart: base * 1.5,
      freqEnd: base * 1.52,
      startOffset: 0.09,
      duration: 0.19,
      peakGain: 0.08,
    });
    if (combo >= 2) {
      this._playTone({
        type: 'sine',
        freqStart: base * 2,
        freqEnd: base * 2.02,
        startOffset: 0.11,
        duration: 0.18,
        peakGain: 0.06,
      });
    }
  }

  playComboCallout(combo = 2) {
    const idx = Math.min(Math.max(2, combo), COMBO_SCALE_FREQS.length) - 1;
    const base = COMBO_SCALE_FREQS[idx];
    this._playTone({
      type: 'sine',
      freqStart: base * 1.25,
      freqEnd: base * 1.28,
      startOffset: 0,
      duration: 0.15,
      peakGain: 0.085,
    });
    this._playTone({
      type: 'triangle',
      freqStart: base * 1.5,
      freqEnd: base * 1.53,
      startOffset: 0.055,
      duration: 0.22,
      peakGain: 0.085,
    });
  }

  playLevelClear() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      this._playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq * 1.01,
        startOffset: i * 0.085,
        duration: i === notes.length - 1 ? 0.42 : 0.16,
        peakGain: 0.11,
      });
    });
  }

  playLevelFail() {
    const notes = [329.63, 293.66, 261.63];
    notes.forEach((freq, i) => {
      this._playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq * 0.96,
        startOffset: i * 0.13,
        duration: i === notes.length - 1 ? 0.36 : 0.18,
        peakGain: 0.095,
      });
    });
  }

  playDrop() {
    this._playTone({
      type: 'sine',
      freqStart: 240,
      freqEnd: 170,
      duration: 0.05,
      peakGain: 0.045,
    });
  }

  playGameOver() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this._playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq,
        startOffset: i * 0.095,
        duration: i === notes.length - 1 ? 0.34 : 0.14,
        peakGain: 0.1,
      });
    });
  }

  playSpecialCreate() {
    const notes = [659.25, 880.0, 1174.66];
    notes.forEach((freq, i) => {
      this._playTone({
        type: 'sine',
        freqStart: freq,
        freqEnd: freq * 1.03,
        startOffset: i * 0.045,
        duration: 0.14,
        peakGain: 0.1,
      });
    });
  }

  playStripe() {
    this._playTone({
      type: 'sawtooth',
      freqStart: 1200,
      freqEnd: 260,
      startOffset: 0,
      duration: 0.22,
      peakGain: 0.075,
    });
    this._playTone({
      type: 'triangle',
      freqStart: 920,
      freqEnd: 340,
      startOffset: 0.02,
      duration: 0.18,
      peakGain: 0.08,
    });
  }

  playBomb() {
    this._playTone({
      type: 'triangle',
      freqStart: 150,
      freqEnd: 42,
      startOffset: 0,
      duration: 0.28,
      peakGain: 0.18,
    });
    this._playTone({
      type: 'sawtooth',
      freqStart: 280,
      freqEnd: 75,
      startOffset: 0,
      duration: 0.16,
      peakGain: 0.1,
    });
  }

  playRainbow() {
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    notes.forEach((freq, i) => {
      this._playTone({
        type: 'sine',
        freqStart: freq,
        freqEnd: freq * 1.02,
        startOffset: i * 0.042,
        duration: 0.18,
        peakGain: 0.095,
      });
    });
  }

  playShuffle() {
    const notes = [392.0, 493.88, 587.33, 440.0];
    notes.forEach((freq, i) => {
      this._playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq * 1.06,
        startOffset: i * 0.06,
        duration: 0.12,
        peakGain: 0.085,
      });
    });
  }

  playJellyBreak() {
    this._playTone({
      type: 'sine',
      freqStart: 880,
      freqEnd: 1320,
      startOffset: 0,
      duration: 0.095,
      peakGain: 0.09,
    });
    this._playTone({
      type: 'triangle',
      freqStart: 1175,
      freqEnd: 1568,
      startOffset: 0.035,
      duration: 0.085,
      peakGain: 0.06,
    });
  }

  playFrostingCrack() {
    this._playTone({
      type: 'triangle',
      freqStart: 340,
      freqEnd: 110,
      startOffset: 0,
      duration: 0.11,
      peakGain: 0.12,
    });
    this._playTone({
      type: 'sawtooth',
      freqStart: 760,
      freqEnd: 280,
      startOffset: 0.015,
      duration: 0.065,
      peakGain: 0.055,
    });
  }

  playTrophyCollect() {
    const notes = [783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((freq, i) => {
      this._playTone({
        type: 'sine',
        freqStart: freq,
        freqEnd: freq * 1.02,
        startOffset: i * 0.06,
        duration: i === notes.length - 1 ? 0.3 : 0.14,
        peakGain: 0.11,
      });
    });
  }

  playLockBreak() {
    this._playTone({
      type: 'triangle',
      freqStart: 1380,
      freqEnd: 2100,
      startOffset: 0,
      duration: 0.075,
      peakGain: 0.085,
    });
    this._playTone({
      type: 'sine',
      freqStart: 1760,
      freqEnd: 1180,
      startOffset: 0.035,
      duration: 0.075,
      peakGain: 0.06,
    });
  }

  playChocolateBreak() {
    this._playTone({
      type: 'triangle',
      freqStart: 260,
      freqEnd: 115,
      startOffset: 0,
      duration: 0.11,
      peakGain: 0.12,
    });
    this._playTone({
      type: 'sawtooth',
      freqStart: 420,
      freqEnd: 190,
      startOffset: 0.015,
      duration: 0.07,
      peakGain: 0.055,
    });
  }

  playChocolateSpread() {
    this._playTone({
      type: 'sine',
      freqStart: 175,
      freqEnd: 285,
      startOffset: 0,
      duration: 0.16,
      peakGain: 0.09,
    });
    this._playTone({
      type: 'triangle',
      freqStart: 220,
      freqEnd: 155,
      startOffset: 0.09,
      duration: 0.12,
      peakGain: 0.07,
    });
  }

  playBombTick() {
    this._playTone({
      type: 'square',
      freqStart: 920,
      freqEnd: 620,
      startOffset: 0,
      duration: 0.05,
      peakGain: 0.045,
    });
  }

  playBombDefuse() {
    const notes = [659.25, 880.0, 1174.66];
    notes.forEach((freq, i) => {
      this._playTone({
        type: 'sine',
        freqStart: freq,
        freqEnd: freq * 1.03,
        startOffset: i * 0.045,
        duration: 0.14,
        peakGain: 0.095,
      });
    });
  }

  /**
   * 彩虹球惡搞彩蛋：滑稽浮誇的往上滑音「登登登～！」讚嘆音效
   */
  playRainbowPraise() {
    // 「登・登・登～！」三連升音 + 夸張上滑音（glissando）
    this._playTone({
      type: 'triangle',
      freqStart: 392.0,
      freqEnd: 466.16,
      startOffset: 0,
      duration: 0.12,
      peakGain: 0.11,
    });
    this._playTone({
      type: 'triangle',
      freqStart: 523.25,
      freqEnd: 659.25,
      startOffset: 0.12,
      duration: 0.13,
      peakGain: 0.12,
    });
    this._playTone({
      type: 'sawtooth',
      freqStart: 622.25,
      freqEnd: 1396.91,
      startOffset: 0.25,
      duration: 0.42,
      peakGain: 0.085,
    });
    this._playTone({
      type: 'sine',
      freqStart: 783.99,
      freqEnd: 1567.98,
      startOffset: 0.25,
      duration: 0.46,
      peakGain: 0.12,
    });
    // 閃亮搞笑高音抖振尾音
    const sparkleChord = [1046.5, 1318.51, 1567.98, 2093.0];
    sparkleChord.forEach((freq, idx) => {
      this._playTone({
        type: 'sine',
        freqStart: freq,
        freqEnd: freq * 1.03,
        startOffset: 0.52 + idx * 0.035,
        duration: 0.34,
        peakGain: 0.065,
      });
    });
  }

  /**
   * 最後 10 秒加速倒數滴答聲
   */
  playTimerTick(urgent = false) {
    this._playTone({
      type: urgent ? 'triangle' : 'sine',
      freqStart: urgent ? 1180 : 880,
      freqEnd: urgent ? 920 : 720,
      startOffset: 0,
      duration: urgent ? 0.055 : 0.045,
      peakGain: urgent ? 0.085 : 0.055,
    });
  }

  /**
   * 消除 +3s 時間獎勵方塊音效
   */
  playTimeBonus() {
    this._playTone({
      type: 'sine',
      freqStart: 659.25,
      freqEnd: 880.0,
      startOffset: 0,
      duration: 0.11,
      peakGain: 0.11,
    });
    this._playTone({
      type: 'triangle',
      freqStart: 987.77,
      freqEnd: 1318.51,
      startOffset: 0.06,
      duration: 0.16,
      peakGain: 0.11,
    });
  }

  /**
   * 進入 10 秒 🔥 FEVER TIME! 熱血衝鋒號
   */
  playFeverStart() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((freq, i) => {
      this._playTone({
        type: i % 2 === 0 ? 'triangle' : 'sine',
        freqStart: freq,
        freqEnd: freq * 1.04,
        startOffset: i * 0.045,
        duration: i === notes.length - 1 ? 0.36 : 0.14,
        peakGain: 0.11,
      });
    });
  }

  /**
   * 90 秒時間到終場鐘聲
   */
  playTimesUp() {
    const notes = [880.0, 698.46, 587.33];
    notes.forEach((freq, i) => {
      this._playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq * 0.96,
        startOffset: i * 0.11,
        duration: i === notes.length - 1 ? 0.38 : 0.16,
        peakGain: 0.11,
      });
    });
  }

  /**
   * 打破最高紀錄煙火慶祝音效
   */
  playNewRecord() {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
    fanfare.forEach((freq, i) => {
      this._playTone({
        type: 'sine',
        freqStart: freq,
        freqEnd: freq * 1.02,
        startOffset: i * 0.065,
        duration: i >= fanfare.length - 2 ? 0.42 : 0.16,
        peakGain: 0.105,
      });
    });
  }

  /** 彩虹球蓄力：上升的嗡鳴 */
  playRainbowCharge() {
    this._playTone({
      type: 'sawtooth',
      freqStart: 180,
      freqEnd: 720,
      startOffset: 0,
      duration: 0.16,
      peakGain: 0.06,
    });
    this._playTone({
      type: 'sine',
      freqStart: 360,
      freqEnd: 1440,
      startOffset: 0,
      duration: 0.16,
      peakGain: 0.05,
    });
  }

  /** 彩虹光束鎖定目標：音高隨 index 一路往上爬 */
  playRainbowLock(index = 0) {
    const base = 523.25 * Math.pow(2, Math.min(index, 16) / 12);
    this._playTone({
      type: 'triangle',
      freqStart: base,
      freqEnd: base * 1.04,
      startOffset: 0,
      duration: 0.09,
      peakGain: 0.08,
    });
    this._playTone({
      type: 'sine',
      freqStart: base * 2,
      freqEnd: base * 2.02,
      startOffset: 0,
      duration: 0.07,
      peakGain: 0.035,
    });
  }

  /** 彩虹球整片引爆：厚實爆裂 + 上行琶音 */
  playRainbowBurst(isDouble = false) {
    this._playTone({
      type: 'sawtooth',
      freqStart: 220,
      freqEnd: 48,
      startOffset: 0,
      duration: isDouble ? 0.42 : 0.28,
      peakGain: 0.16,
    });
    const chord = isDouble
      ? [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98, 2093.0]
      : [659.25, 783.99, 987.77, 1318.51, 1567.98];
    chord.forEach((freq, i) => {
      this._playTone({
        type: 'sine',
        freqStart: freq,
        freqEnd: freq * 1.01,
        startOffset: 0.02 + i * 0.035,
        duration: isDouble ? 0.5 : 0.32,
        peakGain: 0.1,
      });
      this._playTone({
        type: 'triangle',
        freqStart: freq * 0.5,
        freqEnd: freq * 0.5,
        startOffset: 0.02 + i * 0.035,
        duration: 0.26,
        peakGain: 0.05,
      });
    });
  }

  /** >120 秒彩蛋：熱鬧的慶祝號角 */
  playJackpot() {
    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this._playTone({
        type: 'square',
        freqStart: freq,
        freqEnd: freq,
        startOffset: i * 0.07,
        duration: 0.12,
        peakGain: 0.06,
      });
    });
    [1046.5, 1318.51, 1567.98, 2093.0].forEach((freq, i) => {
      this._playTone({
        type: 'sine',
        freqStart: freq,
        freqEnd: freq * 1.01,
        startOffset: 0.36 + i * 0.06,
        duration: 0.5,
        peakGain: 0.1,
      });
    });
  }
  /** v3 限時任務出現：清脆的提示叮咚 */
  playMissionAppear() {
    [880.0, 1174.66].forEach((freq, i) => {
      this._playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq * 1.02,
        startOffset: i * 0.09,
        duration: i === 1 ? 0.22 : 0.12,
        peakGain: 0.09,
      });
    });
  }

  /** v3 限時任務完成：明亮的勝利號角 */
  playMissionComplete() {
    [659.25, 830.61, 987.77, 1318.51].forEach((freq, i) => {
      this._playTone({
        type: 'square',
        freqStart: freq,
        freqEnd: freq,
        startOffset: i * 0.06,
        duration: i === 3 ? 0.4 : 0.12,
        peakGain: 0.05,
      });
      this._playTone({
        type: 'sine',
        freqStart: freq * 2,
        freqEnd: freq * 2,
        startOffset: i * 0.06,
        duration: i === 3 ? 0.45 : 0.12,
        peakGain: 0.06,
      });
    });
  }

  /** v3 任務獎勵空降 */
  playRewardDrop() {
    this._playTone({
      type: 'sine',
      freqStart: 1567.98,
      freqEnd: 523.25,
      startOffset: 0,
      duration: 0.18,
      peakGain: 0.08,
    });
    this._playTone({
      type: 'triangle',
      freqStart: 1046.5,
      freqEnd: 2093.0,
      startOffset: 0.14,
      duration: 0.2,
      peakGain: 0.07,
    });
  }

  /** v3 黃金角色登場：閃亮上行音 */
  playGoldenStart() {
    [783.99, 987.77, 1318.51, 1567.98].forEach((freq, i) => {
      this._playTone({
        type: 'sine',
        freqStart: freq,
        freqEnd: freq * 1.01,
        startOffset: i * 0.05,
        duration: 0.2,
        peakGain: 0.07,
      });
    });
  }

  /** v3 消除黃金角色：金屬硬幣叮噹聲 */
  playCoin() {
    this._playTone({
      type: 'square',
      freqStart: 1318.51,
      freqEnd: 1318.51,
      startOffset: 0,
      duration: 0.05,
      peakGain: 0.035,
    });
    this._playTone({
      type: 'square',
      freqStart: 1975.53,
      freqEnd: 1975.53,
      startOffset: 0.05,
      duration: 0.22,
      peakGain: 0.04,
    });
    this._playTone({
      type: 'sine',
      freqStart: 2637.02,
      freqEnd: 2637.02,
      startOffset: 0.05,
      duration: 0.18,
      peakGain: 0.03,
    });
  }

  /** v3 最後衝刺開始 */
  playLastSpurt() {
    [440.0, 554.37, 659.25, 880.0].forEach((freq, i) => {
      this._playTone({
        type: 'sawtooth',
        freqStart: freq,
        freqEnd: freq * 1.02,
        startOffset: i * 0.07,
        duration: i === 3 ? 0.36 : 0.12,
        peakGain: 0.05,
      });
    });
  }

  /** v3 最後 10 秒輕快心跳（低頻雙拍） */
  playHeartbeat() {
    this._playTone({
      type: 'sine',
      freqStart: 110,
      freqEnd: 60,
      startOffset: 0,
      duration: 0.09,
      peakGain: 0.09,
    });
    this._playTone({
      type: 'sine',
      freqStart: 98,
      freqEnd: 55,
      startOffset: 0.13,
      duration: 0.08,
      peakGain: 0.06,
    });
  }

}

export const sound = new SoundManager();
