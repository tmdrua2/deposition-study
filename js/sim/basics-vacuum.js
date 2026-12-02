// =============================================================
// 기초: 진공 — 스크롤 단계 장면 4개 + 압력 손잡이 실험 (2026-12-01)
//   그림: 챔버(왼쪽) · 압력 막대(오른쪽 위) · 고진공 펌프 · 드라이 펌프(오른쪽 아래), 배관 2줄(러핑 길 · 고진공 길)
//   단계 0 진공이란        : 분자가 가득(대기압) → 펌프로 빠져나가며 줄어듦, 압력 막대가 내려감
//   단계 1 평균자유행로    : 금색 분자 하나의 길 — 압력 높음(짧게 꺾임) ↔ 압력 낮음(멀리 곧게)
//   단계 2 왜 진공이 필요한가: 원료 입자가 웨이퍼로 — 압력 높음(산란 + 오염 분자가 막에 섞임) ↔ 낮음(곧게, 깨끗)
//   단계 3 펌프로 단계별로 : 드라이 펌프(러핑 길)로 먼저 → 고진공 펌프(고진공 길)로 남은 분자까지
//   크기·개수·속도는 개념도 (실제 비율 아님). 색은 css/tokens.css의 --bx-* (CSS 클래스로 칠함)
// 의존: js/sim/basics-sx.js
// =============================================================
(function () {
  "use strict";
  const B = window.BasicsSx;
  if (!B) return;
  const { el, swarm, at, walk, along, ease, lerp, clamp } = B;

  const CH = { x0: 46, x1: 434, y0: 46, y1: 314 };            // 챔버 안 (분자가 다니는 곳)
  const N = 70;
  const PORT_R = [440, 300], PORT_H = [440, 180];             // 러핑 길 입구 · 고진공 길 입구

  // 공통 무대: 챔버 · 펌프 · 배관 · 압력 막대
  function stage(box, label, opt) {
    const s = el("svg", { viewBox: "0 0 640 380", class: "bx-svg", role: "img", "aria-label": label }, box);
    el("rect", { x: 30, y: 30, width: 420, height: 300, rx: 14, class: "bx-wall" }, s);
    const g = { s };
    if (!opt || !opt.noPumps) {
      // 배관: 고진공 길(챔버 → 고진공 펌프 → 드라이 펌프) · 러핑 길(챔버 → 드라이 펌프 바로)
      g.lineH = el("path", { d: "M450 180 H480", class: "bx-pipe" }, s);
      g.lineB = el("path", { d: "M540 210 V290", class: "bx-pipe" }, s);
      g.lineR = el("path", { d: "M450 300 H468 V315 H480", class: "bx-pipe" }, s);
      el("path", { d: "M600 315 H630", class: "bx-pipe" }, s);
      g.flowH = el("path", { d: "M450 180 H480 M540 210 V290", class: "bx-flow" }, s);
      g.flowR = el("path", { d: "M450 300 H468 V315 H480", class: "bx-flow" }, s);
      el("text", { x: 616, y: 340, "text-anchor": "middle", class: "bx-t-s" }, s).textContent = "배기";
      // 펌프 상자 + 도는 날개
      const pump = (x, y, w, h, name) => {
        el("rect", { x, y, width: w, height: h, rx: 10, class: "bx-pump" }, s);
        el("text", { x: x + 46, y: y + h / 2 + 5, class: "bx-t" }, s).textContent = name;
        const rot = el("g", { class: "bx-rotor" }, s);
        el("circle", { cx: 0, cy: 0, r: 13, class: "bx-rotor-ring" }, rot);
        [0, 120, 240].forEach((a) => el("path", { d: "M0 0 L11 -3 L11 3 Z", transform: `rotate(${a})`, class: "bx-blade" }, rot));
        return { rot, cx: x + 24, cy: y + h / 2 };
      };
      g.turbo = pump(480, 150, 120, 60, "고진공 펌프");
      g.dry = pump(480, 290, 120, 50, "드라이 펌프");
      // 압력 막대 (숫자 없이 높고 낮음만)
      el("text", { x: 540, y: 44, "text-anchor": "middle", class: "bx-t" }, s).textContent = "챔버 압력";
      el("rect", { x: 570, y: 54, width: 14, height: 80, rx: 7, class: "bx-gauge" }, s);
      g.gauge = el("rect", { x: 570, y: 54, width: 14, height: 80, rx: 7, class: "bx-gauge-fill" }, s);
      el("text", { x: 562, y: 66, "text-anchor": "end", class: "bx-t-s" }, s).textContent = "높음";
      el("text", { x: 562, y: 132, "text-anchor": "end", class: "bx-t-s" }, s).textContent = "낮음";
    }
    g.layer = el("g", {}, s);
    g.mol = Array.from({ length: N }, (_, i) => el("circle", { r: 4.2, class: "bx-gas" }, g.layer));
    g.tag = el("text", { x: 46, y: 22, class: "bx-tag" }, s);
    return g;
  }
  function setGauge(g, frac) {
    if (!g.gauge) return;
    const h = 80 * clamp(frac, 0.04, 1);
    g.gauge.setAttribute("y", 54 + 80 - h);
    g.gauge.setAttribute("height", h);
  }
  function spin(p, t, on) {
    if (!p) return;
    p.rot.setAttribute("transform", `translate(${p.cx} ${p.cy}) rotate(${on ? (t * 540) % 360 : 0})`);
    p.rot.classList.toggle("is-on", !!on);
  }
  // 성능(2026-12-02): 바뀐 값만 씀 (같은 값을 다시 써도 브라우저가 다시 계산함). 안 보이는(투명) 분자는 위치를 옮기지 않음
  const show = (c, x, y, op) => {
    const m = c._sxA || (c._sxA = {});
    const o = String(op);
    if (m.o !== o) { m.o = o; c.style.opacity = o; }
    if (o === "0") return;
    const cx = x.toFixed(1), cy = y.toFixed(1);
    if (m.x !== cx) { m.x = cx; c.setAttribute("cx", cx); }
    if (m.y !== cy) { m.y = cy; c.setAttribute("cy", cy); }
  };

  // ---------- 스크롤 단계 장면 ----------
  function make(box) {
    const g = stage(box, "진공 챔버 단면. 왼쪽 챔버 안을 기체 분자가 날아다니고, 오른쪽에 고진공 펌프와 드라이 펌프, 챔버 압력 막대가 있다.");
    const sw = swarm(N, CH, 7, 70);
    sw.forEach((m, i) => { if (m.k < 0.22) g.mol[i].classList.add("is-imp"); });     // 일부는 산소·수분 같은 오염 분자
    // 단계 1: 금색 분자 하나 (압력 높음 / 낮음)
    const wHi = walk(11, 34, CH, 60), wLo = walk(12, 230, CH, 10);
    const trail = el("polyline", { class: "bx-trail" }, g.s);
    const hits = el("g", {}, g.s);
    const tracer = el("circle", { r: 6.5, class: "bx-tracer" }, g.s);
    // 단계 2: 원료(위) · 웨이퍼(아래) · 원료 입자 · 막
    const src = el("rect", { x: 140, y: 48, width: 200, height: 12, rx: 3, class: "bx-src" }, g.s);
    const srcT = el("text", { x: 350, y: 59, class: "bx-t-s" }, g.s); srcT.textContent = "원료";
    const waf = el("rect", { x: 140, y: 300, width: 200, height: 10, rx: 2, class: "bx-wafer" }, g.s);
    const wafT = el("text", { x: 350, y: 310, class: "bx-t-s" }, g.s); wafT.textContent = "웨이퍼";
    const film = el("rect", { x: 140, y: 298, width: 200, height: 2, class: "bx-film" }, g.s);
    const deps = Array.from({ length: 24 }, () => el("circle", { r: 4.6, class: "bx-dep" }, g.s));
    const imps = Array.from({ length: 4 }, () => el("circle", { r: 3.4, class: "bx-gas is-imp" }, g.s));
    const r2 = B.rng(21);
    const depPlan = deps.map((_, j) => ({ x0: 150 + r2() * 180, k: [r2() - 0.5, r2() - 0.5, r2() - 0.5], lost: r2() < 0.3 }));
    const part2 = [src, srcT, waf, wafT, film].concat(deps, imps);

    const total = (b) => [7.5, 8, 8, 9.5][b] || 8;

    function draw(b, t) {
      // 모두 숨김에서 시작 → 단계에 쓰는 것만 보임
      trail.style.display = hits.style.display = tracer.style.display = b === 1 ? "" : "none";
      part2.forEach((e) => { e.style.display = b === 2 ? "" : "none"; });
      if (g.flowH) { g.flowH.classList.remove("is-on"); g.flowR.classList.remove("is-on"); }
      let keep = 1, tag = "";

      if (b === 0 || b === 3) {
        // 분자가 하나씩 배기구로 빠져나감 (rank가 높은 분자부터)
        sw.forEach((m, i) => {
          let tl = Infinity, port = PORT_R;
          if (b === 0) { if (m.rank > 0.28) tl = 1.4 + (m.rank - 0.28) / 0.72 * 4.6; }
          else if (m.rank > 0.36) tl = 0.8 + (m.rank - 0.36) / 0.64 * 3.6;
          else if (m.rank > 0.06) { tl = 4.8 + (m.rank - 0.06) / 0.3 * 3.8; port = PORT_H; }
          const [x, y] = at(m, CH, Math.min(t, tl));
          if (t < tl) { show(g.mol[i], x, y, 1); return; }
          const p = ease((t - tl) / 0.7);
          show(g.mol[i], lerp(x, port[0], p), lerp(y, port[1], p), 1 - p);
        });
        const left = sw.filter((m, i) => +g.mol[i].style.opacity > 0.5).length / N;
        setGauge(g, left);
        if (b === 0) {
          spin(g.dry, t, t > 1.2); spin(g.turbo, t, false);
          if (t > 1.2) g.flowR.classList.add("is-on");
          tag = t < 1.4 ? "대기압: 분자가 가득" : t < 5.6 ? "펌프가 분자를 빼내는 중" : "진공: 분자가 적음 = 압력이 낮음";
        } else {
          spin(g.dry, t, t > 0.6);
          spin(g.turbo, t, t > 4.6);
          if (t > 0.6 && t < 4.8) g.flowR.classList.add("is-on");
          if (t >= 4.8) g.flowH.classList.add("is-on");
          tag = t < 0.8 ? "대기압" : t < 4.8 ? "1단계 드라이 펌프: 대기압부터 크게 줄임" : "2단계 고진공 펌프: 남은 분자까지";
        }
      } else {
        // 단계 1·2: 앞 절반 = 압력 높음, 뒤 절반 = 압력 낮음
        const half = total(b) / 2, hi = t < half, tt = hi ? t : t - half;
        keep = hi ? (b === 1 ? 0.9 : 0.75) : 0.12;
        sw.forEach((m, i) => {
          const [x, y] = at(m, CH, t);
          let op = m.rank < keep ? 1 : 0;
          if (!hi && m.rank < 0.9 && m.rank >= keep) op = 1 - ease(tt / 0.5);          // 압력이 내려가며 사라짐
          show(g.mol[i], x, y, op);
        });
        setGauge(g, hi ? 0.9 : 0.14);
        spin(g.dry, t, true); spin(g.turbo, t, !hi);
        if (b === 1) {
          const w = hi ? wHi : wLo, s = tt * 150;
          const p = along(w, s);
          tracer.setAttribute("cx", p.x); tracer.setAttribute("cy", p.y);
          trail.setAttribute("points", w.pts.slice(0, p.k).map((q) => q.join(",")).concat([p.x + "," + p.y]).join(" "));
          hits.textContent = "";
          for (let k = 1; k < p.k; k++) if (w.hit[k]) el("circle", { cx: w.pts[k][0], cy: w.pts[k][1], r: 5, class: "bx-hit" }, hits);
          tag = hi ? "압력 높음 → 금방 부딪혀 꺾임 (짧은 평균자유행로)" : "압력 낮음 → 멀리 곧게 날아감 (긴 평균자유행로)";
        } else {
          // 원료 입자: 0.16초마다 하나, 1.5초 동안 내려감. 압력 높으면 이리저리 꺾이고 일부는 옆으로 빠짐
          deps.forEach((c, j) => {
            const born = j * 0.16, age = tt - born, P = depPlan[j];
            if (age < 0 || age > 1.5) { show(c, 0, 0, 0); return; }   // show()로 숨겨야 바뀐 값 기억(캐시)이 맞음
            const u = age / 1.5;
            let x = P.x0;
            if (hi) {
              const kick = (q) => P.k[Math.min(2, Math.floor(q * 3))] * 90 * (P.lost ? 2.2 : 1);
              x = P.x0 + kick(u) * ease((u * 3) % 1) + (u > 1 / 3 ? kick(0.1) : 0) * 0.6;
            }
            const y = lerp(64, 296, u);
            show(c, clamp(x, CH.x0, CH.x1), y, hi && P.lost && u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1);
          });
          film.setAttribute("height", 2 + 7 * ease(tt / half));
          film.setAttribute("y", 298 - 7 * ease(tt / half));
          imps.forEach((c, j) => {     // 압력이 높을 때만: 오염 분자가 막에 섞임
            const on = hi && tt > 0.8 + j * 0.8;
            show(c, 160 + j * 48, 296 - 4 * ease(tt / half), on ? 1 : 0);
          });
          tag = hi ? "압력 높음 → 원료가 흩어지고 오염 분자가 막에 섞임" : "압력 낮음 → 원료가 곧게 도착, 깨끗한 막";
        }
      }
      g.tag.textContent = tag;
    }
    return { draw };
  }

  B.story({ make, total: (b) => [7.5, 8, 8, 9.5][b], stillT: (b) => [7, 7.4, 7.6, 9][b] });

  // ---------- 맨 아래 실험: 압력 손잡이 ----------
  //   p: 0 아주 높음 ~ 4 아주 낮음 → 분자 수 ↓, 금색 분자가 한 번에 날아가는 거리 ↑, 부딪힘 ↓
  const COUNT = [64, 38, 20, 9, 3], PATH = [22, 44, 90, 180, 420];
  function makeBench(box) {
    const g = stage(box, "압력 실험 상자. 손잡이로 압력을 바꾸면 상자 속 분자 수와 금색 분자가 날아가는 길이 바뀐다.", { noPumps: true });
    const trail = el("polyline", { class: "bx-trail" }, g.s);
    const hits = el("g", {}, g.s);
    const tracer = el("circle", { r: 6.5, class: "bx-tracer" }, g.s);
    // 오른쪽: 거리 자 (지금 평균 직선 거리를 막대로)
    el("text", { x: 540, y: 120, "text-anchor": "middle", class: "bx-t" }, g.s).textContent = "한 번에 날아가는 거리";
    el("rect", { x: 470, y: 134, width: 140, height: 10, rx: 5, class: "bx-gauge" }, g.s);
    const ruler = el("rect", { x: 470, y: 134, width: 20, height: 10, rx: 5, class: "bx-gauge-fill is-tracer" }, g.s);
    el("text", { x: 540, y: 220, "text-anchor": "middle", class: "bx-t" }, g.s).textContent = "상자 속 분자 수";
    el("rect", { x: 470, y: 234, width: 140, height: 10, rx: 5, class: "bx-gauge" }, g.s);
    const cnt = el("rect", { x: 470, y: 234, width: 20, height: 10, rx: 5, class: "bx-gauge-fill" }, g.s);
    const sw = swarm(N, CH, 31, 70);
    let p = 2, w = walk(40, PATH[2], CH, 80);
    return {
      set(v) { p = v.p; w = walk(40 + p, PATH[p], CH, Math.ceil(9000 / PATH[p])); ruler.setAttribute("width", 14 + 126 * (p / 4)); cnt.setAttribute("width", 14 + 126 * (COUNT[p] / 64)); },
      draw(t) {
        sw.forEach((m, i) => { const [x, y] = at(m, CH, t); show(g.mol[i], x, y, i < COUNT[p] ? 1 : 0); });
        const s = (t * 150) % w.len, q = along(w, s);
        tracer.setAttribute("cx", q.x); tracer.setAttribute("cy", q.y);
        const from = Math.max(0, q.k - 14);
        trail.setAttribute("points", w.pts.slice(from, q.k).map((a) => a.join(",")).concat([q.x + "," + q.y]).join(" "));
        hits.textContent = "";
        for (let k = from + 1; k < q.k; k++) if (w.hit[k]) el("circle", { cx: w.pts[k][0], cy: w.pts[k][1], r: 5, class: "bx-hit" }, hits);
        g.tag.textContent = ["압력 아주 높음: 조금 가다 바로 부딪힘", "압력 높음", "압력 보통", "압력 낮음", "압력 아주 낮음: 벽까지 곧게 날아감"][p];
      }
    };
  }
  const W5 = ["아주 적음", "적음", "보통", "많음", "아주 많음"];
  B.bench({
    make: makeBench,
    stillT: 6,
    result(v) {
      const p = v.p;
      return {
        meters: {
          count: [COUNT[p] / 64, W5[4 - p]],
          path: [(p + 1) / 5, ["아주 짧음", "짧음", "보통", "김", "아주 김"][p]],
          hit: [(5 - p) / 5, W5[4 - p]],
          dirty: [(5 - p) / 5, ["아주 빠름", "빠름", "보통", "느림", "아주 느림"][p]]
        },
        text: p <= 1
          ? "<b>압력이 높으면</b> 분자가 많아 금방 부딪힙니다. 원료 입자는 흩어지고, 오염 분자가 표면을 빨리 덮습니다."
          : p >= 3
            ? "<b>압력이 낮으면</b> 분자가 적어 멀리 곧게 날아갑니다. 표면을 덮는 오염 분자도 줄어듭니다."
            : "<b>압력 보통</b>: 손잡이를 양쪽 끝까지 움직여 금색 분자의 길을 비교해 보세요."
      };
    },
    missions: { hi: (v) => v.p === 0, lo: (v) => v.p === 4 }
  });
})();
