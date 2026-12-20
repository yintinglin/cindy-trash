import {
  GAME_CONFIG,
  BLITZ_CONFIG,
  CHARACTERS,
  COMBO_CALLOUTS,
  RAINBOW_EASTER_EGGS,
  DUCK_TAX_STAGES,
  V3_CONFIG,
} from './config.js';
import { sound } from './audio.js';

const SIZE = GAME_CONFIG.boardSize;
const TIMINGS = GAME_CONFIG.timings;
const RAINBOW_STAR_COLORS = ['#ff6b9d', '#ffd166', '#6ee7b7', '#60a5fa', '#c084fc'];
const FEVER_RAY_COLORS = ['#ff2a6d', '#ff9a1f', '#fde047', '#34d399', '#38bdf8', '#c084fc'];
const FIREWORK_COLORS = ['#fde047', '#ff4f8b', '#38bdf8', '#4ade80', '#fb923c', '#c084fc'];

const dashboardCardEl = document.getElementById('dashboard-card');
const boardCardEl = document.getElementById('board-card');
const boardStageEl = document.getElementById('board');
const boardGridEl = document.getElementById('board-grid');
const tileLayerEl = document.getElementById('tile-layer');
const fxLayerEl = document.getElementById('fx-layer');
const toastEl = document.getElementById('board-toast');

const scoreEl = document.getElementById('score-value');
const timerCardEl = document.getElementById('timer-card');
const timerEl = document.getElementById('timer-value');
const highScoreEl = document.getElementById('highscore-value');

const feverLabelEl = document.getElementById('fever-label');
const feverStatusEl = document.getElementById('fever-status');
const feverProgressFillEl = document.getElementById('fever-progress-fill');

const soundBtn = document.getElementById('sound-btn');
const restartBtn = document.getElementById('restart-btn');

const modalEl = document.getElementById('gameover-modal');
const modalFireworksEl = document.getElementById('modal-fireworks');
const modalEmojiEl = document.getElementById('modal-emoji');
const gameoverTitleEl = document.getElementById('gameover-title');
const gameoverDescEl = document.getElementById('gameover-desc');
const newRecordBadgeEl = document.getElementById('new-record-badge');
const finalScoreEl = document.getElementById('final-score');
const finalComboEl = document.getElementById('final-combo');
const leaderboardListEl = document.getElementById('leaderboard-list');
const playAgainBtn = document.getElementById('play-again-btn');

document.documentElement.style.setProperty('--match-ms', `${TIMINGS.matchMs}ms`);
document.documentElement.style.setProperty('--fx-ms', `${TIMINGS.fxMs}ms`);

const SPECIAL_BADGES = {
  'striped-h': '↔',
  'striped-v': '↕',
  bomb: '💥',
};

const state = {
  grid: [],
  score: 0,
  highScore: 0,
  leaderboard: [],
  timeLeftMs: BLITZ_CONFIG.durationSeconds * 1000,
  lastDisplayedSec: BLITZ_CONFIG.durationSeconds,
  lastTickSoundMark: -1,
  comboCount: 1,
  maxCombo: 1,
  lastMatchAt: 0,
  feverEnergy: 0,
  lastFeverChargeAt: 0,
  isFever: false,
  feverRemainingMs: 0,
  rainbowDetonationCount: 0,
  seenRainbowEggs: new Set(),
  rainbowEggLog: [],
  duckStage: 0,
  duckMultiplier: 1,
  duckLog: [],
  duckBombsSpawned: 0,
  rainbowSeqCount: 0,
  hintShownAt: 0,
  selected: null,
  isShuffling: false,
  isFinalBonus: false,
  isGameOver: false,
  sessionId: 0,
  nextTileId: 1,
  nextFallToken: 1,
  pendingGravityCols: new Set(),
  drag: null,
  toastTimer: null,
  hintTimer: null,
  hintEls: [],
  rainbowEasterEl: null,
  rainbowEasterTimer: null,
  loopInterval: null,
  lastLoopAt: 0,
  // v3
  elapsedMs: 0,
  autoEvents: true,
  mission: null,
  nextMissionAtMs: 0,
  missionCount: 0,
  missionCompletedCount: 0,
  missionLog: [],
  pendingRewards: [],
  rewardLog: [],
  golden: null,
  goldenCount: 0,
  nextGoldenAtMs: 0,
  isLastSpurt: false,
  lastSpurtCalloutAt: -Infinity,
  lastHeartbeatSec: -1,
};

function delay(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function getQueryNumber(name) {
  try {
    const params = new URLSearchParams(window.location.search);
    const val = Number(params.get(name));
    return Number.isFinite(val) ? val : null;
  } catch {
    return null;
  }
}

function isTestRainbowMode() {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('testRainbow') === '1';
  } catch {
    return false;
  }
}

function loadLeaderboard() {
  try {
    const raw = window.localStorage.getItem(BLITZ_CONFIG.leaderboardKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && Number.isFinite(Number(item.score)))
      .map((item) => ({
        score: Math.max(0, Math.floor(Number(item.score))),
        maxCombo: Math.max(1, Math.floor(Number(item.maxCombo) || 1)),
        date: typeof item.date === 'string' ? item.date : '',
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, BLITZ_CONFIG.leaderboardLimit);
  } catch {
    return [];
  }
}

function saveLeaderboard(entries) {
  try {
    window.localStorage.setItem(BLITZ_CONFIG.leaderboardKey, JSON.stringify(entries));
  } catch {
    // 忽略無痕模式或儲存配額錯誤
  }
}

function recordScoreToLeaderboard(score, maxCombo) {
  const prevTop = state.leaderboard[0]?.score || 0;
  const isNewRecord = score > 0 && score > prevTop;
  const entryToken = `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date();
  const dateLabel = `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;

  const merged = [
    ...state.leaderboard.map((item) => ({ ...item, entryToken: '' })),
    { score, maxCombo, date: dateLabel, entryToken },
  ]
    .sort((a, b) => b.score - a.score)
    .slice(0, BLITZ_CONFIG.leaderboardLimit);

  const saved = merged.map(({ score: s, maxCombo: mc, date }) => ({ score: s, maxCombo: mc, date }));
  state.leaderboard = saved;
  state.highScore = saved[0]?.score || 0;
  saveLeaderboard(saved);

  return { merged, isNewRecord, entryToken };
}

function inBounds(r, c) {
  return r >= 0 && r < SIZE && c >= 0 && c < SIZE;
}

function canInteractCell(r, c) {
  if (state.isGameOver || state.isFinalBonus || state.isShuffling) return false;
  if (state.rainbowSeqCount > 0) return false;
  if (!inBounds(r, c)) return false;
  const tile = state.grid[r]?.[c];
  return Boolean(tile && tile.state === 'idle');
}

function buildBoardGrid() {
  boardGridEl.innerHTML = '';
  const fragment = document.createDocumentFragment();
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const cell = document.createElement('div');
      cell.className = (r + c) % 2 === 1 ? 'board-cell is-alt' : 'board-cell';
      fragment.appendChild(cell);
    }
  }
  boardGridEl.appendChild(fragment);
}

function resolveImageUrl(url) {
  return url ? encodeURI(url) : '';
}

function applyImageFocusStyles(imgEl, char) {
  imgEl.style.setProperty('--img-pos', char.imagePosition || '50% 30%');
  imgEl.style.setProperty('--img-scale', String(char.imageScale ?? 1));
  imgEl.style.setProperty('--img-origin', char.imageOrigin || '50% 50%');
}

function createTextBadgeContent(innerEl, char) {
  innerEl.classList.remove('tile-inner--image');
  innerEl.textContent = '';
  const span = document.createElement('span');
  span.className = 'tile-label';
  span.textContent = char.label;
  innerEl.appendChild(span);
}

function applySpecialBadge(innerEl, tile) {
  const existingBadge = innerEl.querySelector('.tile-badge');
  if (existingBadge) existingBadge.remove();

  const badgeSymbol = SPECIAL_BADGES[tile.special];
  if (!badgeSymbol) return;

  const badge = document.createElement('span');
  badge.className = 'tile-badge';
  badge.setAttribute('aria-hidden', 'true');
  badge.textContent = badgeSymbol;
  innerEl.appendChild(badge);
}

function applyTimeBonusBadge(innerEl, tile) {
  const existing = innerEl.querySelector('.time-bonus-badge');
  if (existing) existing.remove();
  if (!tile.timeBonus) return;

  const badge = document.createElement('span');
  badge.className = 'time-bonus-badge';
  badge.setAttribute('aria-hidden', 'true');
  badge.textContent = state.duckStage >= 4 ? '💣' : `+${BLITZ_CONFIG.timeBonusSeconds}s`;
  innerEl.appendChild(badge);
}

function applySpecialVisuals(tile) {
  if (!tile.el) return;
  tile.el.classList.remove(
    'tile--striped-h',
    'tile--striped-v',
    'tile--bomb',
    'tile--rainbow',
    'tile--timebonus'
  );
  if (tile.special) {
    tile.el.classList.add(`tile--${tile.special}`);
  }
  if (tile.timeBonus) {
    tile.el.classList.add('tile--timebonus');
  }
  const innerEl = tile.el.querySelector('.tile-inner');
  if (innerEl) {
    applySpecialBadge(innerEl, tile);
    applyTimeBonusBadge(innerEl, tile);
  }
}

function renderTileInner(el, tile) {
  el.innerHTML = '';
  const inner = document.createElement('div');
  inner.className = 'tile-inner';

  if (tile.special === 'rainbow') {
    inner.setAttribute('aria-label', '彩虹萬能球');
    const span = document.createElement('span');
    span.className = 'tile-label';
    span.textContent = '✨\n萬能';
    inner.appendChild(span);
    el.appendChild(inner);
    applySpecialVisuals(tile);
    applyGoldenClass(tile);
    return;
  }

  const char = CHARACTERS[tile.typeIndex];
  inner.style.setProperty('--bg-start', char.bgStart);
  inner.style.setProperty('--bg-end', char.bgEnd);
  inner.style.setProperty('--border-color', char.borderColor);
  inner.style.setProperty('--text-color', char.textColor);
  inner.setAttribute('aria-label', char.name);

  const imageSrc = resolveImageUrl(char.imageUrl);
  if (imageSrc) {
    inner.classList.add('tile-inner--image');
    const wrap = document.createElement('div');
    wrap.className = 'tile-photo-wrap';

    const img = document.createElement('img');
    img.className = 'tile-img';
    img.src = imageSrc;
    img.alt = char.name;
    img.draggable = false;
    applyImageFocusStyles(img, char);

    img.addEventListener('error', () => {
      createTextBadgeContent(inner, char);
      applySpecialBadge(inner, tile);
      applyTimeBonusBadge(inner, tile);
    });

    wrap.appendChild(img);
    inner.appendChild(wrap);
  } else {
    createTextBadgeContent(inner, char);
  }

  el.appendChild(inner);
  applySpecialVisuals(tile);
  applyGoldenClass(tile);
}

function createTileElement(tile) {
  const el = document.createElement('div');
  el.className = 'tile';
  el.dataset.tileId = String(tile.id);
  tile.el = el;
  renderTileInner(el, tile);
  setTilePosition(tile, tile.row, tile.col, 0);
  return el;
}

function setTilePosition(tile, row, col, durationMs) {
  tile.row = row;
  tile.col = col;
  if (!tile.el) return;

  tile.el.style.transition =
    durationMs > 0
      ? `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`
      : 'none';
  tile.el.style.transform = `translate3d(${col * 100}%, ${row * 100}%, 0)`;
}

function randomCharIndex() {
  return Math.floor(Math.random() * CHARACTERS.length);
}

function pickRandomSpecialType({ allowRainbow = true } = {}) {
  const r = Math.random();
  if (allowRainbow && r < 0.14) return 'rainbow';
  if (r < (allowRainbow ? 0.44 : 0.35)) return 'bomb';
  return Math.random() < 0.5 ? 'striped-h' : 'striped-v';
}

function countTimeBonusOnBoard() {
  let count = 0;
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (state.grid[r]?.[c]?.timeBonus) count += 1;
    }
  }
  return count;
}

function hasMatchAtInTypeMatrix(types, r, c) {
  const t = types[r]?.[c];
  if (t === null || t === undefined) return false;

  let hCount = 1;
  for (let cc = c - 1; cc >= 0 && types[r][cc] === t; cc -= 1) hCount += 1;
  for (let cc = c + 1; cc < SIZE && types[r][cc] === t; cc += 1) hCount += 1;
  if (hCount >= 3) return true;

  let vCount = 1;
  for (let rr = r - 1; rr >= 0 && types[rr][c] === t; rr -= 1) vCount += 1;
  for (let rr = r + 1; rr < SIZE && types[rr][c] === t; rr += 1) vCount += 1;
  return vCount >= 3;
}

function generateValidBlitzBoard() {
  const maxAttempts = 60;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const candidateGrid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
    const types = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));

    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        const forbidden = new Set();
        if (c >= 2 && types[r][c - 1] !== null && types[r][c - 1] === types[r][c - 2]) {
          forbidden.add(types[r][c - 1]);
        }
        if (r >= 2 && types[r - 1][c] !== null && types[r - 1][c] === types[r - 2][c]) {
          forbidden.add(types[r - 1][c]);
        }

        const choices = [];
        for (let i = 0; i < CHARACTERS.length; i += 1) {
          if (!forbidden.has(i)) choices.push(i);
        }
        const pool = choices.length > 0 ? choices : CHARACTERS.map((_, idx) => idx);
        const pick = pool[Math.floor(Math.random() * pool.length)];
        types[r][c] = pick;
        candidateGrid[r][c] = {
          typeIndex: pick,
          special: null,
          timeBonus: false,
        };
      }
    }

    if (findValidMoves(candidateGrid).length > 0) {
      const testRainbow = isTestRainbowMode();
      const reservedKeys = new Set();

      if (testRainbow) {
        const injectSpots = [
          { r: 0, c: 0, nr: 0, nc: 1 },
          { r: 3, c: 3, nr: 3, nc: 4 },
          { r: 6, c: 6, nr: 6, nc: 7 },
        ];
        for (const spot of injectSpots) {
          candidateGrid[spot.r][spot.c] = {
            typeIndex: null,
            special: 'rainbow',
            timeBonus: false,
          };
          reservedKeys.add(`${spot.r},${spot.c}`);
          reservedKeys.add(`${spot.nr},${spot.nc}`);
        }
      }

      // 開局預放少量特殊方塊（條紋／炸彈），開局更爽快
      const seedSpecs = testRainbow ? [] : ['striped-h', 'bomb'];
      for (const spec of seedSpecs) {
        for (let tries = 0; tries < 20; tries += 1) {
          const rr = Math.floor(Math.random() * SIZE);
          const cc = Math.floor(Math.random() * SIZE);
          const key = `${rr},${cc}`;
          if (reservedKeys.has(key)) continue;
          if (candidateGrid[rr][cc] && !candidateGrid[rr][cc].special) {
            candidateGrid[rr][cc].special = spec === 'striped-h' && Math.random() < 0.5 ? 'striped-v' : spec;
            reservedKeys.add(key);
            break;
          }
        }
      }

      // 開局預放 1 顆 +3s 時間獎勵方塊
      for (let t = 0; t < BLITZ_CONFIG.initialTimeBonusCount; t += 1) {
        for (let tries = 0; tries < 20; tries += 1) {
          const rr = 1 + Math.floor(Math.random() * (SIZE - 2));
          const cc = 1 + Math.floor(Math.random() * (SIZE - 2));
          const key = `${rr},${cc}`;
          if (reservedKeys.has(key)) continue;
          const cell = candidateGrid[rr][cc];
          if (cell && cell.special !== 'rainbow' && !cell.timeBonus) {
            cell.timeBonus = true;
            reservedKeys.add(key);
            break;
          }
        }
      }

      return candidateGrid;
    }
  }
  return null;
}

/**
 * 分析盤面連線形狀與對應產生的特殊方塊
 * 僅分析處於 idle（或無 state 欄位的藍圖）之一般方塊
 * @param {Array<Array<object|null>>} grid
 * @param {Array<{r: number, c: number}>} pivotCells
 * @param {boolean} allowRandomBonus
 */
export function analyzeMatches(grid, pivotCells = [], allowRandomBonus = false) {
  const isMatchableTile = (tile) =>
    Boolean(tile && tile.typeIndex !== null && (!tile.state || tile.state === 'idle'));

  const runs = [];

  for (let r = 0; r < SIZE; r += 1) {
    let start = 0;
    for (let c = 1; c <= SIZE; c += 1) {
      const startTile = grid[r]?.[start];
      const currTile = c < SIZE ? grid[r]?.[c] : null;
      const same =
        isMatchableTile(startTile) &&
        isMatchableTile(currTile) &&
        currTile.typeIndex === startTile.typeIndex;

      if (!same) {
        const len = c - start;
        if (isMatchableTile(startTile) && len >= 3) {
          const cells = [];
          for (let k = start; k < c; k += 1) cells.push({ r, c: k });
          runs.push({ dir: 'h', typeIndex: startTile.typeIndex, len, cells });
        }
        start = c;
      }
    }
  }

  for (let c = 0; c < SIZE; c += 1) {
    let start = 0;
    for (let r = 1; r <= SIZE; r += 1) {
      const startTile = grid[start]?.[c];
      const currTile = r < SIZE ? grid[r]?.[c] : null;
      const same =
        isMatchableTile(startTile) &&
        isMatchableTile(currTile) &&
        currTile.typeIndex === startTile.typeIndex;

      if (!same) {
        const len = r - start;
        if (isMatchableTile(startTile) && len >= 3) {
          const cells = [];
          for (let k = start; k < r; k += 1) cells.push({ r: k, c });
          runs.push({ dir: 'v', typeIndex: startTile.typeIndex, len, cells });
        }
        start = r;
      }
    }
  }

  const matchedKeys = new Set();
  const spawnPlans = new Map();
  if (runs.length === 0) {
    return { matchedKeys, spawnPlans };
  }

  const cellToRunIndices = new Map();
  runs.forEach((run, idx) => {
    for (const cell of run.cells) {
      const key = `${cell.r},${cell.c}`;
      if (!cellToRunIndices.has(key)) cellToRunIndices.set(key, []);
      cellToRunIndices.get(key).push(idx);
    }
  });

  const visitedRun = new Array(runs.length).fill(false);

  for (let i = 0; i < runs.length; i += 1) {
    if (visitedRun[i]) continue;
    const queue = [i];
    visitedRun[i] = true;
    const clusterRuns = [];

    while (queue.length > 0) {
      const currIdx = queue.shift();
      const currRun = runs[currIdx];
      clusterRuns.push(currRun);

      for (const cell of currRun.cells) {
        const neighbors = cellToRunIndices.get(`${cell.r},${cell.c}`) || [];
        for (const nextIdx of neighbors) {
          if (!visitedRun[nextIdx] && runs[nextIdx].typeIndex === currRun.typeIndex) {
            visitedRun[nextIdx] = true;
            queue.push(nextIdx);
          }
        }
      }
    }

    const cellMap = new Map();
    const hCellSet = new Set();
    const vCellSet = new Set();
    let maxH = 0;
    let maxV = 0;
    let longestRun = clusterRuns[0];

    for (const run of clusterRuns) {
      if (run.len > longestRun.len) longestRun = run;
      if (run.dir === 'h') maxH = Math.max(maxH, run.len);
      if (run.dir === 'v') maxV = Math.max(maxV, run.len);

      for (const cell of run.cells) {
        const key = `${cell.r},${cell.c}`;
        cellMap.set(key, cell);
        matchedKeys.add(key);
        if (run.dir === 'h') hCellSet.add(key);
        else vCellSet.add(key);
      }
    }

    let intersectionCell = null;
    for (const key of hCellSet) {
      if (vCellSet.has(key)) {
        intersectionCell = cellMap.get(key);
        break;
      }
    }

    const hasIntersection = maxH >= 3 && maxV >= 3;
    const clusterType = clusterRuns[0].typeIndex;
    let special = null;
    let spawnType = clusterType;

    if (maxH >= 5 || maxV >= 5) {
      special = 'rainbow';
      spawnType = null;
    } else if (hasIntersection) {
      special = 'bomb';
    } else if (maxH === 4) {
      special = 'striped-h';
    } else if (maxV === 4) {
      special = 'striped-v';
    } else if (allowRandomBonus) {
      const bonusChance = state.isFever
        ? BLITZ_CONFIG.specialRates.match3BonusChanceFever
        : BLITZ_CONFIG.specialRates.match3BonusChance;
      if (Math.random() < bonusChance) {
        special = pickRandomSpecialType({ allowRainbow: true });
        if (special === 'rainbow') spawnType = null;
      }
    }

    if (special) {
      let spawnCell = null;
      for (const pivot of pivotCells) {
        const key = `${pivot.r},${pivot.c}`;
        if (cellMap.has(key)) {
          spawnCell = cellMap.get(key);
          break;
        }
      }
      if (!spawnCell && intersectionCell) {
        spawnCell = intersectionCell;
      }
      if (!spawnCell) {
        spawnCell = longestRun.cells[Math.floor(longestRun.cells.length / 2)];
      }

      const spawnKey = `${spawnCell.r},${spawnCell.c}`;
      spawnPlans.set(spawnKey, {
        row: spawnCell.r,
        col: spawnCell.c,
        typeIndex: spawnType,
        special,
      });
    }
  }

  return { matchedKeys, spawnPlans };
}

/**
 * 尋找盤面上所有合法可移動的相鄰交換步數
 * @param {Array<Array<object|null>>} grid
 */
export function findValidMoves(grid) {
  const moves = [];
  const isIdle = (tile) => Boolean(tile && (!tile.state || tile.state === 'idle'));
  const types = Array.from({ length: SIZE }, (_, r) =>
    Array.from({ length: SIZE }, (_, c) => {
      const tile = grid[r]?.[c];
      return isIdle(tile) ? tile.typeIndex : null;
    })
  );

  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const a = grid[r]?.[c];
      if (!isIdle(a)) continue;

      const neighbors = [
        [0, 1],
        [1, 0],
      ];
      for (const [dr, dc] of neighbors) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= SIZE || nc >= SIZE) continue;
        const b = grid[nr]?.[nc];
        if (!isIdle(b)) continue;

        if ((a.special && b.special) || a.special === 'rainbow' || b.special === 'rainbow') {
          moves.push({ r1: r, c1: c, r2: nr, c2: nc });
          continue;
        }

        if (a.typeIndex === b.typeIndex) continue;

        const tmp = types[r][c];
        types[r][c] = types[nr][nc];
        types[nr][nc] = tmp;

        const isMatch =
          hasMatchAtInTypeMatrix(types, r, c) || hasMatchAtInTypeMatrix(types, nr, nc);

        types[nr][nc] = types[r][c];
        types[r][c] = tmp;

        if (isMatch) {
          moves.push({ r1: r, c1: c, r2: nr, c2: nc });
        }
      }
    }
  }

  return moves;
}

function populateBoardFromBlueprint(blueprintGrid) {
  tileLayerEl.innerHTML = '';
  state.grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  const fragment = document.createDocumentFragment();

  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const spec = blueprintGrid[r][c];
      if (!spec) continue;
      const tile = {
        id: state.nextTileId++,
        typeIndex: spec.typeIndex,
        special: spec.special || null,
        timeBonus: Boolean(spec.timeBonus),
        state: 'idle',
        fallToken: 0,
        row: r,
        col: c,
        el: null,
      };
      state.grid[r][c] = tile;
      fragment.appendChild(createTileElement(tile));
    }
  }
  tileLayerEl.appendChild(fragment);
}

function updateScoreHud({ bumpScore = false } = {}) {
  scoreEl.textContent = state.score.toLocaleString('zh-TW');
  highScoreEl.textContent = Math.max(state.highScore, state.score).toLocaleString('zh-TW');

  if (bumpScore) {
    scoreEl.classList.remove('is-bumped');
    void scoreEl.offsetWidth;
    scoreEl.classList.add('is-bumped');
    window.setTimeout(() => {
      scoreEl.classList.remove('is-bumped');
    }, 180);
  }
}

function updateTimerHud() {
  const sec = Math.max(0, Math.ceil(state.timeLeftMs / 1000));
  if (sec !== state.lastDisplayedSec) {
    state.lastDisplayedSec = sec;
    timerEl.textContent = `${sec}s`;
  } else if (!timerEl.textContent) {
    timerEl.textContent = `${sec}s`;
  }
  timerCardEl.classList.toggle(
    'time-critical',
    sec > 0 && sec <= BLITZ_CONFIG.warningThresholdSec && !state.isGameOver
  );
}

function flashTimeAdded() {
  timerCardEl.classList.remove('time-added');
  void timerCardEl.offsetWidth;
  timerCardEl.classList.add('time-added');
  window.setTimeout(() => timerCardEl.classList.remove('time-added'), 560);
}

function updateFeverHud() {
  if (state.isFever) {
    const remainSec = Math.max(0, state.feverRemainingMs / 1000);
    const pct = Math.max(0, Math.min(100, (state.feverRemainingMs / BLITZ_CONFIG.feverDurationMs) * 100));
    dashboardCardEl.classList.add('is-fever');
    boardCardEl.classList.add('is-fever');
    feverLabelEl.textContent = '🔥 FEVER TIME! 分數 2 倍';
    feverStatusEl.textContent = `2x · ${remainSec.toFixed(1)}s`;
    feverProgressFillEl.style.width = `${pct.toFixed(1)}%`;
  } else {
    const pct = Math.max(0, Math.min(100, state.feverEnergy));
    dashboardCardEl.classList.remove('is-fever');
    boardCardEl.classList.remove('is-fever');
    feverLabelEl.textContent = '🔥 FEVER 能量';
    feverStatusEl.textContent = `${Math.round(pct)}%`;
    feverProgressFillEl.style.width = `${pct.toFixed(1)}%`;
  }
}

function activateFeverMode() {
  if (state.isGameOver || state.isFinalBonus) return;
  state.isFever = true;
  state.feverEnergy = 100;
  state.feverRemainingMs = BLITZ_CONFIG.feverDurationMs;
  updateFeverHud();
  sound.playFeverStart();
  triggerBoardShake();

  const banner = document.createElement('div');
  banner.className = 'fever-banner';
  banner.textContent = '🔥 FEVER TIME! 2x 得分';
  fxLayerEl.appendChild(banner);
  window.setTimeout(() => banner.remove(), 980);
}

function clearHint() {
  if (state.hintTimer) {
    window.clearTimeout(state.hintTimer);
    state.hintTimer = null;
  }
  for (const el of state.hintEls) {
    el.classList.remove('is-hint');
  }
  state.hintEls = [];
  state.hintShownAt = 0;
}

function scheduleHint() {
  clearHint();
  if (state.isGameOver || state.isFinalBonus || state.isShuffling) return;

  const session = state.sessionId;
  state.hintTimer = window.setTimeout(() => {
    state.hintTimer = null;
    if (session !== state.sessionId || state.isGameOver || state.isFinalBonus || state.isShuffling) {
      return;
    }

    const moves = findValidMoves(state.grid);
    if (moves.length === 0) return;

    const pick = moves[Math.floor(Math.random() * moves.length)];
    const tileA = state.grid[pick.r1]?.[pick.c1];
    const tileB = state.grid[pick.r2]?.[pick.c2];
    if (tileA?.el && tileA.state === 'idle') {
      tileA.el.classList.add('is-hint');
      state.hintEls.push(tileA.el);
    }
    if (tileB?.el && tileB.state === 'idle') {
      tileB.el.classList.add('is-hint');
      state.hintEls.push(tileB.el);
    }
    state.hintShownAt = performance.now();
  }, TIMINGS.idleHintMs);
}

function clearSelection() {
  if (!state.selected) return;
  const prev = state.grid[state.selected.row]?.[state.selected.col];
  if (prev?.el) {
    prev.el.classList.remove('is-selected');
  }
  state.selected = null;
}

function selectTile(row, col) {
  clearSelection();
  const tile = state.grid[row]?.[col];
  if (!tile?.el || tile.state !== 'idle') return;
  tile.el.classList.add('is-selected');
  state.selected = { row, col };
}

function showToast(message, durationMs = 1500) {
  if (state.toastTimer) {
    window.clearTimeout(state.toastTimer);
  }
  toastEl.textContent = message;
  toastEl.hidden = false;
  state.toastTimer = window.setTimeout(() => {
    toastEl.hidden = true;
    state.toastTimer = null;
  }, durationMs);
}

function clearRainbowEasterEgg() {
  if (state.rainbowEasterTimer) {
    window.clearTimeout(state.rainbowEasterTimer);
    state.rainbowEasterTimer = null;
  }
  if (state.rainbowEasterEl) {
    state.rainbowEasterEl.remove();
    state.rainbowEasterEl = null;
  }
}

function showEasterEgg(egg, { durationMs = 2000, badge = '', variant = '' } = {}) {
  clearRainbowEasterEgg();

  const overlay = document.createElement('div');
  overlay.className = variant ? `rainbow-easter-overlay ${variant}` : 'rainbow-easter-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.dataset.eggId = egg.id || '';
  overlay.style.setProperty('--easter-ms', `${durationMs}ms`);

  const stage = document.createElement('div');
  stage.className = 'rainbow-easter-stage';

  const halo = document.createElement('div');
  halo.className = 'rainbow-easter-halo';

  const frame = document.createElement('div');
  frame.className = 'rainbow-easter-frame';

  const img = document.createElement('img');
  img.className = 'rainbow-easter-img';
  img.src = resolveImageUrl(egg.imageUrl);
  if (egg.landscape) frame.classList.add('is-landscape');
  img.alt = egg.caption;
  img.draggable = false;
  frame.appendChild(img);

  const captionWrap = document.createElement('div');
  captionWrap.className = 'rainbow-easter-caption-wrap';
  const caption = document.createElement('p');
  caption.className = 'rainbow-easter-caption';
  caption.textContent = egg.caption;
  captionWrap.appendChild(caption);
  if (badge) {
    const badgeEl = document.createElement('div');
    badgeEl.className = 'rainbow-easter-badge';
    badgeEl.textContent = badge;
    captionWrap.appendChild(badgeEl);
  }

  stage.appendChild(halo);
  stage.appendChild(frame);
  stage.appendChild(captionWrap);
  overlay.appendChild(stage);

  document.body.appendChild(overlay);
  state.rainbowEasterEl = overlay;
  overlay.dataset.shownAt = String(performance.now());

  state.rainbowEasterTimer = window.setTimeout(() => {
    if (state.rainbowEasterEl === overlay) {
      overlay.remove();
      state.rainbowEasterEl = null;
    }
    state.rainbowEasterTimer = null;
  }, durationMs);
}

/**
 * 依規則挑選本次彩虹球要顯示的彩蛋（沒有符合就回傳 null）
 */
function pickRainbowEasterEgg(info) {
  state.rainbowDetonationCount += 1;
  const nth = state.rainbowDetonationCount;
  let chosen = null;

  if (nth === 1) {
    chosen = RAINBOW_EASTER_EGGS.first;
  } else {
    const timeSec = state.timeLeftMs / 1000;
    const winnieIdx = CHARACTERS.findIndex((c) => c.id === 'winnie');
    for (const rule of RAINBOW_EASTER_EGGS.rules) {
      if (state.seenRainbowEggs.has(rule.id)) continue;
      if (rule.maxTimeSec !== undefined && !(timeSec <= rule.maxTimeSec)) continue;
      if (rule.minScore !== undefined && !(state.score >= rule.minScore)) continue;
      if (rule.targetCharId) {
        const hitTarget = info.targetType === winnieIdx;
        const clearedIt = info.isDouble && info.clearedWinnie;
        if (!(hitTarget || clearedIt)) continue;
      }
      chosen = rule;
      break;
    }
  }

  if (!chosen) return null;
  if (state.seenRainbowEggs.has(chosen.id)) return null;
  state.seenRainbowEggs.add(chosen.id);
  state.rainbowEggLog.push({
    id: chosen.id,
    nth,
    score: state.score,
    timeSec: Math.round(state.timeLeftMs / 100) / 10,
    targetType: info.targetType,
  });
  return chosen;
}

function triggerRainbowEasterEgg(info) {
  const egg = pickRainbowEasterEgg(info);
  if (!egg) return;
  showEasterEgg(egg, { durationMs: RAINBOW_EASTER_EGGS.durationMs || 2000 });
  sound.playRainbowPraise();
}

function preloadGameImages() {
  const urls = [
    ...CHARACTERS.map((c) => c.imageUrl),
    RAINBOW_EASTER_EGGS.first.imageUrl,
    ...RAINBOW_EASTER_EGGS.rules.map((r) => r.imageUrl),
    ...DUCK_TAX_STAGES.stages.map((st) => st.imageUrl),
  ];
  for (const url of urls) {
    if (!url) continue;
    const img = new Image();
    img.decoding = 'async';
    img.src = resolveImageUrl(url);
  }
}

function haptic(pattern) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // 不支援震動的裝置直接略過
  }
}

function spawnStarParticles(clearedList) {
  if (!clearedList || clearedList.length === 0) return;
  const feverBoost = state.isFever;
  const starsPerTile = feverBoost
    ? clearedList.length > 14 ? 5 : 7
    : clearedList.length > 14 ? 3 : 4;
  const maxParticles = feverBoost ? 110 : 60;
  let emitted = 0;

  for (const item of clearedList) {
    if (emitted >= maxParticles) break;
    const char = item.typeIndex !== null ? CHARACTERS[item.typeIndex] : null;
    const baseColor = char ? char.bgStart : RAINBOW_STAR_COLORS[emitted % RAINBOW_STAR_COLORS.length];
    const altColor = char ? char.bgEnd : '#ffffff';

    const cx = ((item.c + 0.5) / SIZE) * 100;
    const cy = ((item.r + 0.5) / SIZE) * 100;

    for (let i = 0; i < starsPerTile && emitted < maxParticles; i += 1) {
      emitted += 1;
      const star = document.createElement('span');
      star.className = 'fx-star';
      star.textContent = i % 2 === 0 ? '★' : '✦';

      const angle = ((Math.PI * 2) / starsPerTile) * i + (Math.random() - 0.5) * 0.65;
      const dist = (feverBoost ? 28 : 20) + Math.random() * (feverBoost ? 46 : 30);
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 6;
      const rot = Math.round((Math.random() - 0.5) * 260);
      const size = Math.round((feverBoost ? 13 : 11) + Math.random() * 9);

      star.style.left = `${cx}%`;
      star.style.top = `${cy}%`;
      star.style.setProperty('--dx', `${dx.toFixed(1)}px`);
      star.style.setProperty('--dy', `${dy.toFixed(1)}px`);
      star.style.setProperty('--rot', `${rot}deg`);
      star.style.setProperty('--star-size', `${size}px`);
      star.style.setProperty(
        '--star-color',
        feverBoost || item.special === 'rainbow'
          ? RAINBOW_STAR_COLORS[(emitted + i) % RAINBOW_STAR_COLORS.length]
          : i % 3 === 0
            ? '#ffffff'
            : i % 2 === 0
              ? baseColor
              : altColor
      );

      fxLayerEl.appendChild(star);
      window.setTimeout(() => star.remove(), 580);
    }

    // Fever 模式額外光束特效
    if (feverBoost && emitted <= maxParticles) {
      for (let rIdx = 0; rIdx < 2; rIdx += 1) {
        const ray = document.createElement('span');
        ray.className = 'fx-fever-ray';
        const angleDeg = Math.round(Math.random() * 360);
        ray.style.left = `${cx}%`;
        ray.style.top = `${cy}%`;
        ray.style.setProperty('--ray-angle', `${angleDeg}deg`);
        ray.style.setProperty(
          '--ray-color',
          FEVER_RAY_COLORS[(emitted + rIdx) % FEVER_RAY_COLORS.length]
        );
        fxLayerEl.appendChild(ray);
        window.setTimeout(() => ray.remove(), 500);
      }
    }
  }
}

// ===== v4 鴨子收稅 4 階段 =====
const duckHudEl = document.getElementById('duck-hud-badge');

function formatMultiplier(m) {
  return m.toFixed(1);
}

function refreshTimeBonusBadges() {
  const stage4 = state.duckStage >= 4;
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const t = state.grid[r]?.[c];
      const badge = t?.el?.querySelector('.time-bonus-badge');
      if (badge) badge.textContent = stage4 ? '💣' : `+${BLITZ_CONFIG.timeBonusSeconds}s`;
    }
  }
}

function updateDuckHud() {
  if (!duckHudEl) return;
  const label = DUCK_TAX_STAGES.hudLabels[state.duckStage];
  if (state.duckStage >= 1 && label) {
    duckHudEl.textContent = label;
    duckHudEl.dataset.stage = String(state.duckStage);
    duckHudEl.hidden = false;
  } else {
    duckHudEl.hidden = true;
    duckHudEl.textContent = '';
    delete duckHudEl.dataset.stage;
  }
}

function resetDuckTax() {
  state.duckStage = 0;
  state.duckMultiplier = 1;
  state.duckLog = [];
  state.duckBombsSpawned = 0;
  updateDuckHud();
}

function triggerDuckStage(cfg) {
  const capMs = cfg.capSec * 1000;
  const timeBeforeSec = state.timeLeftMs / 1000;
  let excess = 0;
  let bonus = 0;
  if (state.timeLeftMs > capMs) {
    excess = Math.max(0, Math.round(timeBeforeSec - cfg.capSec));
    bonus = Math.round(excess * DUCK_TAX_STAGES.basePointsPerSec * cfg.multiplier);
    state.timeLeftMs = capMs;
    state.lastDisplayedSec = -1;
  }
  state.duckStage = cfg.stage;
  state.duckMultiplier = cfg.multiplier;
  if (bonus > 0) state.score += bonus;

  const multText = `永久 ×${formatMultiplier(cfg.multiplier)}`;
  const sub =
    excess > 0
      ? `收割 ${excess}秒 → +${bonus.toLocaleString('en-US')}分｜${multText}`
      : `未超過${cfg.capSec}秒免扣｜${multText}`;

  state.duckLog.push({
    stage: cfg.stage,
    elapsedMs: Math.round(state.elapsedMs),
    timeBeforeSec: Math.round(timeBeforeSec * 10) / 10,
    timeAfterSec: Math.round((state.timeLeftMs / 1000) * 10) / 10,
    excess,
    bonus,
    multiplier: cfg.multiplier,
    caption: cfg.caption,
    sub,
  });

  updateTimerHud();
  updateScoreHud({ bumpScore: bonus > 0 });
  updateLastSpurt();
  updateDuckHud();
  if (cfg.stage >= 4) refreshTimeBonusBadges();
  timerCardEl.classList.remove('time-jackpot-hit');
  void timerCardEl.offsetWidth;
  timerCardEl.classList.add('time-jackpot-hit');
  window.setTimeout(() => timerCardEl.classList.remove('time-jackpot-hit'), 900);

  showEasterEgg(
    { id: `duck-stage-${cfg.stage}`, imageUrl: cfg.imageUrl, caption: cfg.caption, landscape: cfg.landscape },
    { durationMs: DUCK_TAX_STAGES.durationMs, badge: sub, variant: 'is-jackpot' }
  );
  sound.playJackpot();
  spawnConfetti(80, 50, 45);
  triggerBoardShake('big');
  haptic([30, 40, 30, 40, 80]);
}

function checkDuckStages() {
  if (state.isGameOver || state.isFinalBonus) return;
  for (const cfg of DUCK_TAX_STAGES.stages) {
    if (cfg.stage > state.duckStage && state.elapsedMs >= cfg.atMs) {
      triggerDuckStage(cfg);
    }
  }
}

function spawnDuckBombFloat(tile) {
  const popup = document.createElement('div');
  popup.className = 'floating-time-bonus floating-duck-bomb';
  popup.textContent = '💣 轉化炸彈！';
  popup.style.left = `${((tile.col + 0.5) / SIZE) * 100}%`;
  popup.style.top = `${((tile.row + 0.45) / SIZE) * 100}%`;
  fxLayerEl.appendChild(popup);
  window.setTimeout(() => popup.remove(), 1300);
}

/** 13:00 起：+3s 改為在盤面隨機一般方塊生成炸彈（每個 +3s 方塊轉 1 顆） */
function convertTimeBonusToBombs(count) {
  const placed = [];
  for (let i = 0; i < count; i += 1) {
    const pool = collectNormalTiles();
    if (pool.length === 0) break;
    const tile = pool[Math.floor(Math.random() * pool.length)];
    convertTileToReward(tile, 'bomb');
    spawnDuckBombFloat(tile);
    placed.push({ r: tile.row, c: tile.col });
  }
  state.duckBombsSpawned += placed.length;
  sound.playTimeBonus();
  return placed;
}

function spawnTimeBonusFloat(r, c, sec) {
  const popup = document.createElement('div');
  popup.className = 'floating-time-bonus';
  popup.textContent = `+${sec}s`;
  popup.style.left = `${((c + 0.5) / SIZE) * 100}%`;
  popup.style.top = `${((r + 0.45) / SIZE) * 100}%`;
  fxLayerEl.appendChild(popup);
  window.setTimeout(() => popup.remove(), 860);
}

function spawnComboCallout(combo) {
  if (combo < 2) return;
  const entry = COMBO_CALLOUTS[Math.min(combo, 5)] || COMBO_CALLOUTS[5];
  const callout = document.createElement('div');
  callout.className = `combo-callout combo-callout--${entry.tier}`;
  callout.textContent = entry.text;
  fxLayerEl.appendChild(callout);
  window.setTimeout(() => callout.remove(), 960);
}

function triggerBoardShake(level = 'normal') {
  boardStageEl.classList.remove('is-shaking', 'is-shaking-big', 'is-shaking-mega');
  void boardStageEl.offsetWidth;
  boardStageEl.classList.add('is-shaking');
  let dur = 220;
  if (level === 'big') {
    boardStageEl.classList.add('is-shaking-big');
    dur = 320;
  } else if (level === 'mega') {
    boardStageEl.classList.add('is-shaking-mega');
    dur = 460;
  }
  window.setTimeout(() => boardStageEl.classList.remove('is-shaking', 'is-shaking-big', 'is-shaking-mega'), dur);
}

function spawnShockwave(r, c, variant = '') {
  const wave = document.createElement('div');
  wave.className = variant ? `fx-shockwave ${variant}` : 'fx-shockwave';
  wave.style.left = `${((c + 0.5) / SIZE) * 100}%`;
  wave.style.top = `${((r + 0.5) / SIZE) * 100}%`;
  fxLayerEl.appendChild(wave);
  window.setTimeout(() => wave.remove(), 620);
}

function spawnConfetti(count = 40, originX = 50, originY = 50) {
  const colors = ['#ff4f8b', '#ffd166', '#4ade80', '#38bdf8', '#c084fc', '#fb923c', '#ffffff'];
  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('span');
    piece.className = 'fx-confetti';
    const angle = Math.random() * Math.PI * 2;
    const dist = 60 + Math.random() * 150;
    piece.style.left = `${originX}%`;
    piece.style.top = `${originY}%`;
    piece.style.setProperty('--dx', `${(Math.cos(angle) * dist).toFixed(1)}px`);
    piece.style.setProperty('--dy', `${(Math.sin(angle) * dist - 40).toFixed(1)}px`);
    piece.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 720)}deg`);
    piece.style.setProperty('--confetti-color', colors[i % colors.length]);
    piece.style.animationDelay = `${Math.round(Math.random() * 80)}ms`;
    fxLayerEl.appendChild(piece);
    window.setTimeout(() => piece.remove(), 1000);
  }
}

function pct(i) {
  return ((i + 0.5) / SIZE) * 100;
}

/**
 * 彩虹球光束連環引爆前奏：蓄力旋轉 → 彩虹雷射依序鎖定目標 → 頓幀
 * 回傳後才真正消除
 */
async function playRainbowBeamSequence(wave, session) {
  const rainbowFx = wave.fxEvents.filter((fx) => fx.kind === 'rainbow' || fx.kind === 'rainbow-all');
  if (rainbowFx.length === 0) return;
  const isDouble = rainbowFx.some((fx) => fx.kind === 'rainbow-all');

  state.rainbowSeqCount += 1;
  boardStageEl.classList.add('is-rainbow-charging');
  try {
    // 1. 蓄力旋轉
    const sources = [];
    for (const fx of rainbowFx) {
      let src = null;
      if (fx.row !== undefined && fx.col !== undefined) {
        const here = state.grid[fx.row]?.[fx.col];
        if (here?.special === 'rainbow') src = { r: fx.row, c: fx.col };
        if (!src) {
          for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
            const nb = state.grid[fx.row + dr]?.[fx.col + dc];
            if (nb?.special === 'rainbow') {
              src = { r: fx.row + dr, c: fx.col + dc };
              break;
            }
          }
        }
      }
      if (!src) {
        outer: for (const key of wave.toClear) {
          const [r, c] = key.split(',').map(Number);
          if (state.grid[r]?.[c]?.special === 'rainbow') {
            src = { r, c };
            break outer;
          }
        }
      }
      if (!src) src = { r: fx.row ?? 3.5, c: fx.col ?? 3.5 };
      sources.push(src);
      const tile = state.grid[src.r]?.[src.c];
      if (tile?.el) tile.el.classList.add('is-rainbow-charge');
    }
    sound.playRainbowCharge();
    await delay(150);
    if (session !== state.sessionId || state.isGameOver) return;

    // 2. 光束依序鎖定
    const beams = [];
    for (let i = 0; i < rainbowFx.length; i += 1) {
      const fx = rainbowFx[i];
      const src = sources[i];
      let targets = fx.targets || [];
      if (fx.kind === 'rainbow-all' || targets.length === 0) {
        targets = [];
        for (const key of wave.toClear) {
          const [r, c] = key.split(',').map(Number);
          if (r === src.r && c === src.c) continue;
          targets.push({ r, c });
        }
      }
      // 由近到遠鎖定，看起來像雷射掃過去
      targets = targets
        .slice()
        .sort(
          (a, b) =>
            Math.hypot(a.r - src.r, a.c - src.c) - Math.hypot(b.r - src.r, b.c - src.c)
        );
      beams.push({ src, targets });
    }
    const maxTargets = Math.max(1, ...beams.map((b) => b.targets.length));
    const stagger = Math.max(12, Math.min(32, Math.floor(340 / maxTargets)));
    const lockEls = [];
    for (let i = 0; i < maxTargets; i += 1) {
      if (session !== state.sessionId || state.isGameOver) return;
      let played = false;
      for (const { src, targets } of beams) {
        const t = targets[i];
        if (!t) continue;
        const x1 = pct(src.c);
        const y1 = pct(src.r);
        const x2 = pct(t.c);
        const y2 = pct(t.r);
        const layerRect = fxLayerEl.getBoundingClientRect();
        const dxPx = ((x2 - x1) / 100) * layerRect.width;
        const dyPx = ((y2 - y1) / 100) * layerRect.height;
        const lenPx = Math.hypot(dxPx, dyPx);
        const angle = (Math.atan2(dyPx, dxPx) * 180) / Math.PI;

        const beam = document.createElement('div');
        beam.className = isDouble ? 'fx-rainbow-beam is-double' : 'fx-rainbow-beam';
        beam.style.left = `${x1}%`;
        beam.style.top = `${y1}%`;
        beam.style.width = `${Math.max(lenPx, 4).toFixed(1)}px`;
        beam.style.setProperty('--beam-angle', `${angle.toFixed(1)}deg`);
        beam.style.setProperty('--beam-hue', `${(i * 47) % 360}deg`);
        fxLayerEl.appendChild(beam);
        lockEls.push(beam);

        const ring = document.createElement('div');
        ring.className = 'fx-lock-ring';
        ring.style.left = `${x2}%`;
        ring.style.top = `${y2}%`;
        ring.style.setProperty('--beam-hue', `${(i * 47) % 360}deg`);
        fxLayerEl.appendChild(ring);
        lockEls.push(ring);

        const targetTile = state.grid[t.r]?.[t.c];
        if (targetTile?.el) targetTile.el.classList.add('is-rainbow-locked');
        played = true;
      }
      if (played) sound.playRainbowLock(i);
      await delay(stagger);
    }
    if (session !== state.sessionId || state.isGameOver) return;

    // 3. 頓幀
    boardStageEl.classList.add('is-hitstop');
    await delay(60);
    boardStageEl.classList.remove('is-hitstop');

    // 清理光束
    for (const el of lockEls) el.remove();
    for (const src of sources) state.grid[src.r]?.[src.c]?.el?.classList.remove('is-rainbow-charge');
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        state.grid[r]?.[c]?.el?.classList.remove('is-rainbow-locked');
      }
    }
    wave.rainbowBurst = { isDouble, src: sources[0] };
  } finally {
    state.rainbowSeqCount = Math.max(0, state.rainbowSeqCount - 1);
    if (state.rainbowSeqCount === 0) boardStageEl.classList.remove('is-rainbow-charging');
  }
}

function playRainbowBurstFx(burst) {
  const { isDouble, src } = burst;
  const cx = src ? pct(src.c) : 50;
  const cy = src ? pct(src.r) : 50;

  const flash = document.createElement('div');
  flash.className = isDouble ? 'fx-prism-flash is-double' : 'fx-prism-flash';
  flash.style.setProperty('--cx', `${cx}%`);
  flash.style.setProperty('--cy', `${cy}%`);
  fxLayerEl.appendChild(flash);
  window.setTimeout(() => flash.remove(), 620);

  const waveEl = document.createElement('div');
  waveEl.className = isDouble ? 'fx-radial-blast is-double' : 'fx-radial-blast';
  waveEl.style.left = `${cx}%`;
  waveEl.style.top = `${cy}%`;
  fxLayerEl.appendChild(waveEl);
  window.setTimeout(() => waveEl.remove(), 700);

  if (isDouble) {
    const full = document.createElement('div');
    full.className = 'fx-fullboard-shockwave';
    fxLayerEl.appendChild(full);
    window.setTimeout(() => full.remove(), 760);
  }

  spawnConfetti(isDouble ? 90 : 54, cx, cy);
  triggerBoardShake(isDouble ? 'mega' : 'big');
  haptic(isDouble ? [40, 40, 80, 40, 60] : [25, 30, 50]);
  sound.playRainbowBurst(isDouble);
}


function spawnScorePopup(cells, points, combo, customBanner = '', isGolden = false) {
  if (!cells || cells.length === 0) return;
  let sumR = 0;
  let sumC = 0;
  for (const cell of cells) {
    sumR += cell.r;
    sumC += cell.c;
  }
  const centerR = sumR / cells.length + 0.5;
  const centerC = sumC / cells.length + 0.5;

  const scorePopup = document.createElement('div');
  scorePopup.className = isGolden ? 'floating-score is-golden' : 'floating-score';
  const multTags = [];
  if (state.isFever) multTags.push('2x');
  if (state.isLastSpurt && !state.isFinalBonus) multTags.push('🔥2x');
  if (isGolden) multTags.push('✨3x');
  scorePopup.textContent = multTags.length ? `+${points} (${multTags.join(' ')})` : `+${points}`;
  const comboLevel = Math.min(8, Math.max(0, combo - 1));
  scorePopup.style.setProperty('--combo-scale', (1 + comboLevel * 0.11).toFixed(2));
  scorePopup.dataset.comboLevel = String(comboLevel);
  scorePopup.style.left = `${(centerC / SIZE) * 100}%`;
  scorePopup.style.top = `${(centerR / SIZE) * 100}%`;
  fxLayerEl.appendChild(scorePopup);
  window.setTimeout(() => scorePopup.remove(), 680);

  if (customBanner || combo >= 2) {
    const banner = document.createElement('div');
    banner.className = 'combo-banner';
    banner.textContent = customBanner || `Combo x${combo}！`;
    const comboLevel = Math.min(8, Math.max(0, combo - 1));
    banner.style.setProperty('--combo-scale', (1 + comboLevel * 0.09).toFixed(2));
    banner.dataset.comboLevel = String(comboLevel);
    fxLayerEl.appendChild(banner);
    window.setTimeout(() => banner.remove(), 900);
  }
}

function renderFxEvents(fxEvents) {
  for (const fx of fxEvents) {
    if (fx.kind === 'line-h') {
      const beam = document.createElement('div');
      beam.className = 'fx-beam-h';
      beam.style.top = `${((fx.row + 0.5) / SIZE) * 100}%`;
      fxLayerEl.appendChild(beam);
      window.setTimeout(() => beam.remove(), TIMINGS.fxMs + 40);
    } else if (fx.kind === 'line-v') {
      const beam = document.createElement('div');
      beam.className = 'fx-beam-v';
      beam.style.left = `${((fx.col + 0.5) / SIZE) * 100}%`;
      fxLayerEl.appendChild(beam);
      window.setTimeout(() => beam.remove(), TIMINGS.fxMs + 40);
    } else if (fx.kind === 'bomb') {
      const wave = document.createElement('div');
      wave.className = fx.big ? 'fx-shockwave fx-shockwave--big' : 'fx-shockwave';
      wave.style.left = `${((fx.col + 0.5) / SIZE) * 100}%`;
      wave.style.top = `${((fx.row + 0.5) / SIZE) * 100}%`;
      fxLayerEl.appendChild(wave);
      window.setTimeout(() => wave.remove(), TIMINGS.fxMs + 40);
    } else if (fx.kind === 'rainbow' || fx.kind === 'rainbow-all') {

      const targets = fx.targets || [];
      for (const t of targets) {
        const sparkle = document.createElement('div');
        sparkle.className = 'fx-sparkle';
        sparkle.style.left = `${((t.c + 0.5) / SIZE) * 100}%`;
        sparkle.style.top = `${((t.r + 0.5) / SIZE) * 100}%`;
        fxLayerEl.appendChild(sparkle);
        window.setTimeout(() => sparkle.remove(), 440);
      }
    }
  }
}

function playFxSounds(fxEvents, combo) {
  let hasRainbow = false;
  let hasBomb = false;
  let hasStripe = false;

  for (const fx of fxEvents) {
    if (fx.kind === 'rainbow' || fx.kind === 'rainbow-all') hasRainbow = true;
    else if (fx.kind === 'bomb') hasBomb = true;
    else if (fx.kind === 'line-h' || fx.kind === 'line-v') hasStripe = true;
  }

  if (hasRainbow) sound.playRainbowLock(3);
  if (hasBomb) sound.playBomb();
  if (hasStripe) sound.playStripe();
  if (!hasRainbow && !hasBomb && !hasStripe) {
    sound.playMatch(combo);
  }
}

function pickMostFrequentTypeOnBoard(excludeKeys) {
  const counts = new Array(CHARACTERS.length).fill(0);
  const fallbackCounts = new Array(CHARACTERS.length).fill(0);

  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const tile = state.grid[r]?.[c];
      if (!tile || tile.typeIndex === null || tile.state !== 'idle') continue;
      fallbackCounts[tile.typeIndex] += 1;
      if (!excludeKeys.has(`${r},${c}`)) {
        counts[tile.typeIndex] += 1;
      }
    }
  }

  let bestType = 0;
  let bestCount = -1;
  for (let i = 0; i < CHARACTERS.length; i += 1) {
    if (counts[i] > bestCount) {
      bestCount = counts[i];
      bestType = i;
    }
  }
  if (bestCount > 0) return bestType;

  bestCount = -1;
  for (let i = 0; i < CHARACTERS.length; i += 1) {
    if (fallbackCounts[i] > bestCount) {
      bestCount = fallbackCounts[i];
      bestType = i;
    }
  }
  return bestType;
}

function getAllIdleCellsOfType(targetType) {
  const cells = [];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const tile = state.grid[r]?.[c];
      if (tile && tile.state === 'idle' && tile.typeIndex === targetType) {
        cells.push({ r, c });
      }
    }
  }
  return cells;
}

function expandSpecialEffects(initialKeys, preTriggeredKeys = new Set()) {
  const toClear = new Set();
  const triggered = new Set(preTriggeredKeys);
  const queue = [];
  const fxEvents = [];
  let triggeredCount = 0;

  const enqueueCell = (r, c) => {
    if (!inBounds(r, c)) return;
    const tile = state.grid[r]?.[c];
    if (!tile || tile.state !== 'idle') return;
    const key = `${r},${c}`;
    if (!toClear.has(key)) {
      toClear.add(key);
      queue.push(key);
    }
  };

  for (const key of initialKeys) {
    const [r, c] = key.split(',').map(Number);
    enqueueCell(r, c);
  }

  while (queue.length > 0) {
    const key = queue.shift();
    if (triggered.has(key)) continue;

    const [r, c] = key.split(',').map(Number);
    const tile = state.grid[r]?.[c];
    if (!tile || tile.state !== 'idle' || !tile.special) continue;

    triggered.add(key);
    triggeredCount += 1;

    if (tile.special === 'striped-h') {
      fxEvents.push({ kind: 'line-h', row: r, col: c });
      for (let cc = 0; cc < SIZE; cc += 1) enqueueCell(r, cc);
    } else if (tile.special === 'striped-v') {
      fxEvents.push({ kind: 'line-v', row: r, col: c });
      for (let rr = 0; rr < SIZE; rr += 1) enqueueCell(rr, c);
    } else if (tile.special === 'bomb') {
      fxEvents.push({ kind: 'bomb', row: r, col: c, big: false });
      for (let rr = r - 1; rr <= r + 1; rr += 1) {
        for (let cc = c - 1; cc <= c + 1; cc += 1) {
          enqueueCell(rr, cc);
        }
      }
    } else if (tile.special === 'rainbow') {
      const targetType = pickMostFrequentTypeOnBoard(toClear);
      const targets = getAllIdleCellsOfType(targetType);
      fxEvents.push({ kind: 'rainbow', row: r, col: c, targets, targetType });
      for (const cell of targets) enqueueCell(cell.r, cell.c);
    }
  }

  return { toClear, fxEvents, triggeredCount };
}

function buildSpecialComboWave(r1, c1, r2, c2) {
  const srcTile = state.grid[r1][c1];
  const destTile = state.grid[r2][c2];
  const comboRawCells = new Set([`${r1},${c1}`, `${r2},${c2}`]);
  const preTriggered = new Set([`${r1},${c1}`, `${r2},${c2}`]);
  const comboFx = [];
  let comboLabel = '';

  const s1 = srcTile.special;
  const s2 = destTile.special;
  const hasRainbow = s1 === 'rainbow' || s2 === 'rainbow';
  const hasBomb = s1 === 'bomb' || s2 === 'bomb';
  const isStripe = (s) => s === 'striped-h' || s === 'striped-v';

  if (s1 === 'rainbow' && s2 === 'rainbow') {
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        if (state.grid[r]?.[c]?.state === 'idle') comboRawCells.add(`${r},${c}`);
      }
    }
    comboFx.push({ kind: 'rainbow-all', row: r2, col: c2, targets: [], isDouble: true });
    comboLabel = '🌈 雙彩虹全盤清除！';
  } else if (hasRainbow) {
    const partner = s1 === 'rainbow' ? destTile : srcTile;
    const targetType = partner.typeIndex;
    const targets = targetType !== null ? getAllIdleCellsOfType(targetType) : [];
    comboFx.push({ kind: 'rainbow', row: r2, col: c2, targets, targetType });

    if (isStripe(partner.special)) {
      comboLabel = '🌈⚡ 彩虹條紋連擊！';
      targets.forEach((cell, idx) => {
        comboRawCells.add(`${cell.r},${cell.c}`);
        if (idx % 2 === 0) {
          comboFx.push({ kind: 'line-h', row: cell.r, col: cell.c });
          for (let cc = 0; cc < SIZE; cc += 1) comboRawCells.add(`${cell.r},${cc}`);
        } else {
          comboFx.push({ kind: 'line-v', row: cell.r, col: cell.c });
          for (let rr = 0; rr < SIZE; rr += 1) comboRawCells.add(`${rr},${cell.c}`);
        }
      });
    } else if (partner.special === 'bomb') {
      comboLabel = '🌈💥 彩虹炸彈連擊！';
      for (const cell of targets) {
        comboFx.push({ kind: 'bomb', row: cell.r, col: cell.c, big: false });
        for (let rr = cell.r - 1; rr <= cell.r + 1; rr += 1) {
          for (let cc = cell.c - 1; cc <= cell.c + 1; cc += 1) {
            if (inBounds(rr, cc)) comboRawCells.add(`${rr},${cc}`);
          }
        }
      }
    }
  } else if (hasBomb && (isStripe(s1) || isStripe(s2))) {
    comboLabel = '💥⚡ 巨型十字爆破！';
    comboFx.push({ kind: 'bomb', row: r2, col: c2, big: true });
    for (let rr = r2 - 1; rr <= r2 + 1; rr += 1) {
      if (!inBounds(rr, c2)) continue;
      comboFx.push({ kind: 'line-h', row: rr, col: c2 });
      for (let cc = 0; cc < SIZE; cc += 1) comboRawCells.add(`${rr},${cc}`);
    }
    for (let cc = c2 - 1; cc <= c2 + 1; cc += 1) {
      if (!inBounds(r2, cc)) continue;
      comboFx.push({ kind: 'line-v', row: r2, col: cc });
      for (let rr = 0; rr < SIZE; rr += 1) comboRawCells.add(`${rr},${cc}`);
    }
  } else if (s1 === 'bomb' && s2 === 'bomb') {
    comboLabel = '💥💥 5×5 超級爆破！';
    comboFx.push({ kind: 'bomb', row: r2, col: c2, big: true });
    for (let rr = r2 - 2; rr <= r2 + 2; rr += 1) {
      for (let cc = c2 - 2; cc <= c2 + 2; cc += 1) {
        if (inBounds(rr, cc)) comboRawCells.add(`${rr},${cc}`);
      }
    }
  } else {
    comboLabel = '⚡ 十字全清！';
    comboFx.push({ kind: 'line-h', row: r2, col: c2 });
    comboFx.push({ kind: 'line-v', row: r2, col: c2 });
    for (let cc = 0; cc < SIZE; cc += 1) comboRawCells.add(`${r2},${cc}`);
    for (let rr = 0; rr < SIZE; rr += 1) comboRawCells.add(`${rr},${c2}`);
  }

  const expanded = expandSpecialEffects(comboRawCells, preTriggered);
  return {
    toClear: expanded.toClear,
    spawnPlans: new Map(),
    fxEvents: [...comboFx, ...expanded.fxEvents],
    triggeredCount: 2 + expanded.triggeredCount,
    isSpecialCombo: true,
    comboLabel,
  };
}

function buildRainbowSingleWave(rainbowPos, normalTile) {
  const targetType = normalTile.typeIndex;
  const targets = targetType !== null ? getAllIdleCellsOfType(targetType) : [];
  const rainbowKey = `${rainbowPos.r},${rainbowPos.c}`;
  const initialKeys = new Set([rainbowKey]);
  for (const cell of targets) {
    initialKeys.add(`${cell.r},${cell.c}`);
  }

  const expanded = expandSpecialEffects(initialKeys, new Set([rainbowKey]));
  return {
    toClear: expanded.toClear,
    spawnPlans: new Map(),
    fxEvents: [
      { kind: 'rainbow', row: rainbowPos.r, col: rainbowPos.c, targets, targetType },
      ...expanded.fxEvents,
    ],
    triggeredCount: 1 + expanded.triggeredCount,
    isSpecialCombo: false,
    comboLabel: '🌈 彩虹萬能消除！',
  };
}

function columnHasActiveOps(col) {
  for (let r = 0; r < SIZE; r += 1) {
    const t = state.grid[r]?.[col];
    if (t && (t.state === 'swapping' || t.state === 'matching')) {
      return true;
    }
  }
  return false;
}

function isBoardSettled() {
  if (state.pendingGravityCols.size > 0) return false;
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const tile = state.grid[r]?.[c];
      if (!tile || tile.state !== 'idle') return false;
    }
  }
  return true;
}

function createRefillTile(r, c, spawnStartRow) {
  const specialRate = state.isFever
    ? BLITZ_CONFIG.specialRates.refillSpecialChanceFever
    : BLITZ_CONFIG.specialRates.refillSpecialChance;

  let special = null;
  let typeIndex = randomCharIndex();
  if (!state.isFinalBonus && Math.random() < specialRate) {
    special = pickRandomSpecialType({ allowRainbow: true });
    if (special === 'rainbow') typeIndex = null;
  }

  let timeBonus = false;
  if (
    !state.isFinalBonus &&
    special !== 'rainbow' &&
    countTimeBonusOnBoard() < BLITZ_CONFIG.maxTimeBonusOnBoard &&
    Math.random() < BLITZ_CONFIG.timeBonusSpawnChance
  ) {
    timeBonus = true;
  }

  const tile = {
    id: state.nextTileId++,
    typeIndex,
    special,
    timeBonus,
    state: 'falling',
    fallToken: 0,
    row: spawnStartRow,
    col: c,
    el: null,
  };
  createTileElement(tile);
  tileLayerEl.appendChild(tile.el);
  return tile;
}

async function applyColumnGravity(col, session) {
  if (session !== state.sessionId || state.isGameOver) return;
  if (columnHasActiveOps(col)) {
    state.pendingGravityCols.add(col);
    return;
  }

  // 收集本欄現存方塊由下往上壓縮
  const startRows = new Map();
  const existingTiles = [];
  for (let r = SIZE - 1; r >= 0; r -= 1) {
    const t = state.grid[r]?.[col];
    if (t) {
      startRows.set(t.id, t.row);
      existingTiles.push(t);
    }
  }

  if (existingTiles.length === SIZE) return;

  const token = state.nextFallToken++;
  const movedOrSpawned = [];
  let maxFallDist = 0;

  let writeR = SIZE - 1;
  for (const tile of existingTiles) {
    state.grid[writeR][col] = tile;
    const prevR = startRows.get(tile.id);
    if (prevR !== writeR) {
      const dist = Math.max(1, writeR - prevR);
      maxFallDist = Math.max(maxFallDist, dist);
      tile.state = 'falling';
      tile.fallToken = token;
      movedOrSpawned.push({ tile, targetRow: writeR, dist });
    }
    writeR -= 1;
  }

  const emptyCount = writeR + 1;
  for (let r = writeR; r >= 0; r -= 1) {
    const spawnStartRow = r - emptyCount;
    const tile = createRefillTile(r, col, spawnStartRow);
    tile.fallToken = token;
    state.grid[r][col] = tile;
    const dist = r - spawnStartRow;
    maxFallDist = Math.max(maxFallDist, dist);
    movedOrSpawned.push({ tile, targetRow: r, dist });
  }

  if (movedOrSpawned.length === 0) return;

  void tileLayerEl.offsetHeight;
  for (const item of movedOrSpawned) {
    const dur = TIMINGS.fallBaseMs + item.dist * TIMINGS.fallPerRowMs;
    setTilePosition(item.tile, item.targetRow, col, dur);
  }

  const waitMs = TIMINGS.fallBaseMs + maxFallDist * TIMINGS.fallPerRowMs + TIMINGS.cascadePauseMs;
  await delay(waitMs);
  if (session !== state.sessionId || state.isGameOver) return;

  for (const item of movedOrSpawned) {
    if (item.tile.fallToken === token && item.tile.state === 'falling') {
      item.tile.state = 'idle';
    }
  }

  sound.playDrop();
  checkAutoCascades(session);
  maybeScheduleIdleAndDeadlock(session);
}

function requestColumnGravity(cols, session) {
  for (const col of cols) {
    if (col < 0 || col >= SIZE) continue;
    if (columnHasActiveOps(col)) {
      state.pendingGravityCols.add(col);
    } else {
      state.pendingGravityCols.delete(col);
      applyColumnGravity(col, session);
    }
  }
}

function flushPendingGravity(session) {
  if (session !== state.sessionId || state.isGameOver) return;
  for (const col of [...state.pendingGravityCols]) {
    if (!columnHasActiveOps(col)) {
      state.pendingGravityCols.delete(col);
      applyColumnGravity(col, session);
    }
  }
  // 巡檢任何因並發重疊產生空位但已無主動操作中的欄位
  for (let c = 0; c < SIZE; c += 1) {
    if (columnHasActiveOps(c)) continue;
    for (let r = 0; r < SIZE; r += 1) {
      if (!state.grid[r]?.[c]) {
        applyColumnGravity(c, session);
        break;
      }
    }
  }
}

function checkAutoCascades(session) {
  if (session !== state.sessionId || state.isGameOver || state.isShuffling) return;
  const analysis = analyzeMatches(state.grid, [], !state.isFinalBonus);
  if (analysis.matchedKeys.size === 0) return;

  const expanded = expandSpecialEffects(analysis.matchedKeys);
  triggerWaveClear(
    {
      toClear: expanded.toClear,
      spawnPlans: analysis.spawnPlans,
      fxEvents: expanded.fxEvents,
      triggeredCount: expanded.triggeredCount,
      isSpecialCombo: false,
      comboLabel: '',
      isCascade: true,
    },
    session
  );
}

async function triggerWaveClear(wave, session) {
  if (session !== state.sessionId || state.isGameOver) return;

  const waveHasRainbow = wave.fxEvents.some(
    (fx) => fx.kind === 'rainbow' || fx.kind === 'rainbow-all'
  );
  if (waveHasRainbow && !state.isFinalBonus) {
    await playRainbowBeamSequence(wave, session);
    if (session !== state.sessionId || state.isGameOver) return;
  }

  const clearedItems = [];
  const clearedTiles = [];
  const dirtyCols = new Set();

  for (const key of wave.toClear) {
    const [r, c] = key.split(',').map(Number);
    const tile = state.grid[r]?.[c];
    if (!tile || tile.state !== 'idle') continue;

    tile.state = 'matching';
    if (tile.el) {
      tile.el.classList.remove('is-selected', 'is-hint');
      tile.el.classList.add('is-matching');
    }
    if (state.selected && state.selected.row === r && state.selected.col === c) {
      state.selected = null;
    }

    dirtyCols.add(c);
    clearedTiles.push(tile);
    clearedItems.push({
      r,
      c,
      typeIndex: tile.typeIndex,
      special: tile.special,
      timeBonus: tile.timeBonus,
    });
  }

  if (clearedTiles.length === 0) {
    flushPendingGravity(session);
    return;
  }

  const now = performance.now();
  if (now - state.lastMatchAt <= BLITZ_CONFIG.comboWindowMs) {
    state.comboCount += 1;
  } else {
    state.comboCount = 1;
  }
  state.lastMatchAt = now;
  state.maxCombo = Math.max(state.maxCombo, state.comboCount);

  const extra = Math.max(0, clearedTiles.length - 3);
  const specialBonus =
    wave.spawnPlans.size * GAME_CONFIG.specialCreateBonus +
    wave.triggeredCount * GAME_CONFIG.specialTriggerBonus +
    (wave.isSpecialCombo ? GAME_CONFIG.comboSwapBonus : 0);
  const feverMult = state.isFever ? BLITZ_CONFIG.feverMultiplier : 1;
  const spurtMult = state.isLastSpurt && !state.isFinalBonus ? V3_CONFIG.lastSpurt.multiplier : 1;
  const goldenItems = state.golden && !state.isFinalBonus ? clearedItems.filter((it) => it.special !== 'rainbow' && it.typeIndex === state.golden.charIndex) : [];
  const goldenMult =
    goldenItems.length > 0
      ? (clearedItems.length - goldenItems.length + goldenItems.length * V3_CONFIG.golden.multiplier) / clearedItems.length
      : 1;
  const rawPoints =
    (clearedTiles.length * GAME_CONFIG.basePointsPerTile +
      extra * GAME_CONFIG.extraTileBonus +
      specialBonus) *
    state.comboCount;
  const duckMult = state.duckMultiplier || 1;
  const points = Math.round(rawPoints * feverMult * spurtMult * goldenMult * duckMult);

  state.score += points;
  updateScoreHud({ bumpScore: true });

  // 時間獎勵方塊（+3s）
  let bonusCount = 0;
  for (const item of clearedItems) {
    if (item.timeBonus) {
      bonusCount += 1;
      if (state.duckStage < 4) spawnTimeBonusFloat(item.r, item.c, BLITZ_CONFIG.timeBonusSeconds);
    }
  }
  if (bonusCount > 0 && !state.isFinalBonus && !state.isGameOver) {
    if (state.duckStage >= 4) {
      convertTimeBonusToBombs(bonusCount);
    } else {
      state.timeLeftMs += bonusCount * BLITZ_CONFIG.timeBonusSeconds * 1000;
      updateTimerHud();
      flashTimeAdded();
      sound.playTimeBonus();
      updateLastSpurt();
    }
  }

  // 累積 Fever 能量
  if (!state.isFever && !state.isFinalBonus && !state.isGameOver) {
    const energyGain =
      clearedTiles.length * BLITZ_CONFIG.feverEnergyPerTile +
      (state.comboCount > 1 ? BLITZ_CONFIG.feverComboBonus : 0) +
      wave.triggeredCount * BLITZ_CONFIG.feverSpecialBonus;
    state.feverEnergy = Math.min(100, state.feverEnergy + energyGain);
    state.lastFeverChargeAt = now;
    if (state.feverEnergy >= 100) {
      activateFeverMode();
    } else {
      updateFeverHud();
    }
  }

  spawnScorePopup(clearedItems, points, state.comboCount, wave.comboLabel, goldenItems.length > 0);
  if (goldenItems.length > 0) {
    spawnGoldenParticles(goldenItems);
    sound.playCoin();
  }
  if (!state.isFinalBonus) updateMissionProgress(clearedItems, wave);
  renderFxEvents(wave.fxEvents);
  spawnStarParticles(clearedItems);
  playFxSounds(wave.fxEvents, state.comboCount);

  if (wave.rainbowBurst) {
    playRainbowBurstFx(wave.rainbowBurst);
  }

  // 彩虹球彩蛋：第 1 次固定阿叡2，之後依條件挑選，每張每局最多一次
  if (waveHasRainbow && !state.isFinalBonus) {
    const rainbowFxList = wave.fxEvents.filter(
      (fx) => fx.kind === 'rainbow' || fx.kind === 'rainbow-all'
    );
    const isDouble = rainbowFxList.some((fx) => fx.kind === 'rainbow-all');
    const typed = rainbowFxList.find((fx) => fx.kind === 'rainbow' && fx.targetType !== undefined);
    const winnieIdx = CHARACTERS.findIndex((c) => c.id === 'winnie');
    triggerRainbowEasterEgg({
      targetType: typed ? typed.targetType : null,
      isDouble,
      clearedWinnie: clearedItems.some((item) => item.typeIndex === winnieIdx),
    });
  }

  // 大消除打擊感：4 消以上、炸彈、直線消除
  const hasBombFx = wave.fxEvents.some((fx) => fx.kind === 'bomb');
  const hasStripeFx = wave.fxEvents.some((fx) => fx.kind === 'line-h' || fx.kind === 'line-v');
  if (!wave.rainbowBurst && (clearedTiles.length >= 4 || hasBombFx || hasStripeFx)) {
    const big = clearedTiles.length >= 8 || wave.fxEvents.some((fx) => fx.kind === 'bomb' && fx.big);
    triggerBoardShake(big ? 'big' : 'normal');
    const centers = wave.fxEvents.filter(
      (fx) => fx.kind === 'bomb' || fx.kind === 'line-h' || fx.kind === 'line-v'
    );
    if (centers.length > 0) {
      for (const fx of centers.slice(0, 4)) {
        spawnShockwave(fx.row ?? 3.5, fx.col ?? 3.5, big || fx.big ? 'fx-shockwave--impact-big' : 'fx-shockwave--impact');
      }
    } else {
      let sr = 0;
      let sc = 0;
      for (const item of clearedItems) {
        sr += item.r;
        sc += item.c;
      }
      spawnShockwave(sr / clearedItems.length, sc / clearedItems.length, 'fx-shockwave--impact');
    }
    for (const tile of clearedTiles) tile.el?.classList.add('is-impact-pop');
    haptic(hasBombFx ? [30, 25, 45] : [18]);
  }

  if (state.comboCount >= 2 && !wave.comboLabel) {
    spawnComboCallout(state.comboCount);
    sound.playComboCallout(state.comboCount);
  }

  const hasHeavyFx = wave.fxEvents.some(
    (fx) => fx.kind === 'bomb' || fx.kind === 'rainbow' || fx.kind === 'rainbow-all'
  );
  if (state.comboCount >= 3 && !hasHeavyFx && !wave.rainbowBurst) {
    triggerBoardShake();
  }

  await delay(TIMINGS.matchMs);
  if (session !== state.sessionId || state.isGameOver) return;

  for (const tile of clearedTiles) {
    if (state.grid[tile.row]?.[tile.col] === tile) {
      state.grid[tile.row][tile.col] = null;
    }
    if (tile.el) tile.el.remove();
  }

  if (wave.spawnPlans.size > 0 && !state.isFinalBonus) {
    let createdAny = false;
    for (const plan of wave.spawnPlans.values()) {
      if (state.grid[plan.row]?.[plan.col]) continue;
      const specialTile = {
        id: state.nextTileId++,
        typeIndex: plan.typeIndex,
        special: plan.special,
        timeBonus: false,
        state: 'idle',
        fallToken: 0,
        row: plan.row,
        col: plan.col,
        el: null,
      };
      const el = createTileElement(specialTile);
      el.classList.add('is-spawning');
      tileLayerEl.appendChild(el);
      state.grid[plan.row][plan.col] = specialTile;
      window.setTimeout(() => el.classList.remove('is-spawning'), 260);
      createdAny = true;
    }
    if (createdAny) {
      sound.playSpecialCreate();
      void tileLayerEl.offsetHeight;
    }
  }

  requestColumnGravity(dirtyCols, session);
  flushPendingGravity(session);
}

function swapGridTiles(r1, c1, r2, c2, durationMs) {
  const a = state.grid[r1][c1];
  const b = state.grid[r2][c2];
  state.grid[r1][c1] = b;
  state.grid[r2][c2] = a;
  if (a) setTilePosition(a, r2, c2, durationMs);
  if (b) setTilePosition(b, r1, c1, durationMs);
}

async function attemptSwap(r1, c1, r2, c2) {
  if (!canInteractCell(r1, c1) || !canInteractCell(r2, c2)) return;
  if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;

  const tileAStart = state.grid[r1][c1];
  const tileBStart = state.grid[r2][c2];
  if (!tileAStart || !tileBStart) return;

  const session = state.sessionId;
  clearHint();
  clearSelection();

  tileAStart.state = 'swapping';
  tileBStart.state = 'swapping';

  swapGridTiles(r1, c1, r2, c2, TIMINGS.swapMs);
  sound.playSwap();
  await delay(TIMINGS.swapMs);
  if (session !== state.sessionId || state.isGameOver) return;

  // 交換結束後先確認兩顆仍在原交換位置
  const tileA = state.grid[r1]?.[c1];
  const tileB = state.grid[r2]?.[c2];
  if (tileA) tileA.state = 'idle';
  if (tileB) tileB.state = 'idle';

  if (state.isFinalBonus) {
    flushPendingGravity(session);
    return;
  }

  let forcedWave = null;
  let initialAnalysis = null;

  if (tileA?.special && tileB?.special) {
    forcedWave = buildSpecialComboWave(r1, c1, r2, c2);
  } else if (tileA?.special === 'rainbow' && tileB && tileB.typeIndex !== null) {
    forcedWave = buildRainbowSingleWave({ r: r1, c: c1 }, tileB);
  } else if (tileB?.special === 'rainbow' && tileA && tileA.typeIndex !== null) {
    forcedWave = buildRainbowSingleWave({ r: r2, c: c2 }, tileA);
  } else {
    initialAnalysis = analyzeMatches(
      state.grid,
      [
        { r: r2, c: c2 },
        { r: r1, c: c1 },
      ],
      true
    );

    if (initialAnalysis.matchedKeys.size === 0) {
      if (tileA) tileA.state = 'swapping';
      if (tileB) tileB.state = 'swapping';
      swapGridTiles(r1, c1, r2, c2, TIMINGS.swapMs);
      sound.playInvalid();
      await delay(TIMINGS.swapMs);
      if (session !== state.sessionId || state.isGameOver) return;
      if (state.grid[r1]?.[c1]) state.grid[r1][c1].state = 'idle';
      if (state.grid[r2]?.[c2]) state.grid[r2][c2].state = 'idle';
      flushPendingGravity(session);
      maybeScheduleIdleAndDeadlock(session);
      return;
    }
  }

  if (forcedWave) {
    triggerWaveClear({ ...forcedWave, isCascade: false }, session);
  } else if (initialAnalysis) {
    const expanded = expandSpecialEffects(initialAnalysis.matchedKeys);
    triggerWaveClear(
      {
        toClear: expanded.toClear,
        spawnPlans: initialAnalysis.spawnPlans,
        fxEvents: expanded.fxEvents,
        triggeredCount: expanded.triggeredCount,
        isSpecialCombo: false,
        comboLabel: '',
        isCascade: false,
      },
      session
    );
  }

  flushPendingGravity(session);
}

function maybeScheduleIdleAndDeadlock(session) {
  if (session !== state.sessionId || state.isGameOver || state.isFinalBonus || state.isShuffling) {
    return;
  }
  if (!isBoardSettled()) return;

  if (findValidMoves(state.grid).length === 0) {
    shuffleExistingBoard(session);
  } else {
    scheduleHint();
  }
}

function clearScatterClasses() {
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      state.grid[r]?.[c]?.el?.classList.remove('is-scattering', 'is-redealt');
    }
  }
}

async function shuffleExistingBoard(session) {
  if (state.isShuffling || session !== state.sessionId || state.isGameOver || state.isFinalBonus) {
    return;
  }
  state.isShuffling = true;
  clearHint();
  clearSelection();
  showToast('🔀 洗牌！', 1100);
  sound.playShuffle();
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const el = state.grid[r]?.[c]?.el;
      if (!el) continue;
      el.style.setProperty('--scatter-x', `${Math.round((Math.random() - 0.5) * 160)}%`);
      el.style.setProperty('--scatter-y', `${Math.round((Math.random() - 0.5) * 160)}%`);
      el.style.setProperty('--scatter-r', `${Math.round((Math.random() - 0.5) * 90)}deg`);
      el.classList.add('is-scattering');
    }
  }

  await delay(260);
  if (session !== state.sessionId || state.isGameOver || state.isFinalBonus) {
    state.isShuffling = false;
    clearScatterClasses();
    return;
  }

  const allTiles = [];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (state.grid[r]?.[c]) allTiles.push(state.grid[r][c]);
    }
  }
  if (allTiles.length < SIZE * SIZE) {
    state.isShuffling = false;
    clearScatterClasses();
    flushPendingGravity(session);
    return;
  }

  let arranged = null;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const pool = allTiles.slice();
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }

    const candidate = Array.from({ length: SIZE }, (_, r) =>
      Array.from({ length: SIZE }, (_, c) => pool[r * SIZE + c])
    );
    if (
      analyzeMatches(candidate, [], false).matchedKeys.size === 0 &&
      findValidMoves(candidate).length > 0
    ) {
      arranged = candidate;
      break;
    }
  }

  if (!arranged) {
    const fresh = generateValidBlitzBoard();
    if (fresh) {
      arranged = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
      for (let r = 0; r < SIZE; r += 1) {
        for (let c = 0; c < SIZE; c += 1) {
          const tile = allTiles[r * SIZE + c];
          const spec = fresh[r][c];
          if (tile.special !== 'rainbow' && spec.typeIndex !== null) {
            tile.typeIndex = spec.typeIndex;
            if (tile.el) renderTileInner(tile.el, tile);
          }
          arranged[r][c] = tile;
        }
      }
    }
  }

  if (arranged) {
    state.grid = arranged;
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        const tile = state.grid[r][c];
        if (!tile) continue;
        tile.el?.classList.remove('is-scattering');
        tile.el?.classList.add('is-redealt');
        setTilePosition(tile, r, c, TIMINGS.shuffleMoveMs);
      }
    }
    await delay(TIMINGS.shuffleMoveMs + 120);
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        state.grid[r]?.[c]?.el?.classList.remove('is-redealt', 'is-scattering');
      }
    }
  } else {
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        state.grid[r]?.[c]?.el?.classList.remove('is-scattering');
      }
    }
  }

  state.isShuffling = false;
  if (session === state.sessionId && !state.isGameOver && !state.isFinalBonus) {
    scheduleHint();
  }
}

async function waitForBoardToSettle(session, timeoutMs = 1500) {
  const start = performance.now();
  while (performance.now() - start < timeoutMs) {
    if (session !== state.sessionId) return;
    flushPendingGravity(session);
    if (isBoardSettled()) return;
    await delay(40);
  }
}

async function triggerTimesUpSequence(session) {
  if (state.isFinalBonus || state.isGameOver) return;
  state.isFinalBonus = true;
  stopV3();
  state.timeLeftMs = 0;
  updateTimerHud();
  clearHint();
  clearSelection();
  sound.playTimesUp();
  showToast('⏰ 時間到！Final Bonus 引爆中！', 1600);

  await waitForBoardToSettle(session, 1600);
  if (session !== state.sessionId) return;

  for (let pass = 0; pass < 6; pass += 1) {
    if (session !== state.sessionId) return;
    const specialKeys = new Set();
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        const tile = state.grid[r]?.[c];
        if (tile && tile.state === 'idle' && tile.special) {
          specialKeys.add(`${r},${c}`);
        }
      }
    }
    if (specialKeys.size === 0) break;

    const expanded = expandSpecialEffects(specialKeys);
    await triggerWaveClear(
      {
        toClear: expanded.toClear,
        spawnPlans: new Map(),
        fxEvents: expanded.fxEvents,
        triggeredCount: expanded.triggeredCount,
        isSpecialCombo: false,
        comboLabel: pass === 0 ? '⚡ FINAL BONUS！' : '',
        isCascade: true,
      },
      session
    );
    await waitForBoardToSettle(session, 1400);
  }

  if (session !== state.sessionId) return;
  finishBlitzGame();
}

function spawnModalFireworks() {
  if (!modalFireworksEl) return;
  modalFireworksEl.innerHTML = '';

  const bursts = [
    { x: 22, y: 24 },
    { x: 78, y: 24 },
    { x: 50, y: 18 },
    { x: 20, y: 68 },
    { x: 80, y: 68 },
  ];

  bursts.forEach((burst, bIdx) => {
    const sparks = 12;
    for (let i = 0; i < sparks; i += 1) {
      const spark = document.createElement('span');
      spark.className = 'firework-spark';
      const angle = ((Math.PI * 2) / sparks) * i + (Math.random() - 0.5) * 0.25;
      const dist = 50 + Math.random() * 65;
      spark.style.left = `${burst.x}%`;
      spark.style.top = `${burst.y}%`;
      spark.style.setProperty('--fx', `${(Math.cos(angle) * dist).toFixed(1)}px`);
      spark.style.setProperty('--fy', `${(Math.sin(angle) * dist).toFixed(1)}px`);
      spark.style.setProperty('--fw-color', FIREWORK_COLORS[(bIdx + i) % FIREWORK_COLORS.length]);
      spark.style.animationDelay = `${bIdx * 130}ms`;
      modalFireworksEl.appendChild(spark);
    }
  });
}

function renderLeaderboard(merged, currentToken) {
  if (!leaderboardListEl) return;
  leaderboardListEl.innerHTML = '';
  const medalIcons = ['🥇', '🥈', '🥉', '4.', '5.'];

  if (merged.length === 0) {
    const emptyLi = document.createElement('li');
    emptyLi.className = 'leaderboard-row';
    emptyLi.textContent = '尚無紀錄，快來刷下第一筆高分！';
    leaderboardListEl.appendChild(emptyLi);
    return;
  }

  merged.forEach((entry, idx) => {
    const li = document.createElement('li');
    const isCurrent = Boolean(currentToken && entry.entryToken === currentToken);
    li.className = isCurrent ? 'leaderboard-row is-current' : 'leaderboard-row';

    const rankSpan = document.createElement('span');
    rankSpan.className = 'leaderboard-rank';
    rankSpan.textContent = medalIcons[idx] || `${idx + 1}.`;
    if (isCurrent) {
      const tag = document.createElement('span');
      tag.className = 'leaderboard-tag';
      tag.textContent = '本次';
      rankSpan.appendChild(tag);
    }

    const metaSpan = document.createElement('span');
    metaSpan.className = 'leaderboard-meta';
    metaSpan.textContent = `${entry.date ? `${entry.date} · ` : ''}Max x${entry.maxCombo}`;

    const scoreSpan = document.createElement('span');
    scoreSpan.className = 'leaderboard-score';
    scoreSpan.textContent = entry.score.toLocaleString('zh-TW');

    li.appendChild(rankSpan);
    li.appendChild(metaSpan);
    li.appendChild(scoreSpan);
    leaderboardListEl.appendChild(li);
  });
}

function finishBlitzGame() {
  state.isGameOver = true;
  state.isFinalBonus = false;
  clearHint();
  clearSelection();
  stopGameLoop();

  const { merged, isNewRecord, entryToken } = recordScoreToLeaderboard(state.score, state.maxCombo);
  updateScoreHud();

  finalScoreEl.textContent = state.score.toLocaleString('zh-TW');
  finalComboEl.textContent = `x${state.maxCombo}`;
  modalEmojiEl.textContent = isNewRecord ? '🏆' : '⏰';
  gameoverTitleEl.textContent = "Time's Up!";
  gameoverDescEl.textContent = isNewRecord
    ? '手速爆表！刷新個人最高紀錄啦！'
    : '90 秒極速挑戰結束，再衝一波更高分吧！';

  newRecordBadgeEl.hidden = !isNewRecord;
  modalFireworksEl.innerHTML = '';
  if (isNewRecord) {
    spawnModalFireworks();
    sound.playNewRecord();
  }

  renderLeaderboard(merged, entryToken);
  modalEl.hidden = false;
}

function startGameLoop() {
  stopGameLoop();
  state.lastLoopAt = performance.now();
  const session = state.sessionId;

  state.loopInterval = window.setInterval(() => {
    if (session !== state.sessionId || state.isGameOver || state.isFinalBonus) return;

    const now = performance.now();
    const dt = Math.min(250, Math.max(0, now - state.lastLoopAt));
    state.lastLoopAt = now;

    // 1. 倒數計時更新
    state.timeLeftMs = Math.max(0, state.timeLeftMs - dt);
    updateTimerHud();

    const sec = Math.ceil(state.timeLeftMs / 1000);
    if (sec > 0 && sec <= BLITZ_CONFIG.warningThresholdSec) {
      const tickMark = sec <= 5 ? Math.floor(state.timeLeftMs / 500) : sec;
      if (tickMark !== state.lastTickSoundMark) {
        state.lastTickSoundMark = tickMark;
        sound.playTimerTick(sec <= 5);
      }
    }

    if (state.timeLeftMs <= 0) {
      triggerTimesUpSequence(session);
      return;
    }

    // 2. Fever 狂熱計時或能量緩降
    if (state.isFever) {
      state.feverRemainingMs = Math.max(0, state.feverRemainingMs - dt);
      if (state.feverRemainingMs <= 0) {
        state.isFever = false;
        state.feverEnergy = 0;
        state.feverRemainingMs = 0;
      }
      updateFeverHud();
    } else if (
      state.feverEnergy > 0 &&
      now - state.lastFeverChargeAt > BLITZ_CONFIG.feverDecayDelayMs
    ) {
      state.feverEnergy = Math.max(
        0,
        state.feverEnergy - (BLITZ_CONFIG.feverDecayPerSec * dt) / 1000
      );
      updateFeverHud();
    }

    // v3：任務／黃金角色／最後衝刺計時
    tickV3(dt);
  checkDuckStages();

    // 3. 安全補位巡檢（防止任何欄位卡在 pendingGravity）
    if (state.pendingGravityCols.size > 0) {
      flushPendingGravity(session);
    }
  }, 80);
}

function stopGameLoop() {
  if (state.loopInterval) {
    window.clearInterval(state.loopInterval);
    state.loopInterval = null;
  }
}


// ===== v3 高爽度機制：限時小任務 / 黃金角色 ×3 / 最後 15 秒衝刺 ×2 =====
const missionBannerEl = document.getElementById('mission-banner');
const missionAvatarEl = document.getElementById('mission-avatar');
const missionTextEl = document.getElementById('mission-text');
const missionSecEl = document.getElementById('mission-sec');
const missionFillEl = document.getElementById('mission-fill');
const goldenBadgeEl = document.getElementById('golden-badge');
const goldenAvatarEl = document.getElementById('golden-avatar');
const goldenSecEl = document.getElementById('golden-sec');
const goldenFillEl = document.getElementById('golden-fill');
const spurtBadgeEl = document.getElementById('spurt-badge');

const MISSION_TYPES = ['character', 'special', 'combo'];

function randRange([a, b]) {
  return a + Math.random() * (b - a);
}

function isV3Active() {
  return !state.isGameOver && !state.isFinalBonus;
}

function queryFlagOff(name) {
  try {
    return new URLSearchParams(window.location.search).get(name) === '0';
  } catch {
    return false;
  }
}

function showPill(el) {
  el.hidden = false;
  void el.offsetWidth;
  el.classList.add('is-visible');
}

function hidePill(el) {
  el.classList.remove('is-visible');
  const session = state.sessionId;
  window.setTimeout(() => {
    if (session !== state.sessionId) return;
    if (!el.classList.contains('is-visible')) el.hidden = true;
  }, 300);
}

// ---------- 限時小任務 ----------
function pickMissionCharacter() {
  const counts = new Map();
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const t = state.grid[r]?.[c];
      if (t && t.typeIndex !== null && t.special !== 'rainbow') {
        counts.set(t.typeIndex, (counts.get(t.typeIndex) || 0) + 1);
      }
    }
  }
  const present = [...counts.keys()];
  if (present.length === 0) return Math.floor(Math.random() * CHARACTERS.length);
  return present[Math.floor(Math.random() * present.length)];
}

function renderMissionBanner() {
  const m = state.mission;
  if (!m) return;
  let progressRatio = 0;
  if (m.status === 'active') {
    if (m.type === 'character') {
      missionAvatarEl.hidden = false;
      missionAvatarEl.src = resolveImageUrl(CHARACTERS[m.charIndex].imageUrl);
      missionTextEl.textContent = '15秒內消 ' + m.goal + ' 顆 ' + CHARACTERS[m.charIndex].name + '！';
      missionSecEl.textContent = Math.min(m.progress, m.goal) + '/' + m.goal + ' · ' + Math.ceil(m.remainingMs / 1000) + 's';
      progressRatio = m.progress / m.goal;
    } else if (m.type === 'special') {
      missionAvatarEl.hidden = true;
      missionTextEl.textContent = '15秒內做出 1 顆炸彈或條紋球！';
      missionSecEl.textContent = Math.min(m.progress, m.goal) + '/' + m.goal + ' · ' + Math.ceil(m.remainingMs / 1000) + 's';
      progressRatio = m.progress / m.goal;
    } else {
      missionAvatarEl.hidden = true;
      missionTextEl.textContent = '15秒內達成 3 連消！';
      missionSecEl.textContent = Math.min(m.progress, m.goal) + '/' + m.goal + ' · ' + Math.ceil(m.remainingMs / 1000) + 's';
      progressRatio = m.progress / m.goal;
    }
    missionBannerEl.classList.toggle('is-urgent', m.remainingMs <= 4000);
  } else {
    progressRatio = m.status === 'done' ? 1 : 0;
    missionSecEl.textContent = '';
  }
  // 進度條同時顯示「任務進度」與「剩餘時間」，取較大者避免看起來卡住；時間條另外以寬度呈現
  const timeRatio = Math.max(0, Math.min(1, m.remainingMs / V3_CONFIG.mission.durationMs));
  missionFillEl.style.transform = 'scaleX(' + (m.status === 'active' ? Math.max(progressRatio, 0) : progressRatio).toFixed(3) + ')';
  missionFillEl.style.opacity = m.status === 'active' ? String(0.55 + 0.45 * timeRatio) : '1';
}

function startMission(type) {
  if (!isV3Active()) return false;
  if (state.mission && state.mission.status === 'active') return false;
  const chosen = MISSION_TYPES.includes(type)
    ? type
    : MISSION_TYPES[Math.floor(Math.random() * MISSION_TYPES.length)];
  const cfg = V3_CONFIG.mission;
  const m = {
    type: chosen,
    status: 'active',
    remainingMs: cfg.durationMs,
    holdMs: 0,
    progress: 0,
    goal: chosen === 'character' ? cfg.characterGoal : chosen === 'combo' ? cfg.comboGoal : cfg.specialGoal,
    charIndex: chosen === 'character' ? pickMissionCharacter() : null,
    startedAtElapsed: state.elapsedMs,
  };
  state.mission = m;
  state.missionCount += 1;
  missionBannerEl.classList.remove('is-done', 'is-urgent');
  renderMissionBanner();
  showPill(missionBannerEl);
  missionBannerEl.classList.remove('is-pop');
  void missionBannerEl.offsetWidth;
  missionBannerEl.classList.add('is-pop');
  sound.playMissionAppear();
  return true;
}

function scheduleNextMissionAfterEnd() {
  const cfg = V3_CONFIG.mission;
  // 任務結束後留一段空檔，讓兩次任務開始間隔約 20–24 秒
  const gap = Math.max(4000, randRange(cfg.intervalMs) - cfg.durationMs);
  state.nextMissionAtMs = state.elapsedMs + gap;
}

function endMission(status) {
  const m = state.mission;
  if (!m || m.status !== 'active') return;
  m.status = status;
  m.holdMs = status === 'done' ? V3_CONFIG.mission.resultHoldMs : 500;
  scheduleNextMissionAfterEnd();
  if (status === 'done') {
    missionBannerEl.classList.add('is-done');
    missionBannerEl.classList.remove('is-urgent');
    const rewardText =
      m.type === 'character' ? '🎯 任務完成！空降彩虹球！'
        : m.type === 'special' ? '🎯 任務完成！空降雙炸彈！'
          : '🎯 任務完成！瞬間 Fever！';
    missionAvatarEl.hidden = m.type !== 'character';
    missionTextEl.textContent = rewardText;
    renderMissionBanner();
    sound.playMissionComplete();
    haptic([20, 20, 45]);
    showToast(rewardText, 1600);
    state.missionCompletedCount += 1;
    state.missionLog.push({ type: m.type, result: 'done', charIndex: m.charIndex });
    grantMissionReward(m.type === 'combo' ? 'fever' : m.type);
  } else {
    state.missionLog.push({ type: m.type, result: 'expired', charIndex: m.charIndex });
    hidePill(missionBannerEl);
  }
}

function updateMissionProgress(clearedItems, wave) {
  const m = state.mission;
  if (!m || m.status !== 'active' || !isV3Active()) return;
  if (m.type === 'character') {
    const n = clearedItems.filter((it) => it.typeIndex === m.charIndex).length;
    m.progress += n;
  } else if (m.type === 'special') {
    const made = wave.spawnPlans ? wave.spawnPlans.size : 0;
    const triggered = wave.triggeredCount || 0;
    m.progress += made + triggered;
  } else {
    m.progress += 1;
    if (state.comboCount >= 3) m.progress = Math.max(m.progress, m.goal);
  }
  renderMissionBanner();
  if (m.progress >= m.goal) endMission('done');
}

function collectNormalTiles() {
  const list = [];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const t = state.grid[r]?.[c];
      if (t && t.state === 'idle' && !t.special && t.typeIndex !== null && !t.timeBonus) list.push(t);
    }
  }
  return list;
}

function convertTileToReward(tile, special) {
  tile.special = special;
  if (special === 'rainbow') tile.typeIndex = null;
  tile.timeBonus = false;
  renderTileInner(tile.el, tile);
  applySpecialVisuals(tile);
  applyGoldenClass(tile);
  tile.el.classList.remove('is-reward-drop');
  void tile.el.offsetWidth;
  tile.el.classList.add('is-reward-drop');
  window.setTimeout(() => tile.el?.classList.remove('is-reward-drop'), 760);
  const ring = document.createElement('div');
  ring.className = 'fx-reward-ring';
  ring.style.left = pct(tile.col) + '%';
  ring.style.top = pct(tile.row) + '%';
  fxLayerEl.appendChild(ring);
  window.setTimeout(() => ring.remove(), 780);
}

function grantMissionReward(type) {
  if (type === 'fever') {
    if (!state.isFever) activateFeverMode();
    else {
      state.feverRemainingMs = BLITZ_CONFIG.feverDurationMs;
      updateFeverHud();
    }
    spawnConfetti(36, 50, 30);
    return;
  }
  state.pendingRewards.push(type);
  flushPendingRewards();
}

function flushPendingRewards() {
  if (state.pendingRewards.length === 0) return;
  if (!isV3Active()) {
    state.pendingRewards = [];
    return;
  }
  if (!isBoardSettled() || state.isShuffling || state.rainbowSeqCount > 0) return;
  const rewards = state.pendingRewards.splice(0);
  for (const type of rewards) {
    const pool = collectNormalTiles();
    const count = type === 'character' ? 1 : 2;
    const special = type === 'character' ? 'rainbow' : 'bomb';
    const placed = [];
    for (let i = 0; i < count && pool.length > 0; i += 1) {
      const idx = Math.floor(Math.random() * pool.length);
      const tile = pool.splice(idx, 1)[0];
      convertTileToReward(tile, special);
      placed.push({ r: tile.row, c: tile.col });
    }
    state.rewardLog.push({ type, special, placed });
    if (placed.length > 0) {
      sound.playRewardDrop();
      spawnConfetti(24, 50, 40);
    }
  }
}

function tickMission(dt) {
  const m = state.mission;
  if (m) {
    if (m.status === 'active') {
      m.remainingMs -= dt;
      if (m.remainingMs <= 0) {
        m.remainingMs = 0;
        endMission('expired');
      } else {
        renderMissionBanner();
      }
    } else {
      m.holdMs -= dt;
      if (m.holdMs <= 0) {
        if (m.status === 'done') hidePill(missionBannerEl);
        state.mission = null;
      }
    }
  }
  if (state.autoEvents && !state.mission && state.elapsedMs >= state.nextMissionAtMs) {
    startMission();
  }
  flushPendingRewards();
}

// ---------- 黃金角色 ----------
function isGoldenTile(tile) {
  return Boolean(
    tile && state.golden && tile.special !== 'rainbow' && tile.typeIndex === state.golden.charIndex
  );
}

function applyGoldenClass(tile) {
  if (!tile?.el) return;
  tile.el.classList.toggle('golden-spotlight', isGoldenTile(tile));
}

function refreshGoldenClasses() {
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) applyGoldenClass(state.grid[r]?.[c]);
  }
}

function renderGoldenBadge() {
  const g = state.golden;
  if (!g) return;
  goldenSecEl.textContent = Math.ceil(g.remainingMs / 1000) + 's';
  goldenFillEl.style.transform = 'scaleX(' + Math.max(0, g.remainingMs / V3_CONFIG.golden.durationMs).toFixed(3) + ')';
}

function startGolden(charId) {
  if (!isV3Active()) return false;
  let idx = -1;
  if (typeof charId === 'number') idx = charId;
  else if (typeof charId === 'string') idx = CHARACTERS.findIndex((c) => c.id === charId);
  if (idx < 0 || idx >= CHARACTERS.length) idx = pickMissionCharacter();
  if (state.golden) endGolden();
  state.golden = { charIndex: idx, remainingMs: V3_CONFIG.golden.durationMs };
  state.goldenCount += 1;
  goldenAvatarEl.src = resolveImageUrl(CHARACTERS[idx].imageUrl);
  goldenBadgeEl.title = CHARACTERS[idx].name + ' 黃金角色 ×3';
  renderGoldenBadge();
  showPill(goldenBadgeEl);
  refreshGoldenClasses();
  sound.playGoldenStart();
  return true;
}

function endGolden() {
  if (!state.golden) return;
  state.golden = null;
  hidePill(goldenBadgeEl);
  refreshGoldenClasses();
}

function tickGolden(dt) {
  if (state.golden) {
    state.golden.remainingMs -= dt;
    if (state.golden.remainingMs <= 0) endGolden();
    else renderGoldenBadge();
  }
  if (state.autoEvents && !state.golden && state.elapsedMs >= state.nextGoldenAtMs) {
    startGolden();
    state.nextGoldenAtMs = state.elapsedMs + randRange(V3_CONFIG.golden.intervalMs);
  }
}

function spawnGoldenParticles(items) {
  for (const item of items.slice(0, 10)) {
    const cx = pct(item.c);
    const cy = pct(item.r);
    for (let i = 0; i < 5; i += 1) {
      const p = document.createElement('span');
      const spark = i % 2 === 1;
      p.className = spark ? 'fx-gold-spark' : 'fx-gold-coin';
      if (spark) p.textContent = '✨';
      const angle = (Math.PI * 2 * i) / 5 + (Math.random() - 0.5) * 0.6;
      const dist = 22 + Math.random() * 30;
      p.style.left = cx + '%';
      p.style.top = cy + '%';
      p.style.setProperty('--dx', (Math.cos(angle) * dist).toFixed(1) + 'px');
      p.style.setProperty('--dy', (Math.sin(angle) * dist - 14).toFixed(1) + 'px');
      p.style.setProperty('--rot', Math.round((Math.random() - 0.5) * 540) + 'deg');
      p.style.setProperty('--coin-size', Math.round(10 + Math.random() * 6) + 'px');
      fxLayerEl.appendChild(p);
      window.setTimeout(() => p.remove(), 760);
    }
  }
}

// ---------- 最後衝刺 ----------
function updateLastSpurt() {
  const sec = state.timeLeftMs / 1000;
  const active = isV3Active() && sec > 0 && sec <= V3_CONFIG.lastSpurt.thresholdSec;
  if (active === state.isLastSpurt) return;
  state.isLastSpurt = active;
  boardCardEl.classList.toggle('last-spurt', active);
  timerCardEl.classList.toggle('is-last-spurt', active);
  if (active) {
    showPill(spurtBadgeEl);
    const now = performance.now();
    if (now - state.lastSpurtCalloutAt > V3_CONFIG.lastSpurt.calloutCooldownMs) {
      state.lastSpurtCalloutAt = now;
      const callout = document.createElement('div');
      callout.className = 'spurt-callout';
      callout.textContent = '🔥 最後衝刺！分數 ×2';
      fxLayerEl.appendChild(callout);
      window.setTimeout(() => callout.remove(), 1300);
      sound.playLastSpurt();
      haptic([25, 30, 25]);
    }
  } else {
    hidePill(spurtBadgeEl);
  }
}

function tickV3(dt) {
  if (!isV3Active()) return;
  state.elapsedMs += dt;
  tickMission(dt);
  tickGolden(dt);
  updateLastSpurt();
  if (state.isLastSpurt) {
    const sec = Math.ceil(state.timeLeftMs / 1000);
    if (sec > 0 && sec <= V3_CONFIG.lastSpurt.heartbeatFromSec && sec !== state.lastHeartbeatSec) {
      state.lastHeartbeatSec = sec;
      sound.playHeartbeat();
    }
  }
}

function resetV3() {
  state.elapsedMs = 0;
  state.mission = null;
  state.pendingRewards = [];
  state.rewardLog = [];
  state.missionLog = [];
  state.missionCount = 0;
  state.missionCompletedCount = 0;
  state.golden = null;
  state.goldenCount = 0;
  state.isLastSpurt = false;
  state.lastSpurtCalloutAt = -Infinity;
  state.lastHeartbeatSec = -1;
  state.autoEvents = !queryFlagOff('events');
  state.nextMissionAtMs = randRange(V3_CONFIG.mission.firstDelayMs);
  state.nextGoldenAtMs = randRange(V3_CONFIG.golden.firstDelayMs);
  for (const el of [missionBannerEl, goldenBadgeEl, spurtBadgeEl]) {
    el.classList.remove('is-visible', 'is-done', 'is-urgent');
    el.hidden = true;
  }
  boardCardEl.classList.remove('last-spurt');
  timerCardEl.classList.remove('is-last-spurt');
}

function stopV3() {
  state.mission = null;
  state.pendingRewards = [];
  for (const el of [missionBannerEl, goldenBadgeEl, spurtBadgeEl]) {
    el.classList.remove('is-visible');
    el.hidden = true;
  }
  state.golden = null;
  state.isLastSpurt = false;
  boardCardEl.classList.remove('last-spurt');
  timerCardEl.classList.remove('is-last-spurt');
  refreshGoldenClasses();
}

function initGame() {
  state.sessionId += 1;
  state.leaderboard = loadLeaderboard();
  state.highScore = state.leaderboard[0]?.score || 0;

  const testSec = getQueryNumber('testTime');
  const startSec =
    testSec !== null && testSec > 0 && testSec <= 300 ? testSec : BLITZ_CONFIG.durationSeconds;
  const testFever = getQueryNumber('testFever');
  const startFever =
    testFever !== null && testFever >= 0 && testFever < 100 ? testFever : 0;

  state.score = 0;
  state.timeLeftMs = startSec * 1000;
  state.lastDisplayedSec = -1;
  state.lastTickSoundMark = -1;
  state.comboCount = 1;
  state.maxCombo = 1;
  state.lastMatchAt = 0;
  state.feverEnergy = startFever;
  state.lastFeverChargeAt = performance.now();
  state.isFever = false;
  state.feverRemainingMs = 0;
  state.rainbowDetonationCount = 0;
  state.seenRainbowEggs = new Set();
  state.rainbowEggLog = [];
  state.rainbowSeqCount = 0;
  boardStageEl.classList.remove('is-rainbow-charging', 'is-hitstop');
  state.selected = null;
  state.isShuffling = false;
  state.isFinalBonus = false;
  state.isGameOver = false;
  state.pendingGravityCols.clear();
  state.drag = null;

  clearHint();
  clearRainbowEasterEgg();
  resetV3();
  resetDuckTax();
  modalEl.hidden = true;
  modalFireworksEl.innerHTML = '';
  toastEl.hidden = true;
  fxLayerEl.innerHTML = '';

  buildBoardGrid();
  const blueprint = generateValidBlitzBoard();
  if (blueprint) {
    populateBoardFromBlueprint(blueprint);
  }

  updateScoreHud();
  updateTimerHud();
  updateFeverHud();
  startGameLoop();
  scheduleHint();
}

function getCellFromPointerEvent(event) {
  const rect = tileLayerEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const col = Math.floor(((event.clientX - rect.left) / rect.width) * SIZE);
  const row = Math.floor(((event.clientY - rect.top) / rect.height) * SIZE);
  if (!inBounds(row, col)) return null;
  return { row, col };
}

function handlePointerDown(event) {
  if (state.isGameOver || state.isFinalBonus || state.isShuffling) return;
  if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') return;

  clearHint();
  sound.unlock();
  const cell = getCellFromPointerEvent(event);
  if (!cell || !canInteractCell(cell.row, cell.col)) return;

  state.drag = {
    pointerId: event.pointerId,
    row: cell.row,
    col: cell.col,
    startX: event.clientX,
    startY: event.clientY,
    swiped: false,
  };

  if (tileLayerEl.setPointerCapture) {
    try {
      tileLayerEl.setPointerCapture(event.pointerId);
    } catch {
      // 忽略部分瀏覽器不支援 capture 的情況
    }
  }
}

function handlePointerMove(event) {
  const drag = state.drag;
  if (!drag || drag.swiped || drag.pointerId !== event.pointerId) return;
  if (state.isGameOver || state.isFinalBonus || state.isShuffling) return;

  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  const dist = Math.hypot(dx, dy);
  if (dist < GAME_CONFIG.swipeThresholdPx) return;

  drag.swiped = true;
  let targetRow = drag.row;
  let targetCol = drag.col;

  if (Math.abs(dx) >= Math.abs(dy)) {
    targetCol += dx > 0 ? 1 : -1;
  } else {
    targetRow += dy > 0 ? 1 : -1;
  }

  state.drag = null;
  attemptSwap(drag.row, drag.col, targetRow, targetCol);
}

function handlePointerUp(event) {
  const drag = state.drag;
  if (!drag || drag.pointerId !== event.pointerId) return;
  state.drag = null;

  if (drag.swiped || state.isGameOver || state.isFinalBonus || state.isShuffling) return;

  const { row, col } = drag;
  if (!canInteractCell(row, col)) return;

  if (!state.selected) {
    selectTile(row, col);
    sound.playSelect();
    scheduleHint();
    return;
  }

  if (state.selected.row === row && state.selected.col === col) {
    clearSelection();
    scheduleHint();
    return;
  }

  const manhattan = Math.abs(state.selected.row - row) + Math.abs(state.selected.col - col);
  if (manhattan === 1) {
    attemptSwap(state.selected.row, state.selected.col, row, col);
  } else {
    selectTile(row, col);
    sound.playSelect();
    scheduleHint();
  }
}

function handlePointerCancel(event) {
  if (state.drag && state.drag.pointerId === event.pointerId) {
    state.drag = null;
  }
  scheduleHint();
}

function updateSoundButtonUI() {
  const muted = sound.isMuted();
  soundBtn.classList.toggle('is-muted', muted);
  soundBtn.setAttribute('aria-pressed', String(muted));
  const iconEl = soundBtn.querySelector('.sound-icon');
  const labelEl = soundBtn.querySelector('.sound-label');
  if (iconEl) iconEl.textContent = muted ? '🔇' : '🔊';
  if (labelEl) labelEl.textContent = muted ? '已靜音' : '音效開';
}

preloadGameImages();
initGame();
updateSoundButtonUI();

tileLayerEl.addEventListener('pointerdown', handlePointerDown);
tileLayerEl.addEventListener('pointermove', handlePointerMove);
tileLayerEl.addEventListener('pointerup', handlePointerUp);
tileLayerEl.addEventListener('pointercancel', handlePointerCancel);

soundBtn.addEventListener('click', () => {
  sound.toggleMute();
  updateSoundButtonUI();
});

restartBtn.addEventListener('click', () => {
  sound.unlock();
  sound.playSelect();
  initGame();
});

playAgainBtn.addEventListener('click', () => {
  sound.unlock();
  sound.playSelect();
  initGame();
});

// ===== 測試用掛勾（僅供自動化驗收，不影響正常遊玩） =====
window.__cindy = {
  state,
  initGame,
  attemptSwap,
  findValidMoves,
  isBoardSettled,
  shuffleExistingBoard,
  snapshot() {
    return {
      score: state.score,
      highScore: Math.max(state.highScore, state.score),
      timeLeftSec: state.timeLeftMs / 1000,
      rainbowCount: state.rainbowDetonationCount,
      seen: [...state.seenRainbowEggs],
      eggLog: state.rainbowEggLog.slice(),
      duckStage: state.duckStage,
      duckMultiplier: state.duckMultiplier,
      elapsedMs: Math.round(state.elapsedMs),
      isGameOver: state.isGameOver,
      isFever: state.isFever,
      sessionId: state.sessionId,
      hintVisible: state.hintEls.length > 0,
      hintShownAt: state.hintShownAt,
      settled: isBoardSettled(),
    };
  },
  board() {
    return state.grid.map((row) =>
      row.map((t) =>
        t ? { type: t.typeIndex, special: t.special, timeBonus: t.timeBonus, state: t.state } : null
      )
    );
  },
  setScore(n) {
    state.score = n;
    updateScoreHud();
  },
  setTimeSec(sec) {
    state.timeLeftMs = sec * 1000;
    state.lastDisplayedSec = -1;
    updateTimerHud();
  },
  setTile(r, c, patch) {
    const t = state.grid[r]?.[c];
    if (!t) return false;
    if ('type' in patch) t.typeIndex = patch.type;
    if ('special' in patch) t.special = patch.special;
    if ('timeBonus' in patch) t.timeBonus = patch.timeBonus;
    if (t.special === 'rainbow') t.typeIndex = null;
    renderTileInner(t.el, t);
    applySpecialVisuals(t);
    return true;
  },
  setBoardTypes(types) {
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        const t = state.grid[r][c];
        t.typeIndex = types[r][c];
        t.special = null;
        t.timeBonus = false;
        t.state = 'idle';
        renderTileInner(t.el, t);
        applySpecialVisuals(t);
      }
    }
  },
  forceShuffle() {
    return shuffleExistingBoard(state.sessionId);
  },
  triggerMission(type) {
    if (state.mission && state.mission.status === 'active') state.mission = null;
    return startMission(type);
  },
  triggerGolden(charId) {
    return startGolden(charId);
  },
  endGolden() {
    endGolden();
  },
  setTimeLeft(sec) {
    state.timeLeftMs = Math.max(0, sec * 1000);
    state.lastDisplayedSec = -1;
    updateTimerHud();
    updateLastSpurt();
  },
  setAutoEvents(on) {
    state.autoEvents = Boolean(on);
  },
  setElapsedSec(sec) {
    state.elapsedMs = Math.max(0, sec * 1000);
    checkDuckStages();
  },
  duck() {
    return {
      stage: state.duckStage,
      multiplier: state.duckMultiplier,
      elapsedMs: Math.round(state.elapsedMs),
      timeLeftSec: state.timeLeftMs / 1000,
      score: state.score,
      log: state.duckLog.slice(),
      bombsSpawned: state.duckBombsSpawned,
      hudHidden: duckHudEl ? duckHudEl.hidden : null,
      hudText: duckHudEl ? duckHudEl.textContent : null,
    };
  },
  v3() {
    const m = state.mission;
    return {
      elapsedMs: Math.round(state.elapsedMs),
      autoEvents: state.autoEvents,
      mission: m
        ? { type: m.type, status: m.status, progress: m.progress, goal: m.goal, charIndex: m.charIndex, remainingMs: Math.round(m.remainingMs) }
        : null,
      missionLog: state.missionLog.slice(),
      missionCount: state.missionCount,
      completed: state.missionCompletedCount,
      nextMissionAtMs: Math.round(state.nextMissionAtMs),
      rewards: state.rewardLog.slice(),
      pendingRewards: state.pendingRewards.slice(),
      golden: state.golden ? { charIndex: state.golden.charIndex, id: CHARACTERS[state.golden.charIndex].id, remainingMs: Math.round(state.golden.remainingMs) } : null,
      goldenTiles: document.querySelectorAll('.tile.golden-spotlight').length,
      isLastSpurt: state.isLastSpurt,
      isFever: state.isFever,
    };
  },
};
