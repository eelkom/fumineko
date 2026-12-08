import { mkdirSync, writeFileSync } from "node:fs";
import { register } from "node:module";

// 위젯 확장(Swift)이 계약 값을 손으로 옮겨 적지 않도록 JSON 파일 이름, 버전, 우표 종류를 Swift로 낸다.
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
