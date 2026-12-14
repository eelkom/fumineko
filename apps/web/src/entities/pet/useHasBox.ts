"use client";

import { boxOf, currentProfile } from "@fumineko/domain";
import { useAppStore } from "@/store/AppStoreProvider";

/** 단골 상자에 넣어 둔 옷이나 마당이 있는가. 꾸미기 화면 위 한 줄과 설정의 단골 상자 행이 이것으로 보인다 */
export function useHasBox(): boolean {
  return useAppStore((s) => boxOf(currentProfile(s.profiles)?.yard).length > 0);
}
