# 커밋·브랜치·PR 규칙

커밋하거나 PR을 열기 전에 읽는다. 순서와 판단은 `.claude/skills/issue-to-pr`이, 리뷰 종류와 기준은 `REVIEW.md`가 맡는다.

## 처음 클론했을 때

```bash
git config core.hooksPath .githooks
```

커밋 메시지와 규칙 파일 짝을 검사하는 훅이 켜진다. Claude Code가 이 저장소를 처음 열 때 묻는 `frontend-fundamentals@toss` 플러그인 설치를 승인한다(`.claude/settings.json`이 커밋으로 고정한다). 프론트엔드 PR 리뷰에 쓴다. 커밋 제목과 이슈 번호를 한 줄로 보려면 별칭을 둔다.

```bash
git config alias.lg "log --format='%h %s  %(trailers:key=Refs,valueonly,separator=%x2C )'"
```

`git lg`는 `3489ffa docs(agents): 요약  #23`처럼 보인다. 앱 패키지가 생기면 `pnpm install`의 `prepare` 스크립트가 같은 일을 한다.

## 브랜치와 병합

`AGENTS.md` "Git 핵심"의 세부다.

1. **브랜치 파기**: `git fetch origin` 뒤 `git switch -c <브랜치> origin/main`으로 파고, 다 되면 푸시해 PR을 연다.
   작업을 시작할 때 `gh run list --branch main --workflow CI -L1`로 main이 초록인지 본다. 붉으면(열린 `main-red` 이슈가 있으면) 새 PR을 병합하기 전에 그 실패부터 알린다.
   job이 실패가 아니라 시작되지 못했으면(주석에 "spending limit") Actions 무료 분량을 다 쓴 것이다. 계정 예산이 $0이라 과금 대신 다음 달 1일까지 멈춘다. 그동안 PR마다 아래 "검증 범위" 표대로 로컬에서 돌리고, `infra/supabase`가 바뀌었으면 `infra/supabase/test/run.sh`, `infra/supabase/backup/test.sh`(age 필요), `deno test infra/supabase/functions/`를 더한다. 명령과 결과를 PR "검증" 칸에 적고 CI 초록 대신 그것과 독립 리뷰어의 실행 결과로 병합을 판단한다.
   병합한 브랜치는 지운다. 로컬에 커밋을 쌓아두지 않는다.
2. **워크트리**: `git worktree add ../.worktrees/<이름> -b <브랜치> origin/main`. 한 폴더를 함께 쓰면 한쪽의 `git switch`가 다른 쪽 커밋을 엉뚱한 브랜치에 넣는다. 병합 뒤 `git worktree remove`.
3. **브랜치 이름**은 `type/짧은-설명`이다. 예: `feat/daily-entry`, `docs/requirements`, `fix/timer-midnight`.
4. **병합은 사용자가 정한다.** 사용자가 세션에 병합을 맡긴다고 말한 PR만 그 세션이 CI 초록을 확인하고 병합한다. 병합 전에 `gh pr view --json mergeStateStatus`가 `BEHIND`면 `gh pr update-branch`로 최신화하고 CI를 다시 확인하며, main 쪽 변경이 이 PR이 바꾼 파일과 겹치면 겹친 곳을 다시 본다. `gh pr merge`는 `.claude/settings.json`이 허용한다.

## 커밋 메시지

Conventional Commits를 따른다: 제목 `type(scope): 한국어 요약`, 본문 끝에 트레일러.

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

## 이슈·PR 제목과 본문

- **이슈·PR 제목은 `type(scope): 한국어 요약`만** 쓴다. 이슈 번호는 PR 본문 `Closes #N`이, FR-ID는 PR 본문 "연결" 칸이 담는다.
  병합 커밋 제목은 GitHub이 `PR 제목 (#PR)`로 만든다. 이슈 번호는 제목에 두 번 쓰지 않는다. 이슈와 PR이 같은 번호 공간이라 제목에 번호가 둘이면 어느 쪽이 PR인지 헷갈린다.
  이슈로 가는 길은 PR 본문 `Closes #N`(병합하면 이슈가 닫히고 이슈 페이지에 PR이 걸린다)과 일반 커밋의 `Refs:` 트레일러(`git lg`에서 제목 옆에 보인다) 둘이다.
- **PR은 한 가지 일만 담고, 사람이 읽어야 하는 변경은 400줄 안쪽**으로 둔다. 에셋·잠금 파일·생성 파일·삭제만 있는 변경은 세지 않는다.
  PR 본문은 `.github/pull_request_template.md`를 순서대로 모두 채운다(해당 없으면 "해당 없음").
  **맨 위 "한눈에" 세 줄은 사람이 읽는다.** 바뀌는 것, 꼭 봐 줄 곳, 위험만 쉬운 말로 쓰고, 근거와 세부는 아래 칸에 둔다.
- **코드가 바뀐 PR은 열기 전에 독립 리뷰를 돌린다.** 어떤 리뷰를 어떤 수준으로 붙이는지는 `REVIEW.md` "리뷰 고르기"가 정한다. 돌려야 하는 리뷰를 못 돌렸으면 "다음에"로 넘기지 말고 PR을 열지 않는다. `막음` 지적이 남아 있으면 병합하지 않는다. 문서만 바뀐 PR은 생략한다.

## 커밋 나누기

**커밋은 혼자서 typecheck·test가 통과하는 단위로, 사람이 읽는 변경 400줄 안쪽으로 나눈다.** PR과 달리 넘기지 않는다(커밋은 언제든 더 나눌 수 있다). 세지 않는 것은 PR과 같고, 밖에서 받아 그대로 둔 원본(스킬 등)도 세지 않는다.

- 기능 코드와 그 테스트·스냅샷은 같은 커밋에, 잠금 파일·생성 파일은 그것을 만든 변경과 같은 커밋에 둔다.
- 새 도구·의존성 도입(`package.json`·설정 파일·잠금 파일이 함께 들어오는 것)과 파일 이동·이름 변경은 그것을 쓰거나 고치는 커밋과 따로 둔다.
- PR을 열기 전에 찾은 결함은 `git commit --fixup=<대상>`으로 고치고 `git rebase --autosquash origin/main`으로 합친다. PR을 연 뒤의 리뷰 지적은 새 커밋으로 더하고 강제 푸시하지 않는다.
- 로직 커밋이 둘 이상인 PR은 열기 전에 `git rebase --exec "pnpm turbo run typecheck test --filter=...[origin/main] --concurrency=1" origin/main`으로 모든 커밋을 확인한다(커밋별 검사). 커밋이 하나면 바뀐 패키지 검사가 같은 일을 한다. `fixup!` 커밋이 남지 않게 한다.

## 검증 범위

PR마다 변경 성격에 맞는 것만 로컬에서 돌린다. 무거운 검사는 한 번에 하나만 돌린다는 원칙은 `AGENTS.md`에 있다. turbo는 로컬에서 `--concurrency=1`로 돌린다.

"바뀐 패키지 검사"는 `pnpm turbo run lint typecheck test --filter=...[origin/main] --concurrency=1`이다. E2E(`pnpm --filter @fumineko/web e2e --workers=2`)는 프로덕션 빌드를 스스로 하므로 웹 빌드를 따로 돌리지 않고, 웹 의존성이나 라우트가 바뀌었으면 E2E 뒤 `pnpm --filter @fumineko/web size`를, 글꼴이나 `[lang]/layout.tsx`가 바뀌었으면 `pnpm --filter @fumineko/web fonts`도 더한다.

| 변경 | 로컬에서 돌릴 것 |
| --- | --- |
| 문서만 | 커밋 훅 |
| 테스트 파일만 | 그 테스트 파일 |
| 한 화면의 CSS·문구 | 바뀐 패키지 검사, 그 화면의 E2E 파일, 바뀐 화면의 390px 스크린샷을 PR에. `pnpm --filter @fumineko/web figma:affected`가 대상을 고르면 그 대조 검사와 붙인 이미지(`test-results/figma/`)도 PR에 |
| 한 기능 | 바뀐 패키지 검사, 관련 E2E 파일과 `@core` |
| 여러 화면이 함께 쓰는 곳(`globals.css`, `shared/ui`, `packages/tokens`, 레이아웃, `store`, `platform/`) | 위에 더해 전체 E2E 한 번, 오늘·돌아보기·후미 탭 스크린샷 |
| `REVIEW.md` 1~5번 영역 | 위에 더해 커밋별 검사("커밋 나누기"), `packages/domain` 규칙이면 뮤테이션(`issue-to-pr` 6단계) |
| 앱 출시(TestFlight 업로드) 전 | main에서 전체 E2E 한 번, 앱 묶음 빌드(`build:web`), 실제 기기 체크리스트(`apps/mobile/AGENTS.md` "출시 전 실제 기기"). 생성, lint, 타입 검사, 단위 테스트는 각 PR이 통과했으므로 다시 돌리지 않고, 서명·entitlements·Info.plist는 업로드 처리가 검사한다 |

생성 파일 출처(`packages/i18n`·`tokens`·`contracts`)가 바뀌면 `pnpm gen && git diff --exit-code`, `scripts/`가 바뀌면 `node --test scripts/*.test.mjs`, 규칙 파일이 바뀌면 `node scripts/check-agent-docs.mjs`를 더한다. CI가 돌면 전체 E2E, 빌드, 번들 크기는 CI에 맡기고 로컬은 표에서 "전체 E2E"를 뺀다. 앱 출시 전 줄은 그대로다.

## 훅과 CI가 검사하는 것

`.githooks/commit-msg`가 "커밋 메시지"의 형식(제목 길이, 제목 속 FR-ID, `FR:` 트레일러)과 대시 금지를 검사한다. `fixup!` 커밋은 합쳐질 것이라 검사하지 않고, `amend!` 커밋은 대상의 새 메시지가 될 본문을 검사한다. `.githooks/pre-commit`은 `AGENTS.md`마다 그것을 불러오는 `CLAUDE.md`가 있는지, 하위 `AGENTS.md`가 루트 라우팅 표에 있는지 저장소 전체에서 검사한다(`.claude/skills/` 안은 스킬 본문이라 뺀다). 이미 어긋난 짝이 있으면 다른 커밋도 막히니 그것부터 고친다. CI(`pr.yml`)는 PR의 모든 커밋에 같은 메시지 검사를 하고, 코드가 바뀐 PR의 "수용 기준" 표에 "독립 리뷰" 칸이 비었거나 최종 판정(괄호 밖 `→` 마지막 단계)이 `미충족`·`근거 없음`·`실행 안 함`이면 실패한다.
