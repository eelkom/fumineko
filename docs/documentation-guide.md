# 문서 운영 가이드

1인 + AI 코딩 도구로 일하면서 개발·PM·디자인 팀처럼 문서를 남기기 위한 규칙. 리서치 D(2026-11-23) 결과를 정리했다.

## 원칙: 의도는 마크다운, 사실은 코드

| 성격 | 형태 | 예 |
| --- | --- | --- |
| 왜·무엇을 (의도, 결정) | `docs/**.md` | 기능 요구사항(requirements.md), 기능 스펙, ADR |
| 정확히 무엇인가 (계약, 사실) | 타입·스키마·설정 파일. 컴파일러와 CI가 검증 | zod 스키마 → TS 타입, 이벤트 정의, 상품 ID 상수, i18n JSON, 디자인 토큰 JSON |
| AI 행동 규칙 | `AGENTS.md` + 얇은 `CLAUDE.md` | 빌드·테스트 명령, 절대 규칙, "이 작업 전에 이 문서를 읽어라" 포인터 |

계약을 코드로 두면 AI가 문서와 어긋난 코드를 만들어도 tsc·테스트·린트가 잡는다.

## AI가 읽기 좋게 쓰는 법

- **상시 로드되는 파일은 작게.** `AGENTS.md`는 120줄 안쪽. 길어지면 앱별 `AGENTS.md`나 문서로 옮기고 "이 작업 전에 이 문서를 읽어라" 포인터만 남긴다. `@import`는 정리용일 뿐 읽는 양을 줄이지 않는다.
- **규칙은 확인할 수 있는 명령형으로.** "깔끔하게"가 아니라 "커밋 전 `pnpm turbo run test --affected`를 실행한다". 이유가 비자명하면 한 줄 덧붙인다.
- **꼭 지켜야 하는 규칙은 문서가 아니라 도구로 강제한다.** 훅, 린트, 타입, CI. 문서는 맥락일 뿐 강제가 아니다.
- **같은 내용을 두 곳에 쓰지 않는다.** 복사하지 않고 링크한다. 두 문서가 다르게 말하면 에이전트가 아무 쪽이나 고른다.
- **ID로 찾게 한다.** FR·NFR·AC·ADR 번호를 제목에 둬서 grep 한 번으로 찾게 한다.
- **고정된 구조.** 같은 종류의 문서는 같은 제목 순서를 쓴다(requirements의 FR, specs 템플릿, 이슈 양식, PR 템플릿).
- **사람용 메모는 HTML 주석으로.** 블록 주석(`<!-- -->`)은 사람에게만 보이는 안내로 쓴다.
- **스킬은 짧게.** `SKILL.md`의 `description` 앞부분에 "무엇을, 언제"를 쓰고 본문은 500줄 미만, 긴 참고는 같은 폴더의 다른 파일로 나눈다.

## DTO에 대해

이 앱은 기기 우선 저장(local-first)이라 서버 API 명세(OpenAPI)는 당장 필요 없다. 계약 역할은 다음이 맡는다.

- 도메인 타입: `src/domain/schema.ts` (zod 하나에서 타입·DB 매핑·백업 검증을 파생)
- 경계 DTO: 클라우드 백업(`BackupV1`, 버전 필수), 딥링크, 외부 SDK 응답
- 분석 이벤트 타입: `packages/analytics/src/events.ts`
- 결제 엔타이틀먼트 타입: `src/billing/`

친구 기능처럼 서버가 필요해지면 그때 OpenAPI를 도입한다.

## 기능 개발 흐름 (가벼운 스펙 주도 개발)

1. `docs/specs/NNN-기능/spec.md`를 1~2쪽으로 쓴다: 유저 스토리, 수용 기준(EARS: "WHEN … THE 앱 SHALL …"), 비범위, 화면·상태, 데이터 변경, 이벤트, 엣지 케이스, 작업 목록.
2. AI에게 plan mode로 계획을 세우게 하고 검토한다.
3. 구현한다. 도메인 규칙·타입·이벤트를 바꾸면 같은 커밋에서 문서를 갱신한다.
4. 구조적 결정은 새 ADR로 남긴다. 기존 ADR은 고치지 않고 `Superseded by`로 표시한다.

## 목표 폴더 구조와 우선순위

P0 = MVP 착수 전, P1 = 출시 전, P2 = 출시 후.

```
fumineko/
├─ AGENTS.md                        P0  AI 공통 규칙 (120줄 안쪽)
├─ CLAUDE.md                        P0  @AGENTS.md + Claude 전용 메모
├─ docs/
│  ├─ README.md                     P0  문서 지도
│  ├─ product/
│  │  ├─ strategy.md                    종합 전략 보고서 요약
│  │  ├─ requirements.md            P0  기능 요구사항(FR-ID). 기능의 정본
│  │  ├─ pricing.md                 P0  가격 정책, 페이월 규칙
│  │  ├─ metrics.md                 P1  North Star, 퍼널 정의
│  │  └─ roadmap.md                 P1
│  ├─ specs/
│  │  ├─ _template.md               P0
│  │  ├─ 001-daily-entry/spec.md    P0
│  │  ├─ 002-focus-timer/spec.md    P0
│  │  ├─ 003-streak-freeze/spec.md  P1
│  │  └─ 010-dachs-guard/spec.md    P2
│  ├─ design/
│  │  ├─ ia-flows.md                P0  화면 목록 + 플로우
│  │  ├─ rive-contract.md           P0  Rive 상태머신 input/trigger 이름
│  │  └─ voice-tone.md              P1  카피 톤, 언어별 용어집
│  ├─ tech/
│  │  ├─ architecture.md            P0
│  │  ├─ data-model.md              P0  ERD + 마이그레이션 정책
│  │  ├─ state-machines.md          P1
│  │  └─ adr/                       P0부터 상시
│  ├─ ops/accounts-and-secrets.md   P0  환경, 계정, 비밀 값의 위치
│  ├─ analytics/tracking-plan.md    P0
│  ├─ release/                      P1  QA 체크리스트, 스토어 리스팅(ko/en/ja), 릴리즈 노트
│  └─ legal/                        P1  개인정보처리방침·약관(ko/en/ja), 데이터 공개 대응표
├─ packages/
│  ├─ domain/src/
│  │  ├─ schema.ts                  P0  zod 스키마 = 타입 단일 출처
│  │  ├─ growth.ts                  P0  성장 규칙 순수 함수 + 테스트
│  │  └─ streak.ts
│  └─ analytics/src/events.ts       P0  이벤트 표 = 트래킹 플랜 본체
├─ apps/
│  ├─ mobile/                           웹 앱을 감싼 Capacitor 껍데기
│  │  ├─ ios/ · android/                네이티브 프로젝트와 위젯
│  │  └─ plugins/<기능>/                자체 플러그인 (iOS 탭 바 등)
│  ├─ prototype/                        브라우저 인터랙션 프로토타입
│  └─ web/                              웹 앱과 약관·공유 링크. 모바일 앱 화면도 여기서
│     └─ src/platform/billing/          BillingService 인터페이스 + 웹(결제 없음)·StoreKit 2 플러그인 어댑터
└─ scripts/                             커밋 메시지 검사 등 저장소 도구
```

도메인 규칙은 앱과 웹이 함께 쓰도록 `packages/domain`에 둔다. 웹과 앱이 갈리는 코드(결제, 로그인, 알림)는 `apps/web/src/platform`에, 네이티브 코드(위젯, 자체 플러그인)는 `apps/mobile` 안에 둔다.

## 남은 ADR 후보

번호는 미리 잡지 않고 쓸 때 다음 번호를 쓴다. 쓴 것은 `docs/tech/adr/`에 있다.

- 결제는 StoreKit 2와 Supabase로 직접 관리하고 BillingService 인터페이스 뒤에 숨긴다(ADR 0020)
- 사용자 식별·익명 계정 전략
- local-first SQLite + 백업 포맷 버전 관리

## 줄여도 되는 것

- OpenAPI 전체 명세: 서버가 생길 때까지 보류
- 기능마다 긴 기획서: requirements.md 하나 + 큰 기능만 1~2쪽 스펙
- 티켓 시스템·간트·회의록: `tasks` 체크리스트나 GitHub Issues
- 전 화면 상세 시안: 디자인 토큰 + 핵심 화면 몇 개
- ERD 툴: TS 타입 + Mermaid `erDiagram`
- 모든 계층의 DTO 분리: 경계에만 DTO

## 출처

- [GitHub Spec Kit](https://github.github.com/spec-kit/), [Kiro Specs](https://kiro.dev/docs/specs/concepts), [Böckeler, Understanding SDD](https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html), [Thoughtworks Radar](https://www.thoughtworks.com/radar/techniques/spec-driven-development)
- [Claude Code 메모리](https://code.claude.com/docs/en/memory), [Claude Code 모범 사례](https://code.claude.com/docs/en/best-practices)
- [ADR (Martin Fowler)](https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html), [MADR](https://github.com/adr/madr)
- [Amplitude 데이터 플래닝](https://amplitude.com/docs/data/data-planning-playbook), [Segment 트래킹 플랜](https://www.twilio.com/docs/segment/protocols/tracking-plan/best-practices)
- [StoreKit 2](https://developer.apple.com/documentation/storekit/in-app-purchase), [App Store Server Notifications V2](https://developer.apple.com/documentation/appstoreservernotifications)
- [W3C Design Tokens 2025.10](https://www.w3.org/community/reports/design-tokens/CG-FINAL-format-20251028/), [Expo Apple 개인정보 가이드](https://docs.expo.dev/guides/apple-privacy/)
