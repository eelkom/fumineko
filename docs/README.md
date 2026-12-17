# 문서 지도

| 문서 | 내용 |
| --- | --- |
| [documentation-guide.md](documentation-guide.md) | 문서를 어디에 어떤 형태로 남기는지 |
| [product/requirements.md](product/requirements.md) | 기능 요구사항(`FR-<도메인>-NN`). 기능의 정본 |
| [product/strategy.md](product/strategy.md) | 종합 전략 보고서의 핵심 결정 |
| [ops/accounts-and-secrets.md](ops/accounts-and-secrets.md) | 환경, 외부 서비스 계정, 비밀 값의 위치, 서버 인프라 규칙 |
| [ops/app-store.md](ops/app-store.md) | App Store 등록 문구, 나이 등급과 개인정보 라벨 답, 심사 메모, 제출 전 확인 |
| [ops/google-play.md](ops/google-play.md) | Google Play 등록 문구와 이미지 규격, 앱 콘텐츠와 데이터 보안 답, 심사 메모, 첫 출시 순서 |
| [ops/db-backup.md](ops/db-backup.md) | 운영 DB 백업 설정, 복원 확인, 운영 복구, 실패 대응 |
| [design/design-system.md](design/design-system.md) · [design/ia-flows.md](design/ia-flows.md) | 화면 디자인 기준과 화면 흐름. Figma 확정 시안을 가리킨다 |
| [tech/architecture.md](tech/architecture.md) | 모노레포 구성, 단일 출처 표, 의존 방향, 안정성 장치 |
| [tech/git-workflow.md](tech/git-workflow.md) | 커밋·브랜치·PR 규칙, PR마다 돌릴 검증 범위, 훅·CI가 검사하는 것 |
| [tech/data-model.md](tech/data-model.md) | 저장 데이터 모델의 의도(필드는 `packages/domain` 스키마가 정본) |
| [specs/](specs/) | 큰 기능의 스펙. 001 웹 앱 |
| [tech/adr/](tech/adr/) | 아키텍처 결정 기록. 0001 모노레포와 단일 출처, 0002 모바일 Expo(React Native, 0016이 대체), 0003 웹 Next.js 정적 생성(0004가 대체), 0004 웹 앱을 Next.js로 웹 먼저, 0005 로그인·동기화는 Supabase로 시작, 0006 웹 앱 상태와 웹·앱을 같게 하는 기준, 0007 문구는 ICU 메시지와 next-intl, 0008 웹은 언어 없는 주소에서만 언어를 판별, 0009 쪽지 공유 링크는 쪽지 id만 담는 정적 페이지, 0010 웹 로그인은 Google OAuth, 0011 Supabase는 서울 한 프로젝트, 0012 앱 로그인 수단, 0013 웹의 첫 페이지는 웹 앱 첫 화면, 0014 웹 앱 코드의 층과 import 방향, 0015 화면 디자인 기준은 docs/design에 둔다, 0016 모바일은 Capacitor로 웹 앱을 감싼다, 0017 iOS 앱을 Supabase로 먼저 출시하고 자체 서버 이전은 나중에, 0018 첫 iOS 버전은 결제 없이 무료로(0019가 대체), 0019 첫 iOS 버전은 단골 결제를 갖춘 뒤 낸다(결제 구현은 0020이, 체험 알림은 0021이 대체), 0020 단골 결제는 StoreKit 2와 Supabase로 직접 관리, 0021 단골 체험 알림을 보내지 않는다, 0022 첫 iOS 버전은 승인 뒤 자동 출시, 0023 Android는 Google로만 로그인하고 Apple 계정의 기록은 요청을 받아 옮긴다, 0024 Android 단골은 Play Billing으로 직접 팔고 계정 기록으로 iPhone과 잇는다 |

새 문서를 만들면 이 표에 한 줄을 더한다.
