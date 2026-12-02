// =============================================================
// 표지 첫 화면 웨이퍼 — 캔버스 한 장 (2026-12-02 팹 팔레트 개편)
//   실제 팹 웨이퍼처럼: 거울 같은 실리콘 표면 · 다이 격자와 스크라이브 라인(다이 사이 좁은 길) · 노치(방향 표시 홈)
//   · 가장자리 칩 없는 띠(엣지 익스클루전) · 천천히 움직이는 조명 반사(스펙큘러 하이라이트)
//   증착 연출: 박막 간섭색(막 두께에 따라 금색 → 보라 → 파랑 → 초록으로 보이는 현상)이
//             가운데서 바깥으로 번지며 막이 쌓임 → 다 쌓이면 잠시 멈췄다가 처음부터 반복
//   양품·불량: 증착이 끝난 구역의 다이에 하늘색 테두리(양품), 아주 일부만 붉은 점(불량) — 웨이퍼 맵 느낌
//
// 가볍게 (CLAUDE.md 성능 규칙):
//   · 움직이지 않는 것(실리콘 면·다이 격자)은 크기가 바뀔 때만 숨은 캔버스에 한 번 그려 두고, 매 프레임엔 붙여 넣기만
//   · 양품·불량 표시는 새로 끝난 다이만 숨은 캔버스에 더 그림 (매 프레임 전체를 다시 그리지 않음)
//   · 1초에 30장까지만 그림(느린 연출이라 충분) · 화면 밖이거나 탭이 숨으면 멈춤 · 배율 상한 2
//   · 레이아웃 읽기는 ResizeObserver가 알려 준 크기만 씀(매 프레임 읽지 않음)
//   · 정지 화면(움직임 줄이기·?still=1·데이터 절약): 증착이 끝난 모습 한 장
// =============================================================
(function () {
  "use strict";
  const cv = document.getElementById("cv-wafer");
  if (!cv || !cv.getContext) return;
  const ctx = cv.getContext("2d");
  const STILL = !!(window.MotionPref && MotionPref.reason());

  // 색은 tokens.css에서 읽음 (양품 하늘·불량 붉음)
  const root = getComputedStyle(document.documentElement);
  const tok = (n, d) => root.getPropertyValue(n).trim() || d;
  const PASS = tok("--fab-pass", "#3A9BDC");
  const FAIL = tok("--fab-fail", "#D23F3A");

  // ---------- 시간 (초) ----------
  const DEP = 30;      // 가운데서 시작해 막이 다 덮일 때까지
  const HOLD = 5;      // 다 쌓인 모습으로 잠시 멈춤
  const FADE = 2.5;    // 막이 걷히고 처음으로
  const CYCLE = DEP + HOLD + FADE;
  const FPS_MS = 1000 / 30;

  // ---------- 박막 간섭색 표 (두께 0 → 1, 산화막처럼 두께가 늘수록 색이 바뀌는 순서를 단순화) ----------
  // 0 = 막 없음(실리콘 그대로) · 금색 → 붉은 보라 → 보라 → 파랑 → 하늘 → 초록
  const FILM = [
    [0.00, [190, 170, 130]],
    [0.10, [201, 160, 92]],    // 옅은 금색
    [0.18, [196, 138, 58]],    // 금색
    [0.26, [150, 74, 120]],    // 붉은 보라
    [0.33, [96, 72, 168]],     // 보라
    [0.41, [48, 104, 192]],    // 파랑
    [0.50, [72, 160, 214]],    // 하늘
    [0.60, [84, 170, 128]],    // 초록
    [0.70, [128, 182, 92]],    // 연두
  ];
  function filmColor(th) {
    if (th <= 0) return FILM[0][1];
    for (let i = 1; i < FILM.length; i++) {
      if (th <= FILM[i][0]) {
        const a = FILM[i - 1], b = FILM[i], k = (th - a[0]) / (b[0] - a[0]);
        return a[1].map((v, j) => Math.round(v + (b[1][j] - v) * k));
      }
    }
    return FILM[FILM.length - 1][1];
  }
  const MAX_TH = 0.66;            // 다 쌓였을 때 가운데 두께 (초록)
  const DONE_TH = 0.36;           // 이 두께를 넘은 곳 = "증착이 끝난 구역" → 양품·불량 표시
  // p(0~1)일 때: 막이 번진 반지름(웨이퍼 반지름 배수)과 가운데 두께. 두께는 가운데에서 번진 끝까지 직선으로 줄어듦
  const frontOf = (p) => 0.04 + 2.4 * p;
  const thickOf = (p) => MAX_TH * Math.pow(p, 0.75);

  // ---------- 크기와 숨은 캔버스 ----------
  let W = 0, R = 0, C = 0;                 // 캔버스 픽셀 폭, 웨이퍼 반지름, 가운데
  let base = null, grid = null, marks = null, mctx = null;
  let dies = [], markIdx = 0, cycleNo = -1;
  const off = (w) => { const c = document.createElement("canvas"); c.width = c.height = w; return c; };

  // 같은 결과가 나오는 난수 (불량 위치가 매번 같게)
  function rand(seed) { return function () { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function build() {
    R = W * 0.47; C = W / 2;
    base = off(W); grid = off(W); marks = off(W); mctx = marks.getContext("2d");

    // 1) 실리콘 거울면: 클린룸 천장 빛이 비친 은회색 + 가장자리 비스듬히 깎인 띠(베벨)
    const b = base.getContext("2d");
    const lg = b.createLinearGradient(C - R, C - R, C + R, C + R);
    lg.addColorStop(0, "#F1F3F5");
    lg.addColorStop(0.38, "#B9C1C8");
    lg.addColorStop(0.62, "#7F8A94");
    lg.addColorStop(1, "#C7CED4");
    b.fillStyle = lg;
    b.beginPath(); b.arc(C, C, R, 0, Math.PI * 2); b.fill();
    // 천장 조명이 비친 듯한 옅은 띠 두 줄 (거울 느낌)
    b.save(); b.beginPath(); b.arc(C, C, R, 0, Math.PI * 2); b.clip();
    b.globalAlpha = 0.18; b.fillStyle = "#FFFFFF";
    b.translate(C, C); b.rotate(-0.6);
    b.fillRect(-R, -R * 0.42, R * 2, R * 0.07);
    b.fillRect(-R, -R * 0.22, R * 2, R * 0.035);
    b.restore();
    // 베벨(가장자리 띠)과 테두리
    b.lineWidth = R * 0.018; b.strokeStyle = "rgba(255,255,255,0.55)";
    b.beginPath(); b.arc(C, C, R * 0.991, 0, Math.PI * 2); b.stroke();
    b.lineWidth = Math.max(1, R * 0.004); b.strokeStyle = "rgba(43,52,61,0.55)";
    b.beginPath(); b.arc(C, C, R, 0, Math.PI * 2); b.stroke();

    // 2) 다이 격자: 가장자리 엣지 익스클루전 띠 안쪽에 온전히 들어가는 다이만 (스크라이브 라인 = 다이 사이 틈)
    const g = grid.getContext("2d");
    const dw = (R * 2) / 21, dh = dw * 0.82, gap = dw * 0.09;
    const inner = R * 0.94;                                   // 이 안쪽에만 칩 (바깥 띠 = 엣지 익스클루전)
    const rnd = rand(7);
    dies = [];
    const cols = Math.ceil(R / dw) + 1, rows = Math.ceil(R / dh) + 1;
    for (let j = -rows; j < rows; j++) {
      for (let i = -cols; i < cols; i++) {
        const x = C + i * dw, y = C + j * dh;
        const x0 = x + gap / 2, y0 = y + gap / 2, w = dw - gap, h = dh - gap;
        // 네 모서리가 모두 안쪽 원 안에 있어야 온전한 다이
        const far = Math.max(Math.hypot(x0 - C, y0 - C), Math.hypot(x0 + w - C, y0 - C), Math.hypot(x0 - C, y0 + h - C), Math.hypot(x0 + w - C, y0 + h - C));
        if (far > inner) continue;
        const cx = x0 + w / 2, cy = y0 + h / 2, r = Math.hypot(cx - C, cy - C) / R;
        const failP = 0.012 + 0.07 * Math.pow(r, 5);          // 불량은 아주 드물게, 가장자리 쪽에서 조금 더
        dies.push({ x: x0, y: y0, w: w, h: h, r: r, fail: rnd() < failP });
      }
    }
    dies.sort((a, d) => a.r - d.r);
    g.lineWidth = Math.max(1, R * 0.0035);
    g.strokeStyle = "rgba(34,44,54,0.34)";                    // 다이 테두리 = 스크라이브 라인 가장자리
    g.fillStyle = "rgba(255,255,255,0.06)";
    dies.forEach((d) => { g.fillRect(d.x, d.y, d.w, d.h); g.strokeRect(d.x, d.y, d.w, d.h); });
    // 엣지 익스클루전 경계선 (아주 옅게)
    g.setLineDash([R * 0.012, R * 0.018]);
    g.strokeStyle = "rgba(34,44,54,0.18)";
    g.beginPath(); g.arc(C, C, inner + R * 0.012, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);
    markIdx = 0; cycleNo = -1;
  }

  // 양품·불량 표시: 반지름 doneR(0~1) 안쪽까지 끝난 다이를 숨은 캔버스에 더 그림
  function addMarks(doneR) {
    const lw = Math.max(1, R * 0.006);
    while (markIdx < dies.length && dies[markIdx].r <= doneR) {
      const d = dies[markIdx++];
      if (d.fail) {
        mctx.fillStyle = FAIL;
        mctx.beginPath(); mctx.arc(d.x + d.w / 2, d.y + d.h / 2, d.h * 0.2, 0, Math.PI * 2); mctx.fill();
        mctx.lineWidth = lw * 0.6; mctx.strokeStyle = "rgba(255,255,255,0.8)"; mctx.stroke();
      } else {
        mctx.lineWidth = lw; mctx.strokeStyle = PASS;
        const k = lw;
        mctx.strokeRect(d.x + k, d.y + k, d.w - k * 2, d.h - k * 2);
      }
    }
  }

  // ---------- 한 장 그리기 ----------
  function draw(time) {
    const tc = time % CYCLE;
    const cyc = Math.floor(time / CYCLE);
    if (cyc !== cycleNo) { cycleNo = cyc; mctx.clearRect(0, 0, W, W); markIdx = 0; }
    const p = Math.min(1, tc / DEP);
    const fade = tc > DEP + HOLD ? 1 - (tc - DEP - HOLD) / FADE : 1;   // 끝에서 막이 걷힘

    ctx.clearRect(0, 0, W, W);
    ctx.drawImage(base, 0, 0);

    // 박막 간섭색: 가운데가 가장 두껍고 번진 끝(front)에서 0
    const front = frontOf(p) * R, th0 = thickOf(p);
    if (front > 1 && th0 > 0) {
      const rg = ctx.createRadialGradient(C, C, 0, C, C, front);
      const N = 14;
      for (let k = 0; k <= N; k++) {
        const th = th0 * (1 - k / N);
        const c = filmColor(th);
        const a = Math.min(1, th / 0.06) * 0.82;                       // 아주 얇은 끝은 투명하게 번짐
        rg.addColorStop(k / N, `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`);
      }
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.beginPath(); ctx.arc(C, C, R * 0.985, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = rg;
      ctx.fillRect(C - R, C - R, R * 2, R * 2);
      ctx.restore();
    }
    ctx.drawImage(grid, 0, 0);

    // 증착이 끝난 구역 = 두께가 DONE_TH를 넘은 곳
    if (th0 > DONE_TH) addMarks((front / R) * (1 - DONE_TH / th0));
    if (markIdx) { ctx.globalAlpha = fade; ctx.drawImage(marks, 0, 0); ctx.globalAlpha = 1; }

    // 조명 반사(스펙큘러): 비스듬한 빛 띠가 천천히 오감 + 작은 빛 덩이
    const s = Math.sin((time / 22) * Math.PI * 2);
    ctx.save();
    ctx.beginPath(); ctx.arc(C, C, R, 0, Math.PI * 2); ctx.clip();
    const off0 = s * R * 0.55;
    const ang = -0.7, dx = Math.cos(ang) * R, dy = Math.sin(ang) * R;
    const sx = C + Math.cos(ang + Math.PI / 2) * off0, sy = C + Math.sin(ang + Math.PI / 2) * off0;
    const sg = ctx.createLinearGradient(sx - dy * 0.5, sy + dx * 0.5, sx + dy * 0.5, sy - dx * 0.5);
    sg.addColorStop(0, "rgba(255,255,255,0)");
    sg.addColorStop(0.44, "rgba(255,255,255,0.06)");
    sg.addColorStop(0.5, "rgba(255,255,255,0.42)");
    sg.addColorStop(0.56, "rgba(255,255,255,0.06)");
    sg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(C - R, C - R, R * 2, R * 2);
    const hx = C - R * 0.35 - s * R * 0.12, hy = C - R * 0.4 + s * R * 0.06;
    const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, R * 0.45);
    hg.addColorStop(0, "rgba(255,255,255,0.32)");
    hg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hg;
    ctx.fillRect(C - R, C - R, R * 2, R * 2);
    ctx.restore();

    // 노치: 아래쪽(6시 방향) 작은 홈 — 웨이퍼 결정 방향 표시
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath(); ctx.arc(C, C + R, R * 0.022, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ---------- 크기 맞추기 (ResizeObserver가 알려 준 크기만 씀) ----------
  function resize(cssW) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);             // 배율 상한 2
    const w = Math.max(64, Math.min(1600, Math.round(cssW * dpr)));     // 아주 큰 화면도 1600px까지
    if (w === W) return;
    W = w; cv.width = cv.height = W;
    build();
    if (STILL) { drawStill(); return; }
    draw(clock());
  }
  // 정지 화면: 증착이 끝난 모습 (막이 다 덮이고 양품·불량 표시 모두)
  function drawStill() { draw(DEP + HOLD * 0.5); }

  // ---------- 움직임 ----------
  const t0 = performance.now() - DEP * 0.42 * 1000;   // 처음 열면 이미 가운데가 물든 모습에서 시작
  const clock = () => (performance.now() - t0) / 1000;
  let raf = 0, last = 0, visible = true;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < FPS_MS) return;                  // 30장/초 제한
    last = now;
    if (W) draw(clock());
  }
  function run() {
    const on = visible && !document.hidden;
    if (on && !raf) raf = requestAnimationFrame(loop);
    if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  if (window.ResizeObserver) {
    new ResizeObserver((en) => resize(en[en.length - 1].contentRect.width)).observe(cv);
  } else {
    resize(cv.clientWidth || 600);
  }
  if (STILL) return;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((en) => { visible = en[en.length - 1].isIntersecting; run(); }).observe(cv);
  }
  document.addEventListener("visibilitychange", run);
  run();
})();
