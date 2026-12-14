import type { AppTab } from "@/shared/lib/appPaths";

/** 홈 화면 위젯이 누를 때 여는 앱 전용 스킴. iOS Info.plist의 URL 스킴과 같은 값이다 */
const WIDGET_SCHEME = "fumineko:";

/** 위젯 주소의 화면 이름과 그 화면. 후미와 편지 위젯은 오늘, 감정 달력 위젯은 돌아보기, 마당 위젯과 잠긴 단골 위젯은 후미 탭을 연다 */
const SCREENS: Readonly<Record<string, AppTab>> = { today: "/app", report: "/app/report", yard: "/app/me" };

/**
 * 위젯이 연 주소(`fumineko://today`, `fumineko://report`, `fumineko://yard`)가 가리키는 화면. 모르는 주소면 null이라 무시한다.
 * 화면 이름은 대소문자를 가리지 않고, 끝 빗금과 질의는 보지 않는다. 그보다 깊은 경로는 모르는 주소로 본다
 */
export function screenOfWidgetUrl(raw: string): AppTab | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol.toLowerCase() !== WIDGET_SCHEME) return null;
  const hasDeeperPath = url.pathname !== "" && url.pathname !== "/";
  if (hasDeeperPath) return null;
  return SCREENS[url.hostname.toLowerCase()] ?? null;
}
