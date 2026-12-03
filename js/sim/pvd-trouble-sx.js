// =============================================================
// PVD 문제와 점검 — 장비별 "데이터"만 (동작은 공용 컴포넌트 js/ui/trouble-page.js, ALD와 같은 모양)
//   ① stages: 네 칸 점검 틀 단계마다의 장면 (시간 · 켜는 계통 · 의심 부품 자리 · 칩 · 설명)
//   ② map: PVD 계통도(window.PvdSysMap, js/figs/pvd-sys-map.js)를 공용 컴포넌트가 쓰는 모양으로 연결
//   ③ 증상·후보·조치·예방 = HTML의 증상별 <details data-tg-case> (후보 data-scope·time·spot·sys)
// 계통 이름: supply 가스 공급 · vac 진공 배기 · heat 전원·제어 · xfer 이송·전처리
// 부품 자리(spot) 이름은 PvdSysMap.SPOTS 참고 (mfc, gasline, target, magnet, power, bias, chuck, shield, ctrl, gauge, gate, cryo, dry, slit, tm, ll, efem, degas, preclean)
// =============================================================
(function () {
  "use strict";
  if (!window.TroublePage || !window.PvdSysMap) return;
  const P = window.PvdSysMap;

  // 길 하나만 볼 때 확대할 부분 (viewBox, 전체 0 0 800 470과 같은 가로세로 비율 → 그림 칸 크기 그대로)
  const VIEW = {
    supply: "0 0 600 353",
    vac: "330 190 460 270",
    heat: "228 28 572 336",
    xfer: "0 176 520 306"
  };

  TroublePage.mount({
    stages: [
      { name: "범위: 한 곳만인가", phases: [
        { t: 3.2, sys: ["heat", "vac"], marks: ["target", "shield", "cryo"], chip: "한 챔버만", desc: "한 챔버만 → 그 챔버에만 있는 타깃·실드·크라이오 펌프" },
        { t: 3.2, sys: ["supply", "heat"], marks: ["mfc", "ctrl"], chip: "모든 챔버", desc: "모든 챔버 → 함께 쓰는 가스 공급·레시피(제어기)·측정 장비" }
      ] },
      { name: "시점: 갑자기인가, 서서히인가", phases: [
        { t: 3.2, sys: ["heat", "xfer"], marks: ["target", "slit", "ctrl"], chip: "갑자기", desc: "갑자기 → 그때 바뀐 것: 타깃 교체, 챔버를 연 정비, 레시피 변경" },
        { t: 3.2, sys: ["heat", "vac"], marks: ["target", "shield", "cryo"], chip: "서서히", desc: "서서히 → 닳고 쌓이는 것: 타깃 침식, 실드에 쌓인 막, 크라이오 펌프에 모인 기체" }
      ] },
      { name: "원인 나누기: 네 길", phases: [
        { t: 2.2, sys: ["supply"], marks: ["mfc", "gasline"], chip: "가스 공급", desc: "가스 공급 — Ar 압력·질소 비율 → 속도·조성·포이즈닝" },
        { t: 2.2, sys: ["vac"], marks: ["gauge", "gate", "cryo"], chip: "진공 배기", desc: "진공 배기 — 바닥 압력·누설 → 비저항, 막 들뜸" },
        { t: 2.2, sys: ["heat"], marks: ["power", "magnet", "target", "chuck"], chip: "전원·제어", desc: "전원·제어 — 전력·자석 회전·타깃 수명·바이어스 → 속도·균일도·아크" },
        { t: 2.2, sys: ["xfer"], marks: ["degas", "preclean", "slit"], chip: "이송·전처리", desc: "이송·전처리 — 디개스·프리클린·웨이퍼 놓임 → 막 들뜸·접촉 저항·균일도" }
      ] },
      { name: "조치와 확인", stillDesc: "테스트 웨이퍼를 같은 레시피로 돌려 두께·균일도·비저항·파티클을 다시 잼", phases: [
        // drawB 3 = 계통도에서 테스트 웨이퍼가 이송 길을 따라 움직임(설명은 계통도가 줌)
        { t: 8, sys: ["xfer"], marks: [], chip: "테스트 웨이퍼", drawB: 3, desc: "" },
        { t: 4.5, sys: ["heat", "supply"], marks: ["chuck"], chip: "다시 재기", desc: "같은 레시피로 증착 → 두께·균일도·비저항·파티클을 정상 챔버·이전 기록과 비교" }
      ] }
    ],
    map: {
      ratio: "800 / 470",
      full: P.FULL,
      view: (sys) => (sys.length === 1 && VIEW[sys[0]]) || P.FULL,
      make(o) {
        const m = P.make(o.holder);
        if (o.mode === "game") m.svg.classList.add("is-game");     // 게임 그림은 멈춘 지도: 흐르는 점·챔버 빛 숨김
        return {
          svg: m.svg,
          setSys: (list) => m.setSys(list || []),
          mark: (marks) => m.mark(marks),
          draw: (t, p) => m.draw(o.mode === "story" ? t : 2.2, o.mode === "game" ? {} : p)
        };
      }
    }
  });
})();
