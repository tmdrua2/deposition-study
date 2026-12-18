// =============================================================
// 정비 시뮬레이션 재생기 (2026-12-12 3차 개편) — guide/sim-*.html 공용
//   왼쪽: 실사 장면(사진 겹쳐 두고 바꿈) + 표시 점 + 계기판 띠
//   오른쪽: 단계 설명(하는 일·판단 기준·그래프) + 이전/다음 + 단계 목록
//   키보드 ← →, 주소 끝 #step-4 로 바로 열기. 움직임 줄이기 설정이면 바꿈 효과 없이 바로 바뀜
//   시나리오 데이터: window.SIM_SCENARIO (js/guide/sim-*-data.js)
// =============================================================
(function () {
  "use strict";
  const root = document.querySelector("[data-sim]");
  if (!root) return;
  const ROOT_ = document.body.dataset.root || "";
  let ctl = null;   // 지금 띄운 시나리오의 조작 함수 (표지에서 문제를 바꾸면 새로 만듦)
  let onStep = null; // 13차: 단계가 바뀔 때 자동 재생이 알림을 받음

  // 시나리오 하나를 재생기에 올림. 표지(index.html)에서는 문제를 고를 때마다 다시 부름
  function mount(S0, startStep) {
  // 부품·도구·원리·변수는 sim-extra.js(SIM_EXTRA)에 편별로 따로 둠
  const S = Object.assign({}, S0, (window.SIM_EXTRA || {})[S0.id] || {});
  const IMG = ROOT_ + "img/sim/" + S.id.split("-")[0] + "/";
  // 정지 화면: 움직임 줄이기 + ?still=1·데이터 절약·저사양(motion-pref.js가 있으면 함께 봄)
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!(window.MotionPref && window.MotionPref.reason());

  if (calm) root.classList.add("is-calm");
  const $ = (sel, el = root) => el.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // 데이터 글: <b>만 허용, [검증 필요]는 작은 표시
  const rich = (s) => esc(s).replace(/&lt;(\/?)b&gt;/g, "<$1b>").replace(/\[(검증 필요[^\]]*)\]/g, '<span class="verify-tag">$1</span>');

  const stage = $(".sim-stage"), layers = $(".sim-layers"), spotsEl = $(".sim-spots");
  const dotsEl = $(".sim-frames"), modeEl = $(".sim-mode b");
  const panel = $(".sim-panel"), rail = document.querySelector(".sim-rail");
  const btnPrev = $("[data-sim-prev]"), btnNext = $("[data-sim-next]");

  // ---------- 사진 층: 장면마다 <picture> 하나, 보이는 것만 is-on ----------
  layers.innerHTML = ""; spotsEl.innerHTML = "";
  const layer = {};
  Object.keys(S.frames).forEach((key, i) => {
    const f = S.frames[key];
    const pic = document.createElement("picture");
    pic.className = "sim-layer"; pic.dataset.frame = key;
    pic.innerHTML =
      `<img src="${IMG}${f.src}-1600.webp" srcset="${IMG}${f.src}-960.webp 960w, ${IMG}${f.src}-1600.webp 1600w" sizes="(max-width: 1100px) 100vw, 64vw" alt="${esc(f.alt)}" width="1600" height="900" decoding="async" loading="${i === 0 ? "eager" : "lazy"}">`;
    // 14차: 렌더한 짧은 영상이 있는 장면은 영상 층을 겹침 (마지막 프레임 = 위 사진과 같은 구도)
    if (f.clip && !calm) {
      const v = document.createElement("video");
      v.className = "sim-clip"; v.muted = true; v.playsInline = true; v.preload = "none";
      v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true");
      v.src = `${IMG}${f.src}.mp4`;
      v.addEventListener("playing", () => pic.classList.add("is-clip-on"));
      pic.appendChild(v); pic._vid = v;
    }
    layers.appendChild(pic); layer[key] = pic;
  });

  // 영상이 끝나거나 실패하면 사진으로 넘기고 그때부터 천천히 다가가기
  function endClip(el, push) {
    if (!el._vid || !el.classList.contains("is-clip")) return;
    el.classList.remove("is-clip", "is-clip-on"); spotsEl.classList.remove("is-hold");
    el._vid.pause();
    if (push && !calm) { el.classList.remove("is-drift"); void el.offsetWidth; el.classList.add("is-drift"); spotsEl.classList.add("is-drift"); }
  }

  // 7차: 장비 종류(PVD·ALD·PECVD)를 body에 적어 색을 나눔
  { const m = /sim-(pvd|ald|pecvd)-/.exec(location.pathname); if (m) document.body.dataset.eq = m[1]; }

  // ---------- 단계 목록 ----------
  rail.innerHTML = S.steps.map((st, i) =>
    `<li><button type="button" data-go="${i}"><span class="sim-rail-no">${i + 1}</span><span class="sim-rail-t">${esc(st.title)}</span>${st.hands ? '<span class="sim-rail-hand" title="자격자 작업">자격자</span>' : ""}</button></li>`
  ).join("");

  // ---------- 오른쪽 카드 위 단계 번호 (5차 개편): 누르면 그 단계로 ----------
  let dots = root.querySelector(".sim-dots");
  if (!dots) { dots = document.createElement("ol"); dots.className = "sim-dots"; dots.setAttribute("aria-label", "단계 바로 가기"); panel.parentNode.insertBefore(dots, panel); }
  dots.innerHTML = S.steps.map((st, i) =>
    `<li><button type="button" data-go="${i}"${st.hands ? ' class="is-hand"' : ""} aria-label="${i + 1}단계 ${esc(st.title)}${st.hands ? " (자격자 작업)" : ""}" title="${esc(st.title)}">${i + 1}</button></li>`).join("");

  // ---------- 그래프 (SVG) ----------
  const W = 420, H = 220, P = { l: 52, r: 14, t: 16, b: 34 };
  const css = (v) => `var(--${v})`;
  function axisLog(lo, hi) { // 압력: 로그 축
    const a = Math.log10(lo), b = Math.log10(hi);
    return (v) => P.t + (H - P.t - P.b) * (1 - (Math.log10(v) - a) / (b - a));
  }
  const xAt = (t, max) => P.l + (W - P.l - P.r) * (t / max);
  const path = (pts) => pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  function frame(xmax, xlabel, ticksY, yfmt, y) {
    let g = "";
    ticksY.forEach((v) => {
      const yy = y(v);
      g += `<line x1="${P.l}" x2="${W - P.r}" y1="${yy}" y2="${yy}" class="sim-chart-grid"/><text x="${P.l - 8}" y="${yy + 4}" text-anchor="end">${yfmt(v)}</text>`;
    });
    for (let t = 0; t <= xmax; t += xmax / 4) g += `<text x="${xAt(t, xmax)}" y="${H - P.b + 18}" text-anchor="middle">${Math.round(t)}</text>`;
    g += `<text x="${W - P.r}" y="${H - 4}" text-anchor="end" class="sim-axis-t">${xlabel}</text>`;
    return g;
  }
  const sup = (e) => String(e).replace(/-/g, "⁻").replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]);
  const powLabel = (v) => "10" + sup(Math.round(Math.log10(v)));
  function pumpdown(recovered) {
    const y = axisLog(1e-8, 1e-1), M = 120;
    const base = [], now = [];
    for (let t = 0; t <= M; t += 2) {
      const pb = t < 12 ? 1e-1 * Math.pow(10, -2 * t / 12) : 1e-3 * Math.pow(10, -4.3 * (1 - Math.exp(-(t - 12) / 28)));
      base.push([xAt(t, M), y(Math.max(pb, 5e-8))]);
      const floor = recovered ? 5.2e-8 : 3e-6;
      const pn = t < 12 ? 1e-1 * Math.pow(10, -2 * t / 12) : Math.max(1e-3 * Math.pow(10, -4.3 * (1 - Math.exp(-(t - 12) / 24))), floor);
      now.push([xAt(t, M), y(pn)]);
    }
    const ticks = [1e-1, 1e-3, 1e-5, 1e-7];
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="펌프 다운 곡선. 회색은 평소 기준, 붉은 선은 ${recovered ? "조치 후로, 기준 곡선과 겹친다" : "지금으로, 10의 -6승 Torr 근처에서 평평하게 멈춘다"}.">
      ${frame(M, "시간 (분)", ticks, powLabel, y)}
      <text x="${P.l - 8}" y="10" text-anchor="end" class="sim-axis-t">Torr</text>
      <path d="${path(base)}" class="sim-line base"/><path d="${path(now)}" class="sim-line ${recovered ? "alt" : "now"}"/>
    </svg>`;
  }
  function ror() {
    const M = 10, top = 4.5e-4;
    const y = (v) => P.t + (H - P.t - P.b) * (1 - v / top);
    const leak = [], out = [];
    for (let t = 0; t <= M; t += 0.25) {
      leak.push([xAt(t, M), y(3e-6 + 4e-5 * t)]);
      out.push([xAt(t, M), y(3e-6 + 1.2e-4 * (1 - Math.exp(-t / 2.2)))]);
    }
    const ticks = [0, 1e-4, 2e-4, 3e-4, 4e-4];
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="압력 상승률 그래프. 붉은 선은 직선으로 계속 올라 누설을 뜻하고, 파란 선은 오르다 평평해져 아웃개싱을 뜻한다.">
      ${frame(M, "밸브 닫은 뒤 (분)", ticks, (v) => (v ? (v * 1e4).toFixed(0) : "0"), y)}
      <text x="${P.l - 8}" y="10" text-anchor="end" class="sim-axis-t">×10⁻⁴ Torr</text>
      <path d="${path(out)}" class="sim-line alt"/><path d="${path(leak)}" class="sim-line now"/>
      <text x="${xAt(7.2, M)}" y="${y(3.6e-4) - 8}" class="sim-tag now">누설: 직선</text>
      <text x="${xAt(6.2, M)}" y="${y(1.2e-4) + 18}" class="sim-tag alt">아웃개싱: 꺾임</text>
    </svg>`;
  }
  // 데이터 파일이 직접 정하는 그래프: 선형 축 + 선 여러 개 (S.charts)
  function series(c) {
    const y = (v) => P.t + (H - P.t - P.b) * (1 - v / c.y.max);
    const fmt = (v) => (c.y.div ? String(+(v / c.y.div).toFixed(1)) : String(v));
    let g = frame(c.x.max, c.x.label, c.y.ticks, fmt, y);
    g += `<text x="${P.l - 8}" y="10" text-anchor="end" class="sim-axis-t">${esc(c.y.label)}</text>`;
    if (c.limit != null) g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(c.limit)}" y2="${y(c.limit)}" class="sim-line limit"/>`;
    c.lines.forEach((ln) => {
      g += `<path d="${path(ln.pts.map(([t, v]) => [xAt(t, c.x.max), y(v)]))}" class="sim-line ${ln.cls}"/>`;
      if (ln.tag) g += `<text x="${xAt(ln.tag[0], c.x.max)}" y="${y(ln.tag[1])}" class="sim-tag ${ln.cls}">${esc(ln.tag[2])}</text>`;
    });
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.aria)}">${g}</svg>`;
  }
  // 웨이퍼 두께 지도: 49점(가운데 1 + 고리 8·16·24), 평균 대비 %로 다섯 단계 색 (S.charts의 type: "map")
  function waferMap(c) {
    const m = c.map, R = 96, cx = 112, cy = 110, pts = [[0, 0]];
    [[50, 8], [100, 16], [140, 24]].forEach(([r, n]) => { for (let k = 0; k < n; k++) { const a = (2 * Math.PI * k) / n; pts.push([r * Math.cos(a), r * Math.sin(a)]); } });
    const val = ([x, y]) => 1 + ((m.edge || 0) * (x * x + y * y) / 19600 + (m.tiltX || 0) * x / 140 + (m.tiltY || 0) * y / 140) / 100;
    const v = pts.map(val), mean = v.reduce((a, b) => a + b, 0) / v.length;
    const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
    const bin = (d) => (d <= -3 ? 1 : d <= -1 ? 2 : d < 1 ? 3 : d < 3 ? 4 : 5);
    let g = `<circle cx="${cx}" cy="${cy}" r="${R + 6}" class="sim-map-wafer"/><path d="M${cx - 6} ${cy + R + 6} l6 -7 l6 7z" class="sim-map-notch"/>`;
    pts.forEach((p, i) => {
      const d = ((v[i] - mean) / mean) * 100;
      g += `<circle cx="${(cx + p[0] * R / 140).toFixed(1)}" cy="${(cy - p[1] * R / 140).toFixed(1)}" r="6.5" class="sim-map-pt b${bin(d)}"/>`;
    });
    const rows = [["b5", "+3 % 이상"], ["b4", "+1 ~ +3 %"], ["b3", "±1 % 안"], ["b2", "-1 ~ -3 %"], ["b1", "-3 % 이하"]];
    rows.forEach(([b, t], i) => { g += `<circle cx="252" cy="${40 + i * 22}" r="6.5" class="sim-map-pt ${b}"/><text x="266" y="${44 + i * 22}">${t}</text>`; });
    g += `<text x="244" y="18" class="sim-axis-t">평균 대비 두께</text>`;
    g += `<text x="244" y="168" class="sim-map-stat">균일도 1σ ${(sd / mean * 100).toFixed(1)} %</text>`;
    if (c.note) g += `<text x="244" y="190" class="sim-axis-t">${esc(c.note)}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.aria)}">${g}</svg>`;
  }
  const CHARTS = {
    pumpdown: { svg: () => pumpdown(false), legend: [["base", "평소 기준"], ["now", "지금"]], cap: "예시 곡선입니다." },
    recover:  { svg: () => pumpdown(true),  legend: [["base", "평소 기준"], ["alt", "조치 후"]], cap: "예시 곡선입니다." },
    ror:      { svg: ror, legend: [["now", "누설"], ["alt", "아웃개싱"]], cap: "예시 곡선입니다. 실제 판정은 측정값과 규격으로 합니다." },
  };
  Object.entries(S.charts || {}).forEach(([k, c]) => { CHARTS[k] = { svg: () => (c.type === "map" ? waferMap(c) : series(c)), legend: c.legend || [], cap: c.cap }; });

  // ---------- 계기판 (데이터 파일이 S.hud로 바꿀 수 있음) ----------
  const HUD = S.hud || [["p", "챔버 압력"], ["gate", "게이트 밸브"], ["cryo", "크라이오 2단"], ["he", "He 누설률"]];
  const hudEl = $(".sim-hud");
  hudEl.innerHTML = HUD.map(([k, name]) => `<div class="sim-gauge" data-k="${k}"><span class="sim-gauge-n">${name}</span><b class="sim-gauge-v"></b></div>`).join("");

  // ---------- 표시 점 ----------
  function drawSpots(st, frameKey) {
    const pts = (S.points || {})[S.frames[frameKey].src] || {};
    spotsEl.innerHTML = (st.spots || []).filter((s) => !s.frame || s.frame === frameKey).map((s) => {
      const p = pts[s.at]; if (!p) return "";
      const right = p[0] > 0.7;
      return `<span class="sim-spot${right ? " is-left" : ""}" style="left:${(p[0] * 100).toFixed(2)}%;top:${(p[1] * 100).toFixed(2)}%"><i aria-hidden="true"></i><span>${esc(s.label)}</span></span>`;
    }).join("");
  }

  // ---------- 13차: 카메라 푸시 인. 이 단계의 첫 표시 점 쪽으로 천천히 다가감 (점이 없으면 가운데) ----------
  function aim(el, st, key) {
    const pts = (S.points || {})[S.frames[key].src] || {};
    const sp = (st.spots || []).find((s) => (!s.frame || s.frame === key) && pts[s.at]);
    const p = sp ? pts[sp.at] : [0.55, 0.5];
    // 가장자리 점은 화면 밖으로 밀려나지 않게 안쪽으로 당김
    const cl = (v) => Math.min(0.8, Math.max(0.2, v));
    el.style.setProperty("--fx", (cl(p[0]) * 100).toFixed(1) + "%");
    el.style.setProperty("--fy", (cl(p[1]) * 100).toFixed(1) + "%");
    el.style.setProperty("--push", sp ? "1.16" : "1.06");
    // 표시 점은 사진과 같은 기준점·배율로 함께 움직여 부품 위에 붙어 있게 함
    ["--fx", "--fy", "--push"].forEach((v) => spotsEl.style.setProperty(v, el.style.getPropertyValue(v)));
  }

  // ---------- 장면 바꾸기 ----------
  let cur = -1, curFrame = null;
  function showFrame(key, st) {
    curFrame = key;
    layers.setAttribute("aria-label", S.frames[key].alt);
    Object.entries(layer).forEach(([k, el]) => {
      const on = k === key;
      if (on && (!el.classList.contains("is-on") || st !== el._st)) {
        // 새 장면이면 초점 맞추기 + 다가가기, 같은 장면의 다음 단계면 새 부위로 다시 다가가기(컷 전환)
        const fresh = !el.classList.contains("is-on");
        endClip(el, false);
        el.classList.remove("is-drift", "is-enter"); spotsEl.classList.remove("is-drift");
        aim(el, st, key); void el.offsetWidth;
        if (fresh && el._vid) {
          // 영상 재생 중에는 표시 점을 숨기고, 끝나면 사진 위에 점을 띄움
          const v = el._vid, done = () => endClip(el, true);
          el.classList.add("is-clip"); spotsEl.classList.add("is-hold");
          v.onended = done; v.onerror = done;
          try { v.currentTime = 0; } catch (e) { /* 아직 안 불러옴 */ }
          const pr = v.play(); if (pr && pr.catch) pr.catch(done);
          clearTimeout(el._clipT); el._clipT = setTimeout(done, 9000);
        } else if (!calm) {
          el.classList.add("is-drift"); spotsEl.classList.add("is-drift");
          if (fresh) { el.classList.add("is-enter"); clearTimeout(el._enter); el._enter = setTimeout(() => el.classList.remove("is-enter"), 1100); }
        }
      }
      if (!on) endClip(el, false);
      if (on) el._st = st;
      el.classList.toggle("is-on", on);
      if (on) el.querySelector("img").loading = "eager";
    });
    drawSpots(st, key);
    dotsEl.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.f === key)));
  }

  function go(i, focusPanel) {
    i = Math.max(0, Math.min(S.steps.length - 1, i));
    if (i === cur) return;
    cur = i;
    const st = S.steps[i];

    // 장면 + 장면이 여럿이면 작은 버튼
    dotsEl.innerHTML = st.frames.length > 1
      ? st.frames.map((f, n) => `<button type="button" data-f="${f}" aria-pressed="false">장면 ${n + 1}</button>`).join("")
      : "";
    showFrame(st.frames[0], st);

    // 계기판
    modeEl.textContent = st.mode;
    HUD.forEach(([k]) => {
      const g = hudEl.querySelector(`[data-k="${k}"]`), [v, state] = st.hud[k];
      g.dataset.state = state;
      const vEl = g.querySelector(".sim-gauge-v");
      if (vEl.dataset.base !== v) { vEl.dataset.base = v; vEl.textContent = v; if (!calm) { g.classList.remove("is-changed"); void g.offsetWidth; g.classList.add("is-changed"); } }
    });

    // 설명
    const ch = st.chart && CHARTS[st.chart];
    panel.innerHTML = `
      <div class="sim-ring-row"><svg class="sim-ring" viewBox="0 0 44 44" aria-hidden="true"><circle class="sim-ring-bg" cx="22" cy="22" r="18" pathLength="100"/><circle class="sim-ring-fg" cx="22" cy="22" r="18" pathLength="100" style="stroke-dashoffset:${(100 - (i + 1) / S.steps.length * 100).toFixed(1)}"/></svg><p class="sim-count"><span>${i + 1}</span> / ${S.steps.length} 단계</p></div>
      <h2 class="sim-step-t" tabindex="-1">${esc(st.title)}</h2>
      ${st.hands ? '<p class="sim-hands"><span class="gd-dot" aria-hidden="true"></span>자격자 작업 · 고객사가 승인한 범위에서만</p>' : ""}
      <p class="sim-do">${rich(st.do)}</p>
      ${st.log ? `<dl class="sim-log">${st.log.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>` : ""}
      ${ch ? `<figure class="sim-chart">${ch.svg()}<figcaption>${ch.legend.map(([c, t]) => `<span class="sim-key ${c}">${t}</span>`).join("")}<span class="sim-chart-cap">${ch.cap}</span></figcaption></figure>` : ""}
      <h3 class="sim-h">판단 기준</h3>
      <ul class="sim-judge">${st.judge.map((j) => `<li>${rich(j)}</li>`).join("")}</ul>
      ${st.note ? `<p class="sim-note"><b>이번 상황</b>${rich(st.note)}</p>` : ""}
      ${st.report ? `<p class="sim-cta"><a class="sim-btn is-primary" href="${ROOT_}guide/report.html">서비스 리포트 작성</a><a class="sim-btn" href="${ROOT_}guide/index.html?q=${encodeURIComponent(S.searchQ || "바닥 압력")}">관련 증상 카드</a></p>` : ""}`;
    // 화면 읽기: 카드 전체 대신 상태 한 줄만 알림
    const status = $(".sim-status");
    if (status) status.textContent = `${i + 1}/${S.steps.length}단계 ${st.title}`;
    if (focusPanel) panel.querySelector(".sim-step-t").focus({ preventScroll: true });

    rail.querySelectorAll("button").forEach((b) => {
      const n = Number(b.dataset.go);
      b.classList.toggle("is-done", n < i);
      if (n === i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
    });
    dots.querySelectorAll("button").forEach((b) => {
      const n = Number(b.dataset.go);
      b.classList.toggle("is-done", n < i);
      if (n === i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
    });
    panel.scrollTop = 0;
    btnPrev.disabled = i === 0;
    btnNext.disabled = i === S.steps.length - 1;
    btnNext.textContent = i === S.steps.length - 2 ? "마지막 단계로" : "다음 단계";
    $(".sim-progress i").style.width = ((i + 1) / S.steps.length * 100).toFixed(1) + "%";
    if (onStep) onStep(i, st);
    try { history.replaceState(null, "", location.search + "#step-" + (i + 1)); } catch (e) { /* 일부 보기 화면(file://·미리보기 틀)은 주소 바꾸기를 막음 */ }
  }

  // 실수 3가지
  const mEl = document.querySelector("[data-sim-mistakes]");
  if (mEl) mEl.innerHTML = S.mistakes.map((m) => `<li><b>${esc(m.t)}</b><span>${esc(m.d)}</span></li>`).join("");

  // ---------- 부품과 도구: 누르면 그 부품이 나오는 단계로 가서 표시 점을 깜빡임 ----------
  const partsEl = document.querySelector("[data-sim-parts]");
  if (partsEl) {
    const P_ = S.parts || [], T_ = S.tools || [];
    partsEl.hidden = !P_.length && !T_.length;
    partsEl.innerHTML = (P_.length ? `<div class="sp-group"><h3 class="sp-h">이 정비에 나오는 부품</h3><ul class="sp-list">${P_.map((p, n) =>
      `<li><button type="button" class="sp-part" data-part="${n}"><b>${esc(p.name)}</b><span>${esc(p.role)}</span><em>${p.step}단계</em></button></li>`).join("")}</ul></div>` : "") +
      (T_.length ? `<div class="sp-group"><h3 class="sp-h">쓰는 도구와 방법</h3><ul class="sp-tools">${T_.map((t) =>
      `<li><b>${esc(t.name)}</b><span>${rich(t.use)}</span></li>`).join("")}</ul></div>` : "");
  }

  // ---------- 원리와 변수 ----------
  const prEl = document.querySelector("[data-sim-principle]");
  if (prEl) {
    const R = S.principle;
    prEl.hidden = !R;
    if (R) prEl.innerHTML = `
      <div class="pr-text"><h2 class="pr-h" id="pr-h">${esc(R.title)}</h2>${R.body.map((b) => `<p>${rich(b)}</p>`).join("")}
        ${R.links ? `<p class="pr-links">${R.links.map(([t, href]) => `<a href="${ROOT_}${href}">${esc(t)}</a>`).join("")}</p>` : ""}</div>
      <div class="pr-vars"><h3 class="pr-vh">이 문제와 얽힌 변수</h3>
        <table class="pr-table"><thead><tr><th scope="col">변수</th><th scope="col">평소</th><th scope="col">이번 상황</th><th scope="col">왜 중요한가</th></tr></thead>
        <tbody>${R.vars.map(([v, a, b, why, bad]) => `<tr${bad ? ' class="is-off"' : ""}><th scope="row">${esc(v)}</th><td>${esc(a)}</td><td>${esc(b)}</td><td>${rich(why)}</td></tr>`).join("")}</tbody></table>
        <p class="pr-note">값은 모두 예시입니다. 붉게 표시한 줄이 이번 상황에서 평소와 달라진 변수입니다.</p></div>`;
  }

  // ---------- 예습 가이드 (5차 개편): 장비를 잘 몰라도 미리 읽고 오는 요약 + 단계별 방법 ----------
  let guide = document.querySelector("[data-sim-guide]");
  if (!guide) {
    guide = document.createElement("section");
    guide.className = "sim-guide"; guide.setAttribute("data-sim-guide", ""); guide.setAttribute("aria-labelledby", "sg-h");
    root.parentNode.insertBefore(guide, root.nextSibling);
  }
  {
    const R = S.principle, nHand = S.steps.filter((st) => st.hands).length;
    const plain = (s) => String(s).replace(/<\/?b>/g, "");
    guide.innerHTML = `
      <div class="sg-head">
        <p class="sg-kick">예습 가이드</p>
        <h2 class="sg-h" id="sg-h">${esc(S.title)}</h2>
        <p class="sg-lede">${esc(S.eq)} 장비 · ${S.steps.length}단계${nHand ? ` · 그중 ${nHand}단계는 자격자 작업` : ""}. 장비를 처음 보는 사람도 아래 세 칸을 먼저 읽고 위 시뮬레이션을 넘겨 보면 흐름이 잡힙니다.</p>
      </div>
      <ul class="sg-cards">
        <li class="sg-card is-what"><p class="sg-cat"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5 18 17H2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 8v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14.4" r="1" fill="currentColor"/></svg>증상</p><h3>무슨 일이 생겼나</h3><p>${esc(S.story || "")}</p><p class="sg-more">증상: ${esc(S.symptom || "")}</p></li>
        <li class="sg-card is-why"><p class="sg-cat"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7.8 8a2.3 2.3 0 1 1 3.2 2.1c-.7.3-1 .8-1 1.5v.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14.6" r="1" fill="currentColor"/></svg>원리</p><h3>왜 생기나</h3>${R ? `<p><b>${esc(R.title)}</b></p><p>${rich(R.body[0])}</p>` : `<p>${esc(S.tool || "")}</p>`}${R && R.body[1] ? `<p class="sg-more">${esc(plain(R.body[1]))}</p>` : ""}</li>
        <li class="sg-card is-fix"><p class="sg-cat"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5 8 14.5 16 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>해결</p><h3>어떻게 고치나</h3><ol>${S.steps.map((st) => `<li${st.hands ? ' class="is-hand"' : ""}><span>${esc(st.title)}${st.hands ? '<span class="sg-tag">자격자</span>' : ""}</span></li>`).join("")}</ol></li>
      </ul>
      <h3 class="sg-steps-h">단계별 방법</h3>
      <p class="sg-steps-p">단계를 누르면 하는 일과 판단 기준이 펼쳐집니다. 장면으로 보려면 펼친 칸의 버튼을 누릅니다.</p>
      <ol class="sg-steps">${S.steps.map((st, i) => `
        <li><details class="sg-step"><summary><span class="sg-no">${i + 1}</span><span>${esc(st.title)}${st.hands ? '<span class="sg-tag">자격자</span>' : ""}</span></summary>
          <div class="sg-body"><p>${rich(st.do)}</p>
            <ul>${st.judge.map((j) => `<li>${rich(j)}</li>`).join("")}</ul>
            ${st.note ? `<p class="sg-note"><b>이번 상황</b> ${rich(st.note)}</p>` : ""}
            <button type="button" class="sg-go" data-go="${i}" data-go-scroll>이 단계 장면 보기</button></div></details></li>`).join("")}
      </ol>`;
    // 원리·변수를 부품·도구 앞으로 (읽는 순서: 요약 → 단계 → 원리 → 부품)
    const pr = document.querySelector("[data-sim-principle]"), pa = document.querySelector("[data-sim-parts]");
    if (pr && pa && pa.compareDocumentPosition(pr) & Node.DOCUMENT_POSITION_FOLLOWING) pa.parentNode.insertBefore(pr, pa);
  }

  ctl = {
    go, cur: () => cur, S,
    frame: (k) => showFrame(k, S.steps[cur]),
    part(n) {
      const p = (S.parts || [])[n]; if (!p) return;
      go(p.step - 1, false);
      if (p.frame && S.steps[cur].frames.includes(p.frame)) showFrame(p.frame, S.steps[cur]);
      root.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
      const lbl = [...spotsEl.querySelectorAll(".sim-spot span")].find((x) => x.textContent === p.label);
      if (lbl) { const sp = lbl.parentElement; sp.classList.remove("is-ping"); void sp.offsetWidth; sp.classList.add("is-ping"); }
    }
  };
  const m = /^#step-(\d+)$/.exec(location.hash);
  go(startStep != null ? startStep : m ? Number(m[1]) - 1 : 0, false);
  }

  // ---------- 조작: 한 번만 붙이고, 지금 시나리오(ctl)를 부름 ----------
  const q = (sel) => root.querySelector(sel);
  q("[data-sim-prev]").addEventListener("click", () => ctl && ctl.go(ctl.cur() - 1, true));
  q("[data-sim-next]").addEventListener("click", () => ctl && ctl.go(ctl.cur() + 1, true));
  document.addEventListener("click", (e) => {
    if (!ctl) return;
    const g = e.target.closest(".sim-rail [data-go], .sim-dots [data-go], .sg-go[data-go]");
    if (g) {
      ctl.go(Number(g.dataset.go), !g.hasAttribute("data-go-scroll"));
      if (g.hasAttribute("data-go-scroll")) root.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    }
    // 편 목록 펼침: 바깥을 누르면 닫음
    const ep = document.querySelector(".sim-ep[open]"); if (ep && !e.target.closest(".sim-ep")) ep.open = false;
    const f = e.target.closest(".sim-frames [data-f]"); if (f) ctl.frame(f.dataset.f);
    const pt = e.target.closest("[data-part]"); if (pt) ctl.part(Number(pt.dataset.part));
  });
  document.addEventListener("keydown", (e) => {
    if (!ctl || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || ""))) return;
    if (e.key === "ArrowRight") { e.preventDefault(); ctl.go(ctl.cur() + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); ctl.go(ctl.cur() - 1); }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const ep = document.querySelector(".sim-ep[open]"); if (ep) { ep.open = false; ep.querySelector("summary").focus(); }
  });

  // ---------- 한 화면 맞춤 (5차 개편): 장면 높이 = 화면 높이 − 재생기 위쪽 − 아래 여백 ----------
  //   편 페이지는 처음 열었을 때 재생기 전체(장면 + 단계 카드)가 한 화면에 들어오게,
  //   표지는 재생기까지 내려왔을 때 한 화면에 들어오게 잡음. 너무 낮은 화면은 최소 260px
  function fit() {
    const vh = window.innerHeight;
    const head = document.getElementById("site-header");
    const headH = head ? head.getBoundingClientRect().height : 0;
    let top;
    if (document.body.classList.contains("sim-page")) top = root.getBoundingClientRect().top + window.scrollY;
    else top = headH + 24;
    const narrow = window.innerWidth <= 1100;
    // 좁은 화면: 장면 아래 계기판·카드 머리(단계 번호, 제목 한 줄)와 아래 버튼이 함께 보이게 여유를 더 둠
    const room = narrow ? (window.innerWidth <= 640 ? 300 : 260) : 40;
    document.documentElement.style.setProperty("--sim-fit", Math.max(260, Math.round(vh - top - room)) + "px");
  }
  fit();
  window.addEventListener("resize", fit, { passive: true });
  window.addEventListener("load", fit);
  // 편 목록 펼침 칸의 머리말: 지금 편 / 전체 편 수
  const epBox = document.querySelector(".sim-ep");
  if (epBox) {
    const links = epBox.querySelectorAll(".sim-episodes a"), on = epBox.querySelector('.sim-episodes a[aria-current="page"] b');
    const sum = epBox.querySelector("summary");
    if (sum) sum.innerHTML = `${on ? `<b>${on.textContent}</b> 보는 중, ` : ""}전체 ${links.length}편 목록`;
  }

  // =============================================================
  // 13차 (2026-12-13): 영상처럼 살아 있는 재생기
  //   ① ●LIVE + 경과 시간: 장비 화면을 실시간으로 보는 느낌
  //   ② 알람·주의 계기 값이 실제 센서처럼 조금씩 흔들림 (데이터 값 기준 ±1~2 %)
  //   ③ 자동 재생: 단계를 영상처럼 차례로 넘김. 글 길이에 맞춰 머무는 시간을 잡고(5~14초) 진행 막대로 보여 줌
  //   움직임 줄이기·정지 화면 설정이면 ①② 멈춤, ③은 누를 때만 (막대 없이)
  // =============================================================
  const calmNow = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!(window.MotionPref && window.MotionPref.reason());
  const modeP = root.querySelector(".sim-mode");
  let live = null;
  if (modeP && !modeP.querySelector(".sim-live")) {
    live = document.createElement("span"); live.className = "sim-live"; live.setAttribute("aria-hidden", "true");
    live.innerHTML = "<i></i>LIVE <span>00:00</span>";
    modeP.insertBefore(live, modeP.firstChild);
  }
  const t0 = Date.now();
  const mmss = (sec) => String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
  // 숫자 하나가 든 값(예: 3.2E-6 Torr, 412 W, 18.4 %)만 흔듦. 마지막 자리 단위로 움직여 자릿수가 바뀌지 않게
  function wobble(base) {
    const m = /^([^0-9+-]*)([+-]?\d+(?:\.(\d+))?)(.*)$/.exec(base);
    if (!m || /[0-9]/.test(m[4].replace(/E[-+]?\d+/i, "").replace(/[⁰-⁹⁻]/g, ""))) return base;
    const n = parseFloat(m[2]), dec = (m[3] || "").length, unit = Math.pow(10, -dec);
    if (unit > Math.abs(n) * 0.08) return base; // 자릿수가 적은 값(±4 % 등)은 한 칸만 움직여도 크게 튀므로 그대로 둠
    const span = Math.max(unit, Math.abs(n) * 0.015);
    let v = n + (Math.random() * 2 - 1) * span;
    v = Math.round(v / unit) * unit;
    if (n > 0 && v <= 0) v = n;
    return m[1] + v.toFixed(dec) + m[4];
  }
  if (!calmNow()) {
    setInterval(() => {
      if (document.hidden) return;
      if (live) live.lastChild.textContent = mmss(Math.floor((Date.now() - t0) / 1000));
      root.querySelectorAll('.sim-gauge[data-state="alarm"] .sim-gauge-v, .sim-gauge[data-state="warn"] .sim-gauge-v').forEach((vEl) => {
        if (vEl.dataset.base) vEl.textContent = wobble(vEl.dataset.base);
      });
    }, 800);
  } else if (live) live.lastChild.textContent = "";

  // ③ 자동 재생
  const nav = root.querySelector(".sim-nav");
  const PLAY = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4.2v11.6a.8.8 0 0 0 1.2.7l9.2-5.8a.8.8 0 0 0 0-1.4L7.2 3.5a.8.8 0 0 0-1.2.7z" fill="currentColor"/></svg>';
  const PAUSE = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="4" width="3.6" height="12" rx="1" fill="currentColor"/><rect x="11.4" y="4" width="3.6" height="12" rx="1" fill="currentColor"/></svg>';
  let playBtn = null, reel = null, playing = false, timer = 0;
  if (nav && !nav.querySelector(".sim-play")) {
    playBtn = document.createElement("button");
    playBtn.type = "button"; playBtn.className = "sim-btn sim-play"; playBtn.setAttribute("aria-pressed", "false");
    nav.insertBefore(playBtn, nav.firstChild); nav.classList.add("has-play");
    const stg = root.querySelector(".sim-stage");
    if (stg) { reel = document.createElement("div"); reel.className = "sim-reel"; reel.setAttribute("aria-hidden", "true"); reel.innerHTML = "<i></i>"; stg.appendChild(reel); }
  }
  function paintPlay() {
    if (!playBtn) return;
    playBtn.innerHTML = playing ? PAUSE : PLAY;
    playBtn.setAttribute("aria-pressed", String(playing));
    playBtn.setAttribute("aria-label", playing ? "자동 재생 멈춤" : "자동 재생");
    playBtn.title = playing ? "자동 재생 멈춤 (스페이스)" : "자동 재생 (스페이스)";
  }
  function dwell(st) {
    const len = String(st.do || "").length + (st.judge || []).join("").length * 0.5;
    return Math.round(Math.min(14000, Math.max(5000, 3500 + len * 45)));
  }
  function arm(i, st) {
    clearTimeout(timer);
    if (!playing || !ctl) return;
    const last = i >= ctl.S.steps.length - 1;
    const ms = dwell(st);
    if (reel) { const bar = reel.firstChild; root.style.setProperty("--reel", ms + "ms"); bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = ""; }
    timer = setTimeout(() => { if (last) stop(); else ctl.go(ctl.cur() + 1, false); }, ms);
  }
  function start() {
    if (!ctl) return;
    if (ctl.cur() >= ctl.S.steps.length - 1) ctl.go(0, false); // 끝에서 누르면 처음부터
    playing = true; root.classList.add("is-playing"); paintPlay();
    arm(ctl.cur(), ctl.S.steps[ctl.cur()]);
  }
  function stop() { playing = false; clearTimeout(timer); root.classList.remove("is-playing"); paintPlay(); }
  onStep = (i, st) => { if (playing) arm(i, st); };
  if (playBtn) {
    paintPlay();
    playBtn.addEventListener("click", () => (playing ? stop() : start()));
    document.addEventListener("keydown", (e) => {
      if (e.key !== " " || e.altKey || e.ctrlKey || e.metaKey) return;
      if (/^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY)$/.test(e.target.tagName || "")) return;
      if (!root.contains(e.target) && e.target !== document.body) return;
      const r = root.getBoundingClientRect(); if (r.bottom < 80 || r.top > window.innerHeight * 0.5) return; // 재생기가 화면에 있을 때만 (아니면 스페이스는 평소처럼 스크롤)
      e.preventDefault(); playing ? stop() : start();
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden && playing) stop(); });
  }

  window.SimPlayer = { mount };
  if (window.SIM_SCENARIO) mount(window.SIM_SCENARIO);
})();
