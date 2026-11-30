import { currentProfile, isRestingToday, type LocalDate } from "@fumineko/domain";
import { useAppStore } from "@/store/AppStoreProvider";

/** 마지막으로 "오늘은 쉬기"를 누른 날. 달력·주간·7일 줄이 오늘 칸을 쉬는 날로 볼지 정할 때 넘긴다 */
export const useRestedOn = (): LocalDate | undefined => useAppStore((s) => currentProfile(s.profiles)?.restedOn);

/** 오늘 쉬는 중인가(쉬기를 눌렀고 오늘 기록이 없다) */
export const useIsRestingToday = (): boolean => useAppStore((s) => isRestingToday(s.profiles, s.entries, s.today));
