// =============================================================
// PECVD 문제와 점검 — 장비별 "데이터"만 (동작은 공용 컴포넌트 js/ui/trouble-page.js)
//   ① stages: 네 칸 점검 틀 단계마다의 장면 (시간 · 켜는 계통 · 의심 부품 자리 · 칩 · 설명 · meet = PM 테두리 강조)
//   ② map: PECVD 계통도(js/figs/hardware-map.js + js/sim/pecvd-hw-sx.js의 PecvdHwMap)를 공용 컴포넌트 모양으로 연결
//   ③ 증상·후보·조치·예방 = HTML의 증상별 <details data-tg-case> (후보 data-scope·time·spot·sys)
// 계통 이름: gas 가스 · rf RF · exh 배기 · wafer 웨이퍼
// =============================================================
(function () {
  "use strict";
  if (!window.TroublePage || !window.PecvdHwMap) return;

  const SVGNS = "http://www.w3.org/2000/svg";
  const mk = (tag, attrs, parent) => {
    const n = document.createElementNS(SVGNS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };

  // 부품 자리 (계통도 넓은 배치 1120×596 좌표) — 모듈 이름 글자를 덜 가리도록 상자 왼쪽 안쪽에 둠
  const SPOTS = {
    gasbox: [62, 69], gasline: [520, 69], rps: [318, 157],
    rfgen: [954, 69], match: [782, 69], rfcable: [830, 160],
    sh: [612, 218], plasma: [634, 284], heater: [612, 350], wall: [884, 300],
    ring: [662, 426], throttle: [672, 538], pump: [402, 538], scrub: [172, 538],
    foup: [69, 324], efem: [162, 350], ll: [373, 324], tm: [498, 324], slit: [569, 350]
  };

  const ALL4 = ["gas", "rf", "exh", "wafer"];
  TroublePage.mount({
    stages: [
      { name: "범위: 한 곳만인가", phases: [
        { t: 3.4, sys: ALL4, meet: true, marks: ["sh", "heater", "ring", "match"], chip: "한 챔버만", desc: "한 챔버만 → 그 챔버에만 있는 샤워헤드·히터·펌핑 링, 그 챔버의 MFC·RF" },
        { t: 3.4, sys: ["gas", "wafer"], marks: ["gasbox", "tm", "efem"], chip: "모든 챔버", desc: "모든 챔버 → 함께 쓰는 레시피·가스 공급·이송 길·측정 장비" }
      ] },
      { name: "시점: 갑자기인가, 서서히인가", phases: [
        { t: 3.4, sys: ["gas", "rf", "wafer"], marks: ["heater", "rfcable", "rps"], chip: "갑자기", desc: "갑자기 → 그때 바뀐 것: 정비·부품 교체, RPS 세정 직후, 레시피 변경·알람" },
        { t: 3.4, sys: ["gas", "exh"], marks: ["sh", "ring", "gasbox", "throttle"], chip: "서서히", desc: "서서히 → 쌓이고 닳는 것: 샤워헤드 구멍·펌핑 링 막힘, MFC 드리프트, 센서" }
      ] },
      { name: "원인 나누기: 네 길", phases: [
        { t: 2.4, sys: ["gas"], marks: ["gasbox", "sh"], chip: "가스", desc: "가스 — MFC 유량·샤워헤드 구멍 → 두께·굴절률·파티클" },
        { t: 2.4, sys: ["rf"], marks: ["rfgen", "match", "rfcable"], chip: "RF", desc: "RF — 반사 전력·매칭·케이블 → 플라즈마 이상·응력" },
        { t: 2.4, sys: ["exh"], marks: ["ring", "throttle", "pump"], chip: "배기", desc: "배기 — 펌핑 링·스로틀 밸브 → 압력·균일도" },
        { t: 2.4, sys: ["wafer"], marks: ["efem", "ll", "tm", "heater"], chip: "웨이퍼", desc: "웨이퍼 — 이송 길(대기 EFEM | 진공 LL·TM)·히터 → 파티클·균일도" }
      ] },
      { name: "조치와 확인", phases: [
        { t: 6, sys: ["wafer"], marks: [], chip: "테스트 웨이퍼", desc: "고친 뒤 테스트 웨이퍼를 넣고 같은 레시피로 돌립니다" },
        { t: 4.5, sys: ["gas", "rf"], marks: ["heater"], chip: "다시 재기", desc: "두께·균일도·파티클을 다른 PM·이전 기록과 비교 → 기록 남기기" }
      ] }
    ],
    map: {
      ratio: "1120 / 596",
      full: window.PecvdHwMap.FULL,
      stillHost: "hm is-still hx-still",   // 계통 강조 CSS(data-focus)가 걸리는 틀
      boxClass: "hx-box",
      zoneClass: "hx-chip",
      // 길이 하나면 장비 구성 페이지와 같은 자르기 (휴대폰은 그 길만, 넓은 화면은 둘레까지), 여럿이면 전체
      view(sys, mobile) {
        const P = window.PecvdHwMap;
        if (sys.length === 1) { const b = P.BEATS.find((x) => x.sys === sys[0]); if (b) return mobile ? b.view : (b.wide || b.view); }
        return P.FULL;
      },
      // 계통도 하나 + 고리 층. host = class="hm" 요소 (data-focus로 계통 강조 — 계통도 CSS 그대로)
      make(o) {
        const P = window.PecvdHwMap;
        const host = o.host;
        if (o.mode === "game") host.classList.add("hm", "tg-hm");   // 게임 그림은 멈춘 지도: 흐름 점 없음
        const m = P.mountMap(o.fig, o.holder, o.prefix);
        const gMarks = mk("g", { class: "hx-marks" }, m.svg);
        let on = [];
        return {
          svg: m.svg,
          // list: null → 모두 보통 밝기, [] → 모두 흐리게, ["gas", …] → 그 계통만 또렷
          setSys(list, p) {
            on = list ? list.slice() : [];
            if (!list) delete host.dataset.focus;
            else host.dataset.focus = list.length ? list.join(" ") : "none";
            host.classList.toggle("is-meet", !!(p && p.meet));
          },
          // marks = [{ spot: "sh", n: 1 }, …] → 같은 자리는 번호를 묶어 고리 하나로 (번호표는 고리 왼쪽 위)
          mark(marks) {
            gMarks.textContent = "";
            const bySpot = new Map();
            (marks || []).forEach((x) => { if (SPOTS[x.spot]) bySpot.set(x.spot, (bySpot.get(x.spot) || []).concat(x.n)); });
            bySpot.forEach((ns, spot) => {
              const [x, y] = SPOTS[spot];
              const g = mk("g", { class: "hx-mark", transform: `translate(${x} ${y})` }, gMarks);
              mk("circle", { r: 19, class: "hx-mark-ring" }, g);
              const label = ns.filter((n) => n != null).join("·");
              if (label) {
                const w = 10 + label.length * 7.5;
                mk("rect", { x: -10 - w, y: -30, width: w, height: 18, rx: 9, class: "hx-mark-tag" }, g);
                const t = mk("text", { x: -10 - w / 2, y: -17, class: "hx-mark-n", "text-anchor": "middle" }, g);
                t.textContent = label;
              }
            });
          },
          // 흐름 점·플라즈마 빛 (t초)
          draw(t) {
            P.drawDots(m, on, t);
            const rf = on.includes("rf");
            m.glow.setAttribute("opacity", rf ? (0.3 + 0.4 * (0.5 + 0.5 * Math.sin(t * 4.2))).toFixed(2) : "0");
          }
        };
      }
    }
  });
})();
