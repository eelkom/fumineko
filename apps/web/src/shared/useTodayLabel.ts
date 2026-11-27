import { localDateToDate } from "@fumineko/domain";
import { useFormatter } from "next-intl";
import { useAppStore } from "@/store/AppStoreProvider";

/** 머리줄에 쓰는 오늘 날짜("11월 26일 목요일"). 화면마다 같은 꼴로 보인다 */
export function useTodayLabel(): string {
  const format = useFormatter();
  const today = useAppStore((s) => s.today);
  return format.dateTime(localDateToDate(today), { month: "long", day: "numeric", weekday: "long" });
}
