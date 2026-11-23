# 0001. 모노레포 하나에 앱을 두고, 공유하는 사실은 패키지 하나에서만 정의한다

- 상태: Accepted (2026-11-23)
- 관련: `docs/tech/architecture.md`, `AGENTS.md`

## 맥락

- 모바일(iOS·Android), 웹(랜딩·약관), 서버(백업·친구 기능·결제 검증)를 혼자 AI 도구로 만든다.
- SyncRun은 앱·웹·서버를 여러 저장소로 나누고 허브 저장소의 규칙을 각 저장소에 사본으로 동기화한다. 사본을 맞추는 PR과 저장소 간 병합 순서 조율이 따로 필요하다.
- 도메인 규칙(마디 길이, 스트릭, 타이머 보상)과 결제 상품 ID는 모바일·웹·서버가 모두 같은 값을 써야 한다. 어긋나면 사용자의 허리 길이나 Pro 여부가 플랫폼마다 달라진다.
- AI 도구는 한 저장소 안의 타입과 문서를 함께 읽을 때 일관된 코드를 만든다.

## 고려한 선택지

1. 플랫폼별 저장소(SyncRun 방식): 배포 경계가 분명하다. 공유 코드는 패키지 배포나 사본이 필요하다.
2. 모노레포 + 공유 패키지: 공유 사실을 import 하나로 쓴다. 앱별 CI·릴리즈를 따로 설계해야 한다.
3. 모노레포 + 공유 없이 앱마다 구현: 시작은 빠르다. 같은 규칙을 여러 번 구현하게 된다.

## 결정

선택지 2. pnpm 워크스페이스와 Turborepo를 쓴다.

- 앱: `apps/mobile`(iOS·Android 한 Expo 앱), `apps/web`, `apps/server`, `apps/prototype`
- 공유 사실: `packages/domain`, `packages/contracts`, `packages/i18n`, `packages/tokens`, `packages/analytics`
- 저장소 규칙의 출처는 루트 `AGENTS.md` 하나다.
- TypeScript가 아닌 소비자(Swift, Kotlin)는 생성 파일로 받고, CI가 생성 파일이 최신인지 검사한다.
- iOS와 Android는 나누지 않고, 플랫폼별 네이티브 코드만 `targets/`와 `modules/`에 둔다.

## 결과

- 좋음: 규칙·타입·상품 ID를 한 번만 정의한다. 한 PR에서 서버 계약과 앱 변경을 함께 바꿀 수 있다. AI 도구가 저장소 하나로 전체를 본다.
- 나쁨: CI가 앱별로 필요한 것만 돌도록 경로 필터와 Turborepo 설정을 유지해야 한다. Expo·Metro의 모노레포 설정(`node-linker=hoisted`)을 지켜야 한다.
- 재검토 시점: 협업자가 늘어 저장소 권한을 앱별로 나눠야 할 때, 또는 CI 시간이 PR당 15분을 넘길 때.
