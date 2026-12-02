// =============================================================
// 반도체 8대 공정 페이지 (process/index.html) — 2026-12-02 (같은 날 디자인 보강: SVG → 캔버스 한 장)
//
// 하는 일
//   ① 스크롤 단계 체험: 웨이퍼 단면 하나가 단계마다 바뀜. 앞 단계 결과는 다 된 모습으로 남고, 지금 단계만 반복 재생
//      단계 전환·반복 시계·화면 밖 정지는 공용 엔진 js/sim/sx-engine.js(SxEngine.story)가 맡음
//      그림 = 캔버스 한 장: 비스듬한 3D 단면(앞면·윗면·옆면) · 기판 결정 질감 · 증착 막 간섭색 · 막 경계 하이라이트
//      + 오른쪽 위 확대 원(이번 단계에서 바뀐 곳을 크게) — 확대 원도 같은 캔버스에 그림(요소 수 최소)
//   ② 5단계(증착·이온주입) 카드가 켜지면 스포트라이트(.pr-band.is-spot → 덮개 투명도만 바뀜, filter 안 씀)
//   ③ 스텝퍼(1~8) 누르면 그 단계 카드로 스크롤 + 진행 막대(지금 단계까지 채움, transform만)
//   ④ "증착이 만드는 층": 칩 단면의 증착 층을 하나씩 켬 (화면에 보일 때만), 층 이름 누르면 그 층만
//   움직임 줄이기·?still=1 → 단계마다 다 된 모습의 정지 그림 + 칩 층 모두 켬
//
// 성능: 1초에 30장까지만 그림 · 화면 밖이면 엔진이 멈춤 · 배율 상한 2 · 크기는 ResizeObserver가 알려 준 값만 씀(레이아웃 읽기 없음)
// 의존: vendor/gsap(gsap·ScrollTrigger), js/sim/sx-engine.js, js/motion-pref.js
// =============================================================
(function () {
  "use strict";
  const E = window.SxEngine;
  if (!E) return;
  const { $, $$ } = E;
  const root = $(".pr-sx[data-sx]");
  const band = $(".pr-band");
  if (!root) return;

  // 머리줄 높이 → --header-h (스텝퍼·그림 고정 위치 계산용)
  const header = document.getElementById("site-header");
  const setHeaderH = () => { if (header) document.documentElement.style.setProperty("--header-h", header.offsetHeight + "px"); };
  setHeaderH();
  window.addEventListener("resize", setHeaderH);

  // ---------------- 단계 이름·그림 아래 설명 ----------------
  const NAMES = ["웨이퍼 제조", "산화", "포토", "식각", "증착 · 이온주입", "금속 배선", "EDS (전기 검사)", "패키징"];
  const DESC = [
    "실리콘 원판이 들어오고, 표면을 거울처럼 연마합니다.",
    "높은 온도에서 산소를 만나 표면에 산화막(모래색)이 아래에서부터 자랍니다.",
    "감광액(호박색)을 바르고 마스크 틈으로 빛을 쬐면, 빛 받은 곳이 녹아 나갑니다.",
    "감광액이 없는 곳의 산화막을 깎고, 남은 감광액을 벗겨 냅니다.",
    ["① 증착: 원료 알갱이가 내려와 얇은 막과 게이트(하늘색)로 쌓입니다.", "② 이온주입: 게이트 양옆에 이온이 점처럼 박혀 전기 성질을 바꿉니다."],
    "절연막(하늘색)을 덮고 구멍에 금속을 채운 뒤, 연마해 평평하게 하고 배선을 올립니다.",
    "탐침을 대고 전기 신호를 넣어 칩마다 양품(하늘색)과 불량(붉은색)을 가립니다.",
    "칩 경계를 잘라 하나씩 떼어 내고, 단자와 금속 선으로 이은 뒤 수지로 감쌉니다."
  ];
  const TOTAL = [4.6, 4.8, 6.4, 5.8, 7.6, 7.6, 5.6, 5.6];   // 단계별 한 바퀴(초) — 끝에 잠깐 멈춤 포함

  // ---------------- 색 (tokens.css에서 읽음) ----------------
  const cs = getComputedStyle(document.documentElement);
  const tok = (n, d) => cs.getPropertyValue(n).trim() || d;
  const C = {
    si: tok("--px-si", "#C3CAD1"), siHi: tok("--px-si-hi", "#E9EDF0"), siLo: tok("--px-si-lo", "#9AA4AE"),
    lattice: tok("--px-lattice", "rgba(43,52,61,.1)"), hi: tok("--px-edge-hi", "rgba(255,255,255,.75)"), lo: tok("--px-edge-lo", "rgba(29,38,48,.28)"),
    ox: tok("--px-oxide", "#E8DCB8"), res: tok("--px-resist", "#D3954A"), exp: tok("--px-exposed", "#F4E2B4"),
    light: tok("--px-light", "rgba(243,210,122,.55)"), mask: tok("--px-mask", "#4B5662"), dop: tok("--px-doped", "#6F7C8A"),
    dep: tok("--px-dep", "#3A9BDC"), depMid: tok("--px-dep-mid", "#86C2EA"), depSoft: tok("--px-dep-soft", "#CFE6F6"),
    metal: tok("--px-metal", "#B9774A"), plug: tok("--px-plug", "#7D848C"), mold: tok("--px-mold", "#39424B"), wire: tok("--px-wire", "#C9A05C"),
    steel: tok("--fab-steel", "#8B959E"), steelInk: tok("--fab-steel-ink", "#4B5662"), ink: tok("--fab-ink", "#1D2630"), white: tok("--fab-white", "#FBFCFC"),
    pass: tok("--fab-pass", "#3A9BDC"), passInk: tok("--fab-pass-ink", "#17669C"), fail: tok("--px-fail", "#D23F3A"), failInk: tok("--fab-fail-ink", "#B4322D"),
    film: ["--px-film-gold", "--px-film-violet", "--px-film-blue", "--px-film-sky", "--px-film-green"].map((n) => tok(n, "#48A0D6")),
    font: tok("--font-sans", "sans-serif")
  };
  // #RRGGBB → 섞기·투명도 (그림 안에서만 씀)
  const rgb = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h); if (!m) return [128, 128, 128]; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const A = (h, a) => { const c = rgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  const mix = (h, k) => { const c = rgb(h), t = k > 0 ? 255 : 0, q = Math.abs(k); return `rgb(${c.map((v) => Math.round(v + (t - v) * q)).join(",")})`; };

  // ---------------- 그림 좌표 (논리 단위 640×370, 화면 크기에 맞춰 통째로 늘림 — CSS 칸 비율 64:37과 같음) ----------------
  const VW = 640, VH = 370;
  const DX = 30, DY = -20;              // 안쪽(깊이) 방향: 오른쪽 위로 → 비스듬한 3D 단면
  const X0 = 26, X1 = 592;              // 단면 앞면 왼쪽·오른쪽 끝
  const CUT_L = 216, CUT_R = 404;       // 칩 경계(스크라이브 라인): 왼쪽 칩 · 가운데 칩 · 오른쪽 칩
  const Y_SI = 252, H_SI = 92;          // 실리콘 기판 윗면·두께
  const OX_T = 20, RES_T = 20;          // 산화막·감광액 두께
  const WIN_L = 252, WIN_R = 368;       // 산화막에 낼 창(식각되는 곳)
  const GOX = [286, 334, 7], GATE = [292, 328, 50];   // 게이트 쪽 얇은 막 · 게이트 (x0, x1, 두께)
  const DOP = [[256, 288], [332, 364]];               // 이온주입되는 곳
  const ILD_TOP = 128, ILD_BOT = Y_SI - OX_T;         // 층간 절연막
  const PLUG = [[262, 275], [345, 358]], PLUG_D = 8;  // 플러그: 절연막 속 둥근 기둥이라 윗면 깊이는 짧게
  const MET = [[232, 300], [320, 388]], MET_T = 20;
  const MASK_Y = 104;                                  // 포토 마스크 높이
  const BOT = Y_SI + H_SI;                             // 단면 맨 아래
  const MAG = { x: 582, y: 46, r: 40, zoom: 2.4 };    // 확대 원 (오른쪽 위 빈 곳)

  // ---------------- 시간 도우미 ----------------
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const ease = (v) => 1 - Math.pow(1 - v, 3);
  const ph = (t, a, d) => ease(clamp01((t - a) / d));                       // a초에 시작해 d초 동안 0 → 1
  const lp = (t, a, d, per) => (t < a ? -1 : ((t - a) % per) / d);           // 반복 진행(0~1 구간만 보임)
  // 확대 원이 볼 곳: [시간, x, y] 목록 사이를 부드럽게 옮겨 감
  const FOCUS = [
    [[0, 300, 252]],
    [[0, 150, 242]],
    [[0, 310, 222], [3.6, 310, 228]],
    [[0, 310, 240], [3.3, 400, 222]],
    [[0, 310, 210], [3.8, 272, 262]],
    [[0, 268, 190], [3.4, 300, 126]],
    null,                                // EDS: 탐침 끝을 따라감
    [[0, CUT_L, 220], [2.1, 248, 112]]
  ];

  // ---------------- 캔버스 하나 준비 ----------------
  // 결정 격자 질감: 작은 무늬 한 장을 만들어 반복 (한 번만)
  let latticeTile = null;
  function lattice() {
    if (latticeTile) return latticeTile;
    const c = document.createElement("canvas"); c.width = c.height = 12;
    const g = c.getContext("2d");
    g.strokeStyle = C.lattice; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, 12); g.lineTo(12, 0); g.moveTo(-6, 6); g.lineTo(6, -6); g.moveTo(6, 18); g.lineTo(18, 6); g.stroke();
    g.fillStyle = C.lattice; g.fillRect(5, 5, 2, 2);
    latticeTile = c; return c;
  }

  function make(holder) {
    const cv = document.createElement("canvas");
    cv.setAttribute("role", "img");
    cv.setAttribute("aria-label", "웨이퍼 단면 개념도. 단계가 지날수록 산화막, 감광액 무늬, 증착 막, 배선이 차례로 쌓이고, 검사 뒤 칩을 잘라 감싼다.");
    holder.appendChild(cv);
    const F = { cv, ctx: cv.getContext("2d"), k: 1, ox: 0, oy: 0, cw: 0, ch: 0, b: -1, t: -1, pat: null, mag: document.createElement("canvas") };
    const fit = (w, h) => {
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);                // 배율 상한 2
      F.cw = Math.round(w * dpr); F.ch = Math.round(h * dpr);
      cv.width = F.cw; cv.height = F.ch;
      F.k = Math.min(w / VW, h / VH) * dpr;
      F.ox = (F.cw - VW * F.k) / 2; F.oy = (F.ch - VH * F.k) / 2;
      F.pat = F.ctx.createPattern(lattice(), "repeat");
      const mb = Math.ceil(MAG.r * 2 * F.k); F.mag.width = F.mag.height = mb;
      if (F.b >= 0) { const b = F.b, t = F.t; F.b = -1; draw(F, b, t); }
    };
    if (window.ResizeObserver) new ResizeObserver((en) => { const r = en[en.length - 1].contentRect; fit(r.width, r.height); }).observe(holder);
    else fit(holder.clientWidth || 640, holder.clientHeight || 400);
    return F;
  }

  // ---------------- 그리기 부품 ----------------
  // 상자 하나 = 윗면(뒤로 누운 평행사변형) + 오른쪽 옆면 + 앞면(자른 면). m = { front, top, side, film }
  function box(ctx, x, y, w, h, m, noTop) {
    if (w <= 0.2 || h <= 0.05) return;
    if (!noTop) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w + DX, y + DY); ctx.lineTo(x + DX, y + DY); ctx.closePath();
      ctx.fillStyle = m.top; ctx.fill();
      if (m.film) { ctx.fillStyle = filmGrad(ctx, x, w); ctx.fill(); }      // 증착 막: 윗면에 간섭색
      ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w + DX, y + DY); ctx.lineTo(x + w + DX, y + h + DY); ctx.lineTo(x + w, y + h); ctx.closePath();
      ctx.fillStyle = m.side; ctx.fill();
      ctx.strokeStyle = C.hi; ctx.lineWidth = 0.8;                            // 윗면 뒤쪽 가장자리 빛
      ctx.beginPath(); ctx.moveTo(x + DX, y + DY); ctx.lineTo(x + w + DX, y + DY); ctx.stroke();
    }
    ctx.fillStyle = typeof m.front === "function" ? m.front(ctx, y, h) : m.front;
    ctx.fillRect(x, y, w, h);
    if (m.film && h > 3) { ctx.fillStyle = filmGrad(ctx, x, w, 0.55); ctx.fillRect(x, y, w, Math.min(3, h)); }   // 앞면 위 가장자리에도 살짝
    ctx.fillStyle = C.hi; ctx.fillRect(x, y, w, Math.min(1.1, h));          // 막 경계 하이라이트
    ctx.fillStyle = C.lo; ctx.fillRect(x, y + h - Math.min(0.8, h), w, Math.min(0.8, h));
  }
  // 박막 간섭색 띠 (표지 웨이퍼와 같은 순서) — 가로로 금 → 보라 → 파랑 → 하늘 → 초록이 은은하게
  function filmGrad(ctx, x, w, a) {
    const g = ctx.createLinearGradient(x, 0, x + w + DX, 0), al = a || 0.38;
    C.film.forEach((c, i) => g.addColorStop(i / (C.film.length - 1), A(c, al)));
    return g;
  }
  const vgrad = (top, bot) => (ctx, y, h) => { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, top); g.addColorStop(1, bot); return g; };
  // 재료별 칠 (한 번 만들어 둠)
  const M = {
    si: { front: vgrad(mix(C.si, 0.12), C.siLo), top: C.siHi, side: mix(C.siLo, -0.08) },
    ox: { front: vgrad(mix(C.ox, 0.3), C.ox), top: mix(C.ox, 0.45), side: mix(C.ox, -0.12) },
    res: { front: vgrad(mix(C.res, 0.18), mix(C.res, -0.06)), top: mix(C.res, 0.35), side: mix(C.res, -0.2) },
    exp: { front: vgrad(mix(C.exp, 0.2), C.exp), top: mix(C.exp, 0.4), side: mix(C.exp, -0.12) },
    gox: { front: C.dep, top: mix(C.dep, 0.35), side: mix(C.dep, -0.2), film: true },
    gate: { front: vgrad(mix(C.depMid, 0.25), C.depMid), top: mix(C.depMid, 0.45), side: mix(C.depMid, -0.15), film: true },
    ild: { front: vgrad(mix(C.depSoft, 0.35), C.depSoft), top: mix(C.depSoft, 0.5), side: mix(C.depSoft, -0.1), film: true },
    plug: { front: vgrad(mix(C.plug, 0.25), mix(C.plug, -0.1)), top: mix(C.plug, 0.4), side: mix(C.plug, -0.25) },
    met: { front: vgrad(mix(C.metal, 0.22), mix(C.metal, -0.12)), top: mix(C.metal, 0.4), side: mix(C.metal, -0.28) },
    tool: { front: vgrad(mix(C.steel, 0.1), C.steelInk), top: mix(C.steel, 0.35), side: mix(C.steelInk, -0.15) },
    lead: { front: vgrad(mix(C.wire, 0.25), mix(C.wire, -0.15)), top: mix(C.wire, 0.45), side: mix(C.wire, -0.25) }
  };

  function dot(ctx, x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
  function pill(ctx, x, y, txt, bg, fg) {
    ctx.font = `700 13px ${C.font}`;
    const w = ctx.measureText(txt).width + 18, h = 22;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fillStyle = bg; ctx.fill();
    ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, x, y + 0.5);
  }
  // 윗면 평행사변형만 (칩 표시·스크라이브 홈)
  function topFace(ctx, x0, x1, y) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.lineTo(x1 + DX, y + DY); ctx.lineTo(x0 + DX, y + DY); ctx.closePath(); }

  // ---------------- 단계 b, 시간 t → 각 부분의 진행 정도 ----------------
  function state(b, t) {
    const P = {};
    P.sub = b > 0 ? 1 : ph(t, 0, 1.2);
    P.polish = b === 0 ? ph(t, 1.3, 2.2) : -1;
    P.ox = b > 1 ? 1 : b === 1 ? ph(t, 0.6, 2.6) : 0;
    P.oxM = b === 3 ? 1 - ph(t, 0.6, 2.4) : b > 3 ? 0 : P.ox;
    // 포토: 감광액 한 방울 → 가운데서 양옆으로 퍼짐 → 마스크 → 빛 → 빛 받은 곳 녹음
    P.drop = b === 2 ? ph(t, 0, 0.5) : 0;
    P.coat = b === 2 ? ph(t, 0.45, 1.0) : b === 3 ? 1 : 0;
    P.mask = b === 2 ? ph(t, 1.3, 0.6) * (1 - ph(t, 4.3, 0.5)) : 0;
    P.light = b === 2 && t > 2.0 && t < 3.6 ? 0.6 + 0.4 * Math.sin((t - 2.0) * 7) : 0;
    P.exp = b === 2 ? ph(t, 2.1, 1.2) : 0;
    P.resM = b === 2 ? 1 - ph(t, 3.9, 0.8) : 0;
    P.strip = b === 3 ? ph(t, 3.4, 0.9) : 0;
    // 증착 · 이온주입
    P.gox = b > 4 ? 1 : b === 4 ? ph(t, 0.6, 1.2) : 0;
    P.gate = b > 4 ? 1 : b === 4 ? ph(t, 1.8, 1.6) : 0;
    P.dop = b > 4 ? 1 : b === 4 ? ph(t, 4.6, 1.4) : 0;
    // 금속 배선
    P.ild = b > 5 ? 1 : b === 5 ? ph(t, 0.3, 1.4) : 0;
    P.hole = b > 5 ? 1 : b === 5 ? ph(t, 1.7, 0.3) : 0;
    P.plug = b > 5 ? 1 : b === 5 ? ph(t, 2.0, 1.4) : 0;
    P.cmp = b === 5 ? ph(t, 3.5, 1.5) : -1;
    P.met = b > 5 ? 1 : b === 5 ? ph(t, 5.1, 1.2) : 0;
    // EDS: 탐침이 가운데 칩(양품) → 오른쪽 칩(불량)
    P.scribe = b > 6 ? 1 : b === 6 ? ph(t, 0, 0.5) : 0;
    P.pass = b === 6 ? ph(t, 1.4, 0.4) : b > 6 ? 1 : 0;
    P.fail = b === 6 ? ph(t, 3.7, 0.4) : 0;
    if (b === 6) {
      const d1 = ph(t, 0.3, 0.9), u1 = ph(t, 2.3, 0.4), mv = ph(t, 2.7, 0.5), d2 = ph(t, 3.2, 0.4), u2 = ph(t, 4.5, 0.5);
      const x = 354 + (474 - 354) * mv;
      const y0 = ILD_TOP - MET_T, y1 = ILD_TOP;           // 가운데 칩 = 배선 위 · 오른쪽 칩 = 절연막 위
      let y = y0 - (1 - d1) * 90 - u1 * 46;
      if (mv > 0) y = y0 - 46 + (y1 - y0 + 46) * d2 - u2 * 70;
      P.probe = { x, y, a: 1 - u2 * 0.85 };
    }
    // 패키징: 칩 경계를 자름 → 양옆 칩이 떨어져 나감 → 단자 → 선 → 수지로 감쌈
    P.blade = b === 7 ? ph(t, 0.2, 0.8) : 0;
    P.bladeUp = b === 7 ? ph(t, 1.05, 0.4) : 0;
    P.side = b === 7 ? ph(t, 1.0, 0.8) : 0;
    P.lead = b === 7 ? ph(t, 1.8, 0.5) : 0;
    P.wire = b === 7 ? ph(t, 2.3, 1.0) : 0;
    P.mold = b === 7 ? ph(t, 3.3, 1.2) : 0;
    return P;
  }

  // ---------------- 단면(층) 그리기 ----------------
  function slice(ctx, P, b, t) {
    // 1 실리콘 기판: 그라데이션 + 결정 격자 질감
    const ga = ctx.globalAlpha;                 // 패키징 때 양옆 칩은 바깥에서 흐리게 줌 → 곱해서 씀
    ctx.save();
    ctx.globalAlpha = ga * P.sub;
    ctx.translate(0, (1 - P.sub) * 30);
    box(ctx, X0, Y_SI, X1 - X0, H_SI, M.si);
    ctx.fillStyle = ctx.__pat; ctx.fillRect(X0, Y_SI + 2, X1 - X0, H_SI - 2);
    ctx.restore();
    if (P.sub < 1) return;

    // 이온주입된 곳: 기판 앞면을 짙게 + 박힌 이온 점
    if (P.dop > 0) {
      DOP.forEach(([a, z]) => {
        ctx.fillStyle = A(C.dop, (0.5 * P.dop).toFixed(3)); ctx.fillRect(a, Y_SI, z - a, 20);
        topFace(ctx, a, z, Y_SI); ctx.fillStyle = A(C.dop, (0.35 * P.dop).toFixed(3)); ctx.fill();
      });
    }
    implantDots(ctx, b, t);

    // 2 산화막: 왼쪽 · 가운데(창이 될 곳) · 오른쪽. 아래(실리콘 표면)에서 위로 자람
    const oh = OX_T * P.ox, mh = OX_T * P.oxM;
    box(ctx, X0, Y_SI - oh, WIN_L - X0, oh, M.ox);
    box(ctx, WIN_L, Y_SI - mh, WIN_R - WIN_L, mh, M.ox);
    box(ctx, WIN_R, Y_SI - oh, X1 - WIN_R, oh, M.ox);

    // 3 감광액: 퍼진 범위(coat)만큼, 벗겨질 때는 위로 들리며 사라짐
    if (P.coat > 0) {
      const L = 310 - (310 - X0) * P.coat, R = 310 + (X1 - 310) * P.coat;
      ctx.save();
      ctx.globalAlpha = ga * (1 - P.strip);
      ctx.translate(0, -P.strip * 26);
      const seg = (a, z, h, m) => { const x0 = Math.max(a, L), x1 = Math.min(z, R); if (x1 > x0) box(ctx, x0, Y_SI - OX_T - h, x1 - x0, h, m); };
      seg(X0, WIN_L, RES_T, M.res);
      if (b === 2) {
        seg(WIN_L, WIN_R, RES_T * P.resM, M.res);
        if (P.exp > 0 && P.resM > 0) {             // 빛 받은 곳: 색이 옅어짐
          ctx.globalAlpha = ga * P.exp;
          seg(WIN_L, WIN_R, RES_T * P.resM, M.exp);
          ctx.globalAlpha = ga;
        }
      }
      seg(WIN_R, X1, RES_T, M.res);
      ctx.restore();
    }

    // 4 게이트 쪽 얇은 막 · 게이트 (아래에서 쌓여 오름)
    const gh = GOX[2] * P.gox, th = GATE[2] * P.gate;
    box(ctx, GOX[0], Y_SI - gh, GOX[1] - GOX[0], gh, M.gox);
    box(ctx, GATE[0], Y_SI - GOX[2] - th, GATE[1] - GATE[0], th, M.gate);

    // 5 층간 절연막(아래에서 덮어 오름) → 게이트는 자른 면에 그대로 보임 → 플러그 → 배선
    if (P.ild > 0) {
      const top = ILD_BOT - (ILD_BOT - ILD_TOP) * P.ild;
      box(ctx, X0, top, X1 - X0, ILD_BOT - top, M.ild);
      ctx.fillStyle = M.ild.front(ctx, ILD_BOT, OX_T); ctx.fillRect(WIN_L, ILD_BOT, WIN_R - WIN_L, OX_T);   // 창 안도 채움
      const gTop = Y_SI - GOX[2] - GATE[2];
      box(ctx, GATE[0], gTop, GATE[1] - GATE[0], GATE[2], M.gate, top < gTop);                            // 묻히면 앞면만
      box(ctx, GOX[0], Y_SI - GOX[2], GOX[1] - GOX[0], GOX[2], M.gox, true);
    }
    if (P.hole > 0) {
      // 플러그: 절연막 속에 묻힌 둥근 기둥 → 자른 면(앞면)과 윗면의 작은 구멍만 보임 (옆면 없음)
      const hole = (a, z) => { ctx.beginPath(); ctx.ellipse((a + z) / 2 + PLUG_D * 0.5, ILD_TOP - PLUG_D * 0.33, (z - a) / 2, PLUG_D * 0.33, 0, 0, Math.PI * 2); };
      PLUG.forEach(([a, z]) => {
        ctx.fillStyle = A(C.steelInk, (0.6 * P.hole).toFixed(3)); ctx.fillRect(a, ILD_TOP, z - a, Y_SI - ILD_TOP);
        hole(a, z); ctx.fill();
        // 금속이 아래에서 차오름 (위 끝은 살짝 둥근 물결)
        const fh = (Y_SI - ILD_TOP) * P.plug;
        if (fh > 0.5) {
          ctx.fillStyle = M.plug.front(ctx, Y_SI - fh, fh); ctx.fillRect(a, Y_SI - fh, z - a, fh);
          ctx.fillStyle = C.hi; ctx.fillRect(a, Y_SI - fh, 1, fh);                                         // 기둥 왼쪽 반사
          if (P.plug < 1) { ctx.beginPath(); ctx.ellipse((a + z) / 2, Y_SI - fh, (z - a) / 2, 2.4, 0, Math.PI, 0); ctx.fillStyle = mix(C.plug, 0.35); ctx.fill(); }
          else { hole(a, z); ctx.fillStyle = M.plug.top; ctx.fill(); }
        }
      });
    }
    MET.forEach(([a, z]) => { const h = MET_T * P.met; box(ctx, a, ILD_TOP - h, z - a, h, M.met); });

    // 6 칩 경계(스크라이브 라인): 앞면 점선 + 윗면 홈
    if (P.scribe > 0) {
      ctx.save();
      ctx.globalAlpha = P.scribe;
      ctx.strokeStyle = C.steelInk; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
      [CUT_L, CUT_R].forEach((x) => {
        ctx.beginPath(); ctx.moveTo(x, ILD_TOP); ctx.lineTo(x, BOT); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, ILD_TOP); ctx.lineTo(x + DX, ILD_TOP + DY); ctx.stroke();
      });
      ctx.restore();
    }
    // EDS 결과: 칩 윗면과 앞면을 물들임 (양품 하늘 · 불량 붉음)
    if (P.pass > 0) { topFace(ctx, CUT_L + 2, CUT_R - 2, ILD_TOP); ctx.fillStyle = A(C.pass, (0.45 * P.pass).toFixed(3)); ctx.fill(); ctx.fillStyle = A(C.pass, (0.10 * P.pass).toFixed(3)); ctx.fillRect(CUT_L + 1, ILD_TOP, CUT_R - CUT_L - 2, BOT - ILD_TOP); }
    if (P.fail > 0) { topFace(ctx, CUT_R + 2, X1, ILD_TOP); ctx.fillStyle = A(C.fail, (0.42 * P.fail).toFixed(3)); ctx.fill(); ctx.fillStyle = A(C.fail, (0.10 * P.fail).toFixed(3)); ctx.fillRect(CUT_R + 1, ILD_TOP, X1 - CUT_R - 1, BOT - ILD_TOP); }
  }

  // 이온주입: 위에서 날아와 기판 속 정해진 자리에 점으로 박힘 (지난 단계면 모두 박힌 채)
  const IMP = [];
  DOP.forEach(([a, z], s) => { for (let i = 0; i < 7; i++) IMP.push({ x: a + 4 + ((i * 11 + s * 5) % (z - a - 8)), y: Y_SI + 4 + ((i * 7) % 14), ta: 4.3 + i * 0.22 + s * 0.11 }); });
  function implantDots(ctx, b, t) {
    if (b < 4) return;
    IMP.forEach((d) => {
      if (b > 4 || t >= d.ta) { dot(ctx, d.x, d.y, 2.3, C.ink); return; }
      const q = (t - (d.ta - 0.45)) / 0.45;                                 // 박히기 0.45초 전부터 내려옴
      if (q < 0) return;
      const y = 40 + (d.y - 40) * q;
      ctx.strokeStyle = A(C.steelInk, 0.35); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(d.x, y - 14); ctx.lineTo(d.x, y); ctx.stroke();
      dot(ctx, d.x, y, 2.2, C.ink);
    });
  }

  // ---------------- 위에 덮는 연출 (입자·도구) ----------------
  function overlay(ctx, P, b, t) {
    // 1 연마 패드가 표면을 쓸고 지나감 + 지나간 자리에 반짝임
    if (P.polish > 0 && P.polish < 1) {
      const px = X0 - 20 + (X1 - X0 + 10) * P.polish;
      const g = ctx.createLinearGradient(px - 120, 0, px, 0);
      g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(1, C.hi);
      topFace(ctx, Math.max(X0, px - 120), Math.max(X0, px), Y_SI); ctx.fillStyle = g; ctx.fill();
      box(ctx, px, Y_SI - 12, 64, 9, M.tool);
    }
    // 2 산소 분자(O₂ = 점 두 개)가 내려와 표면에 닿음
    if (b === 1 && t < 3.4) {
      for (let i = 0; i < 6; i++) {
        const q = lp(t, i * 0.22, 1.1, 1.1);
        if (q < 0 || q > 1) continue;
        const x = 70 + i * 92, y = 50 + (Y_SI - OX_T * P.ox - 56) * q, a = 1 - q * 0.6;
        dot(ctx, x - 2.6, y, 3.2, A(C.steelInk, a)); dot(ctx, x + 2.6, y, 3.2, A(C.steelInk, a));
      }
    }
    // 3 감광액 한 방울 · 마스크 · 빛
    if (b === 2) {
      if (P.drop > 0 && P.drop < 1) dot(ctx, 310, 30 + (Y_SI - OX_T - RES_T - 36) * P.drop, 6, C.res);
      if (P.mask > 0) {
        ctx.save(); ctx.globalAlpha = P.mask; ctx.translate(0, -(1 - P.mask) * 24);
        const mm = { front: C.mask, top: mix(C.mask, 0.3), side: mix(C.mask, -0.2) };
        box(ctx, X0, MASK_Y, WIN_L - X0, 9, mm); box(ctx, WIN_R, MASK_Y, X1 - WIN_R, 9, mm);
        ctx.restore();
      }
      if (P.light > 0 && P.mask > 0.5) {
        ctx.save(); ctx.globalAlpha = P.light * P.mask;
        ctx.beginPath(); ctx.moveTo(WIN_L + 2, MASK_Y + 9); ctx.lineTo(WIN_R - 2, MASK_Y + 9); ctx.lineTo(WIN_R, Y_SI - OX_T - RES_T); ctx.lineTo(WIN_L, Y_SI - OX_T - RES_T); ctx.closePath();
        ctx.fillStyle = C.light; ctx.fill();
        ctx.strokeStyle = C.white; ctx.lineWidth = 1;
        for (let i = 1; i < 5; i++) { const x = WIN_L + ((WIN_R - WIN_L) * i) / 5; ctx.beginPath(); ctx.moveTo(x, MASK_Y + 14); ctx.lineTo(x, Y_SI - OX_T - RES_T - 4); ctx.stroke(); }
        ctx.restore();
      }
    }
    // 4 식각: 이온이 창으로 떨어지고, 깎인 부스러기가 튀어 오름
    if (b === 3 && t < 3.1) {
      const front = Y_SI - OX_T * P.oxM;
      for (let i = 0; i < 5; i++) {
        const q = lp(t, 0.1 + i * 0.17, 0.62, 0.66);
        if (q < 0 || q > 1) continue;
        const x = WIN_L + 14 + i * 22, y = 40 + (front - 44) * q;
        ctx.strokeStyle = C.steelInk; ctx.lineWidth = 2.4; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x, y); ctx.stroke();
      }
      for (let i = 0; i < 6; i++) {
        const q = lp(t, 0.7 + i * 0.29, 0.8, 0.9);
        if (q < 0 || q > 1) continue;
        dot(ctx, WIN_L + 20 + i * 15 + q * (i % 2 ? 10 : -10), front - 4 - q * 34, 1.8, A(C.ox, 1 - q));
      }
    }
    // 5 증착: 원료 알갱이가 내려와 자라는 막 위에 붙음
    if (b === 4 && t < 3.4) {
      const land = Y_SI - GOX[2] * P.gox - GATE[2] * P.gate;
      for (let i = 0; i < 8; i++) {
        const q = lp(t, i * 0.11, 0.85, 0.88);
        if (q < 0 || q > 1) continue;
        const x = (P.gate > 0 ? GATE[0] + 3 : GOX[0] + 3) + ((i * 13) % ((P.gate > 0 ? GATE[1] - GATE[0] : GOX[1] - GOX[0]) - 6));
        dot(ctx, x, 30 + (land - 34) * q, 3.4, A(C.dep, 1 - q * 0.25));
      }
    }
    // 6 연마 패드(CMP)
    if (P.cmp > 0 && P.cmp < 1) box(ctx, X0 - 20 + (X1 - X0 - 50) * P.cmp, ILD_TOP - 12, 74, 9, M.tool);
    // 7 탐침
    if (P.probe) {
      const { x, y, a } = P.probe;
      ctx.save(); ctx.globalAlpha = a;
      box(ctx, x - 118, y - 62, 92, 6, M.tool);                            // 프로브 카드 팔
      ctx.strokeStyle = C.steelInk; ctx.lineWidth = 2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(x - 28, y - 57); ctx.lineTo(x, y); ctx.stroke();
      ctx.restore();
    }
    if (P.pass > 0) { ctx.globalAlpha = P.pass; pill(ctx, 270, 84, "양품", C.pass, C.white); ctx.globalAlpha = 1; }
    if (P.fail > 0) { ctx.globalAlpha = P.fail; pill(ctx, 522, 104, "불량", C.fail, C.white); ctx.globalAlpha = 1; }
  }

  // 패키징: 단자 · 선 · 수지
  function pack(ctx, P) {
    // 다이싱 날 (위에서 내려와 칩 경계를 자르고 올라감)
    if (P.blade > 0 && P.bladeUp < 1) {
      const y = 20 + (BOT - 20) * P.blade - P.bladeUp * 260;
      [CUT_L, CUT_R].forEach((x) => {
        ctx.beginPath(); ctx.roundRect(x - 2.5, y - 130, 5, 130, 2.5);
        ctx.fillStyle = C.steelInk; ctx.fill();
      });
    }
    if (P.lead > 0) {
      ctx.save(); ctx.globalAlpha = P.lead;
      box(ctx, 80, BOT - 8, 92, 9, M.lead); box(ctx, 448, BOT - 8, 92, 9, M.lead);   // 단자: 수지 밖으로 튀어나옴
      ctx.restore();
    }
    if (P.wire > 0) {
      ctx.save();
      ctx.strokeStyle = C.wire; ctx.lineWidth = 2.4; ctx.lineCap = "round";
      ctx.setLineDash([340 * P.wire, 400]);
      ctx.beginPath(); ctx.moveTo(248, ILD_TOP - MET_T); ctx.bezierCurveTo(214, 64, 150, 110, 154, BOT - 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(372, ILD_TOP - MET_T); ctx.bezierCurveTo(406, 64, 470, 110, 466, BOT - 8); ctx.stroke();
      ctx.restore();
      dot(ctx, 248, ILD_TOP - MET_T, 3, C.wire); dot(ctx, 372, ILD_TOP - MET_T, 3, C.wire);
    }
    if (P.mold > 0) {
      // 수지가 아래에서 차올라 칩을 감쌈 (안이 살짝 비치게)
      const x = 130, y = 66, w = 360, h = BOT + 12 - 66, top = y + h - h * P.mold;   // 선까지 모두 감쌈
      // 반투명 상자 하나(윗면·옆면·앞면) — 차오르는 높이까지만 잘라 보여 줌
      ctx.save();
      ctx.beginPath(); ctx.rect(0, top + DY, VW, VH); ctx.clip();
      box(ctx, x, y, w, h, { front: vgrad(A(C.mold, 0.40), A(C.mold, 0.58)), top: A(C.mold, 0.30), side: A(C.mold, 0.66) });
      ctx.restore();
    }
  }

  // ---------------- 확대 원: 바뀐 곳을 크게 (같은 캔버스에서 잘라 옴) ----------------
  function focusOf(b, t, P) {
    if (b === 6) return P.probe ? [P.probe.x, Math.max(P.probe.y, 84)] : [354, ILD_TOP - MET_T];
    const L = FOCUS[b]; let x = L[0][1], y = L[0][2];
    for (let i = 1; i < L.length; i++) { const k = ph(t, L[i][0] - 0.3, 0.6); x += (L[i][1] - x) * k; y += (L[i][2] - y) * k; }
    return [x, y];
  }
  function magnify(F, b, t, P) {
    const ctx = F.ctx, k = F.k, [fx, fy] = focusOf(b, t, P);
    const sr = MAG.r / MAG.zoom;                                             // 원본에서 잘라 올 반지름
    const m = F.mag, mc = m.getContext("2d"), mb = m.width;
    mc.setTransform(1, 0, 0, 1, 0, 0);
    mc.fillStyle = C.white; mc.fillRect(0, 0, mb, mb);
    mc.drawImage(F.cv, F.ox + (fx - sr) * k, F.oy + (fy - sr) * k, sr * 2 * k, sr * 2 * k, 0, 0, mb, mb);
    ctx.setTransform(k, 0, 0, k, F.ox, F.oy);
    // 그림 위 표시 원 + 이어 주는 선
    const ang = Math.atan2(MAG.y - fy, MAG.x - fx);
    ctx.strokeStyle = C.passInk; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(fx, fy, sr, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(fx + Math.cos(ang) * sr, fy + Math.sin(ang) * sr); ctx.lineTo(MAG.x - Math.cos(ang) * MAG.r, MAG.y - Math.sin(ang) * MAG.r); ctx.stroke();
    ctx.setLineDash([]);
    // 확대 원 (그림자 대신 옅은 바깥 고리)
    ctx.beginPath(); ctx.arc(MAG.x, MAG.y + 1.5, MAG.r + 3, 0, Math.PI * 2); ctx.fillStyle = C.lo; ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(MAG.x, MAG.y, MAG.r, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(m, MAG.x - MAG.r, MAG.y - MAG.r, MAG.r * 2, MAG.r * 2);
    ctx.restore();
    ctx.lineWidth = 2.5; ctx.strokeStyle = C.white;
    ctx.beginPath(); ctx.arc(MAG.x, MAG.y, MAG.r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.2; ctx.strokeStyle = C.passInk;
    ctx.beginPath(); ctx.arc(MAG.x, MAG.y, MAG.r + 1.6, 0, Math.PI * 2); ctx.stroke();
  }

  // ---------------- 한 장 그리기 ----------------
  function draw(F, b, t) {
    // 1초에 30장까지 (같은 단계에서 시간이 조금만 흐른 경우 건너뜀)
    if (b === F.b && t > F.t && t - F.t < 1 / 30) return;
    F.b = b; F.t = t;
    if (!F.cw) return;
    const ctx = F.ctx, P = state(b, t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, F.cw, F.ch);
    ctx.setTransform(F.k, 0, 0, F.k, F.ox, F.oy);
    ctx.__pat = F.pat;
    // 바닥 그림자 (단면이 떠 보이지 않게)
    const cy = (BOT - 2) / 0.06;                                             // 세로로 납작하게 누른 원 (scale 0.06)
    const sg = ctx.createRadialGradient(320, cy, 10, 320, cy, 300);
    sg.addColorStop(0, C.lo); sg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save(); ctx.scale(1, 0.06); ctx.fillStyle = sg; ctx.fillRect(20, cy - 300, 600, 600); ctx.restore();

    if (P.side > 0 || b === 7) {
      // 패키징: 칩 경계로 나눠 그림 → 양옆 칩은 밀려나며 사라짐
      const cut = (xa, xb) => { ctx.beginPath(); ctx.moveTo(xa, VH); ctx.lineTo(xb, VH); ctx.lineTo(xb, ILD_TOP - 8); ctx.lineTo(xb + DX, ILD_TOP - 8 + DY); ctx.lineTo(xb + DX, -20); ctx.lineTo(xa + DX, -20); ctx.lineTo(xa + DX, ILD_TOP - 8 + DY); ctx.lineTo(xa, ILD_TOP - 8); ctx.closePath(); ctx.clip(); };
      [[-60, CUT_L, -1], [CUT_L, CUT_R, 0], [CUT_R, VW + 60, 1]].forEach(([xa, xb, s]) => {
        if (s && P.side >= 1) return;
        ctx.save(); cut(xa, xb);
        if (s) { ctx.translate(s * P.side * 40, 0); ctx.globalAlpha = 1 - P.side; }
        slice(ctx, P, b, t);
        ctx.restore();
      });
      pack(ctx, P);
    } else {
      slice(ctx, P, b, t);
    }
    overlay(ctx, P, b, t);
    magnify(F, b, t, P);
  }

  // ---------------- 단계 체험 연결 ----------------
  const nameEl = $("[data-sx-name]", root), descEl = $("[data-sx-desc]", root);
  const bar = $("[data-pr-bar]", root);
  const steps = $$("[data-beat]", root);
  let lastDesc = "";
  function setDesc(txt) { if (descEl && txt !== lastDesc) { descEl.textContent = txt; lastDesc = txt; } }
  const descOf = (b, t) => (Array.isArray(DESC[b]) ? DESC[b][t < 3.8 ? 0 : 1] : DESC[b]);

  // 스텝퍼: 누르면 그 단계 카드로 스크롤
  //   넓은 화면: 카드 윗선 = 고정 그림 칸 윗선 (두 칸이 나란히 맞음, 카드가 기준선 55%를 덮고 있어 그 단계가 켜짐)
  const fig = $(".pr-fig", root);
  $$("[data-go]", root).forEach((btn) => {
    btn.addEventListener("click", () => {
      const st = steps[+btn.dataset.go];
      if (!st) return;
      const y = st.getBoundingClientRect().top + window.scrollY;           // 누를 때 한 번만 잼 (스크롤 중 아님)
      // 그림 칸이 붙을 위치 = CSS sticky top 값 (맨 위에서 누르면 아직 안 붙어 있어 실제 위치를 쓰면 틀림)
      //   휴대폰: 카드 윗선을 기준선(72%)보다 넉넉히 위(62%)에 둬서 확실히 그 단계가 켜지게
      //   마우스 기기에서 아래로 가면 자동 숨김 헤더(js/ui/autohide-header.js)가 올라가 그 높이만큼 붙는 위치도 올라감
      let stick = fig ? parseFloat(getComputedStyle(fig).top) || 0 : 0;
      const hides = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
      if (hides && header && !document.documentElement.classList.contains("hdr-hidden") && y - stick > window.innerHeight) stick -= header.offsetHeight;   // 첫 화면을 지나면 헤더는 숨음
      const top = E.mobile() || !fig ? y - window.innerHeight * 0.62 : y - stick;
      const still = E.isStill();
      window.scrollTo({ top: still ? st.getBoundingClientRect().top + window.scrollY - 140 : top, behavior: still ? "auto" : "smooth" });
    });
  });

  if (E.isStill()) {
    // 정지 화면: 단계마다 다 된 모습(반복 끝 시간)으로 한 장씩
    band.classList.add("is-still-band");
    E.still(root, (st, b, fig) => {
      const holder = document.createElement("div");
      holder.className = "pr-cv";
      fig.appendChild(holder);
      const F = make(holder);
      draw(F, b, TOTAL[b] - 0.01);
    });
  } else {
    const F = make($("[data-sx-svg]", root));
    // 그림 칸 높이 → --pr-fig-h : 넓은 화면에서 단계 카드 최소 높이로 써서 왼쪽 카드와 그림 칸 높이를 맞춤
    //   카드 높이가 바뀌면 단계 기준 위치(ScrollTrigger)를 다시 잼 — 안 그러면 옛 위치 기준이라 단계가 안 넘어갈 수 있음
    //   처음 한 번과 창 폭이 바뀔 때만 정함 (설명 글 줄 수로 그림 칸이 조금 변할 때마다 바꾸면 위 카드들이 늘었다 줄며 화면이 밀림)
    let figH = 0, figW = 0, reT = 0;
    if (fig && window.ResizeObserver) new ResizeObserver((en) => {
      const e = en[en.length - 1];
      const h = Math.round(e.borderBoxSize ? e.borderBoxSize[0].blockSize : e.contentRect.height);
      if (E.mobile() || Math.abs(h - figH) < 2) return;        // 휴대폰은 카드 높이를 맞추지 않음 → 다시 잴 일도 없음
      if (figH && window.innerWidth === figW) return;
      figH = h; figW = window.innerWidth;
      root.style.setProperty("--pr-fig-h", h + "px");
      clearTimeout(reT);
      // refresh(true) = 스크롤이 멈춘 뒤에 다시 잼 (부드러운 스크롤 도중에 재면 스크롤이 끊김)
      reT = setTimeout(() => { if (window.ScrollTrigger) ScrollTrigger.refresh(true); }, 150);
    }).observe(fig);
    E.story(root, {
      total: (b) => TOTAL[b],
      draw: (b, t) => { draw(F, b, t); setDesc(descOf(b, t)); },
      lapSoften: () => true,
      onActivate: (b) => {
        if (nameEl) nameEl.innerHTML = `<i>${b + 1} / 8</i>${NAMES[b]}`;
        if (bar) bar.style.transform = `scaleX(${((b + 1) / 8).toFixed(3)})`;   // 진행 막대: 지금 단계까지
        if (band) band.classList.toggle("is-spot", b === 4);   // 증착 단계 스포트라이트
      }
    });
    // 글꼴이 늦게 와서 카드 높이가 바뀌면 스크롤 기준 위치를 다시 잼 (단계가 안 넘어가는 일 방지)
    if (document.fonts && window.ScrollTrigger) document.fonts.ready.then(() => ScrollTrigger.refresh());
  }

  // ---------------- ④ 증착이 만드는 층: 하나씩 켜기 ----------------
  const chip = $("[data-chip]");
  if (chip) {
    const lits = $$(".ch-lit", chip);
    const btns = $$(".pr-layer-list button", chip);
    const N = btns.length;
    let n = 0, timer = 0, auto = true, visible = false;
    // upto = 몇 번째 층까지 켤지, cur = 지금 강조할 층 번호(1~N), only = 그 층만
    function show(upto, cur, only) {
      lits.forEach((el) => { const l = +el.dataset.l; el.classList.toggle("is-on", only ? l === cur : l <= upto); });
      btns.forEach((bt) => { const l = +bt.dataset.l; bt.classList.toggle("is-lit", only ? l === cur : l <= upto); bt.classList.toggle("is-cur", l === cur); });
    }
    function stepAuto() {
      clearTimeout(timer);
      if (!auto || !visible) return;
      n = n >= N + 2 ? 0 : n + 1;                    // 0: 모두 꺼짐 → 1~N 하나씩 → 모두 켠 채 잠깐
      show(Math.min(n, N), n >= 1 && n <= N ? n : 0, false);
      timer = setTimeout(stepAuto, n === 0 ? 900 : n > N ? 1600 : 1700);
    }
    if (E.isStill()) { show(N, 0, false); }
    else {
      show(0, 0, false);
      E.pauseOffscreen(chip, (on) => { visible = on; if (on) stepAuto(); else clearTimeout(timer); });
    }
    btns.forEach((bt) => bt.addEventListener("click", () => {
      auto = false; clearTimeout(timer);
      show(0, +bt.dataset.l, true);
    }));
    const replay = $("[data-chip-replay]", chip);
    if (replay) replay.addEventListener("click", () => {
      if (E.isStill()) { show(N, 0, false); return; }
      auto = true; n = 0; show(0, 0, false); clearTimeout(timer); timer = setTimeout(stepAuto, 400);
    });
  }
})();
