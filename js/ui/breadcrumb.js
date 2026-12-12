// =============================================================
// 브레드크럼 (공용) — 하위 페이지 맨 위에 "지금 어디에 있는지" 길을 보여 준다
//   예) 처음 › ALD 장비 › 원리      처음 › 기초 › 진공      처음 › 디자인 시스템
//   · 표지(index.html)에는 안 나옴
//   · 길은 js/pages.js(PAGES·SECTIONS·EQUIP_SECTIONS)에서 자동으로 만듦 → 새 페이지도 pages.js에 한 줄이면 됨
//     (pages.js에 없는 페이지는 "처음 › 그 페이지 h1")
//   · 놓는 자리 (먼저 찾은 곳): 섹션 하위 페이지 머리(.sec-hero-inner, "돌아가기" 링크 대신) → 장비 무대 제목 옆(.stage-hero-meta)
//     → 공정 첫 화면 글(.hero-copy) → 본문 제목 상자(.page-head) → <main> 맨 앞
//   · 마크업: <nav aria-label="현재 위치"><ol> … <a aria-current="page"> (화면 읽기 프로그램 표준)
// 의존: js/pages.js, js/main.js(ROOT) — main.js가 이 파일을 불러옴
// =============================================================
(function () {
  "use strict";
  if (!document.body || document.body.dataset.root === undefined || typeof PAGES === "undefined") return;
  const path = location.pathname.replace(/\/$/, "/index.html");
  const rel = (p) => new URL(ROOT + p, location.href).pathname;
  if (path === rel("index.html")) return;                      // 표지
  if (document.querySelector("[data-ui-crumbs]")) return;       // 이미 만들었음 (견본 페이지의 예시 .ui-crumbs와 구분)

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // 표지의 묶음 위치 (index.html 안의 h2 id)
  const SECTION_ANCHOR = { guide: "guide/index.html", basics: "index.html#basics", process: "index.html#processes", equipment: "index.html", companies: "index.html#more", lab: "index.html#more" };

  const trail = [{ name: "처음", href: ROOT + "index.html" }];
  let eqHit = null;
  for (const key in (typeof EQUIP_SECTIONS === "object" ? EQUIP_SECTIONS : {})) {
    const eq = EQUIP_SECTIONS[key];
    const s = eq.list.find((x) => path === rel(eq.folder + x.id + ".html"));
    if (s) { eqHit = { eq, s }; break; }
  }
  if (eqHit) {
    // 장비 섹션 하위 페이지: 처음 › ALD 장비 › 원리
    // 기초 묶음은 eq.crumb("기초") · 표지 #basics로 (home에 #이 있으면 그대로)
    trail.push({ name: eqHit.eq.crumb || eqHit.eq.name + " 장비", href: ROOT + eqHit.eq.home + (eqHit.eq.home.includes("#") ? "" : "#sections") });
    trail.push({ name: eqHit.s.title });
  } else {
    const page = PAGES.find((p) => path === rel(p.path));
    if (page) {
      const sec = SECTIONS.find((s) => s.id === page.section);
      if (sec && SECTION_ANCHOR[sec.id] && rel(SECTION_ANCHOR[sec.id]) !== path) trail.push({ name: sec.title, href: ROOT + SECTION_ANCHOR[sec.id] });
      trail.push({ name: page.short || page.title });
    } else {
      const h1 = document.querySelector("h1");
      trail.push({ name: h1 ? h1.textContent.trim() : document.title.split("|")[0].trim() });
    }
  }

  const nav = document.createElement("nav");
  nav.className = "ui-crumbs";
  nav.dataset.uiCrumbs = "";
  nav.setAttribute("aria-label", "현재 위치");
  nav.innerHTML = "<ol>" + trail.map((t, i) => {
    const last = i === trail.length - 1;
    return `<li>${last
      ? `<a aria-current="page">${esc(t.name)}</a>`
      : `<a href="${t.href}">${esc(t.name)}</a>`}</li>`;
  }).join("") + "</ol>";

  const host = document.querySelector(".sec-hero-inner") || document.querySelector(".stage-hero-meta") ||
    document.querySelector(".hero-copy") || document.querySelector("main .page-head") || document.querySelector("main");
  if (!host) return;
  host.insertBefore(nav, host.firstChild);
  host.classList.add("has-crumbs");   // 섹션 하위 페이지: CSS가 "돌아가기" 링크를 숨김 (같은 길을 브레드크럼이 보여 주므로)
  document.dispatchEvent(new CustomEvent("ui:crumbs"));   // sections.js: 스크롤하면 머리 글자와 같이 사라지게 다시 모음
})();
