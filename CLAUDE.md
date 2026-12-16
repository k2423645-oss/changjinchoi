# CLAUDE.md — 포트폴리오 웹사이트 작업 규칙

이 폴더는 최창진의 포트폴리오 사이트입니다. GitHub Pages(저장소 `k2423645-oss/changjinchoi`, 주소 `https://k2423645-oss.github.io/changjinchoi/`)에 빌드 없이 올리는 정적 사이트입니다. 기능 명세는 `docs/spec.md`, 사용법은 `README.md`에 있습니다.

## 지켜야 할 구조
- 빌드 도구·프레임워크를 들이지 않는다. HTML + CSS + 순수 JavaScript(ES 모듈)만 쓴다.
- 화면 코드는 `data/` 의 JSON을 읽어 그리기만 한다. 글·숫자를 HTML이나 JS에 직접 적지 않는다.
- 한·영이 필요한 글 칸은 `{ "ko": "…", "en": "…" }` 형태다. 영문이 비면 한글을 보여 준다(`t()` in `js/common.js`).
- 프로젝트 1개 = `data/projects/<id>.json` 1개. 목록은 `data/projects/index.json`. 새 페이지 기본값은 `_template.json`.
- 프로젝트 상세의 섹션 순서는 고정이다: 문제 → 업무 범위 / 내가 내린 판단 → 해결 → 결과 → 맡지 않은 일 → 현장 기록 → 링크. 섹션 제목은 `sectionTitles`로 프로젝트마다 바꿀 수 있고, 비면 `_template.json`의 기본 제목을 쓴다. `sectionsOff`에 든 섹션은 그리지 않는다.
- 새 필드를 추가하면 세 곳을 함께 고친다: `_template.json`, 그리는 코드(`js/project.js` 또는 `js/about.js`), 어드민 폼(`js/admin.js`).
- `.nojekyll` 파일을 지우지 않는다.
- 사이트가 `/changjinchoi/` 하위 경로에서 열리므로 모든 경로는 상대 경로로 쓴다(`/css/…`처럼 `/`로 시작하지 않는다). 단, `og:image`처럼 절대 주소가 필요한 곳은 `https://k2423645-oss.github.io/changjinchoi/…`로 쓴다.

## 디자인 기준 (A안 · 미니멀 편집형, 확정)
- 바탕 `#F4F3EF`, 글자 `#141414`, 보조 글자 `#6A6A66`, 구분선 `#D9D7D0`, 강조색 `#F0501A`(어드민 디자인 탭에서 변경 가능)
- 글꼴 Pretendard Variable (jsDelivr CDN)
- 헤더는 로고만 64px(휴대폰 48px), 메뉴 ABOUT · WORK · CONTACT · KO/EN
- 강조색은 이름 끝 점, 현재 메뉴 밑줄, 인용 막대에만 쓴다. 작은 글자에는 쓰지 않는다(대비 부족).

## 글쓰기 원칙
- 숫자는 확인된 값만 쓴다. 추정치는 '약'을 붙인다. 계약·정산 금액은 쓰지 않는다.
- 문장은 '판단 → 행동 → 결과' 순서로 쓰고, 당연한 업무 나열(취합·관리·절차)은 뺀다.
- 맡지 않은 일을 맡은 것처럼 쓰지 않는다. 확실하지 않은 내용은 비워 두고 사용자에게 묻는다.

## 확인 방법
- 이 폴더에서 `python -m http.server 8000` → `http://localhost:8000`
- 고친 뒤 PC(1440px)와 휴대폰(390px) 폭에서 가로 스크롤이 생기지 않는지 확인한다.
