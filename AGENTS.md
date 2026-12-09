# 후미냥 Agent Guide

이 파일이 저장소 규칙의 단일 출처(SSOT)다. 사람과 모든 AI 도구가 같은 규칙을 따른다.
`CLAUDE.md`는 이 파일을 불러오기만 한다. 하위 폴더의 `AGENTS.md`는 그 폴더에만 해당하는 규칙을 더할 뿐, 여기 규칙을 바꾸지 않는다.
Claude Code는 `AGENTS.md`를 직접 읽지 않으므로 `AGENTS.md`를 두는 폴더마다 `@AGENTS.md` 줄로 불러오는 `CLAUDE.md`를 함께 두고, 아래 "작업별 문서 라우팅" 표에 그 경로를 더한다(커밋 훅이 검사한다).
하위 `AGENTS.md`에는 그 폴더에만 해당하는 것만 쓰고, 루트에 있는 규칙은 옮겨 쓰지 않고 "루트 Git 규칙 7번"처럼 가리킨다.
이 저장소에서 지킬 규칙과 절차는 이 저장소 안에만 둔다. 상위 폴더나 개인 설정(`~/.claude`, `~/.codex`)에 둔 규칙은 다른 저장소·기기·도구에서 읽히지 않는다.

## 프로젝트

기분 우표를 붙인 봉투를 후미에게 보내면 후미가 짧게 답하고, 보낸 날마다 후미의 허리가 한 마디씩 자라는 위로의 기록 앱 후미냥(일본 ふみねこ, 영어 Fumineko). 캐릭터는 곁의 고양이 후미다. 웹 앱으로 먼저 내고 iOS·Android가 뒤따르며 언어는 한·영·일이다.

## 문서 지도

| 문서 | 무엇 | 권위 |
| --- | --- | --- |
| `docs/product/requirements.md` | 기능 요구사항. 기능마다 `FR-<도메인>-NN` | **기능의 정본.** 무엇을 만드는가 |
| `docs/product/non-functional.md` | 비기능 요구사항 `NFR-<영역>-NN`. 기준과 검증 방법 | **품질 기준의 정본.** 얼마나 잘 하는가 |
| `REVIEW.md` | PR 리뷰 기준과 우선순위 | 리뷰의 기준 |
| `packages/domain` | 도메인 타입·규칙·상수 | **숫자와 규칙의 정본** |
| `packages/contracts` | 서버 API·결제 상품 | **인터페이스의 정본** |
| `docs/design/` | 화면 디자인 기준(시각, 우표, 후미 몸, 표정, 무대, 창 종류, 모션)과 화면 흐름. Figma 노드를 가리킨다 | **화면 모양의 정본.** 어떻게 보이고 움직이는가 |
| `docs/tech/architecture.md` | 모노레포 구성, 단일 출처 표, 의존 방향, 환경 | 구조의 정본 |
| `docs/tech/adr/` | 아키텍처 결정 기록 | 결정 시점의 기록 |
| `docs/ops/accounts-and-secrets.md` | 외부 서비스 계정, 비밀 값의 위치 | 운영 설정의 기준. 값은 담지 않는다 |
| `docs/product/strategy.md` | 시장·포지셔닝·수익화 전략 | 배경 |
| `apps/prototype` | 정적 HTML 스케치 | 비권위 |

전체 지도는 `docs/README.md`.

## 모노레포 구조

pnpm 워크스페이스 + Turborepo. 앱은 따로 빌드·배포하고, 앱들이 함께 쓰는 사실은 `packages/`에 한 번만 둔다.

| 경로 | 내용 |
| --- | --- |
| `apps/mobile` | `apps/web` 앱 화면을 감싼 Capacitor 앱 하나로 iOS·Android. 네이티브 프로젝트 `ios/`·`android/`(위젯 포함), 자체 플러그인 `plugins/<기능>/{ios,android}` |
| `apps/web` | Next.js. 웹 앱(`/app`, 앱과 같은 기능, 첫 화면이 랜딩을 겸한다)과 약관·쪽지 공유 링크(정적). 모바일보다 먼저 만든다 |
| `apps/server` | 백업·친구 기능·결제 검증 API |
| `apps/prototype` | 정적 HTML 프로토타입 |
| `packages/domain` | 도메인 스키마(zod)와 규칙 함수. 플랫폼 의존 없음 |
| `packages/contracts` · `i18n` · `legal` · `tokens` · `analytics` · `config` | API·결제 상품, 문구, 약관·처리방침 원문, 디자인 토큰, 분석 이벤트, 공용 설정 |
| `infra/` | 서버 인프라(Terraform). 서버가 생길 때 만든다 |
| `docs/` · `scripts/` · `.claude/skills/` | 문서, 저장소 도구, 공용 작업 절차 |

## 절대 규칙: 단일 출처

1. **코드 변경은 곧 문서 변경이다.** 기능이 바뀌면 `requirements.md`가, 인터페이스가 바뀌면 `packages/contracts`가 같은 PR에서 함께 바뀐다.
2. **문서가 먼저, 코드가 따라온다.** 구현하다 요구사항이나 계약이 틀렸음을 알면 코드를 비틀지 말고 문서를 고친 뒤 맞춘다.
3. **같은 사실을 두 곳에 손으로 쓰지 않는다.** 출처는 `architecture.md`의 단일 출처 표에 있다. Swift·Kotlin은 생성 파일로 받고, 생성 파일은 손으로 고치지 않고 `pnpm gen`을 다시 돌린다.
4. **`FR-ID`는 바뀌지 않는다.** 한 번 쓴 번호는 바꾸지도 재사용하지도 않는다.
5. **의존 방향**: 앱은 패키지만 가져온다. 패키지는 앱을 가져오지 않고, 앱끼리도 가져오지 않는다. `packages/domain`은 zod 외에 의존하지 않는다.
6. **의심스러우면 문서가 이긴다.** 코드와 요구사항·계약이 다르면 그 자체가 고칠 결함이다.

## 이슈 → 구현 → 클로즈

1. **이슈**: 사용자 관점으로 쓴다. 새 기능이면 `requirements.md`에 새 FR-ID를 주는 것이 첫 커밋이다. 영향받는 곳에 `area:mobile` `area:web` `area:server` `area:packages` 라벨, 한쪽 플랫폼만이면 `platform:ios`·`platform:android`를 단다. 절차: `.claude/skills/issue-to-pr`(기능·버그·문서·도구 등 저장소를 바꾸는 모든 작업)
2. **스펙**: 큰 기능은 `docs/specs/_template.md`로 `docs/specs/NNN-기능/spec.md`를 1~2쪽 쓰고, 계획을 제시해 확인받은 뒤 구현한다. 수용 기준은 `AC-1`부터 번호를 붙이고 테스트 이름과 맞춘다.
3. **구현**: `packages/domain` 규칙, `apps/server` 로직, 버그 수정은 실패하는 테스트부터 쓰고 구현과 같은 커밋에 둔다(절차: `issue-to-pr` 5단계). 커밋 본문 끝 `Refs:`·`FR:` 트레일러와 PR 본문 "연결" 칸에 이슈 번호와 FR-ID를 적고, 끝난 부분의 `[구현 필요]`를 지우거나, 일부 앱만 끝났으면 남은 플랫폼만 남긴다(`[구현 필요: 모바일]`). 검토가 끝나면 묻지 않고 PR을 연다(본문 `Closes #N`). 병합은 사용자가 정한다. 사용자가 세션에 병합을 맡긴다고 말한 PR만 그 세션이 CI 초록을 확인하고 머지 커밋으로 병합한다. 병합 전에 `gh pr view --json mergeStateStatus`가 `BEHIND`면 `gh pr update-branch`로 최신화하고 CI를 다시 확인하며, main 쪽 변경이 이 PR이 바꾼 파일과 겹치면 겹친 곳을 다시 본다. `gh pr merge`는 `.claude/settings.json`이 허용한다.
4. **클로즈**: 완료 정의가 전부 참일 때 닫힌다. 여러 PR로 나뉜 작업은 `Refs #N`으로 걸고 마지막에 직접 닫는다. 절차: `.claude/skills/close-issue`

**완료 정의**
- [ ] `requirements.md`가 최종 동작과 일치한다(`[구현 필요]`와 그 플랫폼 표시가 정확하다)
- [ ] 이슈의 수용 기준(AC)마다 테스트나 근거가 있다
- [ ] 인터페이스가 바뀌었다면 `packages/contracts`와 구현이 일치한다
- [ ] 영향받는 앱 전부에서 typecheck·test가 통과하고, 플랫폼 기능은 iOS·Android 둘 다 확인했다
- [ ] 각 구현 커밋이 이슈(`Refs:` 트레일러)와 FR-ID(`FR:` 트레일러)를 참조한다

미해결 제약·보류 작업은 저장소 안에 목록 문서를 두지 않고 `보류` 라벨 이슈(배경·영향·해소 조건)로 추적한다.

## 검증 범위

PR마다 변경 성격에 맞는 것만 로컬에서 돌린다. 무거운 검사(테스트 전체, 빌드, E2E, xcodebuild)는 한 번에 하나만 돌리고, 검증하는 동안 시뮬레이터와 다른 세션의 빌드·테스트를 돌리지 않는다. turbo는 로컬에서 `--concurrency=1`로 돌린다. 겹치면 메모리(8GB)가 모자라 관계없는 테스트가 시간 초과로 흔들린다. 흔들리면 제한 시간을 늘리지 않고 겹친 실행부터 없앤다.

"바뀐 패키지 검사"는 `pnpm turbo run lint typecheck test --filter=...[origin/main] --concurrency=1`이다. E2E(`pnpm --filter @fumineko/web e2e --workers=2`)는 프로덕션 빌드를 스스로 하므로 웹 빌드를 따로 돌리지 않고, 웹 의존성이나 라우트가 바뀌었으면 E2E 뒤 `pnpm --filter @fumineko/web size`를 더한다.

| 변경 | 로컬에서 돌릴 것 |
| --- | --- |
| 문서만 | 커밋 훅 |
| 테스트 파일만 | 그 테스트 파일 |
| 한 화면의 CSS·문구 | 바뀐 패키지 검사, 그 화면의 E2E 파일, 바뀐 화면의 390px 스크린샷을 PR에 |
| 한 기능 | 바뀐 패키지 검사, 관련 E2E 파일과 `@core` |
| 여러 화면이 함께 쓰는 곳(`globals.css`, `shared/ui`, `packages/tokens`, 레이아웃, `store`, `platform/`) | 위에 더해 전체 E2E 한 번, 오늘·돌아보기·후미 탭 스크린샷 |
| `REVIEW.md` 1~5번 영역 | 위에 더해 커밋별 검사(Git 규칙 8번), `packages/domain` 규칙이면 뮤테이션(`issue-to-pr` 6단계) |
| 앱 출시(TestFlight 업로드) 전 | main에서 전체 E2E 한 번, 앱 묶음 빌드(`build:web`), 실제 기기 체크리스트(`apps/mobile/AGENTS.md` "출시 전 실제 기기"). 생성, lint, 타입 검사, 단위 테스트는 각 PR이 통과했으므로 다시 돌리지 않고, 서명·entitlements·Info.plist는 업로드 처리가 검사한다 |

생성 파일 출처(`packages/i18n`·`tokens`·`contracts`)가 바뀌면 `pnpm gen && git diff --exit-code`, `scripts/`가 바뀌면 `node --test scripts/*.test.mjs`, 규칙 파일이 바뀌면 `node scripts/check-agent-docs.mjs`를 더한다. CI가 돌면 전체 E2E, 빌드, 번들 크기는 CI에 맡기고 로컬은 표에서 "전체 E2E"를 뺀다. 앱 출시 전 줄은 그대로다.

## 처음 클론했을 때

```bash
git config core.hooksPath .githooks
```

커밋 메시지와 규칙 파일 짝을 검사하는 훅이 켜진다. Claude Code가 이 저장소를 처음 열 때 묻는 `frontend-fundamentals@toss` 플러그인 설치를 승인한다(`.claude/settings.json`이 커밋으로 고정한다). 프론트엔드 PR 리뷰에 쓴다. 커밋 제목과 이슈 번호를 한 줄로 보려면 별칭을 둔다.

```bash
git config alias.lg "log --format='%h %s  %(trailers:key=Refs,valueonly,separator=%x2C )'"
```

`git lg`는 `3489ffa docs(agents): 요약  #23`처럼 보인다. 앱 패키지가 생기면 `pnpm install`의 `prepare` 스크립트가 같은 일을 한다.

## Git 규칙

1. **`main`에 직접 푸시하지 않는다.** `git fetch origin` 뒤 `origin/main`에서 브랜치를 파고(`git switch -c <브랜치> origin/main`), 푸시한 뒤 PR로 병합한다.
   작업을 시작할 때 `gh run list --branch main --workflow CI -L1`로 main이 초록인지 본다. 붉으면(열린 `main-red` 이슈가 있으면) 새 PR을 병합하기 전에 그 실패부터 알린다.
   job이 실패가 아니라 시작되지 못했으면(주석에 "spending limit") Actions 무료 분량을 다 쓴 것이다. 계정 예산이 $0이라 과금 대신 다음 달 1일까지 멈춘다. 그동안 PR마다 "검증 범위" 표대로 로컬에서 돌리고, `infra/supabase`가 바뀌었으면 `infra/supabase/test/run.sh`, `infra/supabase/backup/test.sh`(age 필요), `deno test infra/supabase/functions/`를 더한다. 명령과 결과를 PR "검증" 칸에 적고 CI 초록 대신 그것과 독립 리뷰어의 실행 결과로 병합을 판단한다.
   병합은 머지 커밋으로 하고(squash·rebase 금지), 병합한 브랜치는 지운다. 로컬에 커밋을 쌓아두지 않는다.
2. **같은 클론에서 AI 세션을 둘 이상 돌리면 저장소를 고치는 세션은 각자 워크트리에서 일한다.**
   `git worktree add ../.worktrees/<이름> -b <브랜치> origin/main`. 한 폴더를 함께 쓰면 한쪽의 `git switch`가 다른 쪽 커밋을 엉뚱한 브랜치에 넣는다. 병합 뒤 `git worktree remove`.
3. **브랜치 이름**은 `type/짧은-설명`이다. 예: `feat/daily-entry`, `docs/requirements`, `fix/timer-midnight`.
4. **커밋 메시지**는 Conventional Commits를 따른다: 제목 `type(scope): 한국어 요약`, 본문 끝에 트레일러
   - 요약은 한국어 평서문("~한다"), 마침표 없이. 부연은 괄호가 아니라 `·`로 잇는다. 제목은 72자 안쪽, 넘치는 설명은 본문에.
   - type: `feat` `fix` `docs` `refactor` `style` `test` `chore` `perf` `build` `ci`
   - scope는 FR 도메인 소문자(`entry` `note` `timer` `streak` `billing` …)나 영역(`proto` `repo` `deps` `ci` `agents` `adr` `readme`)이다.
   - 제목에는 번호를 쓰지 않는다. 이슈 번호는 `Refs:`, FR·NFR-ID는 `FR:` 트레일러로 본문 마지막 문단에 적는다.
     이슈가 있는 작업은 `Refs:` 필수(콜론을 붙인다. PR 본문의 `Refs #N`과 다르다), 기능·계약을 건드리면 `FR:`도 필수다. 예:
     ```
     feat(timer): 완료하면 영구 마디를 만든다

     Refs: #12
     FR: FR-TIMER-02, NFR-TIME-01
     ```
     찾을 때는 `git log --grep "^Refs: .*#12\b"`, `git log --grep "^FR:.*FR-TIMER-02"`.
   - **Co-Authored-By 등 AI 도구 표기를 넣지 않는다.**
5. **이슈·PR 제목은 `type(scope): 한국어 요약`만** 쓴다. 이슈 번호는 PR 본문 `Closes #N`이, FR-ID는 PR 본문 "연결" 칸이 담는다.
   병합 커밋 제목은 GitHub이 `PR 제목 (#PR)`로 만든다. 이슈 번호는 제목에 두 번 쓰지 않는다. 이슈와 PR이 같은 번호 공간이라 제목에 번호가 둘이면 어느 쪽이 PR인지 헷갈린다.
   이슈로 가는 길은 PR 본문 `Closes #N`(병합하면 이슈가 닫히고 이슈 페이지에 PR이 걸린다)과 일반 커밋의 `Refs:` 트레일러(`git lg`에서 제목 옆에 보인다) 둘이다.
6. **PR은 한 가지 일만 담고, 사람이 읽어야 하는 변경은 400줄 안쪽**으로 둔다. 에셋·잠금 파일·생성 파일·삭제만 있는 변경은 세지 않는다.
   PR 본문은 `.github/pull_request_template.md`를 순서대로 모두 채운다(해당 없으면 "해당 없음").
   **맨 위 "한눈에" 세 줄은 사람이 읽는다.** 바뀌는 것, 꼭 봐 줄 곳, 위험만 쉬운 말로 쓰고, 근거와 세부는 아래 칸에 둔다.
7. **코드가 바뀐 PR은 열기 전에 `/code-review`를 `REVIEW.md` 기준으로 돌리고**, 지적과 처리를 PR의 "코드 리뷰" 표에 적는다.
   리뷰는 작성 세션이 아니라 대화 맥락 없는 리뷰어(`.claude/agents/code-reviewer`)가 이슈와 diff만 보고 하며, 이슈 AC마다 충족 여부도 판정한다. 방법은 `issue-to-pr` 6단계.
   웹 화면 코드(`apps/web`, 화면에 쓰는 패키지)에 붙일 FF(`/frontend-fundamentals:review`)·Vercel(`vercel-react-best-practices` 대조) 리뷰와 `/code-review` 수준은 줄 수보다 변경 성격으로 정하고, 지적은 같은 표에 출처와 함께 적는다.
   `apps/mobile`의 네이티브 코드(Swift·Kotlin, Xcode·Gradle 설정, Capacitor 설정)는 화면이 웹에 있어 FF·Vercel 없이 `/code-review`만 돌린다.

   | 변경 성격 | 리뷰 |
   | --- | --- |
   | 문서·문구·단순 스타일 | 코드면 `/code-review` `medium`과 AC 대조. FF·Vercel은 "해당 없음" |
   | 일반 기능·상태 변경 | `/code-review` `medium`과 AC 대조 |
   | 저장·날짜·결제·개인정보(`REVIEW.md` 1~5번) | `/code-review` `high`, 실패·복구 테스트 확인 |
   | 컴포넌트 책임·상태 구조(새 컴포넌트·훅·상태, 나누기·합치기) | FF를 더한다 |
   | 라우팅·데이터 로딩·번들·렌더링 성능(`app/` 라우트, 웹 번들 예산) | Vercel을 더한다 |

   - 문구·스타일이라도 개인정보 안내·접근성·동작에 영향을 주면 그 위험의 행을 따른다. 성격으로 가르기 애매하면 `.tsx`·`.css` 변경이 30줄 이상일 때 FF를 더한다.
   - `*.md`, `docs/`, `.github/`, `scripts/`, e2e, 설정 파일, 테스트 파일뿐이거나 `.tsx`·`.css` 없이 `packages/domain`·`packages/contracts` 로직만 바뀌면 FF·Vercel 칸은 "해당 없음" 한 줄로 적는다.
   - `/code-review`는 코드가 바뀌면 크기와 상관없이 돌리고, 리뷰한 `base..head` SHA를 남긴다. 리뷰 뒤 동작이 바뀌면 처음부터 다시 돌리지 않고 그 head 이후 변경분과 영향 범위만 다시 본다.
   돌려야 하는 리뷰를 못 돌렸으면 "다음에"로 넘기지 말고 PR을 열지 않는다.
   `막음` 지적이 남아 있으면 병합하지 않는다. 문서만 바뀐 PR은 생략한다.
8. **커밋은 혼자서 typecheck·test가 통과하는 단위로, 사람이 읽는 변경 400줄 안쪽으로 나눈다.** PR과 달리 넘기지 않는다(커밋은 언제든 더 나눌 수 있다). 세지 않는 것은 6번과 같고, 밖에서 받아 그대로 둔 원본(스킬 등)도 세지 않는다.
   기능 코드와 그 테스트·스냅샷은 같은 커밋에, 잠금 파일·생성 파일은 그것을 만든 변경과 같은 커밋에 둔다.
   새 도구·의존성 도입(`package.json`·설정 파일·잠금 파일이 함께 들어오는 것)과 파일 이동·이름 변경은 그것을 쓰거나 고치는 커밋과 따로 둔다.
   PR을 열기 전에 찾은 결함은 `git commit --fixup=<대상>`으로 고치고 `git rebase --autosquash origin/main`으로 합친다. PR을 연 뒤의 리뷰 지적은 새 커밋으로 더하고 강제 푸시하지 않는다.
   로직 커밋이 둘 이상인 PR은 열기 전에 `git rebase --exec "pnpm turbo run typecheck test --filter=...[origin/main] --concurrency=1" origin/main`으로 모든 커밋을 확인한다. 커밋이 하나면 바뀐 패키지 검사가 같은 일을 한다. `fixup!` 커밋이 남지 않게 한다.

`.githooks/commit-msg`가 4번의 형식(제목 길이, 제목 속 FR-ID, `FR:` 트레일러)과 대시 금지를 검사한다. `fixup!` 커밋은 합쳐질 것이라 검사하지 않고, `amend!` 커밋은 대상의 새 메시지가 될 본문을 검사한다. `.githooks/pre-commit`은 `AGENTS.md`마다 그것을 불러오는 `CLAUDE.md`가 있는지, 하위 `AGENTS.md`가 라우팅 표에 있는지 저장소 전체에서 검사한다(`.claude/skills/` 안은 스킬 본문이라 뺀다). 이미 어긋난 짝이 있으면 다른 커밋도 막히니 그것부터 고친다. CI(`pr.yml`)는 PR의 모든 커밋에 같은 메시지 검사를 하고, 코드가 바뀐 PR의 "수용 기준" 표에 "독립 리뷰" 칸이 비었거나 최종 판정(괄호 밖 `→` 마지막 단계)이 `미충족`·`근거 없음`·`실행 안 함`이면 실패한다.

## 글쓰기 규칙

- **em dash(U+2014)·en dash(U+2013)를 쓰지 않는다.** 앱 문구, 문서, 주석, 커밋·이슈·PR 모두. 부연은 `·`·쉼표·문장 나누기로, 범위는 `~`로 쓴다.
- **서비스 문구(화면 글, 번역 문구, 탭 제목, 기록에 끼우는 구분자)에는 가운뎃점(U+00B7)을 쓰지 않는다.** 문장 나누기, 줄 나누기, 간격으로 구분한다. 문서·주석·커밋·이슈·PR에서는 위 규칙대로 쓴다. 문구 테스트와 웹 테스트가 막는다.
- **문서와 주석은 현재 상태만 서술한다.** 변경 이력은 커밋 메시지가 담당한다. 주석에 FR-ID·이슈 번호를 적지 않는다.
  예외는 `docs/tech/adr/`다. 결정이 바뀌면 고치지 않고 새 ADR을 써서 이전 것을 `Superseded by`로 표시한다.
- 문서를 쓰는 방식은 `docs/documentation-guide.md`를 따른다: 의도는 마크다운, 계약(타입·이벤트·상품 ID·번역 키)은 코드.

## 작업별 문서 라우팅: 코드를 만지기 전에 이 문서부터

| 작업이 닿는 영역 | 먼저 읽을 것 |
| --- | --- |
| 어떤 기능을 왜 만드는가 | `docs/product/requirements.md`의 해당 FR |
| 길이·마디·함께한 날·쉬어 가기 숫자와 규칙 | `packages/domain` |
| 서버 API, 백업, 결제 상품 | `packages/contracts`, `docs/tech/architecture.md` |
| 화면 문구 | `packages/i18n` |
| 약관, 개인정보처리방침, 동의 판 | `packages/legal` |
| 화면 디자인(배치, 우표, 후미 그림, 창 종류, 모션) | `docs/design/` |
| 색·글꼴·간격 | `packages/tokens` |
| 분석 이벤트 | `packages/analytics` |
| 패키지 경계, 환경(dev·preview·prod), CI | `docs/tech/architecture.md` |
| 외부 서비스 계정·비밀 값 | `docs/ops/accounts-and-secrets.md` |
| 웹 앱 코드(`apps/web`) | `apps/web/AGENTS.md` |
| 모바일 앱 껍데기(`apps/mobile`, iOS·Android 네이티브 프로젝트) | `apps/mobile/AGENTS.md` |

## 코드 절대 규칙

- 결제 SDK는 `apps/web/src/platform/billing/` 밖에서 import하지 않는다. Capacitor 플러그인은 `apps/web/src/platform/` 밖에서 import하지 않는다. Pro 여부는 `BillingService`(isPro·purchase·restore)로만 묻는다.
- Supabase SDK는 앱마다 `src/platform/supabase/` 밖에서 import하지 않는다. 로그인과 동기화는 `AuthService`·`SyncRepository`로만 묻는다.
- 사용자에게 보이는 문자열은 번역 키로만 쓰고 ko·en·ja를 함께 추가한다.
- 분석은 `track()`과 `EventMap`만 쓴다. 기록 본문·캐릭터 이름 같은 개인 정보는 보내지 않는다.
- 날짜 판정은 기기 로컬 날짜(`localDate`, `YYYY-MM-DD`) 유틸로만 한다.
- 허리 길이는 저장하지 않고 마디(Segment) 개수로 파생한다.
- 예시 데이터(`isSample`)는 백업·분석·함께한 날 판정에서 뺀다.
- 스키마를 바꾸면 마이그레이션·백업 버전·`docs/tech/data-model.md`를 함께 바꾼다.

## 함정: 어기면 사고

실제로 사고가 났거나 날 뻔한 일을 한 줄씩 더한다. 원인과 피하는 법을 함께 적는다.

- **규칙을 저장소 밖에 두지 않는다.** 다른 프로젝트에서 이슈·PR 대조 규칙을 상위 폴더의 `AGENTS.md`에만 두었더니, 그 폴더 밖에 있는 이 저장소에서는 읽히지 않아 대조 없이 병합됐다. 지킬 절차는 이 저장소의 `AGENTS.md`·스킬에 두고, 하위 폴더 `AGENTS.md`는 `CLAUDE.md` 짝을 함께 만든다.
- **이슈 없이 PR을 열지 않는다.** 저장소 첫 작업이나 문서만 바꾸는 작업도 같다. 이슈의 수용 기준이 없으면 PR이 맞게 했는지 대조할 기준이 없다. 이슈를 먼저 만들고, PR 본문에 `Closes #N`과 AC 대조 표를 둔다.
- `.env`는 커밋하지 않는다. 실수로 커밋했으면 값을 바꾼다(되돌리기로는 부족하다). 스토어 키는 `apps/mobile/AGENTS.md`.
- **워크트리 세션의 리뷰 서브에이전트는 주 폴더의 diff를 볼 수 있다.** `../.worktrees/`에서 일하던 세션이 `/code-review`를 서브에이전트로 돌렸더니 스킬이 주 폴더에서 `git diff`를 돌려 "diff 없음"을 냈고, 리뷰어가 알아채지 못했으면 빈 리뷰가 "코드 리뷰" 칸을 채울 뻔했다. 서브에이전트에게 작업 폴더 절대 경로를 주고 `git -C <경로> diff origin/main...HEAD`로 읽게 하며, 본 diff의 파일 수를 먼저 말하게 한다(`issue-to-pr` 6단계).
- **테스트가 실패하거나 흔들리면 원인을 추측하기 전에 실패 로그부터 본다.** E2E axe 검사가 가끔 실패했을 때 코드만 보고 원인을 두 번 잘못 짚었고, 실패 원문을 보니 다른 요소(사라지는 길이 숫자 `.burst`)였다. 다시 돌려 통과했다고 넘기지 않는다. 실패 출력, `test-results`, trace를 먼저 읽고, 그 내용(요소, 값, 줄)을 근거로 PR과 이슈에 적는다. 재실행하면 로그가 지워지니 그 전에 저장한다.
