// =============================================================
// ALD 문제와 점검 — 장비별 "데이터"만 (동작은 공용 컴포넌트 js/ui/trouble-page.js)
//   ① stages: 네 칸 점검 틀 단계마다의 장면 (시간 · 켜는 계통 · 의심 부품 자리 · 칩 · 설명)
//   ② map: ALD 계통도(window.AldHwMap, js/sim/ald-hw-sx.js)를 공용 컴포넌트가 쓰는 모양으로 연결
//   ③ 증상·후보·조치·예방 = HTML의 증상별 <details data-tg-case> (후보 data-scope·time·spot·sys)
// 계통 이름: supply 공급 · vac 진공·배기 · heat 가열·제어 · xfer 이송
// 부품 자리(spot) 이름은 AldHwMap.SPOTS 참고 (canister, pline, pmfc, valve, shower, heater, ring, wall, throttle, pump, ctrl, slit, tm, ll, efem …)
// =============================================================
(function () {
  "use strict";
  if (!window.TroublePage || !window.AldHwMap) return;
  const A = window.AldHwMap;

  // 길 하나만 볼 때 확대할 부분 (viewBox, 전체 0 0 800 470과 같은 가로세로 비율 → 그림 칸 크기 그대로)
  const VIEW = {
    supply: "16 0 600 353",
    vac: "330 150 542 319",
    heat: "0 0 800 470",
    xfer: "0 140 600 353"
  };

  TroublePage.mount({
    stages: [
      { name: "범위: 한 곳만인가", phases: [
        { t: 3.2, sys: ["heat", "vac"], marks: ["heater", "valve", "ring"], chip: "한 챔버만", desc: "한 챔버만 → 그 챔버에만 있는 히터·ALD 밸브·펌핑 링" },
        { t: 3.2, sys: ["supply"], marks: ["canister", "ctrl"], chip: "모든 챔버", desc: "모든 챔버 → 함께 쓰는 전구체 공급부·레시피(제어기)" }
      ] },
      { name: "시점: 갑자기인가, 서서히인가", phases: [
        { t: 3.2, sys: ["supply", "heat"], marks: ["valve", "canister", "ctrl"], chip: "갑자기", desc: "갑자기 → 그때 바뀐 것: 교체한 밸브, 용기 교체, 레시피 변경" },
        { t: 3.2, sys: ["vac", "supply"], marks: ["ring", "wall", "canister", "pline"], chip: "서서히", desc: "서서히 → 쌓이고 닳는 것: 펌핑 링·벽의 막, 전구체 잔량, 배관 응축" }
      ] },
      { name: "원인 나누기: 네 길", phases: [
        { t: 2.2, sys: ["supply"], marks: ["canister", "pmfc", "valve"], chip: "공급", desc: "공급 — 전구체 양·퍼지 → 사이클당 두께, 파티클" },
        { t: 2.2, sys: ["vac"], marks: ["ring", "throttle", "pump"], chip: "진공·배기", desc: "진공 배기 — 압력·흐름 쏠림 → 균일도" },
        { t: 2.2, sys: ["heat"], marks: ["heater", "pline", "ctrl"], chip: "가열·제어", desc: "가열 제어 — 온도 창·응축·밸브 순서 → 두께, 막질" },
        { t: 2.2, sys: ["xfer"], marks: ["efem", "ll", "tm", "slit"], chip: "이송", desc: "이송 — 웨이퍼 놓임, 진공·대기 경계 → 균일도, 파티클" }
      ] },
      { name: "조치와 확인", stillDesc: "테스트 웨이퍼를 같은 레시피로 돌려 두께·균일도·파티클을 다시 잼", phases: [
        // drawB 3 = 계통도에서 웨이퍼가 이송 길을 따라 움직임(설명은 계통도가 줌), 0 = 공급 기체 순서
        { t: 8, sys: ["xfer"], marks: [], chip: "테스트 웨이퍼", drawB: 3, desc: "" },
        { t: 4.5, sys: ["supply"], marks: ["heater"], chip: "다시 재기", drawB: 0, desc: "같은 레시피로 증착 → 두께·균일도·파티클을 정상 챔버·이전 기록과 비교" }
      ] }
    ],
    map: {
      ratio: "800 / 470",
      full: A.FULL,
      view: (sys) => (sys.length === 1 && VIEW[sys[0]]) || A.FULL,
      // 공용 컴포넌트 모양으로 연결: setSys(null) = 게임 처음(모두 흐리게), draw(t, 장면)
      make(o) {
        const m = A.make(o.holder);
        if (o.mode === "game") m.svg.classList.add("is-game");     // 게임 그림은 멈춘 지도: 기체 점·챔버 색 숨김
        return {
          svg: m.svg,
          setSys: (list) => m.setSys(list || []),
          mark: (marks) => m.mark(marks),
          draw: (t, p) => m.draw(p && p.drawB != null ? p.drawB : -1, o.mode === "story" ? t : 0.7)
        };
      }
    }
  });
})();
