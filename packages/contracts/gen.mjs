import { mkdirSync, writeFileSync } from "node:fs";
import { register } from "node:module";

// 위젯 확장(Swift)이 계약 값을 손으로 옮겨 적지 않도록 JSON 파일 이름, 버전, 우표 종류를 Swift로 낸다.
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

const { WIDGET_SNAPSHOT_FILE, WIDGET_SNAPSHOT_VERSION } = await import("./src/widget.ts");
const { DANGOL_PRICES, DANGOL_PRODUCT_ID, DANGOL_TRIAL_DAYS } = await import("./src/billing.ts");
const { EPIC_PATTERNS, FOCUS_PATTERN, GIFT_PATTERN, MOOD_PATTERNS, WIDGET_STAMPS, patternIdSchema } = await import(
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
`;

mkdirSync(new URL("generated/", import.meta.url), { recursive: true });
writeFileSync(new URL("generated/WidgetContract.swift", import.meta.url), swift);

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
