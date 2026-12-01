// =============================================================
// 지연 로딩 + 스켈레톤 (공용)
//   시뮬레이션·그림 스크립트를 "화면에 가까워졌을 때" 불러오고, 그 전에는 그림 자리에 뼈대(스켈레톤)를 보여 준다
//
// 쓰는 법 1) HTML만으로 (기존 시뮬레이션 페이지가 이 방식)
//   <section class="sec-band sx-band" data-lazy-scripts="../../vendor/gsap/gsap.min.js ../../js/sim/sx-engine.js …">
//   · 주소는 그 HTML 기준 상대 경로, 공백으로 나눔, 적은 순서대로 하나씩 불러옴 (이미 불러온 파일은 건너뜀)
//   · 이 상자가 화면 아래 한 화면 거리 안에 들어오면 시작 (data-lazy-margin="50%"처럼 바꿀 수 있음)
//   · 기다리는 동안: 안의 그림 자리([data-sx-svg]·[data-tg-svg]·[data-bars]·[data-skel])에 .ui-skel 뼈대
//   · 다 되면 상자에 .is-lazy-ready, 뼈대 제거, ScrollTrigger 위치 다시 계산
// 쓰는 법 2) 스크립트에서
//   Lazy.when(el, () => { … })            el이 화면에 가까워지면 한 번 실행
//   Lazy.load(["a.js", "b.js"]) → Promise  순서대로 불러오기
//
// 바로 불러오는 경우: 정지 화면(움직임 줄이기·?still=1), 주소에 #이동이 있을 때(그 위치가 스크립트로 열리는 칸일 수 있음),
//   IntersectionObserver가 없는 브라우저, 이미 그 상자를 지나 아래로 내려가 있을 때
//
// 기존 스크립트가 DOMContentLoaded를 기다리는 문제
//   js/sim/*.js 대부분이 "DOMContentLoaded가 되면 그림을 만든다"로 짜여 있다. 늦게 불러오면 그 신호가 이미 지나가서
//   그림이 안 생긴다. 그래서 불러오는 동안만 그 신호를 받아 두었다가, 다 불러온 뒤 같은 순서로 실행해 준다
//   (페이지를 처음 열 때와 똑같은 순서 → 기존 스크립트는 고치지 않아도 됨)
// =============================================================
(function () {
  "use strict";

  const SKEL_TARGETS = "[data-sx-svg], [data-tg-svg], [data-bars], [data-skel]";
  const loaded = new Set();   // 이미 불러온 파일 (절대 주소)
  [...document.scripts].forEach((s) => s.src && loaded.add(s.src));

  // 정지 화면이면 기다리지 않고 바로 (motion-pref.js가 아직 안 읽혔을 수도 있어 움직임 줄이기는 직접도 확인)
  const still = () => {
    const r = window.MotionPref && MotionPref.reason ? MotionPref.reason() : null;
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    return !!r || reduce || /[?&]still=1/.test(location.search);
  };

  function loadOne(src) {
    const abs = new URL(src, location.href).href;
    if (loaded.has(abs)) return Promise.resolve();
    loaded.add(abs);
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = abs;
      s.async = false;
      s.onload = () => {
        if (window.Motion && /gsap/.test(abs)) Motion.registerGsap();   // GSAP가 들어오면 모션 곡선 등록
        resolve();
      };
      s.onerror = () => reject(new Error("불러오기 실패: " + src));
      document.head.appendChild(s);
    });
  }

  // 불러오는 동안 DOMContentLoaded·load 기다림을 받아 두기 (위 설명)
  let batchDepth = 0, queuedReady = [], queuedLoad = [], origDocAdd = null, origWinAdd = null;
  function beginBatch() {
    if (batchDepth++ > 0) return;
    queuedReady = []; queuedLoad = [];
    const pageLoaded = document.readyState === "complete";   // 아래에서 readyState를 바꾸기 전에 진짜 값을 기억
    origDocAdd = document.addEventListener;
    origWinAdd = window.addEventListener;
    document.addEventListener = function (type, fn, opts) {
      if (type === "DOMContentLoaded") { queuedReady.push(fn); return; }
      return origDocAdd.call(this, type, fn, opts);
    };
    window.addEventListener = function (type, fn, opts) {
      if (type === "load" && pageLoaded) { queuedLoad.push(fn); return; }
      return origWinAdd.call(this, type, fn, opts);
    };
    // "아직 읽는 중"이라고 알려 줌 → readyState를 확인하는 스크립트도 기다리기 쪽을 고름 (처음 열 때와 같은 순서)
    try { Object.defineProperty(document, "readyState", { configurable: true, get: () => "loading" }); } catch (e) {}
  }
  function endBatch() {
    if (--batchDepth > 0) return;
    document.addEventListener = origDocAdd;
    window.addEventListener = origWinAdd;
    try { delete document.readyState; } catch (e) {}
    const evReady = new Event("DOMContentLoaded");
    queuedReady.forEach((fn) => { try { fn.call(document, evReady); } catch (e) { console.error(e); } });
    const evLoad = new Event("load");
    queuedLoad.forEach((fn) => { try { fn.call(window, evLoad); } catch (e) { console.error(e); } });
  }

  async function load(list) {
    beginBatch();
    try {
      for (const src of list) await loadOne(src);
    } finally {
      endBatch();
    }
  }

  // 뼈대 표시: 비어 있는 그림 자리에만
  function addSkeletons(box) {
    box.classList.add("is-lazy-pending");
    box.setAttribute("aria-busy", "true");      // 화면 읽기: "아직 채우는 중"
    box.querySelectorAll(SKEL_TARGETS).forEach((el) => {
      if (!el.children.length) el.classList.add("ui-skel", "is-auto-skel");
    });
  }
  function removeSkeletons(box) {
    box.classList.remove("is-lazy-pending");
    box.removeAttribute("aria-busy");
    box.classList.add("is-lazy-ready");
    box.querySelectorAll(".is-auto-skel").forEach((el) => el.classList.remove("ui-skel", "is-auto-skel"));
  }

  // el이 화면에 가까워지면(또는 이미 지나쳤으면) fn 한 번
  function when(el, fn, margin) {
    if (still() || !("IntersectionObserver" in window)) { fn(); return; }
    const io = new IntersectionObserver((entries) => {
      const e = entries[0];
      if (e.isIntersecting || e.boundingClientRect.bottom < 0) { io.disconnect(); fn(); }
    }, { rootMargin: `${margin || "100%"} 0px ${margin || "100%"} 0px` });
    io.observe(el);
  }

  function setup(box) {
    if (box.dataset.lazyStarted) return;
    box.dataset.lazyStarted = "1";
    const list = (box.dataset.lazyScripts || "").split(/\s+/).filter(Boolean);
    addSkeletons(box);
    const startedAt = performance.now();
    const go = () => load(list).then(() => {
      requestAnimationFrame(() => {
        removeSkeletons(box);
        box.dispatchEvent(new CustomEvent("lazy:ready", { bubbles: true }));
        if (window.ScrollTrigger) ScrollTrigger.refresh();
        // 처음 열 때 #주소로 들어왔으면, 그림이 자리를 잡은 뒤 그 위치로 다시 맞춤 (높이가 바뀌었을 수 있음)
        if (location.hash && performance.now() - startedAt < 4000) {
          const t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
          if (t && Math.abs(t.getBoundingClientRect().top) > 120) t.scrollIntoView({ block: "start" });
        }
      });
    }).catch((err) => {
      console.error(err);
      box.classList.remove("is-lazy-pending");
      box.classList.add("is-lazy-failed");
    });
    if (location.hash) go();
    else when(box, go, box.dataset.lazyMargin);
  }

  function scan(rootEl) {
    (rootEl || document).querySelectorAll("[data-lazy-scripts]").forEach(setup);
  }
  scan();

  window.Lazy = { load, when, scan };
})();
