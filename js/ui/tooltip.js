// =============================================================
// 용어 툴팁 (공용) — 본문 속 어려운 용어에 쉬운 설명을 띄운다
//   <span class="ui-term" data-tip="표면 자리가 다 차면 더 붙지 않는 성질">자기 제한</span>
//   · 마우스를 올리거나, Tab으로 초점을 주거나, 손가락으로 누르면 보임 · Esc 또는 바깥을 누르면 닫힘
//   · 화면 읽기: 보이는 동안 aria-describedby로 설명을 읽음 (용어 자체는 본문 글 그대로)
//   · 위쪽에 자리가 없으면 아래로, 화면 옆으로 넘치지 않게 위치를 맞춤
//   ※ CLAUDE.md 규칙대로 용어가 페이지에 처음 나올 때는 본문 괄호 설명을 그대로 쓰고,
//     툴팁은 같은 용어가 다시 나오는 곳·그림 이름표처럼 괄호를 넣기 어려운 곳에 덧붙인다
// =============================================================
(function () {
  "use strict";
  const UI = (window.UI = window.UI || {});
  const GAP = 8, EDGE = 8, SHOW_DELAY = 120;

  const tip = document.createElement("div");
  tip.className = "ui-tooltip";
  tip.id = "ui-tooltip";
  tip.setAttribute("role", "tooltip");
  tip.dataset.surface = "stage";      // 어느 바탕 위에서도 같은 어두운 칸 (대비 일정)
  tip.hidden = true;
  document.body.appendChild(tip);

  let owner = null, timer = 0;

  function place(el) {
    const r = el.getBoundingClientRect();
    tip.style.left = "0px"; tip.style.top = "0px";
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let top = r.top - h - GAP, below = false;
    if (top < EDGE + 56) { top = r.bottom + GAP; below = true; }   // 위가 머리줄에 가리면 아래로
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(EDGE, Math.min(left, window.innerWidth - w - EDGE));
    tip.style.left = Math.round(left) + "px";
    tip.style.top = Math.round(top) + "px";
    tip.style.setProperty("--tip-arrow", Math.round(r.left + r.width / 2 - left) + "px");
    tip.classList.toggle("is-below", below);
  }
  function show(el) {
    clearTimeout(timer);
    if (owner && owner !== el) hide();
    owner = el;
    tip.textContent = el.dataset.tip;
    tip.hidden = false;
    place(el);
    el.setAttribute("aria-describedby", tip.id);
    el.setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => tip.classList.add("is-open"));
  }
  function hide() {
    clearTimeout(timer);
    if (!owner) return;
    owner.removeAttribute("aria-describedby");
    owner.setAttribute("aria-expanded", "false");
    owner = null;
    tip.classList.remove("is-open");
    tip.hidden = true;
  }

  function init(root) {
    (root || document).querySelectorAll("[data-tip]").forEach((el) => {
      if (el.dataset.uiReady) return;
      el.dataset.uiReady = "1";
      el.classList.add("ui-term");
      if (!el.matches("a, button, input, select, textarea, [tabindex]")) el.tabIndex = 0;   // 키보드로도 닿게
      el.setAttribute("aria-expanded", "false");
    });
  }

  // 이벤트는 문서 한 곳에서 (나중에 생긴 용어도 바로 동작)
  const termOf = (t) => t && t.closest && t.closest("[data-tip]");
  document.addEventListener("pointerover", (e) => {
    const el = termOf(e.target);
    if (!el || e.pointerType === "touch") return;
    clearTimeout(timer);
    timer = setTimeout(() => show(el), SHOW_DELAY);
  });
  document.addEventListener("pointerout", (e) => {
    const el = termOf(e.target);
    if (!el || e.pointerType === "touch" || el.contains(e.relatedTarget)) return;
    clearTimeout(timer);
    if (owner === el && document.activeElement !== el) hide();
  });
  document.addEventListener("focusin", (e) => { const el = termOf(e.target); if (el) show(el); else if (owner) hide(); });
  document.addEventListener("focusout", (e) => { if (termOf(e.target) === owner) hide(); });
  // 손가락: 누르면 열고, 다시 누르거나 바깥을 누르면 닫음 (누르기 직전에 열려 있었는지로 판단 — 누르면 초점도 생기므로)
  let downType = "", wasOpen = false;
  document.addEventListener("pointerdown", (e) => {
    downType = e.pointerType;
    const el = termOf(e.target);
    wasOpen = !!el && owner === el;
  });
  document.addEventListener("click", (e) => {
    const el = termOf(e.target);
    if (el && !el.matches("a[href], button")) {
      if (downType === "mouse") return;            // 마우스는 올리기만으로 열고 닫음
      if (wasOpen) hide(); else show(el);
      return;
    }
    if (owner && !tip.contains(e.target)) hide();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && owner) hide(); });
  window.addEventListener("scroll", () => owner && place(owner), { passive: true });
  window.addEventListener("resize", () => owner && place(owner));

  init();
  UI.tooltip = { init, show, hide };
})();
