// =============================================================
// PECVD 장비 구성 페이지 (equipment/pecvd/hardware.html) — ① 스크롤 단계 체험 ② 맨 아래 비교 그림
//   형식은 ALD 장비 구성과 같음 (단계 전환·반복 재생은 js/sim/sx-engine.js)
//
// ① [data-sx] 단계 5개: 가스 → RF → 배기 → 웨이퍼 → 네 길이 만나는 곳(공정 챔버)
//    고정 그림 = 기존 계통도(js/figs/hardware-map.js의 HwMap.build, 넓은 배치)를 그대로 그림
//    지금 길만 또렷(figure.hm[data-focus] — 강조 CSS는 계통도와 같음) + 그 길을 따라 흐름 점이 반복해서 지나감
//    RF 단계는 플라즈마 칸이 맥박처럼 밝아졌다 어두워짐. 마지막 단계는 네 길 모두 + 공정 챔버 테두리 강조
//    휴대폰: 단계마다 그 길 부분만 잘라(viewBox) 크게 보여 줌
// ② [data-dual] 단일 주파수 · 이중 주파수 RF 연결 그림 (움직임은 CSS: 플라즈마 빛·이온 화살표)
//
// 정지 화면(움직임 줄이기·?still=1): ① 단계마다 그 길을 강조한 정지 계통도를 글 위에 ② 비교 그림은 멈춘 그림
// 좌표는 hardware-map.js 넓은 배치(1120×596)의 그림 단위. 색은 css/style.css 변수만 클래스로 씀
// 의존: gsap, ScrollTrigger, motion-pref.js, sx-engine.js, hardware-map.js
// =============================================================
(function () {
  "use strict";

  const SVGNS = "http://www.w3.org/2000/svg";
  const mk = (tag, attrs, parent) => {
    const n = document.createElementNS(SVGNS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };

  // 길마다 흐름 점이 지나가는 선 (넓은 배치 좌표) — 모듈 가운데를 잇는 꺾은선
  const CHAINS = {
    gas: { pts: [[128, 69], [650, 69], [650, 218], [650, 284]], n: 4 },                     // 가스 박스 → 가스 라인 → 샤워헤드 → 플라즈마
    rf: { pts: [[1017, 69], [830, 69], [830, 218], [760, 284]], n: 4 },                     // RF 제너레이터 → 매칭 → 샤워헤드 → 플라즈마
    exh: { pts: [[730, 350], [730, 426], [730, 538], [455, 538], [225, 538]], n: 5 },      // 히터 둘레 → 펌핑 링 → 스로틀 → 펌프 → 스크러버
    wafer: { pts: [[69, 350], [219, 350], [373, 350], [498, 350], [700, 350]], n: 1, both: true }   // FOUP ↔ EFEM ↔ LL ↔ TM ↔ 히터
  };
  const BEATS = [
    { sys: "gas", name: "가스 계통", chip: "켜진 길: 가스", view: "20 20 880 300", wide: "10 0 900 479",
      desc: "가스 박스(MFC·밸브) → 가스 라인 → 샤워헤드 → 웨이퍼 위로. 점선 RPS는 세정 때만 씁니다." },
    { sys: "rf", name: "RF 계통", chip: "켜진 길: RF", view: "560 20 560 300", wide: "400 0 720 383",
      desc: "RF 제너레이터 → 매칭 → 샤워헤드(위 전극) → 플라즈마. 히터는 접지된 아래 전극입니다." },
    { sys: "exh", name: "배기 계통", chip: "켜진 길: 배기", view: "130 380 740 200", wide: "110 170 830 442",
      desc: "히터 둘레 펌핑 링 → 스로틀 밸브(압력 조절) → 포어라인 → 드라이 펌프 → 스크러버." },
    { sys: "wafer", name: "웨이퍼 계통", chip: "켜진 길: 웨이퍼", view: "10 280 880 120", wide: "0 110 960 511",
      desc: "FOUP → EFEM(대기 쪽) | 로드락(경계) | TM → 공정 챔버 히터 위(진공 쪽). 나갈 때는 거꾸로." },
    { sys: "gas rf exh wafer", name: "네 길이 만나는 곳: 공정 챔버", chip: "네 길 모두", view: "0 0 1120 596", meet: true,
      desc: "위에서 가스와 RF가 샤워헤드로, 옆에서 웨이퍼가, 아래 둘레로 배기가 빠집니다." }
  ];
  const FULL = "0 0 1120 596";
  const SPEED = 150;                       // 흐름 점 속도 (그림 단위/초)

  // 꺾은선 길이·위치 계산
  function prep(ch) {
    const seg = [];
    let L = 0;
    for (let i = 1; i < ch.pts.length; i++) {
      const a = ch.pts[i - 1], b = ch.pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      seg.push({ a, b, d, s: L }); L += d;
    }
    ch.seg = seg; ch.len = L;
  }
  function pointAt(ch, u) {
    const x = Math.max(0, Math.min(1, u)) * ch.len;
    for (const g of ch.seg) {
      if (x <= g.s + g.d) { const k = (x - g.s) / g.d; return [g.a[0] + (g.b[0] - g.a[0]) * k, g.a[1] + (g.b[1] - g.a[1]) * k]; }
    }
    return ch.pts[ch.pts.length - 1];
  }
  Object.values(CHAINS).forEach(prep);

  // 계통도 하나 그리기 (+ 흐름 점·플라즈마 빛 층) → { svg, dots, glow }
  function mountMap(fig, holder, idPrefix) {
    let html = HwMap.build(fig, "wide");
    if (idPrefix) html = html.replace(/id="hm-/g, `id="${idPrefix}hm-`).replace(/url\(#hm-/g, `url(#${idPrefix}hm-`);
    holder.innerHTML = html;
    const svg = holder.querySelector("svg");
    // 플라즈마 칸 위에 맥박 빛 (누르기는 아래 칸이 받도록 pointer-events 없음)
    const pr = svg.querySelector('[data-node="plasma"] rect');
    const glow = mk("rect", { class: "hx-glow", x: pr.getAttribute("x"), y: pr.getAttribute("y"), width: pr.getAttribute("width"), height: pr.getAttribute("height"), rx: 12, opacity: 0 }, svg);
    const layer = mk("g", { class: "hx-dots", "aria-hidden": "true" }, svg);
    const dots = {};
    Object.keys(CHAINS).forEach((k) => {
      dots[k] = [];
      for (let i = 0; i < CHAINS[k].n; i++) dots[k].push(mk("circle", { class: "hx-dot is-" + k + (k === "wafer" ? " is-wafer-disc" : ""), r: k === "wafer" ? 11 : 6.5, cx: -50, cy: -50, opacity: 0 }, layer));
    });
    return { svg, dots, glow };
  }

  // 흐름 점 그리기: 지금 켜진 길만, 시간 t(초)
  function drawDots(m, on, t) {
    Object.keys(CHAINS).forEach((k) => {
      const ch = CHAINS[k], show = on.includes(k);
      m.dots[k].forEach((d, i) => {
        if (!show) { d.setAttribute("opacity", "0"); return; }
        let u;
        if (ch.both) {                                          // 웨이퍼: 들어갔다 나옴 (양끝에서 잠깐 멈춤)
          const per = ch.len / 120 * 2 + 1.6, x = (t % per) / per;
          u = x < 0.08 ? 0 : x < 0.5 ? (x - 0.08) / 0.42 : x < 0.58 ? 1 : 1 - (x - 0.58) / 0.42;
        } else {
          const per = Math.max(1.6, ch.len / SPEED);
          u = ((t / per) + i / ch.n) % 1;
        }
        const p = pointAt(ch, u);
        d.setAttribute("cx", p[0].toFixed(1)); d.setAttribute("cy", p[1].toFixed(1));
        const fade = ch.both ? 1 : Math.min(1, u / 0.08, (1 - u) / 0.08);   // 처음·끝에서 서서히
        d.setAttribute("opacity", fade.toFixed(2));
      });
    });
  }

  // =============================================================
  // ① 스크롤 단계 체험
  // =============================================================
  function setupStory(root) {
    const E = window.SxEngine;
    if (!E || !window.HwMap) return;
    const steps = E.$$("[data-beat]", root);
    if (!steps.length) return;
    const fig = E.$(".sx-stage", root);

    if (E.isStill() || !window.gsap || !window.ScrollTrigger) { buildStill(root, fig); return; }

    const m = mountMap(fig, E.$("[data-sx-svg]", root), "");
    const nameEl = E.$("[data-sx-name]", root), descEl = E.$("[data-sx-desc]", root), chipEl = E.$("[data-sx-zone]", root);
    const NB = BEATS.length;

    function draw(b, t) {
      const B = BEATS[b], on = B.sys.split(" ");
      drawDots(m, on, t);
      // RF가 켜진 단계: 플라즈마 칸이 맥박처럼
      const rf = on.includes("rf");
      m.glow.setAttribute("opacity", rf ? (0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 4.2))).toFixed(2) : "0");
    }
    function onActivate(b) {
      const B = BEATS[b];
      fig.dataset.focus = B.sys;
      fig.classList.toggle("is-meet", !!B.meet);
      nameEl.innerHTML = `<span class="sim-stage-num">${b + 1}/${NB}</span>${B.name}`;
      chipEl.textContent = B.chip;
      chipEl.dataset.sys = B.meet ? "all" : B.sys;
      descEl.textContent = B.desc;
      // 그 길 쪽으로 그림을 당겨 보여 줌 (넓은 화면은 둘레를 넉넉히 남겨 전체 속 위치가 보이게, 휴대폰은 그 길만)
      const to = E.mobile() ? B.view : (B.wide || B.view);
      gsap.to(m.svg, { attr: { viewBox: to }, duration: 0.7, ease: "power2.inOut", overwrite: true });
    }
    E.story(root, { total: () => 12, lapSoften: () => false, draw, onActivate });
  }

  function buildStill(root, mainFig) {
    const E = window.SxEngine;
    E.still(root, (step, b, fig) => {
      const B = BEATS[b];
      fig.innerHTML = `<div class="sx-still-top"><p class="sx-stage-name"><span class="sim-stage-num">${b + 1}/${BEATS.length}</span>${B.name}</p>` +
        `<p class="sx-zone hx-chip" data-sys="${B.meet ? "all" : B.sys}">${B.chip}</p></div>` +
        `<div class="hm is-still hx-still${B.meet ? " is-meet" : ""}" data-focus="${B.sys}"><div class="sx-svg-box hx-box"></div></div>` +
        `<p class="sx-desc">${B.desc}</p>`;
      const holder = E.$(".hx-box", fig);
      const m = mountMap(mainFig, holder, `s${b}-`);
      const on = B.sys.split(" ");
      drawDots(m, on, 2.2);                                   // 점은 길 중간쯤에 멈춘 모습
      if (on.includes("rf")) m.glow.setAttribute("opacity", "0.6");
      m.svg.setAttribute("viewBox", E.mobile() ? B.view : (B.wide || B.view));
    });
  }

  // =============================================================
  // ② 단일 · 이중 주파수 비교 그림
  // =============================================================
  function dualSvg(kind) {
    const dual = kind === "dual";
    const ions = [100, 125, 150, 175, 200].map((x, i) =>
      `<line class="hd-ion${dual ? " is-strong" : ""}" style="animation-delay:${(i * 0.17).toFixed(2)}s" x1="${x}" x2="${x}" y1="${dual ? 104 : 126}" y2="146" marker-end="url(#hd-arr-${kind})"/>`).join("");
    return `<svg viewBox="0 0 340 232" class="hd-svg-el" role="img" aria-label="${dual
      ? "이중 주파수: 고주파 전원이 매칭을 지나 샤워헤드에, 저주파 전원이 매칭을 지나 히터에 연결된다. 웨이퍼로 향하는 이온 화살표가 길고 굵다."
      : "단일 주파수: 고주파 전원이 매칭을 지나 샤워헤드에 연결되고 히터는 접지되어 있다. 웨이퍼로 향하는 이온 화살표가 짧다."}">
      <defs>
        <radialGradient id="hd-glow-${kind}" cx="50%" cy="50%" r="62%"><stop offset="0" class="pb-glow-a"/><stop offset="1" class="pb-glow-b"/></radialGradient>
        <marker id="hd-arr-${kind}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M1 1 L9 5 L1 9" class="hd-arr"/></marker>
      </defs>
      <text class="hd-t" x="150" y="26" text-anchor="middle">샤워헤드</text>
      <rect class="hd-wall" x="50" y="36" width="200" height="180" rx="12"/>
      <rect class="hd-plasma" x="72" y="70" width="156" height="74" rx="12" fill="url(#hd-glow-${kind})"/>
      <rect class="hd-plate" x="70" y="56" width="160" height="10" rx="3"/>
      ${ions}
      <rect class="hd-wafer" x="84" y="148" width="132" height="8" rx="2"/>
      <rect class="hd-plate" x="70" y="157" width="160" height="14" rx="3"/>
      <rect class="hd-plate" x="143" y="171" width="14" height="45"/>
      <text class="hd-t" x="100" y="198" text-anchor="middle">히터</text>
      <rect class="hd-box" x="268" y="40" width="62" height="28" rx="6"/><text class="hd-t is-strong" x="299" y="59" text-anchor="middle">HF</text>
      <rect class="hd-box is-match" x="268" y="80" width="62" height="24" rx="6"/><text class="hd-t" x="299" y="97" text-anchor="middle">매칭</text>
      <path class="hd-rf" d="M299 68 V80 M268 92 H244 V61 H230"/>
      ${dual
        ? `<rect class="hd-box is-match" x="268" y="140" width="62" height="24" rx="6"/><text class="hd-t" x="299" y="157" text-anchor="middle">매칭</text>
           <rect class="hd-box" x="268" y="178" width="62" height="28" rx="6"/><text class="hd-t is-strong" x="299" y="197" text-anchor="middle">LF</text>
           <path class="hd-rf" d="M299 178 V164 M268 152 H244 V164 H230"/>`
        : `<path class="hd-ground" d="M150 216 V221 M139 221 H161 M143 225 H157 M147 229 H153"/>
           <text class="hd-t" x="172" y="228">접지</text>`}
    </svg>`;
  }
  function setupDual(root) {
    root.querySelectorAll("[data-hd]").forEach((box) => {
      box.innerHTML = dualSvg(box.dataset.hd);
      if (window.SxEngine && SxEngine.pauseOffscreen) SxEngine.pauseOffscreen(box);   // 성능: 화면 밖이면 이온 화살표·맥박 멈춤
    });
    const still = window.SxEngine ? SxEngine.isStill() : true;
    if (still) root.classList.add("is-still");
  }

  // 문제와 점검 페이지(js/sim/pecvd-trouble-sx.js)가 같은 계통도·흐름 점을 다시 쓰도록 내보냄
  window.PecvdHwMap = { mountMap, drawDots, CHAINS, BEATS, FULL };

  document.addEventListener("DOMContentLoaded", () => {
    // 문제와 점검 페이지의 단계 체험([data-sx-trouble])은 자기 JS가 맡으므로 뺌
    document.querySelectorAll("[data-sx]:not([data-sx-trouble])").forEach(setupStory);
    document.querySelectorAll("[data-dual]").forEach(setupDual);
  });
})();
