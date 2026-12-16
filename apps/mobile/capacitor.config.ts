import type { CapacitorConfig } from "@capacitor/cli";
import { ColorBg } from "@fumineko/tokens";

/**
 * 후미냥 앱 껍데기(ADR 0016). 화면은 `apps/web`의 앱용 정적 빌드(`build:app`)를 앱 안에 묶고 원격 주소를 띄우지 않는다.
 * 번들 ID는 production 값 하나다. 환경별 이름과 접미사는 `docs/ops/accounts-and-secrets.md`. 표시 이름은 언어마다 iOS `InfoPlist.strings`, Android `strings.xml`에 있다
 */
const config: CapacitorConfig = {
  appId: "com.fumineko.app",
  appName: "Fumineko",
  webDir: "../web/out",
  // 웹뷰 바탕은 화면 바탕과 같은 종이색이다. 켜는 동안은 시작 화면 덮개(LaunchCover)가 가린다
  backgroundColor: ColorBg,
  ios: {
    // 화면이 안전 영역을 스스로 비운다(viewport-fit=cover)
    contentInset: "never",
    // 링크를 길게 눌러도 브라우저 같은 미리보기를 띄우지 않는다
    allowsLinkPreview: false,
  },
  plugins: {
    // Android만 읽는다. 화면이 안전 영역을 스스로 비운다(viewport-fit=cover)고 미리 알려 첫 그림이 밀리지 않는다
    SystemBars: { initialViewportFitValueHint: "cover" },
    // 네이티브 로그인은 Google과 Apple만 쓴다. 나머지 수단의 SDK는 묶지 않는다
    SocialLogin: { providers: { google: true, apple: true, facebook: false, twitter: false } },
  },
};

export default config;
