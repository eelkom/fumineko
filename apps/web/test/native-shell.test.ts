// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { APP_ICON_IDS, APP_ICONS } from "@fumineko/contracts";
import { describe, expect, it } from "vitest";
import { webOnly } from "../next.config";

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
