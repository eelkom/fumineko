/** 골목 하늘 네 단계 */
export type Sky = "morning" | "day" | "dusk" | "night";

/** 하늘이 바뀌는 기기 로컬 시각(시). 각 하늘은 그 시각부터 다음 하늘이 시작하기 전까지이고, 밤은 다음 아침 전까지다 */
export const SKY_STARTS = { MORNING: 5, DAY: 9, DUSK: 17, NIGHT: 19.5 } as const;

/** 기기 로컬 시각으로 하늘을 고른다 */
export function skyAt(date: Date): Sky {
  const hour = date.getHours() + date.getMinutes() / 60;
  if (hour >= SKY_STARTS.MORNING && hour < SKY_STARTS.DAY) return "morning";
  if (hour >= SKY_STARTS.DAY && hour < SKY_STARTS.DUSK) return "day";
  if (hour >= SKY_STARTS.DUSK && hour < SKY_STARTS.NIGHT) return "dusk";
  return "night";
}
