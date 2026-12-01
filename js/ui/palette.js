// =============================================================
// 커맨드 팔레트 (공용) — 어느 페이지에서든 Cmd+K(맥) / Ctrl+K(윈도우)로 페이지 검색 창을 연다
//   · 검색 내용 = 표지 검색과 같음: js/main.js의 searchPages() (제목 + keywords, js/pages.js의 PAGES 전체)
//   · 빈 칸일 때: 최근 본 페이지(이 브라우저에만 저장) → 그 아래 장비 섹션 바로가기
//   · 키보드: ↑↓ 이동 · Enter 열기 · Esc 닫기 · Tab은 창 안에서만 돎(<dialog> 기본 동작)
//   · 마우스·휴대폰: 머리줄 오른쪽 "검색" 버튼
//   · 화면 읽기: 입력칸 role="combobox" + 결과 role="listbox"/"option" + aria-activedescendant
// 열고 닫는 움직임은 CSS(css/ui.css .ui-palette)의 모션 토큰 — 움직임 줄이기면 즉시
// 의존: js/pages.js(PAGES·SECTIONS·EQUIP_SECTIONS), js/main.js(ROOT·searchPages·isCurrentPage)
// =============================================================
(function () {
  "use strict";
  if (typeof PAGES === "undefined") return;

  const RECENT_KEY = "lbl-recent-pages";
  const RECENT_MAX = 5;
  const isMac = /Mac|iPhone|iPad/.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "");
  const KEY_LABEL = isMac ? "⌘K" : "Ctrl K";
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---------- 최근 본 페이지 (브라우저 저장소 — 못 쓰는 환경이면 조용히 건너뜀) ----------
  const here = PAGES.find((p) => isCurrentPage(p.path) && new URL(ROOT + p.path, location.href).pathname === location.pathname.replace(/\/$/, "/index.html"));
  function readRecent() {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]").filter((path) => PAGES.some((p) => p.path === path)); }
    catch (e) { return []; }
  }
  function saveRecent() {
    if (!here) return;
    try {
      const list = [here.path, ...readRecent().filter((p) => p !== here.path)].slice(0, RECENT_MAX + 1);
      localStorage.setItem(RECENT_KEY, JSON.stringify(list));
    } catch (e) {}
  }
  saveRecent();

  // 결과 한 줄에 붙일 묶음 이름: 장비 하위 페이지는 "ALD · 원리", 나머지는 섹션 이름
  function groupOf(p) {
    for (const key in (typeof EQUIP_SECTIONS === "object" ? EQUIP_SECTIONS : {})) {
      const eq = EQUIP_SECTIONS[key];
      if (p.path.startsWith(eq.folder)) {
        const s = eq.list.find((x) => p.path === eq.folder + x.id + ".html");
        return eq.name + (s ? " · " + s.title : "");
      }
    }
    const sec = SECTIONS.find((s) => s.id === p.section);
    return sec ? sec.title : "";
  }

  // ---------- 창 만들기 ----------
  const dlg = document.createElement("dialog");
  dlg.className = "ui-palette";
  dlg.setAttribute("aria-label", "페이지 검색");
  dlg.innerHTML = `
    <div class="ui-palette-box">
      <div class="ui-palette-top">
        <svg class="ui-palette-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        <input class="ui-palette-input" type="text" role="combobox" aria-expanded="true" aria-autocomplete="list"
               aria-controls="ui-palette-list" aria-label="페이지 검색어" placeholder="페이지 찾기: 예) 퍼지, 샤워헤드, 면접" autocomplete="off" spellcheck="false">
        <button type="button" class="ui-palette-close" aria-label="검색 닫기"><kbd>Esc</kbd></button>
      </div>
      <ul class="ui-palette-list" id="ui-palette-list" role="listbox" aria-label="검색 결과"></ul>
      <p class="ui-palette-foot" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> 이동</span><span><kbd>Enter</kbd> 열기</span><span><kbd>Esc</kbd> 닫기</span></p>
      <p class="sr-only" aria-live="polite" data-pal-count></p>
    </div>`;
  document.body.appendChild(dlg);

  const input = dlg.querySelector(".ui-palette-input");
  const list = dlg.querySelector(".ui-palette-list");
  const count = dlg.querySelector("[data-pal-count]");
  let items = [];      // 지금 보이는 결과 [{p, el}]
  let active = -1;
  let opener = null;   // 닫으면 초점을 돌려줄 곳

  function row(p, i) {
    const cur = here && here.path === p.path;
    return `<li role="option" id="ui-pal-opt-${i}" class="ui-palette-opt" aria-selected="false" data-i="${i}">
      <a href="${ROOT + p.path}" tabindex="-1">
        <span class="ui-palette-title">${esc(p.title)}</span>
        <span class="ui-palette-tag">${cur ? "보는 중 · " : ""}${esc(groupOf(p))}</span>
      </a></li>`;
  }

  function render() {
    const q = input.value.trim();
    let html = "", flat = [];
    const group = (label, pages) => {
      if (!pages.length) return;
      html += `<li role="presentation" class="ui-palette-group">${esc(label)}</li>`;
      pages.forEach((p) => { html += row(p, flat.length); flat.push(p); });
    };
    if (!q) {
      const recent = readRecent().filter((path) => !here || path !== here.path).slice(0, RECENT_MAX)
        .map((path) => PAGES.find((p) => p.path === path));
      group("최근 본 페이지", recent);
      group("주요 페이지", PAGES.filter((p) => !p.hidden && !recent.includes(p)));
    } else {
      group("검색 결과", searchPages(q));
    }
    if (!flat.length) {
      html = `<li role="presentation" class="ui-palette-empty">"${esc(q)}"에 맞는 페이지가 없습니다. 다른 낱말로 찾아 보세요 (예: 퍼지, 플라즈마, 샤워헤드).</li>`;
    }
    list.innerHTML = html;
    items = flat.map((p, i) => ({ p, el: list.querySelector(`#ui-pal-opt-${i}`) }));
    count.textContent = q ? `${flat.length}개 페이지` : "";
    setActive(flat.length ? 0 : -1, false);
  }

  function setActive(i, scroll = true) {
    if (items[active]) items[active].el.setAttribute("aria-selected", "false");
    active = i;
    if (items[active]) {
      items[active].el.setAttribute("aria-selected", "true");
      input.setAttribute("aria-activedescendant", items[active].el.id);
      if (scroll) items[active].el.scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  }

  function go(i) {
    const it = items[i];
    if (it) location.href = it.el.querySelector("a").href;
  }

  // ---------- 열기·닫기 (닫을 때 CSS 움직임이 끝난 뒤 실제로 닫음) ----------
  let closeTimer = 0;
  function open() {
    if (dlg.open) { input.select(); return; }
    clearTimeout(closeTimer);
    opener = document.activeElement;
    // 전체 메뉴가 열려 있으면 먼저 닫기
    const menu = document.querySelector(".site-menu.is-open .menu-close");
    if (menu) menu.click();
    input.value = "";
    render();
    dlg.classList.remove("is-closing");
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    requestAnimationFrame(() => dlg.classList.add("is-open"));
    input.focus();
  }
  function close() {
    if (!dlg.open) return;
    dlg.classList.remove("is-open");
    dlg.classList.add("is-closing");
    const ms = window.Motion ? Motion.ms("fast") : 0;
    closeTimer = setTimeout(() => {
      dlg.classList.remove("is-closing");
      if (dlg.close) dlg.close(); else dlg.removeAttribute("open");
      if (opener && opener.focus) opener.focus();
    }, ms);
  }

  input.addEventListener("input", render);
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); if (items.length) setActive((active + 1) % items.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (items.length) setActive((active - 1 + items.length) % items.length); }
    else if (e.key === "Home" && items.length && !input.value) { e.preventDefault(); setActive(0); }
    else if (e.key === "End" && items.length && !input.value) { e.preventDefault(); setActive(items.length - 1); }
    else if (e.key === "Enter") { e.preventDefault(); go(active); }
  });
  list.addEventListener("mousemove", (e) => {
    const li = e.target.closest(".ui-palette-opt");
    if (li && +li.dataset.i !== active) setActive(+li.dataset.i, false);
  });
  dlg.querySelector(".ui-palette-close").addEventListener("click", close);
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); });   // Esc
  dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });  // 바깥(어두운 곳) 누르면 닫힘

  // 어디서든 Cmd+K / Ctrl+K
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (dlg.open) close(); else open();
    }
  });

  // ---------- 머리줄 "검색" 버튼 ----------
  const headerInner = document.querySelector("#site-header .header-inner");
  const menuBtn = headerInner && headerInner.querySelector(".menu-btn");
  if (menuBtn) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "hdr-search";
    btn.setAttribute("aria-label", `페이지 검색 (${isMac ? "Command" : "Ctrl"} + K)`);
    btn.setAttribute("aria-haspopup", "dialog");
    btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span class="hdr-search-text">검색</span><kbd class="hdr-search-kbd">${KEY_LABEL}</kbd>`;
    btn.addEventListener("click", open);
    const tools = document.createElement("div");
    tools.className = "header-tools";
    menuBtn.replaceWith(tools);
    tools.append(btn, menuBtn);
  }

  window.Palette = { open, close };
})();
