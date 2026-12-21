# apps/web

루트 `AGENTS.md`에 더하는 웹 전용 규칙이다. 상태 배치와 코드 나누는 원칙은 ADR 0006, 문구는 ADR 0007.

## 명령

```bash
pnpm --filter @fumineko/web dev     # http://localhost:3000 → /ko
pnpm --filter @fumineko/web lint
pnpm --filter @fumineko/web storybook   # http://localhost:6006 컴포넌트 카탈로그
pnpm --filter @fumineko/web e2e         # 빌드를 띄워 Playwright·axe. 처음엔 npx playwright install chromium
E2E_PORT=3101 pnpm --filter @fumineko/web e2e   # 포트를 바꾼다(기본 3100). 다른 세션과 동시에 돌릴 때 세션마다 다른 포트
pnpm --filter @fumineko/web size        # 빌드 뒤 웹 앱 첫 진입 JS를 예산과 비교
pnpm --filter @fumineko/web fonts       # 빌드 뒤 일본어 글꼴 선언이 일본어 화면에만 실리는지 확인
pnpm --filter @fumineko/web figma:affected   # 이 브랜치에서 Figma 대조 검사를 돌릴 대상과 명령(없으면 돌리지 않는다)
pnpm --filter @fumineko/web figma:snapshot   # Figma 플러그인을 켜고 대조 대상의 Figma 스냅샷을 뽑는다
E2E_PORT=3105 pnpm --filter @fumineko/web e2e figma --project=chromium   # 화면을 Figma 스냅샷과 대조(docs/design/design-system.md "Figma 대조 검사")
pnpm typecheck && pnpm test         # 루트에서 영향받는 패키지까지
```

E2E는 포트에 이미 서버가 떠 있으면 그 서버에 붙지 않고 실패한다. 웹 서버면 `is already used`, `/ko`에 답하지 않는 다른 프로그램이면 서버 시작 실패로 나온다. 다른 세션의 서버일 수 있으니 `lsof -nP -iTCP:<포트> -sTCP:LISTEN`으로 누구 것인지 보고 다른 `E2E_PORT`를 쓴다. 직접 띄운 서버를 다시 쓰려면 `E2E_REUSE=1`을 준다. 한 작업 폴더에서는 빌드 폴더(`.next`)를 함께 쓰므로 E2E를 동시에 둘 돌리지 않는다.

토큰이나 오류 문구(`packages/i18n/messages/*.json`의 `error`)를 고치면 `pnpm gen`을 돌려 생성 파일(`packages/tokens/generated`, `packages/i18n/generated`)을 다시 만든다.

## Next.js를 쓰기 전에

설치된 Next.js(16)는 학습 데이터와 API·관례가 다를 수 있다. 코드를 쓰기 전에 `node_modules/next/dist/docs/`(루트의 `node_modules`)에서 해당 안내를 읽고 사용 중단 안내를 따른다. 예: 미들웨어는 `src/proxy.ts`, 페이지 `params`는 Promise다.

React 컴포넌트를 쓰거나 고치기 전에 `vercel-react-best-practices` 스킬을 불러와 따른다. 이 저장소 결정과 부딪히는 규칙은 그 폴더의 `SOURCE.md`를 본다. PR 리뷰 절차는 루트 `REVIEW.md` "리뷰 고르기"다.

## 구조

- `src/app/[lang]/`: 언어별 경로. 별도 첫 페이지는 없고 `/[lang]`은 `src/proxy.ts`가 웹 앱 첫 화면 `/[lang]/app`으로 보낸다. 공개 페이지는 정적 생성, `app/`은 웹 앱이다. 웹 앱 첫 화면은 공개 페이지이고 그 아래 화면은 응답 헤더로 noindex다(ADR 0013).
- `src/seo/`: 검색과 설치(사이트 주소, 공개 페이지 목록, 매니페스트). `[lang]` 아래 page는 `PUBLIC_PAGES`나 `UNLISTED_PAGES` 중 한 곳에 더한다(테스트가 page 파일과 두 목록을 대조한다. `app/` 아래 화면은 개인 화면이라 대조에서 빠진다). `PUBLIC_PAGES`는 sitemap에 들어가고 `generateMetadata`에서 `alternatesFor`를 쓴다. 쪽지 링크처럼 공유한 링크로만 들어오는 페이지는 `UNLISTED_PAGES`에 둔다(sitemap에서 빠지고 색인은 막지 않는다). 사이트 주소는 `NEXT_PUBLIC_SITE_URL`(`.env.example`), 없으면 검색에 내지 않는다.
- 앱용 정적 빌드(`build:app`, ADR 0016)는 같은 `src`를 쓴다. 정적으로 내보낼 수 없는 웹 전용 페이지는 `page.web.tsx`로 이름 짓고(앱 빌드가 읽지 않는다), 앱 빌드에서만 그리는 클라이언트 컴포넌트는 `next.config.ts`의 `resolveAlias`로 웹 빌드에서 빈 모듈(`*.web.ts`)로 바꿔 웹 첫 진입 JS에 싣지 않는다. 앱 빌드에서 갈리는 동작은 `@/platform/buildTarget`의 `isAppBuild`로 묻는다.
- `src/i18n/`: 언어 라우팅. 링크와 이동은 `@/i18n/navigation`의 `Link`·`useRouter`를 쓴다(언어 경로가 붙는다). 웹 앱 탭 사이(`/app` 아래)는 next-intl 내비게이션이 첫 진입 번들을 키워 `next/link`와 `@/shared/lib/appPaths`의 주소 함수를 쓴다. 웹 앱에서 약관 페이지로 가는 링크와 약관 페이지 안의 링크는 웹 앱 밖으로 나가는 보통 링크(`<a href="/{언어}/privacy">`)다. 경로는 `@fumineko/legal/versions`의 `LEGAL_PATHS`에서 온다.
- `src/platform/`: 바깥 서비스의 입구(오류 보고, 저장소, 분석, Supabase). 화면은 이 입구만 부른다. 분석 이벤트는 `@fumineko/analytics`의 표에 더하고 `@/platform/analytics`의 `analytics.track`으로 남긴다(스토어는 주입받아 저장에 성공한 뒤에만 남긴다). 오류는 `@/platform/reportError`로 알린다. PostHog·Sentry SDK는 이 폴더와 `src/instrumentation*.ts`, `next.config.ts`에서만 가져오고(ESLint가 막는다), 브라우저에서는 첫 진입 JS 예산 때문에 늦게 불러온다. 정적 import로 화면 번들에 싣지 않는다.
- `src/features/<기능>/`: 사용자가 겪는 흐름 하나(오늘, 돌아보기, 후미 탭 등)의 컴포넌트·훅·스타일·스토리·테스트를 함께 둔다. 그 흐름에서만 쓰는 코드는 다른 곳에서 쓸 것처럼 보여도 여기에 둔다.
- `src/entities/<이름>/`: 여러 기능이 함께 쓰는 앱 부품. 캐릭터(`pet`, 좌표 계산은 `@fumineko/pet-geometry`를 부르기만 한다), 공유 시트(`share`), 예시 안내 줄(`sample`).
- `src/store/`: 앱 상태(Zustand)와 상태를 읽는 공용 훅.
- `src/shared/`: 앱의 말을 모르는 화면 부품(`ui/`)과 도우미(`lib/`). 앱 상태와 바깥 서비스를 가져오지 않는다.
- **층 방향**(ADR 0014): `app` → `features` → `entities` → `store` → `platform` → `shared`·`i18n`. 아래 층은 위 층을, 기능은 다른 기능을 가져오지 않는다(ESLint가 막는다. 테스트·스토리는 뺀다). 한 기능만 쓰는 코드는 그 기능에 두고, 두 번째 기능이 필요해질 때 앱의 말을 알면 `entities`, 모르면 `shared`로 옮긴다. 도메인 규칙은 `packages/domain`에 둔다.
- 스타일은 CSS Modules와 토큰 CSS 변수(`var(--color-ink)`)만 쓴다. 색·간격 값을 손으로 쓰지 않는다.

## 문제를 볼 때

- 개발 서버의 오류는 Next.js 오류 오버레이와 서버 로그에 나온다. 브라우저 콘솔은 미리보기 도구로 읽는다.
- 화면이 깨지면 `[lang]/error.tsx`가, 레이아웃까지 깨지면 `global-error.tsx`가 보인다. 둘 다 `reportError`를 거친다.
