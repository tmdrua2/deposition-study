// =============================================================
// 정비 가이드 · PM 체크리스트 (guide/pm.html)
//   장비 칩 → 모듈 카드(부품별 pm 항목 체크) + 전체 진행 막대
//   체크 상태는 localStorage "guide:pm" 한 곳에 { "pvd-sputter#0": true, "pre:loto": true, … }
//   주소 ?eq=pvd 로 장비를 골라 열 수 있음
// 의존: js/guide/guide-core.js (window.Guide)
// =============================================================
(function () {
  "use strict";
  const G = window.Guide;
  if (!G) return;
  const { EQ, pmGroups, rich, esc, store, ROOT, has } = G;
  const $ = (s) => document.querySelector(s);

  let done = store.get("pm", {});
  const save = () => store.set("pm", done);
  // 작업 전·후 안전 확인은 그날 작업에만 유효 → 날짜가 바뀌면 지움 (어제 체크한 LOTO가 오늘 체크된 채로 열리지 않게)
  const today = new Date().toDateString();
  if (store.get("pm-day", "") !== today) {
    Object.keys(done).forEach((k) => { if (/^(pre|post):/.test(k)) delete done[k]; });
    store.set("pm-day", today);
    save();
  }
  const url = new URLSearchParams(location.search);
  let eq = has(EQ, url.get("eq") || "") ? url.get("eq") : store.get("pm-eq", "pecvd");
  if (!has(EQ, eq)) eq = "pecvd";

  // ---------- 작업 전·후 고정 목록 ----------
  function bindFixed(sel, attr, prefix) {
    document.querySelectorAll(`${sel} input[${attr}]`).forEach((cb) => {
      const key = prefix + cb.getAttribute(attr);
      cb.checked = !!done[key];
      cb.addEventListener("change", () => {
        if (cb.checked) done[key] = true; else delete done[key];
        save();
        preStatus();
      });
    });
  }
  bindFixed("[data-pre]", "data-pre-id", "pre:");
  bindFixed("[data-post]", "data-post-id", "post:");

  const preEl = $("[data-pre-status]");
  const mods = $("[data-mods]");
  function preStatus() {
    const all = document.querySelectorAll("[data-pre] input");
    const n = [...all].filter((c) => c.checked).length;
    const ok = n === all.length;
    preEl.textContent = ok
      ? "오늘 작업 전 확인을 모두 마쳤습니다."
      : `오늘 작업 전 확인 ${n} / ${all.length}. 다 체크한 뒤 아래 항목을 시작하세요. (날짜가 바뀌면 다시 체크)`;
    if (mods) mods.classList.toggle("is-locked", !ok);   // 흐리게만 함 (누르는 것은 막지 않음)
  }
  preStatus();

  // ---------- 장비 칩 ----------
  const eqBox = $("[data-eq-chips]");
  eqBox.innerHTML = ["pecvd", "ald", "pvd", "common"].map((k) => {
    const n = pmGroups.filter((g) => g.eq === k).reduce((s, g) => s + g.items.length, 0);
    return `<button type="button" class="gd-chip" data-eq="${k}" aria-pressed="false"><span class="gd-dot" style="--dot:${EQ[k].color}" aria-hidden="true"></span>${EQ[k].name}<span class="sr-only"> ${n}개 항목</span></button>`;
  }).join("");
  eqBox.addEventListener("click", (e) => {
    const b = e.target.closest("[data-eq]");
    if (!b) return;
    eq = b.dataset.eq;
    store.set("pm-eq", eq);
    render();
  });

  // ---------- 모듈 카드 ----------
  const groups = () => pmGroups.filter((g) => g.eq === eq);

  function render() {
    eqBox.querySelectorAll("[data-eq]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.eq === eq)));
    const gs = groups();
    mods.innerHTML = gs.map((g) => {
      const items = g.items.map((t, i) => {
        const key = `${g.id}#${i}`;
        return `<li><label><input type="checkbox" data-key="${esc(key)}"${done[key] ? " checked" : ""}><span>${rich(t)}</span></label></li>`;
      }).join("");
      return `<li><article class="pm-card" data-group="${esc(g.id)}">
        <h3>${esc(g.partName)} <small data-group-count></small></h3>
        <div class="gd-card-meta"><span class="gd-eq"><span class="gd-dot" style="--dot:${EQ[g.eq].color}" aria-hidden="true"></span>${EQ[g.eq].name}</span>${g.partEn ? `<span>${esc(g.partEn)}</span>` : ""}</div>
        <ul class="pm-items">${items}</ul>
        <div class="pm-card-foot"><a class="gd-btn" href="${ROOT + g.link}">부품 보기</a><a class="gd-btn" href="index.html?eq=${g.eq}&amp;q=${encodeURIComponent(g.partName)}">이 부품 증상</a></div>
      </article></li>`;
    }).join("");
    $("[data-to-report]").href = `report.html?from=pm&eq=${eq}`;
    update();
  }

  mods.addEventListener("change", (e) => {
    const cb = e.target.closest("input[data-key]");
    if (!cb) return;
    if (cb.checked) done[cb.dataset.key] = true; else delete done[cb.dataset.key];
    save();
    update();
  });

  function update() {
    let all = 0, ok = 0;
    mods.querySelectorAll("[data-group]").forEach((card) => {
      const cbs = card.querySelectorAll("input[data-key]");
      const n = [...cbs].filter((c) => c.checked).length;
      all += cbs.length; ok += n;
      card.querySelector("[data-group-count]").textContent = `${n} / ${cbs.length}`;
      card.classList.toggle("is-done", n === cbs.length && n > 0);
    });
    $("[data-progress-text]").textContent = `${EQ[eq].name} ${ok} / ${all} 완료`;
    $("[data-progress-bar]").style.width = all ? `${(ok / all) * 100}%` : "0";
    const bar = $(".pm-bar");
    bar.setAttribute("aria-valuemax", String(all));
    bar.setAttribute("aria-valuenow", String(ok));
    $("[data-count]").textContent = `모듈 ${groups().length}개 · 항목 ${all}개`;
  }

  $("[data-reset]").addEventListener("click", () => {
    if (!confirm(`${EQ[eq].name}의 체크를 모두 지울까요? 작업 전·후 공통 항목은 그대로 둡니다.`)) return;
    groups().forEach((g) => g.items.forEach((t, i) => delete done[`${g.id}#${i}`]));
    save();
    render();
    if (window.UI && UI.toast) UI.toast(`${EQ[eq].name} 체크를 지웠습니다`);
  });

  render();
})();
