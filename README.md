# 노비노비 (가칭)

매일 한 번 들러 닥스훈트의 허리를 키우는 앱. 기분 1탭과 한 줄 기록을 하면 허리가 한 마디씩 자라고, 집중 타이머·걸음·수면은 허리를 더 키우는 부스터가 된다.

## 저장소

pnpm 워크스페이스 모노레포다. 규칙의 단일 출처는 [`AGENTS.md`](AGENTS.md)다.

| 경로 | 내용 |
| --- | --- |
| `apps/mobile` (예정) | Expo(React Native, TypeScript) 앱 |
| `apps/prototype` | 브라우저 인터랙션 프로토타입 |
| `apps/web` (예정) | 랜딩·약관 페이지 |
| `packages/domain` (예정) | 공용 도메인 스키마와 규칙 |
| `docs/` | 기획·디자인·기술 문서와 ADR ([문서 지도](docs/README.md)) |

## 시작하기

```bash
git config core.hooksPath .githooks
```

커밋 메시지 형식 검사 훅을 켠다. 형식은 `AGENTS.md`의 Git 규칙을 따른다.

## 기술 스택

React Native + Expo (TypeScript), Rive, Reanimated·Skia, SQLite(기기 우선 저장), RevenueCat(BillingService 인터페이스 뒤에 둠), SwiftUI 위젯·Live Activity.
