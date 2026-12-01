// =============================================================
// 기초: 플라즈마 — 스크롤 단계 장면 4개 + RF 전력·압력 손잡이 실험 (2026-12-01)
//   그림: 두 전극 사이 단면. 위 전극 = RF 전원 연결, 아래 전극 = 접지 + 웨이퍼. 전극 가까이 어두운 띠 = 시스
//   단계 0 전자 가속   : 전기장 화살표가 RF로 위아래 뒤집히고, 전자(작은 하늘색 점)가 흔들리며 점점 빨라짐
//   단계 1 충돌        : 빨라진 전자가 기체 분자에 부딪힘 → 이온화(이온 + 전자 하나 더) / 해리(라디칼 두 개)
//   단계 2 빛(글로우)  : 들뜬 원자가 빛을 내며 가운데가 밝아짐. 시스는 어두운 채로
//   단계 3 시스        : 이온이 시스 경계에 닿으면 전극(웨이퍼) 쪽으로 곧게 가속돼 부딪힘, 전자는 경계에서 튕겨 나감
//   크기·개수·속도는 개념도. 빛 번짐 색은 --coral(배경 분위기), 입자 색은 --bx-*
// 의존: js/sim/basics-sx.js
// =============================================================
(function () {
  "use strict";
  const B = window.BasicsSx;
  if (!B) return;
  const { el, rng, swarm, at, ease, lerp, clamp, bounce } = B;

  const TOP = 58, BOT = 310;                 // 위 전극 아래면 · 웨이퍼 윗면
  const X0 = 74, X1 = 566;
  const F = 0.9;                             // 전기장 뒤집히는 빠르기 (그림용)

  function stage(box, label) {
    const s = el("svg", { viewBox: "0 0 640 380", class: "bx-svg", role: "img", "aria-label": label }, box);
    const defs = el("defs", {}, s);
    const lg = el("radialGradient", { id: "bx-glow-" + Math.random().toString(36).slice(2, 7), cx: "50%", cy: "50%", r: "62%" }, defs);
    el("stop", { offset: "0%", class: "bx-glow-0" }, lg);
    el("stop", { offset: "100%", class: "bx-glow-1" }, lg);
    const g = { s };
    g.glow = el("rect", { x: X0, y: TOP, width: X1 - X0, height: BOT - TOP, fill: `url(#${lg.id})`, class: "bx-glow" }, s);
    g.sheT = el("rect", { x: X0, y: TOP, width: X1 - X0, height: 26, class: "bx-sheath" }, s);
    g.sheB = el("rect", { x: X0, y: BOT - 26, width: X1 - X0, height: 26, class: "bx-sheath" }, s);
    el("path", { d: `M${X0} ${TOP + 26} H${X1} M${X0} ${BOT - 26} H${X1}`, class: "bx-sheath-edge" }, s);
    // 전극 · 웨이퍼 · RF 전원
    el("rect", { x: X0 - 4, y: TOP - 18, width: X1 - X0 + 8, height: 18, rx: 3, class: "bx-elec" }, s);
    el("rect", { x: X0 - 4, y: BOT + 6, width: X1 - X0 + 8, height: 18, rx: 3, class: "bx-elec" }, s);
    el("rect", { x: 160, y: BOT, width: 320, height: 6, rx: 1, class: "bx-wafer" }, s);
    el("path", { d: `M${X0 - 4} ${TOP - 9} H40 V24`, class: "bx-pipe" }, s);
    el("circle", { cx: 40, cy: 18, r: 12, class: "bx-pump" }, s);
    el("path", { d: "M32 18 q4 -8 8 0 t8 0", class: "bx-rf-wave" }, s);
    el("text", { x: 60, y: 22, class: "bx-t-s" }, s).textContent = "RF 전원";
    el("text", { x: X1 + 10, y: TOP - 4, class: "bx-t-s" }, s).textContent = "위 전극";
    el("text", { x: X1 + 10, y: BOT + 20, class: "bx-t-s" }, s).textContent = "아래 전극";
    el("text", { x: 152, y: BOT + 5, "text-anchor": "end", class: "bx-t-s" }, s).textContent = "웨이퍼";   // 웨이퍼 왼쪽 끝 옆 (아래 설명 줄과 안 겹치게)
    g.sheL1 = el("text", { x: X1 + 10, y: TOP + 18, class: "bx-t-s is-sheath" }, s); g.sheL1.textContent = "시스";
    g.sheL2 = el("text", { x: X1 + 10, y: BOT - 8, class: "bx-t-s is-sheath" }, s); g.sheL2.textContent = "시스";
    // 전기장 화살표 5개
    g.arrows = [130, 225, 320, 415, 510].map((x) => el("path", { class: "bx-field", "data-x": x }, s));
    g.fx = el("g", {}, s);      // 반짝임·빛 고리
    g.layer = el("g", {}, s);
    g.tag = el("text", { x: X0, y: 372, class: "bx-tag" }, s);
    return g;
  }
  function arrows(g, t, amp) {
    const e = Math.sin(t * Math.PI * 2 * F);
    g.arrows.forEach((a) => {
      const x = +a.dataset.x, len = 26 + 40 * Math.abs(e) * amp, dir = e >= 0 ? 1 : -1, cy = (TOP + BOT) / 2;
      const y1 = cy - (len / 2) * dir, y2 = cy + (len / 2) * dir;
      a.setAttribute("d", `M${x} ${y1} L${x} ${y2} M${x - 6} ${y2 - 8 * dir} L${x} ${y2} L${x + 6} ${y2 - 8 * dir}`);
      a.style.opacity = amp ? 0.35 + 0.5 * Math.abs(e) : 0;
    });
    return e;
  }
  const dot = (layer, r, cls) => el("circle", { r, class: cls }, layer);
  const put = (c, x, y, op) => { c.setAttribute("cx", x.toFixed(1)); c.setAttribute("cy", y.toFixed(1)); c.style.opacity = op; };
  const ring = (g, x, y, r, op, cls) => { const c = el("circle", { cx: x, cy: y, r, class: cls || "bx-hit" }, g.fx); c.style.opacity = op; };
  // 이온: 원 + "+" 표시
  function ion(layer) {
    const gg = el("g", { class: "bx-ion" }, layer);
    el("circle", { r: 6.5 }, gg);
    el("path", { d: "M-3 0 H3 M0 -3 V3" }, gg);
    return gg;
  }
  const putG = (gg, x, y, op) => { gg.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`); gg.style.opacity = op; };

  const BULK = { x0: X0 + 10, x1: X1 - 10, y0: TOP + 34, y1: BOT - 34 };

  // ---------- 스크롤 단계 장면 ----------
  function make(box) {
    const g = stage(box, "두 전극 사이 플라즈마 단면. 위 전극에 RF 전원이 연결되고 아래 전극 위에 웨이퍼가 있다. 전극 가까이 어두운 띠가 시스이다.");
    const gas = swarm(22, BULK, 3, 14), ele = swarm(14, BULK, 5, 80);
    const G = gas.map(() => dot(g.layer, 7, "bx-gas")), E = ele.map(() => dot(g.layer, 3, "bx-electron"));
    const Etr = ele.map(() => el("line", { class: "bx-e-trail" }, g.layer));
    // 단계 1: 충돌 사건 (0.7초마다) — 짝수 = 이온화, 홀수 = 해리
    const ev = Array.from({ length: 10 }, (_, k) => ({ t: 0.5 + k * 0.7, m: (k * 5 + 2) % gas.length, ionize: k % 2 === 0 }));
    const prodI = ev.map(() => ion(g.layer)), prodE = ev.map(() => dot(g.layer, 3, "bx-electron"));
    const prodR = ev.map(() => [dot(g.layer, 4.6, "bx-radical"), dot(g.layer, 4.6, "bx-radical")]);
    const hitE = ev.map(() => dot(g.layer, 3, "bx-electron"));
    const evT = ev.map(() => el("text", { class: "bx-t-s bx-ev" }, g.s));
    // 단계 3: 이온 12개 — 각자 주기로 시스까지 내려와 가속
    const ions = Array.from({ length: 12 }, () => ion(g.layer));
    const iTr = ions.map(() => el("line", { class: "bx-i-trail" }, g.layer));
    const r3 = rng(9);
    const iPlan = ions.map((_, k) => ({ x: X0 + 40 + r3() * (X1 - X0 - 80), y0: BULK.y0 + r3() * (BULK.y1 - BULK.y0), off: r3() * 2.4, up: k % 4 === 3 }));

    const total = (b) => [6, 8, 7, 7.2][b] || 7;

    function draw(b, t) {
      g.fx.textContent = "";
      const amp = b === 0 ? ease(t / 3.5) : 1;
      const e = arrows(g, t, b <= 1 ? Math.max(0.35, amp) : 0);     // 3·4단계는 화살표 숨김 (빛·이온에 집중)
      // 빛 · 시스 진하기
      const glow = b === 0 ? 0 : b === 1 ? lerp(0.12, 0.4, ease(t / total(1))) : b === 2 ? lerp(0.35, 0.95, ease(t / 3)) * (0.92 + 0.08 * Math.sin(t * 7)) : 0.7;
      g.glow.style.opacity = glow;
      const sh = b >= 2 ? 1 : 0.35;
      g.sheT.style.opacity = g.sheB.style.opacity = sh;
      g.sheL1.style.opacity = g.sheL2.style.opacity = b >= 2 ? 1 : 0.4;

      // 기체 분자 (단계 1에서 사건이 난 분자는 쪼개져 사라짐)
      gas.forEach((m, i) => {
        const [x, y] = at(m, BULK, t);
        const used = b === 1 && ev.some((v) => v.m === i && t > v.t + 0.35);
        put(G[i], x, y, b === 3 ? 0.45 : used ? 0 : 1);
        G[i].classList.toggle("is-excited", b === 2 && ((i * 7 + Math.floor(t * 3)) % 9 === 0));
      });
      // 전자: 전기장 따라 위아래로 흔들림 (흔들림 = 가속). 단계 3에서는 시스 경계에서 튕겨 나감
      ele.forEach((m, i) => {
        const [x, y0] = at(m, BULK, t);
        const sw = (b === 0 ? 14 + 46 * amp : 52) * Math.sin(t * Math.PI * 2 * F + m.k * 0.6);
        const y = bounce(y0 + sw, BULK.y0 - 6, BULK.y1 + 6);
        const yb = bounce(y0 + (b === 0 ? 14 + 46 * amp : 52) * Math.sin((t - 0.07) * Math.PI * 2 * F + m.k * 0.6), BULK.y0 - 6, BULK.y1 + 6);
        put(E[i], x, y, 1);
        const [xb] = at(m, BULK, t - 0.07);
        Etr[i].setAttribute("x1", xb); Etr[i].setAttribute("y1", yb); Etr[i].setAttribute("x2", x); Etr[i].setAttribute("y2", y);
        Etr[i].style.opacity = b === 0 ? 0.2 + 0.7 * amp : 0.5;
      });

      // 단계 1: 충돌 → 이온화 / 해리
      ev.forEach((v, k) => {
        const on = b === 1;
        const [mx, my] = at(gas[v.m], BULK, Math.min(t, v.t + 0.35));
        const a = t - v.t;
        // 날아오는 전자
        if (on && a > -0.01 && a < 0.35) put(hitE[k], lerp(mx - 70, mx, a / 0.35), lerp(my - 30, my, a / 0.35), 1); else hitE[k].style.opacity = 0;
        const after = on && a >= 0.35;
        if (on && a >= 0.35 && a < 0.8) ring(g, mx, my, 6 + (a - 0.35) * 40, 1 - (a - 0.35) / 0.45);
        const u = clamp((a - 0.35) / 1.2, 0, 1);
        if (v.ionize) {
          putG(prodI[k], mx + 6 * u, my + 4 * u, after ? 1 : 0);
          put(prodE[k], mx + 60 * ease(u), my - 40 * ease(u), after ? 1 : 0);
          prodR[k].forEach((c) => { c.style.opacity = 0; });
        } else {
          prodI[k].style.opacity = 0; prodE[k].style.opacity = 0;
          put(prodR[k][0], mx - 22 * ease(u), my - 8 * ease(u), after ? 1 : 0);
          put(prodR[k][1], mx + 22 * ease(u), my + 10 * ease(u), after ? 1 : 0);
        }
        evT[k].setAttribute("x", mx + 10); evT[k].setAttribute("y", my - 14);
        evT[k].textContent = v.ionize ? "이온화" : "해리";
        evT[k].style.opacity = on && a > 0.35 && a < 1.3 ? 1 : 0;
      });

      // 단계 2: 빛 고리 (들뜬 원자가 빛을 냄)
      if (b === 2) {
        for (let k = 0; k < 14; k++) {
          const born = (k * 0.37) % 2.6, a = ((t - born) % 2.6 + 2.6) % 2.6;
          if (a > 1) continue;
          const m = gas[(k * 5) % gas.length], [x, y] = at(m, BULK, t - a);
          ring(g, x, y, 5 + a * 22, 1 - a, "bx-photon");
        }
      }

      // 단계 3: 이온이 시스에서 가속
      ions.forEach((gg, k) => {
        const P = iPlan[k], on = b === 3;
        if (!on) { gg.style.opacity = 0; iTr[k].style.opacity = 0; return; }
        const c = ((t + P.off) % 2.4);
        const edge = P.up ? TOP + 26 : BOT - 26, wall = P.up ? TOP : BOT;
        let y, trail = 0, op = 1;
        if (c < 1.5) y = lerp(P.y0, edge, ease(c / 1.5));                            // 플라즈마 안: 천천히
        else if (c < 1.8) { const u = (c - 1.5) / 0.3; y = lerp(edge, wall, u * u); trail = 10 + 40 * u; }   // 시스: 빠르게
        else { y = wall; op = 1 - (c - 1.8) / 0.6; if (c < 2.2) ring(g, P.x, wall, 4 + (c - 1.8) * 30, 1 - (c - 1.8) / 0.4); }
        putG(gg, P.x, y, op);
        iTr[k].setAttribute("x1", P.x); iTr[k].setAttribute("x2", P.x);
        iTr[k].setAttribute("y1", y - (P.up ? -trail : trail)); iTr[k].setAttribute("y2", y);
        iTr[k].style.opacity = trail ? 0.9 : 0;
      });

      g.tag.textContent = [
        `전기장이 ${e >= 0 ? "아래" : "위"}로 → 전자가 흔들리며 빨라짐`,
        "빠른 전자가 분자에 부딪힘 → 이온화(이온 + 전자) · 해리(라디칼)",
        "들뜬 원자가 빛을 냄 → 가운데가 빛나고, 시스는 어둡게",
        "이온이 시스 경계에 닿으면 → 전극·웨이퍼 쪽으로 빠르게 가속"
      ][b];
    }
    return { draw };
  }

  B.story({ make, total: (b) => [6, 8, 7, 7.2][b], stillT: (b) => [4.4, 6.4, 4, 1.72][b] });

  // ---------- 맨 아래 실험: RF 전력 · 압력 ----------
  //   pw 0~4 (낮음~높음), pr 0~4 (낮음~높음) — 경향만 (값은 개념도)
  //   밝기·이온 수 ∝ 전력 (압력이 아주 낮으면 부딪힐 분자가 적어 어두움)
  //   이온 충돌 세기 ∝ 전력, 압력이 높을수록 시스 안에서 부딪혀 약해짐  [검증 필요]
  function model(v) {
    const p = v.pw / 4, q = v.pr / 4;
    const dens = (0.18 + 0.82 * p) * (v.pr === 0 ? 0.5 : v.pr === 4 ? 0.85 : 1);
    const energy = clamp((0.35 + 0.65 * p) * (1.12 - 0.62 * q), 0.08, 1);
    return { dens, energy, coll: v.pr };
  }
  function makeBench(box) {
    const g = stage(box, "RF 전력과 압력 실험 단면. 손잡이에 따라 플라즈마 밝기와 웨이퍼로 가속되는 이온의 세기가 바뀐다.");
    g.arrows.forEach((a) => { a.style.display = "none"; });
    const ele = swarm(26, BULK, 15, 80), gas = swarm(30, BULK, 16, 14);
    const G = gas.map(() => dot(g.layer, 6, "bx-gas")), E = ele.map(() => dot(g.layer, 3, "bx-electron"));
    const ions = Array.from({ length: 16 }, () => ion(g.layer));
    const iTr = ions.map(() => el("polyline", { class: "bx-i-trail" }, g.layer));
    const r = rng(77);
    const plan = ions.map(() => ({ x: X0 + 40 + r() * (X1 - X0 - 80), y0: BULK.y0 + r() * (BULK.y1 - BULK.y0), off: r() * 2.4, kx: [r() - 0.5, r() - 0.5, r() - 0.5] }));
    let M = model({ pw: 2, pr: 2 });
    return {
      set(v) { M = model(v); },
      draw(t) {
        g.fx.textContent = "";
        g.glow.style.opacity = 0.1 + 0.9 * M.dens;
        g.sheT.style.opacity = g.sheB.style.opacity = 1;
        const nG = Math.round(8 + M.coll * 5.5), nE = Math.round(4 + 22 * M.dens), nI = Math.round(3 + 13 * M.dens);
        gas.forEach((m, i) => { const [x, y] = at(m, BULK, t); put(G[i], x, y, i < nG ? 0.55 : 0); });
        ele.forEach((m, i) => { const [x, y] = at(m, BULK, t); put(E[i], x, bounce(y + 40 * Math.sin(t * 6 + m.k * 5), BULK.y0, BULK.y1), i < nE ? 1 : 0); });
        // 이온: 시스를 건너는 시간이 짧을수록(에너지 클수록) 꼬리가 길고 부딪힘 고리가 큼. 압력이 높으면 시스 안에서 지그재그(충돌)
        const cross = lerp(0.75, 0.18, M.energy);
        ions.forEach((gg, k) => {
          const P = plan[k];
          if (k >= nI) { gg.style.opacity = 0; iTr[k].style.opacity = 0; return; }
          const cyc = 1.5 + cross + 0.6, c = (t + P.off) % cyc, edge = BOT - 26;
          let x = P.x, y, op = 1, pts = "";
          if (c < 1.5) y = lerp(P.y0, edge, ease(c / 1.5));
          else if (c < 1.5 + cross) {
            const u = (c - 1.5) / cross;
            y = lerp(edge, BOT, u * u);
            const zig = M.coll * 3.2;
            x = P.x + zig * P.kx[Math.min(2, Math.floor(u * 3))] * 4 * Math.sin(u * Math.PI * 3);
            const tail = 8 + 46 * M.energy;
            pts = `${P.x},${Math.max(edge, y - tail)} ${x},${y}`;
          } else {
            y = BOT; const a = c - 1.5 - cross; op = 1 - a / 0.6;
            if (a < 0.35) ring(g, x, BOT, 3 + a * 60 * M.energy, 1 - a / 0.35);
          }
          putG(gg, x, y, op);
          iTr[k].setAttribute("points", pts);
          iTr[k].style.opacity = pts ? 0.95 : 0;
        });
        g.tag.textContent = "빛 = 플라즈마 밝기 · 아래 시스에서 꼬리가 길수록 이온이 세게 부딪힘";
      }
    };
  }
  const W = (x) => (x > 0.8 ? "아주 강함" : x > 0.6 ? "강함" : x > 0.4 ? "보통" : x > 0.22 ? "약함" : "아주 약함");
  const L = (x) => (x > 0.8 ? "아주 밝음" : x > 0.6 ? "밝음" : x > 0.4 ? "보통" : x > 0.22 ? "어두움" : "아주 어두움");
  B.bench({
    make: makeBench,
    stillT: 1.5 + 0.3,
    result(v) {
      const M = model(v);
      let text;
      if (v.pr === 0) text = "<b>압력이 너무 낮으면</b> 전자가 부딪힐 분자가 적어 플라즈마가 어둡습니다. 대신 이온은 시스에서 덜 부딪혀 세게 도착합니다.";
      else if (v.pw >= 3 && v.pr <= 2) text = "<b>전력을 올리면</b> 전자가 더 많이 부딪혀 이온·라디칼이 늘고 밝아집니다. 웨이퍼로 오는 이온도 세집니다.";
      else if (v.pr >= 3) text = "<b>압력을 올리면</b> 분자가 많아 이온이 시스를 건너는 동안 자주 부딪힙니다. 그래서 웨이퍼에 닿는 충돌이 약해집니다.";
      else if (v.pw <= 1) text = "<b>전력이 낮으면</b> 전자가 덜 빨라져 이온화가 적고 어둡습니다. 이온 충돌도 약합니다.";
      else text = "<b>보통 조건</b>: 전력과 압력 손잡이를 하나씩 끝까지 움직여 밝기와 이온 꼬리를 비교해 보세요.";
      return { meters: { glow: [M.dens, L(M.dens)], ions: [M.dens, W(M.dens).replace("강함", "많음").replace("약함", "적음")], hit: [M.energy, W(M.energy)] }, text };
    },
    missions: { bright: (v) => v.pw === 4, soft: (v) => v.pr === 4, dim: (v) => v.pr === 0 }
  });
})();
