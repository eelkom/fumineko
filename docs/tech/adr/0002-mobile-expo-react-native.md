# 0002. 모바일은 Expo(React Native) 앱 하나로 만들고, 네이티브가 꼭 필요한 부분만 따로 쓴다

- 상태: Superseded by [ADR 0016](0016-mobile-capacitor-wraps-web-app.md) (2026-12-01)
- 관련: [ADR 0001](0001-monorepo-and-ssot.md), `docs/tech/architecture.md`, `docs/product/strategy.md`

## 맥락

- 혼자 AI 도구로 만든다. 한국은 iOS·Android를 함께, 북미·일본은 iOS로 먼저 내고 6개월 안에 Android를 더한다.
- 본체는 하루 1~2분 쓰는 기록 화면과 닥스 애니메이션이다. 화면 수가 적고, 성장 규칙·문구·디자인 토큰은 웹·서버와 같은 값을 써야 한다(ADR 0001).
- 홈 화면 위젯 3개가 첫 출시 범위다. iOS 위젯과 Live Activity는 어떤 프레임워크를 골라도 SwiftUI로 따로 만들어야 한다.
- Pro 옵션인 닥스 가드는 iOS Family Controls·Android 사용량 접근처럼 플랫폼 API에 묶인다.
- 기록은 기기 우선(SQLite)이고, 결제는 RevenueCat으로 시작한다. 출시 뒤 문구·규칙 수정은 스토어 심사 없이 내보내고 싶다.

## 고려한 선택지

1. **Swift·Kotlin 네이티브 앱 둘**: 플랫폼 기능과 성능이 가장 좋다. 같은 화면과 규칙을 두 번 만들고 두 번 고쳐야 해서 혼자서는 출시 속도와 일관성이 무너진다. TypeScript 패키지를 공유할 수 없다.
2. **Flutter**: 한 코드로 두 플랫폼을 그리고 애니메이션 성능이 좋다. Dart라 웹·서버와 도메인 규칙을 import로 공유하지 못하고 생성이나 복사가 필요하다. 위젯·닥스 가드는 여전히 네이티브로 쓴다.
3. **Kotlin·Compose Multiplatform**: 규칙을 Kotlin으로 공유한다. iOS 화면 쪽 성숙도와 자료가 아직 적고, 웹·서버 TypeScript와는 역시 공유하지 못한다.
4. **React Native(bare)**: TypeScript를 공유한다. `ios/`·`android/` 폴더를 직접 관리해야 하고 SDK 올리기가 무겁다.
5. **Expo(React Native, CNG와 config plugin)**: TypeScript를 공유하고, 네이티브 폴더를 커밋하지 않고 설정에서 생성한다. 네이티브 기능은 Expo Modules(Swift·Kotlin)와 위젯 타깃으로 붙인다. EAS로 빌드·제출·OTA를 한다.

## 결정

선택지 5. `apps/mobile` 하나에 iOS·Android를 함께 둔다.

- 화면·상태·저장은 TypeScript. 도메인 규칙은 `packages/domain`을 import한다.
- 애니메이션은 Rive, 화면 전환·제스처는 Reanimated, 직접 그리는 그래픽은 Skia.
- iOS 위젯·Live Activity는 `apps/mobile/targets/`에 SwiftUI로 쓰고, 상수·문구는 생성 파일로 받는다.
- 플랫폼마다 갈리는 기능(닥스 가드)은 `apps/mobile/modules/<기능>/{ios,android}`의 Expo 모듈로 쓴다.
- JS만 바뀐 수정은 EAS Update로 내보낸다.

## 결과

- 좋음: 모바일·웹·서버가 규칙·문구·토큰을 import 하나로 공유한다. 두 플랫폼을 한 번에 고친다. 문구·규칙 수정을 심사 없이 낸다. AI 도구가 가장 많이 다뤄 본 조합이라 작업 품질이 안정적이다.
- 나쁨: 위젯·닥스 가드는 Swift·Kotlin을 따로 쓰고 테스트도 따로 한다(XCTest, JUnit). Expo SDK를 1년에 몇 번 직접 올려야 한다. 닥스 애니메이션이 JS 스레드에 묶이지 않게 Rive·Reanimated·Skia 쪽에서 돌려야 한다.
- 재검토 시점: 네이티브 모듈 코드가 TypeScript 화면 코드보다 많아질 때, Expo가 꼭 필요한 플랫폼 기능을 막을 때, 또는 닥스 애니메이션이 중급 Android 기기에서 60fps를 지키지 못할 때.
