// =============================================================
// PVD 계통도 (SVG 한 장) — 문제와 점검 페이지(equipment/pvd/troubleshooting.html)가 씀 (2026-12-03)
//   장비 구성 페이지 그림은 캔버스(pvd-sx.js)라서, 공용 점검 컴포넌트(js/ui/trouble-page.js)가 쓰는
//   "계통 켜기 · 부품 자리 고리 · 길 쪽으로 확대(viewBox)"를 위해 따로 만든 단순한 SVG
//   모양·글자 class는 ALD 계통도와 같은 .hx-* (css/style.css) → 켜진 색만 .pvm에서 PVD 금색으로 바꿈
//
// 네 길 (class 이름은 ALD와 같은 4칸을 씀 — 화면에 보이는 이름은 SYS_NAME)
//   supply = 가스 공급 (Ar·N₂ MFC → 챔버)          vac  = 진공 배기 (압력계·게이트 밸브·크라이오·드라이 펌프)
//   heat   = 전원·제어 (DC 전원·마그네트론·타깃·척 바이어스·제어기)   xfer = 이송·전처리 (FOUP·EFEM·LL·TM·디개스·프리클린)
// 쓰는 법: PvdSysMap.make(holder) → { svg, setSys([...]), mark([{spot, n}]), draw(t, 장면) → { desc }? }
// 좌표·크기는 그림용, 실제 배치·비율 아님
// =============================================================
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const mk = (tag, attrs, parent) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  };
  const txt = (x, y, s, cls, parent, anchor) => {
    const t = mk("text", { x, y, class: cls }, parent);
    if (anchor) t.setAttribute("text-anchor", anchor);
    t.textContent = s;
    return t;
  };

  const FULL = "0 0 800 470";
  const SYS_NAME = { supply: "가스 공급", vac: "진공 배기", heat: "전원·제어", xfer: "이송·전처리" };

  // 배관·길
  const GAS_AR = "M130 57 H300 V238 H420";
  const GAS_N2 = "M130 107 H282 V252 H420";
  const PUMP = "M560 370 V392 M560 404 V412";
  const ROUGH = "M620 434 H660";
  const ROUTE = "M46 300 V280 H130 V290 M176 320 H196 M252 320 H272 M382 320 H414";   // 보이는 길: 상자 사이만 (글자를 가리지 않게)
  const ROUTE_MOVE = "M46 300 V280 H130 V320 H414";                                     // 움직임용 한 줄 (그리지 않음, 웨이퍼는 상자 위에 그려짐)
  const DC_LINE = "M650 174 H610 V208 H580";
  const BIAS_LINE = "M650 320 H560 V340";
  const SIG = "M715 76 V150";

  // 부품 자리 (고리 가운데) — HTML 후보의 data-spot 이름
  const SPOTS = {
    mfc: [80, 82], gasline: [300, 150],
    target: [510, 222], magnet: [510, 186], power: [710, 174], bias: [710, 320], chuck: [510, 340], shield: [440, 290], ctrl: [715, 53],
    gauge: [636, 252], gate: [560, 398], cryo: [616, 416], dry: [770, 420],
    slit: [420, 304], tm: [327, 320], ll: [224, 320], efem: [130, 320], degas: [297, 404], preclean: [377, 404]
  };

  // 테스트 웨이퍼 길(조치와 확인): [끝 시간, 설명]
  const XFER = [
    [2.75, "FOUP → EFEM: 대기 로봇이 테스트 웨이퍼를 꺼냄"],
    [3.9, "로드락: 공기를 빼 진공으로"],
    [5.7, "TM: 디개스 · 프리클린을 평소 순서대로 거침"],
    [6.4, "슬릿 밸브를 지나 스퍼터 챔버 척 위에"],
    [8, "같은 레시피로 증착 → 꺼내서 두께·비저항·파티클 측정"]
  ];

  function make(holder) {
    const svg = mk("svg", { viewBox: FULL, class: "hx-svg pvm", role: "img",
      "aria-label": "PVD 장비 계통도. 왼쪽 위 가스 공급부(Ar, N₂ MFC)에서 배관이 스퍼터 챔버 옆으로 들어가고, 챔버 위에는 마그네트론과 타깃, 오른쪽에는 DC 전원과 척 바이어스 전원, 제어기가 있다. 챔버 아래로 게이트 밸브, 크라이오 펌프, 드라이 펌프가 이어진다. 왼쪽 아래에는 FOUP, EFEM, 로드락, 트랜스퍼 모듈과 디개스·프리클린 챔버가 있고 웨이퍼가 슬릿 밸브로 챔버에 들어간다." }, holder);
    const g = (sys) => mk("g", { "data-sys": sys }, svg);
    const box = (p, x, y, w, h, label, sub) => {
      mk("rect", { x, y, width: w, height: h, rx: 7, class: "hx-box" }, p);
      if (label) txt(x + w / 2, y + h / 2 + (sub ? -2 : 5), label, "hx-t", p, "middle");
      if (sub) txt(x + w / 2, y + h / 2 + 13, sub, "hx-ts", p, "middle");
    };

    txt(30, 22, "가스 공급부", "hx-grp", svg);
    mk("path", { d: "M400 462 H800", class: "hx-floor" }, svg);

    // ── 이송·전처리 ──
    const gX = g("xfer");
    mk("path", { d: "M224 262 V362", class: "hx-bound" }, gX);
    txt(124, 274, "대기 쪽", "hx-ts", gX, "middle");
    txt(327, 268, "진공 쪽", "hx-ts", gX, "middle");
    mk("path", { d: ROUTE, class: "hx-line hx-route" }, gX);
    const route = mk("path", { d: ROUTE_MOVE, fill: "none", stroke: "none" }, gX);
    box(gX, 24, 300, 44, 40, "FOUP");
    box(gX, 84, 290, 92, 60, "EFEM", "대기 로봇");
    box(gX, 196, 300, 56, 40, "LL");
    box(gX, 272, 280, 110, 80, "TM", "진공 로봇");
    box(gX, 262, 384, 72, 40, "디개스");
    box(gX, 342, 384, 72, 40, "프리클린");

    // ── 가스 공급 ──
    const gS = g("supply");
    const ar = mk("path", { d: GAS_AR, class: "hx-line" }, gS);
    const n2 = mk("path", { d: GAS_N2, class: "hx-line is-thin" }, gS);
    box(gS, 30, 40, 100, 34, "Ar MFC");
    box(gS, 30, 90, 100, 34, "N₂ MFC");
    txt(306, 144, "가스 배관", "hx-ts", gS);

    // ── 진공 배기 ──
    const gV = g("vac");
    const pump = mk("path", { d: PUMP, class: "hx-line" }, gV);
    mk("path", { d: ROUGH, class: "hx-line is-thin" }, gV);
    mk("circle", { cx: 560, cy: 398, r: 8, class: "hx-box" }, gV);
    txt(534, 402, "게이트 밸브", "hx-ts", gV, "end");
    box(gV, 510, 414, 110, 40, "크라이오 펌프");
    box(gV, 660, 418, 110, 34, "드라이 펌프");
    mk("path", { d: "M600 252 H626", class: "hx-line is-thin" }, gV);
    mk("circle", { cx: 636, cy: 252, r: 10, class: "hx-box" }, gV);
    mk("path", { d: "M636 252 V244", class: "hx-flap" }, gV);
    txt(652, 257, "압력계", "hx-ts", gV);

    // ── 스퍼터 챔버 (늘 보임: 네 길이 만나는 곳) + 실드 ──
    const gPM = mk("g", { class: "hx-pm" }, svg);
    mk("rect", { x: 420, y: 200, width: 180, height: 170, rx: 12, class: "hx-wall" }, gPM);
    const glow = mk("ellipse", { cx: 510, cy: 262, rx: 74, ry: 30, class: "hx-cloud" }, gPM);
    mk("path", { d: "M436 236 V352 H474 M584 236 V352 H546", class: "hx-line is-thin" }, gPM);   // 실드
    txt(510, 300, "스퍼터 챔버", "hx-ts", gPM, "middle");
    txt(444, 368, "실드", "hx-ts", gPM);

    // ── 전원·제어 (마그네트론·타깃·척·전원·제어기) ──
    const gH = g("heat");
    mk("path", { d: DC_LINE, class: "hx-line" }, gH);
    mk("path", { d: BIAS_LINE, class: "hx-line is-thin" }, gH);
    mk("path", { d: SIG, class: "hx-sig" }, gH);
    [[466, "S"], [500, "N"], [534, "S"]].forEach(([x, s]) => { mk("rect", { x, y: 178, width: 22, height: 16, rx: 3, class: "hx-box" }, gH); txt(x + 11, 191, s, "hx-ts", gH, "middle"); });
    txt(458, 190, "자석", "hx-ts", gH, "end");
    mk("rect", { x: 440, y: 212, width: 140, height: 14, rx: 2, class: "hx-heater" }, gH);   // 타깃
    txt(588, 224, "타깃", "hx-ts", gH);
    mk("rect", { x: 466, y: 340, width: 88, height: 12, rx: 3, class: "hx-heater" }, gH);   // 척
    txt(510, 366, "척", "hx-ts", gH, "middle");
    box(gH, 650, 150, 120, 48, "DC 전원");
    box(gH, 650, 300, 120, 40, "척 바이어스", "(있는 장비)");
    box(gH, 650, 30, 130, 46, "제어기", "레시피·알람 기록");

    // ── 웨이퍼·슬릿 (이송) ──
    const gW = g("xfer");
    const slit = mk("rect", { x: 414, y: 292, width: 12, height: 26, rx: 2, class: "hx-slit" }, gW);
    const waferRest = mk("rect", { x: 472, y: 334, width: 76, height: 6, rx: 2, class: "hx-wafer" }, gW);
    const waferMove = mk("rect", { x: -40, y: 0, width: 24, height: 6, rx: 2, class: "hx-wafer", visibility: "hidden" }, gW);

    // ── 흐르는 점 (점검 게임에서는 숨김: .is-game .hx-dots) ──
    const gDots = mk("g", { class: "hx-dots" }, svg);
    function stream(path, n, cls, r) {
      const L = path.getTotalLength(), dots = [];
      for (let i = 0; i < n; i++) dots.push(mk("circle", { r, class: "hx-dot " + cls, visibility: "hidden" }, gDots));
      let shown = null;
      return (t, on) => {
        if (!on) { if (shown !== false) { dots.forEach((d) => d.setAttribute("visibility", "hidden")); shown = false; } return; }
        dots.forEach((d, i) => {
          const p = path.getPointAtLength(((t * 60) + (i * L) / n) % L);
          d.setAttribute("cx", p.x.toFixed(1)); d.setAttribute("cy", p.y.toFixed(1));
        });
        if (shown !== true) { dots.forEach((d) => d.setAttribute("visibility", "visible")); shown = true; }
      };
    }
    const sAr = stream(ar, 7, "k-ar", 4), sN2 = stream(n2, 5, "k-n2", 3.4), sPump = stream(pump, 3, "k-byp", 3.4);
    const routeL = route.getTotalLength();

    // ── 점검 고리 ──
    const gMarks = mk("g", { class: "hx-marks" }, svg);
    let on = [];
    function setSys(list) {
      on = (list || []).slice();
      ["supply", "vac", "heat", "xfer"].forEach((s) => svg.classList.toggle("is-" + s, on.includes(s)));
      svg.classList.toggle("is-meet", on.length === 4);
    }
    function mark(marks) {
      gMarks.textContent = "";
      const bySpot = new Map();
      (marks || []).forEach((m) => { if (SPOTS[m.spot]) bySpot.set(m.spot, (bySpot.get(m.spot) || []).concat(m.n)); });
      bySpot.forEach((ns, spot) => {
        const [x, y] = SPOTS[spot];
        const gg = mk("g", { class: "hx-mark", transform: `translate(${x} ${y})` }, gMarks);
        mk("circle", { r: 19, class: "hx-mark-ring" }, gg);
        const label = ns.filter((n) => n != null).join("·");
        if (label) {
          const w = 10 + label.length * 7.5;
          mk("rect", { x: 10, y: -30, width: w, height: 18, rx: 9, class: "hx-mark-tag" }, gg);
          txt(10 + w / 2, -17, label, "hx-mark-n", gg, "middle");
        }
      });
    }
    let lastGlow = "", lastMove = null;
    function draw(t, p) {
      const has = (s) => on.includes(s);
      sAr(t, has("supply")); sN2(t, has("supply")); sPump(t, has("vac"));
      const gl = has("heat") ? (0.35 + 0.25 * Math.sin(t * 3)).toFixed(2) : "0";      // 플라즈마 빛 (전원 길)
      if (gl !== lastGlow) { glow.style.opacity = gl; lastGlow = gl; }
      // 조치와 확인: 테스트 웨이퍼가 이송 길을 따라 들어감
      const moving = !!(p && p.drawB === 3);
      if (moving !== lastMove) { waferMove.setAttribute("visibility", moving ? "visible" : "hidden"); waferRest.setAttribute("visibility", moving ? "hidden" : "visible"); lastMove = moving; }
      if (!moving) { slit.classList.remove("is-open"); return null; }
      const k = Math.min(1, t / 6.2), q = route.getPointAtLength(k * routeL);
      waferMove.setAttribute("x", (q.x - 12).toFixed(1)); waferMove.setAttribute("y", (q.y - 3).toFixed(1));
      slit.classList.toggle("is-open", t > 5.7 && t < 6.8);
      const seg = XFER.find((s) => t < s[0]) || XFER[XFER.length - 1];
      return { desc: seg[1] };
    }
    return { svg, setSys, mark, draw };
  }

  window.PvdSysMap = { make, FULL, SPOTS, SYS_NAME };
})();
