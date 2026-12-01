// =============================================================
// 토스트 알림 (공용) — 사용자가 한 일의 결과를 화면 아래에 잠깐 알린다
//   UI.toast("다시 볼 카드에 넣었습니다")
//   UI.toast("저장하지 못했습니다. 브라우저 저장이 꺼져 있습니다.", { tone: "warn", ms: 6000 })
//   · 쓰는 때: 버튼을 누른 결과가 화면에서 바로 안 보일 때(저장·복사·초기화). 오류 안내·중요한 내용은 화면 본문에
//   · 4초 뒤 사라짐, 마우스를 올리거나 초점이 있으면 기다림, × 버튼으로 바로 닫기, 한 번에 3개까지
//   · 화면 읽기: role="status"(공손하게 읽음). 움직임은 모션 토큰 → 움직임 줄이기면 즉시
// =============================================================
(function () {
  "use strict";
  const UI = (window.UI = window.UI || {});
  const MAX = 3;

  let region = null;
  function ensure() {
    if (region) return region;
    region = document.createElement("div");
    region.className = "ui-toasts";
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    region.dataset.surface = "stage";
    document.body.appendChild(region);
    return region;
  }

  function toast(message, opts) {
    const o = opts || {};
    const box = ensure();
    const el = document.createElement("div");
    el.className = "ui-toast" + (o.tone === "warn" ? " is-warn" : "");
    el.innerHTML = `<span class="ui-toast-msg"></span><button type="button" class="ui-toast-x" aria-label="알림 닫기">×</button>`;
    el.querySelector(".ui-toast-msg").textContent = message;
    box.appendChild(el);
    while (box.children.length > MAX) box.firstElementChild.remove();
    requestAnimationFrame(() => el.classList.add("is-in"));

    let left = o.ms || 4000, started = Date.now(), timer = 0, gone = false;
    const close = () => {
      if (gone) return;
      gone = true;
      clearTimeout(timer);
      el.classList.remove("is-in");
      el.classList.add("is-out");
      const ms = window.Motion ? Motion.ms("fast") : 0;
      setTimeout(() => el.remove(), ms);
    };
    const run = () => { started = Date.now(); timer = setTimeout(close, left); };
    const pause = () => { clearTimeout(timer); left -= Date.now() - started; };
    el.addEventListener("mouseenter", pause);
    el.addEventListener("mouseleave", run);
    el.addEventListener("focusin", pause);
    el.addEventListener("focusout", run);
    el.querySelector(".ui-toast-x").addEventListener("click", close);
    run();
    return { close };
  }

  UI.toast = toast;
})();
