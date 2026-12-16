# 최창진 포트폴리오 웹사이트

GitHub Pages에 무료로 올리는 정적 사이트입니다. 빌드 과정이 없고, 내용은 사이트 안의 어드민(`/admin.html`)에서 고칩니다.

- 저장소: `k2423645-oss/changjinchoi`
- 사이트 주소: `https://k2423645-oss.github.io/changjinchoi/`
- 페이지: ABOUT(`/`) · WORK 목록(`/work.html`) · 프로젝트 상세(`/project.html?id=…`) · 어드민(`/admin.html`)

---

## 1. 처음 한 번: 저장소 만들고 사이트 공개하기

1. GitHub에 `k2423645-oss` 계정으로 로그인합니다.
2. 오른쪽 위 **+** → **New repository**를 누릅니다.
   - Repository name: **`changjinchoi`** (사이트 주소는 `https://k2423645-oss.github.io/changjinchoi/`)
   - **Public** 선택
   - README 추가 등은 체크하지 않습니다.
   - **Create repository**를 누릅니다.
3. 새 저장소 화면의 **uploading an existing file** 링크를 누릅니다.
4. 이 폴더(`portfolio-website`) **안의 내용 전부**를 끌어다 놓습니다.
   - 폴더 자체가 아니라, 폴더 안의 `index.html`, `css`, `js`, `data` … 를 함께 끌어 놓습니다.
   - 숨김 파일 `.nojekyll`도 꼭 올라가야 합니다. 탐색기에서 안 보이면 **보기 → 숨긴 항목**을 켜세요.
5. 아래 **Commit changes**를 누릅니다.
6. 저장소의 **Settings → Pages**로 갑니다.
   - Source: **Deploy from a branch**
   - Branch: **main**, 폴더 **/ (root)** → **Save**
7. 1~2분 뒤 `https://k2423645-oss.github.io/changjinchoi/` 에 사이트가 열립니다.

> Git 명령어에 익숙하다면 4~5 대신 이 폴더에서 `git init` → `git remote add origin https://github.com/k2423645-oss/changjinchoi.git` → `git add .` → `git commit -m "첫 공개"` → `git branch -M main` → `git push -u origin main` 순서로 올려도 됩니다.

## 2. 처음 한 번: 어드민 로그인용 토큰 만들기

어드민은 비밀번호 대신 GitHub 접근 토큰으로 로그인합니다. GitHub Pages에는 서버가 없어서, 비밀번호를 안전하게 확인할 방법이 없기 때문입니다.

1. GitHub → 프로필 → **Settings** → 맨 아래 **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**
2. Token name: `portfolio-admin`, Expiration: **90 days**
3. Repository access: **Only select repositories** → `changjinchoi` 하나만
4. Permissions → Repository permissions → **Contents: Read and write**
5. **Generate token** → `github_pat_…` 값을 복사합니다. 이 값은 다시 볼 수 없으니, 필요하면 비밀번호 관리자에 보관하세요.
6. `https://k2423645-oss.github.io/changjinchoi/admin.html` 에서 사용자명·저장소 이름이 자동으로 채워져 있는지 확인하고, 토큰을 붙여 넣어 로그인합니다.

- 토큰은 로그인한 브라우저에만 저장되고 저장소에는 남지 않습니다.
- '이 기기 기억하기'를 켜 두면 사이트 화면에도 **편집** 버튼이 보입니다. 공용 PC에서는 끄세요.
- 90일 뒤 만료되면 같은 방법으로 새로 만들어 다시 로그인합니다.
- 토큰이 새어 나간 것 같으면 GitHub의 같은 화면에서 그 토큰을 **Delete** 하면 바로 무효가 됩니다.

## 3. 평소 사용법

| 하고 싶은 일 | 방법 |
| --- | --- |
| ABOUT 문구를 살짝 고치기 | 사이트에서 오른쪽 아래 **편집** → 점선 칸을 눌러 고치기 → **저장** |
| 경력·SKILLS 항목 추가/삭제 | 위와 같음 (+ 추가 / 삭제 버튼) 또는 어드민 ABOUT 탭 |
| 새 프로젝트 페이지 추가 | 어드민 → WORK 탭 → **+ 새 페이지** → 칸 채우기 → **미리보기** → **저장** |
| 기존 프로젝트를 바탕으로 새 페이지 | WORK 탭 → 그 프로젝트의 **복제** |
| 섹션 제목 바꾸기 (예: '문제' → '배경') | 프로젝트 편집 화면의 각 섹션 '섹션 제목' 칸 |
| 모든 새 페이지의 기본 섹션 제목 바꾸기 | WORK 탭 → **새 페이지 기본값 편집** |
| 쓰지 않는 섹션 숨기기 | 프로젝트 편집 화면의 섹션마다 **화면에 보이기** 끄기 |
| 공개하지 않고 작업해 두기 | **사이트에 게시**를 끄면 초안 (목록·주소로 보이지 않음) |
| 목록 순서 바꾸기 | WORK 탭의 ↑ ↓ |
| 강조색 바꾸기 | 디자인 탭 |

- **저장**을 누르면 GitHub에 커밋 한 번으로 올라가고, 1~2분 뒤 사이트에 반영됩니다.
- 저장하기 전 내용은 이 브라우저에 자동으로 보관됩니다. 창을 닫았다가 다시 열면 이어서 할지 물어봅니다.
- 다른 기기나 GitHub 웹에서 먼저 고친 내용이 있으면 덮어쓰지 않고 멈춥니다. **⋯ → 저장소에서 다시 불러오기** 후 다시 고치세요.
- 예전 버전으로 되돌리려면 GitHub 저장소의 **Commits** 목록에서 해당 파일의 이전 내용을 확인할 수 있습니다.

### 주의할 점

- 저장소가 public이라 `data/` 안의 모든 내용(초안 페이지 포함)은 GitHub에서 누구나 읽을 수 있습니다. 공개하면 안 되는 내용은 넣지 마세요.
- 이미지는 올릴 때 가로 1600px 이하로 자동으로 줄입니다. 지운 프로젝트의 이미지는 `assets/uploads/` 에 남으니, 가끔 GitHub 웹에서 정리하세요.
- 짧은 시간에 저장을 아주 여러 번 누르면(시간당 10회 이상) 반영이 늦어질 수 있습니다.

## 4. 내 컴퓨터에서 미리 보기

브라우저에서 `index.html`을 더블클릭해 열면 데이터 파일을 읽지 못합니다. 이 폴더에서 간단한 서버를 켜고 열어야 합니다.

```
python -m http.server 8000
```

그다음 브라우저에서 `http://localhost:8000` 을 엽니다. (Python이 없으면 VS Code의 Live Server 확장을 써도 됩니다)

## 5. 폴더 구조

```
index.html            ABOUT
work.html             WORK 목록
project.html          프로젝트 상세 템플릿 (?id=)
admin.html            어드민
.nojekyll             GitHub Pages가 _template.json 같은 파일을 무시하지 않게 함 (지우지 말 것)
css/  site.css        공개 페이지 스타일
      edit.css        화면 편집 모드 스타일
      admin.css       어드민 스타일
js/   common.js       데이터 불러오기·언어·헤더·푸터
      about.js        ABOUT 그리기
      work.js         WORK 목록 그리기
      project.js      프로젝트 상세 그리기 (템플릿)
      inline-edit.js  ABOUT 화면에서 바로 고치기
      gh.js           GitHub 저장소 읽기·쓰기
      admin.js        어드민
data/ site.json       프로필·ABOUT·WORK 메인 문구
      projects/
        index.json      WORK 목록 순서·게시 여부 (어드민이 자동 갱신)
        _template.json  새 페이지 기본값
        <id>.json       프로젝트 1개 = 파일 1개
assets/img/           로고·프로필 사진
assets/uploads/       어드민에서 올린 이미지
docs/spec.md          기능 명세서 사본
CLAUDE.md             Claude Code로 이어서 작업할 때의 규칙
```

### 어드민 없이 GitHub 웹에서 프로젝트를 추가할 때

1. `data/projects/_template.json`을 복사해 `data/projects/<id>.json`으로 저장 (`id` 칸도 같은 값으로)
2. `data/projects/index.json`의 `projects` 목록에 그 프로젝트 정보 한 줄 추가
3. 2번을 빠뜨리면 목록에 나오지 않습니다. 어드민을 열면 '목록에 없는 파일'로 알려 주고 **목록에 추가** 버튼이 나옵니다.
4. 
