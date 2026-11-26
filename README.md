# 후미냥이

기분 한 번 누르면 곁의 고양이 후미가 위로 쪽지를 건네는 쉬어 가는 일기(일본 ふみねこ, 영어 Fumineko). 기분 1탭과 한 줄 기록을 하면 후미의 허리가 한 마디씩 자라고, 쉬어 가기·걸음·수면은 허리를 더 키우는 부스터가 된다.

## 저장소

pnpm 워크스페이스 모노레포다. 규칙의 단일 출처는 [`AGENTS.md`](AGENTS.md)다.

| 경로 | 내용 |
| --- | --- |
| `apps/mobile` (예정) | Expo(React Native, TypeScript) 앱 |
| `apps/prototype` | 브라우저 인터랙션 프로토타입 |
| `apps/web` (예정) | 랜딩·약관과 웹 앱(Next.js) |
| `apps/server` (예정) | 백업·친구 기능·결제 검증 API |
| `packages/*` (예정) | 앱들이 함께 쓰는 도메인·계약·문구·토큰·이벤트 ([구성](docs/tech/architecture.md)) |
| `docs/` | 기획·디자인·기술 문서와 ADR ([문서 지도](docs/README.md)) |

## 시작하기

```bash
git config core.hooksPath .githooks
```

커밋 메시지 형식과 규칙 파일 짝(`AGENTS.md`·`CLAUDE.md`)을 검사하는 훅을 켠다. 형식은 `AGENTS.md`의 Git 규칙을 따른다.

## 기술 스택

React Native + Expo (TypeScript), Rive, Reanimated·Skia, SQLite(기기 우선 저장), RevenueCat(BillingService 인터페이스 뒤에 둠), SwiftUI 위젯·Live Activity.
