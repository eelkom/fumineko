import { mkdirSync, writeFileSync } from "node:fs";
import { register } from "node:module";

// iOS 위젯(Swift)과 Android 위젯(Kotlin)이 계약 값을 손으로 옮겨 적지 않도록 JSON 파일 이름, 버전, 우표 종류를 두 언어로 낸다.
// 시뮬레이터에서 App Store 없이 결제를 해 보도록 단골 상품과 한국 가격을 StoreKit 설정 파일로 낸다.
// 패키지 소스는 확장자 없이 서로 가져오므로 Node가 .ts를 찾도록 해석을 한 단계 돕는다
const resolveTs = `export async function resolve(specifier, context, next) {
  try { return await next(specifier, context); }
  catch (error) {
    if (specifier.startsWith(".") && !/\\.[cm]?[jt]s$/.test(specifier)) return next(specifier + ".ts", context);
    throw error;
  }
}`;
register(`data:text/javascript,${encodeURIComponent(resolveTs)}`);

const { WIDGET_FACES, WIDGET_SNAPSHOT_FILE, WIDGET_SNAPSHOT_VERSION } = await import("./src/widget.ts");
const { DANGOL_PRICES, DANGOL_PRODUCT_ID, DANGOL_TRIAL_DAYS } = await import("./src/billing.ts");
const { DAY_PARTS, EPIC_PATTERNS, FOCUS_PATTERN, FRIEND_IDS, GIFT_PATTERN, HEAD_WEAR, MOOD_PATTERNS, NECK_WEAR, WIDGET_STAMPS, WIDGET_TONES, YARD_THEMES, patternIdSchema } = await import(
  "@fumineko/domain"
);
const moodCases = Object.entries(MOOD_PATTERNS)
  .map(([mood, pattern]) => `        case .${pattern}: return ${mood}`)
  .join("\n");

const swift = `// pnpm gen이 packages/contracts의 widget 계약에서 만든다. 손으로 고치지 않는다.

/// 앱과 위젯이 주고받는 JSON 한 벌의 파일 이름과 모양 버전
enum WidgetContract {
    static let fileName = ${JSON.stringify(WIDGET_SNAPSHOT_FILE)}
    static let version = ${WIDGET_SNAPSHOT_VERSION}
}

/// 우표 종류. 기분 우표, 달 우표, 빈 우표 틀, 우표 없이 날짜만
enum WidgetStamp: String, Decodable, CaseIterable {
    case ${WIDGET_STAMPS.join(", ")}
}

/// 허리 우표 무늬. 기분 무늬, 선물, 집중, 특별 무늬
enum WidgetPattern: String, CaseIterable {
    case ${patternIdSchema.options.join(", ")}

    static let gift = WidgetPattern.${GIFT_PATTERN}
    static let focus = WidgetPattern.${FOCUS_PATTERN}

    /// 기분 무늬면 그 기분(1~5), 아니면 nil
    var mood: Int? {
        switch self {
${moodCases}
        default: return nil
        }
    }

    /// 바탕색 없이 무늬 그림만 있는 특별 무늬
    var isEpic: Bool { [${EPIC_PATTERNS.map((p) => `.${p}`).join(", ")}].contains(self) }
}

/// 마당 위젯 무대의 하늘(시간대)
enum WidgetSky: String, Decodable, CaseIterable {
    case ${DAY_PARTS.join(", ")}
}

/// 마당 위젯 후미 표정. 그림 이름은 yard-fumi-<표정>
enum WidgetFace: String, Decodable, CaseIterable {
    case ${WIDGET_FACES.join(", ")}
}

/// 마당에 놀러 오는 친구. 그림 이름은 yard-friend-<친구>
enum WidgetFriend: String, Decodable, CaseIterable {
    case ${FRIEND_IDS.join(", ")}
}

/// 마당 위젯 캡션 우표 색
enum WidgetTone: String, Decodable, CaseIterable {
    case ${WIDGET_TONES.join(", ")}
}

/// 짧은 후미가 머리와 목에 입는 옷. 그림 이름은 yard-wear-<옷>
enum WidgetHeadWear: String, Decodable, CaseIterable {
    case ${HEAD_WEAR.join(", ")}
}

enum WidgetNeckWear: String, Decodable, CaseIterable {
    case ${NECK_WEAR.join(", ")}
}

/// 마당 테마. 그림 이름은 yard-theme-<테마>
enum WidgetYardTheme: String, Decodable, CaseIterable {
    case ${YARD_THEMES.join(", ")}
}
`;

mkdirSync(new URL("generated/", import.meta.url), { recursive: true });
writeFileSync(new URL("generated/WidgetContract.swift", import.meta.url), swift);

// Android 위젯이 쓰는 같은 값. 앱이 쓴 JSON은 이 이름들로 읽고, 모르는 이름이 있으면 자료 없음으로 본다
const kotlinEnum = (doc, name, values) => `/** ${doc} */\n@Suppress("EnumEntryName")\nenum class ${name} { ${values.join(", ")} }\n`;
const kotlin = [
  "// pnpm gen이 packages/contracts의 widget 계약에서 만든다. 손으로 고치지 않는다.",
  "package com.fumineko.app.generated",
  "",
  "/** 앱과 위젯이 주고받는 JSON 한 벌의 파일 이름과 모양 버전 */",
  "object WidgetContract {",
  `    const val FILE_NAME = ${JSON.stringify(WIDGET_SNAPSHOT_FILE)}`,
  `    const val VERSION = ${WIDGET_SNAPSHOT_VERSION}`,
  "}",
  "",
  kotlinEnum("우표 종류. 기분 우표, 달 우표, 빈 우표 틀, 우표 없이 날짜만", "WidgetStamp", WIDGET_STAMPS),
  "/** 허리 우표 무늬. mood는 기분 무늬의 기분(1~5), epic은 바탕색 없이 그림만 있는 특별 무늬 */",
  '@Suppress("EnumEntryName")',
  "enum class WidgetPattern(val mood: Int? = null, val epic: Boolean = false) {",
  ...patternIdSchema.options.map((id) => {
    const mood = Object.entries(MOOD_PATTERNS).find(([, pattern]) => pattern === id)?.[0];
    return `    ${id}${mood ? `(mood = ${mood})` : EPIC_PATTERNS.includes(id) ? "(epic = true)" : ""},`;
  }),
  "    ;",
  "",
  "    companion object {",
  `        val gift = ${GIFT_PATTERN}`,
  `        val focus = ${FOCUS_PATTERN}`,
  "    }",
  "}",
  "",
  kotlinEnum("마당 위젯 무대의 하늘(시간대)", "WidgetSky", DAY_PARTS),
  kotlinEnum("마당 위젯 후미 표정. 그림 이름은 yard-fumi-<표정>", "WidgetFace", WIDGET_FACES),
  kotlinEnum("마당에 놀러 오는 친구. 그림 이름은 yard-friend-<친구>", "WidgetFriend", FRIEND_IDS),
  kotlinEnum("마당 위젯 캡션 우표 색", "WidgetTone", WIDGET_TONES),
  kotlinEnum("짧은 후미가 머리에 쓰는 것. 그림 이름은 yard-wear-<옷>", "WidgetHeadWear", HEAD_WEAR),
  kotlinEnum("짧은 후미가 목에 두르는 것", "WidgetNeckWear", NECK_WEAR),
  kotlinEnum("마당 테마. 그림 이름은 yard-theme-<테마>", "WidgetYardTheme", YARD_THEMES),
].join("\n");
writeFileSync(new URL("generated/WidgetContract.kt", import.meta.url), kotlin);

// StoreKit 설정 파일(Xcode 4.0 형식). 시뮬레이터 스킴이 쓰고, 실제 상품은 App Store Connect에 같은 ID와 가격으로 만든다
const KR = DANGOL_PRICES.KR;
const ko = (displayName) => [{ description: displayName, displayName, locale: "ko" }];
const subscription = (plan, period, groupNumber, intro) => ({
  adHocOffers: [],
  codeOffers: [],
  displayPrice: String(KR[plan]),
  familyShareable: false,
  groupNumber,
  internalID: DANGOL_PRODUCT_ID[plan],
  introductoryOffer: intro ? { internalID: `${DANGOL_PRODUCT_ID[plan]}.trial`, paymentMode: "free", subscriptionPeriod: `P${DANGOL_TRIAL_DAYS}D` } : null,
  localizations: ko(`단골 ${plan}`),
  productID: DANGOL_PRODUCT_ID[plan],
  recurringSubscriptionPeriod: period,
  referenceName: `dangol ${plan}`,
  subscriptionGroupID: "dangol",
  type: "RecurringSubscription",
  winbackOffers: [],
});
const storekit = {
  identifier: "dangol",
  nonRenewingSubscriptions: [],
  products: [
    {
      displayPrice: String(KR.lifetime),
      familyShareable: false,
      internalID: DANGOL_PRODUCT_ID.lifetime,
      localizations: ko("단골 lifetime"),
      productID: DANGOL_PRODUCT_ID.lifetime,
      referenceName: "dangol lifetime",
      type: "NonConsumable",
    },
  ],
  settings: { _locale: "ko", _storefront: "KOR" },
  subscriptionGroups: [
    { id: "dangol", localizations: [], name: "dangol", subscriptions: [subscription("yearly", "P1Y", 1, true), subscription("monthly", "P1M", 2, false)] },
  ],
  version: { major: 4, minor: 0 },
};
writeFileSync(new URL("generated/Dangol.storekit", import.meta.url), `${JSON.stringify(storekit, null, 2)}\n`);
