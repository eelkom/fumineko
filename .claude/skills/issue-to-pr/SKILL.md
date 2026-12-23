---
name: issue-to-pr
description: 저장소 파일을 바꾸는 모든 작업(기능, 버그, 문서, 프로토타입, 규칙·도구)을 이슈에서 PR까지 끌고 간다. 의도를 맞추고, 중복 이슈를 확인하고, 이슈를 열고(기능이면 FR-ID와 requirements.md), origin/main에서 브랜치를 파 커밋하고, 검토한 뒤 묻지 않고 PR을 연다. "기능 추가", "고쳐 줘", "문서 바꿔", "작업 시작", "PR 올려" 같은 요청에 쓴다. 질문에 답하거나 파일을 읽기만 하는 일에는 쓰지 않는다.
---

# 이슈에서 PR까지

규칙의 원문은 `AGENTS.md`의 "이슈 → 구현 → 클로즈", `docs/tech/git-workflow.md`, `REVIEW.md`다. 여기에는 순서와 이 저장소만의 판단만 적는다.

## 1. 의도를 맞춘다

이슈를 쓰기 전에 세 가지를 한두 문장씩 정한다. 대화에서 이미 분명하면 묻지 않고 적기만 한다.

- **배경**: 왜 하는가. 어떤 문제나 관찰에서 나왔는가.
- **바뀌는 것**: 기능이면 사용자가 무엇을 경험하는가(화면 구조·API는 적지 않는다). 그 밖이면 무엇이 어떻게 달라지는가.
- **하지 말 것**: 이번에 넓히지 않을 범위.

"흔들리지 않는 원칙"(처벌 없음, 기록 보존, 하루 1~2분, 돈으로 허리를 사지 않음)과 부딪히면 멈추고 알린다.

## 2. 이미 있는지 본다

```bash
gh issue list --state all --search "<핵심어>" --limit 10
grep -n "<핵심어>" docs/product/requirements.md
```

열린 이슈가 있으면 거기서 이어 간다. 기존 FR의 동작을 바꾸면 새 번호를 만들지 않고 그 FR-ID를 쓴다.

## 3. 기능이면 FR-ID를 정한다

도메인은 requirements.md 절 제목 끝 괄호다(`## G. 집중 타이머 (TIMER)`). 다음 번호는 그 도메인에서 **쓰인 적 있는 가장 큰 번호 + 1**이다. 지금 문서에 없어도 과거에 쓰였으면 재사용하지 않는다.

```bash
D=TIMER
grep -oE "FR-$D-[0-9]+" docs/product/requirements.md | sort -t- -k3 -n | tail -1
git log -p --all -S "FR-$D-" -- docs/product/requirements.md | grep -oE "FR-$D-[0-9]+" | sort -t- -k3 -n | tail -1
```

## 4. 이슈를 연다

| 작업 | 양식 | 제목 | 라벨 |
| --- | --- | --- | --- |
| 기능 | `.github/ISSUE_TEMPLATE/feature.yml` | `feat(<도메인>): <사용자 관점 한 문장>` | `type:feature` |
| 버그 | `bug.yml` | `fix(<도메인>): <요약>` | `type:bug` |
| 문서·도구·프로토타입·잡무 | `task.yml` | `docs·chore·feat(<영역>): <요약>` | `type:docs` 또는 `type:task` |

`gh issue create`는 양식을 쓰지 못하므로 본문을 양식 모양 그대로 쓴다: 양식의 `label`마다 `### <label>` 제목과 값을, 양식 순서대로. 양식의 구분선(`---` 마크다운 칸) 자리에는 본문에도 `---` 줄을 넣는다. 웹 양식은 구분선을 본문에 남기지 않으므로 손으로 쓸 때만 생긴다. 1의 세 가지는 "배경 · 의도", "사용자가 경험하는 것"(또는 "바뀌는 것"), "범위 밖"에 들어간다. 수용 기준은 `AC-1`부터 번호를 붙인다. `area:*` 라벨을 달고, 한쪽 플랫폼만이면 `platform:*`도 단다.

```bash
gh issue create --title "<제목>" --label <type> --label <area> --body-file <본문 파일>
```

기능이 크면(화면 상태가 셋 이상이거나 데이터 변경이 있으면) `docs/specs/_template.md`로 스펙을 따로 쓰고 계획을 확인받는다.

**모호성 점검**: 이슈에 AC가 셋 이상이거나 다른 세션이나 사람에게 넘기는 이슈면 한다. `ambiguity-planner` 에이전트 둘에게 이슈 번호만 주어 서로 모르게 구현 계획(바꿀 파일, 순서, AC마다 확인 방법)을 짜게 하고, 두 계획이 갈리는 곳을 이슈에 고쳐 적는다. 이슈 본문 끝에 "모호성 점검: 고친 곳" 한 줄을 남긴다(고칠 곳이 없으면 "없음"). `보류` 라벨 이슈는 다시 시작할 때 한다.

## 5. 브랜치와 커밋

```bash
git fetch origin
git switch -c <type>/<짧은-영문-이름> origin/main
```

다른 세션과 클론을 함께 쓰면 워크트리에서 한다(`git-workflow.md` "브랜치와 병합" 2).

- 기능이면 첫 커밋은 requirements.md다. 새 FR은 그 도메인 절의 **끝**에 `### FR-<도메인>-NN  <제목>`, 아직 없는 부분은 문장 끝에 `[구현 필요]`(일부 앱에만 있으면 남은 플랫폼을 `[구현 필요: 모바일]`처럼). 숫자는 `packages/domain`, 인터페이스는 `packages/contracts`를 같은 PR에서 고친다.
- 커밋 제목은 `type(scope): 요약`만. 본문 끝에 `Refs: #N`, FR이 있으면 같은 문단에 `FR: FR-<도메인>-NN`.
- **테스트 먼저(TDD)**: 테스트를 구현보다 먼저 쓰면 기대값이 구현이 아니라 FR과 AC에서 온다.
  - 대상: `packages/domain`의 새 기능과 규칙 변경, `apps/server` 로직, 모든 영역의 버그 수정(버그를 재현하는 테스트부터). 화면 버그도 동작이나 상태 버그처럼 테스트로 재현할 수 있으면 대상이다.
  - 대상 아님: 화면 컴포넌트, 애니메이션, 배치, `apps/prototype`, 문구, 설정.
  - 순서: AC 하나를 테스트로 쓰고, 실패를 확인하고(레드), 통과할 만큼 구현하고(그린), 테스트가 통과하는 채로 정리한다(리팩터). AC마다 되풀이한다.
  - 테스트와 구현은 같은 커밋에 둔다(`git-workflow.md` "커밋 나누기"). 실패하는 테스트만 따로 커밋하지 않는다.
  - AC마다 근거를 셋으로 나눠 적어 두었다가 PR "수용 기준" 표 근거 칸과 6단계 리뷰어 입력에 쓴다. PR에 TDD 대상이 아닌 AC가 섞여 있으면 대상 AC에만 쓴다.
    - 레드: 테스트 이름과 실패 메시지 한 줄. 함수가 없어 실패했으면 그렇게 적고, 최종 테스트에 FR·AC에서 온 기대값과 경계 사례가 있는지 본다. 버그 수정이면 기존 동작이 기대와 어떻게 달랐는지 적는다.
    - 그린: 고친 뒤 통과한 테스트나 명령.
    - 리뷰 뒤 더한 테스트: "리뷰 뒤 더함"이라고 적고, 할 수 있으면 고치기 전 코드에서도 실패하는지 확인해 함께 적는다.
    - 예: `| AC-5 | 예 | "AC-5 동의 기록이 없는 계정이면 동기화하지 않는다". 레드: expected 'synced' to be 'needs_terms'. 그린: syncController.test.ts 통과 | 충족 |`

- **Figma를 따르는 화면**: 화면을 Figma에 맞춰 새로 만들거나 크게 고치면 그 화면이 Figma 대조 대상(`apps/web/e2e/figma/targets.ts`)에 있는지 보고, 없으면 대상과 스냅샷을 더한다. 만드는 동안에는 필요할 때 대조 검사를 돌린다. 명령과 규칙은 `docs/design/design-system.md` "Figma 대조 검사". Figma 플러그인이 연결되지 않으면 사용자에게 Figma 데스크톱에서 "Figma Local Bridge"를 이름 `fumineko`로 켜 달라고 한다.

## 6. 검토한다

- PR을 열기 직전 `pnpm --filter @fumineko/web figma:affected`를 돌린다. 대상을 고르면 알려 준 명령으로 Figma 대조 검사를 돌리고 결과 표와 붙인 이미지(`apps/web/test-results/figma/<대상>.png`)를 PR "검증" 칸에 남긴다. 실패한 채로 PR을 열지 않는다. 대상이 없으면 "Figma 대조: 대상 없음"만 적는다.
- `git-workflow.md` "검증 범위" 표가 정한 검사만 돌리고 결과를 남긴다. 무거운 검사는 하나씩 돌린다.
- `packages/domain/src`의 규칙 파일(`schema.ts`·`index.ts`·`deps.ts`·`repository.ts` 밖)이 바뀌었으면 바뀐 파일에만 뮤테이션 테스트를 돌려 생존 목록을 리뷰어 입력으로 남긴다. 다른 무거운 실행이 없을 때 돌린다(`pgrep -fl 'vitest|playwright|next (dev|build)|stryker'`).
  ```bash
  files=$(git diff --name-only --diff-filter=AMR origin/main...HEAD -- 'packages/domain/src/*.ts' | grep -vE '^packages/domain/src/(schema|index|deps|repository)\.ts$' | sed 's#^packages/domain/##' | paste -sd, -)
  pnpm --filter @fumineko/domain mutation --mutate "$files" > <스크래치>/mutation.log 2>&1
  node scripts/report-mutation.mjs packages/domain/reports/mutation/mutation.json packages/domain/ > <스크래치>/mutation.md
  ```
  PR을 연 뒤에는 CI `mutation` job 요약이 같은 목록을 보여 준다.
- 커밋 단위를 확인한다(`git-workflow.md` "커밋 나누기"). 커밋마다 사람이 읽는 변경이 400줄 안쪽인지 `git log --stat origin/main..HEAD`로 보고, 넘으면 나눈다. 로직 커밋이 둘 이상이면 모든 커밋이 혼자 통과하는지 돌린다.
  ```bash
  git rebase --autosquash origin/main
  git rebase --exec "pnpm turbo run typecheck test --filter=...[origin/main] --concurrency=1" origin/main
  git log --format=%s origin/main..HEAD | grep -E "^(fixup|amend)!" && echo "fixup 커밋이 남았다"
  ```
- 코드가 바뀌었으면 PR을 열기 전에 `/code-review`를 돌린다. 문서만 바뀌었으면 생략한다.
  - 수준과 FF·Vercel을 붙일지는 `REVIEW.md` "리뷰 고르기"의 변경 성격 표로 정한다. 기록 저장·마이그레이션·날짜·결제·개인 정보(`REVIEW.md` 1~5번)를 건드리면 `high`, 그 밖은 `medium`.
  - **작성 세션에서 돌리지 않는다.** `code-reviewer` 에이전트에 맡긴다. 작성자의 가정을 공유하지 않아야 같은 실수를 놓치지 않고, 이슈만으로 판단이 안 되면 이슈가 부실하다는 신호다. 주는 것은 작업 폴더 절대 경로, 이슈 번호, 수준, TDD 대상이면 AC마다 레드 출력 한 줄뿐이다. 작성 세션의 설명, 계획, PR 본문 초안은 주지 않는다. 읽는 법과 돌려줄 것은 에이전트 정의에 있다.
  - 결과 첫 줄의 "본 diff"가 `git diff --stat origin/main...HEAD`와 다르거나 0이면 결과를 버리고 다시 돌린다. 돌린 수준과 본 diff 줄(`base..head` SHA 포함)을 PR "코드 리뷰" 칸 위에 적는다.
  - 결과의 지적은 "코드 리뷰" 표에, AC 판정은 "수용 기준" 표의 "독립 리뷰" 칸에 그대로 옮긴다. `미충족`·`근거 없음`이 있으면 고치거나 이슈의 AC를 고치고, 칸에 `미충족 → 고침: 무엇을`처럼 이어 적는다. 괄호 밖 마지막 단계가 `미충족`·`근거 없음`·`실행 안 함`이면 `pr.yml`이 실패한다.
  - 변경 성격 표가 FF·Vercel을 더하라고 하면 돌린다. "해당 없음"으로 적는 경우도 그 표 아래 목록을 따른다.
    - 토스 FF: 맥락 없는 `frontend-fundamentals:reviewer` 에이전트를 `model: sonnet`으로 불러 작업 폴더 절대 경로와 diff 범위만 준다. Critical은 `막음`, Warning은 `권장`, Suggestion은 `참고`로 옮긴다.
    - Vercel: `vercel-react-best-practices` 스킬을 불러와 바뀐 컴포넌트를 규칙과 대조한다. 이 저장소 결정과 다른 규칙은 `SOURCE.md`를 따른다.
    - 플러그인이 없으면(`claude plugin list`) 설치를 승인받고 돌린다. 돌리지 못한 채 "다음에"로 넘기지 않는다.
  - `막음` 지적은 고치고, 지적과 처리를 PR "코드 리뷰" 표에 출처(`/code-review`·FF·Vercel)와 함께 적는다.
  - 리뷰 결과를 모두 받은 뒤 한꺼번에 고친다. 고친 뒤에는 리뷰를 처음부터 다시 돌리지 않고, 기록한 head 이후 변경분과 그 영향 범위만 확인한다.
- 커밋별 검사(`git rebase --exec`, 로직 커밋이 둘 이상일 때)와 E2E는 fixup마다 돌리지 않고 PR을 열기 직전에 한 번 돌린다. 리뷰어가 테스트를 직접 돌리는 동안 작성 세션은 무거운 검사를 돌리지 않는다.

## 7. 묻지 않고 PR을 연다

푸시한 뒤 `.github/pull_request_template.md`를 위에서부터 채워 바로 연다.

- 제목은 `type(scope): 요약`만. 이슈 번호와 FR-ID는 "연결" 칸에.
- "한눈에" 첫 줄은 바뀌기 전 → 후를 쉬운 말 한 줄로. 근거는 아래 칸에.
- "수용 기준" 표의 근거 칸은 증거로 채운다: 테스트 이름, 명령 출력, 스크린샷·링크. "예"만 적지 않는다.
- 이슈를 이 PR로 끝내면 `Closes #N`, 일이 남으면 `Refs #N`.
- "기록할 만한 것" 칸: 막혔던 문제, 버린 대안, 결과 숫자가 있으면 문제 · 대안 · 결정과 이유 · 결과를 2~4줄로 쓰고 `--label 포트폴리오`를 단다. 없으면 "해당 없음".

```bash
git push -u origin HEAD
gh pr create --base main --title "<제목>" --body-file <본문 파일>
```

사용자에게 이슈·PR 링크와 "한눈에" 세 줄을 알린다. 병합은 사용자가 정한다. 사용자가 세션에 병합을 맡긴다고 말한 PR만 그 세션이 CI 초록을 확인하고 머지 커밋으로 병합한다. 병합 전에 `gh pr view --json mergeStateStatus`가 `BEHIND`면 `gh pr update-branch`로 최신화하고 CI를 다시 확인하며, main 쪽 변경이 이 PR이 바꾼 파일과 겹치면 겹친 곳을 다시 본다(`git-workflow.md` "브랜치와 병합" 4와 같은 문장이다). `Refs`로 남긴 이슈는 마지막 PR 뒤 `close-issue`로 닫는다.

## 세션과 서브에이전트

- 명령 결과, 실패 로그 원문, 대상이 분명한 파일 찾기는 Haiku나 Sonnet 서브에이전트에 맡기고 해석 없이 원문만 받는다. 원인 판단과 설계는 작성 세션이 한다.
- 서브에이전트에게는 경로와 질문만 주고 결론만 받는다. 리뷰와 모호성 점검은 `.claude/agents/`의 정의를 쓴다.
- 하위 구현 세션은 기본 Opus medium, `REVIEW.md` 1~5번 영역이면 high. 여러 세션을 묶는 조정 세션은 Sonnet으로 충분하다.
- 커밋별 검사, E2E처럼 긴 검사는 출력을 파일로 남기고 끝부분과 종료 코드만 읽는다(`<명령> > <스크래치>/check.log 2>&1; echo $?; tail -40 <스크래치>/check.log`). 잘린 출력 때문에 다시 돌리지 않게 한다.
- 조정 세션은 연속 작업 하나가 끝나면 새로 연다. 하위 세션이 턴을 끝낼 때마다 긴 대화를 다시 읽게 된다.
