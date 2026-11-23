# 노비노비 Agent Guide

이 파일이 저장소 규칙의 단일 출처(SSOT)다. 사람과 모든 AI 도구가 같은 규칙을 따른다.
`CLAUDE.md`는 이 파일을 불러오기만 한다. 하위 폴더의 `AGENTS.md`는 그 폴더에만 해당하는 규칙을 더할 뿐, 여기 규칙을 바꾸지 않는다.

## 프로젝트

매일 한 번 들러 닥스훈트의 허리를 키우는 앱(가칭 노비노비). 기분 1탭과 한 줄 기록을 하면 허리가 한 마디 자라고,
집중 타이머·걸음·수면은 허리를 더 키우는 부스터다. 처벌 없음: 허리는 줄어들 수는 있어도 닥스가 죽거나 기록이 사라지지 않는다.
출시 시장은 한국(iOS·Android), 북미·일본(iOS)이고 언어는 한·영·일이다.

## 모노레포 구조

pnpm 워크스페이스 + Turborepo. 앱은 따로 빌드·배포하고, 앱들이 함께 쓰는 사실은 `packages/`에 한 번만 둔다.
전체 구성, 단일 출처 표, 의존 방향, 안정성 장치는 `docs/tech/architecture.md`가 정본이다.

| 경로 | 내용 |
| --- | --- |
| `apps/mobile` | Expo 앱 하나로 iOS·Android. 네이티브는 `targets/`(iOS 위젯), `modules/<기능>/{ios,android}` |
| `apps/web` | 랜딩·약관 |
| `apps/server` | 백업·친구 기능·결제 검증 API |
| `apps/prototype` | 정적 HTML 프로토타입(단일 출처를 따르지 않는 스케치) |
| `packages/domain` | 도메인 스키마(zod)와 규칙 함수. 플랫폼 의존 없음 |
| `packages/contracts` · `i18n` · `tokens` · `analytics` · `config` | API·결제 상품, 문구, 디자인 토큰, 분석 이벤트, 공용 설정 |
| `docs/` | 기획·디자인·기술 문서와 ADR. 지도는 `docs/README.md` |
| `scripts/` | 저장소 도구(커밋 메시지 검사, 코드 생성) |

## 단일 출처 규칙

- 같은 사실(타입, 상수, 상품 ID, 문구, 토큰, 이벤트)을 두 곳에 손으로 쓰지 않는다. 출처는 architecture.md의 표에 있다.
- Swift·Kotlin처럼 TypeScript가 아닌 곳은 생성 파일로 받는다. 생성 파일을 손으로 고치지 않고 `pnpm gen`을 다시 돌린다.
- 앱은 패키지만 가져온다. 패키지는 앱을 가져오지 않고, 앱끼리도 가져오지 않는다. `packages/domain`은 zod 외에 의존하지 않는다.

## 처음 클론했을 때

```bash
git config core.hooksPath .githooks
```

커밋 메시지 검사 훅이 켜진다. 앱 패키지가 생기면 `pnpm install`의 `prepare` 스크립트가 같은 일을 한다.

## Git 규칙

1. **`main`에 직접 푸시하지 않는다.** 작업마다 `origin/main`에서 새 브랜치를 파고(`git fetch origin` 먼저), 푸시한 뒤 PR로 병합한다.
   병합은 머지 커밋으로 하고(squash·rebase 금지), 병합한 브랜치는 지운다. 로컬에 커밋을 쌓아두지 않는다.
2. **브랜치 이름**은 `type/짧은-설명`이다. 예: `feat/daily-entry`, `docs/prd`, `fix/timer-midnight`.
3. **커밋 메시지**는 Conventional Commits를 따른다: `type(scope): 한국어 요약`
   - 요약은 한국어 평서문("~한다"), 마침표 없이. 부연은 괄호가 아니라 `·`로 잇는다.
   - type: `feat` `fix` `docs` `refactor` `style` `test` `chore` `perf` `build` `ci`
   - scope는 바뀐 영역이다. 앱 기능: `entry` `dog` `timer` `streak` `growth` `billing` `widget` `guard` `i18n` `analytics` `ui`.
     문서: `prd` `spec` `adr` `agents` `readme`. 그 밖: `proto` `repo` `deps` `ci`.
   - 이슈가 있으면 제목 끝에 ` · #N`을 붙인다. 예: `feat(timer): 완료하면 영구 마디를 만든다 · #12`
   - **Co-Authored-By 등 AI 도구 표기를 넣지 않는다.**
4. **이슈·PR 제목도 같은 형식**이다. 이슈 제목에는 번호를 붙이지 않는다.
   PR 본문에 `Closes #N`을 적어 병합이 이슈를 닫게 한다. 여러 PR로 나뉘는 큰 작업은 우산 이슈에 `Refs #N`으로 걸고 마지막 PR 뒤에 직접 닫는다.
5. **PR은 한 가지 일만 담고, 사람이 읽어야 하는 변경은 400줄 안쪽**으로 둔다. 에셋·잠금 파일·생성 파일·삭제만 있는 변경은 세지 않는다.
6. PR 본문은 `.github/pull_request_template.md`의 `변경`·`검증` 두 칸을 채운다.

`.githooks/commit-msg`가 3번의 형식과 대시 금지를 검사한다.

## 글쓰기 규칙

- **em dash(U+2014)·en dash(U+2013)를 쓰지 않는다.** 앱 문구, 문서, 주석, 커밋·이슈·PR 모두. 부연은 `·`·쉼표·문장 나누기로, 범위는 `~`로 쓴다.
- **문서와 주석은 현재 상태만 서술한다.** 변경 이력은 커밋 메시지가 담당한다.
  예외는 `docs/tech/adr/`다. ADR은 결정 시점의 맥락·대안·기각 사유를 남기고, 결정이 바뀌면 고치지 않고 새 ADR을 써서 이전 것을 `Superseded by`로 표시한다.
- 문서를 쓰는 방식은 `docs/documentation-guide.md`를 따른다: 의도는 마크다운, 계약(타입·이벤트·상품 ID·번역 키)은 코드.

## 작업 방식

- 기능 작업은 `docs/specs/NNN-기능/spec.md`를 먼저 읽는다. 없으면 `docs/specs/_template.md`로 1~2쪽 스펙을 먼저 쓴다.
  계획을 제시해 확인받은 뒤 구현한다.
- 도메인 규칙·타입·이벤트를 바꾸면 같은 PR에서 관련 문서를 갱신하고, 구조적 결정이면 ADR을 쓴다.

## 코드 절대 규칙

앱 코드가 생기면 아래를 지킨다.

- 결제 SDK는 `apps/mobile/src/billing/` 밖에서 import하지 않는다. Pro 여부는 `BillingService`(isPro·purchase·restore)로만 묻는다.
- 사용자에게 보이는 문자열은 번역 키로만 쓰고 ko·en·ja를 함께 추가한다.
- 분석은 `track()`과 `EventMap`만 쓴다. 기록 본문·닥스 이름 같은 개인 정보는 보내지 않는다.
- 날짜 판정은 기기 로컬 날짜(`localDate`, `YYYY-MM-DD`) 유틸로만 한다.
- 허리 길이는 저장하지 않고 마디(Segment) 개수로 파생한다.
- 스키마를 바꾸면 마이그레이션·백업 버전·`docs/tech/data-model.md`를 함께 바꾼다.
