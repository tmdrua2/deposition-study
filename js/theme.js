// =============================================================
// 13차 (2026-12-13): 다크 · 라이트 모드
//   머리(head)에서 먼저 읽어 화면이 그려지기 전에 html[data-theme]을 정함 (깜빡임 방지)
//   고른 값은 이 기기에 저장. 저장값이 없으면 다크(사이트 기본)
//   전환 버튼은 화면 오른쪽 아래에 떠 있는 둥근 버튼 하나 (해 / 달 아이콘)
// =============================================================
(function () {
  var KEY = "fab-theme", root = document.documentElement;
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function apply(t) { root.dataset.theme = t; }
  // 고른 적이 없으면 기기 설정을 따름 (기기가 라이트가 아니면 이 사이트 기본인 다크)
  var pick = saved();
  if (pick !== "light" && pick !== "dark") pick = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  apply(pick);

  var SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><g stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></g></svg>';
  var MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a8.4 8.4 0 1 0 10.8 10.8z" fill="currentColor"/></svg>';

  function mount() {
    if (document.querySelector(".theme-toggle")) return;
    var b = document.createElement("button");
    b.type = "button"; b.className = "theme-toggle";
    function paint() {
      var light = root.dataset.theme === "light";
      b.innerHTML = light ? MOON : SUN;
      b.setAttribute("aria-label", light ? "다크 모드로 바꾸기" : "라이트 모드로 바꾸기");
      b.title = light ? "다크 모드" : "라이트 모드";
    }
    b.addEventListener("click", function () {
      var t = root.dataset.theme === "light" ? "dark" : "light";
      root.classList.add("is-theming"); apply(t); paint();
      try { localStorage.setItem(KEY, t); } catch (e) { /* 저장이 막힌 보기 화면에서는 이번 방문에만 적용 */ }
      setTimeout(function () { root.classList.remove("is-theming"); }, 400);
    });
    paint(); document.body.appendChild(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
