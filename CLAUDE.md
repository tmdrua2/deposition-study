# 증착 공정 학습 사이트 — 작업 규칙

## 답변 언어
- **모든 답변은 한국어로 한다.** (코드, 파일 이름, 명령어는 그대로 둔다.)

## 프로젝트 개요
- 반도체 **증착(Deposition) 분야 장비사 취업 준비**를 위한 개인 학습 사이트.
- 사이트 주인은 **코딩 초보**다. 코드를 바꿀 때는 무엇을 왜 바꿨는지 쉬운 한국어로 설명하고, 파일에 짧은 한국어 주석을 남긴다.
- 나중에 **GitHub Pages**에 올린다.

## 기술 규칙
- **HTML, CSS, JavaScript만** 사용한다. 프레임워크(React 등), 빌드 도구, npm 패키지, 서버 코드 금지.
- CDN은 쓰지 않는다. 라이브러리는 사용자가 승인한 것만 `vendor/` 폴더에 **파일로 넣고 라이선스 원문을 함께** 둔다
  (현재 승인: GSAP + ScrollTrigger + SplitText → `vendor/gsap/`). 그 밖의 라이브러리는 먼저 물어본다.
- 모든 링크와 경로는 **상대 경로**로 쓴다 (`/css/...` 처럼 `/`로 시작 금지). GitHub Pages 하위 주소와 파일 직접 열기 모두에서 동작해야 한다.
- 사이트는 `index.html`을 브라우저로 **직접 열어도(file://)** 동작해야 한다. 그래서 `fetch()`로 다른 파일을 읽는 방식은 쓰지 않는다.
- 파일 이름은 영어 소문자와 `-`만 사용한다 (예: `cvd-pecvd.html`). 화면에 보이는 글은 한국어.

## 폴더 구조
```
index.html            표지(2026-12-12 정비 가이드 개편): 서비스 콘솔 첫 화면(증상 검색 폼·알람 칩·처음 5분) → 현장 도구 3칸(이어 하기 js/guide/cover.js) → 안전 띠 → 장비별 정비 갤러리 5장 → 원리 익히기(전공 기초·8대 공정) → 이 가이드에 대해
js/home.js            표지 카드(MENU_GROUPS로 자동)·호버 확대·공유 요소 전환·아래 목차·상단 바 색 / data/lineup.js 준비 중 장비 단순 형태
css/tokens.css        ★ 디자인 토큰(값은 여기서만) · css/ui.css 공용 부품 모양 · css/style.css 페이지 스타일(앞의 둘을 @import)
fonts/                Pretendard(한글) + IBM Plex Mono(영문 약어·번호) woff2 + 라이선스 — CDN 대신 직접 넣어 둠
js/pages.js           ★ 전체 페이지 목록 — 목차·메뉴·검색이 모두 여기서 만들어짐
js/main.js            공통 동작: 헤더 메뉴, 목차, 검색, 페이지 안 목차
js/motion-pref.js     정지 화면 판정(움직임 줄이기·데이터 절약·저사양) — 공정 모션·장비 무대가 함께 씀
js/ui/                공용 부품(main.js가 모든 페이지에 자동) + trouble-page.js(문제와 점검 공용, 데이터: js/sim/<장비>-trouble-sx.js)
js/sim/               공정 모션: sim-core.js(캔버스 공용) + 공정별 장면(pvd.js 등) + sx-engine.js(스크롤 단계 공용) + 페이지별 *-sx.js
js/figs/              하위 페이지 인터랙티브 그림: hardware-map.js(계통도) · wafer-route.js(웨이퍼 경로) · param-lab.js
                      collect.js(패널·페이지의 질문·출처·[검증 필요] 모으기) → iv-cards.js(카드 표준) · sources-index.js
                      (쓰는 페이지 없음: sim/scrolly.js·pecvd-recipe.js, figs/trouble-flow.js·interview-practice.js)
tools/collect-pages.js  (선택 도우미) HTML 글의 출처·[검증 필요]를 data/pecvd-pages.js로 뽑음 — 페이지 글을 고친 뒤 `node tools/collect-pages.js`
js/explode/           장비 분해 연출: render-iso.js(그리기) · callouts.js(이름표) · stage.js(스크롤) · panel.js(부품 패널)
data/                 장비 데이터: platform.js(공통 플랫폼) · pecvd.js · ald.js · pecvd-pages.js(자동 생성, 직접 고치지 않음)
docs/                 설계서·작업 계획 + ui-kit.html(디자인 시스템 견본)
js/sections.js        장비 섹션 하위 페이지 이전/다음·진행 표시 (섹션 목록·완성 여부는 pages.js의 EQUIP_SECTIONS)
equipment/pecvd/      PECVD 섹션 하위 페이지 7개 (principle.html 등, data-root="../../")
vendor/gsap/          GSAP 라이브러리 파일 + LICENSE.txt
basics/               기초: 진공, 플라즈마, 박막 성장 원리 — 장비 하위 페이지와 같은 스크롤 단계 체험(js/sim/basics-*.js, 면접 = iv-cards 페이지 모드)
  _template.html      기초 페이지 틀
equipment/            공정·장비: PVD, CVD/PECVD, ALD, Epi, ECD
  _template.html      장비 페이지 틀
companies/index.html  해외·국내 증착 장비사 (현재 빈 틀)
lab/index.html        내 실습 기록 · process/index.html 8대 공정 한 페이지 요약(css/process.css · js/sim/process-sx.js)
```

## 페이지 공통 규칙
- 모든 페이지는 같은 뼈대를 쓴다: `<header id="site-header">`(비워두면 JS가 채움), `<main>`, `<footer>`, 맨 아래에 `pages.js` → `main.js` 순서로 스크립트.
- `<body data-root="...">`: 맨 위 폴더의 `index.html`은 `""`, 하위 폴더 파일은 `"../"`.
- 섹션 제목은 `<h2 id="영어-id">`로 쓴다. id가 있는 h2는 페이지 안 목차(`#page-toc`)에 자동으로 들어간다.
- 아직 안 채운 자리는 `class="todo"`와 "작성 예정"으로 표시한다.
- 공정 페이지는 `<body data-process="pvd">`처럼 공정 이름을 적으면 포인트 색이 바뀐다
  (pvd 앰버, cvd 청록, ald 코발트, epi 올리브, ecd 구리 — 값은 `:root`의 `--c-*`).
  공정 색은 선·점·버튼에만 쓰고 본문 글자색으로는 쓰지 않는다.
- 장비별 색 톤(`--tone-<장비>-top/low/glow/tint`, PECVD 남색 · ALD 하늘 · PVD 카키 · Epi 청자 · ECD 구리): 장비 무대 배경 분위기 +
  표지 카드 안 포인트(위 띠·그림 칸 바닥 빛)에만. 글자·선·버튼에는 쓰지 않는다. 사이트 이름: LAYER BY LAYER + "증착 공정 노트".
- 장비 무대(`class="page-stage"` 페이지): 남색(`--navy`) 바탕 + 코랄(`--coral`) 빛 번짐 + 세로 골유리 질감, 본문은 크림(`--cream`).
  남색은 코랄·질감과 함께 쓸 때만 허용. 코랄은 배경 분위기에만 쓰고 글자·선·버튼에는 쓰지 않는다(강조·지시선은 공정 색).
- 금지: 보라 네온 글로우, 의미 없이 떠다니는 파티클, 무거운 3D(WebGL). 움직임 줄이기 설정이면 효과 없이 정지 화면.

## 디자인 시스템 (2026-12-01, 견본: `docs/ui-kit.html`)
- **값은 `css/tokens.css`에만.** 새 CSS에 숫자·색을 직접 쓰지 않는다: 색 · 글자 `--fs-*`·`--fw-*`·`--lh-*` · 간격 `--sp-1~9`(4px 단계)·`--tap` ·
  모서리 `--r-xs~3xl·pill·round` · 그림자 `--shadow-1~3`(종이)·`--card-shadow-1~3`(남색) · 층 `--z-*`(같은 칸 안 0~3만 숫자). 맞는 단계가 없으면 tokens.css에 더한다
- 색은 두 층: 원재료(`--navy` 등) → 의미(`--surface-*`·`--text-*`·`--border-*`·`--ui-*`). **공용 부품은 의미 토큰만** → 종이·남색·장비 색 어디서나 맞음.
  남색 영역은 `data-surface="stage"`(하위 페이지 머리·스크롤 띠·장비 무대는 자동). 장비 색은 `body[data-equip]`에서 원재료만 바꾼다(일부 칸만: `data-equip-theme`)
- **색 체계(시맨틱 컬러, 2026-12-02)**: 표지·메뉴 = 팹 팔레트 `data-surface="fab"`(`--fab-*` 흰·연회색 바탕, 스틸 구조·글씨) · `--status-pass`(완성·현재 하늘, 글자 `-ink`) · `--status-fail`(불량 붉음, **작은 점만**) · `--status-soon`(회색). 남색+코랄 = PECVD 전용
- 움직임: 시간 `--dur-fast·base·slow·slowmo`, 곡선 `--ease-standard·enter·exit·inout·linear`. GSAP는 `duration: Motion.dur.base, ease: "ds-standard"`
  (`js/ui/motion.js`가 같은 곡선 등록). 움직임 줄이기·`?still=1`이면 시간 0 → 즉시. 그림 속 무한 반복 흐름 속도만 예외
- 부품 = `js/ui/*.js` + `css/ui.css`. `main.js`가 모든 페이지에 자동으로 넣는다(HTML은 pages.js → main.js 그대로)

| 부품 | 쓰는 상황 |
|---|---|
| 스켈레톤·지연 로딩 `lazy.js` | 큰 그림 스크립트는 `<script>` 대신 그 칸에 `data-lazy-scripts="…"`(순서대로, 비어 있는 그림 자리에 뼈대). 직접 뼈대 `.ui-skel` |
| 커맨드 팔레트 `palette.js` | Cmd/Ctrl+K·머리줄 검색 버튼, 최근 본 페이지. 검색 = main.js `searchPages()`(표지 검색창과 같음) |
| 브레드크럼 `breadcrumb.js` | 표지 뺀 모든 페이지 맨 위 자동 (길은 pages.js에서) |
| 토글 `.ui-toggle` · 세그먼트 `.ui-seg` | 켜기/끄기 하나 · 2~5개 중 하나. 누르면 바로 적용, "change" 이벤트 |
| 아코디언 `details.ui-acc` | 펼쳐 읽는 보충 (기본 details라 collect.js가 그대로 읽음) |
| 툴팁 `[data-tip]` | 다시 나온 용어·그림 이름표 (처음 나올 때는 본문 괄호 설명 그대로) |
| 토스트 `UI.toast()` · 페이지 전환 | 누른 결과가 바로 안 보일 때(오류·중요 내용은 본문) · View Transitions 자동(미지원이면 그냥 이동) |
| 자동 숨김 헤더 `autohide-header.js` | 마우스 기기만: 첫 화면 뒤 스크롤하면 상단 바가 위로 숨고, 마우스를 맨 위(24px)에 두면 내려옴. Tab 초점·메뉴·팔레트 열림이면 항상 보임. 터치 기기는 항상 보임. 시간·곡선은 모션 토큰(`--hdr-slide`) |

- **새 페이지·표지 개편·8대 공정 페이지는 반드시 이 토큰과 부품을 쓴다.** 같은 일을 하는 새 모양을 만들지 말고, 필요하면 부품을 고쳐 모두 같이 쓴다
- **성능 규칙** (2026-12-02 측정 기반): ① 움직이지 않는 큰 SVG(장비 그림 등)는 그린 뒤 `<img>` 한 장으로 굳힌다(표지 `home.js` `toImage`)
  ② 움직임은 transform·opacity만, `will-change`는 움직이는 동안만 ③ 계속 도는 그림·CSS 반복은 화면 밖이면 멈춤: `SxEngine.pauseOffscreen(el)` → `[data-offscreen]`
  ④ 스크롤·매 프레임 코드에서 레이아웃 읽기(offsetHeight·getBoundingClientRect·여러 요소 위치) 금지 — 미리 재 두거나 스크롤이 멈춘 뒤, 넓은 범위 MutationObserver 금지
  ⑤ 매 프레임 SVG 속성은 바뀐 값만 쓴다 ⑥ 아래쪽 큰 구역은 `content-visibility: auto` + `contain-intrinsic-size` ⑦ 캔버스 배율 상한 2 ⑧ filter·backdrop-filter는 움직이는 요소에 쓰지 않는다

## 장비 페이지 틀 (모든 장비 페이지는 반드시 이 순서)
1. **원리** (`#principle`)
2. **장비 구성** (`#hardware`)
3. **공정 흐름** (`#flow`) — 순서 목록 `<ol>`
4. **공정변수 표** (`#parameters`) — 열: **변수 / 올리면 / 내리면 / 트레이드오프**
5. **문제와 점검 순서** (`#troubleshooting`) — 문제 하나당 `<details>` 하나, 안에 점검 순서 `<ol>`
6. **면접 질문** (`#interview`) — 질문 하나당 `<details>` 하나 (summary=질문, 본문=내 답변)
7. **출처** (`#sources`)

섹션을 빼거나 순서를 바꾸지 않는다. 내용이 없으면 "작성 예정"으로 둔다.
PECVD는 본문을 **섹션 카드 7개 + 하위 페이지**(`equipment/pecvd/<id>.html`, id는 위 괄호와 같음)로 나눴다 — 순서·id는 그대로.
장비 페이지는 이 7섹션 **위에** 분해 연출 무대(외관 → 모듈 분해 → 챔버 분해)를 둔다.

## 하위 페이지 형식 표준 — "스크롤 단계 체험" (모든 장비, 기준: `equipment/ald/principle.html`)
- 틀: 위쪽 진행 표시(n/N + 점) · 왼쪽 단계 카드가 스크롤로 넘어감 · 가운데 그림은 한 화면에 고정되어 **단계마다 반복 재생** ·
  오른쪽 사이드 노트(부품 패널 `#part=` 링크) · 맨 아래 작은 실험 또는 비교 그림 → 정리 한 칸. 동작은 `js/sim/sx-engine.js` 재사용
- 카드(단계 카드·그림 칸·사이드 노트·실험대·증상 카드)는 카드 토큰 `--card-surface·-strong·-sunk·--card-border(-accent)·--card-shadow-1~3`만 쓴다(장비별 값은 `body[data-equip]`). 모든 글자 대비 4.5:1 이상
- 글은 짧게, 이론·보충은 사이드 노트로. 메모는 단계 안 `<details class="sx-note">`에 둔다(출처 모으기가 읽음)
- 움직임 줄이기·`?still=1`: 단계별 정지 그림을 세로 나열. 휴대폰: 그림 위 고정 · 글 아래 · 메모 접기
- 페이지 종류별로 장비끼리 닮아야 할 점 (**새 장비를 만들 때 이 표를 따른다**)

| 페이지 | 고정 그림 / 맨 아래 |
|---|---|
| 원리 | 표면·챔버 시뮬레이션 / 조건 바꾸는 실험대 |
| 장비 구성 | 계통도 애니메이션(계통마다 켜짐, 마지막 "네 길이 만나는 곳") / 방식 비교 그림 |
| 공정 흐름 | 웨이퍼 경로 + 챔버 안 단계 / 작은 실험 |
| 공정변수 | 변수별 효과 애니메이션 / 조작 실험 + 미션 |
| 문제·점검 | **공용 컴포넌트 `js/ui/trouble-page.js` 사용, 장비별로는 데이터만**(`js/sim/<장비>-trouble-sx.js`: 단계 장면 + 계통도 연결 `map.make·view·ratio`). 순서: 네 칸 틀 카드 4장(한 곳만? → 갑자기? → 원인 나누기 → 조치, 계통도가 그 계통 쪽으로 확대·의심 부품 고리) → 점검 게임(증상 → 한 챔버·전체 → 갑자기·서서히 → 후보가 좁혀지며 번호 고리 → 확인·조치·조치 후 확인·예방(PM 포인트) · "처음부터 다시") → 증상별 `<details>`(후보 `data-scope·time·spot·sys`, 예방 `.tf-step-prevent`, 게임이 여기서 읽음) + 자주 보는 짝 → 부품 패널 → 출처. 사이드 노트에 CS가 먼저 여는 기록(알람·최근 PM 이력·레시피 변경) |
| 면접 | 부품 패널 `interview: { cat: 원리·장비·공정·CS, cs, q, a }`에서 모음 → `js/figs/iv-cards.js`: 뒤집는 카드, 다시 볼 것/알겠음(저장), 분류·다시 볼 것만·섞기, 아래 전체 목록 details. 5개 이상, CS 1개 이상 |
| 출처 | 자동 모음(`collect.js` → `sources-index.js`, `body[data-equip]`): 한눈에 숫자 · 종류별 · 페이지·패널별 · [검증 필요] 모음(문장마다 원래 위치 링크). 새 하위 페이지는 `tools/collect-pages.js` 목록에 추가 |

## 장비 데이터 규칙 (자세한 것은 `docs/equipment-redesign-plan.md`)
- 부품 정보는 `data/*.js`에만 쓴다 (JSON 모양, `window.EQUIPMENT.<장비>`). 부품 추가 = 데이터 추가.
- 데이터에는 3D 형태(shape·size·pos·explode)와 재질·디테일 **이름**만 쓴다.
  픽셀 좌표·SVG 경로·색 값은 넣지 않는다 → 나중에 Three.js로 바꿔도 데이터는 그대로 쓴다.
- 장비 모델은 "대표적인 300mm 장비 구성"이다. 실제 회사 제품 외형·로고를 따라 그리지 않는다.
- 크기 값은 그림 비율용 추상 단위다. 실제 치수·사양을 넣지 않는다.

## 새 페이지 추가하는 법
1. 해당 폴더의 `_template.html`을 복사해 새 이름으로 저장 (예: `equipment/sacvd.html`).
2. `<title>`, `<h1>`, 부제목(`subtitle`)을 바꾼다.
3. **`js/pages.js`의 `PAGES` 목록에 한 줄 추가**한다 (section, title, path, keywords).
   → 이것만 하면 메인 목차·검색에 자동으로 나타난다. `index.html`은 고치지 않는다.

## 내용 작성 원칙
- 사실 정보에는 반드시 **출처**를 단다 (적는 방식은 아래 "내용 작성 규칙"의 출처 항목을 따른다).
- 확실하지 않은 내용은 추측으로 채우지 말고 **[검증 필요]**라고 표시한다.
- 사용자가 요청하기 전에는 내용을 임의로 채우지 않는다.

## 내용 작성 규칙 (학습 페이지를 채울 때)
- **수준**: 반도체학과 2학년이 이해하고, 장비사 면접에서 직접 설명할 수 있는 수준으로 쓴다.
- **용어**: 어려운 용어가 페이지에 처음 나오면 괄호로 쉬운 설명을 붙인다.
  기초 페이지에 있는 개념이면 그 페이지로 상대 경로 링크를 건다
  (`basics/vacuum.html` 진공, `basics/plasma.html` 플라즈마, `basics/thin-film-growth.html` 박막 성장).
- **순서**: 장비 페이지는 위 "장비 페이지 틀" 순서를 그대로 지킨다 —
  원리 → 장비 구성 → 공정 흐름 → 공정변수 표 → 문제와 점검 순서 → 면접 질문 → 출처.
- **공정변수 표**: 수치 없이 경향만 쓴다 (올리면 / 내리면 / 트레이드오프).
- **수치·사양 금지**: 구체적인 수치, 특정 회사 장비 사양은 넣지 않는다.
- **[검증 필요]**: 장비·조건에 따라 달라지거나 확실하지 않은 내용에는 `[검증 필요]`를 붙인다.
- **출처**: 실제로 열어 보고 확인한 자료만 URL·특허번호·확인 날짜와 함께 적고,
  확인하지 않은 것은 종류만 적는다 (예: "일반 교과서 내용", "장비사 공개 자료").
  존재하지 않는 책·논문·특허 이름은 **절대 지어내지 않는다**.
- **면접 질문**: 5개 + 질문마다 30초 분량 모범 답변.
  그중 최소 1개는 **CS 엔지니어 관점**(문제가 생겼을 때 무엇부터 점검하나) 질문으로 한다.
- **작업 단위**: 한 번에 한 페이지만 작성한다. 끝나면 브라우저로 열어 확인하고 커밋한다.

## Git 작업 규칙
- 작은 수정(한 페이지 내용 작성, 오타 등)은 **`main`에서 바로 작업하고 커밋**한다.
- **큰 개편은 브랜치에서** 작업하고(지금은 진행 중인 개편 브랜치 없음 — 새 개편 때 만든다), 사용자가 승인하면 `main`에 합친다.
- 그 밖의 새 브랜치는 사용자가 요청할 때만 만든다.

## 작업 진행 규칙
- **계획 → 실행 → 자체 점검 → 커밋·push까지 승인 없이 스스로 진행**한다. 큰 작업은 계획을 `docs/`에 짧게 남기고,
  아래 "자체 검토 체크리스트"로 점검한 뒤 진행한다. 끝나면 한 일과 남은 일을 짧게 보고한다.
- 선택지가 생기면 멈추지 말고 **추천안으로 진행**하고, 결과 보고에 "이렇게 판단했다"를 한 줄로 적는다.
- **멈추고 물어보는 경우는 이것만**: 파일·브랜치 삭제(프로젝트 임시 폴더 밖), git 강제 push·기록 덮어쓰기, 새 패키지·스킬 설치,
  요청과 방향이 크게 달라지는 경우, 이미 끝난 작업을 다시 하라는 요청을 받은 경우.
- 파일 수정은 python·sed 스크립트 대신 **Edit 도구**를 쓴다. 캡처·점검 명령은 확인 창 없이 끝까지 돌게: `cd`와 `rm -rf`를 한 명령에 섞지 않고, 예전 캡처는 같은 이름으로 덮어쓴다(꼭 지울 땐 절대 경로 `rm`만 단독으로).
- **자체 검토 체크리스트**
  - 진공 쪽(TM·LL·PM)과 대기 쪽(EFEM·FOUP) 설명이 섞이지 않았는가
  - 동작 원리를 단계로 나눠 썼는가
  - 문제마다 점검 순서(한 곳만인지 → 갑자기인지 → 원인 나누기 → 조치)가 있는가
  - CS 모범 답변이 현장 점검 흐름을 따르는가
  - 관련 패널·페이지와 서로 연결했는가
  - 출처는 실제로 연 것만, 수치 없음, 확실하지 않으면 [검증 필요]
  - `?still=1`과 넓은 화면·휴대폰 캡처로 화면 점검
- 한 번에 **한 페이지, 한 기능씩** 작업한다.
- 자체 점검에서 **같은 문제를 2번 고쳐도 기준을 못 넘으면** 더 다듬지 말고 현재 상태로 커밋한 뒤 남은 문제로 보고한다.
- 부품 패널 내용을 쓰면 `?still=1#part=부품id` 주소로 넓은 화면·휴대폰 화면을 캡처해 직접 보고 점검한다.
- 작업이 끝날 때마다: ① 브라우저로 열어 보여주고 ② 커밋하고 ③ `PROGRESS.md`를 최신 상태로 고친다.
- 커밋하면 GitHub에도 올린다: `git push origin main` (백업 + 공개 사이트 갱신).
- 공정 내용은 **원리가 정확해야** 한다. 확실하지 않으면 `[검증 필요]`를 붙인다.

## 스킬 활용 규칙
- 작업마다 도움이 될 스킬이 있는지 스스로 판단하고, 있을 것 같으면 `find-skills`로 찾아본다.
- **설치 전에 반드시** 스킬 이름, 출처, 설치 수/평판, 하는 일을 보여주고 **허락을 받는다**.
- 공식 출처(Anthropic, 해당 라이브러리 공식 팀)나 평판 높은 출처를 우선한다.

## 이미지 사용 규칙
- 실제 회사 **제품 사진·로고는 사용 금지**.
- **라이선스를 확인한 이미지만** 쓴다: Wikimedia Commons 등 CC 라이선스, 사용자가 직접 찍은 사진.
- 수정 금지(ND), 보도자료 전용 등 **조건이 맞지 않는 이미지는 사용 금지**.
- 쓴 이미지는 출처·작성자·라이선스를 **`CREDITS.md`에 기록**하고 사이트 하단에도 표시한다.

## 사용량 절약 규칙
- 큰 작업을 시작하기 전에 **예상 부담(낮음/중간/높음)**을 먼저 알린다.
- 작업에 필요한 파일만 읽는다. 프로젝트 전체를 훑는 일은 꼭 필요할 때만 한다.
- 한 작업이 끝나면 다음 작업 전에 **`/clear` 하라고** 사용자에게 알린다.
- 사용자가 여러 수정을 한 메시지로 보내면 **한 번에** 처리한다.
- 결과가 많이 어긋나면 조금씩 고치기보다 **되돌리고 다시 하자고** 제안한다.
- `CLAUDE.md`는 **200줄 이하**로 짧게 유지한다.
- 확인: `index.html`을 브라우저로 열어 목차 링크, 검색, 각 페이지의 헤더 메뉴가 동작하는지 본다.

## 정비 가이드 (2026-12-12~)
- 사이트 방향: CS 엔지니어 정비 가이드가 첫 문. `guide/*`는 `data/*.js`의 issues·pm만 읽어 보여 줌 (가이드 HTML에 내용 글 쓰지 않음)
- 가이드 화면: 스크롤 연출 없음, 큰 터치 칸, 교체·분해·가스·RF·고전압 단계는 "자격자 작업" 표시 유지
- 정비 시뮬레이션: `guide/sim-*.html` + `js/guide/sim-player.js`(공용) + `js/guide/sim-<id>-data.js`(단계·장면·표시점) + `css/sim.css`. 장면 사진은 `img/sim/<장비>/<장면>-1600|960.webp`(Blender로 만든 CG, 실제 사진 아님)
- 새 편 추가: 데이터 파일에 `hud`(계기판 4칸), `charts`(선형 그래프: x·y·limit·lines, 또는 `type: "map"` 웨이퍼 49점 두께 지도: edge·tiltX·tiltY %), `searchQ`(마지막 단계 증상 카드 검색어)를 정하면 재생기를 고치지 않아도 됨. 모든 편 머리 띠의 `.sim-episodes` 편 목록, 표지 허브 카드(`index.html` `data-pick`, 값은 데이터 파일 id와 같아야 함), `js/guide/sim-extra.js` 항목, `js/pages.js`도 함께 갱신 (현재 34편: vacuum, arc, unif, dechuck, cooling, cryo, target, he, interlock, cda, iongauge, gateseal, vent, degas, PECVD rate, ALD gpc, PECVD particle, PECVD pressure, PECVD heater, PECVD rfconn, PECVD liftpin, PECVD mfc, PECVD gndstrap, PECVD tunecap, PECVD epd, ALD purge, ALD canister, ALD lineheater, ALD trap, ALD cmzero, ALD ozone, ALD purifier, 반송 공통 칸의 PVD slit·PVD ll. 어느 장비 칸이든 카드가 홀수면 마지막 카드는 css/sim.css 규칙으로 넓게 보임. ALD 편의 그림은 시나리오 id 앞부분을 따라 img/sim/ald/에 둔다: 렌더 도구 export.py가 ald_, ap_, can_, lh_, tp_, zm_, oz_, gp_ 장면을 그쪽으로 보냄. PECVD 편은 pe_, pp_, tv_, ht_, rc_, lp_, mf_, gs_, vc_, ep_ 장면을 img/sim/pecvd/로 보냄)
- 장면 다시 만들기: `tools/render/`(사이트와 무관한 도우미, README 참고). 렌더 후 `export.py`가 webp 변환과 표시점(points)을 편마다 데이터 파일에 넣음(편과 장면 목록은 export.py의 `SCEN`). WebGL 실시간 3D는 쓰지 않음
- 4차 개편(2026-12-12): 표지 = 시뮬레이션 허브(js/guide/hub.js). 새 편을 넣으면 index.html `.hub-pick`에 카드를 넣고, js/guide/sim-extra.js에 parts·tools·principle을 추가. 각 편 페이지는 `[data-sim-parts]`·`[data-sim-principle]` 칸과 sim-extra.js를 불러야 함

- 5차 개편(2026-12-13): 편 페이지 머리 띠의 편 목록은 `details.sim-ep` 안 `nav.sim-episodes`. 새 편 링크는 예전처럼 그 nav 안 마지막 링크 뒤에 넣음. 예습 가이드·단계 번호는 sim-player.js가 데이터로 만들므로 HTML에 따로 넣지 않음
