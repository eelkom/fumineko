import { DEFAULT_CHARACTER } from "./constants";
import type { Profile, YardState } from "./schema";

/** 앱이 저절로 적거나 그날만 쓰는 칸. 목록에 없는 새 칸은 사람이 정한 것으로 본다(모르면 잃지 않는 쪽) */
const APP_WRITTEN: ReadonlySet<string> = new Set<keyof Profile>([
  "id",
  "createdAt",
  "updatedAt",
  "settingsAt",
  "welcomedAt",
  "namePromptDone",
  "restedOn",
  "loginPromptOn",
  "loginPromptCount",
  "loginPromptClosedOn",
  "homeScreenHintOn",
  "moveOutHintOn",
  "dangolNudgeOn",
  "dangolNudgeClosed",
  "appInviteOn",
  "friendOfferOn",
]);
const APP_WRITTEN_YARD: ReadonlySet<string> = new Set<keyof YardState>([
  "at",
  "lastOpenedOn",
  "dayOn",
  "dayDone",
  "lightsOffOn",
  "sulky",
  "leaves",
  "unreadLetters",
  "log",
  "speechOn",
  "giftSeen",
  // 앱을 열 때 저절로 더한다. 무료 친구는 만난 지 N일로 언제든 다시 채워진다(visitYard)
  "friendsMet",
]);

const without = (value: object, keys: ReadonlySet<string>) => Object.fromEntries(Object.entries(value).filter(([key]) => !keys.has(key)));

/** 키 순서와 목록 순서에 매이지 않는 값. 프로필의 목록(단골 상자, 선물)은 순서에 뜻이 없다 */
function ordered(value: unknown): unknown {
  if (Array.isArray(value)) return [...value].sort();
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, v]) => [key, ordered(v)]),
  );
}

/**
 * 프로필에서 사람이 정했거나 쌓은 값만 견줄 수 있는 문자열로. 두 프로필의 값이 같으면 한쪽을 지워도 잃는 것이 없다.
 * 프로필은 앱을 열기만 해도 판(고친 시각)이 바뀌어 판만으로는 잃을 것이 있는지 알 수 없다.
 * 후미 마음은 비운 날 흐려지므로 물든 칸과 흐려진 칸을 더해 한 번 찬 칸 수로 본다(흐려졌다 돌아온 칸은 다시 쓰다듬으면 돌아온다). 이름이 들어 있어 기기 밖으로 보내지 않는다
 */
export function profileChoices(profile: Profile | undefined): string {
  const { yard, ...settings } = profile ?? ({} as Partial<Profile>);
  const { cells = 0, faded = 0, ...rest } = yard ?? ({} as Partial<YardState>);
  return JSON.stringify(ordered({ character: DEFAULT_CHARACTER, ...without(settings, APP_WRITTEN), yard: { level: 0, ...without(rest, APP_WRITTEN_YARD), filled: cells + faded } }));
}
