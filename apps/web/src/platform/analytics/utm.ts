import { CREATIVES, type CHANNELS, type EventMap } from "@fumineko/analytics";

type Channel = (typeof CHANNELS)[number];
/** 주소에서 읽은 처음 들어온 채널과 소재 */
export type Utm = Pick<EventMap["app_first_opened"], "channel" | "creative">;

/** UTM이 없는 첫 방문 */
export const NO_UTM: Utm = { channel: "direct", creative: "none" };

/** 광고와 SNS가 쓰는 utm_source 값. 줄임말은 같은 채널로 본다 */
const SOURCES = new Map<string, Channel>([
  ["instagram", "instagram"],
  ["ig", "instagram"],
  ["tiktok", "tiktok"],
  ["youtube", "youtube"],
  ["yt", "youtube"],
  ["threads", "threads"],
]);

const isCreative = (value: string): value is Utm["creative"] => value !== "none" && (CREATIVES as readonly string[]).includes(value);

/**
 * 주소의 UTM을 고정된 목록으로 접는다. 출처가 없으면 direct, 목록 밖이면 other이고 소재는 a, b, c가 아니면 none이다.
 * 읽은 글자는 그대로 보내지 않고 목록의 값만 돌려준다(자유 문자열을 분석에 싣지 않는다).
 */
export function readUtm(search: string): Utm {
  const params = new URLSearchParams(search);
  const source = params.get("utm_source")?.trim().toLowerCase() ?? "";
  const content = params.get("utm_content")?.trim().toLowerCase() ?? "";
  return { channel: source === "" ? "direct" : (SOURCES.get(source) ?? "other"), creative: isCreative(content) ? content : "none" };
}
