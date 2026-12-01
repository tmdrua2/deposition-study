// =============================================================
// PECVD 문제와 점검 페이지 (equipment/pecvd/troubleshooting.html) — ALD 문제와 점검과 같은 형식
//   ① 스크롤 단계 체험: 네 칸 점검 틀(한 곳만인가 → 갑자기인가 → 원인 나누기 → 조치와 확인)
//      고정 그림 = 장비 구성 페이지의 PECVD 계통도(js/figs/hardware-map.js + js/sim/pecvd-hw-sx.js의 PecvdHwMap)
//      단계 안에서 장면(phase)이 바뀌며 살펴볼 계통이 켜지고(흐름 점이 반복해서 지나감), 의심할 부품 자리에 고리가 생김
//   ② 점검 게임: 증상 → 범위(한 챔버만/모든 챔버) → 시점(갑자기/서서히)을 고르면
//      후보 목록이 좁혀지고 계통도에 번호 고리가 켜짐 → 마지막에 조치 후 확인 + 예방(PM 포인트)
//      게임 내용은 HTML의 증상별 <details data-tg-case>에서 읽음 (글은 HTML 한 곳에만)
// 정지 화면(움직임 줄이기·?still=1): ① 단계마다 정지 그림 ② 게임은 그대로, 증상 목록은 모두 펼침
// 색은 css/style.css 변수만 클래스로 씀 (JS에 색 없음)
// 의존: gsap, ScrollTrigger, motion-pref.js, sx-engine.js, hardware-map.js, pecvd-hw-sx.js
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

  // 부품 자리 (계통도 넓은 배치 1120×596 좌표) — 모듈 이름 글자를 덜 가리도록 상자 왼쪽 안쪽에 둠
  const SPOTS = {
    gasbox: [62, 69], gasline: [520, 69], rps: [318, 157],
    rfgen: [954, 69], match: [782, 69], rfcable: [830, 160],
    sh: [612, 218], plasma: [634, 284], heater: [612, 350], wall: [884, 300],
    ring: [662, 426], throttle: [672, 538], pump: [402, 538], scrub: [172, 538],
    foup: [69, 324], efem: [162, 350], ll: [373, 324], tm: [498, 324], slit: [569, 350]
  };

  // 계통도 하나 + 고리 층 → { svg, setSys, mark, draw }
  //   host = class="hm" 요소 (data-focus로 계통 강조 — 계통도 CSS 그대로)
  function makeMap(host, holder, fig, prefix) {
    const P = window.PecvdHwMap;
    const m = P.mountMap(fig, holder, prefix);
    const gMarks = mk("g", { class: "hx-marks" }, m.svg);
    let on = [];
    // list: null → 모두 보통 밝기, [] → 모두 흐리게, ["gas", …] → 그 계통만 또렷
    function setSys(list) {
      on = list ? list.slice() : [];
      if (!list) delete host.dataset.focus;
      else host.dataset.focus = list.length ? list.join(" ") : "none";
    }
    // marks = [{ spot: "sh", n: 1 }, …] → 같은 자리는 번호를 묶어 고리 하나로
    function mark(marks) {
      gMarks.textContent = "";
      const bySpot = new Map();
      (marks || []).forEach((x) => { if (SPOTS[x.spot]) bySpot.set(x.spot, (bySpot.get(x.spot) || []).concat(x.n)); });
      bySpot.forEach((ns, spot) => {
        const [x, y] = SPOTS[spot];
        const g = mk("g", { class: "hx-mark", transform: `translate(${x} ${y})` }, gMarks);
        mk("circle", { r: 19, class: "hx-mark-ring" }, g);
        const label = ns.filter((n) => n != null).join("·");
        if (label) {
          // 번호표는 고리 왼쪽 위 (오른쪽에는 모듈 이름 글자가 있음)
          const w = 10 + label.length * 7.5;
          mk("rect", { x: -10 - w, y: -30, width: w, height: 18, rx: 9, class: "hx-mark-tag" }, g);
          const t = mk("text", { x: -10 - w / 2, y: -17, class: "hx-mark-n", "text-anchor": "middle" }, g);
          t.textContent = label;
        }
      });
    }
    // 흐름 점·플라즈마 빛 (t초)
    function draw(t) {
      P.drawDots(m, on, t);
      const rf = on.includes("rf");
      m.glow.setAttribute("opacity", rf ? (0.3 + 0.4 * (0.5 + 0.5 * Math.sin(t * 4.2))).toFixed(2) : "0");
    }
    return { svg: m.svg, setSys, mark, draw };
  }

  // 계통이 하나면 그 길 쪽으로 당겨 보여 줌 (장비 구성 페이지와 같은 자르기: 휴대폰은 그 길만, 넓은 화면은 둘레까지), 여럿이면 전체
  function viewFor(sys, mobile) {
    const P = window.PecvdHwMap;
    if (sys.length === 1) { const b = P.BEATS.find((x) => x.sys === sys[0]); if (b) return mobile ? b.view : (b.wide || b.view); }
    return P.FULL;
  }

  // ---- ① 단계별 장면: 시간(초) · 켜는 계통 · 고리 자리 · 오른쪽 위 칩 · 아래 설명 ----
  const ALL4 = ["gas", "rf", "exh", "wafer"];
  const STAGES = [
    { name: "범위: 한 곳만인가", phases: [
      { t: 3.4, sys: ALL4, meet: true, marks: ["sh", "heater", "ring", "match"], chip: "한 챔버만", desc: "한 챔버만 → 그 챔버에만 있는 샤워헤드·히터·펌핑 링, 그 챔버의 MFC·RF" },
      { t: 3.4, sys: ["gas", "wafer"], marks: ["gasbox", "tm", "efem"], chip: "모든 챔버", desc: "모든 챔버 → 함께 쓰는 레시피·가스 공급·이송 길·측정 장비" }
    ] },
    { name: "시점: 갑자기인가, 서서히인가", phases: [
      { t: 3.4, sys: ["gas", "rf", "wafer"], marks: ["heater", "rfcable", "rps"], chip: "갑자기", desc: "갑자기 → 그때 바뀐 것: 정비·부품 교체, RPS 세정 직후, 레시피 변경·알람" },
      { t: 3.4, sys: ["gas", "exh"], marks: ["sh", "ring", "gasbox", "throttle"], chip: "서서히", desc: "서서히 → 쌓이고 닳는 것: 샤워헤드 구멍·펌핑 링 막힘, MFC 드리프트, 센서" }
    ] },
    { name: "원인 나누기: 네 길", phases: [
      { t: 2.4, sys: ["gas"], marks: ["gasbox", "sh"], chip: "가스", desc: "가스 — MFC 유량·샤워헤드 구멍 → 두께·굴절률·파티클" },
      { t: 2.4, sys: ["rf"], marks: ["rfgen", "match", "rfcable"], chip: "RF", desc: "RF — 반사 전력·매칭·케이블 → 플라즈마 이상·응력" },
      { t: 2.4, sys: ["exh"], marks: ["ring", "throttle", "pump"], chip: "배기", desc: "배기 — 펌핑 링·스로틀 밸브 → 압력·균일도" },
      { t: 2.4, sys: ["wafer"], marks: ["efem", "ll", "tm", "heater"], chip: "웨이퍼", desc: "웨이퍼 — 이송 길(대기 EFEM | 진공 LL·TM)·히터 → 파티클·균일도" }
    ] },
    { name: "조치와 확인", phases: [
      { t: 6, sys: ["wafer"], marks: [], chip: "테스트 웨이퍼", desc: "고친 뒤 테스트 웨이퍼를 넣고 같은 레시피로 돌립니다" },
      { t: 4.5, sys: ["gas", "rf"], marks: ["heater"], chip: "다시 재기", desc: "두께·균일도·파티클을 다른 PM·이전 기록과 비교 → 기록 남기기" }
    ] }
  ];
  const totalOf = (b) => STAGES[b].phases.reduce((a, p) => a + p.t, 0);
  function phaseAt(b, t) {
    let s = 0;
    const ps = STAGES[b].phases;
    for (let i = 0; i < ps.length; i++) { if (t < s + ps[i].t || i === ps.length - 1) return { i, p: ps[i], lt: t - s }; s += ps[i].t; }
  }

  function initStory(root) {
    const E = window.SxEngine, P = window.PecvdHwMap;
    const NB = STAGES.length;
    const fig = E.$(".sx-stage", root);

    if (E.isStill() || !window.gsap || !window.ScrollTrigger) {
      // 정지 화면: 장면들을 합친 한 장 (계통·고리 모두 켬, 설명은 이어 붙임)
      E.still(root, (step, b, sfig) => {
        const ps = STAGES[b].phases;
        const sys = [...new Set(ps.flatMap((p) => p.sys))];
        sfig.innerHTML = `<div class="sx-still-top"><p class="sx-stage-name"><span class="sim-stage-num">${b + 1}/${NB}</span>${STAGES[b].name}</p>` +
          `<p class="sx-zone hx-chip" data-sys="${sys.length === 1 ? sys[0] : "all"}">${ps.map((p) => p.chip).join(" / ")}</p></div>` +
          `<div class="hm is-still hx-still"><div class="sx-svg-box hx-box"></div></div><p class="sx-desc"></p>`;
        const host = E.$(".hm", sfig);
        const m = makeMap(host, E.$(".hx-box", sfig), fig, `s${b}-`);
        m.setSys(sys);
        host.classList.toggle("is-meet", ps.some((p) => p.meet));
        m.mark([...new Set(ps.flatMap((p) => p.marks))].map((spot) => ({ spot })));
        m.draw(2.2);
        m.svg.setAttribute("viewBox", viewFor(sys, E.mobile()));
        E.$(".sx-desc", sfig).textContent = ps.map((p) => p.desc).join(" / ");
      });
      return;
    }

    const map = makeMap(fig, E.$("[data-sx-svg]", root), fig, "");
    const nameEl = E.$("[data-sx-name]", root), descEl = E.$("[data-sx-desc]", root), zoneEl = E.$("[data-sx-zone]", root);
    let lastPhase = -1;
    function draw(b, t) {
      const { i, p, lt } = phaseAt(b, t);
      if (i !== lastPhase) {                       // 장면이 바뀐 순간만 계통·고리·글을 바꿈
        lastPhase = i;
        map.setSys(p.sys);
        fig.classList.toggle("is-meet", !!p.meet);
        map.mark(p.marks.map((spot) => ({ spot })));
        zoneEl.textContent = p.chip;
        zoneEl.dataset.sys = p.sys.length === 1 ? p.sys[0] : "all";
        descEl.textContent = p.desc;
        const to = viewFor(p.sys, E.mobile());
        gsap.to(map.svg, { attr: { viewBox: to }, duration: 0.6, ease: "power2.inOut", overwrite: true });
      }
      map.draw(lt);
    }
    function onActivate(b) {
      lastPhase = -1;
      nameEl.innerHTML = `<span class="sim-stage-num">${b + 1}/${NB}</span>${STAGES[b].name}`;
    }
    E.story(root, { total: totalOf, draw, onActivate, lapSoften: () => false });
  }

  // ---------------------------------------------------------
  // ② 점검 게임 (ALD 점검 게임과 같은 동작)
  // ---------------------------------------------------------
  const SCOPE = { one: "한 챔버", all: "모든 챔버", any: "범위 무관" };
  const TIME = { sudden: "갑자기", slow: "서서히", any: "시점 무관" };

  // 증상별 <details>에서 게임 내용 읽기 + 후보마다 "범위·시점" 작은 표시 붙이기
  //   (PECVD 후보에는 "점화 실패·응력" 같은 증상 표시(.tf-tags)가 이미 있어서, 범위·시점 표시는 .is-sc로 따로 붙임)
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

  function initGame(root, cases) {
    const $ = (s) => root.querySelector(s);
    const ui = $("[data-tg-ui]"), result = $("[data-tg-result]");
    ui.hidden = false;
    const still = window.SxEngine && SxEngine.isStill();
    if (still) root.classList.add("is-still");

    // 증상 버튼
    $("[data-tg-syms]").innerHTML = cases.map((c, i) =>
      `<button type="button" data-tg-sym="${i}" aria-pressed="false"><span class="tf-key">${c.key}</span><span class="tg-sym-name">${c.name}</span><span class="tg-sym-hint">${c.hint}</span></button>`).join("");

    const host = $("[data-tg-svg]");                  // class="hm tg-hm" (계통 강조 CSS)
    const map = makeMap(host, host, host, "g-");      // 게임 그림은 멈춘 지도: 흐름 점 없음
    map.setSys(null);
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
        map.setSys(null); map.mark([]);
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
      map.setSys([...new Set(left.flatMap((x) => x.sys))]);
      map.mark(left.flatMap((x) => x.spots.map((spot) => ({ spot, n: x.n }))));

      // 결과: 고른 조건 힌트 + 후보 카드 (시점까지 고르면 조치 후 확인·예방을 펼침)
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

  // 다른 증상으로 가는 링크(data-tf-go): 그 <details>를 펼친 뒤 이동
  function initGoLinks() {
    document.addEventListener("click", (e) => {
      const a = e.target.closest("[data-tf-go]");
      if (!a) return;
      const d = document.getElementById(a.dataset.tfGo);
      if (d && d.tagName === "DETAILS") d.open = true;
    });
  }

  function init() {
    if (!window.SxEngine || !window.PecvdHwMap || !window.HwMap) return;
    const sx = document.querySelector("[data-sx-trouble]");
    if (sx) initStory(sx);
    const cases = readCases();
    const game = document.querySelector("[data-tg]");
    if (game && cases.length) initGame(game, cases);
    if (SxEngine.isStill()) document.querySelectorAll("[data-tg-case]").forEach((d) => { d.open = true; });
    initGoLinks();
    // 출처 페이지의 "원래 위치 →"(#tf-…)로 들어오면 그 증상을 펼쳐 둠
    const openHash = () => {
      const d = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (d && d.tagName === "DETAILS") { d.open = true; d.scrollIntoView({ block: "start" }); }
    };
    openHash();
    window.addEventListener("hashchange", openHash);
  }
  // pecvd-hw-sx.js·hardware-map.js도 DOMContentLoaded에서 움직이므로 같은 때 시작 (내보낸 함수는 불러올 때 이미 있음)
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
