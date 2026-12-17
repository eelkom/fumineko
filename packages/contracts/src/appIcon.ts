/**
 * 앱 아이콘. 기본 하나는 무료이고 나머지는 단골 아이콘이다(Figma 앱 아이콘 첫 출시 5종 252:11144).
 * 값은 iOS Asset catalog의 앱 아이콘 세트 이름이자 Android 매니페스트의 앱 입구(activity-alias) 이름이다. 기본은 주 아이콘(`AppIcon`)이라 대체 아이콘 이름이 없다(null).
 * 단골 아이콘 이름은 `apps/mobile/ios/App/project.yml`의 `ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES`와 Android 앱 입구와 같아야 한다(테스트가 대조한다)
 */
export const APP_ICONS = {
  basic: null,
  long: "AppIconLong",
  short: "AppIconShort",
  night: "AppIconNight",
  winter: "AppIconWinter",
} as const satisfies Record<string, string | null>;

export type AppIconId = keyof typeof APP_ICONS;

/** 고르는 화면의 차례. 기본이 맨 앞이다 */
export const APP_ICON_IDS = Object.keys(APP_ICONS) as AppIconId[];

/** 기기가 알려 준 대체 아이콘 이름으로 아이콘을 찾는다. 모르는 이름이면 기본으로 본다 */
export function appIconOf(alternateName: string | null): AppIconId {
  return APP_ICON_IDS.find((id) => APP_ICONS[id] === alternateName) ?? "basic";
}
