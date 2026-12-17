// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { APP_ICON_IDS, APP_ICONS } from "@fumineko/contracts";
import { DANGOL_TRIAL_DAYS } from "@fumineko/contracts/billing";
import { LEGAL_LOCALES, legalMarkdown } from "@fumineko/legal";
import { ColorBg, ColorMood4, ColorYardToneNight, ColorYardToneWinter, MotionDurationFast } from "@fumineko/tokens";
import { describe, expect, it } from "vitest";
import { webOnly } from "../next.config";
import { APP_DEVICE_LANGUAGES } from "../src/platform/appLocale";
import { LAUNCH_READY_HANDLER } from "../src/platform/launchCover/LaunchReady";
import { screenOfWidgetUrl } from "../src/platform/widgetLink/widgetUrl";

const read = (path: string) => readFileSync(join(__dirname, "..", path), "utf8");
const rules = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "").trim();

describe("앱 빌드에서만 싣는 화면 규칙", () => {
  const app = rules(read("src/platform/nativeShell.css"));

  it("AC-2 화면 전체는 가로로 밀리거나 튕기지 않고, 세로 튕김은 건드리지 않는다", () => {
    expect(app).toMatch(/html,\s*body\s*\{[^}]*overflow-x: clip;[^}]*overscroll-behavior-x: none;/);
    expect(app).not.toMatch(/overscroll-behavior(-y)?:/);
  });

  it("AC-3 입력 칸 밖은 글 선택과 길게 누르기 메뉴가 없고, 입력 칸은 고를 수 있다", () => {
    expect(app).toMatch(/body\s*\{[^}]*user-select: none;[^}]*-webkit-touch-callout: none;/);
    expect(app).toMatch(/input,\s*textarea,\s*\[contenteditable\]:not\(\[contenteditable="false"\]\)\s*\{[^}]*user-select: text;/);
  });

  it("AC-4 웹 빌드는 같은 경로를 규칙이 없는 빈 파일로 바꾼다", () => {
    const alias = (webOnly.turbopack?.resolveAlias ?? {}) as Record<string, string>;
    expect(alias["@/platform/nativeShell.css"]).toBe("./src/platform/nativeShell.web.css");
    expect(rules(read("src/platform/nativeShell.web.css"))).toBe("");
  });

  it("앱 약관 링크 AC-4 웹 빌드는 약관을 덮어 여는 컴포넌트를 빈 모듈로 바꾼다", () => {
    const alias = (webOnly.turbopack?.resolveAlias ?? {}) as Record<string, string>;
    expect(alias["@/features/legal/LegalSheet"]).toBe("./src/features/legal/LegalSheet.web.ts");
  });

  it("웹 빌드는 스크롤 고정 컴포넌트를 빈 모듈로 바꾼다", () => {
    const alias = (webOnly.turbopack?.resolveAlias ?? {}) as Record<string, string>;
    expect(alias["@/platform/LockScrollWhenFits"]).toBe("./src/platform/LockScrollWhenFits.web.ts");
  });

  it("AC-7 웹 빌드는 소식 알림 입구와 걸어 두기를 플러그인 없는 모듈로 바꾼다", () => {
    const alias = (webOnly.turbopack?.resolveAlias ?? {}) as Record<string, string>;
    expect(alias["@/platform/newsAlert/localAlerts"]).toBe("./src/platform/newsAlert/localAlerts.web.ts");
    expect(alias["@/features/newsAlert/NewsAlertScheduler"]).toBe("./src/features/newsAlert/NewsAlertScheduler.web.ts");
    expect(read("src/platform/newsAlert/localAlerts.web.ts")).not.toMatch(/from "@capacitor/);
    expect(read("src/features/newsAlert/NewsAlertScheduler.web.ts")).not.toMatch(/import/);
  });

  it("AC-8 웹 빌드는 위젯 입구와 자료 넘기기를 플러그인 없는 모듈로 바꾼다", () => {
    const alias = (webOnly.turbopack?.resolveAlias ?? {}) as Record<string, string>;
    expect(alias["@/platform/widget/widgetBridge"]).toBe("./src/platform/widget/widgetBridge.web.ts");
    expect(alias["@/features/widget/WidgetSync"]).toBe("./src/features/widget/WidgetSync.web.ts");
    expect(read("src/platform/widget/widgetBridge.web.ts")).not.toMatch(/from "@capacitor/);
    expect(read("src/features/widget/WidgetSync.web.ts")).not.toMatch(/import/);
  });

  it("AC-7 웹 빌드는 앱 아이콘 입구와 되돌리기를 플러그인 없는 모듈로 바꾼다", () => {
    const alias = (webOnly.turbopack?.resolveAlias ?? {}) as Record<string, string>;
    expect(alias["@/platform/appIcon/appIconBridge"]).toBe("./src/platform/appIcon/appIconBridge.web.ts");
    expect(alias["@/features/appIcon/ResetAppIcon"]).toBe("./src/features/appIcon/ResetAppIcon.web.ts");
    expect(read("src/platform/appIcon/appIconBridge.web.ts")).not.toMatch(/@capacitor/);
    expect(read("src/features/appIcon/ResetAppIcon.web.ts")).not.toMatch(/import/);
  });

  it("AC-2 단골 아이콘 이름이 iOS 빌드 설정의 대체 아이콘 목록과 같다", () => {
    const projectYml = read("../mobile/ios/App/project.yml");
    const line = /ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES:\s*"?([^"\n]+)"?/.exec(projectYml)?.[1] ?? "";
    const alternates = APP_ICON_IDS.map((id) => APP_ICONS[id]).filter((name) => name !== null);
    expect(line.trim().split(/\s+/).sort()).toEqual([...alternates].sort());
  });

  it("AC-3 웹 빌드는 마디 햅틱을 플러그인 없는 빈 모듈로 바꾼다", () => {
    const alias = (webOnly.turbopack?.resolveAlias ?? {}) as Record<string, string>;
    expect(alias["@/platform/haptics"]).toBe("./src/platform/haptics.web.ts");
    expect(read("src/platform/haptics.web.ts")).not.toMatch(/@capacitor/);
  });
});

describe("앱 시작 화면", () => {
  const ios = (path: string) => read(`../mobile/ios/App/App/${path}`);

  it("AC-5 웹 빌드는 준비 신호를 빈 모듈로 바꾼다", () => {
    const alias = (webOnly.turbopack?.resolveAlias ?? {}) as Record<string, string>;
    expect(alias["@/platform/launchCover/LaunchReady"]).toBe("./src/platform/launchCover/LaunchReady.web.ts");
    expect(read("src/platform/launchCover/LaunchReady.web.ts")).not.toMatch(/import|webkit/);
  });

  it("AC-3 앱과 웹이 같은 이름으로 준비 신호를 주고받는다", () => {
    expect(ios("LaunchCover.swift")).toContain(`static let readyHandler = "${LAUNCH_READY_HANDLER}"`);
  });

  it("AC-3 덮개가 흐려지는 시간은 토큰 duration.fast다", () => {
    expect(ios("LaunchCover.swift")).toContain(`fade: TimeInterval = ${MotionDurationFast.value / 1000}\n`);
  });

  it("AC-6 시작 화면 바탕은 토큰 color.mood.4다", () => {
    const { red, green, blue } = JSON.parse(ios("Assets.xcassets/LaunchBackground.colorset/Contents.json")).colors[0].color.components;
    expect(`#${[red, green, blue].map((hex: string) => hex.replace("0x", "")).join("")}`.toLowerCase()).toBe(ColorMood4.toLowerCase());
    expect(ios("Base.lproj/LaunchScreen.storyboard")).toContain('<color key="backgroundColor" name="LaunchBackground"/>');
  });

  it("AC-2 시작 화면은 언어마다 그림 이름만 다르고 자리와 바탕은 같다", () => {
    const base = ios("Base.lproj/LaunchScreen.storyboard");
    expect(base).toContain('image="LaunchLogo-en"');
    for (const lang of ["ko", "ja"]) {
      expect(ios(`${lang}.lproj/LaunchScreen.storyboard`)).toBe(base.replaceAll('"LaunchLogo-en"', `"LaunchLogo-${lang}"`));
    }
    for (const lang of ["en", "ko", "ja"]) {
      const { images } = JSON.parse(ios(`Assets.xcassets/LaunchLogo-${lang}.imageset/Contents.json`)) as { images: { scale: string; filename: string }[] };
      expect(images.map((image) => image.scale)).toEqual(["2x", "3x"]);
      const files = readdirSync(join(__dirname, `../../mobile/ios/App/App/Assets.xcassets/LaunchLogo-${lang}.imageset`));
      for (const image of images) expect(files).toContain(image.filename);
    }
  });
});

describe("Android 앱 껍데기", () => {
  const android = (path: string) => read(`../mobile/android/${path}`);
  const main = (path: string) => android(`app/src/main/${path}`);
  const kotlin = (name: string) => main(`java/com/fumineko/app/${name}.kt`);

  it("AC-1 패키지 이름, targetSdk 36, 최소 API 26이다", () => {
    expect(android("app/build.gradle")).toContain('applicationId = "com.fumineko.app"');
    expect(android("variables.gradle")).toMatch(/minSdkVersion = 26\n[\s\S]*targetSdkVersion = 36\n/);
  });

  it("AC-1 앱 버전이 iOS와 같다", () => {
    const ios = /MARKETING_VERSION: "?([\d.]+)"?/.exec(read("../mobile/ios/App/project.yml"))?.[1];
    expect(ios).toBeTruthy();
    expect(android("app/build.gradle")).toContain(`versionName = "${ios}"`);
  });

  it("AC-5 앱 이름이 언어마다 iOS와 같고, 앱별 언어 설정에 세 언어가 나온다", () => {
    for (const [lang, dir] of [["en", "values"], ["ko", "values-ko"], ["ja", "values-ja"]]) {
      const name = /CFBundleDisplayName"? = "([^"]+)"/.exec(read(`../mobile/ios/App/App/${lang}.lproj/InfoPlist.strings`))?.[1];
      expect(name).toBeTruthy();
      expect(main(`res/${dir}/strings.xml`)).toContain(`<string name="app_name">${name}</string>`);
    }
    expect([...main("res/xml/locales_config.xml").matchAll(/android:name="(\w+)"/g)].map((m) => m[1])).toEqual(["ko", "en", "ja"]);
    expect(main("AndroidManifest.xml")).toContain('android:localeConfig="@xml/locales_config"');
  });

  it("AC-7 바탕색, 걷히는 시간, 준비 신호 이름이 토큰과 웹과 같다", () => {
    const color = (name: string) => new RegExp(`name="${name}">(#\\w{6})<`).exec(main("res/values/colors.xml"))?.[1]?.toLowerCase();
    expect(color("launch_background")).toBe(ColorMood4.toLowerCase());
    expect(color("paper")).toBe(ColorBg.toLowerCase());
    expect(kotlin("LaunchCover")).toContain(`FADE_MS = ${MotionDurationFast.value}L\n`);
    expect(kotlin("LaunchCover")).toContain(`READY_HANDLER = "${LAUNCH_READY_HANDLER}"`);
  });

  it("AC-7 켜는 화면의 이름 그림은 언어마다 iOS와 같은 그림이다", () => {
    const bytes = (path: string) => readFileSync(join(__dirname, "..", "../mobile", path));
    for (const [lang, dir] of [["en", "drawable-xxhdpi"], ["ko", "drawable-ko-xxhdpi"], ["ja", "drawable-ja-xxhdpi"]]) {
      const ios = bytes(`ios/App/App/Assets.xcassets/LaunchLogo-${lang}.imageset/LaunchLogo-${lang}@3x.png`);
      expect(bytes(`android/app/src/main/res/${dir}/launch_logo.png`).equals(ios), lang).toBe(true);
    }
  });

  it("AC-3 시스템이 어두운 모드여도 막대의 글자를 어둡게 두고, iOS가 읽는 공용 설정에는 적지 않는다", () => {
    expect(main("java/com/fumineko/app/MainActivity.kt")).toContain('getPluginConfiguration("SystemBars").configJSON.put("style", "LIGHT")');
    expect(read("../mobile/capacitor.config.ts")).not.toMatch(/SystemBars:[^}]*style/);
  });

  it("휴대폰의 자동 백업이 기록을 기기 밖으로 올리지 않는다", () => {
    expect(main("AndroidManifest.xml")).toContain('android:allowBackup="false"');
  });

  it("#629 AC-1 AC-4 소식 알림에 정확한 알람 권한을 쓰지 않고, 작은 아이콘이 화면 밀도마다 있다", () => {
    expect(main("AndroidManifest.xml")).toContain('<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" tools:node="remove" />');
    for (const density of ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]) expect(readdirSync(join(__dirname, "../../mobile/android/app/src/main/res", `drawable-${density}`))).toContain("ic_stat_fumi.png");
  });

  it("#629 업데이트 전에 걸어 둔 알림이 같은 아이콘을 가리키게 번호를 고정한다", () => {
    expect(android("app/build.gradle")).toContain("--stable-ids");
    expect(android("app/stable-ids.txt")).toBe("com.fumineko.app:drawable/ic_stat_fumi = 0x7f08007a\n");
  });

  it("#645 AC-2 단골 결제(Android): 자동 재연결을 켜지 않아 Play에 연결된 뒤에만 구매를 묻는다", () => {
    const code = read("../mobile/plugins/billing/android/PlayStore.kt").replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
    expect(code).toContain("BillingClient.newBuilder(");
    expect(code).not.toContain("enableAutoServiceReconnection");
  });

  it("#632 단골 결제 플러그인의 이름, 체험 길이가 웹과 계약과 같고, 메서드가 iOS와 같다", () => {
    const rulesKt = read("../mobile/plugins/billing/android/DangolRules.kt");
    expect(rulesKt).toContain(`const val TRIAL_DAYS = ${DANGOL_TRIAL_DAYS}L`);
    const plugin = read("../mobile/plugins/billing/android/FuminekoBillingPlugin.kt");
    const ios = read("../mobile/plugins/billing/ios/FuminekoBillingPlugin.swift");
    expect(plugin).toContain('@CapacitorPlugin(name = "FuminekoBilling")');
    expect(read("src/platform/billing/service.ts")).toContain('registerPlugin<BillingPlugin>("FuminekoBilling")');
    const names = (code: string, pattern: RegExp) => [...code.matchAll(pattern)].map((m) => m[1]).sort();
    expect(names(plugin, /@PluginMethod\s+fun (\w+)/g)).toEqual(names(ios, /CAPPluginMethod\(name: "(\w+)"/g));
    expect(read("../mobile/android/app/src/main/java/com/fumineko/app/MainActivity.kt")).toMatch(/registerPlugin\(FuminekoBillingPlugin::class\.java\)[\s\S]*super\.onCreate/);
  });

  it("#634 위젯 플러그인의 이름과 메서드가 웹, iOS와 같다", () => {
    const plugin = read("../mobile/plugins/widget/android/FuminekoWidgetPlugin.kt");
    const ios = read("../mobile/plugins/widget/ios/FuminekoWidgetPlugin.swift");
    expect(plugin).toContain('@CapacitorPlugin(name = "FuminekoWidget")');
    expect(read("src/platform/widget/widgetBridge.ts")).toContain('registerPlugin<WidgetPlugin>("FuminekoWidget")');
    const names = (code: string, pattern: RegExp) => [...code.matchAll(pattern)].map((m) => m[1]).sort();
    expect(names(plugin, /@PluginMethod\s+fun (\w+)/g)).toEqual(names(ios, /CAPPluginMethod\(name: "(\w+)"/g));
    expect(main("java/com/fumineko/app/MainActivity.kt")).toMatch(/registerPlugin\(FuminekoWidgetPlugin::class\.java\)[\s\S]*super\.onCreate/);
  });

  it("#639 앱 아이콘 플러그인의 이름과 메서드가 웹, iOS와 같다", () => {
    const plugin = read("../mobile/plugins/appIcon/android/FuminekoAppIconPlugin.kt");
    const ios = read("../mobile/plugins/appIcon/ios/FuminekoAppIconPlugin.swift");
    expect(plugin).toContain('@CapacitorPlugin(name = "FuminekoAppIcon")');
    expect(read("src/platform/appIcon/appIconBridge.ts")).toContain('"FuminekoAppIcon"');
    const names = (code: string, pattern: RegExp) => [...code.matchAll(pattern)].map((m) => m[1]).sort();
    expect(names(plugin, /@PluginMethod\s+fun (\w+)/g)).toEqual(names(ios, /CAPPluginMethod\(name: "(\w+)"/g));
    expect(main("java/com/fumineko/app/MainActivity.kt")).toMatch(/registerPlugin\(FuminekoAppIconPlugin::class\.java\)[\s\S]*super\.onCreate/);
  });

  it("#639 AC-3 앱 입구가 앱 아이콘마다 하나씩 있고 기본만 켜져 있다", () => {
    const manifest = main("AndroidManifest.xml");
    const entries = [...manifest.matchAll(/<activity-alias([\s\S]*?)>([\s\S]*?)<\/activity-alias>/g)].map(([, head = "", body = ""]) => ({
      name: /android:name="\.(\w+)"/.exec(head)?.[1],
      on: head.includes('android:enabled="true"'),
      opens: head.includes('android:targetActivity=".MainActivity"') && head.includes('android:exported="true"') && body.includes("android.intent.category.LAUNCHER"),
    }));
    expect(entries).toEqual(APP_ICON_IDS.map((id) => ({ name: APP_ICONS[id] ?? "AppIcon", on: id === "basic", opens: true })));
    expect(manifest.match(/android\.intent\.category\.LAUNCHER/g)).toHaveLength(entries.length);
    const kotlinNames = /ALTERNATES = listOf\(([^)]*)\)/.exec(read("../mobile/plugins/appIcon/android/AppIcons.kt"))?.[1];
    expect(kotlinNames?.split(", ").map((name) => JSON.parse(name))).toEqual(entries.slice(1).map((entry) => entry.name));
  });

  it("#639 AC-4 쓰던 기록을 알아보는 선택자가 기분 우표 칸과 같다", () => {
    expect(read("../mobile/plugins/appIcon/android/AppIconRules.kt")).toContain('input[name="mood"]:checked');
    expect(read("src/features/today/EntryFields.tsx")).toContain('type="radio" name="mood"');
  });

  it("#639 AC-2 단골 아이콘의 바탕색이 토큰과 같다", () => {
    expect(main("res/values/colors.xml")).toContain(`<color name="icon_night">${ColorYardToneNight.toUpperCase()}</color>`);
    expect(main("res/values/colors.xml")).toContain(`<color name="icon_winter">${ColorYardToneWinter.toUpperCase()}</color>`);
  });

  it("#634 AC-1 위젯마다 이름, 설명, 세 언어의 예시 그림이 있다", () => {
    const files = (dir: string) => readdirSync(join(__dirname, "../../mobile/android/app/src/main/res", dir));
    for (const widget of ["fumi", "calendar", "letter", "yard"]) {
      expect(main("AndroidManifest.xml")).toContain(`android:label="@string/widget_${widget}_name"`);
      expect(main(`res/xml/widget_${widget}.xml`)).toContain(`android:description="@string/widget_${widget}_about"`);
      expect(main(`res/xml/widget_${widget}.xml`)).toContain(`android:previewImage="@drawable/widget_preview_${widget}"`);
      for (const dir of ["drawable-xhdpi", "drawable-ko-xhdpi", "drawable-ja-xhdpi"]) expect(files(dir)).toContain(`widget_preview_${widget}.webp`);
    }
  });

  it("#634 출시용 빌드가 위젯 클래스와 이름으로 불러 만드는 생성자를 지우거나 합치지 않는다", () => {
    expect(read("../mobile/android/app/build.gradle")).toMatch(/release \{[^}]*'proguard-rules\.pro'/);
    const rules = read("../mobile/android/app/proguard-rules.pro");
    expect(rules).toContain("-keep class * extends androidx.glance.appwidget.GlanceAppWidget\n");
    expect(rules).toContain("-keep class * extends androidx.room.RoomDatabase { <init>(); }");
    expect(rules).toContain("-keep class * extends androidx.work.InputMerger { <init>(); }");
  });

  it("#634 AC-8 위젯이 여는 주소를 웹이 모두 안다", () => {
    const urls = [...read("../mobile/plugins/widget/android/WidgetRules.kt").matchAll(/"(fumineko:\/\/\w+)"/g)].map((m) => m[1]!);
    expect(new Set(urls)).toEqual(new Set(["fumineko://today", "fumineko://report", "fumineko://yard"]));
    for (const url of urls) expect(screenOfWidgetUrl(url)).not.toBeNull();
  });

  it("AC-8 홈 화면 위젯이 여는 주소의 스킴을 받는다", () => {
    expect(main("AndroidManifest.xml")).toContain('<data android:scheme="fumineko" />');
  });

  it("AC-9 기기 언어 목록을 웹이 읽는 이름으로 넣는다", () => {
    expect(kotlin("DeviceLanguages")).toContain(`window.${APP_DEVICE_LANGUAGES} = `);
  });

  it("AC-10 웹 빌드는 뒤로 가기를 플러그인 없는 빈 모듈로 바꾼다", () => {
    const alias = (webOnly.turbopack?.resolveAlias ?? {}) as Record<string, string>;
    expect(alias["@/platform/backButton/AndroidBackButton"]).toBe("./src/platform/backButton/AndroidBackButton.web.ts");
    expect(read("src/platform/backButton/AndroidBackButton.web.ts")).not.toMatch(/import/);
  });
});

describe("앱의 하단 내비 높이", () => {
  const app = rules(read("src/platform/nativeShell.css"));

  it("AC-1 앱의 하단 내비 탭 칸은 iOS 탭 바처럼 49px이고 위쪽에 놓인다", () => {
    expect(app).toMatch(/:root\s*\{[^}]*--nav-tab-height: 49px;[^}]*--nav-tab-align: flex-start;/);
  });

  it("AC-1 본문의 아래 여백과 내비 칸은 같은 높이 변수를 쓰고, AC-2 변수가 없는 웹은 지금 값 그대로다", () => {
    const nav = read("src/features/nav/BottomNav.module.css");
    const main = read("src/app/[lang]/app/layout.module.css");
    expect(nav).toContain("min-height: var(--nav-tab-height, calc(var(--size-tap) + var(--space-5) - 1px));");
    expect(nav).toContain("justify-content: var(--nav-tab-align, center);");
    expect(main).toContain(
      "--app-bottom-inset: calc(var(--nav-tab-height, calc(var(--size-tap) + var(--space-3))) + var(--safe-area-bottom));",
    );
  });
});

describe("안전 영역", () => {
  const cssFiles = (dir: string): string[] =>
    readdirSync(join(__dirname, "..", dir), { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? cssFiles(`${dir}/${entry.name}`) : entry.name.endsWith(".css") ? [`${dir}/${entry.name}`] : [],
    );

  it("AC-2 안전 영역 변수는 env()와 앱이 넣은 값 중 큰 값이고, 앱 값이 없는 웹은 env() 그대로다", () => {
    const globals = rules(read("src/app/globals.css"));
    expect(globals).toMatch(/--safe-area-top: max\(env\(safe-area-inset-top\), var\(--native-safe-area-top, 0px\)\);/);
    expect(globals).toMatch(/--safe-area-bottom: max\(env\(safe-area-inset-bottom\), var\(--native-safe-area-bottom, 0px\)\);/);
  });

  it("AC-2 globals.css 밖의 CSS는 env(safe-area-inset-*)을 바로 쓰지 않고 안전 영역 변수를 쓴다", () => {
    const direct = cssFiles("src")
      .filter((file) => file !== "src/app/globals.css")
      .filter((file) => /env\(safe-area-inset-/.test(rules(read(file))));
    expect(direct).toEqual([]);
  });

  it("AC-2 로딩 스켈레톤은 상태 표시줄 아래에서 시작한다", () => {
    expect(rules(read("src/store/AppStoreProvider.module.css"))).toMatch(/\.skeleton\s*\{[^}]*var\(--safe-area-top\)/);
  });
});

it("특정상거래법 표기 AC-3 동작 환경이 iOS 앱의 최소 버전과 같다", () => {
  const min = /deploymentTarget:\s*iOS: "([\d.]+)"/.exec(read("../mobile/ios/App/project.yml"))?.[1];
  expect(min).toBeTruthy();
  for (const locale of LEGAL_LOCALES) expect(legalMarkdown("tokushoho", locale), locale).toContain(`iOS ${min}`);
});

describe("개인정보 매니페스트", () => {
  const manifest = read("../mobile/ios/App/App/PrivacyInfo.xcprivacy");
  const APPLE_NAMES: Record<string, string> = {
    "이메일 주소": "EmailAddress",
    이름: "Name",
    "기타 사용자 콘텐츠": "OtherUserContent",
    "구입 내역": "PurchaseHistory",
    "사용자 ID": "UserID",
    "기기 ID": "DeviceID",
    "제품 상호 작용": "ProductInteraction",
    "대략적인 위치": "CoarseLocation",
    "성능 데이터": "PerformanceData",
    "기타 데이터": "OtherDataTypes",
    "충돌 데이터": "CrashData",
    "기타 진단 데이터": "OtherDiagnosticData",
  };
  const APPLE_PURPOSES: Record<string, string> = { "앱 기능": "AppFunctionality", 분석: "Analytics" };

  it("AC-1 추적하지 않고, 앱 자신의 UserDefaults를 쓰는 이유를 적는다", () => {
    expect(manifest).toMatch(/<key>NSPrivacyTracking<\/key>\s*<false\/>/);
    expect(manifest).toMatch(/<string>NSPrivacyAccessedAPICategoryUserDefaults<\/string>\s*<key>NSPrivacyAccessedAPITypeReasons<\/key>\s*<array>\s*<string>CA92\.1<\/string>/);
    expect(read("../mobile/ios/App/App.xcodeproj/project.pbxproj")).toContain("PrivacyInfo.xcprivacy in Resources */,");
  });

  it("AC-2 모으는 데이터, 연결 여부, 목적이 App Store 개인정보 라벨 표와 같다", () => {
    const section = read("../../docs/ops/app-store.md").split("## 개인정보 라벨 답")[1]?.split("\n## ")[0] ?? "";
    const labels = section
      .split("\n")
      .filter((line) => line.startsWith("| ") && !/^\| (Apple 항목|---)/.test(line))
      .flatMap((line) => {
        const [names = "", , purposes = "", linked] = line.split("|").slice(1, -1).map((cell) => cell.trim());
        return names.split(", ").map((name) => `${APPLE_NAMES[name] ?? name} ${linked === "예"} ${purposes.replace(/\(.*?\)/g, "").split(", ").map((p) => APPLE_PURPOSES[p] ?? p).join()}`);
      });
    const declared = manifest
      .split("<key>NSPrivacyCollectedDataType</key>")
      .slice(1)
      .map((item) => {
        const type = /NSPrivacyCollectedDataType(\w+)<\/string>/.exec(item)?.[1];
        const linked = /Linked<\/key>\s*<(\w+)\/>/.exec(item)?.[1];
        expect(item, type).toMatch(/TypeTracking<\/key>\s*<false\/>/);
        return `${type} ${linked} ${[...item.matchAll(/TypePurpose(\w+)<\/string>/g)].map((m) => m[1]).join()}`;
      });
    expect(labels).toHaveLength(12);
    expect(declared.sort()).toEqual(labels.sort());
  });
});
