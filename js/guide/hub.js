// =============================================================
// 표지 시뮬레이션 허브 (2026-12-12 4차 개편)
//   증상 카드를 고르면 그 편의 데이터 파일을 그때 불러와(script 태그 → file://에서도 됨)
//   같은 자리의 재생기(sim-player.js의 SimPlayer.mount)에 바로 띄운다.
//   스크립트가 없으면 카드는 그냥 각 편 페이지로 가는 링크로 동작한다.
//   주소: ?sim=편이름 (다시 열면 그 편부터), #step-n (단계)
// 필요한 것: sim-extra.js, sim-player.js (먼저 불러옴)
// =============================================================
(function () {
  const hub = document.querySelector("[data-hub]");
  if (!hub || !window.SimPlayer) return;

  const cards = [...hub.querySelectorAll("[data-pick]")];
  const ids = cards.map((c) => c.dataset.pick);
  const cache = {};
  const nowT = document.querySelector("[data-hub-title]");
  const nowS = document.querySelector("[data-hub-story]");
  const nowEq = document.querySelector("[data-hub-eq]");
  const nowLink = document.querySelector("[data-hub-link]");
  const bg = document.querySelector("[data-hub-bg]");
  const live = document.querySelector("[data-hub-live]");
  const playerTop = document.querySelector("[data-hub-now]");
  let loading = null;

  // 데이터 파일 불러오기: 각 파일이 window.SIM_SCENARIO를 덮어쓰므로 받자마자 따로 보관
  function load(id) {
    if (cache[id]) return Promise.resolve(cache[id]);
    return new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = `js/guide/sim-${id}-data.js`;
      s.onload = () => { const S = window.SIM_SCENARIO; if (S && S.id === id) { cache[id] = S; ok(S); } else fail(); };
      s.onerror = fail;
      document.body.appendChild(s);
    });
  }

  function mark(id) {
    cards.forEach((c) => {
      const on = c.dataset.pick === id;
      c.classList.toggle("is-on", on);
      if (on) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current");
    });
  }

  function pick(id, how) {
    if (!ids.includes(id)) id = ids[0];
    mark(id);
    loading = id;
    hub.classList.add("is-loading");
    return load(id).then((S) => {
      if (loading !== id) return;          // 그사이 다른 카드를 눌렀으면 버림
      hub.classList.remove("is-loading");
      const card = cards.find((c) => c.dataset.pick === id);
      nowT.textContent = S.title;
      nowS.textContent = S.story;
      nowEq.textContent = `${S.eq} · ${S.tool}`;
      nowLink.href = card.getAttribute("href");
      if (bg && card.dataset.bg) bg.src = card.dataset.bg;
      const u = new URL(location.href);
      u.searchParams.set("sim", id);
      if (how !== "first") u.hash = "";
      try { history.replaceState(null, "", u.search + u.hash); } catch (e) { /* 주소 바꾸기를 막는 화면에서도 재생은 계속 */ }
      window.SimPlayer.mount(S, how === "first" ? undefined : 0);
      if (how === "click") {
        live.textContent = `${S.title} 시뮬레이션을 불러왔습니다. 1단계부터 시작합니다.`;
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        playerTop.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
      }
    }).catch(() => {
      hub.classList.remove("is-loading");
      live.textContent = "장면을 불러오지 못했습니다. 카드를 다시 누르면 그 편 페이지로 이동합니다.";
      cards.forEach((c) => c.dataset.pick === id && (c.dataset.fallback = "1"));
    });
  }

  hub.addEventListener("click", (e) => {
    const c = e.target.closest("[data-pick]");
    if (!c || c.dataset.fallback || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    pick(c.dataset.pick, "click");
  });

  pick(new URLSearchParams(location.search).get("sim") || ids[0], "first");
})();
