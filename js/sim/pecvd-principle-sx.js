// =============================================================
// PECVD 원리 페이지 (equipment/pecvd/principle.html) — ① 스크롤 단계 체험 ② 맨 아래 작은 실험대
//   형식은 ALD 원리와 같음 (단계 전환·사이드 노트는 js/sim/sx-engine.js)
//
// ① [data-sx] 단계 4개: 가스 유입 → 플라즈마 속 분해 → 흡착과 막 성장 → 부산물 배기
//    가운데 그림 = 기존 캔버스 장면(js/sim/pecvd.js)을 그대로 씀. 이 장면은 sim-core.js가 "고른 단계 하나만 반복"으로 그림
//    → 여기서는 단계가 바뀔 때 sim.setStage(번호)만 부름 (그림 시계·화면 밖 멈춤은 sim-core가 맡음)
//    오른쪽 위 칩 = RF 꺼짐/켜짐, 그림 아래 한 줄 설명
// ② [data-bench] 손잡이 3개(RF 전력·압력·히터 온도) → 실행 → 안정화 → 점화 → 증착 → 배기 → 결과
//    결과 = 위치별 막 두께 막대(흰 점 = 막 속 수소, 노란 알갱이 = 파티클) + 두께·균일도·막질 칸 + 문구 + 미션 3개
//
// 정지 화면(움직임 줄이기·?still=1): ① 단계마다 정지 캔버스를 글 위에 ② 실행하면 바로 결과
// 결과 값은 경향을 보여 주는 그림용 점수(1~5칸)일 뿐 실제 값이 아님. 색은 css/style.css 변수만 클래스로 씀
// 의존: gsap, ScrollTrigger, motion-pref.js, sx-engine.js, sim-core.js, pecvd.js (이 파일이 맨 뒤)
// =============================================================
(function () {
  "use strict";

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const SVGNS = "http://www.w3.org/2000/svg";
  const mk = (tag, attrs, parent) => {
    const n = document.createElementNS(SVGNS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const isStill = () => (window.SxEngine ? SxEngine.isStill() : true) || !window.gsap || !window.ScrollTrigger;

  // 단계별 그림 아래 한 줄 + RF 칩
  const DESC = [
    "원료 분자가 샤워헤드 구멍으로 고르게 퍼집니다. 아직 RF가 꺼져 있어 대부분 그대로 흘러 나갑니다.",
    "두 전극 사이에 플라즈마가 켜지고, 빠른 전자가 분자에 부딪혀 라디칼(청록)이 생깁니다.",
    "라디칼이 웨이퍼에 붙어 막이 자라고, 남은 조각(회색)은 표면에서 떨어져 나갑니다.",
    "부산물과 남은 가스가 히터 둘레를 돌아 아래 배기구로 빠져나갑니다."
  ];
  const RF_ON = [false, true, true, true];
  const NAME = ["가스 유입", "플라즈마 속 분해", "흡착과 막 성장", "부산물 배기"];

  // =============================================================
  // ① 스크롤 단계 체험
  // =============================================================
  const story = $("[data-sx]");
  const still = isStill();

  // 정지 화면: sim-core가 그림을 만들기 전에(DOMContentLoaded 전) 단계마다 캔버스를 미리 넣어 둠
  //   → sim-core가 모든 [data-scene]을 정지 그림으로 그리고, 아래에서 단계 번호만 골라 줌
  if (story && still && window.SxEngine) {
    const main = $(".sx-stage", story);
    if (main) main.removeAttribute("data-scene");          // 숨는 고정 그림은 그리지 않음
    SxEngine.still(story, (step, b, fig) => {
      fig.innerHTML = `<div class="sx-still-top"><p class="sx-stage-name"><span class="sim-stage-num">${b + 1}/4</span>${NAME[b]}</p>` +
        `<p class="sx-zone"${RF_ON[b] ? ' data-zone="vac"' : ""}>${RF_ON[b] ? "RF 켜짐" : "RF 꺼짐"}</p></div>` +
        `<div class="pr-still" data-scene="pecvd" data-sim-control="external" data-pr-still="${b}">` +
        `<div class="sx-svg-box pr-canvas"><canvas class="scrolly-canvas" role="img" aria-label="${NAME[b]} 단계의 챔버 단면 정지 그림"></canvas></div></div>` +
        `<p class="sx-desc">${DESC[b]}</p>`;
    });
  }

  function setupStory() {
    if (!story || !window.ProcessSim) return;
    if (still) {
      // 정지 캔버스마다 그 단계 정지 그림 (앞 단계를 미리 돌려 쌓인 막이 이어짐)
      ProcessSim.instances.forEach((api) => {
        const b = api.root.dataset.prStill;
        if (b !== undefined) api.setStage(+b);
      });
      return;
    }
    const fig = $(".sx-stage", story);
    const sim = ProcessSim.instances.find((s) => s.root === fig);
    if (!sim) return;
    const descEl = $("[data-sx-desc]", story), zoneEl = $("[data-sx-zone]", story);
    SxEngine.story(story, {
      total: () => 600,                     // 그림 반복은 sim-core가 하므로 엔진 시계는 쓰지 않음
      draw: () => {},
      lapSoften: () => false,
      onActivate: (b) => {
        sim.setStage(b);
        descEl.textContent = DESC[b];
        zoneEl.textContent = RF_ON[b] ? "RF 켜짐" : "RF 꺼짐";
        if (RF_ON[b]) zoneEl.dataset.zone = "vac"; else delete zoneEl.dataset.zone;
      }
    });
  }

  // =============================================================
  // ② 실험대
  // =============================================================
  function setupBench(root) {
    const q = (s) => $(s, root), qa = (s) => $$(s, root);
    const LV = ["낮게", "보통", "높게"];
    const KEYS = ["rf", "p", "t"];
    const DEFAULT = { rf: 1, p: 1, t: 1 };
    const knob = (k) => +q(`[data-k="${k}"]`).value;
    const plasma = q("[data-plasma]"), plasmaT = q("[data-plasma-t]"), heat = q("[data-heat]");
    const throttle = q("[data-throttle]"), film = q("[data-film]"), stateEl = q("[data-pb-state]");

    // 손잡이 → 미리 보기 (RF 상자 밝기, 히터 물결 진하기, 스로틀 날개 각도)
    const THROTTLE = [10, 40, 68];                  // 압력이 높을수록 스로틀을 더 조임(날개가 더 섬)
    function syncKnobs() {
      KEYS.forEach((k) => {
        const v = knob(k);
        q(`[data-kv="${k}"]`).textContent = LV[v];
        q(`[data-k="${k}"]`).setAttribute("aria-valuetext", LV[v]);
      });
      heat.style.opacity = String([0.2, 0.5, 0.95][knob("t")]);
      if (window.gsap) gsap.set(throttle, { rotation: THROTTLE[knob("p")], svgOrigin: "0 0" });
      else throttle.setAttribute("transform", `rotate(${THROTTLE[knob("p")]})`);
      q("[data-rfbox]").setAttribute("class", "pb-rfbox is-" + knob("rf"));
    }

    // ---- 결과 계산: 1~5칸 점수 (그림용 경향, 실제 값 아님) ----
    const NBAR = 9;
    const clamp = (v) => Math.max(1, Math.min(5, v));
    const noise = (j) => { const x = Math.sin(j * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
    function outcome(s) {
      const d = { rf: s.rf - 1, p: s.p - 1, t: s.t - 1 };
      const thick = clamp(3 + d.rf + d.p);                                      // 두께: RF·압력이 올리면 늘어남
      const uni = clamp(4 - (s.rf === 2 ? 1 : 0) - (s.p === 2 ? 2 : 0));        // 균일도: RF 높음·압력 높음에서 나빠짐
      const qual = clamp(3 + (s.t === 0 ? -2 : s.t === 2 ? 1 : 0) + d.rf - d.p); // 막질(치밀함): 온도↑·이온 충돌↑·압력↓
      const grains = s.p === 2 ? (s.rf === 2 ? [1, 3, 5, 7] : [2, 6]) : [];
      const hyd = [3, 1.2, 0.4][s.t];                                           // 막 속 수소 점 (막대 하나당)
      const amp = (5 - uni) * 0.06;
      const prof = [];
      for (let j = 0; j < NBAR; j++) {
        const x = (j - (NBAR - 1) / 2) / ((NBAR - 1) / 2);                       // -1 … 1
        let m = 1 + amp * (1 - x * x) - amp / 2;                                 // 가운데가 볼록
        if (s.p === 2) m *= 0.94 + 0.12 * noise(j);                              // 울퉁불퉁
        prof.push(Math.min(1, thick * 0.17 * m));
      }
      const tags = [], bad = [];
      if (s.rf === 2) { tags.push("빨리 쌓임", "응력 커짐"); }
      if (s.rf === 0) { tags.push("천천히 쌓임"); bad.push("플라즈마 약함"); }
      if (s.p === 2) { bad.push("파티클", "고르지 않음"); }
      if (s.p === 0) { tags.push("천천히 쌓임", "치밀함"); }
      if (s.t === 0) { bad.push("수소 많음", "덜 치밀함"); }
      if (s.t === 2) { tags.push("치밀함", "열 부담 큼"); }
      const uniq = (a) => a.filter((v, i) => a.indexOf(v) === i);
      return { thick, uni, qual, grains, hyd, prof, tags: uniq(tags), bad: uniq(bad) };
    }
    const BASE = outcome(DEFAULT);

    const SENT = {
      rf: ["RF가 약하면 쪼개지는 원료가 줄어 막이 얇게(천천히) 쌓이고, 너무 낮으면 플라즈마가 불안정해질 수 있습니다.", "",
        "RF를 올리니 플라즈마가 밝아지고 원료가 더 많이 쪼개져 막이 두꺼워졌습니다. 이온 충돌이 늘어 막은 단단해지지만 응력이 커지고 가운데가 더 두꺼워졌습니다."],
      p: ["압력이 낮으면 들어오는 분자가 적어 막이 얇게 쌓입니다. 분자가 덜 부딪혀 멀리 날아가고, 이온이 세게 닿아 막이 치밀한 편입니다.", "",
        "압력이 높으면 막은 빨리 쌓이지만, 기체 속에서 먼저 반응한 알갱이(파티클)가 생기고 막이 고르지 않게 됩니다."],
      t: ["두께는 거의 같지만 막 속에 수소가 많이 남아 덜 치밀합니다. 대신 아래 소자가 받는 열 부담(열 예산)은 줄어듭니다.", "",
        "두께는 거의 같지만 표면 원자가 잘 움직여 막이 치밀해지고 수소가 줄었습니다. 대신 웨이퍼가 받는 열이 늘어납니다."]
    };
    const MORE = {
      rf: '<a href="#plasma">위 2단계: 플라즈마 속 분해 다시 보기</a> · 이온 충돌과 응력은 <a href="parameters.html">공정변수</a>에서 이어집니다',
      p: '현장에서는 파티클이 늘면 압력·RF 조건과 챔버 세정 주기를 함께 봅니다 <span class="verify-tag">검증 필요</span>',
      t: '<a href="#why">정리: 열 예산과 수소</a> · <a href="#growth">위 3단계: 흡착과 막 성장</a>'
    };

    // ---- 막대 그래프 ----
    const bars = q("[data-bars]");
    const BX = 24, BW = 32, BG = 8.5, BASEY = 128, MAXH = 104;
    const ghostG = mk("g", {}, bars);
    BASE.prof.forEach((h, j) => mk("line", { class: "bn-bar-target", x1: BX + j * (BW + BG), x2: BX + j * (BW + BG) + BW, y1: BASEY - MAXH * h, y2: BASEY - MAXH * h }, ghostG));
    const barEls = [];
    for (let j = 0; j < NBAR; j++) barEls.push(mk("rect", { class: "bn-bar pb-bar", x: BX + j * (BW + BG), y: BASEY, width: BW, height: 0, rx: 3 }, bars));
    mk("line", { class: "bn-bar-base", x1: 14, x2: 386, y1: BASEY, y2: BASEY }, bars);
    const tx = (x, s, a) => { mk("text", { x, y: 145, "text-anchor": a }, bars).textContent = s; };
    tx(BX, "가장자리", "start"); tx(200, "가운데", "middle"); tx(386 - 14, "가장자리", "end");
    const dotG = mk("g", {}, bars);
    const hNow = barEls.map(() => 0);
    function setBar(j, h) { hNow[j] = h; barEls[j].setAttribute("y", (BASEY - MAXH * h).toFixed(1)); barEls[j].setAttribute("height", (MAXH * h).toFixed(1)); }
    function drawBars(o, frac, instant) {
      barEls.forEach((b, j) => {
        const to = o.prof[j] * frac;
        if (instant || still) setBar(j, to);
        else { const st = { h: hNow[j] }; gsap.to(st, { h: to, duration: 0.3, ease: "power2.out", onUpdate: () => setBar(j, st.h) }); }
      });
      dotG.innerHTML = "";
      if (frac < 1) return;
      // 막 속 수소(흰 점): 막대 안쪽에 흩뿌림
      o.prof.forEach((h, j) => {
        const n = Math.floor(o.hyd + (noise(j + 3) < o.hyd % 1 ? 1 : 0));
        for (let m = 0; m < n; m++) {
          const cx = BX + j * (BW + BG) + 6 + noise(j * 7 + m) * (BW - 12);
          const cy = BASEY - MAXH * h * (0.2 + 0.6 * noise(j * 3 + m * 5));
          mk("circle", { class: "pb-h", cx: cx.toFixed(1), cy: cy.toFixed(1), r: 2.2 }, dotG);
        }
      });
      o.grains.forEach((j) => {
        const cx = BX + j * (BW + BG) + BW / 2, top = BASEY - MAXH * o.prof[j];
        mk("circle", { class: "bn-bar-grain", cx: cx - 4, cy: top - 7, r: 5 }, dotG);
        mk("circle", { class: "bn-bar-grain", cx: cx + 7, cy: top - 4, r: 3.4 }, dotG);
      });
    }

    // ---- 두께·균일도·막질 칸 (5칸 중 몇 칸, 빈 테두리 = 처음 조건) ----
    const meters = q("[data-meters]");
    const MET = [["thick", "막 두께", ["아주 얇음", "얇음", "보통", "두꺼움", "아주 두꺼움"]],
      ["uni", "균일도", ["아주 나쁨", "나쁨", "보통", "좋음", "아주 좋음"]],
      ["qual", "막질 (치밀함)", ["아주 낮음", "낮음", "보통", "높음", "아주 높음"]]];
    meters.innerHTML = MET.map(([k, name]) => `<li class="pb-meter" data-meter="${k}"><span class="pb-meter-n">${name}</span>` +
      `<span class="pb-pips" aria-hidden="true">${[1, 2, 3, 4, 5].map((n) => `<i data-pip="${n}"${n === BASE[k] ? ' class="is-base"' : ""}></i>`).join("")}</span>` +
      `<b class="pb-meter-v">—</b></li>`).join("");
    function showMeters(o) {
      MET.forEach(([k, , words]) => {
        const li = q(`[data-meter="${k}"]`);
        $$("[data-pip]", li).forEach((p) => p.classList.toggle("is-on", +p.dataset.pip <= o[k]));
        const v = $(".pb-meter-v", li);
        v.textContent = words[o[k] - 1];
        v.classList.toggle("is-up", o[k] > BASE[k]); v.classList.toggle("is-down", o[k] < BASE[k]);
      });
    }
    function clearMeters() {
      qa("[data-pip]").forEach((p) => p.classList.remove("is-on"));
      qa(".pb-meter-v").forEach((v) => { v.textContent = "—"; v.classList.remove("is-up", "is-down"); });
    }

    // ---- 챔버 그림 ----
    const dotsG = q("[data-dots]");
    const rads = [];
    for (let m = 0; m < 12; m++) rads.push(mk("circle", { class: "pb-dot", r: 5, cx: 0, cy: 0, opacity: 0 }, dotsG));
    const grainDots = [0, 1, 2].map(() => mk("circle", { class: "bn-dot k-grain", r: 6, cx: 0, cy: 0, opacity: 0 }, dotsG));
    const dotX = (m) => 252 + (m % 12) * 14;
    function setStep(i) {
      const on = [["gas"], ["gas"], ["gas"], ["exh"]][i] || [];
      qa("[data-flow]").forEach((p) => p.classList.toggle("is-on", on.includes(p.dataset.flow)));
      qa("[data-chs]").forEach((li) => li.classList.toggle("is-on", +li.dataset.chs === i));
      stateEl.textContent = ["안정화", "플라즈마 점화", "증착 중", "배기"][i] || "대기 중";
    }
    function setFilm(h) { film.setAttribute("y", (262 - h).toFixed(1)); film.setAttribute("height", h.toFixed(1)); }

    function buildTimeline(s, o) {
      const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      const glow = [0.35, 0.65, 1][s.rf];                 // 플라즈마 밝기 (빛 번짐 그라디언트의 진하기)
      const nRad = 4 + 2 * s.rf + 2 * s.p;                 // RF·압력이 높을수록 라디칼이 많이
      tl.call(setStep, [0], 0);
      tl.call(() => setFilm(0), [], 0);
      tl.fromTo(throttle, { rotation: 0, svgOrigin: "0 0" }, { rotation: THROTTLE[s.p], svgOrigin: "0 0", duration: 0.6 }, 0.1);   // 압력 맞추는 동안 날개가 움직임
      // ② 점화: 플라즈마가 번쩍 켜졌다가 정한 밝기로
      tl.call(setStep, [1], 0.9);
      tl.fromTo(plasma, { opacity: 0 }, { opacity: 1, duration: 0.18 }, 0.9);
      tl.to(plasma, { opacity: glow, duration: 0.35 }, 1.08);
      tl.fromTo(plasmaT, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 1.0);
      // ③ 증착: 라디칼이 세 번 쏟아지고 막·막대가 자람
      const D = 1.5;
      tl.call(setStep, [2], D);
      for (let w = 0; w < 3; w++) {
        rads.forEach((r, m) => {
          if (m >= nRad) return;
          tl.fromTo(r, { attr: { cx: dotX(m * 7 % 12) + (w % 2) * 6, cy: 180 }, opacity: 1 },
            { attr: { cy: 258 - w * 1.5 }, opacity: 0.2, duration: 0.6, ease: "power1.in" }, D + w * 0.65 + (m % 4) * 0.06);
        });
        tl.call(() => drawBars(o, (w + 1) / 3), [], D + w * 0.65 + 0.6);
        tl.call(setFilm, [o.thick * 1.6 * (w + 1) / 3], D + w * 0.65 + 0.6);
      }
      if (o.grains.length) {                              // 압력이 높으면 기체 속에서 알갱이가 생겨 떨어짐
        grainDots.forEach((g, n) => {
          tl.fromTo(g, { attr: { cx: 270 + n * 56, cy: 206 }, opacity: 0, scale: 0.3, svgOrigin: `${270 + n * 56} 206` },
            { opacity: 1, scale: 1, duration: 0.2 }, D + 0.5 + n * 0.2);
          tl.to(g, { attr: { cy: 252 }, duration: 0.7, ease: "power1.in" }, ">");
        });
      }
      rads.forEach((r) => tl.set(r, { opacity: 0 }, D + 2.1));
      // ④ 배기: 플라즈마·가스 끄고 배기만
      const X = D + 2.2;
      tl.call(setStep, [3], X);
      tl.to([plasma, plasmaT], { opacity: 0, duration: 0.35 }, X);
      tl.to(grainDots, { opacity: 0, duration: 0.3 }, X + 0.4);
      tl.to({}, { duration: 0.6 }, X + 0.3);
      tl.timeScale(1.15);
      return tl;
    }

    // ---- 결과 표시 ----
    const done = new Set();
    function check(s) {
      if (s.rf === 2 && s.p === 1 && s.t === 1) done.add("rf");
      if (s.p === 2) done.add("press");
      if (s.t === 0) done.add("temp");
      qa("[data-m]").forEach((li) => li.classList.toggle("is-done", done.has(li.dataset.m)));
      q("[data-done]").textContent = String(done.size);
    }
    function showResult(s, o) {
      showMeters(o);
      q("[data-chips]").innerHTML = o.tags.map((t) => `<li>${t}</li>`).join("") + o.bad.map((t) => `<li class="is-bad">${t}</li>`).join("");
      const changed = KEYS.filter((k) => s[k] !== DEFAULT[k]);
      const v = q("[data-verdict]");
      v.classList.remove("is-idle");
      v.innerHTML = changed.length
        ? changed.map((k) => SENT[k][s[k]]).join(" ") + ' <span class="verify-tag">검증 필요</span>'
        : "기준 조건입니다. 웨이퍼 전체에 비슷한 두께로 쌓였습니다. 손잡이 하나만 바꿔 다시 실행해 비교해 보세요.";
      const more = q("[data-more]");
      if (changed.length) { more.innerHTML = changed.map((k) => MORE[k]).join("<br>"); more.hidden = false; }
      else more.hidden = true;
      check(s);
    }

    let running = null;
    const runBtn = q("[data-run]");
    function run() {
      if (running) { running.kill(); running = null; }
      const s = { rf: knob("rf"), p: knob("p"), t: knob("t") };
      const o = outcome(s);
      drawBars(o, 0, true);
      clearMeters();
      q("[data-chips]").innerHTML = "";
      q("[data-more]").hidden = true;
      if (still) {                                  // 정지 화면: 애니메이션 없이 결과만
        setStep(-1); stateEl.textContent = "끝";
        setFilm(o.thick * 1.6);
        plasma.style.opacity = "0";
        drawBars(o, 1, true); showResult(s, o); return;
      }
      q("[data-verdict]").textContent = "레시피가 도는 중입니다…";
      runBtn.disabled = true;
      running = buildTimeline(s, o);
      running.eventCallback("onComplete", () => { runBtn.disabled = false; running = null; setStep(-1); stateEl.textContent = "끝"; showResult(s, o); });
      running.play();
    }
    runBtn.addEventListener("click", run);
    q("[data-reset]").addEventListener("click", () => {
      KEYS.forEach((k) => { q(`[data-k="${k}"]`).value = DEFAULT[k]; });
      syncKnobs();
    });
    qa("[data-k]").forEach((el) => el.addEventListener("input", syncKnobs));
    syncKnobs();
    setStep(-1);
  }

  // sim-core.js가 DOMContentLoaded에서 캔버스를 만든 뒤 실행되도록 (이 파일이 sim-core보다 뒤에 있음)
  document.addEventListener("DOMContentLoaded", () => {
    setupStory();
    $$("[data-bench]").forEach(setupBench);
  });
})();
