---
name: issue-to-pr
description: 저장소 파일을 바꾸는 모든 작업(기능, 버그, 문서, 프로토타입, 규칙·도구)을 이슈에서 PR까지 끌고 간다. 의도를 맞추고, 중복 이슈를 확인하고, 이슈를 열고(기능이면 FR-ID와 requirements.md), origin/main에서 브랜치를 파 커밋하고, 검토한 뒤 묻지 않고 PR을 연다. "기능 추가", "고쳐 줘", "문서 바꿔", "작업 시작", "PR 올려" 같은 요청에 쓴다. 질문에 답하거나 파일을 읽기만 하는 일에는 쓰지 않는다.
---

# 이슈에서 PR까지

규칙의 원문은 `AGENTS.md`의 "이슈 → 구현 → 클로즈"와 "Git 규칙"이다. 여기에는 순서와 이 저장소만의 판단만 적는다.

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

**모호성 점검**: 다음 중 하나면 한다. (1) `type:feature` 이슈, (2) 다른 세션이나 사람에게 넘기는 이슈, (3) 이슈에 AC가 셋 이상. 이슈 본문만 준 서브에이전트 둘에게 서로 모르게 구현 계획(바꿀 파일, 순서, AC마다 확인 방법)을 짜게 하고, 두 계획이 갈리는 곳을 이슈에 고쳐 적는다. 이슈 본문 끝에 "모호성 점검: 고친 곳" 한 줄을 남긴다(고칠 곳이 없으면 "없음"). `보류` 라벨 이슈는 다시 시작할 때 한다.

## 5. 브랜치와 커밋

```bash
git fetch origin
git switch -c <type>/<짧은-영문-이름> origin/main
```

다른 세션과 클론을 함께 쓰면 워크트리에서 한다(AGENTS.md Git 규칙 2).

- 기능이면 첫 커밋은 requirements.md다. 새 FR은 그 도메인 절의 **끝**에 `### FR-<도메인>-NN  <제목>`, 아직 없는 부분은 문장 끝에 `[구현 필요]`(일부 앱에만 있으면 남은 플랫폼을 `[구현 필요: 모바일]`처럼). 숫자는 `packages/domain`, 인터페이스는 `packages/contracts`를 같은 PR에서 고친다.
- 커밋 제목은 `type(scope): 요약`만. 본문 끝에 `Refs: #N`, FR이 있으면 같은 문단에 `FR: FR-<도메인>-NN`.
- **테스트 먼저(TDD)**: 테스트를 구현보다 먼저 쓰면 기대값이 구현이 아니라 FR과 AC에서 온다.
  - 대상: `packages/domain`의 새 기능과 규칙 변경, `apps/server` 로직, 모든 영역의 버그 수정(버그를 재현하는 테스트부터). 화면 버그도 동작이나 상태 버그처럼 테스트로 재현할 수 있으면 대상이다.
  - 대상 아님: 화면 컴포넌트, 애니메이션, 배치, `apps/prototype`, 문구, 설정.
  - 순서: AC 하나를 테스트로 쓰고, 실패를 확인하고(레드), 통과할 만큼 구현하고(그린), 테스트가 통과하는 채로 정리한다(리팩터). AC마다 되풀이한다.
  - 테스트와 구현은 같은 커밋에 둔다(`AGENTS.md` Git 규칙 8). 실패하는 테스트만 따로 커밋하지 않는다.
  - AC마다 레드 출력 대표 한 줄(테스트 이름과 실패 메시지)을 적어 두었다가 PR "수용 기준" 표 근거 칸과 6단계 리뷰어 입력에 쓴다.

## 6. 검토한다

- 관련 테스트와 검사를 돌리고 결과를 남긴다.
- 커밋 단위를 확인한다(`AGENTS.md` Git 규칙 8). 커밋마다 사람이 읽는 변경이 400줄 안쪽인지 `git log --stat origin/main..HEAD`로 보고, 넘으면 나눈다. 그다음 모든 커밋이 혼자 통과하는지 돌린다.
  ```bash
  git rebase --autosquash origin/main
  git rebase --exec "pnpm turbo run typecheck test --filter=...[origin/main]" origin/main
  git log --format=%s origin/main..HEAD | grep -E "^(fixup|amend)!" && echo "fixup 커밋이 남았다"
  ```
- 코드가 바뀌었으면 PR을 열기 전에 `/code-review`를 돌린다. 문서만 바뀌었으면 생략한다.
  - 수준: 보통은 `medium`. 기록 저장·마이그레이션·날짜·결제·개인 정보(`REVIEW.md` 1~5번)를 건드리면 `high`.
  - **작성 세션에서 돌리지 않는다.** 대화 맥락이 없는 서브에이전트(Agent, `general-purpose`)에 맡긴다. 작성자의 가정을 공유하지 않아야 같은 실수를 놓치지 않고, 이슈만으로 판단이 안 되면 이슈가 부실하다는 신호다. 서브에이전트에게 주는 것은 아래뿐이다.
    - 이슈 번호(본문은 `gh issue view`로 읽게 한다), `REVIEW.md`, diff 범위(`origin/main...HEAD`), 수준
    - 작업 폴더 절대 경로. 워크트리에서 일하면 서브에이전트와 스킬이 주 폴더에서 돌아 다른 diff(대개 빈 diff)를 볼 수 있다. 모든 git 명령을 `git -C <경로>`로 돌리게 한다(`git -C <경로> diff origin/main...HEAD`)
    - TDD 대상이면 AC마다 레드 출력 한 줄. 작성자의 설명이 아니라 실행 출력이라 준다
    - 할 일: 먼저 `git -C <경로> diff --stat origin/main...HEAD`로 본 diff를 "본 diff: N개 파일, +a/-b줄"로 첫 줄에 보고한다. diff가 비었으면 리뷰하지 않고 멈춰 그렇게 보고한다. 그다음 `/code-review <수준> origin/main...HEAD`를 돌리고(스킬이 다른 폴더의 diff를 보면 작업 폴더 diff를 직접 읽어 같은 기준으로 리뷰한다), 이어서 이슈의 AC를 하나씩 diff·테스트와 대조해 `충족`·`미충족`·`근거 없음`과 근거(파일:줄, 테스트 이름)를 낸다
    - 테스트는 `REVIEW.md` 8번 항목(구현을 베낀 기대값, mock 호출만 보는 단언, 근거 없는 출력 고정, 레드 증거)으로 본다. TDD 대상이면 레드 출력의 실패 사유가 "구현 없음"이나 "기대값 불일치"인지 본다
    - 작성 세션의 설명, 계획, PR 본문 초안은 주지 않는다
  - 결과 첫 줄의 "본 diff"가 `git diff --stat origin/main...HEAD`와 다르거나 0이면 결과를 버리고 다시 돌린다. 돌린 수준과 본 diff 줄을 PR "코드 리뷰" 칸 위에 적는다.
  - 결과의 지적은 "코드 리뷰" 표에, AC 판정은 "수용 기준" 표의 "독립 리뷰" 칸에 그대로 옮긴다. `미충족`·`근거 없음`이 있으면 고치거나, 이슈의 AC를 고친 이유를 적는다.
  - 프론트엔드 코드(`apps/web`, `apps/mobile`, 화면에 쓰는 패키지)가 바뀌었으면 두 리뷰를 더 돌린다. 어느 것을 돌리고 언제 "해당 없음"으로 적는지는 `AGENTS.md` Git 규칙 7번의 파일 종류 기준을 따른다.
    - 토스 FF: 맥락 없는 `frontend-fundamentals:reviewer` 에이전트에 diff 범위만 준다. Critical은 `막음`, Warning은 `권장`, Suggestion은 `참고`로 옮긴다.
    - Vercel: `vercel-react-best-practices` 스킬을 불러와 바뀐 컴포넌트를 규칙과 대조한다. 이 저장소 결정과 다른 규칙은 `SOURCE.md`를 따른다.
    - 플러그인이 없으면(`claude plugin list`) 설치를 승인받고 돌린다. 돌리지 못한 채 "다음에"로 넘기지 않는다.
  - `막음` 지적은 고치고, 지적과 처리를 PR "코드 리뷰" 표에 출처(`/code-review`·FF·Vercel)와 함께 적는다.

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

사용자에게 이슈·PR 링크와 "한눈에" 세 줄을 알린다. 병합은 사용자가 정한다. 사용자가 세션에 병합을 맡긴다고 말한 PR만 그 세션이 CI 초록을 확인하고 머지 커밋으로 병합한다. 병합 전에 `gh pr view --json mergeStateStatus`가 `BEHIND`면 `gh pr update-branch`로 최신화하고 CI를 다시 확인한다(`AGENTS.md` 이슈 → 구현 → 클로즈 3번과 같은 문장이다). `Refs`로 남긴 이슈는 마지막 PR 뒤 `close-issue`로 닫는다.
