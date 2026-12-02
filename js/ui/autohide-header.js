// =============================================================
// 자동 숨김 헤더 (공용) — 마우스가 있는 기기에서만 상단 바를 스크롤하면 위로 숨기고, 마우스를 맨 위로 가져가면 내려오게 한다
//   · 첫 화면(머리말 영역)에서는 항상 보임 · 맨 위로 돌아와도 항상 보임
//   · 항상 보이는 때: 바 안에 초점(Tab) · 메뉴 열림 · 커맨드 팔레트 열림 · 마우스가 바 위
//   · 터치 기기(휴대폰·태블릿)는 아무것도 안 함 → 지금처럼 항상 보임
//   · 숨고 나타나는 모양은 css/ui.css의 .is-hdr-hidden (모션 토큰) — 움직임 줄이기·?still=1이면 시간 0 = 즉시
//   · 바 색이 배경 따라 바뀌는 기존 동작은 건드리지 않음 (움직임만 translate로 따로 처리)
// 의존: main.js가 불러옴 (헤더는 main.js가 그리므로 준비될 때까지 기다림)
// =============================================================
(function () {
  "use strict";
  // 마우스가 있는 기기만 (CSS의 @media와 같은 조건)
  if (!window.matchMedia || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  const ZONE = 24;          // 화면 맨 위 이 높이(px) 안에 마우스가 오면 바가 내려옴 (감지 영역)
  const HIDE_DELAY = 600;   // 마우스가 바를 벗어난 뒤 다시 숨기까지 기다리는 시간(ms)

  function start() {
    const header = document.getElementById("site-header");
    if (!header || !header.firstElementChild) return false;   // 아직 안 그려짐
    let hover = false;      // 마우스가 바 위에 있음
    let peek = false;       // 마우스가 맨 위 감지 영역에 있음
    let timer = 0;

    // 첫 화면(머리말 영역)을 지났는지: 화면 높이의 절반 이상 내려왔을 때
    //   성능: 헤더 높이는 미리 재 둠(창 크기가 바뀔 때만 다시) — 스크롤마다 offsetHeight를 읽으면 강제 레이아웃이 생김
    let headH = header.offsetHeight;
    const pastHead = () => window.scrollY > Math.max(headH, window.innerHeight * 0.5);
    // 항상 보여야 하는 상황: 바 안 초점 · 메뉴 · 팔레트
    const pinned = () =>
      header.contains(document.activeElement) && document.activeElement !== document.body ||
      document.body.classList.contains("menu-open") ||
      !!document.querySelector("dialog.ui-palette[open]");

    let shown = null;     // 지금 상태 (바뀔 때만 class를 씀)
    function update() {
      const hide = pastHead() && !hover && !peek && !pinned();
      if (hide === shown) return;
      shown = hide;
      header.classList.toggle("is-hdr-hidden", hide);
      // 바가 숨으면 <html>에도 표시 → css/ui.css가 --sticky-top(고정 그림이 붙는 높이)을 0으로 부드럽게 줄임
      document.documentElement.classList.toggle("hdr-hidden", hide);
    }
    // 잠시 뒤 다시 숨김 (마우스가 벗어난 순간 바로 숨으면 어지러우니)
    function later() { clearTimeout(timer); timer = setTimeout(update, HIDE_DELAY); }

    // 스크롤: 한 프레임에 한 번만 판단
    let raf = 0;
    window.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); }, { passive: true });
    window.addEventListener("resize", () => { headH = header.offsetHeight; update(); });
    document.addEventListener("mousemove", (e) => {
      const inZone = e.clientY <= ZONE;
      if (inZone === peek) return;
      peek = inZone;
      if (peek) { clearTimeout(timer); update(); } else later();
    }, { passive: true });
    document.documentElement.addEventListener("mouseleave", () => { peek = false; later(); });  // 마우스가 창 밖으로 나감
    header.addEventListener("mouseenter", () => { hover = true; clearTimeout(timer); update(); });
    header.addEventListener("mouseleave", () => { hover = false; later(); });
    header.addEventListener("focusin", () => { clearTimeout(timer); update(); });
    header.addEventListener("focusout", () => setTimeout(update, 0));   // 초점이 옮겨 간 뒤에 판단
    // 메뉴(body.menu-open)·팔레트(dialog open)가 열리고 닫히는 것을 지켜봄
    //   성능: 예전에는 body 아래 모든 요소의 class를 지켜봐서, 시뮬레이션이 매 프레임 그림 속 class를 바꿀 때마다
    //   update()가 돌았음(진공 페이지 스크롤 5초에 약 1.5초). → body 자신의 class + 문서 안 "open" 속성만 지켜봄
    new MutationObserver(update).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    new MutationObserver((recs) => { if (recs.some((r) => r.target.localName === "dialog")) update(); })
      .observe(document.body, { attributes: true, attributeFilter: ["open"], subtree: true });
    update();
    return true;
  }

  function init() {
    if (start()) return;
    // 헤더가 아직 비어 있으면 잠깐 기다림
    const mo = new MutationObserver(() => { if (start()) mo.disconnect(); });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
