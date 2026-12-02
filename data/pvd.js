// =============================================================
// PVD(스퍼터링) 장비 데이터 — 1부(2026-12-02): 형태 + 모듈 역할·구성·원리
// 공통 모듈(EFEM·FOUP·로드락·TM·시그널 타워·EMO·HMI)은 data/platform.js 의 "common-300"을 그대로 쓴다 (복사 없음).
// 좌표·크기 규칙은 data/platform.js 맨 위 설명과 같다. (ALD 데이터 data/ald.js와 같은 모양)
//
// PVD만의 모듈 (이 파일에서 새로 정의) — 웨이퍼가 지나가는 순서대로 번호
//   5 디개스 챔버      — 웨이퍼를 데워 수분·가스를 빼는 방
//   6 프리클린 챔버    — 아르곤 플라즈마로 바닥 표면의 얇은 산화막을 걷어 내는 방
//   7 스퍼터 챔버(PM)  — 타깃·마그네트론·실드·척 (PM1·PM2: 배리어용·시드용처럼 막마다 다른 챔버)
//  12 DC 전원         — 타깃에 음전압을 거는 전원 (+ 척 쪽 RF 바이어스는 선택)
//  13 가스 공급부     — 아르곤(스퍼터용)·질소(반응성 스퍼터용)
//  14 크라이오 펌프   — 스퍼터 챔버마다 붙은 고진공 펌프 (자식 부품)
//
// ※ "대표적인 300mm 스퍼터링 클러스터 장비 구성"을 단순화한 모양. 실제 제품 외형·사양 아님.
// ※ 숫자는 그림 비율용 추상 단위(u).
// ※ 패널 글: 확인하지 않은 내용은 [검증 필요]. 공정변수·문제·PM 포인트·면접 칸은 2부에서 작성(패널에 "작성 예정"으로 보임).
// =============================================================
window.EQUIPMENT = window.EQUIPMENT || {};
(function () {
  "use strict";

  // ── 드라이 펌프·배기 배관: 공용 묶음 (PVD에서는 크라이오 펌프 앞단의 "거친 진공"을 맡음) ──
  const pumpParts = window.EQUIPMENT_SHARED ? window.EQUIPMENT_SHARED.pumpParts({
    principle: [
      "④ PVD에서 드라이 펌프의 자리: 스퍼터 챔버의 아주 낮은 압력(고진공)은 챔버에 붙은 크라이오 펌프가 만들고, 드라이 펌프는 처음 공기를 빼는 일(거친 진공)과 크라이오 펌프 재생 때 나오는 기체를 빼는 일을 맡는 구성이 흔합니다 [검증 필요]."
    ]
  }) : [];
  // 공용 배기 배관은 ALD·PECVD 챔버 이름(pm-3·pm-4)에 이어져 있음 → PVD의 프리클린·디개스 챔버로 바꿔 연결
  const RENAME = { "pm-3": "preclean", "pm-4": "degas" };
  pumpParts.forEach((p) => {
    if (p.connects) p.connects = p.connects.map((c) => RENAME[c] || c);
    if (p.name) p.name = p.name.replace("(PM3)", "(프리클린)").replace("(PM4)", "(디개스)");
    if (p.tag === "PM3") p.tag = "PC";
    if (p.tag === "PM4") p.tag = "DG";
  });

  // 공통 출처 (실제로 열어 확인한 자료)
  const SRC_SPUTTER = { kind: "웹 문서", title: "Wikipedia — Sputter deposition", url: "https://en.wikipedia.org/wiki/Sputter_deposition", checked: "2026-12-02",
    note: "타깃에서 재료를 떼어 기판(웨이퍼)에 쌓음, 스퍼터 가스는 보통 아르곤 / 마그네트론은 자기장으로 하전 입자를 타깃 가까이 가둠 → 이온화 충돌이 늘어 증착 속도가 빨라지고 더 낮은 압력에서 플라즈마 유지 / 타깃이 닳으면 레이스트랙 모양 침식 / 산소·질소를 넣으면 산화막·질화막(반응성 스퍼터링) / 절연 타깃은 RF로 전하 쌓임을 피함 / 스퍼터 소스는 보통 물로 식힘 / 압력이 높으면 원자가 기체와 부딪혀 흩어져 도착" };
  const SRC_CU = { kind: "웹 문서", title: "Wikipedia — Copper interconnects", url: "https://en.wikipedia.org/wiki/Copper_interconnects", checked: "2026-12-02",
    note: "구리가 주변 물질로 퍼지면 성질을 망치므로 배리어 금속이 구리를 완전히 감싸야 함 / 보호층 예: Ta, TaN / 비아 벽에 PVD로 얇은 구리 시드층을 쌓고, 시드가 다음 전기도금의 시작점" };
  const SRC_TIN = { kind: "웹 문서", title: "Wikipedia — Titanium nitride", url: "https://en.wikipedia.org/wiki/Titanium_nitride", checked: "2026-12-02",
    note: "TiN 박막은 소자와 금속 접점을 잇는 전도층이면서 금속이 실리콘으로 퍼지는 것을 막는 확산 배리어 / 흔한 제조 방법은 PVD(주로 스퍼터링)와 CVD, 티타늄을 진공에서 질소와 반응시킴 (W 플러그 아래 Ti/TiN 이야기는 이 자료에 없음)" };

  window.EQUIPMENT.pvd = {
    id: "pvd",
    title: "PVD 장비",
    process: "pvd",
    platform: "common-300",
    site: {
      floors: [
        { id: "fab-floor", name: "Fab floor", ko: "팹 바닥", z: 0 },
        { id: "sub-fab", name: "Sub-fab", ko: "서브팹 (아래층)", z: -6.5 }
      ]
    },
    parts: [
      // ── 5 디개스 챔버: TM 왼쪽 앞 (웨이퍼가 진공에 들어와 가장 먼저 들르는 방) ──
      {
        id: "degas", name: "디개스 챔버", en: "Degas Chamber",
        parent: null, level: 1,
        shape: "box", size: [4.6, 4.6, 2.0], pos: [-6.35, 9.34, 3.5], rotZ: 120,
        material: "metal",
        details: [
          { type: "bolts", face: "top", inset: 0.25 },
          { type: "window", face: "right", area: [0.38, 0.3, 0.62, 0.72] }
        ],
        tag: "DG",
        label: { no: 5, abbr: "DEGAS" },
        explode: [0, 8.5, 0], explodeOrder: 5,

        role: "웨이퍼를 데워 표면과 막 속에 숨어 있던 수분·기체를 미리 빼내는 방입니다. 대기에서 들어온 웨이퍼에는 수분이 붙어 있고, 아래층 절연막도 기체를 품고 있습니다. 이것을 빼지 않고 금속을 쌓으면 증착 중에 기체가 나와 막이 잘 붙지 않거나 막 속에 불순물이 남을 수 있습니다 [검증 필요].",
        components: [
          { name: "가열 받침대 · 램프", en: "Heater / Lamp", desc: "웨이퍼를 데우는 장치. 받침대 히터나 램프를 쓰며 구성은 장비마다 다릅니다 [검증 필요]." },
          { name: "진공 배기", en: "Pumping Port", desc: "웨이퍼에서 나온 수분·기체를 바로 빼냅니다." }
        ],
        principle: [
          "① 웨이퍼가 로드락·TM을 지나 디개스 챔버에 놓입니다.",
          "② 진공 속에서 웨이퍼를 데우면 붙어 있던 수분과 막 속 기체가 빠져나옵니다. 진공이라 빠져나온 기체는 바로 펌프로 갑니다([[진공|basics/vacuum.html]]).",
          "③ 다 빠지면 다음 방(프리클린)으로 옮깁니다. 데우는 시간과 온도는 아래 막이 견딜 수 있는 범위 안에서 정합니다 [검증 필요]."
        ],
        sources: [ { kind: "일반 교과서 내용", note: "디개스의 목적(수분·기체 제거) — 직접 열어 확인한 자료 없음 [검증 필요]" } ]
      },

      // ── 6 프리클린 챔버: TM 왼쪽 뒤 ──
      {
        id: "preclean", name: "프리클린 챔버", en: "Preclean Chamber",
        parent: null, level: 1,
        shape: "box", size: [4.8, 4.8, 2.0], pos: [-6.35, 16.67, 3.5], rotZ: 60,
        material: "metal",
        details: [ { type: "bolts", face: "top", inset: 0.25 } ],
        tag: "PC",
        label: { no: 6, abbr: "PRE" },
        explode: [0, 8.5, 0], explodeOrder: 5,

        role: "금속을 쌓기 직전에 구멍(비아·콘택) 바닥의 아주 얇은 자연 산화막과 오염을 걷어 내는 방입니다. 바닥에 산화막이 남아 있으면 그 위에 쌓는 금속과 아래 금속 사이가 전기적으로 잘 이어지지 않아 저항이 커질 수 있습니다 [검증 필요]. 아르곤 플라즈마의 이온으로 표면을 살짝 깎아 내는 방식이 흔합니다 [검증 필요].",
        components: [
          { name: "덮개(돔) · 플라즈마 코일", en: "Dome · Coil", desc: "아르곤 플라즈마를 만드는 부분. 방식(유도 결합 등)은 장비마다 다릅니다 [검증 필요]." },
          { name: "받침대 (바이어스)", en: "Pedestal with Bias", desc: "웨이퍼 쪽에 전압을 걸어 이온이 웨이퍼 표면으로 끌려오게 합니다 [검증 필요]." }
        ],
        principle: [
          "① 아르곤을 넣고 [[플라즈마|basics/plasma.html]]를 켭니다.",
          "② 웨이퍼 쪽으로 끌려온 아르곤 이온이 표면을 때려 얇은 산화막과 오염을 떼어 냅니다. 스퍼터 챔버에서 타깃을 깎는 것과 같은 원리를 웨이퍼에 약하게 쓰는 셈입니다.",
          "③ 깨끗해진 웨이퍼는 진공을 깨지 않고 바로 스퍼터 챔버로 갑니다. 대기에 닿으면 산화막이 다시 생기기 때문입니다. 클러스터 장비에 프리클린과 증착 챔버를 함께 붙이는 이유입니다."
        ],
        sources: [ { kind: "일반 교과서 내용", note: "프리클린(아르곤 스퍼터 식각) 목적과 방식 — 직접 열어 확인한 자료 없음 [검증 필요]" } ]
      },

      // ── 7 스퍼터 챔버(PM): TM 오른쪽 앞 면이 기준, PM2는 아래에서 통째로 복사 ──
      {
        id: "pm", name: "스퍼터 챔버", en: "Sputter Process Module (PM)",
        parent: null, level: 1,
        shape: "box", size: [5.2, 5.2, 2.6], pos: [6.35, 9.34, 3.5], rotZ: -120,
        material: "metal",
        details: [
          { type: "bolts", face: "top", inset: 0.25 },
          { type: "window", face: "right", area: [0.38, 0.3, 0.62, 0.72] },
          { type: "label-plate", face: "back", area: [0.1, 0.62, 0.34, 0.8] }
        ],
        tag: "PM1",
        label: { no: 7, abbr: "PVD" },
        explode: [0, 8.5, 0], explodeOrder: 5,

        role: "금속 막을 실제로 쌓는 진공 방입니다. 위쪽에 막의 재료로 된 판(타깃)이 있고, 아래쪽 척 위에 웨이퍼가 놓입니다. 아르곤 플라즈마의 이온이 타깃을 때려 떼어 낸 원자가 웨이퍼까지 날아가 쌓입니다. 보통 챔버마다 타깃 재료가 정해져 있어서, 배리어용 챔버와 시드용 챔버처럼 막마다 다른 챔버를 씁니다 [검증 필요].",
        components: [
          { name: "타깃 · 백킹 플레이트", en: "Target · Backing Plate", part: "magnetron", desc: "막의 재료(Ti·Ta·Cu 등)로 만든 판과 그 뒤를 받치는 금속판. 음전압이 걸리고, 뒤에서 물로 식힙니다." },
          { name: "마그네트론 (회전 자석)", en: "Magnetron", part: "magnetron", desc: "타깃 뒤에서 도는 자석 묶음. 전자를 타깃 앞에 가둬 플라즈마를 짙게 만듭니다." },
          { name: "실드 (차폐판)", en: "Shield", desc: "챔버 벽 대신 날아온 원자를 받아 내는 교체용 판. 벽을 깨끗하게 지키고, 쌓인 막은 실드째 바꿉니다." },
          { name: "척 (정전척 · 온도 조절)", en: "Chuck / Pedestal", desc: "웨이퍼를 붙잡고 온도를 맞추는 받침대. 막이 자랄 때 웨이퍼 온도가 막의 결정·응력에 영향을 줍니다 [검증 필요]." },
          { name: "가스 주입구", en: "Gas Inlet", part: "gas", desc: "아르곤(과 반응성 스퍼터링 때 질소)이 들어오는 곳." },
          { name: "크라이오 펌프", en: "Cryo Pump", part: "cryo", desc: "챔버 옆에 붙은 고진공 펌프. 아주 차가운 면에 기체를 얼려 붙잡습니다." },
          { name: "슬릿 밸브 · 리프트 핀", en: "Slit Valve · Lift Pin", desc: "웨이퍼 출입구와 웨이퍼를 올리고 내리는 핀. 동작은 다른 장비 챔버와 같습니다." }
        ],
        principle: [
          "① 진공 + 아르곤: 챔버를 아주 낮은 압력까지 뺀 뒤 아르곤을 조금 넣습니다. 압력이 낮아야 떨어져 나온 원자가 기체와 덜 부딪히고 웨이퍼까지 곧게 날아갑니다([[진공|basics/vacuum.html]]).",
          "② 플라즈마: 타깃에 음전압을 걸면 아르곤이 이온과 전자로 나뉜 [[플라즈마|basics/plasma.html]]가 켜집니다.",
          "③ 스퍼터링: 양이온인 Ar⁺가 음전압이 걸린 타깃 쪽으로 끌려가 부딪히고, 그 충격으로 타깃 원자가 튀어나옵니다. 열로 녹이는 것이 아니라 부딪혀서 떼어 내는 \"물리적\" 방법이라 PVD입니다.",
          "④ 마그네트론: 타깃 뒤 자석이 만든 자기장이 전자를 타깃 앞에 가둡니다. 갇힌 전자가 아르곤과 더 자주 부딪혀 이온이 많아지고, 더 낮은 압력에서도 플라즈마가 유지되며 증착이 빨라집니다. 대신 자기장이 센 곳만 깊게 깎여 레이스트랙(트랙) 모양 홈이 생깁니다.",
          "⑤ 증착: 튀어나온 원자는 대부분 거의 곧게 날아가 웨이퍼에 붙어 막이 됩니다. 그래서 구멍의 윗면·입구에는 잘 쌓이지만 깊은 옆벽·바닥에는 덜 쌓입니다(단차 피복 한계, 입구가 튀어나오는 오버행).",
          "⑥ 반응성 스퍼터링: 아르곤에 질소를 함께 넣으면 Ti 타깃에서 나온 원자가 질소와 반응해 TiN 막이 됩니다. 넣는 기체 비율로 막 조성을 조절합니다."
        ],
        sources: [ SRC_SPUTTER,
          { kind: "일반 교과서 내용", note: "실드·척 온도의 역할, 챔버별 타깃 구성, 오버행 — 직접 열어 확인한 자료 없음 [검증 필요]" } ]
      },
      {
        // 챔버 아래 캐비닛: 척 승강·온도 조절 배관이 들어가는 자리
        id: "pm-frame", name: "스퍼터 챔버 하부 캐비닛", en: "PM Lower Cabinet",
        parent: "pm", level: 1,
        shape: "box", size: [5.6, 6, 3.5], pos: [0, 0.2, -3.5],
        material: "panel-warm",
        details: [
          { type: "warning-label", face: "back", at: [0.85, 0.62] },
          { type: "seam", face: "back", count: 2 },
          { type: "vent", face: "back", area: [0.12, 0.12, 0.88, 0.38] },
          { type: "handle", face: "back" },
          { type: "seam", face: "right", count: 2 },
          { type: "seam", face: "left", count: 2 }
        ]
      },
      {
        // 14 크라이오 펌프: 챔버 옆에 매달린 원통
        id: "cryo", name: "크라이오 펌프", en: "Cryo Pump",
        parent: "pm", level: 1,
        shape: "cylinder", size: [1.7, 1.7, 2.6], pos: [0, 3.6, -1.4],
        material: "metal",
        label: { no: 14, abbr: "CRYO" },

        role: "스퍼터 챔버에 붙은 고진공 펌프입니다. 아주 차갑게 식힌 면에 기체 분자를 얼려 붙잡아(가둬서) 챔버 압력을 아주 낮게 만듭니다. 기체를 밖으로 내보내는 펌프가 아니라 \"모아 두는\" 펌프라서, 많이 모이면 데워서 한꺼번에 내보내는 재생이 필요합니다.",
        components: [
          { name: "냉각 면 (어레이)", en: "Cryo Array", desc: "기체가 얼어붙는 아주 차가운 금속 면. 차가운 정도가 다른 면 여러 장으로 기체 종류별로 붙잡습니다 [검증 필요]." },
          { name: "냉동기 · 압축기", en: "Cold Head · Compressor", desc: "냉각 면을 차갑게 유지하는 장치." },
          { name: "게이트 밸브", en: "Gate Valve", desc: "챔버와 펌프 사이 문. 재생할 때 닫아 챔버와 떼어 놓습니다." }
        ],
        principle: [
          "① 드라이 펌프가 먼저 거친 진공을 만든 뒤 게이트 밸브를 열면, 크라이오 펌프가 남은 기체를 얼려 붙잡아 고진공을 만듭니다([[진공|basics/vacuum.html]]).",
          "② 기름을 쓰지 않아 챔버가 기름 증기로 오염될 걱정이 적습니다 [검증 필요].",
          "③ 붙잡은 기체가 쌓이면 펌프 성능이 떨어지므로 정해진 때에 재생(데워서 내보내기)합니다 [검증 필요].",
          "※ 이게 나빠지면: 바닥 압력이 잘 안 내려가거나 펌프 다운이 느려지고, 남은 수분·산소가 막에 섞여 막질이 나빠질 수 있습니다 [검증 필요]."
        ],
        sources: [ { kind: "일반 교과서 내용", note: "크라이오 펌프 원리·재생 — 직접 열어 확인한 자료 없음 [검증 필요]" } ]
      },
      {
        // 마그네트론·타깃 묶음: 챔버 위 원통 (타깃 + 백킹 플레이트 + 회전 자석 + 냉각수)
        id: "magnetron", name: "타깃 · 마그네트론", en: "Target · Magnetron Assembly",
        parent: "pm", level: 1,
        shape: "cylinder", size: [4.2, 4.2, 1.5], pos: [0, 0, 2.6],
        material: "panel",
        details: [ { type: "bolts", face: "top", count: 12 } ],
        label: { no: 15, abbr: "MAG" },

        role: "챔버 뚜껑 자리에 붙은 \"막 재료 + 자석\" 묶음입니다. 아래쪽(챔버 안쪽)에 타깃이 있고, 타깃 뒤에 백킹 플레이트, 그 뒤 냉각수 속에서 자석 묶음(마그네트론)이 돕니다. 타깃은 깎여 닳는 소모품이라 정해진 때에 바꿉니다.",
        components: [
          { name: "타깃", en: "Target", desc: "막이 될 재료로 만든 판. 이온에 맞아 원자가 떨어져 나가며 조금씩 닳습니다." },
          { name: "백킹 플레이트", en: "Backing Plate", desc: "타깃을 붙여 받치는 판. 전기를 전하고 열을 냉각수 쪽으로 넘깁니다." },
          { name: "회전 자석 (마그네트론)", en: "Rotating Magnet", desc: "타깃 뒤에서 돌며 자기장을 만듭니다. 돌리는 이유는 깎이는 자리를 넓게 펴서 타깃을 고르게 쓰기 위해서입니다 [검증 필요]." },
          { name: "냉각수", en: "Cooling Water", desc: "이온이 때리며 생긴 열을 빼앗아 타깃을 식힙니다." }
        ],
        principle: [
          "① 타깃에 음전압이 걸리면 아르곤 이온이 타깃으로 끌려와 부딪히고, 타깃 원자가 떨어져 나갑니다.",
          "② 자석의 자기장이 전자를 타깃 표면 가까이 가둬 아르곤과 더 많이 부딪히게 합니다 → 이온이 늘어 증착이 빨라지고 더 낮은 압력에서도 플라즈마가 유지됩니다.",
          "③ 자기장이 센 곳만 많이 깎여 레이스트랙 모양 홈이 생깁니다. 자석을 돌려 깎이는 자리를 넓혀도 타깃은 고르게 닳지 않아서, 다 쓰기 전에 바꿉니다 [검증 필요].",
          "※ 이게 나빠지면: 타깃이 깊게 닳으면 증착 속도·두께 균일도가 바뀌고, 냉각이 약하면 타깃이 과열될 수 있습니다. 타깃 표면의 이물이나 들뜬 막은 아크(순간 방전)와 파티클의 원인이 됩니다 [검증 필요]."
        ],
        sources: [ SRC_SPUTTER, { kind: "일반 교과서 내용", note: "자석 회전 이유, 타깃 교체 기준, 아크 원인 — 직접 열어 확인한 자료 없음 [검증 필요]" } ]
      },

      // PM2: 위 스퍼터 챔버를 통째로(자식 포함) 복사 — 예: 시드용 Cu 챔버
      { id: "pm-2", copyOf: "pm", name: "스퍼터 챔버 2", tag: "PM2", pos: [6.35, 16.67, 3.5], rotZ: -60 },

      // ── 12 DC 전원: 오른쪽 캐비닛 ──
      {
        id: "power", name: "DC 전원", en: "DC Power Supply",
        parent: null, level: 1,
        shape: "box", size: [3, 4.2, 6.5], pos: [12.6, 13.5, 0],
        material: "panel",
        details: [
          { type: "seam", face: "front", count: 2, dir: "h" },
          { type: "vent", face: "front", area: [0.15, 0.06, 0.85, 0.2] },
          { type: "seam", face: "right", count: 2 },
          { type: "label-plate", face: "right", area: [0.6, 0.78, 0.88, 0.86] },
          { type: "warning-label", face: "front", at: [0.5, 0.42] }
        ],
        label: { no: 12, abbr: "DC", anchor: "top" },
        explode: [13.5, -6.5, 0], explodeOrder: 6,

        role: "타깃에 음전압을 걸어 플라즈마를 켜고 아르곤 이온을 타깃 쪽으로 끌어당기는 전원입니다. 금속 타깃은 전기가 통해 DC를 씁니다. 절연체 타깃은 표면에 전하가 쌓이므로 RF(고주파) 전원을 씁니다. 웨이퍼 쪽 척에 따로 RF 바이어스를 거는 구성도 있습니다 [검증 필요].",
        components: [
          { name: "DC 전원 장치", en: "DC Generator", desc: "타깃(음극)에 전력을 넣습니다. 전력이 클수록 이온이 많이 때려 증착이 빨라집니다." },
          { name: "아크 감지 · 차단", en: "Arc Handling", desc: "타깃 표면에서 순간 방전(아크)이 생기면 감지해 잠깐 끊었다 다시 켜는 기능 [검증 필요]." },
          { name: "RF 전원 (선택: 절연 타깃·척 바이어스)", en: "RF Generator (option)", desc: "절연체 타깃이나 웨이퍼 쪽 바이어스에 씁니다. 임피던스를 맞추는 매칭 네트워크가 함께 붙습니다." }
        ],
        principle: [
          "① 타깃에 음전압이 걸리면 그 앞에 전기장이 생기고, 아르곤 양이온이 타깃 쪽으로 가속됩니다([[플라즈마|basics/plasma.html]]의 쉬스).",
          "② 전력을 올리면 타깃을 때리는 이온이 많아져 증착이 빨라집니다. 대신 타깃이 뜨거워지고 빨리 닳습니다.",
          "③ DC는 전기가 통하는 타깃에만 됩니다. 절연체 타깃은 양전하가 표면에 쌓여 이온을 밀어내므로, 극을 빠르게 바꾸는 RF를 씁니다.",
          "※ 이게 나빠지면: 전력이 흔들리면 증착 속도와 두께가 흔들리고, 아크가 잦으면 파티클과 막 결함이 늘 수 있습니다 [검증 필요]."
        ],
        sources: [ SRC_SPUTTER, { kind: "일반 교과서 내용", note: "아크 처리, 척 RF 바이어스 구성 — 직접 열어 확인한 자료 없음 [검증 필요]" } ]
      },

      // ── 13 가스 공급부 (Ar · N2) ──
      {
        id: "gas", name: "가스 공급부 (Ar · N₂)", en: "Gas Supply",
        parent: null, level: 1,
        shape: "box", size: [3, 3.2, 5.5], pos: [12.2, 19.5, 0],
        material: "panel",
        details: [
          { type: "vent", face: "front", area: [0.15, 0.7, 0.85, 0.92] },
          { type: "seam", face: "front", count: 2, dir: "h" },
          { type: "seam", face: "right", count: 2 },
          { type: "label-plate", face: "right", area: [0.6, 0.74, 0.88, 0.84] }
        ],
        label: { no: 13, abbr: "GAS", anchor: "top" },
        explode: [18, -11, 0], explodeOrder: 6,

        role: "스퍼터에 쓰는 아르곤과, 반응성 스퍼터링(TiN·TaN 등)에 쓰는 질소를 정해진 양만큼 챔버로 보내는 캐비닛입니다. 각 가스는 밸브·필터·MFC(유량 조절기)를 한 줄로 이은 가스 스틱을 지나갑니다. CVD·ALD처럼 막 재료가 가스로 오는 것이 아니라, 재료는 타깃에서 오고 가스는 플라즈마를 만드는 역할이 주인 것이 다릅니다.",
        components: [
          { name: "아르곤 라인", en: "Ar Line", desc: "스퍼터 가스. 반응하지 않고 무거워 타깃을 때리기 좋습니다." },
          { name: "질소 라인", en: "N₂ Line", desc: "반응성 스퍼터링 때만 엽니다. 타깃 원자와 반응해 질화막을 만듭니다." },
          { name: "MFC · 밸브 · 필터", en: "MFC · Valve · Filter", desc: "유량을 맞추고, 켜고 끄고, 입자를 걸러 냅니다." }
        ],
        principle: [
          "① 아르곤 유량과 펌프 쪽 밸브로 챔버 압력을 맞춥니다. 압력이 높으면 떨어져 나온 원자가 아르곤과 더 많이 부딪혀 흩어지며 도착합니다.",
          "② 반응성 스퍼터링: 아르곤과 질소의 비율로 막의 조성을 맞춥니다. 질소가 많으면 타깃 표면까지 질화되어 증착 속도가 크게 바뀌는 구간이 있어 조절이 까다롭습니다 [검증 필요].",
          "※ 이게 나빠지면: 유량이 흔들리면 압력과 플라즈마가 흔들려 두께·조성이 바뀌고, 가스에 수분·산소가 섞이면 막에 불순물이 들어갑니다 [검증 필요]."
        ],
        sources: [ SRC_SPUTTER, { kind: "일반 교과서 내용", note: "타깃 질화(포이즈닝)로 증착 속도가 바뀌는 구간 — 직접 열어 확인한 자료 없음 [검증 필요]" } ]
      },

      // ── 가스 배관: 가스 공급부 → 스퍼터 챔버 2개 ──
      { id: "gas-line-1", name: "가스 배관 (PM1)", en: "Gas Line to PM1", parent: null, level: 1, shape: "pipe", size: [0.16], pos: [0, 0, 0],
        connects: ["gas", "pm"], material: "pipe",
        path: [[11.3, 18.4, 5.5], [11.3, 18.4, 9.9], [7.3, 18.4, 9.9], [7.3, 9.6, 9.9], [7.3, 9.6, 7.6]] },
      { id: "gas-line-2", name: "가스 배관 (PM2)", en: "Gas Line to PM2", parent: null, level: 1, shape: "pipe", size: [0.16], pos: [0, 0, 0],
        connects: ["gas", "pm-2"], material: "pipe",
        path: [[11.3, 19.1, 5.5], [11.3, 19.1, 10.15], [7.0, 19.1, 10.15], [7.0, 16.4, 10.15], [7.0, 16.4, 7.6]] },

      // ── 드라이 펌프 4대 + 배기 배관: 공용 (위쪽 설명 참고) ──
      ...pumpParts
    ]
  };
})();
