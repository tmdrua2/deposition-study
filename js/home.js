// =============================================================
// 표지(index.html) — 2026-12-02 개편 (같은 날 팹 팔레트로 겉모습 변경: 색은 css/tokens.css 팹 팔레트)
//   장면 1 첫 화면: 검색 버튼(커맨드 팔레트) · 스크롤하면 배경 세 겹이 다른 속도로 움직임(패럴랙스)
//              웨이퍼 그림은 js/home-wafer.js (캔버스, 증착 간섭색)
//   장면 2 장비 갤러리: MENU_GROUPS "증착 장비"로 같은 크기 카드 5장 → 화면에 들어오면 차례로 등장(stagger)
//   장면 3 확대: 마우스를 0.3초 올려 두면(호버 인텐트) 그 카드만 슬로모션으로 커지고 나머지는 흐려짐(포커스 모드)
//               누르면 카드가 장비 페이지 첫 무대로 커지며 이동(View Transitions 공유 요소, js/main.js가 도착 쪽 처리)
//               휴대폰: 한 번 탭 = 확대 미리보기, 한 번 더 = 이동 · 키보드: Tab 이동, Enter 열기 · 준비 중 = 토스트 안내
//   장면 4 아래 목차: 전공 기초 카드 3장(작은 그림 미리보기) · 8대 공정 자리 · 장비사·실습 기록
//   상단 바 색: 지금 바 아래 화면 색에 맞춤 (body[data-hdr])
//
// 가볍게: 장비 그림(data/*.js + render-iso.js)은 갤러리가 화면에 가까워질 때, GSAP는 첫 화면이 그려진 뒤에 불러옴(Lazy)
// 정지 화면(움직임 줄이기·?still=1·데이터 절약·저사양 → MotionPref): 패럴랙스·등장·확대 없이 정적 카드, 누르면 바로 이동
// 시간·곡선은 모션 토큰(Motion.dur / "ds-*")만 씀
// =============================================================
(function () {
  "use strict";
  if (typeof MENU_GROUPS === "undefined") return;

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const toneOf = (path) => path.split("/").pop().replace(".html", "");     // equipment/ald.html → ald
  const groupOf = (title) => MENU_GROUPS.find((g) => g.title === title);
  const STILL = !!(window.MotionPref && MotionPref.reason());                // 정지 화면 여부
  const INTENT_MS = 300;                                                     // 호버 인텐트: 이만큼 머물러야 확대
  if (STILL) document.body.classList.add("cv-static");

  // 공용 부품(Motion·Lazy·Palette·UI.toast)은 main.js가 늦게 넣으므로 준비된 뒤에 실행
  function whenUi(fn) {
    if (window.Motion && window.Lazy) fn();
    else window.addEventListener("load", fn, { once: true });
  }

  // ---------- 장면 1: 검색 버튼 → 커맨드 팔레트 ----------
  const searchBtn = document.getElementById("cv-search");
  if (searchBtn) {
    const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    searchBtn.querySelector("kbd").textContent = isMac ? "⌘ K" : "Ctrl K";
    searchBtn.addEventListener("click", () => { if (window.Palette) Palette.open(); });
  }

  // 성능: 첫 화면이 화면 밖으로 나가면 웨이퍼 회전·단면 쌓임·큐 반복 움직임을 멈춤 (css/ui.css [data-offscreen])
  const heroSec = document.querySelector(".cv-hero");
  if (heroSec && !STILL && "IntersectionObserver" in window) {
    new IntersectionObserver((en) => {
      heroSec.toggleAttribute("data-offscreen", !en[en.length - 1].isIntersecting);
    }).observe(heroSec);
  }

  // ---------- 장면 2: 장비 카드 ----------
  // 카드 글: 한글 이름 · 영문 이름 · 한 줄 설명 (설명은 각 장비 페이지 원리 요약, 수치 없음)
  const INFO = {
    pecvd: { abbr: "PECVD", ko: "플라즈마 화학 기상 증착", en: "Plasma-Enhanced CVD",
      line: "플라즈마로 원료 기체를 쪼개 낮은 온도에서 막을 쌓습니다." },
    ald: { abbr: "ALD", ko: "원자층 증착", en: "Atomic Layer Deposition",
      line: "원료와 반응 기체를 번갈아 넣어 원자층 단위로 쌓습니다." },
    pvd: { abbr: "PVD", ko: "물리 기상 증착", en: "Physical Vapor Deposition",
      line: "타깃을 이온으로 두드려 떨어져 나온 원자를 쌓습니다." },
    epi: { abbr: "Epi", ko: "에피택시", en: "Epitaxy",
      line: "기판의 결정 배열을 그대로 이어 단결정 막을 키웁니다." },
    ecd: { abbr: "ECD", ko: "전기도금", en: "Electrochemical Deposition",
      line: "전해액 속에서 전류로 구리를 배선 홈에 채웁니다." },
  };
  const grid = document.getElementById("lineup");
  const equip = groupOf("증착 장비");
  if (grid && equip) {
    grid.innerHTML = equip.items.map((it) => {
      const ms = menuState(it), st = ms.status;
      const ready = st === "done" || ms.open;        // 완성 또는 "장비 화면 완성 · 내용 작성 중" → 열 수 있음
      const tone = toneOf(it.path);
      const inf = INFO[tone] || { abbr: it.name, ko: it.name, en: it.en, line: it.desc };
      const status = st === "done" ? "완성 · 보러 가기" : ready ? esc(ms.label) : "준비 중";
      const inner = `
        <span class="eq-fig-wrap" aria-hidden="true"><span class="eq-fig ui-skel" data-equip="${tone}"></span></span>
        <span class="eq-body">
          <span class="eq-abbr">${esc(inf.abbr)}</span>
          <span class="eq-ko">${esc(inf.ko)}</span>
          <span class="eq-en">${esc(inf.en)}</span>
          <span class="eq-desc">${esc(inf.line)}</span>
          <span class="eq-status">${status}</span>
          <span class="eq-hint">한 번 더 누르면 ${ready ? "열립니다" : "안내가 나옵니다"}</span>
        </span>`;
      return ready
        ? `<li class="eq-card is-done" data-tone="${tone}"><a class="eq-link" href="${ROOT + it.path}">${inner}</a></li>`
        : `<li class="eq-card is-soon" data-tone="${tone}" data-name="${esc(inf.abbr)}"><button class="eq-link" type="button">${inner}</button></li>`;
    }).join("");
  }
  const cards = grid ? [...grid.querySelectorAll(".eq-card")] : [];

  // ---------- 장면 3: 포커스 모드(확대) · 누르기 ----------
  if (grid) {
    const zoom = !STILL;
    if (zoom) grid.classList.add("is-motion");
    let focused = null, timer = 0, lastInput = "mouse";

    function setFocus(card, how) {
      if (!zoom) return;
      if (focused && focused !== card) focused.classList.remove("is-focus", "is-touch");
      focused = card || null;
      grid.classList.toggle("has-focus", !!focused);
      if (focused) {
        focused.classList.add("is-focus");
        focused.classList.toggle("is-touch", how === "touch");
      }
    }

    grid.addEventListener("pointerdown", (e) => { lastInput = e.pointerType || "mouse"; }, true);
    grid.addEventListener("keydown", (e) => {
      lastInput = "keyboard";
      if (e.key === "Escape") setFocus(null);
    });
    // 마우스: 0.3초 머물면 확대, 카드 밖으로 나가면 기다림 취소, 갤러리 밖으로 나가면 원래대로
    cards.forEach((card) => {
      card.addEventListener("pointerenter", (e) => {
        if (e.pointerType !== "mouse") return;
        clearTimeout(timer);
        timer = setTimeout(() => setFocus(card, "mouse"), INTENT_MS);
      });
      card.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") clearTimeout(timer); });
    });
    grid.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "mouse") return;
      clearTimeout(timer);
      setFocus(null);
    });
    // 키보드: Tab으로 들어온 카드는 바로 확대 (초점 테두리 + 확대)
    grid.addEventListener("focusin", (e) => {
      const card = e.target.closest(".eq-card");
      if (card && lastInput === "keyboard") setFocus(card, "keyboard");
    });
    grid.addEventListener("focusout", (e) => {
      if (lastInput === "keyboard" && !grid.contains(e.relatedTarget)) setFocus(null);
    });
    // 바깥을 누르면 휴대폰 미리보기 닫기
    document.addEventListener("pointerdown", (e) => { if (!grid.contains(e.target)) setFocus(null); });

    grid.addEventListener("click", (e) => {
      const link = e.target.closest(".eq-link");
      if (!link) return;
      const card = link.closest(".eq-card");
      // 휴대폰 첫 탭 = 확대 미리보기
      if (zoom && lastInput === "touch" && focused !== card) {
        e.preventDefault();
        setFocus(card, "touch");
        return;
      }
      if (card.classList.contains("is-soon")) {
        if (window.UI && UI.toast) UI.toast(`${card.dataset.name} 장비 페이지는 준비 중입니다. 완성되면 이 카드에서 바로 열립니다.`);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;   // 새 탭 열기는 그대로
      // 공유 요소 전환: 이 카드에만 이름 → 장비 페이지 무대(같은 이름)로 커짐. 미지원 브라우저는 그냥 이동
      if (!STILL) {
        link.style.viewTransitionName = "equip-hero";
        try { sessionStorage.setItem("vt-equip", "1"); } catch (_) { /* 저장 꺼짐: 일반 전환 */ }
      }
    });
    // 뒤로 가기로 돌아왔을 때(페이지 보관) 이름·확대 정리
    window.addEventListener("pageshow", () => {
      grid.querySelectorAll(".eq-link").forEach((l) => { l.style.viewTransitionName = ""; });
      setFocus(null);
    });
  }

  // ---------- 장면 4: 전공 기초 카드 (그림 미리보기 = 각 페이지 그림을 아주 작게 줄인 모양) ----------
  const subRow = (y) => Array.from({ length: 14 }, (_, i) => `<circle class="bxp-sub" cx="${16 + i * 16}" cy="${y}" r="7"/>`).join("");
  const PREVIEW = {
    "basics/vacuum.html": `
      <rect class="bxp-wall" x="22" y="22" width="152" height="96" rx="10"/>
      <path class="bxp-wall" d="M174 58 H204 M174 82 H204"/>
      <rect class="bxp-pump" x="204" y="48" width="18" height="44" rx="3"/>
      <g class="bxp-anim bxp-drift">
        <circle class="bxp-gas" cx="58" cy="50" r="5"/><circle class="bxp-gas" cx="92" cy="86" r="5"/>
        <circle class="bxp-gas" cx="122" cy="46" r="5"/><circle class="bxp-gas" cx="142" cy="94" r="5"/>
        <circle class="bxp-gas" cx="66" cy="98" r="5"/><circle class="bxp-gas" cx="152" cy="64" r="5"/>
        <circle class="bxp-imp" cx="104" cy="66" r="4.5"/><circle class="bxp-imp" cx="46" cy="74" r="4.5"/>
      </g>`,
    "basics/plasma.html": `
      <defs><radialGradient id="bxp-glow"><stop offset="0" class="bxp-glow-a"/><stop offset="1" class="bxp-glow-b"/></radialGradient></defs>
      <rect class="bxp-sheath" x="28" y="28" width="184" height="12"/><rect class="bxp-sheath" x="28" y="100" width="184" height="12"/>
      <ellipse class="bxp-anim bxp-breathe" cx="120" cy="70" rx="96" ry="30" fill="url(#bxp-glow)"/>
      <rect class="bxp-plate" x="28" y="18" width="184" height="10" rx="2"/><rect class="bxp-plate" x="28" y="112" width="184" height="10" rx="2"/>
      <circle class="bxp-el" cx="70" cy="62" r="2.2"/><circle class="bxp-el" cx="110" cy="80" r="2.2"/><circle class="bxp-el" cx="152" cy="58" r="2.2"/>
      <circle class="bxp-el" cx="178" cy="80" r="2.2"/><circle class="bxp-el" cx="92" cy="74" r="2.2"/>
      <g class="bxp-ion"><circle cx="130" cy="66" r="5"/><path d="M127 66h6M130 63v6"/></g>
      <g class="bxp-ion"><circle cx="82" cy="58" r="5"/><path d="M79 58h6M82 55v6"/></g>
      <g class="bxp-ion"><circle cx="164" cy="72" r="5"/><path d="M161 72h6M164 69v6"/></g>`,
    "basics/thin-film-growth.html": `
      ${subRow(118)}${subRow(132)}
      <circle class="bxp-film" cx="52" cy="104" r="6"/><circle class="bxp-film" cx="66" cy="104" r="6"/><circle class="bxp-film" cx="59" cy="92" r="6"/>
      <circle class="bxp-film" cx="128" cy="104" r="6"/><circle class="bxp-film" cx="142" cy="104" r="6"/><circle class="bxp-film" cx="156" cy="104" r="6"/>
      <circle class="bxp-film" cx="135" cy="92" r="6"/><circle class="bxp-film" cx="149" cy="92" r="6"/><circle class="bxp-film" cx="142" cy="80" r="6"/>
      <circle class="bxp-film" cx="200" cy="104" r="6"/>
      <circle class="bxp-tracer bxp-anim bxp-fall" cx="100" cy="104" r="6"/>`,
  };
  const basics = groupOf("기초");
  const bxBox = document.getElementById("index-basics");
  if (bxBox && basics) {
    bxBox.innerHTML = basics.items.map((it) => `
      <li class="bx-card"><a href="${ROOT + it.path}">
        <span class="bx-prev" aria-hidden="true"><svg viewBox="0 0 240 140" focusable="false">${PREVIEW[it.path] || ""}</svg></span>
        <span class="bx-title"><span class="bx-ko">${esc(it.name)}</span><span class="bx-en">${esc(it.en)}</span></span>
        <span class="bx-desc">${esc(it.desc)}</span>
      </a></li>`).join("");
  }

  // 장비사·실습 기록 (기존 목록 모양 그대로)
  const STATUS = { done: "완성", wip: "작성 중", soon: "준비 중" };
  const more = groupOf("더보기"), moreBox = document.getElementById("index-more");
  if (moreBox && more) {
    moreBox.innerHTML = more.items.map((it) => {
      const st = menuState(it).status;
      return `
        <li><a class="ix-row" href="${ROOT + it.path}">
          <span class="ix-name">${esc(it.name)}</span>
          <span class="ix-en">${esc(it.en)}</span>
          <span class="ix-desc">${esc(it.desc)}</span>
          <span class="ix-status is-${st}">${STATUS[st]}</span>
        </a></li>`;
    }).join("");
  }

  // ---------- 상단 바 색 (2026-12-02 팹 팔레트): 바 아래 화면이
  //   클린룸 흰색(장비 갤러리 가운데·장비사 목록)이면 white, 짙은 스틸(사이트 소개)이면 steel, 나머지(연회색) light ----------
  const gallery = document.querySelector(".cv-gallery");
  const secMore = document.querySelector(".cover-sec.is-more"), secAbout = document.querySelector(".cover-sec.is-about");
  function themeNow() {
    const y = 36;                                   // 바 가운데 높이
    let t = "light";
    if (gallery) {
      const g = gallery.getBoundingClientRect();
      if (g.top + 96 < y && g.bottom - 96 > y) t = "white";   // 갤러리 위·아래 끝은 연회색으로 녹아듦
    }
    if (secMore && secMore.getBoundingClientRect().top + 120 < y) t = "white";
    if (secAbout && secAbout.getBoundingClientRect().top + 200 < y) t = "steel";
    if (document.body.dataset.hdr !== t) document.body.dataset.hdr = t;
  }
  let hdrRaf = 0;
  const onScroll = () => { if (!hdrRaf) hdrRaf = requestAnimationFrame(() => { hdrRaf = 0; themeNow(); }); };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  window.addEventListener("scrollend", themeNow);
  window.addEventListener("hashchange", themeNow);
  window.addEventListener("pageshow", themeNow);
  themeNow();

  // ---------- 장비 그림 (늦게 불러와 그림) ----------
  // 표지용: 팹 바닥 아래(서브팹)에 있는 부품과 그 자식·복사본, 아래로 내려가는 배관을 뺀다 → 모두 같은 바닥에 섬
  function aboveFloor(eq) {
    const drop = new Set();
    eq.parts.forEach((p) => {
      if (!p.parent && p.pos && p.pos[2] < 0) drop.add(p.id);
      if (p.shape === "pipe" && p.path && p.path.some((pt) => pt[2] < 0)) drop.add(p.id);
    });
    let grew = true;
    while (grew) {
      grew = false;
      eq.parts.forEach((p) => {
        if (drop.has(p.id)) return;
        if ((p.parent && drop.has(p.parent)) || (p.copyOf && drop.has(p.copyOf))) { drop.add(p.id); grew = true; }
      });
    }
    return Object.assign({}, eq, { site: null, parts: eq.parts.filter((p) => !drop.has(p.id)) });
  }
  function dataOf(id) {
    if (window.EQUIPMENT && window.EQUIPMENT[id]) return aboveFloor(window.EQUIPMENT[id]);
    if (window.EQUIPMENT_LINEUP && window.EQUIPMENT_LINEUP[id]) return window.EQUIPMENT_LINEUP[id];
    return null;
  }
  // 그림틀에 맞춤: 조립된 장비 몸체가 틀 안에 들어가고, 바닥(맨 아래 점)이 틀 아래 끝에 닿게
  const figs = [];
  function fit(f) {
    const w = f.box.clientWidth, h = f.box.clientHeight;
    if (!w || !h) return;
    const vb = f.info.viewBox, body = f.info.assembledBody;
    const s = Math.min(w / (body[2] - body[0]), h / (body[3] - body[1]));
    f.scene.style.width = vb[2] * s + "px";
    f.scene.style.height = vb[3] * s + "px";
    f.scene.style.left = w / 2 - ((body[0] + body[2]) / 2 - vb[0]) * s + "px";
    f.scene.style.top = h - (body[3] - vb[1]) * s + "px";
  }
  // ---------- 성능: 그린 장비 그림을 이미지 한 장으로 굳히기 (2026-12-02) ----------
  //   IsoRender는 장비 하나에 SVG 요소를 1,000개 넘게 만든다(카드 5장이면 약 6,700개).
  //   표지 카드 그림은 움직이지 않으므로, 한 번 그린 뒤 → 색·선 굵기(CSS 계산값)를 속성으로 박아 넣고
  //   → 층(div > svg)들을 SVG 하나로 합쳐 → <img>로 바꾼다. 브라우저는 그림을 "사진 한 장"으로 다루게 되어
  //   스크롤·호버 확대 때 수천 개 요소를 다시 그리지 않는다. (측정: 긴 작업 20 → 0, 레이어 합성 시간 약 1/4)
  const SVGNS = "http://www.w3.org/2000/svg";
  const INHERIT = ["fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray",
    "stroke-dashoffset", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "paint-order"];   // 부모에게 물려받는 속성
  // visibility는 넣지 않음: 카드가 등장 애니메이션 전(visibility: hidden)일 때 굳히면 그림이 영영 숨겨지기 때문
  const OWN = { opacity: "1", "mix-blend-mode": "normal", filter: "none" };                                       // 물려받지 않음 (기본값이면 생략)
  // 1) 먼저 모든 요소의 계산값을 읽기만 함(out에 모음) → 2) 다 읽은 뒤 한꺼번에 씀
  //    (읽는 중에 class를 지우면 자식의 선택자가 깨지고, 읽기·쓰기를 섞으면 매번 다시 계산해서 느림)
  function bake(el, parentCs, out) {
    const cs = getComputedStyle(el);
    if (cs.display === "none") { out.push([el, null]); return; }
    let css = "";
    INHERIT.forEach((p) => { const v = cs.getPropertyValue(p); if (!parentCs || v !== parentCs[p]) css += p + ":" + v + ";"; });
    Object.keys(OWN).forEach((p) => { const v = cs.getPropertyValue(p); if (v !== OWN[p]) css += p + ":" + v + ";"; });
    if (el.localName === "stop") css += "stop-color:" + cs.stopColor + ";stop-opacity:" + cs.stopOpacity + ";";
    out.push([el, css.replace(/url\("[^"#]*(#[^"]+)"\)/g, "url($1)")]);   // url(#id)는 파일 안 참조로
    const mine = {};
    INHERIT.forEach((p) => { mine[p] = cs.getPropertyValue(p); });
    [...el.children].forEach((c) => bake(c, mine, out));
  }
  function applyBaked(out) {
    out.forEach(([el, css]) => {
      if (css === null) { el.remove(); return; }
      el.removeAttribute("class");
      if (css) el.setAttribute("style", css);
    });
  }
  function toImage(f) {
    const vb = f.info.viewBox;
    const root = document.createElementNS(SVGNS, "svg");
    root.setAttribute("xmlns", SVGNS);
    root.setAttribute("viewBox", vb.join(" "));
    // 층 순서 = 화면에 겹치는 순서 (z-index, 같으면 문서 순서)
    const layers = [...f.scene.children].filter((d) => d.classList.contains("iso-layer"))
      .map((d, i) => ({ d: d, i: i, z: parseFloat(d.style.zIndex) || 0 }))
      .sort((a, b) => a.z - b.z || a.i - b.i);
    const pct = (v) => (parseFloat(v) || 0) / 100;
    const out = [];
    layers.forEach(({ d }) => { const svg = d.querySelector("svg"); if (svg) bake(svg, null, out); });
    applyBaked(out);
    layers.forEach(({ d }) => {
      const svg = d.querySelector("svg");
      if (!svg) return;
      const floor = d.classList.contains("iso-layer-floor");
      svg.setAttribute("x", floor ? vb[0] : vb[0] + pct(d.style.left) * vb[2]);
      svg.setAttribute("y", floor ? vb[1] : vb[1] + pct(d.style.top) * vb[3]);
      svg.setAttribute("width", floor ? vb[2] : pct(d.style.width) * vb[2]);
      svg.setAttribute("height", floor ? vb[3] : pct(d.style.height) * vb[3]);
      svg.setAttribute("overflow", "visible");
      root.appendChild(svg);
    });
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" }));
    const img = new Image();
    img.className = "lineup-img";
    img.alt = "";
    img.decoding = "async";
    img.src = url;
    const swap = () => { f.scene.replaceChildren(img); };
    return (img.decode ? img.decode() : Promise.resolve()).then(() => toBitmap(f, root, img)).then(swap, swap);   // 이미지가 준비된 뒤 바꿔서 깜빡임 없음
  }
  // SVG 이미지를 보이는 크기 × 화면 배율(상한 2) × 호버 확대 비율의 PNG 한 장으로 다시 굳힘.
  //   SVG 그대로면 카드가 처음 화면에 들어올 때 GPU가 선을 전부 다시 그려(측정 약 23ms) 스크롤이 한 번 끊김.
  //   PNG는 이미 칠해진 그림이라 붙이기만 함. 실패하면(크기 0·브라우저 제한) SVG 이미지 그대로 둠
  function toBitmap(f, root, svgImg) {
    const w = f.scene.clientWidth, h = f.scene.clientHeight;   // 이미지가 들어갈 칸(.lineup-img가 100%로 채우는 곳) 크기
    if (!w || !h || !window.HTMLCanvasElement) return;
    const lift = parseFloat(getComputedStyle(f.box.closest(".eq-card") || f.box).getPropertyValue("--focus-scale")) || 1;
    const s = Math.min(window.devicePixelRatio || 1, 2) * lift;
    const cw = Math.round(w * s), ch = Math.round(h * s);
    // 크기를 적은 SVG로 그려야 <img>와 같은 자리 맞춤(가운데·비율 유지)이 됨
    root.setAttribute("width", cw); root.setAttribute("height", ch);
    const src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" }));
    const big = new Image();
    big.src = src;
    return big.decode().then(() => new Promise((done) => {
      const c = document.createElement("canvas");
      c.width = cw; c.height = ch;
      c.getContext("2d").drawImage(big, 0, 0, cw, ch);
      URL.revokeObjectURL(src);
      c.toBlob((blob) => {
        if (!blob) return done();
        const old = svgImg.src;
        svgImg.src = URL.createObjectURL(blob);
        svgImg.decode().then(() => { URL.revokeObjectURL(old); done(); }, done);
      }, "image/png");
    })).catch(() => {});   // 실패해도 SVG 이미지는 그대로 쓸 수 있음
  }
  // 한 장씩 쉬어 가며 굳힘 → 긴 작업 하나로 몰리지 않게
  const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 800 }) : setTimeout(fn, 30));
  function bakeAll(list) {
    if (!list.length) return;
    idle(() => {
      const f = list.shift();
      try { toImage(f).finally(() => bakeAll(list)); }
      catch (err) { console.warn("장비 그림을 이미지로 바꾸지 못해 SVG 그대로 둡니다:", err); bakeAll(list); }
    });
  }

  function drawFigs() {
    if (!window.IsoRender) return;
    const ro = window.ResizeObserver ? new ResizeObserver((list) => list.forEach((en) => {
      const f = figs.find((x) => x.box === en.target);
      if (f) fit(f);
    })) : null;
    const boxes = [...document.querySelectorAll(".eq-fig[data-equip]")];
    // 장비 하나씩 쉬어 가며 그림 (그리기 → 이미지로 굳히기)
    (function next() {
      const box = boxes.shift();
      if (!box) { bakeAll(figs.slice()); return; }
      idle(() => {
        box.classList.remove("ui-skel");
        const eq = dataOf(box.dataset.equip);
        if (eq) {
          const scene = document.createElement("div");
          scene.className = "lineup-scene";
          box.appendChild(scene);
          try {
            const f = { box: box, scene: scene, info: IsoRender.render(scene, eq, window.EQUIPMENT_PLATFORMS) };
            figs.push(f);
            fit(f);
            if (ro) ro.observe(box);
          } catch (err) {
            scene.remove();      // 그림이 실패해도 이름·링크는 그대로
            console.warn("표지 장비 그림을 그리지 못했습니다:", box.dataset.equip, err);
          }
        }
        next();
      });
    })();
  }
  const FIG_SCRIPTS = ["data/platform.js", "data/pecvd.js", "data/ald.js", "data/lineup.js", "js/explode/render-iso.js"].map((s) => ROOT + s);

  whenUi(() => {
    if (!window.Lazy) return;
    if (grid) Lazy.when(grid, () => Lazy.load(FIG_SCRIPTS).then(drawFigs).catch((err) => console.warn("장비 그림 파일을 불러오지 못했습니다:", err)));
    if (STILL) return;
    // GSAP는 첫 화면이 그려진 뒤 (스크롤하기 전에 준비되면 충분)
    Lazy.load([ROOT + "vendor/gsap/gsap.min.js", ROOT + "vendor/gsap/ScrollTrigger.min.js"])
      .then(setupScroll)
      .catch((err) => console.warn("GSAP를 불러오지 못해 스크롤 연출 없이 보여 줍니다:", err));
  });

  // ---------- 스크롤 연출 (GSAP + ScrollTrigger) ----------
  function setupScroll() {
    if (!window.gsap || !window.ScrollTrigger) return;
    Motion.registerGsap();
    gsap.registerPlugin(ScrollTrigger);
    const hero = document.querySelector(".cv-hero");
    if (hero) {
      // 패럴랙스: 멀리 있는 것일수록 덜 움직임 (바탕 < 웨이퍼 < 제목) · 단면은 가장 가까워서 위로 더 빨리 지나감
      //   스크롤 위치에 그대로 묶인 움직임(scrub)이라 곡선은 직선(none). transform·opacity만 바꿔 가벼움
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true },
      });
      tl.to(".cv-hero-bg", { yPercent: 28 }, 0)
        .to(".cv-wafer-wrap", { yPercent: 22, scale: 0.92 }, 0)
        .to(".cv-hero-text", { yPercent: 18, scale: 0.94, autoAlpha: 0, transformOrigin: "0% 50%" }, 0)   // 히어로가 뒤로 물러남
        .to(".cv-wafer-note", { yPercent: -60, autoAlpha: 0 }, 0)
        .to(".cv-stack", { yPercent: -40 }, 0)
        .to(".cv-cue", { autoAlpha: 0, duration: 0.15 }, 0);
    }
    // 장비 카드 차례로 등장 (한 번만)
    if (cards.length) {
      gsap.from(cards, {
        y: 56, autoAlpha: 0,
        duration: Motion.dur.slow, ease: "ds-enter", stagger: Motion.dur.fast / 2.5,
        clearProps: "transform,opacity,visibility",
        scrollTrigger: { trigger: grid, start: "top 85%", once: true },
      });
    }
  }
})();
