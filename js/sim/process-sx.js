// =============================================================
// 반도체 8대 공정 페이지 (process/index.html) — 2026-12-02
//
// 하는 일
//   ① 스크롤 단계 체험: 웨이퍼 단면 하나가 단계마다 바뀜. 앞 단계 결과는 다 된 모습으로 남고, 지금 단계만 반복 재생
//      단계 전환·반복 시계·화면 밖 정지는 공용 엔진 js/sim/sx-engine.js(SxEngine.story)가 맡음
//   ② 5단계(증착·이온주입) 카드가 켜지면 스포트라이트(.pr-band.is-spot → 덮개 투명도만 바뀜, filter 안 씀)
//   ③ 스텝퍼(1~8) 누르면 그 단계 카드로 스크롤
//   ④ "증착이 만드는 층": 칩 단면의 증착 층을 하나씩 켬 (화면에 보일 때만), 층 이름 누르면 그 층만
//   움직임 줄이기·?still=1 → 단계마다 다 된 모습의 정지 그림 + 칩 층 모두 켬
//
// 성능: 그림 요소는 처음 한 번만 만들고, 매 프레임에는 바뀐 opacity·transform만 씀(아래 set). 레이아웃 읽기 없음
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
    "높은 온도에서 산소를 만나 표면에 산화막(모래색)이 자랍니다.",
    "감광액(호박색)을 바르고 마스크 틈으로 빛을 쬐면, 빛 받은 곳이 녹아 나갑니다.",
    "감광액이 없는 곳의 산화막을 깎고, 남은 감광액을 벗겨 냅니다.",
    ["① 증착: 얇은 막과 게이트(하늘색)를 위에 얹습니다.", "② 이온주입: 게이트 양옆에 이온을 박아 전기 성질을 바꿉니다."],
    "절연막(하늘색)을 덮고 구멍을 금속으로 채운 뒤, 연마해 평평하게 하고 배선을 올립니다.",
    "바늘을 패드에 대고 전기 신호를 넣어 좋은 칩인지 가립니다.",
    "칩을 바깥 단자와 금속 선으로 잇고 수지로 감쌉니다."
  ];
  const TOTAL = [4.6, 4.6, 6.4, 5.8, 7.6, 7.6, 5.0, 5.2];   // 단계별 한 바퀴(초) — 끝에 잠깐 멈춤 포함

  // ---------------- 그림 만들기 (viewBox 640×380) ----------------
  const NS = "http://www.w3.org/2000/svg";
  function mk(svg, tag, cls, a) {
    const el = document.createElementNS(NS, tag);
    el.setAttribute("class", cls);
    for (const k in a) el.setAttribute(k, a[k]);
    svg.appendChild(el);
    return el;
  }
  const R = (x, y, w, h) => ({ x, y, width: w, height: h });

  // 그림 하나 = 요소 묶음. 쌓이는 순서대로 만듦(뒤 → 앞)
  function build() {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 28 640 352");   // 위쪽 빈칸을 잘라 냄 (바늘 팔이 y 40에서 시작)
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "웨이퍼 단면 개념도. 단계가 지날수록 산화막, 감광액 무늬, 증착 막, 배선이 차례로 쌓인다.");
    const g = {};
    g.mold = mk(svg, "rect", "px-mold", { x: 30, y: 96, width: 580, height: 280, rx: 18 });
    g.leadL = mk(svg, "rect", "px-lead", R(4, 346, 52, 12));
    g.leadR = mk(svg, "rect", "px-lead", R(584, 346, 52, 12));
    g.sub = mk(svg, "rect", "px-sub", R(60, 250, 520, 110));
    g.polish = mk(svg, "rect", "px-polish", R(60, 246, 70, 6));
    g.dopL = mk(svg, "rect", "px-dop", R(258, 250, 34, 18));
    g.dopR = mk(svg, "rect", "px-dop", R(348, 250, 34, 18));
    g.oxL = mk(svg, "rect", "px-ox", R(60, 234, 196, 16));
    g.oxM = mk(svg, "rect", "px-ox", R(256, 234, 128, 16));
    g.oxR = mk(svg, "rect", "px-ox", R(384, 234, 196, 16));
    g.o2 = [150, 320, 490].map((x) => mk(svg, "circle", "px-o2", { cx: x, cy: 180, r: 5 }));
    g.resL = mk(svg, "rect", "px-res", R(60, 218, 196, 16));
    g.resM = mk(svg, "rect", "px-res", R(256, 218, 128, 16));
    g.resR = mk(svg, "rect", "px-res", R(384, 218, 196, 16));
    g.exp = mk(svg, "rect", "px-exp", R(256, 218, 128, 16));
    g.light = mk(svg, "path", "px-light", { d: "M256 112 H384 L384 218 H256 Z" });
    g.maskL = mk(svg, "rect", "px-mask", R(60, 100, 196, 12));
    g.maskR = mk(svg, "rect", "px-mask", R(384, 100, 196, 12));
    g.ions = [282, 320, 358].map((x) => mk(svg, "rect", "px-ion", { x: x - 2, y: 140, width: 4, height: 16, rx: 2 }));
    // 증착: 얇은 막 + 게이트, 위에서 내려오는 원료 알갱이
    g.gox = mk(svg, "rect", "px-dep", R(292, 244, 56, 6));
    g.gate = mk(svg, "rect", "px-gate", R(298, 204, 44, 40));
    g.gas = [290, 320, 350].map((x) => mk(svg, "circle", "px-gas", { cx: x, cy: 150, r: 4.5 }));
    g.imp = [274, 280, 360, 366].map((x) => mk(svg, "circle", "px-imp", { cx: x, cy: 150, r: 3.5 }));
    // 금속 배선: 절연막(ILD) · 플러그 · 연마 패드 · 구리 배선
    g.ild = mk(svg, "rect", "px-ild", R(60, 150, 520, 100));
    g.plugL = mk(svg, "rect", "px-plug", R(266, 150, 14, 100));
    g.plugR = mk(svg, "rect", "px-plug", R(360, 150, 14, 100));
    g.cmp = mk(svg, "rect", "px-cmp", R(60, 134, 110, 12));
    g.metL = mk(svg, "rect", "px-met", R(230, 134, 80, 16));
    g.metR = mk(svg, "rect", "px-met", R(330, 134, 80, 16));
    // EDS: 바늘 + 양품 표시
    g.probe = mk(svg, "g", "px-probe-g", {});
    mk(g.probe, "rect", "px-probe-arm", R(150, 40, 130, 10));
    mk(g.probe, "path", "px-probe", { d: "M276 50 L270 132" });
    g.ok = mk(svg, "circle", "px-ok", { cx: 470, cy: 72, r: 9 });
    g.okT = mk(svg, "text", "px-ok-t", { x: 486, y: 78 });
    g.okT.textContent = "양품";
    // 패키징: 연결선
    g.wireL = mk(svg, "path", "px-wire", { d: "M262 136 C200 60 60 120 30 346" });
    g.wireR = mk(svg, "path", "px-wire", { d: "M378 136 C440 60 580 120 610 346" });
    return { svg, g, cache: new Map() };
  }

  // ---------------- 그리기 ----------------
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const ease = (v) => 1 - Math.pow(1 - v, 3);
  const ph = (t, a, d) => ease(clamp01((t - a) / d));        // a초에 시작해 d초 동안 0 → 1
  const loop = (t, a, d, period) => (t < a ? -1 : ((t - a) % period) / d);   // 반복 진행(0~1 구간만 보임)

  // 바뀐 값만 씀 (성능 규칙 ⑤)
  function set(F, el, o, tf) {
    const c = F.cache.get(el) || {};
    const os = o.toFixed(3);
    if (c.o !== os) { el.style.opacity = os; c.o = os; }
    const t = tf || "none";
    if (c.t !== t) { el.style.transform = t; c.t = t; }
    F.cache.set(el, c);
  }
  const sy = (v) => `scaleY(${v.toFixed(3)})`;

  // b = 지금 단계, t = 반복 시간. 각 요소: b가 그 요소의 단계보다 뒤면 "다 된 모습", 같으면 t에 따라 움직임, 앞이면 숨김
  function draw(F, b, t) {
    const g = F.g;
    // 1 웨이퍼 제조
    const p0 = b > 0 ? 1 : ph(t, 0, 1.2);
    set(F, g.sub, p0, b > 0 ? null : `translateY(${((1 - p0) * 40).toFixed(1)}px)`);
    if (b === 0) { const s = ph(t, 1.3, 2.2); set(F, g.polish, s > 0 && s < 1 ? 0.9 : 0, `translateX(${(s * 450).toFixed(1)}px)`); }
    else set(F, g.polish, 0);

    // 2 산화 (가운데 조각은 4단계에서 깎임)
    const p1 = b > 1 ? 1 : b === 1 ? ph(t, 0.6, 2.4) : 0;
    set(F, g.oxL, p1 > 0 ? 1 : 0, sy(Math.max(p1, 0.001)));
    set(F, g.oxR, p1 > 0 ? 1 : 0, sy(Math.max(p1, 0.001)));
    let oxM = p1;
    if (b === 3) oxM = 1 - ph(t, 0.6, 2.4); else if (b > 3) oxM = 0;
    set(F, g.oxM, oxM > 0.002 ? 1 : 0, sy(Math.max(oxM, 0.001)));
    g.o2.forEach((el, i) => {
      if (b !== 1) return set(F, el, 0);
      const q = loop(t, i * 0.3, 1.1, 1.1);
      set(F, el, q >= 0 && q <= 1 && t < 3.2 ? 1 - q * 0.6 : 0, `translateY(${(Math.max(q, 0) * 46).toFixed(1)}px)`);
    });

    // 3 포토: 감광액 바름 → 마스크 → 빛 → 빛 받은 곳이 녹아 나감
    let res = 0, mask = 0, light = 0, exp = 0, resM = 0;
    if (b === 2) {
      res = ph(t, 0.2, 1.0); resM = res;
      mask = ph(t, 1.2, 0.6) * (1 - ph(t, 4.4, 0.5));
      light = t > 1.9 && t < 3.6 ? 0.55 + 0.45 * Math.sin((t - 1.9) * 6) : 0;
      exp = ph(t, 2.0, 1.2) * (1 - ph(t, 3.9, 0.6));
      resM = t > 3.9 ? 1 - ph(t, 3.9, 0.6) : res;
    } else if (b === 3) { res = 1 - ph(t, 3.4, 0.9); }       // 4단계 끝에 감광액 벗김
    set(F, g.resL, res > 0.002 ? 1 : 0, sy(Math.max(res, 0.001)));
    set(F, g.resR, res > 0.002 ? 1 : 0, sy(Math.max(res, 0.001)));
    set(F, g.resM, resM > 0.002 ? 1 : 0, sy(Math.max(resM, 0.001)));
    set(F, g.exp, exp);
    set(F, g.maskL, mask); set(F, g.maskR, mask);
    set(F, g.light, Math.max(light, 0) * mask);

    // 4 식각: 이온이 열린 곳으로 떨어짐 (깎임은 위 oxM)
    g.ions.forEach((el, i) => {
      if (b !== 3 || t > 3.0) return set(F, el, 0);
      const q = loop(t, 0.2 + i * 0.22, 0.6, 0.66);
      set(F, el, q >= 0 && q <= 1 ? 1 : 0, `translateY(${(Math.max(q, 0) * 76).toFixed(1)}px)`);
    });

    // 5 증착 → 이온주입 (게이트를 가림막 삼아 양옆에)
    const pg = b > 4 ? 1 : b === 4 ? ph(t, 0.8, 1.2) : 0;
    const pgate = b > 4 ? 1 : b === 4 ? ph(t, 1.8, 1.6) : 0;
    set(F, g.gox, pg > 0.002 ? 1 : 0, sy(Math.max(pg, 0.001)));
    set(F, g.gate, pgate > 0.002 ? 1 : 0, sy(Math.max(pgate, 0.001)));
    g.gas.forEach((el, i) => {
      if (b !== 4 || t > 3.4) return set(F, el, 0);
      const q = loop(t, 0.1 + i * 0.25, 0.8, 0.8);
      set(F, el, q >= 0 && q <= 1 ? 1 - q * 0.5 : 0, `translateY(${(Math.max(q, 0) * 50).toFixed(1)}px)`);
    });
    g.imp.forEach((el, i) => {
      if (b !== 4 || t < 4.0 || t > 6.0) return set(F, el, 0);
      const q = loop(t, 4.0 + (i % 2) * 0.2, 0.5, 0.55);
      set(F, el, q >= 0 && q <= 1 ? 1 : 0, `translateY(${(Math.max(q, 0) * 104).toFixed(1)}px)`);
    });
    const pd = b > 4 ? 1 : b === 4 ? ph(t, 4.4, 1.6) : 0;
    set(F, g.dopL, pd); set(F, g.dopR, pd);

    // 6 금속 배선: 절연막 → 플러그 채우기 → 연마 → 배선
    const pi = b > 5 ? 1 : b === 5 ? ph(t, 0.3, 1.4) : 0;
    set(F, g.ild, pi > 0.002 ? 1 : 0, sy(Math.max(pi, 0.001)));
    const pp = b > 5 ? 1 : b === 5 ? ph(t, 1.9, 1.4) : 0;
    set(F, g.plugL, pp > 0.002 ? 1 : 0, sy(Math.max(pp, 0.001)));
    set(F, g.plugR, pp > 0.002 ? 1 : 0, sy(Math.max(pp, 0.001)));
    if (b === 5) { const s = ph(t, 3.5, 1.6); set(F, g.cmp, s > 0 && s < 1 ? 1 : 0, `translateX(${(s * 410).toFixed(1)}px)`); }
    else set(F, g.cmp, 0);
    const pm = b > 5 ? 1 : b === 5 ? ph(t, 5.2, 1.2) : 0;
    set(F, g.metL, pm > 0.002 ? 1 : 0, sy(Math.max(pm, 0.001)));
    set(F, g.metR, pm > 0.002 ? 1 : 0, sy(Math.max(pm, 0.001)));

    // 7 EDS: 바늘이 내려와 닿음 → 양품 표시 (이 단계에서만 보임)
    if (b === 6) {
      const d = ph(t, 0.3, 1.2), up = ph(t, 3.8, 0.8);
      set(F, g.probe, 1 - up * 0.9, `translateY(${(-(1 - d) * 60 - up * 50).toFixed(1)}px)`);
      const k = ph(t, 1.8, 0.4) * (1 - up);
      set(F, g.ok, k); set(F, g.okT, k);
    } else { set(F, g.probe, 0); set(F, g.ok, 0); set(F, g.okT, 0); }

    // 8 패키징: 단자 → 선 → 수지로 감쌈
    const pl = b === 7 ? ph(t, 0.2, 0.8) : 0;
    const pw = b === 7 ? ph(t, 1.0, 1.4) : 0;
    const pmold = b === 7 ? ph(t, 2.6, 1.4) : 0;
    set(F, g.leadL, pl); set(F, g.leadR, pl);
    set(F, g.wireL, pw); set(F, g.wireR, pw);
    set(F, g.mold, pmold);
  }

  // ---------------- 단계 체험 연결 ----------------
  const nameEl = $("[data-sx-name]", root), descEl = $("[data-sx-desc]", root);
  const steps = $$("[data-beat]", root);
  let lastDesc = "";
  function setDesc(txt) { if (descEl && txt !== lastDesc) { descEl.textContent = txt; lastDesc = txt; } }
  const descOf = (b, t) => (Array.isArray(DESC[b]) ? DESC[b][t < 3.8 ? 0 : 1] : DESC[b]);

  // 스텝퍼: 누르면 그 단계 카드가 기준선(넓은 화면 55%, 휴대폰 72%) 조금 아래에 오도록 스크롤
  $$("[data-go]", root).forEach((btn) => {
    btn.addEventListener("click", () => {
      const st = steps[+btn.dataset.go];
      if (!st) return;
      const line = E.mobile() ? 0.72 : 0.55;
      const top = st.getBoundingClientRect().top + window.scrollY - window.innerHeight * line + 24;
      const still = E.isStill();
      window.scrollTo({ top: still ? st.getBoundingClientRect().top + window.scrollY - 140 : top, behavior: still ? "auto" : "smooth" });
    });
  });

  if (E.isStill()) {
    // 정지 화면: 단계마다 다 된 모습(반복 끝 시간)으로 한 장씩
    band.classList.add("is-still-band");
    E.still(root, (st, b, fig) => {
      const F = build();
      fig.appendChild(F.svg);
      draw(F, b, TOTAL[b] - 0.01);
    });
    // 스텝퍼: 정지 화면에서는 "지금 단계" 표시 없이 바로 가기만
  } else {
    const F = build();
    $("[data-sx-svg]", root).appendChild(F.svg);
    E.story(root, {
      total: (b) => TOTAL[b],
      draw: (b, t) => { draw(F, b, t); setDesc(descOf(b, t)); },
      lapSoften: () => true,
      onActivate: (b) => {
        if (nameEl) nameEl.innerHTML = `<i>${b + 1} / 8</i>${NAMES[b]}`;
        if (band) band.classList.toggle("is-spot", b === 4);   // 증착 단계 스포트라이트
      }
    });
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
