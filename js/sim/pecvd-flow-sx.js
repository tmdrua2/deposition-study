// =============================================================
// PECVD 공정 흐름 페이지 (equipment/pecvd/flow.html) — ① 스크롤 단계 체험 ② 맨 아래 작은 실험(증착 시간)
//   형식은 ALD 공정 흐름과 같음 (단계 전환·반복 재생은 js/sim/sx-engine.js)
//
// ① [data-sx] 단계 9개: FOUP에서 꺼냄 → EFEM·정렬 → 로드락 진공 → TM으로 이송 → 가스 안정화 → 플라즈마 점화 → 증착 → 배기·퍼지 → 반출
//    가운데 그림 = 웨이퍼 경로 평면도(js/figs/wafer-route.js의 WaferRoute.mount)에서 그 단계 구간만 반복.
//    챔버 단계(안정화~배기·퍼지)는 그림을 진공 쪽으로 당기고, 아래 "레시피 시간표"(이 파일이 그림)가 그 구간만 재생
//    시간표 줄 = 원료 가스 / RF / 퍼지 가스 (칠한 칸 = 켜짐) + 압력 선(점선 = 목표 압력). 숫자·눈금 없음
//    평면도의 공정 챔버 빛(플라즈마)·막은 레시피 구간에 맞춰 이 파일이 덮어 그림
// ② [data-dep-bench] 증착 시간 손잡이 → 막 두께(한 덩어리로 자람)와 웨이퍼 한 장 시간(증착 칸만 길어짐)
//
// 정지 화면(움직임 줄이기·?still=1): ① 단계마다 정지 그림(평면도 + 챔버 단계는 시간표) ② 바로 결과
// 색은 css/style.css 변수만 클래스로 씀. 길이·시간은 그림 비율용, 실제 값 아님
// 의존: gsap, ScrollTrigger, motion-pref.js, sx-engine.js, wafer-route.js
// =============================================================
(function () {
  "use strict";

  const SVGNS = "http://www.w3.org/2000/svg";
  const mk = (tag, attrs, parent) => {
    const n = document.createElementNS(SVGNS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  // 평면도의 "PM에서 증착" 단계를 레시피 시간표가 들어갈 만큼 길게 (내용은 PECVD 기본 그대로)
  window.WAFER_ROUTE_DATA = { steps: { 5: { act: 8, cap: "슬릿 밸브를 닫고 가스 안정화 → 플라즈마 점화 → 증착 → 배기·퍼지 순서로 레시피가 진행됩니다 (레시피 시간표)." } } };
  const PM_STEP = 5;

  // ---------- 레시피 시간표 ----------
  const X0 = 100, WIDTH = 488;
  const ROWS = [
    { id: "gas", name: "원료 가스", y: 30 },
    { id: "rf", name: "RF", y: 66 },
    { id: "purge", name: "퍼지 가스", y: 102 },
  ];
  const BAR_H = 22, PY_TOP = 146, PY_BOT = 178, PY_SET = 152;   // 압력 줄: 위 = 높음
  const SEGS = [
    { key: "stab", w: 110, on: ["gas"], head: "가스 안정화", cap: "가스 안정화 — 원료 가스를 흘리고 스로틀 밸브가 압력을 맞춥니다. 웨이퍼도 히터 온도에 가까워집니다. RF는 아직 꺼져 있습니다." },
    { key: "ign", w: 52, on: ["gas", "rf"], ramp: true, head: "점화", cap: "플라즈마 점화 — RF를 켜면 두 전극 사이 가스가 플라즈마가 됩니다. 매칭이 반사 전력을 줄이며 자리를 잡습니다." },
    { key: "dep", w: 196, on: ["gas", "rf"], head: "증착", cap: "증착 — 가스·RF·압력을 그대로 유지하는 동안 막이 자랍니다. 두께는 이 칸의 길이(증착 시간)로 맞춥니다." },
    { key: "purge", w: 72, on: ["purge"], head: "퍼지", cap: "퍼지 — RF와 원료 가스를 끄고 퍼지 가스로 남은 원료를 밀어냅니다." },
    { key: "pump", w: 58, on: [], head: "펌핑", cap: "펌핑 — 가스 공급을 멈추고 빨아내 압력을 낮춥니다. 그 뒤에야 슬릿 밸브를 엽니다." },
  ];
  let acc = X0;
  SEGS.forEach((s) => { s.x = acc; acc += s.w; });
  const q = (x) => (x - X0) / WIDTH;
  // 구간(0~1): 스크롤 단계마다 이 범위만 반복
  const RANGES = { stab: [0, q(SEGS[1].x)], ign: [q(SEGS[1].x), q(SEGS[2].x)], dep: [q(SEGS[2].x), q(SEGS[3].x)], purge: [q(SEGS[3].x), 1] };
  const CAP_ALL = "레시피 전체 — 가스 안정화 → 점화 → 증착 → 퍼지 → 펌핑. 칸이 칠해진 동안 그것이 켜져 있습니다.";
  // 압력 선: 안정화 동안 목표로 올라가 자리 잡고 → 증착까지 유지 → 퍼지 동안 조금 → 펌핑에서 뚝
  const S1 = SEGS[0], S4 = SEGS[3], S5 = SEGS[4];
  const PRESS = `M${X0} ${PY_BOT} C${X0 + 30} ${PY_BOT} ${X0 + 40} ${PY_SET - 6} ${X0 + 70} ${PY_SET} L${S4.x} ${PY_SET} L${S5.x} ${PY_SET + 3} C${S5.x + 20} ${PY_SET + 6} ${S5.x + 30} ${PY_BOT} ${X0 + WIDTH} ${PY_BOT}`;

  function chartSvg() {
    let s = `<svg viewBox="0 0 600 186" class="vt-svg" role="img" aria-label="PECVD 레시피 시간표. 가스 안정화 동안 원료 가스만 켜지고 압력이 목표에 맞춰지며, 점화부터 증착까지 원료 가스와 RF가 함께 켜진다. 퍼지에서는 퍼지 가스만, 펌핑에서는 모두 꺼지고 압력이 내려간다.">`;
    SEGS.forEach((g, n) => {
      s += `<text class="vt-head" x="${g.x + g.w / 2}" y="16">${g.head}</text>`;
      if (n) s += `<line class="vt-sep" x1="${g.x}" x2="${g.x}" y1="24" y2="182"/>`;
    });
    ROWS.forEach((r) => {
      s += `<text class="vt-row" data-vt-row="${r.id}" x="0" y="${r.y + BAR_H / 2 + 5}">${r.name}</text>`;
      s += `<line class="vt-base" x1="${X0}" x2="${X0 + WIDTH}" y1="${r.y + BAR_H}" y2="${r.y + BAR_H}"/>`;
      SEGS.forEach((g, n) => {
        if (!g.on.includes(r.id)) return;
        if (g.ramp && r.id === "rf") s += `<path class="vt-on is-rf" data-vt-seg="${n}" d="M${g.x + 1} ${r.y + BAR_H} L${g.x + g.w * 0.45} ${r.y} H${g.x + g.w - 1} V${r.y + BAR_H} Z"/>`;   // RF가 켜지며 자리 잡음
        else s += `<rect class="vt-on is-${r.id}" data-vt-seg="${n}" x="${g.x + 1}" y="${r.y}" width="${g.w - 2}" height="${BAR_H}" rx="3"/>`;
      });
    });
    s += `<text class="vt-row" data-vt-row="press" x="0" y="${PY_SET + 10}">압력</text>`;
    s += `<line class="pf-target" x1="${X0}" x2="${X0 + WIDTH}" y1="${PY_SET}" y2="${PY_SET}"/>`;
    s += `<text class="pf-target-t" x="${X0 + WIDTH}" y="${PY_SET - 4}" text-anchor="end">목표 압력</text>`;
    s += `<path class="pf-press" d="${PRESS}"/>`;
    s += `<line class="vt-play" x1="${X0}" x2="${X0}" y1="22" y2="184"/>`;
    return s + "</svg>";
  }

  // 시간표 하나 붙이기 → show(p, playing): p = 레시피 진행(0~1), playing=false면 전체를 한눈에
  function mountChart(box) {
    box.innerHTML = `<p class="vt-title">공정 챔버 안 레시피 시간표</p><div class="vt-chart">${chartSvg()}</div><p class="vt-cap" aria-live="polite"></p>`;
    const play = box.querySelector(".vt-play"), cap = box.querySelector(".vt-cap");
    const segEls = [...box.querySelectorAll("[data-vt-seg]")];
    const rowEls = [...box.querySelectorAll("[data-vt-row]")];
    let lastKey = "";
    return function show(p, playing) {
      const x = X0 + clamp01(p) * WIDTH;
      play.setAttribute("x1", x.toFixed(1)); play.setAttribute("x2", x.toFixed(1));
      let n = SEGS.findIndex((g) => x >= g.x && x < g.x + g.w);
      if (n < 0) n = SEGS.length - 1;
      const key = playing ? "run" + n : "all";
      if (key === lastKey) return;
      lastKey = key;
      box.classList.toggle("is-run", playing);
      segEls.forEach((el) => el.classList.toggle("is-now", playing && +el.dataset.vtSeg === n));
      const on = playing ? SEGS[n].on.concat(n <= 3 ? ["press"] : []) : [];
      rowEls.forEach((el) => el.classList.toggle("is-on", on.includes(el.dataset.vtRow)));
      cap.textContent = playing ? SEGS[n].cap : CAP_ALL;
    };
  }

  // ---------- 스크롤 단계 ----------
  const ZONE = ["atm", "atm", "atm", "edge", "vac", "vac", "vac", "edge", "atm"];
  const ZONE_NAME = { atm: "대기 쪽", edge: "경계: 로드락", vac: "진공 쪽" };
  const FULL = "0 0 600 640", ZOOM = "30 50 540 396";
  const STAGES = [
    { name: "FOUP에서 꺼냄", route: [0, 1] },
    { name: "EFEM · 정렬", route: [2] },
    { name: "로드락 진공", route: [3] },
    { name: "TM으로 이송 → 공정 챔버", route: [4], pmIn: true },
    { name: "가스 안정화", pm: "stab", d: 4.2 },
    { name: "플라즈마 점화", pm: "ign", d: 3.0 },
    { name: "증착", pm: "dep", d: 6.0 },
    { name: "배기 · 퍼지", pm: "purge", d: 4.6 },
    { name: "반출", route: [6, 7, 8] }
  ];
  const SPEED = 1.15, HOLD = 1.0;
  const PM_IN_DESC = "진공 로봇이 슬릿 밸브를 지나 공정 챔버 안 리프트 핀 위에 웨이퍼를 내려놓습니다.";

  function buildSegs(WR) {
    const S = WR.STEPS, M = WR.MOVE_T, act = S[PM_STEP].act;
    STAGES.forEach((st) => {
      st.segs = [];
      if (st.route) st.route.forEach((i) => st.segs.push({ i, a: 0, b: WR.durOf(S[i]), d: WR.durOf(S[i]) * SPEED }));
      if (st.pmIn) st.segs.push({ i: PM_STEP, a: 0, b: M, d: M * SPEED, desc: PM_IN_DESC });
      if (st.pm) { const r = RANGES[st.pm]; st.segs.push({ i: PM_STEP, a: M + r[0] * act, b: M + r[1] * act, d: st.d, pm: true }); }
      st.total = st.segs.reduce((s, g) => s + g.d, 0) + HOLD;
      const moves = st.segs.map((g) => (g.pm ? null : (g.desc ? S[PM_STEP].move : S[g.i].move))).filter(Boolean);
      st.trail = moves.length ? [moves[0][0]].concat(moves.map((m) => m[1])) : [];
    });
    return { M, act };
  }
  function frameAt(st, t) {
    let x = t;
    for (const g of st.segs) {
      if (x < g.d) return { g, rt: g.a + (g.b - g.a) * (x / g.d) };
      x -= g.d;
    }
    const g = st.segs[st.segs.length - 1];
    return { g, rt: g.b };
  }
  // 레시피 진행 p에 맞춰 평면도의 플라즈마 빛·막을 덮어 그림
  function pmLook(holder, prefix, p, t) {
    const glow = holder.querySelector("#" + prefix + "wr-glow"), film = holder.querySelector("#" + prefix + "wr-film");
    const [i0, i1] = RANGES.ign, [d0, d1] = RANGES.dep;
    let g = 0;
    if (p >= i0 && p < i1) g = (p - i0) / (i1 - i0);                    // 점화: 서서히 밝아짐
    else if (p >= i1 && p < d1) g = 0.85 + 0.15 * Math.sin(t * 5);       // 증착: 켜진 채 살짝 일렁임
    if (glow) glow.setAttribute("opacity", (g * 0.9).toFixed(2));
    if (film) film.setAttribute("opacity", clamp01((p - d0) / (d1 - d0)).toFixed(2));
  }
  const DESC_PM = {
    stab: "슬릿 밸브가 닫힌 채 원료 가스만 흐릅니다. 압력이 목표에 자리 잡기를 기다립니다.",
    ign: "RF가 켜지며 공정 챔버에 플라즈마 빛이 생깁니다.",
    dep: "플라즈마가 켜진 동안 막이 자랍니다(웨이퍼 색이 바뀜).",
    purge: "RF·원료를 끄고 퍼지 → 펌핑으로 챔버를 비웁니다."
  };

  function setupStory(root) {
    const E = window.SxEngine, WR = window.WaferRoute;
    if (!E || !WR) return;
    const $ = E.$;
    if (!E.$$("[data-beat]", root).length) return;

    if (E.isStill() || !window.gsap || !window.ScrollTrigger) {
      const tmp = document.createElement("div");
      WR.mount(tmp, "tmp-");                                  // 장비별 내용(act) 반영
      const K = buildSegs(WR);
      buildStill(root, K);
      return;
    }

    const holder = $("[data-sx-svg]", root);
    const plan = WR.mount(holder, "");
    const K = buildSegs(WR);
    const vtBox = $("[data-sx-vt]", root);
    const show = mountChart(vtBox);
    const stage = $(".sx-stage", root);
    const nameEl = $("[data-sx-name]", root), descEl = $("[data-sx-desc]", root), zoneEl = $("[data-sx-zone]", root);
    const NB = STAGES.length;

    let lastText = "";
    function draw(b, t) {
      const st = STAGES[b], f = frameAt(st, t);
      plan.draw(f.g.i, f.rt, st.trail);
      if (st.pm) {
        const p = (f.rt - K.M) / K.act;
        show(p, true);
        pmLook(holder, "", p, t);
      }
      const S = WR.STEPS[f.g.i];
      const desc = st.pm ? DESC_PM[st.pm] : f.g.desc || `${S.name}: ${S.cap}`;
      const zone = ZONE[f.g.i];
      if (desc + zone !== lastText) {
        lastText = desc + zone;
        descEl.textContent = desc;
        zoneEl.textContent = ZONE_NAME[zone];
        zoneEl.dataset.zone = zone;
      }
    }
    function onActivate(b) {
      const st = STAGES[b];
      lastText = "";
      nameEl.innerHTML = `<span class="sim-stage-num">${b + 1}/${NB}</span>${st.name}`;
      stage.classList.toggle("has-vt", !!st.pm);
      vtBox.hidden = !st.pm;
      plan.svg.setAttribute("viewBox", st.pm ? ZOOM : FULL);
    }
    E.story(root, { total: (b) => STAGES[b].total, draw, onActivate, softEl: holder });
  }

  function buildStill(root, K) {
    const E = window.SxEngine, WR = window.WaferRoute;
    E.still(root, (step, b, fig) => {
      const st = STAGES[b], g = st.segs[st.segs.length - 1];
      fig.innerHTML = `<div class="sx-still-top"><p class="sx-stage-name">${st.name}</p><p class="sx-zone" data-zone="${ZONE[g.i]}">${ZONE_NAME[ZONE[g.i]]}</p></div>` +
        `<div class="sx-svg-box fx-plan"></div>`;
      const holder = E.$(".fx-plan", fig);
      const p = WR.mount(holder, `s${b}-`);
      if (st.pm) {
        const r = RANGES[st.pm], mid = (r[0] + r[1]) / 2;
        p.draw(PM_STEP, K.M + mid * K.act, st.trail);
        p.svg.setAttribute("viewBox", ZOOM);
        pmLook(holder, `s${b}-`, mid, 0.3);
        const box = document.createElement("div");
        box.className = "vt sx-vt";
        fig.appendChild(box);
        mountChart(box)(mid, true);                           // 그 구간 가운데에 재생선
      } else {
        p.draw(g.i, g.b, st.trail);
      }
    });
  }

  // =============================================================
  // ② 작은 실험: 증착 시간 → 막 두께 + 웨이퍼 한 장 시간
  // =============================================================
  function setupBench(root) {
    const E = window.SxEngine;
    const qs = (s) => root.querySelector(s), qa = (s) => [...root.querySelectorAll(s)];
    const still = (E && E.isStill()) || !window.gsap;
    const NAME = ["아주 짧게", "짧게", "보통", "길게", "아주 길게"];
    const DEP = [1, 2, 3, 4, 5];                       // 증착 시간 (그림 단위)
    const knob = qs("[data-dep]");

    // ---- 막 단면: 한 덩어리로 자람 ----
    const film = qs("[data-pf-film]");
    const BASE = 184, FX = 34, FW = 176, PER = 26;      // PER = 증착 시간 한 칸당 막 높이
    mk("rect", { class: "asf-sub", x: 14, y: BASE, width: 216, height: 30 }, film);
    mk("text", { class: "cb-t", x: 122, y: BASE + 20, "text-anchor": "middle" }, film).textContent = "웨이퍼";
    const layer = mk("rect", { class: "pb-film pf-film", x: FX, y: BASE, width: FW, height: 0, rx: 2 }, film);
    const ghost = mk("line", { class: "cb-ghost", x1: FX - 8, x2: FX + FW + 8, y1: BASE, y2: BASE, opacity: 0 }, film);
    const brace = mk("path", { class: "cb-brace", d: "" }, film);
    const braceT = mk("text", { class: "cb-t is-strong", x: 234, y: 0, "text-anchor": "start" }, film);
    braceT.textContent = "두께";

    // ---- 시간 막대: 이송 | 안정화 | 점화 | 증착(변함) | 배기·퍼지 | 반출 ----
    const time = qs("[data-pf-time]");
    const TX = 8, Y = 26, BH = 34, UNIT = 52;           // UNIT = 증착 시간 한 칸 길이
    const FIX = [["fix", 52, "이송"], ["stab", 46, ""], ["ign", 18, ""]];
    let x = TX;
    FIX.forEach(([k, w, t]) => {
      mk("rect", { class: k === "fix" ? "cb-fix" : "pf-seg k-" + k, x, y: Y, width: w - 1.5, height: BH, rx: 3 }, time);
      if (t) mk("text", { class: "cb-t is-in", x: x + w / 2, y: Y + 22, "text-anchor": "middle" }, time).textContent = t;
      x += w;
    });
    const DX = x;
    const depR = mk("rect", { class: "pf-seg k-dep", x: DX, y: Y, width: 0, height: BH, rx: 3 }, time);
    const depT = mk("text", { class: "cb-t is-in", x: 0, y: Y + 22, "text-anchor": "middle" }, time);
    depT.textContent = "증착";
    const purR = mk("rect", { class: "pf-seg k-purge", x: 0, y: Y, width: 38.5, height: BH, rx: 3 }, time);
    const outR = mk("rect", { class: "cb-fix", x: 0, y: Y, width: 44.5, height: BH, rx: 3 }, time);
    const outT = mk("text", { class: "cb-t is-in", x: 0, y: Y + 22, "text-anchor": "middle" }, time);
    outT.textContent = "반출";
    const endMark = mk("path", { class: "cb-end", d: "" }, time);
    const ghostT = mk("path", { class: "cb-ghost", d: "", opacity: 0 }, time);
    mk("text", { class: "cb-t is-faint", x: TX, y: 108 }, time).textContent = "시간 →  (길이만 비교, 실제 비율 아님)";

    let prev = null, tl = null;
    function place(w) {                                   // 증착 칸 폭 w에 맞춰 뒤 칸들을 밀어냄
      depR.setAttribute("width", Math.max(0, w - 1.5).toFixed(1));
      depT.setAttribute("x", (DX + w / 2).toFixed(1));
      depT.setAttribute("opacity", w > 40 ? 1 : 0);
      purR.setAttribute("x", (DX + w).toFixed(1));
      outR.setAttribute("x", (DX + w + 40).toFixed(1));
      outT.setAttribute("x", (DX + w + 62).toFixed(1));
      endMark.setAttribute("d", `M${(DX + w + 87).toFixed(1)} ${Y - 6} V${Y + BH + 6}`);
    }
    function setFilm(h) {
      layer.setAttribute("y", (BASE - h).toFixed(1)); layer.setAttribute("height", h.toFixed(1));
      brace.setAttribute("d", `M218 ${(BASE - h).toFixed(1)} h6 V${BASE} h-6`);
      braceT.setAttribute("y", (BASE - h / 2 + 4).toFixed(1));
      braceT.setAttribute("opacity", h > 8 ? 1 : 0);
    }
    function render(v, animate) {
      if (tl) { tl.kill(); tl = null; }
      const n = DEP[v], h = n * PER, w = n * UNIT;
      if (prev !== null && prev !== v) {                 // 바꾸기 전 두께·끝 위치를 점선으로
        const gy = BASE - DEP[prev] * PER, gx = DX + DEP[prev] * UNIT + 87;
        ghost.setAttribute("y1", gy); ghost.setAttribute("y2", gy); ghost.setAttribute("opacity", 1);
        ghostT.setAttribute("d", `M${gx} ${Y - 6} V${Y + BH + 6}`); ghostT.setAttribute("opacity", 1);
      }
      if (!animate || still) { place(w); setFilm(h); return; }
      const st = { w: 0, h: 0 };
      place(0); setFilm(0);
      tl = gsap.timeline();
      tl.to(st, { w, h, duration: 0.5 + n * 0.18, ease: "none", onUpdate: () => { place(st.w); setFilm(st.h); } }, 0.15);   // 막과 증착 칸이 같은 속도로 자람
    }

    const verdict = qs("[data-pf-verdict]"), chips = qs("[data-pf-chips]");
    const LEN = ["아주 얇음", "얇음", "중간", "두꺼움", "아주 두꺼움"], TIME = ["짧음", "조금 짧음", "중간", "긺", "아주 긺"];
    const done = new Set();
    function update(animate) {
      const v = +knob.value;
      qs("[data-kv]").textContent = NAME[v];
      knob.setAttribute("aria-valuetext", NAME[v]);
      const before = prev;
      render(v, animate);
      chips.innerHTML = `<li>막: ${LEN[v]}</li><li>한 장 시간: ${TIME[v]}</li>`;
      if (before === null || before === v) verdict.textContent = "다른 조건은 그대로 두고 증착 시간만 바꿉니다. 손잡이를 움직여 보세요.";
      else if (v > before) verdict.textContent = "증착 시간을 늘린 만큼 막이 두꺼워졌습니다. 시간 막대에서는 증착 칸만 길어지고 나머지 칸은 그대로입니다.";
      else verdict.textContent = "증착 시간을 줄인 만큼 막이 얇아졌습니다. 이송·안정화·배기 칸은 줄지 않습니다.";
      if (before !== null && before !== v) done.add("thick");
      if (v <= 1 && before !== null) done.add("fixed");
      qa("[data-m]").forEach((li) => li.classList.toggle("is-done", done.has(li.dataset.m)));
      qs("[data-done]").textContent = String(done.size);
      prev = v;
    }
    knob.addEventListener("input", () => update(true));
    qs("[data-pf-run]").addEventListener("click", () => render(+knob.value, true));
    update(false);
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-sx]").forEach(setupStory);
    document.querySelectorAll("[data-dep-bench]").forEach(setupBench);
  });
})();
