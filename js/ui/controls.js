// =============================================================
// 입력 부품 (공용): 토글 · 세그먼트 컨트롤 · 아코디언
//   HTML만 정해진 모양으로 쓰면 이 파일이 저절로 동작을 붙인다 (나중에 생긴 것은 UI.controls.init(상자))
//   모양·색·움직임은 css/ui.css (모션 토큰 → 움직임 줄이기면 즉시)
//
// ① 토글 (켜기/끄기 한 가지) — 예: "흐름 점 보기", "답 먼저 보기"
//   <button type="button" class="ui-toggle" role="switch" aria-checked="false">
//     <span class="ui-toggle-track" aria-hidden="true"><span class="ui-toggle-thumb"></span></span>
//     <span class="ui-toggle-label">흐름 점 보기</span>
//   </button>
//   → 누르면 aria-checked가 바뀌고 "change" 이벤트 (e.detail.checked)
//
// ② 세그먼트 컨트롤 (여럿 중 하나 고르기, 2~5개) — 예: 단일/이중 주파수, 한 챔버/모든 챔버
//   <div class="ui-seg" role="radiogroup" aria-label="주파수 방식">
//     <button type="button" role="radio" aria-checked="true" data-value="single">단일</button>
//     <button type="button" role="radio" aria-checked="false" data-value="dual">이중</button>
//   </div>
//   → ←→(↑↓) 키로 이동하며 바로 고름, Home/End, "change" 이벤트 (e.detail.value, e.detail.index)
//
// ③ 아코디언 (펼쳐 읽기) — 예: 증상별 점검 순서, 보충 설명
//   <details class="ui-acc"><summary>질문 또는 제목</summary><div class="ui-acc-body">…</div></details>
//   → 기본 <details> 그대로(키보드·화면 읽기·검색 찾기 OK) + 열고 닫을 때 높이가 부드럽게
//     같은 name="그룹"을 주면 하나만 열림 (브라우저 기본 기능)
// =============================================================
(function () {
  "use strict";
  const UI = (window.UI = window.UI || {});
  const fire = (el, detail) => el.dispatchEvent(new CustomEvent("change", { bubbles: true, detail }));

  // ---------- ① 토글 ----------
  function initToggle(btn) {
    if (btn.dataset.uiReady) return;
    btn.dataset.uiReady = "1";
    if (!btn.hasAttribute("aria-checked")) btn.setAttribute("aria-checked", "false");
    btn.addEventListener("click", () => {
      const on = btn.getAttribute("aria-checked") !== "true";
      btn.setAttribute("aria-checked", String(on));
      fire(btn, { checked: on });
    });
  }

  // ---------- ② 세그먼트 컨트롤 ----------
  function initSeg(group) {
    if (group.dataset.uiReady) return;
    group.dataset.uiReady = "1";
    const opts = [...group.querySelectorAll('[role="radio"]')];
    if (!opts.length) return;
    if (!opts.some((o) => o.getAttribute("aria-checked") === "true")) opts[0].setAttribute("aria-checked", "true");

    // 선택 표시(밑판)를 고른 칸 위치로: CSS 변수 --seg-x·--seg-w (transform으로 움직여 가벼움)
    function place() {
      const cur = opts.find((o) => o.getAttribute("aria-checked") === "true");
      if (!cur) return;
      group.style.setProperty("--seg-x", cur.offsetLeft + "px");
      group.style.setProperty("--seg-w", cur.offsetWidth + "px");
      if (!group.classList.contains("is-placed")) {
        group.classList.add("is-placed");
        requestAnimationFrame(() => group.classList.add("is-anim"));   // 처음 자리 잡을 때는 미끄러지지 않게
      }
    }
    function select(i, focus) {
      opts.forEach((o, k) => {
        o.setAttribute("aria-checked", String(k === i));
        o.tabIndex = k === i ? 0 : -1;      // 칸 묶음 안에서는 화살표로, Tab은 묶음 하나만 (radio 표준)
      });
      if (focus) opts[i].focus();
      place();
      fire(group, { value: opts[i].dataset.value, index: i });
    }
    opts.forEach((o, i) => {
      o.tabIndex = o.getAttribute("aria-checked") === "true" ? 0 : -1;
      o.addEventListener("click", () => { if (o.getAttribute("aria-checked") !== "true") select(i, false); });
      o.addEventListener("keydown", (e) => {
        const n = opts.length;
        let to = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") to = (i + 1) % n;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") to = (i - 1 + n) % n;
        else if (e.key === "Home") to = 0;
        else if (e.key === "End") to = n - 1;
        if (to !== null) { e.preventDefault(); select(to, true); }
      });
    });
    place();
    if (window.ResizeObserver) new ResizeObserver(place).observe(group);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  }

  // ---------- ③ 아코디언: <details>를 그대로 두고 높이만 부드럽게 ----------
  function initAcc(d) {
    if (d.dataset.uiReady) return;
    d.dataset.uiReady = "1";
    const summary = d.querySelector(":scope > summary");
    const body = d.querySelector(":scope > .ui-acc-body");
    if (!summary || !body) return;
    let anim = null, closing = false;
    summary.addEventListener("click", (e) => {
      const M = window.Motion;
      if (!M || M.reduced || !body.animate) return;          // 움직임 줄이기: 기본 동작 그대로 (즉시)
      e.preventDefault();
      if (anim && closing) { anim.cancel(); closing = false; return; }   // 닫히는 중에 다시 누르면 그대로 열어 둠
      if (anim) anim.cancel();
      const opening = !d.open;
      closing = !opening;
      if (opening) {
        // 같은 name 그룹에서 열린 다른 것은 브라우저가 닫아 줌
        d.open = true;
        const h = body.offsetHeight;
        anim = body.animate([{ height: "0px", opacity: 0 }, { height: h + "px", opacity: 1 }],
          { duration: M.ms("base"), easing: M.css("standard") });
      } else {
        const h = body.offsetHeight;
        anim = body.animate([{ height: h + "px", opacity: 1 }, { height: "0px", opacity: 0 }],
          { duration: M.ms("fast"), easing: M.css("exit") });
        anim.onfinish = () => { d.open = false; closing = false; };
      }
      body.style.overflow = "hidden";
      anim.addEventListener("finish", () => { body.style.overflow = ""; anim = null; });
      anim.addEventListener("cancel", () => { body.style.overflow = ""; });
    });
  }

  function init(root) {
    const r = root || document;
    r.querySelectorAll(".ui-toggle").forEach(initToggle);
    r.querySelectorAll(".ui-seg").forEach(initSeg);
    r.querySelectorAll("details.ui-acc").forEach(initAcc);
  }
  init();
  UI.controls = { init };
})();
