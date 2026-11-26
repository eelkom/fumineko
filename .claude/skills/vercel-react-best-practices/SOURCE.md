# 출처

- 원본: https://github.com/vercel-labs/agent-skills/tree/dc8367e6f91c022d83361f03c3313fa05e848ee5/skills/react-best-practices (MIT)
- 받은 날: 2026-11-24. 내용을 확인했고 원본 그대로 두었다. 고치지 말고 새 커밋으로 통째로 바꾼다.

## 이 저장소에서 읽는 법

규칙이 이 저장소의 결정과 부딪히면 결정이 이긴다(ADR 0004·0006).

- `client-swr-dedup`: 서버 캐시 라이브러리는 쓰지 않는다. 기록은 IndexedDB 저장소와 Zustand 메모리 뷰로 읽는다(ADR 0006).
- `bundle-barrel-imports`: `@fumineko/*` 패키지는 작고 `transpilePackages`로 컴파일되므로 진입점(`index.ts`)으로 가져온다. 큰 외부 라이브러리에만 적용한다.
- `server-*`, `async-api-routes`: 웹 앱은 클라이언트 화면과 브라우저 저장이라 서버 액션·API 라우트가 생길 때만 본다.
