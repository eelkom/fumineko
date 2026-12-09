# 후미냥 Agent Guide

이 파일이 저장소 규칙의 단일 출처(SSOT)다. 사람과 모든 AI 도구가 같은 규칙을 따른다. 이 파일은 매 세션 처음부터 끝까지 읽힌다. 그래서 어떤 작업에서든 지킬 규칙만 둔다. 특정 작업에만 필요한 절차는 아래 라우팅 표의 문서에 두고 여기서는 가리키기만 한다.
`CLAUDE.md`는 이 파일을 불러오기만 한다. 하위 폴더의 `AGENTS.md`는 그 폴더에만 해당하는 규칙을 더할 뿐, 여기 규칙을 바꾸지 않는다.
Claude Code는 `AGENTS.md`를 직접 읽지 않으므로 `AGENTS.md`를 두는 폴더마다 `@AGENTS.md` 줄로 불러오는 `CLAUDE.md`를 함께 두고, 아래 "작업별 문서 라우팅" 표에 그 경로를 더한다(커밋 훅이 검사한다).
하위 `AGENTS.md`에는 그 폴더에만 해당하는 것만 쓰고, 루트에 있는 규칙은 옮겨 쓰지 않고 "루트 `AGENTS.md` 코드 절대 규칙"처럼 가리킨다.
이 저장소에서 지킬 규칙과 절차는 이 저장소 안에만 둔다. 상위 폴더나 개인 설정(`~/.claude`, `~/.codex`)에 둔 규칙은 다른 저장소·기기·도구에서 읽히지 않는다.

## 프로젝트

기분 우표를 붙인 봉투를 후미에게 보내면 후미가 짧게 답하고, 보낸 날마다 후미의 허리가 한 마디씩 자라는 위로의 기록 앱 후미냥(일본 ふみねこ, 영어 Fumineko). 캐릭터는 곁의 고양이 후미다. 웹 앱으로 먼저 내고 iOS·Android가 뒤따르며 언어는 한·영·일이다.
pnpm 워크스페이스 + Turborepo 모노레포다. 앱(`apps/web`·`mobile`·`server`·`prototype`)은 따로 빌드·배포하고, 앱들이 함께 쓰는 사실은 `packages/`에 한 번만 둔다. 경로별 구성은 `docs/tech/architecture.md`, 문서 전체 지도는 `docs/README.md`.

## 코드 절대 규칙

- 결제 SDK는 `apps/web/src/platform/billing/` 밖에서 import하지 않는다. Capacitor 플러그인은 `apps/web/src/platform/` 밖에서 import하지 않는다. Pro 여부는 `BillingService`(isPro·purchase·restore)로만 묻는다.
- Supabase SDK는 앱마다 `src/platform/supabase/` 밖에서 import하지 않는다. 로그인과 동기화는 `AuthService`·`SyncRepository`로만 묻는다.
- 사용자에게 보이는 문자열은 번역 키로만 쓰고 ko·en·ja를 함께 추가한다.
- 분석은 `track()`과 `EventMap`만 쓴다. 기록 본문·캐릭터 이름 같은 개인 정보는 보내지 않는다.
- 날짜 판정은 기기 로컬 날짜(`localDate`, `YYYY-MM-DD`) 유틸로만 한다.
- 허리 길이는 저장하지 않고 마디(Segment) 개수로 파생한다.
- 예시 데이터(`isSample`)는 백업·분석·함께한 날 판정에서 뺀다.
- 스키마를 바꾸면 마이그레이션·백업 버전·`docs/tech/data-model.md`를 함께 바꾼다.
- `.env`는 커밋하지 않는다. 실수로 커밋했으면 값을 바꾼다(되돌리기로는 부족하다). 스토어 키는 `apps/mobile/AGENTS.md`.

## 절대 규칙: 단일 출처

1. **코드 변경은 곧 문서 변경이다.** 기능이 바뀌면 `requirements.md`가, 인터페이스가 바뀌면 `packages/contracts`가 같은 PR에서 함께 바뀐다.
2. **문서가 먼저, 코드가 따라온다.** 구현하다 요구사항이나 계약이 틀렸음을 알면 코드를 비틀지 말고 문서를 고친 뒤 맞춘다.
3. **같은 사실을 두 곳에 손으로 쓰지 않는다.** 출처는 `architecture.md`의 단일 출처 표에 있다. Swift·Kotlin은 생성 파일로 받고, 생성 파일은 손으로 고치지 않고 `pnpm gen`을 다시 돌린다.
4. **`FR-ID`는 바뀌지 않는다.** 한 번 쓴 번호는 바꾸지도 재사용하지도 않는다.
5. **의존 방향**: 앱은 패키지만 가져온다. 패키지는 앱을 가져오지 않고, 앱끼리도 가져오지 않는다. `packages/domain`은 zod 외에 의존하지 않는다.
6. **의심스러우면 문서가 이긴다.** 코드와 요구사항·계약이 다르면 그 자체가 고칠 결함이다.

## 이슈 → 구현 → 클로즈

저장소를 바꾸는 모든 작업(기능·버그·문서·도구)은 `.claude/skills/issue-to-pr`을 따른다. 커밋·브랜치·PR 규칙은 `docs/tech/git-workflow.md`, 리뷰는 `REVIEW.md`.

1. **이슈**: 사용자 관점으로 쓴다. 새 기능이면 `requirements.md`에 새 FR-ID를 주는 것이 첫 커밋이다. 영향받는 곳에 `area:mobile` `area:web` `area:server` `area:packages` 라벨, 한쪽 플랫폼만이면 `platform:ios`·`platform:android`를 단다.
2. **스펙**: 큰 기능은 `docs/specs/_template.md`로 `docs/specs/NNN-기능/spec.md`를 1~2쪽 쓰고, 계획을 제시해 확인받은 뒤 구현한다. 수용 기준은 `AC-1`부터 번호를 붙이고 테스트 이름과 맞춘다.
3. **구현**: `packages/domain` 규칙, `apps/server` 로직, 버그 수정은 실패하는 테스트부터 쓰고 구현과 같은 커밋에 둔다(절차: `issue-to-pr` 5단계). 커밋 본문 끝 `Refs:`·`FR:` 트레일러와 PR 본문 "연결" 칸에 이슈 번호와 FR-ID를 적고, 끝난 부분의 `[구현 필요]`를 지우거나, 일부 앱만 끝났으면 남은 플랫폼만 남긴다(`[구현 필요: 모바일]`). 검토가 끝나면 묻지 않고 PR을 연다(본문 `Closes #N`). 병합 절차는 `git-workflow.md` "브랜치와 병합".
4. **클로즈**: 완료 정의가 전부 참일 때 닫힌다. 여러 PR로 나뉜 작업은 `Refs #N`으로 걸고 마지막에 직접 닫는다. 절차: `.claude/skills/close-issue`

**완료 정의**
- [ ] `requirements.md`가 최종 동작과 일치한다(`[구현 필요]`와 그 플랫폼 표시가 정확하다)
- [ ] 이슈의 수용 기준(AC)마다 테스트나 근거가 있다
- [ ] 인터페이스가 바뀌었다면 `packages/contracts`와 구현이 일치한다
- [ ] 영향받는 앱 전부에서 typecheck·test가 통과하고, 플랫폼 기능은 iOS·Android 둘 다 확인했다
- [ ] 각 구현 커밋이 이슈(`Refs:` 트레일러)와 FR-ID(`FR:` 트레일러)를 참조한다

미해결 제약·보류 작업은 저장소 안에 목록 문서를 두지 않고 `보류` 라벨 이슈(배경·영향·해소 조건)로 추적한다.

## Git 핵심

세부와 예시는 `docs/tech/git-workflow.md`. 커밋 메시지 형식은 커밋 훅이 검사한다.

- **`main`에 직접 푸시하지 않는다.** `origin/main`에서 브랜치를 파고 PR로 병합한다. 병합은 머지 커밋으로 한다.
- **같은 클론에서 AI 세션을 둘 이상 돌리면 저장소를 고치는 세션은 각자 워크트리에서 일한다.**
- **이슈 없이 PR을 열지 않는다.** 저장소 첫 작업이나 문서만 바꾸는 작업도 같다. 이슈의 수용 기준이 없으면 PR이 맞게 했는지 대조할 기준이 없다. PR 본문에 `Closes #N`과 AC 대조 표를 둔다.
- **커밋·이슈·PR에 Co-Authored-By 등 AI 도구 표기를 넣지 않는다.**
- **무거운 검사(테스트 전체, 빌드, E2E, xcodebuild)는 한 번에 하나만 돌리고**, 검증하는 동안 시뮬레이터와 다른 세션의 빌드·테스트를 돌리지 않는다. 겹치면 메모리(8GB)가 모자라 관계없는 테스트가 시간 초과로 흔들린다. 흔들리면 제한 시간을 늘리지 않고 겹친 실행부터 없앤다.

## 글쓰기 규칙

- **em dash(U+2014)·en dash(U+2013)를 쓰지 않는다.** 앱 문구, 문서, 주석, 커밋·이슈·PR 모두. 부연은 `·`·쉼표·문장 나누기로, 범위는 `~`로 쓴다. 커밋 메시지는 커밋 훅이 막는다.
- **서비스 문구(화면 글, 번역 문구, 탭 제목, 기록에 끼우는 구분자)에는 가운뎃점(U+00B7)을 쓰지 않는다.** 문장 나누기, 줄 나누기, 간격으로 구분한다. 문서·주석·커밋·이슈·PR에서는 쓴다. 문구 테스트와 웹 테스트가 막는다.
- **문서와 주석은 현재 상태만 서술한다.** 변경 이력은 커밋 메시지가 담당한다. 주석에 FR-ID·이슈 번호를 적지 않는다. 예외는 `docs/tech/adr/`다. 결정이 바뀌면 고치지 않고 새 ADR을 써서 이전 것을 `Superseded by`로 표시한다.
- 문서를 쓰는 방식은 `docs/documentation-guide.md`를 따른다: 의도는 마크다운, 계약(타입·이벤트·상품 ID·번역 키)은 코드.

## 작업별 문서 라우팅: 코드를 만지기 전에 이 문서부터

| 작업이 닿는 영역 | 먼저 읽을 것 | 권위 |
| --- | --- | --- |
| 어떤 기능을 왜 만드는가 | `docs/product/requirements.md`의 해당 FR | 기능의 정본 |
| 품질 기준(성능, 접근성, 데이터 보존) | `docs/product/non-functional.md`의 해당 NFR | 품질 기준의 정본 |
| 길이·마디·함께한 날·쉬어 가기 숫자와 규칙 | `packages/domain` | 숫자와 규칙의 정본 |
| 서버 API, 백업, 결제 상품 | `packages/contracts`, `docs/tech/architecture.md` | 인터페이스의 정본 |
| 화면 문구 | `packages/i18n` | |
| 약관, 개인정보처리방침, 동의 판 | `packages/legal` | |
| 화면 디자인(배치, 우표, 후미 그림, 창 종류, 모션) | `docs/design/` | 화면 모양의 정본 |
| 색·글꼴·간격 | `packages/tokens` | |
| 분석 이벤트 | `packages/analytics` | |
| 패키지 경계, 환경(dev·preview·prod), CI | `docs/tech/architecture.md`, 결정 배경은 `docs/tech/adr/` | 구조의 정본 |
| 외부 서비스 계정·비밀 값 | `docs/ops/accounts-and-secrets.md` | 값은 담지 않는다 |
| 커밋·브랜치·PR·리뷰, PR마다 돌릴 검증 | `docs/tech/git-workflow.md`, `REVIEW.md` | |
| 웹 앱 코드(`apps/web`) | `apps/web/AGENTS.md` | |
| 모바일 앱 껍데기(`apps/mobile`, iOS·Android 네이티브 프로젝트) | `apps/mobile/AGENTS.md` | |

시장·수익화 배경은 `docs/product/strategy.md`, `apps/prototype`은 비권위 스케치다.

## 함정: 어기면 사고

실제로 사고가 났거나 날 뻔한 일을 한 줄씩 더한다. 원인과 피하는 법을 함께 적는다.

- **규칙을 저장소 밖에 두지 않는다.** 상위 폴더 `AGENTS.md`에만 둔 대조 규칙이 이 저장소에서 읽히지 않아 대조 없이 병합된 적이 있다. 지킬 절차는 이 저장소의 `AGENTS.md`·스킬·문서에 둔다.
- **워크트리 세션의 리뷰 서브에이전트는 주 폴더의 diff를 볼 수 있다.** 리뷰 스킬이 주 폴더에서 `git diff`를 돌려 "diff 없음"을 내 빈 리뷰가 통과할 뻔했다. 서브에이전트에게 작업 폴더 절대 경로를 주고 `git -C <경로> diff origin/main...HEAD`로 읽게 하며, 본 diff의 파일 수를 먼저 말하게 한다(`issue-to-pr` 6단계).
- **테스트가 실패하거나 흔들리면 원인을 추측하기 전에 실패 로그부터 본다.** E2E axe 실패를 코드만 보고 두 번 잘못 짚었는데, 실패 원문은 다른 요소를 가리켰다. 다시 돌려 통과했다고 넘기지 않는다. 실패 출력, `test-results`, trace를 먼저 읽고, 그 내용(요소, 값, 줄)을 근거로 PR과 이슈에 적는다. 재실행하면 로그가 지워지니 그 전에 저장한다.
