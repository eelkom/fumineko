# apps/mobile

루트 `AGENTS.md`에 더하는 모바일 앱 껍데기 전용 규칙이다. 웹 앱 화면을 Capacitor로 감싸 앱 안에 묶는 구성은 ADR 0016, 첫 버전에 단골 결제를 넣어 내는 것은 ADR 0019(ADR 0018을 대체), 결제를 StoreKit 2와 Supabase로 직접 관리하는 것은 ADR 0020.

## 명령

```bash
pnpm --filter @fumineko/mobile build:web   # apps/web의 앱용 정적 빌드(build:app)를 apps/web/out에 낸다
pnpm --filter @fumineko/mobile sync        # 그 빌드와 설정을 ios/와 android/로 옮긴다(cap sync)
pnpm --filter @fumineko/mobile open:ios    # Xcode로 연다
pnpm --filter @fumineko/mobile open:android # Android Studio로 연다
```

`ios/App/App.xcodeproj`는 `ios/App/project.yml`에서 xcodegen이 만드는 생성물이다. 타깃, 파일, 빌드 설정을 바꿀 때는 `project.yml`을 고치고 `ios/App`에서 `xcodegen generate`를 돌려 둘을 함께 커밋한다(Xcode 화면에서 바꾼 설정은 다음 생성에서 사라진다).

Xcode 없이 시뮬레이터용으로 빌드할 때는 `ios/App`에서 `xcodebuild -project App.xcodeproj -scheme App -configuration Debug -destination 'platform=iOS Simulator,name=<기기>' -derivedDataPath <임시 폴더> CODE_SIGNING_ALLOWED=NO build`를 돌린다. 위젯 타임라인 XCTest는 같은 명령의 `build` 자리에 `test -only-testing:WidgetTests`를, 단골 결제의 StoreKit 시험(`BillingTests`, `packages/contracts/generated/Dangol.storekit`으로 결제 창 없이 산다)은 `test -only-testing:BillingTests -parallel-testing-enabled NO`를 둔다. 시뮬레이터에서 앱으로 직접 결제해 보면 Apple 계정 로그인 창이 뜨는데, 로그인하지 않고 닫는다(로컬 결제 시험은 Xcode의 실행이나 `BillingTests`로 한다). 묶을 웹 빌드가 없으면 `App/public`, `App/capacitor.config.json`, `App/config.xml`이 없어 빌드가 멈추니 `sync`를 먼저 돌린다. `-derivedDataPath`는 저장소 밖 임시 폴더로 두고 다 쓰면 지운다.

## 구조

- 화면은 이 폴더에 없다. 앱 화면을 고칠 때는 `apps/web`을 고치고 `build:web`, `sync`를 다시 돌린다. 앱 빌드에서만 달라지는 동작은 `apps/web/src/platform/buildTarget.ts`의 `isAppBuild`로 가른다.
- `capacitor.config.ts`: 번들 ID, 묶을 웹 빌드 위치, 웹뷰 바탕색(`@fumineko/tokens`). 설정은 여기서 바꾸고 `sync`를 돌린다.
- `ios/App/App/CapacitorView.swift`: 정적 내보내기 주소(`/ko/app/me/`)를 그 폴더의 `index.html`로 잇는 라우터. 묶음에 없는 주소는 첫 파일 `index.html`로 간다.
- 안전 영역: 실제 기기의 첫 실행에서 웹뷰의 `env(safe-area-inset-*)`이 0으로 들어오는 때가 있어, `CapacitorView.swift`의 화면 컨트롤러가 창의 안전 영역을 CSS 변수 `--native-safe-area-top`·`--native-safe-area-bottom`으로 넣는다. 웹 화면은 env()를 바로 쓰지 않고 `apps/web/src/app/globals.css`의 `--safe-area-top`·`--safe-area-bottom`(둘 중 큰 값)을 쓴다. 시뮬레이터에서는 재현되지 않으니 안전 영역을 건드린 변경은 실제 기기로 확인한다.
- 앱 버전은 `project.yml`의 `MARKETING_VERSION` 하나다(앱과 위젯이 함께 쓴다). 웹 화면은 실행 중 `@capacitor/app`으로 이 값을 읽어 최소 지원 버전(Supabase `app_version_policy`)과 비교하므로 웹 빌드에 버전을 따로 적지 않는다. 버전을 올린 빌드가 스토어에 공개된 뒤에만 최소 지원 버전을 올린다.
- 앱 이름은 언어마다 `ios/App/App/{ko,en,ja}.lproj/InfoPlist.strings`의 `CFBundleDisplayName`이다. 아이콘과 시작 화면 그림은 `ios/App/App/Assets.xcassets`에 있다. 시작 화면은 `{Base,ko,ja}.lproj/LaunchScreen.storyboard` 셋이고 그림 이름만 다르다(그림 하나를 에셋 카탈로그에서 언어별로 나누면 iOS가 그리는 시작 화면은 늘 영어 그림을 쓴다). 바탕 `LaunchBackground`는 토큰 `color.mood.4`를 옮겨 적은 값이고(웹 `test/native-shell.test.ts`가 대조한다), 그림 `LaunchLogo-{ko,ja,en}`은 Figma "1. 브랜드"의 켜는 화면 세 장(`304:2348` 한국어, `304:2355` 일본어, `304:2362` 그 밖)에서 바탕을 빼고 3배로 내보내 (82, 320)부터 211×192만 자른 PNG다. 세 장을 같은 자리로 잘라야 언어가 달라도 후미가 움직이지 않는다.
- `ios/App/App/LaunchCover.swift`: iOS는 웹 화면이 그려지기 전에 시작 화면을 걷는다. 그 사이 빈 화면과 로딩 뼈대가 보이지 않게 같은 스토리보드를 웹뷰 위에 덮고, 웹의 준비 신호(`apps/web/src/platform/launchCover/LaunchReady.tsx`)가 오거나 5초가 지나면 걷는다. iOS가 시작 화면을 기기에 저장해 두므로, 그림을 바꾼 뒤에는 앱을 지우고 다시 깔아 확인한다. 서명하지 않은 시뮬레이터 빌드(`CODE_SIGNING_ALLOWED=NO`)에서는 시작 화면이 검게 나오니, 깔기 전에 `codesign -f -s - <App.app>`으로 로컬 서명한다(위젯 같은 안쪽 묶음부터).
- `ios/App/App/Info.plist`의 URL 스킴은 둘이다. `$(GOOGLE_REVERSED_CLIENT_ID)`는 Google 로그인 복귀, `fumineko`는 홈 화면 위젯이 누를 때 여는 주소(`fumineko://today`, `fumineko://report`, 후미 탭 `fumineko://yard`)다. 주소는 `App.swift`의 `onOpenURL`을 거쳐 Capacitor `appUrlOpen`으로 웹 화면에 가고, 화면을 고르는 곳은 `apps/web/src/platform/widgetLink/`다.
- `ios/App/App/Info.plist`의 `ITSAppUsesNonExemptEncryption = false`는 App Store Connect 수출 규정 질문의 답이다. 앱은 통신에 운영체제가 주는 HTTPS(TLS)만 쓰고, 그 밖에는 인증용 해시(로그인 nonce, PKCE, 분석 가명 ID의 SHA-256)뿐이라 면제 대상이며, 이 값이 있으면 새 빌드가 질문 없이 테스터에게 열린다. 자체 암호화(직접 넣은 암호 라이브러리, 종단 간 암호화 등)를 더하면 다시 판단한다.
- 자체 플러그인은 `plugins/<기능>/ios`에 두고 `project.yml`의 App 타깃 `sources`에 더한 뒤 `CapacitorView.swift`의 `capacitorDidLoad`에서 등록한다(npm 패키지가 아니라 `cap sync`가 찾지 못한다). JS 쪽 입구는 `apps/web/src/platform/<기능>/`이다. `plugins/billing`은 단골 결제(StoreKit 2)다. StoreKit 부분은 Capacitor 없이 `DangolStore.swift`에 두어 `BillingTests`가 시험하고, 플러그인은 그것을 웹에 잇기만 한다(ADR 0020). `plugins/appIcon`은 홈 화면 앱 아이콘을 바꾼다(`setAlternateIconName`). 단골 아이콘은 `ios/App/App/Assets.xcassets`의 앱 아이콘 세트이고 이름은 `packages/contracts`의 `APP_ICONS`와 `project.yml`의 `ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES`가 같아야 한다(웹 `test/native-shell.test.ts`가 대조한다). 아이콘 그림은 Figma 앱 아이콘 첫 출시 5종(`252:11144`)을 모서리 없이 1024 정사각으로 내보내 알파를 뺀 PNG다. `plugins/widget`은 홈 화면 위젯 자료(`packages/contracts`의 `widget`)를 App Group 폴더에 쓴다. App Group ID와 팀 ID는 저장소에 쓰지 않고 커밋하지 않는 `ios/App/Config/Local.xcconfig`에 둔다(`docs/ops/accounts-and-secrets.md` "iOS 위젯"). 빌드 설정 `FUMINEKO_APP_GROUP`이 앱과 위젯의 Info.plist `FuminekoAppGroup`과 entitlements로 넘어가며, 비어 있으면 플러그인은 아무것도 쓰지 않고 위젯은 빈 상태다. 비어 있으면 entitlements의 그룹도 빈 값이라 기기용 서명이 막힐 수 있으니, 기기 빌드와 아카이브에는 `Local.xcconfig`가 꼭 있어야 한다.
- 홈 화면 위젯 확장은 `ios/App/Widget`(SwiftUI, WidgetKit)이다. 앱이 쓴 JSON을 읽어 기기 로컬 날짜로 그날 자료를 고르고 자정마다 바뀐다. 마당 위젯은 한 시간마다 그 시의 무대 칸을 고른다. 마당, 감정 달력, 편지 위젯은 단골 위젯이라 JSON의 단골 여부와 끝나는 시각(`dangol`)으로 잠그고, 끝나는 시각에도 타임라인 항목을 두어 앱을 열지 않아도 잠긴다. 잠긴 위젯과 단골이 아닌 사람의 위젯 추가 화면은 자기 자료 대신 언어별 예시(`packages/contracts/samples`)를 그린다. 문구는 앱이 풀어 넘긴 글을 쓰고, 위젯이 직접 가진 문구(빈 상태, 위젯 고르기 화면)는 `packages/i18n`이 만드는 `generated/widget/*.lproj`다. JSON 파일 이름, 버전, 우표 종류는 `packages/contracts`의 `generated/WidgetContract.swift`(앱 플러그인도 함께 쓴다), 색은 `packages/tokens`의 `generated/FuminekoColor.swift`, 그림(후미, 우표, 빼꼼, 마당 무대의 `yard-*`)은 `Widget/Assets.xcassets`의 PNG(3배)다. 마당 무대 그림은 같은 시안의 하늘, 얼굴, 친구, 옷, 테마 레이어를 따로 내보낸 것이고 위젯이 무대 좌표로 겹친다. 후미 그림은 Figma 후미냥 최종 정리 5번(위젯) 시안과 같은 새 후미를 손 선으로 그려 내보낸 것이고, 중간 후미 몸은 우표 칸을 비워 위젯이 마디 무늬를 얹는다. 타임라인 로직 테스트는 `ios/App/WidgetTests`이고 예시 자료는 `packages/contracts/test/fixtures/widget-snapshot.json`이다.
- 위젯에서 후미가 하는 말은 `Widget/HandFont.swift`의 손글씨로 쓴다. `Widget/Fonts/`의 두 글꼴은 앱이 쓰는 Google Fonts의 Gaegu Bold와 Hachi Maru Pop 조각(글자 범위별 woff2)을 글자를 빼지 않고 한 파일로 합친 것이다. 저작권 표기는 앱의 글꼴 고지(`fontNotices.ts`)가 함께 담는다.
- Capacitor CLI가 쓰는 파일은 손으로 고치지 않는다: `ios/App/CapApp-SPM/Package.swift`, `ios/App/App/capacitor.config.json`, `ios/App/App/public/`(커밋하지 않는다). 다음 `sync`에서 덮인다.

## Android

`android/`에서 JDK 21과 Android SDK(`JAVA_HOME`, `ANDROID_HOME`)를 잡고 Gradle을 돌린다. `sync`를 먼저 돌려야 묶을 화면이 있다.

```bash
./gradlew testDebugUnitTest assembleDebug   # Kotlin 테스트와 폰에 깔 debug APK
./gradlew bundleRelease                     # 스토어용 AAB. 서명 값이 없으면 서명 없이 나온다
./gradlew --stop                            # 다 쓰면 데몬을 내린다
```

- 코드는 Kotlin이고 `app/src/main/java/com/fumineko/app`에 있다. 화면은 iOS와 같은 웹 빌드다.
- `StaticExport.kt`: 정적 내보내기 주소(`/ko/app/me/`)를 그 폴더의 `index.html`로 바꿔 Capacitor에 넘긴다. Capacitor의 `RouteProcessor`는 확장자 없는 주소에 늘 `/index.html`만 넘겨 쓸 수 없다.
- `MainActivity.kt`: 첫 문서 전에 기기 언어 목록(`DeviceLanguages.kt`)과 켜는 화면 덮개를 붙인다. `bridge`는 `load()` 안에서 생기므로 문서 시작 스크립트와 JS 이름은 `super.load()` 앞에서 웹뷰에 직접 넣는다.
- 안전 영역: 웹뷰 140 이상은 웹의 `env(safe-area-inset-*)`이 실제 값이고, 그 아래는 Capacitor `SystemBars`가 창을 안쪽으로 밀고 0을 준다. iOS처럼 값을 따로 넣지 않는다. 막대는 투명하고 글자는 늘 어둡다(`MODE_NIGHT_NO`). 막대 플러그인은 설정이 바뀔 때마다 시스템의 어두운 모드를 보고 글자를 다시 칠하므로 `MainActivity.kt`가 플러그인 설정에 `style: LIGHT`를 넣어 못 박는다. 같은 값을 `capacitor.config.ts`에 적으면 iOS까지 바뀐다.
- 기기 백업: `AndroidManifest.xml`의 `allowBackup`을 끈다. 켜면 로그인하지 않은 사람의 기록도 휴대폰의 자동 백업으로 Google 계정에 올라가 처리방침과 어긋난다. 기기를 바꿀 때 기록은 로그인과 동기화로 옮긴다.
- 켜는 화면: 시스템 시작 화면(`AppTheme.Launch`)은 그림 하나만 되고 지름 192dp 원 밖을 자르므로 후미만 둔다(`launch_fumi`). 이어서 `LaunchCover.kt`가 같은 자리의 후미와 언어별 이름(`launch_logo`)을 창 전체에 그리고, 웹의 준비 신호나 5초 뒤 걷는다. `launch_logo`는 iOS `LaunchLogo-{ko,ja,en}`의 3배 그림 그대로이고 `launch_fumi`는 거기서 후미만 잘라 288dp 가운데에 둔 것이다. 그림을 바꾸면 `launch_cover.xml`의 자리도 다시 잰다.
- 아이콘: 적응형 아이콘 108dp의 가운데 72dp에 iOS 아이콘을 그대로 두고, 왼쪽 끝 픽셀을 늘려 몸을 잇는다.
- 단골 앱 아이콘(`plugins/appIcon/android`): Android에는 아이콘을 바꾸는 기능이 없어 매니페스트에 아이콘마다 앱 입구(`activity-alias`)를 두고 하나만 켠다. 그림은 iOS 아이콘(`AppIcon*.appiconset`)으로 기본 아이콘과 같은 방식으로 만든다.
  - **입구 이름을 바꾸거나 지우지 않는다.** 이미 깐 휴대폰에서 켜 둔 입구가 사라지면 홈 화면과 앱 목록에서 앱이 사라진다. `MainActivity`에 LAUNCHER를 다시 넣으면 아이콘이 둘이 된다.
  - 입구를 끄면 시스템이 그 입구로 켠 앱을 닫는다. 그래서 고른 것은 적어 두고 사람이 앱을 나갈 때 바꾸며, 화면이 꺼졌거나 앱이 연 화면이 위에 있거나 쓰던 기록, 열어 둔 창이 있으면 미룬다(`AppIconRules.kt`). 쓰던 것을 화면에만 두는 칸을 새로 만들면 `BUSY_SCRIPT`가 알아보게 한다.
- 앱 이름은 `res/values{,-ko,-ja}/strings.xml`이다. `build.gradle`의 `localeFilters`로 라이브러리의 다른 언어를 뺀다. 빼지 않으면 휴대폰 언어가 프랑스어, 일본어 순일 때 이름만 영어로 나온다.
- 뒤로 가기 규칙은 `apps/web/src/platform/backButton/`에 있다.
- 자체 플러그인은 `plugins/<기능>/android`에 두고 `app/build.gradle`의 `sourceSets`에 더한 뒤 `MainActivity.kt`의 `super.onCreate` 앞에서 `registerPlugin`한다. 이름, 메서드, 이벤트는 iOS 플러그인과 같게 둔다.
- 단골 결제(`plugins/billing/android`, ADR 0024): 판정 규칙은 Android 없이 시험하도록 `DangolRules.kt`에, Play와 말하는 부분은 `PlayStore.kt`에 둔다. Play는 끝나는 시각을 주지 않으니 기기에서 날짜를 셈해 보이지 않는다(길이가 정해진 체험만 셈한다). 실제 상품과 구매는 Play Console에 상품이 있고 그 앱을 트랙에서 받은 기기에서만 나오며, 개발 빌드에서는 결제 화면에 요금제를 불러오지 못했다는 안내가 보인다.
- 홈 화면 위젯(`plugins/widget/android`, Glance): Glance는 겹쳐 놓기와 앱 글꼴을 지원하지 않아 위젯 한 장을 `Canvas`로 그려 그림 하나로 싣는다. 좌표는 iOS 위젯과 같은 시안 좌표이니, 위젯 모양을 바꾸면 `ios/App/Widget`과 함께 고친다. 그림, 손글씨, 예시는 복사하지 않고 `app/build.gradle`이 iOS 위젯 폴더와 `packages/contracts/samples`를 묶는다. 계약 값, 색, 문구는 `packages/*/generated`의 Kotlin과 `packages/i18n/generated/android`다.
  - 규칙(모양 고르기, 잠금, 다음에 그릴 때, 줄바꿈)은 Android 없이 시험하도록 `WidgetRules.kt`와 `WidgetSnapshot.kt`에 둔다. Glance는 그린 뒤 잠깐 같은 화면을 살려 두고 `provideGlance`를 다시 부르지 않으므로, 다시 그릴 때는 `updateAll`만 부르지 말고 `WidgetRefresh.all`을 부른다.
  - 그린 모습은 에뮬레이터를 켜고 `./gradlew assembleDebug assembleDebugAndroidTest`로 만든 두 APK를 깐 뒤 `adb shell am instrument -w com.fumineko.app.test/androidx.test.runner.AndroidJUnitRunner`로 본다. 그림이 기기의 `Android/data/com.fumineko.app/files/widgets`에 남는다. 모양이나 예시가 바뀌면 그중 `preview-<언어>-<위젯>.png`를 `cwebp -lossless -z 9`로 바꿔 `res/drawable-{,ko-,ja-}xhdpi/widget_preview_<위젯>.webp`에 다시 넣는다(Android 14까지의 위젯 고르기 화면이 쓴다).
  - 출시용 빌드는 코드를 줄여(R8) 개발 빌드에서 보이지 않는 결함이 생긴다. 위젯이나 네이티브 의존성을 바꾸면 `assembleRelease` 결과를 개발 키(`apksigner sign --ks ~/.android/debug.keystore`)로 서명해 깔고, 앱이 켜지는지와 위젯 넷이 각자 모습인지 본다. 지켜야 할 클래스는 `app/proguard-rules.pro`에 둔다.
  - 앱을 설정에서 강제 종료하면 시스템이 위젯 누르기와 알람을 끊고 앱을 다시 열 때까지 돌려놓지 않는다. 꺼진 앱을 시험할 때는 `adb shell run-as com.fumineko.app kill -9 <pid>`를 쓴다.
- 소식 알림: 거는 곳은 `apps/web/src/platform/newsAlert/localAlerts.ts`다. 알림을 더 만들면 같은 옵션을 준다. 정확한 알람 허락이 없는데 `isExactNotification`을 켜면 걸 때 "알람 및 리마인더" 설정 화면이 열리고, 채널을 정하지 않으면 플러그인 기본 채널(영어 이름, 알람 음량)로 간다. 작은 아이콘 `ic_stat_fumi`는 Figma 기본 앱 아이콘 `252:11311`에서 바탕을 빼고 후미를 한 색으로 채운 뒤 눈, 입, 수염을 뚫은 것이다(Android는 이 자리에 한 색만 그린다). 걸어 둔 알림이 아이콘을 번호로 기억하므로 `app/stable-ids.txt`의 번호를 바꾸지 않는다.
- 앱 버전은 `app/build.gradle`의 `versionName`이고 iOS와 같게 둔다. `versionCode`는 iOS 빌드 번호처럼 main 병합 수를 `-PversionCode=`로 넘긴다.
- 업로드 키는 저장소에 없다. 이 기기의 `android/local.properties`(커밋하지 않는다)나 환경 변수의 `FUMINEKO_UPLOAD_STORE_FILE`, `FUMINEKO_UPLOAD_STORE_PASSWORD`, `FUMINEKO_UPLOAD_KEY_ALIAS`, `FUMINEKO_UPLOAD_KEY_PASSWORD`에서 읽는다. 값을 출력하지 않는다.
- `cap sync`가 쓰는 `capacitor.settings.gradle`과 `app/capacitor.build.gradle`은 커밋하되 손으로 고치지 않는다.

## TestFlight 업로드

업로드 빌드 번호(`CURRENT_PROJECT_VERSION`)는 main 병합 수 `git rev-list --count --first-parent origin/main`이다. 손으로 고르지 않아도 늘 커지고, 번호로 어느 main 커밋을 올렸는지 알 수 있다. 같은 main 커밋은 두 번 올릴 수 없으니 다시 올려야 하면 고칠 것을 병합한 뒤 올린다. `project.yml`의 값 1은 로컬 빌드용이고 업로드 때 명령으로 덮는다. 업로드는 main 커밋에서만 한다(브랜치의 병합 수는 나중 main과 겹친다).

1. 업로드할 main 커밋을 받고 "검증 범위" 표의 앱 출시 전 검사를 돌린다(`docs/tech/git-workflow.md`).
2. `ios/App/Config/Local.xcconfig`에 `DEVELOPMENT_TEAM`과 `FUMINEKO_APP_GROUP`이 있는지 본다(`docs/ops/accounts-and-secrets.md` "iOS 위젯").
3. `build:web`, `sync` 뒤 `ios/App`에서 아카이브하고 내보낸다. 내보내기 설정은 `ios/App/ExportOptions.plist`다.
   ```bash
   N=$(git rev-list --count --first-parent HEAD)
   xcodebuild -project App.xcodeproj -scheme App -configuration Release -destination 'generic/platform=iOS' \
     -archivePath <임시 폴더>/Fumineko.xcarchive -derivedDataPath <임시 폴더>/dd -allowProvisioningUpdates \
     CURRENT_PROJECT_VERSION=$N archive
   xcodebuild -exportArchive -archivePath <임시 폴더>/Fumineko.xcarchive -exportOptionsPlist ExportOptions.plist \
     -exportPath <임시 폴더>/export -allowProvisioningUpdates
   ```
   둘째 명령이 App Store Connect로 올린다. 에이전트는 첫째 명령까지 하고, 둘째는 사용자에게 빌드 번호와 main 커밋을 알리고 확인을 받은 뒤 돌린다.
4. 처리가 끝나면 "출시 전 실제 기기"를 본다. 임시 폴더(아카이브, DerivedData)는 지운다(디스크가 빠듯하다).

## 출시 전 실제 기기

시뮬레이터와 테스트로는 드러나지 않는 것을 TestFlight 빌드로 실제 iPhone에서 본다. 업로드할 때마다 사용자가 확인하고 결과를 그 빌드의 이슈나 PR에 적는다.

- 앱을 지우고 새로 설치해 처음 켠다: 머리가 상태 표시줄 아래, 하단 내비가 홈 막대 위에 선다
- 봉투를 하나 보내고 앱을 완전히 닫았다 연다: 마디와 기록이 남아 있다
- 로그인(Google, Apple)과 로그아웃
- 소식 알림 허용 창과 알림
- 홈 화면 위젯이 그날 자료를 보여 주고, 누르면 그 화면이 열린다

## 함정

- 생성 파일(`Generated*.swift`·`Generated*.kt`, 생성된 문자열 파일)을 손으로 고치면 다음 `pnpm gen`에서 사라진다. 출처 패키지를 고친다.
- 스토어 키(`.p8`·`.p12`·`.jks`)는 커밋하지 않는다. 실수로 커밋했으면 키를 다시 발급한다(되돌리기로는 부족하다).
