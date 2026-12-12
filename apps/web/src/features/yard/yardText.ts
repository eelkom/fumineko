import { dayPart, YARD_TIME_LINES, type FriendId, type YardLogRow, type YardSpeech, type YardStatus } from "@fumineko/domain";
import type { useTranslations } from "next-intl";

type T = ReturnType<typeof useTranslations<"yard">>;
type Names = (id: FriendId) => string;

/** 미리 쓴 문장 묶음의 키. 묶음마다 문장이 셋(YARD_TIME_LINES)이다 */
export const LINE_KEYS = ["a", "b", "c"] as const satisfies { length: typeof YARD_TIME_LINES };
/** 묶음에서 고른 자리의 키. 고르는 자리는 규칙이 정하고, 문장 수보다 크면 돌아서 고른다 */
export const lineKey = (index: number): (typeof LINE_KEYS)[number] => LINE_KEYS[index % LINE_KEYS.length] ?? "a";

/** 12시간 시계 "1:30". 0시와 12시는 12다 */
const hourMinute = (at: Date): string => `${at.getHours() % 12 || 12}:${String(at.getMinutes()).padStart(2, "0")}`;

/** 시간대를 붙인 시각 "낮 1:30" */
export const clock = (t: T, at: Date): string => t("clock", { part: t(`part.${dayPart(at.getHours())}`), time: hourMinute(at) });

/** 무대 말풍선 문장 */
export function speechText(t: T, speech: YardSpeech, name: Names): string {
  switch (speech.key) {
    case "friend":
      return t("speech.friend", { friend: name(speech.friend) });
    case "anniversary":
      return t("speech.anniversary", { day: speech.day });
    case "season":
      return t(`speech.season.${speech.season}.${lineKey(speech.index)}`);
    case "time":
      return t(`speech.time.${speech.part}.${lineKey(speech.index)}`);
    default:
      return t(`speech.${speech.key}`);
  }
}

/** 지금 후미는 한 줄과 그 아래 설명 */
export function doingText(t: T, doing: YardStatus["doing"], name: Names): { title: string; hint: string } {
  switch (doing.key) {
    case "withFriend":
      return { title: t("doing.withFriend", { friend: name(doing.friend) }), hint: t("doing.hint.withFriend", { friend: name(doing.friend) }) };
    case "time":
      return { title: t(`doing.time.${doing.part}`), hint: t(doing.part === "night" ? "doing.hint.night" : "doing.hint.day") };
    default:
      return { title: t(`doing.${doing.key}`), hint: t(`doing.hint.${doing.key}`) };
  }
}

/** 후미 마음 줄 오른쪽 설명 */
export const heartText = (t: T, heart: YardStatus["heart"]): string => (heart.key === "level" ? t("heart.level", { level: heart.level }) : t(`heart.${heart.key}`));

/** 기록 아래 안내 한 줄 */
export const footerText = (t: T, footer: YardStatus["footer"], name: Names): string =>
  footer.key === "friend" ? t("footer.friend", { friend: name(footer.friend) }) : t(`footer.${footer.key}`);

/** 오늘 후미네 한 줄의 때와 일 */
export function logText(t: T, row: YardLogRow, name: Names): { when: string; what: string } {
  const when = row.when.kind === "at" ? clock(t, new Date(row.when.at)) : row.when.kind === "onDay" ? t("log.when.onDay", { day: row.when.day }) : t(`log.when.${row.when.kind}`);
  const w = row.what;
  if (w.key === "rested" || w.key === "letters") return { when, what: t(`log.what.${w.key}`, { n: w.n }) };
  if (w.key === "levelUp") return { when, what: t("log.what.levelUp", { level: w.level }) };
  if ("friend" in w && w.friend) return { when, what: t(`log.what.${w.key}`, { friend: name(w.friend) }) };
  return { when, what: t(`log.what.${w.key}`) };
}
