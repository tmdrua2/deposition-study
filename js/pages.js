// =============================================================
// 사이트 전체 페이지 목록 (목차와 검색이 모두 이 목록을 사용)
// 새 페이지를 만들면 여기에 한 줄 추가하세요.
//   section : 어느 묶음에 들어갈지 (아래 SECTIONS의 id)
//   title   : 화면에 보일 제목
//   path    : 사이트 맨 위 폴더 기준 파일 경로
//   keywords: 검색에 걸리게 할 단어들 (영어/한글/약어 모두 적어두면 좋음)
//   short   : (선택) 알약 버튼·장비 목록에 쓸 짧은 이름 (없으면 title 사용)
//   desc    : (선택) 장비 목록에서 이름 아래 회색으로 보일 한글 설명
// =============================================================

// en  : 제목 위 작은 영문 라벨, 메인 카드의 영문 제목
// desc: 메인 카드의 한글 설명
const SECTIONS = [
  // 2026-12-12 정비 가이드 개편: 사이트의 첫 문 = 정비
  { id: "guide",     title: "정비 가이드", en: "Field Guide",
    desc: "증상으로 점검 순서 찾기, PM 체크리스트, 서비스 리포트" },
  { id: "basics",    title: "기초",        en: "Fundamentals",
    desc: "진공, 플라즈마, 박막이 자라는 원리" },
  { id: "process",   title: "8대 공정",    en: "Eight Major Processes",
    desc: "웨이퍼 제조부터 패키징까지, 그리고 증착의 역할" },
  { id: "equipment", title: "공정·장비",   en: "Process & Equipment",
    desc: "증착 방식별 원리, 장비 구성, 공정변수와 문제 해결" },
  { id: "companies", title: "회사",        en: "Companies",
    desc: "해외·국내 증착 장비사 정리" },
  { id: "lab",       title: "내 실습 기록", en: "Lab Notes",
    desc: "직접 해본 공정과 배운 점" },
];

const PAGES = [
  // 정비 가이드 (2026-12-12)
  { section: "guide", title: "증상으로 찾기", path: "guide/index.html",
    keywords: "정비 가이드 field guide 증상 트러블슈팅 troubleshooting 점검 cs 엔지니어 파티클 아킹 균일도 두께 진공 리크" },
  { section: "guide", title: "정비 시뮬레이션: 진공이 안 잡힐 때", path: "guide/sim-pvd-vacuum.html",
    keywords: "시뮬레이션 simulation 진공 바닥 압력 베이스 압력 도달 압력 base pressure 펌프 다운 pumpdown 리크 leak 헬륨 누설 검사 압력 상승률 rate of rise 크라이오 cryo 재생 오링 pvd" },
  { section: "guide", title: "정비 시뮬레이션: 아크가 잦아질 때", path: "guide/sim-pvd-arc.html",
    keywords: "시뮬레이션 simulation 아크 아킹 arc arcing 플라즈마 불안정 파티클 particle 타깃 target 노듈 nodule 실드 shield 번인 burn-in dc 전원 power supply 스퍼터 pvd" },
  { section: "guide", title: "정비 시뮬레이션: 두께 균일도가 나빠질 때", path: "guide/sim-pvd-unif.html",
    keywords: "시뮬레이션 simulation 균일도 uniformity 두께 thickness 두께 지도 map 49점 1시그마 쏠림 마그넷 마그네트론 magnetron 회전 rpm 벨트 타깃 침식 erosion 스퍼터 pvd" },
  { section: "guide", title: "정비 시뮬레이션: 웨이퍼가 척에서 안 떨어질 때", path: "guide/sim-pvd-dechuck.html",
    keywords: "시뮬레이션 simulation 디척 dechuck 척 chuck 정전척 esc 웨이퍼 붙음 sticking 리프트 핀 lift pin 과전류 이송 transfer 로봇 잔류 전하 헬륨 helium 세정 스퍼터 pvd" },
  { section: "guide", title: "정비 시뮬레이션: 증착 속도가 떨어질 때 (PECVD)", path: "guide/sim-pecvd-rate.html",
    keywords: "시뮬레이션 simulation pecvd cvd 증착 속도 deposition rate 증착률 rf 반사 전력 reflected power 정합기 매칭 matcher 샤워헤드 showerhead 분말 powder 막힘 rps nf3 세정 clean 시즈닝 seasoning 스로틀" },
  { section: "guide", title: "정비 시뮬레이션: 사이클당 성장이 떨어질 때 (ALD)", path: "guide/sim-ald-gpc.html",
    keywords: "시뮬레이션 simulation ald 원자층 증착 사이클당 성장 gpc growth per cycle 두께 얇음 ald 밸브 valve 응답 response 다이어프램 펄스 pulse 전구체 precursor 캐니스터 canister 용기 temahf hfo2 퍼지 purge 히터 자켓" },
  { section: "guide", title: "정비 시뮬레이션: 파티클이 늘어날 때 (PECVD)", path: "guide/sim-pecvd-particle.html",
    keywords: "시뮬레이션 simulation pecvd 파티클 particle adder 이물 오염 flake 플레이크 막 벗겨짐 실드 shield 챔버 벽 rps 원격 플라즈마 remote plasma nf3 세정 clean 습식 세정 wet clean 점화 시즈닝 seasoning" },
  { section: "guide", title: "정비 시뮬레이션: 두께가 두꺼워지고 쏠릴 때 (ALD)", path: "guide/sim-ald-purge.html",
    keywords: "시뮬레이션 simulation ald 원자층 증착 사이클당 성장 gpc 두께 두꺼움 증가 쏠림 균일도 uniformity 퍼지 purge n2 질소 mfc 유량계 유량 flow 필터 filter 가스 박스 cvd 자기 제한 self-limiting" },
  { section: "guide", title: "정비 시뮬레이션: 웨이퍼 반송이 멈출 때 (반송 공통)", path: "guide/sim-pvd-slit.html",
    keywords: "시뮬레이션 simulation 반송 이송 transfer 로봇 robot 슬릿 밸브 slit valve 열림 시간 초과 timeout 알람 alarm 공압 cda 실린더 cylinder 위치 센서 sensor reed 리드 스위치 솔레노이드 loto tm 트랜스퍼 모듈" },
  { section: "guide", title: "정비 시뮬레이션: 로드락 펌프 다운이 느릴 때 (반송 공통)", path: "guide/sim-pvd-ll.html",
    keywords: "시뮬레이션 simulation 로드락 load lock ll 펌프 다운 pump down 느림 처리량 throughput 압력 상승률 rate of rise ror 누설 leak 오링 o-ring 실링 seal 뚜껑 lid 섬유 와이퍼 벤트 vent 질소 n2 게이지 gauge" },
  { section: "guide", title: "정비 시뮬레이션: 냉각수 유량 알람이 뜰 때 (PVD)", path: "guide/sim-pvd-cooling.html",
    keywords: "시뮬레이션 simulation 냉각수 cooling water pcw 유량 flow 알람 alarm 유량 스위치 flow switch 유량계 로터미터 rotameter 스트레이너 strainer 거름망 막힘 녹 scale 칠러 chiller 마그네트론 magnetron 타깃 target 볼 밸브 ball valve loto" },
  { section: "guide", title: "정비 시뮬레이션: 전구체 잔량 알람이 뜰 때 (ALD)", path: "guide/sim-ald-canister.html",
    keywords: "시뮬레이션 simulation ald 전구체 precursor 원료 source 용기 canister ampoule 앰플 잔량 level low 알람 교체 replacement temahf 하프늄 vcr 개스킷 gasket 이음 fitting 사이클 퍼지 cycle purge 헬륨 누설 leak test msds 보호구 히터 heater 증기압" },
  { section: "guide", title: "정비 시뮬레이션: 크라이오 펌프 온도가 오를 때 (PVD)", path: "guide/sim-pvd-cryo.html",
    keywords: "시뮬레이션 simulation pvd 크라이오 cryo cryopump 펌프 2단 온도 2nd stage 포화 saturation 재생 regeneration regen 상승률 rate of rise ror 릴리프 밸브 relief valve 오링 o-ring 누설 leak 베이스 압력 base pressure 압축기 compressor 헬륨" },
  { section: "guide", title: "정비 시뮬레이션: 타깃 수명이 다 됐을 때 (PVD)", path: "guide/sim-pvd-target.html",
    keywords: "시뮬레이션 simulation pvd 타깃 target 교체 replacement 수명 life kwh 침식 erosion 레이스트랙 racetrack 남은 두께 실드 shield 번인 burn-in 아크 arc 다크 스페이스 dark space 간격 토크 torque 증착 속도 deposition rate 마그네트론" },
  { section: "guide", title: "정비 시뮬레이션: 챔버 압력이 흔들릴 때 (PECVD)", path: "guide/sim-pecvd-pressure.html",
    keywords: "시뮬레이션 simulation pecvd 압력 pressure 흔들림 출렁임 헌팅 hunting 불안정 스로틀 밸브 throttle valve 버터플라이 butterfly 개도 position 자동 학습 learn 압력계 마노미터 manometer baratron 영점 zero 배기관 포어라인 foreline 가루 부산물 powder 균일도" },
  { section: "guide", title: "정비 시뮬레이션: 후면 헬륨 누설 알람이 뜰 때 (PVD)", path: "guide/sim-pvd-he.html",
    keywords: "시뮬레이션 simulation pvd 후면 헬륨 backside helium he 누설 leak 유량 flow sccm 정전척 esc electrostatic chuck 척 실링 띠 seal band 웨이퍼 깨짐 broken wafer 조각 chip 긁힘 scratch 웨이퍼 온도 저항 균일도" },
  { section: "guide", title: "정비 시뮬레이션: 히터 온도가 튈 때 (PECVD)", path: "guide/sim-pecvd-heater.html",
    keywords: "시뮬레이션 simulation pecvd 히터 heater 온도 temperature 튐 흔들림 불안정 열전대 thermocouple tc k형 커넥터 connector 접촉 불량 산화 변색 그을음 배선 wiring 히터 출력 output 제어 두께 편차 서셉터" },
  { section: "guide", title: "정비 시뮬레이션: 배관 히터가 식었을 때 (ALD)", path: "guide/sim-ald-lineheater.html",
    keywords: "시뮬레이션 simulation ald 전구체 precursor 배관 line 히터 heater 자켓 jacket 히팅 테이프 heating tape 구역 zone 온도 temperature 맺힘 응축 condensation 콜드 스팟 cold spot 파티클 particle vcr 이음 덮개 boot 누설 leak 헬륨 퍼지 purge temahf" },
  { section: "guide", title: "정비 시뮬레이션: 전원이 인터록으로 안 켜질 때 (PVD)", path: "guide/sim-pvd-interlock.html",
    keywords: "시뮬레이션 simulation pvd 인터록 interlock 안전 safety 리드 lid 스위치 switch 브래킷 bracket 액추에이터 actuator dc 전원 power supply 출력 output 안 켜짐 우회 bypass 점퍼 jumper 동작 시험 실드 교체" },
  { section: "guide", title: "정비 시뮬레이션: 반사 전력이 서서히 오를 때 (PECVD)", path: "guide/sim-pecvd-rfconn.html",
    keywords: "시뮬레이션 simulation pecvd rf 반사 전력 reflected power 반사파 정방향 forward 정합기 matcher match 커넥터 connector n형 hn 7/16 결합 너트 풀림 과열 overheat 탄 냄새 burn 변색 그을음 케이블 cable 13.56 mhz 증착 속도" },
  { section: "guide", title: "정비 시뮬레이션: 압축 공기 압력이 낮아 밸브가 느릴 때 (PVD)", path: "guide/sim-pvd-cda.html",
    keywords: "시뮬레이션 simulation pvd 압축 공기 cda compressed air 공압 pneumatic 압력 pressure mpa 레귤레이터 regulator 필터 filter 요소 element 보울 bowl 물 water 배수 drain 슬릿 밸브 slit valve 게이트 밸브 gate valve 열림 시간 timeout 느림" },
  { section: "guide", title: "정비 시뮬레이션: 배기 트랩이 막혀 압력이 안 내려갈 때 (ALD)", path: "guide/sim-ald-trap.html",
    keywords: "시뮬레이션 simulation ald 배기 exhaust 트랩 trap 막힘 clog 가루 powder 부산물 byproduct 기본 압력 base pressure 펌프 다운 pump down 느림 tma h2o al2o3 퍼지 purge 배기관 foreline 세척 clean 원판 baffle" },
  { section: "guide", title: "정비 시뮬레이션: 리프트 핀이 걸려 웨이퍼가 기울 때 (PECVD)", path: "guide/sim-pecvd-liftpin.html",
    keywords: "시뮬레이션 simulation pecvd 리프트 핀 lift pin 웨이퍼 wafer 기울어짐 tilt 반송 transfer 로봇 robot 재시도 retry 중심 차이 offset awc 히터 heater 세라믹 ceramic 증착물 deposit 걸림 sticking 핀 구멍 높이 게이지" },
  { section: "guide", title: "정비 시뮬레이션: 이온 게이지 값만 나쁘게 나올 때 (PVD)", path: "guide/sim-pvd-iongauge.html",
    keywords: "시뮬레이션 simulation pvd 이온 게이지 ion gauge 진공 게이지 vacuum gauge 기본 압력 base pressure 오염 contamination 금속막 coating 그리드 grid 필라멘트 filament 디가스 degas 교체 replace torr 크라이오 cryo 누설 leak" },
  { section: "guide", title: "정비 시뮬레이션: 게이트 밸브를 닫아도 벤트 때 크라이오가 데워질 때 (PVD)", path: "guide/sim-pvd-gateseal.html",
    keywords: "시뮬레이션 simulation pvd 게이트 밸브 gate valve 오링 o-ring oring 밀봉 seal 굳음 hardening 갈라짐 crack 크라이오 cryo 온도 temperature 벤트 vent 누설 leak 재생 regen 바이톤 viton" },
  { section: "guide", title: "정비 시뮬레이션: 실레인 유량이 설정값에 못 미칠 때 (PECVD)", path: "guide/sim-pecvd-mfc.html",
    keywords: "시뮬레이션 simulation pecvd 실레인 silane sih4 유량 flow sccm mfc 질량 유량 제어기 mass flow controller 밸브 열림 valve 필터 filter 가스켓 gasket vcr 막힘 clog 가루 powder 굴절률 refractive index ri 산화막 oxide 실린더 cylinder 퍼지 purge" },
  { section: "guide", title: "정비 시뮬레이션: 압력계 영점이 어긋나 두께가 흔들릴 때 (ALD)", path: "guide/sim-ald-cmzero.html",
    keywords: "시뮬레이션 simulation ald 압력계 pressure gauge 커패시턴스 마노미터 capacitance manometer cm 바라트론 baratron 영점 zero offset drift 다이어프램 diaphragm 부산물 deposit 두께 편차 thickness 바닥 압력 base pressure 기준 게이지 reference" },
  { section: "guide", title: "정비 시뮬레이션: 챔버 벤트가 느려질 때 (PVD)", path: "guide/sim-pvd-vent.html",
    keywords: "시뮬레이션 simulation pvd 벤트 vent 대기압 atmosphere 질소 n2 디퓨저 diffuser 소결 sintered 필터 filter 막힘 clog 벤트 시간 vent time 파티클 particle kf 클램프 clamp 오링 o-ring" },
  { section: "guide", title: "정비 시뮬레이션: 접지 스트랩이 끊겨 플라즈마가 흔들릴 때 (PECVD)", path: "guide/sim-pecvd-gndstrap.html",
    keywords: "시뮬레이션 simulation pecvd 접지 스트랩 ground strap 편조 braid 구리 copper 히터 heater susceptor 반사 전력 reflected power rf 불안정 unstable 정합기 match 깜빡임 flicker 접지 저항 ground resistance 두께 편차 uniformity" },
  { section: "guide", title: "정비 시뮬레이션: 오존 농도가 떨어져 성장이 줄 때 (ALD)", path: "guide/sim-ald-ozone.html",
    keywords: "시뮬레이션 simulation ald 오존 ozone o3 오존 발생기 ozone generator 농도 concentration 냉각수 cooling water pcw 유량 flow 스트레이너 strainer y strainer 망 screen 녹 rust 앙금 scale 사이클당 성장 gpc al2o3 tma 가스켓 gasket" },
  { section: "guide", title: "정비 시뮬레이션: 디개스 램프가 나가 막 저항이 오를 때 (PVD)", path: "guide/sim-pvd-degas.html",
    keywords: "시뮬레이션 simulation pvd 디개스 degas 램프 lamp 할로겐 halogen 필라멘트 filament 석영관 quartz 웨이퍼 온도 wafer temperature 수분 moisture outgassing 면저항 sheet resistance rs 압력 튐 pressure spike 퓨즈 fuse" },
  { section: "guide", title: "정비 시뮬레이션: 정합기 커플링이 헛돌아 튜닝이 안 될 때 (PECVD)", path: "guide/sim-pecvd-tunecap.html",
    keywords: "시뮬레이션 simulation pecvd 정합기 match matcher 튜닝 tune 로드 load 진공 가변 커패시터 vacuum variable capacitor 커플링 coupling 모터 motor 고정 나사 set screw 반사 전력 reflected power 정합 실패 match fail 위치 position" },
  { section: "guide", title: "정비 시뮬레이션: 퍼지 N₂ 정제기 수명이 다해 막이 무를 때 (ALD)", path: "guide/sim-ald-purifier.html",
    keywords: "시뮬레이션 simulation ald 정제기 purifier getter 게터 퍼지 purge n2 질소 nitrogen 수분 moisture 산소 oxygen 불순물 impurity 식각 속도 wet etch rate wer 굴절률 refractive index 막질 film quality vcr 가스켓 gasket 누설 leak" },
  { section: "guide", title: "정비 시뮬레이션: 끝점 검출 창이 흐려 세정이 끝나지 않을 때 (PECVD)", path: "guide/sim-pecvd-epd.html",
    keywords: "시뮬레이션 simulation pecvd 끝점 검출 endpoint detection epd oes 광학 방출 분광 optical emission 석영 창 quartz window 뷰포트 viewport 세정 clean nf3 원격 플라즈마 rps 시간 초과 timeout 광섬유 fiber 오링 o-ring" },
  { section: "guide", title: "정비 시뮬레이션: 히터 열전대가 떠서 온도가 흔들릴 때 (ALD)", path: "guide/sim-ald-heatertc.html",
    keywords: "시뮬레이션 simulation ald 히터 heater 열전대 thermocouple tc k형 온도 흔들림 temperature 편차 deviation 균일도 uniformity 커넥터 connector 피복 sheath pid" },
  { section: "guide", title: "정비 시뮬레이션: 원격 플라즈마 냉각수 거름망이 막혀 세정이 멈출 때 (PECVD)", path: "guide/sim-pecvd-rpswater.html",
    keywords: "시뮬레이션 simulation pecvd rps 원격 플라즈마 remote plasma 냉각수 cooling water pcw 유량 flow 거름망 스트레이너 strainer 필터 filter 물때 scale 세정 clean 과열 overheat" },
  { section: "guide", title: "정비 시뮬레이션: 클램프 링에 막이 쌓여 가장자리가 얇아질 때 (PVD)", path: "guide/sim-pvd-clamp.html",
    keywords: "시뮬레이션 simulation pvd 스퍼터 sputter 클램프 링 clamp ring 가장자리 edge 두께 thickness 그늘 shadow 막 deposit 들뜸 flake 파티클 particle 시즈닝" },
  { section: "guide", title: "정비 시뮬레이션: 셔터 디스크에 막이 쌓여 제자리로 못 돌아올 때 (PVD)", path: "guide/sim-pvd-shutter.html",
    keywords: "시뮬레이션 simulation 셔터 shutter 디스크 disk 셔터 디스크 예비 방전 버닝 burn-in 페이스팅 pasting 제자리 home 시간 초과 timeout 토크 torque 보관 자리 garage 막 쌓임 반입" },
  { section: "guide", title: "정비 시뮬레이션: 타깃 전원 케이블 커넥터가 헐거워 증착 속도가 흔들릴 때 (PVD)", path: "guide/sim-pvd-hvconn.html",
    keywords: "시뮬레이션 simulation pvd 커넥터 connector 전원 케이블 power cable DC 타깃 전압 target voltage 출렁임 ripple 증착 속도 deposition rate 두께 균일도 thickness 접촉 저항 contact resistance 그을림 burn 열화상 thermal 토크 torque" },
  { section: "guide", title: "정비 시뮬레이션: 원료 밸브가 새어 막이 두꺼워질 때 (ALD)", path: "guide/sim-ald-valve.html",
    keywords: "시뮬레이션 simulation ald 원료 밸브 valve 다이어프램 diaphragm 리크바이 leak-by 새는 누설 TMA Al2O3 사이클당 성장 gpc 두께 파티클 가루 VCR 개스킷" },
  { section: "guide", title: "정비 시뮬레이션: 샤워헤드 구멍이 막혀 가운데가 얇아질 때 (ALD)", path: "guide/sim-ald-showerhead.html",
    keywords: "시뮬레이션 simulation ald 샤워헤드 showerhead 면판 faceplate 구멍 막힘 clog 가운데 center 얇음 두께 균일도 uniformity 두께 지도 thickness map 시즈닝 seasoning 핀 게이지 pin gauge Al2O3" },
  { section: "guide", title: "정비 시뮬레이션: 솔레노이드 배기 소음기가 막혀 원료 밸브가 늦게 닫힐 때 (ALD)", path: "guide/sim-ald-solenoid.html",
    keywords: "시뮬레이션 simulation ald 솔레노이드 solenoid 소음기 silencer muffler 배기 exhaust 공압 pneumatic 밸브 응답 valve response 닫힘 시간 close time 사이클당 성장 gpc TMA 압축 공기 CDA" },
  { section: "guide", title: "정비 시뮬레이션: RF 발생기 냉각 팬과 필터가 막혀 출력이 줄 때 (PECVD)", path: "guide/sim-pecvd-rfgen.html",
    keywords: "시뮬레이션 simulation pecvd rf 발생기 generator 전원 출력 제한 폴드백 foldback 과열 overtemp 냉각 팬 fan 필터 filter 먼지 공랭 반사 전력 13.56" },
  { section: "guide", title: "정비 시뮬레이션: 드라이 펌프 퍼지 질소 유량계가 막혀 펌프가 뜨거워질 때 (PECVD)", path: "guide/sim-pecvd-purgen2.html",
    keywords: "시뮬레이션 simulation 드라이 펌프 dry pump 퍼지 purge 질소 N2 유량계 flowmeter 로터미터 rotameter 뜨개 float 펌프 온도 과열 가루 powder 실레인 배기 exhaust" },
  { section: "guide", title: "정비 시뮬레이션: 받침대 승강 벨로우즈에 금이 가 공기가 샐 때 (PECVD)", path: "guide/sim-pecvd-bellows.html",
    keywords: "시뮬레이션 simulation pecvd 벨로우즈 bellows 승강 lift 받침대 pedestal 누설 leak 압력 상승률 rate of rise ror 헬륨 helium 균열 crack 피로 fatigue O링 o-ring" },
  { section: "guide", title: "정비 시뮬레이션: 반송 로봇 블레이드 패드가 닳아 웨이퍼가 밀릴 때 (반송)", path: "guide/sim-pvd-blade.html",
    keywords: "시뮬레이션 simulation 반송 transfer 로봇 robot 블레이드 blade 엔드 이펙터 end effector 패드 pad 마찰 미끄러짐 slip 웨이퍼 어긋남 offset 중심 센터링 긁힘 스크래치 티칭" },
  { section: "guide", title: "정비 시뮬레이션: 로드락 매핑 센서가 흐려져 웨이퍼를 못 셀 때 (반송)", path: "guide/sim-pvd-mapsensor.html",
    keywords: "시뮬레이션 simulation 로드락 load lock 매핑 mapping 웨이퍼 카운트 슬롯 slot 광센서 sensor 렌즈 lens 투광 수광 신호 카세트 cassette 로트 정지 크로스 슬롯" },
  { section: "guide", title: "PM 체크리스트", path: "guide/pm.html",
    keywords: "pm preventive maintenance 예방정비 체크리스트 checklist loto 안전 정비" },
  { section: "guide", title: "서비스 리포트 작성기", path: "guide/report.html",
    keywords: "service report 서비스 리포트 보고서 작성 cs 보고" },
  // 기초
  { section: "basics", title: "진공", path: "basics/vacuum.html",
    keywords: "vacuum 진공 펌프 압력 mean free path 평균자유행로 torr pa" },
  { section: "basics", title: "플라즈마", path: "basics/plasma.html",
    keywords: "plasma 플라즈마 rf dc 이온 전자 sheath 쉬스" },
  { section: "basics", title: "박막 성장 원리", path: "basics/thin-film-growth.html",
    keywords: "thin film growth 박막 성장 핵생성 nucleation 흡착 확산 step coverage" },

  // 8대 공정 한 페이지 요약 (2026-12-02)
  { section: "process", title: "반도체 8대 공정", path: "process/index.html",
    keywords: "8대 공정 반도체 공정 eight major processes 웨이퍼 제조 산화 oxidation 포토 photo 노광 식각 etch 증착 deposition 이온주입 implant 금속 배선 metallization cmp eds 전기 검사 프로버 테스터 패키징 packaging 본더 몰딩 전공정 후공정" },

  // 공정·장비
  { section: "equipment", title: "PVD (물리 기상 증착)", short: "PVD", desc: "물리 기상 증착", path: "equipment/pvd.html",
    keywords: "pvd sputter sputtering 스퍼터 스퍼터링 증발 evaporation target 타깃 타겟 물리기상증착 마그네트론 magnetron 장비 분해 크라이오 펌프 디개스 프리클린" },
  // PVD 섹션 하위 페이지 (hidden: 검색에만) — 1부(2026-12-02): 원리·장비 구성·공정 흐름
  { section: "equipment", title: "PVD 원리 (스퍼터링·마그네트론·스텝 커버리지·반응성 스퍼터링)", path: "equipment/pvd/principle.html", hidden: true,
    keywords: "pvd 원리 스퍼터링 sputtering 아르곤 argon 플라즈마 이온 타깃 마그네트론 magnetron 레이스트랙 racetrack 침식 직진성 스텝 커버리지 step coverage 오버행 overhang 반응성 스퍼터링 reactive tin 질소 ald cvd 비교" },
  { section: "equipment", title: "PVD 장비 구성 (타깃·마그네트론·실드·척·가스·전원·크라이오 펌프)", path: "equipment/pvd/hardware.html", hidden: true,
    keywords: "pvd 장비 구성 타깃 백킹 플레이트 마그네트론 회전 자석 실드 shield 척 정전척 esc 온도 가스 ar n2 mfc dc rf 전원 크라이오 펌프 cryo pump 재생 클러스터 cluster tm 디개스 프리클린" },
  { section: "equipment", title: "PVD 공정 흐름 (반입·디개스·프리클린·배리어·시드·반출)", path: "equipment/pvd/flow.html", hidden: true,
    keywords: "pvd 공정 흐름 반입 디개스 degas 프리클린 preclean 배리어 barrier 라이너 liner tan ta ti tin 시드 seed 구리 cu 텅스텐 w 플러그 콘택 다마신 damascene 전기도금 ecd 반출" },
  // PVD 2부 (2026-12-03)
  { section: "equipment", title: "PVD 공정변수 (전력·압력·온도·질소 비율·거리·바이어스)", path: "equipment/pvd/parameters.html", hidden: true,
    keywords: "pvd 공정변수 parameter 전력 power 압력 pressure 아르곤 온도 temperature 결정립 grain 비저항 resistivity 응력 stress 질소 포이즈닝 poisoning 히스테리시스 hysteresis 거리 자석 회전 타깃 수명 균일도 uniformity 바이어스 bias 바닥 피복 실습" },
  { section: "equipment", title: "PVD 문제와 점검 (네 칸 점검 틀·점검 게임)", path: "equipment/pvd/troubleshooting.html", hidden: true,
    keywords: "pvd 문제 점검 troubleshooting cs 증착 속도 두께 균일도 파티클 particle 아크 arc 노듈 비저항 막 들뜸 바닥 피복 오버행 실드 교체 타깃 교체 크라이오 재생 pm" },
  { section: "equipment", title: "PVD 면접 질문 (카드 연습)", path: "equipment/pvd/interview.html", hidden: true,
    keywords: "pvd 면접 interview 질문 스퍼터링 원리 마그네트론 cvd ald 차이 배리어 시드 포이즈닝 균일도 파티클 아크 크라이오 cs" },
  { section: "equipment", title: "PVD 출처 · [검증 필요] 모음", path: "equipment/pvd/sources.html", hidden: true,
    keywords: "pvd 출처 sources 참고 자료 검증 필요 위키백과" },
  // PECVD: 장비 분해 페이지 (예전 cvd-pecvd.html은 이 페이지로 옮겼다는 안내만 남김)
  { section: "equipment", title: "PECVD 장비 (플라즈마 화학 기상 증착)", short: "PECVD", desc: "플라즈마 화학 기상 증착", path: "equipment/pecvd.html",
    keywords: "pecvd cvd 화학기상증착 플라즈마 plasma 장비 분해 공정 챔버 샤워헤드 showerhead efem 로드락 트랜스퍼 rps 시즈닝" },
  // PECVD 섹션 하위 페이지 (hidden: 목차·메뉴엔 안 보이고 검색에만. 목록·이전/다음은 js/sections.js)
  { section: "equipment", title: "PECVD 원리 (플라즈마 분해·라디칼·막 성장)", path: "equipment/pecvd/principle.html", hidden: true,
    keywords: "pecvd 원리 플라즈마 라디칼 radical 전자 충돌 분해 흡착 탈착 막 성장 저온 열 예산 질화막 산화막 sih4 nh3 n2o teos sin sio2 ccp" },
  { section: "equipment", title: "PECVD 장비 구성 (가스·RF·배기·웨이퍼 계통도)", path: "equipment/pecvd/hardware.html", hidden: true,
    keywords: "pecvd 장비 구성 계통도 가스 박스 mfc 가스 라인 샤워헤드 rf 제너레이터 매칭 히터 서셉터 펌핑 링 스로틀 밸브 포어라인 드라이 펌프 스크러버 foup efem 로드락 ll tm pm" },
  { section: "equipment", title: "PECVD 공정 흐름 (웨이퍼 이동·레시피 단계·세정·시즈닝)", path: "equipment/pecvd/flow.html", hidden: true,
    keywords: "pecvd 공정 흐름 웨이퍼 이동 경로 atm 로봇 얼라이너 펌핑 벤트 냉각 레시피 리프트 핀 안정화 퍼지 rps nf3 세정 클리닝 시즈닝 seasoning" },
  { section: "equipment", title: "PECVD 공정변수 (온도·압력·RF 전력·가스 비율·간격)", path: "equipment/pecvd/parameters.html", hidden: true,
    keywords: "pecvd 공정변수 파라미터 parameter 히터 온도 압력 rf 전력 가스 비율 간격 증착 속도 균일도 응력 굴절률 수소 doe" },
  { section: "equipment", title: "PECVD 문제와 점검 (네 칸 점검 틀·점검 게임)", path: "equipment/pecvd/troubleshooting.html", hidden: true,
    keywords: "pecvd 문제 점검 트러블슈팅 troubleshooting 두께 균일도 파티클 플라즈마 아킹 반사 전력 막질 cs 엔지니어 점검 게임 계통도 예방 pm 포인트" },
  { section: "equipment", title: "PECVD 면접 질문 (카드 연습)", path: "equipment/pecvd/interview.html", hidden: true,
    keywords: "pecvd 면접 질문 interview 카드 연습 모범 답변 cs 엔지니어 30초 원리 장비 공정" },
  { section: "equipment", title: "PECVD 출처 · [검증 필요] 모음", path: "equipment/pecvd/sources.html", hidden: true,
    keywords: "pecvd 출처 sources 특허 patent 교과서 검증 필요 참고 자료" },
  { section: "equipment", title: "ALD (원자층 증착)", short: "ALD", desc: "원자층 증착", path: "equipment/ald.html",
    keywords: "ald atomic layer deposition 원자층 self-limiting 자기제한 purge 퍼지 전구체 precursor 반응 기체 사이클 ald 밸브 가열 peald 플라즈마 ald 장비 분해" },
  // ALD 섹션 하위 페이지 (hidden: 검색에만)
  { section: "equipment", title: "ALD 원리 (자기제한 반응·4단계 사이클·온도 창)", path: "equipment/ald/principle.html", hidden: true,
    keywords: "ald 원리 자기제한 self-limiting 포화 사이클 전구체 퍼지 반응 기체 온도 창 ald window 단차 피복 conformal pecvd 비교 tma al2o3 시뮬레이션 표면 빈자리 퍼지 부족 파티클 알갱이 응축 분해 이탈" },
  { section: "equipment", title: "ALD 장비 구성 (모듈 역할·매엽식·배치식·공간 분할)", path: "equipment/ald/hardware.html", hidden: true,
    keywords: "ald 장비 구성 공정 챔버 ald 밸브 전구체 공급부 캐니스터 반응 기체 퍼지 peald 펌프 매엽식 배치식 batch spatial 공간 분할" },
  { section: "equipment", title: "ALD 공정 흐름 (투입·가열·사이클 반복·퍼지·반출)", path: "equipment/ald/flow.html", hidden: true,
    keywords: "ald 공정 흐름 웨이퍼 투입 가열 안정화 사이클 반복 퍼지 배출 반출 레시피 웨이퍼 경로 foup efem 로드락 tm 밸브 시간표 펄스" },
  { section: "equipment", title: "ALD 공정변수 (펄스 시간·퍼지 시간·온도·전구체 공급량)", path: "equipment/ald/parameters.html", hidden: true,
    keywords: "ald 공정변수 펄스 시간 pulse 퍼지 시간 purge 온도 전구체 공급량 dose 사이클당 성장 gpc 포화" },
  { section: "equipment", title: "ALD 문제와 점검 (네 칸 점검 틀·점검 게임)", path: "equipment/ald/troubleshooting.html", hidden: true,
    keywords: "ald 문제 점검 troubleshooting 두께 불균일 파티클 증착 속도 높음 퍼지 부족 전구체 소진 온도 저하 배관 막힘 응축 콜드 스팟 밸브 응답 cs 엔지니어 점검 게임" },
  { section: "equipment", title: "ALD 면접 질문 (카드 연습)", path: "equipment/ald/interview.html", hidden: true,
    keywords: "ald 면접 질문 interview 카드 자기 제한 ald pecvd 비교 퍼지 부족 단점 온도 창 한 층 cs 파티클" },
  { section: "equipment", title: "ALD 출처 · [검증 필요] 모음", path: "equipment/ald/sources.html", hidden: true,
    keywords: "ald 출처 sources 참고 자료 검증 필요 리뷰 논문 위키백과" },
  { section: "equipment", title: "Epi (에피택시)", short: "Epi", desc: "에피택시", path: "equipment/epi.html",
    keywords: "epi epitaxy 에피택시 에피 단결정 sige" },
  { section: "equipment", title: "ECD (전기도금)", short: "ECD", desc: "전기도금", path: "equipment/ecd.html",
    keywords: "ecd electroplating 전기도금 구리 cu 도금 seed 시드 damascene" },

  // 회사
  { section: "companies", title: "증착 장비사 목록", path: "companies/index.html",
    keywords: "회사 장비사 해외 국내 company" },

  // 실습 기록
  { section: "lab", title: "내 실습 기록", path: "lab/index.html",
    keywords: "실습 기록 lab note 일지" },
];

// =============================================================
// 장비 섹션 하위 페이지 목록 + 완성 여부 (모든 페이지가 pages.js를 읽으므로 여기 둠)
//   ready: true  = 그 섹션 페이지를 다 채움 → 오른쪽 위 메뉴(☰)의 "N개 섹션 중 M개 완성"과 상태,
//                  장비 페이지 섹션 카드, 하위 페이지 진행 표시·이전/다음이 모두 자동으로 바뀐다
//   card       = 완성된 섹션의 장비 페이지 카드 아래 한 줄 (준비 중이면 "준비 중")
// 쓰는 곳: js/main.js(메뉴), js/sections.js(진행 표시·이전/다음·카드)
// =============================================================
const EQUIP_SECTIONS = {
  // 기초 3페이지 (2026-12-01 시뮬레이션 개편): 장비 하위 페이지와 같은 머리말 진행 표시·이전/다음을 쓰려고 같은 모양으로 둠
  //   homeLabel = 이전/다음 가운데 버튼 글자, crumb = 브레드크럼 가운데 이름 (장비가 아니라서 "○○ 장비"로 쓰지 않음)
  basics: {
    name: "기초",
    home: "index.html#basics",
    homeLabel: "목차의 기초로",
    crumb: "기초",
    folder: "basics/",
    list: [
      { id: "vacuum",            title: "진공",      en: "Vacuum",           ready: true },
      { id: "plasma",            title: "플라즈마",   en: "Plasma",           ready: true },
      { id: "thin-film-growth",  title: "박막 성장",  en: "Thin-film Growth", ready: true },
    ],
  },
  pecvd: {
    name: "PECVD",
    home: "equipment/pecvd.html",      // 사이트 맨 위 기준 경로
    folder: "equipment/pecvd/",
    list: [
      { id: "principle",       title: "원리",       en: "Principle",       ready: true,  card: "단면 애니메이션과 함께 읽기" },
      { id: "hardware",        title: "장비 구성",   en: "Hardware",        ready: true,  card: "계통도에서 모듈을 눌러 보기" },
      { id: "flow",            title: "공정 흐름",   en: "Process flow",    ready: true,  card: "웨이퍼 경로와 레시피 단계 애니메이션" },
      { id: "parameters",      title: "공정변수",    en: "Parameters",      ready: true,  card: "변수를 직접 올리고 내려 보기" },
      { id: "troubleshooting", title: "문제와 점검", en: "Troubleshooting", ready: true,  card: "점검 틀을 익히고 점검 게임으로 후보 좁히기" },
      { id: "interview",       title: "면접 질문",   en: "Interview",       ready: true,  card: "뒤집는 카드로 30초 답변 연습" },
      { id: "sources",         title: "출처",       en: "Sources",         ready: true,  card: "출처와 [검증 필요] 문장 모음" },
    ],
  },
  // ALD: 장비 분해 화면(1차) + 2-1에서 원리·장비 구성·공정 흐름·공정변수, 2-2(2026-11-26)에서 문제와 점검·면접·출처 → 7개 모두 완성
  ald: {
    name: "ALD",
    home: "equipment/ald.html",
    folder: "equipment/ald/",
    list: [
      { id: "principle",       title: "원리",       en: "Principle",       ready: true,  card: "사이클 그림과 온도 창 읽기" },
      { id: "hardware",        title: "장비 구성",   en: "Hardware",        ready: true,  card: "모듈 역할과 장비 방식 비교" },
      { id: "flow",            title: "공정 흐름",   en: "Process flow",    ready: true,  card: "투입부터 반출까지 순서" },
      { id: "parameters",      title: "공정변수",    en: "Parameters",      ready: true,  card: "펄스·퍼지·온도를 직접 바꿔 보기" },
      { id: "troubleshooting", title: "문제와 점검", en: "Troubleshooting", ready: true,  card: "점검 틀 익히고 점검 게임 풀기" },
      { id: "interview",       title: "면접 질문",   en: "Interview",       ready: true,  card: "질문 카드 뒤집으며 연습" },
      { id: "sources",         title: "출처",       en: "Sources",         ready: true,  card: "출처와 [검증 필요] 문장 모음" },
    ],
  },
  // PVD: 1부(2026-12-02) 장비 화면 + 원리·장비 구성·공정 흐름, 2부(2026-12-03) 나머지 4개 → 7개 모두 완성
  pvd: {
    name: "PVD",
    home: "equipment/pvd.html",
    folder: "equipment/pvd/",
    list: [
      { id: "principle",       title: "원리",       en: "Principle",       ready: true,  card: "스퍼터링 단면 애니메이션과 실험대" },
      { id: "hardware",        title: "장비 구성",   en: "Hardware",        ready: true,  card: "부품마다 역할과 나빠지면 생기는 일" },
      { id: "flow",            title: "공정 흐름",   en: "Process flow",    ready: true,  card: "디개스부터 시드까지 웨이퍼 경로" },
      { id: "parameters",      title: "공정변수",    en: "Parameters",      ready: true,  card: "전력·압력·질소를 올리면 막이 어떻게" },
      { id: "troubleshooting", title: "문제와 점검", en: "Troubleshooting", ready: true,  card: "점검 틀 익히고 점검 게임 풀기" },
      { id: "interview",       title: "면접 질문",   en: "Interview",       ready: true,  card: "질문 카드 뒤집으며 연습" },
      { id: "sources",         title: "출처",       en: "Sources",         ready: true,  card: "출처와 [검증 필요] 문장 모음" },
    ],
  },
};
