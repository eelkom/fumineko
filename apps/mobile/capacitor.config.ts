import type { CapacitorConfig } from "@capacitor/cli";

/**
 * 후미냥 앱 껍데기(ADR 0016). 화면은 `apps/web`의 앱용 정적 빌드(`build:app`)를 앱 안에 묶고 원격 주소를 띄우지 않는다.
 * 번들 ID는 production 값 하나다. 환경별 이름과 접미사는 `docs/ops/accounts-and-secrets.md`. 표시 이름은 언어마다 `InfoPlist.strings`에 있다
 */
const config: CapacitorConfig = {
  appId: "com.fumineko.app",
  appName: "Fumineko",
  webDir: "../web/out",
  ios: {
    // 화면이 안전 영역을 스스로 비운다(viewport-fit=cover)
    contentInset: "never",
  },
};

export default config;
