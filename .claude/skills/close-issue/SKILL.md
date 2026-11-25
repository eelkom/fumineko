---
name: close-issue
description: 구현이 끝난 이슈를 완료 정의로 대조하고 닫는다. 여러 PR로 나뉘어 Refs로 걸린 이슈나, Closes로 닫혔지만 확인이 필요한 이슈에 쓴다. "이슈 닫아", "#N 마무리", "클로즈" 같은 요청에 쓴다.
---

# 이슈 닫기

완료 정의의 원문은 `AGENTS.md`의 "이슈 → 구현 → 클로즈"다. 하나라도 거짓이면 닫지 않는다.

## 1. 이슈와 PR을 모은다

```bash
gh issue view N --json title,labels,state,body
gh pr list --state all --search "#N" --json number,title,state --limit 20
```

`Closes`로 이미 닫혔는데 아래 대조가 끝나지 않았으면 `gh issue reopen N`으로 다시 열고 이 절차를 밟는다.

## 2. 영향 범위별로 끝났는가

이슈의 `area:*`·`platform:*` 라벨마다 병합된 PR이 있는지 표로 만든다. 남은 곳이 있으면 멈추고 이슈에 댓글로 남긴다.

## 3. 완료 정의 대조

| 항목 | 확인 |
| --- | --- |
| requirements.md가 최종 동작과 일치 | 이슈의 FR 절을 읽고 동작과 맞는지, 끝난 부분에 `[구현 필요]`가 남지 않았는지, 일부 앱만 끝났으면 남은 플랫폼(`[구현 필요: 모바일]`)이 맞는지 |
| 인터페이스가 바뀌었다면 contracts 일치 | 서버·앱 PR이 API·상품을 바꿨으면 `packages/contracts`에 같은 변경이 있는지 |
| 영향받는 앱 전부 통과 | CI 결과. 플랫폼 기능은 iOS·Android 둘 다 확인 기록이 있는지 |
| 커밋이 이슈와 FR-ID를 참조 | 이슈: `git log origin/main --grep "^Refs: .*#N\b"`(일반 커밋), `git log --first-parent origin/main --grep "Closes #N"`(병합 커밋). FR: `git log origin/main --grep "^FR:.*FR-<도메인>-NN"` |

FR과 무관한 버그·잡무 이슈는 첫째·둘째 줄을 "해당 없음"으로 적는다.

## 4. 닫는다

병합된 PR 목록과 대조 결과를 댓글 하나로 남기고 닫는다.

```bash
gh issue close N --reason completed --comment "<결과>"
```
