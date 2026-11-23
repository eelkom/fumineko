# apps/web

루트 `AGENTS.md`에 더하는 웹 전용 규칙이다. 상태 배치와 코드 나누는 원칙은 ADR 0006, 문구는 ADR 0007.

## 명령

```bash
pnpm --filter @nobinobi/web dev     # http://localhost:3000 → /ko
pnpm --filter @nobinobi/web lint
pnpm typecheck && pnpm test         # 루트에서 영향받는 패키지까지
```

토큰을 고치면 `pnpm gen`을 돌려 `packages/tokens/generated`를 다시 만든다.

## 구조

- `src/app/[lang]/`: 언어별 경로. 공개 페이지는 정적 생성, `app/` 아래는 웹 앱(응답 헤더로 noindex).
- `src/i18n/`: 언어 라우팅. 링크와 이동은 `@/i18n/navigation`의 `Link`·`useRouter`를 쓴다(언어 경로가 붙는다).
- `src/platform/`: 바깥 서비스의 입구(오류 보고, 저장소, Supabase). 화면은 이 입구만 부른다.
- 스타일은 CSS Modules와 토큰 CSS 변수(`var(--color-ink)`)만 쓴다. 색·간격 값을 손으로 쓰지 않는다.

## 문제를 볼 때

- 개발 서버의 오류는 Next.js 오류 오버레이와 서버 로그에 나온다. 브라우저 콘솔은 미리보기 도구로 읽는다.
- 화면이 깨지면 `[lang]/error.tsx`가, 레이아웃까지 깨지면 `global-error.tsx`가 보인다. 둘 다 `reportError`를 거친다.
