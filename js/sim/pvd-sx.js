// =============================================================
// PVD 하위 페이지 그림 (원리 · 장비 구성 · 공정 흐름) — 스크롤 단계 체험 + 맨 아래 실험 (2026-12-02)
//   형식: equipment/ald/principle.html 과 같음 (왼쪽 단계 글 · 가운데 고정 그림 · 오른쪽 사이드 노트, 동작은 sx-engine.js)
//   그림은 캔버스 한 장에 그림 (SVG 요소 수백 개 대신) → 화면 밖·탭 숨김이면 sx-engine이 시계를 멈춤
//   어느 페이지인지는 <body data-section="principle|hardware|flow|parameters"> 로 고름
//   공정변수(2026-12-03): 변수마다 낮게→높게 장면 + "막이 어떻게" 막대 (PARAMS), 맨 아래는 공용 param-lab.js + param-lab-pvd.js
//
// 그리기 도구 3개 (모두 논리 좌표 600×440 안에서)
//   chamber(c, o)  — 마그네트론 스퍼터 챔버 단면 (타깃·자석·실드·척·웨이퍼·가스·DC 전원·크라이오 펌프)
//   trench(c, o, box) — 웨이퍼 구멍(트렌치) 확대 단면: 윗면·옆벽·바닥 막 두께와 오버행
//   cluster(c, o, box) — 클러스터 장비를 위에서 본 그림 (FOUP → EFEM → LL → TM → 디개스·프리클린·PM1·PM2)
// 색: css/tokens.css 의 --pvd-* (body[data-equip="pvd"])
// 숫자 없이 경향만 보여 주는 개념도 — 크기·개수·속도는 실제 비율이 아님
// =============================================================
(function () {
  "use strict";
  const E = window.SxEngine;
  if (!E) return;
  const W = 600, H = 440;
  const SECTION = document.body.dataset.section;

  // ---------- 색 (토큰에서 한 번 읽음) ----------
  let C = {};
  function readColors() {
    const s = getComputedStyle(document.body);
    const g = (n, f) => s.getPropertyValue(n).trim() || f;
    C = {
      ar: g("--pvd-ar", "#C9D6E8"), ion: g("--pvd-ion", "#8FD0FF"), e: g("--pvd-e", "#F4F1E6"),
      metal: g("--pvd-metal", "#F2C66B"), n: g("--pvd-n", "#9BE3B5"), tin: g("--pvd-tin", "#D9B44A"),
      plasma: g("--pvd-plasma", "255, 176, 120"), steel: g("--pvd-steel", "#9AA1A8"), steelLo: g("--pvd-steel-lo", "#5E656C"),
      target: g("--pvd-target", "#B8BEC4"), mn: g("--pvd-magnet-n", "#D96A5A"), ms: g("--pvd-magnet-s", "#5A8FD9"),
      wafer: g("--pvd-wafer", "#3A4048"), oxide: g("--pvd-oxide", "#8C8FB8"),
      ink: g("--on-navy-soft", "#F3F0E2"), faint: g("--on-navy-faint", "#D9D3B6"),
      accent: g("--card-border-accent", "#E8C66A"), bright: g("--c-cvd-bright", "#F2D58A"),
      sunk: g("--card-surface-sunk", "rgba(232,221,174,0.08)"), line: g("--card-border", "rgba(232,221,174,0.24)")
    };
  }
  const FONT = (px, w) => `${w || 600} ${px}px Pretendard, "Apple SD Gothic Neo", sans-serif`;

  // 같은 번호면 늘 같은 값 (입자 위치를 시간으로만 계산 → 따로 기억할 상태가 없음)
  const R = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

  // ---------- 캔버스 칸 만들기: 칸 크기에 맞춰 논리 좌표를 가운데 맞춤 (배율 상한 2) ----------
  function make(holder) {
    const cv = document.createElement("canvas");
    cv.setAttribute("aria-hidden", "true");
    holder.appendChild(cv);
    const F = { cv, ctx: cv.getContext("2d"), k: 1, ox: 0, oy: 0, last: 0, redraw: null };
    const fit = () => {
      const r = holder.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      F.k = Math.min(cv.width / W, cv.height / H);
      F.ox = (cv.width - W * F.k) / 2; F.oy = (cv.height - H * F.k) / 2;
      F.css = F.k / dpr;   // 그림 1칸이 화면에서 몇 CSS px인지 (휴대폰 이름표 키우기용)
      if (F.redraw) F.redraw();
    };
    if (window.ResizeObserver) new ResizeObserver(fit).observe(holder);
    fit();
    return F;
  }
  function begin(F) {
    const c = F.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, F.cv.width, F.cv.height);
    c.setTransform(F.k, 0, 0, F.k, F.ox, F.oy);
    labelScale = F.css || 1;
    return c;
  }
  // 휴대폰(폭 600px 이하)에서만: 그림이 줄어 이름표가 11px보다 작아지면 키움 (최대 1.6배 — 겹치지 않게)
  let labelScale = 1;
  const NARROW = window.matchMedia ? window.matchMedia("(max-width: 600px)") : { matches: false };
  const labelSize = (px) => (NARROW.matches ? Math.min(px * 1.6, Math.max(px, 11 / labelScale)) : px);
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };
  const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  function label(c, text, x, y, o) {
    o = o || {};
    c.font = FONT(labelSize(o.size || 13), o.weight);
    c.textAlign = o.align || "left"; c.textBaseline = "middle";
    c.fillStyle = o.color || C.ink;
    c.fillText(text, x, y);
  }

  // =============================================================
  // ① 챔버 단면
  // =============================================================
  const G = {
    WL: 70, WR: 530, TOP: 40, BOT: 372,
    MAG_Y: 48, MAG_H: 36, BP_Y: 86, TG_Y: 96, TG_H: 20, TG_L: 120, TG_R: 480,
    WAF_Y: 308, WAF_L: 190, WAF_R: 410, CH_Y: 316
  };
  // 그림 속 부품 자리 (강조 고리용) — 장비 구성 페이지 단계 순서와 같은 id
  const SPOT = {
    target:  [112, 82, 376, 40],
    magnetron: [124, 42, 352, 48],
    shield:  [78, 116, 444, 246],
    chuck:   [176, 300, 248, 74],
    gas:     [4, 186, 82, 32],
    power:   [524, 80, 74, 50],
    pump:    [424, 368, 108, 70]
  };

  function chamber(c, o) {
    const g = G, t = o.t || 0;
    // 벽 (속이 빈 단면)
    c.fillStyle = C.sunk; rr(c, g.WL, g.TOP, g.WR - g.WL, g.BOT - g.TOP, 10); c.fill();
    c.strokeStyle = C.steel; c.lineWidth = 10; rr(c, g.WL - 5, g.TOP - 5, g.WR - g.WL + 10, g.BOT - g.TOP + 10, 14); c.stroke();

    // 플라즈마 빛 (자석이 있으면 타깃 가까이 두 덩어리로 짙게)
    if (o.plasma > 0) {
      const a = o.plasma;
      const glow = (x, y, rx, ry, al) => {
        c.save(); c.translate(x, y); c.scale(rx / ry, 1);
        const gr = c.createRadialGradient(0, 0, 0, 0, 0, ry);
        gr.addColorStop(0, `rgba(${C.plasma}, ${al})`); gr.addColorStop(1, `rgba(${C.plasma}, 0)`);
        c.fillStyle = gr; c.beginPath(); c.arc(0, 0, ry, 0, Math.PI * 2); c.fill(); c.restore();
      };
      if (o.mag > 0) {
        const sx = magShift(o);
        glow(300, 190, 210, 90, 0.16 * a * (1 - o.mag * 0.5));
        glow(237 + sx, 134, 70, 30, 0.55 * a * o.mag);
        glow(363 + sx, 134, 70, 30, 0.55 * a * o.mag);
      } else {
        glow(300, 190, 210, 95, 0.32 * a);
      }
    }

    // 마그네트론: 자석 셋 (가운데 N, 양옆 S) — 회전을 단면에서는 좌우로 천천히 미끄러지는 것으로 보여 줌
    const sx = magShift(o);
    c.fillStyle = "rgba(0,0,0,0.18)"; rr(c, 124, g.MAG_Y - 4, 352, g.MAG_H + 8, 6); c.fill();   // 냉각수 칸
    [[160, C.ms, "S"], [282, C.mn, "N"], [404, C.ms, "S"]].forEach(([x, col, s]) => {
      c.fillStyle = col; rr(c, x + sx, g.MAG_Y, 36, g.MAG_H, 4); c.fill();
      label(c, s, x + sx + 18, g.MAG_Y + g.MAG_H / 2, { size: 13, weight: 800, align: "center", color: "#fff" });
    });
    // 백킹 플레이트 + 타깃 (침식 홈 = 레이스트랙)
    c.fillStyle = C.steelLo; c.fillRect(g.TG_L - 6, g.BP_Y, g.TG_R - g.TG_L + 12, 10);
    c.fillStyle = C.target;
    c.beginPath();
    c.moveTo(g.TG_L, g.TG_Y);
    c.lineTo(g.TG_R, g.TG_Y);
    c.lineTo(g.TG_R, g.TG_Y + g.TG_H);
    const ero = o.erosion || 0;
    for (let x = g.TG_R; x >= g.TG_L; x -= 6) {
      const d = ero * 13 * (Math.exp(-Math.pow((x - 363 - sx * 0.3) / 26, 2)) + Math.exp(-Math.pow((x - 237 - sx * 0.3) / 26, 2)));
      c.lineTo(x, g.TG_Y + g.TG_H - d);
    }
    c.closePath(); c.fill();
    if (o.hot) { c.fillStyle = `rgba(${C.plasma}, ${(0.6 * o.hot).toFixed(2)})`; c.fillRect(g.TG_L, g.TG_Y, g.TG_R - g.TG_L, g.TG_H - 4); }   // 타깃 온도 (공정변수)
    if (o.neg) label(c, "−", g.TG_L - 18, g.TG_Y + 10, { size: 22, weight: 800, align: "center", color: C.bright });

    // 자기장 선 (자석 N → S, 타깃 앞으로 휘어 나옴)
    if (o.mag > 0) {
      c.save(); c.globalAlpha = 0.85 * o.mag;
      c.strokeStyle = C.bright; c.lineWidth = 1.6; c.setLineDash([5, 5]);
      [[178, 300], [300, 422]].forEach(([a, b]) => {
        for (let k = 0; k < 2; k++) {
          const dip = 26 + k * 16;
          c.beginPath(); c.moveTo(a + sx, g.TG_Y + g.TG_H);
          c.bezierCurveTo(a + sx, g.TG_Y + g.TG_H + dip * 1.4, b + sx, g.TG_Y + g.TG_H + dip * 1.4, b + sx, g.TG_Y + g.TG_H);
          c.stroke();
        }
      });
      c.restore();
    }

    // 실드 (벽 안쪽 컵 모양 판)
    c.strokeStyle = C.steelLo; c.lineWidth = 5; c.lineJoin = "round";
    [[g.WL + 16, 1], [g.WR - 16, -1]].forEach(([x, s]) => {
      c.beginPath(); c.moveTo(x, 122); c.lineTo(x, 340); c.lineTo(x + s * 84, 340); c.lineTo(x + s * 84, 326); c.stroke();
    });
    if (o.shieldFilm) {    // 실드에 쌓인 막
      c.strokeStyle = o.filmColor || C.metal; c.lineWidth = 2.4 * o.shieldFilm;
      [[g.WL + 20, 1], [g.WR - 20, -1]].forEach(([x, s]) => { c.beginPath(); c.moveTo(x, 126); c.lineTo(x, 336); c.stroke(); });
    }

    // 척 + 웨이퍼 + 쌓인 막
    c.fillStyle = C.steel; rr(c, 180, g.CH_Y, 240, 22, 4); c.fill();
    c.fillRect(285, g.CH_Y + 22, 30, g.BOT - g.CH_Y - 22);
    if (o.chuckHeat) {     // 온도 조절 (물결)
      c.strokeStyle = C.bright; c.lineWidth = 1.6;
      c.beginPath();
      for (let x = 196; x <= 404; x += 2) c.lineTo(x, g.CH_Y + 11 + Math.sin(x / 8 + t * 6) * 3);
      c.stroke();
    }
    c.fillStyle = C.wafer; c.fillRect(g.WAF_L, g.WAF_Y, g.WAF_R - g.WAF_L, 8);
    if (o.film > 0) {
      const th = 1 + o.film * 6;
      c.fillStyle = o.filmColor || C.metal;
      c.fillRect(g.WAF_L, g.WAF_Y - th, g.WAF_R - g.WAF_L, th);
    }

    // 가스 주입 (왼쪽 벽)
    c.fillStyle = C.steelLo; c.fillRect(6, 196, g.WL - 6, 12);
    label(c, o.gasLabel || "Ar", 10, 186, { size: 12, color: C.faint });
    // DC 전원 (오른쪽 위) + 선
    c.strokeStyle = C.steel; c.lineWidth = 2;
    c.beginPath(); c.moveTo(g.TG_R + 6, g.BP_Y + 5); c.lineTo(530, g.BP_Y + 5); c.lineTo(540, g.BP_Y + 5); c.stroke();
    c.fillStyle = "rgba(0,0,0,0.25)"; rr(c, 540, 84, 54, 42, 6); c.fill();
    c.strokeStyle = C.line; c.lineWidth = 1.2; rr(c, 540, 84, 54, 42, 6); c.stroke();
    label(c, o.rf ? "RF" : "DC", 567, 97, { size: 13, weight: 800, align: "center" });
    label(c, "전원", 567, 114, { size: 11, align: "center", color: C.faint });
    // 크라이오 펌프 (오른쪽 아래)
    c.fillStyle = C.steelLo; c.fillRect(452, g.BOT, 40, 10);
    // 상자 폭 = 글자 폭 + 여백 (휴대폰에서 이름표가 커져도 상자 안에 들어가게)
    c.font = FONT(labelSize(11.5)); const cw = Math.max(96, c.measureText("크라이오 펌프").width + 16);
    c.fillStyle = "rgba(0,0,0,0.25)"; rr(c, 478 - cw / 2, 382, cw, 50, 8); c.fill();
    c.strokeStyle = C.line; rr(c, 478 - cw / 2, 382, cw, 50, 8); c.stroke();
    label(c, "크라이오 펌프", 478, 407, { size: 11.5, align: "center", color: C.faint });
    if (o.pump) {       // 빠져나가는 기체
      for (let i = 0; i < 6; i++) {
        const p = (t * 0.6 + i / 6) % 1;
        dot(c, 472 + Math.sin(i * 3 + p * 6) * 8, 330 + p * 70, 2.6, C.ar);
      }
    }

    // ---- 입자 ----
    // 아르곤 원자 (떠다님)
    const nAr = o.arCount == null ? 22 : o.arCount;
    for (let i = 0; i < nAr; i++) {
      const x = 110 + R(i) * 380 + Math.sin(t * (0.6 + R(i + 9)) + i) * 14;
      const y = 140 + R(i + 40) * 150 + Math.cos(t * (0.5 + R(i + 19)) + i * 2) * 10;
      dot(c, x, y, 3.4, C.ar);
    }
    // 질소 분자 (반응성 스퍼터링)
    if (o.n2) {
      for (let i = 0; i < o.n2; i++) {
        const x = 110 + R(i + 300) * 380 + Math.sin(t * 0.7 + i) * 16, y = 150 + R(i + 340) * 140 + Math.cos(t * 0.6 + i) * 10;
        dot(c, x - 3, y, 3, C.n); dot(c, x + 3, y, 3, C.n);
      }
    }
    // 이온: 플라즈마에서 생겨 타깃으로 가속 (점점 빨라짐)
    if (o.ions) {
      for (let i = 0; i < o.ions; i++) {
        const per = 1.1, p = ((t + R(i + 70) * per) % per) / per;
        const x0 = 160 + R(i + 90) * 280, y = 240 - p * p * (240 - g.TG_Y - g.TG_H);
        const x = o.mag > 0 ? x0 + (((x0 < 300 ? 237 : 363) + sx) - x0) * 0.6 : x0;
        dot(c, x, y, 3.6, C.ion);
        label(c, "+", x, y - 0.5, { size: 8, weight: 800, align: "center", color: "#08213A" });
      }
    }
    // 전자: 자석이 있으면 자기장 선을 따라 맴돌고, 없으면 흩어져 벽으로
    if (o.electrons) {
      for (let i = 0; i < o.electrons; i++) {
        if (o.mag > 0) {
          const side = i % 2 ? 1 : 0, a = side ? 300 : 178, b = side ? 422 : 300;
          const s = (t * (0.35 + R(i + 5) * 0.2) + R(i)) % 1;
          const ang = s * Math.PI, dip = 28 + R(i + 3) * 16;
          const x = a + sx + (b - a) * (1 - Math.cos(ang)) / 2, y = g.TG_Y + g.TG_H + Math.sin(ang) * dip * 1.05;
          dot(c, x + Math.cos(t * 14 + i) * 3, y + Math.sin(t * 14 + i) * 3, 2.2, C.e);
        } else {
          const per = 1.6, p = ((t + R(i + 30) * per) % per) / per, ang = R(i + 60) * Math.PI * 2;
          dot(c, 300 + Math.cos(ang) * p * 210, 190 + Math.sin(ang) * p * 110, 2.2, C.e);
        }
      }
    }
    // 튀어나온 타깃 원자: 침식 자리에서 출발, 거의 곧게 웨이퍼(또는 실드)로
    if (o.atoms) {
      for (let i = 0; i < o.atoms; i++) {
        const per = 1.3, p = ((t + R(i + 120) * per) % per) / per;
        const x0 = (R(i + 150) < 0.5 ? 237 : 363) + sx + (R(i + 170) - 0.5) * 50;
        const ang = (R(i + 190) - 0.5) * (o.spread || 1.1);
        const len = (g.WAF_Y - g.TG_Y - g.TG_H) / Math.cos(ang);
        let x = x0 + Math.sin(ang) * len * p, y = g.TG_Y + g.TG_H + Math.cos(ang) * len * p;
        if (o.scatter) { x += Math.sin(p * 9 + i) * 16 * o.scatter * p; }
        if (x < g.WL + 22 || x > g.WR - 22) continue;     // 실드에 붙음
        c.globalAlpha = p > 0.92 ? (1 - p) / 0.08 : 1;
        dot(c, x, y, 3.2, o.n2 ? C.tin : C.metal);
        c.globalAlpha = 1;
      }
    }

    // 강조 고리 (장비 구성 페이지)
    if (o.spot && SPOT[o.spot]) {
      const [x, y, w, h] = SPOT[o.spot], pulse = 0.6 + 0.4 * Math.sin(t * 3);
      c.save(); c.strokeStyle = C.accent; c.lineWidth = 2.5; c.setLineDash([7, 5]); c.globalAlpha = pulse;
      rr(c, x, y, w, h, 10); c.stroke(); c.restore();
    }
  }
  const magShift = (o) => (o.mag > 0 && o.rot != null ? Math.sin(o.rot) * 22 : 0);

  // =============================================================
  // ② 트렌치 확대 단면 — 윗면·옆벽·바닥 막과 오버행 (경향만)
  //   o: depth(1 얕음 ~ 2.2 깊음), top(0~1 윗면 두께), side·bottom(윗면 대비 비율), over(오버행 0~1), color, ghost(ALD 비교선)
  // =============================================================
  function trench(c, o, b) {
    const x = b[0], y = b[1], w = b[2], h = b[3];
    const surf = y + h * 0.22, gapW = w * 0.3, depth = Math.min(h * 0.68, gapW * (o.depth || 1.4));
    const gl = x + w / 2 - gapW / 2, gr = gl + gapW, bot = surf + depth;
    // 절연막 (구멍이 뚫린 층) + 아래 금속
    c.fillStyle = C.oxide;      // 구멍 뚫린 절연막을 도형 하나로 (조각 이음 줄이 안 보이게)
    c.beginPath(); c.moveTo(x, surf); c.lineTo(gl, surf); c.lineTo(gl, bot); c.lineTo(gr, bot); c.lineTo(gr, surf);
    c.lineTo(x + w, surf); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.closePath(); c.fill();
    c.fillStyle = C.steelLo; c.fillRect(x, y + h - 10, w, 10);
    label(c, "절연막", x + 8, y + h - 24, { size: 11.5, color: "#1C1D33", weight: 700 });
    if (o.oxideAtBottom) { c.fillStyle = "rgba(255,255,255,0.55)"; c.fillRect(gl, bot - 3 * o.oxideAtBottom, gapW, 3 * o.oxideAtBottom); }
    const T = (o.top || 0) * h * 0.07, col = o.color || C.metal;     // 윗면 막 두께: 그림 칸 크기에 비례
    if (T > 0.2) {
      const S = T * (o.side == null ? 0.3 : o.side), B = T * (o.bottom == null ? 0.4 : o.bottom), OV = T * (o.over == null ? 0.6 : o.over);
      c.fillStyle = col;
      c.fillRect(x, surf - T, gl - x, T); c.fillRect(gr, surf - T, x + w - gr, T);         // 윗면
      // 옆벽: 위는 두껍고 아래로 갈수록 얇아짐
      c.beginPath(); c.moveTo(gl, surf); c.lineTo(gl + S, surf); c.lineTo(gl + S * 0.45, bot); c.lineTo(gl, bot); c.fill();
      c.beginPath(); c.moveTo(gr, surf); c.lineTo(gr - S, surf); c.lineTo(gr - S * 0.45, bot); c.lineTo(gr, bot); c.fill();
      c.fillRect(gl, bot - B, gapW, B);                                                     // 바닥
      if (OV > 0.3) { dot(c, gl + OV * 0.25, surf - T * 0.35, OV, col); dot(c, gr - OV * 0.25, surf - T * 0.35, OV, col); }  // 오버행
      if (o.seedOn) { c.strokeStyle = o.seedOn; c.lineWidth = 2; c.strokeRect(gl + 1, surf - T + 1, gapW - 2, depth + T - 2); }
    }
    if (o.layers) {      // 공정 흐름용: 얇은 막 여러 겹을 고르게(개념) 겹쳐 그림 [{color, th}]
      let off = 0;
      o.layers.forEach((L) => {
        c.strokeStyle = L.color; c.lineWidth = L.th; c.lineJoin = "miter";
        const d = off + L.th / 2;
        c.beginPath();
        c.moveTo(x, surf - d);
        c.lineTo(gl + d, surf - d); c.lineTo(gl + d, bot - d); c.lineTo(gr - d, bot - d); c.lineTo(gr - d, surf - d); c.lineTo(x + w, surf - d);
        c.stroke(); off += L.th;
      });
      // 범례: 왼쪽 위에 지금 쌓인 막 이름 (아래 막부터)
      o.layers.forEach((L, i) => {
        c.fillStyle = L.color; c.fillRect(x + 6, y + 8 + i * 18, 14, 10);
        label(c, L.name || "", x + 26, y + 13 + i * 18, { size: 12, weight: 700 });
      });
    }
    if (o.ghost) {       // 비교: ALD처럼 고르게 덮였다면 (점선)
      const d = T * 0.45;
      c.save(); c.strokeStyle = C.ink; c.lineWidth = 1.4; c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(x, surf - d); c.lineTo(gl + d, surf - d); c.lineTo(gl + d, bot - d); c.lineTo(gr - d, bot - d); c.lineTo(gr - d, surf - d); c.lineTo(x + w, surf - d); c.stroke();
      c.restore();
    }
    // 날아오는 원자 (위에서 거의 곧게)
    if (o.arrive) {
      const t = o.t || 0;
      for (let i = 0; i < o.arrive; i++) {
        const per = 1.2, p = ((t + R(i + 400) * per) % per) / per;
        const ang = (R(i + 420) - 0.5) * (o.spread || 0.7);
        const x0 = x + w * (0.1 + R(i + 440) * 0.8) - Math.sin(ang) * h * 0.4;
        const xx = x0 + Math.sin(ang) * p * h * 0.55, yy = y + p * (surf - y - T);
        dot(c, xx, yy, 3, col);
      }
    }
    return { gl, gr, surf, bot };
  }

  // =============================================================
  // ③ 클러스터 장비 (위에서 본 그림) + 웨이퍼 이동
  // =============================================================
  const CL = {
    tm: [170, 196], foup: [170, 412], efem: [170, 366], ll: [170, 306],
    ch: { degas: [72, 262], preclean: [72, 130], pm1: [268, 262], pm2: [268, 130] }
  };
  const CH_NAME = { degas: "디개스", preclean: "프리클린", pm1: "PM1 배리어", pm2: "PM2 시드" };
  function cluster(c, o, b) {
    const s = Math.min(b[2] / 340, b[3] / 440);
    c.save(); c.translate(b[0], b[1]); c.scale(s, s);
    // 진공 영역(TM·챔버)과 대기 영역(EFEM·FOUP) 구분 바탕
    c.fillStyle = C.sunk; rr(c, 14, 70, 312, 268, 18); c.fill();
    label(c, "진공", 26, 86, { size: 11, color: C.faint });
    label(c, "대기", 26, 362, { size: 11, color: C.faint });
    // EFEM · FOUP · LL
    c.fillStyle = "rgba(0,0,0,0.22)"; rr(c, 60, 348, 220, 36, 8); c.fill();
    label(c, "EFEM", 170, 366, { size: 12, align: "center", weight: 700 });
    [120, 170, 220].forEach((x) => { c.fillStyle = "rgba(0,0,0,0.3)"; rr(c, x - 18, 394, 36, 32, 5); c.fill(); });
    label(c, "FOUP", 270, 410, { size: 11, color: C.faint });
    [[148, "LL"], [192, "LL"]].forEach(([x, n]) => { c.fillStyle = "rgba(0,0,0,0.22)"; rr(c, x - 18, 290, 36, 34, 5); c.fill(); label(c, n, x, 307, { size: 11, align: "center" }); });
    // TM (팔각형)
    c.fillStyle = "rgba(0,0,0,0.28)"; c.beginPath();
    for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; c.lineTo(CL.tm[0] + Math.cos(a) * 58, CL.tm[1] + Math.sin(a) * 58); }
    c.closePath(); c.fill();
    label(c, "TM", CL.tm[0], CL.tm[1], { size: 13, align: "center", weight: 800 });
    // 챔버 4개
    Object.keys(CL.ch).forEach((id) => {
      const [x, y] = CL.ch[id], on = o.active === id;
      c.fillStyle = on ? "rgba(" + C.plasma + ",0.22)" : "rgba(0,0,0,0.22)";
      c.beginPath(); c.arc(x, y, 44, 0, Math.PI * 2); c.fill();
      c.strokeStyle = on ? C.accent : C.line; c.lineWidth = on ? 3 : 1.2; c.stroke();
      label(c, CH_NAME[id], x, y + 58, { size: 12, align: "center", weight: on ? 800 : 600, color: on ? C.ink : C.faint });
    });
    // 웨이퍼
    if (o.wafer) {
      dot(c, o.wafer[0], o.wafer[1], 13, C.wafer);
      c.strokeStyle = C.bright; c.lineWidth = 2; c.beginPath(); c.arc(o.wafer[0], o.wafer[1], 13, 0, Math.PI * 2); c.stroke();
    }
    c.restore();
  }
  // 점 목록을 따라 p(0~1)만큼 간 위치
  function along(pts, p) {
    const seg = [];
    let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); tot += d; }
    let d = clamp(p, 0, 1) * tot;
    for (let i = 0; i < seg.length; i++) {
      if (d <= seg[i] || i === seg.length - 1) { const f = seg[i] ? Math.min(1, d / seg[i]) : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; }
      d -= seg[i];
    }
    return pts[pts.length - 1];
  }

  // =============================================================
  // 페이지별 장면: SCENES[section] = { total(b), draw(c, b, t) }
  // =============================================================
  const PRINCIPLE = {
    total: (b) => [5, 5, 4, 6, 5, 6, 6][b] || 5,
    draw(c, b, t, T) {
      const p = t / T;
      if (b === 0) {        // 진공 + 아르곤: 펌프가 공기를 빼고(점이 줄어듦) 아르곤을 조금 넣음
        const air = Math.round(30 * (1 - ease(p / 0.55)));
        chamber(c, { t, pump: true, arCount: Math.round(14 * ease((p - 0.5) / 0.4)) });
        for (let i = 0; i < air; i++) dot(c, 110 + R(i + 600) * 380 + Math.sin(t * 2 + i) * 8, 130 + R(i + 640) * 170, 2.4, C.faint);
        label(c, p < 0.5 ? "공기 빼기 (펌프)" : "아르곤 조금 넣기", 300, 22, { size: 14, align: "center", weight: 700 });
      } else if (b === 1) { // 전압 → 플라즈마
        const on = ease((p - 0.2) / 0.3);
        chamber(c, { t, neg: p > 0.15, plasma: on, arCount: Math.round(16 - on * 6), ions: Math.round(on * 7), electrons: Math.round(on * 10) });
        label(c, p < 0.2 ? "타깃에 음전압" : "아르곤 → Ar⁺ 이온 + 전자 (플라즈마)", 300, 22, { size: 14, align: "center", weight: 700 });
      } else if (b === 2) { // 스퍼터링
        chamber(c, { t, neg: true, plasma: 1, arCount: 10, ions: 9, electrons: 8, atoms: Math.round(ease(p / 0.25) * 12), spread: 1.2 });
        label(c, "Ar⁺가 타깃을 때림 → 타깃 원자가 튀어나옴", 300, 22, { size: 14, align: "center", weight: 700 });
      } else if (b === 3) { // 마그네트론
        const m = ease(p / 0.25);
        chamber(c, { t, neg: true, plasma: 1, mag: m, rot: t * 0.9, arCount: 10, ions: 12, electrons: Math.round(6 + m * 10), atoms: 10, erosion: 0.3 + 0.7 * ease((p - 0.3) / 0.6) });
        label(c, "자석이 전자를 타깃 앞에 가둠 → 이온↑ · 홈(레이스트랙)", 300, 22, { size: 14, align: "center", weight: 700 });
      } else if (b === 4) { // 증착
        chamber(c, { t, neg: true, plasma: 1, mag: 1, rot: t * 0.9, arCount: 10, ions: 10, electrons: 12, atoms: 22, spread: 0.9, erosion: 0.8, film: ease(p), shieldFilm: ease(p) });
        label(c, "원자가 거의 곧게 날아가 웨이퍼에 쌓임", 300, 22, { size: 14, align: "center", weight: 700 });
      } else if (b === 5) { // 스텝 커버리지 한계 + 오버행 (트렌치 확대)
        const f = ease(p / 0.8);
        trench(c, { t, top: f, side: 0.28, bottom: 0.38, over: 0.75, depth: 1.9, arrive: 12, spread: 0.6, ghost: p > 0.85 }, [60, 30, 480, 400]);
        label(c, p > 0.85 ? "점선 = ALD처럼 고르게 덮였다면" : "입구·윗면은 두껍고, 옆벽·바닥은 얇음", 300, 22, { size: 14, align: "center", weight: 700 });
      } else {              // 반응성 스퍼터링 (N₂ → TiN)
        const n = ease(p / 0.3);
        chamber(c, { t, neg: true, plasma: 1, mag: 1, rot: t * 0.9, arCount: 8, n2: Math.round(n * 9), ions: 10, electrons: 12, atoms: 18, spread: 0.9, erosion: 0.8,
          film: ease((p - 0.2) / 0.8), filmColor: C.tin, gasLabel: "Ar + N₂" });
        label(c, "질소를 함께 넣으면 Ti + N → 금빛 TiN 막", 300, 22, { size: 14, align: "center", weight: 700 });
      }
    }
  };

  const HW_PARTS = ["target", "magnetron", "shield", "chuck", "gas", "power", "pump"];
  const HARDWARE = {
    total: () => 5,
    draw(c, b, t) {
      if (b >= HW_PARTS.length) {      // 마지막: 클러스터 안의 자리
        const pts = [CL.foup, CL.efem, CL.ll, CL.tm, CL.ch.degas, CL.tm, CL.ch.preclean, CL.tm, CL.ch.pm1, CL.tm, CL.ch.pm2];
        const p = (t % 5) / 5;
        const order = ["degas", "preclean", "pm1", "pm2"];
        cluster(c, { active: order[Math.min(3, Math.floor(p * 4))], wafer: along(pts, p) }, [130, 6, 340, 430]);
        return;
      }
      const id = HW_PARTS[b];
      chamber(c, {
        t, spot: id, neg: true, plasma: 1, mag: 1, rot: id === "magnetron" ? t * 1.6 : t * 0.6,
        arCount: id === "gas" ? 20 : 10, ions: 8, electrons: 10, atoms: id === "shield" ? 20 : 12, spread: id === "shield" ? 1.6 : 0.9,
        erosion: id === "target" ? 0.6 + 0.4 * ((t % 5) / 5) : 0.6, film: 0.5, shieldFilm: id === "shield" ? 1 : 0.5,
        chuckHeat: id === "chuck", pump: id === "pump", n2: id === "gas" ? 5 : 0, gasLabel: id === "gas" ? "Ar + N₂" : "Ar"
      });
    }
  };

  // 공정 흐름: 단계마다 웨이퍼가 클러스터 안을 이동한 뒤, 오른쪽 구멍 단면에서 그 단계가 하는 일
  const FL_PATH = [
    [CL.foup, CL.efem, CL.ll, CL.tm],
    [CL.tm, CL.ch.degas],
    [CL.ch.degas, CL.tm, CL.ch.preclean],
    [CL.ch.preclean, CL.tm, CL.ch.pm1],
    [CL.ch.pm1, CL.tm, CL.ch.pm2],
    [CL.ch.pm2, CL.tm, CL.ll, CL.efem, CL.foup]
  ];
  const FL_ACTIVE = [null, "degas", "preclean", "pm1", "pm2", null];
  const FLOW = {
    total: () => 5,
    draw(c, b, t, T, route) {
      const p = t / T, mv = ease(p / 0.4), work = ease((p - 0.4) / 0.5);
      cluster(c, { active: FL_ACTIVE[b], wafer: along(FL_PATH[b], mv) }, [0, 10, 300, 400]);
      flowInset(c, b, work, t, route || "cu", [318, 40, 272, 330]);
    }
  };
  // 구멍 단면에 쌓인 막 (단계 b까지)
  function flowLayers(b, work, route) {
    const L = [];
    const barrier = route === "w" ? [{ name: "Ti", color: "#9AA6B8", th: 6 }, { name: "TiN", color: C.tin, th: 6 }] : [{ name: "TaN", color: "#7C8796", th: 6 }, { name: "Ta", color: "#B5BDC8", th: 5 }];
    const seed = route === "w" ? null : { name: "Cu 시드", color: "#E39A5B", th: 7 };
    if (b === 3) barrier.forEach((x, i) => { const f = clamp(work * 2 - i, 0, 1); if (f > 0) L.push({ name: x.name, color: x.color, th: x.th * f }); });
    if (b >= 4) barrier.forEach((x) => L.push(x));
    if (b === 4 && seed) L.push({ name: seed.name, color: seed.color, th: seed.th * work });
    if (b >= 5 && seed) L.push(seed);
    return L;
  }
  function flowInset(c, b, work, t, route, box) {
    const [x, y, w, h] = box;
    c.fillStyle = "rgba(0,0,0,0.2)"; rr(c, x, y - 30, w, h + 60, 12); c.fill();
    label(c, "구멍(비아) 단면 확대", x + 12, y - 14, { size: 12, color: C.faint });
    trench(c, { depth: 1.5, oxideAtBottom: b < 2 ? 1 : b === 2 ? 1 - work : 0, layers: flowLayers(b, work, route), color: C.metal }, [x + 12, y + 6, w - 24, h - 24]);
    if (b === 1) {          // 디개스: 수분이 빠져나감
      for (let i = 0; i < 10; i++) {
        const per = 1.4, q = ((t + R(i + 700) * per) % per) / per;
        dot(c, x + 30 + R(i + 720) * (w - 60), y + h - 40 - q * (h - 30), 3, C.ion);
      }
      label(c, "수분·기체가 빠져나감", x + w / 2, y + h + 14, { size: 12.5, align: "center", weight: 700 });
    } else if (b === 2) {
      label(c, "바닥의 얇은 산화막을 Ar⁺로 걷어 냄", x + w / 2, y + h + 14, { size: 12.5, align: "center", weight: 700 });
      for (let i = 0; i < 6; i++) {
        const per = 0.9, q = ((t + R(i + 760) * per) % per) / per;
        dot(c, x + w / 2 + (R(i + 780) - 0.5) * 30, y + 10 + q * (h * 0.62), 3.4, C.ion);
      }
    } else {
      const msg = [route === "w" ? "W 콘택 구멍 (텅스텐 채울 자리)" : "Cu 배선 구멍 (구리 채울 자리)", "", "",
        route === "w" ? "Ti → TiN: 붙임층 + 배리어" : "TaN → Ta: 구리가 퍼지지 않게 막음",
        route === "w" ? "W는 CVD로 채움 (시드 PVD 단계 없음)" : "얇은 Cu 시드: 도금의 시작점",
        route === "w" ? "→ 다음 장비: W CVD로 채우기" : "→ 다음 장비: 전기도금(ECD)으로 채우기"][b];
      label(c, msg, x + w / 2, y + h + 14, { size: 12.5, align: "center", weight: 700 });
    }
  }

  // =============================================================
  // 공정변수 (2026-12-03): 변수 하나를 낮게 → 높게 천천히 바꾸는 장면 + 오른쪽 "막이 어떻게" 막대
  //   위: 손잡이 게이지(지금 값) · 왼쪽: 그 변수가 바꾸는 모습 · 오른쪽: 결과 막대(가운데 = 보통, 숫자 없음)
  // =============================================================
  // 손잡이 게이지: lo ── ● ── hi
  function gauge(c, x, lo, hi) {
    const L = 170, Rr = 430, y = 50;
    label(c, lo, L - 10, y, { size: 12, align: "right", color: C.faint });
    label(c, hi, Rr + 10, y, { size: 12, color: C.faint });
    c.strokeStyle = C.line; c.lineWidth = 4; c.lineCap = "round";
    c.beginPath(); c.moveTo(L, y); c.lineTo(Rr, y); c.stroke();
    c.strokeStyle = C.accent; c.beginPath(); c.moveTo(L, y); c.lineTo(L + (Rr - L) * x, y); c.stroke();
    dot(c, L + (Rr - L) * x, y, 7, C.bright);
    c.lineCap = "butt";
  }
  // 결과 막대: [{ name, v(-1~1, null = 조건 따라 달라짐), neg, pos }]
  function bars(c, list) {
    const X = 376, W2 = 216, top = 74, H2 = 358;
    c.fillStyle = "rgba(0,0,0,0.2)"; rr(c, X, top, W2, H2, 12); c.fill();
    label(c, "막이 어떻게", X + 14, top + 18, { size: 12, color: C.faint, weight: 700 });
    const step = (H2 - 40) / list.length, bl = X + 16, br = X + W2 - 16, mid = (bl + br) / 2;
    list.forEach((b, i) => {
      const y0 = top + 36 + i * step;
      label(c, b.name, bl, y0 + 10, { size: 13.5, weight: 700 });
      c.fillStyle = C.line; rr(c, bl, y0 + 26, br - bl, 8, 4); c.fill();
      c.fillStyle = C.faint; c.fillRect(mid - 1, y0 + 22, 2, 16);
      const lean = b.v == null ? 0 : b.v;
      if (b.v == null) {
        c.save(); c.setLineDash([4, 4]); c.strokeStyle = C.faint; c.lineWidth = 2;
        c.beginPath(); c.moveTo(mid - 40, y0 + 30); c.lineTo(mid + 40, y0 + 30); c.stroke(); c.restore();
      } else if (Math.abs(lean) > 0.02) {
        c.fillStyle = C.accent;
        const w = (br - bl) / 2 * clamp(Math.abs(lean), 0, 1);
        rr(c, lean > 0 ? mid : mid - w, y0 + 26, w, 8, 4); c.fill();
      }
      const lo = b.v != null && lean < -0.2, hi = b.v != null && lean > 0.2;
      if (b.v == null) label(c, b.vague || "조건 따라 달라짐", mid, y0 + 50, { size: 12, align: "center", color: C.ink, weight: 700 });
      else {
        label(c, b.neg, bl, y0 + 50, { size: 12, color: lo ? C.ink : C.faint, weight: lo ? 800 : 500 });
        label(c, b.pos, br, y0 + 50, { size: 12, align: "right", color: hi ? C.ink : C.faint, weight: hi ? 800 : 500 });
      }
    });
  }
  // 줄인 챔버 단면 (왼쪽 칸에 넣을 때)
  function chamberAt(c, o, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); chamber(c, o); c.restore(); }
  // 낮게 → 높게: 앞 70% 동안 천천히 올라가고 나머지는 높은 쪽에 머묾
  const sweep = (t, T) => ease(t / (T * 0.7));

  // 결정립 단면 (기판 온도): 결정 알갱이 폭이 온도에 따라 커짐
  function grains(c, x, b) {
    const [bx, by, bw, bh] = b, filmH = bh * 0.55, sub = bh * 0.2;
    c.fillStyle = C.wafer; c.fillRect(bx, by + filmH, bw, sub);
    label(c, "웨이퍼", bx + 8, by + filmH + sub / 2, { size: 11.5, color: C.faint });
    c.fillStyle = C.metal; c.fillRect(bx, by, bw, filmH);
    const gw = 10 + 34 * x;           // 결정립 폭
    c.strokeStyle = "rgba(60,40,10,0.55)"; c.lineWidth = 1.4;
    let k = 0;
    for (let gx = bx + gw * (0.4 + R(5) * 0.5); gx < bx + bw - 3; gx += gw * (0.75 + R(k + 30) * 0.5), k++) {
      const wob = (R(k + 60) - 0.5) * gw * 0.35;
      c.beginPath(); c.moveTo(gx, by + filmH); c.lineTo(gx + wob, by + filmH * 0.5); c.lineTo(gx - wob * 0.4, by); c.stroke();
    }
    // 척에서 올라오는 열 (물결 크기 = 온도)
    c.strokeStyle = C.bright; c.lineWidth = 1.6;
    for (let r = 0; r < 2; r++) {
      c.beginPath();
      for (let xx = bx; xx <= bx + bw; xx += 3) c.lineTo(xx, by + filmH + sub + 14 + r * 10 + Math.sin(xx / 9 + r) * (1 + 4 * x));
      c.stroke();
    }
    label(c, "결정립 경계 (선) — 많을수록 전자가 자주 부딪힘", bx + bw / 2, by - 14, { size: 12, align: "center", color: C.faint });
  }

  // 히스테리시스 (질소 비율): 올릴 때 속도가 갑자기 떨어지고, 내릴 때 늦게 회복
  const HY = { up: 0.62, dn: 0.34, hi: 0.86, lo: 0.24 };
  const rateUp = (n) => (n < HY.up ? HY.hi - 0.12 * n : HY.lo - 0.06 * (n - HY.up));
  const rateDn = (n) => (n > HY.dn ? HY.lo - 0.06 * Math.max(0, n - HY.up) : HY.hi - 0.12 * n);
  function hysteresis(c, n, goingUp, b) {
    const [bx, by, bw, bh] = b;
    const px = (v) => bx + 30 + v * (bw - 44), py = (r) => by + bh - 26 - r * (bh - 46);
    c.strokeStyle = C.faint; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(px(0), py(1.02)); c.lineTo(px(0), py(0)); c.lineTo(px(1.02), py(0)); c.stroke();
    label(c, "증착 속도", px(0) - 4, by + 8, { size: 12, color: C.faint });
    label(c, "질소 유량 →", px(1), py(0) + 16, { size: 12, align: "right", color: C.faint });
    const curve = (f, from, to, dash) => {
      c.save(); if (dash) c.setLineDash([6, 5]);
      c.strokeStyle = C.ink; c.globalAlpha = 0.75; c.lineWidth = 2;
      c.beginPath();
      for (let v = from; v <= to + 1e-6; v += 0.01) c.lineTo(px(v), py(f(v)));
      c.stroke(); c.restore();
    };
    curve(rateUp, 0, 1, false);
    curve(rateDn, 0, 1, true);
    label(c, "올릴 때", px(0.42), py(rateUp(0.42)) - 14, { size: 12, align: "center", weight: 700 });
    label(c, "내릴 때 (점선)", px(0.5), py(HY.lo) + 16, { size: 12, align: "center", color: C.faint });
    const r = goingUp ? rateUp(n) : rateDn(n);
    dot(c, px(n), py(r), 7, C.bright);
    return r;
  }

  // 균일도 (거리·자석 회전·타깃 수명): 옆에서 본 타깃·웨이퍼 + 위에서 본 두께 지도
  function uniformScene(c, o, t) {
    // 옆 그림 (x 16~196)
    const TL = 24, TR = 188, TY = 96, wy = 170 + 110 * o.dist;
    const shift = o.rot ? Math.sin(t * 2.2) * 18 : -14;      // 회전하면 자석이 오가며 깎이는 자리가 퍼짐
    [[54, C.ms], [98, C.mn], [142, C.ms]].forEach(([x, col]) => { c.fillStyle = col; rr(c, x + shift * 0.5 - 9, TY - 26, 18, 16, 3); c.fill(); });
    c.fillStyle = C.target; c.beginPath(); c.moveTo(TL, TY); c.lineTo(TR, TY); c.lineTo(TR, TY + 14);
    for (let x = TR; x >= TL; x -= 3) {
      const g1 = Math.exp(-Math.pow((x - 76 - (o.rot ? 0 : shift * 0.5)) / (o.rot ? 22 : 12), 2)), g2 = Math.exp(-Math.pow((x - 120 - (o.rot ? 0 : shift * 0.5)) / (o.rot ? 22 : 12), 2));
      c.lineTo(x, TY + 14 - (2 + 10 * o.life) * (g1 + g2));
    }
    c.closePath(); c.fill();
    label(c, "타깃", TL, TY - 38, { size: 12, color: C.faint });
    c.fillStyle = C.wafer; c.fillRect(TL + 14, wy, TR - TL - 28, 7);
    label(c, "웨이퍼", TL + 14, wy + 20, { size: 12, color: C.faint });
    // 원자 길 (침식 자리에서 퍼져 나옴)
    c.save(); c.beginPath(); c.rect(TL - 8, TY, TR - TL + 16, 300); c.clip();       // 옆 그림 칸 밖으로 나가지 않게
    c.strokeStyle = C.metal; c.globalAlpha = 0.35; c.lineWidth = 1.2;
    [76, 120].forEach((sx0) => { for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(sx0, TY + 12); c.lineTo(sx0 + k * 26 * (wy - TY) / 120, wy); c.stroke(); } });
    c.restore();
    // 두께 지도 (위에서 본 웨이퍼, 가운데 (282, 230) 반지름 70)
    const cx = 282, cy = 236, rad = 72, n = 22, cell = (rad * 2) / n;
    const prof = (u, v) => {     // u,v: -1~1 웨이퍼 위 자리 → 상대 두께
      const r = Math.hypot(u, v);
      const ring = Math.exp(-Math.pow((r - 0.55) / (0.25 + 0.55 * o.dist), 2));          // 가까우면 고리 모양이 그대로 찍힘
      const center = 1 - 0.35 * r * r;
      let th = (1 - o.dist) * (0.55 + 0.45 * ring) + o.dist * center;
      th -= 0.25 * o.life * r * r;                                                        // 많이 닳으면 가장자리가 더 얇아지는 경향(개념)
      if (!o.rot) th += 0.28 * u;                                                         // 회전이 멈추면 한쪽으로 치우침
      return th;
    };
    c.save(); c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI * 2); c.clip();           // 칸 가장자리를 둥근 웨이퍼 모양으로
    c.fillStyle = C.metal;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const u = (i + 0.5) / n * 2 - 1, v = (j + 0.5) / n * 2 - 1;
      if (u * u + v * v > 1.2) continue;
      c.globalAlpha = clamp(0.15 + 0.85 * (prof(u, v) - 0.3) / 0.9, 0.08, 1);
      c.fillRect(cx - rad + i * cell, cy - rad + j * cell, cell + 0.6, cell + 0.6);
    }
    c.restore();
    c.strokeStyle = C.line; c.lineWidth = 1.4; c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI * 2); c.stroke();
    label(c, "위에서 본 두께 (진할수록 두꺼움)", cx, cy + rad + 18, { size: 12, align: "center", color: C.faint });
  }

  // 단계마다 [게이지 왼쪽, 오른쪽] 글자
  const PARAMS = {
    total: (b) => [7, 7, 7, 10, 12, 7][b] || 7,
    draw(c, b, t, T) {
      if (b === 0) {        // 타깃 전력
        const x = sweep(t, T);
        gauge(c, x, "낮게", "높게");
        label(c, "타깃 전력을 올리면", 300, 22, { size: 14, align: "center", weight: 700 });
        chamberAt(c, { t, neg: true, plasma: 0.35 + 0.65 * x, mag: 1, rot: t * 0.9, arCount: 8, ions: Math.round(3 + 10 * x), electrons: Math.round(6 + 6 * x),
          atoms: Math.round(4 + 20 * x), spread: 0.9, erosion: 0.6, film: clamp(0.15 + 0.85 * x, 0, 1), hot: x }, 6, 84, 0.6);
        label(c, "타깃이 붉을수록 뜨거움", 186, 360, { size: 12, align: "center", color: C.faint });
        bars(c, [
          { name: "증착 속도", v: 2 * x - 1, neg: "느림", pos: "빠름" },
          { name: "타깃 온도·소모", v: 2 * x - 1, neg: "적음", pos: "큼" },
          { name: "막 응력", v: null, vague: "달라짐 (조건 따라)" },
          { name: "아크 위험", v: 1.4 * x - 0.7, neg: "적음", pos: "커짐" }
        ]);
      } else if (b === 1) { // Ar 압력
        const x = sweep(t, T);
        gauge(c, x, "낮게", "높게");
        label(c, "아르곤 압력을 올리면", 300, 22, { size: 14, align: "center", weight: 700 });
        chamberAt(c, { t, neg: true, plasma: 1, mag: 1, rot: t * 0.9, arCount: Math.round(6 + 26 * x), ions: 9, electrons: 9, atoms: Math.round(18 - 6 * x),
          spread: 0.6 + 0.9 * x, scatter: 1.4 * x, erosion: 0.6, film: 0.4 }, 30, 68, 0.5);
        trench(c, { t, top: 0.9 - 0.3 * x, side: 0.26 + 0.12 * x, bottom: 0.55 - 0.38 * x, over: 0.45 + 0.45 * x, depth: 1.5, arrive: 10, spread: 0.4 + 1.2 * x }, [30, 286, 310, 150]);
        bars(c, [
          { name: "직진성", v: 1 - 2 * x, neg: "흩어짐", pos: "곧게" },
          { name: "바닥 피복", v: 0.8 - 1.6 * x, neg: "나쁨", pos: "좋음" },
          { name: "증착 속도", v: 0.6 - 1.2 * x, neg: "느림", pos: "빠름" },
          { name: "막 밀도", v: 0.6 - 1.2 * x, neg: "성김", pos: "치밀" }
        ]);
      } else if (b === 2) { // 기판 온도
        const x = sweep(t, T);
        gauge(c, x, "낮게", "높게");
        label(c, "기판 온도를 올리면", 300, 22, { size: 14, align: "center", weight: 700 });
        grains(c, x, [24, 130, 330, 220]);
        bars(c, [
          { name: "결정립 크기", v: 2 * x - 1, neg: "작음", pos: "큼" },
          { name: "비저항", v: 1 - 2 * x, neg: "낮음", pos: "높음" },
          { name: "막 밀도", v: 1.4 * x - 0.7, neg: "성김", pos: "치밀" },
          { name: "막 응력", v: null, vague: "달라짐 (조건 따라)" }
        ]);
      } else if (b === 3) { // 질소 비율 — 올렸다가 다시 내림
        const half = T / 2, up = t < half, n = up ? ease(t / (half * 0.9)) : 1 - ease((t - half) / (half * 0.9));
        gauge(c, n, "적게", "많이");
        label(c, up ? "질소를 늘리는 중" : "질소를 줄이는 중 — 속도가 늦게 돌아옴", 300, 22, { size: 14, align: "center", weight: 700 });
        const r = hysteresis(c, n, up, [14, 76, 346, 250]);
        const poison = clamp((HY.hi - r) / (HY.hi - HY.lo), 0, 1);
        // 타깃 표면 띠: 금속 → 질화(포이즈닝)
        c.fillStyle = C.target; rr(c, 44, 352, 290, 18, 4); c.fill();
        c.fillStyle = C.n; c.globalAlpha = 0.85 * poison; rr(c, 44, 352, 290, 18, 4); c.fill(); c.globalAlpha = 1;
        label(c, poison > 0.5 ? "타깃 표면이 질화막으로 덮임 (포이즈닝)" : "타깃 표면이 금속 상태", 189, 388, { size: 12.5, align: "center", weight: 700 });
        label(c, "타깃 표면", 44, 340, { size: 11.5, color: C.faint });
        bars(c, [
          { name: "막 조성", v: 2 * n - 1, neg: "금속 많음", pos: "질소 많음" },
          { name: "증착 속도", v: (r - 0.55) / 0.31, neg: "느림", pos: "빠름" },
          { name: "타깃 표면", v: 2 * poison - 1, neg: "금속", pos: "질화됨" },
          { name: "아크 위험", v: 1.2 * poison - 0.6, neg: "적음", pos: "커짐" }
        ]);
      } else if (b === 4) { // 균일도: 거리 → 자석 회전 → 타깃 수명 (세 장면을 이어서)
        const P = T / 3, k = Math.min(2, Math.floor(t / P)), lt = t - k * P, x = ease(lt / (P * 0.7));
        const o = k === 0 ? { dist: x, rot: true, life: 0.2 } : k === 1 ? { dist: 0.5, rot: x > 0.5, life: 0.2 } : { dist: 0.5, rot: true, life: x };
        const G2 = [["가까이", "멀리"], ["멈춤", "고르게 회전"], ["새 타깃", "많이 닳음"]][k];
        gauge(c, k === 1 ? (o.rot ? 1 : 0) : x, G2[0], G2[1]);
        label(c, ["타깃-웨이퍼 거리를 멀리하면", "자석 회전이 멈추면 / 돌면", "타깃이 닳아 가면"][k], 300, 22, { size: 14, align: "center", weight: 700 });
        uniformScene(c, o, t);
        bars(c, [
          { name: "두께 균일도", v: k === 0 ? null : k === 1 ? (o.rot ? 0.6 : -0.9) : 0.5 - 1.3 * x, neg: "나쁨", pos: "좋음", vague: "모양이 달라짐" },
          { name: "증착 속도", v: k === 0 ? 0.7 - 1.4 * x : k === 2 ? null : 0, neg: "느림", pos: "빠름", vague: "서서히 변함" },
          { name: "타깃 사용량", v: k === 2 ? 2 * x - 1 : k === 1 ? (o.rot ? 0.5 : -0.6) : 0, neg: k === 1 ? "한 자리만" : "적음", pos: k === 1 ? "고르게" : "많음" }
        ]);
      } else {              // 기판 바이어스
        const x = sweep(t, T);
        gauge(c, x, "끔", "높게");
        label(c, "기판 바이어스를 올리면", 300, 22, { size: 14, align: "center", weight: 700 });
        const tr = trench(c, { t, top: 0.85 - 0.15 * x, side: 0.3 + 0.12 * x, bottom: 0.3 + 0.45 * x, over: 0.85 - 0.6 * x, depth: 1.7, arrive: 9, spread: 0.7 }, [20, 76, 340, 330]);
        // 웨이퍼로 끌려오는 이온 (곧게 아래로) + 입구에서 다시 떨어져 바닥으로 가는 원자
        const ni = Math.round(1 + 9 * x);
        for (let i = 0; i < ni; i++) {
          const per = 0.9, p = ((t + R(i + 500) * per) % per) / per, xx = 40 + R(i + 520) * 300;
          dot(c, xx, 80 + p * (tr.surf - 90), 3.4, C.ion);
          label(c, "+", xx, 80 + p * (tr.surf - 90) - 0.5, { size: 8, weight: 800, align: "center", color: "#08213A" });
        }
        if (x > 0.25) {
          for (let i = 0; i < 4; i++) {
            const per = 1.2, p = ((t + R(i + 560) * per) % per) / per, side = i % 2 ? 1 : -1;
            const sx0 = side < 0 ? tr.gl + 4 : tr.gr - 4;
            dot(c, sx0 - side * p * (tr.gr - tr.gl) * 0.35, tr.surf + p * (tr.bot - tr.surf - 8), 3, C.metal);
          }
          label(c, "입구 막을 떼어 바닥으로", (tr.gl + tr.gr) / 2, tr.bot + 18, { size: 12, align: "center", weight: 700 });
        }
        bars(c, [
          { name: "막 밀도", v: 2 * x - 1, neg: "성김", pos: "치밀" },
          { name: "바닥 피복", v: 2 * x - 1, neg: "나쁨", pos: "좋음" },
          { name: "막 응력", v: 2 * x - 1, neg: "인장 쪽", pos: "압축 쪽" },
          { name: "증착 속도", v: 0.4 - 0.8 * x, neg: "느림", pos: "빠름" }
        ]);
      }
    }
  };

  // 공정변수 맨 아래 조작 그림의 미션 (param-lab.js 상태를 읽기만 함, ALD와 같은 방식)
  function setupParamMissions(box) {
    const lab = document.querySelector("[data-param-lab]");
    if (!lab) return;
    const done = new Set();
    const lv = (id) => +((lab.querySelector(`[data-var="${id}"]`) || {}).dataset || {}).level || 0;
    function check() {
      const ids = ["power", "press", "temp", "n2", "dist", "bias"], L = {};
      ids.forEach((id) => { L[id] = lv(id); });
      const changed = ids.filter((id) => L[id]).length;
      if (L.power === 1 && changed === 1) done.add("power");
      if (L.n2 === 1) done.add("poison");
      if (changed >= 2 && lab.querySelector('[data-state="mixed"]')) done.add("mix");
      box.querySelectorAll("[data-m]").forEach((li) => li.classList.toggle("is-done", done.has(li.dataset.m)));
      box.querySelector("[data-done]").textContent = String(done.size);
    }
    lab.addEventListener("click", () => setTimeout(check, 0));
    lab.addEventListener("keydown", () => setTimeout(check, 0));
  }

  const SCENES = { principle: PRINCIPLE, hardware: HARDWARE, flow: FLOW, parameters: PARAMS };

  // =============================================================
  // 스크롤 단계 체험 연결
  // =============================================================
  function mountStory(root, S) {
    const box = E.$("[data-sx-svg]", root), nameEl = E.$("[data-sx-name]", root), descEl = E.$("[data-sx-desc]", root);
    const steps = E.$$("[data-beat]", root);
    const F = make(box);
    let curB = 0, curT = 0;
    const paint = (b, t) => { const c = begin(F); S.draw(c, b, t, S.total(b), root.dataset.route); };
    F.redraw = () => paint(curB, curT);
    E.story(root, {
      total: S.total,
      draw: (b, t) => {
        curB = b; curT = t;
        const now = performance.now();
        if (t > 0 && now - F.last < 33) return;     // 30장/초 제한
        F.last = now;
        paint(b, t);
      },
      onActivate: (b) => {
        const st = steps[b];
        if (nameEl) nameEl.textContent = st ? E.$("h3", st).textContent : "";
        if (descEl) descEl.textContent = st && st.dataset.cap ? st.dataset.cap : "";
      }
    });
  }
  function mountStill(root, S) {
    E.still(root, (st, b, fig) => {
      const box = document.createElement("div");
      box.className = "sx-svg-box pv-cv";
      fig.appendChild(box);
      const F = make(box);
      F.redraw = () => { const T = S.total(b); S.draw(begin(F), b, T * 0.9, T, root.dataset.route); };
      F.redraw();
    });
  }

  // =============================================================
  // 맨 아래 실험 ① 원리: 조건 바꿔 스퍼터해 보기
  // =============================================================
  function mountPrincipleBench(el) {
    const view = E.$("[data-pv-view]", el), out = E.$("[data-pv-verdict]", el);
    const F = make(view);
    const st = { press: 1, mag: true, n2: 0, deep: false };
    let film = 1, anim = 0;
    const model = () => {
      const spread = [0.25, 0.55, 0.95][st.press];
      let rate = (st.mag ? 1 : 0.45) * [1, 0.85, 0.6][st.press] * [1, 0.85, 0.5][st.n2];
      const weak = !st.mag && st.press === 0;
      if (weak) rate = 0.12;
      const ar = st.deep ? 2.1 : 1.2;
      const bottom = clamp((0.3 + 0.35 * spread) / (ar * 0.75), 0.08, 0.7);
      const side = clamp(0.22 + 0.2 * spread, 0.1, 0.5) / (st.deep ? 1.25 : 1);
      const over = clamp((0.85 - 0.35 * spread) * (st.deep ? 1.15 : 0.7), 0.2, 1);
      return { spread, rate, weak, ar, bottom, side, over };
    };
    function paint() {
      const m = model(), c = begin(F);
      trench(c, { top: film * (0.35 + 0.65 * m.rate), side: m.side, bottom: m.bottom, over: m.over, depth: m.ar, color: st.n2 ? C.tin : C.metal,
        arrive: anim ? Math.round(14 * m.rate) : 0, spread: m.spread * 1.4, t: performance.now() / 1000 }, [40, 30, 520, 390]);
      E.$$("[data-meter]", el).forEach((mt) => {
        const v = { rate: m.rate, bottom: m.bottom / 0.7, over: m.over }[mt.dataset.meter];
        mt.style.setProperty("--v", clamp(v, 0.04, 1).toFixed(2));
      });
    }
    function verdict() {
      const m = model(), say = [];
      if (m.weak) say.push("자석 없이 압력까지 낮으면 전자를 붙잡을 것이 없어 플라즈마가 약해지고 증착이 거의 안 됩니다 [검증 필요].");
      else if (!st.mag) say.push("자석을 끄면 이온이 줄어 증착이 느려집니다.");
      if (st.press === 2) say.push("압력이 높으면 원자가 아르곤과 자주 부딪혀 여러 방향에서 도착합니다. 옆벽은 조금 나아지지만 속도는 줄어듭니다.");
      if (st.press === 0 && !m.weak) say.push("압력이 낮으면 원자가 곧게 날아가 윗면·입구에 몰립니다.");
      if (st.deep) say.push("구멍이 깊으면 바닥까지 가는 원자가 적고, 입구가 먼저 막히듯 튀어나옵니다(오버행).");
      if (st.n2 === 1) say.push("질소를 넣으니 막이 금빛 TiN이 됩니다.");
      if (st.n2 === 2) say.push("질소가 많으면 타깃 표면까지 질화돼 증착이 크게 느려질 수 있습니다 [검증 필요].");
      if (!say.length) say.push("처음 조건: 자석을 켜고 보통 압력에서 금속 막을 쌓았습니다. 윗면은 두껍고 옆벽·바닥은 얇습니다.");
      out.innerHTML = say.join(" ").replace(/\[검증 필요\]/g, '<span class="verify-tag">검증 필요</span>');
      // 미션
      const done = { mag: !st.mag, deep: st.deep && m.over > 0.6, n2: st.n2 > 0 };
      E.$$("[data-m]", el).forEach((li) => { if (done[li.dataset.m]) li.classList.add("is-done"); });
      const cnt = E.$("[data-done]", el); if (cnt) cnt.textContent = E.$$("[data-m].is-done", el).length;
    }
    function run() {
      verdict();
      if (E.isStill()) { film = 1; paint(); return; }
      const t0 = performance.now();
      film = 0; anim = 1;
      (function step(now) {
        film = clamp((now - t0) / 1600, 0, 1);
        paint();
        if (film < 1) requestAnimationFrame(step); else { anim = 0; paint(); }
      })(t0);
    }
    el.addEventListener("change", (e) => {
      const k = e.target.closest("[data-k]");
      if (!k) return;
      const v = e.detail ? e.detail.value : e.target.value;
      if (k.dataset.k === "mag") st.mag = !!(e.detail && e.detail.checked);
      else if (k.dataset.k === "deep") st.deep = v === "deep";
      else st[k.dataset.k] = +v;
      run();
    });
    const reset = E.$("[data-reset]", el);
    if (reset) reset.addEventListener("click", () => window.location.reload());
    F.redraw = paint;
    paint(); verdict();
  }

  // ② 장비 구성: DC와 RF 비교 (금속 타깃 / 절연 타깃)
  function mountHardwareBench(el) {
    const view = E.$("[data-pv-view]", el), out = E.$("[data-pv-verdict]", el);
    const F = make(view);
    let mode = "metal-dc", on = false;
    const TXT = {
      "metal-dc": "금속 타깃 + DC: 전기가 통해 이온이 가져온 양전하가 빠져나갑니다. 플라즈마가 계속 켜져 있고 원자가 꾸준히 떨어집니다.",
      "ins-dc": "절연 타깃 + DC: 양전하가 타깃 표면에 쌓여 빠져나가지 못하고, 다음 이온을 밀어냅니다. 스퍼터가 금방 약해집니다.",
      "ins-rf": "절연 타깃 + RF: 전극의 +/−를 아주 빠르게 바꿔 쌓인 양전하를 전자가 중화합니다. 절연체도 스퍼터할 수 있지만 RF 전원과 매칭 장치가 더 필요합니다."
    };
    const visible = () => !el.hasAttribute("data-offscreen");
    E.pauseOffscreen(el, () => {});
    function paint(t) {
      const c = begin(F);
      const dying = mode === "ins-dc" ? clamp(1 - (t % 6) / 3, 0.08, 1) : 1;
      chamber(c, { t, neg: true, plasma: dying, rf: mode === "ins-rf", arCount: 10, ions: Math.round(9 * dying), electrons: 8, atoms: Math.round(14 * dying), spread: 0.9, film: 0.4,
        filmColor: mode === "metal-dc" ? C.metal : C.oxide });
      if (mode === "ins-dc") {     // 타깃 표면에 쌓이는 + 전하
        const n = Math.round(clamp((t % 6) / 3, 0, 1) * 12);
        for (let i = 0; i < n; i++) label(c, "+", 140 + i * 28, G.TG_Y + G.TG_H + 8, { size: 15, weight: 800, align: "center", color: C.bright });
      }
      if (mode === "ins-rf") label(c, "+ / − 빠르게 바뀜", 567, 140, { size: 11, align: "center", color: C.bright });
    }
    let t = 0, last = 0;
    function loop(now) {
      if (!on) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; t += dt;
      if (visible()) paint(t);
      requestAnimationFrame(loop);
    }
    el.addEventListener("change", (e) => {
      if (!e.detail || !e.detail.value) return;
      mode = e.detail.value; t = 0; out.textContent = TXT[mode]; paint(E.isStill() ? 4 : 0);
    });
    out.textContent = TXT[mode];
    F.redraw = () => paint(E.isStill() ? 4 : t);
    paint(E.isStill() ? 4 : 0);
    if (!E.isStill()) { on = true; requestAnimationFrame(loop); }
  }

  // ③ 공정 흐름: 막 종류(Cu 배선 / W 콘택) + 단계 건너뛰기
  function mountFlowBench(el, storyRoot) {
    const view = E.$("[data-pv-view]", el), out = E.$("[data-pv-verdict]", el);
    const F = make(view);
    const st = { route: "cu", skipDegas: false, skipPre: false };
    function paint() {
      const c = begin(F);
      trench(c, { depth: 1.5, oxideAtBottom: st.skipPre ? 1 : 0, layers: flowLayers(5, 1, st.route) }, [60, 50, 480, 330]);
      if (st.skipDegas) for (let i = 0; i < 9; i++) dot(c, 120 + R(i + 900) * 360, 70 + R(i + 920) * 40, 4, C.ion);
      label(c, st.route === "w" ? "Ti/TiN 라이너 → 다음: W CVD" : "TaN/Ta 배리어 + Cu 시드 → 다음: 전기도금", 300, 24, { size: 14, align: "center", weight: 700 });
    }
    function verdict() {
      const say = [st.route === "w"
        ? "W 콘택: Ti가 바닥과 붙고 접촉 저항을 낮추며, TiN이 W 원료 가스(WF₆)의 불소가 아래를 공격하지 않게 막습니다. 구멍은 W CVD로 채웁니다."
        : "Cu 배선: TaN/Ta 배리어가 구리가 절연막·실리콘으로 퍼지는 것을 막고, 얇은 Cu 시드가 전기도금의 시작점이 됩니다."];
      if (st.skipDegas) say.push("디개스를 건너뛰면 남은 수분·기체가 증착 중에 나와 막이 잘 붙지 않거나 불순물이 섞일 수 있습니다 [검증 필요].");
      if (st.skipPre) say.push("프리클린을 건너뛰면 바닥에 얇은 산화막(흰 줄)이 남아 아래 금속과의 접촉 저항이 커질 수 있습니다 [검증 필요].");
      out.innerHTML = say.join(" ").replace(/\[검증 필요\]/g, '<span class="verify-tag">검증 필요</span>');
    }
    el.addEventListener("change", (e) => {
      const k = e.target.closest("[data-k]");
      if (!k) return;
      if (k.dataset.k === "route") { st.route = e.detail.value; if (storyRoot) { storyRoot.dataset.route = st.route; } }
      if (k.dataset.k === "degas") st.skipDegas = !!e.detail.checked;
      if (k.dataset.k === "pre") st.skipPre = !!e.detail.checked;
      paint(); verdict();
    });
    F.redraw = paint;
    paint(); verdict();
  }

  // =============================================================
  // 시작
  // =============================================================
  function start() {
    readColors();
    const S = SCENES[SECTION];
    const root = E.$("[data-sx]");
    if (S && root) { if (E.isStill()) mountStill(root, S); else mountStory(root, S); }
    const bench = E.$("[data-pv-bench]");
    if (bench) {
      if (window.UI && UI.controls && UI.controls.init) UI.controls.init(bench);
      if (SECTION === "principle") mountPrincipleBench(bench);
      if (SECTION === "hardware") mountHardwareBench(bench);
      if (SECTION === "flow") mountFlowBench(bench, root);
    }
    document.querySelectorAll("[data-pl-missions]").forEach(setupParamMissions);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
})();
