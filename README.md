# 후미냥

기분 한 번 누르면 곁의 고양이 후미가 위로 쪽지를 건네는 쉬어 가는 일기(일본 ふみねこ, 영어 Fumineko). 기분 1탭과 한 줄 기록을 하면 후미의 허리가 한 마디씩 자라고, 쉬어 가기·걸음·수면은 허리를 더 키우는 부스터가 된다.

## 저장소

pnpm 워크스페이스 모노레포다. 규칙의 단일 출처는 [`AGENTS.md`](AGENTS.md)다.

| 경로 | 내용 |
| --- | --- |
| `apps/mobile` (예정) | 웹 앱 화면을 감싼 Capacitor 앱(iOS·Android) |
| `apps/prototype` | 브라우저 인터랙션 프로토타입 |
| `apps/web` | 웹 앱과 약관·공유 링크(Next.js). 모바일 앱 화면도 여기서 나온다 |
| `apps/server` (예정) | 백업·친구 기능·결제 검증 API |
| `packages/*` | 앱들이 함께 쓰는 도메인·계약·문구·토큰·이벤트 ([구성](docs/tech/architecture.md)) |
| `docs/` | 기획·디자인·기술 문서와 ADR ([문서 지도](docs/README.md)) |

## 시작하기

```bash
git config core.hooksPath .githooks
```

커밋 메시지 형식과 규칙 파일 짝(`AGENTS.md`·`CLAUDE.md`)을 검사하는 훅을 켠다. 형식은 `docs/tech/git-workflow.md`를 따른다.

## 기술 스택

Next.js(TypeScript), Zustand, IndexedDB(기기 우선 저장), Supabase(로그인·동기화). 모바일은 Capacitor로 같은 웹 앱 화면을 감싸고, 위젯·탭 바는 SwiftUI·Kotlin, 결제는 StoreKit 2와 Supabase로 직접 관리(BillingService 인터페이스 뒤에 둠, ADR 0020).
