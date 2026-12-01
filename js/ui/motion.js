// =============================================================
// 모션 토큰 → JavaScript·GSAP (공용)
//   시간·곡선 값은 css/tokens.css 한 곳에만 적는다. 이 파일은 그 CSS 변수를 읽어서
//   1) Motion.dur.fast / base / slow / slowmo  → 초(second) 단위 숫자 (GSAP duration에 그대로)
//   2) Motion.ease.standard / enter / exit / inout / linear → 곡선 함수 (GSAP·직접 계산 모두)
//   3) GSAP가 있으면 같은 곡선을 이름으로 등록: ease: "ds-standard" · "ds-enter" · "ds-exit" · "ds-inout"
//      ("ds-linear"는 GSAP의 "none"과 같음)
//   → CSS transition과 GSAP 애니메이션이 똑같은 시간·곡선으로 움직인다
//
// 움직임 줄이기 · ?still=1 : CSS에서 시간 변수가 0s가 되므로 Motion.dur도 모두 0 (즉시 전환)
//   Motion.reduced → true/false  (움직임 줄이기 또는 정지 화면)
//
// 쓰는 예
//   gsap.to(el, { x: 40, duration: Motion.dur.base, ease: "ds-standard" });
//   el.animate(frames, { duration: Motion.ms("base"), easing: Motion.css("standard") });
// 불러오기: js/main.js가 모든 페이지에 자동으로 넣는다 (gsap을 늦게 불러오는 페이지는 lazy.js가 등록을 다시 부름)
// =============================================================
(function () {
  "use strict";

  const NAMES = ["standard", "enter", "exit", "inout", "linear"];
  const root = document.documentElement;
  const cssVar = (name) => getComputedStyle(root).getPropertyValue(name).trim();

  // "0.3s" · "300ms" → 초
  function toSeconds(v) {
    if (!v) return 0;
    const n = parseFloat(v);
    if (isNaN(n)) return 0;
    return /ms$/.test(v) ? n / 1000 : n;
  }

  // CSS cubic-bezier(x1, y1, x2, y2)를 그대로 계산하는 함수 (브라우저와 같은 방식: 뉴턴법 + 이분법)
  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = (t) => ((ax * t + bx) * t + cx) * t;
    const sy = (t) => ((ay * t + by) * t + cy) * t;
    const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
    function solve(x) {
      let t = x;
      for (let i = 0; i < 8; i++) {           // 뉴턴법: 빠르게 가까이
        const e = sx(t) - x;
        if (Math.abs(e) < 1e-6) return t;
        const d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      let lo = 0, hi = 1; t = x;               // 안 되면 이분법
      while (lo < hi) {
        const v = sx(t);
        if (Math.abs(v - x) < 1e-6) return t;
        if (x > v) lo = t; else hi = t;
        t = (lo + hi) / 2;
        if (hi - lo < 1e-7) break;
      }
      return t;
    }
    return (p) => (p <= 0 ? 0 : p >= 1 ? 1 : sy(solve(p)));
  }
  function parseEase(v) {
    const m = /cubic-bezier\(([^)]+)\)/.exec(v || "");
    if (!m) return (p) => p;                   // linear 또는 못 읽음
    const [a, b, c, d] = m[1].split(",").map(Number);
    return bezier(a, b, c, d);
  }

  const ease = {};
  NAMES.forEach((n) => { ease[n] = parseEase(cssVar("--ease-" + n)); });

  // 시간: 읽을 때마다 CSS 변수에서 가져옴 → 움직임 줄이기를 중간에 켜도 바로 0
  const dur = {};
  ["fast", "base", "slow", "slowmo"].forEach((n) => {
    Object.defineProperty(dur, n, { enumerable: true, get: () => toSeconds(cssVar("--dur-" + n)) });
  });

  const reduceMq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  // GSAP에 같은 곡선 등록 (여러 번 불러도 한 번만)
  let registered = false;
  function registerGsap() {
    if (registered || !window.gsap || !gsap.registerEase) return registered;
    NAMES.forEach((n) => gsap.registerEase("ds-" + n, ease[n]));
    registered = true;
    return true;
  }
  registerGsap();

  window.Motion = {
    dur,
    ease,
    ms: (n) => Math.round(dur[n] * 1000),           // Web Animations API용 밀리초
    css: (n) => cssVar("--ease-" + n) || "linear",  // Web Animations API·style.transition용 곡선 글자
    get reduced() {
      return !!(reduceMq && reduceMq.matches) || root.classList.contains("is-still");
    },
    registerGsap,
    bezier,
  };
})();
