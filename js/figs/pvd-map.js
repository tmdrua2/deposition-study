// =============================================================
// PVD 장비 화면 — 스퍼터 챔버 단면 지도 (equipment/pvd.html .pm-map)
//   · 부품(SVG <a class="pm-part">)을 가리키거나 Tab으로 고르면 오른쪽 설명 칸에 이름·한 줄 설명·이동 링크
//   · 이름·설명은 각 부품의 data-tip 글을 "이름 — 설명"으로 나눠 씀 (글은 HTML 한 곳에만)
//   · 화면 밖이면 입자 CSS 반복을 멈춤 (SxEngine 없이 직접 IntersectionObserver)
// =============================================================
(function () {
  "use strict";
  const fig = document.querySelector("[data-pm-map]");
  if (!fig) return;
  const info = fig.querySelector("[data-pm-info]");
  const parts = [...fig.querySelectorAll(".pm-part")];
  function show(a) {
    const [name, desc] = a.dataset.tip.split(" — ");
    parts.forEach((p) => p.classList.toggle("is-on", p === a));
    info.innerHTML = "";
    const k = document.createElement("p"); k.className = "pm-info-k"; k.textContent = "지금 가리킨 부품";
    const h = document.createElement("h3"); h.textContent = name;
    const d = document.createElement("p"); d.textContent = desc || "";
    const l = document.createElement("a"); l.href = a.getAttribute("href");
    l.textContent = /principle/.test(l.href) ? "원리 페이지에서 보기" : "장비 구성 페이지에서 보기";
    info.append(k, h, d, l);
  }
  parts.forEach((a) => {
    a.addEventListener("pointerenter", () => show(a));
    a.addEventListener("focus", () => show(a));
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((en) => fig.toggleAttribute("data-offscreen", !en[en.length - 1].isIntersecting)).observe(fig);
  }
})();
