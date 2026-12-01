// =============================================================
// 기초: 박막 성장 — 스크롤 단계 장면 4개 + 온도·공급 속도 손잡이 실험 (2026-12-01)
//   그림: 기판(아래 회색 원자 두 줄) 위로 원자가 떨어져 내려앉고(금색 = 떠도는 원자), 이웃을 만나면 고정(하늘색 = 막)
//   단계 0 흡착       : 원자가 떨어져 표면에 붙음 (붙는 순간 작은 고리)
//   단계 1 표면 확산  : 붙은 원자가 옆 칸으로 뛰어다님 (뛴 자리에 옅은 흔적)
//   단계 2 핵 생성    : 떠돌던 원자끼리 만나면 고정 → 핵(점선 고리) → 섬으로 자람
//   단계 3 성장 방식  : 층상 · 섬 · 층상 후 섬 세 칸이 동시에 자람
//   계산은 basics-sx.js의 lattice(격자: 내려앉기 → 옆으로 뛰기 → 이웃 만나면 고정). 개념도이며 실제 비율 아님
// 의존: js/sim/basics-sx.js
// =============================================================
(function () {
  "use strict";
  const B = window.BasicsSx;
  if (!B) return;
  const { el, lattice, frameAt, ease, clamp } = B;
  const DT = 0.11;                          // 격자 한 틱 = 0.11초

  // 격자 그림 칸: W칸, 칸 크기 c, 왼쪽 x0, 기판 윗면 base
  function grid(s, W, c, x0, base, rows) {
    const sub = el("g", {}, s);
    for (let r = 0; r < (rows || 2); r++)
      for (let x = 0; x < W; x++) el("circle", { cx: x0 + (x + 0.5) * c, cy: base + (r + 0.5) * c, r: c * 0.44, class: "bx-sub" }, sub);
    return { pos: (x, y) => [x0 + (x + 0.5) * c, base - (y + 0.5) * c], c, g: sub };
  }

  // ---------- 스크롤 단계 장면 ----------
  function make(box) {
    const s = el("svg", { viewBox: "0 0 640 380", class: "bx-svg", role: "img", "aria-label": "기판 단면. 위에서 원자가 떨어져 표면에 붙고, 옆으로 이동하다 서로 만나 막이 되는 모습." }, box);
    const W = 24, G = grid(s, W, 22, 56, 300);
    const subT = el("text", { x: 56, y: 362, class: "bx-t-s" }, s);
    subT.textContent = "기판";
    // 단계별 격자 계산 (한 번만)
    const sims = [
      lattice({ W, every: 5, count: 12, hops: 0, stick: false, seed: 3, tail: 14 }),
      lattice({ W, every: 3, count: 5, hops: 1, stick: false, seed: 5, tail: 70 }),
      lattice({ W, every: 4, count: 26, hops: 2, stick: true, seed: 8, tail: 26 })
    ];
    const pool = el("g", {}, s), ghosts = el("g", {}, s), fx = el("g", {}, s);
    const atoms = Array.from({ length: 30 }, () => el("circle", { r: 9.2, class: "bx-ad" }, pool));
    const ghost = Array.from({ length: 30 }, () => el("circle", { r: 9.2, class: "bx-ghost" }, ghosts));
    // 단계 3: 성장 방식 세 칸
    const modes = el("g", {}, s);
    const MW = 7, MC = 22;
    const order = {
      fm: Array.from({ length: MW * 4 }, (_, n) => { const row = Math.floor(n / MW), k = n % MW; return [[3, 1, 5, 0, 6, 2, 4][k], row]; }),
      vw: [[1, 0], [2, 0], [5, 0], [4, 0], [1, 1], [2, 1], [5, 1], [4, 1], [0, 0], [3, 0], [6, 0], [1, 2], [2, 2], [5, 2], [4, 2], [0, 1], [3, 1], [6, 1], [1, 3], [2, 3], [5, 3], [4, 3], [1, 4], [5, 4]],
      sk: Array.from({ length: MW }, (_, k) => [[3, 1, 5, 0, 6, 2, 4][k], 0]).concat([[1, 1], [2, 1], [5, 1], [4, 1], [1, 2], [2, 2], [5, 2], [4, 2], [0, 1], [3, 1], [6, 1], [1, 3], [2, 3], [5, 3], [4, 3], [1, 4], [5, 4]])
    };
    const panels = [["fm", "층상 (한 층씩)"], ["vw", "섬"], ["sk", "층상 후 섬"]].map(([k, name], i) => {
      const x0 = 30 + i * 200, gg = el("g", {}, modes);
      el("rect", { x: x0 - 4, y: 70, width: MW * MC + 28, height: 262, rx: 12, class: "bx-panel" }, gg);
      const gr = grid(gg, MW, MC, x0 + 10, 270, 2);
      el("text", { x: x0 + 10 + (MW * MC) / 2, y: 98, "text-anchor": "middle", class: "bx-t" }, gg).textContent = name;
      const cs = order[k].map(() => el("circle", { r: MC * 0.44, class: "bx-film-atom" }, gg));
      return { k, gr, cs };
    });
    const tag = el("text", { x: 56, y: 30, class: "bx-tag" }, s);
    const total = (b) => (b < 3 ? sims[b].length * DT + 1.4 : 9);

    function draw(b, t) {
      fx.textContent = "";
      modes.style.display = b === 3 ? "" : "none";
      pool.style.display = ghosts.style.display = G.g.style.display = subT.style.display = b === 3 ? "none" : "";   // 4단계는 세 칸만
      if (b === 3) {
        const u = ease(t / 7.4);
        panels.forEach((P) => {
          const n = u * P.cs.length;
          P.cs.forEach((c, j) => {
            const [x, y] = P.gr.pos(order[P.k][j][0], order[P.k][j][1]);
            const a = clamp(n - j, 0, 1);
            c.setAttribute("cx", x); c.setAttribute("cy", y - (1 - a) * 18);
            c.style.opacity = a;
          });
        });
        tag.textContent = "같은 양을 쌓아도: 한 층씩 · 섬부터 · 한두 층 뒤 섬";
        return;
      }
      const fr = sims[b], f = Math.min(t / DT, fr.length - 1), A = frameAt(fr, f), prev = f >= 1 ? frameAt(fr, f - 1) : null;
      let nuc = 0;
      atoms.forEach((c, i) => {
        const p = A[i];
        if (!p) { c.style.opacity = 0; ghost[i].style.opacity = 0; return; }
        const [x, y] = G.pos(p[0], p[1]);
        c.setAttribute("cx", x); c.setAttribute("cy", y); c.style.opacity = 1;
        c.setAttribute("class", p[2] === 2 ? "bx-film-atom" : p[2] === 0 ? "bx-fall" : "bx-ad");
        if (p[2] === 2) nuc++;
        // 붙는 순간 고리 (흡착)
        const since = f - p[3];
        if (p[3] >= 0 && since >= 0 && since < 5) el("circle", { cx: x, cy: y, r: 10 + since * 3, class: "bx-hit", style: `opacity:${1 - since / 5}` }, fx);
        // 확산 흔적: 바로 전 자리
        const q = prev && prev[i];
        if (b === 1 && q && p[2] === 1 && (Math.round(q[0]) !== Math.round(p[0]))) {
          const [gx, gy] = G.pos(Math.round(q[0]), Math.round(q[1]));
          ghost[i].setAttribute("cx", gx); ghost[i].setAttribute("cy", gy); ghost[i].style.opacity = 0.5;
        } else ghost[i].style.opacity = Math.max(0, (+ghost[i].style.opacity || 0) - 0.04);
      });
      // 핵: 고정된 원자 무리마다 점선 고리
      if (b === 2) {
        const fixed = A.filter((p) => p && p[2] === 2 && p[1] === 0).map((p) => Math.round(p[0])).sort((a, c) => a - c);
        let run = [];
        const flush = () => { if (run.length >= 2) { const [x1, y1] = G.pos(run[0], 0), [x2] = G.pos(run[run.length - 1], 0); el("rect", { x: x1 - 14, y: y1 - 14 - (G.c * 0.2), width: x2 - x1 + 28, height: 28 + G.c * 0.4, rx: 14, class: "bx-nuc" }, fx); } run = []; };
        fixed.forEach((x) => { if (run.length && x !== run[run.length - 1] + 1) flush(); if (!run.includes(x)) run.push(x); });
        flush();
      }
      tag.textContent = [
        "원자가 떨어져 표면에 붙음 (흡착)",
        "붙은 원자가 옆 칸으로 뛰어다님 (표면 확산)",
        nuc ? "원자끼리 만나 고정 → 핵 → 섬으로 자람" : "떠도는 원자끼리 만나기 전",
      ][b];
    }
    return { draw };
  }

  B.story({ make, total: (b) => (b < 3 ? [12 * 5 + 14, 5 * 3 + 70, 26 * 4 + 26][b] * DT + 1.4 : 9), stillT: (b) => [7.5, 4.2, 13, 8][b] });

  // ---------- 맨 아래 실험: 기판 온도 · 공급 속도 ----------
  //   온도 ↑ → 한 틱에 뛰는 시도 ↑ (원자가 멀리 이동) / 공급 속도 ↑ → 원자가 더 자주 도착
  //   결과: 처음 섬 수(덮인 칸이 3분의 1쯤일 때 아래층 덩어리 수) · 표면 거칠기(끝난 뒤 칸 높이 차이)
  const HOPS = [0, 1, 2, 4, 8], EVERY = [12, 7, 4, 2, 1];
  const BW = 34;
  function runSim(v) {
    const fr = lattice({ W: BW, every: EVERY[v.f], count: 96, hops: HOPS[v.t], stick: true, seed: 101, tail: 20 });
    // 처음 섬 수
    let islands = 0;
    for (const A of fr) {
      const landed = A.filter((p) => p[2] !== 0);
      if (landed.length >= BW / 3) {
        const row = new Set(landed.filter((p) => p[1] === 0).map((p) => p[0]));
        for (let x = 0; x < BW; x++) if (row.has(x) && !row.has(x - 1)) islands++;
        break;
      }
    }
    const last = fr[fr.length - 1], h = new Array(BW).fill(0);
    last.forEach((p) => { h[p[0]] = Math.max(h[p[0]], p[1] + 1); });
    const mean = h.reduce((a, c) => a + c, 0) / BW;
    const rough = Math.sqrt(h.reduce((a, c) => a + (c - mean) * (c - mean), 0) / BW);
    return { fr, islands, rough };
  }
  function makeBench(box) {
    const s = el("svg", { viewBox: "0 0 640 300", class: "bx-svg", role: "img", "aria-label": "막 성장 실험. 손잡이로 기판 온도와 원자 공급 속도를 바꾸면 기판 위에 자라는 막 모양이 바뀐다." }, box);
    const C = 17, G = grid(s, BW, C, 30, 250);
    const pool = el("g", {}, s);
    const cs = Array.from({ length: 96 }, () => el("circle", { r: C * 0.44, class: "bx-ad" }, pool));
    const tag = el("text", { x: 30, y: 26, class: "bx-tag" }, s);
    let R = null;
    return {
      set(v) { R = runSim(v); },
      draw(t) {
        if (!R) return;
        const play = 7, hold = 2.2, c = t % (play + hold);
        const f = Math.min(1, c / play) * (R.fr.length - 1);
        const A = frameAt(R.fr, f);
        cs.forEach((el2, i) => {
          const p = A[i];
          if (!p) { el2.style.opacity = 0; return; }
          const [x, y] = G.pos(p[0], p[1]);
          el2.setAttribute("cx", x); el2.setAttribute("cy", y); el2.style.opacity = 1;
          el2.setAttribute("class", p[2] === 2 ? "bx-film-atom" : p[2] === 0 ? "bx-fall" : "bx-ad");
        });
        tag.textContent = c < play ? "자라는 중 · 금색 = 떠도는 원자, 하늘색 = 고정된 막" : "다 쌓인 모양";
      }
    };
  }
  B.bench({
    make: makeBench,
    stillT: 8,
    result(v) {
      const R = runSim(v);
      const isl = clamp(R.islands / 12, 0, 1), rough = clamp(R.rough / 1.6, 0, 1);
      const wI = isl > 0.7 ? "아주 많음" : isl > 0.45 ? "많음" : isl > 0.25 ? "보통" : "적음";
      const wR = rough > 0.6 ? "거칠음" : rough > 0.35 ? "보통" : "매끈함";
      const reach = v.t - v.f;          // 온도는 멀리 가게, 공급 속도는 빨리 덮게
      const text = reach >= 2
        ? "<b>온도가 높고 공급이 느리면</b> 원자가 멀리 이동해 이미 있는 섬에 붙습니다. 섬은 적고 크게, 표면은 고르게 자랍니다."
        : reach <= -2
          ? "<b>온도가 낮고 공급이 빠르면</b> 원자가 멀리 못 가고 그 자리에서 이웃을 만납니다. 작은 섬이 많이 생기고 표면이 거칩니다."
          : "<b>중간 조건</b>: 온도와 공급 속도는 반대 방향으로 작용합니다. 한쪽 끝씩 움직여 섬 수를 비교해 보세요.";
      return { meters: { isl: [isl, wI], size: [1 - isl, ["작음", "보통", "큼"][isl > 0.6 ? 0 : isl > 0.3 ? 1 : 2]], rough: [rough, wR] }, text };
    },
    missions: { many: (v) => v.t <= 1 && v.f >= 3, few: (v) => v.t >= 3 && v.f <= 1 }
  });
})();
