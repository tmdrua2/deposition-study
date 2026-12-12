// =============================================================
// 정비 가이드 · 서비스 리포트 작성기 (guide/report.html)
//   입력 → 미리보기 글(평문) · 복사 · 인쇄
//   임시 저장: localStorage "guide:report" (기기 밖으로 보내지 않음)
//   들어오는 길: #issue=<id> · ?from=pm&eq=<장비>
// 의존: js/guide/guide-core.js (window.Guide)
// =============================================================
(function () {
  "use strict";
  const G = window.Guide;
  if (!G) return;
  const { EQ, issues, pmGroups, plain, esc, store, stepKind, has } = G;
  const $ = (s) => document.querySelector(s);
  const form = $("[data-form]");
  const F = (n) => form.elements[n];
  const out = $("[data-out]");
  const eqSel = $("[data-eq]");
  const issSel = $("[data-issue]");
  const stepsBox = $("[data-steps]");
  const customWrap = $("[data-custom-wrap]");

  // [검증 필요 …] 표시는 짧게 "(검증 필요)"로 남김 — 교과서 정리 문장이 확인된 사실처럼 고객 리포트에 들어가지 않게 (현장 검토 반영)
  const clean = (s) => plain(s).replace(/\s*\[검증 필요[^\]]*\]/g, " (검증 필요)").trim();

  eqSel.innerHTML = ["pecvd", "ald", "pvd", "common"].map((k) => `<option value="${k}">${EQ[k].name}${k === "common" ? " (EFEM·로드락·TM)" : ""}</option>`).join("");

  function fillIssues(eq, keep) {
    const list = issues.filter((i) => i.eq === eq);
    issSel.innerHTML = `<option value="">고르세요</option>` +
      list.map((i) => `<option value="${i.id}">${esc(i.partName)} · ${esc(clean(i.problem))}</option>`).join("") +
      `<option value="pm">정기 예방정비 (PM)</option><option value="custom">직접 입력</option>`;
    if (keep) issSel.value = keep;
  }

  let state = { scope: "", timing: "", steps: [] };

  function fillSteps(id, checked) {
    const it = issues.find((i) => i.id === id);
    customWrap.hidden = issSel.value !== "custom";
    if (!it) { stepsBox.innerHTML = `<li><label><span></span><span>증상을 고르면 점검 단계가 여기 나옵니다. 직접 입력했다면 조치 칸에 적으세요.</span></label></li>`; return; }
    stepsBox.innerHTML = it.checks.map((c, i) => {
      const k = stepKind(c, i);
      return `<li><label><input type="checkbox" data-step="${i}"${(checked || []).includes(i) ? " checked" : ""}><span>${esc(clean(k.text))}</span></label></li>`;
    }).join("");
  }

  // 증상을 바꾸면 재발 방지 칸을 같은 부품 PM으로 채움 (사용자가 이미 쓴 글은 덮지 않음)
  function prefillPrevent(id) {
    const it = issues.find((i) => i.id === id);
    if (!it || !it.pm.length) return;
    if (F("prevent").value.trim() && F("prevent").dataset.auto !== "1") return;
    F("prevent").value = "아래는 참고용 일반 PM 항목입니다. 실제 주기·방법은 장비 매뉴얼로 확인합니다.\n" + it.pm.map((p) => "- " + clean(p)).join("\n");
    F("prevent").dataset.auto = "1";
  }

  // ---------- 세그(범위·시점) ----------
  document.querySelectorAll("[data-seg]").forEach((box) => {
    box.addEventListener("click", (e) => {
      const b = e.target.closest("[data-v]");
      if (!b) return;
      const key = box.dataset.seg;
      state[key] = state[key] === b.dataset.v ? "" : b.dataset.v;
      paintSegs();
      update();
    });
  });
  function paintSegs() {
    document.querySelectorAll("[data-seg]").forEach((box) => {
      box.querySelectorAll("[data-v]").forEach((b) => b.setAttribute("aria-pressed", String(state[box.dataset.seg] === b.dataset.v)));
    });
  }

  // ---------- 글 만들기 ----------
  function text() {
    const it = issues.find((i) => i.id === issSel.value);
    const sym = issSel.value === "custom" ? F("custom").value.trim()
      : issSel.value === "pm" ? "정기 예방정비 (PM)"
      : it ? `${it.partName} · ${clean(it.problem)}` : "";
    const when = F("when").value ? F("when").value.replace("T", " ") : "";
    const L = [];
    L.push("[서비스 리포트]");
    L.push(`장비: ${EQ[eqSel.value].name}${F("chamber").value ? " / " + F("chamber").value.trim() : ""}`);
    if (F("site").value.trim()) L.push(`고객사·라인: ${F("site").value.trim()}`);
    if (when) L.push(`발생 시각: ${when}`);
    L.push(`증상: ${sym || "(미입력)"}`);
    if (state.scope || state.timing) L.push(`범위·시점: ${[state.scope, state.timing].filter(Boolean).join(" / ")}`);
    if (F("interview").value.trim()) { L.push(""); L.push("1. 문진·기록 확인"); L.push(F("interview").value.trim()); }
    if (it) {
      const done = it.checks.map((c, i) => ({ c, i })).filter((x) => state.steps.includes(x.i));
      if (done.length) {
        L.push(""); L.push("2. 확인한 점검");
        done.forEach((x, n) => L.push(`${n + 1}) ${clean(stepKind(x.c, x.i).text)}`));
      }
    }
    if (F("cause").value.trim()) { L.push(""); L.push("3. 추정 원인"); L.push(F("cause").value.trim()); }
    if (F("action").value.trim()) { L.push(""); L.push("4. 조치"); L.push(F("action").value.trim()); }
    if (F("result").value) { L.push(""); L.push(`5. 결과: ${F("result").value}`); }
    if (F("prevent").value.trim()) { L.push(""); L.push("6. 재발 방지·다음 할 일"); L.push(F("prevent").value.trim()); }
    if (F("author").value.trim()) { L.push(""); L.push(`작성: ${F("author").value.trim()}`); }
    return L.join("\n");
  }

  function update() {
    out.textContent = text();
    const data = { eq: eqSel.value, issue: issSel.value, scope: state.scope, timing: state.timing, steps: state.steps, auto: F("prevent").dataset.auto || "" };
    ["author", "custom", "site", "chamber", "when", "interview", "cause", "action", "result", "prevent"].forEach((n) => { data[n] = F(n).value; });
    store.set("report", data);
  }

  // ---------- 이벤트 ----------
  eqSel.addEventListener("change", () => { fillIssues(eqSel.value); state.steps = []; fillSteps(""); update(); });
  issSel.addEventListener("change", () => { state.steps = []; fillSteps(issSel.value); prefillPrevent(issSel.value); update(); });
  stepsBox.addEventListener("change", () => {
    state.steps = [...stepsBox.querySelectorAll("input[data-step]:checked")].map((c) => +c.dataset.step);
    update();
  });
  form.addEventListener("input", (e) => {
    if (e.target.name === "prevent") F("prevent").dataset.auto = "";
    update();
  });

  $("[data-copy]").addEventListener("click", () => {
    const t = text();
    const toast = (m, warn) => window.UI && UI.toast && UI.toast(m, warn ? { tone: "warn", ms: 6000 } : undefined);
    const ok = () => toast("리포트 글을 복사했습니다");
    const fallback = () => {
      const r = document.createRange(); r.selectNodeContents(out);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      let done = false;
      try { done = document.execCommand("copy"); } catch (e) { done = false; }
      if (done) ok(); else toast("자동 복사가 안 됩니다. 선택된 글을 길게 눌러 복사하세요.", true);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(ok, fallback);
    else fallback();
  });
  $("[data-print]").addEventListener("click", () => window.print());
  $("[data-clear]").addEventListener("click", () => {
    if (!confirm("이 기기에 저장된 리포트를 지우고 새로 쓸까요? 여럿이 쓰는 기기라면 작성 뒤 꼭 지워 주세요.")) return;
    store.del("report");
    form.reset();
    F("prevent").dataset.auto = "";
    state = { scope: "", timing: "", steps: [] };
    fillIssues(eqSel.value); fillSteps(""); paintSegs(); update();
  });

  function restore(sv) {
    eqSel.value = has(EQ, sv.eq || "") ? sv.eq : "pecvd";
    fillIssues(eqSel.value, sv.issue);
    state = { scope: sv.scope || "", timing: sv.timing || "", steps: sv.steps || [] };
    fillSteps(sv.issue, state.steps);
    ["author", "custom", "site", "chamber", "when", "interview", "cause", "action", "result", "prevent"].forEach((n) => { F(n).value = sv[n] || ""; });
    F("prevent").dataset.auto = sv.auto || "";
  }

  // ---------- 시작: 들어온 길 → 임시 저장본 순서 ----------
  const hashIssue = (location.hash.match(/issue=([\w-]+)/) || [])[1];
  const qs = new URLSearchParams(location.search);
  let saved = store.get("report", null);
  if (saved && (typeof saved !== "object" || Array.isArray(saved))) saved = null;
  if (saved && !Array.isArray(saved.steps)) saved.steps = [];
  // 들어온 길(#issue=·?from=pm)을 한 번 쓰고 주소에서 지움 → 새로고침해도 쓰던 글을 다시 덮지 않음
  const fromLink = !!hashIssue || qs.get("from") === "pm";
  if (fromLink) { try { history.replaceState(null, "", location.pathname); } catch (e) { /* file:// 일부 브라우저 */ } }
  // 쓰던 리포트가 있는데 다른 증상으로 들어오면 먼저 물어봄
  const hasDraft = saved && ["interview", "cause", "action"].some((n) => (saved[n] || "").trim());
  const keepDraft = fromLink && hasDraft && saved.issue !== hashIssue &&
    !confirm("작성 중인 리포트가 있습니다. 새 증상으로 다시 쓸까요? (취소하면 쓰던 리포트를 이어서 씁니다)");

  if (keepDraft) {
    restore(saved);
  } else if (hashIssue && issues.some((i) => i.id === hashIssue)) {
    const it = issues.find((i) => i.id === hashIssue);
    if (saved) ["author", "site", "chamber"].forEach((n) => { F(n).value = saved[n] || ""; });   // 작성자·현장 정보는 이어 씀
    eqSel.value = it.eq; fillIssues(it.eq, it.id); fillSteps(it.id); prefillPrevent(it.id);
  } else if (qs.get("from") === "pm" && has(EQ, qs.get("eq") || "")) {
    const eq = qs.get("eq");
    if (saved) ["author", "site", "chamber"].forEach((n) => { F(n).value = saved[n] || ""; });
    eqSel.value = eq; fillIssues(eq, "pm"); fillSteps("");
    const doneMap = store.get("pm", {});
    const lines = [];
    pmGroups.filter((g) => g.eq === eq).forEach((g) => g.items.forEach((t, i) => { if (doneMap[`${g.id}#${i}`]) lines.push(`- ${g.partName}: ${clean(t)}`); }));
    F("action").value = lines.length ? "PM 체크리스트에서 완료한 항목\n" + lines.join("\n") : "";
  } else if (saved) {
    restore(saved);
  } else {
    fillIssues(eqSel.value); fillSteps("");
  }
  customWrap.hidden = issSel.value !== "custom";
  paintSegs();
  update();
})();
