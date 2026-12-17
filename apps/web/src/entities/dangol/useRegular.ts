import { firstMetOn } from "@fumineko/domain";
import { useMemo } from "react";
import { billing } from "@/platform/billing/service";
import { isAppBuild } from "@/platform/buildTarget";
import { useAppStore } from "@/store/AppStoreProvider";
import { useDangolStatus } from "./useDangolStatus";

/**
 * 단골 마당인가. 결제가 있는 앱에서 단골로 확인되고 후미를 만난 뒤에만 true다.
 * 단골인지 아직 모르는 동안과 웹, 결제가 없는 앱은 false(무료 마당)다
 */
export function useRegular(): boolean {
  return useRegularStatus().regular;
}

/**
 * 단골 마당인가(regular)와, 체험이 아닌 결제로 단골인가(paid). paid는 regular일 때만 true다.
 * known은 답이 정해졌는가다. 결제가 있는 앱은 스토어에 물은 답이 오기 전까지 false이고, 결제가 없으면 늘 true다.
 * source는 무엇으로 단골이 열렸는가(스토어 구매, 계정 기록)이고 단골이 아니면 null이다.
 * until은 다음 결제로 이어지지 않는 단골(끝나는 체험, 해지한 구독)과 계정 기록으로 열린 단골이 끝나는 시각이고, 갱신되는 구독과 평생, 단골이 아닐 때는 null이다
 */
export function useRegularStatus(): { regular: boolean; paid: boolean; known: boolean; source: "store" | "account" | null; until: Date | null } {
  const { status } = useDangolStatus();
  const segments = useAppStore((s) => s.segments);
  const met = useMemo(() => firstMetOn(segments) !== null, [segments]);
  const asks = isAppBuild && billing.available;
  const regular = asks && status?.active === true && met;
  const until = regular && status?.active === true && status.willRenew !== true ? status.periodEndsAt : null;
  return { regular, paid: regular && status?.trialEndsAt === null, known: !asks || status !== null, source: regular ? (status?.source ?? null) : null, until };
}
