"use client";

import { petHaptic } from "@/platform/haptics";
import { useAppStore } from "@/store/AppStoreProvider";

/** 후미를 쓰다듬는다. 앱에서는 가볍게 진동하고, 마음 칸과 오늘 후미네 기록에 남는다. 아이콘 버튼과 무대의 문지르기가 함께 쓴다 */
export function usePetFumi(): () => void {
  const actInYard = useAppStore((s) => s.actInYard);
  return () => {
    petHaptic();
    void actInYard("pet");
  };
}
