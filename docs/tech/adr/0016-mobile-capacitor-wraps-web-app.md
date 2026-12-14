# 0016. 모바일 앱은 웹 앱 화면을 Capacitor로 감싸 만들고, 네이티브가 꼭 필요한 부분만 Swift·Kotlin으로 쓴다

- 상태: "첫 출시의 네이티브 기능" 중 인앱 결제는 Superseded by [ADR 0018](0018-first-ios-release-free.md) (2026-12-06)였고, ADR 0018은 [ADR 0019](0019-ios-release-with-dangol.md) (2026-12-13)가 대체해 인앱 결제가 첫 출시에 다시 들어간다. 인앱 결제를 RevenueCat SDK로 한다는 부분은 [ADR 0020](0020-dangol-billing-self-managed.md)이 StoreKit 2 직접 관리로 대체한다(Superseded in part by ADR 0020). 나머지는 Accepted (2026-12-01)
- 관련: [ADR 0002](0002-mobile-expo-react-native.md)(이 결정이 대체), [ADR 0006](0006-web-app-state-and-parity.md)("웹과 앱을 같게 하는 기준" 절을 이 결정이 대체), [ADR 0004](0004-web-app-nextjs-first.md), [ADR 0012](0012-app-login-google-apple.md), [ADR 0014](0014-web-app-layers.md), `docs/tech/architecture.md`

## 맥락

- **웹 앱이 먼저 완성되었다.** `apps/web`의 `/app`은 오늘, 돌아보기, 후미 탭을 모두 갖춘 클라이언트 화면이고, 기록은 브라우저 IndexedDB에 레코드 단위로 둔다(ADR 0006). 서버가 그려야 하는 것은 언어 리디렉트와 공개 페이지뿐이다. 후미 그림과 움직임도 웹 SVG로 이미 있다.
- **지금 결정대로면 화면이 두 벌이 된다.** ADR 0002는 모바일을 Expo(React Native)로, ADR 0006은 웹과 앱의 화면 코드를 공유하지 않기로 정했다. 그러면 앱 출시 때 모든 화면을 React Native로 다시 만들고, 이후 기능 하나마다 웹과 앱에 두 번 만들고 두 번 시험해야 한다. 혼자 개발하는 데서 이 비용이 가장 크고, 출시가 늦어질수록 웹에서 모은 사용자를 앱으로 이어 갈 시점도 늦어진다.
- **React Native로는 웹과 앱이 하나가 되지 않는다.** React Native가 합쳐 주는 것은 iOS와 Android다. 웹까지 한 벌로 가려면 웹 기술로 앱을 감싸거나, 웹을 react-native-web으로 다시 만들어야 한다. 후자는 이미 만든 Next.js 웹 앱을 버리는 일이다(ADR 0003·0004에서 이 길을 이미 버렸다).
- **네이티브가 필요한 범위가 줄었다.** 걸음·수면 부스터(FR-BOOST)와 가드(FR-GUARD, Family Controls)는 폐기되었다. ADR 0002가 Expo를 고른 근거 중 플랫폼 API에 묶인 기능이 빠졌다. 남은 네이티브 기능은 홈 화면 위젯(FR-WIDGET), 네이티브 로그인, 인앱 결제, 알림, iOS 하단 탭 바다. 위젯은 어떤 프레임워크를 골라도 SwiftUI·Kotlin으로 따로 쓴다.
- **시장 동향(2026-12 조사).** 새로 만드는 앱은 Flutter와 React Native(Expo가 사실상 기본)가 양강이다. 이미 웹 제품이 있는 팀이 스토어 앱을 낼 때는 Capacitor로 감싸는 방식이 주류다. 국내 대형 앱(당근, 토스)도 화면 상당수를 WebView로 그리고 네이티브 껍데기를 직접 만든다. 공통된 이유는 이미 있는 웹 코드를 다시 짜지 않고, 웹처럼 빠르게 화면을 바꾸려는 것이다. 다만 그 회사들은 껍데기와 브리지를 만들 네이티브 팀이 따로 있다.
- **인앱 결제는 프레임워크와 무관하다.** 스토어는 앱을 무엇으로 만들었는지가 아니라 무엇을 어떻게 파는지 본다. Pro 구독은 디지털 상품이라 앱 안에서는 StoreKit·Play Billing으로 판다(App Store 심사 지침 3.1.1). RevenueCat은 Capacitor SDK와 웹 결제(Web Billing)를 함께 제공해, 웹과 앱에서 산 Pro를 한 계정의 권한으로 묶을 수 있다.
- **WebView로 감싼 앱의 위험.** 웹사이트를 감싸기만 한 앱은 App Store 심사 지침 4.2(최소 기능)로 거절된다. Google은 WebView 안의 OAuth 로그인을 막는다. 원격 주소를 띄우는 앱은 네트워크가 없으면 열리지 않는다.

## 고려한 선택지

1. **Expo 그대로(ADR 0002)**: 화면이 진짜 네이티브 뷰이고 EAS로 빌드·제출·OTA가 편하다. 화면 코드가 웹과 두 벌이 되어 위 비용을 그대로 진다.
2. **Expo + DOM 컴포넌트(`'use dom'`)**: Expo 껍데기 안에 웹 React 컴포넌트를 넣는다. 탭 바와 네이티브 기능은 Expo로 쓰고 화면은 웹을 재사용한다. 컴포넌트마다 따로 된 WebView와 JS 문맥이라 상태를 props로만 주고받고, 웹 앱의 저장소·스토어 구조(IndexedDB + Zustand)를 그대로 옮기기 어렵다. 결국 화면 경계마다 연결 코드가 생긴다.
3. **Expo + react-native-web으로 웹까지 한 벌**: 한 벌이 되지만 이미 만든 Next.js 웹 앱을 React Native로 다시 짜야 한다. 공개 페이지는 Next.js로 따로 남는다.
4. **네이티브 껍데기를 직접 만들고 WebView로 원격 주소를 띄움**: 웹 배포가 곧 앱 배포라 가장 빠르고 종속성이 없다. iOS(Swift)와 Android(Kotlin) 껍데기, JS와 네이티브 사이 브리지, 결제·로그인·알림 연결을 플랫폼마다 직접 만들고 유지해야 한다. 원격 주소라 오프라인에서 열리지 않고 4.2 위험이 가장 크다.
5. **Capacitor로 웹 앱 빌드를 앱 안에 묶음**: 화면 한 벌로 웹, iOS, Android를 낸다. 껍데기, 브리지, 결제·알림·로그인 플러그인이 이미 있고, 없는 것만 Swift·Kotlin 플러그인으로 쓴다. 웹 빌드가 앱 안에 있어 오프라인에서도 열린다. Capacitor는 얇은 MIT 라이브러리라, 나중에 껍데기를 바꿔도 웹 코드는 그대로 남는다. 화면이 WebView라 네이티브 뷰보다 움직임과 OS 신기능(리퀴드 글래스) 표현에 한계가 있다.

## 결정

선택지 5. `apps/mobile`은 `apps/web` 앱 화면을 앱 안에 묶은 Capacitor 껍데기다.

- **화면**: 웹 앱 화면이 곧 앱 화면이다. `apps/web`은 앱용 정적 빌드(웹 앱 화면과 약관, 언어 리디렉트 없이 기기 언어로 시작)를 따로 내고, `apps/mobile`은 그 빌드 결과물을 `webDir`로 받는다. 빌드 결과물을 받는 것은 import가 아니므로 "앱끼리 가져오지 않는다" 규칙은 그대로다.
- **원격 주소를 띄우지 않는다.** 웹 빌드는 앱 안에 묶는다. 오프라인에서도 기록이 열리고 4.2 위험이 줄어든다.
- **웹과 앱이 갈리는 곳**: 앱에서만 다른 동작(네이티브 로그인, 인앱 결제, 알림, 위젯 갱신, 탭 바 연결)은 `apps/web/src/platform/` 안에서만 고른다. Capacitor 플러그인 import도 `platform` 안에서만 한다. 화면과 기능 코드는 플랫폼을 묻지 않는다.
- **결제**: `BillingService`(isPro·purchase·restore) 구현은 `apps/web/src/platform/billing/`에 두고 결제 SDK는 그 밖에서 import하지 않는다. 앱 빌드는 RevenueCat Capacitor SDK로 인앱 결제를, 웹은 웹 결제를 쓴다. 앱 빌드에는 웹 결제 화면과 가격을 보이지 않는다.
- **로그인**: 앱은 네이티브 Google·Apple 로그인으로 받은 ID 토큰을 Supabase에 넘긴다(ADR 0012의 수단 그대로). WebView 안 OAuth는 쓰지 않는다.
- **네이티브 코드**: Capacitor 관례대로 `apps/mobile/ios`·`apps/mobile/android` 네이티브 프로젝트를 커밋한다. 위젯은 iOS SwiftUI(WidgetKit), Android Kotlin(Glance)으로 쓰고, 상수·문구는 지금처럼 생성 파일로 받는다. 이 저장소가 직접 쓰는 플러그인(iOS 탭 바, 위젯 데이터 넘기기)은 `apps/mobile/plugins/<기능>/{ios,android}`에 두고, 웹 쪽은 `registerPlugin`으로 이름만 불러 `apps/mobile`을 import하지 않는다.
- **첫 출시의 네이티브 기능**: 네이티브 로그인, 인앱 결제, 알림, iOS 하단 탭 바, iOS 위젯을 넣는다. 웹사이트를 감싸기만 한 앱으로 보이지 않게 하는 최소선이다.
- **업데이트**: 첫 출시는 앱에 묶은 웹 빌드를 스토어 업데이트로 낸다. 라이브 업데이트(웹 빌드만 내려받아 바꾸기)는 출시 뒤 고칠 일이 잦아지면 들이고, 같은 네이티브 빌드에만 내보낸다(NFR-REL-02).

## 결과

- 좋음: 기능을 한 번 만들면 웹, iOS, Android에 함께 나간다. 이미 만든 웹 앱, 테스트(Vitest, Playwright), 저장소 구조를 그대로 쓴다. 앱 출시까지 남은 일이 화면 재작성이 아니라 껍데기와 네이티브 기능으로 줄어든다. 공용 패키지(`domain`, `i18n`, `tokens`, `legal`, `pet-geometry`)는 지금처럼 쓴다.
- 나쁨: 화면이 WebView라 네이티브 뷰보다 움직임과 OS 신기능 표현에 한계가 있고, iOS(WKWebView)와 Android(시스템 WebView)의 렌더 차이를 두 기기에서 확인해야 한다. 위젯, 탭 바, 자체 플러그인은 Swift·Kotlin으로 따로 쓰고 따로 시험한다. EAS 같은 통합 빌드·제출 서비스가 없어 빌드와 제출을 Xcode·Gradle과 CI로 직접 꾸린다. 웹 코드에 앱 빌드용 분기(앱용 정적 빌드, `platform`의 플랫폼 선택)가 생긴다.
- 재검토 시점: 중급 Android 기기에서 후미 움직임이나 화면 전환이 60fps를 지키지 못할 때, 자체 플러그인의 네이티브 코드가 웹 화면 코드보다 많아질 때, 리텐션 지표에서 앱 같지 않다는 이유의 이탈이 보일 때. 그때는 Expo로 옮기되 처음에는 DOM 컴포넌트로 웹 화면을 감싸 두고 화면을 하나씩 React Native로 바꾼다. 공용 패키지와 스토어 구조는 그대로 가져간다.

## 참고

- [React Native vs Expo vs Capacitor 2026 (PkgPulse)](https://www.pkgpulse.com/guides/react-native-vs-expo-vs-capacitor-cross-platform-mobile-2026)
- [11 steps to get your web app on the App Store (Capawesome)](https://capawesome.io/blog/11-steps-to-get-your-web-app-on-the-app-store/)
- [Pragmatic Engineer: cross platform mobile development](https://newsletter.pragmaticengineer.com/p/cross-platform-mobile-development)
- [App2web: external purchases on iOS and Android (RevenueCat)](https://www.revenuecat.com/blog/engineering/app-to-web-purchase-guidelines)
- [App Store Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
