// =====================================================
// スカートカットゲーム
// 座標は「スカートの高さに対する割合(0〜1)」で管理します。
// 0 = スカートの上端、1 = スカートの下端
// =====================================================

// ---------- 設定（ここを書き換えれば調整できます） ----------
const CONFIG = {
  scissorsSpeed: 0.9,        // ハサミの速さ（スカートの高さ/秒）
  scissorsMin: -0.15,        // 移動範囲の上限（スカート上端より少し上）
  scissorsMax: 1.15,         // 移動範囲の下限（スカート下端より少し下）
  targetPosition: 0.6,       // 目標切断位置（上から60%）
  tolerance: 0.25,           // 許容誤差（スカートの高さに対する割合）
  maxScore: 1000,            // 最高得点
  ranks: [                   // 評価のしきい値（上から順に判定）
    { name: "PERFECT", min: 950 },
    { name: "GREAT",   min: 850 },
    { name: "GOOD",    min: 700 },
    { name: "MISS",    min: 0 },
  ],
  resultDelayMs: 1200,       // 切断演出のあと結果画面を出すまでの時間
  // スカートの描画範囲（キャンバスに対する割合）
  skirt: { top: 0.2, bottom: 0.9, topWidth: 0.22, bottomWidth: 0.55 },
};

// ---------- 画像素材（後からPNGに差し替える場所） ----------
// 例: skirt: "images/..."  と書けば画像が使われます。
// null のままなら図形で描画します。
const ASSET_PATHS = {
  scissors: null,
  background: null,
  cutEffect: null,
};
const images = {};
function loadAssets() {
  for (const key in ASSET_PATHS) {
    if (!ASSET_PATHS[key]) continue;
    const img = new Image();
    img.src = ASSET_PATHS[key];
    img.onload = () => { images[key] = img; };
    // 読み込み失敗時は images[key] が無いので、図形描画にフォールバックします
  }
}

// ---------- ステージ設定（全3種類） ----------
// 土台(base)と切る対象(target)の組み合わせ、描画位置、判定に使う形をまとめています。
// 位置の数値は 800x600 のキャンバス座標です。ステージを増やすときは同じ形で追加します。
const STAGES = [
  { // ステージ1
    base: "images/stage1-base.png", target: "images/stage1-target.png",
    baseRect: [200.0, 0, 400.0, 600],          // 土台の描画位置 [x, y, 幅, 高さ]（キャンバス座標）
    crop: [210, 46, 796, 880],    // 切る対象の画像から使う範囲 [左, 上, 右, 下]
    targetRect: [294.5, 254.0, 211.0, 300.2], // 切る対象の描画位置 [x, y, 幅, 高さ]
    profile: [[0.251,0.724],[0.246,0.73],[0.234,0.742],[0.224,0.756],[0.212,0.766],[0.203,0.776],[0.193,0.787],[0.184,0.795],[0.176,0.804],[0.169,0.812],[0.16,0.821],[0.154,0.828],[0.147,0.836],[0.142,0.843],[0.135,0.85],[0.128,0.857],[0.123,0.863],[0.116,0.87],[0.111,0.877],[0.104,0.884],[0.099,0.891],[0.092,0.898],[0.087,0.904],[0.08,0.911],[0.075,0.918],[0.068,0.925],[0.063,0.932],[0.056,0.937],[0.049,0.944],[0.044,0.951],[0.038,0.957],[0.032,0.964],[0.026,0.971],[0.019,0.978],[0.014,0.985],[0.007,0.991],[0.002,0.998],[0.02,0.988],[0.072,0.882],[0.16,0.804],[0.36,0.539]], // 行ごとの左右端（幅に対する割合）
  },
  { // ステージ2
    base: "images/stage2-base.png", target: "images/stage2-target.png",
    baseRect: [200.0, 0, 400.0, 600],          // 土台の描画位置 [x, y, 幅, 高さ]（キャンバス座標）
    crop: [27, 25, 981, 1167],    // 切る対象の画像から使う範囲 [左, 上, 右, 下]
    targetRect: [247.4, 202.0, 305.3, 365.4], // 切る対象の描画位置 [x, y, 幅, 高さ]
    profile: [[0.391,0.595],[0.392,0.594],[0.372,0.617],[0.354,0.639],[0.338,0.656],[0.323,0.671],[0.308,0.686],[0.296,0.698],[0.282,0.71],[0.27,0.721],[0.261,0.732],[0.251,0.742],[0.241,0.753],[0.233,0.764],[0.223,0.773],[0.214,0.783],[0.204,0.792],[0.195,0.802],[0.187,0.811],[0.178,0.821],[0.17,0.829],[0.149,0.848],[0.14,0.857],[0.137,0.86],[0.117,0.879],[0.1,0.898],[0.083,0.916],[0.066,0.934],[0.055,0.942],[0.09,0.914],[0.074,0.93],[0.057,0.948],[0.039,0.964],[0.021,0.981],[0.003,0.997],[0.013,0.981],[0.045,0.925],[0.092,0.895],[0.189,0.807],[0.246,0.74],[0.369,0.54]], // 行ごとの左右端（幅に対する割合）
  },
  { // ステージ3
    base: "images/stage3-base.png", target: "images/stage3-target.png",
    baseRect: [125.8, 0, 548.4, 600],          // 土台の描画位置 [x, y, 幅, 高さ]（キャンバス座標）
    crop: [236, 0, 844, 996],    // 切る対象の画像から使う範囲 [左, 上, 右, 下]
    targetRect: [255.4, -2.2, 333.5, 546.3], // 切る対象の描画位置 [x, y, 幅, 高さ]
    profile: [[0.273,0.562],[0.168,0.641],[0.115,0.691],[0.079,0.722],[0.049,0.747],[0.028,0.765],[0.013,0.778],[0.003,0.788],[0.0,0.794],[0.002,0.799],[0.018,0.804],[0.025,0.809],[0.054,0.816],[0.212,0.821],[0.222,0.827],[0.212,0.834],[0.197,0.839],[0.171,0.845],[0.199,0.85],[0.164,0.854],[0.262,0.854],[0.258,0.855],[0.252,0.868],[0.237,0.88],[0.211,0.89],[0.188,0.895],[0.169,0.898],[0.163,0.898],[0.168,0.891],[0.214,0.891],[0.257,0.921],[0.285,0.949],[0.275,0.974],[0.271,0.99],[0.273,0.998],[0.285,0.998],[0.311,0.987],[0.406,0.933],[0.326,0.872],[0.373,0.84],[0.544,0.706]], // 行ごとの左右端（幅に対する割合）
  }
];
const stageImages = STAGES.map(() => ({ base: null, target: null }));
function loadStageImages() {
  STAGES.forEach((st, i) => {
    for (const key of ["base", "target"]) {
      const img = new Image();
      img.onload = () => { stageImages[i][key] = img; };
      img.src = st[key]; // 失敗した場合は図形の仮表示になります
    }
  });
}
function stageReady() {
  const si = stageImages[state.stage];
  return !!(si && si.base && si.target);
}
// 目標切断位置（ステージごとに targetPosition を持たせれば上書き可能）
function getTargetPos() {
  const st = STAGES[state.stage];
  return st && st.targetPosition !== undefined ? st.targetPosition : CONFIG.targetPosition;
}
// 3種類からランダムに1つ選ぶ（同じステージが続いてもOK）
function pickStage() {
  state.stage = Math.floor(Math.random() * STAGES.length);
}

// ---------- ゲーム状態 ----------
// waiting(待機) → playing(プレイ中) → cut(切断演出) → result(結果)
const state = {
  mode: "waiting",
  stage: 0,                        // 現在のステージ番号（0〜2）
  scissorsPos: CONFIG.scissorsMin, // ハサミの位置（割合）
  direction: 1,                    // 1:下へ / -1:上へ
  cutPos: null,                    // 確定した切断位置
  score: 0,
  rank: "",
  error: 0,
  cutTime: 0,                      // 切断演出の経過時間(秒)
};

// ---------- ハサミの移動処理 ----------
const Scissors = {
  reset() {
    state.scissorsPos = CONFIG.scissorsMin;
    state.direction = 1;
  },
  update(dt) {
    state.scissorsPos += state.direction * CONFIG.scissorsSpeed * dt;
    // 上限・下限で向きを反転
    if (state.scissorsPos >= CONFIG.scissorsMax) {
      state.scissorsPos = CONFIG.scissorsMax;
      state.direction = -1;
    } else if (state.scissorsPos <= CONFIG.scissorsMin) {
      state.scissorsPos = CONFIG.scissorsMin;
      state.direction = 1;
    }
  },
};

// ---------- スコア計算 ----------
const Score = {
  calc(cutPos) {
    const error = Math.abs(cutPos - getTargetPos());
    const raw = CONFIG.maxScore * Math.max(0, 1 - error / CONFIG.tolerance);
    return { error, score: Math.round(raw) };
  },
  getRank(score) {
    for (const r of CONFIG.ranks) {
      if (score >= r.min) return r.name;
    }
    return CONFIG.ranks[CONFIG.ranks.length - 1].name;
  },
};

// ---------- 切断処理 ----------
const Cut = {
  execute() {
    if (state.mode !== "playing") return; // 一度切ったら受け付けない
    state.cutPos = state.scissorsPos;
    const result = Score.calc(state.cutPos);
    state.score = result.score;
    state.error = result.error;
    state.rank = Score.getRank(result.score);
    state.cutTime = 0;
    state.mode = "cut";
    UI.refresh();
    setTimeout(() => {
      state.mode = "result";
      UI.refresh();
    }, CONFIG.resultDelayMs);
  },
};

// ---------- 描画 ----------
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

// 割合 → キャンバス座標の変換
const W = () => canvas.width;
const H = () => canvas.height;
// 切る対象の範囲（キャンバス座標）。画像が使えるときは画像の範囲、無ければ図形の範囲
function region() {
  if (stageReady()) {
    const [x, y, w, h] = STAGES[state.stage].targetRect;
    return { x, y, w, h };
  }
  const s = CONFIG.skirt;
  return { x: W() * (0.5 - s.bottomWidth / 2), y: H() * s.top,
           w: W() * s.bottomWidth, h: H() * (s.bottom - s.top) };
}
const posToY = (p) => { const r = region(); return r.y + r.h * p; };
// 図形スカートの半幅（画像が無いときの仮表示用）
function halfWidthAt(p) {
  const s = CONFIG.skirt;
  const clamped = Math.min(1, Math.max(0, p));
  return (W() * (s.topWidth + (s.bottomWidth - s.topWidth) * clamped)) / 2;
}
// 割合pの高さでの切る対象の左端・右端（キャンバス座標）
function edges(p) {
  if (!stageReady()) {
    return { left: W() / 2 - halfWidthAt(p), right: W() / 2 + halfWidthAt(p) };
  }
  const st = STAGES[state.stage];
  const r = region();
  const f = Math.min(1, Math.max(0, p)) * (st.profile.length - 1);
  const a = Math.floor(f), b = Math.min(st.profile.length - 1, a + 1), t = f - a;
  const l = st.profile[a][0] + (st.profile[b][0] - st.profile[a][0]) * t;
  const rt = st.profile[a][1] + (st.profile[b][1] - st.profile[a][1]) * t;
  return { left: r.x + r.w * l, right: r.x + r.w * rt };
}

const Renderer = {
  drawBackground() {
    if (images.background) {
      ctx.drawImage(images.background, 0, 0, W(), H());
      return;
    }
    ctx.fillStyle = "#f1e9e0";
    ctx.fillRect(0, 0, W(), H());
  },

  // ステージの土台（人物など）
  drawBase() {
    if (!stageReady()) return;
    const [x, y, w, h] = STAGES[state.stage].baseRect;
    ctx.drawImage(stageImages[state.stage].base, x, y, w, h);
  },

  // 切る対象の本体。clipTop/clipBottom で上下を分けて描ける
  drawSkirtShape(offsetX, offsetY, from, to) {
    if (stageReady()) {
      from = Math.min(1, Math.max(0, from));
      to = Math.min(1, Math.max(0, to));
      if (to <= from) return;
      const st = STAGES[state.stage];
      const [cl, ct, cr, cb] = st.crop;
      const [x, y, w, h] = st.targetRect;
      ctx.drawImage(stageImages[state.stage].target,
        cl, ct + (cb - ct) * from, cr - cl, (cb - ct) * (to - from),
        x + offsetX, y + h * from + offsetY, w, h * (to - from));
      return;
    }
    // 図形：台形のAライン。from〜to の範囲だけ描く
    const cx = W() / 2 + offsetX;
    const y1 = posToY(from) + offsetY;
    const y2 = posToY(to) + offsetY;
    ctx.beginPath();
    ctx.moveTo(cx - halfWidthAt(from), y1);
    ctx.lineTo(cx + halfWidthAt(from), y1);
    ctx.lineTo(cx + halfWidthAt(to), y2);
    ctx.lineTo(cx - halfWidthAt(to), y2);
    ctx.closePath();
    ctx.fillStyle = "#e86a92";
    ctx.fill();
    ctx.strokeStyle = "#a63a5e";
    ctx.lineWidth = 3;
    ctx.stroke();
  },

  drawSkirt() {
    if (state.mode === "cut" || state.mode === "result") {
      // 切断後：切断位置より下は描画しない（消える）。上部はその場に残す
      this.drawSkirtShape(0, 0, 0, Math.min(1, Math.max(0, state.cutPos)));
      this.drawCutLine(state.cutPos);
    } else {
      this.drawSkirtShape(0, 0, 0, 1);
    }
  },

  // 目標ライン（赤い水平線）
  drawTarget() {
    const y = posToY(getTargetPos());
    const e = edges(getTargetPos());
    ctx.save();
    ctx.setLineDash([10, 6]);
    ctx.strokeStyle = "#d00000";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(e.left - 30, y);
    ctx.lineTo(e.right + 30, y);
    ctx.stroke();
    ctx.restore();
  },

  // 切断ライン（白い線＋エフェクト）
  drawCutLine(p) {
    const y = posToY(p);
    if (images.cutEffect) {
      const w = W() * 0.7;
      ctx.drawImage(images.cutEffect, W() / 2 - w / 2, y - 20, w, 40);
      return;
    }
    const e = edges(p);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(e.left - 20, y);
    ctx.lineTo(e.right + 20, y);
    ctx.stroke();
  },

  // ハサミ：スカートの左側。刃先が右向きで切断位置を指す
  drawScissors() {
    const tipX = edges(state.scissorsPos).left - 10;
    const y = posToY(state.scissorsPos);
    if (images.scissors) {
      const w = 140, h = 80;
      ctx.drawImage(images.scissors, tipX - w, y - h / 2, w, h);
      return;
    }
    ctx.save();
    ctx.translate(tipX, y);
    // 刃（2枚）
    ctx.fillStyle = "#c0c6cc";
    ctx.strokeStyle = "#555";
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-70, s * 14);
      ctx.lineTo(-70, s * 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // 持ち手の輪
    ctx.strokeStyle = "#1d6fa5";
    ctx.lineWidth = 6;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(-95, s * 20, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  },

  draw() {
    ctx.clearRect(0, 0, W(), H());
    this.drawBackground();
    this.drawBase();
    this.drawSkirt();
    this.drawTarget();
    if (state.mode === "waiting" || state.mode === "playing") this.drawScissors();
  },
};

// ---------- UI（ボタン・テキスト） ----------
const el = {
  status: document.getElementById("status-text"),
  score: document.getElementById("score-text"),
  startPanel: document.getElementById("start-panel"),
  resultPanel: document.getElementById("result-panel"),
  rank: document.getElementById("result-rank"),
  resultScore: document.getElementById("result-score"),
  resultError: document.getElementById("result-error"),
};
const STATUS_LABEL = { waiting: "待機中", playing: "プレイ中", cut: "切断！", result: "結果" };

const UI = {
  refresh() {
    el.status.textContent = STATUS_LABEL[state.mode];
    el.score.textContent = "スコア: " + (state.mode === "result" ? state.score : 0);
    el.startPanel.classList.toggle("hidden", state.mode !== "waiting");
    el.resultPanel.classList.toggle("hidden", state.mode !== "result");
    if (state.mode === "result") {
      el.rank.textContent = state.rank;
      el.rank.className = "rank-" + state.rank;
      el.resultScore.textContent = state.score + " 点";
      el.resultError.textContent = "誤差: " + (state.error * 100).toFixed(1) + "%（スカートの高さ比）";
    }
  },
};

// ---------- ゲーム進行 ----------
function startGame() {
  if (state.mode !== "waiting") return;
  pickStage(); // スタート時にステージをランダム選択
  Scissors.reset();
  state.mode = "playing";
  UI.refresh();
}
function retryGame() {
  state.mode = "waiting";
  state.cutPos = null;
  Scissors.reset();
  UI.refresh();
}

// ---------- 入力 ----------
document.getElementById("start-button").addEventListener("click", (e) => {
  e.target.blur(); // スペースキーでボタンが押されないように
  startGame();
});
document.getElementById("retry-button").addEventListener("click", (e) => {
  e.target.blur();
  retryGame();
});
document.addEventListener("keydown", (e) => {
  if (e.code !== "Space") return;
  e.preventDefault();
  if (e.repeat) return; // 長押しでの連続入力を無効化
  Cut.execute();
});
// クリック／タップでもハサミを止められる
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  Cut.execute();
});

// ---------- メインループ（時間ベースでフレームレートに依存しない） ----------
let lastTime = null;
function loop(now) {
  if (lastTime === null) lastTime = now;
  const dt = Math.min((now - lastTime) / 1000, 0.05); // 秒（タブ復帰時の飛びを防ぐ）
  lastTime = now;
  if (state.mode === "playing") Scissors.update(dt);
  if (state.mode === "cut" || state.mode === "result") state.cutTime += dt;
  Renderer.draw();
  requestAnimationFrame(loop);
}

loadAssets();
loadStageImages();
UI.refresh();
requestAnimationFrame(loop);
