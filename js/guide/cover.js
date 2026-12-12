// =============================================================
// 표지 "현장 도구" 칸 — 이 기기에 남은 작업 이어 하기 (2026-12-12 정비 가이드 2차 개편)
//   최근 본 증상(guide:recent) · 진행 중인 PM(guide:pm) · 작성 중인 리포트(guide:report)를 읽기만 함
//   장비 데이터(data/*.js)는 표지에서 읽지 않음 → 증상 제목은 finder.js가 저장할 때 함께 넣어 둔 것을 씀
//   저장된 값이 없거나 모양이 이상하면 그 칸은 기본 안내 문장 그대로 둠
// =============================================================
(function () {
  "use strict";
  const ROOT = document.body.dataset.root || "";
  const NAMES = { pecvd: "PECVD", ald: "ALD", pvd: "PVD", common: "공통 플랫폼" };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const read = (k) => {
    try { const v = localStorage.getItem("guide:" + k); return v ? JSON.parse(v) : null; }
    catch (e) { return null; }
  };
  const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
  const $ = (s) => document.querySelector(s);

  // 1) 최근 본 증상 (최대 3개)
  const recentBox = $("[data-resume='recent']");
  const recent = (Array.isArray(read("recent")) ? read("recent") : [])
    .filter((r) => isObj(r) && typeof r.id === "string" && /^[\w-]+$/.test(r.id) && typeof r.t === "string")
    .slice(0, 3);
  if (recentBox && recent.length) {
    recentBox.innerHTML = `<span class="sc-resume-h">최근 본 증상</span>` + recent.map((r) =>
      `<a href="${ROOT}guide/index.html#${r.id}">${r.eq ? `<small>${esc(r.eq)}</small>` : ""}${esc(r.t)}</a>`).join("");
    recentBox.hidden = false;
  }

  // 2) 진행 중인 PM: 장비별로 체크한 항목 수 → 가장 많이 한 장비로 이어 하기
  const pmBox = $("[data-resume='pm']");
  const pm = read("pm");
  if (pmBox && isObj(pm)) {
    const count = {};
    Object.keys(pm).forEach((k) => {
      if (pm[k] !== true || /^(pre|post):/.test(k)) return;
      const eq = k.split("-")[0];
      if (NAMES[eq]) count[eq] = (count[eq] || 0) + 1;
    });
    const top = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    if (top) {
      pmBox.innerHTML = `<span class="sc-resume-h">이어 하기</span><a href="${ROOT}guide/pm.html?eq=${top}">${esc(NAMES[top])} PM, ${count[top]}개 항목 체크함</a>`;
      pmBox.hidden = false;
    }
  }

  // 3) 작성 중인 리포트: 문진·원인·조치 중 하나라도 쓴 경우만
  const rpBox = $("[data-resume='report']");
  const rp = read("report");
  if (rpBox && isObj(rp) && ["interview", "cause", "action", "custom"].some((n) => typeof rp[n] === "string" && rp[n].trim())) {
    const eq = NAMES[rp.eq] ? NAMES[rp.eq] + " " : "";
    rpBox.innerHTML = `<span class="sc-resume-h">이어 쓰기</span><a href="${ROOT}guide/report.html">${esc(eq)}리포트 작성 중</a>`;
    rpBox.hidden = false;
  }
})();
