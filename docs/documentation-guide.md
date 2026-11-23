# 문서 운영 가이드

1인 + AI 코딩 도구로 일하면서 개발·PM·디자인 팀처럼 문서를 남기기 위한 규칙. 리서치 D(2026-11-23) 결과를 정리했다.

## 원칙: 의도는 마크다운, 사실은 코드

| 성격 | 형태 | 예 |
| --- | --- | --- |
| 왜·무엇을 (의도, 결정) | `docs/**.md` | 기능 요구사항(requirements.md), 기능 스펙, ADR |
| 정확히 무엇인가 (계약, 사실) | 타입·스키마·설정 파일. 컴파일러와 CI가 검증 | zod 스키마 → TS 타입, 이벤트 정의, 상품 ID 상수, i18n JSON, 디자인 토큰 JSON |
| AI 행동 규칙 | `AGENTS.md` + 얇은 `CLAUDE.md` | 빌드·테스트 명령, 절대 규칙, "이 작업 전에 이 문서를 읽어라" 포인터 |

계약을 코드로 두면 AI가 문서와 어긋난 코드를 만들어도 tsc·테스트·린트가 잡는다.

## DTO에 대해

이 앱은 기기 우선 저장(local-first)이라 서버 API 명세(OpenAPI)는 당장 필요 없다. 계약 역할은 다음이 맡는다.

- 도메인 타입: `src/domain/schema.ts` (zod 하나에서 타입·DB 매핑·백업 검증을 파생)
- 경계 DTO: 클라우드 백업(`BackupV1`, 버전 필수), 딥링크, 외부 SDK 응답
- 분석 이벤트 타입: `src/analytics/events.ts`
- 결제 엔타이틀먼트 타입: `src/billing/`

친구 방문·닥스 기차처럼 서버가 필요해지면 그때 OpenAPI를 도입한다.

## 기능 개발 흐름 (가벼운 스펙 주도 개발)

1. `docs/specs/NNN-기능/spec.md`를 1~2쪽으로 쓴다: 유저 스토리, 수용 기준(EARS: "WHEN … THE 앱 SHALL …"), 비범위, 화면·상태, 데이터 변경, 이벤트, 엣지 케이스, 작업 목록.
2. AI에게 plan mode로 계획을 세우게 하고 검토한다.
3. 구현한다. 도메인 규칙·타입·이벤트를 바꾸면 같은 커밋에서 문서를 갱신한다.
4. 구조적 결정은 새 ADR로 남긴다. 기존 ADR은 고치지 않고 `Superseded by`로 표시한다.

## 목표 폴더 구조와 우선순위

P0 = MVP 착수 전, P1 = 출시 전, P2 = 출시 후.

```
nobinobi/
├─ AGENTS.md                        P0  AI 공통 규칙 (200줄 이내)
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
│  └─ domain/src/
│     ├─ schema.ts                  P0  zod 스키마 = 타입 단일 출처
│     ├─ growth.ts                  P0  성장 규칙 순수 함수 + 테스트
│     └─ streak.ts
├─ apps/
│  ├─ mobile/
│  │  ├─ src/billing/               P0  BillingService 인터페이스 + RevenueCat 어댑터, products.ts
│  │  ├─ src/analytics/events.ts    P0  이벤트 타입 맵 = 트래킹 플랜 본체
│  │  ├─ src/i18n/{ko,en,ja}.json   P0
│  │  ├─ src/design/tokens.json     P0  최소 세트
│  │  └─ targets/ios-widget/            SwiftUI 위젯·Live Activity (+ 하위 AGENTS.md)
│  ├─ prototype/                        브라우저 인터랙션 프로토타입
│  └─ web/                              랜딩·약관 (출시 전)
└─ scripts/                             커밋 메시지 검사 등 저장소 도구
```

도메인 규칙은 앱과 웹이 함께 쓰도록 `packages/domain`에 둔다. 플랫폼에 묶인 코드(결제, 분석, 위젯)는 `apps/mobile` 안에 둔다.

## 첫 ADR 후보

- 0001 Expo(managed + config plugins) 채택
- 0002 결제는 RevenueCat으로 시작하되 BillingService 인터페이스 뒤에 숨긴다
- 0003 사용자 식별·익명 계정 전략
- 0004 local-first SQLite + 백업 포맷 버전 관리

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
- [RevenueCat Entitlements](https://www.revenuecat.com/docs/getting-started/entitlements), [Offerings](https://www.revenuecat.com/docs/offerings/overview)
- [W3C Design Tokens 2025.10](https://www.w3.org/community/reports/design-tokens/CG-FINAL-format-20251028/), [Expo Apple 개인정보 가이드](https://docs.expo.dev/guides/apple-privacy/)
