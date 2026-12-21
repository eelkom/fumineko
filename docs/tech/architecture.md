# 아키텍처

한 저장소(pnpm 워크스페이스 + Turborepo)에서 앱마다 따로 빌드·배포하고, 앱들이 함께 쓰는 사실은 `packages/`에 한 번만 둔다.
결정 배경은 [ADR 0001](adr/0001-monorepo-and-ssot.md)(모노레포), [ADR 0016](adr/0016-mobile-capacitor-wraps-web-app.md)(모바일 스택, [ADR 0002](adr/0002-mobile-expo-react-native.md)를 대체), [ADR 0003](adr/0003-web-nextjs-static.md)(웹 공개 페이지), [ADR 0004](adr/0004-web-app-nextjs-first.md)(웹 앱, 웹 먼저), [ADR 0005](adr/0005-auth-sync-supabase-first.md)(로그인·동기화), [ADR 0010](adr/0010-login-google-oauth-tokyo.md)(로그인 수단·리전), [ADR 0011](adr/0011-supabase-seoul-single-project.md)(Supabase 리전), [ADR 0012](adr/0012-app-login-google-apple.md)(앱 로그인 수단), [ADR 0006](adr/0006-web-app-state-and-parity.md)(웹 앱 상태, 웹·앱을 같게 하는 기준), [ADR 0007](adr/0007-i18n-icu-next-intl.md)(문구), [ADR 0013](adr/0013-web-first-screen-is-app.md)(웹 첫 페이지)에 있다. 웹 앱 작업 범위와 순서는 [스펙 001](../specs/001-web-app/spec.md).

## 구성

| 경로 | 무엇 | 배포 | 상태 |
| --- | --- | --- | --- |
| `apps/mobile` | Capacitor 앱 하나로 iOS·Android를 함께 만든다. 화면은 `apps/web`의 앱용 정적 빌드를 `webDir`로 받아 앱 안에 묶는다(원격 주소를 띄우지 않는다). 빌드 결과물을 받는 것이고 import가 아니다. 번들 ID는 `com.fumineko.app`, 최소 iOS는 16.0, 최소 Android는 8.0(API 26)(둘 다 Capacitor 9의 최소) | Xcode·Gradle 빌드, 스토어 | iOS 있음, Android 껍데기 있음 |
| `apps/mobile/ios`·`android` | 커밋하는 네이티브 프로젝트. 홈 화면 위젯(iOS SwiftUI WidgetKit, Android Kotlin Glance) 포함. 두 앱 모두 묶은 정적 빌드의 페이지마다 있는 `index.html`을 찾는 길을 둔다(Capacitor 기본 라우터는 확장자 없는 경로를 모두 첫 파일로 보낸다) | 앱과 함께 | iOS 있음, Android 있음 |
| `apps/mobile/plugins/` | 이 저장소가 쓰는 Capacitor 플러그인(iOS 탭 바, 위젯 데이터 넘기기). `<기능>/{ios,android}`. 웹은 `registerPlugin`으로 이름만 불러 `apps/mobile`을 import하지 않는다 | 앱과 함께 | 예정 |
| `apps/web` | Next.js 앱 하나. 공개 페이지(약관·지원·쪽지 공유 링크 `/{lang}/n/{noteId}`)는 정적 생성(ADR 0009). 별도 랜딩 없이 언어 주소 `/{lang}`은 웹 앱 첫 화면 `/{lang}/app`으로 가고 그 첫 화면만 검색에 낸다(ADR 0013). `/app` 아래 웹 앱(오늘·돌아보기·후미 탭)은 클라이언트 화면과 브라우저 저장이고, 같은 화면이 모바일 앱 화면이다(ADR 0016). 앱용 정적 빌드(`pnpm --filter @fumineko/web build:app`, `NEXT_PUBLIC_BUILD_TARGET=app`)는 proxy 없이 정적 파일로 내보내고, 웹 앱 화면과 약관만 담는다. 정적으로 내보낼 수 없는 "없는 주소" 페이지는 이름을 `page.web.tsx`로 두어 앱 빌드가 읽지 않고, 공유 쪽지·robots·sitemap·매니페스트는 내보낸 뒤 `scripts/app-export.mjs`가 목록 밖이라 지운다. 앱 빌드인지는 `src/platform/buildTarget.ts` 하나로 묻는다. 웹과 앱이 갈리는 동작(로그인, 결제, 알림, 위젯 갱신)은 `src/platform`에서만 고른다. `src`는 `app` → `features` → `entities` → `store` → `platform` → `shared`·`i18n` 방향으로만 가져온다(ADR 0014, ESLint가 막는다). 모바일보다 먼저 만든다 | Vercel | 웹 앱 있음 |
| `apps/server` | 백업·친구 기능·결제 검증 API (TypeScript). 로그인·동기화를 Supabase에서 옮겨 올 곳 | 서버 호스팅 | 서버가 필요해질 때 |
| `infra/supabase/` | Supabase(서울, [ADR 0011](adr/0011-supabase-seoul-single-project.md)) 프로젝트 설정과 SQL 마이그레이션. 선택형 로그인(웹은 Google OAuth만, 앱은 Google에 iOS만 Apple을 더한다([ADR 0012](adr/0012-app-login-google-apple.md)). Apple 계정의 기록을 Google 계정으로 잇는 일은 요청을 받아 한다([ADR 0023](adr/0023-android-google-only-account-move.md)). LINE과 카카오는 보류. 이메일 로그인과 메일 발송 서비스는 두지 않는다)과 동기화. 인증 허용 주소에 지금 공개 주소(vercel.app)와 나중 도메인을 함께 둔다. 앱은 네이티브 시트의 ID 토큰으로 로그인하고, Apple 계정 탈퇴 때 Apple 토큰 취소는 Edge Function(`functions/revoke-apple-token`, 계약은 `packages/contracts`)이 한다. 단골 구매 기록과 스토어 알림도 Edge Function이 받는다([ADR 0020](adr/0020-dangol-billing-self-managed.md), [ADR 0024](adr/0024-play-billing-and-account-dangol.md)). 자체 서버로 옮길 때는 같은 계약의 API를 만든다 | Supabase CLI | 로그인 작업 때 |
| `apps/prototype` | 정적 HTML 프로토타입 | Artifact | 있음 |
| `packages/domain` | 도메인 스키마(zod)와 규칙 함수, 저장소 인터페이스. 플랫폼 의존 없음. 모델의 의도는 [data-model.md](data-model.md) | 앱에 포함 | 있음 |
| `packages/pet-geometry` | 캐릭터 그림 계산(ADR 0006이 `dachs-geometry`라 부른 패키지. 캐릭터가 여럿이라 pet으로 둔다. 마디 배치, 이음선·선물 덩이, 자라는 모션의 이징 곡선, 파도·기지개·앞구르기 곡선, 걷기 박자). 의존성 없는 순수 함수. 그림 자체(부위 모양, 무늬)는 웹 DOM 컴포넌트(`apps/web/src/entities/pet`)에 두고 모바일 앱도 그 컴포넌트를 그대로 쓴다(ADR 0016) | 앱에 포함 | 있음 |
| `packages/contracts` | 서버 API 스키마, 동기화 계약, 결제 상품 ID·엔타이틀먼트 | 앱에 포함 | 동기화 계약, Apple 토큰 취소 함수 계약, 결제 상품과 나라별 가격 있음. 서버 API는 그 작업 때 |
| `packages/i18n` | ko·en·ja 문구(ICU 메시지, [ADR 0007](adr/0007-i18n-icu-next-intl.md)) | 앱에 포함 | 있음 |
| `packages/tokens` | 디자인 토큰(W3C DTCG JSON). 색, 글꼴, 간격, 모션(지속 시간, 이징), 헤어라인. `pnpm gen`이 CSS·TS를 만든다 | 앱에 포함 | 있음 |
| `packages/legal` | 이용약관, 개인정보처리방침, 계정 삭제 안내, 일본 특정상거래법 표기 원문(ko 정본, en·ja 번역 마크다운)과 문서마다 판·시행일, 운영자 정보, 웹 주소. `pnpm gen`이 원문을 `generated/sources.ts`로 묶는다 | 앱에 포함 | 웹 있음 |
| `packages/analytics` | 분석 이벤트 표와 `track`(`EventMap`). 속성은 정수, 참거짓, 정해진 값뿐이라 본문·이름을 담지 못한다. 웹 앱 활성화 퍼널 | 앱에 포함 | 있음 |
| `packages/config` | 공용 tsconfig, 경계 ESLint 규칙 | 개발용 | 있음 |
| `infra/` | 서버 인프라(Terraform, staging·prod) | GitHub Actions | 서버가 생길 때 |

환경은 development·preview·production 셋이다. 앱 이름·번들 ID·결제·분석 키를 환경마다 나누는 방법과 비밀 값의 위치는 `docs/ops/accounts-and-secrets.md`에 있다.

iOS와 Android는 저장소나 앱을 나누지 않는다. 플랫폼마다 다른 부분만 `apps/mobile`의 `ios/`·`android/`와 `plugins/<기능>/{ios,android}`에 둔다.

## 단일 출처(SSOT) 표

같은 사실을 두 곳에 손으로 쓰지 않는다. 출처가 TypeScript가 아닌 소비자(Swift, Kotlin, 서버 문서)는 생성 파일로 받는다.

| 사실 | 출처 | 쓰는 곳 | 동기화 방법 |
| --- | --- | --- | --- |
| 저장소 규칙 | `AGENTS.md` | 사람, AI 도구 | `CLAUDE.md`가 불러옴. 하위 `AGENTS.md`는 덧붙이기만 하고 같은 폴더 `CLAUDE.md`가 불러온다 |
| 도메인 타입·규칙(마디, 길이, 함께한 날, 쉬어 가기, 마일스톤) | `packages/domain` | mobile, web, server | 워크스페이스 import |
| 네이티브가 쓰는 도메인 상수 | `packages/domain` | iOS 위젯(Swift), Android 모듈(Kotlin) | 생성 스크립트가 `generated/*.swift`·`generated/*.kt`를 만들고 커밋 |
| API 계약 | `packages/contracts` (zod) | server, mobile, web | import. OpenAPI 문서는 생성물 |
| 앱이 홈 화면 위젯에 넘기는 자료(JSON 모양, 버전) | `packages/contracts`의 `widget` (zod) | web(앱 빌드), iOS 위젯(Swift), Android 위젯(Kotlin) | 앱은 import해 iOS는 App Group에, Android는 앱 내부 저장소에 JSON을 쓴다. 파일 이름, 버전, 우표와 마당 무대의 종류는 `pnpm gen`이 `generated/WidgetContract.{swift,kt}`로 내고 앱 플러그인과 위젯이 함께 쓴다. 날짜 규칙은 `packages/domain`의 `widgetDays`가, 마당 위젯의 시간대별 무대 칸은 `widgetYardDay`가 정하고 위젯은 그날 자료와 그 시의 칸을 고르기만 한다. 단골이 아닐 때 그리는 언어별 예시(`packages/contracts/samples`)는 앱과 같은 자료 함수로 web의 `features/widget/sample.test.ts`가 만들고 대조하므로 손으로 고치지 않는다 |
| 결제 상품 ID·엔타이틀먼트·나라별 가격·출시일 | `packages/contracts` | web(앱 빌드 포함), server | import. 스토어 콘솔 설정은 출시 체크리스트로 대조 |
| 문구 | `packages/i18n` | mobile, web, iOS·Android 위젯 | import. 위젯용 문자열 파일(`generated/widget`, `generated/android`)과 웹 오류 화면용 오류 문구(`generated/errorMessages.ts`)는 생성물. 웹 브라우저 코드는 진입점 대신 `/locales`·`/error-messages`만 가져온다. 웹 빌드는 문구 JSON을 미리 컴파일해(next-intl `messages.precompile`) 브라우저에서 ICU 파서를 뺀다. 그래서 진입점은 JSON import 속성을 두지 않고, Node가 바로 읽는 스크립트(Playwright)는 `/node`를 쓴다 |
| 디자인 토큰 | `packages/tokens` | mobile, web, iOS·Android 위젯 | Style Dictionary로 TS·CSS·Swift·Kotlin 생성 |
| 약관·처리방침 원문, 판과 시행일, 원문에 끼우는 운영자 정보(언어별 표기) | `packages/legal` | mobile, web | import. 원문 묶음(`generated/sources.ts`)은 생성물. 브라우저 코드는 원문을 싣지 않도록 `/versions`만 가져온다 |
| 분석 이벤트 | `packages/analytics` | mobile, web, server | import |
| 결정 기록 | `docs/tech/adr/` | 사람, AI 도구 | 문서 |

`apps/prototype`은 단일 출처를 따르지 않는 스케치다. 프로토타입의 상수는 `packages/domain`을 만들 때 그쪽으로 옮기고, 이후의 정답은 `packages/domain`이다.

## 의존 방향

```mermaid
flowchart LR
  mobile[apps/mobile] -. 앱용 웹 빌드 결과물 .-> web
  web[apps/web] --> contracts
  server[apps/server] --> contracts
  web --> i18n & tokens & analytics
  web --> legal[packages/legal]
  web --> petgeo[packages/pet-geometry]
  contracts[packages/contracts] --> domain[packages/domain]
  analytics[packages/analytics] --> domain
```

- 앱은 패키지를 가져다 쓴다. 패키지는 앱을 가져오지 않는다. 앱끼리도 서로 가져오지 않는다. `apps/mobile`이 `apps/web`의 빌드 결과물을 앱 안에 복사하는 것은 import가 아니다.
- `packages/domain`은 `zod` 말고는 의존하지 않는다. DOM·Node API를 쓰지 않는다.
- 결제 SDK는 `apps/web/src/platform/billing/` 안에서만, Capacitor 플러그인은 `apps/web/src/platform/` 안에서만 import한다.
- `packages/pet-geometry`, `packages/i18n`, `packages/legal`도 의존성이 없는 순수 TypeScript다.
- 이 규칙은 에디터와 CI에서 두 장치로 막는다.
  - ESLint(`@fumineko/config/eslint`): 앱은 `boundaries`, 패키지는 `packageBoundaries`. 패키지 `src`는 자기 `package.json`의 `dependencies`(하위 진입점 포함)와 상대 경로만, `test`는 `devDependencies`까지 가져온다. 동적 import는 패키지 `src`에서 쓰지 않는다. `/// <reference>`는 아래 `types: []`를 무력하게 하므로 쓰지 않는다.
  - 패키지 tsconfig(`@fumineko/config/tsconfig.package.json`): Node 전역 타입을 자동으로 넣지 않고(`types: []`), 패키지 폴더 밖 파일을 가져오면 실패한다(`rootDir`).

## 안정성 장치

| 위험 | 장치 |
| --- | --- |
| 같은 규칙이 앱마다 다르게 구현됨 | 규칙은 `packages/domain` 순수 함수 하나. 앱은 호출만 한다 |
| 네이티브 상수가 TS와 어긋남 | 생성 파일을 커밋하고 CI에서 `pnpm gen` 뒤 `git diff --exit-code` |
| 자정·시간대·서머타임에서 하루 판정이 깨짐 | `localDate` 유틸 하나. 도메인 테스트에 시간대별 속성 기반 테스트(fast-check) |
| 오래된 앱 버전이 새 서버와 맞지 않음 | API는 `/v1`처럼 버전을 붙이고 하위 호환을 지킨다. 서버가 최소 지원 앱 버전을 내려주고 앱이 업데이트를 안내한다. 지금은 Supabase 함수 `app_version_policy`(계약 `packages/contracts`의 `appVersion`)가 내려주고, 로그인 없이 부르므로 자체 서버로 옮겨 Supabase Auth를 꺼도 옛 앱이 안내를 받는다. 앱 버전은 실행 중 네이티브 값(iOS `MARKETING_VERSION`) 하나만 믿는다 |
| 웹 빌드 업데이트가 맞지 않는 네이티브 빌드에 들어감 | 첫 출시는 웹 빌드를 앱에 묶어 스토어 업데이트로만 낸다. 라이브 업데이트를 들일 때 웹 빌드에 필요한 네이티브 빌드 버전을 붙여 같은 버전에만 내보낸다 |
| 백업 복원 실패 | 백업 DTO에 `schemaVersion`. 버전별 파서와 마이그레이션 테스트 |
| 한 앱 변경이 다른 앱을 깨뜨림 | Turborepo로 바뀐 패키지에 의존하는 앱의 typecheck·test를 모두 돌린다 |

TypeScript는 `strict`와 `noUncheckedIndexedAccess`를 켠다.

## 테스트

| 층 | 도구 | 대상 |
| --- | --- | --- |
| 도메인 단위·속성 | Vitest, fast-check | `packages/domain`, `packages/pet-geometry`, `packages/contracts` |
| 웹 스토어·통합 | Vitest, Testing Library, user-event | 스토어 액션, 기록·타이머·놀이 같은 화면 흐름 |
| 웹 컴포넌트 카탈로그 | Storybook(a11y 애드온) | 캐릭터 컴포넌트부터. 시각 회귀는 화면이 안정된 뒤 |
| 계약 | Vitest | 서버 응답이 `packages/contracts` 스키마를 통과하는지 |
| 모바일 E2E | Maestro | 기록, 쉬어 가기, 페이월, 복원(웹 E2E가 화면 흐름을 맡고, 앱에서는 네이티브 연결을 본다) |
| 웹 E2E | Playwright, axe | 공개 페이지, 웹 앱의 기록·돌아보기·후미 탭 흐름, 두 탭 동시 기록 |
| 네이티브 | XCTest, JUnit | 위젯 타임라인, 자체 플러그인 |

## 개발 자동화

문서 규칙은 강제력이 없으므로, 꼭 지켜야 하는 규칙은 아래 도구로 강제한다. 도입 시점이 "앱 첫 출시 전"인 항목은 첫 스토어 제출 전에 넣는다.

| 무엇 | 하는 일 | 도입 시점 |
| --- | --- | --- |
| 커밋 메시지 훅 | `.githooks/commit-msg`로 형식·대시·AI 공동 작성자 표기 검사 | 있음 |
| 규칙 파일 짝 훅 | `.githooks/pre-commit`으로 `AGENTS.md`마다 `@AGENTS.md`로 불러오는 `CLAUDE.md`가 있는지, 하위 `AGENTS.md`가 루트 라우팅 표에 있는지 검사(Claude Code는 `AGENTS.md`를 직접 읽지 않고, 하위 규칙은 그 폴더 파일을 읽을 때에야 불러온다) | 있음 |
| Claude Code 훅 | 파일 수정 뒤 포맷·빠른 린트, `.env`·스토어 키 접근 차단. 작업이 끝날 때마다 typecheck·test를 도는 훅은 두지 않는다(RAM 8GB에서 턴마다 무겁고, 검사는 `docs/tech/git-workflow.md` "검증 범위"와 독립 리뷰어의 직접 실행이 맡는다) | 앱 첫 출시 전 |
| GitHub Actions CI | `ci.yml`(PR·main 푸시. 문서만 바뀌면 시작하지 않는다. 문서는 `docs/`(번들 예산을 테스트가 읽는 `docs/product/non-functional.md` 제외), 모든 `README.md`, `REVIEW.md`, `.claude/skills/`·`.claude/agents/`, 이슈·PR 양식이고 약관 원문과 `AGENTS.md`·`CLAUDE.md`는 문서로 치지 않는다): 생성 파일 검사, `turbo run lint typecheck test`(PR은 `--affected`, main 푸시는 전체이고 바뀌지 않은 패키지는 turbo 캐시가 건너뛴다), 웹이 영향받으면(main 푸시는 늘) 빌드 뒤 번들 크기와 언어별 글꼴 선언 검사, 저장소 스크립트 테스트와 규칙 파일 짝 검사, PR에서만 도는 `db` job이 러너의 PostgreSQL로 띄운 임시 DB에서 `infra/supabase/test/run.sh`(마이그레이션 두 번 적용, 사용자 격리, 충돌 규칙, 겹친 올리기, 동의 기록)와 `infra/supabase/backup/test.sh`(백업 덤프, 확인, 암호화, 풀기, 복원 왕복). main 푸시에서 이 job들이 실패하면 `main-red` 라벨 이슈를 열거나 댓글을 달고, 다시 초록이 되면 닫는다(main 푸시에서 건너뛴 `db`·`e2e`는 실패로 세지 않는다. 문서만 바뀐 푸시는 워크플로가 돌지 않아 열린 이슈가 다음 코드 푸시까지 남는다). `pr.yml`(PR, 본문을 고쳐도 다시 돈다): 모든 커밋 메시지와 "수용 기준" 표의 "독립 리뷰" 칸이 채워졌고 최종 판정에 미해결이 없는지(문서만 바뀐 PR은 건너뜀). 체크아웃은 `fetch-depth: 0`과 `filter: blob:none`(얕은 클론이면 모든 패키지를 바뀐 것으로 본다) | 있음 |
| 비밀 값 검사 | gitleaks를 CI와 커밋 훅에. 비공개 개인 저장소에서는 GitHub push protection을 쓸 수 없다 | 앱 첫 출시 전 |
| 웹 E2E CI | `ci.yml`의 `e2e` job: `verify`가 웹이 영향받았다고 판정한 draft 아닌 PR에서 프로덕션 빌드를 한 번 띄워 Playwright·axe를 모두 돌린다(Desktop Chrome, Pixel 7). CI에서만 실패한 테스트를 한 번 다시 돌린다. **핵심(필수)**: `@core` 태그를 붙인 기록 보존 검사(`today.spec.ts`의 기록 저장과 새로고침 복원, 두 탭 동시 기록 뒤 새로고침해도 마디가 하나). `scripts/check-e2e-core.mjs`가 JSON 보고서에서 재시도 뒤 최종 결과를 보고, 실패하거나 건너뛰었거나 보고서가 없거나 보고서 맨 위에 실행 오류가 있으면(빌드·브라우저 설치 실패, 핵심 밖 spec 파일의 불러오기 오류 포함. 이때는 핵심이 돌았다고 믿을 수 없다) job을 붉힌다. 재시도로 통과하면 "핵심 E2E 흔들림" 경고를 남기고 이슈로 추적한다. 핵심에는 UI 배치와 무관하게 기록이 사라지지 않음을 보는 검사만 붙이고, 붙이기 전 CI 기록에서 실패와 흔들림이 없음을 확인한다. **전체(비필수)**: 그 밖의 실패와 흔들림은 job을 붉히지 않고 다른 제목의 경고로 남기며 실패한 시도의 `test-results/`를 `e2e-trace` 아티팩트로 14일 둔다. 두 결과는 job 요약("웹 E2E 결과")에 따로 적히므로 워크플로 초록만으로 전체 E2E 통과를 말하지 않는다. 전체를 필수로 올리는 조건: 웹 화면이 시안 배치에 맞춰졌고, 그 뒤 4주 동안 테스트나 환경 탓의 실패와 흔들림 경고가 없을 때(실제 결함을 잡은 실패는 세지 않는다) | 있음(핵심 필수, 전체 비필수) |
| 스토리 자동 검사 | Storybook Vitest 애드온(`@storybook/addon-vitest`)으로 스토리마다 렌더링과 a11y 검사를 Vitest 브라우저 모드(Playwright Chromium)에서 돌리는 장치. 지금은 들이지 않는다. 스토리 29개(파일 5개)에 `play` 함수가 없어 더해지는 것은 렌더링과 axe뿐인데, 그 컴포넌트(`Pet`, `Stamp`, `Sheet`, `Dialog`, `AppStoreProvider`)는 Testing Library 테스트가, 그 컴포넌트가 놓인 오늘·돌아보기·후미 탭과 시트는 E2E의 axe 검사가 이미 본다. 들이면 Chromium이 없는 `verify` job에 브라우저 설치와 실행이 붙는다. 그동안 a11y 애드온은 스토리를 열 때 패널로 보는 수동 검사이고, `.storybook/preview.ts`의 `a11y.test: "error"`는 이 애드온을 들일 때 실패로 이어진다 | 보류. 스토리에 상호작용(`play`)이 생기거나, 앱 화면으로 열 수 없는 상태를 스토리로만 보게 되거나, 시각 회귀를 붙일 때 다시 정한다 |
| 병합 전 확인 | 저장소가 비공개 무료 요금제라 브랜치 보호와 룰셋으로 필수 검사를 강제할 수 없다(API가 GitHub Pro를 요구한다). 그래서 job 실패로 워크플로를 붉히는 것까지가 자동이고, 병합을 막는 것은 절차다. 병합하는 세션은 `gh pr checks`가 모두 통과했는지와 `e2e` job이 건너뛰지 않았으면 요약의 핵심 결과를 보고 병합한다. 비필수인 `mutation` job은 설치 실패나 시간 초과로 붉어져도 병합을 막지 않고, 그때 생존 목록은 로컬 실행 결과로 대신한다 | 있음 |
| 뮤테이션 테스트 | StrykerJS(vitest runner)를 `packages/domain`에만. 대상은 `src`의 규칙 파일이고 `schema.ts`·`index.ts`·`deps.ts`·`repository.ts`는 뺀다. `ci.yml`의 `mutation` job이 draft 아닌 PR에서 바뀐 로직 파일만 `--mutate`로 돌려(incremental 끔, concurrency 2) 살아남은 뮤턴트 수와 목록을 job 요약에 적고 리포트를 `mutation-report` 아티팩트로 14일 둔다. 병합을 막지 않고 점수 기준선도 없다. 생존 뮤턴트는 독립 리뷰어가 하나씩 판정한다(`REVIEW.md` 8번, `issue-to-pr` 6단계). 숫자 리터럴은 바꾸지 않으므로 확률 임계와 상수는 fast-check 속성 테스트로 덮는다. 전용 vitest 설정(`vitest.stryker.config.mjs`)이 fast-check 시드를 고정하고 `boundaries.test.ts`를 뺀다. 로컬 전체 실행은 `pnpm --filter @fumineko/domain mutation` | 있음(비필수) |
| 웹 번들 크기 검사 | `pnpm --filter @fumineko/web size`: 빌드 뒤 웹 앱 첫 진입 JS(gzip, `noModule` 제외)를 예산과 비교해 넘으면 실패. CI는 웹이 영향받은 PR과 main 푸시에서 돌린다 | 있음 |
| 언어별 글꼴 선언 검사 | `pnpm --filter @fumineko/web fonts`: 빌드된 페이지의 HTML이 연결하는 CSS를 읽어, 일본어 글꼴의 `@font-face`가 일본어 화면에만 있는지 본다. Next.js가 CSS를 묶는 방식은 코드만으로 알 수 없어 빌드 결과로 판정한다. CI는 번들 크기 검사 바로 뒤에 돌린다 | 있음 |
| 의존 방향 검사 | 위 "의존 방향"의 ESLint 경계 규칙과 패키지 tsconfig. CI의 `turbo run lint typecheck`가 돌린다 | 있음 |
| 생성 파일 검사 | CI에서 `pnpm gen` 뒤 `git diff --exit-code`와 새 파일이 없는지 | 있음 |
| 의존성 업데이트 | Renovate. Capacitor 묶음(`@capacitor/*`)은 메이저 판을 함께 올리고 `npx cap sync` 뒤 두 플랫폼 빌드로 확인한다. 나머지는 주 1회 묶음 PR | 앱 첫 출시 전 |
| 모바일 빌드·제출 | GitHub Actions에서 웹 앱용 정적 빌드, `npx cap sync`, Xcode·Gradle 빌드, TestFlight·Play 내부 테스트 업로드 | 모바일 첫 빌드 |
| 라이브 업데이트 | 웹 빌드만 내려받아 바꾸는 장치. 출시 뒤 고칠 일이 잦아지면 들이고, 같은 네이티브 빌드에만 내보낸다(NFR-REL-02) | 출시 뒤 필요할 때 |
| 모바일 E2E | Maestro로 핵심 흐름 1~2개 | 첫 내부 테스트 |
| 코드 리뷰 | PR 전 `/code-review`를 `REVIEW.md` 기준으로 실행 | 지금 |
| 프론트엔드 코드 품질 리뷰 | 토스 Frontend Fundamentals 플러그인(`/frontend-fundamentals:review`, 응집도·결합도·예측 가능성·가독성)과 Vercel 스킬 대조를 `/code-review`와 함께 프론트엔드 PR에서 실행하고 PR "코드 리뷰" 표에 출처와 함께 적는다(`REVIEW.md` "리뷰 고르기", `issue-to-pr` 6단계). 플러그인은 `.claude/settings.json`이 커밋으로 고정하고 처음 열 때 설치를 승인한다. 접근성은 이 플러그인에 없어 axe가 맡는다 | 있음 |
| 분석·오류 수집 | 웹: PostHog(`analytics.track`이 보내는 표의 이벤트만, SDK는 첫 이벤트에서 늦게 불러온다), Vercel Web Analytics(공개 화면 방문, 운영 배포에서만 붙고 주소를 다듬어 보내며 내 기기와 GPC는 뺀다), Sentry(오류에 커밋, 기기, 시간대를 남기고 사용자와 요청 정보는 뺀다, SDK는 페이지를 다 받은 뒤 불러온다). 두 SDK는 `src/platform`과 instrumentation 파일 밖에서 가져오지 못하게 ESLint가 막는다. 앱 빌드도 같은 프로젝트로 PostHog 이벤트와 Sentry 오류를 보내고 environment·`deploy_env` `app`으로 웹과 나눠 보며, Vercel Web Analytics는 싣지 않는다. 계정과 변수는 `docs/ops/accounts-and-secrets.md` | 웹·앱 있음 |
| React·Next.js 에이전트 스킬 | Vercel `vercel-react-best-practices`를 내용 확인 뒤 `.claude/skills/`에 넣었다(출처와 이 저장소에서 읽는 법은 그 폴더의 `SOURCE.md`). `next-best-practices`는 스킬에서 빠지고 Next.js 내장 문서(`next/dist/docs`)로 옮겨 가서 `apps/web/AGENTS.md`가 그 문서를 가리킨다. 코드 나누는 원칙은 ADR 0004·0006이 우선 | 있음 |
| GitHub issue types·fields | 개인 저장소에서도 쓸 수 있다. FR-ID·영향 범위·배포 유형을 필드로 두는 것을 검토 | 저장소 연결 후 |
| 릴리즈 | release-please 매니페스트 모드로 앱별 태그 | 첫 스토어 출시 직전 |

도입하지 않는 것: merge queue(혼자 개발이라 불필요), llms.txt(코딩 에이전트에는 `AGENTS.md`가 표준).
TypeScript 7(네이티브 컴파일러)은 플랫폼에 묶이지 않은 패키지(`packages/domain`·`pet-geometry`·`i18n`·`analytics`)의 타입검사에만 쓴다. 웹은 Next.js 기본 템플릿을 따라 TypeScript 6이고, `@typescript-eslint/parser`가 TS 7을 지원하지 않아 공용 ESLint 설정(`@fumineko/config`)도 TypeScript 6에 묶는다.

## CI와 릴리즈

- GitHub Actions 워크플로는 저장소 전체 검사(`ci.yml`), PR 검사(`pr.yml`), 운영 DB 백업(`db-backup.yml`, 하루 한 번, `docs/ops/db-backup.md`) 셋이다. 앱별로 나누지 않고 PR은 Turborepo 영향 범위(`--affected`)로 필요한 패키지만 돈다. main 푸시는 낡은 base로 병합된 PR이나 대기 중 취소된 실행이 남긴 실패를 놓치지 않도록 lint·typecheck·test와 번들 크기 검사를 전체로 돈다. 웹 E2E와 SQL 테스트는 병합 전에 최신화한 PR에서 이미 돌았으므로 main 푸시에서는 건너뛰고, draft PR의 E2E도 리뷰 요청 때로 미룬다. 비공개 저장소의 Actions 무료 분량(월 2,000분)과 계정 예산 $0(넘으면 과금 대신 job이 시작되지 않는다)에 맞춘 구성이다. 앱마다 다른 단계(모바일 빌드, 서버 배포)가 생기면 그때 앱별 워크플로를 더한다.
- 릴리즈는 앱마다 따로 태그한다: `mobile@1.2.0`, `web@2026.12.01`, `server@0.3.0`.
- 비밀 값은 앱별 환경(호스팅 환경 변수, GitHub Environments)에 두고 저장소에 커밋하지 않는다.
- 비공개 저장소의 무료 플랜은 브랜치 보호를 강제하지 못한다. PR 규칙은 `AGENTS.md`로 지키고, 플랜이 바뀌면 필수 검사를 건다.
