// =============================================================
// 문제와 점검 페이지 공용 컴포넌트 (모든 장비: equipment/<장비>/troubleshooting.html)
//   2026-12-01: PECVD·ALD가 따로 갖고 있던 코드를 하나로 합침. 장비별 파일은 "데이터"만 넘긴다.
//
//   구성 순서(모든 장비 동일)
//   ① 네 칸 점검 틀 단계 카드 [data-sx-trouble]: 한 곳만인가 → 갑자기인가 → 원인 나누기 → 조치와 확인
//      가운데 고정 그림 = 그 장비의 계통도. 장면마다 살펴볼 계통이 켜지고, 길이 하나면 그 길 쪽으로 확대,
//      의심할 부품 자리에 고리
//   ② 점검 게임 [data-tg]: 증상 → 범위(한 챔버/모든 챔버) → 시점(갑자기/서서히) → 후보가 좁혀지며 번호 고리
//      → 확인·조치 → 조치 후 확인 → 예방(PM 포인트) · "처음부터 다시"
//   ③ 증상별로 펼쳐 보는 구간: HTML의 <details data-tg-case> (게임은 이 내용을 읽어 씀 — 글은 HTML 한 곳에만)
//   ④ 부품 패널 링크 · ⑤ 출처 — HTML 그대로
//
//   쓰는 법 (장비별 파일, 예: js/sim/ald-trouble-sx.js)
//     TroublePage.mount({
//       stages: [ { name, phases: [ { t: 초, sys: [계통], marks: [부품 자리], chip, desc, meet?, drawB? } ] } ],
//       map: {
//         make(o)  → { svg, setSys(list|null, phase), mark([{spot, n}]), draw(t, phase) → { desc }? }
//                    o = { mode: "story"|"still"|"game", host, holder, fig, prefix }
//         view(sys, mobile) → 그 계통 쪽 viewBox 문자열 (없으면 확대 안 함) · full = 전체 viewBox
//         ratio  = 그림 칸 가로/세로 (확대해도 칸 크기 그대로) · stillHost·boxClass·zoneClass = 그 장비 CSS용 class
//       }
//     })
// 정지 화면(움직임 줄이기·?still=1): ① 단계마다 정지 그림(장면들을 합친 한 장) ② 게임은 그대로 ③ 증상 목록은 모두 펼침
// 색은 css/style.css 변수만 클래스로 씀 (JS에 색 없음)
// 의존: motion-pref.js, sx-engine.js, (움직일 때) gsap + ScrollTrigger
// =============================================================
(function () {
  "use strict";

  const SCOPE = { one: "한 챔버", all: "모든 챔버", any: "범위 무관" };
  const TIME = { sudden: "갑자기", slow: "서서히", any: "시점 무관" };
  const uniq = (a) => [...new Set(a)];

  // ---------------------------------------------------------
  // ① 네 칸 점검 틀 단계 카드
  // ---------------------------------------------------------
  function initStory(root, cfg) {
    const E = window.SxEngine, M = cfg.map, STAGES = cfg.stages;
    const NB = STAGES.length;
    const totalOf = (b) => STAGES[b].phases.reduce((a, p) => a + p.t, 0);
    const phaseAt = (b, t) => {
      let s = 0;
      const ps = STAGES[b].phases;
      for (let i = 0; i < ps.length; i++) { if (t < s + ps[i].t || i === ps.length - 1) return { i, p: ps[i], lt: t - s }; s += ps[i].t; }
    };
    const zoneOf = (sys) => (sys.length === 1 ? sys[0] : "all");
    const viewOf = (sys) => (M.view ? M.view(sys, E.mobile()) : null);
    const fig = E.$(".sx-stage", root);

    if (E.isStill() || !window.gsap || !window.ScrollTrigger) {
      // 정지 화면: 장면들을 합친 한 장 (계통·고리 모두 켬, 설명은 이어 붙임)
      E.still(root, (step, b, sfig) => {
        const ps = STAGES[b].phases;
        const sys = uniq(ps.flatMap((p) => p.sys));
        sfig.innerHTML = `<div class="sx-still-top"><p class="sx-stage-name"><span class="sim-stage-num">${b + 1}/${NB}</span>${STAGES[b].name}</p>` +
          `<p class="sx-zone ${M.zoneClass || ""}" data-sys="${zoneOf(sys)}" data-zone="vac">${ps.map((p) => p.chip).join(" / ")}</p></div>` +
          `<div class="tp-still-map ${M.stillHost || ""}"><div class="sx-svg-box ${M.boxClass || ""}"></div></div><p class="sx-desc"></p>`;
        const host = E.$(".tp-still-map", sfig);
        const m = M.make({ mode: "still", host, holder: E.$(".sx-svg-box", sfig), fig, prefix: `s${b}-` });
        const merged = { sys, meet: ps.some((p) => p.meet), drawB: ps[0].drawB };
        m.setSys(sys, merged);
        m.mark(uniq(ps.flatMap((p) => p.marks)).map((spot) => ({ spot })));
        m.draw(2.2, merged);
        const v = viewOf(sys);
        if (v) m.svg.setAttribute("viewBox", v);
        E.$(".sx-desc", sfig).textContent = ps.map((p) => p.desc).filter(Boolean).join(" / ") || STAGES[b].stillDesc || "";
      });
      return;
    }

    const map = M.make({ mode: "story", host: fig, holder: E.$("[data-sx-svg]", root), fig, prefix: "" });
    const nameEl = E.$("[data-sx-name]", root), descEl = E.$("[data-sx-desc]", root), zoneEl = E.$("[data-sx-zone]", root);
    let lastPhase = -1, lastText = "";
    function draw(b, t) {
      const { i, p, lt } = phaseAt(b, t);
      if (i !== lastPhase) {                       // 장면이 바뀐 순간만 계통·고리·칩·확대를 바꿈
        lastPhase = i;
        map.setSys(p.sys, p);
        map.mark(p.marks.map((spot) => ({ spot })));
        zoneEl.textContent = p.chip;
        zoneEl.dataset.sys = zoneOf(p.sys);
        zoneEl.dataset.zone = "vac";
        const to = viewOf(p.sys);                  // 길이 하나면 그 길 쪽으로 당겨 보여 줌, 여럿이면 전체
        if (to) gsap.to(map.svg, { attr: { viewBox: to }, duration: 0.6, ease: "power2.inOut", overwrite: true });
      }
      const r = map.draw(lt, p);
      const text = p.desc || (r && r.desc) || "";
      if (text !== lastText) { lastText = text; descEl.textContent = text; }
    }
    function onActivate(b) {
      lastPhase = -1; lastText = "";
      nameEl.innerHTML = `<span class="sim-stage-num">${b + 1}/${NB}</span>${STAGES[b].name}`;
    }
    E.story(root, { total: totalOf, draw, onActivate, lapSoften: () => false });
  }

  // ---------------------------------------------------------
  // ③ 증상별 <details>에서 게임 내용 읽기 + 후보마다 "범위·시점" 작은 표시 붙이기
  //   (후보에 증상 표시 .tf-tags가 이미 있을 수 있어서 범위·시점 표시는 .is-sc로 따로 붙임)
  // ---------------------------------------------------------
  function readCases() {
    return [...document.querySelectorAll("[data-tg-case]")].map((d) => {
      const steps = d.querySelectorAll(".tf-step");
      const branch = (si, k) => { const ps = steps[si] ? steps[si].querySelectorAll(".tf-branch p") : []; return ps[k] ? ps[k].innerHTML : ""; };
      const cands = [...d.querySelectorAll(".tf-cand")].map((li) => {
        const c = {
          scope: li.dataset.scope || "any", time: li.dataset.time || "any",
          spots: (li.dataset.spot || "").split(/\s+/).filter(Boolean),
          sys: (li.dataset.sys || "").split(/\s+/).filter(Boolean)
        };
        const part = li.querySelector(".tf-part");
        if (part && !li.querySelector(".tf-tags.is-sc")) {
          part.insertAdjacentHTML("afterend", `<span class="tf-tags is-sc"><i>${SCOPE[c.scope]}</i><i>${TIME[c.time]}</i></span>`);
        }
        c.html = li.innerHTML;
        return c;
      });
      const fin = d.querySelector("[data-tg-final]");
      return {
        id: d.id,
        key: d.querySelector(".tf-key").textContent,
        name: d.querySelector(".tf-sum-name").textContent,
        hint: d.querySelector(".tf-sum-hint").textContent,
        cands,
        branch,
        finalQ: fin ? fin.querySelector(".tf-step-q").innerHTML : "",
        finalT: fin ? fin.querySelector(".tf-step-text").innerHTML : "",
        // 예방(PM 포인트): "예방 (PM 포인트)" 굵은 제목은 빼고 본문만 가져옴
        finalP: (() => {
          const p = fin && fin.querySelector(".tf-step-prevent");
          if (!p) return "";
          const c = p.cloneNode(true); const b = c.querySelector("b"); if (b) b.remove();
          return c.innerHTML.trim();
        })()
      };
    });
  }

  // ---------------------------------------------------------
  // ② 점검 게임
  // ---------------------------------------------------------
  function initGame(root, cases, cfg) {
    const M = cfg.map;
    const $ = (s) => root.querySelector(s);
    const ui = $("[data-tg-ui]"), result = $("[data-tg-result]");
    ui.hidden = false;
    const still = window.SxEngine && SxEngine.isStill();
    if (still) root.classList.add("is-still");

    // 증상 버튼
    $("[data-tg-syms]").innerHTML = cases.map((c, i) =>
      `<button type="button" data-tg-sym="${i}" aria-pressed="false"><span class="tf-key">${c.key}</span><span class="tg-sym-name">${c.name}</span><span class="tg-sym-hint">${c.hint}</span></button>`).join("");

    const holder = $("[data-tg-svg]");
    const map = M.make({ mode: "game", host: holder, holder, fig: holder, prefix: "g-" });   // 게임 그림은 멈춘 지도 (흐름 점 없음)
    map.setSys(null, {});
    map.draw(0, {});
    const st = { c: null, scope: null, time: null };

    const fits = (v, want) => !want || v === "any" || v === want;
    function render() {
      const c = st.c != null ? cases[st.c] : null;
      root.querySelectorAll("[data-tg-sym]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.tgSym === st.c)));
      root.querySelectorAll("[data-tg-scope]").forEach((b) => { b.disabled = !c; b.setAttribute("aria-pressed", String(b.dataset.tgScope === st.scope)); });
      root.querySelectorAll("[data-tg-time]").forEach((b) => { b.disabled = !st.scope; b.setAttribute("aria-pressed", String(b.dataset.tgTime === st.time)); });
      root.querySelectorAll("[data-tg-q]").forEach((q) => {
        const k = q.dataset.tgQ;
        q.classList.toggle("is-now", (k === "sym" && !c) || (k === "scope" && c && !st.scope) || (k === "time" && st.scope && !st.time));
      });

      if (!c) {
        $("[data-tg-funnel]").innerHTML = `<span class="tg-f-idle">증상을 고르면 후보가 나타납니다</span>`;
        map.setSys(null, {}); map.mark([]); map.draw(0, {});
        result.hidden = true; result.innerHTML = "";
        return;
      }
      // 단계별 후보 수: 전체 → 범위 → 시점
      const all = c.cands.map((x, i) => Object.assign({ n: i + 1 }, x));
      const byScope = all.filter((x) => fits(x.scope, st.scope));
      const left = byScope.filter((x) => fits(x.time, st.time));
      const nums = [all.length];
      if (st.scope) nums.push(byScope.length);
      if (st.time) nums.push(left.length);
      $("[data-tg-funnel]").innerHTML = `<span class="tg-f-k">후보</span>` +
        nums.map((n, i) => `<span class="tg-f-n${i === nums.length - 1 ? " is-last" : ""}">${n}</span>`).join(`<span class="tg-f-arrow" aria-hidden="true">→</span>`) +
        `<span class="sr-only">개</span>`;

      // 계통도: 남은 후보의 계통만 켜고, 남은 후보 자리에 번호 고리
      map.setSys(uniq(left.flatMap((x) => x.sys)), {});
      map.mark(left.flatMap((x) => x.spots.map((spot) => ({ spot, n: x.n }))));
      map.draw(0.7, {});

      // 결과: 고른 조건 힌트 + 후보 카드 (시점까지 고르면 확인·조치 → 조치 후 확인 → 예방)
      const done = !!st.time;
      const hints = [];
      if (st.scope) hints.push(c.branch(0, st.scope === "one" ? 0 : 1));
      if (st.time) hints.push(c.branch(1, st.time === "sudden" ? 0 : 1));
      result.hidden = false;
      result.classList.toggle("is-done", done);
      result.innerHTML =
        `<div class="tg-res-head"><p class="tg-res-k">${c.key}. ${c.name}${st.scope ? " · " + SCOPE[st.scope] : ""}${st.time ? " · " + TIME[st.time] : ""}</p>` +
        (hints.length ? `<div class="tg-hints">${hints.map((h) => `<p>${h}</p>`).join("")}</div>` : "") +
        `<p class="tg-res-tip">${done ? "남은 후보의 확인 방법과 조치입니다. 위에서부터 확인하기 쉬운 것(기록·로그)부터 지워 갑니다." : st.scope ? "시점까지 고르면 확인 방법과 조치가 펼쳐집니다." : "범위를 고르면 후보가 좁혀집니다."}</p></div>` +
        `<ol class="tg-cands">${all.map((x) => {
          const out = !left.includes(x);
          return `<li class="tf-cand tg-cand${out ? " is-out" : ""}"${out ? ' aria-hidden="true"' : ""}><span class="tg-no">${x.n}</span><div class="tg-cand-body">${x.html}</div></li>`;
        }).join("")}</ol>` +
        (done ? `<div class="tg-final"><p class="tf-step-no">04 · 조치 후 확인</p><p class="tg-final-q">${c.finalQ}</p><p>${c.finalT}</p>` +
          (c.finalP ? `<div class="tg-prevent"><p class="tf-step-no">05 · 예방 (PM 포인트)</p><p>${c.finalP}</p></div>` : "") +
          `<p class="tg-final-links"><a href="#${c.id}" data-tf-go="${c.id}">이 증상의 점검 순서 전체 보기</a><button type="button" data-tg-reset>다른 증상 풀기</button></p></div>` : "");
      if (!still) { result.classList.remove("is-in"); void result.offsetWidth; result.classList.add("is-in"); }
    }

    root.addEventListener("click", (e) => {
      const sym = e.target.closest("[data-tg-sym]");
      if (sym) { st.c = +sym.dataset.tgSym; st.scope = null; st.time = null; render(); return; }
      const sc = e.target.closest("[data-tg-scope]");
      if (sc && !sc.disabled) { st.scope = sc.dataset.tgScope; st.time = null; render(); return; }
      const tm = e.target.closest("[data-tg-time]");
      if (tm && !tm.disabled) { st.time = tm.dataset.tgTime; render(); return; }
      if (e.target.closest("[data-tg-reset]")) {
        st.c = null; st.scope = null; st.time = null; render();
        const first = root.querySelector("[data-tg-sym]");
        if (first) first.focus({ preventScroll: true });
      }
    });
    render();
  }

  // ---------------------------------------------------------
  // 시작
  // ---------------------------------------------------------
  function mount(cfg) {
    const start = () => {
      if (!window.SxEngine || !cfg || !cfg.map || !cfg.stages) return;
      // 공용 CSS가 걸리도록 표시 (css/style.css "문제와 점검 공용 컴포넌트")
      if (cfg.map.ratio) document.documentElement.style.setProperty("--tp-ratio", cfg.map.ratio);
      const sx = document.querySelector("[data-sx-trouble]");
      if (sx) { sx.classList.add("tp-sx"); initStory(sx, cfg); }
      const cases = readCases();
      const game = document.querySelector("[data-tg]");
      if (game && cases.length) { game.classList.add("tp-game"); initGame(game, cases, cfg); }
      if (SxEngine.isStill()) document.querySelectorAll("[data-tg-case]").forEach((d) => { d.open = true; });

      // 다른 증상으로 가는 링크(data-tf-go): 그 <details>를 펼친 뒤 이동
      document.addEventListener("click", (e) => {
        const a = e.target.closest("[data-tf-go]");
        if (!a) return;
        const d = document.getElementById(a.dataset.tfGo);
        if (d && d.tagName === "DETAILS") d.open = true;
      });
      // 출처 페이지의 "원래 위치 →"(#tf-…)로 들어오면 그 증상을 펼쳐 둠
      const openHash = () => {
        const d = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (d && d.tagName === "DETAILS") { d.open = true; d.scrollIntoView({ block: "start" }); }
      };
      openHash();
      window.addEventListener("hashchange", openHash);
    };
    // 계통도 파일들도 DOMContentLoaded에서 움직이므로 같은 때 시작
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
  }

  window.TroublePage = { mount, readCases };
})();
