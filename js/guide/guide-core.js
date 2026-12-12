// =============================================================
// 정비 가이드 공용 (2026-12-12 개편 1단계) — guide/*.html 세 페이지가 함께 씀
//   내용은 새로 쓰지 않는다: data/platform.js · pecvd.js · ald.js · pvd.js 의 issues(증상·점검)와 pm(예방정비)을 모아
//   "정비 관점"으로 다시 보여 줄 뿐이다 → 부품 패널을 고치면 가이드도 저절로 바뀜
// 불러오는 순서 (HTML 맨 아래): pages.js → main.js → data/platform.js → data/pecvd.js → data/ald.js → data/pvd.js → 이 파일
// 만들어 주는 것: window.Guide = { EQ, issues, pmGroups, rich(), plain(), hazard(), stepKind(), esc(), store }
// =============================================================
(function () {
  "use strict";
  const ROOT_ = document.body.dataset.root || "";

  // 장비 목록 (화면에 보이는 순서). color = 공정 색 토큰(선·점 전용), tf = 장비별 "문제와 점검" 심화 페이지
  //   공통 플랫폼(EFEM·로드락·TM 등)은 세 장비가 같이 쓰므로 부품 패널은 PECVD 페이지에서 엶
  const EQ = {
    pecvd: { name: "PECVD", ko: "플라즈마 화학 기상 증착", color: "var(--c-cvd)", page: "equipment/pecvd.html", tf: "equipment/pecvd/troubleshooting.html" },
    ald:   { name: "ALD",   ko: "원자층 증착",             color: "var(--c-ald)", page: "equipment/ald.html",   tf: "equipment/ald/troubleshooting.html" },
    pvd:   { name: "PVD",   ko: "물리 기상 증착",           color: "var(--c-pvd)", page: "equipment/pvd.html",   tf: "equipment/pvd/troubleshooting.html" },
    common:{ name: "공통",  ko: "공통 플랫폼 (EFEM·로드락·TM)", color: "var(--fab-steel)", page: "equipment/pecvd.html", tf: null },
  };

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // 데이터 글 → 화면용 HTML: [검증 필요…] → 작은 표시, [[글자|경로]] → 사이트 안 링크
  function rich(s) {
    return esc(s)
      .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, (m, t, p) => `<a href="${esc(ROOT_ + p)}">${t}</a>`)
      .replace(/\[(검증 필요[^\]]*)\]/g, (m, t) => `<span class="verify-tag">${t}</span>`);
  }
  // 리포트·검색용 평문 (링크 표시만 걷어 냄, [검증 필요]는 글자 그대로 남김)
  const plain = (s) => String(s).replace(/\[\[([^|\]]+)\|[^\]]+\]\]/g, "$1");

  // "자격자 작업" 자동 표시 (2026-12-12 현장 검토 반영) — 손을 대는 단계만 표시하고, 기록·화면을 보는 단계는 빼려고 두 단계로 판단
  //   STRONG: 이 말이 있으면 손대는 작업 (챔버 열기·부품 교체·가스·헬륨 리크·배선·수동 처리·재가동 등)
  //   WEAK  : 장치 이름이라 "보기"에도 나옴 (RF·전원·히터·가스 라인…) → 읽기만 하는 말(이력·기록·로그·추세·~인지)이 없을 때만 표시
  //   범위·시점 단계(첫 질문)는 표시하지 않음. 놓치는 것보다 더 붙는 쪽이 안전하지만, 너무 자주 붙으면 표시를 무시하게 됨
  const STRONG = /(분해|떼어|떼고|뜯|챔버를 열|뚜껑|오링|대기 개방|벤트하|퍼지하|헬륨|리크 디텍터|리크 체크|누설 검사|세정한다|세정하고|청소|세척|닦|재생|보정한다|교정|조립|장착|수리|번인|배선|커넥터|접점|히팅 재킷|냉각수|블레이드|수동|재가동|리셋|가스 스틱|잠그|교체한다|교체하고|갈아|조인다|조이고|풀어|분리한다|티칭)/;
  const WEAK = /(교체|열고|열어|오픈|벤트|가스 라인|배관|가스 박스|RF|고전압|전원|히터|램프|세정|보정)/;
  const READ = /(이력|기록|로그|추세|트렌드|화면|표시값|실제값|속도|알람|인지|했는지|됐는지|있는지|없는지|맞는지|같은지|본다|확인한다|비교)/;
  function hazard(s, kind) {
    if (kind === "범위" || kind === "시점") return false;
    const t = String(s);
    if (STRONG.test(t)) return true;
    return WEAK.test(t) && !READ.test(t);
  }
  // 증상 전체가 혼자 하면 안 되는 일 (비상 정지 재가동·가스 누설·배기 막힘) → 카드 머리에 "선임·고객사 승인 필요"
  const SUPERVISED = /(EMO|비상 정지|누설|새어|파우더|막힘|트립|아킹|아크|불꽃)/;
  const supervised = (problem) => SUPERVISED.test(problem);

  // 점검 문장의 종류 (앞에 붙은 말 기준) → { kind, text }
  function stepKind(s, i) {
    let t = s.trim(), kind = "점검";
    if (/^원인 나누기\s*[:：]/.test(t)) { kind = "원인 나누기"; t = t.replace(/^원인 나누기\s*[:：]\s*/, ""); }
    else if (/^조치\s*[:：]/.test(t)) { kind = "조치"; t = t.replace(/^조치\s*[:：]\s*/, ""); }
    else if (/갑자기|서서히/.test(t) && i <= 2) kind = "시점";
    else if (/(한 (장비|챔버|포트|로드락)만|모든 (챔버|장비)|여러 (챔버|장비)|범위)/.test(t) && i <= 1) kind = "범위";
    return { kind, text: t };
  }

  // 증상 제목 끝의 " — 1·2단계" 같은 그림 단계 표시는 가이드에서는 뺌
  const cleanTitle = (s) => String(s).replace(/\s*[—-]\s*[\d·,]+단계\s*$/, "").trim();

  // ---------- 데이터 모으기 ----------
  const issues = [];     // { id, eq, part, partName, partEn, problem, checks[], pm[], link }
  const pmGroups = [];   // { id, eq, part, partName, partEn, items[], link }
  const seenPart = {};   // 공통 플랫폼 부품은 한 번만

  function addPart(eqKey, p) {
    const link = `${EQ[eqKey].page}#part=${p.id}`;
    (p.issues || []).forEach((it, i) => {
      issues.push({
        id: `${eqKey}-${p.id}-${i + 1}`, eq: eqKey, part: p.id, partName: p.name, partEn: p.en || "",
        problem: cleanTitle(it.problem), checks: it.checks || [], pm: p.pm || [], link,
      });
    });
    if ((p.pm || []).length) pmGroups.push({ id: `${eqKey}-${p.id}`, eq: eqKey, part: p.id, partName: p.name, partEn: p.en || "", items: p.pm, link });
  }

  const E = window.EQUIPMENT || {};
  ["pecvd", "ald", "pvd"].forEach((k) => {
    const eq = E[k];
    if (!eq) return;
    eq.parts.forEach((p) => {
      // 공용 펌프 묶음(pumpParts)은 장비마다 같은 id로 들어옴 → 장비별로 따로 둠 (장비마다 글이 조금씩 다름)
      addPart(k, p);
    });
    const plat = (window.EQUIPMENT_PLATFORMS || {})[eq.platform];
    if (plat) plat.parts.forEach((p) => {
      if (seenPart[p.id]) return;
      seenPart[p.id] = true;
      addPart("common", p);
    });
  });

  // 브라우저 저장 (안 되는 환경이면 조용히 무시)
  const store = {
    // 저장된 값의 모양이 기본값과 다르면(망가진 값) 기본값을 씀
    get(k, d) {
      try {
        const v = localStorage.getItem("guide:" + k);
        if (v === null) return d;
        const x = JSON.parse(v);
        if (d !== null && typeof d === "object" && (x === null || typeof x !== "object" || Array.isArray(x) !== Array.isArray(d))) return d;
        return x;
      } catch (e) { return d; }
    },
    set(k, v) { try { localStorage.setItem("guide:" + k, JSON.stringify(v)); } catch (e) { /* 저장 불가 */ } },
    del(k) { try { localStorage.removeItem("guide:" + k); } catch (e) { /* 저장 불가 */ } },
  };

  window.Guide = { ROOT: ROOT_, EQ, issues, pmGroups, rich, plain, hazard, supervised, stepKind, esc, store, has: (o, k) => Object.prototype.hasOwnProperty.call(o, k) };
})();
