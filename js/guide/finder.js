// =============================================================
// 정비 가이드 · 증상으로 찾기 (guide/index.html)
//   검색칸 + 장비 칩 + 빠른 증상 칩 → 증상 카드 목록
//   카드: 점검 순서(종류·자격자 작업 표시) → 관련 PM → 부품 패널 / 심화 페이지 / 리포트로 보내기
//   주소 ?q=…&eq=… 로 지금 상태를 다시 열 수 있음 (동료에게 링크 공유)
// 의존: js/guide/guide-core.js (window.Guide)
// =============================================================
(function () {
  "use strict";
  const G = window.Guide;
  if (!G) return;
  const { EQ, issues, pmGroups, rich, plain, hazard, stepKind, esc, ROOT } = G;

  const $ = (s) => document.querySelector(s);
  const input = $("#gd-q");
  const list = $("[data-results]");
  const countEl = $("[data-count]");
  const eqBox = $("[data-eq-chips]");
  const quickBox = $("[data-quick-chips]");

  // ---------- 숫자 요약 ----------
  const setStat = (k, v) => { const el = document.querySelector(`[data-stat="${k}"]`); if (el) el.textContent = v; };
  setStat("issues", issues.length);
  setStat("steps", issues.reduce((n, it) => n + it.checks.length, 0));
  setStat("pm", pmGroups.reduce((n, g) => n + g.items.length, 0));

  // ---------- 같은 뜻 낱말 (검색어 하나를 여러 표기로 넓힘) ----------
  const SYN = [
    ["파티클", "particle", "입자", "가루", "벗겨"],
    ["아킹", "아크", "arc", "이상 방전", "불꽃"],
    ["진공", "펌프 다운", "펌프다운", "펌핑", "바닥 압력", "진공도"],
    ["압력", "pressure"],
    ["두께", "증착 속도", "속도", "thickness", "rate"],
    ["균일도", "uniformity", "가장자리"],
    ["이송", "반송", "로봇", "미끄러", "위치", "transfer"],
    ["누설", "리크", "leak", "새"],
    ["플라즈마", "plasma", "점화", "반사 전력", "정합", "rf"],
    ["막질", "비저항", "조성", "불순물", "접촉 저항"],
    ["알람", "alarm", "에러", "오류"],
    ["막힘", "clog", "파우더"],
  ];
  function expand(tok) {
    const t = tok.toLowerCase();
    const row = SYN.find((r) => r.some((w) => w.toLowerCase() === t || (t.length >= 2 && w.toLowerCase().startsWith(t))));
    return row ? [t, ...row.map((w) => w.toLowerCase())] : [t];
  }

  // 빠른 증상 칩: 검색어 대신 쓰는 묶음
  const QUICK = [
    { label: "파티클", q: "파티클" },
    { label: "두께·균일도", q: "두께 | 균일도" },
    { label: "아킹·플라즈마", q: "아킹 | 플라즈마" },
    { label: "진공·압력", q: "진공 | 압력" },
    { label: "이송·로봇", q: "이송" },
    { label: "막질·비저항", q: "막질" },
  ];

  // 미리 검색용 글을 만들어 둠
  const idx = issues.map((it) => ({
    it,
    p: plain(it.problem).toLowerCase(),
    part: (it.partName + " " + it.partEn).toLowerCase(),
    body: it.checks.map(plain).join(" ").toLowerCase(),
  }));

  // 검색어: 띄어쓰기 = 모두 포함(AND), " | " = 둘 중 하나(OR)
  function score(row, q) {
    const ors = q.split("|").map((s) => s.trim()).filter(Boolean);
    if (!ors.length) return 1;
    let best = 0;
    ors.forEach((grp) => {
      let sum = 0;
      for (const tok of grp.split(/\s+/).filter(Boolean)) {
        const vars = expand(tok);
        let s = 0;
        if (vars.some((v) => row.p.includes(v))) s = 6;
        else if (vars.some((v) => row.part.includes(v))) s = 3;
        else if (vars.some((v) => row.body.includes(v))) s = 1;
        if (!s) { sum = 0; break; }
        sum += s;
      }
      best = Math.max(best, sum);
    });
    return best;
  }

  // ---------- 상태 ----------
  const url = new URLSearchParams(location.search);
  let state = { q: url.get("q") || "", eq: EQ[url.get("eq")] ? url.get("eq") : "all" };
  input.value = state.q;

  // 장비 칩
  const eqKeys = ["all", "pecvd", "ald", "pvd", "common"];
  eqBox.innerHTML = eqKeys.map((k) => {
    const name = k === "all" ? "전체" : EQ[k].name;
    const dot = k === "all" ? "" : `<span class="gd-dot" style="--dot:${EQ[k].color}" aria-hidden="true"></span>`;
    return `<button type="button" class="gd-chip" data-eq="${k}" aria-pressed="false">${dot}${name}</button>`;
  }).join("");
  quickBox.innerHTML = QUICK.map((c, i) => `<button type="button" class="gd-chip" data-quick="${i}" aria-pressed="false">${c.label}</button>`).join("");

  eqBox.addEventListener("click", (e) => {
    const b = e.target.closest("[data-eq]");
    if (!b) return;
    state.eq = b.dataset.eq;
    render(true);
  });
  quickBox.addEventListener("click", (e) => {
    const b = e.target.closest("[data-quick]");
    if (!b) return;
    const q = QUICK[+b.dataset.quick].q;
    state.q = state.q === q ? "" : q;          // 한 번 더 누르면 해제
    input.value = state.q;
    render(true);
  });
  let timer = 0;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.q = input.value.trim(); render(true); }, 120);
  });
  input.form.addEventListener("submit", () => {
    state.q = input.value.trim();
    render(true);
    const first = list.querySelector("summary");
    if (first) first.focus();
  });

  // ---------- 카드 ----------
  const eqBadge = (k) => `<span class="gd-eq"><span class="gd-dot" style="--dot:${EQ[k].color}" aria-hidden="true"></span>${EQ[k].name}</span>`;

  function card(it, open) {
    const steps = it.checks.map((c, i) => {
      const k = stepKind(c, i);
      const haz = hazard(k.text) ? `<span class="gd-haz" title="교육받은 사람이 현장 안전 절차대로 하는 단계">자격자 작업</span>` : "";
      return `<li><div><span class="gd-kind">${k.kind}</span>${rich(k.text)}${haz}</div></li>`;
    }).join("");
    const hazN = it.checks.filter((c, i) => hazard(stepKind(c, i).text)).length;
    const pm = it.pm.length
      ? `<p class="gd-sub">같은 부품의 예방정비 (재발 막기)</p><ul class="gd-pm">${it.pm.map((p) => `<li>${rich(p)}</li>`).join("")}</ul>`
      : "";
    const tf = EQ[it.eq].tf ? `<a class="gd-btn" href="${ROOT + EQ[it.eq].tf}">점검 원리 보기</a>` : "";
    return `<li><details class="gd-card" id="${it.id}"${open ? " open" : ""}>
      <summary>
        <div>
          <div class="gd-card-meta">${eqBadge(it.eq)}<span>${esc(it.partName)}</span></div>
          <span class="gd-card-title">${rich(it.problem)}</span>
        </div>
        <span class="gd-card-side">점검 ${it.checks.length}단계${hazN ? ` · 자격자 ${hazN}` : ""}</span>
      </summary>
      <div class="gd-card-body">
        <ol class="gd-steps">${steps}</ol>
        ${pm}
        <div class="gd-actions">
          <a class="gd-btn is-primary" href="report.html#issue=${it.id}">리포트로 보내기</a>
          <a class="gd-btn" href="${ROOT + it.link}">부품 보기</a>
          ${tf}
        </div>
      </div>
    </details></li>`;
  }

  function render(push) {
    eqBox.querySelectorAll("[data-eq]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.eq === state.eq)));
    quickBox.querySelectorAll("[data-quick]").forEach((b) => b.setAttribute("aria-pressed", String(QUICK[+b.dataset.quick].q === state.q)));

    let rows = idx.filter((r) => state.eq === "all" || r.it.eq === state.eq)
      .map((r) => ({ r, s: score(r, state.q) }))
      .filter((x) => x.s > 0);
    if (state.q) rows.sort((a, b) => b.s - a.s);

    // 해시(#pvd-sputter-3)로 들어오면 그 카드를 펼침
    const hashId = location.hash.slice(1);
    list.innerHTML = rows.length
      ? rows.map((x, i) => card(x.r.it, x.r.it.id === hashId || (state.q && rows.length <= 2 && i === 0))).join("")
      : `<li class="gd-empty">맞는 증상을 찾지 못했습니다. 다른 표현(예: "압력" 대신 "진공")으로 찾거나 장비를 "전체"로 바꿔 보세요. 그래도 없다면 1차 대응 순서대로 기록을 남기고 선임에게 공유하세요.</li>`;
    countEl.textContent = state.q || state.eq !== "all" ? `${rows.length}개 증상` : `전체 ${rows.length}개 증상`;

    if (push) {
      const p = new URLSearchParams();
      if (state.q) p.set("q", state.q);
      if (state.eq !== "all") p.set("eq", state.eq);
      const qs = p.toString();
      try { history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "")); } catch (e) { /* file:// 일부 브라우저 */ }
    }
  }

  render(false);
  if (location.hash) {
    const el = document.getElementById(location.hash.slice(1));
    if (el) el.scrollIntoView({ block: "start" });
  }
})();
