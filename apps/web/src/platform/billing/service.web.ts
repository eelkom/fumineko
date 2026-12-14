import { type BillingService, NOT_DANGOL } from "./types";

/** 웹 빌드가 `service` 자리에 가져오는 모듈. 결제 SDK를 싣지 않고, 웹에서는 단골을 팔지 않는다 */
export const billing: BillingService = {
  available: false,
  manageUrl: null,
  isPro: async () => false,
  status: async () => NOT_DANGOL,
  storeStatus: async () => null,
  offers: async () => [],
  purchase: async () => ({ outcome: "failed", status: NOT_DANGOL }),
  restore: async () => ({ outcome: "failed", status: NOT_DANGOL }),
  identify: async () => undefined,
  subscribe: () => () => undefined,
};
