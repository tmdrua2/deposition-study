// =============================================================
// 기초 페이지(진공·플라즈마·박막 성장) 공용 도우미 — 2026-12-01
//   장비 하위 페이지와 같은 "스크롤 단계 체험"(js/sim/sx-engine.js)을 기초 페이지에 붙인다
//
// 하는 일
//   · story(o) : 단계 카드([data-beat])가 화면 가운데에 오면 그 단계 장면을 반복 재생 (SxEngine.story 그대로)
//                그림 위 이름 = 단계 제목, 그림 아래 한 줄 = 그 단계의 "이것만 기억하기"(.sx-key-t)
//                정지 화면(움직임 줄이기·?still=1)이면 단계마다 정지 그림을 세로로 나열 (SxEngine.still)
//   · bench(o) : 맨 아래 작은 실험 — 손잡이(input[data-k])를 움직이면 바로 그림·미터·문구가 바뀜
//   · 그림 공용: el(SVG 요소 만들기) · rng(같은 씨앗이면 같은 난수) · bounce(벽에 튕기기) · walk(분자 한 개의 지그재그 길)
//                lattice(박막 성장 격자 계산: 내려앉기 → 옆으로 뛰기 → 이웃 만나면 고정)
//   · 장면 함수는 draw(단계, 시간)만 있으면 됨. 같은 시간이면 같은 그림(정지 화면도 같은 함수로 그림)
// 의존: vendor/gsap(gsap.ticker) · js/sim/sx-engine.js · js/motion-pref.js
// 페이지별 장면: basics-vacuum.js · basics-plasma.js · basics-film.js
// =============================================================
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";

  // SVG 요소 하나 만들기
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  // 씨앗이 같으면 늘 같은 순서로 나오는 난수 (그림이 매번 똑같이 반복되게)
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // lo~hi 사이를 벽에 튕기며 오가는 위치
  function bounce(v, lo, hi) {
    const L = hi - lo, m = (((v - lo) % (2 * L)) + 2 * L) % (2 * L);
    return lo + (m <= L ? m : 2 * L - m);
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (p) => (p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p));
  const lerp = (a, b, u) => a + (b - a) * u;

  // 분자 여러 개: 처음 자리·속도를 정해 두고 시간 t의 위치를 계산
  function swarm(n, box, seed, speed) {
    const r = rng(seed);
    return Array.from({ length: n }, (_, i) => {
      const ang = r() * Math.PI * 2, sp = speed * (0.6 + r() * 0.8);
      return { i, rank: r(), x0: box.x0 + r() * (box.x1 - box.x0), y0: box.y0 + r() * (box.y1 - box.y0),
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, k: r() };
    });
  }
  const at = (m, box, t) => [bounce(m.x0 + m.vx * t, box.x0, box.x1), bounce(m.y0 + m.vy * t, box.y0, box.y1)];

  // 분자 하나의 지그재그 길 (한 번 부딪힐 때마다 방향이 바뀜). L = 평균 직선 거리(평균자유행로처럼)
  //   → { pts:[[x,y]...], cum:[누적 길이], len }  벽에 닿으면 튕겨 꺾임
  function walk(seed, L, box, n, start) {
    const r = rng(seed);
    let x = start ? start[0] : (box.x0 + box.x1) / 2, y = start ? start[1] : (box.y0 + box.y1) / 2;
    const pts = [[x, y]], hit = [false];
    for (let k = 0; k < n; k++) {
      const ang = r() * Math.PI * 2, d = L * (0.55 + r() * 0.9);
      // 벽에 닿으면 그 자리에서 꺾고(벽 충돌), 남은 거리를 반사 방향으로
      let dx = Math.cos(ang), dy = Math.sin(ang), left = d;
      while (left > 0.5) {
        const tx = dx > 0 ? (box.x1 - x) / dx : dx < 0 ? (box.x0 - x) / dx : Infinity;
        const ty = dy > 0 ? (box.y1 - y) / dy : dy < 0 ? (box.y0 - y) / dy : Infinity;
        const s = Math.min(left, tx, ty);
        x += dx * s; y += dy * s; left -= s;
        if (left > 0.5) { if (tx <= ty) dx = -dx; else dy = -dy; pts.push([x, y]); hit.push(false); }
      }
      pts.push([x, y]); hit.push(true);          // 다른 분자와 부딪힌 자리
    }
    const cum = [0];
    for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    return { pts, hit, cum, len: cum[cum.length - 1] };
  }
  // 길 위에서 거리 s만큼 간 자리 + 지나온 꼭짓점 수
  function along(w, s) {
    s = clamp(s, 0, w.len);
    let k = 1;
    while (k < w.cum.length - 1 && w.cum[k] < s) k++;
    const a = w.pts[k - 1], b = w.pts[k], seg = w.cum[k] - w.cum[k - 1] || 1, u = (s - w.cum[k - 1]) / seg;
    return { x: lerp(a[0], b[0], u), y: lerp(a[1], b[1], u), k };
  }

  // ---------- 박막 성장 격자 계산 ----------
  //   W칸 기판 위로 원자가 하나씩 떨어져 내려앉고(흡착), 옆 칸으로 뛰며(표면 확산), 옆에 이웃이 생기면 고정(핵·섬)
  //   o: { W, every(몇 틱마다 하나), count(원자 수), hops(한 틱에 뛰는 시도 수), stick(이웃 만나면 고정), seed, tail(끝난 뒤 더 돌릴 틱) }
  //   → frames[틱] = [[x, y, 상태]...]  상태 0 낙하 · 1 떠도는 원자 · 2 고정
  function lattice(o) {
    const r = rng(o.seed || 1), W = o.W, H = 40;
    const occ = new Int16Array(W * H).fill(-1);
    const isOcc = (x, y) => x >= 0 && x < W && y >= 0 && occ[y * W + x] >= 0;
    const top = (x) => { let y = 0; while (isOcc(x, y)) y++; return y; };
    const atoms = [], frames = [];
    const total = o.count * o.every + (o.tail || 30);
    const near = (a) => isOcc(a.x - 1, a.y) || isOcc(a.x + 1, a.y);
    for (let tick = 0; tick < total; tick++) {
      if (tick % o.every === 0 && atoms.length < o.count) atoms.push({ x: Math.floor(r() * W), y: (o.dropFrom || 9), s: 0, land: -1 });
      atoms.forEach((a, i) => {
        if (a.s === 0) {
          a.y -= o.fall || 0.75;
          const t0 = top(a.x);
          if (a.y <= t0) { a.y = t0; a.s = 1; a.land = tick; occ[a.y * W + a.x] = i; if (o.stick && near(a)) a.s = 2; }
          return;
        }
        if (a.s !== 1) return;
        for (let h = 0; h < o.hops; h++) {
          if (r() > 0.5) continue;
          const nx = a.x + (r() < 0.5 ? -1 : 1);
          if (nx < 0 || nx >= W || isOcc(nx, a.y)) continue;
          occ[a.y * W + a.x] = -1;
          let ny = a.y;
          while (ny > 0 && !isOcc(nx, ny - 1)) ny--;     // 아래가 비면 한 칸 아래로 내려감(섬 가장자리에서 떨어짐)
          a.x = nx; a.y = ny; occ[ny * W + nx] = i;
          if (o.stick && near(a)) { a.s = 2; break; }
        }
        if (o.stick && near(a)) a.s = 2;
        // 이웃 원자도 같이 고정 (둘이 만나면 둘 다 핵)
        if (a.s === 2) [a.x - 1, a.x + 1].forEach((x) => { if (isOcc(x, a.y)) atoms[occ[a.y * W + x]].s = 2; });
      });
      frames.push(atoms.map((a) => [a.x, a.y, a.s, a.land]));
    }
    return frames;
  }
  // 프레임 사이를 부드럽게: 같은 원자의 앞뒤 프레임 위치를 섞음
  function frameAt(frames, f) {
    f = clamp(f, 0, frames.length - 1);
    const a = frames[Math.floor(f)], b = frames[Math.min(frames.length - 1, Math.floor(f) + 1)], u = f - Math.floor(f);
    return a.map((p, i) => {
      const q = b[i] || p;
      return [lerp(p[0], q[0], u), lerp(p[1], q[1], u), p[2], p[3], p[0] !== q[0]];
    });
  }

  // ---------- 화면 상태 ----------
  const still = () => (window.SxEngine ? SxEngine.isStill() : !!(window.MotionPref && MotionPref.reason()));
  // 보이는 동안만 도는 시계 (실험대용)
  function clock(target, fn) {
    let on = true, t = 0, ticking = false;
    const tick = (time, dt) => { t += Math.min(dt, 100) / 1000; fn(t); };
    const sync = () => {
      const want = on && !document.hidden;
      if (want && !ticking) { gsap.ticker.add(tick); ticking = true; }
      else if (!want && ticking) { gsap.ticker.remove(tick); ticking = false; }
    };
    if ("IntersectionObserver" in window) new IntersectionObserver((en) => { on = en[en.length - 1].isIntersecting; sync(); }).observe(target);
    document.addEventListener("visibilitychange", sync);
    sync();
    return { reset() { t = 0; } };
  }

  // ---------- ① 스크롤 단계 체험 ----------
  //   o: { make(box) → { draw(b, t) }, total(b) → 초, stillT(b) → 정지 그림 시각 }
  function story(o) {
    const root = document.querySelector("[data-sx]");
    if (!root || !window.SxEngine) return;
    const steps = SxEngine.$$("[data-beat]", root);
    const keyOf = (b) => { const k = steps[b] && steps[b].querySelector(".sx-key-t"); return k ? k.innerHTML : ""; };
    if (still()) {
      SxEngine.still(root, (st, b, fig) => {
        const box = document.createElement("div");
        box.className = "sx-svg-box";
        fig.appendChild(box);
        o.make(box).draw(b, o.stillT ? o.stillT(b) : o.total(b) * 0.6);
      });
      return;
    }
    const scene = o.make(root.querySelector("[data-sx-svg]"));
    const name = root.querySelector("[data-sx-name]"), desc = root.querySelector("[data-sx-desc]");
    SxEngine.story(root, {
      total: o.total,
      draw: scene.draw,
      onActivate(b) {
        if (name) name.innerHTML = `<span class="sim-stage-num">${b + 1} / ${steps.length}</span>${steps[b].querySelector("h3").textContent}`;
        if (desc) desc.innerHTML = keyOf(b);
      }
    });
  }

  // ---------- ② 맨 아래 작은 실험 ----------
  //   HTML: [data-bench] 안에 input[type=range][data-k][data-words="낮음,보통,높음"] · [data-kv=k] 값 글자
  //         [data-bn-svg] 그림 칸 · [data-meter=이름] 미터(안에 i 막대, b 글자) · [data-verdict] 문구 · [data-m=미션] 체크 · [data-reset]
  //   o: { make(box) → { set(vals), draw(t) }, result(vals) → { meters:{이름:[0~1, "글자"]}, text }, missions:{ 이름: (vals) => bool } }
  function bench(o) {
    const root = document.querySelector("[data-bench]");
    if (!root) return;
    const scene = o.make(root.querySelector("[data-bn-svg]"));
    const inputs = [...root.querySelectorAll("input[data-k]")];
    const start = inputs.map((i) => i.value);
    const done = new Set();
    const read = () => { const v = {}; inputs.forEach((i) => { v[i.dataset.k] = +i.value; }); return v; };
    let clk = null;
    function apply() {
      const v = read();
      inputs.forEach((i) => {
        const w = (i.dataset.words || "").split(",")[+i.value] || i.value;
        const lab = root.querySelector(`[data-kv="${i.dataset.k}"]`);
        if (lab) lab.textContent = w;
        i.setAttribute("aria-valuetext", w);
      });
      const res = o.result(v);
      Object.keys(res.meters || {}).forEach((k) => {
        const m = root.querySelector(`[data-meter="${k}"]`);
        if (!m) return;
        m.querySelector("i").style.transform = `scaleX(${clamp(res.meters[k][0], 0.04, 1)})`;
        m.querySelector("b").textContent = res.meters[k][1];
      });
      const vt = root.querySelector("[data-verdict]");
      if (vt) vt.innerHTML = res.text;
      Object.keys(o.missions || {}).forEach((k) => { if (o.missions[k](v)) done.add(k); });
      root.querySelectorAll("[data-m]").forEach((li) => li.classList.toggle("is-done", done.has(li.dataset.m)));
      const dn = root.querySelector("[data-done]");
      if (dn) dn.textContent = done.size;
      scene.set(v);
      if (clk) clk.reset(); else scene.draw(o.stillT || 4);
    }
    inputs.forEach((i) => i.addEventListener("input", apply));
    const rs = root.querySelector("[data-reset]");
    if (rs) rs.addEventListener("click", () => { inputs.forEach((i, n) => { i.value = start[n]; }); apply(); });
    if (!still() && window.gsap) clk = clock(root.querySelector("[data-bn-svg]"), (t) => scene.draw(t));
    apply();
  }

  window.BasicsSx = { el, rng, bounce, clamp, ease, lerp, swarm, at, walk, along, lattice, frameAt, story, bench, still };
})();
