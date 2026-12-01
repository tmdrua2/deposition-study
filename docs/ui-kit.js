// =============================================================
// 디자인 시스템 견본(docs/ui-kit.html) 채우기
//   토큰 값은 css/tokens.css에서 그대로 읽어 견본을 만든다 → 토큰을 바꾸면 견본도 저절로 바뀜
//   대비 숫자 = WCAG 명암비 (글자 4.5 이상, 선·점 3 이상이면 통과)
// 공용 부품(js/ui/*.js)은 main.js가 늦게 넣으므로, 페이지가 다 읽힌 뒤(load) 시작
// =============================================================
(function () {
  "use strict";
  const root = document.documentElement;
  const $ = (s) => document.querySelector(s);
  const cssVar = (n) => getComputedStyle(root).getPropertyValue(n).trim();

  // ---------- 색 계산 ----------
  const probe = document.createElement("i");
  probe.style.display = "none";
  document.body.appendChild(probe);
  function rgb(value) {
    probe.style.color = "";
    probe.style.color = value;
    const m = getComputedStyle(probe).color.match(/[\d.]+/g) || [0, 0, 0];
    return m.slice(0, 3).map(Number);
  }
  function lum([r, g, b]) {
    const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function ratio(a, b) {
    const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  }

  // ---------- 1) 색 견본 ----------
  // [토큰, 쓰는 곳, 대비를 잴 바탕 토큰(없으면 안 잼)]  · min = 통과 기준
  const GROUPS = [
    { title: "종이 바탕 · 글자 (대비 기준 4.5)", min: 4.5, items: [
      ["--ink", "제목·강조", "--bg"], ["--text", "본문", "--bg"], ["--muted", "보조 설명", "--bg"],
      ["--sky-deep", "링크", "--bg"], ["--todo", "작성 예정", "--bg"], ["--faint", "이름표 번호 (본문 금지)", "--bg"]] },
    { title: "종이 바탕 · 면과 선", items: [
      ["--bg", "페이지 바탕"], ["--bg-soft", "표 머리줄·들어간 칸"], ["--line", "얇은 구분선"],
      ["--line-strong", "진한 구분선"], ["--selection", "글자 고를 때"], ["--cream", "장비 페이지 본문 바탕"]] },
    { title: "공정 색 · 선·점·버튼 전용 (대비 기준 3)", min: 3, items: [
      ["--c-pvd", "PVD 앰버", "--bg"], ["--c-cvd", "CVD·PECVD 청록", "--bg"], ["--c-ald", "ALD 코발트", "--bg"],
      ["--c-epi", "Epi 올리브", "--bg"], ["--c-ecd", "ECD 구리", "--bg"], ["--accent", "사이트 기본 강철색", "--bg"]] },
    { title: "장비 무대 · 남색 위 글자 (대비 기준 4.5)", min: 4.5, items: [
      ["--on-navy", "큰 글씨", "--navy"], ["--on-navy-soft", "설명 글", "--navy"], ["--on-navy-muted", "작은 설명", "--navy"],
      ["--on-navy-faint", "번호", "--navy"], ["--c-cvd-bright", "남색 위 강조 선·점", "--navy"]] },
    { title: "장비 무대 · 면 (코랄은 빛 번짐에만)", items: [
      ["--navy", "무대 바탕"], ["--navy-deep", "무대 위쪽·떠 있는 칸"], ["--navy-lift", "무대 아래쪽"], ["--coral", "빛 번짐 전용"]] },
    { title: "계통도 선 · 남색 위 (대비 기준 3, 선 모양으로도 구분)", min: 3, items: [
      ["--sys-gas", "가스 (실선)", "--navy"], ["--sys-rf", "RF (긴 점선)", "--navy"],
      ["--sys-exh", "배기 (둥근 점선)", "--navy"], ["--sys-wafer", "웨이퍼 (끊어진 선)", "--navy"]] },
  ];
  function swatches() {
    const host = $("[data-kit-swatches]");
    if (!host) return;
    host.innerHTML = GROUPS.map((g) => `
      <div class="kit-swatch-group"><h4>${g.title}</h4><ul class="kit-swatches">${g.items.map(([t, use, vs]) => {
        const r = vs ? ratio(`var(${t})`, `var(${vs})`) : 0;
        const badge = vs ? `<span class="kit-swatch-ratio${r < g.min ? " is-low" : ""}" title="${vs} 위 대비">${r.toFixed(2)}</span>` : "";
        const bg = vs ? `background: var(${vs}); color: var(${t});` : `background: var(${t});`;
        const mark = vs ? `<span style="margin-right:auto;font-weight:var(--fw-bold)">가</span>` : "";
        return `<li class="kit-swatch"><div class="kit-swatch-chip" style="${bg}">${mark}${badge}</div>
          <div class="kit-swatch-meta"><span class="kit-swatch-name">${t}</span><span class="kit-swatch-val">${cssVar(t)}</span><span class="kit-swatch-use">${use}</span></div></li>`;
      }).join("")}</ul></div>`).join("");
  }

  function tones() {
    const host = $("[data-kit-tones]");
    if (!host) return;
    const EQ = [["pecvd", "PECVD", "남색 → 코랄 빛"], ["ald", "ALD", "하늘"], ["pvd", "PVD", "카키"], ["epi", "Epi", "청자(셀라돈)"], ["ecd", "ECD", "구리"]];
    host.innerHTML = EQ.map(([k, name, desc]) => `<div class="kit-tone">
      <div class="kit-tone-strip" style="background: radial-gradient(70% 60% at 70% 100%, var(--tone-${k}-glow), transparent 70%), linear-gradient(180deg, var(--tone-${k}-top), var(--tone-${k}-low))"></div>
      <p><b>${name}</b>${desc}<br><span class="kit-mono">--tone-${k}-top·low·glow·tint</span></p></div>`).join("");
  }

  // ---------- 2) 글자 · 간격 · 모서리 · 층 ----------
  function pxOf(prop, value) {
    probe.style.display = "block";
    probe.style.position = "absolute";
    probe.style[prop] = value;
    const v = parseFloat(getComputedStyle(probe)[prop]);
    probe.style[prop] = "";
    probe.style.display = "none";
    return Math.round(v);
  }
  function type() {
    const host = $("[data-kit-type]");
    if (host) {
      const FS = [["3xs", "휴대폰 그림 위 표기"], ["2xs", "그림 위 표기·번호"], ["xs", "라벨·캡션"], ["sm", "보조 글·표"], ["md", "본문"],
        ["lg", "큰 본문"], ["xl", "소제목"], ["2xl", "카드 제목"], ["3xl", "페이지 제목"], ["4xl", "큰 제목"], ["5xl", "메인 화면 제목"]];
      host.innerHTML = FS.map(([k, use]) => `<div class="kit-type-row"><span class="kit-mono">--fs-${k} · ${pxOf("fontSize", `var(--fs-${k})`)}px<br>${use}</span>
        <span class="kit-type-sample" style="font-size: var(--fs-${k}); font-weight: var(--fw-${/xl/.test(k) ? "heavy" : "medium"})">증착 공정 노트 Deposition 300mm</span></div>`).join("");
    }
    const w = $("[data-kit-weights]");
    if (w) {
      const FW = [["regular", "고정폭 번호"], ["medium", "그림 속 보조 글"], ["semibold", "라벨·버튼"], ["strong", "패널 소제목"], ["bold", "강조·작은 제목"], ["heavy", "큰 제목"]];
      w.innerHTML = FW.map(([k, use]) => `<div><span style="font-weight: var(--fw-${k})">가나다 Aa</span><span class="kit-mono" style="font-size:var(--fs-xs);color:var(--muted)">--fw-${k} · ${cssVar("--fw-" + k)}<br>${use}</span></div>`).join("");
    }
  }
  function space() {
    const host = $("[data-kit-space]");
    if (host) host.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<div class="kit-space-row"><span class="kit-mono">--sp-${n} · ${cssVar("--sp-" + n)}</span><span class="kit-space-bar" style="width: var(--sp-${n})"></span></div>`).join("");
    const r = $("[data-kit-radius]");
    if (r) r.innerHTML = ["xs", "sm", "md", "lg", "xl", "2xl", "3xl", "pill"].map((k) => `<div style="border-radius: var(--r-${k})"><span>--r-${k}<br>${cssVar("--r-" + k)}</span></div>`).join("");
  }
  function zTable() {
    const host = $("[data-kit-z]");
    if (!host) return;
    const Z = [["sticky", "휴대폰 고정 그림, 검색 결과 목록"], ["float", "맨 위로 버튼"], ["header", "위쪽 머리줄"], ["dropdown", "표지 검색창"],
      ["menu", "전체 화면 메뉴"], ["stage-overlay", "장비 무대 위 흐름 선"], ["stage-chip", "흐름 선 위 이름표"], ["stage-tag", "분해 이름표"],
      ["panel-backdrop", "부품 패널 뒤 어둡게"], ["panel", "부품 패널"], ["palette", "커맨드 팔레트"], ["tooltip", "용어 툴팁"], ["toast", "알림"]];
    host.innerHTML = Z.map(([k, use]) => `<tr><td><code>--z-${k}</code></td><td>${cssVar("--z-" + k)}</td><td>${use}</td></tr>`).join("");
  }

  // ---------- 3) 움직임 ----------
  const EASES = [["standard", "기본: 등장·이동"], ["enter", "들어오기: 창·패널"], ["exit", "나가기: 사라짐"], ["inout", "왕복: 토글·두 상태"], ["linear", "일정: 진행 막대·흐름"]];
  let forward = true;
  function motion() {
    const reduced = window.Motion && Motion.reduced;
    const note = $("[data-kit-reduced]");
    if (note) note.hidden = !reduced;

    const dur = $("[data-kit-dur]");
    if (dur) dur.innerHTML = [["fast", "마우스 올림·토글"], ["base", "펼치기·툴팁"], ["slow", "창 열기·페이지 전환"], ["slowmo", "그림 속 변화를 천천히"]].map(([k, use]) =>
      `<div class="kit-track-row"><span class="kit-mono">--dur-${k} · ${cssVar("--dur-" + k)}<br>${use}</span>
        <div class="kit-track"><span class="kit-dot" style="transition-duration: var(--dur-${k})"></span></div></div>`).join("");

    const ease = $("[data-kit-ease]");
    if (ease && window.Motion) {
      ease.innerHTML = `<div class="kit-ease-legend"><span><i></i>CSS transition</span><span><i class="is-gsap"></i>GSAP (ds-이름)</span><span>시간: --dur-slowmo</span></div>` +
        EASES.map(([k, use]) => {
          const f = Motion.ease[k];
          let d = "M6 66";
          for (let i = 1; i <= 40; i++) { const p = i / 40; d += ` L${(6 + p * 60).toFixed(1)} ${(66 - f(p) * 60).toFixed(1)}`; }
          return `<div class="kit-ease-row"><span class="kit-mono">--ease-${k}<br>GSAP "ds-${k}"<br>${use}</span>
            <svg viewBox="0 0 72 72" aria-hidden="true"><path class="kit-axis" d="M6 6V66H66"/><path class="kit-curve" d="${d}"/></svg>
            <div class="kit-ease-tracks">
              <div class="kit-track"><span class="kit-dot" data-ease-css style="transition: transform var(--dur-slowmo) var(--ease-${k})"></span></div>
              <div class="kit-track"><span class="kit-dot is-gsap" data-ease-gsap="ds-${k}"></span></div>
            </div></div>`;
        }).join("");
    }
  }
  function play() {
    const to = (dot) => forward ? dot.parentElement.clientWidth - dot.offsetWidth - 8 : 0;
    document.querySelectorAll(".kit-dur .kit-dot, [data-ease-css]").forEach((dot) => { dot.style.transform = `translateX(${to(dot)}px)`; });
    if (window.gsap && window.Motion) {
      Motion.registerGsap();
      document.querySelectorAll("[data-ease-gsap]").forEach((dot) => {
        gsap.to(dot, { x: to(dot), duration: Motion.dur.slowmo, ease: dot.dataset.easeGsap, overwrite: true });
      });
    }
    forward = !forward;
  }

  // ---------- 4) 버튼 연결 (부품은 누를 때 찾으므로 늦게 들어와도 됨) ----------
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button, a");
    if (!t) return;
    if (t.matches("[data-kit-palette]") && window.Palette) Palette.open();
    if (t.matches("[data-kit-toast]") && window.UI && UI.toast) UI.toast(t.dataset.kitToast, { tone: t.dataset.kitTone });
    if (t.matches("[data-kit-play]")) play();
    if (t.matches("[data-kit-relazy]") && window.UiKitLazy) UiKitLazy.replay();
  });
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.matches && el.matches("[data-kit-toast-on]") && window.UI && UI.toast) UI.toast(e.detail.checked ? el.dataset.kitToastOn : el.dataset.kitToastOff);
    if (el.matches && el.matches("[data-kit-seg]")) {
      const btn = el.querySelector('[aria-checked="true"]');
      const out = $("[data-kit-seg-out]");
      if (out && btn) out.textContent = "고른 것: " + btn.textContent.trim();
    }
  });

  function init() {
    swatches(); tones(); type(); space(); zTable(); motion();
  }
  // 색·글자 견본은 지금 바로, 움직임 견본은 Motion(js/ui/motion.js)이 들어온 뒤 다시
  init();
  window.addEventListener("load", motion);
})();
