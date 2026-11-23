---
name: new-feature
description: 새 기능이나 기능 변경을 시작한다. 중복 이슈를 확인하고, FR-ID를 찾거나 새로 주고, 이슈를 만들고, requirements.md를 고치는 첫 커밋과 PR을 낸다. "기능 추가", "새 기능", "요구사항 추가", "FR 만들어" 같은 요청에 쓴다.
---

# 새 기능 시작

원칙은 `AGENTS.md`의 "이슈 → 구현 → 클로즈"와 `docs/product/requirements.md` 위쪽 "이 문서를 읽고 쓰는 법"에 있다. 먼저 읽는다.

## 1. 무엇을 만드는지 사용자와 맞춘다

- 사용자가 **무엇을 경험하는가**를 한두 문장으로 받아 적는다. 화면 구조·API는 적지 않는다.
- "흔들리지 않는 원칙"(처벌 없음, 기록 보존, 하루 1~2분, 돈으로 허리를 사지 않음)과 부딪히면 멈추고 알린다.
- 영향 범위: mobile · web · server · packages 중 어디가 바뀌는가. 한쪽 플랫폼만인가.
- 가격·플랜처럼 웹 랜딩이나 스토어 설명에 적힌 사실이 바뀌면 그 문구도 함께 고칠 일로 적는다.

## 2. 이미 있는지 본다

```bash
gh issue list --state all --search "<핵심어>" --limit 10
grep -n "<핵심어>" docs/product/requirements.md
```

열린 이슈가 있으면 거기서 이어 간다. 기존 FR의 동작을 바꾸는 것이면 새 번호를 만들지 않고 그 FR-ID를 쓴다.

## 3. 새 FR-ID를 정한다 (새 기능일 때만)

도메인은 requirements.md 절 제목 끝 괄호다(`## G. 집중 타이머 (TIMER)`). 다음 번호는 그 도메인에서 **쓰인 적 있는 가장 큰 번호 + 1**이다. 지금 문서에 없어도 과거에 쓰였으면 재사용하지 않는다.

```bash
D=TIMER
grep -oE "FR-$D-[0-9]+" docs/product/requirements.md | sort -t- -k3 -n | tail -1
git log -p --all -S "FR-$D-" -- docs/product/requirements.md | grep -oE "FR-$D-[0-9]+" | sort -t- -k3 -n | tail -1
```

## 4. 이슈를 만든다

이슈 양식은 `.github/ISSUE_TEMPLATE/feature.yml`이다(버그는 `bug.yml`). `gh issue create`는 양식을 쓰지 못하므로,
본문을 양식이 만드는 모양 그대로 쓴다: 양식의 `label`마다 `### <label>` 제목과 그 아래 값을, 양식 순서대로.

```bash
gh issue create --title "feat(timer): <요약>" --label type:feature --label area:mobile --body-file /tmp/issue.md
```

- 빠뜨리면 안 되는 칸: FR-ID, 사용자가 경험하는 것, 수용 기준(AC-1부터 번호), 플랫폼, 배포 유형.
- 제목: `feat(<도메인 소문자>): <사용자 관점 한 문장, "~한다">`. 이슈 제목에는 자기 번호를 붙이지 않는다.
- 라벨: `type:feature`(버그면 `type:bug`) + `area:*`, 필요하면 `platform:*`.
- 기능이 크면(화면 상태가 셋 이상이거나 데이터 변경이 있으면) `docs/specs/_template.md`로 스펙을 따로 쓴다.

## 5. 요구사항을 고친다: 이 작업의 첫 커밋

`git fetch origin` 뒤 `git switch -c docs/<짧은-영문-이름> origin/main`(다른 세션과 클론을 함께 쓰면 워크트리).

- 새 FR은 그 도메인 절의 **끝**에 `### FR-<도메인>-NN  <제목>`으로 넣는다. 아직 없는 부분은 문장 끝에 `[구현 필요]`.
- 숫자 규칙이 새로 생기면 값은 `packages/domain`에 두고 requirements.md에는 의미만 적는다.
- 인터페이스가 바뀌면 `packages/contracts`도 같은 PR에서 고친다.
- 커밋 제목은 `feat(<도메인>): <요약> · #N`, 본문 끝에 `FR: FR-<도메인>-NN`. PR 제목은 `feat(<도메인>): <요약>`, 본문 "연결" 칸에 FR-ID. 구현이 남았으므로 PR 본문은 `Refs #N`.

## 6. 넘겨준다

사용자에게 이슈 번호 · FR-ID · PR을 알리고, 다음은 구현 브랜치(`feat/<이름>`)에서 한다고 말한다. 구현이 끝나면 `close-issue`로 닫는다.
